# Transparent Donation System

**Tagline:** Donate With Trust. See Where It Goes.  
**Academic Project:** BSCS Final Year Design Project (Session 2023–2027)  
**Institution:** Superior Group of Colleges Sheikhupura (Affiliated with GCUF)  
**Project ID:** `23-GCUF-BSCS-08`

---

## Overview

The **Transparent Donation System** is a full-stack, role-based web platform connecting donors with **identity-verified beneficiaries and NGOs**. Every beneficiary and organization undergoes administrator document verification (CNIC, Proof of Need, NGO Registration Certificate), every donation receives a unique transaction ID (`TDS-YYYYMMDD-XXXXXX`), and recipients log bill-backed fund usage updates so donors can see exactly where their contributions go.

---

## Key Features & Roles

- **Public Website:** Real database statistics, featured verified requests, search & multi-criteria filtering, transparency verification overview, verified NGO partners, and database-backed contact inquiries.
- **Donor Role:** Email-verified signup, browse verified appeals, donate in PKR via Bank Transfer / JazzCash / Easypaisa with payment proof, downloadable & printable PDF receipts, and fund usage bill tracking.
- **Beneficiary / NGO Role:** Document-backed registration, admin verification queue status, create & edit donation requests, view donations received (respecting donor anonymity), and post bill-backed fund usage updates (enforced not to exceed collected funds).
- **Administrator Panel (`/admin/login`):** Dedicated admin login, real-time analytics charts, user management, verification queue with secure private document inspection, request approval/rejection/suspicious flagging, transaction verification, usage audit, categories, configurable payment accounts, CSV/PDF report exports, and immutable activity logs.

---

## Required Configuration (`.env`)

Copy `.env.example` to `.env` and configure:

```env
PORT=3000
APP_URL=https://your-domain.com
MONGODB_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/transparent_donation_system
JWT_SECRET=<64-char-random-secret>

EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
EMAIL_FROM="Transparent Donation System <no-reply@yourdomain.com>"

ADMIN_SEED_EMAIL=admin@yourdomain.com
ADMIN_SEED_PASSWORD=StrongAdminPassword!123
```

---

## Local Setup & Running

1. Install dependencies:
   ```bash
   npm install
   ```
2. Seed default categories, payment configs, and environment admin:
   ```bash
   npm run seed
   ```
3. Start development server (Express + Vite on port 3000):
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   npm start
   ```

---

## Database Backup & Deployment Guide

### MongoDB Atlas Backup
- Enable automated daily Cloud Backups in MongoDB Atlas or run scheduled `mongodump`:
  ```bash
  mongodump --uri="$MONGODB_URI" --out=./backups/$(date +%Y%m%d)
  ```
- Restore with:
  ```bash
  mongorestore --uri="$MONGODB_URI" ./backups/<folder>
  ```

### Deployment (Render / Railway + MongoDB Atlas)
1. Provision a MongoDB Atlas cluster and copy the `MONGODB_URI`.
2. Push this repository to GitHub (`.env` and `uploads/` are gitignored).
3. Create a Web Service on Render or Railway:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - Add all environment variables from `.env.example` in the host dashboard.
   - Configure a persistent disk mounted at `/app/uploads` for uploaded documents and receipts.
