// SKYHAUL RIDGE — terrain and course definition.
// The valley is a single analytic landscape: a winding river flat with
// patchwork fields, rising on both sides into forested ridges and rocky
// peaks. Everything the renderer and the collision check need comes from
// terrainHeight(x, z), so what the pilot sees is exactly what can kill
// them. The course runs along +z: six target rings strung down the
// valley, then a grass runway on the flat by the lake at the far end.

export const COURSE_LENGTH = 9200; // metres from start line to the lake
export const RUNWAY_Z = 8350; // runway threshold
export const RUNWAY_LENGTH = 620;
export const RUNWAY_HALF_WIDTH = 26;

// Lateral centre of the valley floor (the river) at distance z.
export function valleyCenterX(z) {
  return Math.sin(z * 0.0011) * 150 + Math.sin(z * 0.00037 + 1.7) * 90;
}

// Valley floor height: gentle undulation, flattening near the runway so
// the strip sits on honest flat ground.
export function floorHeight(z) {
  const base = Math.sin(z * 0.0009 + 0.4) * 6 + Math.sin(z * 0.0027) * 2.5;
  const flat = smoothstep(RUNWAY_Z - 500, RUNWAY_Z - 120, z);
  return base * (1 - flat);
}

// Ground height at lateral offset x (metres from the valley centreline)
// and distance z. Slopes rise steeply past the fields; peaks are noisy.
export function terrainHeight(x, z) {
  const d = Math.abs(x - valleyCenterX(z));
  const floor = floorHeight(z);
  if (d < 150) return floor;
  const t = (d - 150) / 420;
  const ridge = t * t * 300;
  const crag = Math.max(0, Math.sin(z * 0.004 + x * 0.011) * Math.sin(x * 0.017 - z * 0.0023)) * 60 * t;
  return floor + ridge + crag;
}

// Is this point over the runway strip (the only safe ground contact)?
export function overRunway(x, z) {
  return Math.abs(x - valleyCenterX(RUNWAY_Z + RUNWAY_LENGTH / 2)) < RUNWAY_HALF_WIDTH
    && z > RUNWAY_Z && z < RUNWAY_Z + RUNWAY_LENGTH;
}

// The six target rings, in flight order. Each has a centre (x, altitude
// above sea level in metres, z) and a radius; passing through the disc
// scores, the nearer the centre the better.
export const RINGS = [
  { x: -60, alt: 120, z: 1300, r: 34 },
  { x: 130, alt: 170, z: 2500, r: 32 },
  { x: -170, alt: 150, z: 3700, r: 32 },
  { x: 40, alt: 230, z: 4900, r: 30 },
  { x: -110, alt: 190, z: 6100, r: 30 },
  { x: 90, alt: 130, z: 7300, r: 30 },
];

// Deterministic hash noise for trees, farm plots and rock speckle, so
// every run of the game shows the same valley.
export function hash2(a, b) {
  let h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

export function smoothstep(edge0, edge1, x) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Field-plot colour for a ground cell: a patchwork of greens, wheat and
// ploughed earth that stays fixed per cell.
export function fieldColor(cellX, cellZ) {
  const h = hash2(cellX, cellZ);
  if (h < 0.42) return '#5d8f3e';
  if (h < 0.62) return '#79a84b';
  if (h < 0.78) return '#c2a356';
  if (h < 0.9) return '#8a6b42';
  return '#4e7d38';
}
