# FootFlow — Client Handover & Operations Guide

Welcome to **FootFlow**, your streamlined internal business management system. This guide walks you through everyday usage, first-time login, cloud hosting setup, and local Windows startup.

---

## 1. Overview of Your 5 Modules

1. **Dashboard (`/dashboard`)**
   - Your executive summary screen showing Total Leads, Active/Pending Enquiries, Total Revenue, Total Expenses, Net Balance, and Active Team Members.
   - Includes a 6-month Revenue vs. Expenses chart (`₹`), Lead Pipeline breakdown, and a Live Working Status Feed.
   - Use the top-right date selector (`All Time`, `This Month`, `This Quarter`, or `Custom Range`) to view performance over any timeframe.

2. **Leads (`/leads`)**
   - Track every customer enquiry in one place: Customer Name, Contact Info, Requirement, Source, Status (`New`, `In Progress`, `Converted`, `Closed`), Assigned Team Member, and Date.
   - Quickly filter by status or team member, search across records, or update status directly from the table.

3. **Accounts (`/accounts`)**
   - Record and monitor all **Revenue** inflows and **Expenses** (`₹` with Indian comma formatting).
   - Filter by entry type (`All`, `Revenue Only`, `Expenses Only`) or date range, with live running totals for Total Revenue, Total Expenses, and Net Profit/Balance.

4. **Team (`/team`)**
   - **Admin-only control center** to add new team members, assign roles (`Admin` or `Staff`), edit details, or deactivate/remove accounts.
   - Staff accounts can use Dashboard, Leads, Accounts, and Data Export, while Team creation/editing is restricted exclusively to Admins.

5. **Data Export (`/export`)**
   - Download clean `.csv` files formatted with **UTF-8 BOM** so Indian Rupee (`₹`) symbols and text open cleanly in **Microsoft Excel** and **Google Sheets**.
   - Preview exact matching row counts, columns, and sample rows before downloading Leads Data, Accounts Data (All / Revenue / Expenses), or Team Directory.

---

## 2. Initial Admin Login & Team Setup

When FootFlow starts on a fresh database, it automatically creates one initial Admin account:

| Field | Value |
| :--- | :--- |
| **Email / Login ID** | `admin@footflow.in` |
| **Password** | `Admin@123` |
| **Role** | `ADMIN` |

### Important First-Login Security Steps
1. Sign in with `admin@footflow.in` / `Admin@123`.
2. Go to **Team (`/team`)** and click **Add Team Member** to create your personal Admin account (with your real email and a strong password).
3. Sign out and log back in with your new Admin account, then deactivate or delete the default `admin@footflow.in` account (or edit `admin@footflow.in` directly in **Team** to set a strong custom password).
4. Add your **Staff** accounts in **Team (`/team`)** so they can log in and manage enquiries and accounts.

---

## 3. Cloud Deployment Guide (No Local PC Required)

### Option A: One-Click Deploy with Render Blueprint (`render.yaml`)
1. Log in to [Render.com](https://render.com) with your GitHub account.
2. Click **New + → Blueprint** and connect this GitHub repository (`yashharwanii1119-cybeer/scooz`).
3. Render automatically reads `render.yaml` and provisions:
   - **PostgreSQL Database** (`footflow-db`)
   - **Backend API** (`footflow-api`) — pushes schema and auto-seeds the initial Admin account on first boot
   - **Frontend Web App** (`footflow-web`) — wired automatically to the backend URL
4. Once deployed, open the `footflow-web` URL and sign in with `admin@footflow.in` / `Admin@123`.
5. *(Recommended)* In `footflow-api` Environment settings on Render, set `CORS_ORIGIN` to your exact frontend URL (e.g. `https://footflow-web.onrender.com`).

### Option B: Vercel (Frontend) + Neon / Render PostgreSQL (Backend & DB)
1. **Database:** Create a free PostgreSQL database on [Neon](https://neon.tech) or [Render](https://render.com) and copy its `DATABASE_URL`.
2. **Backend:** Deploy the `backend/` folder to Render/Railway/Koyeb with:
   - Build Command: `npm install --include=dev && npm run build`
   - Start Command: `npm start`
   - Env Vars: `NODE_ENV=production`, `DATABASE_URL=<your-db-url>`, `JWT_SECRET=<random-64-char-string>`, `CORS_ORIGIN=https://<your-vercel-app>.vercel.app`
3. **Frontend:** Import the repo into [Vercel](https://vercel.com), set **Root Directory** to `frontend`, add env var `VITE_API_URL=https://<your-backend-url>`, and deploy (`frontend/vercel.json` handles all page refreshes automatically).

---

## 4. Running Locally on Windows

If running directly on a Windows office PC without cloud hosting:
1. Double-click **`start-footflow.bat`** in `d:\footbusinesssoftware`.
2. It automatically starts the local PostgreSQL database, API server, and web interface, then opens **`http://localhost:3000`** in your browser.
3. Keep the terminal window open while using the app; close it or press `Ctrl+C` when finished.

---

## 5. Backup & CSV Export Best Practices

- **Weekly Exports:** Open **Data Export (`/export`)** every week to download `.csv` backups of **Leads**, **Accounts**, and **Team Directory** into Google Drive or OneDrive.
- **Opening in Excel:** Double-click any downloaded `.csv` file — the embedded UTF-8 BOM ensures `₹` currency formatting and column headers load without garbled characters.
- **Database Backups (Cloud):** If hosted on Render or Neon, enable scheduled database snapshots/backups in your provider dashboard for point-in-time recovery.
