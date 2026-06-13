# 🔐 Secure Login System

A production-ready, beginner-friendly authentication system built with **Node.js**, **Express**, **MongoDB**, and modern security best practices.

---

## ✨ Features

| Feature | Details |
|---|---|
| 🔑 Registration & Login | Input validation, bcrypt password hashing |
| 🛡️ Session Management | MongoDB-backed sessions with express-session |
| 📱 Two-Factor Auth (2FA) | TOTP via Google Authenticator (optional) |
| 🚦 Rate Limiting | Brute-force protection on login & registration |
| 🔒 Security Headers | Helmet.js CSP, HSTS, X-Frame-Options |
| 🧹 Input Sanitization | NoSQL injection & XSS prevention |
| 🎫 CSRF Protection | Token-based CSRF with csurf |
| 🔐 Account Lockout | Auto-locks after 5 failed login attempts |
| 📊 Dashboard | Protected route with account stats |
| 🌐 Responsive UI | Dark professional design, mobile-ready |

---

## 📁 Project Structure

```
secure-login-system/
├── server.js                 # Main entry point
├── package.json
├── .env                      # Environment variables (create from .env.example)
├── .env.example              # Template — copy to .env
├── .gitignore
│
├── models/
│   └── User.js               # Mongoose schema with bcrypt hooks
│
├── routes/
│   ├── auth.js               # Register, Login, Logout, 2FA
│   └── dashboard.js          # Protected dashboard routes
│
├── middleware/
│   ├── auth.js               # requireAuth, redirectIfAuth, attachUser
│   ├── rateLimiter.js        # Rate limiting configurations
│   └── validation.js        # express-validator rules
│
├── views/                    # EJS templates
│   ├── auth/
│   │   ├── login.ejs
│   │   ├── register.ejs
│   │   ├── 2fa-verify.ejs
│   │   └── 2fa-setup.ejs
│   ├── dashboard/
│   │   ├── index.ejs
│   │   ├── profile.ejs
│   │   └── security.ejs
│   ├── partials/
│   │   ├── head.ejs
│   │   ├── navbar.ejs
│   │   └── footer.ejs
│   └── error.ejs
│
└── public/
    ├── css/style.css         # Dark professional UI
    └── js/main.js            # Client-side interactions
```

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** v18+ → [nodejs.org](https://nodejs.org)
- **MongoDB** v6+ (local or [MongoDB Atlas](https://www.mongodb.com/atlas))
- **npm** (comes with Node.js)

### 1. Clone & Install

```bash
# Clone the repository
git clone https://github.com/yourname/secure-login-system.git
cd secure-login-system

# Install all dependencies
npm install
```

### 2. Configure Environment

```bash
# Copy the example env file
cp .env.example .env
```

Now edit `.env` with your values:

```env
PORT=3000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/secure_login_db
SESSION_SECRET=your_super_long_random_secret_here
```

**Generate a strong session secret:**
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### 3. Start MongoDB

**Local MongoDB:**
```bash
# macOS with Homebrew
brew services start mongodb-community

# Ubuntu/Debian
sudo systemctl start mongod

# Windows
net start MongoDB
```

**Or use MongoDB Atlas (cloud)** — free tier available at [mongodb.com/atlas](https://www.mongodb.com/atlas)

### 4. Run the Application

```bash
# Development (auto-restart on changes)
npm run dev

# Production
npm start
```

Open **http://localhost:3000** in your browser.

---

## 🔐 Security Architecture

### Password Security
```
User Input → bcrypt.hash (12 rounds) → Stored Hash
Login      → bcrypt.compare(input, hash) → ✓/✗
```
- **12 salt rounds** — strong enough for security, not too slow for UX
- Passwords **never stored in plain text**
- Password field `select: false` — never returned in queries

### Session Security
```
Login Success → session.regenerate() → new Session ID
              → Store: userId, name, email, role
              → Cookie: httpOnly, secure, sameSite=strict
```
- Sessions stored **encrypted in MongoDB** (not in-memory)
- Session ID rotated on login (prevents session fixation)
- `httpOnly` cookies — inaccessible to JavaScript
- `sameSite: strict` — blocks cross-site request forgery

### Rate Limiting
| Endpoint | Limit | Window |
|---|---|---|
| All routes | 100 requests | 15 minutes |
| POST /auth/login | 5 attempts | 15 minutes |
| POST /auth/register | 5 accounts | 1 hour |

### Account Lockout
- 5 failed login attempts → account locked for **2 hours**
- Reset automatically after lock period expires
- Successful login resets the counter

### Input Security
- **express-mongo-sanitize** — strips `$` operators (NoSQL injection)
- **xss-clean** — sanitizes HTML/JS in inputs (XSS)
- **express-validator** — validates type, length, format
- **Helmet.js** — sets 10+ security response headers

---

## 📱 Two-Factor Authentication Setup

1. Register and log in to your account
2. Navigate to **Dashboard → Quick Actions → Enable 2FA**
3. Install **Google Authenticator** or **Authy** on your phone
4. Scan the QR code shown on screen
5. Enter the 6-digit code to confirm
6. 2FA is now **enabled** for all future logins

**Supported apps:**
- Google Authenticator (iOS/Android)
- Authy (iOS/Android/Desktop)
- Microsoft Authenticator
- Any TOTP-compatible app

---

## 🌐 Deployment

### Deploy to Railway

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login and deploy
railway login
railway init
railway add --plugin mongodb
railway up
```

Set environment variables in Railway dashboard.

### Deploy to Render

1. Push to GitHub
2. New Web Service → connect repo
3. Build: `npm install`, Start: `npm start`
4. Add environment variables in Render dashboard
5. Add MongoDB Atlas URI as `MONGODB_URI`

### Deploy to Heroku

```bash
heroku create your-app-name
heroku config:set NODE_ENV=production
heroku config:set SESSION_SECRET=your_secret
heroku config:set MONGODB_URI=your_atlas_uri
git push heroku main
```

### Production Checklist

- [ ] Set `NODE_ENV=production`
- [ ] Use HTTPS (SSL certificate)
- [ ] Set strong, random `SESSION_SECRET` (64+ chars)
- [ ] Use MongoDB Atlas or managed MongoDB
- [ ] Set `cookie.secure = true` (automatic in production)
- [ ] Configure reverse proxy (nginx) if self-hosting
- [ ] Enable MongoDB authentication
- [ ] Set up logging (Winston, Pino)
- [ ] Configure backup strategy for MongoDB
- [ ] Review and tighten Content Security Policy

---

## 📦 Dependencies

| Package | Purpose |
|---|---|
| `express` | Web framework |
| `mongoose` | MongoDB ODM |
| `bcryptjs` | Password hashing |
| `express-session` | Session management |
| `connect-mongo` | MongoDB session store |
| `helmet` | Security headers |
| `express-validator` | Input validation |
| `express-rate-limit` | Rate limiting |
| `express-mongo-sanitize` | NoSQL injection prevention |
| `xss-clean` | XSS sanitization |
| `csurf` | CSRF protection |
| `speakeasy` | TOTP/2FA generation & verification |
| `qrcode` | QR code generation |
| `dotenv` | Environment variables |
| `ejs` | Templating engine |

---

## 🗄️ MongoDB Schema

```javascript
User {
  name:               String (2-50 chars)
  email:              String (unique, lowercase)
  password:           String (bcrypt hashed, hidden by default)
  role:               'user' | 'admin'
  isActive:           Boolean
  loginAttempts:      Number
  lockUntil:          Date
  lastLogin:          Date
  twoFactorEnabled:   Boolean
  twoFactorSecret:    String (hidden)
  twoFactorTempSecret:String (hidden)
  createdAt:          Date (auto)
  updatedAt:          Date (auto)
}
```

---

## 🔑 API Routes

| Method | Route | Auth | Description |
|---|---|---|---|
| GET | `/auth/register` | Public | Registration form |
| POST | `/auth/register` | Public | Create account |
| GET | `/auth/login` | Public | Login form |
| POST | `/auth/login` | Public | Authenticate user |
| POST | `/auth/logout` | Session | Destroy session |
| GET | `/auth/2fa/verify` | Partial | 2FA verification form |
| POST | `/auth/2fa/verify` | Partial | Verify TOTP token |
| GET | `/auth/2fa/setup` | Required | 2FA setup page |
| POST | `/auth/2fa/setup` | Required | Confirm 2FA setup |
| POST | `/auth/2fa/disable` | Required | Disable 2FA |
| GET | `/dashboard` | Required | Main dashboard |
| GET | `/dashboard/profile` | Required | Profile page |
| POST | `/dashboard/profile` | Required | Update profile |
| GET | `/dashboard/security` | Required | Security settings |
| POST | `/dashboard/change-password` | Required | Change password |

---

## 🐛 Troubleshooting

**MongoDB connection error:**
- Ensure MongoDB is running: `mongod --version`
- Check `MONGODB_URI` in `.env`
- Whitelist your IP in Atlas

**Session not persisting:**
- Check `SESSION_SECRET` is set
- Ensure MongoDB is connected (sessions stored there)

**CSRF token error:**
- Don't cache POST forms
- Ensure `_csrf` hidden input is in every form

**2FA not working:**
- Check device time is synced
- Use `window: 2` in `speakeasy.totp.verify` (already set)

---

## 📝 License

MIT — free to use, modify, and distribute.

---

Built with ❤️ and security-first thinking.
