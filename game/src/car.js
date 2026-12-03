// car.js — arcade driving: throttle, braking, steering that bites harder the
// slower you go, and a handbrake drift that trades grip for angle and smoke.
// Off the asphalt the car drags through wet gravel and loses speed fast.

import { nearestOnTrack } from './track.js';

export function makeCar(driver, x, y, angle) {
  return {
    driver,
    x, y, angle,
    speed: 0,          // forward speed, world units / second (negative = reversing)
    slide: 0,          // lateral velocity, world units / second
    steerSmooth: 0,    // steering lock, eased toward the driver's input
    drifting: false,
    offTrack: false,
    trackIndex: 0,
    lap: 1,
    progress: 0,       // centreline samples passed this lap (monotonic lap counter)
    lastAlong: 0,
    distance: 0,       // total centreline distance covered (for positions)
    finished: false,
    finishTime: 0,
    lapStart: 0,
    lastLap: 0,
    bestLap: 0,
    driftScore: 0,
    skidLeft: null,
    skidRight: null,
  };
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

export function stepCar(car, input, dt, track, now, onLap) {
  const d = car.driver;
  const grip = input.drift ? d.grip * 0.32 : d.grip;

  // Steering: full lock at a crawl, gentle at top speed; drift lets the tail out.
  // The lock eases in so a tap steers a little and a hold steers a lot. Keyboard
  // input is left/right booleans; the AI passes an analog steer in [-1, 1].
  const steerAuthority = 1 - Math.min(Math.abs(car.speed) / d.topSpeed, 0.85) * 0.7;
  const steerTarget = typeof input.steer === 'number'
    ? Math.max(-1, Math.min(1, input.steer))
    : ((input.left ? -1 : 0) + (input.right ? 1 : 0));
  car.steerSmooth += (steerTarget - car.steerSmooth) * Math.min(1, dt * 7);
  const steerRate = 2.0 * steerAuthority * (input.drift ? 1.55 : 1);
  car.angle += car.steerSmooth * steerRate * dt * Math.sign(car.speed === 0 ? 1 : car.speed) * (Math.abs(car.speed) > 4 ? 1 : 0.25);

  // Throttle / brake / reverse.
  if (input.up) car.speed += d.accel * dt;
  else if (input.down) car.speed -= (car.speed > 20 ? d.accel * 1.5 : d.accel * 0.45) * dt;
  else car.speed -= car.speed * 0.35 * dt;

  // Drag and the top-speed cap; reversing is capped much lower.
  car.speed -= car.speed * 0.12 * dt;
  if (car.speed > d.topSpeed) car.speed = d.topSpeed;
  if (car.speed < -150) car.speed = -150;

  // Lateral slide: grip pulls the car back onto its heading; drifting keeps it out.
  car.slide *= Math.exp(-grip * dt);
  if (input.drift && Math.abs(car.speed) > 120) {
    car.slide += car.steerSmooth * 260 * dt;
    car.drifting = true;
    car.driftScore += Math.abs(car.speed) * dt * 0.12;
  } else {
    car.drifting = Math.abs(car.slide) > 60;
  }

  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const px = -fy;
  const py = fx;
  car.x += (fx * car.speed + px * car.slide) * dt;
  car.y += (fy * car.speed + py * car.slide) * dt;

  // Track contact: nearest centreline sample decides on/off track and lap progress.
  const prevIndex = car.trackIndex;
  const near = nearestOnTrack(track, car.x, car.y, prevIndex);
  car.trackIndex = near.index;
  car.offTrack = near.distance > track.halfWidth + 6;
  if (car.offTrack) {
    car.speed -= car.speed * 1.6 * dt;
    if (car.speed > 200) car.speed = 200;
  }

  // Lap progress: count centreline samples as they pass; a full loop is a lap.
  const delta = near.index - prevIndex;
  const wrapped = delta > track.samples.length / 2 ? delta - track.samples.length
    : delta < -track.samples.length / 2 ? delta + track.samples.length : delta;
  car.progress += Math.max(0, wrapped);
  car.distance += Math.max(0, wrapped) * (track.length / track.samples.length);
  const lapLen = track.samples.length;
  if (car.progress >= lapLen) {
    car.progress -= lapLen;
    car.lap += 1;
    const lapTime = now - car.lapStart;
    car.lapStart = now;
    car.lastLap = lapTime;
    if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
    if (onLap) onLap(car);
  }
  return near;
}

export { angleDiff };
