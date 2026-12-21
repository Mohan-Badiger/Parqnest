import { Pool } from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.info("Worker idle. Configure DATABASE_URL for a read-only outbox check.");
} else {
  let endpoint: URL;
  try {
    endpoint = new URL(url);
  } catch {
    throw Error("Invalid worker database URL.");
  }
  if (
    !["postgres:", "postgresql:"].includes(endpoint.protocol) ||
    !endpoint.hostname ||
    endpoint.searchParams.has("host")
  )
    throw Error("Provide a PostgreSQL URL with a single host.");
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(endpoint.hostname);
  // The URL parser in pg can override the SSL options. Only allow verified TLS for remote workers.
  if (!local) {
    for (const key of endpoint.searchParams.keys()) {
      if (
        key.startsWith("ssl") &&
        !(key === "sslmode" && endpoint.searchParams.get(key) === "verify-full")
      )
        throw Error(
          "Remote worker requires verified TLS. Configure custom trust roots via NODE_EXTRA_CA_CERTS.",
        );
    }
    endpoint.searchParams.delete("sslmode");
  }
  const pool = new Pool({
    connectionString: endpoint.href,
    ...(!local ? { ssl: { rejectUnauthorized: true } } : {}),
    max: 1,
    connectionTimeoutMillis: 4000,
  });
  try {
    const { rows } = await pool.query(
      "SELECT count(*) AS due FROM pn.outbox WHERE sent_at IS NULL AND ready_at <= now()",
    );
    console.info("Pending outbox events", rows[0]?.due);
  } catch {
    console.error("Unable to read outbox. Check database access and TLS settings.");
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
