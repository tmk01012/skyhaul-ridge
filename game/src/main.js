// SKYHAUL RIDGE — game shell: states, loop, overlays.
// States: title (the valley drifts by behind the name), flying (the
// sortie itself), landed and crashed (the debrief). The screenshot
// scenes (?shot=) render one staged frame through the same path.

import { createPlane, stepPlane } from './flight.js';
import { createSortie, updateSortie, scoreSortie } from './missions.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawScene, VIEW_W, VIEW_H } from './render.js';
import { drawHud } from './hud.js';
import { setupShot } from './shots.js';
import { valleyCenterX } from './terrain.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();

const shotName = new URLSearchParams(location.search).get('shot');

let mode = 'title';
let plane = createPlane();
let sortie = createSortie();
let clock = 0;
let lastRingCount = 0;
let stallBeepAt = 0;
let titlePlane = scenicPlane();

function scenicPlane() {
  const p = createPlane();
  p.z = 500; p.alt = 195; p.speed = 47; p.throttle = 0.66;
  return p;
}

function startSortie() {
  plane = createPlane();
  sortie = createSortie();
  lastRingCount = 0;
  mode = 'flying';
  audio.ensure();
}

function finishRun(outcome, touchdown) {
  sortie.finished = true;
  sortie.outcome = outcome;
  sortie.touchdown = touchdown || null;
  mode = outcome === 'landed' ? 'landed' : 'crashed';
  if (outcome === 'crashed') audio.crash();
}

function step(dt) {
  clock += dt;
  if (mode === 'title') {
    // The valley drifts past behind the title: the plane holds the
    // river line on a gentle scenic cruise, looping before the strip.
    titlePlane.z += titlePlane.speed * dt;
    titlePlane.x += (valleyCenterX(titlePlane.z) - 40 - titlePlane.x) * dt * 0.4;
    titlePlane.roll = Math.sin(clock * 0.35) * 0.16;
    titlePlane.pitch = 0.03 + Math.sin(clock * 0.5) * 0.012;
    titlePlane.propPhase += dt * 30;
    if (titlePlane.z > 7600) titlePlane = scenicPlane();
    if (input.consumePressed('Enter') || input.consumePressed('MouseDown')) startSortie();
    return;
  }
  if (mode === 'landed' || mode === 'crashed') {
    if (input.consumePressed('Enter') || input.consumePressed('KeyR')) {
      mode = 'title';
      titlePlane = scenicPlane();
    }
    return;
  }
  // flying
  const ctl = input.poll();
  if (input.consumePressed('KeyG')) plane.gearDown = !plane.gearDown;
  const before = sortie.ringScores.length;
  const events = stepPlane(plane, ctl, dt);
  updateSortie(sortie, plane, dt);
  if (sortie.ringScores.length > before) {
    const gained = sortie.ringScores[sortie.ringScores.length - 1];
    if (gained > 0) audio.ring(); else audio.miss();
  }
  if (plane.stalled && clock - stallBeepAt > 0.55) { audio.stall(); stallBeepAt = clock; }
  audio.update(plane, true);
  // A touchdown is not the end of the landing: the plane rolls out on
  // the grass, braking, and only a stopped plane earns its debrief.
  // Running off the end or veering into the slope still ends the run.
  if (events.touchedDown && !sortie.touchdown) {
    audio.touchdown(false);
    sortie.touchdown = { sink: events.touchedDown.sink, speed: events.touchedDown.speed, hard: false };
  } else if (events.hardLanding && !sortie.touchdown) {
    audio.touchdown(true);
    sortie.touchdown = { sink: events.hardLanding.sink, speed: events.hardLanding.speed, hard: true };
  } else if (events.crashed) {
    finishRun('crashed', null);
  }
  if (plane.onGround && sortie.touchdown && plane.speed <= 0.4 && !sortie.finished) {
    finishRun('landed', sortie.touchdown);
  }
  void lastRingCount;
}

function liveScore() {
  return sortie.ringScores.reduce((a, b) => a + b, 0);
}

function render() {
  if (mode === 'title') {
    drawScene(ctx, titlePlane, createSortie(), clock);
    drawTitleOverlay(ctx);
    return;
  }
  drawScene(ctx, plane, sortie, clock);
  drawHud(ctx, plane, sortie, liveScore(), clock);
  if (mode === 'landed' || mode === 'crashed') drawDebrief(ctx);
}

function drawTitleOverlay(c) {
  c.fillStyle = 'rgba(10,16,24,0.34)';
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  c.textAlign = 'center';
  c.fillStyle = '#ffb35c';
  c.font = '800 84px Verdana, sans-serif';
  c.fillText('SKYHAUL RIDGE', VIEW_W / 2, 218);
  c.fillStyle = '#eaf4ff';
  c.font = '600 25px Verdana, sans-serif';
  c.fillText('One valley. Six rings. One grass strip. No second chances.', VIEW_W / 2, 262);
  c.fillStyle = 'rgba(14,20,28,0.78)';
  roundRectPath(c, VIEW_W / 2 - 330, 300, 660, 208, 14);
  c.fill();
  c.fillStyle = '#cfe0ee';
  c.font = '600 20px Verdana, sans-serif';
  c.textAlign = 'left';
  const lines = [
    '↑ / ↓ or mouse — pitch        ← / → or mouse — bank',
    'E / Q, Shift / Ctrl, wheel — throttle   G — gear (drag!)',
    'Thread the rings in order, watch the fuel,',
    'then land soft on the strip by the lake.',
    'Stall it, starve it or meet a ridge — the run is over.',
  ];
  lines.forEach((line, i) => c.fillText(line, VIEW_W / 2 - 292, 344 + i * 34));
  c.textAlign = 'center';
  c.fillStyle = '#ffd94d';
  c.font = '800 27px Verdana, sans-serif';
  c.fillText('ENTER — TAKE OFF', VIEW_W / 2, 566);
}

function drawDebrief(c) {
  const s = scoreSortie(sortie, plane);
  const landed = sortie.outcome === 'landed';
  c.fillStyle = 'rgba(10,16,24,0.45)';
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  c.fillStyle = 'rgba(14,20,28,0.92)';
  roundRectPath(c, VIEW_W / 2 - 320, 148, 640, 400, 16);
  c.fill();
  c.strokeStyle = landed ? '#7ee2a0' : '#ff5347';
  c.lineWidth = 2.5;
  roundRectPath(c, VIEW_W / 2 - 320, 148, 640, 400, 16);
  c.stroke();
  c.textAlign = 'center';
  c.fillStyle = landed ? '#7ee2a0' : '#ff5347';
  c.font = '800 42px Verdana, sans-serif';
  c.fillText(landed ? 'FREIGHT DELIVERED' : 'DOWN IN THE VALLEY', VIEW_W / 2, 214);
  c.fillStyle = '#eaf4ff';
  c.font = '600 21px Verdana, sans-serif';
  const rows = [
    `Rings threaded: ${sortie.ringsHit} of 6 — ${s.ringPoints} pts`,
    `Landing: ${s.landing} pts`,
    `Time bonus: ${s.timeBonus} pts`,
    `Fuel remaining: ${Math.round(plane.fuel)}% · Damage: ${Math.round(plane.damage)}%`,
  ];
  rows.forEach((row, i) => c.fillText(row, VIEW_W / 2, 272 + i * 36));
  c.fillStyle = '#ffd94d';
  c.font = '800 34px Verdana, sans-serif';
  c.fillText(`TOTAL ${s.total}`, VIEW_W / 2, 428);
  c.fillStyle = '#cfe0ee';
  c.font = '600 17px Verdana, sans-serif';
  wrapText(c, s.landingNote, VIEW_W / 2, 466, 560, 24);
  c.fillStyle = '#93a7ba';
  c.font = '600 16px Verdana, sans-serif';
  c.fillText('ENTER — back to the title', VIEW_W / 2, 524);
}

function wrapText(c, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (c.measureText(test).width > maxWidth && line) {
      c.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else line = test;
  }
  if (line) c.fillText(line, x, yy);
}

function roundRectPath(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.arcTo(x + w, y, x + w, y + r, r);
  c.lineTo(x + w, y + h - r);
  c.arcTo(x + w, y + h, x + w - r, y + h, r);
  c.lineTo(x + r, y + h);
  c.arcTo(x, y + h, x, y + h - r, r);
  c.lineTo(x, y + r);
  c.arcTo(x, y, x + r, y, r);
  c.closePath();
}

if (shotName) {
  const staged = setupShot(shotName);
  plane = staged.plane;
  sortie = staged.sortie;
  clock = staged.t;
  mode = staged.mode;
  drawScene(ctx, plane, sortie, clock);
  if (staged.mode === 'title') {
    drawTitleOverlay(ctx);
  } else {
    drawHud(ctx, plane, sortie, liveScore(), clock);
    if (staged.mode === 'landed') drawDebrief(ctx);
  }
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(dt);
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
