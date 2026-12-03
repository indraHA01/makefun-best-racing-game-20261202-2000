// game.js — the race itself: title, countdown, racing, finish; the HUD, the
// camera, lap and position tracking, pause and restart, and the hooks the
// screenshot staging uses to pose a scene.

import { TOTAL_LAPS, COUNTDOWN_MS, SPEED_TO_KMH } from './config.js';
import { buildTrack, gridSlot } from './track.js';
import { makeCar, stepCar } from './car.js';
import { makeRival, rivalInput } from './rivals.js';
import { makeAudio } from './audio.js';
import { makeParticles, addDriftSmoke, addSpray, render } from './render.js';
import { DRIVERS } from './config.js';

const ORDINALS = ['1st', '2nd', '3rd', '4th'];

export function formatTime(ms) {
  if (!ms || ms <= 0) return '--:--.--';
  const total = Math.floor(ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const cs = Math.floor((total % 1000) / 10);
  return `${m}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function makeGame(canvas) {
  const ctx = canvas.getContext('2d');
  const track = buildTrack();
  const audio = makeAudio();
  const particles = makeParticles();

  const game = {
    state: 'title', // title | countdown | racing | paused | finished
    track, audio, particles, ctx, canvas,
    cars: [], player: null, rivals: [],
    time: 0, raceStart: 0, countdownStart: 0, countdownShown: '',
    camera: { x: 0, y: 0, zoom: 0.62 },
    zoomOverride: null,
    cameraOffset: { x: 0, y: 0 },
    freezePhysics: false,
    input: { up: false, down: false, left: false, right: false, drift: false },
    keys: {},
    finishedAt: 0,
    raceTime: 0,
  };

  function placeCarsOnGrid() {
    game.cars = [];
    game.rivals = [];
    DRIVERS.forEach((driver, i) => {
      const slot = gridSlot(track, i);
      const car = makeCar(driver, slot.x, slot.y, slot.angle);
      car.trackIndex = 0;
      game.cars.push(car);
      if (driver.isPlayer) game.player = car;
      else game.rivals.push({ car, brain: makeRival(driver, i - 1) });
    });
    // The player starts last on the grid so the opening lap is a chase.
    const p = game.player;
    const back = gridSlot(track, 3);
    p.x = back.x; p.y = back.y; p.angle = back.angle;
    const first = game.rivals[0].car;
    const fSlot = gridSlot(track, 0);
    first.x = fSlot.x; first.y = fSlot.y; first.angle = fSlot.angle;
  }

  function show(el, visible) {
    el.classList.toggle('hidden', !visible);
  }

  const el = {
    lap: document.getElementById('lapBox'),
    pos: document.getElementById('posBox'),
    time: document.getElementById('timeBox'),
    speed: document.getElementById('speedBox'),
    drift: document.getElementById('driftBox'),
    msg: document.getElementById('msgBox'),
    msgBig: document.getElementById('msgBig'),
    msgSub: document.getElementById('msgSub'),
    title: document.getElementById('titleBox'),
    lapText: document.getElementById('lapText'),
    posText: document.getElementById('posText'),
    timeText: document.getElementById('timeText'),
    bestText: document.getElementById('bestText'),
    speedText: document.getElementById('speedText'),
    gearText: document.getElementById('gearText'),
    driftText: document.getElementById('driftText'),
  };

  function updateHud() {
    const p = game.player;
    if (!p) return;
    el.lapText.textContent = `${Math.min(p.lap, TOTAL_LAPS)} / ${TOTAL_LAPS}`;
    const sorted = [...game.cars].sort((a, b) => b.distance - a.distance);
    const pos = sorted.indexOf(p) + 1;
    el.posText.textContent = ORDINALS[pos - 1] ?? `${pos}th`;
    el.timeText.textContent = formatTime(game.raceTime);
    el.bestText.textContent = formatTime(p.bestLap);
    el.speedText.textContent = String(Math.round(Math.abs(p.speed) * SPEED_TO_KMH));
    el.gearText.textContent = p.drifting ? 'DRIFTING!' : p.offTrack ? 'OFF TRACK' : 'DRIFT READY';
    el.driftText.textContent = String(Math.round(p.driftScore));
  }

  function setHudVisible(visible) {
    show(el.lap, visible);
    show(el.pos, visible);
    show(el.time, visible);
    show(el.speed, visible);
    show(el.drift, visible);
  }

  function startCountdown() {
    placeCarsOnGrid();
    game.state = 'countdown';
    game.countdownStart = performance.now();
    game.countdownShown = '';
    game.raceTime = 0;
    show(el.title, false);
    show(el.msg, true);
    setHudVisible(true);
    updateHud();
  }

  function beginRace() {
    game.state = 'racing';
    game.raceStart = performance.now();
    for (const car of game.cars) {
      car.lapStart = 0;
      car.progress = 0;
    }
    show(el.msg, false);
    audio.beep(880, 420);
  }

  function finishRace() {
    game.state = 'finished';
    game.finishedAt = performance.now();
    const p = game.player;
    const sorted = [...game.cars].sort((a, b) => b.distance - a.distance);
    const pos = sorted.indexOf(p) + 1;
    el.msgBig.textContent = pos === 1 ? 'YOU WIN!' : `FINISH — ${ORDINALS[pos - 1] ?? pos}`;
    el.msgSub.textContent = `Race time ${formatTime(game.raceTime)} · Best lap ${formatTime(p.bestLap)} · Drift ${Math.round(p.driftScore)} — press R to race again`;
    show(el.msg, true);
    audio.beep(660, 200);
    setTimeout(() => audio.beep(990, 500), 220);
  }

  function onLap(car) {
    if (car !== game.player) return;
    if (car.lap > TOTAL_LAPS) {
      car.finished = true;
      car.finishTime = game.raceTime;
      finishRace();
      return;
    }
    audio.beep(740, 160);
    el.msgBig.textContent = `LAP ${car.lap}`;
    el.msgSub.textContent = `Last lap ${formatTime(car.lastLap)}`;
    show(el.msg, true);
    setTimeout(() => { if (game.state === 'racing') show(el.msg, false); }, 1400);
  }

  function recordSkids(car) {
    const back = car.angle + Math.PI;
    const bx = car.x + Math.cos(back) * 16;
    const by = car.y + Math.sin(back) * 16;
    const nx = Math.cos(car.angle + Math.PI / 2);
    const ny = Math.sin(car.angle + Math.PI / 2);
    const left = { x: bx + nx * 9, y: by + ny * 9 };
    const right = { x: bx - nx * 9, y: by - ny * 9 };
    for (const [prevKey, pt] of [['skidLeft', left], ['skidRight', right]]) {
      const prev = car[prevKey];
      if (prev) {
        particles.skids.push({ x1: prev.x, y1: prev.y, x2: pt.x, y2: pt.y, alpha: 0.6 });
        if (particles.skids.length > 500) particles.skids.splice(0, particles.skids.length - 500);
      }
      car[prevKey] = pt;
    }
  }

  function step(dt) {
    game.time += dt;
    // A staged screenshot scene never advances: the pose stays exactly as set.
    if (game.freezePhysics) return;
    if (game.state === 'countdown') {
      const elapsed = performance.now() - game.countdownStart;
      const left = COUNTDOWN_MS - elapsed;
      const shown = left > 2000 ? '3' : left > 1000 ? '2' : left > 0 ? '1' : 'GO!';
      if (shown !== game.countdownShown) {
        game.countdownShown = shown;
        el.msgBig.textContent = shown;
        el.msgSub.textContent = shown === 'GO!' ? '' : 'Get ready…';
        show(el.msg, true);
        audio.beep(shown === 'GO!' ? 880 : 440, shown === 'GO!' ? 400 : 140);
      }
      if (left <= 0) beginRace();
      return;
    }
    if (game.state !== 'racing') return;
    game.raceTime = performance.now() - game.raceStart;

    // Player.
    const p = game.player;
    stepCar(p, game.input, dt, track, game.raceTime, onLap);
    if (p.drifting || Math.abs(p.slide) > 40) recordSkids(p);
    else { p.skidLeft = null; p.skidRight = null; }
    addDriftSmoke(particles, p, dt);
    addSpray(particles, p);

    // Rivals.
    for (const { car, brain } of game.rivals) {
      const input = rivalInput(brain, car, p, track);
      stepCar(car, input, dt, track, game.raceTime, null);
      addDriftSmoke(particles, car, dt);
      addSpray(particles, car);
    }

    // A rival that finishes keeps its time; the player finishing ends the race.
    for (const { car } of game.rivals) {
      if (car.lap > TOTAL_LAPS && !car.finished) {
        car.finished = true;
        car.finishTime = game.raceTime;
      }
    }

    audio.update(p.speed, p.driver.topSpeed, p.drifting, true);
    updateHud();
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - (game.lastFrame ?? now)) / 1000);
    game.lastFrame = now;
    if (game.state !== 'paused') step(dt);
    // Camera follows the player; idle on the title screen it drifts over the grid.
    const focus = game.player ?? { x: 500, y: 2200 };
    const targetX = focus.x + Math.cos(focus.angle ?? 0) * 60 + game.cameraOffset.x;
    const targetY = focus.y + Math.sin(focus.angle ?? 0) * 60 + game.cameraOffset.y;
    game.camera.x += (targetX - game.camera.x) * Math.min(1, dt * 4);
    game.camera.y += (targetY - game.camera.y) * Math.min(1, dt * 4);
    const wantZoom = game.zoomOverride ?? 0.62;
    game.camera.zoom += (wantZoom - game.camera.zoom) * Math.min(1, dt * 2);
    render(ctx, { track, cars: game.cars, player: game.player, particles, time: game.time, camera: game.camera }, dt);
    requestAnimationFrame(frame);
  }

  function keyDown(e) {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === 'arrowup' || k === 'w') game.input.up = true;
    if (k === 'arrowdown' || k === 's') game.input.down = true;
    if (k === 'arrowleft' || k === 'a') game.input.left = true;
    if (k === 'arrowright' || k === 'd') game.input.right = true;
    if (k === ' ') { game.input.drift = true; e.preventDefault(); }
    if (k === 'enter') {
      audio.ensure();
      if (game.state === 'title' || game.state === 'finished') startCountdown();
    }
    if (k === 'p' && (game.state === 'racing' || game.state === 'paused')) {
      game.state = game.state === 'racing' ? 'paused' : 'racing';
      el.msgBig.textContent = game.state === 'paused' ? 'PAUSED' : '';
      el.msgSub.textContent = game.state === 'paused' ? 'Press P to keep racing' : '';
      show(el.msg, game.state === 'paused');
    }
    if (k === 'r' && game.state !== 'title') startCountdown();
    if (k === 'm') audio.toggleMute();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  }

  function keyUp(e) {
    const k = e.key.toLowerCase();
    if (k === 'arrowup' || k === 'w') game.input.up = false;
    if (k === 'arrowdown' || k === 's') game.input.down = false;
    if (k === 'arrowleft' || k === 'a') game.input.left = false;
    if (k === 'arrowright' || k === 'd') game.input.right = false;
    if (k === ' ') game.input.drift = false;
  }

  // Idle attract mode: cars parked on the grid under the title screen.
  placeCarsOnGrid();
  setHudVisible(false);

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  document.getElementById('startBtn').addEventListener('click', () => {
    audio.ensure();
    if (game.state === 'title') startCountdown();
  });
  canvas.addEventListener('click', () => audio.ensure());

  game.start = function start() {
    requestAnimationFrame(frame);
  };
  game.startCountdown = startCountdown;
  game.beginRace = beginRace;
  return game;
}
