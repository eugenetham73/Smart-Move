# Smart Move: Robot Mission (3D)

**Play it:** open `dist/index.html`, or the Render address once it's hosted (see *Host it online* below).

A single-player, six-mission engineering game for Open House (ages 13–17, about 12–18 minutes).
Source → Transport → Secure → Improve → Build → Deliver.

## Files
- `dist/index.html`: **the ready-to-play game.** One self-contained file with the 3D engine built in.
  Double-click it to open in Chrome or Edge, copy it to the kiosk, or host it online (see below).
  Runs offline: only the Google Fonts need internet (it falls back gracefully). The QR code is drawn offline,
  but players need mobile data to open the form it links to.
- `src/game.html`: the editable source (HTML, CSS and JavaScript in one file).
- `src/three.min.js`: Three.js r128 (MIT licence, see `src/three.LICENSE.txt`), the 3D engine.
- `src/qr.js`: offline QR encoder (MIT licence, credited in the file).
- `build.py`: re-bundles `src/` into `dist/index.html` after you edit.
- `apps-script/`: the Google Apps Script that emails players their results (setup in `SETUP.md`).
- `render.yaml`: settings for hosting on Render.
- `tests/play3d.py`: automated play-through of all six missions (needs Playwright).

## Editing
1. Edit `src/game.html`. To test it directly, open it in a browser with `three.min.js` beside it
   (serving the folder works best: `python -m http.server` then visit http://localhost:8000/src/game.html).
2. Run `python build.py` to produce a new `dist/index.html`.

## Where things are in `src/game.html`
- `CONFIG` (top of the script): diploma names shown after each mission, and the Google Form link used by the
  final QR code. Keep the diploma names the same as `SKILLS` in `apps-script/Code.gs`.
- `MUSIC`: synthesised background music (Web Audio, no audio files). Themes per mission are in `TH`.
- `STAGES`: mission names, AURA's intro lines, star criteria.
- `stage1` … `stage6`: one function per mission (data + 3D scene + logic).
  - Mission 1 data: `COMP` (suppliers, costs, fit). Mission 2: `ITEMS`, `LIMIT`.
  - Mission 3: `HOT` (clues). Mission 4: `UPG`, `DEMAND`, `ELIMIT`.
  - Mission 5: `SLOTS`. Mission 6: `SHELF`, `ZONE`, `PKG0`, `START`.
- `final`: rating rules, engineering profile and QR code.
- `buildRobot`: the 3D AURA humanoid.

## Hardware hook
When the player presses **Run Mission** in Mission 6, the page fires
`document.dispatchEvent(new CustomEvent('robot-program', {detail:{program:[...]}}))`
with commands `fwd`, `left`, `right`, `pick`, `place`. Listen for it to drive a physical robot.

## Factory Makeover answer key (Mission 4)
- 3 stars, 45 coins: Rooftop solar + Improved production flow + Smart monitoring (Eco +37, 85 kW).
- With 40 coins: Rooftop solar + Smart LED (Eco 30, 84 kW), 2 stars.
- The budget carries over from Missions 1–3; thrifty play arrives with about 60 coins.

## Optional challenges removed
The timed disruptions (Mission 1 supplier, Mission 2 reroute, Mission 6 obstacle) and the optional spare-parts crate
have been removed. Each affected mission has a new third star; see CLAUDE.md.

## Profile email after the game
The final QR code can open a Google Form (name and profile pre-filled). After the player submits their
name and email, a Google Apps Script in your account emails them their profile and logs
the row in a Google Sheet. Setup: `apps-script/SETUP.md`.

## Host it online (GitHub + Render, free)
The game is one static file, so Render serves it as a free **Static Site**. There is nothing to build on Render.

1. **GitHub:** create a new repository (e.g. `smart-move-robot-mission`) and upload the contents of this folder,
   keeping the folder structure (`dist/`, `src/`, `apps-script/`, `render.yaml`, …). On github.com you can drag
   the files into **Add file › Upload files**, or from a terminal:
   ```
   git init && git add . && git commit -m "Smart Move: Robot Mission"
   git branch -M main
   git remote add origin https://github.com/<your-account>/smart-move-robot-mission.git
   git push -u origin main
   ```
2. **Render:** sign in at https://render.com with your GitHub account, click **New › Blueprint**, pick the repository
   and click **Apply**. Render reads `render.yaml` and creates a static site serving `dist/`.
   (Or: **New › Static Site**, pick the repository, leave *Build Command* empty / `echo done`, set
   *Publish Directory* to `dist`.)
3. Render gives you an address like `https://smart-move-robot-mission.onrender.com`. Open it on the kiosk browser
   and use the full-screen button in the game.

**Updating:** edit `src/game.html`, run `python build.py`, commit and push. Render redeploys automatically.

**Before making the repository public:** `apps-script/Code.gs` contains your Google Form and Sheet IDs. They are
not passwords (the sheet stays private to you), but you can make the repository **private**. Render works with
private repositories too.
