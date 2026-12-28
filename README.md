# TallyCup — Digital Stamp Card Prototype

**Live link:** [https://tallycup.onrender.com](https://tallycup.onrender.com)

TallyCup replaces paper stamp cards for cafes and restaurants. Customers scan a QR code on the counter and get a digital stamp card right in their phone browser — **no app download, no Apple/Google Wallet setup, no friction.**

---

## Features

1. **Owner account & setup** — Sign up, log in, and log out. Set your cafe name, reward text, stamps needed (`3` to `20`), and a 6-digit staff PIN.
2. **Owner dashboard** — Live counts of **Customers**, **Visits**, and **Rewards**, a **printable counter join QR poster**, and a **Cafe Settings** form.
3. **Customer join (no app)** — Customer scans the cafe QR, enters their name and 10-digit phone number, and immediately gets a web stamp card remembered by their phone (`localStorage`).
4. **Customer card page** — Shows stamps as circles, stamps remaining (or **"Reward ready!"**), and the customer's personal QR code for staff to scan.
5. **Staff stamping** — Staff scans the customer's QR with a normal phone camera, enters the 6-digit PIN, and taps **Add 1 Stamp**.
6. **Reward redemption** — When the card is full, staff enters the PIN and taps **Redeem Reward & Reset to 0**. The card restarts at zero and the reward count increments.

---

## Built-In Safety Rules

- **Max 1 stamp per card per hour** (prevents abuse).
- **Atomic stamping & redeeming** via MongoDB conditional `findOneAndUpdate`, so double taps can never count twice.
- **One card per phone number per cafe** (unique compound index `{ cafeId, phone }`). Typing someone else's phone number **never** reveals or opens their card.
- **Unguessable card tokens** (192-bit random `base64url` tokens in card & staff QR URLs).
- **Hashed passwords & PINs** with `bcryptjs` — never returned to the browser.
- **Rate limiting** (`express-rate-limit`) on failed login, signup, and wrong PIN attempts (correct PIN entries do not lock out busy staff on shared cafe Wi-Fi).
- **Accurate proxy handling** (`trust proxy`) so HTTPS cookies and rate limiting work behind Render.
- **Server-side input validation** on every endpoint.

---

## Tech Stack

- **Frontend:** React 18, Vite 6, React Router 6
- **Backend:** Node 20+, Express 4, Mongoose 8
- **Database:** MongoDB Atlas
- **Security & Utilities:** `bcryptjs`, `jsonwebtoken` (httpOnly cookie), `express-rate-limit`, `qrcode`, `cookie-parser`, `dotenv`
- **Deployment:** Single service (Express serves the built React app from `dist/`)

---

## Folder Structure

```text
STAMP/
├── server.js                 # Express server (API + serves built dist/)
├── models/
│   ├── Cafe.js               # Cafe owner account, reward & PIN hash
│   ├── Card.js               # Customer stamp card & secret token
│   └── Visit.js              # Stamp & reward redemption log
├── middleware/
│   ├── auth.js               # JWT cookie auth middleware
│   └── rateLimit.js          # Rate limiting for failed login / PIN attempts
├── routes/
│   ├── auth.js               # /api/auth/*
│   ├── cafe.js               # /api/cafe/*
│   ├── cards.js              # /api/join/:slug & /api/cards/:token
│   └── staff.js              # /api/staff/cards/:token/*
├── utils/
│   └── validation.js         # Shared server-side input validators
├── src/                      # React frontend
│   ├── main.jsx
│   ├── App.jsx
│   ├── api.js
│   ├── index.css
│   ├── components/Brand.jsx
│   └── pages/
│       ├── Home.jsx
│       ├── OwnerAuth.jsx
│       ├── Dashboard.jsx
│       ├── JoinCard.jsx
│       ├── CustomerCard.jsx
│       └── StaffAction.jsx
├── tests/
│   └── api.test.js           # Automated API test suite (17 tests)
├── .env.example              # Environment variable template
├── DEMO_SCRIPT.md            # 2-minute cafe-owner pitch & live demo script
└── vite.config.js
```

---

## Local Setup

1. **Install dependencies:**
   ```powershell
   npm install
   ```
2. **Create `.env` from `.env.example`:**
   ```env
   PORT=3000
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/tallycup?retryWrites=true&w=majority
   JWT_SECRET=<random-64-char-hex-string>
   TRUST_PROXY=0
   APP_URL=
   ```
   Generate a random `JWT_SECRET`:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
3. **Build and run:**
   ```powershell
   npm run build
   npm start
   ```
   Open [http://localhost:3000](http://localhost:3000).
   For frontend hot reload during development, use `npm run dev`.

4. **Run automated API tests:**
   ```powershell
   npm test
   ```
   *(Tests run against the database in `.env` and automatically clean up all test records afterwards.)*

---

## Deployment Notes (Render + MongoDB Atlas)

- **Build Command:** `npm install --include=dev && npm run build`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`
- **Required Environment Variables:**
  - `MONGODB_URI` — MongoDB Atlas connection string
  - `JWT_SECRET` — strong random secret
  - `TRUST_PROXY` — `1` on Render
  - `NODE_ENV` — `production`
  - `APP_URL` — `https://tallycup.onrender.com` (no trailing slash)

### Free-Plan Limits
- **Render Free:** Sleeps after ~15 minutes of no traffic; first request after sleep takes ~30–60 seconds to wake up. Upgrade to an always-on plan before rolling out to a busy cafe.
- **MongoDB Atlas M0 Free:** 512 MB storage, shared CPU/RAM, pauses after ~60 days of zero activity.
