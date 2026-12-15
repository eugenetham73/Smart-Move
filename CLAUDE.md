# Handover guide: Smart Move: Robot Mission

Read this before changing the game. It records the design decisions made so far.

## What this is
A 3D browser game for a 2027 Open House booth (secondary school students, ages 13–17).
**Single-player** (deliberately changed from the original team concept), 12–18 minutes, played on a
large touchscreen, tablet or kiosk. The player builds and deploys a humanoid robot called **AURA**
across six missions, taking on a different engineering role in each:

| # | Mission | Role | Core mechanic |
|---|---|---|---|
| 1 | Global Parts Hunt | Supply Planner | Pick suppliers on a spinnable 3D globe |
| 2 | Air Cargo Challenge | Transport Controller | Load crates into a 3D cargo hold (green/amber/red placement) |
| 3 | Security Alert | Security Specialist | Find 5 clues (X-ray, seals in 3D; manifest, label, CCTV as documents); choose a response |
| 4 | Factory Makeover | Sustainability Engineer | Install green upgrades in a 3D factory; get energy demand under the limit |
| 5 | Build the Humanoid | Robot Engineer | Drag modules onto a 3D robot; diagnostics + fault tracing |
| 6 | Robot Delivery Mission | Robot Engineer | Block programming; robot walks a 3D warehouse past shelves |

The full original concept doc (from the user) is summarised here; key requirements honoured:
- Diploma connections are **revealed after** each mission ("You just used X, skills developed in Y"), never before.
- **Never say "failed"**: use "Mission incomplete. You identified three improvements…".
- **Optional challenges removed (Nov 2026):** no timed mid-mission disruptions (M1 supplier, M2 reroute,
  M6 obstacle) and no optional spare-parts crate. `countdown()` is still defined but unused.
  Replacement third stars: M1 top-rated supplier for every part within 55 coins (min 54);
  M2 all heavy items on the cargo floor; M6 shortest route, 8 blocks or fewer (and 'within 2 runs' now counts all runs).
- Earlier choices have consequences later (see below).

## Files
- `src/game.html`: all source (CSS + HTML + JS, about 1,100 lines). Edit this.
- `src/three.min.js`: Three.js **r128** (UMD build, global `THREE`). Do not upgrade casually:
  newer versions are ES-module only and some APIs differ.
- `build.py`: inlines three.min.js → `dist/index.html` (single offline file, about 0.7 MB). Run after every edit.
- `tests/play3d.py`: Playwright play-through of all six missions; run it after changes.
- `src/qr.js`: offline QR encoder (Kazuhiko Arase, MIT), bundled from qrcode-terminal 0.12.0; build.py inlines it.
- `apps-script/Code.gs` + `SETUP.md`: Google Apps Script backend. `setup()` creates the Google Form, response Sheet
  and submit trigger in the owner's account. The form asks only for name + email (profile code is prefilled).
  On submit it emails the player their profile (MailApp) and adds Name, Email, Suitable diplomas (and nothing else)
  to the **Players** tab of the private sheet `SETTINGS.SHEET_ID` (shared only with TEAM_VIEWERS / TEAM_EDITORS).
  Suitable diplomas = `suitableDiplomaList()`: diplomas of the 3-star missions, else the best-scoring missions.
  No form destination sheet; unsent emails are tracked in script property UNSENT for `resendUnsent()`.

## Hard constraints
- **Must work offline as a single file** (kiosks may have no internet). No external assets: all 3D
  models are built from primitives in code, textures are drawn on canvas, music is synthesised.
  Only Google Fonts is fetched from the internet (fails gracefully). The QR code is drawn offline (`qrCanvas()`).
- If published as a claude.ai artifact: no alert/confirm/prompt, no remote images, no fetch to other hosts.
- Touch first: every drag also works as tap-then-tap. Targets at least 44 px.
- **Do not use real brands/logos** (e.g. airline or airport logos from the concept art). The skyline is generic "Singapore-inspired".
- Visual direction: dark navy UI, teal `#1fd8c8`, lime `#b4f03c`, orange `#ff8a3d`; fonts Chakra Petch + Nunito Sans.

## Code map (src/game.html)
- `CONFIG`: diploma names per mission (exact RP names, confirmed Dec 2026) + form URL. Keep `SKILLS` in Code.gs identical.
  Mission 1 (Supply Chain Management; Business Process & Engineering Management) is confirmed by the user.
- `MUSIC`: adaptive Web Audio soundtrack. Themes `TH.intro`, `TH.s0`…`TH.s5`, `TH.final`;
  `MUSIC.tension(true)` during countdowns; `MUSIC.jingle()` on stage clear. Header toggle + volume (localStorage).
- 3D toolkit: `view3D()` (renderer/scene/camera per stage, raycast `pick`, `onTap`, `camTo`, auto-dispose on stage change),
  `anim()`, `popIn/popOut`, `std()` materials, `canvasTex/faceTex/textSprite`, `buildRobot()`, `snapRobot()` (PNG snapshots for 2D spots).
- `dragify()`: HTML drag/tap. Drops onto a 3D canvas are resolved through `canvas._pick(x,y)` (raycast) and hover via `canvas._hover(id)`.
- State `S`: `budget` (starts 100), `eco`, `ready` (0–100%), `stars[6]` (max 3 each, 18 total), `flags` (consequences).
- Flow: `intro()` → `startStage(i)` → `stageN(el)` → `finishStage({stars,budget,eco,ready,notes})` → `final()`.
- `window.__V` is a debug hook used by the test; harmless to leave.

## Profile QR → Google Form → email (Dec 2026)
- `CONFIG.formUrl` = prefilled form link from `setup()`; the game swaps `__NAME__` and `__PROFILE__`. Empty → QR uses `resultUrl`.
- Profile code, e.g. `Engineering-Innovator.S15.R82.B46.E46.M333222.T035.D1.Cxxxx`: rating, stars, readiness,
  coins, eco, per-mission stars, improvement-tip indices, delivered, check (`profileCheck()`, keyed by `CONFIG.profileKey`).
- Keep in sync with Code.gs: `profileKey`/`PROFILE_KEY`, `IMPS` order, `CONFIG.skills`/`SKILLS`, rating names/`RATINGS`.
- Email quota: about 100/day on personal Gmail, about 1,500/day on Workspace; `resendUnsent()` retries.

## Consequence chain (keep it intact)
- M1 cheap actuators (`flags.cheapActuator`) → M6 robot moves slower.
- M1 uncertified battery chosen (Bargain Cells, `flags.uncert`) → M5 power fault.
- M2 fragile part in a red slot (`flags.damaged`) → M5 that module fails diagnostics.
- M4 improved production flow → faster M5 diagnostics.
- **Budget carries over**: M1 spending (about 40–60) + M3 reject (10) + M5 repairs (8 each) determines M4 money.

## Balancing reference (Mission 4)
Upgrades (cost/eco/kW): solar 25/20/20, LED 15/10/10, AC 20/12/14, monitoring 10/5/4, equipment 20/10/12, flow 10/4/5.
Demand starts 114 kW, limit 100. Monitoring bonus +8 Eco needs monitoring + 2 others.
- 3 stars minimum cost **45**: solar + flow + monitoring (best: Eco 37, 85 kW).
- With 40 coins: solar + LED (2 stars). Trap: monitoring + flow + AC = Eco 29 (one short).
- Thrifty play arrives at M4 with about 60 coins; a 3-star M1 (54 coins) arrives with 46, still enough for 3 stars in M4.

## Final ratings (in `final()`)
Smart Move Master, Engineering Innovator, Green Mission Champion, Logistics Strategist, Robot Rescue Hero
(renamed from "Robot Rescue Team" for single player).

## Open ideas discussed but not built
- Make the budget carry-over visible (M1 hint "coins saved fund factory upgrades"; M4 arrival breakdown).
- Physical booth add-ons (RFID cards, live robot via the `robot-program` event, props) and Phase 2 guided scenario builder.
- Performance check on the real kiosk; soft shadows can be disabled in `view3D()` if slow.

## Testing
`pip install playwright` (uses system Chrome), then `python build.py && python tests/play3d.py`.
Expect only "Failed to load resource" errors when offline (fonts/QR). Check `tests/screens/*.png`.
