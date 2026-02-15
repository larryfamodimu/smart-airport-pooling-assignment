import { withTx } from "../../db.js";
import { config } from "../../config.js";
import { PoolRepo } from "../pools/pool.repo.js";
import { RequestRepo } from "../requests/request.repo.js";
import { CandidatePoolEval, MatchResult } from "./matching.types.js";
import { airportPoint, directDistanceKm, routeDistanceKm, withinRadiusKm, type Point } from "./matching.algorithms.js";
import { MatchingRepo } from "./matching.repo.js";
import { computePrice } from "./matching.pricing.js";

function zoneKeyFromLatLng(lat: number, lng: number): string {
  // coarse grid to reduce contention hot spots
  const cell = 0.02; // ~2km-ish
  const zLat = Math.floor(lat / cell);
  const zLng = Math.floor(lng / cell);
  return `${zLat}:${zLng}`;
}

export class MatchingService {
  static async runOnce(): Promise<MatchResult> {
    return withTx(async (client) => {
      const pending = await RequestRepo.pickOnePendingForUpdate(client);
      if (!pending) return { matched: false, reason: "NO_PENDING" };

      const zoneKey = zoneKeyFromLatLng(pending.pickup_lat, pending.pickup_lng);
      await MatchingRepo.advisoryLockBucketZone(client, pending.pickup_time_bucket, zoneKey);

      const candidates = await PoolRepo.candidatePoolsForUpdate(client, pending.pickup_time_bucket, config.maxCandidatePools);

      // Filter candidates quickly by radius: use first stop as rough "pool centroid"
      const pendingP: Point = { lat: pending.pickup_lat, lng: pending.pickup_lng };
      const airport = airportPoint();

      const feasibleEvals: CandidatePoolEval[] = [];

      for (const pool of candidates) {
        if (pool.seats_used + pending.seats_required > pool.seat_capacity) continue;
        if (pool.luggage_used + pending.luggage_units > pool.luggage_capacity) continue;

        // If pool empty -> always fits as new stop
        if (pool.stops.length === 0) {
          feasibleEvals.push({
            poolId: pool.id,
            newStops: [pending.id],
            distanceIncreaseKm: routeDistanceKm([pendingP], airport),
            seatsUsed: pool.seats_used + pending.seats_required,
            luggageUsed: pool.luggage_used + pending.luggage_units
          });
          continue;
        }

        // Load passenger pickups in this pool to evaluate route insertion
        const passengers = await PoolRepo.getPassengers(client, pool.id);
        const pickups: { id: string; p: Point; tol: number; directKm: number }[] = passengers.map((r: any) => {
          const p = { lat: Number(r.pickup_lat), lng: Number(r.pickup_lng) };
          return {
            id: r.id,
            p,
            tol: Number(r.detour_tolerance_pct),
            directKm: directDistanceKm(p, airport)
          };
        });

        // quick radius filter: compare pending to first pickup
        const first = pickups[0]?.p;
        if (first && !withinRadiusKm(pendingP, first, config.candidateRadiusKm)) continue;

        const currentStops = pickups.map((x) => x.id);
        const currentRoutePoints = pickups.map((x) => x.p);
        const currentDistance = routeDistanceKm(currentRoutePoints, airport);

        // try inserting pending at each position 0..S
        for (let pos = 0; pos <= pickups.length; pos++) {
          const newPickups = pickups.slice();
          newPickups.splice(pos, 0, {
            id: pending.id,
            p: pendingP,
            tol: Number(pending.detour_tolerance_pct),
            directKm: directDistanceKm(pendingP, airport)
          });

          const newRoutePts = newPickups.map((x) => x.p);
          const newDist = routeDistanceKm(newRoutePts, airport);

          // Detour check for each passenger:
          // Approximate routed distance for passenger i as distance from i stop to airport along route.
          // For fixed destination and ordered pickups, we can compute suffix distances in O(S).
          const suffix: number[] = new Array(newPickups.length).fill(0);
          // last stop to airport
          suffix[newPickups.length - 1] = directDistanceKm(newPickups[newPickups.length - 1].p, airport);
          for (let i = newPickups.length - 2; i >= 0; i--) {
            const seg = routeDistanceKm([newPickups[i].p, newPickups[i + 1].p], airport) - directDistanceKm(newPickups[i + 1].p, airport);
            // seg is just distance(i->i+1)
            suffix[i] = seg + suffix[i + 1];
          }

          let ok = true;
          for (let i = 0; i < newPickups.length; i++) {
            const directKm = newPickups[i].directKm;
            const routedKm = suffix[i];
            if (routedKm > directKm * (1 + newPickups[i].tol)) {
              ok = false;
              break;
            }
          }
          if (!ok) continue;

          feasibleEvals.push({
            poolId: pool.id,
            newStops: newPickups.map((x) => x.id),
            distanceIncreaseKm: newDist - currentDistance,
            seatsUsed: pool.seats_used + pending.seats_required,
            luggageUsed: pool.luggage_used + pending.luggage_units
          });
        }
      }

      let chosen: CandidatePoolEval | null = null;
      if (feasibleEvals.length > 0) {
        feasibleEvals.sort((a, b) => a.distanceIncreaseKm - b.distanceIncreaseKm);
        chosen = feasibleEvals[0];
      } else {
        // create new pool if none fits
        const newPool = await PoolRepo.createPool(client, pending.pickup_time_bucket, config.defaultSeatCapacity, config.defaultLuggageCapacity);
        chosen = {
          poolId: newPool.id,
          newStops: [pending.id],
          distanceIncreaseKm: 0,
          seatsUsed: pending.seats_required,
          luggageUsed: pending.luggage_units
        };
      }

      // attach passenger to pool + update usage/stops
      await PoolRepo.addPassenger(client, chosen.poolId, pending.id);
      await PoolRepo.updateUsageAndStops(client, chosen.poolId, chosen.seatsUsed, chosen.luggageUsed, chosen.newStops);

      // compute pricing snapshot
      const ds = await MatchingRepo.demandSupply(client, pending.pickup_time_bucket);
      const directKm = directDistanceKm({ lat: pending.pickup_lat, lng: pending.pickup_lng }, airport);
      const poolSizeAfter = chosen.newStops.length;

      const price = computePrice({
        directKm,
        luggageUnits: pending.luggage_units,
        poolSizeAfter,
        demand: ds.demand,
        supply: ds.supply
      });

      await RequestRepo.assign(client, pending.id, chosen.poolId, price);

      return { matched: true, requestId: pending.id, poolId: chosen.poolId, price, stops: chosen.newStops };
    });
  }
}
