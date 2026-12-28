# IRON PULSE — Elite Gym Management & Telemetry Platform

A full-stack (MongoDB, Express, Node.js and vanilla JavaScript) athletic performance and facility management platform featuring a futuristic dark-first UI, enterprise JWT authentication with httpOnly cookie security, a comprehensive Member Dashboard (profile biometrics, self-service membership checkout, TDEE & macro calculator, weight progression tracker, coach-assigned workout splits, nutrition plans, digital check-in stream, payment receipts), and an Executive Admin Console (real-time revenue & growth analytics, member directory with trainer assignments, subscription management, payment records, and program builders).

---

## 1. System Architecture & Tech Stack

- **Frontend:** HTML5, Modern Vanilla CSS3 (Obsidian & Volt Cyber design system, responsive glassmorphism, GPU-accelerated micro-animations), Vanilla JavaScript (ES6+, Fetch API, Chart.js 4.4, Font Awesome 6.5).
- **Backend:** Node.js, Express.js (REST API, centralized error handling, Helmet CSP, Mongo Sanitize, Rate Limiting, CORS, Cookie-Parser, Morgan).
- **Database:** MongoDB & Mongoose (User, Membership, Attendance, Payment, Workout, Diet, FitnessProgress, Progress).
- **Authentication & Security:** JWT (JSON Web Tokens) transported via secure `httpOnly` cookies, bcrypt password hashing, role-based access control (`member`, `trainer`, `admin`), strict IDOR prevention, and query whitelisting.

---

## 2. Project Directory Structure

```
gym-membership-management/
├── frontend/
│   ├── index.html          # Futuristic landing page + interactive biometrics widget
│   ├── login.html          # Split-screen luxury login with account login
│   ├── register.html       # Split-screen registration + password strength meter
│   ├── dashboard.html      # Member Portal (Overview, TDEE, Progress, Workouts, Diets, etc.)
│   ├── admin.html          # Executive Admin Console (Analytics, Directory, Operations, Programs)
│   ├── css/
│   │   ├── style.css       # Core design system tokens, typography, glassmorphism, buttons, badges
│   │   ├── dashboard.css   # Dashboard layout, KPI cards, macro rings, routine builders
│   │   └── responsive.css  # Responsive breakpoints (1920px down to 375px)
│   └── js/
│       ├── script.js       # Shared utilities: API client, toast notifications, auth helpers
│       ├── login.js        # Login controller & validation
│       ├── register.js     # Registration controller & strength meter
│       ├── dashboard.js    # Member telemetry, TDEE calculator, progress tracker, checkout
│       └── admin.js        # Admin analytics, member directory, workout/diet builders
│
├── backend/
│   ├── config/
│   │   ├── db.js           # MongoDB connection handler
│   │   └── planCatalog.js  # Server-side pricing & plan catalog source of truth
│   ├── models/             # Mongoose schemas (User, Membership, Payment, Workout, Diet, etc.)
│   ├── controllers/        # Business logic & data aggregations
│   ├── routes/             # RESTful route definitions
│   ├── middleware/         # Auth, Admin, Role Authorization, Validation, Error Handler
│   ├── utils/              # Token generator, async handler, fitness calculators, seed script
│   ├── server.js           # Express application initialization & middleware stack
│   ├── .env.example        # Environment variable template
│   └── .env                # Local development configuration
│
└── README.md
```

---

## 3. Quick Start & Setup

### 3.1 Backend Setup

```bash
cd backend
npm install
```

Create your local `.env` from `.env.example`. Never commit credentials:

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/gym_management
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRE=7d
JWT_COOKIE_EXPIRE=7
CLIENT_URL=http://127.0.0.1:5500
```

Use a separate disposable development database. Seeding can overwrite existing test data. Seed the database with complete test accounts, active memberships, payments, attendance history, workouts, and diets:

```bash
npm run seed
```

Start the backend server:

```bash
npm run dev   # for nodemon live reloading
# or
npm start     # for standard node server
```

---

### 3.2 Demo Credentials (Local Seed Accounts Only)

| Role | Email | Password | Access Capabilities |
|---|---|---|---|
| **Admin** | `admin@gym.com` | `Admin@123` | Executive analytics, member directory, subscription issue, program builder |
| **Trainer** | `trainer@gym.com` | `Trainer@123` | Assigned member management, workout & diet program design |
| **Member** | `member@gym.com` | `Member@123` | Biometric telemetry, TDEE calculator, progress logging, checkout |

---

## 4. API Endpoints Reference

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a new member
- `POST /api/auth/login` — Sign in and receive secure cookie
- `POST /api/auth/logout` — Clear session
- `GET  /api/auth/me` — Retrieve current authenticated session

### Executive Analytics (`/api/analytics`)
- `GET /api/analytics/dashboard` — Aggregated revenue trends, plan distribution, member growth, and expiring memberships *(Admin)*

### Telemetry & Biometrics (`/api/fitness`)
- `POST /api/fitness/calculate` — Calculate BMR, TDEE, macro split, and save history
- `GET  /api/fitness/latest` — Get member's latest calculated nutritional targets
- `GET  /api/fitness/history` — Get historical biometric calculations

### Progress Tracking (`/api/progress`)
- `GET    /api/progress` — Retrieve weight and body measurement logs
- `POST   /api/progress` — Record a new weight check-in
- `PUT    /api/progress/:id` — Update entry
- `DELETE /api/progress/:id` — Delete entry

### Membership & Billing (`/api/membership`)
- `GET  /api/membership/plans` — Public plan & pricing catalog
- `GET  /api/membership` — Retrieve user's memberships (or all if admin)
- `POST /api/membership/checkout` — Member self-service plan enrollment
- `POST /api/membership` — Admin manual plan assignment
- `PUT  /api/membership/:id` — Update subscription
- `DELETE /api/membership/:id` — Cancel subscription

### Payment Gateways (`/api/payment`)
- `GET  /api/payment` — Retrieve payment records
- `POST /api/payment` — Record manual payment *(Admin)*
- `POST /api/payment/:id/confirm` — Confirm sandbox gateway transaction and activate subscription

### Attendance (`/api/attendance`)
- `GET  /api/attendance` — Retrieve check-in history
- `POST /api/attendance` — Mark check-in for today

### Training & Nutrition Programs (`/api/workout` & `/api/diet`)
- `GET    /api/workout` & `GET    /api/diet` — Retrieve assigned routines & meal plans
- `POST   /api/workout` & `POST   /api/diet` — Assign routines *(Trainer / Admin)*
- `PUT    /api/workout/:id` & `PUT    /api/diet/:id` — Update routine *(Trainer / Admin)*
- `DELETE /api/workout/:id` & `DELETE /api/diet/:id` — Delete routine *(Trainer / Admin)*

---

## 5. Visual Design Principles & Accessibility

- **Obsidian Dark Palette**: Custom tailored HSL/Hex tokens with luminous volt (`#c8ff3d`) and electric ice cyan (`#00f0ff`) highlights.
- **Glassmorphism**: Multilayer backdrop filters with specular 1px border lighting.
- **Motion & Accessibility**: Fluid micro-animations with full support for `prefers-reduced-motion: reduce`.
- **Responsive Geometry**: Tested across desktop (1920px, 1440px), laptop (1280px), tablet (1024px, 768px), and mobile (480px, 375px).

---

© 2026 Iron Pulse Systems. Engineered for portfolio-quality commercial presentation.

## Demo limitations

The public landing content is illustrative. Checkout is a sandbox only; no real funds are collected. Contact inquiries and password recovery are not connected to an email provider. Review and publish real membership terms and privacy documents before commercial use. Rotate any JWT secret previously published in this repository if it was ever used.

## Live deployment

[Iron Pulse demo](https://iron-pulse-gym-management.onrender.com/)

## Frontend regression checks

From the repository root, run `node --test tests/frontend-unit.cjs` (Node 18+). The optional browser smoke test uses Playwright: install it in a test environment, install its Chromium browser, serve `frontend/` at `http://127.0.0.1:8765`, then run `node tests/landing-smoke.cjs`. The smoke test mocks all API calls and must not target the live deployment.
