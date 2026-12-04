# FootFlow — Internal Business Management System

A clean, fast, responsive internal operations suite featuring a warm espresso & sand UI and strictly **5 focused modules**:

1. **Dashboard (`/dashboard`)** — Executive KPIs (Total Leads, Active Enquiries, Total Revenue, Total Expenses, Net Balance, Active Team), 6-month Revenue vs. Expenses chart (`₹`), Lead Pipeline breakdown, and live activity feed.
2. **Leads (`/leads`)** — Customer enquiries CRUD with search, status/assignee filtering, and quick inline status updates (`NEW`, `IN_PROGRESS`, `CONVERTED`, `CLOSED`).
3. **Accounts (`/accounts`)** — Revenue & Expense ledger with Indian Rupee (`₹`, `en-IN`) formatting, running profit totals, date-range/type filters, and full CRUD.
4. **Team (`/team`)** — Admin-controlled member management (`ADMIN` / `STAFF`, `Active` / `Inactive`) with strict role-based access control.
5. **Data Export (`/export`)** — Live row count, column, and sample row previews with one-click UTF-8 BOM (`\uFEFF`) `.csv` downloads compatible with Microsoft Excel and Google Sheets.

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Recharts, React Router v6
- **Backend:** Node.js, Express, TypeScript, Zod, JWT, Bcrypt.js, Helmet, CORS
- **Database:** PostgreSQL + Prisma ORM (bundled with local `embedded-postgres` for zero-config Windows/local runs)

---

## Quick Setup (Fresh Machine)

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/yashharwanii1119-cybeer/scooz.git
cd scooz
npm run setup
```
*(Or manually run `npm install` in the root, `backend/`, and `frontend/` directories.)*

### 2. Configure Environment Variables
Copy the example environment file and set your own `JWT_SECRET`:
```bash
# Windows PowerShell
Copy-Item backend\.env.example backend\.env

# macOS / Linux
cp backend/.env.example backend/.env
```
*(Optional)* Copy `frontend/.env.example` to `frontend/.env` if pointing the frontend at a remote API URL (`VITE_API_BASE_URL`).

### 3. Initialize Database & Seed Initial Admin
Start the embedded PostgreSQL cluster (`port 5434`), push the Prisma schema, and create the initial Admin user:
```bash
npm run db:init
npm run db:start
```
In a second terminal:
```bash
npm run db:push
npm run db:seed
npm run db:stop
```

### 4. Daily Startup (One Command)
- **Windows Double-Click:** Run `start-footflow.bat` to boot PostgreSQL (`5434`), Backend (`5001`), and Frontend (`3000`) and open `http://localhost:3000` automatically.
- **Terminal:**
  ```bash
  npm start
  ```
  Press `Ctrl+C` to stop all services cleanly.

---

## Default Initial Admin Login

| Role | Email / Login ID | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@footflow.in` | `Admin@123` |

> **Security Reminder:** Change the default password or create a new Admin account and deactivate the default one immediately upon first login in production.

---

## Hosting Options

- **Frontend (`frontend/`):** Deploy as a static Vite build (`npm run build`, output `frontend/dist`) to **Vercel**, **Netlify**, or **Cloudflare Pages**. Set `VITE_API_BASE_URL` to your deployed backend URL.
- **Backend (`backend/`) & PostgreSQL:** Deploy to **Render**, **Railway**, **Fly.io**, or a **VPS** using a managed PostgreSQL instance (`DATABASE_URL`). Set `NODE_ENV=production`, a strong 64-character `JWT_SECRET`, and `ALLOWED_ORIGINS` to your frontend domain, then run:
  ```bash
  npm run build
  npx prisma db push
  npm run seed
  npm start
  ```
