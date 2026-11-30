# Emberfall — Survive the Wilds

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/rren7975-cell/best-survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/rren7975-cell/best-survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Emberfall is a top-down 2D survival game: a lone survivor in a pine forest must gather wood, stone, fibre and food, keep hunger, thirst and warmth above zero, craft a campfire, torch, spear and shelter, hold off wolves through five nights, and light the signal fire to be rescued. Survive 5 days and light the signal fire to win. Plain static files under `game/` — no build step, no network — with original art, synth sound, and four real gameplay screenshots under `screenshots/`.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — WASD / arrows to move, mouse click to chop, gather and attack, E to pick up, C to craft, 1–3 to choose axe, torch or spear, P to pause, R to restart.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
