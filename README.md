# SplitEase — Roommate & Group Expense Splitter

SplitEase is a modern roommate and group expense tracking dashboard that automatically computes per-person net balances and the minimum number of transfers needed to settle all open debts.

## Live Deployments

- **Live Frontend (Vercel):** [https://splitease-jade-five.vercel.app](https://splitease-jade-five.vercel.app)
- **Live Backend (Render):** [https://splitease-ppei.onrender.com](https://splitease-ppei.onrender.com)

## Tech Stack

- **Frontend:** React 18, Vite 6, Tailwind CSS 3, Lucide React icons
- **Backend:** Node.js, Express, CORS, local JSON file persistence (`backend/data.json`)

## Folder Structure

```text
splitease/
├── backend/
│   ├── data.json          # Pre-populated local JSON expense store
│   ├── index.js           # Express API server
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── utils/
│   │   │   └── settlement.js  # Net balance & minimum-transfer settlement math
│   │   ├── App.jsx            # Main SplitEase dashboard
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   └── vite.config.js
├── .gitignore
└── README.md
```

## Local Setup

### 1. Start the Backend

```bash
cd backend
npm install
npm start
```

The API runs on `http://localhost:5000` by default (configurable via `PORT`).

### 2. Start the Frontend

```bash
cd frontend
npm install
npm run dev
```

The app runs on `http://localhost:5173` and connects to `VITE_API_URL` (defaults to `http://localhost:5000`).

## API Endpoints

- `GET /api/health` — Health check (`{ "status": "ok" }`)
- `GET /api/expenses` — List all expenses
- `POST /api/expenses` — Create an expense (`title`, `amount`, `paidBy`, `splitBetween`)
- `PATCH /api/expenses/:id/settle` — Toggle or update settled status
- `DELETE /api/expenses/:id` — Delete an expense

## Deployment

### Backend on Render

- **Root Directory:** `backend`
- **Build Command:** `npm install`
- **Start Command:** `node index.js`

### Frontend on Vercel

- **Root Directory:** `frontend`
- **Framework Preset:** Vite
- **Environment Variable:** `VITE_API_URL` set to your deployed Render backend URL (e.g., `https://splitease-api.onrender.com`)
