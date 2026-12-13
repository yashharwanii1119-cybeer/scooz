# Scooz — Client Handover & Operations Guide

Welcome to **Scooz**, your streamlined internal business management system. This guide walks you through everyday usage, Admin logins, cloud hosting setup, and local Windows startup.

---

## 1. Overview of Your Modules

1. **Dashboard (`/dashboard`)**
   - Executive summary showing Total Leads, Pending Enquiries, Total Revenue, Total Expenses, Net Balance, Labour & Team Payouts, Raw Material Stock Value, and Low-Stock Alerts.
   - Includes a 6-month Revenue vs. Expenses chart (`₹`), Lead Pipeline breakdown, Raw Material Alerts, and a Live Working Status Feed.

2. **Leads (`/leads`)**
   - Track every customer enquiry in one place: Customer Name, Contact Info, Requirement, Source, Status (`New`, `In Progress`, `Converted`, `Closed`), Assigned Admin (`Honey` / `Akash`), and Date.

3. **Accounts (`/accounts`)**
   - Record and monitor all **Revenue** inflows and **Expenses** (`₹` with Indian comma formatting).
   - Filter by entry type (`All`, `Revenue Only`, `Expenses Only`) or date range, with live running totals.

4. **Raw Materials (`/materials`)**
   - Track current inventory across materials (Rexine, EVA Sheet, Sole, Adhesive, Box, Thread, etc.), suppliers, unit costs (`₹`), and low-stock alerts.
   - **Purchase / Inward History:** Log every inward delivery with supplier, bill number, quantity, unit cost, auto-calculated total cost, and payment status (`Paid` / `Pending` / `Partial`).
   - **Usage History:** Deduct stock when issued to production batches/workers (automatically prevents negative stock and logs remaining balance).

5. **Labour & Team Payments (`/team`)**
   - Maintain a payroll roster of factory workers and team members (name, work type, phone, daily/piece/monthly rate—no system login or invite flow).
   - Track complete **Money / Payment History** (`Daily Wage`, `Piece-Rate`, `Salary`, `Advance`, `Bonus`, `Deduction`) across Cash, UPI, and Bank Transfer with monthly totals, pending advance balances, and worker-wise breakdowns.

6. **Data Export (`/export`)**
   - Download clean `.csv` files formatted with **UTF-8 BOM** so Indian Rupee (`₹`) symbols and text open cleanly in **Microsoft Excel** and **Google Sheets** across Leads, Accounts, Labour Payments, Raw Material Stock, Purchases, and Usage History.

---

## 2. Fixed Admin Accounts (Honey & Akash)

Scooz does not allow public registration or team-joining workflows. Two fixed **Admin** accounts are provisioned automatically on startup:

| Admin | Email / Login ID | Default Password | Role |
| :--- | :--- | :--- | :--- |
| **Honey** | `honey@scooz.in` | `Honey@123` | `ADMIN` |
| **Akash** | `akash@scooz.in` | `Akash@123` | `ADMIN` |

- Both **Honey** and **Akash** have full Admin privileges across every module.
- Use the **Recording as: Honey | Akash** pill in the top header bar (or inside payment/stock modals) so every transaction, inward purchase, and usage log records who entered it.

---

## 3. Cloud Deployment Guide (No Local PC Required)

### Option A: Render Blueprint (`render.yaml`)
1. Log in to [Render.com](https://render.com) with your GitHub account.
2. Click **New + → Blueprint** and connect `yashharwanii1119-cybeer/scooz`.
3. Render automatically provisions `footflow-db`, `footflow-api`, and `footflow-web`.
4. Open the `footflow-web` URL and sign in as **Honey** (`honey@scooz.in` / `Honey@123`) or **Akash** (`akash@scooz.in` / `Akash@123`).

### Option B: Vercel (Frontend) + Neon / Render PostgreSQL (Backend & DB)
1. **Database:** Create a PostgreSQL database on [Neon](https://neon.tech) or [Render](https://render.com) and copy its `DATABASE_URL`.
2. **Backend:** Deploy `backend/` with Build Command `npm install --include=dev && npx prisma generate && npm run build` and Start Command `npx prisma db push --accept-data-loss && npm start`. Set `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, and `CORS_ORIGIN`.
3. **Frontend:** Import into [Vercel](https://vercel.com), set **Root Directory** to `frontend`, add `VITE_API_URL=https://<your-backend-url>`, and deploy.

---

## 4. Running Locally on Windows

1. Double-click **`start-footflow.bat`** in `d:\footbusinesssoftware` (or run `npm start` in terminal).
2. It boots PostgreSQL (`5434`), Backend (`5001`), and Frontend (`3000`), then opens **`http://localhost:3000`**.

---

## 5. Backup & CSV Export Best Practices

- **Weekly Exports:** Open **Data Export (`/export`)** every week to download `.csv` backups of **Leads**, **Accounts**, **Labour Payments**, and **Raw Material Stock/Usage** into Google Drive or OneDrive.
- **Opening in Excel:** Double-click any downloaded `.csv` file — the embedded UTF-8 BOM ensures `₹` currency formatting and column headers load cleanly.
