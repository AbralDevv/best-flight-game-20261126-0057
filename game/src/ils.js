import { clamp, font } from './config.js';
import { roundRect } from './render.js';
import { getPapiStatus, getRunwayLocal } from './world.js';

export function computeILSDeviation(runway, plane) {
 const papi = getPapiStatus(runway, plane);
 const loc = getRunwayLocal(runway, plane.x, plane.z);
 const aim = runway.papiAimPos || runway.thresholdPos;
 const dist = Math.max(40, Math.hypot(plane.x - aim.x, plane.z - aim.z));
 const locDeg = (Math.atan2(-loc.lateral, dist) * 180) / Math.PI;
 const locNorm = clamp(locDeg / 6, -1, 1);
 const targetGs = 5.1;
 const gsDiffDeg = papi.glideAngleDeg - targetGs;
 const gsNorm = clamp(gsDiffDeg / 2.2, -1, 1);
 const onLoc = Math.abs(locDeg) <= 1.8;
 const onGs = papi.status === 'ON GLIDE';
 return {
  freq: '109.9', locDeg, locNorm, gsDeg: papi.glideAngleDeg, gsDiffDeg, gsNorm,
  onLoc, onGs, captured: onLoc && onGs, lateralM: loc.lateral, distM: dist, papi,
 };
}

export function drawILSIndicator(ctx, width, height, world, plane) {
 const ils = computeILSDeviation(world.runway, plane);
 const compact = width < 820;
 const pw = compact ? 150 : 182;
 const ph = compact ? 162 : 198;
 const px = compact ? Math.max(12, width - pw - 12) : Math.min(width - 130 - pw, width - 306);
 const py = compact ? 170 : Math.round(height * 0.5 - ph * 0.5) - 18;
 const sc = compact ? 52 : 66;
 const cx = px + pw * 0.5 - 8;
 const cy = py + (compact ? 92 : 108);
 const span = sc * 0.72;

 ctx.save();
 ctx.fillStyle = 'rgba(7,16,30,0.92)';
 ctx.strokeStyle = ils.captured ? 'rgba(88,255,164,0.95)' : 'rgba(255,98,224,0.92)';
 ctx.lineWidth = 2.2;
 roundRect(ctx, px, py, pw, ph, 10);
 ctx.fill(); ctx.stroke();

 ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
 ctx.fillStyle = '#ff7cf0';
 ctx.font = font(900, compact ? 14 : 17);
 ctx.fillText(`ILS ${ils.freq}`, px + pw * 0.5, py + 17);

 const st = ils.captured ? 'LOC · GS CAPTURED' : ils.onGs ? 'ON GS · ALIGN LOC' : ils.papi.status === 'HIGH' ? 'GS HIGH · PITCH DN' : 'GS LOW · ADD PWR';
 ctx.fillStyle = ils.captured ? '#72ffb8' : '#ffd878';
 ctx.font = font(800, compact ? 9.5 : 10.5);
 ctx.fillText(st, px + pw * 0.5, py + 34);

 ctx.fillStyle = 'rgba(4,11,22,0.95)';
 ctx.strokeStyle = 'rgba(126,214,248,0.5)';
 ctx.lineWidth = 1.4;
 roundRect(ctx, cx - sc * 0.85, cy - sc * 0.82, sc * 1.7, sc * 1.64, 8);
 ctx.fill(); ctx.stroke();

 ctx.strokeStyle = 'rgba(130,214,245,0.32)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
 ctx.beginPath(); ctx.moveTo(cx - sc * 0.76, cy); ctx.lineTo(cx + sc * 0.76, cy); ctx.moveTo(cx, cy - sc * 0.74); ctx.lineTo(cx, cy + sc * 0.74); ctx.stroke();
 ctx.setLineDash([]);

 const locY = cy + sc * 0.64;
 const gsX = cx + sc * 0.68;
 for (const k of [-1, -0.5, 0.5, 1]) {
  ctx.fillStyle = 'rgba(220,244,255,0.85)';
  ctx.beginPath(); ctx.arc(cx + k * span, locY, 2.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(gsX, cy + k * span, 2.3, 0, Math.PI * 2); ctx.fill();
 }

 const locX = cx + ils.locNorm * span;
 const gsY = cy + ils.gsNorm * span;

 ctx.strokeStyle = 'rgba(255,96,228,0.38)'; ctx.lineWidth = 5;
 ctx.beginPath(); ctx.moveTo(locX, cy - sc * 0.7); ctx.lineTo(locX, locY - 5); ctx.moveTo(cx - sc * 0.72, gsY); ctx.lineTo(gsX - 5, gsY); ctx.stroke();
 ctx.strokeStyle = '#ff6ae8'; ctx.lineWidth = 2.4;
 ctx.beginPath(); ctx.moveTo(locX, cy - sc * 0.7); ctx.lineTo(locX, locY - 5); ctx.moveTo(cx - sc * 0.72, gsY); ctx.lineTo(gsX - 5, gsY); ctx.stroke();

 const dR = compact ? 6.5 : 8;
 ctx.fillStyle = '#ff4fe0'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6;
 ctx.beginPath(); ctx.moveTo(locX, locY - dR); ctx.lineTo(locX + dR, locY); ctx.lineTo(locX, locY + dR); ctx.lineTo(locX - dR, locY); ctx.closePath(); ctx.fill(); ctx.stroke();

 ctx.beginPath(); ctx.moveTo(gsX - dR - 1, gsY); ctx.lineTo(gsX, gsY - dR * 0.85); ctx.lineTo(gsX + dR * 0.85, gsY); ctx.lineTo(gsX, gsY + dR * 0.85); ctx.closePath(); ctx.fill(); ctx.stroke();

 ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
 ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.moveTo(cx - 12, cy); ctx.lineTo(cx - 5, cy); ctx.moveTo(cx + 5, cy); ctx.lineTo(cx + 12, cy); ctx.stroke();

 ctx.fillStyle = '#8ce4ff'; ctx.font = font(800, 9);
 ctx.fillText('LOC', cx - sc * 0.56, locY - 12);
 ctx.fillText('GS', gsX - 18, cy - sc * 0.62);

 ctx.fillStyle = '#eaf8ff'; ctx.font = font(800, compact ? 10 : 11.5);
 const side = Math.abs(ils.locDeg) < 0.2 ? 'CTR' : `${ils.locDeg > 0 ? 'R' : 'L'}${Math.abs(ils.locDeg).toFixed(1)}°`;
 ctx.fillText(`LOC ${side} · GS ${ils.gsDeg.toFixed(1)}°`, px + pw * 0.5, py + ph - 14);
 ctx.restore();
 return ils;
}
