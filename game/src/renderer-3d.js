// Software 3D renderer on canvas 2D: perspective projection and painter's algorithm.
import { VIEW, SEA_LEVEL, COLOURS, clamp } from './config.js';
import { buildAircraftPolygons, aircraftLocalToWorld } from './aircraft-model.js';
import { hashNoise } from './seeded-random.js';

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const norm = (a) => { const l = Math.hypot(a.x, a.y, a.z) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };
const add = (a, b, s = 1) => ({ x: a.x + b.x * s, y: a.y + b.y * s, z: a.z + b.z * s });

export function computeCamera(plane, cameraMode, time, sideOffset = 0) {
  const fwd = { x: Math.sin(plane.yaw) * Math.cos(plane.pitch), y: Math.sin(plane.pitch), z: Math.cos(plane.yaw) * Math.cos(plane.pitch) };
  let pos, look;
  if (cameraMode === 'cockpit') {
    pos = add({ x: plane.x, y: plane.y + 3.1, z: plane.z }, fwd, 1.5);
    look = add(pos, fwd, 220);
  } else if (cameraMode === 'tower') {
    pos = { x: plane.x + 150, y: plane.y + 62, z: plane.z - 190 };
    look = { x: plane.x, y: plane.y + 4, z: plane.z };
  } else {
    const sway = Math.sin(time * 0.7) * 1.2;
    pos = add({ x: plane.x, y: plane.y + 12.5, z: plane.z }, fwd, -40);
    pos.x += Math.cos(plane.yaw) * (sway - plane.roll * 7);
    pos.z -= Math.sin(plane.yaw) * (sway - plane.roll * 7);
    look = add({ x: plane.x, y: plane.y + 1.5, z: plane.z }, fwd, 72);
  }
  const forward = norm(sub(look, pos));
  const right = norm(cross({ x: 0, y: 1, z: 0 }, forward));
  if (sideOffset) { pos = add(pos, right, sideOffset); look = add(look, right, sideOffset); }
  const up = cross(forward, right);
  return { pos, forward, right, up, focal: VIEW.height * 0.98 };
}
export function projectPoint(camera, p) {
  const rel = sub(p, camera.pos);
  const cz = dot(rel, camera.forward);
  if (cz < 2.5) return null;
  return {
    x: VIEW.width / 2 + dot(rel, camera.right) / cz * camera.focal,
    y: VIEW.height / 2 - dot(rel, camera.up) / cz * camera.focal,
    depth: cz, scale: camera.focal / cz,
  };
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return `rgb(${r},${g},${b})`;
}
function drawSkySeaSun(ctx, camera, darkness, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, shade('#1b1f4b', 1 - darkness * 0.55));
  sky.addColorStop(0.38, shade('#5b2a6e', 1 - darkness * 0.45));
  sky.addColorStop(0.62, shade('#c94f3d', 1 - darkness * 0.35));
  sky.addColorStop(0.78, shade('#ffb347', 1 - darkness * 0.3));
  sky.addColorStop(1, shade('#2e6b8a', 1 - darkness * 0.4));
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Stars fade in as the sortie darkens.
  if (darkness > 0.08) {
    ctx.fillStyle = `rgba(255,255,255,${darkness * 0.85})`;
    for (let i = 0; i < 130; i++) {
      const sx = hashNoise(i * 3.1) * VIEW.width, sy = hashNoise(i * 7.7) * VIEW.height * 0.45;
      ctx.fillRect(sx, sy, hashNoise(i) > 0.8 ? 2.4 : 1.4, 1.4);
    }
  }
  const horizonPoint = projectPoint(camera, add(camera.pos, camera.forward, 6000));
  const horizonY = clamp(horizonPoint ? horizonPoint.y + (camera.pos.y - SEA_LEVEL) * 0.02 : VIEW.height * 0.62, 90, VIEW.height - 40);
  const sea = ctx.createLinearGradient(0, horizonY, 0, VIEW.height);
  sea.addColorStop(0, shade('#7a4a6e', 1 - darkness * 0.3));
  sea.addColorStop(0.25, shade(COLOURS.seaLit, 1 - darkness * 0.35));
  sea.addColorStop(1, shade(COLOURS.seaDeep, 1 - darkness * 0.45));
  ctx.fillStyle = sea; ctx.fillRect(0, horizonY, VIEW.width, VIEW.height - horizonY);
  // Sun low in the north-west, with a glitter path on the sea beneath it.
  const sunDir = norm({ x: -0.42, y: 0.13, z: 1 });
  const sun = projectPoint(camera, add(camera.pos, sunDir, 5000));
  if (sun && sun.x > -300 && sun.x < VIEW.width + 300) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 260);
    glow.addColorStop(0, 'rgba(255,217,138,0.95)');
    glow.addColorStop(0.18, 'rgba(255,166,88,0.55)');
    glow.addColorStop(1, 'rgba(255,120,80,0)');
    ctx.fillStyle = glow; ctx.fillRect(sun.x - 260, sun.y - 260, 520, 520);
    ctx.fillStyle = COLOURS.sun;
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,190,110,0.5)';
    for (let i = 0; i < 46; i++) {
      const t = i / 46, y = horizonY + t * (VIEW.height - horizonY);
      const w = 14 + t * 190, jitter = (hashNoise(i * 13.7 + Math.floor(time * 2)) - 0.5) * 60 * t;
      ctx.fillRect(sun.x - w / 2 + jitter, y, w * (0.35 + hashNoise(i * 3) * 0.65), 2.2 + t * 3);
    }
  }
  // Sea sparkle bands.
  ctx.strokeStyle = 'rgba(190,230,255,0.16)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 26; i++) {
    const t = i / 26, y = horizonY + 6 + t * t * (VIEW.height - horizonY);
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 64) {
      const yy = y + Math.sin(x * 0.02 + i * 2.4 + time * 0.8) * 2.2;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  return horizonY;
}
function islandPolygons(island, camera, time) {
  const polys = [];
  const dist = Math.hypot(island.x - camera.pos.x, island.z - camera.pos.z);
  if (dist > 3600) return polys;
  const seg = dist < 900 ? 22 : 14;
  const rim = [], mid = [], topEdge = [];
  for (let i = 0; i < seg; i++) {
    const a = i / seg * Math.PI * 2;
    const wobble = 0.9 + hashNoise(island.rockSeed + i * 1.7) * 0.18;
    rim.push({ x: island.x + Math.cos(a) * island.r * wobble, y: island.top - 9, z: island.z + Math.sin(a) * island.r * wobble });
    mid.push({ x: island.x + Math.cos(a) * island.r * 0.52 * wobble, y: island.top - island.depth * 0.55, z: island.z + Math.sin(a) * island.r * 0.52 * wobble });
    topEdge.push({ x: island.x + Math.cos(a) * island.r * 0.97, y: island.top - 2.5, z: island.z + Math.sin(a) * island.r * 0.97 });
  }
  const tip = { x: island.x, y: island.top - island.depth, z: island.z };
  const centre = { x: island.x, y: island.top + 0.2, z: island.z };
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    const sunFace = 0.72 + Math.max(0, Math.cos(i / seg * Math.PI * 2 - 2.2)) * 0.5;
    polys.push({ pts: [rim[i], rim[j], mid[j], mid[i]], fill: shade(COLOURS.rock, sunFace * (0.85 + hashNoise(i + island.rockSeed) * 0.3)) });
    polys.push({ pts: [mid[i], mid[j], tip], fill: shade(COLOURS.rockDark, sunFace) });
    polys.push({ pts: [topEdge[i], topEdge[j], rim[j], rim[i]], fill: shade(COLOURS.sand, sunFace) });
    polys.push({ pts: [centre, topEdge[j], topEdge[i]], fill: shade(i % 2 ? COLOURS.grass : COLOURS.grassDark, 0.9 + hashNoise(i * 3 + island.rockSeed) * 0.25) });
  }
  if (island.runway) {
    const rw = island.runway, y = island.top + 2.1;
    const c = (dx, dz) => ({ x: rw.x + dx, y, z: rw.z + dz });
    polys.push({ bias: 60, pts: [c(-rw.width / 2 - 7, -rw.len / 2), c(rw.width / 2 + 7, -rw.len / 2), c(rw.width / 2 + 7, rw.len / 2), c(-rw.width / 2 - 7, rw.len / 2)], fill: '#8a6a4a' });
    polys.push({ bias: 70, pts: [c(-rw.width / 2, -rw.len / 2), c(rw.width / 2, -rw.len / 2), c(rw.width / 2, rw.len / 2), c(-rw.width / 2, rw.len / 2)], fill: '#2c2c3e' });
    for (let d = -rw.len / 2 + 14; d < rw.len / 2 - 8; d += 30) {
      polys.push({ bias: 80, pts: [c(-1.8, d), c(1.8, d), c(1.8, d + 15), c(-1.8, d + 15)], fill: '#f7ead2' });
    }
    for (const end of [-rw.len / 2 + 5, rw.len / 2 - 13]) {
      for (let s = -3; s <= 3; s++) {
        polys.push({ bias: 80, pts: [c(s * 4.6 - 1.5, end), c(s * 4.6 + 1.5, end), c(s * 4.6 + 1.5, end + 8), c(s * 4.6 - 1.5, end + 8)], fill: '#ffffff' });
      }
    }
    for (let d = -rw.len / 2; d <= rw.len / 2; d += 26) {
      polys.push({ bias: 85, glow: c(-rw.width / 2 - 3, d), radius: 1.5, fill: 'rgba(255,209,102,0.95)' });
      polys.push({ bias: 85, glow: c(rw.width / 2 + 3, d), radius: 1.5, fill: 'rgba(255,209,102,0.95)' });
    }
  }
  for (const house of island.houses) {
    const y = island.top + 1;
    polys.push({ bias: 45, billboardBox: { x: house.x, y, z: house.z }, w: house.w, h: house.h, fill: house.hue, roof: '#9e3527' });
  }
  for (const tree of island.trees) {
    polys.push({ bias: 45, pine: { x: tree.x, y: island.top, z: tree.z }, h: tree.h, lean: tree.lean });
  }
  if (island.lighthouse) {
    const lx = island.x + island.r * 0.55, lz = island.z + island.r * 0.42;
    polys.push({ bias: 45, lighthouse: { x: lx, y: island.top, z: lz }, beamAngle: time * 0.55 + island.rockSeed });
  }
  return polys;
}
function ringPolygons(mission, ringIndex, time, startPoint, plane) {
  const polys = [];
  mission.rings.forEach((ring, i) => {
    if (i < ringIndex && Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z) < 190) return;
    const prev = i === 0 ? startPoint : mission.rings[i - 1];
    const normal = norm(sub(ring, prev));
    const u = norm(cross({ x: 0, y: 1, z: 0 }, normal));
    const v = cross(normal, u);
    const isNext = i === ringIndex, isDone = i < ringIndex;
    const pulse = isNext ? 1 + Math.sin(time * 4) * 0.045 : 1;
    const seg = 30, outer = [], inner = [];
    for (let s = 0; s < seg; s++) {
      const a = s / seg * Math.PI * 2;
      const dir = add(u, v, Math.tan(a));
      const point = (radius) => ({
        x: ring.x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * radius,
        y: ring.y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * radius,
        z: ring.z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * radius,
      });
      outer.push(point(ring.r * pulse)); inner.push(point(ring.r * 0.86 * pulse));
      void dir;
    }
    for (let s = 0; s < seg; s++) {
      const j = (s + 1) % seg;
      const lantern = s % 3 === 0;
      polys.push({
        pts: [outer[s], outer[j], inner[j], inner[s]],
        fill: isDone ? 'rgba(110,255,170,0.2)' : isNext ? (lantern ? '#ffe29a' : '#ffb347') : 'rgba(255,180,90,0.55)',
        glowStroke: isNext,
      });
    }
    if (isNext) {
      polys.push({ glow: { x: ring.x, y: ring.y + ring.r + 7, z: ring.z }, radius: 3.2, fill: 'rgba(255,225,150,0.95)' });
    }
  });
  return polys;
}
function drawProjected(ctx, camera, item) {
  if (item.pts) {
    const projected = item.pts.map((p) => projectPoint(camera, p));
    if (projected.some((p) => !p)) return;
    ctx.beginPath();
    projected.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.closePath();
    ctx.fillStyle = item.fill; ctx.fill();
    if (item.glowStroke) { ctx.strokeStyle = 'rgba(255,240,190,0.8)'; ctx.lineWidth = 1.6; ctx.stroke(); }
    return;
  }
  if (item.line) {
    const a = projectPoint(camera, item.line[0]), b = projectPoint(camera, item.line[1]);
    if (!a || !b) return;
    ctx.strokeStyle = item.stroke; ctx.lineWidth = Math.max(1, item.width * a.scale * 0.14);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    return;
  }
  if (item.disc || item.glow) {
    const p = projectPoint(camera, item.disc || item.glow);
    if (!p) return;
    const radius = Math.max(1.2, item.radius * p.scale);
    if (item.glow) {
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius * 3.4);
      g.addColorStop(0, item.fill); g.addColorStop(1, 'rgba(255,170,80,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, radius * 3.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = item.fill;
    ctx.beginPath(); ctx.arc(p.x, p.y, radius, 0, Math.PI * 2); ctx.fill();
    if (item.rim) { ctx.strokeStyle = item.rim; ctx.lineWidth = Math.max(1, radius * 0.16); ctx.stroke(); }
    return;
  }
  if (item.pine) {
    const base = projectPoint(camera, item.pine);
    const top = projectPoint(camera, { x: item.pine.x + item.lean * item.h, y: item.pine.y + item.h, z: item.pine.z });
    if (!base || !top) return;
    const w = Math.max(1.5, item.h * 0.34 * base.scale);
    ctx.strokeStyle = COLOURS.trunk; ctx.lineWidth = Math.max(1, w * 0.14);
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, base.y - (base.y - top.y) * 0.25); ctx.stroke();
    for (let tier = 0; tier < 3; tier++) {
      const ty = base.y - (base.y - top.y) * (0.18 + tier * 0.27);
      const tw = w * (1 - tier * 0.26);
      ctx.fillStyle = tier % 2 ? '#1a6b3c' : COLOURS.pine;
      ctx.beginPath();
      ctx.moveTo(base.x - tw, ty); ctx.lineTo(base.x + tw, ty);
      ctx.lineTo(top.x, ty - (base.y - top.y) * 0.42); ctx.closePath(); ctx.fill();
    }
    return;
  }
  if (item.billboardBox) {
    const base = projectPoint(camera, item.billboardBox);
    if (!base) return;
    const w = item.w * base.scale, h = item.h * base.scale;
    if (w < 2) return;
    ctx.fillStyle = item.fill; ctx.fillRect(base.x - w / 2, base.y - h, w, h);
    ctx.fillStyle = item.roof;
    ctx.beginPath(); ctx.moveTo(base.x - w * 0.62, base.y - h); ctx.lineTo(base.x + w * 0.62, base.y - h);
    ctx.lineTo(base.x, base.y - h - w * 0.42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,209,102,0.95)';
    ctx.fillRect(base.x - w * 0.28, base.y - h * 0.62, w * 0.18, h * 0.24);
    ctx.fillRect(base.x + w * 0.12, base.y - h * 0.62, w * 0.18, h * 0.24);
    return;
  }
  if (item.lighthouse) {
    const base = projectPoint(camera, item.lighthouse);
    if (!base) return;
    const h = 52 * base.scale, w = Math.max(2, 11 * base.scale);
    for (let band = 0; band < 5; band++) {
      const by = base.y - h * band / 5, bh = h / 5;
      const bw = w * (1 - band * 0.09);
      ctx.fillStyle = band % 2 ? '#f4e3c1' : '#c94f3d';
      ctx.fillRect(base.x - bw / 2, by - bh, bw, bh + 1);
    }
    const lampY = base.y - h - 4 * base.scale;
    const beamDir = Math.sin(item.beamAngle);
    const beam = ctx.createLinearGradient(base.x, lampY, base.x + beamDir * 340 * base.scale, lampY + 26 * base.scale);
    beam.addColorStop(0, 'rgba(255,240,180,0.5)'); beam.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(base.x, lampY);
    ctx.lineTo(base.x + beamDir * 340 * base.scale, lampY - 18 * base.scale);
    ctx.lineTo(base.x + beamDir * 340 * base.scale, lampY + 44 * base.scale);
    ctx.closePath(); ctx.fill();
    const glow = ctx.createRadialGradient(base.x, lampY, 0, base.x, lampY, 34 * base.scale);
    glow.addColorStop(0, 'rgba(255,245,200,1)'); glow.addColorStop(1, 'rgba(255,200,100,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(base.x, lampY, 34 * base.scale, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2c2c3e'; ctx.fillRect(base.x - w * 0.42, lampY - 9 * base.scale, w * 0.84, 7 * base.scale);
  }
}
function itemDepth(camera, item) {
  const p = item.pts
    ? item.pts.reduce((acc, q) => ({ x: acc.x + q.x / item.pts.length, y: acc.y + q.y / item.pts.length, z: acc.z + q.z / item.pts.length }), { x: 0, y: 0, z: 0 })
    : (item.line ? item.line[0] : (item.disc || item.glow || item.pine || item.billboardBox || item.lighthouse));
  if (!p) return 0;
  return dot(sub(p, camera.pos), camera.forward) - (item.bias || 0);
}
export function drawWorld(ctx, view) {
  const { plane, islands, lanterns, clouds, mission, ringIndex, cameraMode, time } = view;
  const camera = computeCamera(plane, cameraMode, time, view.sideOffset || 0);
  drawSkySeaSun(ctx, camera, mission.darkness, time);
  // Cloud bands behind everything solid.
  const sortedClouds = [...clouds].sort((a, b) =>
    Math.hypot(b.x - camera.pos.x, b.z - camera.pos.z) - Math.hypot(a.x - camera.pos.x, a.z - camera.pos.z));
  for (const cloud of sortedClouds) {
    const p = projectPoint(camera, cloud);
    if (!p || p.x < -500 || p.x > VIEW.width + 500) continue;
    const w = cloud.w * p.scale, h = w * 0.1;
    ctx.fillStyle = cloud.shade > 0.5 ? 'rgba(255,170,140,0.17)' : 'rgba(120,80,150,0.19)';
    for (let puff = 0; puff < 4; puff++) {
      ctx.beginPath();
      ctx.ellipse(p.x + (puff - 1.5) * w * 0.22, p.y + Math.sin(puff * 2.1) * h * 0.3, w * (0.3 - puff * 0.03), h, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const items = [];
  for (const island of islands) items.push(...islandPolygons(island, camera, time));
  items.push(...ringPolygons(mission, ringIndex, time, { x: 0, y: 40, z: 0 }, plane));
  for (const lantern of lanterns) {
    const bob = Math.sin(time * 0.9 + lantern.phase) * 3;
    items.push({ glow: { x: lantern.x, y: lantern.y + bob, z: lantern.z }, radius: lantern.size, fill: 'rgba(255,190,100,0.85)' });
  }
  // Aircraft shadow on the surface below.
  const groundY = view.groundHeight !== null && view.groundHeight !== undefined ? view.groundHeight : SEA_LEVEL;
  items.push({ shadow: { x: plane.x, y: groundY + 1.2, z: plane.z }, radius: 13 });
  if (cameraMode !== 'cockpit') items.push(...buildAircraftPolygons(plane, time));
  items.sort((a, b) => itemDepth(camera, b) - itemDepth(camera, a));
  for (const item of items) {
    if (item.shadow) {
      const p = projectPoint(camera, item.shadow);
      if (p) {
        ctx.fillStyle = 'rgba(10,10,40,0.35)';
        ctx.beginPath(); ctx.ellipse(p.x, p.y, item.radius * p.scale, item.radius * 0.32 * p.scale, 0, 0, Math.PI * 2); ctx.fill();
      }
      continue;
    }
    drawProjected(ctx, camera, item);
  }
  if (cameraMode === 'cockpit') drawCockpitFrame(ctx, plane, time);
  // Gentle vignette to seat the scene.
  const vignette = ctx.createRadialGradient(640, 360, 320, 640, 360, 820);
  vignette.addColorStop(0, 'rgba(0,0,0,0)'); vignette.addColorStop(1, 'rgba(8,6,30,0.42)');
  ctx.fillStyle = vignette; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  return camera;
}
function drawCockpitFrame(ctx, plane, time) {
  // Nose, spinning prop arc and canopy struts seen from the pilot seat.
  ctx.fillStyle = COLOURS.wing;
  ctx.beginPath(); ctx.ellipse(640, 742, 300, 150, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLOURS.hull;
  ctx.beginPath(); ctx.ellipse(640, 742, 210, 112, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,0.28)'; ctx.lineWidth = 20;
  ctx.beginPath(); ctx.arc(640, 585, 185, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  const a = plane.propAngle;
  ctx.strokeStyle = 'rgba(60,36,24,0.7)'; ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(640 + Math.cos(a) * 185, 585 + Math.sin(a) * 185);
  ctx.lineTo(640 - Math.cos(a) * 185, 585 - Math.sin(a) * 185);
  ctx.stroke();
  ctx.fillStyle = COLOURS.gold;
  ctx.beginPath(); ctx.arc(640, 585, 17, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#241a30'; ctx.lineWidth = 17;
  ctx.beginPath(); ctx.moveTo(70, 720); ctx.lineTo(300, 60); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(1210, 720); ctx.lineTo(980, 60); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(300, 60); ctx.quadraticCurveTo(640, -30, 980, 60); ctx.stroke();
  void time;
}
export { aircraftLocalToWorld };
