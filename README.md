[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/AbralDevv/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/AbralDevv/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

# SKYLINE COURIER — Rescue & Firewatch

Round 5 entry for the **make.fun** `best-flight-game-20261126-0057` competition ($500). **SKYLINE COURIER — Rescue & Firewatch** is a zero-dependency Canvas 2D amphibious flight game with 7 archipelago missions covering coastal mail runs, lagoon water-scooping, sunset wildfire water-drops, dusk ILS 109.9 approaches, and midnight storm night rescue. It features flaps, hull damage, AI air traffic, and BINGO fuel diversion to **REEF ALT STRIP 27**.

## How to run

No build step or dependencies are required — the playable game lives in `game/index.html` (plain HTML + Canvas 2D ES modules). Because browsers typically block ES module imports over `file://`, serve the folder over local HTTP and open it in a browser:

```bash
# Serve the repo root with Python, then open http://localhost:8000/game/
python3 -m http.server 8000

# Or use the included zero-dependency Node 22+ server (serves game/ at http://localhost:8080)
node serve.ts
```

You can also open `game/index.html` directly if your browser allows local ES module loading, or serve `game/` with any static HTTP server.
