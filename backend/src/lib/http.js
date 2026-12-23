import { z } from "zod";

export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export const badRequest = (msg, extra) => new HttpError(400, msg, extra);
export const unauthorized = (msg = "Please log in") => new HttpError(401, msg);
export const forbidden = (msg = "You don't have access to this") => new HttpError(403, msg);
export const notFound = (msg = "Not found") => new HttpError(404, msg);
export const conflict = (msg, extra) => new HttpError(409, msg, extra);
export const tooMany = (msg, extra) => new HttpError(429, msg, extra);

/** Parse with a zod schema or throw a 422 with per-field messages. */
export function parse(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new HttpError(422, "Please check the highlighted fields", {
      fields: z.flattenError(result.error).fieldErrors,
    });
  }
  return result.data;
}

/**
 * Schema for PATCH bodies: every field optional and, unlike zod's .partial(),
 * no defaults filled in — a field that isn't sent must stay untouched.
 */
export function patchOf(objectSchema) {
  const shape = Object.fromEntries(
    Object.entries(objectSchema.shape).map(([key, field]) => [key, (field instanceof z.ZodDefault ? field.unwrap() : field).optional()]),
  );
  return z.object(shape);
}

export const idParam = z.coerce.number().int().positive();
export const uuidParam = z.uuid();
