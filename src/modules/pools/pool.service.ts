import { withTx } from "../../db.js";
import { AppError } from "../../shared/errors.js";
import { PoolRepo } from "./pool.repo.js";

export class PoolService {
  static async getOne(poolId: string) {
    return withTx(async (client) => {
      const pool = await PoolRepo.get(client, poolId);
      if (!pool) throw new AppError("Pool not found", 404);

      const passengers = await PoolRepo.getPassengers(client, poolId);
      return { pool, passengers };
    });
  }
}
