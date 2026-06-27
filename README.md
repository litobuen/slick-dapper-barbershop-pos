[README.md](https://github.com/user-attachments/files/29422883/README.md)
# slick-dapper-barbershop-pos
Full-stack barbershop POS system with barber commission tracking, payslip generation, attendance logging via Google Form, appointment booking, and SMS notifications. Built with vanilla JS, PostgreSQL, and PostgREST.
# 💈 Slick & Dapper Barbershop POS

A full-stack **Point of Sale system** built for Slick & Dapper Barbershop. Built with vanilla HTML/CSS/JavaScript on the frontend, PostgreSQL as the database, and PostgREST as the REST API layer — all running locally on Windows.

---

## ✨ Features

### 💳 POS / Transactions
- Select barber, client name, phone number
- Full service menu with categories and prices
- Cart system with grouped service display
- Cash, GCash, and Other payment methods
- Print client receipt and/or barber copy
- OR number and queue number auto-generation
- After-hours rate detection (higher commission rate)
- Manual date override for backdated entries
- Appointment booking with calendar + time slot picker

### 💈 Barber Management
- Clock In / Clock Out / Break / Free Up controls
- Barber status bar on main POS screen
- Commission rate per barber (40% / 45% / 50%)
- Daily floor guarantee (auto top-up if commission < floor)
- After-hours commission tracking
- Late arrival detection
- Per-barber payslip printing

### 📊 Dashboard & Reports
- Home strip showing today's sales, commission, net, and active barbers
- Full dashboard with revenue trend chart (daily / weekly / monthly / quarterly)
- Barber commission overview bar chart
- Top services bar chart
- Payment method split
- Transaction log with sortable columns
- Commission breakdown table
- Services sold table
- CSV export for all views

### 🕐 Attendance
- Manual clock-in / clock-out tracking
- Google Form + QR Code integration for barber self-check-in
- Google Sheet CSV sync to import attendance automatically
- Attendance log with filter by barber, date range, and status (on time / late / undertime)
- Edit and delete attendance entries
- Attendance CSV export

### 📱 SMS Notifications (Semaphore)
- Booking confirmation SMS to barber
- Cancellation / missed / rescheduled update SMS
- Payslip summary SMS
- Test SMS per barber
- Configurable sender name and API key

### ⚙ Admin Panel
- Barber management (add, edit, remove)
- Service & price management (add, hide, delete, update prices)
- User account management (add cashier / admin accounts)
- Device status (printer, cash drawer, SMS, terminals)
- Printer settings (name, paper width)
- System settings (shop name, address, TIN, DTI, commission defaults)

### 📅 Booking System
- Calendar date picker
- Time slot grid (9am–8pm, 45-min intervals)
- Booking status updates (completed / missed / rescheduled / cancelled)
- Queue monitor panel (fullscreen-capable)

---

## 🗂 Project Structure

```
slickdapper-pos/
├── index.html              ← Main HTML file (no inline JS or CSS)
├── css/
│   └── styles.css          ← All styles
└── js/
    ├── config.js           ← Constants and global state
    ├── helpers.js          ← Utility and formatting functions
    ├── storage.js          ← localStorage load/save
    ├── auth.js             ← Login, logout, session
    ├── services.js         ← Service menu, dropdowns, admin
    ├── barbers.js          ← Barber status, pay calc, admin
    ├── sms.js              ← Semaphore SMS integration
    ├── cart.js             ← Cart, receipt, payment, reset
    ├── bookings.js         ← Booking calendar, queue, outcomes
    ├── transactions.js     ← Submit TX, print, manual entry, CSV import
    ├── attendance.js       ← Attendance log, Google Sheet sync, QR codes
    ├── reports.js          ← DB panel, dashboard, payslip, CSV exports
    ├── admin.js            ← Admin panel, users, devices, settings
    └── main.js             ← Clock, boot sequence (runs last)
```

---

## 🗄 Database Structure

Built on **PostgreSQL 18** with **PostgREST 12+** as the API layer.

| Table | Description |
|---|---|
| `users` | Login credentials (bcrypt hashed passwords) |
| `settings` | Shop config, SMS keys, Google Form/Sheet URLs |
| `barbers` | Barber profiles, shift info, commission rates, aliases |
| `services` | Service menu with categories and prices |
| `bookings` | Appointment bookings by barber and time slot |
| `transactions` | All completed POS transactions with cart JSONB |
| `attendance` | Barber clock-in/out records per shift |

---

## 🚀 Local Setup (Windows)

### Prerequisites
- [PostgreSQL 18](https://www.postgresql.org/download/windows/)
- [PostgREST 12+](https://github.com/PostgREST/postgrest/releases/latest) (must be v12+ for PostgreSQL 18 compatibility)
- Python 3.x (for local HTTP server)
- [pgAdmin 4](https://www.pgadmin.org/) (for database management)

### Step 1 — Create the database

1. Open pgAdmin
2. Right-click **Databases** → **Create** → **Database**
3. Name it `slickdapper_pos` → Save
4. Right-click `slickdapper_pos` → **Query Tool**
5. Paste and run the contents of `slickdapper_v2_final.sql`

> ⚠ **Important:** Before running the SQL, make sure the password in this line matches the password in your `slickanddapper.conf`:
> ```sql
> CREATE ROLE authenticator NOINHERIT LOGIN PASSWORD 'your_password_here';
> ```

### Step 2 — Configure PostgREST

Place `slickanddapper.conf` in the same folder as `postgrest.exe`. The file should look like:

```
db-uri = "postgres://authenticator:your_password@localhost:5432/slickdapper_pos"
db-schema = "public"
db-anon-role = "web_anon"
server-port = 3000
server-host = "127.0.0.1"
db-pool = 10
db-extra-search-path = "public"
```

### Step 3 — Run the app

**PowerShell Window 1 — PostgREST:**
```powershell
cd D:\postgrest
while ($true) { .\postgrest.exe slickanddapper.conf; Start-Sleep -Seconds 2 }
```

**PowerShell Window 2 — Python HTTP Server:**
```powershell
cd D:\slickdapper-pos
python -m http.server 8080
```

**Then open your browser:**
```
http://localhost:8080
```

### Default Login Credentials
| Username | Password | Role |
|---|---|---|
| `admin` | `admin123` | Admin |
| `cashier` | `cashier123` | Cashier |

> ⚠ Change these after first login via **Admin → User Accounts**

---

## 🔒 Security Notes

- Passwords in the database are **bcrypt hashed** via PostgreSQL's `pgcrypto` extension
- Login is verified server-side via the `verify_login()` SQL function — passwords are never exposed in JavaScript code
- PostgREST uses a restricted `authenticator` role and a `web_anon` role — the superuser (`postgres`) is never used by the API
- No credentials are hardcoded in any frontend file

---

## 📱 SMS Setup (Optional)

SMS notifications use [Semaphore](https://semaphore.co) (Philippines).

1. Sign up at semaphore.co and get your API key
2. Register a sender name (max 11 characters, letters/numbers only)
3. In the app: **Admin → Settings → SMS** — enter your API key and sender name
4. Add barber phone numbers in the same section

> ⚠ Semaphore's API does not support direct browser calls (no CORS). SMS will only work if you add a server-side relay (e.g. Cloudflare Worker, Vercel function, or your own backend). The API key and configuration are stored in the database, not in code.

---

## 🕐 Attendance via Google Form (Optional)

1. Create a Google Form with fields: **Barber Name**, **Action** (Time In / Time Out)
2. Link it to a Google Sheet
3. In the app: **Admin → Settings → Attendance**
   - Paste the Google Form URL (for QR codes)
   - Paste the published CSV link from the Sheet (for sync)
4. Barbers scan their QR code to log attendance
5. Click **⟳ Sync from Sheet** to import entries

---

## 🖨 Receipt Printing

The app supports printing via the browser's native print dialog:
- **Client Receipt** — includes VAT breakdown (12%), OR number, queue number
- **Barber Copy** — includes commission per service
- **Both** — prints client copy then barber copy sequentially
- **None** — no print (default)

Tested with **Epson TM-T82III** (80mm thermal printer).

---

## 📦 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Vanilla HTML, CSS, JavaScript (no frameworks) |
| Database | PostgreSQL 18 |
| API | PostgREST 12+ |
| Local server | Python `http.server` |
| Fonts | Google Fonts (Playfair Display, DM Sans, DM Mono) |
| QR Codes | [qrcodejs](https://github.com/davidshimjs/qrcodejs) |
| SMS | Semaphore (Philippines) |

---

## 📋 Startup Checklist (Every Session)

- [ ] pgAdmin is open (confirms PostgreSQL is running)
- [ ] PostgREST is running in PowerShell (port 3000)
- [ ] Python HTTP server is running in PowerShell (port 8080)
- [ ] Browser open at `http://localhost:8080`

---

## 🙏 Credits

Built for **Slick & Dapper Barbershop** — Classic Cuts. Modern Style.
