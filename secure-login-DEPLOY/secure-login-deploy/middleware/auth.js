/**
 * Authentication & Authorization Middleware
 */

// ── Require authenticated session ──────────────────────────────
const requireAuth = (req, res, next) => {
  if (!req.session || !req.session.userId) {
    req.session.returnTo = req.originalUrl;
    return res.redirect('/auth/login?message=Please log in to continue');
  }
  next();
};

// ── Redirect if already logged in ──────────────────────────────
const redirectIfAuth = (req, res, next) => {
  if (req.session && req.session.userId) {
    return res.redirect('/dashboard');
  }
  next();
};

// ── Require admin role ──────────────────────────────────────────
const requireAdmin = (req, res, next) => {
  if (!req.session || !req.session.userId) {
    return res.redirect('/auth/login');
  }
  if (req.session.userRole !== 'admin') {
    return res.status(403).render('error', {
      title: 'Access Denied',
      message: 'You do not have permission to access this page.',
      statusCode: 403,
    });
  }
  next();
};

// ── Attach user to res.locals for views ────────────────────────
const attachUser = (req, res, next) => {
  res.locals.user = req.session.userId
    ? {
        id: req.session.userId,
        name: req.session.userName,
        email: req.session.userEmail,
        role: req.session.userRole,
        twoFactorEnabled: req.session.twoFactorEnabled,
      }
    : null;
  res.locals.isAuthenticated = !!req.session.userId;
  next();
};

module.exports = { requireAuth, redirectIfAuth, requireAdmin, attachUser };
