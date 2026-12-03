// render.js — everything the player sees: the wet harbour, the neon-edged
// circuit, four cars told apart by silhouette, headlight cones, drift smoke,
// skid marks, rain, the lighthouse beam and the minimap.

import { SIGNS, CONTAINERS, CRANES, LIGHTHOUSE, RAIN_COUNT } from './config.js';
import { nearestOnTrack } from './track.js';

// Seeded rain so the scene is stable between screenshot runs.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(20261202);
const gravel = Array.from({ length: 700 }, () => ({
  x: rng() * 3600, y: rng() * 2600, r: 1 + rng() * 2.5, a: 0.04 + rng() * 0.09,
}));
const rain = Array.from({ length: RAIN_COUNT }, () => ({
  x: rng(), y: rng(), len: 10 + rng() * 16, speed: 500 + rng() * 500,
}));

export function makeParticles() {
  return { smoke: [], spray: [], skids: [] };
}

export function addDriftSmoke(particles, car, dt) {
  if (!car.drifting) return;
  const back = car.angle + Math.PI;
  const bx = car.x + Math.cos(back) * 16;
  const by = car.y + Math.sin(back) * 16;
  for (let i = 0; i < 2; i += 1) {
    particles.smoke.push({
      x: bx + (Math.random() - 0.5) * 14, y: by + (Math.random() - 0.5) * 14,
      vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40,
      life: 0.9, size: 10 + Math.random() * 12,
    });
  }
}

export function addSpray(particles, car) {
  if (Math.abs(car.speed) < 200) return;
  const back = car.angle + Math.PI;
  for (let i = 0; i < 2; i += 1) {
    particles.spray.push({
      x: car.x + Math.cos(back) * 18 + (Math.random() - 0.5) * 20,
      y: car.y + Math.sin(back) * 18 + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 120,
      life: 0.4, size: 2 + Math.random() * 3,
    });
  }
}

function updateParticles(particles, dt) {
  for (const list of [particles.smoke, particles.spray]) {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const p = list[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) list.splice(i, 1);
    }
  }
  if (particles.smoke.length > 220) particles.smoke.splice(0, particles.smoke.length - 220);
  if (particles.spray.length > 160) particles.spray.splice(0, particles.spray.length - 160);
}

function drawTrack(ctx, track, time) {
  const pts = track.samples;
  const path = new Path2D();
  path.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) path.lineTo(pts[i].x, pts[i].y);
  path.closePath();

  // Wet asphalt with a neon rim: cyan on the harbour side, magenta on the town side.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#10131c';
  ctx.lineWidth = track.halfWidth * 2 + 14;
  ctx.stroke(path);
  ctx.strokeStyle = '#232839';
  ctx.lineWidth = track.halfWidth * 2;
  ctx.stroke(path);
  // Centre dashes.
  ctx.save();
  ctx.setLineDash([34, 44]);
  ctx.strokeStyle = 'rgba(235, 240, 255, 0.28)';
  ctx.lineWidth = 4;
  ctx.stroke(path);
  ctx.restore();
  // Neon edges.
  ctx.strokeStyle = '#19c3ff';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#19c3ff';
  ctx.shadowBlur = 14;
  ctx.stroke(path);
  ctx.shadowBlur = 0;

  // Streetlights ringing the circuit so its shape reads even in the rain.
  ctx.save();
  ctx.fillStyle = '#ffd166';
  ctx.shadowColor = '#ffd166';
  ctx.shadowBlur = 10;
  for (let i = 0; i < pts.length; i += 9) {
    const s = pts[i];
    const side = i % 18 === 0 ? 1 : -1;
    const ox = Math.cos(s.angle + Math.PI / 2) * (track.halfWidth + 26) * side;
    const oy = Math.sin(s.angle + Math.PI / 2) * (track.halfWidth + 26) * side;
    ctx.beginPath();
    ctx.arc(s.x + ox, s.y + oy, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Chequered start/finish band across the track at sample 0.
  const s0 = pts[0];
  const nx = Math.cos(s0.angle + Math.PI / 2);
  const ny = Math.sin(s0.angle + Math.PI / 2);
  const cols = 8;
  const rows = 2;
  const cellW = (track.halfWidth * 2) / cols;
  const cellH = 12;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const even = (r + c) % 2 === 0;
      ctx.fillStyle = even ? '#f2f2f2' : '#111111';
      const cx = s0.x + nx * (-track.halfWidth + c * cellW);
      const cy = s0.y + ny * (-track.halfWidth + c * cellW);
      const along = Math.cos(s0.angle) * r * cellH;
      const across = Math.sin(s0.angle) * r * cellH;
      ctx.save();
      ctx.translate(cx + along, cy + across);
      ctx.rotate(s0.angle);
      ctx.fillRect(0, 0, cellW + 1, cellH + 1);
      ctx.restore();
    }
  }

  // Kerbs on the hairpin: alternate red/white blocks along samples 78-96.
  ctx.save();
  for (let i = 78; i < 96; i += 2) {
    const s = pts[i];
    ctx.fillStyle = i % 4 === 0 ? '#e33' : '#f2f2f2';
    ctx.beginPath();
    ctx.arc(s.x, s.y, track.halfWidth + 4, s.angle - 1.2, s.angle + 1.2);
    ctx.lineWidth = 10;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.stroke();
  }
  ctx.restore();
  void time;
}

function drawHarbour(ctx, time) {
  // Wet gravel everywhere off the asphalt, so the world never reads as void.
  ctx.fillStyle = '#8fa8d8';
  for (const g of gravel) {
    ctx.globalAlpha = g.a;
    ctx.beginPath();
    ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Water on the east edge, docks and town blocks elsewhere.
  const grad = ctx.createLinearGradient(3300, 0, 3600, 0);
  grad.addColorStop(0, '#0a1420');
  grad.addColorStop(1, '#0d2438');
  ctx.fillStyle = grad;
  ctx.fillRect(3280, 0, 320, 2600);
  ctx.strokeStyle = 'rgba(25, 195, 255, 0.25)';
  ctx.lineWidth = 2;
  for (let y = 120; y < 2600; y += 180) {
    ctx.beginPath();
    ctx.moveTo(3300, y + Math.sin(time * 0.7 + y) * 6);
    ctx.lineTo(3580, y + Math.cos(time * 0.5 + y) * 6);
    ctx.stroke();
  }
  // Town blocks.
  ctx.fillStyle = '#0d1017';
  const blocks = [[300, 300, 420, 300], [300, 1500, 200, 500], [1500, 300, 500, 260], [2300, 300, 500, 300], [2600, 1800, 400, 400], [1200, 1100, 260, 220]];
  for (const [x, y, w, h] of blocks) {
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(120, 160, 255, 0.18)';
    ctx.strokeRect(x, y, w, h);
  }
  // Containers.
  for (const c of CONTAINERS) {
    ctx.fillStyle = c.color;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.strokeRect(c.x, c.y, c.w, c.h);
  }
  // Cranes.
  ctx.strokeStyle = '#3a4a6b';
  ctx.lineWidth = 8;
  for (const cr of CRANES) {
    ctx.beginPath();
    ctx.moveTo(cr.x, cr.y);
    ctx.lineTo(cr.x, cr.y - 180);
    ctx.lineTo(cr.x + 150, cr.y - 150);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(cr.x + 150, cr.y - 150, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Neon signs.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
  for (const s of SIGNS) {
    ctx.save();
    ctx.shadowColor = s.color;
    ctx.shadowBlur = 22;
    ctx.fillStyle = s.color;
    ctx.fillText(s.text, s.x + s.w / 2, s.y + s.h / 2);
    ctx.restore();
  }
  // Lighthouse and its sweeping beam.
  ctx.fillStyle = '#dfe8f2';
  ctx.fillRect(LIGHTHOUSE.x - 14, LIGHTHOUSE.y - 90, 28, 90);
  ctx.fillStyle = '#e33';
  ctx.fillRect(LIGHTHOUSE.x - 14, LIGHTHOUSE.y - 60, 28, 18);
  ctx.fillRect(LIGHTHOUSE.x - 14, LIGHTHOUSE.y - 24, 28, 18);
  const beamAngle = time * 0.55;
  const beam = ctx.createLinearGradient(LIGHTHOUSE.x, LIGHTHOUSE.y - 90, LIGHTHOUSE.x + Math.cos(beamAngle) * 700, LIGHTHOUSE.y - 90 + Math.sin(beamAngle) * 700);
  beam.addColorStop(0, 'rgba(255, 240, 180, 0.28)');
  beam.addColorStop(1, 'rgba(255, 240, 180, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(LIGHTHOUSE.x, LIGHTHOUSE.y - 90);
  ctx.arc(LIGHTHOUSE.x, LIGHTHOUSE.y - 90, 700, beamAngle - 0.09, beamAngle + 0.09);
  ctx.closePath();
  ctx.fill();
}

// Four silhouettes: wedge (player), hatch, coupe, van. Each reads at a glance.
function drawCarShape(ctx, shape, color, dark) {
  ctx.save();
  if (shape === 'wedge') {
    ctx.beginPath();
    ctx.moveTo(24, 0); ctx.lineTo(12, -11); ctx.lineTo(-14, -12);
    ctx.lineTo(-20, -7); ctx.lineTo(-20, 7); ctx.lineTo(-14, 12);
    ctx.lineTo(12, 11); ctx.closePath();
  } else if (shape === 'hatch') {
    ctx.beginPath();
    ctx.moveTo(20, 0); ctx.lineTo(14, -11); ctx.lineTo(-12, -12);
    ctx.lineTo(-19, -8); ctx.lineTo(-19, 8); ctx.lineTo(-12, 12);
    ctx.lineTo(14, 11); ctx.closePath();
  } else if (shape === 'coupe') {
    ctx.beginPath();
    ctx.moveTo(23, 0); ctx.lineTo(16, -10); ctx.lineTo(-8, -11);
    ctx.lineTo(-21, -6); ctx.lineTo(-21, 6); ctx.lineTo(-8, 11);
    ctx.lineTo(16, 10); ctx.closePath();
  } else { // van
    ctx.beginPath();
    ctx.moveTo(18, -11); ctx.lineTo(22, -7); ctx.lineTo(22, 7);
    ctx.lineTo(18, 11); ctx.lineTo(-20, 11); ctx.lineTo(-20, -11);
    ctx.closePath();
  }
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = dark;
  ctx.stroke();
  // Windshield + roof.
  ctx.fillStyle = 'rgba(10, 18, 30, 0.85)';
  if (shape === 'van') ctx.fillRect(-14, -8, 22, 16);
  else if (shape === 'wedge') { ctx.beginPath(); ctx.moveTo(8, -8); ctx.lineTo(-2, -9); ctx.lineTo(-2, 9); ctx.lineTo(8, 8); ctx.closePath(); ctx.fill(); }
  else { ctx.beginPath(); ctx.moveTo(6, -8); ctx.lineTo(-6, -9); ctx.lineTo(-6, 9); ctx.lineTo(6, 8); ctx.closePath(); ctx.fill(); }
  // Spoiler for the wedge and coupe.
  if (shape === 'wedge' || shape === 'coupe') {
    ctx.fillStyle = dark;
    ctx.fillRect(-22, -12, 4, 24);
  }
  ctx.restore();
}

function drawCar(ctx, car, isPlayer) {
  ctx.save();
  ctx.translate(car.x, car.y);
  // Headlight cone ahead of the car.
  const light = ctx.createRadialGradient(20, 0, 6, 20, 0, 190);
  light.addColorStop(0, 'rgba(255, 244, 200, 0.20)');
  light.addColorStop(1, 'rgba(255, 244, 200, 0)');
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.moveTo(20, -8);
  ctx.lineTo(20 + 190, -70);
  ctx.lineTo(20 + 190, 70);
  ctx.lineTo(20, 8);
  ctx.closePath();
  ctx.fill();
  ctx.rotate(car.angle);
  if (isPlayer) {
    ctx.shadowColor = car.driver.color;
    ctx.shadowBlur = 16;
  }
  drawCarShape(ctx, car.driver.shape, car.driver.color, car.driver.dark);
  ctx.shadowBlur = 0;
  if (isPlayer) {
    // Player marker: small chevron above the roof.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -20); ctx.lineTo(-7, -30); ctx.lineTo(7, -30);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawSkids(ctx, particles) {
  ctx.save();
  ctx.strokeStyle = 'rgba(8, 8, 12, 0.55)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const skid of particles.skids) {
    ctx.globalAlpha = skid.alpha;
    ctx.beginPath();
    ctx.moveTo(skid.x1, skid.y1);
    ctx.lineTo(skid.x2, skid.y2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles.smoke) {
    ctx.globalAlpha = Math.max(0, p.life) * 0.28;
    ctx.fillStyle = '#c8d2e0';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1.6 - p.life), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of particles.spray) {
    ctx.globalAlpha = Math.max(0, p.life) * 0.8;
    ctx.fillStyle = '#9fc4e8';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRain(ctx, w, h, dt) {
  ctx.save();
  ctx.strokeStyle = 'rgba(180, 210, 255, 0.30)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (const r of rain) {
    r.y += (r.speed * dt) / h;
    if (r.y > 1.05) { r.y = -0.05; r.x = Math.random(); }
    const x = r.x * w;
    const y = r.y * h;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + r.len);
  }
  ctx.stroke();
  ctx.restore();
}

function drawMinimap(ctx, track, cars, x, y, size) {
  const scale = size / 3600;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(4, 8, 16, 0.72)';
  ctx.strokeStyle = 'rgba(25, 195, 255, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(0, 0, size * (3600 / 3600), size * (2600 / 3600), 10);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#5a6b8a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  const pts = track.samples;
  ctx.moveTo(pts[0].x * scale, pts[0].y * scale);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x * scale, pts[i].y * scale);
  ctx.closePath();
  ctx.stroke();
  for (const car of cars) {
    ctx.fillStyle = car.driver.color;
    ctx.beginPath();
    ctx.arc(car.x * scale, car.y * scale, car.driver.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.driver.isPlayer) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function render(ctx, state, dt) {
  const { track, cars, player, particles, time, camera } = state;
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  updateParticles(particles, dt);

  ctx.fillStyle = '#07080d';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  const zoom = camera.zoom;
  ctx.translate(w / 2, h / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camera.x, -camera.y);

  // Camera shake when the player is off-track at speed.
  if (player.offTrack && Math.abs(player.speed) > 200) {
    ctx.translate((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5);
  }

  drawHarbour(ctx, time);
  drawTrack(ctx, track, time);
  drawSkids(ctx, particles);
  for (const car of cars) drawCar(ctx, car, car === player);
  drawParticles(ctx, particles);
  // Off the asphalt the driver gets a pulsing arrow back to the circuit.
  if (player.offTrack) {
    const near = nearestOnTrack(track, player.x, player.y, player.trackIndex);
    const ang = Math.atan2(near.point.y - player.y, near.point.x - player.x);
    const pulse = 0.6 + 0.4 * Math.sin(time * 6);
    ctx.save();
    ctx.translate(player.x + Math.cos(ang) * 78, player.y + Math.sin(ang) * 78);
    ctx.rotate(ang);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffd166';
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(16, 0); ctx.lineTo(-10, -13); ctx.lineTo(-4, 0); ctx.lineTo(-10, 13);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  drawRain(ctx, w, h, dt);
  drawMinimap(ctx, track, cars, 16, h - 16 - 116, 160);
}
