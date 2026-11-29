# Tumbleyard — a physics sandbox game

[![Tumbleyard](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Tumbleyard rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/yu489210-design/tumbleyard-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Tumbleyard reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/yu489210-design/tumbleyard-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

An original, complete physics sandbox game that plays offline in a desktop
browser. No libraries, no network: a hand-written 2D rigid-body engine
(boxes, circles, pins, ropes, restitution, friction) under a build-and-break
yard with a pit to bridge, a tower to topple, a target ring to hit, and a
car, a catapult and dominoes to play with. All art is drawn in code and all
sound is synthesized with WebAudio — there are no image or audio files.

## How to open it

No install, no network. Serve the `game/` folder with any static server and
open it in desktop Chrome:

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` through any static file server. Everything it
loads (scripts) is a file under `game/` or generated in code.

## How to play

- **Build.** Pick a tool (keys 1–0 and X, or click the toolbar): Grab, Ball,
  Bowling, Crate, Plank (drag to size it), Wheel, Balloon, TNT, Pin, Rope,
  Erase. Drag parts to fling them. Presets (+ Tower, + Bridge, + Car,
  + Catapult, + Dominoes, + Pyramid) spawn ready-made contraptions.
- **Drive.** Press D to drive the car's wheels; the car is a real
  contraption (chassis on two wheels, tethered by ropes to its axles), so
  it tips, bounces and can fall in the pit.
- **Challenges.** Three cards track your goals: Topple the Tower (knock
  down 10 crates), Hit the Target ×3 (throw balls through the ring), and
  Bridge the Gap (hold a ball over the pit for 3 seconds). A star floats
  above the yard for a bonus, and combos multiply your score.
- **World.** G cycles gravity through Moon, Earth and Jupiter. Space
  pauses, R resets, M mutes, H hides the help bar.

## Files

- `game/index.html` — the page; `game/src/main.js` — boot and loop
- `game/src/config.js` — every tuning number and colour
- `game/src/physics.js` — the rigid-body engine: contacts, pins, ropes
- `game/src/world.js` — game state, tools, presets, challenges, scoring
- `game/src/render.js` — sky, hills, parts, toolbar, cards, popups
- `game/src/input.js` — mouse, drag-to-size planks, keys
- `game/src/audio.js` — thuds, pops and chimes, made in code with WebAudio
- `game/src/shots.js` — staged scenes for the screenshots
- `main.ts` — hands `game/` and `screenshots/` to make.fun's dossier builder

## Screenshots

`1-cover.png` (the opening yard: car driving, catapult loaded, tower
standing), `2-collapse.png` (the tower mid-collapse, dominoes down),
`3-bridge.png` (a ball crossing the plank bridge over the pit),
`4-build.png` (pyramid, dominoes, balloon lifting a crate, catapult).
Each is staged deterministically with `?shot=cover|collapse|bridge|build&seed=1`
and is a real render of the game's own code in headless Chrome.

## License

MIT — see `LICENSE`. Entry for the make.fun bounty
[Make the best physics sandbox game](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).
