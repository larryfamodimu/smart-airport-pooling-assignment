import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import swaggerUi from "swagger-ui-express";
import fs from "node:fs";
import YAML from "yaml";
import { routes } from "./routes.js";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: "1mb" }));
  app.use(morgan("dev"));

  app.get("/health", (_req, res) => res.json({ ok: true }));

  const openapiRaw = fs.readFileSync(new URL("../openapi.yaml", import.meta.url), "utf-8");
  const openapiDoc = YAML.parse(openapiRaw);
  app.use("/docs", swaggerUi.serve, swaggerUi.setup(openapiDoc));

  app.use(routes);

  // error handler
  app.use((err: any, _req: any, res: any, _next: any) => {
    const status = err?.statusCode ?? 500;
    res.status(status).json({
      error: err?.message ?? "Internal error",
      details: err?.details
    });
  });

  return app;
}
