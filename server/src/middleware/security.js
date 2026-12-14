import helmet from "helmet";
import { env } from "../config/env.js";

const styleSources = ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"];
const fontSources = ["'self'", "https://fonts.gstatic.com"];

/**
 * Strict, explicit security headers. Inline styles are required because the
 * React components use the `style` prop for small layout adjustments; no
 * inline scripts are ever allowed.
 */
export const securityHeaders = helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      baseUri: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: styleSources,
      fontSrc: fontSources,
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      formAction: ["'self'"],
      frameSrc: ["'none'"],
      upgradeInsecureRequests: env.isProduction ? [] : null
    }
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "same-site" },
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  hsts: env.isProduction ? { maxAge: 15552000, includeSubDomains: true } : false
});
