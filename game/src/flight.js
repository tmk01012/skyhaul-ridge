// SKYHAUL RIDGE — flight model.
// A deliberately honest little model: throttle sets engine power, the
// wing makes lift from airspeed, pitch trades speed for height, bank
// turns the nose, and flying slowly with the nose high stalls the wing.
// It is tuned so a careful pilot can thread every ring and still flare
// onto the strip, while a greedy one meets the terrain rules in
// missions.js. All units are metres, seconds and radians unless noted.

import { terrainHeight, overRunway, floorHeight, RUNWAY_Z } from './terrain.js';

export const MIN_SPEED = 14; // below this the wing gives up entirely
export const STALL_SPEED = 27;
export const MAX_SPEED = 78;

export function createPlane() {
  return {
    x: 0, // lateral offset from the valley start centreline (m)
    z: 120, // distance down the course (m)
    alt: 150, // altitude above sea level (m)
    heading: 0, // radians away from straight down-course
    pitch: 0.02, // nose up positive
    roll: 0, // bank, right wing down positive
    throttle: 0.62,
    speed: 44, // m/s along the flight path
    fuel: 100, // percent
    damage: 0, // percent; 100 is a wreck even before the ground arrives
    gearDown: true,
    stalled: false,
    onGround: false,
    verticalSpeed: 0,
    propPhase: 0,
  };
}

// Advance the plane one step. input: {pitch: -1..1, roll: -1..1,
// throttleDelta: -1..1} from input.js. Returns events the caller turns
// into sound and score: {touchedDown, crashed, hardLanding}.
export function stepPlane(p, input, dt) {
  const events = {};

  // Controls answer at every speed, but authority fades when slow —
  // that fade is the whole lesson of the stall.
  const authority = Math.min(1, Math.max(0.25, p.speed / STALL_SPEED));
  p.throttle = clamp(p.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  const targetRoll = input.roll * 0.95;
  p.roll += (targetRoll - p.roll) * Math.min(1, dt * 5.5);
  const targetPitch = input.pitch * 0.34;
  p.pitch += (targetPitch - p.pitch) * Math.min(1, dt * 3.4) * authority;

  // Turn: banked lift points sideways, so the nose comes around.
  p.heading += Math.sin(p.roll) * 0.55 * dt * authority;
  p.heading = clamp(p.heading, -1.15, 1.15);

  // Speed: engine thrust against drag, gravity along the flight path.
  const thrust = p.throttle * 9.5;
  const drag = 0.055 * p.speed + (p.gearDown ? 0.35 : 0);
  const gravityAlong = -Math.sin(p.pitch) * 9.8;
  p.speed += (thrust - drag + gravityAlong) * dt * 0.42;
  p.speed = clamp(p.speed, MIN_SPEED, MAX_SPEED);

  // Stall: too slow for the pitch demanded, the wing lets go and the
  // nose drops until the speed is back.
  p.stalled = p.speed < STALL_SPEED && p.pitch > 0.06;
  let sink = Math.sin(p.pitch) * p.speed;
  if (p.stalled) {
    p.pitch -= dt * 0.55;
    sink -= 7.5;
  }
  // Ground effect cushion in the last few metres: a gentle flare bonus
  // that rewards a shallow, slow arrival over the strip.
  const agl = p.alt - terrainHeight(p.x, p.z);
  if (agl < 9 && sink < 0) sink *= 0.72;

  p.verticalSpeed = sink;
  p.alt += sink * dt;
  const forward = Math.cos(p.pitch) * p.speed;
  p.z += Math.cos(p.heading) * forward * dt;
  p.x += Math.sin(p.heading) * forward * dt;

  // Fuel burns with the throttle squared: cruising lean is a decision,
  // not a detail. An empty tank is a glider, then a landing somewhere.
  p.fuel = Math.max(0, p.fuel - dt * (0.14 + p.throttle * p.throttle * 0.5));
  if (p.fuel <= 0) p.throttle = Math.max(0, p.throttle - dt * 0.8);

  p.propPhase += dt * (4 + p.throttle * 38);

  // Ground contact.
  const ground = terrainHeight(p.x, p.z);
  if (p.alt <= ground + 2.2) {
    p.alt = ground + 2.2;
    const onStrip = overRunway(p.x, p.z) && p.z > RUNWAY_Z;
    if (onStrip && sink > -4.2 && p.speed < 46 && Math.abs(p.roll) < 0.3) {
      if (!p.onGround) events.touchedDown = { sink, speed: p.speed };
      p.onGround = true;
      p.pitch = 0;
      p.verticalSpeed = 0;
      p.speed = Math.max(0, p.speed - dt * 14); // rollout braking
    } else if (onStrip && sink > -7.5 && p.speed < 52) {
      // A hard arrival on the strip: bent gear, real damage, still a
      // landing the score can forgive a little.
      if (!p.onGround) { events.hardLanding = { sink, speed: p.speed }; p.damage += 45; }
      p.onGround = true;
      p.pitch = 0;
      p.verticalSpeed = 0;
      p.speed = Math.max(0, p.speed - dt * 16);
    } else {
      events.crashed = { sink, speed: p.speed, onStrip };
      p.damage = 100;
    }
  }
  return events;
}

// Height above the ground directly below, for the radar altimeter and
// the terrain warning.
export function heightAboveGround(p) {
  return p.alt - terrainHeight(p.x, p.z);
}

export function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
