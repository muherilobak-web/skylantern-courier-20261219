// Flight model: lift, stall, banked turns, drag, wind, fuel burn and damage.
import { PLANE, SEA_LEVEL, clamp, wrapAngle } from './config.js';

export function createAircraftState() {
  return {
    x: 0, y: 2, z: -120, yaw: 0, pitch: 0, roll: 0,
    speed: 0, verticalSpeed: 0, throttle: 0,
    fuel: 100, hull: 100, flaps: false, gearDown: true,
    stalled: false, onGround: true, engineOn: true, propAngle: 0,
  };
}
export function resetAircraftForSortie(plane, mission) {
  Object.assign(plane, createAircraftState());
  plane.fuel = mission.fuel;
  if (mission.airStart) {
    plane.x = mission.airStart.x; plane.y = mission.airStart.y; plane.z = mission.airStart.z;
    plane.yaw = mission.airStart.yaw; plane.speed = 40; plane.throttle = 0.62;
    plane.onGround = false; plane.gearDown = false;
  }
  return plane;
}
export function stepFlightPhysics(plane, controls, mission, dt, time) {
  if (controls.throttleUp) plane.throttle = clamp(plane.throttle + dt * 0.55, 0, 1);
  if (controls.throttleDown) plane.throttle = clamp(plane.throttle - dt * 0.7, 0, 1);
  plane.engineOn = plane.fuel > 0;
  if (plane.engineOn) plane.fuel = Math.max(0, plane.fuel - plane.throttle * dt * mission.fuelBurn);
  plane.propAngle += dt * (4 + plane.throttle * 46) * (plane.engineOn ? 1 : 0.12);

  const authority = clamp(plane.speed / 30, 0.25, 1);
  const targetRoll = controls.bank * PLANE.maxBank;
  plane.roll += (targetRoll - plane.roll) * Math.min(1, dt * 3.4);
  plane.yaw = wrapAngle(plane.yaw + Math.sin(plane.roll) * PLANE.turnRate * authority * dt * (plane.onGround ? 0.25 : 1));

  const stallSpeed = PLANE.stallSpeed - (plane.flaps ? 4 : 0);
  plane.stalled = !plane.onGround && plane.speed < stallSpeed;
  let targetPitch = controls.pitch * PLANE.maxPitch * authority;
  if (plane.stalled) targetPitch = -0.42;
  if (plane.onGround) targetPitch = plane.speed > 24 ? controls.pitch * 0.24 : 0;
  plane.pitch += (targetPitch - plane.pitch) * Math.min(1, dt * 2.6);

  const thrust = plane.engineOn ? plane.throttle * PLANE.enginePower : 0;
  const drag = PLANE.drag * plane.speed * plane.speed
    + Math.abs(Math.sin(plane.roll)) * 2.1
    + (plane.flaps ? 1.15 : 0) + (plane.gearDown ? 0.75 : 0)
    + (controls.airBrake ? 5.2 : 0);
  const gravityAlongPath = -Math.sin(plane.pitch) * PLANE.gravity;
  plane.speed = clamp(plane.speed + (thrust - drag + gravityAlongPath) * dt, 0, PLANE.maxSpeed);

  const liftSink = plane.stalled ? -7.5 : 0;
  const climb = Math.sin(plane.pitch) * plane.speed * clamp(plane.speed / 26, 0, 1);
  plane.verticalSpeed = plane.onGround ? 0 : climb + liftSink;
  const forward = Math.cos(plane.pitch) * plane.speed;
  const turbulence = Math.sin(time * 2.7 + plane.x * 0.01) * mission.turbulence;
  plane.x += (Math.sin(plane.yaw) * forward + mission.wind.x + turbulence) * dt;
  plane.z += (Math.cos(plane.yaw) * forward + mission.wind.z) * dt;
  if (!plane.onGround) plane.y += plane.verticalSpeed * dt;
  if (plane.y < SEA_LEVEL + 1) plane.y = SEA_LEVEL + 1;
  return plane;
}
export function gradeLanding(plane, runway) {
  const reasons = [];
  let quality = 100;
  if (!plane.gearDown) { quality -= 45; reasons.push('gear was up'); }
  if (plane.speed > 34) { quality -= (plane.speed - 34) * 2.4; reasons.push('too fast'); }
  if (plane.verticalSpeed < -4.5) { quality -= (-plane.verticalSpeed - 4.5) * 9; reasons.push('hard arrival'); }
  if (Math.abs(plane.roll) > 0.28) { quality -= 22; reasons.push('wing low'); }
  if (runway && Math.abs(plane.x - runway.x) > runway.width * 0.42) { quality -= 26; reasons.push('off centreline'); }
  return { quality: Math.round(clamp(quality, 0, 100)), reasons };
}
export function applyImpactDamage(plane, severity) {
  plane.hull = clamp(plane.hull - severity, 0, 100);
  return plane.hull <= 0;
}
