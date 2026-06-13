/**
 * ╔═══════════════════════════════════════════════════════════════╗
 * ║           SECURE LOGIN SYSTEM - server.js                     ║
 * ║   Node.js + Express + MongoDB + bcrypt + 2FA                  ║
 * ╚═══════════════════════════════════════════════════════════════╝
 */

'use strict';

// ── Load environment variables first ───────────────────────────
require('dotenv').config();

const express = require('express');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const mongoose = require('mongoose');
const helmet = require('helmet');
const mongoSanitize = require('express-mongo-sanitize');
const xssClean = require('xss-clean');
const csrf = require('csurf');
const path = require('path');

const { generalLimiter } = require('./middleware/rateLimiter');
const { attachUser } = require('./middleware/auth');
const authRoutes = require('./routes/auth');
const dashboardRoutes = require('./routes/dashboard');

const app = express();
const PORT = process.env.PORT || 3000;

// ══════════════════════════════════════════════════════════════
//  DATABASE CONNECTION
// ══════════════════════════════════════════════════════════════
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/secure_login_db', {
      serverSelectionTimeoutMS: 5000,
    });
    console.log('✅ MongoDB connected successfully');
  } catch (err) {
    console.error('❌ MongoDB connection error:', err.message);
    process.exit(1);
  }
};
connectDB();

// ══════════════════════════════════════════════════════════════
//  SECURITY HEADERS (Helmet)
// ══════════════════════════════════════════════════════════════
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'"],
        frameSrc: ["'none'"],
        objectSrc: ["'none'"],
        upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null,
      },
    },
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    crossOriginEmbedderPolicy: false,
  })
);

// ══════════════════════════════════════════════════════════════
//  TEMPLATE ENGINE
// ══════════════════════════════════════════════════════════════
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1); // For reverse proxies (nginx, heroku)

// ══════════════════════════════════════════════════════════════
//  BODY PARSING & STATIC FILES
// ══════════════════════════════════════════════════════════════
app.use(express.urlencoded({ extended: false, limit: '10kb' }));
app.use(express.json({ limit: '10kb' }));
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: process.env.NODE_ENV === 'production' ? '1d' : 0,
}));

// ══════════════════════════════════════════════════════════════
//  INPUT SANITIZATION
// ══════════════════════════════════════════════════════════════
app.use(mongoSanitize()); // Prevent NoSQL injection
app.use(xssClean());      // Sanitize XSS in body/query/params

// ══════════════════════════════════════════════════════════════
//  RATE LIMITING
// ══════════════════════════════════════════════════════════════
app.use(generalLimiter);

// ══════════════════════════════════════════════════════════════
//  SESSION CONFIGURATION
// ══════════════════════════════════════════════════════════════
const sessionStore = MongoStore.create({
  mongoUrl: process.env.MONGODB_URI || 'mongodb://localhost:27017/secure_login_db',
  collectionName: 'sessions',
  ttl: (parseInt(process.env.SESSION_MAX_AGE) || 86400000) / 1000, // Convert ms to seconds
  autoRemove: 'native',
  crypto: {
    secret: process.env.SESSION_SECRET || 'change-this-secret',
  },
});

app.use(
  session({
    name: process.env.SESSION_NAME || 'secureLoginSession',
    secret: process.env.SESSION_SECRET || 'change-this-secret-in-production',
    resave: false,
    saveUninitialized: false,
    store: sessionStore,
    cookie: {
      httpOnly: true,                                          // Prevent JS access
      secure: process.env.NODE_ENV === 'production',          // HTTPS only in production
      sameSite: 'strict',                                      // CSRF protection
      maxAge: parseInt(process.env.SESSION_MAX_AGE) || 86400000, // 24h default
    },
  })
);

// ══════════════════════════════════════════════════════════════
//  CSRF PROTECTION
// ══════════════════════════════════════════════════════════════
const csrfProtection = csrf({ cookie: false }); // Uses session-based CSRF
app.use(csrfProtection);

// CSRF error handler
app.use((err, req, res, next) => {
  if (err.code === 'EBADCSRFTOKEN') {
    return res.status(403).render('error', {
      title: 'Forbidden',
      message: 'Form session expired or invalid. Please go back and try again.',
      statusCode: 403,
    });
  }
  next(err);
});

// ══════════════════════════════════════════════════════════════
//  ATTACH USER TO VIEWS
// ══════════════════════════════════════════════════════════════
app.use(attachUser);

// Global locals for all views
app.use((req, res, next) => {
  res.locals.appName = process.env.APP_NAME || 'SecureAuth';
  res.locals.currentPath = req.path;
  next();
});

// ══════════════════════════════════════════════════════════════
//  ROUTES
// ══════════════════════════════════════════════════════════════
app.get('/', (req, res) => {
  if (req.session.userId) return res.redirect('/dashboard');
  res.redirect('/auth/login');
});

app.use('/auth', authRoutes);
app.use('/dashboard', dashboardRoutes);

// ── 404 Handler ────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).render('error', {
    title: 'Page Not Found',
    message: "The page you're looking for doesn't exist.",
    statusCode: 404,
  });
});

// ── Global Error Handler ───────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);

  if (err.code === 'EBADCSRFTOKEN') {
    return res.status(403).render('error', {
      title: 'Forbidden',
      message: 'Invalid form submission. Please try again.',
      statusCode: 403,
    });
  }

  const statusCode = err.status || err.statusCode || 500;
  const message =
    process.env.NODE_ENV === 'development'
      ? err.message
      : 'An unexpected error occurred. Please try again.';

  res.status(statusCode).render('error', {
    title: 'Server Error',
    message,
    statusCode,
  });
});

// ══════════════════════════════════════════════════════════════
//  START SERVER
// ══════════════════════════════════════════════════════════════
app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════╗
║        🔐 Secure Login System Running        ║
╠══════════════════════════════════════════════╣
║  URL:         http://localhost:${PORT}           ║
║  Environment: ${(process.env.NODE_ENV || 'development').padEnd(30)}║
║  Database:    MongoDB (Mongoose)             ║
╚══════════════════════════════════════════════╝
  `);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  mongoose.connection.close(() => {
    console.log('MongoDB connection closed.');
    process.exit(0);
  });
});

module.exports = app;
