import { ZodSchema } from "zod";
import { AppError } from "./errors.js";

export function validate<T>(schema: ZodSchema<T>, data: unknown): T {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new AppError("Validation error", 422, parsed.error.flatten());
  }
  return parsed.data;
}
