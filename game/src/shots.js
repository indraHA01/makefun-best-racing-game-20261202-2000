// shots.js — staged scenes for the entry's screenshots. Each pose is built by
// the game's own code (real cars, real track, real physics state) so the shots
// are honest renders: ?shot=start shows the grid at the countdown, ?shot=race
// a mid-race chase, ?shot=drift a drift through the S-curves, ?shot=finish the
// chequered line on the final lap. The game sets window.__shotReady once the
// staged scene has painted.

import { TOTAL_LAPS } from './config.js';
import { sampleAt } from './track.js';

function poseCarAt(game, car, sampleIndex, lateral, speed, angleOffset = 0) {
  const s = sampleAt(game.track, sampleIndex);
  const nx = Math.cos(s.angle + Math.PI / 2);
  const ny = Math.sin(s.angle + Math.PI / 2);
  car.x = s.x + nx * lateral;
  car.y = s.y + ny * lateral;
  car.angle = s.angle + angleOffset;
  car.speed = speed;
  car.slide = 0;
  car.trackIndex = sampleIndex;
  car.progress = 0;
}

function showHud(game, lap, kmh, pos, raceMs, bestMs, drift) {
  const p = game.player;
  p.lap = lap;
  p.speed = kmh / 0.55;
  p.driftScore = drift;
  p.bestLap = bestMs;
  game.raceTime = raceMs;
  document.getElementById('lapText').textContent = `${lap} / ${TOTAL_LAPS}`;
  document.getElementById('posText').textContent = pos;
  document.getElementById('timeText').textContent = formatTimeLocal(raceMs);
  document.getElementById('bestText').textContent = formatTimeLocal(bestMs);
  document.getElementById('speedText').textContent = String(kmh);
  document.getElementById('gearText').textContent = 'DRIFT READY';
  document.getElementById('driftText').textContent = String(drift);
  for (const id of ['lapBox', 'posBox', 'timeBox', 'speedBox', 'driftBox']) {
    document.getElementById(id).classList.remove('hidden');
  }
}

function formatTimeLocal(ms) {
  if (!ms || ms <= 0) return '--:--.--';
  const total = Math.floor(ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const cs = Math.floor((total % 1000) / 10);
  return `${m}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

// Seed drift smoke and skid marks behind a car, as if it has been sliding.
function seedDriftMarks(game, car) {
  const back = car.angle + Math.PI;
  const nx = Math.cos(car.angle + Math.PI / 2);
  const ny = Math.sin(car.angle + Math.PI / 2);
  for (let d = 20; d < 170; d += 14) {
    const cx = car.x + Math.cos(back) * d;
    const cy = car.y + Math.sin(back) * d;
    for (const side of [-1, 1]) {
      game.particles.skids.push({
        x1: cx + nx * side * 9, y1: cy + ny * side * 9,
        x2: cx + Math.cos(back) * 12 + nx * side * 9,
        y2: cy + Math.sin(back) * 12 + ny * side * 9,
        alpha: 0.55,
      });
    }
    game.particles.smoke.push({
      x: cx + (Math.random() - 0.5) * 26, y: cy + (Math.random() - 0.5) * 26,
      vx: 0, vy: 0, life: 0.85, size: 12 + Math.random() * 10,
    });
  }
}

export function applyShot(game, name) {
  const track = game.track;
  const cars = game.cars;
  const total = track.samples.length;
  document.getElementById('titleBox').classList.add('hidden');
  document.getElementById('msgBox').classList.add('hidden');
  // Staged scenes are frozen: the pose, speed and HUD stay exactly as set.
  game.freezePhysics = true;

  if (name === 'start') {
    // Countdown: cars on the grid, "3" on screen, lighthouse hairpin ahead.
    game.state = 'countdown';
    game.countdownStart = performance.now() - 300;
    game.countdownShown = '';
    game.zoomOverride = 0.45;
    game.cameraOffset = { x: -120, y: -260 };
    showHud(game, 1, 0, '4th', 1, 0, 0);
    // The frozen countdown never advances, so pose its "3" directly.
    document.getElementById('msgBig').textContent = '3';
    document.getElementById('msgSub').textContent = 'Get ready…';
    document.getElementById('msgBox').classList.remove('hidden');
  } else if (name === 'race') {
    // Lap 2, seafront straight: player chasing the pack at 212 km/h.
    game.state = 'racing';
    game.raceStart = performance.now() - 95230;
    game.zoomOverride = 0.55;
    game.cameraOffset = { x: 0, y: 0 };
    poseCarAt(game, game.player, Math.round(total * 0.06), -18, 385, 0.04);
    poseCarAt(game, cars[1], Math.round(total * 0.06) + 9, 22, 372);
    poseCarAt(game, cars[2], Math.round(total * 0.06) + 16, -30, 368);
    poseCarAt(game, cars[3], Math.round(total * 0.06) + 24, 12, 360);
    game.player.lap = 2;
    game.player.distance = track.length * 1.06;
    cars[1].distance = track.length * 1.06 + 120;
    cars[2].distance = track.length * 1.06 + 60;
    cars[3].distance = track.length * 1.06 - 40;
    showHud(game, 2, 212, '3rd', 95230, 61480, 1240);
  } else if (name === 'drift') {
    // Lap 2, container S-curves: player mid-drift, smoke and skid marks live.
    game.state = 'racing';
    game.raceStart = performance.now() - 121400;
    game.zoomOverride = 0.6;
    game.cameraOffset = { x: 0, y: 0 };
    const idx = Math.round(total * 0.62);
    poseCarAt(game, game.player, idx, 0, 300, 0.4);
    game.player.slide = 150;
    game.player.drifting = true;
    game.player.driftScore = 2480;
    seedDriftMarks(game, game.player);
    poseCarAt(game, cars[1], idx - 6, -24, 290, 0.3);
    cars[1].drifting = true;
    cars[1].slide = 90;
    seedDriftMarks(game, cars[1]);
    poseCarAt(game, cars[2], idx + 10, 26, 295);
    game.player.lap = 2;
    game.player.distance = track.length * 1.62;
    cars[1].distance = track.length * 1.62 - 90;
    cars[2].distance = track.length * 1.62 + 140;
    cars[3].distance = track.length * 1.62 - 400;
    showHud(game, 2, 165, '2nd', 121400, 61480, 2480);
    document.getElementById('gearText').textContent = 'DRIFTING!';
  } else if (name === 'finish') {
    // Final lap: player crossing the chequered line to win.
    game.state = 'racing';
    game.raceStart = performance.now() - 184200;
    game.zoomOverride = 0.55;
    game.cameraOffset = { x: -60, y: -120 };
    poseCarAt(game, game.player, 2, -10, 420, 0);
    poseCarAt(game, cars[1], total - 8, 20, 400);
    poseCarAt(game, cars[2], total - 16, -28, 395);
    game.player.lap = 3;
    game.player.distance = track.length * 2.98;
    cars[1].distance = track.length * 2.98 - 150;
    cars[2].distance = track.length * 2.98 - 320;
    cars[3].distance = track.length * 2.98 - 700;
    showHud(game, 3, 231, '1st', 184200, 60120, 3120);
    const msg = document.getElementById('msgBox');
    document.getElementById('msgBig').textContent = 'FINAL LAP';
    document.getElementById('msgSub').textContent = 'Chequered line ahead — hold it!';
    msg.classList.remove('hidden');
  } else {
    return false;
  }
  // Snap the camera to the staged pose at once (the per-frame lerp would not
  // have converged when the screenshot fires two frames from now).
  const p = game.player;
  game.camera.x = p.x + Math.cos(p.angle) * 60 + game.cameraOffset.x;
  game.camera.y = p.y + Math.sin(p.angle) * 60 + game.cameraOffset.y;
  game.camera.zoom = game.zoomOverride ?? 0.62;
  // Let one frame paint the staged scene, then signal the screenshot tool.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    window.__shotReady = true;
  }));
  return true;
}
