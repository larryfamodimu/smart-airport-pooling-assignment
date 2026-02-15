import { Router } from "express";
import { RequestController } from "./modules/requests/request.controller.js";
import { PoolController } from "./modules/pools/pool.controller.js";
import { MatchingController } from "./modules/matching/matching.controller.js";

export const routes = Router();

routes.post("/requests", RequestController.create);
routes.post("/requests/:id/cancel", RequestController.cancel);

routes.get("/pools/:id", PoolController.getOne);

routes.post("/matching/run-once", MatchingController.runOnce);
