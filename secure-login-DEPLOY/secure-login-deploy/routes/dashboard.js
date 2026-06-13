const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');

// ── GET /dashboard ─────────────────────────────────────────────
router.get('/', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);
    const welcome = req.query.welcome === 'true';

    res.render('dashboard/index', {
      title: 'Dashboard',
      user,
      welcome,
      stats: {
        lastLogin: user.lastLogin
          ? new Date(user.lastLogin).toLocaleString()
          : 'First login',
        accountAge: Math.floor((Date.now() - user.createdAt) / (1000 * 60 * 60 * 24)),
        twoFactorEnabled: user.twoFactorEnabled,
      },
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Unable to load dashboard.',
      statusCode: 500,
    });
  }
});

// ── GET /dashboard/profile ─────────────────────────────────────
router.get('/profile', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);
    res.render('dashboard/profile', {
      title: 'My Profile',
      user,
      success: req.query.updated ? 'Profile updated successfully!' : null,
      error: null,
      csrfToken: req.csrfToken(),
    });
  } catch (err) {
    res.redirect('/dashboard');
  }
});

// ── POST /dashboard/profile ────────────────────────────────────
router.post('/profile', requireAuth, async (req, res) => {
  try {
    const { name } = req.body;

    if (!name || name.trim().length < 2) {
      const user = await User.findById(req.session.userId);
      return res.render('dashboard/profile', {
        title: 'My Profile',
        user,
        error: 'Name must be at least 2 characters.',
        success: null,
        csrfToken: req.csrfToken(),
      });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.session.userId,
      { name: name.trim() },
      { new: true }
    );

    req.session.userName = updatedUser.name;
    res.redirect('/dashboard/profile?updated=true');
  } catch (err) {
    console.error('Profile update error:', err);
    res.redirect('/dashboard/profile');
  }
});

// ── GET /dashboard/security ────────────────────────────────────
router.get('/security', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);
    const message = req.query.twofa === 'enabled'
      ? 'Two-factor authentication enabled successfully!'
      : req.query.twofa === 'disabled'
      ? 'Two-factor authentication has been disabled.'
      : null;

    res.render('dashboard/security', {
      title: 'Security Settings',
      user,
      success: message,
      error: null,
      csrfToken: req.csrfToken(),
    });
  } catch (err) {
    res.redirect('/dashboard');
  }
});

// ── POST /dashboard/change-password ───────────────────────────
router.post('/change-password', requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmNewPassword } = req.body;
    const user = await User.findByEmailWithPassword(req.session.userEmail);

    const renderError = async (msg) => {
      const freshUser = await User.findById(req.session.userId);
      return res.status(400).render('dashboard/security', {
        title: 'Security Settings',
        user: freshUser,
        error: msg,
        success: null,
        csrfToken: req.csrfToken(),
      });
    };

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      return renderError('All password fields are required.');
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return renderError('Current password is incorrect.');
    }

    if (newPassword.length < 8) {
      return renderError('New password must be at least 8 characters.');
    }

    const strongPassword = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/.test(newPassword);
    if (!strongPassword) {
      return renderError('Password must include uppercase, lowercase, number, and special character.');
    }

    if (newPassword !== confirmNewPassword) {
      return renderError('New passwords do not match.');
    }

    user.password = newPassword;
    await user.save();

    // Invalidate all other sessions by regenerating
    req.session.regenerate((err) => {
      if (err) throw err;
      req.session.userId = user._id.toString();
      req.session.userName = user.name;
      req.session.userEmail = user.email;
      req.session.userRole = user.role;
      req.session.twoFactorEnabled = user.twoFactorEnabled;
      req.session.twoFactorVerified = true;
      req.session.save(() => {
        res.redirect('/dashboard/security?twofa=pwchanged');
      });
    });
  } catch (err) {
    console.error('Change password error:', err);
    res.redirect('/dashboard/security');
  }
});

module.exports = router;
