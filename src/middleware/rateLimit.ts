import rateLimit from "express-rate-limit";

// Limiters are bypassed during tests. Integration tests hit /auth/login
// repeatedly by design and would otherwise trip the limiter and fail
// with 429 — a false failure unrelated to the behaviour under test.
// Reading process.env at request time (not module load) matters: Jest
// sets NODE_ENV=test before the app is imported.
const skipInTests = (): boolean => process.env.NODE_ENV === "test";

// 5 login attempts per 15 minutes, per IP.
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: skipInTests,
  message: { error: "Too many login attempts. Try again in 15 minutes." },
});

// 10 registrations per hour, per IP.
export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: skipInTests,
  message: { error: "Too many registration attempts. Try again later." },
});
