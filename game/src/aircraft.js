import { getTerrainHeight } from './world.js';
import { clamp, WEATHER_PALETTES } from './config.js';
import { drawProjectedPoly, projectPoint, projectPolygon } from './render.js';

const { sin, cos, max, min, abs, round, floor, pow, PI } = Math, TAU = PI * 2;
const LIV = {
 player: { f: [246, 82, 42], b: [252, 244, 228], w: [255, 250, 238], t: [255, 214, 62], p: [46, 94, 142], d: [238, 246, 254], s: [255, 220, 76] },
 coastguard: { f: [248, 248, 252], b: [216, 226, 236], w: [240, 66, 50], t: [255, 218, 86], p: [48, 66, 86], d: [238, 244, 250], s: [238, 64, 50] },
 courier: { f: [246, 170, 46], b: [244, 240, 230], w: [42, 98, 148], t: [255, 224, 96], p: [36, 62, 90], d: [218, 230, 242], s: [50, 134, 184] },
};
const dc = (c, x, y, r, fl) => { c.fillStyle = fl; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };

export function drawBuiltAircraft(c, t, p, w, liv = 'player') {
 const pal = WEATHER_PALETTES[w.mission.weather] || WEATHER_PALETTES.morning, sun = pal.dir, lv = LIV[liv] || LIV.player;
 const cY = cos(p.yaw), sY = sin(p.yaw), cP = cos(p.pitch), sP = sin(p.pitch), cR = cos(p.roll), sR = sin(p.roll);
 const rot = (x, y, z) => { const rx = x * cR + y * sR, ry = -x * sR + y * cR, py = ry * cP + z * sP, pz = -ry * sP + z * cP; return { x: rx * cY + pz * sY, y: py, z: -rx * sY + pz * cY }; };
 const toW = (x, y, z) => { const r = rot(x, y, z); return { x: p.x + r.x, y: p.y + r.y, z: p.z + r.z }; };
 const isN = w.mission.weather === 'night', isS = w.mission.weather === 'sunset', amb = isN ? 0.42 : 0.54, dk = 'rgba(10,16,26,0.48)';
 const sh = (cl, nx, ny, nz, rm) => {
  const n = rot(nx, ny, nz), d = clamp(n.x * sun.x + n.y * sun.y + n.z * sun.z, 0, 1), f = (amb + d * (isN ? 0.5 : 0.72)) * (rm ? 1.18 : 1);
  return `rgb(${clamp(round(cl[0] * f + (isS ? 46 * d : 0)), 0, 255)},${clamp(round(cl[1] * f + (isS ? 26 * d : 0)), 0, 255)},${clamp(round(cl[2] * f + (isN ? 28 * (1 - d) : isS ? 8 * d : 0)), 0, 255)})`;
 };
 const fs = [], add = (pts, cl, nx, ny, nz, st = dk, rm = false, lw = 0.9) => {
  const pr = projectPolygon(t, pts.map(([x, y, z]) => toW(x, y, z)));
  if (pr) fs.push({ pr, fl: Array.isArray(cl) ? sh(cl, nx, ny, nz, rm) : cl, st: rm && isS && liv === 'player' ? '#ffea98' : st, lw: rm && isS && liv === 'player' ? 2 : lw });
 };
 const qy = (x0, x1, y, z0, z1) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
 for (const s of [-1, 1]) {
  const a = s * 1.95, b = s * 3.15, m = s * 2.55, fd = p.flaps ? 0.6 : 0.05, ail = (p.aileronInput || 0) * s * 0.35;
  add(qy(a, b, -1.55, 5.1, -3.7), lv.d, 0, 1, 0, dk, s > 0);
  add([[a, -1.55, 5.1], [a, -2.35, 4.5], [a, -2.25, -3.5], [a, -1.55, -3.7]], lv.p, -s, -0.25, 0);
  add([[b, -1.55, 5.1], [b, -1.55, -3.7], [b, -2.25, -3.5], [b, -2.35, 4.5]], lv.p, s, -0.25, 0);
  add([[a, -2.35, 4.5], [b, -2.35, 4.5], [b, -2.25, -3.5], [a, -2.25, -3.5]], [26, 48, 74], 0, -1, 0);
  add([[a, -1.55, 5.1], [m, -1.85, 6.4], [b, -1.55, 5.1]], lv.t, 0, 0.5, 0.85, dk, true);
  for (const zp of [2.1, -1.3]) add([[s * 0.95, -0.75, zp], [m, -1.55, zp], [m, -1.55, zp - 0.5], [s * 0.95, -0.75, zp - 0.5]], [46, 60, 78], s * 0.6, 0, 0.8, null);
  add([[s * 0.9, -0.85, 2.6], [s * 0.9, -0.85, -2.4], [s * 0.8, -1.5, -2.4], [s * 0.8, -1.5, 2.4]], p.waterTank > 5 ? [48, 158, 210] : [62, 78, 94], s, -0.4, 0);
  add([[s * 1.08, 1.08, 5.3], [s * 1.08, -0.88, 5.3], [s * 1.08, -0.88, -1.2], [s * 1.08, 1.08, -1.2]], lv.f, s, -0.15, 0);
  add([[s * 1.08, 1.08, -1.2], [s * 1.08, -0.88, -1.2], [s * 0.46, 0.14, -7.7], [s * 0.46, 0.88, -7.7]], lv.f, s, -0.15, 0);
  add([[s * 1.1, 0.18, 5], [s * 1.1, -0.28, 5], [s * 0.5, 0.34, -7.2], [s * 0.5, 0.58, -7.2]], lv.s, s, 0, 0, null);
  add([[s * 1.1, 0.94, 3.6], [s * 1.1, 0.32, 3.6], [s * 1.1, 0.32, 0.6], [s * 1.1, 0.94, 0.6]], [26, 64, 98], s, 0.25, 0.1, 'rgba(204,240,255,0.52)');
  add([[s * 1.08, 1.02, 5.3], [s * 0.92, 0.86, 7.2], [s * 0.92, -0.68, 7.2], [s * 1.08, -0.88, 5.3]], [48, 58, 74], s, 0, 0.35);
  add([[s * 1.08, -0.58, 1.15], [s * 4.6, 1.24, 0.85], [s * 4.6, 1.24, 0.5], [s * 1.08, -0.58, 0.8]], [40, 52, 68], s, 0.3, 0, null);
  add([[s * 1.4, 1.38, -1.1], [s * 4.5, 1.38, -1.1], [s * 4.5, 1.36 - fd, -1.95], [s * 1.4, 1.36 - fd, -1.95]], p.flaps ? [255, 132, 46] : lv.f, 0, 1, -0.35);
  add([[s * 4.6, 1.38, -1.1], [s * 7.2, 1.38, -1.1], [s * 7.2, 1.36 + ail, -1.75], [s * 4.6, 1.36 + ail, -1.75]], lv.t, 0, 1, 0, null);
  add([[s * 0.12, 0.8, -5.4], [s * 0.12, 3.85, -7.7], [s * 0.12, 3.85, -8.7], [s * 0.12, 0.6, -8.2]], lv.f, s, 0.1, 0, dk, s > 0);
 }
 add([[-0.9, -0.85, 2.6], [0.9, -0.85, 2.6], [0.8, -1.5, -2.4], [-0.8, -1.5, -2.4]], p.waterTank > 5 ? [66, 192, 240] : [74, 90, 108], 0, -1, 0);
 add(qy(-1.08, 1.08, 1.08, 5.3, -1.2), lv.f, 0, 1, 0, dk, true);
 add([[-1.08, 1.08, -1.2], [1.08, 1.08, -1.2], [0.46, 0.88, -7.7], [-0.46, 0.88, -7.7]], lv.f, 0, 1, 0, dk, true);
 add(qy(-1.08, 1.08, -0.88, 5.3, -1.2), lv.b, 0, -1, 0);
 add([[-1.08, -0.88, -1.2], [-0.46, 0.14, -7.7], [0.46, 0.14, -7.7], [1.08, -0.88, -1.2]], lv.b, 0, -1, 0);
 add([[-0.92, 0.88, 7.2], [0.92, 0.88, 7.2], [1.08, 1.08, 5.3], [-1.08, 1.08, 5.3]], [58, 68, 84], 0, 0.8, 0.6, dk, true);
 add([[-0.92, 0.88, 7.2], [-0.92, -0.68, 7.2], [0.92, -0.68, 7.2], [0.92, 0.88, 7.2]], [38, 46, 58], 0, 0, 1);
 add([[0, 0.12, 8.6], [-0.62, 0.52, 7.2], [0.62, 0.52, 7.2]], lv.t, 0, 0.4, 0.9, dk, true);
 add([[-0.9, 1.08, 4.6], [0.9, 1.08, 4.6], [0.84, 1.78, 2.5], [-0.84, 1.78, 2.5]], [30, 76, 114], 0, 0.65, 0.75, 'rgba(210,244,255,0.68)');
 add([[-0.84, 1.78, 2.5], [0.84, 1.78, 2.5], [0.88, 1.08, -0.2], [-0.88, 1.08, -0.2]], [26, 58, 90], 0, 0.9, -0.35, 'rgba(195,232,255,0.45)');
 add([[-0.56, 1.26, 4], [-0.1, 1.26, 4], [-0.22, 1.66, 2.8], [-0.58, 1.66, 2.8]], 'rgba(255,248,218,0.72)', 0, 1, 0, null);
 add([[-7.8, 1.2, 2.1], [7.8, 1.2, 2.1], [7.5, 1.2, -1.1], [-7.5, 1.2, -1.1]], [176, 166, 156], 0, -1, 0);
 add([[-7.8, 1.46, 2.1], [7.8, 1.46, 2.1], [7.8, 1.2, 2.1], [-7.8, 1.2, 2.1]], lv.w, 0, 0.2, 1, dk, true);
 add([[-7.5, 1.44, -1.1], [7.5, 1.44, -1.1], [7.5, 1.2, -1.1], [-7.5, 1.2, -1.1]], [162, 152, 144], 0, -0.2, -1);
 add([[-7.8, 1.46, 2.1], [7.8, 1.46, 2.1], [7.5, 1.44, -1.1], [-7.5, 1.44, -1.1]], lv.w, 0, 1, 0, dk, true);
 add([[-7.8, 1.47, 2.1], [-6.1, 1.47, 2.1], [-5.9, 1.45, -1.1], [-7.5, 1.45, -1.1]], lv.t, 0, 1, 0, null);
 add([[6.1, 1.47, 2.1], [7.8, 1.47, 2.1], [7.5, 1.45, -1.1], [5.9, 1.45, -1.1]], lv.t, 0, 1, 0, null);
 add([[-3.4, 0.84, -6.4], [3.4, 0.84, -6.4], [3.1, 0.84, -8.1], [-3.1, 0.84, -8.1]], lv.w, 0, 1, 0, dk, true);
 add([[0.15, 2.3, -6.5], [0.15, 3.15, -7.2], [0.15, 3.15, -8.3], [0.15, 2.3, -8.1]], lv.t, 1, 0, 0, null);
 fs.sort((a, b) => b.pr.avgZ - a.pr.avgZ);
 if (p.droppingWater) drawWaterCascade(c, t, p, w);
 for (const f of fs) drawProjectedPoly(c, f.pr, f.fl, f.st, f.lw);
 const np0 = toW(0, 0.12, 8.7), pc = projectPoint(t, np0.x, np0.y, np0.z);
 if (pc) {
  const pr = clamp(3.3 * pc.scale, 2, 46);
  dc(c, pc.sx, pc.sy, pr, 'rgba(235,248,255,0.18)'); c.strokeStyle = 'rgba(255,244,210,0.48)'; c.lineWidth = 1.6; c.stroke();
  for (let k = 0; k < 2; k += 1) { const a = (p.propAngle || 0) + k * PI; c.strokeStyle = 'rgba(245,250,255,0.68)'; c.lineWidth = 2; c.beginPath(); c.moveTo(pc.sx - cos(a) * pr, pc.sy - sin(a) * pr); c.lineTo(pc.sx + cos(a) * pr, pc.sy + sin(a) * pr); c.stroke(); }
 }
 for (const [sx, cl] of [[-7.8, '#ff4d48'], [7.8, '#48f59a']]) {
  const nw = toW(sx, 1.44, 1.2), np = projectPoint(t, nw.x, nw.y, nw.z);
  if (np) { const r = clamp(1.3 * np.scale, 2, 6); c.globalAlpha = 0.35; dc(c, np.sx, np.sy, r * 2.5, cl); c.globalAlpha = 0.95; dc(c, np.sx, np.sy, r, cl); c.globalAlpha = 1; }
 }
 if (p.damageFlash > 0.05) drawProjectedPoly(c, projectPolygon(t, [toW(-1.1, 1.15, 5.4), toW(1.1, 1.15, 5.4), toW(1.1, 1.15, -5.5), toW(-1.1, 1.15, -5.5)]), `rgba(255,72,52,${(p.damageFlash * 0.38).toFixed(2)})`);
}

export function drawWaterCascade(c, t, p, w) {
 const sy = sin(p.yaw), cy = cos(p.yaw), dH = clamp(p.agl * 0.95, 24, 48), tm = w?.time || 0, L = [], R = [], OL = [], OR = [], sp = [];
 for (let i = 0; i <= 10; i += 1) {
  const f = i / 10, bk = 0.3 + f * f * 5.8, dr = f * 7.2 + sin(f * 5 + tm * 6) * f * 1.5, pt = projectPoint(t, p.x - sy * bk + cy * dr, p.y - 1.35 - pow(f, 1.2) * dH, p.z - cy * bk - sy * dr);
  if (!pt) continue; const hw = clamp((1.35 + pow(f, 0.85) * 8.6) * pt.scale * 0.54, 6, 76);
  sp.push({ sx: pt.sx, sy: pt.sy, hw, f }); L.push([pt.sx - hw, pt.sy]); R.push([pt.sx + hw, pt.sy]); OL.push([pt.sx - hw * 1.42, pt.sy]); OR.push([pt.sx + hw * 1.42, pt.sy]);
 }
 if (sp.length < 2) return;
 const top = sp[0], bot = sp[sp.length - 1]; c.save();
 const poly = (a, b, fl) => { c.fillStyle = fl; c.beginPath(); c.moveTo(a[0][0], a[0][1]); for (let i = 1; i < a.length; i += 1) c.lineTo(a[i][0], a[i][1]); for (let i = b.length - 1; i >= 0; i -= 1) c.lineTo(b[i][0], b[i][1]); c.closePath(); c.fill(); };
 const og = c.createLinearGradient(top.sx, top.sy, bot.sx, bot.sy);
 og.addColorStop(0, 'rgba(130,248,255,0.46)'); og.addColorStop(0.55, 'rgba(92,238,255,0.28)'); og.addColorStop(1, 'rgba(140,246,255,0)'); poly(OL, OR, og);
 const g = c.createLinearGradient(top.sx, top.sy, bot.sx, bot.sy);
 g.addColorStop(0, 'rgba(255,255,255,0.96)'); g.addColorStop(0.28, 'rgba(166,250,255,0.88)'); g.addColorStop(0.72, 'rgba(96,238,255,0.62)'); g.addColorStop(1, 'rgba(182,250,255,0.16)'); poly(L, R, g);
 c.lineCap = 'round';
 for (const k of [-0.72, -0.4, -0.12, 0.14, 0.42, 0.72]) {
  c.strokeStyle = abs(k) < 0.28 ? 'rgba(255,255,255,0.92)' : 'rgba(144,246,255,0.68)'; c.lineWidth = abs(k) < 0.28 ? 4.4 : 2.5; c.beginPath();
  sp.forEach((s, i) => { const x = s.sx + k * s.hw + sin(s.f * 9 + tm * 12 + k * 5) * s.hw * 0.18; if (i) c.lineTo(x, s.sy); else c.moveTo(x, s.sy); }); c.stroke();
 }
 for (let i = 0; i < 46; i += 1) {
  const idx = min(sp.length - 2, floor(((i * 0.37 + tm * 1.4) % 1) * (sp.length - 1))), s = sp[idx], n = sp[idx + 1], lt = sin(i * 7.3 + tm * 6) * 1.18;
  const x0 = s.sx + lt * s.hw, dx = (n.sx - s.sx) * 0.6 + lt * (n.hw - s.hw) * 0.55, dy = max(8, (n.sy - s.sy) * 0.78);
  c.strokeStyle = `rgba(${i % 2 ? '138,246,255' : '255,255,255'},${((i % 2 ? 0.78 : 0.92) * (1 - s.f * 0.45)).toFixed(2)})`;
  c.lineWidth = i % 3 ? 1.8 : 2.8; c.beginPath(); c.moveTo(x0, s.sy); c.lineTo(x0 + dx, s.sy + dy); c.stroke();
 }
 for (let k = 0; k < 5; k += 1) {
  const s = sp[max(0, sp.length - 1 - k)], mR = max(24, s.hw * 1.65), mg = c.createRadialGradient(s.sx, s.sy, 3, s.sx, s.sy, mR);
  mg.addColorStop(0, `rgba(242,254,255,${(0.56 - k * 0.08).toFixed(2)})`); mg.addColorStop(0.5, 'rgba(120,242,255,0.24)'); mg.addColorStop(1, 'rgba(112,232,255,0)');
  dc(c, s.sx, s.sy, mR, mg);
 }
 c.restore();
}

export function drawDamageSmokePlume(c, t, p, w) {
 if (p.health >= 88 || p.crashed) return;
 const cnt = p.health < 60 ? 9 : 7, sy = sin(p.yaw), cy = cos(p.yaw);
 for (let i = 0; i < cnt; i += 1) {
  const ag = (w.time * 0.75 + i / cnt) % 1, d = p.onGround ? ag * 3 : -2.2 + ag * 20, rs = p.onGround ? 1.5 + ag * 12 : 0.8 + ag * 6.5;
  const a = projectPoint(t, p.x - sy * d + sin(w.time * 3.2 + i * 1.9) * (0.6 + ag * 2), p.y + rs, p.z - cy * d + cos(w.time * 2.7 + i * 1.4) * (0.6 + ag * 1.5));
  if (!a) continue; const r = clamp((2.6 + ag * 7.8) * a.scale * 0.48, 4, 26), al = 0.38 * (1 - ag * 0.75), g = c.createRadialGradient(a.sx, a.sy, r * 0.1, a.sx, a.sy, r);
  g.addColorStop(0, `rgba(116,102,96,${al.toFixed(2)})`); g.addColorStop(0.55, `rgba(92,82,80,${(al * 0.48).toFixed(2)})`); g.addColorStop(1, 'rgba(72,66,68,0)'); dc(c, a.sx, a.sy, r, g);
  if (p.health < 75 && i < 2) dc(c, a.sx, a.sy, max(1.5, r * 0.22), `rgba(255,144,54,${(0.75 * (1 - ag)).toFixed(2)})`);
 }
}

export function drawAircraftShadow(c, t, p, w) {
 const gh = getTerrainHeight(w, p.x, p.z), h = max(0, p.y - gh); if (h > 170) return;
 const s = projectPoint(t, p.x, gh + 0.35, p.z); if (!s) return;
 c.fillStyle = `rgba(5,12,22,${clamp(0.54 * (1 - h / 170), 0.08, 0.52).toFixed(2)})`;
 c.beginPath(); c.ellipse(s.sx, s.sy, clamp(7.4 * s.scale, 3, 72), clamp(2.4 * s.scale, 1.5, 24), 0, 0, TAU); c.fill();
}
