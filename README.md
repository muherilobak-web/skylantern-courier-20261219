# Skylantern Courier

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/muherilobak-web/skylantern-courier-20261219/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/muherilobak-web/skylantern-courier-20261219/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

A dusk flight game about delivering lit lanterns between floating islands.
You pilot a little red biplane with lanterns slung under its wings, thread
golden rings over an archipelago of inverted-cone islands, and grease your
landings onto short grass strips before the fuel — or the light — runs out.

## The sorties

1. **Lantern Run** — take off from Emberhome, thread five gold rings, land at Larkspur.
2. **Low Gates Time Trial** — seven low gates between the islands in a crosswind, against the clock.
3. **Fragile Cargo** — glass moons aboard: every hard knock costs score, and fuel is tight.
4. **Lighthouse Dusk** — nearly dark; follow the lighthouse beams onto the short Last Lantern strip.

Each sortie is scored on rings lit, time against par, fuel and hull remaining,
and landing quality (speed, sink rate, centreline, gear), with a 1–3 star rating.
Landing at any strip refuels and patches the hull, so a sortie is a chain of
decisions: burn throttle for time, or sip fuel and glide the last mile.

## Flying

- **W / S** (or Shift / Ctrl) — throttle up / down
- **A / D** or **← / →** — bank and turn
- **↑ / ↓** — pitch (climb / descend); drag the mouse for fine pitch and roll
- **Space** — air brake / flare
- **F** — flaps (slower stall, more drag)
- **G** — landing gear
- **C** — camera: chase, cockpit, tower
- **P** pause · **R** restart · **M** mute · **Enter** confirm

The flight model rewards discipline: lift fades as you slow, the nose drops in
a stall with a warning and alarm, hard banks bleed speed, crosswinds push you
off the ring line, and an empty tank means gliding to the nearest strip.
Instruments are all live — airspeed and altitude dials, artificial horizon,
compass tape, throttle/fuel/hull bars, vertical speed, wind readout, and a
chart with a target bearing arrow. Sound is procedural WebAudio: a propeller
engine that follows the throttle, wind, ring chimes, landing thuds, stall alarm.

## Running it

The game is plain static files with no build step and no network requests.
Serve the `game/` folder with any static server and open it in a desktop browser:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

Demo/attract scenes are built in for a quick look: append `?scene=cover`,
`?scene=cockpit`, `?scene=landing`, or `?scene=title`.

`main.ts` (Node 22, standard library only) hands the entry in: it copies
`game/` and `screenshots/` to the output directory (`MAKEFUN_OUTPUT_DIR`, or
`/output` in the grader) and writes `dossier.json`.

## Source layout

- `game/src/config.js` — tuning constants and palette
- `game/src/seeded-random.js` — deterministic archipelago generation
- `game/src/input-controls.js` — keyboard and mouse flight controls
- `game/src/flight-physics.js` — lift, stall, banked turns, wind, fuel, landing grades
- `game/src/floating-islands.js` — islands, pines, lighthouses, runways
- `game/src/missions-sorties.js` — the four sorties and scoring
- `game/src/aircraft-model.js` — the biplane built from shaded polygons
- `game/src/renderer-3d.js` — software 3D: projection, painter's algorithm, sky and sea
- `game/src/hud-instruments.js` — compass tape, dials, horizon, gauges, chart
- `game/src/audio-engine.js` — procedural engine, wind and chimes
- `game/src/game-main.js` — main loop, screens, rings, landings, scene presets

MIT licensed. Original idea, art, names and sounds.
