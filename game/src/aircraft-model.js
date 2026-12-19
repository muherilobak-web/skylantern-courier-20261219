// The courier biplane built from shaded polygons: fuselage, wings, prop, lanterns.
import { COLOURS } from './config.js';

export function aircraftLocalToWorld(plane, p) {
  // Local axes: x = right wing, y = up, z = nose. Apply roll, then pitch, then yaw.
  const S = 1.28;
  const cr = Math.cos(plane.roll), sr = Math.sin(plane.roll);
  let x = (p.x * cr - p.y * sr) * S;
  let y = (p.x * sr + p.y * cr) * S;
  let z = p.z * S;
  const cp = Math.cos(plane.pitch), sp = Math.sin(plane.pitch);
  const y2 = y * cp + z * sp;
  const z2 = -y * sp + z * cp;
  y = y2; z = z2;
  const cy = Math.cos(plane.yaw), sy = Math.sin(plane.yaw);
  return {
    x: plane.x + x * cy + z * sy,
    y: plane.y + y,
    z: plane.z - x * sy + z * cy,
  };
}
function quad(plane, a, b, c, d, fill) {
  return { pts: [a, b, c, d].map((p) => aircraftLocalToWorld(plane, p)), fill };
}
function tri(plane, a, b, c, fill) {
  return { pts: [a, b, c].map((p) => aircraftLocalToWorld(plane, p)), fill };
}
const V = (x, y, z) => ({ x, y, z });

export function buildAircraftPolygons(plane, time) {
  const polys = [];
  // Fuselage: tapered sections from nose (z=7) to tail (z=-8), four-sided with a lit top.
  const sections = [
    { z: 7.2, w: 0.9, h: 1.0, y: 0 }, { z: 4.5, w: 1.55, h: 1.7, y: 0.15 },
    { z: 0.5, w: 1.7, h: 1.85, y: 0.3 }, { z: -3.5, w: 1.15, h: 1.3, y: 0.55 },
    { z: -8, w: 0.35, h: 0.55, y: 0.95 },
  ];
  for (let i = 0; i < sections.length - 1; i++) {
    const a = sections[i], b = sections[i + 1];
    polys.push(quad(plane, V(-a.w, a.y + a.h, a.z), V(a.w, a.y + a.h, a.z), V(b.w, b.y + b.h, b.z), V(-b.w, b.y + b.h, b.z), COLOURS.hull));
    polys.push(quad(plane, V(a.w, a.y + a.h, a.z), V(a.w, a.y - a.h * 0.7, a.z), V(b.w, b.y - b.h * 0.7, b.z), V(b.w, b.y + b.h, b.z), COLOURS.hullShade));
    polys.push(quad(plane, V(-a.w, a.y - a.h * 0.7, a.z), V(-a.w, a.y + a.h, a.z), V(-b.w, b.y + b.h, b.z), V(-b.w, b.y - b.h * 0.7, b.z), '#b97f45'));
    polys.push(quad(plane, V(-a.w, a.y - a.h * 0.7, a.z), V(a.w, a.y - a.h * 0.7, a.z), V(b.w, b.y - b.h * 0.7, b.z), V(-b.w, b.y - b.h * 0.7, b.z), '#8a5a33'));
  }
  // Red nose cowling ring.
  polys.push(quad(plane, V(-1.0, 1.05, 7.3), V(1.0, 1.05, 7.3), V(1.0, -0.8, 7.3), V(-1.0, -0.8, 7.3), COLOURS.wing));
  // Glass canopy with a bright sky glint.
  polys.push(quad(plane, V(-1.05, 2.0, 2.6), V(1.05, 2.0, 2.6), V(0.8, 3.15, 0.4), V(-0.8, 3.15, 0.4), COLOURS.glass));
  polys.push(quad(plane, V(1.05, 2.0, 2.6), V(1.15, 2.0, -0.6), V(0.8, 3.15, 0.4), V(0.8, 3.15, 0.4), '#5fb8d9'));
  polys.push(quad(plane, V(-1.15, 2.0, -0.6), V(-1.05, 2.0, 2.6), V(-0.8, 3.15, 0.4), V(-0.8, 3.15, 0.4), '#7ccbe8'));
  polys.push(quad(plane, V(-0.8, 3.15, 0.4), V(0.8, 3.15, 0.4), V(0.55, 2.6, -1.8), V(-0.55, 2.6, -1.8), '#bdefff'));
  // Main wing (slight sweep and dihedral) plus a smaller lower wing: a little biplane.
  const wing = (span, y, zLead, chord, fill, shade) => {
    polys.push(quad(plane, V(-span, y + 0.9, zLead - chord * 0.35), V(0, y, zLead), V(0, y, zLead - chord), V(-span, y + 0.9, zLead - chord * 1.15), fill));
    polys.push(quad(plane, V(0, y, zLead), V(span, y + 0.9, zLead - chord * 0.35), V(span, y + 0.9, zLead - chord * 1.15), V(0, y, zLead - chord), shade));
    polys.push(quad(plane, V(-span, y + 0.9, zLead - chord * 0.35), V(-span, y + 0.55, zLead - chord * 0.35), V(-span, y + 0.55, zLead - chord * 1.15), V(-span, y + 0.9, zLead - chord * 1.15), '#7e2a1f'));
    polys.push(quad(plane, V(span, y + 0.9, zLead - chord * 0.35), V(span, y + 0.9, zLead - chord * 1.15), V(span, y + 0.55, zLead - chord * 1.15), V(span, y + 0.55, zLead - chord * 0.35), '#7e2a1f'));
  };
  wing(11.5, 2.35, 3.8, 4.3, COLOURS.wing, COLOURS.wingShade);
  wing(9.0, -0.55, 3.3, 3.5, '#e0654a', '#b04430');
  // Wing struts.
  for (const sx of [-6.5, 6.5]) {
    polys.push({ line: [aircraftLocalToWorld(plane, V(sx, 0.2, 2.2)), aircraftLocalToWorld(plane, V(sx * 1.12, 3.0, 2.0))], stroke: '#5a3a28', width: 3 });
    polys.push({ line: [aircraftLocalToWorld(plane, V(sx, 0.2, 0.4)), aircraftLocalToWorld(plane, V(sx * 1.12, 3.0, 0.6))], stroke: '#5a3a28', width: 3 });
  }
  // Tailplane and striped fin.
  wing(4.6, 1.15, -6.4, 2.0, COLOURS.wing, COLOURS.wingShade);
  polys.push(tri(plane, V(0, 1.2, -5.2), V(0, 4.3, -7.4), V(0, 1.2, -8.2), COLOURS.wing));
  polys.push(tri(plane, V(0, 2.2, -6.1), V(0, 4.3, -7.4), V(0, 2.2, -7.9), COLOURS.gold));
  // Landing gear with spatted wheels when down.
  if (plane.gearDown) {
    for (const sx of [-2.6, 2.6]) {
      polys.push({ line: [aircraftLocalToWorld(plane, V(sx * 0.5, -1.2, 2.6)), aircraftLocalToWorld(plane, V(sx, -3.4, 2.8))], stroke: '#3a2c22', width: 4 });
      polys.push({ disc: aircraftLocalToWorld(plane, V(sx, -3.7, 2.8)), radius: 1.05, fill: '#221a2e', rim: COLOURS.gold });
    }
    polys.push({ disc: aircraftLocalToWorld(plane, V(0, -0.2, -7.6)), radius: 0.55, fill: '#221a2e', rim: COLOURS.gold });
  }
  // Spinning propeller: translucent blur disc plus two blades at the current angle.
  const hub = aircraftLocalToWorld(plane, V(0, 0.1, 7.9));
  polys.push({ disc: hub, radius: 4.6, fill: 'rgba(255,240,210,0.16)', rim: 'rgba(255,220,170,0.35)' });
  const a = plane.propAngle;
  for (const s of [0, Math.PI]) {
    const tip = aircraftLocalToWorld(plane, V(Math.cos(a + s) * 4.4, 0.1 + Math.sin(a + s) * 4.4, 7.95));
    polys.push({ line: [hub, tip], stroke: 'rgba(60,36,24,0.85)', width: 7 });
  }
  polys.push({ disc: hub, radius: 0.75, fill: COLOURS.gold, rim: '#8a5a1e' });
  // Navigation lights and the lit lanterns slung under the lower wing.
  const blink = (Math.sin(time * 4.2) > 0.55) ? 1 : 0.25;
  polys.push({ glow: aircraftLocalToWorld(plane, V(-11.5, 3.2, 1.6)), radius: 0.55, fill: `rgba(255,70,70,${blink})` });
  polys.push({ glow: aircraftLocalToWorld(plane, V(11.5, 3.2, 1.6)), radius: 0.55, fill: `rgba(80,255,140,${blink})` });
  polys.push({ glow: aircraftLocalToWorld(plane, V(0, 4.4, -7.4)), radius: 0.42, fill: `rgba(255,255,240,${blink})` });
  for (const sx of [-5.2, 5.2]) {
    polys.push({ line: [aircraftLocalToWorld(plane, V(sx, -0.4, 1.4)), aircraftLocalToWorld(plane, V(sx, -2.1, 1.4))], stroke: '#3a2c22', width: 2 });
    polys.push({ glow: aircraftLocalToWorld(plane, V(sx, -2.9, 1.4)), radius: 1.35, fill: 'rgba(255,180,80,0.95)' });
    polys.push({ disc: aircraftLocalToWorld(plane, V(sx, -2.9, 1.4)), radius: 1.15, fill: '#ffcf87', rim: '#c94f3d' });
  }
  return polys;
}
