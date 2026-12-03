// rivals.js — the three AI drivers. Each follows the racing line with its own
// lateral offset and nerve: they brake for the hairpin, drift the S-curves,
// and rubber-band gently so the field stays close for the whole race.

import { sampleAt, curvatureAhead, nearestOnTrack } from './track.js';
import { angleDiff } from './car.js';

export function makeRival(driver, index) {
  return {
    driver,
    // Each rival holds a different line through the corners.
    lineOffset: [-26, 0, 26][index % 3],
    nerve: [0.92, 1.0, 0.86][index % 3],
    targetSpeed: 0,
  };
}

function rubberBand(rival, car, player) {
  // A rival far behind the player gets a small push; one far ahead eases off.
  // The field never spreads out enough for the race to feel decided.
  const gap = player.distance - car.distance;
  if (gap > 900) return 1.07;
  if (gap < -900) return 0.94;
  return 1.0;
}

export function rivalInput(rival, car, player, track) {
  const d = car.driver;
  const look = 12 + Math.abs(car.speed) * 0.035;
  const aheadIdx = car.trackIndex + Math.round(look);
  const target = sampleAt(track, aheadIdx);
  const nx = Math.cos(target.angle + Math.PI / 2);
  const ny = Math.sin(target.angle + Math.PI / 2);
  const tx = target.x + nx * rival.lineOffset;
  const ty = target.y + ny * rival.lineOffset;

  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  const diff = angleDiff(wantAngle, car.angle);

  // Corner speed: the sharper the bend ahead, the earlier they lift.
  const bend = curvatureAhead(track, car.trackIndex, 30);
  const cornerCap = d.topSpeed * Math.max(0.35, 1 - bend * 1.4);
  const band = rubberBand(rival, car, player);
  const targetSpeed = Math.min(d.topSpeed * rival.nerve * band, cornerCap * rival.nerve + 30);

  // Proportional steering: a small angle error means a small correction, so the
  // car holds its line instead of sawing across the track. Pure pursuit alone
  // cuts every corner to the inside, so the steering also corrects the lateral
  // error against the car's own line: too far inside, steer back out.
  const near = nearestOnTrack(track, car.x, car.y, car.trackIndex);
  const latNow = (car.x - near.point.x) * Math.sin(near.point.angle)
    - (car.y - near.point.y) * Math.cos(near.point.angle);
  const desiredLat = -rival.lineOffset;
  const latErr = desiredLat - latNow;
  const steer = Math.max(-1, Math.min(1, diff * 2.4 - latErr * 0.012));
  const input = {
    up: car.speed < targetSpeed,
    down: car.speed > targetSpeed + 60,
    left: false,
    right: false,
    steer,
    // Rivals drift only the fast S-curves, never the hairpin.
    drift: Math.abs(diff) > 0.55 && Math.abs(car.speed) > 260 && bend > 0.12 && bend < 0.5,
  };
  return input;
}
