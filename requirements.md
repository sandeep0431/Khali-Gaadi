# Khali Gaadi: Requirements

Return-load matching for small truck owners in Odisha, built for feature phones, weak networks and Odia speakers.

Track: Code Relay 5.0, AI for Bharat, Sub-track 04 (Mobility, Trade and Infrastructure).

## 1. Problem and last user

**Last user:** an owner-driver of one or two trucks on Odisha corridors (Cuttack, Bhubaneswar, Khurda, Puri, Jajpur). Uses a basic keypad phone, speaks Odia, may not read well, often has weak signal on the highway.

**What they lose today:** after delivering a load, the truck usually drives back empty. The driver pays fuel and tolls for the return trip and earns nothing on it. Loads that would fill the truck exist (small traders, farmer groups, mandi agents), but the two sides never find each other in time. Existing load boards assume a smartphone, internet and literacy.

> Before using any loss figures in the deck, either cite a source or show your own calculation with its assumptions (for example: return distance × diesel cost per km).

**Secondary users:**
- Small trader or farmer group: has a load to move, wants a reliable truck without a broker's cut.
- Ops reviewer: a human who approves contact exchange and handles disputes and no-shows.

## 2. Scope

### In scope (prototype)
- Driver entry by missed call (simulated) and Odia voice note.
- Speech-to-text and AI extraction of origin and destination.
- Deterministic matching against open loads.
- Offer by SMS, reply YES/NO by SMS.
- Masked contacts until a human approves.
- Ops dashboard with approval, no-show handling and an audit log.
- Trader load entry through a simple web form, optionally pre-filled from a (mocked) e-way bill.
- Consent capture and withdrawal.
- Three failure drills (see section 6).

### Out of scope (say so in the deck)
- Payments, escrow, invoicing.
- Real Vahan or e-way bill access (mocked; production path is through a licensed GST Suvidha Provider and official API onboarding).
- Live GPS tracking.
- Production SMS (needs TRAI DLT registration of sender ID and templates).

## 3. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-1 | A driver can start a session by a missed call from a registered or new number. | Must |
| FR-2 | Before anything is recorded, the system asks for consent (press 1 to agree) and logs it with purpose and timestamp. | Must |
| FR-3 | The driver records a voice note of at most 20 seconds stating where they are and where they are going. | Must |
| FR-4 | The voice note is transcribed with an Odia speech-to-text model. | Must |
| FR-5 | An LLM extracts `origin_hub`, `destination_hub` and `confidence`, restricted to a fixed list of hubs. | Must |
| FR-6 | If extraction fails or confidence is low, a non-AI fuzzy match on hub names is tried; if that fails, the driver gets a FROM-TO SMS prompt. | Must |
| FR-7 | Matching returns up to 3 open loads whose pickup is within 30 km of the driver's origin and whose drop is within 30 km of the driver's destination, sorted by total detour. | Must |
| FR-8 | The driver receives one offer at a time by SMS with a match ID and replies `YES <id>` or `NO <id>`. | Must |
| FR-9 | The trader is notified with a masked driver number. | Must |
| FR-10 | Real phone numbers are revealed to both sides only after an ops reviewer clicks "Reveal contacts". | Must |
| FR-11 | Ops can mark a match as no-show; the load is offered to the next candidate automatically. | Must |
| FR-12 | Every state change is written to an append-only audit log. | Must |
| FR-13 | A trader can post a load through a web form; entering an e-way bill number pre-fills origin, destination and weight from the mock API. | Should |
| FR-14 | If the interop API is down, the form switches to manual entry and the ops dashboard shows the outage. | Must |
| FR-15 | A driver can withdraw consent by sending STOP or pressing 9; their data is deleted and open matches are cancelled. | Must |
| FR-16 | The driver can text `STATUS` to get the state of their latest match. | Should |
| FR-17 | Offers expire after 30 minutes without a reply and move to the next driver. | Should |

## 4. Non-functional requirements

| Area | Requirement |
|---|---|
| Access | The whole driver journey works with voice, keypad digits and plain SMS. No app, no internet on the driver side. |
| Language | Odia first. Prompts and SMS available in Odia and English. Hindi as a stretch goal. |
| Latency | Voice note to first offer in under 15 seconds in the demo. |
| SMS length | Every SMS fits in 160 characters (English) or is kept short in Odia. |
| Privacy | Audio is not stored after transcription. Phone numbers are stored server-side only and masked in every trader-facing view. |
| Security | No API keys in the repo. Supabase service-role key used only in server routes. Ops pages protected by a secret or Supabase auth. |
| Reliability | Every external call (STT, LLM, mock APIs) has a timeout and a defined fallback. |
| Cost | Runs entirely on free tiers and free credits during Round 1. |
| Data | Synthetic data only. No real drivers, traders, vehicle numbers or GSTINs. |

## 5. Pillar coverage (6 of 6)

| Pillar | Where in the journey | Why the solution fails without it |
|---|---|---|
| Privacy and Consent (compulsory) | Consent before recording; STOP to withdraw; audio deleted after transcription; numbers masked until approval; audit log of who saw what. | Drivers will not share location and phone numbers with strangers. Without consent and masking there is no lawful basis and no trust. |
| Inclusive Access | Missed call, Odia voice note, keypad digits, FROM-TO SMS fallback; a dispatcher or dhaba owner can register on behalf of a driver (assisted mode). | The last user cannot use an app or type long text. Without voice and IVR they never enter the system. |
| Low-bandwidth and Offline | Driver side is voice and SMS only; inbound SMS are idempotent by message ID so a resend never creates a duplicate request. | Highways have weak data coverage. An app-based flow drops requests exactly where the trucks are. |
| Interoperability | E-way bill lookup pre-fills load details; Vahan lookup verifies the truck. Both mocked with realistic schemas. | Without them, traders type details by hand (errors, wrong matches) and nobody can check the truck is real. |
| Auditability and Human Oversight | Contact reveal needs human approval; no-shows and disputes are decided by ops; append-only audit log; STATUS SMS for the driver. | An AI mistake would expose phone numbers or commit a driver to a wrong load with no way to undo it. |
| Scale and Operations | First corridor: Cuttack–Bhubaneswar–Khurda–Puri. Peak: morning dispatch and evening return. Serverless backend, deterministic matching, one LLM call per request. | Without a rollout plan and cost per request, it is a demo, not a service. |

## 6. Failure drills

| # | Failure | System response |
|---|---|---|
| 1 | Speech-to-text is empty, noisy or low confidence | Fuzzy hub match on the transcript; if still unclear, SMS: "Couldn't hear the route. Reply FROM-TO, like CTC-BBSR." Matching continues from the reply. |
| 2 | Driver accepts, then does not show up | Ops marks no-show; driver gets a warning count (not a ban); load is offered to the next candidate; trader gets "Finding another truck" SMS. |
| 3 | E-way bill or Vahan API is unavailable | 3-second timeout; trader form switches to manual entry; vehicle marked "unverified" and contact reveal still needs ops approval; ops banner shows the outage. |

Also handled: duplicate SMS, expired offers, no matching load ("No load on this route now. We'll SMS you if one comes in the next 2 hours.").

## 7. Declarations (for the deck and Agent Card)

- **Interface:** voice (IVR) and SMS for drivers, web form for traders, web dashboard for ops.
- **Models:** Sarvam speech-to-text (Odia support, per-second billing, free signup credits); Gemini Flash for extraction (free tier, fast, structured JSON output). Matching uses no AI.
- **Stack:** Next.js on Vercel, Supabase Postgres, browser phone simulator, optional CallerDesk for real calls.
- **Data source:** synthetic drivers, loads, vehicle numbers and e-way bills.

## 8. Deliverables

- Pitch deck PDF (max 10 slides, official template).
- `AgentCard_<TeamName>.pdf` (1 page, consistent with the deck).
- Demo video, max 3 minutes: one full journey and one failure path.
- Public GitHub repo with README.

## 9. Acceptance criteria

- A judge can open the simulator, press "Missed call", agree to consent, record or play a sample Odia clip, and receive an offer SMS.
- Replying `YES <id>` puts the match in the ops queue; clicking "Reveal contacts" shows both numbers and writes an audit entry.
- Each failure drill can be triggered from the UI and recovers without manual database edits.
- `STOP` removes the driver's data and cancels their open matches.
- The repo runs locally from the README with only free accounts.
