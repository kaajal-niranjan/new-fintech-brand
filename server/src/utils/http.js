export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static badRequest(message = "Invalid request.", details) {
    return new ApiError(400, "BAD_REQUEST", message, details);
  }

  static unauthorized(message = "Authentication required.") {
    return new ApiError(401, "UNAUTHORIZED", message);
  }

  static forbidden(message = "You do not have permission to do that.") {
    return new ApiError(403, "FORBIDDEN", message);
  }

  static notFound(message = "Not found.") {
    return new ApiError(404, "NOT_FOUND", message);
  }

  static conflict(message = "That action conflicts with the current state.") {
    return new ApiError(409, "CONFLICT", message);
  }

  static tooMany(message = "Too many requests. Please wait and try again.") {
    return new ApiError(429, "RATE_LIMITED", message);
  }
}

export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export const ok = (res, data, status = 200) => res.status(status).json({ data });

export const pageParams = (query, defaults = {}) => {
  const limit = Math.min(100, Math.max(1, Number(query.limit) || defaults.limit || 25));
  const offset = Math.max(0, Number(query.offset) || 0);
  return { limit, offset };
};
