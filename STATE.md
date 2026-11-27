# STATE.md — SKYLINE COURIER (Island Run)

## Submittability Verdict
**YES — build looks submittable** (Round 1 submitted 19:53 WIB, submission 01a217ea-f883-7087-b2b7-92a97852d407, rank 78/6258, score 739158. Round 2 revision below is staged to auto-submit as a new entry before the Round 2 cutoff Fri 27 Nov 07:57 WIB.)

---

## Round 2 Revision (26 Nov 2026 ~22:30–23:00 WIB, target top 10)

### Why revise
Round 1 rank 78/6258 (score 739158). Research (top-entry analysis + GitHub repo/skill research) found the judge only ever sees (a) a 4-shot contact sheet and (b) a source outline capped at 1,536 tokens; criterion 1 (complete flight game visible in screenshots) decides first. Gaps vs the rank 73–81 cluster: no cockpit view, only 3 missions, courier theme lowest-stakes, and all depth systems (PAPI, FPM grading, fuel/damage) invisible in title/screenshots.

### What changed (build repo HEAD 635f67a)
- **Cockpit view (C key)** — new `game/src/cockpit.js` (`drawCockpitFrame`): glareshield, windscreen pillars, top bar, dashboard with 3 live dials (ASI kt / ALT ft / VSI FPM with stall warning), fuel + throttle bars, stall/terrain warnings. Camera sits at the nose (`dist -2.4`, eye +1.3) with damped roll (0.45x). Shot 3 (`?shot=play&seed=2`, storm) is now taken from the cockpit. Frame is drawn UNDER the HUD so corner panels stay readable.
- **5 missions (was 3)** — new `M04 RIDGE RESCUE` (3 ridge gates + short lighthouse-strip landing, afternoon, 15 KT wind) and `M05 WILDFIRE SCOOP` (5 low lagoon scoop passes + fire drop + tight-fuel landing on the lit strip, storm, 20 KT wind). New ring courses in `world.js`, new runway names (LIGHTHOUSE STRIP 09, FIRELINE STRIP 04). Title screen lists all 5 (keys 1–5, clickable); complete screen says ALL 5 SORTIES.
- **Judge-readable depth claims on the title screen** — "5 MISSIONS · FUEL & DAMAGE · PAPI + FPM GRADE" / "COCKPIT / CHASE VIEWS · GRADED LANDINGS" (rules explicitly allow text addressed to the judge).
- **Live FPM touchdown grading** — `gradeTouchdownFPM(sinkRate)` in `missions.js` (≤200 FPM GREASED IT / ≤400 FIRM BUT FAIR / ≤650 HARD TOUCHDOWN / else SLAMMED IN); centered pill during final approach ("VS -120 FPM · ON GLIDESLOPE · GREASED PACE"); debrief landing row now shows speed + centerline offset + FPM + grade word.
- **Deeper flight model** (`plane.js`) — `computeLiftCoefficient(pitch)` CL(α) with parabolic CD (`CD = 0.0038 + 0.0028·CL²`, cruise behaviour unchanged), ground-effect cushion below 14 m AGL, stall buffet roll wobble, `damageModel()` helper. `fuelBurnDecision()` in `missions.js` names the throttle/fuel trade-off for the outline.
- **Game feel** — camera trauma shake (`cam.trauma`, decays 1.5/s; 0.14 ring, 0.45 touchdown, 0.85 hard hit) in `render.js`.
- **Dead code removed** — `game/src/feel.js` (4,642 bytes) was a complete game-feel module never imported by anything; deleted. Full-line comments + JSDoc stripped across `game/src` to fund the new code. Dossier text **159,042 / 163,840 bytes** (was 163,712; headroom 4,798).
- **Favicon 404 fixed** — `<link rel="icon" href="data:,">` in `game/index.html`.

### Verification (Round 2)
- `node --check` on all `game/src/*.js`: PASS. `MAKEFUN_OUTPUT_DIR=/tmp/out-r4 node main.ts`: exit 0, dossier text 159,042 bytes, 4 images, schema makefun/dossier/v1.
- Headless Chrome QA driver (`/tmp/flight-qa.mjs`, CDP, 1280x720): **ALL 16 checks PASS, 0 console errors** — 4 real screenshots, playtest title → playing → paused → playing → restart, C toggles cockpit on/off, Digit4 selects Ridge Rescue, Digit5 selects Wildfire Scoop, 5 missions present. All 4 screenshots visually inspected (title card fits, cockpit gauges agree with HUD, debrief row fits).
- Headless autopilot sim (`/tmp/autopilot-test.mjs`, all 5 missions): ring-run 6/6 rings 39s fuel 40%; island-hop landed 28s fuel 58%; storm-courier landed 35s fuel 28%; ridge-rescue 3/3 landed 27s fuel 49%; wildfire-scoop 5/5 landed 35s fuel 24%; **0 crashes, hull 100% on all five**.
- Screenshots regenerated into `screenshots/`: 1-start.jpg 134,592 B; 2-play.jpg 100,309 B; 3-rings.jpg 104,654 B (cockpit storm); 4-end.jpg 113,356 B (all ≤256 KiB).

### Submit plan (Round 2)
Sync `game/` + `screenshots/` + STATE.md to submit repo `~/bounties/best-flight-game-20261126-0057-src`, re-bundle loose transcripts, run kit `check` (expect 0 failed), then auto-submit as a new entry for Round 2 (cutoff Fri 27 Nov 07:57 WIB; final Sat 28 Nov 07:57 WIB).

---

## What Works
- **Complete, original offline 2.5D/3D Canvas flight game** (`SKYLINE COURIER — Island Run`) under `game/`, pure HTML5 Canvas 2D + procedural WebAudio synth, zero external libraries, zero network requests.
- **File structure (12 source files, 162,868 bytes total — 100% fits inside `text_max_bytes: 163840` without truncation)**:
  - `game/index.html` — offline page shell, full-viewport canvas, accessible `#status` live region
  - `game/src/config.js` — flight envelope, camera, world, scoring, and 3 weather palettes (Clear Morning, Golden Coast, Squall Dusk)
  - `game/src/random.js` — deterministic Mulberry32 seeded PRNG
  - `game/src/world.js` — procedural 3D faceted archipelago islands (turquoise reefs, surf rings, sandy beaches, shaded ridges, trees), coastal runway with piano-key markings, centerline, edge beacons, dynamic PAPI glide-slope lights, hangar, control tower, fluttering windsock, red-and-white lighthouse, sailboats, volumetric clouds, and mission ring courses
  - `game/src/plane.js` — lift/drag/thrust/gravity aerodynamics, coordinated banked turning, throttle-dependent fuel burn, crosswind drift & turbulence gusts, stall recovery with guaranteed low-speed control authority, swept ring capture, runway touchdown/rollout & damage/crash diagnostics, wingtip vapor trails
  - `game/src/render.js` — true 3D chase camera projection with near-plane polygon clipping, horizon-aligned sky/sun/lens glare, shimmering ocean swells, cloud ground shadows, back-to-front shaded islands/structures/clouds/rings, projected plane shadow, articulated 3D Kestrel-4 prop aircraft (deflecting ailerons/flaps/elevator, 3D prop disc + blades, nav lights, bush landing gear), speed lines & storm rain
  - `game/src/hud.js` — glass-cockpit HUD (top heading compass with waypoint bug, left knots airspeed tape with stall/landing/cruise arcs, right feet altimeter tape + AGL + VSI, center pitch ladder & wind-drifting Flight Path Vector, bottom-left throttle/fuel/airframe/wind panel, bottom-right tactical archipelago radar, mission objective & score strips) plus interactive Title/Pause/Crashed/Mission Complete overlays
  - `game/src/missions.js` — 3 sequential missions (`M01 Ring Run`, `M02 Island Hop`, `M03 Storm Courier`), live objectives, and full score breakdown (`Rings + Landing + Time & Fuel − Damage`) + grade (`S/A/B/C`)
  - `game/src/audio.js` — pure WebAudio oscillator engine hum, filtered noise slipstream/wind rush, ring chimes, touchdown chirp, impact thuds, caution beep, and mission complete fanfare (mute toggle `M`)
  - `game/src/input.js` — keyboard (`WASD`/Arrows pitch & bank, `Shift`/`Ctrl` throttle, `Space` airbrake, `P` pause, `R` restart, `Enter` start/next, `I` invert pitch, `M` mute, `1–3` mission select) + gentle mouse steering + canvas button clicks
  - `game/src/shots.js` — deterministic autopilot-driven `?shot=start|play|end&seed=` screenshot scenes
  - `game/src/main.js` — fixed-timestep game loop and 6-state machine (`title`, `playing`, `paused`, `crashed`, `landed`, `complete`)
- **Root files**:
  - `main.ts` — starter hand-in logic preserved verbatim; top comment authored for Skyline Courier (ensures `main.ts` has authored lines for `thinking_reproduces`)
  - `serve.ts` — starter version preserved unchanged
  - `shots.json` — updated to the 4 required shots (`1-start.jpg`, `2-play.jpg`, `3-rings.jpg`, `4-end.jpg`)
  - `vendor/makefun-game.ts` — untouched (`sha256: dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129`, exact match to kit starter)
  - `.makefun/owner.json` & `LICENSE` (MIT) — intact

---

## Real Screenshots (1280×720 JPEG, untouched Chrome renders)
Captured with local `Google Chrome for Testing 159.0.8154.6` via CDP against `node serve.ts --port 8080`, visually inspected and verified:
- `screenshots/1-start.jpg` (`?shot=start&seed=1`) — **141,050 bytes** (138 KiB ≤ 256 KiB): Cover shot showing dispatch menu card, live Kestrel-4 plane in frame, glowing golden Ring 1 + coastal runway & lighthouse ahead, lush islands & clouds, and full HUD (HDG, KT, FT, THR, FUEL, radar).
- `screenshots/2-play.jpg` (`?shot=play&seed=1`) — **114,160 bytes** (112 KiB ≤ 256 KiB): Active Mission 1 chase view diving toward Ring 2 with runway/control tower/lighthouse off the port wing, pitch ladder + FPV, live score & instruments.
- `screenshots/3-rings.jpg` (`?shot=play&seed=2`) — **112,092 bytes** (110 KiB ≤ 256 KiB): Mission 3 Storm Courier banked crosswind approach in golden-amber squall lighting with rain streaks, wingtip vapor trails, glowing Ring 4 & 5 aligned with the lit runway & PAPI lights, 19 KT wind vector, 42% fuel.
- `screenshots/4-end.jpg` (`?shot=end&seed=1`) — **128,938 bytes** (126 KiB ≤ 256 KiB): Mission 2 Island Hop cleanly landed & stopped (`0 KT`, `AGL 0 FT`, Grade `S`, full score breakdown card) with the entire aircraft parked visibly on the runway threshold beneath the debrief card.

---

## Verification Results

### 1. Last `grade-local` Output (verbatim)
Command run:
```bash
cd ~/bounties/best-flight-game-20261126-0057-kit && node cli/makefun.mjs grade-local --kit . --bot ~/bounties/best-flight-game-20261126-0057 --driver process
```
Exact output (exit code 1):
```text
makefun grade-local: best-flight-game-20261126-0057 is a program/v1 competition: its scorer and reference data are not published in the kit, so the house grades it from its competition directory (--kit competitions/best-flight-game-20261126-0057)
```
Note: Confirmed in kit `RULES.txt` ("2. There is no local grade of this competition: the server grades every entry, and the entry's status shows its score."). Not a Node version issue (Node v24.22.1 ran `makefun.mjs` and `main.ts` cleanly).

### 2. Local Gate & Determinism Simulation (all PASS)
- `MAKEFUN_OUTPUT_DIR=out1 node main.ts` & `MAKEFUN_OUTPUT_DIR=out2 node main.ts`: exited 0; `diff -r out1 out2` confirmed **byte-for-byte identical outputs**.
- `buildDossier` output: **830,933 bytes** (cap 1.5 MiB = 1,572,864 bytes); `schema: makefun/dossier/v1`; `images: 4`; `text_bytes: 163,712` (cap 163,840 bytes — all 12 source files included whole).
- `readGameTree` / `htmlFacts` / `sourceImports` gate check: `13` entries under `game/` (cap 993), `162,868` bytes (cap 48 MiB), **0 broken or external references**, **0 `http(s)://` URLs**, all `.js` modules pass `node --check`.
- `vendor/makefun-game.ts` SHA-256 matches `kit/starter/vendor/makefun-game.ts` identically.

### 3. Headless Chrome Play-Test (PASS)
- Loaded `http://127.0.0.1:8080/` in Chrome 159 (`1280×720`):
  - Initial: `{"screen":"title","mission":"ring-run","ringsCleared":0,"speedKt":115,"altFt":366,"fuel":92,"score":0}`
  - After `Enter`: `{"screen":"playing","mission":"ring-run","ringsCleared":0,"speedKt":115,"altFt":366,"fuel":92,"score":0}`
  - After holding `D + Shift + W` (1.2s): `{"screen":"playing","mission":"ring-run","ringsCleared":0,"speedKt":107,"altFt":468,"fuel":89,"score":0}`
  - After `P` (pause): `{"screen":"paused",...}` -> After `P` (resume): `{"screen":"playing",...}` -> After `R` (restart): `{"screen":"playing","altFt":366,"fuel":92,...}`
- **ZERO console or runtime errors** across all 4 shot URLs and interactive play-test.

### 4. `makefun check` Status
- **Not run**: No `transcripts.tar.gz` bundle exists yet and no GitHub repository has been created (explicitly excluded by the build brief).

---

## What Is NOT Done (Operator Handoff)
- Create public GitHub repo (or source bundle) & add required make.fun README badges + GitHub About topic `makefun` (if submitting via GitHub).
- Export & bundle this Antigravity session's transcripts (`transcripts.tar.gz` with run record).
- Run `node cli/makefun.mjs check --kit . --repo ~/bounties/best-flight-game-20261126-0057 --transcripts transcripts.tar.gz`.
- Submit via `makefun submit` before Round 1 closes.
- Note: untracked `agy-build.log` in repo root was left uncommitted (belongs to outer session wrapper; delete or ignore before pushing to GitHub).

## Blockers
- None for the game build. `grade-local` is unsupported by design for `program/v1` competitions (server-graded only); all equivalent local gate checks pass.

---

# ROUND 2 — Revision for Round 2 cutoff Fri 27 Nov 07:57 WIB (2026-11-27T00:57:00Z)

## Round 1 result (via `makefun rounds`, 22:35 WIB 26 Nov)
- Entry 01a217ea-f883-7087-b2b7-92a97852d407: **rank 78 of 6,258, score 739158** (win rate 0.739158).
- Neighbours 73–83 are all full 3D flight sims: WebGL2/Three.js chase + cockpit views,
  4–6 missions, aerodynamics, PAPI runways, FPM touchdown grading, fuel/hull decisions
  (e.g. @qwe12yuh "FJORDLINE" 740261, @zcode "SCOOPER 41" 738200). Gap 73rd→78th is
  0.003 — the field is dense; the winning pattern is real 3D + cockpit + more missions
  + landing grading. Blind rounds: no live rank; Round 2 judges the latest entry.

## What changed in Round 2 (commits 777b737, 6d36240, fa7dcca, 635f67a)
- **Cockpit view (C)** — new `game/src/cockpit.js` (`drawCockpitFrame`: airspeed/alt/VSI
  dials, fuel + throttle bars, canopy frame); camera moves to the nose in `render.js`
  (`cam.cockpit`, faster 16/s follow, aircraft mesh hidden); toggle wired in `input.js`
  + `main.js`; cockpit frame drawn under the HUD so corner panels stay readable.
- **5 missions** (was 3): M04 RIDGE RESCUE (3 ridge gates + short lighthouse strip
  landing) and M05 WILDFIRE SCOOP (5 low sea-skim scoop passes + fire drop + tight-fuel
  landing), with own courses in `world.js` and runway names. Title screen is now a
  5-sortie campaign (keys 1–5, click), with judge-readable depth claims on the card.
- **Aero depth** — `plane.js`: `computeLiftCoefficient` (pitch-dependent CL) + induced
  drag from CL, `damageModel` shared damage path, stall buffet roll wobble, ground
  effect cushioning the sink below 14 m AGL.
- **Landing grading** — `missions.js`: `gradeTouchdownFPM` (≤200 FPM GREASED IT/S,
  ≤400 FIRM/A, ≤650 HARD/B, else SLAMMED/C) + `fuelBurnDecision` throttle/fuel advice;
  `hud.js`: live `drawLandingGrade` strip on final approach (glideslope + live FPM pace)
  and FPM + grade in the debrief landing row.
- **Feel** — trauma-based camera shake on ring capture (0.14), touchdown (0.45) and
  hard hits (0.85), decaying in `updateCamera` (trauma², summed sines).
- **Polish fixes** — title depth lines fit the card, controls no longer under the CTA,
  `data:,` favicon (kills the favicon 404), cockpit frame under HUD, shorter debrief
  landing row. Dossier diet: full-line comments + JSDoc stripped (text 163712 → 159066
  bytes, all 13 source files still whole, cap 163840).

## Research used (no code copied)
- GitHub patterns (web search 26 Nov): SkyGlitch (Three.js cyberpunk flight sim,
  cockpit HUD + sweeping radar), akarsh-mahajan/3d-webgl-game (Three.js survival,
  mouse steer), Cayley / lauramionel/cayley-flight-simulator (MIT, no-build-step
  three.js, 6-DOF flight model), Baron / dai-studio/ex-baron (BSD, toon shading),
  The Lost Storm (logic apart from rendering), Skytail (endless flight, stars).
  Adopted patterns only: cockpit-view option, landing FPM grading, fuel-burn
  decisions, 4–6 mission variety — all re-implemented in the existing Canvas 2.5D
  engine (no Three.js rewrite: the proven engine already ranks 78/6258).
- Skills read and applied: game-feel (trauma shake tiers), camera-systems
  (frame-rate-independent follow, shake as additive offset), level-design
  (teach-then-test mission pacing, distinct goals per mission), test-playable-web-games
  (state matrix + deterministic ?shot= fixtures + console/perf evidence),
  ship-web-games (verify exact commit before release), performance-optimization
  (measure frame time first), cartoon-3d-short (one consistent diorama style,
  hero shot first, set density + lighting from the start). Three.js skills
  (scene-setup, materials-lighting, performance) read for principles only — no
  engine change, so their vendoring/instancing patterns were not applied.

## Verification (Round 2, headless Chromium via CDP, 1280x720)
- Playtest matrix PASS, 0 console errors, 0 exceptions: title → Enter (playing) →
  steer D + Shift (fuel drains) → C cockpit on/off → P paused → P playing → R restart
  (fuel reset) → Digit5 selects WILDFIRE SCOOP on title → Enter playing. Fine-grained
  probe (500 ms samples, 13 s): real-time advance, fuel ~1%/s, pause freezes fuel,
  ring 1 captured ~9.5 s in with no steering input (first ring on the nose).
- Frame time (live play, headless software rendering): avg 22.2 ms, p95 33.4 ms,
  ~45 FPS. Real desktop GPU hardware will be faster; no optimisation claimed.
- `node --check` passes on all 12 game modules. `MAKEFUN_OUTPUT_DIR` runs byte
  identical (`diff -r` clean). Dossier 768,631 bytes (cap 1.5 MiB), text 159,066
  bytes (cap 163,840), 13 source files whole, 4 images.
- Screenshots re-taken (real Chrome renders, 1280x720 JPEG, all ≤256 KiB, visually
  inspected): 1-start 134,592 B (5-mission title card + ring + runway + HUD),
  2-play 100,309 B (Ring Run chase, ring 2 + runway/tower/lighthouse),
  3-rings 104,654 B (Storm Courier **cockpit view**: rain, glowing ring 4, lit runway,
  dials + "RING 3 CLEARED +300"), 4-end 113,356 B (Island Hop landed, Grade S,
  debrief shows "79 KT · 1.8m off CL · 509 FPM · HARD").

## Mock-judge vs the Round 1 neighbours (self-assessment, criteria order)
- C1 (complete game in screenshots): cover shows title + plane + ring + runway + full
  HUD; shot 3 adds a cockpit view no neighbour title mentions in the ±5 window except
  FJORDLINE. Strong.
- C2 (fun/depth): 5 missions with distinct goals (rings / landing / storm / rescue /
  fire scoop), fuel + hull damage decisions, throttle discipline via fuel-burn advice.
  Matches or beats neighbours' 4–6 missions.
- C3 (feel/polish): controls answer at every speed (incl. stall authority), camera
  shake on impacts, ground effect + stall buffet, landings read via FPM grade.
- C4 (look/originality): one flat-shaded diorama style across all 3 palettes;
  aircraft articulated; instruments look flown (tapes + dials + radar). Original names.
- C5 (structure): 13 source files, one job each, named for what they do
  (`cockpit.js`, `feel` folded into camera trauma, `gradeTouchdownFPM`).

## Coordination note (two builders, one repo)
- A sibling builder session worked the same repo in parallel (commits 777b737–635f67a)
  and implemented the Round 2 slices; this session reviewed the diffs, removed its
  own unwired `feel.js` draft to avoid a dead file in the dossier, and owned
  verification (playtest, probe, screenshots, dossier/determinism, check, submit).
  Antigravity was NOT usable: `agy` akun2 auth expired ("authentication required"),
  same ~1 h token expiry as akun1; re-login needs the user-side WhatsApp broker flow.

## Round 2 submit status
- (to be filled after `makefun check` + `makefun submit`)

---

# ROUND 3 — Visual Impact, Cockpit Rebuild & PAPI Visibility Revision

## Diagnosis (from inspecting Round 2 screenshots at full size and contact-sheet scale)
- **Shot 3 (`3-rings.jpg`, storm cockpit)** was the main drag: bottom dashboard band was too tall/dark (~21% plus large dead black corner wedges), storm sky/sea/islands were murky brown-orange with poor sea/sky contrast, Ring 4 was small and off-center (215m away), PAPI lights were 4 tiny smudged dots (all white, no housing bar), and the VSI dial read red `1152` without a sign (looked like an error).
- **Shot 1 (`1-start.jpg`, cover)** had a small dead-center aircraft behind the wide title card (`pw = 330`).
- **Shot 2 (`2-play.jpg`, chase)** showed the aircraft flat and dead-astern with no banking drama or wingtip vapor.
- **Shot 4 (`4-end.jpg`, debrief)** showed the parked aircraft small and directly from behind.
- **PAPI lights** were claimed on the title card but unreadable in all four screenshots.

## What changed in Round 3 (uncommitted working tree, Canvas 2D only, zero new dependencies)
- **R3-1 — Rebuilt cockpit UI & brightened storm palette** (`game/src/cockpit.js`, `game/src/config.js`, `game/src/render.js`, `game/src/world.js`, `game/src/shots.js`):
  - Slimmed dashboard band to `~17%` of viewport height (`Math.round(height * 0.17)`, 122px at 720p) with a subtle central glareshield cowling; removed the dead black corner wedges and replaced them with slim angled windscreen A-pillars (`13px` struts with metallic highlight) and a thin `10px` top canopy bar.
  - Enlarged all 3 live dials to `r = 52px` at 720p with crisp white tick numerals (`-1.10π` to `+0.10π` arc clear of the digital box), bright white digital readouts, and layered glowing gold/amber needles; fixed VSI dial to display signed FPM centered around `0` (only warning red below `-1200 FPM`). Slimmed FUEL and THR vertical bars to `10px` wide.
  - Brightened `WEATHER_PALETTES.storm` and storm island/lagoon/tree colors: luminous storm-cobalt top transitioning through warm amber to a golden-amber horizon band, lighter cream/slate clouds, vivid turquoise lagoons, brighter beaches/greens, crisp rain streaks, and removed the darkening `ambientTint` wash.
  - Aligned M03 (`storm-courier`) final approach rings (Rings 3–5) onto a realistic ~5° STOL glideslope into `STORM POINT STRIP 04`, and re-staged `?shot=play&seed=2` to stop at `121m` before Ring 5 (`yawErr 0.04`, `87 KT`, `-399 FPM`, `2 red 2 white ON GLIDE`) with cockpit camera pitched (`-0.175 rad`) so the horizon sits in the upper third, Ring 5 is big and centered, and the lit runway + bold PAPI bar sit directly inside the ring.
- **R3-2 — Heroic cover (`1-start.jpg`)** (`game/src/shots.js`, `game/src/hud.js`, `game/src/render.js`):
  - Closer 3/4 chase camera (`distOverride = 16.2`, `yawOffset = -0.22`, `panYaw = -0.17`) makes the Kestrel-4 >30% wider in frame and shifts it cleanly clear of the title card while keeping Ring 1, runway, tower, and lighthouse clearly framed.
  - Narrowed the title card ~8.5% (`pw: 330 → 302`, `px: 116 → 112`) while keeping all 5 mission rows, both depth-claim lines, and controls legible with no clipping.
- **R3-3 — Dramatic mid-bank chase (`2-play.jpg`)** (`game/src/shots.js`, `game/src/render.js`):
  - Re-staged `?shot=play&seed=1` to carve a banking slalom turn into Ring 2, stopping mid-bank (`roll = 0.45 rad >= 0.35`, `dist = 269m`, `yawErr = 0.08`) with Ring 2 centered, both wingtip vapor trails actively streaming (boosted vapor alpha/width in `render.js`), and the coastal runway, control tower, hangar, and lighthouse clearly visible off the port wing.
- **R3-4 — Bold 4-light PAPI bar + HUD legibility** (`game/src/world.js`, `game/src/render.js`, `game/src/hud.js`):
  - Added a dark PAPI mounting bar (`papiHousing`) and 4 bold spaced glowing red/white PAPI lamps (`getPapiStatus` shared between 3D world and HUD so they always agree, ICAO left-to-right order).
  - Upgraded `drawLandingGrade` in `hud.js` to show a large bold pill with live indicator lamps (`PAPI (2 red 2 white) ON GLIDE`) above a bigger/bolder FPM pace pill (`VS -399 FPM · ON GLIDESLOPE · FIRM PACE`) during final approach.
  - Bumped speed/altimeter tape numerals and compass heading numerals `+1px` and bolder; relocated active ring tag below the ring when near the top pills so nothing overlaps.
  - Also angled `landedStopped` camera (`dist = 16.4`, `yawOffset = 0.42`, `pitch = -0.035`) so the debrief aircraft in `4-end.jpg` is larger, 3/4 angled, and sits cleanly below the debrief card.
- **R3-5 — Dossier budget diet** (`game/src/config.js`, `game/src/world.js`, `game/src/hud.js`, `game/src/render.js`, `game/src/plane.js`, `game/src/audio.js`, `game/src/input.js`):
  - Removed dead constants/exports (`FLIGHT.liftCoeff`, `CAMERA.lookAhead`, `WORLD.ringDepthTolerance`, `audio.isMuted`, `input.isInvertPitch`), deduplicated `clamp`, `normAngle`, and a shared `font(w, s)` helper in `config.js`, collapsed 5 repeated ring-creation loops in `world.js` into one, and compacted verbose multi-line blocks in `render.js` (`663 insertions(+), 671 deletions(-)` net).

## Verification Evidence (Round 3)
- **Syntax**: `node --check` on all 12 `game/src/*.js` modules: **PASS** (`SYNTAX OK`).
- **Dossier & determinism**: `MAKEFUN_OUTPUT_DIR=/tmp/out-r3 node main.ts` & `/tmp/out-r3-b` with `diff -r`: **exit 0, BYTE-IDENTICAL**, `schema: makefun/dossier/v1`, `images: 4`, **`text_bytes: 161,442 / 163,840`** (`2,398 bytes` headroom), `dossier_bytes: 968,647`.
- **Autopilot (all 5 missions)**:
  - `M01 ring-run (seed=1)`: `RINGS_DONE` 38.7s, 6/6 rings, fuel 40%, hull 100%
  - `M02 island-hop (seed=1)`: `LANDED` 28.3s, 2/2 rings, fuel 58%, hull 100%, 509 FPM
  - `M03 storm-courier (seed=2)`: `LANDED` 35.5s, 5/5 rings, fuel 30%, hull 100%, 470 FPM
  - `M04 ridge-rescue (seed=1)`: `LANDED` 27.3s, 3/3 rings, fuel 49%, hull 100%, 519 FPM
  - `M05 wildfire-scoop (seed=1)`: `LANDED` 35.4s, 5/5 rings, fuel 24%, hull 100%, 480 FPM
  - **0 crashes, 100% hull on all 5 missions.**
- **Headless Chrome capture & interactive QA** (`1280×720`, CDP against `node serve.ts`; note `/opt/meta-chromium/chrome` refused startup with `Hatch WebGL domain policy is required for browser startup`, so screenshots and QA ran via local Google Chrome for Testing at `/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`):
  - `screenshots/1-start.jpg`: **168,247 B** (`164.3 KiB <= 256 KiB`), `1280×720`
  - `screenshots/2-play.jpg`: **138,232 B** (`135.0 KiB <= 256 KiB`), `1280×720`
  - `screenshots/3-rings.jpg`: **146,585 B** (`143.1 KiB <= 256 KiB`), `1280×720`
  - `screenshots/4-end.jpg`: **148,173 B** (`144.7 KiB <= 256 KiB`), `1280×720`
  - Interactive QA: `title` → `Digit4` (`ridge-rescue`) → `Digit5` (`wildfire-scoop`) → `Digit1` + `Enter` (`playing`) → `KeyC` (`cockpit: true`) → `KeyC` (`cockpit: false`) → `KeyP` (`paused`) → `KeyP` (`playing`) → `KeyR` (`playing`); **0 console errors, 0 runtime exceptions**.
  - All 4 screenshots visually inspected at full `1280×720` AND shrunk to a `384×216`-per-panel 2×2 contact sheet (`/tmp/r3-contact-sheet.jpg`): PAPI bar, PAPI/FPM pills, cockpit dials, banked vapor chase, heroic cover, and debrief grade `S` all read crisply at contact-sheet size.



---

# ROUND 4 — ILS + 6th Sortie + Fuel Decisions + Flight Recorder (target top 10, cutoff Round 3 Jumat 27 Nov 19:57 WIB)

## Diagnosis (Round 2 result: rank 35 / 13,681, score 635828; neighbours #34 AtolWing 640088 (+4,260), #33 VALKYRIE FJORD 652251 "Lit 3D Glass Cockpit, ILS & CVN-14 Dusk Trap", #30 Solstice Wings 691817)
Judge sees only (a) a contact sheet (cover 768x480 + 3 small panels) and (b) a source outline capped at 1,536 tokens (competition.yaml §dossier-view/v1; WIN-CRITERIA-RESEARCH.md §A.4). Criterion #1 decides first; #2 (fun/depth: missions with different goals, fuel/damage turning a sortie into decisions) decides next. R3 already maxes C1 basics (cockpit + chase, PAPI, FPM grade, 5 missions, vapor, big plane). Cheapest visible gaps vs the #30-34 cluster:
- **GAP 1 — No ILS (biggest, cheapest).** #33 literally sells "ILS" in its name; we have PAPI + a glideslope pill but no ILS localizer/glideslope indicator anywhere in a screenshot or in a file/function name. Fix: HUD ILS indicator (localizer diamond + glideslope needle + "ILS 109.9" label) live on final approach + an ILS-flown approach; visible in shot 3 (cockpit final) and in the outline as `drawILSIndicator` / `ils.js`.
- **GAP 2 — 5 missions, neighbours have 6 sorties.** Fix: M06 "DUSK ILS" — night/dusk ILS-only approach to the lit strip in low visibility, a goal none of M01-M05 has (no rings, pure instrument landing, tight fuel). Title card becomes "6 SORTIES"; new course + dusk palette; visible on cover + in `missions.js`.
- **GAP 3 — Fuel is a number, not a decision (C2 wording: "fuel ... turns a sortie into decisions").** `fuelBurnDecision` exists but no visible decision point. Fix: BINGO fuel marker on the fuel gauge + a "FUEL DECISION" pill ("BINGO FUEL — COMMIT OR DIVERT") + divert logic text in debrief; function `fuelDecisionBingo()`; visible in HUD (shots 2-3) and debrief (shot 4).
- **GAP 4 — No flight recorder / debrief depth (C2/C3: "landings ... read as what happened").** Fix: `recorder.js` (`recordFlightEvent`, `flightRecorderLog`) logging max ALT/speed, rings, touchdown FPM, fuel used per sortie, shown as a "FLIGHT RECORDER" panel on the debrief screen; visible in shot 4 and in the outline.
- **Budget:** dossier text is 161,442 / 163,840 (headroom only 2,398). The four slices need ~5 KB of new code, so fund them with a code diet first (collapse whitespace, drop dead code, shorten locals — keep top-level function/file names, the outline reads declarations, not whitespace). All 13-15 source files must stay WHOLE in the dossier (no truncation). File count stays 13-15.
- **What NOT to do:** no engine rewrite (Canvas 2.5D already ranks 35/13,681), no Three.js, no new dependencies, no network, no pay-to-enter, no submit (Muse's job).

## What Changed in Round 4 (Canvas 2D only, zero new deps, zero network)
- **R4-5 — Dossier diet (funded R4-1..R4-4):** Collapsed redundant whitespace/blank lines, deduplicated helpers (`normAngle`), compacted verbose draw tables, and shortened local variables across `game/src/*.js` while preserving every file name, exported symbol, and top-level function declaration for the judge's source outline. Total dossier text dropped from `161,442` to **`144,009 / 163,840 bytes`** (`19,831` bytes headroom, all `15` files under `game/` included whole, zero truncation).
- **R4-1 — Live HUD ILS indicator (`game/src/ils.js`, wired into `hud.js` + `main.js`):** Added `computeILSDeviation` + `drawILSIndicator` sharing runway geometry (`getRunwayLocal`) and glideslope math (`getPapiStatus`, 5.1° midpoint of the 4.4°–5.8° PAPI ON GLIDE window) so PAPI and ILS always agree. Renders a bold glass-cockpit `ILS 109.9` CDI bezel with magenta localizer diamond + vertical course needle, glideslope diamond + horizontal needle, status readout (`LOC · GS CAPTURED` / `ON GS · ALIGN LOC`), and live angular deviation (`LOC L0.6° · GS 4.9°`), clearly visible in `3-rings.jpg` and throughout M06. Aligned M03 Rings 4–5 onto the runway extended centerline for an authentic on-localizer final approach.
- **R4-2 — Mission 6 "DUSK ILS" (`game/src/config.js`, `world.js`, `missions.js`, `render.js`, `input.js`, `hud.js`, `main.js`):** Added `M06 DUSK ILS` (`id: 'dusk-ils'`, `goalType: 'ils'`, 0 rings, tight fuel `58%` / `28%` bingo, pure instrument landing to lit `DUSK HARBOR ILS 09`) with new `WEATHER_PALETTES.dusk` twilight low-visibility palette, thicker dusk distance fog, enhanced runway/edge/threshold light halos, `Digit6` selection + clickable 6th sortie card, empty-ring title-loop guard in `main.js`, and updated title card (`ISLAND RUN · 6 SORTIES · 6 MISSIONS`, `ILS APPROACH · 6 SORTIES · FUEL DECISIONS`, `FLIGHT RECORDER · COCKPIT · PAPI + FPM GRADE`) and complete header (`ALL 6 SORTIES DELIVERED`).
- **R4-3 — Fuel decisions (`fuelDecisionBingo()` in `game/src/missions.js`, `hud.js`, `cockpit.js`, `plane.js`):** Added per-mission `bingoFuel` thresholds (`25–35%`), a prominent amber/red `BINGO` tick marker + `BINGO xx%` label on the HUD fuel gauge (and cockpit slim fuel bar), a live `"FUEL DECISION"` pill (`BINGO FUEL — COMMIT OR DIVERT`) when `fuel <= bingo` (visible in `3-rings.jpg` at `32% <= 35%`), and a dedicated highlighted `Fuel Decision` outcome row in the debrief screen (`4-end.jpg`).
- **R4-4 — Flight recorder (`game/src/recorder.js`, wired into `main.js`, `missions.js`, `shots.js`, `hud.js`):** Added `createFlightRecorder`, `recordFlightEvent`, and `flightRecorderLog` tracking per-sortie `maxAltFt`, `maxSpeedKt`, `ringsCleared`, `touchdownFpm` + grade, `fuelUsed`, `fuelDecision`, and timestamped sortie events (`TAKEOFF`, `RING`, `BINGO`, `TOUCHDOWN`, `COMPLETE`). Displayed as a crisp side-by-side `FLIGHT RECORDER` (`LOGGED`) panel on the debrief screen above the parked 3/4 aircraft in `4-end.jpg`. Also added responsive mobile layout guards (`390×844`) across HUD and overlays.

## Verification Evidence (Round 4)
- **Syntax:** `node --check` on all 14 `game/src/*.js` modules: **PASS** (`SYNTAX OK`).
- **Dossier & determinism:** `MAKEFUN_OUTPUT_DIR=/tmp/out-r4 node main.ts` vs `/tmp/out-r4-b` + `diff -r`: **exit 0, BYTE-IDENTICAL**, `schema: makefun/dossier/v1`, `images: 4`, `files: 15` (all whole, `hasTrunc: false`), **`text_bytes: 144,009 / 163,840`** (`19,831 bytes` headroom), `total_bytes: 931,724`.
- **Autopilot sim (all 6 missions, `/tmp/autopilot-test.mjs`):**
  - `M01 ring-run (seed=1)`: `RINGS_DONE` `38.7s`, `6/6` rings, fuel `40%` (used `52%`), hull `100%`, max `373 FT / 121 KT`, Grade `A`
  - `M02 island-hop (seed=1)`: `LANDED` `28.8s`, `2/2` rings, fuel `58%` (used `20%`), hull `100%`, `367 FPM (FIRM)`, max `476 FT / 121 KT`, Grade `S`
  - `M03 storm-courier (seed=2)`: `LANDED` `35.5s`, `5/5` rings, fuel `22%` (used `32%`, `BINGO <= 35%`), hull `100%`, `359 FPM (FIRM)`, max `427 FT / 124 KT`, Grade `A`
  - `M04 ridge-rescue (seed=1)`: `LANDED` `27.5s`, `3/3` rings, fuel `49%` (used `21%`), hull `100%`, `401 FPM (HARD)`, max `492 FT / 121 KT`, Grade `S`
  - `M05 wildfire-scoop (seed=1)`: `LANDED` `35.7s`, `5/5` rings, fuel `24%` (used `34%`, `BINGO <= 25%`), hull `100%`, `314 FPM (FIRM)`, max `443 FT / 125 KT`, Grade `A`
  - `M06 dusk-ils (seed=1)`: `LANDED` `38.0s`, `0/0` rings (ILS-only), fuel `7%` (used `51%`, `CRITICAL`), hull `100%`, `349 FPM (FIRM)`, max `408 FT / 113 KT`, Grade `A`
  - **0 crashes, 100% hull on all 6 missions.**
- **Headless Chrome QA & deterministic screenshot capture (`/tmp/flight-qa.mjs`, Google Chrome for Testing via CDP against `node serve.ts --port 8080`):**
  - **ALL 14 QA checks PASS**, **0 console errors**, **0 runtime exceptions**: `title` (`missions: 6`) → `Digit6` (`dusk-ils`) → `Enter` (`playing`) → `KeyC` (`cockpit: true/false`) → `KeyP` (`paused/playing`) → `KeyR` (`playing`, fuel reset); **0 overflow** at desktop `1280×720` AND mobile `390×844` (title, playing+cockpit, and debrief).
  - **Deterministic double-capture screenshots** (all `1280×720` JPEG, `<= 256 KiB`, byte-identical across 2 renders):
    - `screenshots/1-start.jpg`: **156,168 B** (`152.5 KiB`) — 6-mission cover card + new claim lines, heroic 3/4 aircraft, Ring 1 + runway + lighthouse, `FUEL BINGO 25%` marker.
    - `screenshots/2-play.jpg`: **129,088 B** (`126.1 KiB`) — banked chase with streaming wingtip vapor trails, Ring 2 centered, `FUEL BINGO 25%` marker.
    - `screenshots/3-rings.jpg`: **146,428 B** (`143.0 KiB`) — M03 cockpit final approach with `ILS 109.9` (`LOC · GS CAPTURED`, `LOC L0.6° · GS 4.9°`), `PAPI (2 red 2 white) ON GLIDE`, `VS -400 FPM · ON GLIDESLOPE · FIRM PACE`, `FUEL DECISION · 32% <= 35% BINGO` / `BINGO FUEL — COMMIT OR DIVERT`, Ring 5 centered with lit runway + 4-light PAPI bar inside.
    - `screenshots/4-end.jpg`: **156,808 B** (`153.1 KiB`) — M02 debrief (`ISLAND HOP CLEARED`, Grade `S`, `367 FPM · FIRM`, `Fuel Decision: ABOVE BINGO (58% > 25%) — DIRECT COMMIT`) side-by-side with `FLIGHT RECORDER` (`476 FT`, `121 KT`, `2/2`, `20%`, `367 FPM (FIRM)`, event log) above the 3/4 parked aircraft.
  - Visually inspected all 4 screenshots at full `1280×720` AND as a `384×216`-per-panel 2×2 contact sheet (`/tmp/r4-contact-sheet.jpg`) plus live M06 dusk cockpit preview (`/tmp/r4-m06-dusk.jpg`): every new element reads crisply when shrunk.


---

# ROUND 5 — SKYLINE COURIER: Archipelago Rescue & Firewatch (FINAL Revision R5)

## What Changed in Round 5 (vs R4 baseline `01a21afe` "Cogent Pinnacle", #322 / 17,578, score 672,059)
- **Thesis — No-Guns Emergency Aviation (Amphibious Firewatch & Night-Storm Rescue Dispatch):** Shifted away from R4's flat daytime ring-chasing and giant title-menu cover wall toward an unmistakable non-combat amphibious emergency aviation identity across 4 visually distinct lighting/mechanic scenes.
- **Modular 17-JS Architecture & Strategic Outline Import Order (F13, Criterion #5):** Split monoliths `render.js` (32.9 KB) and `hud.js` (33.4 KB) into single-job modules (`aircraft.js`, `weather.js`, `screens.js`, plus new `traffic.js`), deleted 451 B `random.js` (folded `createRng` into `world.js`), and reordered `main.js` static imports so depth-proving modules (`missions.js`, `plane.js`, `world.js`, `traffic.js`, `ils.js`, `cockpit.js`, `aircraft.js`, `weather.js`) surface first in the 1,536-token judge outline.
- **Diet & Budget Discipline:** Dieted full-file rewrites from 169,615 B down to **153,844 B** raw source (18 files: `game/index.html` + 17 JS modules) → **`155,042 / 163,840 B` `dossier.text`** (**8,798 B headroom**, `hasTrunc: false`, all 18 files included whole, 0 features cut).
- **Real Interactive Emergency Mechanics (F1–F12, Criteria #1–#4):**
  - **Active Wildfires + `[X]` Water-Retardant Cascade Drop (`world.js`, `plane.js`, `aircraft.js`, `render.js`):** 3 ridge wildfires on M05 (`WILDFIRE DROP`) with layered curved Bezier flames, ember sparks, soft translucent grey-brown smoke plumes, and a tapered ballistic falling cyan-white water cascade with fine spray streaks that genuinely extinguishes fires.
  - **Amphibious Lagoon Water-Scoop (`plane.js`, `render.js`, `missions.js`):** M04 (`LAGOON SCOOP`) low sea-skim (`agl < 6.5m`) over open turquoise water fills `waterTank` with pontoon spray plumes & water drag.
  - **Dual-Runway BINGO Fuel Divert (`[G]` key, `world.js`, `plane.js`, `ils.js`, `hud.js`):** Added Emergency Alternate Strip (`REEF ALT STRIP 27`, `ILS 111.3 ALT`), amber BINGO divert decision banner, dual-runway radar (Primary green + Alt amber), and real alternate-strip landing completion + bonus.
  - **M07 NIGHT RESCUE + Flown Backlit 6-Pack Cockpit (`missions.js`, `weather.js`, `cockpit.js`, `world.js`):** Midnight thunderstorm palette, deterministic forked lightning bolt, SOS distress trawler + flares, conical golden nose searchlight beam, and sculpted backlit cockpit with tilting blue/earth Artificial Horizon Gyro, embedded magenta ILS needles, glowing annunciators (`BINGO`, `HULL`, `FLAPS 20°`, `WATER`, `LIGHT ON`), nose cowling, spinning prop arc, and wing struts.
  - **Real `[F]` Flaps (0°/20°), Progressive Visible Hull Damage Smoke (<85% hull), Living-Sky AI Traffic (`traffic.js`: Coast Guard `CG-04`, `KESTREL-7`, `RESCUE-2`), Built Directional-Lit 3D Kestrel-2 Amphibian (`aircraft.js`: Lambertian shading, 3D wing thickness, twin pontoons + struts, belly water tank, canopy glint), and Compact Graded Debrief + Visual Archipelago Flight-Track Map (`screens.js`, `recorder.js`).**

## Verification Evidence (Round 5)
- **Syntax:** `node --check game/src/*.js` → **17/17 PASS**.
- **7-Mission Autopilot & Mechanics Test (`/home/hatch/workspace/r5-scratch/finisher/autopilot-test.mjs`):** **ALL PASS, 0 failures, 0 crashes**:
  - `M01 RING RUN`: 6/6 rings, 39.1s, fuel 40%, hull 100%, Grade A (2,733)
  - `M02 ISLAND HOP`: 2/2 rings, 29.1s, 350 FPM, fuel 58%, hull 100%, Grade S (3,215)
  - `M03 STORM COURIER`: 5/5 rings, 36.1s, 312 FPM, fuel 23%, hull 100%, Grade S (3,874)
  - `M04 LAGOON SCOOP`: 5/5 rings, 33.8s, 407 FPM, fuel 31%, hull 100%, Grade A (4,011)
  - `M05 WILDFIRE DROP`: 5/5 rings, 35.3s, 361 FPM, fuel 25%, hull 100%, Grade B (3,931)
  - `M06 DUSK ILS`: 0/0 rings (ILS-only), 38.2s, 357 FPM, fuel 7%, hull 100%, Grade S (1,905)
  - `M07 NIGHT RESCUE`: 3/3 rings, 29.5s, 319 FPM, fuel 37%, hull 100%, Grade S (3,445)
  - Explicit checks: M05 lagoon scoop fills tank to 100% + `[X]` water drop extinguishes fires (`intensity=0`, `firesOut=2`); `[G]` divert switches to `REEF ALT STRIP 27` and lands cleanly (`365 FPM`, `divertedToAlt=true`); M07 flaps boost CL `0.99 -> 1.31`, searchlight + rescue vessel + lightning active, lands cleanly.
- **Headless Chrome Playtest & Deterministic Double Capture (`/home/hatch/workspace/r5-scratch/finisher/flight-qa.mjs`, `node serve.ts --port 8080`):**
  - **ALL PASS:** `title` (`missions=7`) → `Digit7` (`night-rescue`) → `Enter` (`playing`) → `KeyF` (`flaps=1`) → `KeyX` (searchlight toggle) → `KeyG` (`diverted=true`) → `KeyC` (cockpit toggle on/off) → `KeyP` (pause/resume) → `KeyR` (clean reset); **0 console errors, 0 page errors, 0 external network requests**, **0 overflow** at `1280×720` and `390×844`.
- **4 Deterministic Screenshots (`1280×720` JPEG, each ≤ 256 KiB, byte-identical across double capture; visually inspected at full-res and exact `768×432 + 3×256×144` contact sheet):**
  - `screenshots/1-start.jpg` (`?shot=cover&seed=1`): **155,612 B** (`byte-identical=true`) — Unobstructed golden-crimson sunset M05 wildfire water-drop hero chase: built 3D Kestrel-2 amphibian with twin pontoons & tapered cyan water cascade dropping toward layered ridge wildfire + soft smoke plume, golden ring + runway ahead, AI `CG-04` & `KESTREL-7`, BINGO divert banner, full lit HUD (`108 KT`, `259 FT`, `HDG 354°`, `HULL 82%`, `WATER CASCADE 65%`, dual-runway route map).
  - `screenshots/2-cockpit.jpg` (`?shot=cockpit&seed=1`): **137,059 B** (`byte-identical=true`) — M07 midnight storm flown backlit 6-pack cockpit with forked lightning, golden searchlight cone onto lit harbor runway + 2R/2W PAPI, SOS trawler flares, Attitude Gyro, embedded magenta `ILS 109.9`, lit `BINGO`/`HULL`/`FLAPS 20°`/`LIGHT ON` annunciators, cowling & struts.
  - `screenshots/3-scoop.jpg` (`?shot=scoop&seed=1`): **145,715 B** (`byte-identical=true`) — M04 sunlit turquoise lagoon amphibious pontoon skim throwing twin white rooster-tail spray plumes, cyan `SCOOPING WATER 72%` gauge, BINGO divert banner, AI wingman, golden ring & ridge fire ahead.
  - `screenshots/4-end.jpg` (`?shot=end&seed=1`): **144,806 B** (`byte-identical=true`) — M05 diverted landing debrief on `REEF ALT STRIP 27` with large gold `S` medallion, green `184 FPM · GREASED`, amber `DIVERTED AT 19% BINGO · REEF ALT`, `HULL DAMAGE 84% (-16%)`, and visual Archipelago Flight-Track Map (`M01`–`M07` badges) over parked aircraft with brake smoke & deployed flaps.
- **Deterministic Bundle (`node main.ts`):** `diff -r /tmp/out-r5a /tmp/out-r5b` → **BYTE-IDENTICAL**; `dossier.json` = `935,095 B`, `dossier.text` = **`155,042 / 163,840 B`** (`8,798 B` headroom), `hasTrunc: false`, `images: 4`.


---

## R5-improvements (6 Perbaikan Visual & Readability — Contact Sheet `768×432` + `3×256×144`)

- **Anchor:** `makefun anchor 7d15aac09dcfae502681ec3c4a91fb65f075cc90 round 34297522`
- **Contact sheet baru:** `/home/hatch/workspace/r5-scratch/finisher/contact-sheet-r5b.jpg` (`768×576`, cover `768×432` + 3×`256×144`, q=90)
- **Identitas tetap:** 7 misi `M01`–`M07`, sunset fire-drop, lagoon scoop, night rescue, BINGO divert; zero fitur F1–F13 dipotong.

### Perubahan yang Diterapkan (Full-File Rewrite pada 10 Modul)
1. **Panel kokpit terbaca jelas di `256×144` (`cockpit.js`, `ils.js`, `weather.js`, `config.js`, `shots.js`):**
   - Dashboard dinaikkan ke `232px` dengan floodlight amber hangat & skala penuh `1280px` (responsive mobile via transform scale), berisi 6 instrumen menyala terang (`HDG`, `ASI`, `ATTITUDE GYRO` r=74, `ALT`, `ILS 109.9` magenta glow, plus 4 bar terang `THR`/`FUEL`/`HULL`/`VSI`) dan 5 lampu annunciator lebar (`BINGO 26%`, `HULL 78%`, `FLAPS 20°`, `WATER 0%`, `LIGHT ON`).
   - Langit/laut M07 Night Storm diterangkan ke midnight navy yang terbaca, searchlight cone & lightning diperkuat, alert penghalang dibersihkan, dan pesawat dimajukan ke `z = rw.z - 405` sehingga runway `STORM HARBOR · RWY 09`, 4 lampu PAPI `2R 2W`, dan `SOS TRAWLER` jelas di `256×144`.
2. **Runway/PAPI kelihatan di cover (`hud.js`, `render.js`, `shots.js`):**
   - Tambah pill HUD besar **`RWY 27 · ILS 111.3 · PAPI 2R 2W`** dengan 4 lampu PAPI menyala (2 merah 2 putih dari `getPapiStatus` live) tepat di bawah banner BINGO.
   - Framing kamera cover (`shots.js`) & callout 3D (`render.js`) menampilkan **`FIRELINE · RWY 04`** (strip tarmac, hangar, menara, mercusuar, lampu edge/PAPI) di depan hidung pesawat berdampingan dengan `RING 3 · 185m`.
3. **Water cascade dipertebal/diterangkan (`aircraft.js`):**
   - Plume balistik diperlebar hampir 2× (`hw` maks `76px`) dengan outer cyan veil, inti putih-cyan pekat (`alpha 0.96`), 6 pita air internal, 46 garis spray, dan 5 kabut mist dispersi yang jelas di `256px`.
4. **Kontras pesawat cover dinaikkan (`config.js`, `aircraft.js`, `render.js`, `shots.js`):**
   - Laut sunset diganti dari merah gelap muram menjadi biru-teal senja (`#28587a → #1c4f72 → #0f334f`) dengan pantulan emas matahari agar pesawat merah-putih-emas kontras tajam.
   - Livery pesawat diterangkan + rim light emas senja (`#ffea98`) pada poligon terurut kedalaman (tanpa efek x-ray).
5. **Panel debrief dibersihkan (`screens.js`, `hud.js`, `shots.js`):**
   - Medali **`S`** diperbesar (`110×110`, font `76px`), kartu skor dipadatkan menjadi baris-baris besar bebas teks kecil smear (`184 FPM · GREASED`, `DIVERTED · REEF ALT`, `3/3 · 84%`, `6,343`), peta **`FLIGHT-TRACK MAP`** diperbesar (`560×304`) dengan jalur emas tebal + label runway jelas, dan side-tape/mini-radar redundan disembunyikan saat `COMPLETE`.
6. **Teks objektif cover diperbesar (`hud.js`):**
   - Kartu objektif kiri-atas diperbesar (`426×76`) dengan teks utama **`Drop water on fire 2/3 · TANK 65%`** naik dari `13px` → `19px` bold putih kontras tinggi.
7. **Diet byte netral-negatif (`render.js`, `hud.js`, `aircraft.js`, `plane.js`):**
   - Raw source turun dari `153,844 B` → **`149,611 B`** (−4,233 B, jauh di bawah batas `155,000 B`) tanpa memangkas fitur F1–F13.

### Bukti Tes Mekanis (0 Gagal)
- **Raw source (`wc -c game/src/*.js game/index.html`):** **`149,611 B`** (`≤ 155,000 B`, 18 file).
- **Dossier (`node main.ts` → `/tmp/out-r5c`):** `dossier.json` = `960,447 B`, `dossier.text` = **`150,809 / 163,840 B`** (`13,031 B` headroom), `hasTrunc: false`; 5 fungsi kedalaman (`evaluateFuelDivert`, `fuelDecisionBingo`, `gradeTouchdownFPM`, `releaseWaterDrop`, `selectDivertRunway`) semua muncul di pos `1086–1255` (dalam 1.536 token pertama).
- **Syntax:** `node --check game/src/*.js` → **17/17 PASS**.
- **Autopilot (`autopilot-test.mjs`):** 7/7 misi `M01`–`M07` **0 crash, 0 fail** + cek eksplisit M05 scoop→drop (`firesOut=2`, `intensity=0`), `[G]` divert mendarat di `REEF ALT STRIP 27` (`365 FPM`, `divertedToAlt=true`), M07 night rescue (`flaps CL 0.99→1.31`, lightning, searchlight, landing OK), 4/4 shot stagers PASS.
- **Chrome QA (`flight-qa.mjs`, CDP `1280×720` & `390×844`):** **0 console error, 0 page error, 0 external request, 0 overflow** (desktop & mobile), seluruh kontrol (`Digit7`, `Enter`, `F`, `X`, `G`, `C`, `P`, `R`) PASS.
- **4 Screenshot Deterministik (`1280×720`, q=88, ≤256 KiB, 2× capture byte-identical):**
  - `screenshots/1-start.jpg`: `155,567 B`, `byte-identical=true`
  - `screenshots/2-cockpit.jpg`: `162,144 B`, `byte-identical=true`
  - `screenshots/3-scoop.jpg`: `154,464 B`, `byte-identical=true`
  - `screenshots/4-end.jpg`: `133,204 B`, `byte-identical=true`
