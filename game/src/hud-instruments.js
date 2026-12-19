// Lit cockpit instruments: compass tape, dials, horizon, gauges, minimap, warnings.
import { COLOURS, clamp, headingDegrees, compassName, wrapAngle } from './config.js';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = COLOURS.panel;
  ctx.strokeStyle = COLOURS.panelEdge; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}
function label(ctx, text, x, y, size = 13, colour = '#ffd166', align = 'center', weight = '700') {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px Verdana, Geneva, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}
function drawDial(ctx, cx, cy, radius, value, min, max, title, unit, colour) {
  ctx.fillStyle = '#0d1230';
  ctx.strokeStyle = 'rgba(255,209,102,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    const inner = radius * (i % 5 === 0 ? 0.74 : 0.84);
    ctx.strokeStyle = i >= 9 ? '#ff6b5e' : '#ffe9b8'; ctx.lineWidth = i % 5 === 0 ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * radius * 0.94, cy + Math.sin(a) * radius * 0.94);
    ctx.stroke();
  }
  const t = clamp((value - min) / (max - min), 0, 1);
  const a = Math.PI * 0.75 + t * Math.PI * 1.5;
  ctx.strokeStyle = colour; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * radius * 0.82, cy + Math.sin(a) * radius * 0.82); ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
  label(ctx, title, cx, cy + radius * 0.48, 11, '#9be7ff');
  label(ctx, `${Math.round(value)} ${unit}`, cx, cy + radius + 13, 15, '#ffffff');
}
function drawArtificialHorizon(ctx, cx, cy, radius, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * radius * 1.15;
  ctx.fillStyle = '#3a6ea8'; ctx.fillRect(-radius * 1.6, -radius * 1.6 + pitchPx, radius * 3.2, radius * 1.6);
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(-radius * 1.6, pitchPx, radius * 3.2, radius * 1.6);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-radius * 1.6, pitchPx); ctx.lineTo(radius * 1.6, pitchPx); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6;
  for (const off of [-0.45, 0.45]) {
    ctx.beginPath(); ctx.moveTo(-radius * 0.34, pitchPx + off * radius);
    ctx.lineTo(radius * 0.34, pitchPx + off * radius); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,209,102,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - radius * 0.62, cy); ctx.lineTo(cx - radius * 0.18, cy);
  ctx.lineTo(cx, cy + radius * 0.14); ctx.lineTo(cx + radius * 0.18, cy);
  ctx.lineTo(cx + radius * 0.62, cy); ctx.stroke();
  label(ctx, 'HORIZON', cx, cy + radius + 13, 11, '#9be7ff');
}
function drawBar(ctx, x, y, w, title, fraction, colour, valueText) {
  label(ctx, title, x, y, 12, '#9be7ff', 'left');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x + 86, y - 8, w, 16, 8); ctx.fill();
  ctx.fillStyle = colour;
  if (fraction > 0.01) { ctx.beginPath(); ctx.roundRect(x + 86, y - 8, w * clamp(fraction, 0, 1), 16, 8); ctx.fill(); }
  label(ctx, valueText, x + 94 + w, y, 14, '#ffffff', 'left');
}
function drawCompassTape(ctx, plane) {
  const deg = headingDegrees(plane.yaw);
  panel(ctx, 440, 14, 400, 52, 12);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(448, 18, 384, 44, 9); ctx.clip();
  for (let d = Math.floor((deg - 60) / 5) * 5; d <= deg + 60; d += 5) {
    const wrapped = ((d % 360) + 360) % 360;
    const x = 640 + (d - deg) * 3.1;
    ctx.strokeStyle = wrapped % 45 === 0 ? '#ffd166' : 'rgba(255,255,255,0.55)';
    ctx.lineWidth = wrapped % 45 === 0 ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(x, 22); ctx.lineTo(x, wrapped % 45 === 0 ? 36 : 31); ctx.stroke();
    if (wrapped % 45 === 0) label(ctx, compassName(wrapped), x, 49, 14, '#ffffff');
    else if (wrapped % 30 === 0) label(ctx, String(wrapped / 10).padStart(2, '0'), x, 49, 11, '#9be7ff');
  }
  ctx.restore();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.moveTo(640, 66); ctx.lineTo(631, 52); ctx.lineTo(649, 52); ctx.closePath(); ctx.fill();
  label(ctx, `HDG ${String(deg).padStart(3, '0')}°`, 640, 84, 17, '#ffffff');
}
function drawMinimap(ctx, view) {
  const { plane, islands, target } = view;
  const x = 1046, y = 470, w = 214, h = 196;
  panel(ctx, x, y, w, h);
  label(ctx, 'CHART · TARGET', x + w / 2, y + 17, 12, '#9be7ff');
  const mapX = (wx) => x + 14 + (wx + 1300) / 2900 * (w - 28);
  const mapY = (wz) => y + h - 16 - (wz + 500) / 3300 * (h - 52);
  for (const island of islands) {
    ctx.fillStyle = island.runway ? '#2f9e6e' : 'rgba(47,158,110,0.55)';
    ctx.beginPath();
    ctx.ellipse(mapX(island.x), mapY(island.z), Math.max(4, island.r / 2900 * (w - 28)), Math.max(3, island.r / 3300 * (h - 52)), 0, 0, Math.PI * 2);
    ctx.fill();
    if (island.runway) { ctx.fillStyle = '#f7ead2'; ctx.fillRect(mapX(island.x) - 1.2, mapY(island.z) - 6, 2.4, 12); }
  }
  if (target) {
    const pulse = 5 + Math.sin(view.time * 5) * 1.6;
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(mapX(target.x), mapY(target.z), pulse + 3, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(mapX(target.x), mapY(target.z), 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save();
  ctx.translate(mapX(plane.x), mapY(plane.z)); ctx.rotate(plane.yaw);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
  if (target) {
    const bearing = Math.atan2(target.x - plane.x, target.z - plane.z);
    const relative = wrapAngle(bearing - plane.yaw);
    const dist = Math.round(Math.hypot(target.x - plane.x, target.z - plane.z));
    ctx.save();
    ctx.translate(x + 30, y + 42); ctx.rotate(relative);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(7, 8); ctx.lineTo(0, 3); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
    label(ctx, `${dist} m`, x + 66, y + 42, 14, '#ffffff', 'left');
  }
}
export function drawHud(ctx, view) {
  const { plane, mission, ringIndex, score, elapsed, message, cameraMode, time } = view;
  const altitudeFt = Math.max(0, Math.round((plane.y + 64) * 11));
  const speedKt = Math.round(plane.speed * 1.94);
  drawCompassTape(ctx, plane);
  // Mission card, top left.
  panel(ctx, 18, 14, 352, 96);
  label(ctx, 'SKYLANTERN COURIER', 34, 34, 13, '#ffd166', 'left');
  label(ctx, mission.name.toUpperCase(), 34, 58, 19, '#ffffff', 'left');
  const objective = ringIndex < mission.rings.length
    ? `Ring ${ringIndex + 1} of ${mission.rings.length} · then land`
    : `Land at ${view.destinationName}`;
  label(ctx, objective, 34, 84, 15, '#9be7ff', 'left');
  // Score and timer, top right.
  panel(ctx, 1010, 14, 252, 76);
  label(ctx, `SCORE ${score}`, 1136, 38, 20, '#ffffff');
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(Math.floor(elapsed % 60)).padStart(2, '0');
  label(ctx, `TIME ${mm}:${ss} · PAR ${Math.floor(mission.parTime / 60)}:${String(mission.parTime % 60).padStart(2, '0')}`, 1136, 66, 14, '#9be7ff');
  // Instrument cluster, bottom left.
  panel(ctx, 18, 512, 430, 190);
  drawDial(ctx, 92, 592, 52, speedKt, 0, 140, 'AIRSPEED', 'KT', '#7df9ff');
  drawArtificialHorizon(ctx, 232, 592, 52, plane);
  drawDial(ctx, 372, 592, 52, altitudeFt, 0, 3200, 'ALTITUDE', 'FT', '#ffb347');
  // Engine and airframe bars, bottom centre.
  panel(ctx, 466, 552, 430, 150);
  drawBar(ctx, 486, 582, 220, 'THROTTLE', plane.throttle, '#ffd166', `${Math.round(plane.throttle * 100)}%`);
  drawBar(ctx, 486, 614, 220, 'FUEL', plane.fuel / 100, plane.fuel < 22 ? '#ff6b5e' : '#7df9ff', `${Math.round(plane.fuel)}%`);
  drawBar(ctx, 486, 646, 220, 'HULL', plane.hull / 100, plane.hull < 35 ? '#ff6b5e' : '#6effa8', `${Math.round(plane.hull)}%`);
  const vsi = Math.round(plane.verticalSpeed * 118);
  label(ctx, `V/S ${vsi >= 0 ? '+' : ''}${vsi} fpm`, 486, 680, 14, '#ffffff', 'left');
  label(ctx, `GEAR ${plane.gearDown ? 'DOWN' : 'UP'} · FLAPS ${plane.flaps ? 'OUT' : 'IN'} · ${cameraMode.toUpperCase()}`, 884, 680, 13, '#9be7ff', 'right');
  drawMinimap(ctx, view);
  // Wind indicator.
  const windSpeed = Math.hypot(mission.wind.x, mission.wind.z);
  if (windSpeed > 0.4) {
    panel(ctx, 18, 126, 190, 44, 10);
    label(ctx, `WIND ${Math.round(windSpeed * 3.2)} KT ${mission.wind.x < 0 ? '◀' : '▶'}`, 113, 148, 15, '#ffffff');
  }
  if (message) {
    ctx.font = '700 24px Verdana, Geneva, sans-serif';
    const w = ctx.measureText(message).width + 44;
    panel(ctx, 640 - w / 2, 108, w, 46, 12);
    label(ctx, message, 640, 131, 24, '#ffe29a');
  }
  // Warnings that must read at a glance.
  const warnings = [];
  if (plane.stalled) warnings.push(['STALL — NOSE DOWN, ADD POWER', '#ff6b5e']);
  if (plane.fuel <= 0) warnings.push(['ENGINE OUT — GLIDE TO A STRIP', '#ff6b5e']);
  else if (plane.fuel < 18) warnings.push(['LOW FUEL', '#ffb347']);
  if (!plane.gearDown && plane.y < 46 && plane.verticalSpeed < -1) warnings.push(['GEAR UP', '#ffb347']);
  warnings.forEach(([text, colour], i) => {
    if (Math.sin(time * 7) > -0.35 || i > 0) {
      panel(ctx, 470, 168 + i * 44, 340, 38, 10);
      label(ctx, text, 640, 187 + i * 44, 17, colour);
    }
  });
}
export { panel as drawPanel, label as drawLabel };
