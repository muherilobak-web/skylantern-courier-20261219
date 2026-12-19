// Skylantern Courier — shared tuning constants for the dusk courier flight game.
export const VIEW = { width: 1280, height: 720, fov: 1.18 };
export const SEA_LEVEL = -64;
export const PLANE = {
  maxSpeed: 68, stallSpeed: 17, cruiseSpeed: 42,
  maxPitch: 0.62, maxBank: 1.05, turnRate: 0.62,
  gravity: 9.8, drag: 0.011, enginePower: 15.5,
};
export const COLOURS = {
  skyTop: '#1b1f4b', skyMid: '#5b2a6e', skyLow: '#c94f3d', horizon: '#ffb347',
  sun: '#ffd98a', seaDeep: '#173a5e', seaLit: '#2e6b8a',
  grass: '#2f9e6e', grassDark: '#1f7a55', rock: '#6b4a5a', rockDark: '#4a3049',
  sand: '#e8b06a', pine: '#14532d', trunk: '#5a3a28',
  hull: '#f4e3c1', hullShade: '#d9a05b', wing: '#c94f3d', wingShade: '#9e3527',
  glass: '#9be7ff', gold: '#ffd166', amber: '#ffb347', cyan: '#7df9ff',
  panel: 'rgba(10,14,34,0.82)', panelEdge: 'rgba(255,209,102,0.55)',
};
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const headingDegrees = (yaw) => ((Math.round(yaw * 180 / Math.PI) % 360) + 360) % 360;
export const compassName = (deg) => ['N','NE','E','SE','S','SW','W','NW'][Math.round(deg / 45) % 8];
