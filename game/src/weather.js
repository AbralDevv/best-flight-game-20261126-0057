import { clamp } from './config.js';
import { projectPoint } from './render.js';

const { sin, cos, abs, max, floor, hypot, tan, PI } = Math, TAU = PI * 2;
const lg = (c, x0, y0, x1, y1, st) => { const g = c.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, cl]) => g.addColorStop(o, cl)); return g; };
const rg = (c, x, y, r0, r1, st) => { const g = c.createRadialGradient(x, y, r0, x, y, r1); st.forEach(([o, cl]) => g.addColorStop(o, cl)); return g; };

export function drawSkyAndOcean(c, t, w, pal) {
 const hy = clamp(t.cy + tan(t.pitch) * t.focal, -t.height * 0.3, t.height * 1.15), wx = w.mission.weather;
 c.fillStyle = lg(c, 0, 0, 0, max(1, hy + 20), [[0, pal.top], [0.56, pal.mid], [1, pal.hor]]); c.fillRect(0, 0, t.width, t.height);
 const sd = pal.dir, sp = projectPoint(t, t.x + sd.x * 1400, t.y + sd.y * 1400, t.z + sd.z * 1400);
 if (wx === 'night') {
  c.fillStyle = 'rgba(226,238,255,0.9)';
  for (let i = 0; i < 85; i += 1) { c.globalAlpha = 0.38 + 0.54 * abs(sin(w.time * 1.4 + i)); c.fillRect(((i * 173.3) % 1) * t.width, ((i * 97.7) % 1) * max(40, hy * 0.85), 1.9, 1.9); }
  c.globalAlpha = 1;
 }
 if (sp && sp.sy > -120 && sp.sy < hy + 60) {
  const R = wx === 'sunset' ? 48 : 30;
  c.fillStyle = rg(c, sp.sx, sp.sy, 4, R * 4.4, [[0, pal.glow], [0.55, wx === 'sunset' ? 'rgba(255,102,36,0.32)' : 'rgba(255,200,120,0.14)'], [1, 'rgba(255,140,60,0)']]);
  c.beginPath(); c.arc(sp.sx, sp.sy, R * 4.4, 0, TAU); c.fill(); c.fillStyle = pal.sun; c.beginPath(); c.arc(sp.sx, sp.sy, R, 0, TAU); c.fill();
 }
 if (hy < t.height) {
  const y0 = max(0, hy); c.fillStyle = lg(c, 0, y0, 0, t.height, [[0, pal.far], [0.42, pal.sea], [1, pal.near]]); c.fillRect(0, y0, t.width, t.height - y0);
  c.fillStyle = wx === 'sunset' ? 'rgba(255,206,112,0.34)' : wx === 'night' ? 'rgba(156,192,255,0.22)' : 'rgba(195,248,255,0.24)';
  for (let i = 0; i < 36; i += 1) { const f = (i + 0.5) / 36; c.fillRect(((i * 211.7 + w.time * (18 + f * 24)) % (t.width + 180)) - 90, hy + f * f * (t.height - hy), 36 + f * 145, 1.6 + f * 2); }
  if (sp) {
   c.fillStyle = wx === 'sunset' ? 'rgba(255,208,108,0.75)' : pal.glow;
   for (let i = 0; i < 24; i += 1) { const f = i / 24, gw = 30 + f * 136; c.globalAlpha = (0.16 + (1 - f) * 0.28) * (wx === 'sunset' ? 1.15 : 0.85); c.fillRect(sp.sx + sin(i * 2.7 + w.time * 0.8) * (10 + f * 36) - gw * 0.5, hy + 6 + f * f * (t.height - hy - 12), gw, 2.2 + f * 2.4); }
   c.globalAlpha = 1;
  }
 }
 c.fillStyle = lg(c, 0, hy - 36, 0, hy + 36, [[0, 'rgba(0,0,0,0)'], [0.5, pal.haze], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, hy - 36, t.width, 72);
}

export function drawVolumetricClouds(c, t, w, pal) {
 for (const { cl } of w.clouds.map((cl) => ({ cl, d: (cl.x - t.x) ** 2 + (cl.z - t.z) ** 2 })).filter((o) => o.d < 625e4).sort((a, b) => b.d - a.d))
  for (const pf of cl.puffs) {
   const a = projectPoint(t, cl.x + pf.ox, cl.y + pf.oy, cl.z + pf.oz); if (!a || a.z > 2600) continue;
   const r = clamp(pf.r * a.scale * 0.62, 6, 130);
   c.fillStyle = pal.cs; c.globalAlpha = 0.78; c.beginPath(); c.ellipse(a.sx, a.sy + r * 0.16, r * 1.22, r * 0.62, 0, 0, TAU); c.fill();
   c.fillStyle = pal.cl; c.globalAlpha = 0.88; c.beginPath(); c.ellipse(a.sx - r * 0.1, a.sy - r * 0.08, r * 1.05, r * 0.52, 0, 0, TAU); c.fill();
  }
 c.globalAlpha = 1;
}

export function drawLightningBolt(c, t, w) {
 if (!w.lightning?.active) return;
 const L = w.lightning, tp = projectPoint(t, L.x, 340, L.z), bt = projectPoint(t, L.x + 24, 2, L.z + 10); if (!tp || !bt) return;
 c.save();
 c.fillStyle = rg(c, tp.sx, tp.sy + 48, 12, t.width * 0.52, [[0, 'rgba(204,234,255,0.36)'], [0.5, 'rgba(136,188,255,0.14)'], [1, 'rgba(120,170,255,0)']]); c.fillRect(0, 0, t.width, t.height);
 const ps = [{ x: tp.sx, y: max(0, tp.sy) }];
 for (let i = 1; i <= 8; i += 1) { const f = i / 8; ps.push({ x: tp.sx + (bt.sx - tp.sx) * f + (i < 8 ? sin(i * 19.37 + L.x * 0.11) * 28 * (1 - f * 0.35) : 0), y: tp.sy + (bt.sy - tp.sy) * f }); }
 const ch = (a, cl, lw) => { c.strokeStyle = cl; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); a.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.stroke(); };
 const b1 = [ps[2], { x: ps[2].x - 36, y: ps[2].y + 44 }, { x: ps[2].x - 62, y: ps[2].y + 96 }], b2 = [ps[4], { x: ps[4].x + 40, y: ps[4].y + 50 }, { x: ps[4].x + 64, y: ps[4].y + 88 }];
 ch(ps, 'rgba(136,204,255,0.52)', 22); ch(b1, 'rgba(136,204,255,0.42)', 12); ch(b2, 'rgba(136,204,255,0.42)', 11);
 ch(ps, '#fff', 5.4); ch(b1, '#f2f9ff', 2.8); ch(b2, '#f2f9ff', 2.6); c.restore();
}

export function drawSearchlightCone(c, t, p, w, ck = false) {
 if (!p.searchlightOn) return;
 const rw = w.diverted && w.altRunway ? w.altRunway : w.runway, ax = w.rescueVessel ? w.rescueVessel.x * 0.4 + rw.thresholdPos.x * 0.6 : rw.thresholdPos.x, az = w.rescueVessel ? w.rescueVessel.z * 0.4 + rw.thresholdPos.z * 0.6 : rw.thresholdPos.z;
 const tg = projectPoint(t, ax, 2, az) || projectPoint(t, p.x + sin(p.yaw) * 260, 2, p.z + cos(p.yaw) * 260); if (!tg) return;
 const pt = ck ? null : projectPoint(t, p.x + sin(p.yaw) * 6, p.y - 1.2, p.z + cos(p.yaw) * 6), sx = pt ? pt.sx : t.cx, sy = pt ? pt.sy : t.height - 270;
 const dx = tg.sx - sx, dy = tg.sy - sy, l = hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, sp = ck ? 132 : 52;
 const cone = (w0, w1, g) => { c.fillStyle = g; c.beginPath(); c.moveTo(sx - nx * w0, sy - ny * w0); c.lineTo(sx + nx * w0, sy + ny * w0); c.lineTo(tg.sx + nx * w1, tg.sy + ny * w1); c.lineTo(tg.sx - nx * w1, tg.sy - ny * w1); c.closePath(); c.fill(); };
 cone(12, sp, lg(c, sx, sy, tg.sx, tg.sy, [[0, 'rgba(255,242,172,0.58)'], [0.55, 'rgba(255,222,120,0.3)'], [1, 'rgba(255,220,120,0.06)']]));
 cone(5, sp * 0.46, lg(c, sx, sy, tg.sx, tg.sy, [[0, 'rgba(255,252,224,0.62)'], [0.65, 'rgba(255,234,156,0.22)'], [1, 'rgba(255,234,156,0)']]));
 c.fillStyle = rg(c, tg.sx, tg.sy, 6, sp * 1.25, [[0, 'rgba(255,248,202,0.68)'], [0.48, 'rgba(255,220,118,0.3)'], [1, 'rgba(255,200,90,0)']]);
 c.beginPath(); c.ellipse(tg.sx, tg.sy, sp * 1.25, sp * 0.46, 0, 0, TAU); c.fill();
}

export function drawRainStreaks(c, W, H, w, pal) {
 const ri = pal.rain || 0; if (ri <= 0) return;
 c.strokeStyle = w.mission.weather === 'night' ? 'rgba(192,224,255,0.36)' : 'rgba(205,228,248,0.34)'; c.lineWidth = 1.3; c.beginPath();
 for (let i = 0; i < floor(ri * 120); i += 1) { const x = ((i * 137.5 + w.time * 260) % (W + 40)) - 20, y = ((i * 89.3 + w.time * 640) % (H + 30)) - 15; c.moveTo(x, y); c.lineTo(x - 6, y + 20); }
 c.stroke();
}
