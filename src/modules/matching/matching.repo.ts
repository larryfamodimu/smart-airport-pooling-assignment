import type pg from "pg";

export class MatchingRepo {
  static async advisoryLockBucketZone(client: pg.PoolClient, bucketIso: string, zoneKey: string) {
    // lock key: hash bucket+zone into two int32
    const k1 = this.hash32(bucketIso);
    const k2 = this.hash32(zoneKey);
    await client.query(`SELECT pg_advisory_xact_lock($1,$2)`, [k1, k2]);
  }

  static hash32(s: string): number {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    // signed 32-bit
    return h | 0;
  }

  static async demandSupply(client: pg.PoolClient, bucketIso: string) {
    const demand = await client.query(
      `SELECT count(*)::int AS c
       FROM ride_requests
       WHERE status='PENDING' AND pickup_time_bucket=$1`,
      [bucketIso]
    );
    const supply = await client.query(
      `SELECT count(*)::int AS c
       FROM cab_pools
       WHERE status='OPEN' AND pickup_time_bucket=$1 AND seats_used < seat_capacity`,
      [bucketIso]
    );
    return { demand: demand.rows[0].c as number, supply: supply.rows[0].c as number };
  }
}
