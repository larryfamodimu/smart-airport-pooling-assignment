import fs from "node:fs";
import path from "node:path";
import { pool } from "./db.js";

async function run() {
  const dir = new URL("../migrations", import.meta.url);
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

  const client = await pool.connect();
  try {
    for (const f of files) {
      if (!f.startsWith("001_")) continue; // only init on migrate
      const sql = fs.readFileSync(path.join(dir.pathname, f), "utf-8");
      console.log("Running", f);
      await client.query(sql);
    }
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
