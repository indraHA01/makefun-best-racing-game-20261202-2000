[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/indraHA01/makefun-best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/indraHA01/makefun-best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Monsoon Drift — Neon Harbour Grand Prix

**Monsoon Drift** is an original racing game built for the [make.fun](https://make.fun/bounty/best-racing-game-20261202-2000) **best-racing-game-20261202-2000** bounty ("Make the best racing game"). It plays offline in desktop Chrome from static files — no build step, no network request, no library. Every pixel is drawn in code and every sound is synthesized with WebAudio.

## The idea

Rain. Neon. One hook-shaped harbour circuit, three laps, three rivals. You drive the cyan wedge **Tide Runner** against Koi (pink hatch), Ember (orange coupe) and Manta (purple van) — four cars told apart by silhouette, each with its own line through the corners.

- **A track you can recognise from one screenshot.** A long seafront straight, a hairpin at the lighthouse (its beam sweeps the corner), S-curves through the container yard, and a chicane past the fish market — all under neon signs and rain.
- **Drift is the skill.** Hold Space through a corner: the tail steps out, smoke pours off the rear tyres, skid marks stay on the wet asphalt, and every drifted metre pays drift score. Brake late and it pays; brake wrong and the gravel eats your speed.
- **A field that stays close.** Rivals brake for the hairpin, drift the S-curves, and rubber-band gently — nobody runs away with it, nobody falls a lap behind.
- **A race that reads.** Lap counter top-left, position top-centre, race time and best lap top-right, a big speed readout bottom-right, drift score bottom-left, and a minimap bottom-left corner. Chequered start/finish line, 3-2-1-GO countdown, lap banners, and a finish screen with your race time and best lap.

## Controls

WASD / arrow keys — drive · **Space** — drift (handbrake) · **P** — pause · **R** — restart · **M** — mute · **Enter** / click START RACE — start. Mouse: the START RACE button on the title screen.

## Run it

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Open http://localhost:8080 in desktop Chrome. `?shot=start|race|drift|finish` stages a screenshot scene (see `shots.json`).

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library.
