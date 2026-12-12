import { validate } from "../utils/validation.js";
import { badRequest } from "../utils/httpError.js";

/** Validate a request section (body/query/params) with a Zod schema. */
export const validateRequest = (schema, source = "body") => (req, res, next) => {
  const result = validate(schema, req[source] ?? {});
  if (!result.success) {
    return next(
      badRequest(`Invalid ${source}`, {
        issues: result.issues,
      }),
    );
  }
  // Express 5 exposes req.query/params as getters in some versions; assign a
  // normalised copy on a separate property and mutate body/params directly.
  if (source === "body") req.body = result.data;
  else if (source === "params") req.params = result.data;
  else req.validatedQuery = result.data;
  return next();
};

export const parseIds = (value) =>
  String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 24);
