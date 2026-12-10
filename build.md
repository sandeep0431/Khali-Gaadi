# Khali Gaadi: Build Guide

Everything needed to build the prototype in 24 hours on free tiers. Read `requirements.md` for what to build, `workflow.md` for how it behaves and `design.md` for how it looks.

## 1. Stack

| Layer | Choice | Notes |
|---|---|---|
| App and API | Next.js (App Router, TypeScript) on Vercel Hobby | API routes for everything; set `maxDuration` on slow routes |
| Database | Supabase Postgres (free) | SQL functions for matching; service-role key only on the server |
| Speech-to-text | Sarvam STT (`saaras` model, Odia) | Free signup credits; REST limit is 30 s per request, so cap notes at 20 s |
| Extraction | Gemini Flash via `@google/genai` | Free tier; JSON output restricted to hub codes |
| Matching | SQL + Haversine | No AI, no map API |
| Driver phone | Browser phone simulator (primary) | Same API as a real telephony webhook |
| Real calls (optional) | CallerDesk | Only if signup and number are live by hour 15; real outbound SMS needs DLT registration |
| Interop | Mock e-way bill and Vahan routes | Realistic schemas plus an outage toggle |
| Styling | Plain CSS or Tailwind with custom tokens | Tokens from `design.md` |

Check model names and limits in the Sarvam docs and Google AI Studio on day one; keep them in environment variables so you can switch without code changes.

## 2. Repo structure

```
khali-gaadi/
  app/
    page.tsx                  landing (optional)
    sim/page.tsx              phone simulator
    trader/page.tsx           load form
    ops/page.tsx              ops dashboard
    ops/login/page.tsx
    api/
      driver/missed-call/route.ts
      driver/consent/route.ts
      driver/voice/route.ts
      sms/inbound/route.ts
      sim/inbox/route.ts
      trader/loads/route.ts
      mock/ewaybill/[no]/route.ts
      mock/vahan/[reg]/route.ts
      ops/matches/route.ts
      ops/matches/[id]/[action]/route.ts
      ops/flags/route.ts
      callerdesk/webhook/route.ts   (optional)
      keep-alive/route.ts
  lib/
    db.ts            Supabase server client
    stt.ts           Sarvam call (+ Gemini audio fallback)
    extract.ts       Gemini extraction
    fuzzy.ts         hub name matching without AI
    match.ts         calls find_loads, creates offers
    sms.ts           command parser
    templates.ts     message text (en, or)
    audit.ts         write audit_events
    telephony/
      index.ts       picks adapter from TELEPHONY env
      simulator.ts   writes to messages table
      callerdesk.ts  real provider (optional)
  supabase/
    schema.sql
    seed.sql
  samples/           Odia test clips recorded by the team
  .env.example
  README.md
```

## 3. Environment variables

```
# .env.example  (copy to .env.local; never commit .env.local)
NEXT_PUBLIC_SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SARVAM_API_KEY=
SARVAM_STT_MODEL=saaras:v4
GEMINI_API_KEY=
GEMINI_MODEL=
TELEPHONY=simulator          # or callerdesk
CALLERDESK_API_KEY=
OPS_PASSCODE=
MATCH_RADIUS_KM=30
```

Set `SARVAM_STT_MODEL` and `GEMINI_MODEL` to the current model names shown in each provider's docs. Add `.env.local` to `.gitignore` before the first commit.

## 4. Database schema

`supabase/schema.sql`:

```sql
create extension if not exists pgcrypto;

create table hubs (
  code text primary key,           -- 'BBSR'
  name_en text not null,
  name_or text,                    -- Odia name
  aliases text[] not null default '{}',
  lat double precision not null,
  lng double precision not null
);

create table drivers (
  id uuid primary key default gen_random_uuid(),
  phone text unique not null,
  name text,
  vehicle_reg text,
  vehicle_status text default 'unverified',   -- verified | unverified
  language text default 'or',
  no_show_count int default 0,
  assisted_by text,
  created_at timestamptz default now()
);

create table consents (
  id uuid primary key default gen_random_uuid(),
  phone_hash text not null,        -- sha256 of phone, survives data deletion
  purpose text not null,
  channel text not null,           -- ivr | sms | assisted
  granted_at timestamptz default now(),
  withdrawn_at timestamptz
);

create table traders (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  name text,
  assisted_by text,
  created_at timestamptz default now()
);

create table loads (
  id uuid primary key default gen_random_uuid(),
  short_id serial unique,          -- shown as L-045
  trader_id uuid references traders(id),
  pickup_hub text references hubs(code),
  drop_hub text references hubs(code),
  goods text not null,
  weight_t numeric not null,
  price_inr int,
  pickup_by timestamptz,
  ewb_no text,
  entry_mode text default 'api',   -- api | manual
  status text default 'open',      -- open | matched | assigned | delivered
  created_at timestamptz default now()
);

create table driver_requests (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid references drivers(id) on delete cascade,
  origin_hub text references hubs(code),
  dest_hub text references hubs(code),
  transcript text,
  extraction jsonb,
  source text,                     -- voice | sms | ops
  status text default 'waiting',   -- waiting | matched | needs_help | expired
  created_at timestamptz default now()
);

create table matches (
  id uuid primary key default gen_random_uuid(),
  short_id serial unique,          -- shown as M-123
  request_id uuid references driver_requests(id) on delete cascade,
  driver_id uuid references drivers(id) on delete cascade,
  load_id uuid references loads(id),
  score_km numeric,
  status text default 'offered',   -- offered | accepted | declined | expired | contacts_revealed | completed | no_show | cancelled
  offered_at timestamptz default now(),
  responded_at timestamptz,
  approved_by text,
  approved_at timestamptz
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  direction text not null,         -- in | out
  phone text not null,
  body text not null,
  provider_msg_id text unique,     -- de-duplicates resends
  match_id uuid references matches(id) on delete set null,
  created_at timestamptz default now()
);

create table audit_events (
  id bigserial primary key,
  at timestamptz default now(),
  actor text not null,             -- driver | trader | system | ops:<name>
  entity text not null,            -- match | load | driver | interop
  entity_id text,
  action text not null,
  old_status text,
  new_status text,
  detail jsonb
);

create table system_flags (key text primary key, value jsonb);
insert into system_flags values ('interop_outage', 'false');

create table keep_alive (id int primary key, pinged_at timestamptz);
insert into keep_alive values (1, now());
```

### Matching functions

```sql
create or replace function haversine_km(lat1 float8, lon1 float8, lat2 float8, lon2 float8)
returns float8 language sql immutable as $$
  select 2 * 6371 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2)
  ));
$$;

create or replace function find_loads(p_origin text, p_dest text, p_radius float8 default 30)
returns table (load_id uuid, pickup_km float8, drop_km float8, score_km float8)
language sql stable as $$
  with o as (select lat, lng from hubs where code = p_origin),
       d as (select lat, lng from hubs where code = p_dest),
       c as (
         select l.id,
                haversine_km(o.lat, o.lng, ph.lat, ph.lng) as pickup_km,
                haversine_km(d.lat, d.lng, dh.lat, dh.lng) as drop_km
         from loads l
         join hubs ph on ph.code = l.pickup_hub
         join hubs dh on dh.code = l.drop_hub
         cross join o cross join d
         where l.status = 'open'
       )
  select id, pickup_km, drop_km, pickup_km + drop_km
  from c
  where pickup_km <= p_radius and drop_km <= p_radius
  order by pickup_km + drop_km
  limit 3;
$$;
```

Accepting must be atomic so two drivers can't take one load:

```sql
-- inside an RPC or a single server call
update loads set status = 'matched'
where id = $load_id and status = 'open'
returning id;
-- only if a row came back:
update matches set status = 'accepted', responded_at = now()
where id = $match_id and status = 'offered';
```

### Seed data

`supabase/seed.sql`: 15 hubs, 5 drivers, 8 loads. Coordinates below are approximate town centres; that's fine for 30 km matching.

| Code | English | Odia | Lat | Lng |
|---|---|---|---|---|
| BBSR | Bhubaneswar | ଭୁବନେଶ୍ୱର | 20.2961 | 85.8245 |
| CTC | Cuttack | କଟକ | 20.4625 | 85.8830 |
| PURI | Puri | ପୁରୀ | 19.8135 | 85.8312 |
| KHD | Khurda | ଖୋର୍ଦ୍ଧା | 20.1820 | 85.6180 |
| JJP | Jajpur | ଯାଜପୁର | 20.8500 | 86.3300 |
| BLS | Balasore | ବାଲେଶ୍ୱର | 21.4934 | 86.9135 |
| BAM | Berhampur | ବ୍ରହ୍ମପୁର | 19.3150 | 84.7941 |
| ANG | Angul | ଅନୁଗୋଳ | 20.8400 | 85.1012 |
| DNK | Dhenkanal | ଢେଙ୍କାନାଳ | 20.6587 | 85.5981 |
| PRD | Paradip | ପାରାଦ୍ୱୀପ | 20.3164 | 86.6085 |
| KDP | Kendrapara | କେନ୍ଦ୍ରାପଡ଼ା | 20.5000 | 86.4200 |
| BHD | Bhadrak | ଭଦ୍ରକ | 21.0583 | 86.4950 |
| SBP | Sambalpur | ସମ୍ବଲପୁର | 21.4669 | 83.9812 |
| RKL | Rourkela | ରାଉରକେଲା | 22.2604 | 84.8536 |
| NYG | Nayagarh | ନୟାଗଡ଼ | 20.1290 | 85.0956 |

Have an Odia speaker check the Odia names and add spoken variants to `aliases` (for example `bhubaneshwar`, `bbsr`, `cuttak`).

Seed loads so the demo route works: at least two open loads with pickup near CTC and drop near BBSR or KHD, one near PURI, and one far away that should never match.

All drivers, traders, phone numbers, vehicle numbers and e-way bill numbers are synthetic. Use phone numbers like `90000 00001` that are clearly fake.

## 5. API routes

| Method and path | Does |
|---|---|
| `POST /api/driver/missed-call` `{phone}` | Find or create driver; return the consent prompt |
| `POST /api/driver/consent` `{phone, digit}` | `1` logs consent; `9` runs withdrawal |
| `POST /api/driver/voice` multipart `{phone, audio}` | STT → extract → fuzzy fallback → match → offer; returns the log lines shown in the simulator |
| `POST /api/sms/inbound` `{from, text, msgId}` | Parse command, de-duplicate by `msgId`, act |
| `GET /api/sim/inbox?phone=` | Outbound messages for the simulator LCD |
| `POST /api/trader/loads` | Create load; optional e-way bill pre-fill |
| `GET /api/mock/ewaybill/[no]` | Synthetic e-way bill or a timeout when the outage flag is on |
| `GET /api/mock/vahan/[reg]` | Synthetic vehicle record or a timeout |
| `GET /api/ops/matches?tab=` | Rows for the dashboard |
| `POST /api/ops/matches/[id]/[action]` | `reveal`, `reject`, `no-show`, `complete` |
| `POST /api/ops/flags` | Toggle `interop_outage` |
| `POST /api/callerdesk/webhook` | Optional: map provider payload to the same handlers |
| `GET /api/keep-alive` | Touch `keep_alive` (daily cron) |

Protect `/ops` pages and `/api/ops/*` with a passcode checked in middleware (cookie set at `/ops/login`).

## 6. Key code

### 6.1 Telephony adapter

```ts
// lib/telephony/index.ts
export interface Telephony {
  sendSms(to: string, body: string, matchId?: string): Promise<void>;
}
export function telephony(): Telephony {
  return process.env.TELEPHONY === "callerdesk"
    ? require("./callerdesk").callerdesk
    : require("./simulator").simulator;
}

// lib/telephony/simulator.ts
import { db } from "../db";
export const simulator = {
  async sendSms(to: string, body: string, matchId?: string) {
    await db.from("messages").insert({ direction: "out", phone: to, body, match_id: matchId });
  },
};
```

### 6.2 Speech-to-text

```ts
// lib/stt.ts
export async function transcribe(audio: Blob): Promise<string | null> {
  const form = new FormData();
  form.append("file", audio, "note.webm");
  form.append("model", process.env.SARVAM_STT_MODEL!);
  form.append("language_code", "od-IN");
  try {
    const res = await fetch("https://api.sarvam.ai/speech-to-text", {
      method: "POST",
      headers: { "api-subscription-key": process.env.SARVAM_API_KEY! },
      body: form,
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.transcript?.trim() || null;
  } catch {
    return null;
  }
}
```

Confirm the request fields and the Odia language code against Sarvam's current STT docs before relying on this. If it returns `null`, try Gemini audio transcription once, then fall back.

### 6.3 Extraction

```ts
// lib/extract.ts
import { GoogleGenAI, Type } from "@google/genai";
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function extractRoute(transcript: string, hubs: { code: string; name_en: string; name_or: string; aliases: string[] }[]) {
  const codes = hubs.map(h => h.code);
  const prompt = `A truck driver in Odisha said this (Odia, may be transcribed imperfectly):
"${transcript}"
Find where the driver is now (origin) and where they are going (destination).
In Odia, "<place> ru" means "from <place>".
Only use these hubs: ${hubs.map(h => `${h.code}=${h.name_en}/${h.name_or}`).join(", ")}.
If you are unsure of either place, set confidence to "low".`;

  try {
    const res = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL!,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            origin: { type: Type.STRING, enum: codes },
            destination: { type: Type.STRING, enum: codes },
            confidence: { type: Type.STRING, enum: ["high", "low"] },
          },
          required: ["origin", "destination", "confidence"],
        },
      },
    });
    const out = JSON.parse(res.text ?? "{}");
    if (out.confidence !== "high" || out.origin === out.destination) return null;
    return { origin: out.origin, destination: out.destination };
  } catch {
    return null;
  }
}
```

Wrap the call in a timeout (8 s) with `Promise.race` if the SDK doesn't take a signal.

### 6.4 Fuzzy fallback (no AI)

```ts
// lib/fuzzy.ts
export function fuzzyRoute(text: string, hubs: Hub[]) {
  const t = text.toLowerCase();
  const found: { code: string; pos: number; from: boolean }[] = [];
  for (const h of hubs) {
    for (const name of [h.name_en.toLowerCase(), h.name_or, ...h.aliases]) {
      const pos = t.indexOf(name.toLowerCase());
      if (pos >= 0) {
        const after = t.slice(pos + name.length, pos + name.length + 4);
        found.push({ code: h.code, pos, from: /^\s*(ru|ରୁ|se|from)/.test(after) });
        break;
      }
    }
  }
  if (found.length !== 2) return null;
  found.sort((a, b) => a.pos - b.pos);
  const origin = found.find(f => f.from) ?? found[0];
  const destination = found.find(f => f !== origin)!;
  return { origin: origin.code, destination: destination.code };
}
```

The same function parses FROM-TO SMS replies (`CTC-BBSR`, `cuttack-bhubaneswar`).

### 6.5 Voice route

```ts
// app/api/driver/voice/route.ts
export const maxDuration = 60;

export async function POST(req: Request) {
  const form = await req.formData();
  const phone = String(form.get("phone"));
  const audio = form.get("audio") as Blob;
  const log: string[] = [];

  const driver = await getConsentedDriver(phone);      // 403 if no active consent
  const hubs = await getHubs();

  const transcript = await transcribe(audio);           // audio is never stored
  log.push(`Transcript: ${transcript ?? "(none)"}`);

  const route = (transcript && (await extractRoute(transcript, hubs)))
             ?? (transcript && fuzzyRoute(transcript, hubs));

  if (!route) {
    await telephony().sendSms(phone, t("fallback_route"));
    await audit("system", "driver", driver.id, "route_fallback_sms", { transcript });
    log.push("Route unclear, FROM-TO SMS sent");
    return Response.json({ log });
  }

  log.push(`Route: ${route.origin} to ${route.destination}`);
  const result = await createRequestAndOffer(driver, route, transcript, "voice");
  log.push(...result.log);
  return Response.json({ log });
}
```

Process synchronously: STT plus extraction takes a few seconds. If you need to return early (real webhook), use `after()` from `next/server` instead of unmanaged background work.

### 6.6 SMS command parser

```ts
// lib/sms.ts
export function parseSms(text: string) {
  const s = text.trim().toUpperCase().replace(/\s+/g, " ");
  let m;
  if ((m = s.match(/^(YES|NO|DONE|NOSHOW)\s?-?M?\s?-?(\d+)$/))) return { cmd: m[1], id: Number(m[2]) };
  if (s === "STATUS" || s === "STOP") return { cmd: s };
  return { cmd: "ROUTE", text };   // try fuzzyRoute on it
}
```

### 6.7 Mock interop

```ts
// app/api/mock/ewaybill/[no]/route.ts
export async function GET(_: Request, { params }: { params: Promise<{ no: string }> }) {
  const { no } = await params;
  if (await isOutage()) { await new Promise(r => setTimeout(r, 4000)); return new Response(null, { status: 503 }); }
  const bill = SYNTHETIC_BILLS[no];
  if (!bill) return Response.json({ error: "not_found" }, { status: 404 });
  return Response.json(bill);   // { ewbNo, fromPlace, toPlace, goods, weightKg, validUpto }
}
```

Callers use a 3 s timeout, so an outage always falls through to manual entry. In the README and deck, state clearly that these are mocks and describe the production path (licensed GST Suvidha Provider for e-way bill, official onboarding for vehicle data).

## 7. Phone simulator notes

- Record with `MediaRecorder` (`audio/webm`), stop automatically at 20 s, show a countdown.
- Sample clip buttons load files from `/samples` as a `Blob` and post them the same way, so the demo never depends on the room's noise.
- Poll `/api/sim/inbox?phone=` every 2 s and render new messages on the LCD.
- The SMS reply box posts to `/api/sms/inbound` with `msgId = crypto.randomUUID()`; a "Resend" button reuses the same ID to demo de-duplication.
- The right-hand log shows the `log` array each route returns.

## 8. 24-hour plan

| Hours | Build | Done when |
|---|---|---|
| 0–3 | Repo, Supabase project, `schema.sql`, `seed.sql`, `find_loads` tested in the SQL editor. One teammate starts CallerDesk signup and records Odia sample clips | `select * from find_loads('CTC','BBSR')` returns the expected loads |
| 3–7 | Simulator UI (keypad, LCD, record, samples, log panel); missed-call and consent routes; simulator telephony adapter | Consent appears on the LCD and in `consents` |
| 7–11 | `stt.ts`, `extract.ts`, `fuzzy.ts`, voice route, offer SMS | A clear sample clip produces an offer on the LCD |
| 11–15 | SMS parser and inbound route, atomic accept, masked trader SMS, ops dashboard with reveal, audit log view | Accept then reveal works end to end and every step is in `audit_events` |
| 15–18 | Failure drills: noisy clip fallback, no-show re-offer, outage toggle; STOP withdrawal; offer expiry | Each drill runs from the UI without touching the database by hand |
| 18–20 | Trader form with e-way bill pre-fill; CallerDesk inbound if available; README; deploy to Vercel; daily keep-alive cron | Public URL works on a phone browser |
| 20–24 | Deck, Agent Card, video recording, final checks | Everything uploaded on Unstop |

**Team of four:** backend and SQL; simulator and ops UI; STT, extraction and fallbacks; telephony, trader form, deck and Agent Card. Everyone helps with failure drills from hour 15.

**If you fall behind,** drop in this order: CallerDesk, offer expiry, trader e-way bill pre-fill (keep a manual form), landing page. Never drop consent, the human reveal gate or the failure drills.

## 9. Testing checklist

- [ ] `find_loads` returns nothing for a far-away route.
- [ ] Clear Odia clip gives the right route.
- [ ] Noisy clip triggers the FROM-TO SMS, and the reply completes the match.
- [ ] Gemini key removed: fuzzy fallback still works.
- [ ] Sarvam key removed: fallback path still reaches the FROM-TO SMS.
- [ ] Same SMS sent twice with the same `msgId` is processed once.
- [ ] Two drivers accept the same load: only one succeeds.
- [ ] Reveal is impossible from any route except `/api/ops/*` with the passcode.
- [ ] Trader views never contain the full driver number before reveal.
- [ ] No-show reopens the load and offers it to the next driver.
- [ ] Outage toggle: form falls back to manual, banner shows, audit entry written.
- [ ] STOP deletes the driver and their requests, cancels open matches, keeps the hashed consent row.
- [ ] No API keys in the git history (`git log -p | grep -i key` before making the repo public).

## 10. Deploy

1. Push to GitHub (public), import the repo in Vercel.
2. Add every variable from `.env.example` in Vercel project settings.
3. `vercel.json`:

```json
{ "crons": [{ "path": "/api/keep-alive", "schedule": "0 6 * * *" }] }
```

The daily ping stops the free Supabase project from pausing while judges review.

4. Open `/sim` on a phone and run the full journey once on the deployed URL.

## 11. Cost and scale notes (for the deck)

- Per driver request: one STT call on a note of at most 20 s (Sarvam bills per second, about ₹0.16 at the pay-as-you-go rate of ₹0.49/min), one Flash extraction call, one SQL query, two to four SMS.
- Matching cost does not grow with AI usage because it is plain SQL.
- Peak windows: early-morning dispatch and evening returns. Serverless routes scale out; the database does the heavy lifting with indexes on `loads(status, pickup_hub)`.
- First rollout: the Cuttack–Bhubaneswar–Khurda–Puri corridor, onboarding drivers through truck owner associations and loads through mandi agents (assisted mode).
- Production needs: DLT-registered SMS templates, a telephony provider with a DID, GSP access for e-way bill, and verified vehicle data access.

## 12. README outline

1. What it is (two sentences) and the last user.
2. Live demo link and the 3-minute video.
3. How to run locally (Node version, `.env.example`, `schema.sql`, `seed.sql`, `npm run dev`).
4. Demo walkthrough: happy path and the three failure drills.
5. Architecture diagram.
6. What is mocked and why.
7. Privacy: what is stored, for how long, and how to withdraw.
8. Team.
