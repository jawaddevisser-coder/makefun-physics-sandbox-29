# Crumble Yard — Physics Sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/jawaddevisser-coder/makefun-physics-sandbox-29/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/jawaddevisser-coder/makefun-physics-sandbox-29/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox game for the [make.fun bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) — "Make the best physics sandbox game" ($100, closes 30 Nov 2026 10:00 WIB).

## Play

- **Challenge mode:** knock all 3 golden stars off their pedestals with 12 cannonballs. +100 per star, +25 per spare ball.
- **Sandbox mode:** unlimited balls — build anything, blow it up, start over.
- **Tools (keys 1–9):** Grab, Ball, Crate, Plank, Wheel, Spring (link two bodies), Cannon, Bomb, Eraser.
- **Presets:** Tower (interlocking log-cabin stack), Bridge, Cart, Ramp.
- **Sliders:** gravity and wind. **Keys:** Space fire, P pause, R restart, C clear.
- **Sound:** procedural WebAudio thuds, booms and chimes — no audio files.

## Engine

A from-scratch rigid-body engine in plain JavaScript — no library, no CDN, no
network. Circles and boxes, SAT collision with impulse + friction, springs and
radial explosions. Stability is the point: box-vs-box contacts use the single
deepest-penetrating corner (not an average), collisions run two passes per
step, slow bodies have their spin damped, and still bodies fall asleep — so
the tower stands still until you knock it down.

## Run locally

```sh
node serve.ts
# open http://localhost:8080
```

Screenshots are staged deterministically with `?shot=cover|collapse|flight&seed=1`.
