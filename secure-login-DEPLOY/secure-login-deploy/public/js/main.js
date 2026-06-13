/**
 * Secure Login System — main.js
 * Client-side interactions and UX enhancements
 */

(function () {
  'use strict';

  // ── Toggle password visibility ────────────────────────────
  document.querySelectorAll('.toggle-password').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target;
      const input = document.getElementById(targetId);
      if (!input) return;

      if (input.type === 'password') {
        input.type = 'text';
        btn.setAttribute('aria-label', 'Hide password');
      } else {
        input.type = 'password';
        btn.setAttribute('aria-label', 'Show password');
      }
    });
  });

  // ── Password strength meter ───────────────────────────────
  const passwordInput = document.getElementById('password');
  const strengthFill = document.getElementById('strengthFill');
  const strengthLabel = document.getElementById('strengthLabel');

  if (passwordInput && strengthFill && strengthLabel) {
    passwordInput.addEventListener('input', () => {
      const pw = passwordInput.value;
      const score = getPasswordScore(pw);
      updateStrengthUI(score);
    });
  }

  function getPasswordScore(pw) {
    if (!pw) return 0;
    let score = 0;
    if (pw.length >= 8)  score++;
    if (pw.length >= 12) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[a-z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[@$!%*?&^#()_\-+=[\]{}|;',.<>?/`~"\\]/.test(pw)) score++;
    return Math.min(score, 5);
  }

  function updateStrengthUI(score) {
    const levels = [
      { pct: '0%',   color: 'transparent', label: '',          labelColor: '' },
      { pct: '20%',  color: '#ef4444',     label: 'Very Weak', labelColor: '#ef4444' },
      { pct: '40%',  color: '#f97316',     label: 'Weak',      labelColor: '#f97316' },
      { pct: '60%',  color: '#eab308',     label: 'Fair',      labelColor: '#eab308' },
      { pct: '80%',  color: '#84cc16',     label: 'Good',      labelColor: '#84cc16' },
      { pct: '100%', color: '#22c55e',     label: 'Strong',    labelColor: '#22c55e' },
    ];
    const level = levels[score];
    strengthFill.style.width = level.pct;
    strengthFill.style.background = level.color;
    strengthLabel.textContent = level.label;
    strengthLabel.style.color = level.labelColor;
  }

  // ── Confirm password match indicator ─────────────────────
  const confirmInput = document.getElementById('confirmPassword');
  const matchHint = document.getElementById('matchHint');

  if (passwordInput && confirmInput && matchHint) {
    const checkMatch = () => {
      const pw = passwordInput.value;
      const cpw = confirmInput.value;
      if (!cpw) {
        matchHint.textContent = '';
        return;
      }
      if (pw === cpw) {
        matchHint.textContent = '✓ Passwords match';
        matchHint.style.color = '#22c55e';
      } else {
        matchHint.textContent = '✗ Passwords do not match';
        matchHint.style.color = '#ef4444';
      }
    };
    confirmInput.addEventListener('input', checkMatch);
    passwordInput.addEventListener('input', checkMatch);
  }

  // ── Form submit: show spinner, disable button ─────────────
  const forms = document.querySelectorAll('.auth-form');
  forms.forEach((form) => {
    form.addEventListener('submit', () => {
      const btn = form.querySelector('#submitBtn');
      if (!btn) return;
      const btnText = btn.querySelector('.btn-text');
      const spinner = btn.querySelector('.btn-spinner');
      if (btnText) btnText.textContent = 'Please wait…';
      if (spinner) spinner.classList.remove('hidden');
      btn.disabled = true;
      // Safety: re-enable after 10s in case of error
      setTimeout(() => {
        btn.disabled = false;
        if (btnText) btnText.textContent = 'Sign In';
        if (spinner) spinner.classList.add('hidden');
      }, 10000);
    });
  });

  // ── OTP input: auto-format ─────────────────────────────────
  const otpInput = document.querySelector('.otp-input');
  if (otpInput) {
    otpInput.addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6);
    });
    // Auto-submit when 6 digits entered
    otpInput.addEventListener('input', (e) => {
      if (e.target.value.length === 6) {
        const form = e.target.closest('form');
        if (form) {
          setTimeout(() => form.submit(), 200);
        }
      }
    });
  }

  // ── Mobile navbar toggle ───────────────────────────────────
  const navToggle = document.getElementById('navToggle');
  const navMenu = document.getElementById('navMenu');

  if (navToggle && navMenu) {
    navToggle.addEventListener('click', () => {
      const isOpen = navMenu.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', String(isOpen));
    });

    // Close on outside click
    document.addEventListener('click', (e) => {
      if (!navToggle.contains(e.target) && !navMenu.contains(e.target)) {
        navMenu.classList.remove('open');
      }
    });
  }

  // ── Auto-dismiss alerts after 5 seconds ───────────────────
  document.querySelectorAll('.alert-dismissible').forEach((alert) => {
    setTimeout(() => {
      alert.style.opacity = '0';
      alert.style.transition = 'opacity 400ms ease';
      setTimeout(() => alert.remove(), 400);
    }, 5000);
  });

  // ── Prevent double form submission ─────────────────────────
  document.querySelectorAll('form').forEach((form) => {
    let submitted = false;
    form.addEventListener('submit', (e) => {
      if (submitted) {
        e.preventDefault();
        return;
      }
      submitted = true;
      // Reset after 5s (allow re-submission on page revisit)
      setTimeout(() => { submitted = false; }, 5000);
    });
  });

})();
