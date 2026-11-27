import { getActiveRunway } from './world.js';
import { clamp, font, roundRect } from './config.js';

const { max, abs, atan2, round, PI } = Math, TAU = PI * 2;

export function computeILSDeviation(rw, p, freq = null) {
 const dx = p.x - rw.x, dz = p.z - rw.z, along = dx * rw.sinH + dz * rw.cosH, lat = dx * rw.cosH - dz * rw.sinH;
 const thr = -along - rw.length * 0.5 + 30, gs = atan2(max(0, p.y - rw.y), max(35, thr + 90));
 return { gsDev: clamp((gs - 0.087) / 0.052, -1.2, 1.2), locDev: clamp(lat / (max(40, max(0, -along)) * 0.065 + 14), -1.2, 1.2), dist: round(max(0, thr)), within: thr > -rw.length * 0.9 && thr < 2600 && abs(lat) < 750, freq: freq || (rw.isAlt ? '111.3 ALT' : '109.9') };
}

export function drawCompactCockpitILS(c, x, y, s, w, p) {
 const dev = computeILSDeviation(getActiveRunway(w), p), cx = x + s * 0.5, cy = y + s * 0.5 + 5, r = s * 0.34;
 c.save();
 const bg = c.createRadialGradient(cx, cy, s * 0.1, cx, cy, s * 0.65);
 bg.addColorStop(0, '#1e2c42'); bg.addColorStop(1, '#0b1420');
 if (dev.within) { c.fillStyle = 'rgba(255,112,240,0.22)'; roundRect(c, x - 6, y - 6, s + 12, s + 12, 12); c.fill(); }
 c.fillStyle = bg; c.strokeStyle = dev.within ? '#ffa8f4' : 'rgba(255,196,112,0.55)'; c.lineWidth = 3; roundRect(c, x, y, s, s, 10); c.fill(); c.stroke();
 c.fillStyle = '#ffc0f8'; c.font = font(900, 12.5); c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(`ILS ${dev.freq}`, cx, y + 6);
 c.strokeStyle = 'rgba(220,242,255,0.52)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(cx - r, cy); c.lineTo(cx + r, cy); c.moveTo(cx, cy - r); c.lineTo(cx, cy + r); c.stroke();
 c.fillStyle = 'rgba(235,248,255,0.82)';
 for (const k of [-2, -1, 1, 2]) { c.beginPath(); c.arc(cx + k * r * 0.42, cy, 2.3, 0, TAU); c.arc(cx, cy + k * r * 0.42, 2.3, 0, TAU); c.fill(); }
 if (dev.within) {
  const lx = cx - dev.locDev * r * 0.82, gy = cy + dev.gsDev * r * 0.82;
  c.strokeStyle = 'rgba(255,94,242,0.42)'; c.lineWidth = 8; c.beginPath(); c.moveTo(lx, cy - r); c.lineTo(lx, cy + r); c.moveTo(cx - r, gy); c.lineTo(cx + r, gy); c.stroke();
  c.strokeStyle = '#ff7cf8'; c.lineWidth = 3.8; c.beginPath(); c.moveTo(lx, cy - r); c.lineTo(lx, cy + r); c.moveTo(cx - r, gy); c.lineTo(cx + r, gy); c.stroke();
  c.fillStyle = '#ffe072'; c.beginPath(); c.arc(cx, cy, 4.8, 0, TAU); c.fill();
 } else { c.fillStyle = '#a4bcd4'; c.font = font(800, 11); c.textBaseline = 'middle'; c.fillText('STBY', cx, cy); }
 c.restore();
}

export function drawILSIndicator(c, W, H, w, p) {
 const r = getActiveRunway(w), dev = computeILSDeviation(r, p), pw = 142, ph = 128, px = W - 166 - pw, py = H - ph - 16, cx = px + pw * 0.5, cy = py + 72, s = 32;
 c.save(); c.fillStyle = 'rgba(7,16,28,0.86)'; c.strokeStyle = dev.within ? 'rgba(255,134,238,0.78)' : 'rgba(140,190,220,0.45)'; c.lineWidth = 1.6; roundRect(c, px, py, pw, ph, 9); c.fill(); c.stroke();
 c.fillStyle = '#ff9ef0'; c.font = font(900, 11); c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(`ILS ${dev.freq}`, px + 10, py + 8);
 c.fillStyle = '#9ec6df'; c.font = font(700, 9); c.fillText((r.name || 'RUNWAY').slice(0, 19), px + 10, py + 22);
 c.strokeStyle = 'rgba(220,236,248,0.42)'; c.lineWidth = 1; c.beginPath(); c.moveTo(cx - s, cy); c.lineTo(cx + s, cy); c.moveTo(cx, cy - s); c.lineTo(cx, cy + s); c.stroke();
 c.strokeStyle = 'rgba(220,236,248,0.22)'; c.strokeRect(cx - s, cy - s, s * 2, s * 2);
 if (dev.within) {
  const gx = cx - dev.locDev * s * 0.85, gy = cy + dev.gsDev * s * 0.85;
  c.fillStyle = '#ff5ef2'; c.fillRect(gx - 1.5, cy - s, 3, s * 2); c.fillRect(cx - s, gy - 1.5, s * 2, 3);
  c.fillStyle = '#ffd86b'; c.beginPath(); c.arc(cx, cy, 3.2, 0, TAU); c.fill();
 } else { c.fillStyle = '#8fa6bd'; c.font = font(700, 10); c.textAlign = 'center'; c.fillText('OUT OF RANGE', cx, cy - 5); }
 c.fillStyle = '#eaf6ff'; c.font = font(800, 10.5); c.textAlign = 'center'; c.fillText(dev.dist > 0 ? `${dev.dist}m TO THR` : 'OVER STRIP', cx, py + ph - 17);
 c.restore();
}
