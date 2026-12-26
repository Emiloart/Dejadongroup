CREATE TABLE provider_events (
  fingerprint text PRIMARY KEY, event text NOT NULL, reference text NOT NULL,
  attempts integer NOT NULL DEFAULT 1, received timestamptz NOT NULL DEFAULT now(), processed timestamptz
);
CREATE INDEX pending_events ON provider_events(received) WHERE processed IS NULL;
CREATE FUNCTION confirm_digital_receipt() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.direction='credit' AND NEW."paymentReference" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM savings_payments p WHERE p.reference=NEW.reference AND p.status='confirmed'
    AND p."transactionId" IS NOT NULL AND p."receivedKobo"=NEW."amountKobo"
 ) THEN RAISE EXCEPTION 'Missing verified payment'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER verify_digital AFTER INSERT ON savings_ledger DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION confirm_digital_receipt();

CREATE FUNCTION protect_terms() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.plan IS DISTINCT FROM OLD.plan OR NEW.package IS DISTINCT FROM OLD.package OR
 NEW."clientId"<>OLD."clientId" OR NEW."assignmentId"<>OLD."assignmentId" OR
 (OLD.consent IS NOT NULL AND NEW.consent IS DISTINCT FROM OLD.consent) THEN
 RAISE EXCEPTION 'Accepted savings terms cannot be replaced';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER immutable_terms BEFORE UPDATE ON savings_accounts FOR EACH ROW EXECUTE FUNCTION protect_terms();

CREATE TABLE ticket_history (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, "ticketId" text NOT NULL REFERENCES tickets,
 status text NOT NULL, "assignedToId" text REFERENCES staff, at timestamptz NOT NULL DEFAULT now());
CREATE FUNCTION track_ticket() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status OR OLD."assignedToId" IS DISTINCT FROM NEW."assignedToId" THEN
   INSERT INTO ticket_history("ticketId",status,"assignedToId") VALUES(NEW.id,NEW.status,NEW."assignedToId");
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER ticket_change AFTER INSERT OR UPDATE ON tickets FOR EACH ROW EXECUTE FUNCTION track_ticket();
CREATE TRIGGER immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON ticket_history FOR EACH STATEMENT EXECUTE FUNCTION reject_change();
