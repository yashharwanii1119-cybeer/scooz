# Scooz — Internal Business Management System

A clean, fast, responsive internal operations suite featuring a warm espresso & sand UI across **6 integrated modules**:

1. **Dashboard (`/dashboard`)** — Executive KPIs (Leads, Revenue, Expenses, Net Balance, Labour & Team Payouts, Raw Material Stock Value, Low-Stock Alerts), 6-month Revenue vs. Expenses chart (`₹`), Lead Pipeline breakdown, and live activity feed.
2. **Leads (`/leads`)** — Customer enquiries CRUD with search, status/admin owner filtering, and quick inline status updates (`NEW`, `IN_PROGRESS`, `CONVERTED`, `CLOSED`).
3. **Accounts (`/accounts`)** — Revenue & Expense ledger with Indian Rupee (`₹`, `en-IN`) formatting, running profit totals, date-range/type filters, and `recordedBy` tracking (`Honey` / `Akash`).
4. **Raw Materials (`/materials`)** — Inventory & inward purchase tracking (material, supplier, unit cost `₹`, total purchased/used, available stock, low-stock alerts) plus atomic production **Usage History** with negative-stock prevention.
5. **Labour & Team (`/team`)** — Payroll workers roster (no user login/joining workflows) and complete **Labour & Team Money History** ledger (Daily Wage, Piece-Rate, Salary, Advance, Bonus, Deduction) with monthly totals, advance balances, and worker-wise breakdown.
6. **Data Export (`/export`)** — Live row count, column, and sample row previews with one-click UTF-8 BOM (`\uFEFF`) `.csv` downloads for Leads, Accounts, Labour Payments, Raw Material Stock, Purchases, and Usage History.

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

### 2. Configure Environment Variables
```bash
# Windows PowerShell
Copy-Item backend\.env.example backend\.env

# macOS / Linux
cp backend/.env.example backend/.env
```
*(Optional)* Copy `frontend/.env.example` to `frontend/.env` if pointing the frontend at a remote API URL (`VITE_API_URL`).

### 3. Initialize Database & Seed Fixed Admins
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

## Fixed Admin Accounts (Honey & Akash)

User self-signup and team-joining workflows are disabled. Scooz is operated by two fixed Admin accounts:

| Admin | Email / Login ID | Default Password | Role |
| :--- | :--- | :--- | :--- |
| **Honey** | `honey@scooz.in` | `Honey@123` | `ADMIN` |
| **Akash** | `akash@scooz.in` | `Akash@123` | `ADMIN` |

Use the **Recording as: Honey | Akash** selector in the top header to tag who recorded each payment, purchase, or stock usage entry.
