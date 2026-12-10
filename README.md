# Khali Gaadi

Return-load matching for small truck owners in Odisha, built for basic keypad phones, weak highway networks, and Odia speakers. After delivering a load, drivers give a missed call and record a 20-second Odia voice note to receive matching return loads by plain SMS—with zero smartphone or internet required on the driver side.

**Last user:** An owner-driver of one or two trucks on Odisha corridors (Cuttack, Bhubaneswar, Khurda, Puri, Jajpur) who uses a feature phone, speaks Odia, and currently drives back empty after unloading.

---

## Live demo & video

- **Live demo:** Deployable directly on Vercel Hobby (see [Deploy](#deploy) below).
- **Demo video (max 3 min):** Records the happy path (`/sim` missed call -> consent -> Odia voice note -> `YES M123` -> `/ops` Reveal contacts) and Failure Drill 1 (noisy clip -> `CTC-BBSR` SMS fallback -> match continues).

---

## How to run locally

### Prerequisites
- Node.js `20+` (verified on Node `v22`)
- Optional free-tier accounts for full live cloud mode:
  - [Supabase](https://supabase.com) (Postgres database)
  - [Sarvam AI](https://www.sarvam.ai) (Odia STT `saaras:v4`, `od-IN`)
  - [Google AI Studio](https://aistudio.google.com) (Gemini Flash structured JSON extraction)

> **Zero-config local mode:** If `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are left empty, the app automatically runs on a seeded local store (`.local-data/store.json`) with the exact same 15 Odisha hubs, synthetic drivers, traders, and loads so you can test every screen immediately.

### Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy environment configuration:
   ```bash
   cp .env.example .env.local
   ```
   Fill in `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SARVAM_API_KEY`, `GEMINI_API_KEY`, and `OPS_PASSCODE` (defaults to `khali2026` in local dev if unset).

3. If using Supabase Postgres, run the SQL files in order in the Supabase SQL Editor:
   - `supabase/schema.sql`
   - `supabase/seed.sql`
   Verify matching works:
   ```sql
   select * from find_loads('CTC', 'BBSR');
   ```

4. Start the development server:
   ```bash
   npm run dev
   ```
   Open:
   - `http://localhost:3000/sim` — Keypad phone simulator
   - `http://localhost:3000/trader` — Trader load entry form
   - `http://localhost:3000/ops` — Ops dashboard (passcode from `OPS_PASSCODE`, default `khali2026`)

5. Run automated verification checks:
   ```bash
   npm test
   ```

---

## Demo walkthrough

### Happy path
1. Open `/sim`, keep **Raju Behera** selected, and click **Missed call**.
2. Press **1** on the keypad to grant consent (`return_load_matching`).
3. Click **Record** (speak Odia up to 20 s) or click **Simulate clear Odia note (no-key mode)** / **Clear clip (STT API)**.
4. An offer SMS appears on the phone LCD (for example `Load M125: 2 t parboiled rice...`).
5. Reply `YES M125` in the SMS box (and optionally click **Resend** to verify duplicate `msgId` deduplication).
6. Open `/ops`, sign in, inspect the **Waiting for approval** row, verify the green **Verified** vehicle badge, and click **Reveal contacts**. Both sides receive each other's phone numbers via SMS and an entry is written to `audit_events`.

### Three failure drills
1. **Drill 1 — Route not understood:** On `/sim`, click **Noisy clip (triggers fallback)**. STT returns empty/unclear, so the system texts `"Couldn't hear the route. Reply FROM-TO, like CTC-BBSR."` Reply `CTC-BBSR` (or `Cuttack-Bhubaneswar` or `କଟକ-ଭୁବନେଶ୍ୱର`) and matching resumes.
2. **Drill 2 — Accepted, then no-show:** On `/ops` under **Active**, click **Mark no-show** on a revealed match. The driver's `no_show_count` increments (at 3+ no-shows, future offers require ops approval rather than banning), the load reopens to `open`, the trader gets a notification SMS, and the next waiting candidate receives an offer.
3. **Drill 3 — Interop API down:** On `/ops`, click **Simulate interop outage**. On `/trader`, try fetching `EWB-OD-1001`. After the 3-second timeout, the form displays `"Couldn't fetch e-way bill details. Enter them below."`, keeps all fields editable for manual entry, and `/ops` displays the outage banner and audit trail.

---

## Architecture

```
Driver (Keypad Phone / /sim)
   |  Missed call, DTMF (1/9/0), <=20s Odia voice, plain SMS
   v
Next.js App Router API (/api/driver/*, /api/sms/inbound)
   |-- Sarvam STT (saaras:v4, od-IN, 10s timeout) -> Gemini audio retry
   |-- Gemini Flash (@google/genai, 8s timeout, enum-constrained JSON)
   |-- Deterministic fuzzy hub fallback (lib/fuzzy.ts, no AI)
   |-- Deterministic Haversine corridor match (<=30 km, SQL find_loads)
   |-- Idempotent SMS handler (provider_msg_id deduplication)
   v
Supabase Postgres / Local Store
   |-- hubs, drivers, consents (sha256 phone_hash), traders, loads
   |-- driver_requests, matches (atomic accept), messages, audit_events
   ^
Trader Web Form (/trader)       Ops Dashboard (/ops, passcode-gated)
   |-- Mock E-way bill (3s timeout) |-- Reveal contacts (human gate)
   |-- Manual fallback              |-- No-show re-offer & audit log
```

---

## What is mocked and why

- **Telephony & SMS (`/sim`, `lib/telephony/simulator.ts`):** Uses a browser keypad phone simulator backed by the `messages` table. Real outbound SMS in India requires TRAI DLT registration of sender IDs and templates; an optional `CallerDesk` webhook adapter (`/api/callerdesk/webhook`) is included for inbound calls.
- **E-way bill lookup (`/api/mock/ewaybill/[no]`):** Uses synthetic e-way bills (`EWB-OD-1001`..`EWB-OD-1005`) and an ops-controlled outage flag. Production access requires onboarding through a licensed GST Suvidha Provider (GSP).
- **Vehicle verification (`/api/mock/vahan/[reg]`):** Uses synthetic `OD` vehicle records. Production access requires official Vahan API onboarding.
- **Data:** All drivers, traders, phone numbers (`9000000001`..), vehicle numbers (`OD 05 X 1234`), and e-way bills are 100% synthetic.

---

## Privacy & consent

- **Consent before recording:** Voice upload (`POST /api/driver/voice`) returns `403` unless active consent exists. Consent is logged with purpose (`return_load_matching`), channel, and timestamp.
- **Audio retention:** Voice audio stays in memory only for transcription and is discarded immediately before the API route returns. Audio is never saved to disk or object storage.
- **Phone masking & human gate:** Driver phone numbers are masked (`90XXXXXX01`) in every trader view and notification until an authenticated ops reviewer clicks **Reveal contacts**.
- **Withdrawal (`STOP` or key `9`):** Immediately deletes the driver record and `driver_requests`, cancels open matches (reopening loads), and stamps `withdrawn_at` on the `sha256(phone)` consent row with zero personal data retained.

---

## Deploy

1. Push to a public GitHub repository and import into Vercel.
2. Configure environment variables from `.env.example` in Vercel Project Settings.
3. `vercel.json` configures a daily cron (`/api/keep-alive` at `06:00 UTC`) so free-tier Supabase projects do not pause during review.

---

## Team

Built for **Code Relay 5.0 — AI for Bharat, Sub-track 04 (Mobility, Trade and Infrastructure)**.
