import rateLimit from 'express-rate-limit';

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'Too many failed login or signup attempts. Please wait 15 minutes and try again.',
  },
});

export const pinLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 15,
  // Only count wrong/malformed PIN attempts so busy staff on cafe Wi-Fi are never locked out
  skipSuccessfulRequests: true,
  requestWasSuccessful: (_req, res) => res.statusCode !== 401 && res.statusCode !== 400,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'Too many wrong PIN attempts. Please wait 15 minutes and try again.',
  },
});
