import { Request, Response, NextFunction } from "express";
import { PoolService } from "./pool.service.js";

export class PoolController {
  static async getOne(req: Request, res: Response, next: NextFunction) {
    try {
      const poolId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const data = await PoolService.getOne(poolId);
      res.json(data);
    } catch (e) {
      next(e);
    }
  }
}
