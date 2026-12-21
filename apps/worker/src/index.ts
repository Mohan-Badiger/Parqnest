import { Pool } from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.info("Worker idle. Configure DATABASE_URL for a read-only outbox check.");
} else {
  const pool = new Pool({ connectionString: url, max: 1, connectionTimeoutMillis: 4000 });
  try {
    const { rows } = await pool.query(
      "SELECT count(*) AS due FROM pn.outbox WHERE sent_at IS NULL AND ready_at <= now()",
    );
    console.info("Pending outbox events", rows[0]?.due);
  } finally {
    await pool.end();
  }
}
