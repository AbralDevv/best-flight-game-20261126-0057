import { drawCompactCockpitILS } from './ils.js';
import { clamp, font, METERS_TO_FEET, MS_TO_KNOTS, roundRect } from './config.js';

const { sin, cos, max, round, PI } = Math, TAU = PI * 2;
const tx = (c, s, x, y, cl, w, sz, al = 'center', bl = 'middle') => { c.fillStyle = cl; c.font = font(w, sz); c.textAlign = al; c.textBaseline = bl; c.fillText(s, x, y); };
const rg = (c, x, y, r0, r1, st) => { const g = c.createRadialGradient(x, y, r0, x, y, r1); st.forEach(([o, cl]) => g.addColorStop(o, cl)); return g; };
const cr = (c, x, y, r, fl, st = null, lw = 2) => { c.beginPath(); c.arc(x, y, r, 0, TAU); if (fl) { c.fillStyle = fl; c.fill(); } if (st) { c.strokeStyle = st; c.lineWidth = lw; c.stroke(); } };

export function drawCockpitFrame(c, W, H, p, wd) {
 const kt = p.speed * MS_TO_KNOTS, alt = max(0, p.y * METERS_TO_FEET), py = H - 192, cx = W * 0.5, dy = H - 78, bg = wd?.mission?.bingoFuel ?? 25;
 drawCockpitAirframe(c, W, H, p, py); c.save();
 const pg = c.createLinearGradient(0, py - 30, 0, H);
 [['0', '#2a221c'], ['0.14', '#181e28'], ['0.45', '#0d1520'], ['1', '#060b12']].forEach(([o, cl]) => pg.addColorStop(+o, cl));
 const top = () => { c.beginPath(); c.moveTo(0, py + 12); c.lineTo(cx - 330, py + 6); c.lineTo(cx - 290, py - 30); c.lineTo(cx + 290, py - 30); c.lineTo(cx + 330, py + 6); c.lineTo(W, py + 12); };
 top(); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fillStyle = pg; c.fill();
 top(); c.strokeStyle = 'rgba(255,186,86,0.88)'; c.lineWidth = 2.6; c.stroke();
 c.fillStyle = rg(c, cx, dy, 40, 420, [[0, 'rgba(255,168,62,0.16)'], [1, 'rgba(255,140,40,0)']]); c.fillRect(cx - 420, py - 30, 840, 222);
 drawAnnunciatorPanel(c, cx - 220, py - 22, p, wd);
 drawAttitudeGyro(c, cx, dy - 4, 58, p);
 drawDial(c, cx - 182, dy, 52, 'ASI · KT', String(round(kt)), kt / 200, ['0', '50', '100', '150', '200'], kt > 170 || p.stalling);
 drawDial(c, cx + 182, dy, 52, 'ALT · FT', String(round(alt)), alt / 1200, ['0', '3', '6', '9', '12'], p.terrainWarn);
 drawCompactCockpitILS(c, cx + 266, dy - 44, 88, wd, p);
 const by = dy - 52;
 drawSlimBar(c, cx - 296, by, 16, 104, p.fuel / 100, p.fuel <= bg ? '#ff6244' : '#42ea9c', `${round(p.fuel)}%`, 'FUEL', bg / 100);
 drawSlimBar(c, cx - 344, by, 16, 104, p.throttle, '#ffba42', `${round(p.throttle * 100)}%`, 'THR');
 drawSlimBar(c, cx + 382, by, 16, 104, p.health / 100, p.health < 85 ? '#ff5a4e' : '#64dcff', `${round(p.health)}%`, 'HULL', 0.85);
 if (p.stalling || p.terrainWarn) tx(c, p.stalling ? '!! STALL — NOSE DOWN, POWER UP !!' : 'PULL UP — TERRAIN', cx, py - 48, p.stalling ? '#ff5448' : '#ffb03a', 900, 16);
 tx(c, 'KESTREL-2 COCKPIT · [C] CHASE', W - 18, H - 10, 'rgba(255,222,158,0.82)', 800, 10.5, 'right', 'bottom');
 c.restore();
}

export function drawAttitudeGyro(c, cx, cy, r, p) {
 c.save();
 cr(c, cx, cy, r + 14, rg(c, cx, cy, r * 0.7, r + 14, [[0, 'rgba(255,176,68,0.42)'], [1, 'rgba(255,140,40,0)']]));
 c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.clip(); c.translate(cx, cy); c.rotate(-p.roll);
 const oy = clamp(p.pitch * r * 1.45, -r * 0.8, r * 0.8);
 const sg = c.createLinearGradient(0, -r * 1.5 + oy, 0, oy); sg.addColorStop(0, '#1458a8'); sg.addColorStop(1, '#3ca0f0'); c.fillStyle = sg; c.fillRect(-r * 2, -r * 2 + oy, r * 4, r * 2);
 const eg = c.createLinearGradient(0, oy, 0, r * 1.5 + oy); eg.addColorStop(0, '#9e6232'); eg.addColorStop(1, '#543218'); c.fillStyle = eg; c.fillRect(-r * 2, oy, r * 4, r * 2);
 c.strokeStyle = '#fff'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-r * 1.4, oy); c.lineTo(r * 1.4, oy); c.stroke();
 c.strokeStyle = 'rgba(255,255,255,0.78)'; c.lineWidth = 1.6;
 for (const d of [-20, -10, 10, 20]) { const py = oy - d * 1.25, hw = d % 20 ? 11 : 18; c.beginPath(); c.moveTo(-hw, py); c.lineTo(hw, py); c.stroke(); }
 c.restore(); c.save();
 c.strokeStyle = '#ffb838'; c.lineWidth = 3.4; c.lineCap = 'round';
 c.beginPath(); c.moveTo(cx - 24, cy); c.lineTo(cx - 7, cy); c.lineTo(cx - 7, cy + 5); c.moveTo(cx + 24, cy); c.lineTo(cx + 7, cy); c.lineTo(cx + 7, cy + 5); c.stroke();
 cr(c, cx, cy, 3.6, '#ffd86b'); cr(c, cx, cy, r, null, '#09111a', 5); cr(c, cx, cy, r - 2, null, '#ffb852', 2.2);
 c.translate(cx, cy); c.rotate(-p.roll); c.fillStyle = '#ffe078'; c.beginPath(); c.moveTo(0, -r + 3); c.lineTo(6, -r + 12); c.lineTo(-6, -r + 12); c.closePath(); c.fill();
 c.restore();
}

export function drawAnnunciatorPanel(c, x, y, p, w) {
 const bg = w?.mission?.bingoFuel ?? 25;
 [[`BINGO ${round(p.fuel)}%`, p.fuel <= bg, '#ff9f2e'], [`HULL ${round(p.health)}%`, p.health < 85, '#ff4d48'], ['FLAPS 20°', p.flaps === 1, '#4df29c'], [`WATER ${round(p.waterTank)}%`, p.waterTank > 5, '#5ce6ff'], ['LIGHT ON', Boolean(p.searchlightOn), '#ffd85e']].forEach(([t, lt, cl], i) => {
  const lx = x + i * 90;
  if (lt) { c.save(); c.globalAlpha = 0.32; c.fillStyle = cl; roundRect(c, lx - 3, y - 3, 88, 28, 7); c.fill(); c.globalAlpha = 1; c.fillStyle = cl; roundRect(c, lx, y, 82, 22, 5); c.fill(); c.restore(); }
  else { c.fillStyle = 'rgba(18,26,36,0.92)'; roundRect(c, lx, y, 82, 22, 5); c.fill(); c.strokeStyle = 'rgba(140,164,188,0.34)'; c.lineWidth = 1; c.stroke(); }
  tx(c, t, lx + 41, y + 11.5, lt ? '#07111a' : 'rgba(160,180,200,0.48)', 900, 10.5);
 });
}

export function drawCockpitAirframe(c, W, H, p, dY) {
 const cx = W * 0.5, cT = dY - 56; c.save();
 [[W * 0.14, 0, 0, H * 0.34], [W * 0.86, 0, W, H * 0.34], [W * 0.24, 0, W * 0.02, dY + 20], [W * 0.76, 0, W * 0.98, dY + 20]].forEach(([x0, y0, x1, y1], i) => {
  c.strokeStyle = i < 2 ? '#101824' : '#182434'; c.lineWidth = i < 2 ? 16 : 9; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
  c.strokeStyle = i < 2 ? 'rgba(255,204,132,0.32)' : 'rgba(170,210,240,0.28)'; c.lineWidth = 1.6; const o = i % 2 ? -6 : 6; c.beginPath(); c.moveTo(x0 + o, y0); c.lineTo(x1 + o, y1); c.stroke();
 });
 c.fillStyle = '#0d1520'; c.fillRect(0, 0, W, 12); c.fillStyle = 'rgba(255,196,104,0.62)'; c.fillRect(0, 12, W, 2);
 c.fillStyle = rg(c, cx, cT + 10, 10, 155, [[0, 'rgba(220,238,255,0.2)'], [0.65, 'rgba(210,232,255,0.09)'], [1, 'rgba(210,232,255,0)']]);
 c.beginPath(); c.ellipse(cx, cT + 10, 155, 68, 0, PI, TAU); c.fill();
 c.strokeStyle = 'rgba(235,246,255,0.26)'; c.lineWidth = 3.5;
 for (let k = 0; k < 3; k += 1) { const a = p.propAngle + (k * TAU) / 3; c.beginPath(); c.moveTo(cx, cT + 12); c.lineTo(cx + cos(a) * 145, cT + 12 + sin(a) * 58); c.stroke(); }
 const cg = c.createLinearGradient(0, cT, 0, dY); cg.addColorStop(0, '#c8422c'); cg.addColorStop(0.42, '#5c2420'); cg.addColorStop(1, '#121822');
 c.fillStyle = cg; c.beginPath(); c.moveTo(cx - 175, dY); c.quadraticCurveTo(cx - 110, cT - 6, cx, cT); c.quadraticCurveTo(cx + 110, cT - 6, cx + 175, dY); c.closePath(); c.fill();
 c.strokeStyle = 'rgba(255,214,132,0.62)'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx - 165, dY - 2); c.quadraticCurveTo(cx, cT - 2, cx + 165, dY - 2); c.stroke();
 const bl = sin(p.propAngle * 2.5) > -0.2 ? 1 : 0.3;
 for (const [sx, cl] of [[0.035, '#ff4d48'], [0.965, '#4ef29c']]) { c.globalAlpha = 0.4 * bl; cr(c, W * sx, H * 0.44, 14, cl); c.globalAlpha = bl; cr(c, W * sx, H * 0.44, 5, cl); }
 c.restore();
}

function drawDial(c, cx, cy, r, lb, val, fr, tks, wn) {
 c.save();
 cr(c, cx, cy, r + 10, rg(c, cx, cy, r * 0.75, r + 10, [[0, wn ? 'rgba(255,78,68,0.44)' : 'rgba(255,176,72,0.34)'], [1, 'rgba(0,0,0,0)']]));
 cr(c, cx, cy, r, rg(c, cx, cy - r * 0.2, r * 0.15, r, [[0, '#1f2836'], [1, '#080e16']]), wn ? '#ff5448' : '#ffb856', 2.8);
 const sa = -PI * 1.12, sp = PI * 1.24, n = tks.length - 1;
 for (let i = 0; i <= n * 2; i += 1) {
  const mj = i % 2 === 0, a = sa + (i / (n * 2)) * sp, cs = cos(a), sn = sin(a);
  c.strokeStyle = mj ? '#fff2cf' : 'rgba(255,204,136,0.55)'; c.lineWidth = mj ? 2.2 : 1;
  c.beginPath(); c.moveTo(cx + cs * (r - 5), cy + sn * (r - 5)); c.lineTo(cx + cs * (r - (mj ? 13 : 9)), cy + sn * (r - (mj ? 13 : 9))); c.stroke();
  if (mj) tx(c, tks[i / 2], cx + cs * (r - 22), cy + sn * (r - 22), '#ffe9ba', 800, 9.5);
 }
 tx(c, lb, cx, cy - r * 0.24, '#ffd27a', 800, 9);
 const na = sa + clamp(fr, 0, 1) * sp, nx = cx + cos(na) * (r - 14), ny = cy + sin(na) * (r - 14);
 c.lineCap = 'round'; c.strokeStyle = wn ? 'rgba(255,78,68,0.45)' : 'rgba(255,196,72,0.45)'; c.lineWidth = 7; c.beginPath(); c.moveTo(cx, cy); c.lineTo(nx, ny); c.stroke();
 c.strokeStyle = wn ? '#ff7066' : '#fff4b8'; c.lineWidth = 3; c.beginPath(); c.moveTo(cx, cy); c.lineTo(nx, ny); c.stroke();
 cr(c, cx, cy, 4.5, '#ffd86b');
 c.fillStyle = 'rgba(5,10,16,0.94)'; roundRect(c, cx - 28, cy + r * 0.24, 56, 23, 4); c.fill();
 tx(c, val, cx, cy + r * 0.46, wn ? '#ff8b84' : '#fff', 900, 18); c.restore();
}

function drawSlimBar(c, x, y, w, h, fr, cl, tp, bt, mk = 0) {
 c.fillStyle = '#07101a'; c.strokeStyle = 'rgba(255,186,96,0.5)'; c.lineWidth = 1.4; c.fillRect(x, y, w, h); c.strokeRect(x, y, w, h);
 const fh = h * clamp(fr, 0, 1); c.fillStyle = cl; c.fillRect(x + 2, y + h - fh, w - 4, fh);
 if (mk > 0) { const my = y + h * (1 - clamp(mk, 0, 1)); c.fillStyle = '#ffd85e'; c.fillRect(x - 3, my - 1.5, w + 6, 3); }
 tx(c, tp, x + w * 0.5, y - 11, '#fff', 900, 11); tx(c, bt, x + w * 0.5, y + h + 13, '#ffd27a', 800, 10);
}
