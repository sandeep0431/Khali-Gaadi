# Khali Gaadi: Workflow

How a request moves from a missed call to a confirmed return load, including every failure path.

## 1. Actors

| Actor | Channel | Goal |
|---|---|---|
| Driver | Missed call, IVR keypad, voice note, SMS | Find a load for the return trip |
| Trader | Web form (SMS notifications) | Get a reliable truck for a load |
| Ops reviewer | Web dashboard | Approve contact exchange, resolve problems |
| System | Next.js API + Supabase | Transcribe, extract, match, notify, log |

## 2. Happy path

```mermaid
sequenceDiagram
    participant D as Driver (keypad phone)
    participant S as Khali Gaadi
    participant AI as Sarvam STT + Gemini Flash
    participant T as Trader
    participant O as Ops reviewer

    D->>S: Missed call
    S->>D: Callback: "Press 1 to agree to share your route"
    D->>S: Presses 1
    S->>S: Log consent
    S->>D: "Say where you are and where you're going"
    D->>S: Voice note (≤20 s): "Mu Cuttack ru Bhubaneswar jibi"
    S->>AI: Audio
    AI-->>S: origin CTC, destination BBSR, confidence high
    S->>S: Delete audio, run match query
    S->>D: SMS: "Load M-123: 2 t rice, Cuttack to Khurda, ₹3,200. Reply YES M123 or NO M123"
    S->>T: SMS: "Truck found for your load (driver 98XXXXXX21). Awaiting confirmation"
    D->>S: SMS: YES M123
    S->>O: M-123 appears in "Waiting for approval"
    O->>S: Clicks "Reveal contacts"
    S->>D: SMS with trader name and number
    S->>T: SMS with driver name, number and truck
    S->>S: Audit entries for every step
```

### Step by step

1. **Missed call.** The driver calls the Khali Gaadi number and hangs up (free for them). In the prototype this is the "Missed call" key in the phone simulator.
2. **Language and consent.** Callback: "Press 1 for Odia, 2 for Hindi." Then: "We'll use your route and phone number to find loads. Press 1 to agree. Press 9 at any time to stop." Consent row written with purpose `return_load_matching`.
3. **Voice note.** The driver speaks for up to 20 seconds. Example: "Mu Cuttack ru Bhubaneswar jibi, khali gaadi" (I'm going from Cuttack to Bhubaneswar, empty truck).
4. **Transcribe.** Audio goes to Sarvam speech-to-text with language Odia. The audio is discarded after the call returns.
5. **Extract.** Gemini Flash receives the transcript and the hub list and returns JSON restricted to known hub codes.
6. **Match.** One SQL query: open loads with pickup within 30 km of origin and drop within 30 km of destination, sorted by total detour. Top 3 kept, best one offered.
7. **Offer.** Driver gets one offer by SMS. Trader gets a masked notification.
8. **Accept.** Driver replies `YES M123`. Status becomes `accepted`.
9. **Human approval.** The match appears in the ops queue. The reviewer checks the vehicle verification badge and clicks "Reveal contacts". Status becomes `contacts_revealed`.
10. **Exchange.** Both sides receive each other's numbers. From here they coordinate directly.
11. **Close.** After the trip, ops marks it `completed` (or the trader texts `DONE M123`).

## 3. Trader path

1. Trader opens the load form on a phone browser.
2. Optional: enters an e-way bill number. The mock e-way bill API returns origin, destination, goods and weight, which pre-fill the form.
3. Trader confirms pickup hub, drop hub, goods, weight, offered price and pickup window.
4. Load saved with status `open`. If a driver whose route matches is already waiting, an offer goes out immediately.

**Assisted mode:** a mandi agent, transport association desk or dhaba owner can post loads or register a driver on someone's behalf. The record stores `assisted_by` so the audit log shows who entered it.

## 4. Match state machine

```mermaid
stateDiagram-v2
    [*] --> offered
    offered --> accepted: driver YES
    offered --> declined: driver NO
    offered --> expired: no reply in 30 min
    declined --> [*]: next candidate offered
    expired --> [*]: next candidate offered
    accepted --> contacts_revealed: ops approves
    accepted --> cancelled: ops rejects
    contacts_revealed --> completed: trip done
    contacts_revealed --> no_show: ops marks no-show
    no_show --> [*]: load reopened, next candidate offered
    cancelled --> [*]: load reopened
```

Load statuses: `open` → `matched` (an accepted match exists) → `assigned` (contacts revealed) → `delivered`. A load returns to `open` on decline, expiry, cancel or no-show.

Every transition writes a row to `audit_events` with actor (`driver`, `trader`, `ops:<name>`, `system`), old status, new status and reason.

## 5. Failure paths

### Drill 1: route not understood

```mermaid
flowchart TD
    A[Voice note] --> B[Sarvam STT]
    B -->|empty or error| E
    B --> C[Gemini Flash extraction]
    C -->|confidence high| M[Match]
    C -->|low, error or timeout| D[Fuzzy match hub names in transcript]
    D -->|two hubs found| M
    D -->|not found| E[SMS: Reply FROM-TO, like CTC-BBSR]
    E --> F[Driver replies CTC-BBSR]
    F --> M
```

- STT timeout: 10 s. Gemini timeout: 8 s.
- If Sarvam fails, retry once with Gemini audio transcription before falling back.
- The FROM-TO reply accepts codes (`CTC-BBSR`), names (`Cuttack-Bhubaneswar`) and Odia names.
- If the FROM-TO reply is also unreadable, the driver gets: "Call back and press 0 to talk to our desk." The request appears in the ops queue as `needs_help`.

### Drill 2: driver accepts, then no-show

1. Trader texts `NOSHOW M123` or ops sees the pickup window pass.
2. Ops clicks "Mark no-show". Driver's `no_show_count` goes up by one.
3. At 3 no-shows, the driver's new offers need ops approval first (not a ban).
4. Load returns to `open`; the next candidate gets an offer.
5. Trader SMS: "Truck didn't arrive. Finding another truck for your load."

### Drill 3: interop API down

1. Mock e-way bill or Vahan call times out after 3 s (or the "Simulate outage" toggle is on).
2. Trader form shows: "Couldn't fetch e-way bill details. Enter them below." Fields stay editable.
3. Vehicle marked `unverified`. The ops row shows an "Unverified vehicle" badge; reveal still allowed but the reviewer sees the risk.
4. Ops dashboard banner: "E-way bill lookup unavailable. Manual entry active."
5. `audit_events` records the outage and every manual entry made during it.

### Other cases

| Case | Handling |
|---|---|
| No matching load | SMS: "No load on this route now. We'll SMS you if one comes in the next 2 hours." Driver request kept `waiting` for 2 hours. |
| Duplicate SMS (network resend) | Inbound messages are de-duplicated by provider message ID (or hash of sender + text + minute in the simulator). |
| Reply for wrong or old match ID | SMS: "M123 is no longer open. Text STATUS to see your current offer." |
| Driver withdraws consent | `STOP` or key 9: driver's phone, routes and transcripts deleted; open matches cancelled; consent row kept with `withdrawn_at` and no personal data. |
| Two drivers accept the same load | Only the first `YES` moves the load to `matched` (row-level update with a status check); the second gets the next offer. |

## 6. SMS commands

| Command | Who | Effect |
|---|---|---|
| `YES M123` | Driver | Accept offer |
| `NO M123` | Driver | Decline; next offer sent if available |
| `CTC-BBSR` | Driver | Set route manually (fallback) |
| `STATUS` | Driver | Latest match and its state |
| `STOP` | Driver | Withdraw consent and delete data |
| `DONE M123` | Trader | Mark delivered |
| `NOSHOW M123` | Trader | Report no-show to ops |

Commands are case-insensitive, and spaces and hyphens are optional (`yes m123`, `YESM123`).

## 7. Message templates

Keep every message under 160 characters in English. Odia versions should be checked by a native speaker.

| Key | English |
|---|---|
| `consent` | We'll use your route and number to find loads. Press 1 to agree. Press 9 any time to stop. |
| `offer` | Load M{id}: {weight} {goods}, {from} to {to}, ₹{price}. Pickup by {time}. Reply YES M{id} or NO M{id} |
| `trader_masked` | Truck found for your load L{id}: driver {masked}. Waiting for confirmation. |
| `reveal_driver` | Confirmed M{id}. Call {trader_name} at {trader_phone}. Pickup {pickup_place} by {time}. |
| `reveal_trader` | Confirmed L{id}. Driver {driver_name}, {phone}, truck {reg_no}. |
| `fallback_route` | Couldn't hear the route. Reply FROM-TO, like CTC-BBSR. |
| `no_load` | No load on this route now. We'll SMS you if one comes in the next 2 hours. |
| `no_show_trader` | Truck didn't arrive. Finding another truck for your load L{id}. |
| `stopped` | Your data is deleted. Give a missed call any time to start again. |

## 8. Demo video script (max 3 min)

| Time | Shows |
|---|---|
| 0:00–0:20 | Problem: an empty truck returning from Cuttack; one line on what the driver loses. |
| 0:20–1:20 | Happy path in the phone simulator: missed call, consent, Odia voice note, offer SMS, `YES M123`. |
| 1:20–1:50 | Ops dashboard: match waiting, verification badge, "Reveal contacts", audit log entry. |
| 1:50–2:35 | Failure path: noisy clip, FROM-TO fallback SMS, reply, match continues. |
| 2:35–3:00 | Pillar summary and first-corridor rollout. |
