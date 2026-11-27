import { getTerrainHeight } from './world.js';
import { clamp, WEATHER_PALETTES } from './config.js';
import { drawProjectedPoly, projectPoint, projectPolygon } from './render.js';

const { sin, cos, max, min, abs, round, floor, pow, PI } = Math, TAU = PI * 2;
const LIV = {
 player: { f: [232, 74, 42], b: [244, 236, 218], w: [248, 240, 224], t: [255, 198, 56], p: [38, 76, 114], d: [220, 232, 242], s: [255, 206, 68] },
 coastguard: { f: [246, 246, 248], b: [212, 222, 232], w: [236, 62, 48], t: [255, 216, 84], p: [48, 66, 86], d: [236, 242, 248], s: [236, 62, 48] },
 courier: { f: [245, 168, 44], b: [242, 238, 228], w: [38, 94, 142], t: [255, 224, 96], p: [34, 58, 84], d: [212, 224, 236], s: [46, 128, 178] },
};

export function drawBuiltAircraft(c, t, p, w, liv = 'player') {
 const pal = WEATHER_PALETTES[w.mission.weather] || WEATHER_PALETTES.morning, sun = pal.dir, lv = LIV[liv] || LIV.player;
 const cY = cos(p.yaw), sY = sin(p.yaw), cP = cos(p.pitch), sP = sin(p.pitch), cR = cos(p.roll), sR = sin(p.roll);
 const rot = (x, y, z) => { const rx = x * cR + y * sR, ry = -x * sR + y * cR, py = ry * cP + z * sP, pz = -ry * sP + z * cP; return { x: rx * cY + pz * sY, y: py, z: -rx * sY + pz * cY }; };
 const toW = (x, y, z) => { const r = rot(x, y, z); return { x: p.x + r.x, y: p.y + r.y, z: p.z + r.z }; };
 const isN = w.mission.weather === 'night', isS = w.mission.weather === 'sunset', amb = isN ? 0.36 : isS ? 0.42 : 0.48;
 const sh = (cl, nx, ny, nz, rm) => {
  const n = rot(nx, ny, nz), d = clamp(n.x * sun.x + n.y * sun.y + n.z * sun.z, 0, 1), f = (amb + d * (isN ? 0.48 : 0.72)) * (rm ? 1.12 : 1);
  return `rgb(${clamp(round(cl[0] * f + (isS ? 26 * d : 0)), 0, 255)},${clamp(round(cl[1] * f + (isS ? 12 * d : 0)), 0, 255)},${clamp(round(cl[2] * f + (isN ? 28 * (1 - d) : 0)), 0, 255)})`;
 };
 const fs = [], add = (pts, cl, nx, ny, nz, st = 'rgba(12,18,28,0.38)', rm = false) => { const pr = projectPolygon(t, pts.map(([x, y, z]) => toW(x, y, z))); if (pr) fs.push({ pr, fl: Array.isArray(cl) ? sh(cl, nx, ny, nz, rm) : cl, st }); };
 const qy = (x0, x1, y, z0, z1) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
 for (const s of [-1, 1]) {
  const a = s * 1.95, b = s * 3.15, m = s * 2.55, fd = p.flaps ? 0.6 : 0.05, ail = (p.aileronInput || 0) * s * 0.35;
  add(qy(a, b, -1.55, 5.1, -3.7), lv.d, 0, 1, 0, 'rgba(14,24,36,0.45)', true);
  add([[a, -1.55, 5.1], [a, -2.35, 4.5], [a, -2.25, -3.5], [a, -1.55, -3.7]], lv.p, -s, -0.25, 0);
  add([[b, -1.55, 5.1], [b, -1.55, -3.7], [b, -2.25, -3.5], [b, -2.35, 4.5]], lv.p, s, -0.25, 0);
  add([[a, -2.35, 4.5], [b, -2.35, 4.5], [b, -2.25, -3.5], [a, -2.25, -3.5]], [22, 42, 66], 0, -1, 0);
  add([[a, -1.55, 5.1], [m, -1.85, 6.4], [b, -1.55, 5.1]], lv.t, 0, 0.5, 0.85);
  for (const zp of [2.1, -1.3]) add([[s * 0.95, -0.75, zp], [m, -1.55, zp], [m, -1.55, zp - 0.5], [s * 0.95, -0.75, zp - 0.5]], [42, 54, 70], s * 0.6, 0, 0.8, null);
  add([[s * 0.9, -0.85, 2.6], [s * 0.9, -0.85, -2.4], [s * 0.8, -1.5, -2.4], [s * 0.8, -1.5, 2.4]], p.waterTank > 5 ? [42, 140, 186] : [58, 72, 88], s, -0.4, 0);
  add([[s * 1.08, 1.08, 5.3], [s * 1.08, -0.88, 5.3], [s * 1.08, -0.88, -1.2], [s * 1.08, 1.08, -1.2]], lv.f, s, -0.15, 0);
  add([[s * 1.08, 1.08, -1.2], [s * 1.08, -0.88, -1.2], [s * 0.46, 0.14, -7.7], [s * 0.46, 0.88, -7.7]], lv.f, s, -0.15, 0);
  add([[s * 1.1, 0.18, 5], [s * 1.1, -0.28, 5], [s * 0.5, 0.34, -7.2], [s * 0.5, 0.58, -7.2]], lv.s, s, 0, 0, null);
  add([[s * 1.1, 0.94, 3.6], [s * 1.1, 0.32, 3.6], [s * 1.1, 0.32, 0.6], [s * 1.1, 0.94, 0.6]], [22, 54, 82], s, 0.25, 0.1, 'rgba(190,234,255,0.4)');
  add([[s * 1.08, 1.02, 5.3], [s * 0.92, 0.86, 7.2], [s * 0.92, -0.68, 7.2], [s * 1.08, -0.88, 5.3]], [44, 52, 66], s, 0, 0.35);
  add([[s * 1.08, -0.58, 1.15], [s * 4.6, 1.24, 0.85], [s * 4.6, 1.24, 0.5], [s * 1.08, -0.58, 0.8]], [38, 48, 64], s, 0.3, 0, null);
  add([[s * 1.4, 1.38, -1.1], [s * 4.5, 1.38, -1.1], [s * 4.5, 1.36 - fd, -1.95], [s * 1.4, 1.36 - fd, -1.95]], p.flaps ? [255, 128, 42] : lv.f, 0, 1, -0.35);
  add([[s * 4.6, 1.38, -1.1], [s * 7.2, 1.38, -1.1], [s * 7.2, 1.36 + ail, -1.75], [s * 4.6, 1.36 + ail, -1.75]], lv.t, 0, 1, 0, null);
  add([[s * 0.12, 0.8, -5.4], [s * 0.12, 3.85, -7.7], [s * 0.12, 3.85, -8.7], [s * 0.12, 0.6, -8.2]], lv.f, s, 0.1, 0);
 }
 add([[-0.9, -0.85, 2.6], [0.9, -0.85, 2.6], [0.8, -1.5, -2.4], [-0.8, -1.5, -2.4]], p.waterTank > 5 ? [58, 178, 226] : [74, 90, 108], 0, -1, 0);
 add(qy(-1.08, 1.08, 1.08, 5.3, -1.2), lv.f, 0, 1, 0, 'rgba(12,18,28,0.35)', true);
 add([[-1.08, 1.08, -1.2], [1.08, 1.08, -1.2], [0.46, 0.88, -7.7], [-0.46, 0.88, -7.7]], lv.f, 0, 1, 0);
 add(qy(-1.08, 1.08, -0.88, 5.3, -1.2), lv.b, 0, -1, 0);
 add([[-1.08, -0.88, -1.2], [-0.46, 0.14, -7.7], [0.46, 0.14, -7.7], [1.08, -0.88, -1.2]], lv.b, 0, -1, 0);
 add([[-0.92, 0.88, 7.2], [0.92, 0.88, 7.2], [1.08, 1.08, 5.3], [-1.08, 1.08, 5.3]], [52, 60, 74], 0, 0.8, 0.6);
 add([[-0.92, 0.88, 7.2], [-0.92, -0.68, 7.2], [0.92, -0.68, 7.2], [0.92, 0.88, 7.2]], [34, 40, 50], 0, 0, 1);
 add([[0, 0.12, 8.6], [-0.62, 0.52, 7.2], [0.62, 0.52, 7.2]], lv.t, 0, 0.4, 0.9);
 add([[-0.9, 1.08, 4.6], [0.9, 1.08, 4.6], [0.84, 1.78, 2.5], [-0.84, 1.78, 2.5]], [26, 66, 98], 0, 0.65, 0.75, 'rgba(190,234,255,0.55)');
 add([[-0.84, 1.78, 2.5], [0.84, 1.78, 2.5], [0.88, 1.08, -0.2], [-0.88, 1.08, -0.2]], [24, 52, 80], 0, 0.9, -0.35, 'rgba(180,224,250,0.35)');
 add([[-0.56, 1.26, 4], [-0.1, 1.26, 4], [-0.22, 1.66, 2.8], [-0.58, 1.66, 2.8]], 'rgba(255,244,210,0.58)', 0, 1, 0, null);
 add([[-7.8, 1.2, 2.1], [7.8, 1.2, 2.1], [7.5, 1.2, -1.1], [-7.5, 1.2, -1.1]], [162, 152, 142], 0, -1, 0);
 add([[-7.8, 1.46, 2.1], [7.8, 1.46, 2.1], [7.8, 1.2, 2.1], [-7.8, 1.2, 2.1]], lv.w, 0, 0.2, 1);
 add([[-7.5, 1.44, -1.1], [7.5, 1.44, -1.1], [7.5, 1.2, -1.1], [-7.5, 1.2, -1.1]], [150, 140, 134], 0, -0.2, -1);
 add([[-7.8, 1.46, 2.1], [7.8, 1.46, 2.1], [7.5, 1.44, -1.1], [-7.5, 1.44, -1.1]], lv.w, 0, 1, 0, 'rgba(16,28,42,0.32)', true);
 add([[-7.8, 1.47, 2.1], [-6.1, 1.47, 2.1], [-5.9, 1.45, -1.1], [-7.5, 1.45, -1.1]], lv.t, 0, 1, 0, null);
 add([[6.1, 1.47, 2.1], [7.8, 1.47, 2.1], [7.5, 1.45, -1.1], [5.9, 1.45, -1.1]], lv.t, 0, 1, 0, null);
 add([[-3.4, 0.84, -6.4], [3.4, 0.84, -6.4], [3.1, 0.84, -8.1], [-3.1, 0.84, -8.1]], lv.w, 0, 1, 0);
 add([[0.15, 2.3, -6.5], [0.15, 3.15, -7.2], [0.15, 3.15, -8.3], [0.15, 2.3, -8.1]], lv.t, 1, 0, 0, null);
 fs.sort((a, b) => b.pr.avgZ - a.pr.avgZ);
 if (p.droppingWater) drawWaterCascade(c, t, p, w);
 for (const f of fs) drawProjectedPoly(c, f.pr, f.fl, f.st, 0.8);
 const np0 = toW(0, 0.12, 8.7), pc = projectPoint(t, np0.x, np0.y, np0.z);
 if (pc) {
  const pr = clamp(3.3 * pc.scale, 2, 46);
  c.fillStyle = 'rgba(230,245,255,0.16)'; c.beginPath(); c.arc(pc.sx, pc.sy, pr, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(255,244,210,0.42)'; c.lineWidth = 1.6; c.stroke();
  for (let k = 0; k < 2; k += 1) { const a = (p.propAngle || 0) + k * PI; c.strokeStyle = 'rgba(240,248,255,0.62)'; c.lineWidth = 2; c.beginPath(); c.moveTo(pc.sx - cos(a) * pr, pc.sy - sin(a) * pr); c.lineTo(pc.sx + cos(a) * pr, pc.sy + sin(a) * pr); c.stroke(); }
 }
 for (const [sx, cl] of [[-7.8, '#ff4d48'], [7.8, '#48f59a']]) {
  const nw = toW(sx, 1.44, 1.2), np = projectPoint(t, nw.x, nw.y, nw.z);
  if (np) { const r = clamp(1.3 * np.scale, 2, 6); c.fillStyle = cl; c.globalAlpha = 0.35; c.beginPath(); c.arc(np.sx, np.sy, r * 2.5, 0, TAU); c.fill(); c.globalAlpha = 0.95; c.beginPath(); c.arc(np.sx, np.sy, r, 0, TAU); c.fill(); c.globalAlpha = 1; }
 }
 if (p.damageFlash > 0.05) drawProjectedPoly(c, projectPolygon(t, [toW(-1.1, 1.15, 5.4), toW(1.1, 1.15, 5.4), toW(1.1, 1.15, -5.5), toW(-1.1, 1.15, -5.5)]), `rgba(255,72,52,${(p.damageFlash * 0.38).toFixed(2)})`);
}

export function drawWaterCascade(c, t, p, w) {
 const sy = sin(p.yaw), cy = cos(p.yaw), dH = clamp(p.agl * 0.88, 20, 44), tm = w?.time || 0, L = [], R = [], sp = [];
 for (let i = 0; i <= 9; i += 1) {
  const f = i / 9, bk = 0.4 + f * f * 5.6, dr = f * 6.5 + sin(f * 5 + tm * 6) * f * 1.4, pt = projectPoint(t, p.x - sy * bk + cy * dr, p.y - 1.45 - pow(f, 1.25) * dH, p.z - cy * bk - sy * dr);
  if (!pt) continue; const hw = clamp((0.5 + pow(f, 0.9) * 5.2) * pt.scale * 0.44, 2.5, 42);
  sp.push({ sx: pt.sx, sy: pt.sy, hw, f }); L.push([pt.sx - hw, pt.sy]); R.push([pt.sx + hw, pt.sy]);
 }
 if (sp.length < 2) return;
 const top = sp[0], bot = sp[sp.length - 1]; c.save();
 const g = c.createLinearGradient(top.sx, top.sy, bot.sx, bot.sy);
 g.addColorStop(0, 'rgba(235,253,255,0.82)'); g.addColorStop(0.26, 'rgba(104,232,255,0.56)'); g.addColorStop(0.68, 'rgba(148,240,255,0.22)'); g.addColorStop(1, 'rgba(180,246,255,0)');
 c.fillStyle = g; c.beginPath(); c.moveTo(L[0][0], L[0][1]);
 for (let i = 1; i < L.length; i += 1) c.lineTo(L[i][0], L[i][1]);
 for (let i = R.length - 1; i >= 0; i -= 1) c.lineTo(R[i][0], R[i][1]);
 c.closePath(); c.fill(); c.lineCap = 'round';
 for (const k of [-0.62, -0.25, 0.12, 0.55]) {
  c.strokeStyle = abs(k) < 0.3 ? 'rgba(248,255,255,0.75)' : 'rgba(116,236,255,0.48)'; c.lineWidth = abs(k) < 0.3 ? 2.8 : 1.7; c.beginPath();
  sp.forEach((s, i) => { const x = s.sx + k * s.hw + sin(s.f * 9 + tm * 12 + k * 5) * s.hw * 0.2; if (i) c.lineTo(x, s.sy); else c.moveTo(x, s.sy); });
  c.stroke();
 }
 for (let i = 0; i < 30; i += 1) {
  const idx = min(sp.length - 2, floor(((i * 0.37 + tm * 1.4) % 1) * (sp.length - 1))), s = sp[idx], n = sp[idx + 1];
  const lt = sin(i * 7.3 + tm * 6) * 0.96, x0 = s.sx + lt * s.hw, dx = (n.sx - s.sx) * 0.55 + lt * (n.hw - s.hw) * 0.5, dy = max(6, (n.sy - s.sy) * 0.72);
  c.strokeStyle = `rgba(${i % 3 ? '112,236,255' : '250,254,255'},${((i % 3 ? 0.66 : 0.78) * (1 - s.f * 0.55)).toFixed(2)})`;
  c.lineWidth = i % 3 ? 1.3 : 2; c.beginPath(); c.moveTo(x0, s.sy); c.lineTo(x0 + dx, s.sy + dy); c.stroke();
 }
 for (let k = 0; k < 3; k += 1) {
  const s = sp[min(sp.length - 1, sp.length - 1 - k)], mR = max(16, s.hw * 1.45), mg = c.createRadialGradient(s.sx, s.sy, 2, s.sx, s.sy, mR);
  mg.addColorStop(0, `rgba(215,250,255,${(0.3 - k * 0.06).toFixed(2)})`); mg.addColorStop(0.55, 'rgba(112,232,255,0.12)'); mg.addColorStop(1, 'rgba(112,232,255,0)');
  c.fillStyle = mg; c.beginPath(); c.arc(s.sx, s.sy, mR, 0, TAU); c.fill();
 }
 c.restore();
}

export function drawDamageSmokePlume(c, t, p, w) {
 if (p.health >= 88 || p.crashed) return;
 const cnt = p.health < 60 ? 9 : 7, sy = sin(p.yaw), cy = cos(p.yaw);
 for (let i = 0; i < cnt; i += 1) {
  const ag = (w.time * 0.75 + i / cnt) % 1, d = p.onGround ? ag * 3 : -2.2 + ag * 20, rs = p.onGround ? 1.5 + ag * 12 : 0.8 + ag * 6.5;
  const a = projectPoint(t, p.x - sy * d + sin(w.time * 3.2 + i * 1.9) * (0.6 + ag * 2), p.y + rs, p.z - cy * d + cos(w.time * 2.7 + i * 1.4) * (0.6 + ag * 1.5));
  if (!a) continue; const r = clamp((2.6 + ag * 7.8) * a.scale * 0.48, 4, 26), al = 0.38 * (1 - ag * 0.75);
  const g = c.createRadialGradient(a.sx, a.sy, r * 0.1, a.sx, a.sy, r);
  g.addColorStop(0, `rgba(116,102,96,${al.toFixed(2)})`); g.addColorStop(0.55, `rgba(92,82,80,${(al * 0.48).toFixed(2)})`); g.addColorStop(1, 'rgba(72,66,68,0)');
  c.fillStyle = g; c.beginPath(); c.arc(a.sx, a.sy, r, 0, TAU); c.fill();
  if (p.health < 75 && i < 2) { c.fillStyle = `rgba(255,144,54,${(0.75 * (1 - ag)).toFixed(2)})`; c.beginPath(); c.arc(a.sx, a.sy, max(1.5, r * 0.22), 0, TAU); c.fill(); }
 }
}

export function drawAircraftShadow(c, t, p, w) {
 const gh = getTerrainHeight(w, p.x, p.z), h = max(0, p.y - gh); if (h > 170) return;
 const s = projectPoint(t, p.x, gh + 0.35, p.z); if (!s) return;
 c.fillStyle = `rgba(5,12,22,${clamp(0.54 * (1 - h / 170), 0.08, 0.52).toFixed(2)})`;
 c.beginPath(); c.ellipse(s.sx, s.sy, clamp(7.4 * s.scale, 3, 72), clamp(2.4 * s.scale, 1.5, 24), 0, 0, TAU); c.fill();
}
