# Khali Gaadi: Design

The look comes from Indian goods transport: yellow commercial number plates, blue tarpaulin over loads, concrete highways. It should feel like a sturdy working tool, not a startup landing page.

## 1. Principles

1. **One bold element.** The yellow number-plate match chip and the keypad phone simulator carry the identity. Everything else stays quiet.
2. **Built for the driver first.** The phone simulator is the hero of the demo, because it proves the product works without a smartphone.
3. **Real content everywhere.** Odisha place names, Odia text, real-looking loads and rupee amounts. Never "Lorem ipsum" or "User 1".
4. **Dense and calm for ops.** Tables with thin borders, not grids of cards.
5. **Status colours mean status.** Green and red appear only for approved and failed states.

## 2. Colour tokens

| Token | Hex | Use |
|---|---|---|
| `--plate` | `#F2C230` | Match ID chip, the one primary button per screen |
| `--plate-ink` | `#1E2B38` | Text and border on plate yellow |
| `--ink` | `#1E2B38` | Body text, top bar |
| `--ink-2` | `#55606B` | Secondary text, table headers |
| `--tarp` | `#2F5D8A` | Links, selected row, focus ring |
| `--concrete` | `#E6E8E4` | Page background |
| `--panel` | `#FFFFFF` | Tables, forms, panels |
| `--rule` | `#D3D6D0` | Borders and row dividers |
| `--go` | `#2E7D4F` | Approved, revealed, completed |
| `--go-bg` | `#E3F0E8` | Background behind green status text |
| `--stop` | `#B3372B` | Failed, no-show, outage |
| `--stop-bg` | `#F7E4E1` | Background behind red status text |
| `--wait` | `#8A6A12` | Pending, offered (text) |
| `--wait-bg` | `#FBF1D3` | Background behind pending status text |
| `--lcd` | `#B9C4A2` | Phone simulator screen |
| `--lcd-ink` | `#25301C` | Text on the LCD |

```css
:root {
  --plate: #F2C230; --plate-ink: #1E2B38;
  --ink: #1E2B38; --ink-2: #55606B; --tarp: #2F5D8A;
  --concrete: #E6E8E4; --panel: #FFFFFF; --rule: #D3D6D0;
  --go: #2E7D4F; --go-bg: #E3F0E8;
  --stop: #B3372B; --stop-bg: #F7E4E1;
  --wait: #8A6A12; --wait-bg: #FBF1D3;
  --lcd: #B9C4A2; --lcd-ink: #25301C;
  --radius: 4px;
}
@media (prefers-color-scheme: dark) {
  :root {
    --ink: #E4E8EC; --ink-2: #A3ADB7; --tarp: #7FA9D6;
    --concrete: #151B21; --panel: #1E262E; --rule: #313B45;
    --go-bg: #1C3527; --stop-bg: #3D201C; --wait-bg: #3A3016;
    --go: #7CC79A; --stop: #EE8E82; --wait: #E2C065;
  }
}
```

Plate yellow, the LCD colours and `--plate-ink` stay the same in dark mode, because a number plate looks the same at night.

Check contrast: body text on `--concrete` and `--panel` must pass WCAG AA (4.5:1).

## 3. Typography

| Role | Font | Size / weight |
|---|---|---|
| UI and body | Barlow | 15–16 px, 400 |
| Headings | Barlow | 20 / 24 / 30 px, 500 |
| Match IDs, numbers, prices | Barlow Condensed | 15–28 px, 500 |
| Odia text | Noto Sans Oriya | Same size as surrounding text |
| Phone LCD | system monospace | 14 px |

```html
<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500&family=Barlow+Condensed:wght@500&family=Noto+Sans+Oriya:wght@400;500&display=swap" rel="stylesheet">
```

```css
body { font-family: "Barlow", "Noto Sans Oriya", system-ui, sans-serif; }
.num, .plate { font-family: "Barlow Condensed", "Barlow", sans-serif; }
```

Rules: sentence case everywhere, two weights only (400 and 500), line length under 75 characters, left-aligned text.

## 4. Signature component: number-plate chip

```css
.plate {
  display: inline-block;
  background: var(--plate); color: var(--plate-ink);
  border: 1.5px solid var(--plate-ink); border-radius: 3px;
  padding: 2px 7px; letter-spacing: 0.5px;
}
```

Used for match IDs (`M-123`) and load IDs (`L-045`) wherever they appear: ops table, trader confirmation, simulator SMS preview. Truck registration numbers use the same chip (synthetic numbers only, like `OD 05 X 1234`).

## 5. Screens

### 5.1 Phone simulator (`/sim`)

The demo hero. A basic keypad phone drawn in CSS, centred on the left; a "behind the scenes" log on the right showing what the system did (transcript, extracted route, match query result).

```
+-------------------------+   +-------------------------------+
|  [ LCD screen        ]  |   | What happened                 |
|  [ 98XXXXXX21        ]  |   | 10:42:03 Consent recorded     |
|  [ New SMS (1)       ]  |   | 10:42:15 Transcript: "..."    |
|  [ Load M123: 2 t ...]  |   | 10:42:16 Route: CTC to BBSR   |
|                         |   | 10:42:16 3 loads found        |
|  [Missed call] [Record] |   | 10:42:17 Offer M-123 sent     |
|  [1][2][3]              |   +-------------------------------+
|  [4][5][6]              |   Sample clips: [Clear] [Noisy]
|  [7][8][9]              |   Driver: [Raju, CTC v]
|  [*][0][#]              |
|  [Type SMS reply.....]  |
+-------------------------+
```

- LCD: `--lcd` background, `--lcd-ink` monospace text, no rounded corners inside the screen.
- Keys: physical look (solid fill, 1px darker bottom border), 44 px minimum touch target.
- "Record" holds to record (max 20 s, visible countdown). Sample clip buttons play pre-recorded audio for reliable demos.
- Driver selector switches between synthetic drivers.
- The log panel is the bridge for judges: it shows the AI and matching steps that the driver never sees.

### 5.2 Ops dashboard (`/ops`)

```
[Khali Gaadi ops]                     [Outage banner if any]
Waiting for approval (3)  |  Active  |  Needs help  |  Audit log

Match   Driver route        Load                    Vehicle      Status     
M-123   Cuttack to BBSR     2 t rice, CTC to Khurda Verified     Accepted   [Reveal contacts]
M-124   Puri to BBSR        40 crates tomato        Unverified   Accepted   [Reveal contacts]
M-119   Jajpur to CTC       1.5 t cement            Verified     Revealed   [Mark no-show]
```

- Plain table, thin `--rule` row dividers, `--panel` background, 4px radius on the table container only.
- Row actions: one dark button per row (`--ink` background, white text). Secondary actions in a small "More" menu.
- Status pills use the status token pairs (`--go` on `--go-bg`, and so on).
- Clicking a row opens a side panel with the transcript, extraction result, match score and that match's audit trail.
- After "Reveal contacts" the pill reads "Contacts revealed" and the row moves to Active.

### 5.3 Trader load form (`/trader`)

Single column, mobile first.

1. E-way bill number (optional) with a "Fetch details" button.
2. Pickup place and drop place (select from hubs, searchable, Odia and English names).
3. Goods, weight in tonnes, offered price in ₹, pickup window.
4. Phone number.
5. Primary button: "Post load" (plate yellow). Confirmation: "Load L-045 posted. We'll SMS you when a truck accepts."

If the e-way bill lookup fails: inline message under the field, "Couldn't fetch e-way bill details. Enter them below." Fields stay editable.

### 5.4 Landing page (`/`, optional)

Headline in plain words: "Trucks leave full and come back empty. Khali Gaadi finds them a load with one missed call." Beside it, a live or looping preview of the phone simulator. Below: three short lines on how it works and a link to the simulator. No stock photos, no gradient hero, no feature-card grid.

## 6. Copy rules

- Verb-first buttons: "Reveal contacts", "Post load", "Mark no-show", "Fetch details".
- The same verb carries through: button "Reveal contacts" leads to status "Contacts revealed".
- Errors say what happened and what to do. No "Oops", no "Something went wrong".
- No "please", no "successfully", no exclamation marks, no "AI-powered" badges.
- Empty states invite action: "No matches waiting. New ones appear here when a driver accepts."

## 7. Motion

One moment only: when a match is found, the plate chip slides in on the simulator LCD and in the ops table. Everything else changes instantly. Respect `prefers-reduced-motion`.

## 8. Icons

One set only: Lucide or Tabler, outline style, 16–20 px. Phone, truck, check, x, alert-triangle, clock, map-pin. No emoji in the interface.

## 9. Accessibility

- Visible focus ring: 2px `--tarp` outline with 2px offset.
- Touch targets at least 44 × 44 px.
- Status never shown by colour alone; the pill always has a word.
- Odia text uses `lang="or"` so screen readers pronounce it correctly.
- Forms have real labels, not placeholder-only fields.

## 10. Avoid

- Purple, violet or blue-to-purple gradients.
- Identical rounded cards with soft shadows for every piece of content.
- Glassmorphism, glow, neon, animated gradient backgrounds.
- ALL-CAPS labels above every heading.
- Default shadcn/ui radius and colours left unchanged.
- Fade-up animation on every section.
- Stock photos of trucks or "happy farmer" images.

Final check: generate the default "logistics dashboard" your tool would produce and compare. Anything that matches it, change.
