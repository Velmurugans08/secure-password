const express = require('express');
const router = express.Router();
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const User = require('../models/User');
const { requireAuth, redirectIfAuth } = require('../middleware/auth');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimiter');
const {
  registerValidation,
  loginValidation,
  twoFactorValidation,
  handleValidationErrors,
} = require('../middleware/validation');

// ── GET /auth/register ─────────────────────────────────────────
router.get('/register', redirectIfAuth, (req, res) => {
  res.render('auth/register', {
    title: 'Create Account',
    error: null,
    errors: [],
    formData: {},
    csrfToken: req.csrfToken(),
  });
});

// ── POST /auth/register ────────────────────────────────────────
router.post(
  '/register',
  redirectIfAuth,
  registerLimiter,
  registerValidation,
  handleValidationErrors('auth/register', { title: 'Create Account' }),
  async (req, res) => {
    try {
      const { name, email, password } = req.body;

      // Check if email already exists
      const existingUser = await User.findOne({ email: email.toLowerCase() });
      if (existingUser) {
        return res.status(409).render('auth/register', {
          title: 'Create Account',
          error: 'An account with this email already exists.',
          errors: [],
          formData: { name, email },
          csrfToken: req.csrfToken(),
        });
      }

      // Create new user (password hashed via pre-save hook)
      const user = await User.create({ name, email, password });

      // Auto-login after registration
      req.session.regenerate((err) => {
        if (err) throw err;
        req.session.userId = user._id.toString();
        req.session.userName = user.name;
        req.session.userEmail = user.email;
        req.session.userRole = user.role;
        req.session.twoFactorEnabled = user.twoFactorEnabled;
        req.session.twoFactorVerified = true; // No 2FA yet

        req.session.save((err) => {
          if (err) throw err;
          res.redirect('/dashboard?welcome=true');
        });
      });
    } catch (err) {
      console.error('Registration error:', err);
      res.status(500).render('auth/register', {
        title: 'Create Account',
        error: 'Something went wrong. Please try again.',
        errors: [],
        formData: { name: req.body.name, email: req.body.email },
        csrfToken: req.csrfToken(),
      });
    }
  }
);

// ── GET /auth/login ────────────────────────────────────────────
router.get('/login', redirectIfAuth, (req, res) => {
  const message = req.query.message || null;
  res.render('auth/login', {
    title: 'Sign In',
    error: message,
    formData: {},
    csrfToken: req.csrfToken(),
  });
});

// ── POST /auth/login ───────────────────────────────────────────
router.post(
  '/login',
  redirectIfAuth,
  loginLimiter,
  loginValidation,
  handleValidationErrors('auth/login', { title: 'Sign In' }),
  async (req, res) => {
    try {
      const { email, password } = req.body;

      // Get user with password field
      const user = await User.findByEmailWithPassword(email);

      if (!user) {
        return res.status(401).render('auth/login', {
          title: 'Sign In',
          error: 'Invalid email or password.',
          formData: { email },
          csrfToken: req.csrfToken(),
        });
      }

      // Check if account is active
      if (!user.isActive) {
        return res.status(403).render('auth/login', {
          title: 'Sign In',
          error: 'Your account has been deactivated. Please contact support.',
          formData: { email },
          csrfToken: req.csrfToken(),
        });
      }

      // Check if account is locked
      if (user.isLocked) {
        const unlockTime = Math.ceil((user.lockUntil - Date.now()) / (1000 * 60));
        return res.status(423).render('auth/login', {
          title: 'Sign In',
          error: `Account locked due to too many failed attempts. Try again in ${unlockTime} minutes.`,
          formData: { email },
          csrfToken: req.csrfToken(),
        });
      }

      // Verify password
      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        await user.incrementLoginAttempts();
        const remaining = 5 - (user.loginAttempts + 1);
        const msg = remaining > 0
          ? `Invalid email or password. ${remaining} attempt${remaining !== 1 ? 's' : ''} remaining.`
          : 'Invalid email or password. Account will be locked.';

        return res.status(401).render('auth/login', {
          title: 'Sign In',
          error: msg,
          formData: { email },
          csrfToken: req.csrfToken(),
        });
      }

      // Successful password — handle 2FA if enabled
      if (user.twoFactorEnabled) {
        // Store partial auth in session
        req.session.pendingUserId = user._id.toString();
        req.session.pendingUserName = user.name;
        req.session.pendingUserEmail = user.email;
        req.session.pendingUserRole = user.role;

        req.session.save((err) => {
          if (err) throw err;
          return res.redirect('/auth/2fa/verify');
        });
      } else {
        // Full login
        await user.resetLoginAttempts();

        req.session.regenerate((err) => {
          if (err) throw err;
          req.session.userId = user._id.toString();
          req.session.userName = user.name;
          req.session.userEmail = user.email;
          req.session.userRole = user.role;
          req.session.twoFactorEnabled = user.twoFactorEnabled;
          req.session.twoFactorVerified = true;

          req.session.save((err) => {
            if (err) throw err;
            const returnTo = req.session.returnTo || '/dashboard';
            delete req.session.returnTo;
            res.redirect(returnTo);
          });
        });
      }
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).render('auth/login', {
        title: 'Sign In',
        error: 'Something went wrong. Please try again.',
        formData: { email: req.body.email },
        csrfToken: req.csrfToken(),
      });
    }
  }
);

// ── GET /auth/2fa/verify ───────────────────────────────────────
router.get('/2fa/verify', (req, res) => {
  if (!req.session.pendingUserId) {
    return res.redirect('/auth/login');
  }
  res.render('auth/2fa-verify', {
    title: 'Two-Factor Authentication',
    error: null,
    csrfToken: req.csrfToken(),
  });
});

// ── POST /auth/2fa/verify ──────────────────────────────────────
router.post(
  '/2fa/verify',
  twoFactorValidation,
  async (req, res) => {
    if (!req.session.pendingUserId) {
      return res.redirect('/auth/login');
    }

    try {
      const { token } = req.body;
      const user = await User.findByEmailWithPassword(req.session.pendingUserEmail);

      if (!user) {
        return res.redirect('/auth/login');
      }

      const verified = speakeasy.totp.verify({
        secret: user.twoFactorSecret,
        encoding: 'base32',
        token: token,
        window: 2, // Allow 1-step clock drift
      });

      if (!verified) {
        return res.status(401).render('auth/2fa-verify', {
          title: 'Two-Factor Authentication',
          error: 'Invalid verification code. Please try again.',
          csrfToken: req.csrfToken(),
        });
      }

      // Complete login
      await user.resetLoginAttempts();
      const pendingId = req.session.pendingUserId;
      const pendingName = req.session.pendingUserName;
      const pendingEmail = req.session.pendingUserEmail;
      const pendingRole = req.session.pendingUserRole;

      req.session.regenerate((err) => {
        if (err) throw err;
        req.session.userId = pendingId;
        req.session.userName = pendingName;
        req.session.userEmail = pendingEmail;
        req.session.userRole = pendingRole;
        req.session.twoFactorEnabled = true;
        req.session.twoFactorVerified = true;

        req.session.save((err) => {
          if (err) throw err;
          res.redirect('/dashboard');
        });
      });
    } catch (err) {
      console.error('2FA verify error:', err);
      res.status(500).render('auth/2fa-verify', {
        title: 'Two-Factor Authentication',
        error: 'Verification failed. Please try again.',
        csrfToken: req.csrfToken(),
      });
    }
  }
);

// ── GET /auth/2fa/setup ────────────────────────────────────────
router.get('/2fa/setup', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);
    if (user.twoFactorEnabled) {
      return res.redirect('/dashboard/security');
    }

    // Generate a new secret
    const secret = speakeasy.generateSecret({
      name: `${process.env.APP_NAME || 'SecureAuth'} (${user.email})`,
      length: 20,
    });

    // Save temp secret
    await User.findByIdAndUpdate(user._id, { twoFactorTempSecret: secret.base32 });

    // Generate QR code
    const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url);

    res.render('auth/2fa-setup', {
      title: 'Enable Two-Factor Authentication',
      qrCodeUrl,
      manualKey: secret.base32,
      error: null,
      csrfToken: req.csrfToken(),
    });
  } catch (err) {
    console.error('2FA setup error:', err);
    res.redirect('/dashboard/security');
  }
});

// ── POST /auth/2fa/setup ───────────────────────────────────────
router.post('/2fa/setup', requireAuth, twoFactorValidation, async (req, res) => {
  try {
    const { token } = req.body;
    const user = await User.findByEmailWithPassword(req.session.userEmail);

    const verified = speakeasy.totp.verify({
      secret: user.twoFactorTempSecret,
      encoding: 'base32',
      token: token,
      window: 2,
    });

    if (!verified) {
      // Re-render setup with error
      const secret = speakeasy.generateSecret({
        name: `${process.env.APP_NAME || 'SecureAuth'} (${user.email})`,
      });
      await User.findByIdAndUpdate(user._id, { twoFactorTempSecret: secret.base32 });
      const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url);

      return res.status(401).render('auth/2fa-setup', {
        title: 'Enable Two-Factor Authentication',
        qrCodeUrl,
        manualKey: secret.base32,
        error: 'Invalid code. Please scan again and try.',
        csrfToken: req.csrfToken(),
      });
    }

    // Enable 2FA
    await User.findByIdAndUpdate(user._id, {
      twoFactorEnabled: true,
      twoFactorSecret: user.twoFactorTempSecret,
      $unset: { twoFactorTempSecret: 1 },
    });

    req.session.twoFactorEnabled = true;
    res.redirect('/dashboard/security?twofa=enabled');
  } catch (err) {
    console.error('2FA confirm error:', err);
    res.redirect('/auth/2fa/setup');
  }
});

// ── POST /auth/2fa/disable ─────────────────────────────────────
router.post('/2fa/disable', requireAuth, async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.session.userId, {
      twoFactorEnabled: false,
      $unset: { twoFactorSecret: 1, twoFactorTempSecret: 1 },
    });
    req.session.twoFactorEnabled = false;
    res.redirect('/dashboard/security?twofa=disabled');
  } catch (err) {
    console.error('Disable 2FA error:', err);
    res.redirect('/dashboard/security');
  }
});

// ── POST /auth/logout ──────────────────────────────────────────
router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('Session destroy error:', err);
    }
    res.clearCookie(process.env.SESSION_NAME || 'secureLoginSession');
    res.redirect('/auth/login?message=You have been logged out successfully.');
  });
});

module.exports = router;
