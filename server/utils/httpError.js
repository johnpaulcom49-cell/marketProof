export class HttpError extends Error {
  constructor(status, code, message, details = undefined, options = {}) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.expose = options.expose ?? status < 500;
    this.retryAfter = options.retryAfter;
    this.provider = options.provider;
  }
}

export const badRequest = (message, details) =>
  new HttpError(400, "bad_request", message, details);

export const notFound = (message, details) =>
  new HttpError(404, "not_found", message, details);

export const upstreamError = (message, details) =>
  new HttpError(502, "upstream_error", message, details, { expose: true });

export const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};
