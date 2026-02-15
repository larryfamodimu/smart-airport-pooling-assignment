// Demo: create N requests, then run K parallel matchers.
// Expect: each request assigned at most once, no capacity overflow.

import { pool } from "../db.js";

const API = "http://localhost:3000";

async function post(url: string, body: any) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`${res.status} ${JSON.stringify(data)}`);
  return data;
}

async function run() {
  const pickupTime = new Date(Date.now() + 20 * 60_000).toISOString();

  const N = 50; // requests
  console.log("Creating requests:", N);

  await Promise.all(
    Array.from({ length: N }).map((_, i) =>
      post(`${API}/requests`, {
        idempotencyKey: `demo-${Date.now()}-${i}`,
        passengerName: `P${i}`,
        pickupLat: 6.52 + (i % 10) * 0.001,
        pickupLng: 3.37 + (i % 10) * 0.001,
        seatsRequired: 1,
        luggageUnits: 1,
        pickupTime,
        detourTolerancePct: 0.35
      })
    )
  );

  const K = 30; // parallel matchers
  console.log("Running parallel matchers:", K);

  const results = await Promise.all(
    Array.from({ length: K }).map(() => post(`${API}/matching/run-once`, {}))
  );

  console.log("Sample match results:", results.slice(0, 5));

  // Validate uniqueness + no pending if enough match attempts
  const client = await pool.connect();
  try {
    const assigned = await client.query(
      `SELECT count(*)::int AS c FROM ride_requests WHERE status='ASSIGNED'`
    );
    const pending = await client.query(
      `SELECT count(*)::int AS c FROM ride_requests WHERE status='PENDING'`
    );
    const dup = await client.query(
      `SELECT request_id, count(*) c
       FROM pool_passengers
       GROUP BY request_id
       HAVING count(*) > 1`
    );
    const over = await client.query(
      `SELECT id, seats_used, seat_capacity, luggage_used, luggage_capacity
       FROM cab_pools
       WHERE seats_used > seat_capacity OR luggage_used > luggage_capacity`
    );

    console.log("Assigned:", assigned.rows[0].c);
    console.log("Pending:", pending.rows[0].c);
    console.log("Duplicate assignments:", dup.rows.length);
    console.log("Over-capacity pools:", over.rows.length);

    if (dup.rows.length > 0) console.log("Dup rows:", dup.rows);
    if (over.rows.length > 0) console.log("Over rows:", over.rows);
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
