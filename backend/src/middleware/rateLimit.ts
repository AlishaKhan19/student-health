import rateLimit from 'express-rate-limit';

function limiter(windowMs: number, limit: number, message: string) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message } },
  });
}

/** Generous general limit for normal API traffic. */
export const apiLimiter = limiter(60_000, 300, 'Too many requests. Please slow down.');

/** Strict limit for credential endpoints to slow brute-force attempts. */
export const loginLimiter = limiter(
  15 * 60_000,
  10,
  'Too many sign-in attempts. Please wait 15 minutes and try again.',
);

/** Write endpoints get a moderate limit to prevent accidental floods. */
export const writeLimiter = limiter(60_000, 120, 'Too many changes. Please slow down.');

/** Protects the free AI provider quota from accidental floods. */
export const assistantLimiter = limiter(60_000, 20, 'Too many assistant messages. Please slow down.');
