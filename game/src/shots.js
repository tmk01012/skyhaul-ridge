// SKYHAUL RIDGE — screenshot staging.
// The ?shot= scenes in shots.json are real states of the real game,
// set up by hand and rendered by the same code path as play. Nothing
// here draws anything itself: it only places the plane, the sortie
// and the clock, then lets render.js and hud.js do their normal work.

import { createPlane } from './flight.js';
import { createSortie } from './missions.js';
import { valleyCenterX, RUNWAY_Z } from './terrain.js';

function stagedPlane(overrides) {
  return Object.assign(createPlane(), overrides);
}

export function setupShot(name) {
  if (name === 'rings') {
    // Mid-sortie: two rings banked away, the third dead ahead and lit,
    // panel alive, a message just earned still on screen.
    const plane = stagedPlane({
      x: 96, z: 3180, alt: 168, heading: -0.12, pitch: 0.05, roll: -0.3,
      throttle: 0.74, speed: 52, fuel: 71, propPhase: 2.2, verticalSpeed: 1.4,
    });
    plane.x = valleyCenterX(plane.z) + 60;
    const sortie = createSortie();
    sortie.ringIndex = 2;
    sortie.ringsHit = 2;
    sortie.ringScores = [138, 121];
    sortie.elapsed = 74;
    sortie.messages = [{ text: 'RING 2 — CLEAN +121', t: 0.7 }];
    return { plane, sortie, mode: 'play', t: 3.1 };
  }
  if (name === 'approach') {
    // Final: lined up on the strip, gear down, sink gentle, the lake
    // beyond the far end. This is the shot the landing is judged by.
    const plane = stagedPlane({
      x: 0, z: RUNWAY_Z - 780, alt: 74, heading: 0.01, pitch: -0.045, roll: 0.04,
      throttle: 0.34, speed: 33, fuel: 38, gearDown: true, propPhase: 4.4, verticalSpeed: -2.6,
    });
    plane.x = valleyCenterX(RUNWAY_Z + 310);
    const sortie = createSortie();
    sortie.ringIndex = 6;
    sortie.ringsHit = 5;
    sortie.ringScores = [138, 121, 96, 142, 118, 0];
    sortie.elapsed = 168;
    return { plane, sortie, mode: 'play', t: 5.6 };
  }
  if (name === 'landed') {
    // Wheels stopped on the grass, debrief up: a complete run, honestly
    // scored — five rings, one miss, a greaser and fuel to spare.
    const plane = stagedPlane({
      x: 0, z: RUNWAY_Z + 430, alt: 0, heading: 0, pitch: 0, roll: 0,
      throttle: 0, speed: 0, fuel: 36, gearDown: true, onGround: true, propPhase: 1.1,
    });
    plane.x = valleyCenterX(RUNWAY_Z + 310) + 6;
    plane.alt = 8.2;
    const sortie = createSortie();
    sortie.ringIndex = 6;
    sortie.ringsHit = 5;
    sortie.ringScores = [138, 121, 96, 142, 118, 0];
    sortie.elapsed = 196;
    sortie.finished = true;
    sortie.outcome = 'landed';
    sortie.touchdown = { sink: -1.6, speed: 31, hard: false };
    return { plane, sortie, mode: 'landed', t: 1.4 };
  }
  // cover: the title over a living valley, plane banked toward ring 1.
  const plane = stagedPlane({
    x: 0, z: 640, alt: 185, heading: 0.1, pitch: 0.03, roll: 0.24,
    throttle: 0.7, speed: 49, fuel: 96, propPhase: 0.6,
  });
  plane.x = valleyCenterX(plane.z) - 30;
  const sortie = createSortie();
  return { plane, sortie, mode: 'title', t: 2.0 };
}
