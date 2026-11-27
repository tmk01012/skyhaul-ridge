// SKYHAUL RIDGE — instruments and HUD.
// A real panel, not floating numbers: an airspeed tape, an altimeter
// tape, a gyro horizon that rolls and pitches with the plane, a
// compass strip, throttle and fuel gauges, a gear light and warning
// captions that mean what they say (STALL, TERRAIN, LOW FUEL). The
// mission banner and the guide arrow keep the next objective in view.

import { VIEW_W, VIEW_H } from './render.js';
import { heightAboveGround, STALL_SPEED } from './flight.js';
import { nextObjective } from './missions.js';
import { valleyCenterX, RUNWAY_Z, RINGS } from './terrain.js';

const PANEL_Y = VIEW_H - 128;

export function drawHud(ctx, plane, sortie, score, t) {
  drawCompass(ctx, plane);
  drawMissionBanner(ctx, plane, sortie);
  drawScoreChip(ctx, score, plane);
  drawPanel(ctx, plane, t);
  drawWarnings(ctx, plane, t);
  drawMessages(ctx, sortie);
}

function panelBox(ctx, x, w) {
  ctx.fillStyle = 'rgba(16,20,26,0.88)';
  ctx.strokeStyle = 'rgba(140,170,200,0.5)';
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, x, PANEL_Y + 10, w, 108, 10);
  ctx.fill();
  ctx.stroke();
}

function drawPanel(ctx, plane, t) {
  ctx.fillStyle = 'rgba(10,13,18,0.55)';
  ctx.fillRect(0, PANEL_Y, VIEW_W, 128);
  drawTape(ctx, plane, 24, 'AIRSPEED', Math.round(plane.speed * 1.944), 'KT', plane.speed < STALL_SPEED ? '#ff5347' : '#7ee2a0');
  drawHorizon(ctx, plane, 300, PANEL_Y + 64);
  drawTape(ctx, plane, 478, 'ALTITUDE', Math.round(plane.alt * 3.281), 'FT', '#ffd94d');
  drawVsiFuel(ctx, plane, 690);
  drawThrottleGear(ctx, plane, 950, t);
  drawRadarAlt(ctx, plane, 1130);
}

// A scrolling tape readout: current value big, neighbours small.
function drawTape(ctx, plane, x, label, value, unit, color) {
  panelBox(ctx, x, 150);
  ctx.fillStyle = '#93a7ba';
  ctx.font = '600 12px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + 75, PANEL_Y + 30);
  ctx.fillStyle = color;
  ctx.font = '700 40px Verdana, sans-serif';
  ctx.fillText(String(value), x + 75, PANEL_Y + 74);
  ctx.fillStyle = '#93a7ba';
  ctx.font = '600 12px Verdana, sans-serif';
  ctx.fillText(unit, x + 75, PANEL_Y + 96);
  void plane;
}

// The gyro horizon: sky and ground discs turning with the bank and
// sliding with the pitch, a fixed aircraft symbol in the middle.
function drawHorizon(ctx, plane, cx, cy) {
  panelBox(ctx, cx - 82, 164);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy + 6, 40, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * 130;
  ctx.fillStyle = '#4a90c4';
  ctx.fillRect(-60, -60 + pitchPx, 120, 60);
  ctx.fillStyle = '#8a6844';
  ctx.fillRect(-60, pitchPx, 120, 62);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.5;
  for (const off of [-24, -12, 12, 24]) {
    ctx.beginPath();
    ctx.moveTo(off % 24 === 0 ? -14 : -9, pitchPx + off);
    ctx.lineTo(off % 24 === 0 ? 14 : 9, pitchPx + off);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-60, pitchPx - 1, 120, 2);
  ctx.restore();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy); ctx.lineTo(cx - 8, cy); ctx.lineTo(cx - 8, cy + 7);
  ctx.moveTo(cx + 26, cy); ctx.lineTo(cx + 8, cy); ctx.lineTo(cx + 8, cy + 7);
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#93a7ba';
  ctx.font = '600 12px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', cx, PANEL_Y + 26);
}

function drawVsiFuel(ctx, plane, x) {
  panelBox(ctx, x, 200);
  ctx.fillStyle = '#93a7ba';
  ctx.font = '600 12px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('VERT SPEED', x + 16, PANEL_Y + 30);
  ctx.fillStyle = plane.verticalSpeed < -3 ? '#ff9a2e' : '#7ee2a0';
  ctx.font = '700 26px Verdana, sans-serif';
  const fpm = Math.round(plane.verticalSpeed * 196.85 / 10) * 10;
  ctx.fillText(`${fpm > 0 ? '+' : ''}${fpm} FPM`, x + 16, PANEL_Y + 62);
  // Fuel bar: green, amber under a quarter, red under a tenth.
  ctx.fillStyle = '#93a7ba';
  ctx.font = '600 12px Verdana, sans-serif';
  ctx.fillText(`FUEL ${Math.round(plane.fuel)}%`, x + 16, PANEL_Y + 84);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  roundRectPath(ctx, x + 88, PANEL_Y + 74, 96, 12, 6);
  ctx.fill();
  ctx.fillStyle = plane.fuel < 10 ? '#ff5347' : plane.fuel < 25 ? '#ff9a2e' : '#7ee2a0';
  if (plane.fuel > 0.5) {
    roundRectPath(ctx, x + 88, PANEL_Y + 74, Math.max(10, 96 * plane.fuel / 100), 12, 6);
    ctx.fill();
  }
}

function drawThrottleGear(ctx, plane, x, t) {
  panelBox(ctx, x, 150);
  ctx.fillStyle = '#93a7ba';
  ctx.font = '600 12px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('THROTTLE', x + 16, PANEL_Y + 30);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  roundRectPath(ctx, x + 16, PANEL_Y + 40, 118, 13, 6);
  ctx.fill();
  ctx.fillStyle = '#4db2ff';
  if (plane.throttle > 0.02) {
    roundRectPath(ctx, x + 16, PANEL_Y + 40, Math.max(10, 118 * plane.throttle), 13, 6);
    ctx.fill();
  }
  ctx.fillStyle = plane.gearDown ? '#7ee2a0' : '#ff9a2e';
  ctx.font = '700 17px Verdana, sans-serif';
  ctx.fillText(plane.gearDown ? 'GEAR ▼ DOWN' : 'GEAR ▲ UP', x + 16, PANEL_Y + 82);
  ctx.fillStyle = '#93a7ba';
  ctx.font = '600 11px Verdana, sans-serif';
  ctx.fillText('G toggles gear', x + 16, PANEL_Y + 100);
  void t;
}

function drawRadarAlt(ctx, plane, x) {
  panelBox(ctx, x, 126);
  const agl = Math.max(0, Math.round(heightAboveGround(plane) * 3.281));
  ctx.fillStyle = '#93a7ba';
  ctx.font = '600 12px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RADAR ALT', x + 63, PANEL_Y + 30);
  ctx.fillStyle = agl < 160 ? '#ff9a2e' : '#7ee2a0';
  ctx.font = '700 34px Verdana, sans-serif';
  ctx.fillText(String(agl), x + 63, PANEL_Y + 70);
  ctx.fillStyle = '#93a7ba';
  ctx.font = '600 12px Verdana, sans-serif';
  ctx.fillText('FT AGL', x + 63, PANEL_Y + 96);
}

function drawCompass(ctx, plane) {
  const headingDeg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  ctx.fillStyle = 'rgba(16,20,26,0.82)';
  roundRectPath(ctx, VIEW_W / 2 - 170, 12, 340, 40, 9);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.font = '700 21px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${String(Math.round(headingDeg)).padStart(3, '0')}°`, VIEW_W / 2, 40);
  ctx.fillStyle = '#cfe0ee';
  ctx.font = '600 13px Verdana, sans-serif';
  for (const off of [-120, -60, 60, 120]) {
    const d = ((Math.round(headingDeg) + off / 3 + 360) % 360);
    ctx.fillText(`${String(d).padStart(3, '0')}`, VIEW_W / 2 + off, 40);
  }
  ctx.fillStyle = '#ff5347';
  ctx.beginPath();
  ctx.moveTo(VIEW_W / 2 - 6, 54);
  ctx.lineTo(VIEW_W / 2 + 6, 54);
  ctx.lineTo(VIEW_W / 2, 62);
  ctx.closePath();
  ctx.fill();
}

function drawMissionBanner(ctx, plane, sortie) {
  const obj = nextObjective(sortie);
  const dist = Math.max(0, Math.round(obj.z - plane.z));
  const label = obj.kind === 'ring'
    ? `RING ${obj.index + 1} OF ${RINGS.length} — ${dist} M`
    : `RUNWAY — ${dist} M · GRASS STRIP`;
  ctx.fillStyle = 'rgba(16,20,26,0.82)';
  roundRectPath(ctx, 18, 12, 400, 40, 9);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.font = '700 17px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`▸ ${label}`, 32, 39);
  // Guide arrow: bearing of the objective relative to the nose.
  const bearing = Math.atan2(obj.x - plane.x, obj.z - plane.z) - plane.heading;
  const ax = 452, ay = 32;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(bearing);
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(8, 9);
  ctx.lineTo(0, 4);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  void valleyCenterX; void RUNWAY_Z;
}

function drawScoreChip(ctx, score, plane) {
  ctx.fillStyle = 'rgba(16,20,26,0.82)';
  roundRectPath(ctx, VIEW_W - 218, 12, 200, 40, 9);
  ctx.fill();
  ctx.fillStyle = '#7ee2a0';
  ctx.font = '700 17px Verdana, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`SCORE ${score}`, VIEW_W - 32, 39);
  void plane;
}

function drawWarnings(ctx, plane, t) {
  const warnings = [];
  if (plane.stalled) warnings.push('STALL');
  const agl = heightAboveGround(plane);
  if (agl < 26 && plane.verticalSpeed < -2.5 && !plane.onGround) warnings.push('TERRAIN');
  if (plane.fuel < 12 && plane.fuel > 0) warnings.push('LOW FUEL');
  if (plane.fuel <= 0) warnings.push('FUEL EMPTY — GLIDE');
  if (!warnings.length) return;
  if (Math.floor(t * 2.4) % 2 === 0) return; // the flash is the point
  ctx.fillStyle = '#ff5347';
  ctx.font = '800 30px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(warnings.join('  ·  '), VIEW_W / 2, 108);
}

function drawMessages(ctx, sortie) {
  ctx.textAlign = 'center';
  sortie.messages.forEach((m, i) => {
    const a = Math.max(0, 1 - m.t / 2.2);
    ctx.fillStyle = m.text.includes('MISSED') ? `rgba(255,83,71,${a})` : `rgba(126,226,160,${a})`;
    ctx.font = '800 27px Verdana, sans-serif';
    ctx.fillText(m.text, VIEW_W / 2, 150 + i * 36);
  });
}

function roundRectPath(ctx, x, y, w, h, r) {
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
