# SubGuard — Recurring Subscription & Renewal Manager

SubGuard is a full-stack personal finance dashboard for tracking recurring subscriptions, normalizing monthly and annualized spend, analyzing category breakdowns, and alerting you before upcoming renewals hit your card.

## Live Deployments

- **Live Frontend (Vercel):** [https://subguard-alpha.vercel.app](https://subguard-alpha.vercel.app)
- **Live Backend (Render):** [https://subguard-wwcz.onrender.com](https://subguard-wwcz.onrender.com)

## Features

- **Normalized Spend Metrics**: Automatically calculates true Monthly Spend (`yearly / 12`) and Yearly Spend (`monthly * 12`) across mixed billing cycles.
- **7-Day Renewal Alerts**: Highlights overdue and upcoming renewals due within the next 7 days (`0 <= days <= 7`) with an alert banner and row badges.
- **Category Breakdown**: Visualizes normalized monthly spend and percentage share across categories (`Entertainment`, `Productivity`, `Developer Tools`, `Cloud & Design`, `Security`, `Other`).
- **Subscription Management**: Add new recurring subscriptions with validation, filter by category, sort by renewal date/cost/name, and cancel/delete plans.
- **Zero-Database Persistence**: Lightweight Node.js + Express backend backed by a local `data.json` file using Node's `fs` module.

## Tech Stack

- **Frontend**: React 18, Vite 6, Tailwind CSS 3, Lucide React
- **Backend**: Node.js, Express, CORS, File System (`fs`) persistence (`data.json`)

## Folder Structure

```text
subguard/
├── backend/
│   ├── data.json          # Pre-populated JSON store (5 sample subscriptions)
│   ├── index.js           # Express API server
│   └── package.json
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── index.css
│       ├── main.jsx
│       └── utils/
│           └── subscriptions.js
├── .gitignore
└── README.md
```

## API Endpoints

- `GET /api/health` — Returns `{ "status": "ok" }`
- `GET /api/subscriptions` — Returns all tracked subscriptions
- `POST /api/subscriptions` — Validates and creates a subscription (`name`, `cost`, `billingCycle`, `nextRenewalDate`, `category`)
- `DELETE /api/subscriptions/:id` — Cancels and removes a subscription by ID

## Local Setup

### 1. Start the Backend

```bash
cd backend
npm install
npm start
```

The API server runs on `http://localhost:5000` by default (configurable via `PORT`).

### 2. Start the Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

The Vite dev server runs on `http://localhost:5173` and connects to `VITE_API_URL` (falling back to `http://localhost:5000`).

## Deployment Instructions

### Backend on Render

1. Create a new **Web Service** on Render connected to this repository.
2. Configure the service:
   - **Root Directory**: `backend`
   - **Build Command**: `npm install`
   - **Start Command**: `node index.js`
3. Deploy and copy your Render service URL (e.g., `https://subguard-api.onrender.com`).

### Frontend on Vercel

1. Import this repository into Vercel.
2. Configure the project:
   - **Root Directory**: `frontend`
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Add Environment Variable:
   - `VITE_API_URL` = your Render backend URL (e.g., `https://subguard-api.onrender.com`)
4. Deploy.
