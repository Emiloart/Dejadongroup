-- Fresh installation. Monetary amounts use NGN kobo throughout.
CREATE DOMAIN kobo AS bigint CHECK (VALUE BETWEEN 0 AND 9007199254740991);
CREATE DOMAIN ngn AS text DEFAULT 'NGN' CHECK (VALUE = 'NGN');
CREATE TABLE clients (
 id text PRIMARY KEY, email text NOT NULL, "fullName" text NOT NULL, phone text NOT NULL,
 verified boolean NOT NULL, "accessStatus" text DEFAULT 'active', "activatedAt" timestamptz,
 "createdAt" timestamptz NOT NULL, "updatedAt" timestamptz NOT NULL,
 "propertyName" text, "propertyLocation" text, "propertyReference" text, "investmentName" text,
 "investmentDetails" text, "investmentProgress" double precision, "actualDateLabel" text, "actualDate" text,
 "balanceKobo" kobo, currency ngn NOT NULL
);
CREATE UNIQUE INDEX client_email ON clients(lower(trim(email))) WHERE email <> '';
CREATE TABLE client_credentials (id text PRIMARY KEY REFERENCES clients, "passwordHash" text, "passwordSalt" text);
CREATE TABLE client_activation (id text PRIMARY KEY REFERENCES clients, "tokenHash" text UNIQUE, "tokenExpiresAt" timestamptz);
CREATE TABLE client_sessions (hash text PRIMARY KEY, "clientId" text NOT NULL REFERENCES clients, "expiresAt" bigint NOT NULL);
CREATE INDEX client_sessions_owner ON client_sessions("clientId");
CREATE TABLE client_processes ("clientId" text REFERENCES clients, id text, title text, detail text, status text, PRIMARY KEY ("clientId", id));
CREATE TABLE client_withdrawals ("clientId" text REFERENCES clients, id text, "amountKobo" kobo NOT NULL, currency ngn NOT NULL,
 date text, reference text, note text, status text, PRIMARY KEY ("clientId", id));

CREATE TABLE partner_tiers (id text PRIMARY KEY, name text, description text, rank integer UNIQUE, "feeKobo" kobo NOT NULL,
 currency ngn NOT NULL, active boolean, benefits jsonb, "createdAt" timestamptz, "updatedAt" timestamptz);
CREATE TABLE partner_promos (id text PRIMARY KEY, code text UNIQUE, type text, value bigint, currency ngn NOT NULL, "tierIds" text[],
 active boolean, "startsAt" text, "endsAt" text, "maxUses" bigint, "perPartnerLimit" bigint, "eligibleEmails" text[],
 "createdAt" timestamptz, "updatedAt" timestamptz);
CREATE TABLE partners (id text PRIMARY KEY, email text NOT NULL, "fullName" text, username text UNIQUE, aliases text[],
 phone text, "accountNumber" text, location text, dob text, occupation text, nationality text, "photoKey" text,
 "referrerId" text REFERENCES partners, "currentTierId" text REFERENCES partner_tiers, "entitlementPaymentRef" text,
 "emailVerifiedAt" timestamptz, "profileCompletedAt" timestamptz, "registeredAt" timestamptz, "suspendedAt" timestamptz, "createdAt" timestamptz);
CREATE UNIQUE INDEX partner_email ON partners(lower(trim(email)));
CREATE TABLE partner_credentials (id text PRIMARY KEY REFERENCES partners, "passwordHash" text NOT NULL, "passwordSalt" text NOT NULL);
CREATE TABLE partner_challenges (id text PRIMARY KEY REFERENCES partners, "otpHash" text, "otpExpiresAt" bigint, "otpAttempts" integer, "otpSentAt" bigint);
CREATE TABLE partner_sessions (hash text PRIMARY KEY, "partnerId" text NOT NULL REFERENCES partners, "expiresAt" bigint NOT NULL);
CREATE INDEX partner_sessions_owner ON partner_sessions("partnerId");
CREATE TABLE partner_payments (
 reference text PRIMARY KEY, "partnerId" text NOT NULL REFERENCES partners, "tierId" text NOT NULL REFERENCES partner_tiers,
 "tierName" text, "fromTierId" text REFERENCES partner_tiers, kind text NOT NULL, "baseKobo" kobo, "discountKobo" kobo,
 "verificationFeeKobo" kobo, "amountKobo" kobo NOT NULL, currency ngn NOT NULL, "promoCode" text, "promoId" text REFERENCES partner_promos,
 fingerprint text, "tierSnapshot" jsonb, "snapshotOrigin" text, "providerMode" text NOT NULL, status text NOT NULL,
 "checkoutUrl" text, "expiresAt" timestamptz, "createdAt" timestamptz, "paidAt" timestamptz, "lastCheckedAt" timestamptz,
 "receivedKobo" kobo, "transactionId" text, "entitledAt" timestamptz, "failureReason" text, "refundKobo" kobo,
 "refundStatus" text, "refundId" text, "refundAttemptedAt" timestamptz, "refundError" text,
 UNIQUE ("providerMode", "transactionId"), UNIQUE ("providerMode", "refundId"), UNIQUE ("partnerId", reference)
);
ALTER TABLE partners ADD FOREIGN KEY (id, "entitlementPaymentRef") REFERENCES partner_payments("partnerId", reference) DEFERRABLE INITIALLY DEFERRED;
CREATE INDEX partner_reservations ON partner_payments("promoId", "partnerId", status);
CREATE INDEX partner_reconcile ON partner_payments(status, "lastCheckedAt");

CREATE TABLE staff (id text PRIMARY KEY, name text NOT NULL, email text NOT NULL, status text NOT NULL,
 "allClients" boolean NOT NULL, "allPartners" boolean NOT NULL, "createdAt" timestamptz, "updatedAt" timestamptz);
CREATE UNIQUE INDEX staff_email ON staff(lower(trim(email)));
CREATE TABLE staff_credentials (id text PRIMARY KEY REFERENCES staff, "passwordHash" text, "passwordSalt" text);
CREATE TABLE staff_invitations (id text PRIMARY KEY REFERENCES staff, "inviteHash" text UNIQUE, "inviteExpires" bigint NOT NULL);
CREATE TABLE staff_sessions (id text PRIMARY KEY, "adminId" text NOT NULL REFERENCES staff, hash text UNIQUE NOT NULL, "expiresAt" bigint NOT NULL, "authenticatedAt" bigint NOT NULL);
CREATE INDEX staff_sessions_owner ON staff_sessions("adminId");
CREATE TABLE staff_roles ("adminId" text REFERENCES staff, role text, PRIMARY KEY ("adminId", role));
CREATE TABLE staff_permissions ("adminId" text REFERENCES staff, permission text, denied boolean, PRIMARY KEY ("adminId", permission, denied));
CREATE TABLE staff_clients ("adminId" text REFERENCES staff, "clientId" text REFERENCES clients, PRIMARY KEY ("adminId", "clientId"));
CREATE TABLE staff_partners ("adminId" text REFERENCES staff, "partnerId" text REFERENCES partners, PRIMARY KEY ("adminId", "partnerId"));
CREATE TABLE settings (id integer PRIMARY KEY CHECK (id=1), "requireSecondApproval" boolean NOT NULL, bootstrapped boolean NOT NULL);
CREATE TABLE audit_events (sequence bigint GENERATED ALWAYS AS IDENTITY, id text PRIMARY KEY, "actorId" text NOT NULL,
 "actorKind" text NOT NULL, action text NOT NULL, resource text NOT NULL, "resourceId" text NOT NULL, at timestamptz NOT NULL,
 outcome text NOT NULL, "correlationId" text NOT NULL, reason text, before jsonb, after jsonb, "previousHash" text NOT NULL, hash text NOT NULL UNIQUE);
CREATE INDEX audit_time ON audit_events(at);
CREATE INDEX audit_actor ON audit_events("actorId", at);
CREATE INDEX audit_action ON audit_events(action, at);
CREATE INDEX audit_resource ON audit_events(resource, "resourceId", at);
CREATE UNIQUE INDEX audit_sequence ON audit_events(sequence);
CREATE TABLE rate_windows (action text, subject text, attempts integer NOT NULL, expires timestamptz NOT NULL, PRIMARY KEY(action, subject));
CREATE INDEX rate_expiry ON rate_windows(expires);
CREATE TABLE products (slug text PRIMARY KEY, name text NOT NULL, category text, summary text, description text,
 "priceKobo" kobo, currency ngn NOT NULL, unit text, image text, "imageAlt" text, status text, availability text);
CREATE TABLE objects (key text PRIMARY KEY, private boolean NOT NULL, bytes bigint NOT NULL, mime text NOT NULL, checksum text NOT NULL, created timestamptz DEFAULT now());
CREATE TABLE assets (id text PRIMARY KEY, filename text NOT NULL UNIQUE, mime text, title text, folder text, bytes bigint, archived boolean,
 "createdAt" timestamptz, "createdBy" text REFERENCES staff, "clientId" text REFERENCES clients, audience text);
CREATE TABLE content (id text PRIMARY KEY, kind text, title text, body text, summary text, slug text, href text,
 "assetId" text, audience text, "tierIds" text[], status text, "createdAt" timestamptz, "updatedAt" timestamptz, "updatedBy" text REFERENCES staff);
CREATE TABLE news (id text PRIMARY KEY, url text, title text, excerpt text, image text, "siteName" text, kind text, published boolean, archived boolean, "createdAt" timestamptz);
CREATE TABLE newsletter (id text PRIMARY KEY, email text UNIQUE NOT NULL, "subscribedAt" timestamptz NOT NULL);
CREATE TABLE client_notes (id text PRIMARY KEY, "clientId" text REFERENCES clients, kind text, detail text, reference text, at timestamptz, "actorId" text REFERENCES staff);
CREATE TABLE tickets (id text PRIMARY KEY, reference text UNIQUE, "clientId" text REFERENCES clients, "partnerId" text REFERENCES partners,
 subject text, category text, status text, "assignedToId" text REFERENCES staff, "createdAt" timestamptz, "updatedAt" timestamptz, "resolvedAt" timestamptz,
 CHECK (num_nonnulls("clientId", "partnerId")=1));
CREATE INDEX client_tickets ON tickets("clientId", "updatedAt");
CREATE INDEX partner_tickets ON tickets("partnerId", "updatedAt");
CREATE TABLE messages (id text PRIMARY KEY, "ticketId" text REFERENCES tickets, "authorType" text, "authorId" text, body text, "createdAt" timestamptz);
CREATE TABLE notes (id text PRIMARY KEY, "ticketId" text REFERENCES tickets, "authorId" text REFERENCES staff, body text, "createdAt" timestamptz);
CREATE TABLE services (id text PRIMARY KEY, "clientId" text NOT NULL REFERENCES clients, service text NOT NULL, status text NOT NULL,
 "createdAt" timestamptz, "updatedAt" timestamptz, "createdBy" text, "updatedBy" text, UNIQUE ("clientId",service), UNIQUE(id,"clientId",service));
CREATE TABLE service_history (id text PRIMARY KEY, "assignmentId" text REFERENCES services, at timestamptz, "actorId" text, action text, reason text);
CREATE TABLE plans (id text PRIMARY KEY, name text, service text, status text, version integer, "contributionKobo" kobo NOT NULL,
 currency ngn NOT NULL, frequency text, interval integer, "graceDays" integer, "targetKobo" kobo, terms text, "consentText" text, "requirePhone" boolean,
 "withdrawalsAllowed" boolean, "withdrawalHoldDays" integer, "minimumBalanceKobo" kobo, "withdrawalRequiresTarget" boolean,
 "createdAt" timestamptz, "updatedAt" timestamptz, "updatedBy" text REFERENCES staff);
CREATE TABLE offers (id text PRIMARY KEY, "productSlug" text NOT NULL, contents text, "targetKobo" kobo NOT NULL, currency ngn NOT NULL,
 "planIds" text[], "fulfillmentTerms" text, "fulfillmentStages" jsonb, status text, version integer, "createdAt" timestamptz, "updatedAt" timestamptz, "updatedBy" text REFERENCES staff);
CREATE TABLE savings_accounts (id text PRIMARY KEY, "clientId" text NOT NULL REFERENCES clients, "assignmentId" text NOT NULL,
 service text NOT NULL, "representativeId" text REFERENCES staff, "enrollmentStatus" text NOT NULL, "accountStatus" text NOT NULL,
 "planId" text NOT NULL REFERENCES plans, plan jsonb NOT NULL, package jsonb, consent jsonb, "startDate" text, "approvedAt" timestamptz, "activatedAt" timestamptz,
 "stageId" text, complete boolean NOT NULL, "createdAt" timestamptz, "updatedAt" timestamptz, UNIQUE (id,"clientId"),
 FOREIGN KEY ("assignmentId","clientId",service) REFERENCES services(id,"clientId",service));
CREATE UNIQUE INDEX open_savings ON savings_accounts("clientId",service) WHERE "accountStatus"<>'completed' AND "enrollmentStatus" NOT IN ('rejected','cancelled');
CREATE TABLE savings_history (id text PRIMARY KEY, "accountId" text REFERENCES savings_accounts, at timestamptz, "actorId" text, action text, reason text);
CREATE TABLE fulfillment_history (LIKE savings_history INCLUDING ALL, FOREIGN KEY ("accountId") REFERENCES savings_accounts);
CREATE TABLE savings_payments (id text PRIMARY KEY, reference text UNIQUE NOT NULL, "clientId" text NOT NULL, "accountId" text NOT NULL,
 "amountKobo" kobo NOT NULL CHECK ("amountKobo">0), currency ngn NOT NULL, "providerMode" text NOT NULL CHECK ("providerMode"='test'),
 "payerEmail" text NOT NULL, "transactionId" text, "checkoutUrl" text, status text NOT NULL, "providerStatus" text, "receivedKobo" kobo,
 exception text, "createdAt" timestamptz, "updatedAt" timestamptz, "paidAt" timestamptz, channel text,
 UNIQUE ("providerMode","transactionId"), FOREIGN KEY ("accountId","clientId") REFERENCES savings_accounts(id,"clientId"));
CREATE INDEX savings_reconcile ON savings_payments(status, "updatedAt");
CREATE UNIQUE INDEX pending_intent ON savings_payments("accountId") WHERE status='pending';
CREATE TABLE savings_refunds (id text PRIMARY KEY, "paymentId" text NOT NULL REFERENCES savings_payments, "amountKobo" kobo NOT NULL, currency ngn NOT NULL, status text);
CREATE TABLE finance_operations (id text PRIMARY KEY, kind text NOT NULL, "clientId" text REFERENCES clients, "withdrawalId" text,
 reference text NOT NULL, "amountKobo" kobo NOT NULL, currency ngn NOT NULL, "previousKobo" kobo, fingerprint text, reason text,
 "initiatorId" text, "requestedById" text, "reviewerId" text, "approvedBy" text, state text NOT NULL, "createdAt" timestamptz, "updatedAt" timestamptz, result text);
CREATE INDEX finance_queue ON finance_operations("clientId",state,"withdrawalId");
CREATE TABLE cash_batches (id text PRIMARY KEY, "cashierId" text NOT NULL REFERENCES staff, "receivedKobo" kobo NOT NULL, currency ngn NOT NULL,
 "receivedAt" timestamptz NOT NULL DEFAULT now(), "requestKey" text NOT NULL UNIQUE, fingerprint text NOT NULL);
CREATE TABLE cash_claims (id text PRIMARY KEY, "clientId" text NOT NULL, "accountId" text NOT NULL,
 "claimantId" text NOT NULL REFERENCES staff, "claimedKobo" kobo NOT NULL CHECK ("claimedKobo">0), currency ngn NOT NULL,
 "submittedAt" timestamptz NOT NULL DEFAULT now(), "requestKey" text NOT NULL UNIQUE,
 FOREIGN KEY ("accountId","clientId") REFERENCES savings_accounts(id,"clientId"), UNIQUE(id,"accountId"));
CREATE INDEX pending_by_rep ON cash_claims("claimantId","submittedAt");
CREATE TABLE cash_receipts (id text PRIMARY KEY, "claimId" text NOT NULL UNIQUE REFERENCES cash_claims,
 "batchId" text NOT NULL REFERENCES cash_batches, "receivedKobo" kobo NOT NULL, currency ngn NOT NULL, reason text NOT NULL,
 outcome text NOT NULL CHECK(outcome IN ('credited','short-received','rejected')), CHECK ((outcome='rejected')=("receivedKobo"=0)));
CREATE INDEX batch_receipts ON cash_receipts("batchId");
CREATE TABLE cash_deposits (id text PRIMARY KEY, "batchId" text NOT NULL UNIQUE REFERENCES cash_batches,
 "financeId" text NOT NULL REFERENCES staff, "depositedKobo" kobo NOT NULL, currency ngn NOT NULL, reference text UNIQUE NOT NULL,
 reason text NOT NULL, "recordedAt" timestamptz NOT NULL DEFAULT now());
CREATE TABLE savings_ledger (sequence bigint GENERATED ALWAYS AS IDENTITY, id text PRIMARY KEY, "clientId" text NOT NULL, "accountId" text NOT NULL,
 reference text NOT NULL, kind text NOT NULL, "amountKobo" kobo NOT NULL CHECK ("amountKobo">0), currency ngn NOT NULL,
 direction text NOT NULL, "reversesId" text REFERENCES savings_ledger, "createdAt" timestamptz NOT NULL, "providerMode" text,
 channel text NOT NULL, "actorId" text NOT NULL, "cashReceiptId" text REFERENCES cash_receipts, "paymentReference" text REFERENCES savings_payments(reference),
 FOREIGN KEY ("accountId","clientId") REFERENCES savings_accounts(id,"clientId"),
 CHECK ((direction='credit' AND kind='contribution' AND "reversesId" IS NULL) OR
        (direction='debit' AND kind IN ('refund','reversal') AND "reversesId" IS NOT NULL)),
 CHECK ((channel='cash' AND "cashReceiptId"=reference AND "cashReceiptId" IS NOT NULL AND "paymentReference" IS NULL AND "providerMode" IS NULL)
 OR (channel IN ('bank_transfer','paystack') AND "paymentReference"=reference AND "paymentReference" IS NOT NULL AND "cashReceiptId" IS NULL AND "providerMode" IS NOT NULL)));
CREATE UNIQUE INDEX single_credit ON savings_ledger(reference) WHERE direction='credit';
CREATE INDEX savings_statement ON savings_ledger("accountId",sequence);
CREATE TABLE cash_corrections (id text PRIMARY KEY, "receiptId" text NOT NULL UNIQUE REFERENCES cash_receipts, "initiatorId" text NOT NULL REFERENCES staff,
 "amountKobo" kobo NOT NULL CHECK ("amountKobo">0), currency ngn NOT NULL, reason text NOT NULL, "requestedAt" timestamptz DEFAULT now());
CREATE TABLE cash_approvals (id text PRIMARY KEY REFERENCES cash_corrections, "approverId" text NOT NULL REFERENCES staff, "approvedAt" timestamptz DEFAULT now());
CREATE FUNCTION reject_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Historical records are append-only'; END $$;
DO $$ DECLARE item text; BEGIN
 FOREACH item IN ARRAY ARRAY['audit_events','savings_ledger','service_history','savings_history','fulfillment_history','cash_claims',
 'cash_batches','cash_receipts','cash_deposits','cash_corrections','cash_approvals','messages','notes'] LOOP
 EXECUTE format('CREATE TRIGGER immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON %I FOR EACH STATEMENT EXECUTE FUNCTION reject_change()', item);
 END LOOP;
END $$;
