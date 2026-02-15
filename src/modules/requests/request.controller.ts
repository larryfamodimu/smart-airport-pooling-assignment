import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { validate } from "../../shared/validate.js";
import { RequestService } from "./request.service.js";

const CreateSchema = z.object({
  idempotencyKey: z.string().min(4),
  passengerName: z.string().min(2),
  pickupLat: z.number(),
  pickupLng: z.number(),
  seatsRequired: z.number().int().min(1).max(4),
  luggageUnits: z.number().int().min(0).max(20),
  pickupTime: z.string().datetime(),
  detourTolerancePct: z.number().min(0).max(2)
});

export class RequestController {
  static async create(req: Request, res: Response, next: NextFunction) {
    try {
      const body = validate(CreateSchema, req.body);
      const created = await RequestService.create(body);
      res.status(201).json(created);
    } catch (e) {
      next(e);
    }
  }

  static async cancel(req: Request, res: Response, next: NextFunction) {
    try {
      const body = req.body ?? {};
      const reason = typeof body.reason === "string" ? body.reason : undefined;
      const requestId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const cancelled = await RequestService.cancel(requestId, reason);
      res.json(cancelled);
    } catch (e) {
      next(e);
    }
  }
}
