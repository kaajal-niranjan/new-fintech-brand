import { ZodError } from "zod";
import { ApiError } from "../utils/http.js";
import { logger } from "../config/logger.js";
import { env } from "../config/env.js";

export function notFoundHandler(req, res, next) {
  next(ApiError.notFound(`No route matches ${req.method} ${req.originalUrl}.`));
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  let status = 500;
  let code = "INTERNAL_ERROR";
  let message = "Something went wrong. Please try again.";
  let details;

  if (error instanceof ApiError) {
    status = error.status;
    code = error.code;
    message = error.message;
    details = error.details;
  } else if (error instanceof ZodError) {
    status = 400;
    code = "VALIDATION_ERROR";
    message = "Please check the highlighted fields.";
    details = error.flatten();
  } else if (error?.type === "entity.parse.failed") {
    status = 400;
    code = "INVALID_JSON";
    message = "The request body is not valid JSON.";
  } else if (error?.type === "entity.too.large") {
    status = 413;
    code = "PAYLOAD_TOO_LARGE";
    message = "The request body is too large.";
  }

  if (status >= 500) {
    logger.error({ err: error, path: req.originalUrl, method: req.method }, "Unhandled request error");
  }

  const body = { error: { code, message } };
  if (details && !env.isProduction) body.error.details = details;
  res.status(status).json(body);
}

export const apiNotFound = (req, res) =>
  res.status(404).json({ error: { code: "NOT_FOUND", message: "API endpoint not found." } });
