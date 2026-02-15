import type pg from "pg";
import { RideRequest } from "./request.types.js";

export class RequestRepo {
  static async insert(client: pg.PoolClient, row: {
    idempotencyKey: string;
    passengerName: string;
    pickupLat: number;
    pickupLng: number;
    seatsRequired: number;
    luggageUnits: number;
    pickupTime: string;
    pickupTimeBucket: string;
    detourTolerancePct: number;
  }): Promise<RideRequest> {
    const q = `
      INSERT INTO ride_requests
      (idempotency_key, passenger_name, pickup_lat, pickup_lng, seats_required, luggage_units, pickup_time, pickup_time_bucket, detour_tolerance_pct)
      VALUES
      ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      RETURNING *;
    `;
    const r = await client.query(q, [
      row.idempotencyKey,
      row.passengerName,
      row.pickupLat,
      row.pickupLng,
      row.seatsRequired,
      row.luggageUnits,
      row.pickupTime,
      row.pickupTimeBucket,
      row.detourTolerancePct
    ]);
    return r.rows[0];
  }

  static async findByIdempotencyKey(client: pg.PoolClient, key: string): Promise<RideRequest | null> {
    const r = await client.query(`SELECT * FROM ride_requests WHERE idempotency_key=$1`, [key]);
    return r.rows[0] ?? null;
  }

  static async cancel(client: pg.PoolClient, requestId: string): Promise<RideRequest> {
    const r = await client.query(
      `UPDATE ride_requests
       SET status='CANCELLED', updated_at=now()
       WHERE id=$1
       RETURNING *`,
      [requestId]
    );
    if (!r.rows[0]) throw new Error("Request not found");
    return r.rows[0];
  }

  static async getForUpdate(client: pg.PoolClient, requestId: string): Promise<RideRequest | null> {
    const r = await client.query(`SELECT * FROM ride_requests WHERE id=$1 FOR UPDATE`, [requestId]);
    return r.rows[0] ?? null;
  }

  static async pickOnePendingForUpdate(client: pg.PoolClient): Promise<RideRequest | null> {
    // SKIP LOCKED lets multiple matchers run concurrently safely.
    const r = await client.query(`
      SELECT *
      FROM ride_requests
      WHERE status='PENDING'
      ORDER BY created_at ASC
      FOR UPDATE SKIP LOCKED
      LIMIT 1
    `);
    return r.rows[0] ?? null;
  }

  static async assign(client: pg.PoolClient, requestId: string, poolId: string, price: number): Promise<void> {
    await client.query(
      `UPDATE ride_requests
       SET status='ASSIGNED', assigned_pool_id=$2, assigned_price=$3, updated_at=now()
       WHERE id=$1`,
      [requestId, poolId, price]
    );
  }
}
