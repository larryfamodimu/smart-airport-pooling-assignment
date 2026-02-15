import fs from "node:fs";
import path from "node:path";
import { pool } from "./db.js";

async function run() {
  const dir = new URL("../migrations", import.meta.url);
  const file = "002_seed.sql";
  const sql = fs.readFileSync(path.join(dir.pathname, file), "utf-8");

  const client = await pool.connect();
  try {
    console.log("Running", file);
    await client.query(sql);
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
