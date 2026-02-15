import type pg from "pg";
import { CabPool } from "./pool.types.js";

export class PoolRepo {
  static async get(client: pg.PoolClient, poolId: string): Promise<CabPool | null> {
    const r = await client.query(`SELECT * FROM cab_pools WHERE id=$1`, [poolId]);
    if (!r.rows[0]) return null;
    return { ...r.rows[0], stops: r.rows[0].stops ?? [] };
  }

  static async getForUpdate(client: pg.PoolClient, poolId: string): Promise<CabPool | null> {
    const r = await client.query(`SELECT * FROM cab_pools WHERE id=$1 FOR UPDATE`, [poolId]);
    if (!r.rows[0]) return null;
    return { ...r.rows[0], stops: r.rows[0].stops ?? [] };
  }

  static async createPool(client: pg.PoolClient, bucket: string, seatCap: number, luggageCap: number): Promise<CabPool> {
    const r = await client.query(
      `INSERT INTO cab_pools(pickup_time_bucket, status, seat_capacity, luggage_capacity, seats_used, luggage_used, stops)
       VALUES ($1,'OPEN',$2,$3,0,0,'[]'::jsonb)
       RETURNING *`,
      [bucket, seatCap, luggageCap]
    );
    return { ...r.rows[0], stops: r.rows[0].stops ?? [] };
  }

  static async addPassenger(client: pg.PoolClient, poolId: string, requestId: string): Promise<void> {
    await client.query(`INSERT INTO pool_passengers(pool_id, request_id) VALUES ($1,$2)`, [poolId, requestId]);
  }

  static async updateUsageAndStops(client: pg.PoolClient, poolId: string, seatsUsed: number, luggageUsed: number, stops: string[]): Promise<void> {
    await client.query(
      `UPDATE cab_pools
       SET seats_used=$2, luggage_used=$3, stops=$4::jsonb, updated_at=now()
       WHERE id=$1`,
      [poolId, seatsUsed, luggageUsed, JSON.stringify(stops)]
    );
  }

  static async candidatePoolsForUpdate(client: pg.PoolClient, bucket: string, limit: number): Promise<CabPool[]> {
    const r = await client.query(
      `SELECT *
       FROM cab_pools
       WHERE status='OPEN' AND pickup_time_bucket=$1
       ORDER BY created_at ASC
       FOR UPDATE SKIP LOCKED
       LIMIT $2`,
      [bucket, limit]
    );
    return r.rows.map((x) => ({ ...x, stops: x.stops ?? [] }));
  }

  static async getPassengers(client: pg.PoolClient, poolId: string) {
    const r = await client.query(
      `SELECT r.*
       FROM pool_passengers pp
       JOIN ride_requests r ON r.id = pp.request_id
       WHERE pp.pool_id=$1`,
      [poolId]
    );
    return r.rows;
  }
}
