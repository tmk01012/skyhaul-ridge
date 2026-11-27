// SKYHAUL RIDGE — renderer: a chase view over the valley.
// No engine and no images: the whole scene is projected and painted
// with canvas paths each frame. The ground is drawn as perspective
// strips sampled from the same terrainHeight() the physics collides
// with, so the ridge that fills the windscreen is the ridge that ends
// the flight. Fog blends distance into the sky colour; the plane is a
// drawn taildragger — wings, canopy, fin, gear and a blurred prop disc
// — banked and pitched by the flight model, never a stock sprite.

import {
  terrainHeight, valleyCenterX, floorHeight, fieldColor, hash2,
  RINGS, RUNWAY_Z, RUNWAY_LENGTH, RUNWAY_HALF_WIDTH, COURSE_LENGTH,
} from './terrain.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;
const FOCAL = 640;
const HAZE = { r: 176, g: 205, b: 226 };

export function project(plane, x, alt, z) {
  const dx = x - plane.x;
  const dz = z - plane.z;
  const sinH = Math.sin(plane.heading), cosH = Math.cos(plane.heading);
  const fwd = dx * sinH + dz * cosH;
  const right = dx * cosH - dz * sinH;
  if (fwd < 4) return null;
  const horizonY = VIEW_H * 0.44 + plane.pitch * 340;
  return {
    x: VIEW_W / 2 + (right / fwd) * FOCAL,
    y: horizonY + ((plane.alt - alt) / fwd) * FOCAL,
    scale: FOCAL / fwd,
    dist: fwd,
  };
}

function fog(color, dist) {
  const f = Math.min(0.88, dist / 5200);
  const r = Math.round(color.r + (HAZE.r - color.r) * f);
  const g = Math.round(color.g + (HAZE.g - color.g) * f);
  const b = Math.round(color.b + (HAZE.b - color.b) * f);
  return `rgb(${r},${g},${b})`;
}

function hex(h) {
  return { r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16), b: parseInt(h.slice(5, 7), 16) };
}

export function drawScene(ctx, plane, sortie, t) {
  drawSky(ctx, plane, t);
  ctx.save();
  // The whole world leans against the bank; the panel (drawn later,
  // unrotated) stays honest about it.
  ctx.translate(VIEW_W / 2, VIEW_H * 0.46);
  ctx.rotate(-plane.roll * 0.38);
  ctx.translate(-VIEW_W / 2, -VIEW_H * 0.46);
  drawFarRidges(ctx, plane);
  drawGround(ctx, plane);
  drawRunway(ctx, plane);
  drawRings(ctx, plane, sortie, t);
  drawClouds(ctx, plane, t);
  ctx.restore();
  drawPlaneShadow(ctx, plane);
  drawPlane(ctx, plane, t);
}

function drawSky(ctx, plane, t) {
  const horizonY = VIEW_H * 0.44 + plane.pitch * 340;
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(1, horizonY));
  grad.addColorStop(0, '#3f74b8');
  grad.addColorStop(0.55, '#7ba7d9');
  grad.addColorStop(1, '#c8dcee');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun, high left, with a soft halo.
  const sun = ctx.createRadialGradient(215, 105, 8, 215, 105, 130);
  sun.addColorStop(0, 'rgba(255,246,200,0.95)');
  sun.addColorStop(0.25, 'rgba(255,240,180,0.5)');
  sun.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(60, -40, 320, 300);
  ctx.fillStyle = '#fff7d6';
  ctx.beginPath();
  ctx.arc(215, 105, 21, 0, Math.PI * 2);
  ctx.fill();
  void t;
}

function drawFarRidges(ctx, plane) {
  // Two silhouette layers of the ranges beyond the valley head.
  for (const [dist, color, lift] of [[9000, '#8fa9c4', 420], [7000, '#7590ad', 300]]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-200, VIEW_H);
    for (let sx = -200; sx <= VIEW_W + 200; sx += 40) {
      const wx = plane.x + (sx - VIEW_W / 2) * 9;
      const h = terrainHeight(wx, plane.z + dist) + lift;
      const p = project(plane, wx, h, plane.z + dist);
      if (p) ctx.lineTo(sx, p.y);
    }
    ctx.lineTo(VIEW_W + 200, VIEW_H);
    ctx.closePath();
    ctx.fill();
  }
}

const STRIP_COUNT = 42;
const LATERAL = [-1500, -950, -620, -430, -300, -215, -150, -95, -45, -16, 16, 45, 95, 150, 215, 300, 430, 620, 950, 1500];

function stripDistance(i) {
  return 6 * Math.pow(1.185, i);
}

function cellColor(off, x, z, h) {
  const centre = valleyCenterX(z);
  const d = Math.abs(off);
  if (d < 30) return { r: 62, g: 110, b: 150 }; // the river
  if (d < 235) return hex(fieldColor(Math.floor((centre + off) / 90), Math.floor(z / 90)));
  if (h > 235) return { r: 118, g: 116, b: 112 }; // bare rock near the tops
  const shade = hash2(Math.floor(x / 60), Math.floor(z / 60));
  return shade < 0.5 ? { r: 52, g: 94, b: 48 } : { r: 43, g: 82, b: 44 }; // forest
}

function drawGround(ctx, plane) {
  for (let i = STRIP_COUNT - 1; i >= 0; i--) {
    const z1 = plane.z + stripDistance(i);
    const z2 = plane.z + stripDistance(i + 1);
    if (z1 > COURSE_LENGTH + 2600) continue;
    const c1 = valleyCenterX(z1), c2 = valleyCenterX(z2);
    for (let j = 0; j < LATERAL.length - 1; j++) {
      const o1 = LATERAL[j], o2 = LATERAL[j + 1];
      const om = (o1 + o2) / 2;
      const pts = [
        project(plane, c1 + o1, terrainHeight(c1 + o1, z1), z1),
        project(plane, c1 + o2, terrainHeight(c1 + o2, z1), z1),
        project(plane, c2 + o2, terrainHeight(c2 + o2, z2), z2),
        project(plane, c2 + o1, terrainHeight(c2 + o1, z2), z2),
      ];
      if (pts.some((p) => !p)) continue;
      const h = terrainHeight(c1 + om, z1);
      ctx.fillStyle = fog(cellColor(om, c1 + om, z1, h), stripDistance(i));
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[1].x, pts[1].y);
      ctx.lineTo(pts[2].x, pts[2].y);
      ctx.lineTo(pts[3].x, pts[3].y);
      ctx.closePath();
      ctx.fill();
    }
    drawStripTrees(ctx, plane, z1, stripDistance(i));
  }
  // The lake at the valley head, past the runway.
  const lakeZ = COURSE_LENGTH + 500;
  const lc = valleyCenterX(lakeZ);
  const corners = [
    project(plane, lc - 420, floorHeight(lakeZ), lakeZ),
    project(plane, lc + 420, floorHeight(lakeZ), lakeZ),
    project(plane, lc + 520, floorHeight(lakeZ), lakeZ + 900),
    project(plane, lc - 520, floorHeight(lakeZ), lakeZ + 900),
  ];
  if (corners.every(Boolean)) {
    ctx.fillStyle = fog({ r: 84, g: 138, b: 178 }, lakeZ - plane.z);
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let k = 1; k < 4; k++) ctx.lineTo(corners[k].x, corners[k].y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawStripTrees(ctx, plane, z, dist) {
  if (dist > 2400 || dist < 30) return;
  for (let k = 0; k < 3; k++) {
    const h = hash2(Math.floor(z / 55), k * 7 + Math.floor(z / 55) % 13);
    const side = k % 2 === 0 ? -1 : 1;
    const off = side * (250 + h * 260);
    const x = valleyCenterX(z) + off;
    const ground = terrainHeight(x, z);
    if (ground > 240) continue;
    const p = project(plane, x, ground, z);
    if (!p || p.x < -40 || p.x > VIEW_W + 40) continue;
    const s = Math.min(46, p.scale * 13);
    ctx.fillStyle = fog({ r: 34, g: 70, b: 36 }, dist);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - s * 2);
    ctx.lineTo(p.x - s * 0.55, p.y);
    ctx.lineTo(p.x + s * 0.55, p.y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRunway(ctx, plane) {
  const cx = valleyCenterX(RUNWAY_Z + RUNWAY_LENGTH / 2);
  const seg = 10;
  for (let i = seg - 1; i >= 0; i--) {
    const z1 = RUNWAY_Z + (RUNWAY_LENGTH / seg) * i;
    const z2 = RUNWAY_Z + (RUNWAY_LENGTH / seg) * (i + 1);
    const g1 = floorHeight(z1), g2 = floorHeight(z2);
    const pts = [
      project(plane, cx - RUNWAY_HALF_WIDTH, g1, z1),
      project(plane, cx + RUNWAY_HALF_WIDTH, g1, z1),
      project(plane, cx + RUNWAY_HALF_WIDTH, g2, z2),
      project(plane, cx - RUNWAY_HALF_WIDTH, g2, z2),
    ];
    if (pts.some((p) => !p)) continue;
    ctx.fillStyle = fog(i % 2 ? { r: 122, g: 118, b: 96 } : { r: 110, g: 106, b: 88 }, z1 - plane.z);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let k = 1; k < 4; k++) ctx.lineTo(pts[k].x, pts[k].y);
    ctx.closePath();
    ctx.fill();
  }
  // Threshold bar and centreline dashes.
  ctx.fillStyle = 'rgba(245,245,240,0.9)';
  for (let i = 0; i < 6; i++) {
    const z = RUNWAY_Z + 90 + i * 85;
    const a = project(plane, cx - 3, floorHeight(z), z);
    const b = project(plane, cx + 3, floorHeight(z), z + 34);
    if (!a || !b) continue;
    ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x) + 2, Math.max(2, Math.abs(b.y - a.y)));
  }
}

function drawRings(ctx, plane, sortie, t) {
  for (let i = RINGS.length - 1; i >= 0; i--) {
    const ring = RINGS[i];
    if (ring.z < plane.z - 30) continue;
    const p = project(plane, ring.x, ring.alt, ring.z);
    if (!p) continue;
    const radius = ring.r * p.scale;
    if (radius < 3 || radius > 1500) continue;
    const isNext = sortie && i === sortie.ringIndex;
    const done = sortie && i < sortie.ringIndex;
    const pulse = isNext ? 1 + Math.sin(t * 4) * 0.045 : 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, 0.92);
    ctx.lineWidth = Math.max(2.5, radius * 0.075);
    // Chequered target ring: alternating orange and white arcs.
    for (let s = 0; s < 8; s++) {
      ctx.strokeStyle = done
        ? 'rgba(150,160,170,0.55)'
        : s % 2 ? '#f4f6f8' : '#ff7a1a';
      ctx.beginPath();
      ctx.arc(0, 0, radius * pulse, (s / 8) * Math.PI * 2, ((s + 1) / 8) * Math.PI * 2);
      ctx.stroke();
    }
    if (isNext) {
      ctx.strokeStyle = 'rgba(255,190,60,0.35)';
      ctx.lineWidth = Math.max(4, radius * 0.16);
      ctx.beginPath();
      ctx.arc(0, 0, radius * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawClouds(ctx, plane, t) {
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 7; i++) {
    const z = plane.z + 1500 + i * 1300 + Math.sin(i * 7.3) * 300;
    const x = valleyCenterX(z) + Math.sin(i * 3.1) * 700 + t * 2;
    const p = project(plane, x, 330 + (i % 3) * 60, z);
    if (!p) continue;
    const s = p.scale * 90;
    if (s < 4) continue;
    for (const [ox, oy, os] of [[0, 0, 1], [-0.8, 0.15, 0.7], [0.85, 0.12, 0.75], [0.1, -0.3, 0.65]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * s, p.y + oy * s * 0.4, s * os, s * os * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlaneShadow(ctx, plane) {
  const ground = terrainHeight(plane.x, plane.z + 30);
  const p = project(plane, plane.x, ground, plane.z + 30);
  if (!p) return;
  const agl = plane.alt - ground;
  const a = Math.max(0, 0.34 - agl * 0.0016);
  if (a <= 0.01) return;
  ctx.fillStyle = `rgba(20,30,20,${a})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, 95 * p.scale * 3.2, 16 * p.scale * 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
}

// The aircraft, from behind and slightly above: a high-wing bush plane
// in freight orange, drawn — like everything else — from paths.
export function drawPlane(ctx, plane, t) {
  const bob = Math.sin(t * 2.1) * 2.2;
  const px = VIEW_W / 2 - plane.roll * 120;
  const py = VIEW_H * 0.66 + plane.pitch * 150 + bob;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(plane.roll * 0.8);
  const s = 1.0;

  // Main wing, slight dihedral, with aileron shading and nav lights.
  ctx.fillStyle = '#e86a17';
  roundRect(ctx, -168 * s, -34 * s, 336 * s, 30 * s, 13 * s);
  ctx.fill();
  ctx.fillStyle = '#c8540e';
  roundRect(ctx, -168 * s, -10 * s, 336 * s, 7 * s, 3 * s);
  ctx.fill();
  ctx.fillStyle = '#ff2d2d';
  ctx.beginPath(); ctx.arc(-166 * s, -20 * s, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2dff5e';
  ctx.beginPath(); ctx.arc(166 * s, -20 * s, 4.5, 0, Math.PI * 2); ctx.fill();
  // Wing struts down to the fuselage.
  ctx.strokeStyle = '#8f3c08';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-58 * s, -6 * s); ctx.lineTo(-24 * s, 26 * s);
  ctx.moveTo(58 * s, -6 * s); ctx.lineTo(24 * s, 26 * s);
  ctx.stroke();

  // Fuselage: tail cone rising behind, belly below the wing.
  const bodyGrad = ctx.createLinearGradient(0, -30 * s, 0, 74 * s);
  bodyGrad.addColorStop(0, '#f07d1e');
  bodyGrad.addColorStop(0.6, '#d95f0c');
  bodyGrad.addColorStop(1, '#a84608');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-26 * s, -26 * s);
  ctx.bezierCurveTo(-34 * s, 18 * s, -28 * s, 52 * s, -12 * s, 66 * s);
  ctx.lineTo(12 * s, 66 * s);
  ctx.bezierCurveTo(28 * s, 52 * s, 34 * s, 18 * s, 26 * s, -26 * s);
  ctx.closePath();
  ctx.fill();
  // Freight door outline and the SKYHAUL stripe.
  ctx.strokeStyle = 'rgba(90,40,5,0.65)';
  ctx.lineWidth = 2;
  roundRect(ctx, -15 * s, 8 * s, 30 * s, 34 * s, 4 * s);
  ctx.stroke();
  ctx.fillStyle = '#fff3e2';
  roundRect(ctx, -26 * s, -2 * s, 52 * s, 6 * s, 3 * s);
  ctx.fill();

  // Canopy glass above the wing line, pilot silhouette inside.
  const glass = ctx.createLinearGradient(0, -64 * s, 0, -26 * s);
  glass.addColorStop(0, '#bfe3f2');
  glass.addColorStop(1, '#5e93b5');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-17 * s, -26 * s);
  ctx.bezierCurveTo(-16 * s, -52 * s, -8 * s, -62 * s, 0, -62 * s);
  ctx.bezierCurveTo(8 * s, -62 * s, 16 * s, -52 * s, 17 * s, -26 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(40,30,25,0.8)';
  ctx.beginPath(); ctx.arc(0, -40 * s, 6.5 * s, 0, Math.PI * 2); ctx.fill();

  // Tail: fin with rudder stripe, tailplane below it.
  ctx.fillStyle = '#e86a17';
  ctx.beginPath();
  ctx.moveTo(-4 * s, -58 * s);
  ctx.lineTo(16 * s, -96 * s);
  ctx.lineTo(24 * s, -58 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff3e2';
  ctx.fillRect(8 * s, -88 * s, 5 * s, 26 * s);
  ctx.fillStyle = '#c8540e';
  roundRect(ctx, -52 * s, -52 * s, 104 * s, 13 * s, 6 * s);
  ctx.fill();

  // Prop disc at the nose — from behind it reads as a shimmering arc
  // over the canopy line; spin speed follows the throttle.
  const blur = 0.1 + plane.throttle * 0.16;
  ctx.strokeStyle = `rgba(230,235,240,${blur})`;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, -30 * s, 30 * s, plane.propPhase % (Math.PI * 2), plane.propPhase % (Math.PI * 2) + Math.PI * 1.5);
  ctx.stroke();

  // Fixed gear with fat tundra tyres, when it is down.
  if (plane.gearDown) {
    ctx.strokeStyle = '#5d5d5d';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-14 * s, 60 * s); ctx.lineTo(-34 * s, 88 * s);
    ctx.moveTo(14 * s, 60 * s); ctx.lineTo(34 * s, 88 * s);
    ctx.stroke();
    ctx.fillStyle = '#22252a';
    ctx.beginPath(); ctx.ellipse(-36 * s, 94 * s, 11 * s, 14 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(36 * s, 94 * s, 11 * s, 14 * s, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}
