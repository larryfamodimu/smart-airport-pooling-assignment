import { Request, Response, NextFunction } from "express";
import { MatchingService } from "./matching.service.js";

export class MatchingController {
  static async runOnce(_req: Request, res: Response, next: NextFunction) {
    try {
      const out = await MatchingService.runOnce();
      res.json(out);
    } catch (e) {
      next(e);
    }
  }
}
