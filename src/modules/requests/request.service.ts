import { withTx } from "../../db.js";
import { config } from "../../config.js";
import { AppError } from "../../shared/errors.js";
import { RequestRepo } from "./request.repo.js";

function floorToBucket(isoTime: string, bucketMinutes: number): string {
  const d = new Date(isoTime);
  const ms = d.getTime();
  const bucketMs = bucketMinutes * 60_000;
  const floored = Math.floor(ms / bucketMs) * bucketMs;
  return new Date(floored).toISOString();
}

export class RequestService {
  static async create(input: {
    idempotencyKey: string;
    passengerName: string;
    pickupLat: number;
    pickupLng: number;
    seatsRequired: number;
    luggageUnits: number;
    pickupTime: string;
    detourTolerancePct: number;
  }) {
    return withTx(async (client) => {
      const existing = await RequestRepo.findByIdempotencyKey(client, input.idempotencyKey);
      if (existing) throw new AppError("Duplicate idempotencyKey", 409, { existing });

      const bucket = floorToBucket(input.pickupTime, config.bucketMinutes);
      const row = await RequestRepo.insert(client, {
        ...input,
        pickupTimeBucket: bucket
      });
      return row;
    });
  }

  static async cancel(requestId: string, reason?: string) {
    return withTx(async (client) => {
      const req = await RequestRepo.getForUpdate(client, requestId);
      if (!req) throw new AppError("Request not found", 404);

      // record cancellation event
      await client.query(
        `INSERT INTO cancellation_events(request_id, pool_id, reason) VALUES ($1,$2,$3)`,
        [requestId, req.assigned_pool_id, reason ?? null]
      );

      // If assigned, remove from pool atomically
      if (req.assigned_pool_id) {
        await client.query(`DELETE FROM pool_passengers WHERE request_id=$1`, [requestId]);

        // recompute pool usage + stops
        const passengers = await client.query(
          `SELECT r.*
           FROM pool_passengers pp
           JOIN ride_requests r ON r.id = pp.request_id
           WHERE pp.pool_id=$1`,
          [req.assigned_pool_id]
        );

        const seatsUsed = passengers.rows.reduce((a, x) => a + Number(x.seats_required), 0);
        const luggageUsed = passengers.rows.reduce((a, x) => a + Number(x.luggage_units), 0);
        const stops = passengers.rows.map((x) => x.id);

        await client.query(
          `UPDATE cab_pools
           SET seats_used=$2, luggage_used=$3, stops=$4::jsonb, updated_at=now()
           WHERE id=$1`,
          [req.assigned_pool_id, seatsUsed, luggageUsed, JSON.stringify(stops)]
        );
      }

      const cancelled = await RequestRepo.cancel(client, requestId);
      return cancelled;
    });
  }
}
