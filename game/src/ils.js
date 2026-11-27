import { getActiveRunway } from './world.js';
import { clamp, font, roundRect } from './config.js';

const { max, abs, atan2, round, PI } = Math, TAU = PI * 2;

export function computeILSDeviation(rw, p, freq = null) {
 const dx = p.x - rw.x, dz = p.z - rw.z, along = dx * rw.sinH + dz * rw.cosH, lat = dx * rw.cosH - dz * rw.sinH;
 const thr = -along - rw.length * 0.5 + 30, gs = atan2(max(0, p.y - rw.y), max(35, thr + 90));
 return { gsDev: clamp((gs - 0.087) / 0.052, -1.2, 1.2), locDev: clamp(lat / (max(40, max(0, -along)) * 0.065 + 14), -1.2, 1.2), dist: round(max(0, thr)), within: thr > -rw.length * 0.9 && thr < 2600 && abs(lat) < 750, freq: freq || (rw.isAlt ? '111.3 ALT' : '109.9') };
}

export function drawCompactCockpitILS(ctx, x, y, s, w, p) {
 const dev = computeILSDeviation(getActiveRunway(w), p), cx = x + s * 0.5, cy = y + s * 0.5 + 4, r = s * 0.34;
 ctx.save(); ctx.fillStyle = '#07111c'; ctx.strokeStyle = dev.within ? '#ff9be8' : 'rgba(255,190,110,0.45)'; ctx.lineWidth = 2; roundRect(ctx, x, y, s, s, 8); ctx.fill(); ctx.stroke();
 ctx.fillStyle = '#ff9be8'; ctx.font = font(900, 9.5); ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(`ILS ${dev.freq}`, cx, y + 4);
 ctx.strokeStyle = 'rgba(210,234,250,0.4)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke();
 ctx.fillStyle = 'rgba(220,240,255,0.65)';
 for (const k of [-2, -1, 1, 2]) { ctx.beginPath(); ctx.arc(cx + k * r * 0.42, cy, 1.5, 0, TAU); ctx.arc(cx, cy + k * r * 0.42, 1.5, 0, TAU); ctx.fill(); }
 if (dev.within) {
  const lx = cx - dev.locDev * r * 0.85, gy = cy + dev.gsDev * r * 0.85;
  ctx.strokeStyle = '#ff5ef2'; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.moveTo(lx, cy - r); ctx.lineTo(lx, cy + r); ctx.moveTo(cx - r, gy); ctx.lineTo(cx + r, gy); ctx.stroke();
  ctx.fillStyle = '#ffd86b'; ctx.beginPath(); ctx.arc(cx, cy, 3.2, 0, TAU); ctx.fill();
 } else { ctx.fillStyle = '#8fa6bd'; ctx.font = font(800, 9); ctx.textBaseline = 'middle'; ctx.fillText('STBY', cx, cy); }
 ctx.restore();
}

export function drawILSIndicator(ctx, width, height, world, plane) {
 const r = getActiveRunway(world), dev = computeILSDeviation(r, plane), pw = 142, ph = 128, px = width - 166 - pw, py = height - ph - 16, cx = px + pw * 0.5, cy = py + 72, s = 32;
 ctx.save(); ctx.fillStyle = 'rgba(7,16,28,0.86)'; ctx.strokeStyle = dev.within ? 'rgba(255,134,238,0.78)' : 'rgba(140,190,220,0.45)'; ctx.lineWidth = 1.6; roundRect(ctx, px, py, pw, ph, 9); ctx.fill(); ctx.stroke();
 ctx.fillStyle = '#ff9ef0'; ctx.font = font(900, 11); ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(`ILS ${dev.freq}`, px + 10, py + 8);
 ctx.fillStyle = '#9ec6df'; ctx.font = font(700, 9); ctx.fillText((r.name || 'RUNWAY').slice(0, 19), px + 10, py + 22);
 ctx.strokeStyle = 'rgba(220,236,248,0.42)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx - s, cy); ctx.lineTo(cx + s, cy); ctx.moveTo(cx, cy - s); ctx.lineTo(cx, cy + s); ctx.stroke();
 ctx.strokeStyle = 'rgba(220,236,248,0.22)'; ctx.strokeRect(cx - s, cy - s, s * 2, s * 2);
 if (dev.within) {
  const gx = cx - dev.locDev * s * 0.85, gy = cy + dev.gsDev * s * 0.85;
  ctx.fillStyle = '#ff5ef2'; ctx.fillRect(gx - 1.5, cy - s, 3, s * 2); ctx.fillRect(cx - s, gy - 1.5, s * 2, 3);
  ctx.fillStyle = '#ffd86b'; ctx.beginPath(); ctx.arc(cx, cy, 3.2, 0, TAU); ctx.fill();
 } else { ctx.fillStyle = '#8fa6bd'; ctx.font = font(700, 10); ctx.textAlign = 'center'; ctx.fillText('OUT OF RANGE', cx, cy - 5); }
 ctx.fillStyle = '#eaf6ff'; ctx.font = font(800, 10.5); ctx.textAlign = 'center'; ctx.fillText(dev.dist > 0 ? `${dev.dist}m TO THR` : 'OVER STRIP', cx, py + ph - 17);
 ctx.restore();
}
