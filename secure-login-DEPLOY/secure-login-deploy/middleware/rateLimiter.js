const rateLimit = require('express-rate-limit');

// ── General API rate limiter ────────────────────────────────────
const generalLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 min
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP. Please try again after 15 minutes.',
  },
  handler: (req, res, next, options) => {
    if (req.accepts('html')) {
      return res.status(429).render('error', {
        title: 'Too Many Requests',
        message: 'Too many requests from your IP. Please wait 15 minutes before trying again.',
        statusCode: 429,
      });
    }
    res.status(429).json(options.message);
  },
});

// ── Strict login rate limiter ───────────────────────────────────
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: parseInt(process.env.LOGIN_RATE_LIMIT_MAX) || 5,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, // Don't count successful logins
  message: {
    success: false,
    message: 'Too many login attempts. Please try again after 15 minutes.',
  },
  handler: (req, res, next, options) => {
    if (req.accepts('html')) {
      return res.status(429).render('auth/login', {
        title: 'Login',
        error: 'Too many login attempts from this IP. Please wait 15 minutes.',
        formData: {},
        csrfToken: req.csrfToken ? req.csrfToken() : '',
      });
    }
    res.status(429).json(options.message);
  },
});

// ── Registration rate limiter ───────────────────────────────────
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Too many accounts created from this IP.',
  handler: (req, res, next, options) => {
    if (req.accepts('html')) {
      return res.status(429).render('auth/register', {
        title: 'Register',
        error: 'Too many registration attempts. Please try again later.',
        formData: {},
        csrfToken: req.csrfToken ? req.csrfToken() : '',
      });
    }
    res.status(429).json({ message: options.message });
  },
});

module.exports = { generalLimiter, loginLimiter, registerLimiter };
