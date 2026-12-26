-- Reject inconsistent attribution even if a caller omits the application checks.
CREATE FUNCTION check_handover() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE c cash_claims%ROWTYPE; b cash_batches%ROWTYPE;
BEGIN
 SELECT * INTO STRICT c FROM cash_claims WHERE id=NEW."claimId" FOR UPDATE;
 SELECT * INTO STRICT b FROM cash_batches WHERE id=NEW."batchId";
 IF b."cashierId"=c."claimantId" OR NEW."receivedKobo">c."claimedKobo" OR
   (NEW."receivedKobo"=c."claimedKobo")<>(NEW.outcome='credited') OR
   (NEW.outcome<>'credited' AND length(trim(NEW.reason))<5)
 THEN RAISE EXCEPTION 'Invalid handover'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER valid_receipt BEFORE INSERT ON cash_receipts FOR EACH ROW EXECUTE FUNCTION check_handover();

CREATE FUNCTION check_batch() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (SELECT sum("receivedKobo") FROM cash_receipts WHERE "batchId"=NEW.id) IS DISTINCT FROM NEW."receivedKobo"
 THEN RAISE EXCEPTION 'Batch total mismatch'; END IF;
 IF EXISTS (SELECT 1 FROM cash_receipts r WHERE r."batchId"=NEW.id AND r."receivedKobo">0 AND
     NOT EXISTS (SELECT 1 FROM savings_ledger e WHERE e."cashReceiptId"=r.id AND e.direction='credit'))
 THEN RAISE EXCEPTION 'Missing customer credit'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER batch_total AFTER INSERT ON cash_batches DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_batch();

CREATE FUNCTION check_deposit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS (SELECT 1 FROM cash_batches b JOIN cash_receipts r ON b.id=r."batchId" JOIN cash_claims c ON c.id=r."claimId"
   WHERE b.id=NEW."batchId" AND NEW."financeId" IN (b."cashierId",c."claimantId"))
 THEN RAISE EXCEPTION 'A different officer must reconcile the batch'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER valid_deposit BEFORE INSERT ON cash_deposits FOR EACH ROW EXECUTE FUNCTION check_deposit();

CREATE FUNCTION check_posting() RETURNS trigger LANGUAGE plpgsql AS $$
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
   SELECT * INTO STRICT original FROM savings_ledger WHERE id=NEW."reversesId" FOR UPDATE;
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
CREATE TRIGGER valid_posting BEFORE INSERT ON savings_ledger FOR EACH ROW EXECUTE FUNCTION check_posting();

CREATE TABLE product_history (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, slug text NOT NULL,
 status text NOT NULL,"priceKobo" kobo,currency ngn NOT NULL,at timestamptz NOT NULL DEFAULT now());
CREATE FUNCTION record_listing() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO product_history(slug,status,"priceKobo") VALUES(NEW.slug,NEW.status,NEW."priceKobo");
 RETURN NEW;
END $$;
CREATE TRIGGER listing_version AFTER INSERT OR UPDATE ON products FOR EACH ROW EXECUTE FUNCTION record_listing();
CREATE TRIGGER immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON product_history FOR EACH STATEMENT EXECUTE FUNCTION reject_change();
