# 🚀 Deploy in 5 Minutes

## Option A — Railway (Easiest, Free)
1. Go to https://railway.app → Sign up free
2. Click "New Project" → "Deploy from GitHub"
3. Push this folder to a GitHub repo first, then connect it
4. Railway auto-detects Node.js and deploys
5. Add these environment variables in Railway dashboard:
   - MONGODB_URI  → your MongoDB Atlas URI
   - SESSION_SECRET → any 64-char random string
   - NODE_ENV → production

## Option B — Render (Free Tier)
1. Go to https://render.com → Sign up free
2. New → Web Service → connect your GitHub repo
3. Build Command: npm install
4. Start Command: npm start
5. Add environment variables (same as above)

## Option C — Run Locally
1. Install Node.js from https://nodejs.org
2. Install MongoDB from https://www.mongodb.com or use Atlas (free cloud)
3. Open terminal in this folder and run:

   cp .env.example .env
   # Edit .env — add your MONGODB_URI and generate SESSION_SECRET:
   node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

   npm install
   npm start

4. Open http://localhost:3000

## Get a Free MongoDB Database (Atlas)
1. Go to https://www.mongodb.com/atlas
2. Sign up free → Create a free cluster
3. Click Connect → Drivers → Copy the URI
4. Replace <password> in the URI with your password
5. Paste it as MONGODB_URI in your .env or hosting dashboard
