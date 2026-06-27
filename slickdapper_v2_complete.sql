-- ═══════════════════════════════════════════════════════════════
-- SLICK & DAPPER BARBERSHOP — COMPLETE DATABASE SETUP v2
-- Includes: tables, seed data, login function, PostgREST roles
-- New in v2: attendance table, aliases, SMS & Google Form settings
-- Run this entire file in pgAdmin Query Tool
-- Connected to: slickdapper_pos
-- ═══════════════════════════════════════════════════════════════

-- ───────────────────────────────────────────────────────────────
-- EXTENSION
-- ───────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ───────────────────────────────────────────────────────────────
-- TABLE: users
-- ───────────────────────────────────────────────────────────────
DROP TABLE IF EXISTS users CASCADE;
CREATE TABLE users (
  id         SERIAL PRIMARY KEY,
  username   TEXT UNIQUE NOT NULL,
  password   TEXT NOT NULL,
  role       TEXT NOT NULL DEFAULT 'Cashier',
  created_at TIMESTAMP DEFAULT NOW()
);

INSERT INTO users (username, password, role) VALUES
  ('admin',   crypt('admin123',   gen_salt('bf')), 'Admin'),
  ('cashier', crypt('cashier123', gen_salt('bf')), 'Cashier');

-- ───────────────────────────────────────────────────────────────
-- TABLE: settings
-- One row only — now includes SMS + Google Form/Sheet fields
-- ───────────────────────────────────────────────────────────────
DROP TABLE IF EXISTS settings CASCADE;
CREATE TABLE settings (
  id                    SERIAL PRIMARY KEY,
  shop_name             TEXT    DEFAULT 'Slick & Dapper Barbershop',
  address               TEXT    DEFAULT '',
  tin                   TEXT    DEFAULT '',
  dti                   TEXT    DEFAULT '',
  commission_rate       NUMERIC DEFAULT 0.40,
  after_hours_rate      NUMERIC DEFAULT 0.50,
  daily_floor           INTEGER DEFAULT 650,
  -- SMS (Semaphore)
  semaphore_key         TEXT    DEFAULT '',
  sms_sender_name       TEXT    DEFAULT 'SLICKDAPPER',
  -- Google Form / Sheet attendance sync
  gform_url             TEXT    DEFAULT '',
  gsheet_csv_url        TEXT    DEFAULT '',
  attendance_last_sync  TIMESTAMP
);

INSERT INTO settings (id, shop_name) VALUES (1, 'Slick & Dapper Barbershop');

-- ───────────────────────────────────────────────────────────────
-- TABLE: barbers
-- New in v2: aliases (JSONB array for Google Sheet name matching)
-- ───────────────────────────────────────────────────────────────
DROP TABLE IF EXISTS barbers CASCADE;
CREATE TABLE barbers (
  id           SERIAL PRIMARY KEY,
  name         TEXT UNIQUE NOT NULL,
  phone        TEXT    DEFAULT '',
  schedule     TEXT    DEFAULT '',
  shift_start  INTEGER,
  shift_end    INTEGER,
  comm_rate    INTEGER DEFAULT 40,
  daily_floor  INTEGER DEFAULT 650,
  status       TEXT    DEFAULT 'inactive',
  login_time   TIMESTAMP,
  logout_time  TIMESTAMP,
  today_late   BOOLEAN DEFAULT false,
  -- aliases: array of name variations used to match Google Sheet entries
  -- e.g. ["Dean", "Puso"] means the sheet might use either name
  aliases      JSONB   DEFAULT '[]',
  created_at   TIMESTAMP DEFAULT NOW()
);

INSERT INTO barbers (name, phone, schedule, shift_start, shift_end, comm_rate, daily_floor, aliases) VALUES
  ('Jerome',  '+639275052281', 'No fixed schedule',    NULL, NULL, 40, 650, '["Jerome"]'),
  ('Dean',    '+639543586894', '9:00 AM – 6:00 PM',   9,    18,   40, 650, '["Dean","Puso"]'),
  ('Wendell', '+639276971986', '10:00 AM – 7:00 PM',  10,   19,   40, 650, '["Wendell"]');

-- ───────────────────────────────────────────────────────────────
-- TABLE: services
-- ───────────────────────────────────────────────────────────────
DROP TABLE IF EXISTS services CASCADE;
CREATE TABLE services (
  id         SERIAL PRIMARY KEY,
  cat        TEXT    NOT NULL,
  name       TEXT    NOT NULL,
  price      NUMERIC NOT NULL,
  plus       BOOLEAN DEFAULT false,
  active     BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW()
);

INSERT INTO services (cat, name, price, plus) VALUES
  -- Haircut & Shave
  ('Haircut & Shave', 'Slick Haircut',         300,  false),
  ('Haircut & Shave', 'Dapper Finish',          385,  false),
  ('Haircut & Shave', 'Beard Sculpting',        250,  false),
  ('Haircut & Shave', 'Head Shave',             300,  false),
  ('Haircut & Shave', 'Full Beard Shave',       200,  false),
  ('Haircut & Shave', 'Haircut & Full Shave',   600,  false),
  -- Haircut Option
  ('Haircut Option',  'Basic Cut',              300,  false),
  ('Haircut Option',  'Signature Cut',          400,  false),
  ('Haircut Option',  'Premium Cut',            550,  false),
  -- Hair Style
  ('Hair Style',      'Hair Art',               220,  false),
  ('Hair Style',      'Hair Tattoo',            550,  true),
  ('Hair Style',      'Half Braid',             440,  true),
  ('Hair Style',      'Full Braid',             880,  true),
  -- Perm
  ('Perm',            'Loose Perm',            1320,  true),
  ('Perm',            'Wavy Perm',             1320,  true),
  ('Perm',            'Korean Perm',           1320,  true),
  ('Perm',            'Afro Perm',             1650,  true),
  -- Hair Color
  ('Hair Color',      'Full Basic Color',       770,  true),
  ('Hair Color',      'Highlights',             770,  true),
  ('Hair Color',      'Triple-Color Highlights',1100, true),
  ('Hair Color',      'Fashion Color Highlights',1100,true),
  ('Hair Color',      'Ash Gray Highlights',   1320,  true),
  -- Treatments
  ('Treatments',      'Hair Spa',               330,  false),
  ('Treatments',      'Hot Oil',                330,  false),
  ('Treatments',      'Argan Oil Treatment',    330,  false),
  ('Treatments',      'Dandruff Treatment Spa', 550,  false),
  ('Treatments',      'Biotin Collagen Treatment',330, false),
  -- Other Services
  ('Other Services',  'Eyebrow Cleaning',       110,  false),
  ('Other Services',  'PDT Light',              110,  false),
  ('Other Services',  'Hair Loss Prevention',   550,  false),
  ('Other Services',  'Men''s & Step Relaxing Facial', 330, false),
  ('Other Services',  'Ear Cleaning',           220,  false),
  ('Other Services',  'Dapper Spray',           165,  false),
  ('Other Services',  'Shampoo',                100,  false),
  -- Packages
  ('Packages',        'Duke''s Package',        750,  false),
  ('Packages',        'Prince''s Package',      950,  false),
  ('Packages',        'King''s Package',       1299,  false),
  ('Packages',        'Emperor VIP Package',   1499,  false);

-- ───────────────────────────────────────────────────────────────
-- TABLE: bookings
-- Must be created BEFORE transactions (foreign key dependency)
-- ───────────────────────────────────────────────────────────────
DROP TABLE IF EXISTS bookings CASCADE;
CREATE TABLE bookings (
  id           SERIAL PRIMARY KEY,
  date         TEXT NOT NULL,
  slot         TEXT NOT NULL,
  barber_name  TEXT NOT NULL,
  client       TEXT DEFAULT '',
  phone        TEXT DEFAULT '',
  status       TEXT DEFAULT 'pending',
  created_at   TIMESTAMP DEFAULT NOW()
);

-- ───────────────────────────────────────────────────────────────
-- TABLE: transactions
-- ───────────────────────────────────────────────────────────────
DROP TABLE IF EXISTS transactions CASCADE;
CREATE TABLE transactions (
  id                SERIAL PRIMARY KEY,
  or_number         TEXT,
  timestamp         TIMESTAMP DEFAULT NOW(),
  time              TEXT,
  barber            TEXT NOT NULL,
  client            TEXT DEFAULT '',
  phone             TEXT DEFAULT '',
  cart              JSONB   DEFAULT '[]',
  total             NUMERIC DEFAULT 0,
  total_commission  NUMERIC DEFAULT 0,
  comm_rate         NUMERIC DEFAULT 0.40,
  payment           TEXT    DEFAULT 'Cash',
  notes             TEXT    DEFAULT '',
  is_after_hours    BOOLEAN DEFAULT false,
  is_late           BOOLEAN DEFAULT false,
  is_manual         BOOLEAN DEFAULT false,
  queue_number      INTEGER,
  booking_id        INTEGER REFERENCES bookings(id) ON DELETE SET NULL
);

-- ───────────────────────────────────────────────────────────────
-- TABLE: attendance  ← NEW in v2
-- Proper standalone table replacing time_logs JSONB in barbers
-- Each row = one clock-in / clock-out shift per barber
-- ───────────────────────────────────────────────────────────────
DROP TABLE IF EXISTS attendance CASCADE;
CREATE TABLE attendance (
  id           SERIAL PRIMARY KEY,
  barber_name  TEXT NOT NULL,
  date_label   TEXT,                    -- e.g. "Jun 21, 2026" (display)
  time_in      TIMESTAMP NOT NULL,      -- actual clock-in datetime
  time_out     TIMESTAMP,               -- NULL = still clocked in
  hours_logged TEXT,                    -- formatted string e.g. "8h 30m"
  att_status   TEXT DEFAULT 'ontime',   -- ontime | late | undertime
  late         BOOLEAN DEFAULT false,   -- kept for backwards compatibility
  source       TEXT DEFAULT 'manual',   -- manual | gform | edited
  is_open      BOOLEAN DEFAULT false,   -- true = no clock-out yet
  created_at   TIMESTAMP DEFAULT NOW()
);

-- Index for fast barber lookups
CREATE INDEX idx_attendance_barber ON attendance(barber_name);
CREATE INDEX idx_attendance_time_in ON attendance(time_in);

-- ───────────────────────────────────────────────────────────────
-- FUNCTION: verify_login
-- Password check stays inside the database — never exposed to JS
-- ───────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION verify_login(p_username TEXT, p_password TEXT)
RETURNS TABLE(id INTEGER, username TEXT, role TEXT) AS $$
BEGIN
  RETURN QUERY
    SELECT u.id, u.username, u.role
    FROM users u
    WHERE u.username = p_username
      AND u.password = crypt(p_password, u.password);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ═══════════════════════════════════════════════════════════════
-- POSTGREST ROLES
-- ═══════════════════════════════════════════════════════════════

-- Drop and recreate cleanly
DROP ROLE IF EXISTS web_anon;
DROP ROLE IF EXISTS authenticator;

CREATE ROLE authenticator NOINHERIT LOGIN PASSWORD 'change_this_password';
CREATE ROLE web_anon NOLOGIN;
GRANT web_anon TO authenticator;

-- Schema access
GRANT USAGE ON SCHEMA public TO web_anon;
GRANT USAGE ON SCHEMA public TO authenticator;

-- Table permissions (include new attendance table)
GRANT SELECT, INSERT, UPDATE, DELETE ON
  users, settings, barbers, services, transactions, bookings, attendance
TO web_anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticator;

-- Sequence permissions
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO web_anon;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticator;

-- Function permission
GRANT EXECUTE ON FUNCTION verify_login(TEXT, TEXT) TO web_anon;

-- ───────────────────────────────────────────────────────────────
-- VERIFY: check all tables were created with correct row counts
-- ───────────────────────────────────────────────────────────────
SELECT 'users'        AS table_name, COUNT(*) AS rows FROM users
UNION ALL SELECT 'settings',    COUNT(*) FROM settings
UNION ALL SELECT 'barbers',     COUNT(*) FROM barbers
UNION ALL SELECT 'services',    COUNT(*) FROM services
UNION ALL SELECT 'bookings',    COUNT(*) FROM bookings
UNION ALL SELECT 'transactions',COUNT(*) FROM transactions
UNION ALL SELECT 'attendance',  COUNT(*) FROM attendance;

-- ───────────────────────────────────────────────────────────────
-- TEST: verify login function works
-- Should return 1 row: admin | Admin
-- ───────────────────────────────────────────────────────────────
SELECT * FROM verify_login('admin', 'admin123');

-- ───────────────────────────────────────────────────────────────
-- TEST: verify PostgREST roles exist
-- ───────────────────────────────────────────────────────────────
SELECT rolname, rolcanlogin
FROM pg_roles
WHERE rolname IN ('authenticator', 'web_anon');
