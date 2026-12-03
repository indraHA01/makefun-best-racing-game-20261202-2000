// track.js — the harbour circuit as a closed Catmull-Rom spline.
// Samples the centreline, answers "where on the track is this point?" and
// "how sharp is the corner ahead?", which the physics, the AI and the laps use.

import { TRACK_POINTS, TRACK_WIDTH } from './config.js';

const SAMPLES_PER_SEGMENT = 18;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      const [x, y] = catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT);
      samples.push({ x, y, angle: 0, dist: 0 });
    }
  }
  // Heading and cumulative distance along the loop.
  let total = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
    a.dist = total;
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return { samples, length: total, halfWidth: TRACK_WIDTH / 2 };
}

// Nearest centreline sample to (x, y), searching outward from a hint index so a
// car that jumps the track cannot snap to the wrong side of the loop.
export function nearestOnTrack(track, x, y, hint = 0) {
  const { samples } = track;
  const count = samples.length;
  let best = hint % count;
  let bestD = Infinity;
  const window = 60;
  for (let k = -window; k <= window; k += 1) {
    const i = (((hint + k) % count) + count) % count;
    const s = samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  // If the hint was stale (teleport / staged shot), fall back to a full scan.
  if (bestD > 400 * 400) {
    for (let i = 0; i < count; i += 1) {
      const s = samples[i];
      const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  const s = samples[best];
  return { index: best, point: s, distance: Math.sqrt(bestD), along: s.dist };
}

export function sampleAt(track, index) {
  const count = track.samples.length;
  return track.samples[(((index % count) + count) % count)];
}

// How sharply the track turns a little ahead of this sample (radians per metre),
// so the AI knows when to brake for the lighthouse hairpin.
export function curvatureAhead(track, index, ahead = 26) {
  const a = sampleAt(track, index).angle;
  const b = sampleAt(track, index + ahead).angle;
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return Math.abs(d);
}

// Start-line pose: the first sample, cars staggered behind it in two columns.
export function gridSlot(track, slot) {
  const col = slot % 2;
  const row = Math.floor(slot / 2);
  const back = 46 + row * 58;
  const side = (col === 0 ? -1 : 1) * 34;
  const idx = ((-Math.round(back / (track.length / track.samples.length))) % track.samples.length + track.samples.length) % track.samples.length;
  const p = sampleAt(track, idx);
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  // Cars face the start line's direction (sample 0 heads east along the
  // seafront straight), not the incoming segment's angle.
  return { x: p.x + nx * side, y: p.y + ny * side, angle: sampleAt(track, 0).angle };
}
