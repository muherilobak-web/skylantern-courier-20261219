// Skylantern Courier main loop: sorties, rings, landings, screens and scene presets.
import { VIEW, SEA_LEVEL, clamp } from './config.js';
import { createInput, readFlightControls, decayMouseInput } from './input-controls.js';
import { createAircraftState, resetAircraftForSortie, stepFlightPhysics, gradeLanding, applyImpactDamage } from './flight-physics.js';
import { buildArchipelago, buildLanternDrift, buildCloudBands, findGroundBelow } from './floating-islands.js';
import { MISSIONS, missionScore, starsForScore } from './missions-sorties.js';
import { drawWorld } from './renderer-3d.js';
import { drawHud, drawPanel, drawLabel } from './hud-instruments.js';
import { createAudioEngine } from './audio-engine.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width; canvas.height = VIEW.height;
const islands = buildArchipelago();
const lanterns = buildLanternDrift();
const clouds = buildCloudBands();
const audio = createAudioEngine();
const plane = createAircraftState();
const params = new URLSearchParams(window.location.search);
const sceneName = params.get('scene');

const game = {
  state: 'title', missionIndex: 0, ringIndex: 0, score: 0, elapsed: 0,
  message: '', messageUntil: 0, cameraMode: 'chase', result: null,
  crashCause: '', buttons: [], demoFrozen: false, stallBeepAt: 0,
  unlocked: loadUnlocked(),
};
function loadUnlocked() {
  try { return clamp(parseInt(window.localStorage.getItem('skylantern-unlocked') || '1', 10) || 1, 1, MISSIONS.length); }
  catch { return 1; }
}
function saveUnlocked() {
  try { window.localStorage.setItem('skylantern-unlocked', String(game.unlocked)); } catch { /* storage optional */ }
}
const mission = () => MISSIONS[game.missionIndex];
const destination = () => islands[mission().destination];
function say(text, seconds = 3.2) { game.message = text; game.messageUntil = performance.now() / 1000 + seconds; }

function startSortie(index) {
  game.missionIndex = clamp(index, 0, MISSIONS.length - 1);
  game.ringIndex = 0; game.score = 0; game.elapsed = 0; game.result = null; game.crashCause = '';
  game.cameraMode = 'chase';
  resetAircraftForSortie(plane, mission());
  game.state = 'flying';
  say(plane.onGround ? 'Throttle up (W), rotate at 55 kt, follow the gold rings' : mission().briefing, 4.5);
  audio.ensureStarted();
}
function finishSortie(landingQuality, landingReasons) {
  const breakdown = missionScore({
    ringsHit: game.ringIndex, ringsTotal: mission().rings.length,
    timeLeft: mission().parTime - game.elapsed, fuelLeft: plane.fuel,
    hull: plane.hull, landingQuality, fragile: mission().fragile,
  });
  game.result = { breakdown, landingQuality, landingReasons,
    stars: starsForScore(breakdown.total, game.ringIndex, mission().rings.length) };
  game.score = breakdown.total;
  game.state = 'result';
  game.unlocked = Math.max(game.unlocked, Math.min(MISSIONS.length, game.missionIndex + 2));
  saveUnlocked();
  audio.fanfare();
}
function crashSortie(cause) {
  game.crashCause = cause;
  game.state = 'crashed';
  audio.crash();
}
function currentTarget() {
  if (game.ringIndex < mission().rings.length) return mission().rings[game.ringIndex];
  const dest = destination();
  return { x: dest.runway.x, y: dest.top + 6, z: dest.runway.z };
}
function checkRingPassage() {
  const ring = mission().rings[game.ringIndex];
  if (!ring) return;
  const dist = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
  if (dist < ring.r * 0.94) {
    game.ringIndex++;
    game.score += 400;
    audio.ringChime();
    if (game.ringIndex >= mission().rings.length) say(`All rings lit — land at ${destination().name}`, 4);
    else say(`Ring ${game.ringIndex} of ${mission().rings.length} lit  +400`);
  }
}
function handleGroundContact(ground, controls) {
  const surfaceY = ground ? ground.height + 2.2 : SEA_LEVEL + 2;
  if (plane.onGround) {
    plane.y = surfaceY;
    if (plane.speed > 27 && controls.pitch > 0.15) {
      plane.onGround = false; plane.y += 1.5;
      say('Airborne — gear up (G) when clear');
    }
    if (plane.throttle < 0.05) plane.speed = Math.max(0, plane.speed - 9 * 0.016);
    return;
  }
  if (plane.y > surfaceY) return;
  if (!ground) { crashSortie('You ditched in the dusk sea. The lanterns went out with a hiss.'); return; }
  const island = ground.island;
  const runway = island.runway;
  const onRunway = runway && Math.abs(plane.x - runway.x) < runway.width * 0.72
    && Math.abs(plane.z - runway.z) < runway.len / 2 + 16;
  const grade = gradeLanding(plane, onRunway ? runway : null);
  const brutal = plane.verticalSpeed < -11 || plane.speed > 50 || (!plane.gearDown && plane.speed > 30);
  if (brutal) {
    crashSortie(onRunway ? 'You arrived far too fast and folded the gear.' : `You flew into ${island.name}.`);
    return;
  }
  plane.y = surfaceY; plane.onGround = true; plane.pitch = 0; plane.roll = 0;
  const damage = onRunway ? Math.max(0, 55 - grade.quality) * 0.35 : 16;
  audio.thud(damage > 8);
  if (damage > 0 && applyImpactDamage(plane, damage)) { crashSortie('The hull gave out on touchdown.'); return; }
  const isDestination = island === destination();
  if (onRunway && isDestination && game.ringIndex >= mission().rings.length && plane.speed < 40) {
    finishSortie(grade.quality, grade.reasons);
    return;
  }
  if (onRunway) {
    plane.fuel = Math.min(100, plane.fuel + 45);
    plane.hull = Math.min(100, plane.hull + 18);
    say(isDestination && game.ringIndex < mission().rings.length
      ? 'Rings still unlit — refuelled, take off and finish the route'
      : `Touched down at ${island.name}: refuelled and patched`, 4);
  } else {
    say(`Rough field landing on ${island.name} — hull ${Math.round(plane.hull)}%`, 4);
  }
}
function updateFlight(dt, time) {
  const controls = readFlightControls(input);
  decayMouseInput(input, dt);
  game.elapsed += dt;
  stepFlightPhysics(plane, controls, mission(), dt, time);
  checkRingPassage();
  const ground = findGroundBelow(islands, plane.x, plane.z);
  if (ground && !plane.onGround && plane.y < ground.height - 7) {
    crashSortie(`You clipped the cliffs of ${ground.island.name}.`);
    return;
  }
  handleGroundContact(ground, controls);
  if (plane.stalled && time > game.stallBeepAt) { audio.stallAlarm(); game.stallBeepAt = time + 0.65; }
  audio.update(plane, true);
}
const input = createInput(canvas, (action, event) => {
  audio.ensureStarted();
  if (action === 'pointer' && event) handlePointer(event);
  if (action === 'flaps' && game.state === 'flying') { plane.flaps = !plane.flaps; say(`Flaps ${plane.flaps ? 'out — slower, draggier' : 'in'}`); }
  if (action === 'gear' && game.state === 'flying') { plane.gearDown = !plane.gearDown; say(`Gear ${plane.gearDown ? 'down' : 'up'}`); }
  if (action === 'camera') {
    game.cameraMode = game.cameraMode === 'chase' ? 'cockpit' : game.cameraMode === 'cockpit' ? 'tower' : 'chase';
    say(`Camera: ${game.cameraMode}`);
  }
  if (action === 'pause') {
    if (game.state === 'flying') game.state = 'paused';
    else if (game.state === 'paused') game.state = 'flying';
  }
  if (action === 'restart' && game.state !== 'title') startSortie(game.missionIndex);
  if (action === 'mute') say(audio.toggleMute() ? 'Sound muted' : 'Sound on');
  if (action === 'confirm') {
    if (game.state === 'title') startSortie(game.missionIndex);
    else if (game.state === 'result') startSortie(Math.min(MISSIONS.length - 1, game.missionIndex + 1));
    else if (game.state === 'crashed') startSortie(game.missionIndex);
  }
});
function handlePointer(event) {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width * VIEW.width;
  const y = (event.clientY - rect.top) / rect.height * VIEW.height;
  for (const button of game.buttons) {
    if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
      button.onClick();
      return;
    }
  }
}
function addButton(x, y, w, h, text, onClick, primary = false) {
  game.buttons.push({ x, y, w, h, onClick });
  ctx.fillStyle = primary ? '#c94f3d' : 'rgba(20,26,58,0.88)';
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
  drawLabel(ctx, text, x + w / 2, y + h / 2 + 1, primary ? 21 : 16, '#ffffff');
}
function wrapText(text, x, y, maxWidth, lineHeight, size, colour, align = 'left') {
  ctx.font = `600 ${size}px Verdana, Geneva, sans-serif`;
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxWidth && line) {
      drawLabel(ctx, line, x, yy, size, colour, align); yy += lineHeight; line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) drawLabel(ctx, line, x, yy, size, colour, align);
  return yy;
}
function drawTitleScreen() {
  ctx.fillStyle = 'rgba(10,10,38,0.34)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawPanel(ctx, 44, 40, 620, 640, 20);
  drawLabel(ctx, 'SKYLANTERN', 76, 104, 58, '#ffd166', 'left', '800');
  drawLabel(ctx, 'COURIER', 76, 162, 58, '#ffffff', 'left', '800');
  drawLabel(ctx, 'Deliver lit lanterns between floating islands at dusk.', 76, 204, 17, '#9be7ff', 'left');
  drawLabel(ctx, 'CHOOSE A SORTIE', 76, 244, 14, '#ffd166', 'left');
  MISSIONS.forEach((m, i) => {
    const y = 266 + i * 62;
    const selected = i === game.missionIndex;
    const locked = i >= game.unlocked && !sceneName;
    ctx.fillStyle = selected ? 'rgba(201,79,61,0.92)' : 'rgba(255,255,255,0.09)';
    ctx.strokeStyle = selected ? '#ffd166' : 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(70, y, 568, 52, 11); ctx.fill(); ctx.stroke();
    drawLabel(ctx, locked ? `${m.name}  ·  locked` : m.name, 90, y + 26, 18, locked ? '#8b93b8' : '#ffffff', 'left');
    drawLabel(ctx, `${m.rings.length} rings`, 618, y + 26, 15, '#ffe29a', 'right');
    if (!locked) game.buttons.push({ x: 70, y, w: 568, h: 52, onClick: () => { game.missionIndex = i; } });
  });
  wrapText(mission().briefing, 76, 536, 560, 23, 16, '#ffffff');
  addButton(76, 584, 250, 58, '✈  FLY', () => startSortie(game.missionIndex), true);
  drawLabel(ctx, 'W/S throttle · A/D bank · ↑/↓ pitch', 356, 596, 15, '#9be7ff', 'left');
  drawLabel(ctx, 'F flaps · G gear · C camera · Space brake', 356, 622, 15, '#9be7ff', 'left');
  drawLabel(ctx, 'Drag mouse to steer · P pause · R restart · M mute', 76, 662, 14, 'rgba(255,255,255,0.75)', 'left');
}
function drawResultScreen() {
  ctx.fillStyle = 'rgba(10,10,38,0.45)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawPanel(ctx, 340, 92, 600, 536, 20);
  drawLabel(ctx, 'DELIVERY COMPLETE', 640, 142, 34, '#ffd166');
  drawLabel(ctx, `${mission().name} · cargo: ${mission().cargo}`, 640, 182, 16, '#9be7ff');
  const stars = '★'.repeat(game.result.stars) + '☆'.repeat(3 - game.result.stars);
  drawLabel(ctx, stars, 640, 232, 54, '#ffd166');
  const b = game.result.breakdown;
  const rows = [
    [`Rings lit ${game.ringIndex}/${mission().rings.length}`, b.ringPoints],
    ['Time bonus', b.timePoints], ['Fuel remaining', b.fuelPoints],
    ['Hull intact', b.hullPoints],
    [`Landing quality ${game.result.landingQuality}%`, b.landingPoints],
    ['Perfect route', b.perfect],
  ];
  rows.forEach(([name, points], i) => {
    drawLabel(ctx, name, 420, 292 + i * 36, 17, '#ffffff', 'left');
    drawLabel(ctx, String(points), 860, 292 + i * 36, 17, '#ffe29a', 'right');
  });
  if (game.result.landingReasons.length) {
    drawLabel(ctx, `Landing notes: ${game.result.landingReasons.join(', ')}`, 640, 512, 14, '#ffb347');
  }
  drawLabel(ctx, `TOTAL  ${b.total}`, 640, 548, 28, '#ffffff');
  addButton(400, 576, 220, 52, 'FLY AGAIN', () => startSortie(game.missionIndex));
  addButton(660, 576, 220, 52, game.missionIndex < MISSIONS.length - 1 ? 'NEXT SORTIE' : 'MENU',
    () => game.missionIndex < MISSIONS.length - 1 ? startSortie(game.missionIndex + 1) : (game.state = 'title'), true);
}
function drawCrashedScreen() {
  ctx.fillStyle = 'rgba(40,8,20,0.5)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawPanel(ctx, 340, 180, 600, 360, 20);
  drawLabel(ctx, 'SORTIE LOST', 640, 240, 40, '#ff8a7a');
  wrapText(game.crashCause, 640, 300, 500, 27, 19, '#ffffff', 'center');
  drawLabel(ctx, `Rings lit ${game.ringIndex}/${mission().rings.length} · score ${game.score}`, 640, 392, 17, '#9be7ff');
  addButton(400, 440, 220, 54, 'TRY AGAIN', () => startSortie(game.missionIndex), true);
  addButton(660, 440, 220, 54, 'MENU', () => { game.state = 'title'; });
}
function drawPausedScreen() {
  ctx.fillStyle = 'rgba(10,10,38,0.5)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawPanel(ctx, 440, 220, 400, 280, 18);
  drawLabel(ctx, 'PAUSED', 640, 278, 38, '#ffd166');
  drawLabel(ctx, mission().briefing, 640, 326, 14, '#9be7ff');
  addButton(520, 362, 240, 52, 'RESUME', () => { game.state = 'flying'; }, true);
  addButton(520, 428, 240, 52, 'RESTART', () => startSortie(game.missionIndex));
}
function applyScenePreset(name) {
  game.demoFrozen = true;
  const preset = (missionIndex, state, values, ringIndex, score, elapsed, message) => {
    game.missionIndex = missionIndex; game.state = state;
    resetAircraftForSortie(plane, mission());
    Object.assign(plane, values);
    game.ringIndex = ringIndex; game.score = score; game.elapsed = elapsed;
    game.message = message; game.messageUntil = Infinity;
  };
  if (name === 'cover') {
    preset(0, 'flying', { x: 40, y: 88, z: 440, yaw: 0.79, pitch: 0.05, roll: -0.17, speed: 44,
      throttle: 0.68, fuel: 82, hull: 96, gearDown: false, onGround: false, propAngle: 0.7, verticalSpeed: 2.4 },
      1, 400, 64, 'Ring 1 of 5 lit  +400');
    game.cameraMode = 'chase';
  } else if (name === 'cockpit') {
    preset(1, 'flying', { x: -185, y: 84, z: 430, yaw: -0.44, pitch: 0.02, roll: 0.2, speed: 47,
      throttle: 0.74, fuel: 71, hull: 92, gearDown: false, onGround: false, propAngle: 2.1, verticalSpeed: 1.1 },
      1, 400, 92, 'Crosswind — crab into the gate');
    game.cameraMode = 'cockpit';
  } else if (name === 'landing') {
    preset(0, 'flying', { x: 482, y: 62, z: 880, yaw: Math.PI - 0.03, pitch: -0.07, roll: 0.05, speed: 27,
      throttle: 0.3, fuel: 44, hull: 94, gearDown: true, flaps: true, onGround: false, propAngle: 1.3, verticalSpeed: -2.6 },
      5, 2000, 138, 'Final approach — Larkspur, gear down');
    game.cameraMode = 'chase';
  } else if (name === 'title') {
    preset(0, 'title', { x: -64, y: 78, z: 150, yaw: 0.17, pitch: 0.04, roll: -0.24, speed: 43,
      throttle: 0.66, fuel: 88, hull: 100, gearDown: false, onGround: false, propAngle: 0.4 },
      0, 0, 0, '');
    game.cameraMode = 'chase';
  }
}
if (sceneName) applyScenePreset(sceneName);
else { resetAircraftForSortie(plane, mission()); plane.y = 86; plane.z = 70; plane.x = -58; plane.yaw = 0.16; plane.speed = 44; plane.onGround = false; plane.gearDown = false; }

let lastTime = performance.now() / 1000;
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = clamp(now - lastTime, 0, 0.05);
  lastTime = now;
  const time = game.demoFrozen ? 12.35 : now;
  if (game.state === 'flying' && !game.demoFrozen) updateFlight(dt, now);
  if (game.state === 'title' && !game.demoFrozen) {
    plane.yaw += dt * 0.05; plane.propAngle += dt * 30;
    plane.x += Math.sin(plane.yaw) * 18 * dt; plane.z += Math.cos(plane.yaw) * 18 * dt;
    if (Math.hypot(plane.x, plane.z) > 900) { plane.x = -58; plane.z = 70; plane.yaw = 0.16; }
  }
  game.buttons = [];
  const ground = findGroundBelow(islands, plane.x, plane.z);
  drawWorld(ctx, {
    plane, islands, lanterns, clouds, mission: mission(), ringIndex: game.ringIndex,
    cameraMode: game.cameraMode, time, groundHeight: ground ? ground.height : null,
    sideOffset: game.state === 'title' ? -13 : 0,
  });
  if (game.state === 'title') drawTitleScreen();
  else {
    drawHud(ctx, {
      plane, mission: mission(), ringIndex: game.ringIndex, score: game.score,
      elapsed: game.elapsed, message: now < game.messageUntil ? game.message : '',
      cameraMode: game.cameraMode, time, islands, target: currentTarget(),
      destinationName: destination().name,
    });
    if (game.state === 'paused') drawPausedScreen();
    if (game.state === 'result') drawResultScreen();
    if (game.state === 'crashed') drawCrashedScreen();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
