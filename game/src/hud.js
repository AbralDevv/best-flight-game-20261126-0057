// Glass-cockpit aviation HUD and interactive flight screens for SKYLINE COURIER:
// heading compass ribbon, airspeed knots tape, altimeter feet tape + VSI, pitch ladder & FPV,
// throttle quadrant, fuel & hull gauges, tactical archipelago radar, and briefing/debrief cards.

import {
  FLIGHT,
  GAME_SUBTITLE,
  GAME_TITLE,
  METERS_TO_FEET,
  MS_TO_FPM,
  MS_TO_KNOTS,
  SCREEN,
} from './config.js';
import { getActiveObjective, MISSIONS } from './missions.js';
import { roundRect } from './render.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function cardinalsForDeg(deg) {
  const d = ((Math.round(deg) % 360) + 360) % 360;
  if (d === 0) return 'N';
  if (d === 90) return 'E';
  if (d === 180) return 'S';
  if (d === 270) return 'W';
  return String(d).padStart(3, '0');
}

function drawGlassPanel(ctx, x, y, w, h, radius = 8, border = 'rgba(130, 214, 245, 0.36)') {
  ctx.fillStyle = 'rgba(9, 20, 34, 0.72)';
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.25;
  roundRect(ctx, x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();
}

/** Center lightweight artificial horizon pitch ladder and winged Flight Path Vector. */
function drawAttitudeAndFpv(ctx, width, height, plane) {
  const cx = width * 0.5;
  const cy = height * 0.44;

  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 170, cy - 125, 340, 250);
  ctx.clip();

  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll);

  const pxPerDeg = 5.4;
  const pitchDeg = (plane.pitch * 180) / Math.PI;
  const offsetY = pitchDeg * pxPerDeg;

  ctx.strokeStyle = 'rgba(116, 255, 198, 0.52)';
  ctx.fillStyle = 'rgba(116, 255, 198, 0.72)';
  ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  ctx.lineWidth = 1.4;

  for (let deg = -20; deg <= 20; deg += 10) {
    const y = offsetY - deg * pxPerDeg;
    if (Math.abs(y) > 120) continue;
    const halfSpan = deg === 0 ? 74 : 44;
    const gap = 24;

    ctx.setLineDash(deg < 0 ? [6, 5] : []);
    ctx.beginPath();
    ctx.moveTo(-halfSpan, y);
    ctx.lineTo(-gap, y);
    ctx.moveTo(gap, y);
    ctx.lineTo(halfSpan, y);
    if (deg !== 0) {
      const tick = deg > 0 ? 7 : -7;
      ctx.moveTo(-halfSpan, y);
      ctx.lineTo(-halfSpan, y + tick);
      ctx.moveTo(halfSpan, y);
      ctx.lineTo(halfSpan, y + tick);
    }
    ctx.stroke();

    if (deg !== 0) {
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(Math.abs(deg)), -halfSpan - 6, y);
      ctx.textAlign = 'left';
      ctx.fillText(String(Math.abs(deg)), halfSpan + 6, y);
    }
  }
  ctx.setLineDash([]);
  ctx.restore();

  // Fixed boresight chevron + live Flight Path Vector (drifts with crosswind & climb/sink)
  const driftRad = Math.atan2(plane.vx, plane.vz) - plane.yaw;
  let normDrift = driftRad;
  while (normDrift > Math.PI) normDrift -= Math.PI * 2;
  while (normDrift < -Math.PI) normDrift += Math.PI * 2;
  const fpvX = clamp(cx + normDrift * 210, cx - 120, cx + 120);
  const fpvY = clamp(cy - (plane.vy / Math.max(20, plane.speed)) * 180, cy - 95, cy + 95);

  ctx.save();
  ctx.strokeStyle = 'rgba(132, 255, 206, 0.88)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(fpvX, fpvY, 7.5, 0, Math.PI * 2);
  ctx.moveTo(fpvX - 18, fpvY);
  ctx.lineTo(fpvX - 8, fpvY);
  ctx.moveTo(fpvX + 8, fpvY);
  ctx.lineTo(fpvX + 18, fpvY);
  ctx.moveTo(fpvX, fpvY - 8);
  ctx.lineTo(fpvX, fpvY - 15);
  ctx.stroke();
  ctx.restore();
}

/** Top-center sliding HEADING compass tape with golden target waypoint bug. */
function drawHeadingCompass(ctx, width, plane, objective) {
  const w = 360;
  const h = 48;
  const x = (width - w) * 0.5;
  const y = 14;
  drawGlassPanel(ctx, x, y, w, h, 8);

  const headingDeg = (((plane.yaw * 180) / Math.PI) % 360 + 360) % 360;
  const pxPerDeg = 3.2;
  const centerX = width * 0.5;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 8, y + 2, w - 16, h - 4);
  ctx.clip();

  const startDeg = Math.floor((headingDeg - 55) / 5) * 5;
  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  for (let d = startDeg; d <= headingDeg + 55; d += 5) {
    const sx = centerX + (d - headingDeg) * pxPerDeg;
    const isMajor = ((d % 30) + 30) % 30 === 0;
    const isMid = ((d % 15) + 15) % 15 === 0;
    ctx.strokeStyle = isMajor ? 'rgba(220, 246, 255, 0.92)' : 'rgba(146, 198, 224, 0.55)';
    ctx.lineWidth = isMajor ? 1.8 : 1;
    ctx.beginPath();
    ctx.moveTo(sx, y + h - 4);
    ctx.lineTo(sx, y + h - (isMajor ? 15 : isMid ? 11 : 8));
    ctx.stroke();

    if (isMajor && sx > x + 22 && sx < x + w - 22) {
      const lbl = cardinalsForDeg(d);
      ctx.fillStyle = lbl.length === 1 ? '#ffd86b' : '#dff4ff';
      ctx.fillText(lbl, sx, y + 6);
    }
  }

  // Golden target bearing bug on compass ribbon
  if (objective && objective.kind !== 'done') {
    let diff = objective.bearingDeg - headingDeg;
    while (diff > 180) diff -= 360;
    while (diff < -180) diff += 360;
    const bugX = clamp(centerX + diff * pxPerDeg, x + 16, x + w - 16);
    ctx.fillStyle = objective.kind === 'runway' ? '#58ff9a' : '#ffcf4d';
    ctx.beginPath();
    ctx.moveTo(bugX, y + h - 18);
    ctx.lineTo(bugX - 6, y + h - 8);
    ctx.lineTo(bugX + 6, y + h - 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Digital heading readout box centered below lubber triangle
  const boxW = 84;
  const boxH = 22;
  ctx.fillStyle = 'rgba(7, 17, 30, 0.94)';
  ctx.strokeStyle = '#73e5ff';
  ctx.lineWidth = 1.4;
  roundRect(ctx, centerX - boxW * 0.5, y + h - 5, boxW, boxH, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e8fbff';
  ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`HDG ${String(Math.round(headingDeg)).padStart(3, '0')}°`, centerX, y + h + 6);
}

/** Left-side vertical AIRSPEED (KNOTS) scrolling ladder with color speed arcs. */
function drawAirspeedTape(ctx, height, plane) {
  const w = 88;
  const h = 236;
  const x = 18;
  const y = Math.round(height * 0.5 - h * 0.5) - 18;
  drawGlassPanel(ctx, x, y, w, h, 8);

  const knots = plane.speed * MS_TO_KNOTS;
  const midY = y + h * 0.5;
  const pxPerKt = 2.6;

  // Header tag
  ctx.fillStyle = '#8ad6f5';
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SPEED · KT', x + w * 0.5, y + 14);

  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 4, y + 22, w - 8, h - 28);
  ctx.clip();

  // Speed envelope color strip along right inner edge
  const arcs = [
    { min: 0, max: 58, color: '#ff4d57' },    // stall red
    { min: 58, max: 92, color: '#e9f6ff' },   // safe landing white
    { min: 92, max: 165, color: '#3ee69a' },  // cruise green
    { min: 165, max: 220, color: '#ffb84d' }, // overspeed amber
  ];
  for (let i = 0; i < arcs.length; i += 1) {
    const yTop = midY - (arcs[i].max - knots) * pxPerKt;
    const yBot = midY - (arcs[i].min - knots) * pxPerKt;
    ctx.fillStyle = arcs[i].color;
    ctx.fillRect(x + w - 10, yTop, 4, yBot - yTop);
  }

  const startKt = Math.max(0, Math.floor((knots - 48) / 10) * 10);
  ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  for (let k = startKt; k <= knots + 48; k += 10) {
    const sy = midY - (k - knots) * pxPerKt;
    const major = k % 20 === 0;
    ctx.strokeStyle = major ? 'rgba(232, 249, 255, 0.88)' : 'rgba(148, 200, 224, 0.5)';
    ctx.lineWidth = major ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(x + w - 12, sy);
    ctx.lineTo(x + w - (major ? 22 : 18), sy);
    ctx.stroke();

    if (major) {
      ctx.fillStyle = '#d4eefc';
      ctx.fillText(String(k), x + w - 26, sy);
    }
  }
  ctx.restore();

  // Central digital KNOTS readout pointer box
  const borderCol = plane.stalling ? '#ff4d57' : plane.overSpeedWarn ? '#ffb84d' : '#6de6ff';
  ctx.fillStyle = 'rgba(6, 16, 28, 0.96)';
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 1.6;
  roundRect(ctx, x - 2, midY - 16, w - 8, 32, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = plane.stalling ? '#ff737b' : '#ffffff';
  ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.round(knots)), x + (w - 8) * 0.5 - 8, midY + 1);
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#8ad6f5';
  ctx.fillText('KT', x + w - 21, midY + 2);

  // Airbrake or stall annunciator pill right beneath the speed tape
  if (plane.stalling || plane.airbrake || plane.overSpeedWarn) {
    const label = plane.stalling ? 'STALL' : plane.overSpeedWarn ? 'OVERSPEED' : 'AIRBRAKE';
    const bg = plane.stalling ? 'rgba(220, 42, 54, 0.9)' : 'rgba(230, 148, 36, 0.9)';
    ctx.fillStyle = bg;
    roundRect(ctx, x, y + h + 8, w, 22, 5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w * 0.5, y + h + 19);
  }
}

/** Right-side vertical ALTIMETER (FEET) tape + AGL + Vertical Speed Indicator. */
function drawAltimeterTape(ctx, width, height, plane) {
  const w = 96;
  const h = 236;
  const x = width - w - 18;
  const y = Math.round(height * 0.5 - h * 0.5) - 18;
  drawGlassPanel(ctx, x, y, w, h, 8);

  const altFt = Math.max(0, plane.y * METERS_TO_FEET);
  const aglFt = Math.max(0, plane.agl * METERS_TO_FEET);
  const fpm = Math.round(plane.vy * MS_TO_FPM);
  const midY = y + h * 0.5;
  const pxPerFt = 0.42;

  ctx.fillStyle = '#8ad6f5';
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ALTITUDE · FT', x + w * 0.5, y + 14);

  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 4, y + 22, w - 8, h - 28);
  ctx.clip();

  const startFt = Math.max(0, Math.floor((altFt - 260) / 50) * 50);
  ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  for (let ft = startFt; ft <= altFt + 260; ft += 50) {
    const sy = midY - (ft - altFt) * pxPerFt;
    const major = ft % 100 === 0;
    ctx.strokeStyle = major ? 'rgba(232, 249, 255, 0.88)' : 'rgba(148, 200, 224, 0.5)';
    ctx.lineWidth = major ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(x + 8, sy);
    ctx.lineTo(x + (major ? 20 : 15), sy);
    ctx.stroke();

    if (major) {
      ctx.fillStyle = '#d4eefc';
      ctx.fillText(String(ft), x + 24, sy);
    }
  }
  ctx.restore();

  // Digital ALTITUDE readout box
  const borderCol = plane.terrainWarn ? '#ff4d57' : '#6de6ff';
  ctx.fillStyle = 'rgba(6, 16, 28, 0.96)';
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 1.6;
  roundRect(ctx, x + 8, midY - 16, w - 6, 32, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = plane.terrainWarn ? '#ff7d82' : '#ffffff';
  ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.round(altFt)), x + w * 0.5 - 4, midY + 1);
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#8ad6f5';
  ctx.fillText('FT', x + w - 12, midY + 2);

  // Compact AGL + VSI readout strip beneath the altimeter
  drawGlassPanel(ctx, x, y + h + 8, w, 40, 6);
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#92cce8';
  ctx.fillText('AGL', x + 8, y + h + 21);
  ctx.textAlign = 'right';
  ctx.fillStyle = aglFt < 70 && !plane.onGround ? '#ffd166' : '#e8f9ff';
  ctx.fillText(`${Math.round(aglFt)} FT`, x + w - 8, y + h + 21);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#92cce8';
  ctx.fillText('VSI', x + 8, y + h + 37);
  ctx.textAlign = 'right';
  ctx.fillStyle = fpm < -950 ? '#ff6d70' : '#a9f5cb';
  const sign = fpm >= 0 ? '+' : '';
  ctx.fillText(`${sign}${fpm}`, x + w - 8, y + h + 37);
}

/** Bottom-left engine/systems cluster: THROTTLE lever, FUEL gauge, HULL integrity, and WIND vector. */
function drawSystemsCluster(ctx, height, plane, world) {
  const x = 18;
  const h = 114;
  const w = 296;
  const y = height - h - 16;
  drawGlassPanel(ctx, x, y, w, h, 10);

  // 1. Vertical THROTTLE quadrant column
  const thrX = x + 16;
  const thrY = y + 24;
  const thrW = 24;
  const thrH = 68;
  ctx.fillStyle = '#8ad6f5';
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THR', thrX + thrW * 0.5, y + 14);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  roundRect(ctx, thrX, thrY, thrW, thrH, 5);
  ctx.fill();

  const thrFillH = thrH * clamp(plane.throttle, 0, 1);
  const thrGrad = ctx.createLinearGradient(0, thrY + thrH, 0, thrY);
  thrGrad.addColorStop(0, '#36c9ff');
  thrGrad.addColorStop(0.65, '#42e89d');
  thrGrad.addColorStop(1, '#ffb648');
  ctx.fillStyle = thrGrad;
  roundRect(ctx, thrX + 2, thrY + thrH - thrFillH, thrW - 4, thrFillH, 3);
  ctx.fill();

  // Lever handle bar
  const knobY = thrY + thrH - thrFillH;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, thrX - 3, knobY - 3, thrW + 6, 6, 2);
  ctx.fill();

  ctx.fillStyle = '#eefaff';
  ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${Math.round(plane.throttle * 100)}%`, thrX + thrW * 0.5, y + h - 8);

  // 2. FUEL, HULL, and WIND horizontal rows
  const colX = x + 56;
  const barW = 148;

  // FUEL bar
  const fuelPct = clamp(plane.fuel, 0, 100);
  const fuelColor = fuelPct < 15 ? '#ff4d57' : fuelPct < 30 ? '#ffbc47' : '#40e8a4';
  ctx.textAlign = 'left';
  ctx.fillStyle = fuelPct < 20 ? '#ff7c82' : '#9dd6f2';
  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('FUEL', colX, y + 22);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${Math.round(fuelPct)}%`, colX + barW, y + 22);

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, colX, y + 28, barW, 12, 4);
  ctx.fill();
  ctx.fillStyle = fuelColor;
  roundRect(ctx, colX, y + 28, barW * (fuelPct / 100), 12, 4);
  ctx.fill();

  // HULL integrity bar
  const hullPct = clamp(plane.health, 0, 100);
  const hullColor = hullPct < 35 ? '#ff4d57' : hullPct < 70 ? '#ffbc47' : '#58d4ff';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9dd6f2';
  ctx.fillText('AIRFRAME', colX, y + 58);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${Math.round(hullPct)}%`, colX + barW, y + 58);

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, colX, y + 64, barW, 12, 4);
  ctx.fill();
  ctx.fillStyle = hullColor;
  roundRect(ctx, colX, y + 64, barW * (hullPct / 100), 12, 4);
  ctx.fill();

  // Fuel economy & safe landing reminder footer
  ctx.textAlign = 'left';
  ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9ac0d8';
  ctx.fillText(`BURN ${plane.fuelBurnRate.toFixed(1)}%/s · LAND <92 KT`, colX, y + 97);

  // 3. WIND directional dial on the right side of the systems panel
  const windCx = x + w - 42;
  const windCy = y + 48;
  const windR = 24;
  ctx.strokeStyle = 'rgba(130, 214, 245, 0.36)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(windCx, windCy, windR, 0, Math.PI * 2);
  ctx.stroke();

  const relWindAngle = Math.atan2(world.currentWindX, world.currentWindZ) - plane.yaw;
  ctx.save();
  ctx.translate(windCx, windCy);
  ctx.rotate(relWindAngle);
  ctx.strokeStyle = world.mission.weather === 'storm' ? '#ffbc47' : '#7ae9ff';
  ctx.fillStyle = world.mission.weather === 'storm' ? '#ffbc47' : '#7ae9ff';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.lineTo(0, -12);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.lineTo(-5, -6);
  ctx.lineTo(5, -6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const windKt = Math.round(world.currentWindSpeed * MS_TO_KNOTS);
  ctx.textAlign = 'center';
  ctx.fillStyle = world.mission.weather === 'storm' ? '#ffd166' : '#cbeeff';
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`WIND`, windCx, y + 86);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${windKt} KT`, windCx, y + 100);
}

/** Bottom-right circular archipelago MFD tactical radar (heading-up). */
function drawTacticalRadar(ctx, width, height, world, plane) {
  const r = 64;
  const cx = width - r - 20;
  const cy = height - r - 20;
  const range = 1450;
  const scale = (r - 8) / range;

  ctx.save();
  ctx.fillStyle = 'rgba(7, 19, 32, 0.78)';
  ctx.strokeStyle = 'rgba(116, 214, 248, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
  ctx.clip();

  // Range circles + crosshair
  ctx.strokeStyle = 'rgba(98, 178, 212, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2);
  ctx.moveTo(cx - r, cy);
  ctx.lineTo(cx + r, cy);
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx, cy + r);
  ctx.stroke();

  const cosY = Math.cos(plane.yaw);
  const sinY = Math.sin(plane.yaw);
  function toRadar(wx, wz) {
    const dx = wx - plane.x;
    const dz = wz - plane.z;
    const rx = dx * cosY - dz * sinY;
    const rz = dx * sinY + dz * cosY;
    return { x: cx + rx * scale, y: cy - rz * scale };
  }

  // Island silhouettes
  for (let i = 0; i < world.islands.length; i += 1) {
    const isl = world.islands[i];
    const p = toRadar(isl.x, isl.z);
    ctx.fillStyle = isl.isRunwayIsland ? 'rgba(98, 194, 134, 0.55)' : 'rgba(74, 158, 114, 0.38)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(3, isl.radius * scale), 0, Math.PI * 2);
    ctx.fill();
  }

  // Runway strip icon
  const rwStart = toRadar(
    world.runway.x - world.runway.sinH * 210,
    world.runway.z - world.runway.cosH * 210,
  );
  const rwEnd = toRadar(
    world.runway.x + world.runway.sinH * 210,
    world.runway.z + world.runway.cosH * 210,
  );
  ctx.strokeStyle = '#58ff9a';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(rwStart.x, rwStart.y);
  ctx.lineTo(rwEnd.x, rwEnd.y);
  ctx.stroke();

  // Remaining mission rings
  const activeRing = world.rings.find((ring) => !ring.cleared);
  for (let i = 0; i < world.rings.length; i += 1) {
    const ring = world.rings[i];
    if (ring.cleared) continue;
    const p = toRadar(ring.x, ring.z);
    const isNext = activeRing && ring.id === activeRing.id;
    ctx.fillStyle = isNext ? '#ffd86b' : '#7ae7ff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, isNext ? 4.5 : 2.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ownship triangle at center
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 7);
  ctx.lineTo(cx + 5, cy + 5);
  ctx.lineTo(cx, cy + 2);
  ctx.lineTo(cx - 5, cy + 5);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  ctx.fillStyle = '#92d6f4';
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RADAR · RWY', cx, cy + r + 12);
}

/** Top-left mission objective bar & top-right score/time telemetry strip. */
function drawTopTelemetry(ctx, width, world, plane, progress, objective, campaignScore, muted, screen) {
  // Top-left mission & objective card
  const lx = 18;
  const ly = 14;
  const lw = 382;
  const lh = 60;
  drawGlassPanel(ctx, lx, ly, lw, lh, 8);

  const m = world.mission;
  ctx.fillStyle = m.weather === 'storm' ? '#ffb75e' : '#ffd86b';
  ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${m.code} · ${m.name}  —  ${m.subtitle.toUpperCase()}`, lx + 12, ly + 18);

  const isComplete = screen === SCREEN.COMPLETE || screen === SCREEN.LANDED;
  ctx.fillStyle = isComplete ? '#6ef5b0' : '#ffffff';
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(isComplete ? `Sortie complete · Secured on ${world.runway.name}` : objective.label, lx + 12, ly + 37);

  ctx.fillStyle = '#9edaf4';
  ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    isComplete
      ? `Touchdown ${progress.landingTouchSpeedKt || 76} KT · Fuel remaining ${Math.round(plane.fuel)}%`
      : objective.sublabel,
    lx + 12,
    ly + 52,
  );

  // Top-right score & sortie status card
  const rw = 310;
  const rh = 60;
  const rx = width - rw - 18;
  const ry = 14;
  drawGlassPanel(ctx, rx, ry, rw, rh, 8);

  const liveScore = isComplete ? campaignScore : campaignScore + progress.ringScore;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8ad6f5';
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('SCORE', rx + 14, ry + 18);
  ctx.fillText('RINGS', rx + 114, ry + 18);
  ctx.fillText('TIME', rx + 190, ry + 18);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(liveScore.toLocaleString('en-US'), rx + 14, ry + 39);
  ctx.fillStyle = '#ffd86b';
  ctx.fillText(`${progress.ringsCleared}/${progress.ringsTotal}`, rx + 114, ry + 39);
  ctx.fillStyle = '#c8f2ff';
  ctx.fillText(formatTime(progress.elapsed), rx + 190, ry + 39);

  ctx.fillStyle = '#8ab6ce';
  ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`[P] PAUSE · [R] RESTART · [M] ${muted ? 'MUTED' : 'SFX ON'}`, rx + 14, ry + 54);

  // Transient flight callout banner (ring score pop, touchdown, warning — hidden on end debrief)
  if (!isComplete && plane.alertTimer > 0 && plane.alertText) {
    const bw = Math.max(260, ctx.measureText(plane.alertText).width + 90);
    const bx = (width - bw) * 0.5;
    const by = 92;
    const isDanger = plane.alertText.includes('HARD') || plane.alertText.includes('FUEL') || plane.alertText.includes('SCRAPE');
    drawGlassPanel(
      ctx,
      bx,
      by,
      bw,
      30,
      7,
      isDanger ? 'rgba(255, 100, 96, 0.85)' : 'rgba(255, 218, 108, 0.82)',
    );
    ctx.fillStyle = isDanger ? '#ff9d96' : '#ffe68e';
    ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(plane.alertText, width * 0.5, by + 15);
  }
}

/** Draw all live cockpit HUD instruments around the chase view. */
export function renderHud(ctx, width, height, state) {
  const { world, plane, progress, screen, campaignScore, muted } = state;
  const objective = getActiveObjective(world.mission, progress, world, plane);

  if (screen === SCREEN.PLAYING || screen === SCREEN.PAUSED) {
    drawAttitudeAndFpv(ctx, width, height, plane);
  }
  drawHeadingCompass(ctx, width, plane, objective);
  drawAirspeedTape(ctx, height, plane);
  drawAltimeterTape(ctx, width, height, plane);
  drawSystemsCluster(ctx, height, plane, world);
  drawTacticalRadar(ctx, width, height, world, plane);
  drawTopTelemetry(ctx, width, world, plane, progress, objective, campaignScore, muted, screen);
}

/**
 * Draw overlay UI cards (Title, Pause, Crashed, Mission Complete) and return clickable button hitboxes.
 * The Title card sits cleanly on the left so the cover screenshot shows the plane, ring, runway,
 * terrain, and every HUD instrument unobstructed!
 */
export function renderScreenOverlay(ctx, width, height, state) {
  const buttons = [];
  const { screen, selectedMissionIndex, progress, breakdown, plane, world, campaignScore, invertPitch } = state;

  if (screen === SCREEN.TITLE) {
    const px = 116;
    const py = 92;
    const pw = 330;
    const ph = 422;

    ctx.fillStyle = 'rgba(8, 19, 34, 0.84)';
    ctx.strokeStyle = 'rgba(130, 216, 248, 0.55)';
    ctx.lineWidth = 1.6;
    roundRect(ctx, px, py, pw, ph, 12);
    ctx.fill();
    ctx.stroke();

    // Accent stripe across top of dispatch card
    ctx.fillStyle = '#e85a40';
    roundRect(ctx, px + 16, py + 15, 52, 4, 2);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffd86b';
    ctx.font = '800 10.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('KESTREL AIR SERVICE · ARCHIPELAGO DISPATCH', px + 16, py + 26);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 27px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(GAME_TITLE, px + 16, py + 43);

    ctx.fillStyle = '#7ee4ff';
    ctx.font = '700 12.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${GAME_SUBTITLE} · 3-SORTIE CAMPAIGN`, px + 16, py + 76);

    // 3 selectable missions
    ctx.fillStyle = '#9cc6de';
    ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('SELECT SORTIE (KEYS 1–3 OR CLICK)', px + 16, py + 104);

    const cardTitles = [
      '1. RING RUN · Archipelago Slalom',
      '2. ISLAND HOP · Runway Landing',
      '3. STORM COURIER · Crosswind Run',
    ];
    for (let i = 0; i < MISSIONS.length; i += 1) {
      const by = py + 122 + i * 54;
      const bh = 46;
      const bw = pw - 32;
      const selected = i === selectedMissionIndex;

      ctx.fillStyle = selected ? 'rgba(42, 114, 158, 0.55)' : 'rgba(19, 38, 60, 0.72)';
      ctx.strokeStyle = selected ? '#ffd86b' : 'rgba(120, 186, 218, 0.3)';
      ctx.lineWidth = selected ? 1.8 : 1;
      roundRect(ctx, px + 16, by, bw, bh, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = selected ? '#ffd86b' : '#9ad8f2';
      ctx.font = '800 11.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(cardTitles[i], px + 25, by + 8);

      ctx.fillStyle = '#d3e9f6';
      ctx.font = '500 10.5px "Segoe UI", system-ui, sans-serif';
      const shortLine =
        i === 0
          ? '6 golden sky rings · clear morning · manage fuel'
          : i === 1
            ? '2 approach gates + runway flare landing (<92 KT)'
            : '5 storm rings · 22 KT crosswind · low fuel landing';
      ctx.fillText(shortLine, px + 25, by + 26);

      buttons.push({ id: `mission-${i}`, x: px + 16, y: by, w: bw, h: bh });
    }

    // Compact controls guide
    const ctrlY = py + 292;
    ctx.fillStyle = '#9cc6de';
    ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('FLIGHT CONTROLS', px + 16, ctrlY);

    ctx.fillStyle = '#e4f4fc';
    ctx.font = '600 10.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('WASD / Arrows : Pitch & Bank · Mouse : Gentle Steer', px + 16, ctrlY + 17);
    ctx.fillText('Shift / Ctrl : Throttle Up/Down · Space : Airbrake', px + 16, ctrlY + 34);
    ctx.fillStyle = '#9acae3';
    ctx.fillText(
      `P : Pause · R : Restart · I : Pitch ${invertPitch ? 'Inverted' : 'Normal'} · M : Audio`,
      px + 16,
      ctrlY + 51,
    );

    // Primary START CTA button
    const btnX = px + 16;
    const btnY = py + ph - 50;
    const btnW = pw - 32;
    const btnH = 38;
    const btnGrad = ctx.createLinearGradient(btnX, btnY, btnX + btnW, btnY);
    btnGrad.addColorStop(0, '#f0673a');
    btnGrad.addColorStop(1, '#f4a938');
    ctx.fillStyle = btnGrad;
    roundRect(ctx, btnX, btnY, btnW, btnH, 8);
    ctx.fill();

    ctx.fillStyle = '#111a26';
    ctx.font = '900 13.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TAKE OFF — PRESS ENTER OR CLICK', btnX + btnW * 0.5, btnY + btnH * 0.5 + 1);
    buttons.push({ id: 'start', x: btnX, y: btnY, w: btnW, h: btnH });
  } else if (screen === SCREEN.PAUSED) {
    const pw = 360;
    const ph = 188;
    const px = (width - pw) * 0.5;
    const py = (height - ph) * 0.5;
    drawGlassPanel(ctx, px, py, pw, ph, 12, 'rgba(130, 218, 250, 0.72)');

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffd86b';
    ctx.font = '900 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('FLIGHT PAUSED', width * 0.5, py + 24);

    ctx.fillStyle = '#d7effa';
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${world.mission.code} · ${world.mission.name}`, width * 0.5, py + 58);
    ctx.fillStyle = '#9ec6dc';
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Press P to Resume · R to Restart · Enter for Menu', width * 0.5, py + 86);

    const bw = 146;
    const bh = 38;
    ctx.fillStyle = '#42d49a';
    roundRect(ctx, px + 26, py + ph - 58, bw, bh, 7);
    ctx.fill();
    ctx.fillStyle = '#091a28';
    ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('RESUME (P)', px + 26 + bw * 0.5, py + ph - 39);
    buttons.push({ id: 'resume', x: px + 26, y: py + ph - 58, w: bw, h: bh });

    ctx.fillStyle = '#f28b3c';
    roundRect(ctx, px + pw - bw - 26, py + ph - 58, bw, bh, 7);
    ctx.fill();
    ctx.fillStyle = '#091a28';
    ctx.fillText('RESTART (R)', px + pw - bw - 26 + bw * 0.5, py + ph - 39);
    buttons.push({ id: 'restart', x: px + pw - bw - 26, y: py + ph - 58, w: bw, h: bh });
  } else if (screen === SCREEN.CRASHED) {
    const pw = 430;
    const ph = 248;
    const px = (width - pw) * 0.5;
    const py = (height - ph) * 0.5 - 12;

    ctx.fillStyle = 'rgba(20, 10, 14, 0.88)';
    ctx.strokeStyle = 'rgba(255, 92, 86, 0.85)';
    ctx.lineWidth = 2;
    roundRect(ctx, px, py, pw, ph, 12);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ff6a64';
    ctx.font = '900 26px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('AIRCRAFT LOST — SORTIE FAILED', width * 0.5, py + 22);

    ctx.fillStyle = '#ffd59e';
    ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(plane.crashCause || 'CRITICAL AIRFRAME IMPACT', width * 0.5, py + 64);

    ctx.fillStyle = '#d3e4ef';
    ctx.font = '600 12.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      `Rings Cleared: ${progress.ringsCleared}/${progress.ringsTotal}   ·   Fuel Left: ${Math.round(plane.fuel)}%   ·   Time: ${formatTime(progress.elapsed)}`,
      width * 0.5,
      py + 104,
    );
    ctx.fillStyle = '#9bb8cc';
    ctx.fillText(
      'Tip: Keep approach speed under 92 KT with Ctrl + Space airbrake and wings level.',
      width * 0.5,
      py + 136,
    );

    const bw = 176;
    const bh = 40;
    ctx.fillStyle = '#f26d44';
    roundRect(ctx, px + 30, py + ph - 62, bw, bh, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('RETRY MISSION (R)', px + 30 + bw * 0.5, py + ph - 42);
    buttons.push({ id: 'restart', x: px + 30, y: py + ph - 62, w: bw, h: bh });

    ctx.fillStyle = 'rgba(130, 214, 245, 0.2)';
    ctx.strokeStyle = 'rgba(130, 214, 245, 0.65)';
    ctx.lineWidth = 1.4;
    roundRect(ctx, px + pw - bw - 30, py + ph - 62, bw, bh, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dff6ff';
    ctx.fillText('DISPATCH MENU', px + pw - bw - 30 + bw * 0.5, py + ph - 42);
    buttons.push({ id: 'menu', x: px + pw - bw - 30, y: py + ph - 62, w: bw, h: bh });
  } else if (screen === SCREEN.COMPLETE || screen === SCREEN.LANDED) {
    const pw = 456;
    const ph = 316;
    const px = (width - pw) * 0.5;
    const py = 92;

    ctx.fillStyle = 'rgba(8, 20, 34, 0.88)';
    ctx.strokeStyle = 'rgba(255, 216, 107, 0.85)';
    ctx.lineWidth = 2;
    roundRect(ctx, px, py, pw, ph, 12);
    ctx.fill();
    ctx.stroke();

    const isLast = world.mission.number >= MISSIONS.length;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#62f2aa';
    ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      isLast ? 'ALL 3 SORTIES DELIVERED · ARCHIPELAGO RUN COMPLETE' : `${world.mission.code} COMPLETE · LOGBOOK VERIFIED`,
      px + 24,
      py + 18,
    );

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${world.mission.name} CLEARED`, px + 24, py + 36);

    // Aviation Grade badge on top-right
    const grade = breakdown ? breakdown.grade : 'A';
    ctx.fillStyle = grade === 'S' ? '#ffd86b' : grade === 'A' ? '#58f2a6' : '#7ae3ff';
    roundRect(ctx, px + pw - 72, py + 18, 48, 48, 10);
    ctx.fill();
    ctx.fillStyle = '#091826';
    ctx.font = '900 26px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(grade, px + pw - 48, py + 43);

    // Score breakdown rows
    const rows = [
      ['Sky Rings Bonus', `+${(breakdown?.ringScore ?? 0).toLocaleString('en-US')}`, '#ffe58f'],
      [
        world.mission.requireLanding
          ? `Runway Landing (${progress.landingTouchSpeedKt || 74} KT · ${progress.landingCenterOffset}m off CL)`
          : 'Clean Sortie Bonus',
        `+${(breakdown?.landingScore ?? 0).toLocaleString('en-US')}`,
        '#7ef5ba',
      ],
      ['Time & Fuel Efficiency', `+${((breakdown?.timeScore ?? 0) + (breakdown?.fuelScore ?? 0)).toLocaleString('en-US')}`, '#9ce6ff'],
      [
        `Airframe Damage Penalty (${breakdown?.damagePct ?? 0}%)`,
        `-${(breakdown?.damagePenalty ?? 0).toLocaleString('en-US')}`,
        (breakdown?.damagePenalty ?? 0) > 0 ? '#ff8078' : '#96b8cc',
      ],
    ];

    let ry = py + 82;
    ctx.textBaseline = 'middle';
    for (let i = 0; i < rows.length; i += 1) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      roundRect(ctx, px + 22, ry, pw - 44, 28, 5);
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#d8eef9';
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(rows[i][0], px + 34, ry + 14);

      ctx.textAlign = 'right';
      ctx.fillStyle = rows[i][2];
      ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(rows[i][1], px + pw - 34, ry + 14);
      ry += 33;
    }

    // Total line
    ctx.strokeStyle = 'rgba(130, 214, 245, 0.35)';
    ctx.beginPath();
    ctx.moveTo(px + 24, ry + 4);
    ctx.lineTo(px + pw - 24, ry + 4);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#92d6f4';
    ctx.font = '800 12.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('SORTIE TOTAL  /  CAMPAIGN TOTAL', px + 26, ry + 22);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd86b';
    ctx.font = '900 17px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      `${(breakdown?.totalScore ?? 0).toLocaleString('en-US')}  /  ${campaignScore.toLocaleString('en-US')}`,
      px + pw - 26,
      ry + 22,
    );

    // Buttons
    const bw = 192;
    const bh = 38;
    const btnGrad = ctx.createLinearGradient(px + 24, 0, px + 24 + bw, 0);
    btnGrad.addColorStop(0, '#44df9c');
    btnGrad.addColorStop(1, '#4bc4f5');
    ctx.fillStyle = btnGrad;
    roundRect(ctx, px + 24, py + ph - 52, bw, bh, 8);
    ctx.fill();
    ctx.fillStyle = '#081826';
    ctx.font = '900 12.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isLast ? 'PLAY CAMPAIGN AGAIN (ENTER)' : 'NEXT MISSION (ENTER)', px + 24 + bw * 0.5, py + ph - 33);
    buttons.push({ id: 'next', x: px + 24, y: py + ph - 52, w: bw, h: bh });

    ctx.fillStyle = 'rgba(130, 214, 245, 0.16)';
    ctx.strokeStyle = 'rgba(130, 214, 245, 0.6)';
    ctx.lineWidth = 1.4;
    roundRect(ctx, px + pw - bw - 24, py + ph - 52, bw, bh, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e5f8ff';
    ctx.fillText('FLY AGAIN (R)', px + pw - bw - 24 + bw * 0.5, py + ph - 33);
    buttons.push({ id: 'restart', x: px + pw - bw - 24, y: py + ph - 52, w: bw, h: bh });
  }

  return buttons;
}
