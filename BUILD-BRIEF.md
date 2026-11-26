# BUILD BRIEF — make.fun best-flight-game-20261126-0057 (Round 1 closes 19:57 WIB, ~45 min left)

You are the builder in a RECORDED Antigravity session. Work in /home/hatch/bounties/best-flight-game-20261126-0057 (already a git repo, starter copied in, commit cff2292/bc746b2). DO NOT submit anything, DO NOT create a GitHub repo, DO NOT touch vendor/makefun-game.ts, DO NOT use 9Router/OpenCode. Account: make.fun @mellow-badger-39-1687, wallet 3WXPLbR4WGs3SeVHDeiiZNQ3EvRtBhNfXXudhnMFawuB, .makefun/owner.json already committed.

## The game to build (original, no copied names/art/music)
"SKYLINE COURIER — Island Run": a 2.5D canvas flight game, chase view behind a stylised propeller plane over a procedural island archipelago (sea, green islands, beaches, clouds, sun). Pure Canvas 2D + WebAudio synth, NO external libraries, NO network requests, all files under game/.

MUST be visible in ONE frame (the judge scores screenshots): the aircraft in frame, a runway OR target ring ahead, recognisable terrain below, HUD with ALTITUDE, SPEED (knots) and HEADING compass, plus fuel gauge, score, mission objective line, throttle indicator.

Gameplay (complete + playable):
- Start screen (title, how to fly, mission list, press ENTER / click START), pause (P), game over + restart (R).
- Controls: keyboard Arrow keys / WASD = pitch + bank/turn, Shift = throttle up, Ctrl = throttle down, Space = airbrake; mouse: moving mouse steers gently. Controls must answer at every speed.
- 3 missions in sequence (different goals): (1) Ring Run — fly through 6 glowing rings before fuel runs out; (2) Island Hop — land on the runway (flare, touch down under speed limit); (3) Storm Courier — deliver cargo through rings in wind + low fuel. Score = rings + landing bonus + time bonus − damage.
- Fuel drains with throttle; damage on hard impacts / hitting terrain or sea; crash = game over screen with cause; landing too fast / off-runway = damage; win = mission complete screen with score breakdown.
- Feel: smooth camera that follows behind the plane, speed lines, engine hum + wind (WebAudio oscillators, no audio files), cloud shadows, sun glare.

## File structure (one clear job per file, named for what it does — the judge reads the outline)
game/index.html, game/src/config.js, game/src/random.js (seeded RNG), game/src/world.js (islands/terrain/rings/runway generation), game/src/plane.js (flight model: lift, drag, throttle, bank, pitch), game/src/render.js (chase-view projection, sky/sea/terrain/plane/HUD drawing), game/src/hud.js (instruments: altimeter, speed, compass, fuel, throttle), game/src/missions.js (mission definitions, objectives, scoring), game/src/audio.js (synth engine/wind/chimes), game/src/input.js (keyboard+mouse), game/src/shots.js (deterministic ?shot=start|play|end&seed= scenes for screenshots), game/src/main.js (game loop, states: title/playing/paused/crashed/landed/complete).
Keep main.ts, serve.ts, shots.json at repo root (starter versions); update shots.json to 4 shots: 1-start.jpg (?shot=start&seed=1), 2-play.jpg (?shot=play&seed=1), 3-rings.jpg (?shot=play&seed=2), 4-end.jpg (?shot=end&seed=1).

## Screenshots (REAL renders, never edited)
You have Playwright/Chromium via the airdrop-agent venv if present; otherwise use the browser screenshot path available on this machine (check `which chromium chromium-browser google-chrome; ls ~/.cache/ms-playwright` first). Serve with `node serve.ts --port 8080`, screenshot at 1280x720, save as screenshots/1-start.jpg .. 4-end.jpg, each ≤256 KiB (re-encode quality ~80 if needed). Verify each screenshot visually shows plane + terrain + HUD + runway/ring. If no browser/screenshot tool works on this machine, say so plainly in STATE.md and keep the ?shot= hooks working so screenshots can be taken later — do NOT fake screenshots.

## Verification (do this before finishing)
1. `cd ~/bounties/best-flight-game-20261126-0057-kit && node cli/makefun.mjs grade-local --kit . --bot ~/bounties/best-flight-game-20261126-0057 --driver process` — fix every failure it reports. NOTE: Node here is v24.22.1; the kit wants Node 22.18+ and a newer major release counts — if grade-local fails for a Node reason, report the exact error, do not pretend it passed.
2. `node cli/makefun.mjs check --kit . --repo ~/bounties/best-flight-game-20261126-0057 --transcripts transcripts.tar.gz` — only if a bundle exists; if check cannot run yet (no GitHub repo / no bundle), say so explicitly.
3. Play-test: load the game in a headless browser if possible, simulate keys, confirm no console errors and the game reaches playing state.

## Working rules
- Small slices, commit after each working slice (`git add -A && git commit -m "..."`), keep STATE.md updated (done / next / blockers / last grade-local output). Put STATE.md at repo root.
- Prioritise: playable game + real screenshots + grade-local passing. Polish only after that.
- When done (or when you hit a hard blocker / quota error), stop and write a final summary in STATE.md: what works, grade-local output verbatim, what is NOT done, blockers, whether the build looks submittable (do NOT submit).
