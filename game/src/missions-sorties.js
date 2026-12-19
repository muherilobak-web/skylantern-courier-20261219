// Four courier sorties with different goals: rings, time, fragile cargo, dark landing.
const ring = (x, y, z, r = 34) => ({ x, y, z, r });
export const MISSIONS = [
  {
    id: 'lantern-run', name: '1 · Lantern Run', cargo: 'a crate of lit lanterns',
    briefing: 'Take off from Emberhome, thread 5 gold rings, then land at Larkspur.',
    fuel: 100, fuelBurn: 0.34, wind: { x: 0.6, z: 0 }, turbulence: 0.25, darkness: 0,
    parTime: 150, destination: 1, fragile: false,
    rings: [ring(30, 78, 430), ring(210, 96, 610), ring(430, 112, 790), ring(560, 96, 980), ring(490, 72, 760)],
  },
  {
    id: 'low-gates', name: '2 · Low Gates Time Trial', cargo: 'the evening post',
    briefing: 'Seven low gates between the islands. Crosswind is up — beat the par time.',
    fuel: 88, fuelBurn: 0.36, wind: { x: -3.4, z: 0.8 }, turbulence: 0.8, darkness: 0.12,
    parTime: 135, destination: 3, fragile: false,
    rings: [ring(-160, 52, 420, 30), ring(-430, 70, 760, 30), ring(-120, 92, 1080, 30),
      ring(260, 104, 1220, 30), ring(620, 118, 1320, 30), ring(880, 132, 1480, 30), ring(820, 104, 1120, 30)],
  },
  {
    id: 'fragile-cargo', name: '3 · Fragile Cargo', cargo: 'glass moons for Mothlight',
    briefing: 'Glass moons aboard: every hard knock costs score. Fuel is tight — fly gentle.',
    fuel: 62, fuelBurn: 0.42, wind: { x: 2.2, z: -0.6 }, turbulence: 1.15, darkness: 0.3,
    parTime: 170, destination: 4, fragile: true,
    rings: [ring(180, 88, 520), ring(-80, 118, 900), ring(-420, 138, 1220), ring(-330, 150, 1620)],
    airStart: null,
  },
  {
    id: 'lighthouse-dusk', name: '4 · Lighthouse Dusk', cargo: 'the last lantern of the day',
    briefing: 'Nearly dark. Follow the lighthouse beams and grease it onto the short strip.',
    fuel: 80, fuelBurn: 0.38, wind: { x: -2.0, z: 1.2 }, turbulence: 0.6, darkness: 0.62,
    parTime: 190, destination: 5, fragile: false,
    rings: [ring(-300, 96, 700), ring(-560, 128, 1120), ring(-160, 158, 1520), ring(180, 172, 1840), ring(300, 150, 1720)],
  },
];
export function missionScore({ ringsHit, ringsTotal, timeLeft, fuelLeft, hull, landingQuality, fragile }) {
  const ringPoints = ringsHit * 400;
  const timePoints = Math.max(0, Math.round(timeLeft)) * 6;
  const fuelPoints = Math.round(fuelLeft) * 5;
  const hullPoints = Math.round(hull) * (fragile ? 9 : 4);
  const landingPoints = Math.round(landingQuality) * 8;
  const perfect = ringsHit === ringsTotal ? 500 : 0;
  return { ringPoints, timePoints, fuelPoints, hullPoints, landingPoints, perfect,
    total: ringPoints + timePoints + fuelPoints + hullPoints + landingPoints + perfect };
}
export function starsForScore(total, ringsHit, ringsTotal) {
  if (ringsHit === ringsTotal && total >= 4200) return 3;
  if (total >= 2600) return 2;
  return 1;
}
