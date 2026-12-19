// The floating archipelago: inverted-cone islands, pines, lighthouses, runways.
import { makeSeededRandom, seededRange } from './seeded-random.js';

function decorateIsland(island, seed) {
  const random = makeSeededRandom(seed);
  island.trees = [];
  const treeCount = Math.round(island.r / 9);
  for (let i = 0; i < treeCount; i++) {
    const angle = random() * Math.PI * 2;
    const dist = Math.sqrt(random()) * island.r * 0.86;
    const x = island.x + Math.cos(angle) * dist;
    const z = island.z + Math.sin(angle) * dist;
    if (island.runway && Math.abs(x - island.runway.x) < 34 && Math.abs(z - island.runway.z) < island.runway.len * 0.62) continue;
    island.trees.push({ x, z, h: seededRange(random, 13, 26), lean: seededRange(random, -0.05, 0.05) });
  }
  island.houses = [];
  for (let i = 0; i < (island.housesWanted || 0); i++) {
    const angle = random() * Math.PI * 2;
    const dist = island.r * seededRange(random, 0.45, 0.78);
    island.houses.push({
      x: island.x + Math.cos(angle) * dist,
      z: island.z + Math.sin(angle) * dist,
      w: seededRange(random, 13, 20), h: seededRange(random, 9, 15),
      hue: ['#f4e3c1', '#e8a87c', '#c9d6df', '#f2c14e'][i % 4],
    });
  }
  island.rockSeed = seed;
  return island;
}
export function buildArchipelago() {
  const raw = [
    { name: 'Emberhome', x: 0, z: 0, r: 205, top: 0, depth: 150, housesWanted: 7, lighthouse: true,
      runway: { x: 0, z: 0, len: 320, width: 38, heading: 0 } },
    { name: 'Larkspur', x: 470, z: 560, r: 165, top: 20, depth: 135, housesWanted: 5,
      runway: { x: 470, z: 560, len: 240, width: 34, heading: 0 } },
    { name: 'Gullspire', x: -560, z: 820, r: 185, top: 38, depth: 165, housesWanted: 4, lighthouse: true },
    { name: 'Cinder Cay', x: 820, z: 1240, r: 215, top: 56, depth: 180, housesWanted: 8,
      runway: { x: 820, z: 1240, len: 280, width: 36, heading: 0 } },
    { name: 'Mothlight', x: -330, z: 1500, r: 160, top: 74, depth: 150, housesWanted: 5, lighthouse: true,
      runway: { x: -330, z: 1500, len: 230, width: 32, heading: 0 } },
    { name: 'Last Lantern', x: 300, z: 1980, r: 235, top: 92, depth: 195, housesWanted: 9, lighthouse: true,
      runway: { x: 300, z: 1980, len: 210, width: 32, heading: 0 } },
    { name: 'Driftwood', x: -980, z: 240, r: 150, top: 12, depth: 120, housesWanted: 2 },
    { name: 'Pale Reef', x: 1030, z: 260, r: 175, top: 8, depth: 125, housesWanted: 3 },
    { name: 'Saffron', x: -1150, z: 1250, r: 220, top: 64, depth: 175, housesWanted: 4 },
    { name: 'Vesper', x: 1250, z: 1900, r: 240, top: 104, depth: 200, housesWanted: 5, lighthouse: true },
    { name: 'Low Anvil', x: -80, z: 2450, r: 260, top: 118, depth: 210, housesWanted: 6 },
    { name: 'Far Bell', x: 900, z: 2650, r: 230, top: 132, depth: 205, housesWanted: 4, lighthouse: true },
  ];
  return raw.map((island, i) => decorateIsland(island, 9100 + i * 733));
}
export function buildLanternDrift(count = 130) {
  const random = makeSeededRandom(4242);
  const lanterns = [];
  for (let i = 0; i < count; i++) {
    lanterns.push({
      x: seededRange(random, -1200, 1400),
      y: seededRange(random, -30, 210),
      z: seededRange(random, -500, 2700),
      phase: random() * Math.PI * 2,
      size: seededRange(random, 1.6, 3.6),
    });
  }
  return lanterns;
}
export function buildCloudBands(count = 42) {
  const random = makeSeededRandom(777);
  const clouds = [];
  for (let i = 0; i < count; i++) {
    clouds.push({
      x: seededRange(random, -1700, 1900),
      y: seededRange(random, 120, 330),
      z: seededRange(random, -700, 3200),
      w: seededRange(random, 180, 520),
      shade: random(),
    });
  }
  return clouds;
}
export function islandSurfaceHeight(island, x, z) {
  const dx = x - island.x, dz = z - island.z;
  const dist = Math.hypot(dx, dz);
  if (dist > island.r) return null;
  const rim = Math.max(0, (dist / island.r - 0.82) / 0.18);
  return island.top - rim * rim * 14;
}
export function findGroundBelow(islands, x, z) {
  let best = null;
  for (const island of islands) {
    const h = islandSurfaceHeight(island, x, z);
    if (h !== null && (!best || h > best.height)) best = { island, height: h };
  }
  return best;
}
