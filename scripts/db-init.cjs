const { Client } = require("pg");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");

async function initialize(connectionString = process.env.DATABASE_ADMIN_URL, role = process.env.DATABASE_RUNTIME_ROLE) {
  if (!connectionString || !role || !/^[a-z_][a-z_0-9]*$/.test(role))
    throw new Error("Set DATABASE_ADMIN_URL and DATABASE_RUNTIME_ROLE for a dedicated, empty database.");
  const url = new URL(connectionString);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (!local && [...url.searchParams.keys()].some((key) => key.startsWith("ssl")))
    throw new Error("Use DATABASE_CA for remote TLS.");
  const client = new Client({
    connectionString,
    ssl: local ? undefined : { rejectUnauthorized: true, ca: process.env.DATABASE_CA?.replace(/\\n/g, "\n") },
  });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(72041001)");
    const [runtime] = (
      await client.query(
        "SELECT * FROM pg_roles WHERE rolname=$1 AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole AND rolname <> current_user AND NOT pg_has_role(rolname,(SELECT datdba FROM pg_database WHERE datname=current_database()),'MEMBER')",
        [role],
      )
    ).rows;
    if (!runtime) throw new Error("Provide a distinct unprivileged runtime role.");
    await client.query(
      "CREATE TABLE IF NOT EXISTS schema_versions (name text PRIMARY KEY, checksum text NOT NULL, applied timestamptz DEFAULT now())",
    );
    const directory = path.join(__dirname, "../db");
    for (const name of fs
      .readdirSync(directory)
      .filter((n) => /^\d+.*\.sql$/.test(n))
      .sort()) {
      const source = fs.readFileSync(path.join(directory, name), "utf8").replace(/\r\n/g, "\n");
      const hash = createHash("sha256").update(source).digest("hex");
      const previous = (await client.query("SELECT checksum FROM schema_versions WHERE name=$1", [name])).rows[0];
      if (previous && hash !== previous.checksum)
        throw new Error("Schema definition changed after installation: " + name);
      if (!previous) {
        await client.query(source);
        await client.query("INSERT INTO schema_versions(name,checksum) VALUES($1,$2)", [name, hash]);
      }
    }
    const user = '"' + role + '"';
    await client.query("REVOKE CREATE ON SCHEMA public FROM public; GRANT USAGE ON SCHEMA public TO " + user);
    await client.query("GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO " + user);
    await client.query("GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO " + user);
    await client.query("REVOKE ALL ON schema_versions FROM " + user);
    await client.query(
      "REVOKE UPDATE ON ticket_history,product_history,audit_events,savings_ledger,service_history,savings_history,fulfillment_history,cash_claims,cash_batches,cash_receipts,cash_deposits,cash_corrections,cash_approvals,messages,notes FROM " +
        user,
    );
    await client.query(
      "GRANT DELETE ON rate_windows,client_sessions,partner_sessions,staff_sessions,staff_roles,staff_permissions,staff_clients,staff_partners,client_processes,newsletter TO " +
        user,
    );
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    await client.end();
  }
}
module.exports = initialize;
if (require.main === module)
  initialize()
    .then(() => console.log("Database schema ready."))
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    });
