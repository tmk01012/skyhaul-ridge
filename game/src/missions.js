// SKYHAUL RIDGE — the sortie: one freight run, three decisions.
// 1) Thread the six valley rings in order — each is worth up to 150,
//    scored by how close to its centre the plane crosses its plane.
// 2) Manage the tank: full throttle everywhere arrives dry or not at
//    all; the fuel gauge is part of the game, not decoration.
// 3) Put it on the grass strip at the lake end: touchdown softness,
//    centreline and remaining fuel all pay. A crash ends the run and
//    the debrief says plainly what happened.

import { RINGS, RUNWAY_Z, RUNWAY_LENGTH, valleyCenterX } from './terrain.js';

export function createSortie() {
  return {
    ringIndex: 0, // next ring to thread
    ringsHit: 0,
    ringScores: [],
    startedAt: 0, // seconds, set on first step
    elapsed: 0,
    finished: false,
    outcome: null, // 'landed' | 'crashed'
    touchdown: null,
    messages: [], // transient centre-screen notes ("RING 3 — CLEAN +150")
  };
}

// Watch the plane against the next ring. A ring counts when the plane
// crosses its z plane within the disc; crossing the plane outside the
// disc is a miss and the run moves on — no second chances down-valley.
export function updateSortie(sortie, plane, dt) {
  sortie.elapsed += dt;
  const ring = RINGS[sortie.ringIndex];
  if (ring && plane.z >= ring.z && !sortie.passedZ) {
    // plane.z crossed the ring plane this step (steps are small)
    const dx = plane.x - ring.x;
    const dy = plane.alt - ring.alt;
    const dist = Math.hypot(dx, dy);
    if (dist <= ring.r) {
      const closeness = 1 - dist / ring.r;
      const points = Math.round(60 + closeness * 90);
      sortie.ringScores.push(points);
      sortie.ringsHit += 1;
      sortie.messages.push({ text: `RING ${sortie.ringIndex + 1} — ${closeness > 0.55 ? 'CLEAN' : 'THREADED'} +${points}`, t: 0 });
    } else {
      sortie.ringScores.push(0);
      sortie.messages.push({ text: `RING ${sortie.ringIndex + 1} — MISSED`, t: 0 });
    }
    sortie.ringIndex += 1;
  }
  for (const m of sortie.messages) m.t += dt;
  sortie.messages = sortie.messages.filter((m) => m.t < 2.2);
}

// Final score once the wheels stop (or the wreck does).
export function scoreSortie(sortie, plane) {
  const ringPoints = sortie.ringScores.reduce((a, b) => a + b, 0);
  let landing = 0;
  let landingNote = 'No landing — the valley keeps the freight.';
  if (sortie.outcome === 'landed' && sortie.touchdown) {
    const td = sortie.touchdown;
    const softness = Math.max(0, 200 - Math.abs(td.sink) * 42);
    const centre = Math.max(0, 120 - Math.abs(plane.x - valleyCenterX(RUNWAY_Z + RUNWAY_LENGTH / 2)) * 3.4);
    const fuelBonus = Math.round(plane.fuel * 1.2);
    landing = Math.round(softness + centre + fuelBonus);
    landingNote = td.hard
      ? `Hard arrival: sink ${Math.abs(td.sink).toFixed(1)} m/s — the gear complains, the freight survives.`
      : `Greaser: sink ${Math.abs(td.sink).toFixed(1)} m/s, ${fuelBonus} points of fuel still in the tank.`;
  }
  const timeBonus = sortie.outcome === 'landed'
    ? Math.max(0, Math.round(180 - sortie.elapsed * 0.55))
    : 0;
  return {
    ringPoints,
    landing,
    timeBonus,
    total: ringPoints + landing + timeBonus,
    landingNote,
  };
}

// The next objective for the HUD banner and the guide arrow.
export function nextObjective(sortie) {
  const ring = RINGS[sortie.ringIndex];
  if (ring) return { kind: 'ring', index: sortie.ringIndex, x: ring.x, alt: ring.alt, z: ring.z };
  return { kind: 'runway', x: valleyCenterX(RUNWAY_Z + 200), alt: 12, z: RUNWAY_Z };
}
