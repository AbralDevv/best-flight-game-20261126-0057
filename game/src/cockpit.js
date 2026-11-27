import { drawCompactCockpitILS } from './ils.js';
import { clamp, font, METERS_TO_FEET, MS_TO_FPM, MS_TO_KNOTS, roundRect } from './config.js';

const { sin, cos, max, round, PI } = Math, TAU = PI * 2;
const tx = (c, s, x, y, cl, w, sz, al = 'center', bl = 'middle') => { c.fillStyle = cl; c.font = font(w, sz); c.textAlign = al; c.textBaseline = bl; c.fillText(s, x, y); };
const rg = (c, x, y, r0, r1, st) => { const g = c.createRadialGradient(x, y, r0, x, y, r1); st.forEach(([o, cl]) => g.addColorStop(o, cl)); return g; };
const cr = (c, x, y, r, fl, st = null, lw = 2) => { c.beginPath(); c.arc(x, y, r, 0, TAU); if (fl) { c.fillStyle = fl; c.fill(); } if (st) { c.strokeStyle = st; c.lineWidth = lw; c.stroke(); } };

export function drawCockpitFrame(c, W, H, p, wd) {
 const sc = clamp(W / 1280, 0.3, 1), kt = p.speed * MS_TO_KNOTS, alt = max(0, p.y * METERS_TO_FEET);
 const hdg = (((p.yaw * 180) / PI) % 360 + 360) % 360, fpm = round(p.vy * MS_TO_FPM), bg = wd?.mission?.bingoFuel ?? 25;
 drawCockpitAirframe(c, W, H, p, H - 232 * sc); c.save();
 c.translate(W * 0.5, H); c.scale(sc, sc); c.translate(-640, -720);
 const py = 488, cx = 640, dy = 630, pg = c.createLinearGradient(0, py - 34, 0, 720);
 [['0', '#483424'], ['0.14', '#262f3e'], ['0.52', '#172130'], ['1', '#0e1622']].forEach(([o, cl]) => pg.addColorStop(+o, cl));
 const top = () => { c.beginPath(); c.moveTo(-20, py + 12); c.lineTo(cx - 350, py + 4); c.lineTo(cx - 304, py - 34); c.lineTo(cx + 304, py - 34); c.lineTo(cx + 350, py + 4); c.lineTo(1300, py + 12); };
 top(); c.lineTo(1300, 720); c.lineTo(-20, 720); c.closePath(); c.fillStyle = pg; c.fill();
 c.fillStyle = rg(c, cx, dy - 16, 40, 620, [[0, 'rgba(255,192,82,0.34)'], [0.65, 'rgba(255,164,58,0.16)'], [1, 'rgba(255,140,40,0)']]);
 c.fillRect(0, py - 34, 1280, 266); top(); c.strokeStyle = '#ffd26a'; c.lineWidth = 3.4; c.stroke();
 drawAnnunciatorPanel(c, cx - 278, py - 24, p, wd);
 drawAttitudeGyro(c, cx, dy - 4, 74, p);
 drawDial(c, cx - 372, dy, 62, 'HDG', `${String(round(hdg)).padStart(3, '0')}°`, ((hdg + 90) % 360) / 180, ['W', '33', 'N', '03', 'E'], false, '#6ef2ff');
 drawDial(c, cx - 198, dy, 66, 'ASI · KT', String(round(kt)), kt / 200, ['0', '50', '100', '150', '200'], kt > 170 || p.stalling);
 drawDial(c, cx + 198, dy, 66, 'ALT · FT', String(round(alt)), alt / 1200, ['0', '3', '6', '9', '12'], p.terrainWarn);
 drawCompactCockpitILS(c, cx + 308, dy - 58, 116, wd, p);
 const by = dy - 58;
 drawSlimBar(c, 66, by, 30, 114, p.throttle, '#ffc24a', `${round(p.throttle * 100)}%`, 'THR');
 drawSlimBar(c, 128, by, 30, 114, p.fuel / 100, p.fuel <= bg ? '#ff6a44' : '#46f2a2', `${round(p.fuel)}%`, 'FUEL', bg / 100);
 drawSlimBar(c, 1110, by, 30, 114, p.health / 100, p.health < 85 ? '#ff5c4e' : '#64e2ff', `${round(p.health)}%`, 'HULL', 0.85);
 drawSlimBar(c, 1172, by, 30, 114, clamp(0.5 + fpm / 1600, 0, 1), fpm < -600 ? '#ff9c42' : '#58f2b2', `${fpm >= 0 ? '+' : ''}${fpm}`, 'VSI', 0.5);
 if (p.stalling || p.terrainWarn) tx(c, p.stalling ? '!! STALL — NOSE DOWN, POWER UP !!' : 'PULL UP — TERRAIN', cx, py - 56, p.stalling ? '#ff5448' : '#ffb83e', 900, 18);
 tx(c, 'KESTREL-2 COCKPIT · [C] CHASE', 1254, py + 28, 'rgba(255,228,166,0.9)', 800, 11, 'right', 'middle');
 c.restore();
}

export function drawAttitudeGyro(c, cx, cy, r, p) {
 c.save();
 cr(c, cx, cy, r + 18, rg(c, cx, cy, r * 0.65, r + 18, [[0, 'rgba(255,192,76,0.62)'], [0.6, 'rgba(255,164,52,0.22)'], [1, 'rgba(255,140,40,0)']]));
 c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.clip(); c.translate(cx, cy); c.rotate(-p.roll);
 const oy = clamp(p.pitch * r * 1.45, -r * 0.8, r * 0.8);
 const sg = c.createLinearGradient(0, -r * 1.5 + oy, 0, oy); sg.addColorStop(0, '#1e7cf0'); sg.addColorStop(1, '#5cd6ff'); c.fillStyle = sg; c.fillRect(-r * 2, -r * 2 + oy, r * 4, r * 2);
 const eg = c.createLinearGradient(0, oy, 0, r * 1.5 + oy); eg.addColorStop(0, '#cc7f3a'); eg.addColorStop(1, '#78421c'); c.fillStyle = eg; c.fillRect(-r * 2, oy, r * 4, r * 2);
 c.strokeStyle = '#fff'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-r * 1.4, oy); c.lineTo(r * 1.4, oy); c.stroke();
 c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 2.2;
 for (const d of [-20, -10, 10, 20]) { const py = oy - d * 1.45, hw = d % 20 ? 14 : 24; c.beginPath(); c.moveTo(-hw, py); c.lineTo(hw, py); c.stroke(); }
 c.restore(); c.save();
 c.strokeStyle = '#ffca44'; c.lineWidth = 4.6; c.lineCap = 'round';
 c.beginPath(); c.moveTo(cx - 30, cy); c.lineTo(cx - 9, cy); c.lineTo(cx - 9, cy + 7); c.moveTo(cx + 30, cy); c.lineTo(cx + 9, cy); c.lineTo(cx + 9, cy + 7); c.stroke();
 cr(c, cx, cy, 4.8, '#ffe680'); cr(c, cx, cy, r, null, '#0a121c', 6); cr(c, cx, cy, r - 2, null, '#ffd264', 3.4);
 c.translate(cx, cy); c.rotate(-p.roll); c.fillStyle = '#fff08e'; c.beginPath(); c.moveTo(0, -r + 4); c.lineTo(8, -r + 16); c.lineTo(-8, -r + 16); c.closePath(); c.fill();
 c.restore();
}

export function drawAnnunciatorPanel(c, x, y, p, w) {
 const bg = w?.mission?.bingoFuel ?? 25;
 [[`BINGO ${round(p.fuel)}%`, p.fuel <= bg, '#ffaa32'], [`HULL ${round(p.health)}%`, p.health < 85, '#ff524c'], ['FLAPS 20°', p.flaps === 1, '#52f8a4'], [`WATER ${round(p.waterTank)}%`, p.waterTank > 5, '#64ecff'], ['LIGHT ON', Boolean(p.searchlightOn), '#ffe268']].forEach(([t, lt, cl], i) => {
  const lx = x + i * 112;
  if (lt) { c.save(); c.globalAlpha = 0.44; c.fillStyle = cl; roundRect(c, lx - 4, y - 4, 112, 34, 8); c.fill(); c.globalAlpha = 1; c.fillStyle = cl; roundRect(c, lx, y, 104, 26, 6); c.fill(); c.restore(); }
  else { c.fillStyle = 'rgba(26,36,48,0.94)'; roundRect(c, lx, y, 104, 26, 6); c.fill(); c.strokeStyle = 'rgba(168,194,218,0.44)'; c.lineWidth = 1.2; c.stroke(); }
  tx(c, t, lx + 52, y + 13.5, lt ? '#07111a' : 'rgba(186,208,228,0.68)', 900, 12.5);
 });
}

export function drawCockpitAirframe(c, W, H, p, dY) {
 const cx = W * 0.5, cT = dY - 52; c.save();
 [[W * 0.14, 0, 0, H * 0.34], [W * 0.86, 0, W, H * 0.34], [W * 0.24, 0, W * 0.02, dY + 20], [W * 0.76, 0, W * 0.98, dY + 20]].forEach(([x0, y0, x1, y1], i) => {
  c.strokeStyle = i < 2 ? '#121d2c' : '#1b2b40'; c.lineWidth = i < 2 ? 16 : 9; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
  c.strokeStyle = i < 2 ? 'rgba(255,214,142,0.48)' : 'rgba(190,224,252,0.38)'; c.lineWidth = 2; const o = i % 2 ? -6 : 6; c.beginPath(); c.moveTo(x0 + o, y0); c.lineTo(x1 + o, y1); c.stroke();
 });
 c.fillStyle = '#0f1826'; c.fillRect(0, 0, W, 12); c.fillStyle = 'rgba(255,206,112,0.75)'; c.fillRect(0, 12, W, 2.4);
 c.fillStyle = rg(c, cx, cT + 8, 10, 160, [[0, 'rgba(232,246,255,0.26)'], [0.65, 'rgba(210,234,255,0.12)'], [1, 'rgba(210,232,255,0)']]);
 c.beginPath(); c.ellipse(cx, cT + 8, 160, 68, 0, PI, TAU); c.fill();
 c.strokeStyle = 'rgba(240,248,255,0.32)'; c.lineWidth = 3.6;
 for (let k = 0; k < 3; k += 1) { const a = p.propAngle + (k * TAU) / 3; c.beginPath(); c.moveTo(cx, cT + 10); c.lineTo(cx + cos(a) * 148, cT + 10 + sin(a) * 58); c.stroke(); }
 const cg = c.createLinearGradient(0, cT, 0, dY); cg.addColorStop(0, '#e85838'); cg.addColorStop(0.45, '#7c2e26'); cg.addColorStop(1, '#1a2230');
 c.fillStyle = cg; c.beginPath(); c.moveTo(cx - 180, dY); c.quadraticCurveTo(cx - 112, cT - 6, cx, cT); c.quadraticCurveTo(cx + 112, cT - 6, cx + 180, dY); c.closePath(); c.fill();
 c.strokeStyle = 'rgba(255,224,142,0.82)'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(cx - 170, dY - 2); c.quadraticCurveTo(cx, cT - 2, cx + 170, dY - 2); c.stroke();
 const bl = sin(p.propAngle * 2.5) > -0.2 ? 1 : 0.35;
 for (const [sx, cl] of [[0.035, '#ff4d48'], [0.965, '#4ef29c']]) { c.globalAlpha = 0.48 * bl; cr(c, W * sx, H * 0.42, 16, cl); c.globalAlpha = bl; cr(c, W * sx, H * 0.42, 6, cl); }
 c.restore();
}

function drawDial(c, cx, cy, r, lb, val, fr, tks, wn, ac = '#ffcb5c') {
 c.save();
 cr(c, cx, cy, r + 15, rg(c, cx, cy, r * 0.65, r + 15, [[0, wn ? 'rgba(255,82,72,0.58)' : 'rgba(255,190,78,0.52)'], [1, 'rgba(0,0,0,0)']]));
 cr(c, cx, cy, r, rg(c, cx, cy - r * 0.16, r * 0.12, r, [[0, '#2e3c50'], [0.75, '#172334'], [1, '#0c1522']]), wn ? '#ff5a4e' : ac, 3.6);
 const sa = -PI * 1.05, sp = PI * 1.1, n = tks.length - 1;
 for (let i = 0; i <= n * 2; i += 1) {
  const mj = i % 2 === 0, a = sa + (i / (n * 2)) * sp, cs = cos(a), sn = sin(a);
  c.strokeStyle = mj ? '#fff8df' : 'rgba(255,216,148,0.68)'; c.lineWidth = mj ? 2.6 : 1.4;
  c.beginPath(); c.moveTo(cx + cs * (r - 5), cy + sn * (r - 5)); c.lineTo(cx + cs * (r - (mj ? 14 : 9)), cy + sn * (r - (mj ? 14 : 9))); c.stroke();
  if (mj) tx(c, tks[i / 2], cx + cs * (r - 23), cy + sn * (r - 23), '#fff0c4', 900, 10.5);
 }
 tx(c, lb, cx, cy - r * 0.14, '#ffda82', 900, 10);
 const na = sa + clamp(fr, 0, 1) * sp, nx = cx + cos(na) * (r - 15), ny = cy + sin(na) * (r - 15);
 c.lineCap = 'round'; c.strokeStyle = wn ? 'rgba(255,82,72,0.55)' : 'rgba(255,204,76,0.58)'; c.lineWidth = 9; c.beginPath(); c.moveTo(cx, cy); c.lineTo(nx, ny); c.stroke();
 c.strokeStyle = wn ? '#ff7a70' : '#fff8cc'; c.lineWidth = 4; c.beginPath(); c.moveTo(cx, cy); c.lineTo(nx, ny); c.stroke();
 cr(c, cx, cy, 5.5, '#ffe072');
 c.fillStyle = 'rgba(6,12,20,0.96)'; roundRect(c, cx - 34, cy + r * 0.2, 68, 28, 5); c.fill();
 c.strokeStyle = 'rgba(255,208,110,0.55)'; c.lineWidth = 1.3; c.stroke();
 tx(c, val, cx, cy + r * 0.42, wn ? '#ff928a' : '#fff', 900, 22); c.restore();
}

function drawSlimBar(c, x, y, w, h, fr, cl, tp, bt, mk = 0) {
 c.fillStyle = '#0e1928'; c.strokeStyle = 'rgba(255,206,112,0.72)'; c.lineWidth = 2; roundRect(c, x, y, w, h, 5); c.fill(); c.stroke();
 const fh = h * clamp(fr, 0, 1); c.fillStyle = cl; roundRect(c, x + 3, y + h - fh + 2, w - 6, max(2, fh - 4), 3); c.fill();
 if (mk > 0) { const my = y + h * (1 - clamp(mk, 0, 1)); c.fillStyle = '#ffe066'; c.fillRect(x - 4, my - 2, w + 8, 4); }
 tx(c, tp, x + w * 0.5, y - 14, '#fff', 900, 14.5); tx(c, bt, x + w * 0.5, y + h + 15, '#ffda82', 900, 12.5);
}
