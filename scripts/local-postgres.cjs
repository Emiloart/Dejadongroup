// Dedicated loopback-only PostgreSQL development cluster. Never targets an existing service.
const fs = require("node:fs");
const { join, resolve } = require("node:path");
const { spawnSync } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const { Client } = require("pg");
const initialize = require("./db-init.cjs");
const root = resolve(".data/local-postgres");
const data = join(root, "cluster");
const port = 55437;
const bin = process.env.PG_BIN || (process.platform === "win32" ? "C:/Program Files/PostgreSQL/17/bin" : "");
function run(name, args, optional = false) {
  const result = spawnSync(join(bin, name), args, { stdio: optional ? "ignore" : "inherit", windowsHide: true });
  if (!optional && result.status !== 0) throw result.error || new Error(name + " failed");
  return result.status === 0;
}
async function main() {
  if (process.argv.includes("--stop")) {
    run("pg_ctl", ["-D", data, "-m", "fast", "stop"]);
    return;
  }
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  const secrets = join(root, "credentials.json");
  const generate = () => randomBytes(32).toString("hex");
  if (!fs.existsSync(secrets))
    fs.writeFileSync(secrets, JSON.stringify({ owner: generate(), app: generate(), limiter: generate() }), {
      mode: 0o600,
      flag: "wx",
    });
  const { owner, app, limiter } = JSON.parse(fs.readFileSync(secrets, "utf8"));
  if (!fs.existsSync(join(data, "PG_VERSION"))) {
    const pw = join(root, "init-password");
    fs.writeFileSync(pw, owner, { mode: 0o600 });
    try {
      run("initdb", [
        "-D",
        data,
        "-U",
        "local_owner",
        "--auth=scram-sha-256",
        "--encoding=UTF8",
        "--locale=C",
        "--pwfile=" + pw,
      ]);
    } finally {
      fs.unlinkSync(pw);
    }
  }
  if (!run("pg_ctl", ["-D", data, "status"], true))
    run("pg_ctl", ["-D", data, "-l", join(root, "server.log"), "-o", "-h 127.0.0.1 -p " + port, "-w", "start"]);
  const ownerUrl = "postgresql://local_owner:" + owner + "@127.0.0.1:" + port + "/";
  const client = new Client({ connectionString: ownerUrl + "postgres" });
  await client.connect();
  try {
    if (!(await client.query("SELECT 1 FROM pg_roles WHERE rolname='dejadon_app'")).rowCount)
      await client.query("CREATE ROLE dejadon_app LOGIN PASSWORD '" + app + "'");
    if (!(await client.query("SELECT 1 FROM pg_database WHERE datname='dejadon_dev'")).rowCount)
      await client.query("CREATE DATABASE dejadon_dev");
  } finally {
    await client.end();
  }
  await initialize(ownerUrl + "dejadon_dev", "dejadon_app");
  const values =
    "DATABASE_URL=postgresql://dejadon_app:" +
    app +
    "@127.0.0.1:" +
    port +
    "/dejadon_dev\nRATE_LIMIT_KEY=" +
    limiter +
    "\nDEJADON_ENV=development\n";
  fs.writeFileSync(join(root, "development.env"), values, { mode: 0o600 });
  if (!fs.existsSync(".env.development.local"))
    fs.writeFileSync(
      ".env.development.local",
      values +
        "SAVINGS_CASH_MODE=test\nSUPER_ADMIN_EMAIL=owner@localhost.test\nSUPER_ADMIN_PASSWORD=" +
        generate() +
        "\n",
      { mode: 0o600, flag: "wx" },
    );
  console.log(
    "Local PostgreSQL ready on 127.0.0.1:" + port + ". Existing .env.development.local values are preserved.",
  );
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
