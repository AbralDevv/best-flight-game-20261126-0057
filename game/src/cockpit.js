import { clamp, font, METERS_TO_FEET, MS_TO_FPM, MS_TO_KNOTS } from './config.js';

function drawDial(ctx, cx, cy, r, lbl, val, frac, ticks, warn) {
 const g = ctx.createRadialGradient(cx, cy - r * 0.25, r * 0.2, cx, cy, r);
 g.addColorStop(0, '#162c40'); g.addColorStop(1, '#08121d');
 ctx.fillStyle = g; ctx.strokeStyle = warn ? '#ff5a4e' : '#7dd0f0'; ctx.lineWidth = 2.6;
 ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
 ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1;
 ctx.beginPath(); ctx.arc(cx, cy, r - 4, 0, Math.PI * 2); ctx.stroke();
 const sa = -Math.PI * 1.1, sp = Math.PI * 1.2, n = ticks.length - 1;
 for (let i = 0; i <= n * 2; i += 1) {
  const mj = i % 2 === 0, a = sa + (i / (n * 2)) * sp, c = Math.cos(a), s = Math.sin(a);
  ctx.strokeStyle = mj ? '#fff' : 'rgba(182,226,248,0.6)'; ctx.lineWidth = mj ? 2 : 1;
  ctx.beginPath(); ctx.moveTo(cx + c * (r - 5), cy + s * (r - 5)); ctx.lineTo(cx + c * (r - (mj ? 12 : 9)), cy + s * (r - (mj ? 12 : 9))); ctx.stroke();
  if (mj) {
   ctx.fillStyle = '#fff'; ctx.font = font(700, 9.5); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
   ctx.fillText(ticks[i / 2], cx + c * (r - 20), cy + s * (r - 20));
  }
 }
 ctx.fillStyle = '#9be8ff'; ctx.font = font(800, 8.5); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
 ctx.fillText(lbl, cx, cy - r * 0.22);
 const na = sa + clamp(frac, 0, 1) * sp, nx = cx + Math.cos(na) * (r - 13), ny = cy + Math.sin(na) * (r - 13);
 ctx.lineCap = 'round';
 ctx.strokeStyle = warn ? 'rgba(255,80,72,0.45)' : 'rgba(255,212,72,0.45)'; ctx.lineWidth = 7.5;
 ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(nx, ny); ctx.stroke();
 ctx.strokeStyle = warn ? '#ff6d64' : '#fff0a6'; ctx.lineWidth = 2.8;
 ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(nx, ny); ctx.stroke();
 ctx.fillStyle = warn ? '#ff5a4e' : '#ffd86b'; ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fill();
 ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, 2, 0, Math.PI * 2); ctx.fill();
 ctx.fillStyle = 'rgba(5,12,20,0.9)'; ctx.fillRect(cx - 25, cy + r * 0.3, 50, 21);
 ctx.fillStyle = warn ? '#ff8b84' : '#fff'; ctx.font = font(900, 17); ctx.fillText(val, cx, cy + r * 0.5);
}

function drawSlimBar(ctx, x, y, w, h, frac, col, top, bot, mark = 0) {
 ctx.fillStyle = '#08121d'; ctx.strokeStyle = 'rgba(126,204,236,0.45)'; ctx.lineWidth = 1.2;
 ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
 const fh = h * clamp(frac, 0, 1);
 ctx.fillStyle = col; ctx.fillRect(x + 1, y + h - fh, w - 2, fh);
 if (mark > 0) {
  const my = y + h * (1 - clamp(mark, 0, 1));
  ctx.fillStyle = '#ffb838'; ctx.fillRect(x - 3, my - 1.2, w + 6, 2.4);
 }
 ctx.fillStyle = '#fff'; ctx.font = font(800, 10.5); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
 ctx.fillText(top, x + w * 0.5, y - 9);
 ctx.fillStyle = '#8ee4ff'; ctx.font = font(800, 9.5); ctx.fillText(bot, x + w * 0.5, y + h + 11);
}

export function drawCockpitFrame(ctx, w, h, p, world) {
 const kt = p.speed * MS_TO_KNOTS, alt = Math.max(0, p.y * METERS_TO_FEET), vs = p.vy * MS_TO_FPM;
 const ph = Math.round(h * 0.17), py = h - ph, cx = w * 0.5, dr = Math.round(Math.min(54, Math.max(40, h * 0.072)));
 const bingo = world?.mission?.bingoFuel ?? 25;
 ctx.save(); ctx.lineCap = 'butt';
 const ps = [[w * 0.145, 0, 0, h * 0.27], [w * 0.855, 0, w, h * 0.27]];
 for (let i = 0; i < 2; i += 1) {
  const [x0, y0, x1, y1] = ps[i], ox = i === 0 ? 6 : -6;
  ctx.strokeStyle = '#152230'; ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = 'rgba(180,218,242,0.34)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x0 + ox, y0); ctx.lineTo(x1 + ox, y1); ctx.stroke();
 }
 ctx.fillStyle = '#111d2a'; ctx.fillRect(0, 0, w, 10);
 ctx.fillStyle = 'rgba(255,216,112,0.55)'; ctx.fillRect(0, 10, w, 1.5);
 ctx.restore();
 const hh = 250, hr = 14, pg = ctx.createLinearGradient(0, py - hr, 0, h);
 pg.addColorStop(0, '#1e3040'); pg.addColorStop(0.18, '#12202e'); pg.addColorStop(1, '#070f18');
 ctx.fillStyle = pg; ctx.beginPath();
 ctx.moveTo(0, py); ctx.lineTo(cx - hh - 28, py); ctx.lineTo(cx - hh, py - hr); ctx.lineTo(cx + hh, py - hr); ctx.lineTo(cx + hh + 28, py);
 ctx.lineTo(w, py); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
 ctx.strokeStyle = 'rgba(255,216,112,0.75)'; ctx.lineWidth = 2; ctx.beginPath();
 ctx.moveTo(0, py); ctx.lineTo(cx - hh - 28, py); ctx.lineTo(cx - hh, py - hr); ctx.lineTo(cx + hh, py - hr); ctx.lineTo(cx + hh + 28, py); ctx.lineTo(w, py); ctx.stroke();
 const dy = py + Math.round(ph * 0.48) - 2, ds = Math.round(dr * 2.58);
 drawDial(ctx, cx - ds, dy, dr, 'ASI · KT', String(Math.round(kt)), kt / 200, ['0', '50', '100', '150', '200'], kt > 170);
 drawDial(ctx, cx, dy, dr, 'ALT · FT', String(Math.round(alt)), alt / 1200, ['0', '3', '6', '9', '12'], false);
 drawDial(ctx, cx + ds, dy, dr, 'VSI · FPM', `${vs >= 0 ? '+' : ''}${Math.round(vs)}`, (vs + 1500) / 3000, ['-15', '-7', '0', '+7', '+15'], vs < -1200);
 const bh = Math.round(ph * 0.62), by = dy - bh * 0.5;
 drawSlimBar(ctx, cx - ds - dr - 36, by, 10, bh, p.fuel / 100, p.fuel <= bingo ? '#ff6248' : '#3ee69a', `${Math.round(p.fuel)}%`, 'FUEL', bingo / 100);
 drawSlimBar(ctx, cx + ds + dr + 26, by, 10, bh, p.throttle, '#f6b03c', `${Math.round(p.throttle * 100)}%`, 'THR');
 if (p.stalling || p.terrainWarn) {
  ctx.fillStyle = p.stalling ? '#ff5a4e' : '#ffb03a'; ctx.font = font(900, 15); ctx.textAlign = 'center';
  ctx.fillText(p.stalling ? '!! STALL — NOSE DOWN, POWER UP !!' : 'PULL UP — TERRAIN', cx, py - hr - 16);
 }
 ctx.fillStyle = 'rgba(216,240,252,0.82)'; ctx.font = font(700, 10); ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
 ctx.fillText('COCKPIT · [C] CHASE', Math.min(w - 90, cx + 360), h - 10);
}
