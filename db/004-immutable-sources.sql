-- Reject inconsistent attribution even if a caller omits the application checks.
CREATE OR REPLACE FUNCTION check_handover() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE c cash_claims%ROWTYPE; b cash_batches%ROWTYPE;
BEGIN
 SELECT * INTO STRICT c FROM cash_claims WHERE id=NEW."claimId";
 SELECT * INTO STRICT b FROM cash_batches WHERE id=NEW."batchId";
 IF b."cashierId"=c."claimantId" OR NEW."receivedKobo">c."claimedKobo" OR
   (NEW."receivedKobo"=c."claimedKobo")<>(NEW.outcome='credited') OR
   (NEW.outcome<>'credited' AND length(trim(NEW.reason))<5)
 THEN RAISE EXCEPTION 'Invalid handover'; END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION check_posting() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE target bigint; balance numeric; original savings_ledger%ROWTYPE;
BEGIN
 SELECT coalesce((package->>'targetKobo')::bigint,(plan->>'targetKobo')::bigint) INTO target
 FROM savings_accounts WHERE id=NEW."accountId" FOR UPDATE;
 SELECT coalesce(sum(CASE direction WHEN 'credit' THEN "amountKobo" ELSE -"amountKobo" END),0)
 INTO balance FROM savings_ledger WHERE "accountId"=NEW."accountId";
 IF NEW.direction='credit' THEN
   IF target IS NOT NULL AND balance+NEW."amountKobo">target THEN RAISE EXCEPTION 'Credit exceeds account target'; END IF;
   IF NEW.channel='cash' THEN
     IF NOT EXISTS (SELECT 1 FROM cash_receipts r JOIN cash_claims c ON c.id=r."claimId" JOIN cash_batches b ON b.id=r."batchId"
       WHERE r.id=NEW.reference AND c."accountId"=NEW."accountId" AND r."receivedKobo"=NEW."amountKobo" AND b."cashierId"=NEW."actorId")
     THEN RAISE EXCEPTION 'Receipt does not match credit'; END IF;
   ELSIF NOT EXISTS (SELECT 1 FROM savings_payments p WHERE p.reference=NEW.reference AND p."accountId"=NEW."accountId"
     AND p."amountKobo"=NEW."amountKobo" AND p."providerMode"=NEW."providerMode" AND p.channel=NEW.channel)
   THEN RAISE EXCEPTION 'Payment does not match credit'; END IF;
 ELSE
   SELECT * INTO STRICT original FROM savings_ledger WHERE id=NEW."reversesId";
   IF original.direction<>'credit' OR original."accountId"<>NEW."accountId" OR original.reference<>NEW.reference OR
     original.channel<>NEW.channel OR (SELECT coalesce(sum("amountKobo"),0) FROM savings_ledger WHERE "reversesId"=original.id)+NEW."amountKobo">original."amountKobo"
   THEN RAISE EXCEPTION 'Invalid compensating entry'; END IF;
   IF NEW.channel='cash' AND NOT EXISTS (SELECT 1 FROM cash_corrections c JOIN cash_approvals a ON a.id=c.id
     WHERE a.id=NEW.id AND a."approverId"=NEW."actorId" AND c."initiatorId"<>a."approverId"
     AND c."receiptId"=original.reference AND c."amountKobo"=NEW."amountKobo")
   THEN RAISE EXCEPTION 'Unapproved correction'; END IF;
 END IF;
 RETURN NEW;
END $$;

CREATE FUNCTION validate_receipt_total() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (SELECT sum("receivedKobo") FROM cash_receipts WHERE "batchId"=NEW."batchId")
   IS DISTINCT FROM (SELECT "receivedKobo" FROM cash_batches WHERE id=NEW."batchId")
 THEN RAISE EXCEPTION 'Batch total mismatch'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER guard_batch AFTER INSERT ON cash_receipts DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION validate_receipt_total();
