import { drawAircraftShadow, drawBuiltAircraft, drawDamageSmokePlume } from './aircraft.js';
import { drawLightningBolt, drawRainStreaks, drawSearchlightCone, drawSkyAndOcean, drawVolumetricClouds } from './weather.js';
import { getPapiStatus, getTerrainHeight } from './world.js';
import { CAMERA, clamp, font, normAngle, roundRect, WEATHER_PALETTES } from './config.js';
export { roundRect };

const { sin, cos, hypot, max, min, abs, PI, round, sqrt, tan } = Math, TAU = PI * 2;
const mix = (a, b, t) => { const k = clamp(t, 0, 1); return `rgb(${round(a[0] + (b[0] - a[0]) * k)},${round(a[1] + (b[1] - a[1]) * k)},${round(a[2] + (b[2] - a[2]) * k)})`; };
const disc = (c, x, y, r, fl) => { c.fillStyle = fl; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const ln = (c, x0, y0, x1, y1, st, lw) => { c.strokeStyle = st; c.lineWidth = lw; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
const puff = (c, x, y, r, c0, c1, c2) => { const g = c.createRadialGradient(x, y, r * 0.08, x, y, r); g.addColorStop(0, c0); g.addColorStop(0.52, c1); g.addColorStop(1, c2); disc(c, x, y, r, g); };
const tag = (c, x, y, w, h, st, txt, col, sz, al = 'center') => { c.fillStyle = 'rgba(9,18,32,0.84)'; c.strokeStyle = st; c.lineWidth = 1.2; roundRect(c, x, y, w, h, 4); c.fill(); c.stroke(); c.fillStyle = col; c.font = font(800, sz); c.textAlign = al; c.textBaseline = 'middle'; c.fillText(txt, al === 'center' ? x + w * 0.5 : x + 5, y + h * 0.5); };

export function renderWorldScene(c, W, H, w, p, cam, tr = null) {
 const pal = WEATHER_PALETTES[w.mission.weather] || WEATHER_PALETTES.morning, t = buildCameraTransform(cam, W, H);
 drawSkyAndOcean(c, t, w, pal);
 for (const { o } of w.islands.map((o) => ({ o, d: (o.x - t.x) ** 2 + (o.z - t.z) ** 2 })).sort((a, b) => b.d - a.d)) {
  drawIsland(c, t, o, w, pal);
  if (o.isRunwayIsland && !o.isAltRunwayIsland) drawRunwayAndPapi(c, t, w.runway, w, p);
  if (o.isAltRunwayIsland && w.altRunway) drawRunwayAndPapi(c, t, w.altRunway, w, p);
 }
 drawScoopBuoys(c, t, w); drawRescueVessel(c, t, w); drawWildfirePlumes(c, t, w); drawVolumetricClouds(c, t, w, pal);
 drawTargetRings(c, t, w, p); drawAirTrafficPlanes(c, t, tr, w); drawTrailsAndParticles(c, t, w, p); drawWaterSpray(c, t, w, p);
 if (!cam.cockpit) { drawAircraftShadow(c, t, p, w); drawBuiltAircraft(c, t, p, w, 'player'); drawDamageSmokePlume(c, t, p, w); }
 if (p.searchlightOn) drawSearchlightCone(c, t, p, w, cam.cockpit);
 drawLightningBolt(c, t, w); drawAtmosphericEffects(c, W, H, p, w, pal); drawRainStreaks(c, W, H, w, pal);
}

export function drawWildfirePlumes(c, t, w) {
 for (const f of w.fires || []) {
  if (f.extinguished) continue;
  const b = projectPoint(t, f.x, f.y, f.z); if (!b || b.z > 2400) continue;
  const sc = clamp(f.radius * b.scale * 0.74, 10, 82);
  for (let i = 9; i >= 0; i -= 1) {
   const ag = (w.time * 0.34 + i / 10 + f.phase) % 1, a = projectPoint(t, f.x + ag * 22 + sin(i * 2.1 + f.phase * 5) * (4 + ag * 9), f.y + 8 + ag * 78, f.z - ag * 8 + cos(i * 1.7 + f.phase * 4) * (3 + ag * 6));
   if (!a) continue;
   const r = clamp((f.radius * 0.75 + ag * 24) * a.scale * 0.46, 8, 52), fd = (1 - ag * 0.68) * f.intensity, low = ag < 0.25;
   puff(c, a.sx, a.sy, r, `rgba(${low ? '164,84,48' : '78,66,64'},${((low ? 0.5 : 0.46) * fd).toFixed(2)})`, `rgba(${low ? '112,68,56' : '64,58,60'},${((low ? 0.28 : 0.24) * fd).toFixed(2)})`, 'rgba(54,50,54,0)');
  }
  puff(c, b.sx, b.sy - sc * 0.28, sc * 2.5, `rgba(255,214,96,${(0.76 * f.intensity).toFixed(2)})`, `rgba(255,94,24,${(0.46 * f.intensity).toFixed(2)})`, 'rgba(255,44,12,0)');
  const tg = (fx, by, fw, fh, ld, fl) => { c.fillStyle = fl; c.beginPath(); c.moveTo(fx - fw, by + 3); c.bezierCurveTo(fx - fw * 0.95, by - fh * 0.4, fx - fw * 0.1 + ld * 0.5, by - fh * 0.74, fx + ld, by - fh); c.bezierCurveTo(fx + fw * 0.38 + ld * 0.6, by - fh * 0.66, fx + fw * 0.95, by - fh * 0.32, fx + fw, by + 3); c.closePath(); c.fill(); };
  for (let k = -3; k <= 3; k += 1) {
   const varH = 0.74 + 0.36 * abs(sin(k * 2.3 + f.phase)), flk = 0.85 + 0.28 * sin(w.time * 10.5 + f.phase + k * 1.9);
   const fx = b.sx + k * sc * 0.26 + sin(k * 3.1) * sc * 0.08, by = b.sy + sin(k * 2.5 + f.phase) * sc * 0.12;
   const fh = sc * (1.3 - abs(k) * 0.13) * varH * flk * f.intensity, fw = sc * (0.36 - abs(k) * 0.03), ld = (0.14 + 0.16 * sin(w.time * 6.8 + k * 2.1)) * fh;
   tg(fx, by, fw * 1.18, fh * 1.05, ld * 1.15, '#c4220e'); tg(fx, by, fw * 0.88, fh * 0.88, ld * 0.88, '#ff5c14');
   if (abs(k) <= 2) tg(fx, by, fw * 0.56, fh * 0.62, ld * 0.6, '#ffcb36');
   if (abs(k) <= 1) tg(fx, by, fw * 0.28, fh * 0.36, ld * 0.32, '#fff6be');
  }
  for (let e = 0; e < 7; e += 1) { const ef = (w.time * 0.85 + e * 0.14 + f.phase) % 1; disc(c, b.sx + sin(e * 4.3 + w.time * 5) * sc * 0.8 + ef * sc * 0.35, b.sy - sc * (0.35 + ef * 1.65), max(1.5, (1 - ef) * 3.2), `rgba(255,228,118,${(0.92 * (1 - ef)).toFixed(2)})`); }
 }
}

export function drawRescueVessel(c, t, w) {
 const v = w.rescueVessel; if (!v) return;
 const mp = (a) => projectPolygon(t, a.map(([x, y, z]) => ({ x: v.x + x, y, z: v.z + z })));
 drawProjectedPoly(c, mp([[-11, 1.4, -4], [11, 1.4, -4], [14, 2.2, 0], [11, 1.4, 4], [-11, 1.4, 4]]), '#d93c32', '#6e1612', 1.2);
 drawProjectedPoly(c, mp([[-4, 1.6, -2.4], [3, 1.6, -2.4], [3, 6.2, -2.4], [-4, 6.2, -2.4]]), '#fff2d8', '#33485c', 1);
 const pu = 0.65 + 0.35 * sin(v.flarePhase * 5.2);
 for (const fl of v.flares) { const q = projectPoint(t, v.x + fl.dx, 1.5, v.z + fl.dz); if (!q) continue; const r = clamp(4.2 * q.scale * 0.45, 3.5, 13); disc(c, q.sx, q.sy, r * 3.2, `rgba(255,112,42,${(0.45 * pu).toFixed(2)})`); disc(c, q.sx, q.sy, r, '#ff6a28'); disc(c, q.sx, q.sy, r * 0.48, '#fff3b8'); }
 const vp = projectPoint(t, v.x, 9, v.z); if (vp && vp.z < 1800) tag(c, vp.sx - 44, vp.sy - 20, 88, 18, '#ff7b38', 'SOS TRAWLER', '#ffd86b', 10.5);
}

export function drawRunwayAndPapi(c, t, rw, w, p) {
 const wx = w.mission.weather, d = wx === 'dusk' || wx === 'night', s = wx === 'sunset', lit = d || s || wx === 'storm';
 drawProjectedPoly(c, projectPolygon(t, rw.shoulderCorners), d ? '#242b38' : s ? '#6b4d44' : '#b2a684');
 drawProjectedPoly(c, projectPolygon(t, rw.corners), d ? '#121a28' : s ? '#262430' : '#2e3846', rw.isAlt ? '#ffbe55' : '#d8e4ee', 1.4);
 for (const b of rw.thresholdBars) drawProjectedPoly(c, projectPolygon(t, b), 'rgba(248,252,255,0.92)');
 for (const b of rw.dashes) drawProjectedPoly(c, projectPolygon(t, b), rw.isAlt ? 'rgba(255,204,96,0.9)' : 'rgba(255,245,206,0.9)');
 if (p.onGround && p.touchdownRecorded) for (const k of [-2.4, 2.4]) drawProjectedPoly(c, projectPolygon(t, [rw.toWorld(k - 0.5, -rw.length * 0.36, 0.1), rw.toWorld(k + 0.5, -rw.length * 0.36, 0.1), rw.toWorld(k + 0.5, rw.length * 0.1, 0.1), rw.toWorld(k - 0.5, rw.length * 0.1, 0.1)]), 'rgba(12,14,18,0.68)');
 for (const lt of rw.edgeLights) {
  const q = projectPoint(t, lt.pos.x, lt.pos.y, lt.pos.z); if (!q || q.z > 2500) continue;
  const r = clamp((lt.end ? 2.8 : d ? 2.4 : 1.7) * q.scale * 0.55, d ? 2.4 : 1.6, 8);
  c.globalAlpha = lit ? 1 : 0.8; disc(c, q.sx, q.sy, r, lt.color);
  if (lit || lt.end) { c.globalAlpha = d ? 0.48 : 0.28; disc(c, q.sx, q.sy, r * (d ? 4 : 2.8), lt.color); }
 }
 c.globalAlpha = 1; drawProjectedPoly(c, rw.papiHousing && projectPolygon(t, rw.papiHousing), '#0b141e', '#62809c', 1.4);
 const papi = getPapiStatus(rw, p);
 rw.papiLights.forEach((pl, i) => {
  const q = projectPoint(t, pl.pos.x, pl.pos.y, pl.pos.z); if (!q || q.z > 2300) return;
  const iw = papi.lights[i], r = clamp(3.8 * q.scale * 0.65, 4, 12);
  disc(c, q.sx, q.sy, r * 3.4, iw ? 'rgba(255,252,232,0.52)' : 'rgba(255,44,54,0.6)');
  disc(c, q.sx, q.sy, r + 1.3, '#0b141e'); disc(c, q.sx, q.sy, r, iw ? '#fff' : '#ff303e'); disc(c, q.sx, q.sy, r * 0.42, iw ? '#fffbe6' : '#ffd2d6');
 });
 for (const st of rw.structures) {
  if (st.kind === 'hangar') drawBox(c, t, st.pos, st.width, st.depth, st.height, st.heading, d ? '#702a24' : '#d95341', d ? '#5a6878' : '#f3ede2', d ? '#3a4654' : '#c8c0b4');
  else if (st.kind === 'tower') { drawBox(c, t, st.pos, st.width, st.depth, st.height, st.heading, '#394c62', d ? '#546478' : '#e6edf4', d ? '#344254' : '#b4c2d1'); drawBox(c, t, { x: st.pos.x, y: st.pos.y + st.height - 5.5, z: st.pos.z }, st.width + 2.5, st.depth + 2.5, 4.2, st.heading, '#2c3d50', d ? '#ffcf66' : '#63c8eb', '#3b96bd'); }
  else if (st.kind === 'windsock') {
   const b = projectPoint(t, st.pos.x, st.pos.y, st.pos.z), tp = projectPoint(t, st.pos.x, st.pos.y + st.height, st.pos.z);
   if (b && tp && b.z < 1500) {
    ln(c, b.sx, b.sy, tp.sx, tp.sy, '#dde5ed', max(1.2, 0.36 * b.scale));
    const wl = clamp(6 + w.currentWindSpeed * 0.7, 6, 15), sp = max(1, w.currentWindSpeed), tip = projectPoint(t, st.pos.x + (w.currentWindX / sp) * wl, st.pos.y + st.height - 1.2 + sin(w.time * 9) * 0.5, st.pos.z + (w.currentWindZ / sp) * wl);
    if (tip) { c.lineCap = 'round'; ln(c, tp.sx, tp.sy, tip.sx, tip.sy, '#ff6b2c', clamp(1.53 * tp.scale, 2.5, 9)); }
   }
  } else if (st.kind === 'lighthouse') {
   const pts = [0, 0.33, 0.68, 1].map((f) => projectPoint(t, st.pos.x, st.pos.y + st.height * f, st.pos.z));
   if (pts.every(Boolean) && pts[0].z < 2600) {
    const w0 = clamp(st.radius * pts[0].scale * 0.85, 2, 16), rs = [w0, w0 * 0.82, w0 * 0.66, w0 * 0.5];
    ['#f7f4ec', '#df4438', '#f7f4ec'].forEach((cl, k) => { c.fillStyle = cl; c.beginPath(); c.moveTo(pts[k].sx - rs[k], pts[k].sy); c.lineTo(pts[k].sx + rs[k], pts[k].sy); c.lineTo(pts[k + 1].sx + rs[k + 1], pts[k + 1].sy); c.lineTo(pts[k + 1].sx - rs[k + 1], pts[k + 1].sy); c.closePath(); c.fill(); });
    const pu = 0.55 + 0.45 * sin(w.time * 3.1), p3 = pts[3], w3 = rs[3];
    disc(c, p3.sx, p3.sy - w3 * 0.8, w3 * (3 + pu * 1.5), `rgba(255,232,140,${(0.42 + pu * 0.42).toFixed(2)})`); disc(c, p3.sx, p3.sy - w3 * 0.8, max(2.5, w3 * 0.9), '#fff9d1');
   }
  }
 }
}

export function createCameraState(p) {
 return { x: p.x - sin(p.yaw) * CAMERA.followDist, y: p.y + CAMERA.followHeight, z: p.z - cos(p.yaw) * CAMERA.followDist, yaw: p.yaw, pitch: p.pitch * CAMERA.horizonPitchRatio - 0.05, roll: p.roll * CAMERA.horizonRollRatio, cockpit: false, trauma: 0 };
}

export function updateCamera(cam, p, w, dt, snap = false) {
 const oY = normAngle(p.yaw + (cam.yawOffset ?? (p.landedStopped ? 0.42 : 0))), tY = normAngle(oY + (cam.panYaw || 0));
 const tP = cam.pitchOverride ?? (cam.cockpit ? clamp(p.pitch * 0.72 - 0.11, -0.34, 0.25) : p.landedStopped ? -0.05 : p.onGround ? -0.06 : clamp(p.pitch * CAMERA.horizonPitchRatio - 0.05, -0.42, 0.34));
 const tR = cam.cockpit ? p.roll * 0.36 : p.onGround ? 0 : p.roll * CAMERA.horizonRollRatio;
 if (snap) { cam.yaw = tY; cam.pitch = tP; cam.roll = tR; }
 else { cam.yaw = normAngle(cam.yaw + normAngle(tY - cam.yaw) * min(1, CAMERA.yawLag * dt)); cam.pitch += (tP - cam.pitch) * min(1, CAMERA.pitchLag * dt); cam.roll += (tR - cam.roll) * min(1, CAMERA.rollLag * dt); }
 const dist = cam.distOverride ?? (cam.cockpit ? -2.4 : p.landedStopped ? 17.5 : CAMERA.followDist + clamp((p.speed - 45) * 0.08, -2.5, 4.5));
 const h = cam.heightOverride ?? (cam.cockpit ? 1.35 : p.landedStopped ? 4.4 : p.onGround ? 4.8 : CAMERA.followHeight + clamp(-p.pitch * 3, -1.4, 2));
 const dX = p.x - sin(oY) * dist, dZ = p.z - cos(oY) * dist, dY = max(getTerrainHeight(w, dX, dZ) + 2.4, p.y + h);
 if (snap) { cam.x = dX; cam.y = dY; cam.z = dZ; }
 else { const r = min(1, (cam.cockpit ? 16 : 10.5) * dt); cam.x += (dX - cam.x) * r; cam.y += (dY - cam.y) * r; cam.z += (dZ - cam.z) * r; }
 cam.trauma = max(0, (cam.trauma || 0) - dt * 1.5);
 if (cam.trauma > 0.01) { const sh = cam.trauma * cam.trauma; cam.x += sin(w.time * 39.7) * sh * 0.55; cam.y += sin(w.time * 51.3 + 1.7) * sh * 0.4; }
}

export function buildCameraTransform(cam, W, H) {
 const focal = (H * 0.5) / tan((CAMERA.fovDegrees * 0.5 * PI) / 180), cY = cos(cam.yaw), sY = sin(cam.yaw), cP = cos(cam.pitch), sP = sin(cam.pitch), cR = cos(cam.roll), sR = sin(cam.roll);
 const fx = sY * cP, fy = sP, fz = cY * cP, u0x = -sY * sP, u0z = -cY * sP;
 return { x: cam.x, y: cam.y, z: cam.z, yaw: cam.yaw, pitch: cam.pitch, roll: cam.roll, fx, fy, fz, rx: cY * cR - u0x * sR, ry: -cP * sR, rz: -sY * cR - u0z * sR, ux: u0x * cR + cY * sR, uy: cP * cR, uz: u0z * cR - sY * sR, focal, cx: W * 0.5, cy: H * 0.5, width: W, height: H };
}

export function toCameraSpace(t, x, y, z) { const dx = x - t.x, dy = y - t.y, dz = z - t.z; return { x: dx * t.rx + dy * t.ry + dz * t.rz, y: dx * t.ux + dy * t.uy + dz * t.uz, z: dx * t.fx + dy * t.fy + dz * t.fz }; }

export function projectPoint(t, x, y, z) { const p = toCameraSpace(t, x, y, z); if (p.z <= CAMERA.nearClip) return null; const sc = t.focal / p.z; return { sx: t.cx + p.x * sc, sy: t.cy - p.y * sc, z: p.z, scale: sc }; }

export function projectPolygon(t, verts, nc = CAMERA.nearClip) {
 const cv = verts.map((v) => toCameraSpace(t, v.x, v.y, v.z)), cl = [], n = cv.length;
 for (let i = 0; i < n; i += 1) {
  const a = cv[i], b = cv[(i + 1) % n], aI = a.z >= nc, bI = b.z >= nc;
  if (aI && bI) cl.push(b); else if (aI !== bI) { const f = (nc - a.z) / (b.z - a.z); cl.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: nc }); if (bI) cl.push(b); }
 }
 if (cl.length < 3) return null;
 const pts = []; let z = 0;
 for (const p of cl) { const s = t.focal / p.z; pts.push({ sx: t.cx + p.x * s, sy: t.cy - p.y * s }); z += p.z; }
 return { pts, avgZ: z / cl.length };
}

export function drawProjectedPoly(c, pr, fl, st = null, lw = 1) {
 if (!pr) return;
 const ps = pr.pts; c.beginPath(); c.moveTo(ps[0].sx, ps[0].sy); for (let i = 1; i < ps.length; i += 1) c.lineTo(ps[i].sx, ps[i].sy); c.closePath();
 if (fl) { c.fillStyle = fl; c.fill(); } if (st) { c.strokeStyle = st; c.lineWidth = lw; c.stroke(); }
}

const FC = {
 beach: { n: [54, 64, 90], s: [228, 158, 102], d: [140, 124, 118], o: [244, 222, 166] },
 grass: { n: [24, 42, 62], s: [116, 118, 62], d: [42, 78, 66], o: [78, 172, 96] },
 highland: { n: [20, 34, 54], s: [98, 78, 56], d: [34, 62, 58], o: [60, 146, 80] },
 rock: { n: [30, 38, 64], s: [118, 64, 54], d: [58, 64, 82], o: [96, 132, 106] },
};
function facetColor(f, dist, pal, wx) {
 const sd = pal.dir, dot = clamp(f.nx * sd.x + f.ny * sd.y + f.nz * sd.z, 0, 1), k = wx === 'night' ? 'n' : wx === 'sunset' ? 's' : wx === 'dusk' ? 'd' : 'o';
 const lt = (k === 'n' ? 0.24 : k === 'd' ? 0.38 : k === 's' ? 0.52 : 0.58) + dot * (k === 'n' ? 0.28 : k === 'd' ? 0.36 : 0.56);
 const b = wx === 'storm' && f.kind === 'rock' ? [104, 124, 136] : (FC[f.kind] || FC.rock)[k];
 const fog = k === 'n' ? [14, 22, 48] : k === 's' ? [184, 96, 62] : k === 'd' ? [52, 46, 76] : wx === 'storm' ? [196, 174, 148] : [176, 226, 242];
 return mix([clamp(b[0] * lt, 0, 255), clamp(b[1] * lt, 0, 255), clamp(b[2] * lt, 0, 255)], fog, k === 'n' || k === 'd' ? clamp((dist - 260) / 1450, 0, 0.82) : clamp((dist - 700) / 2350, 0, 0.58));
}

function drawIsland(c, t, o, w, pal) {
 const wx = w.mission.weather, n = wx === 'night', d = wx === 'dusk', s = wx === 'sunset', dC = hypot(o.x - t.x, o.z - t.z);
 if (dC > CAMERA.farClip + o.boundingRadius) return;
 drawProjectedPoly(c, projectPolygon(t, o.lagoonRing), n ? 'rgba(14,34,64,0.72)' : s ? 'rgba(156,92,76,0.58)' : d ? 'rgba(22,82,102,0.72)' : 'rgba(48,214,218,0.82)');
 const sp = 0.45 + 0.25 * sin(w.time * 2.4 + o.x * 0.02);
 drawProjectedPoly(c, projectPolygon(t, o.beachRing), n ? '#283248' : s ? '#b87654' : d ? '#6a6164' : '#edd59c', `rgba(220,246,255,${(n || d ? sp * 0.32 : sp).toFixed(2)})`, clamp(1625 / max(200, dC), 1, 3.6));
 for (const q of o.facets.map((f) => ({ f, d: (f.cx - t.x) ** 2 + (f.cy - t.y) ** 2 + (f.cz - t.z) ** 2 })).sort((a, b) => b.d - a.d)) {
  const py = projectPolygon(t, q.f.verts); if (py) { const cl = facetColor(q.f, sqrt(q.d), pal, wx); drawProjectedPoly(c, py, cl, cl, 0.65); }
 }
 if (dC < 1650) {
  const cD = n ? '#102234' : s ? '#3c3a28' : d ? '#1c3e32' : '#1f643c', cL = n ? '#1e3852' : s ? '#6e5c34' : d ? '#2e5d48' : '#3ea454';
  for (const { tr, p } of o.trees.map((tr) => ({ tr, p: projectPoint(t, tr.x, tr.y, tr.z) })).filter((x) => x.p && x.p.z <= 1500).sort((a, b) => b.p.z - a.p.z)) {
   const tp = projectPoint(t, tr.x, tr.y + tr.height, tr.z); if (!tp) continue;
   const h = max(4, p.sy - tp.sy), rw = clamp(tr.radius * tp.scale * 0.85, 2.2, 18);
   c.fillStyle = n ? '#1a1e2a' : '#583e2b'; c.fillRect(p.sx - rw * 0.14, p.sy - h * 0.25, rw * 0.28, h * 0.25);
   for (let k = 0; k < 2; k += 1) {
    const ty = tp.sy + k * h * 0.3, by = ty + h * (k ? 0.48 : 0.5), tw = rw * (k ? 1.05 : 0.72);
    c.fillStyle = cD; c.beginPath(); c.moveTo(tp.sx, ty); c.lineTo(tp.sx + tw, by); c.lineTo(tp.sx - tw, by); c.closePath(); c.fill();
    c.fillStyle = cL; c.beginPath(); c.moveTo(tp.sx, ty); c.lineTo(tp.sx, by); c.lineTo(tp.sx - tw, by); c.closePath(); c.fill();
   }
  }
 }
}

function drawBox(c, t, o, w, d, h, hdg, rC, wL, wD) {
 const cH = cos(hdg), sH = sin(hdg), hw = w * 0.5, hd = d * 0.5, pt = (x, y, z) => ({ x: o.x + x * cH + z * sH, y: o.y + y, z: o.z - x * sH + z * cH });
 const b0 = pt(-hw, 0, -hd), b1 = pt(hw, 0, -hd), b2 = pt(hw, 0, hd), b3 = pt(-hw, 0, hd), t0 = pt(-hw, h, -hd), t1 = pt(hw, h, -hd), t2 = pt(hw, h, hd), t3 = pt(-hw, h, hd);
 for (const f of [[b0, b1, t1, t0, wL], [b1, b2, t2, t1, wD], [b2, b3, t3, t2, wD], [b3, b0, t0, t3, wL], [t0, t1, t2, t3, rC]].map((x) => ({ p: projectPolygon(t, x.slice(0, 4)), c: x[4] })).filter((x) => x.p).sort((a, b) => b.p.avgZ - a.p.avgZ))
  drawProjectedPoly(c, f.p, f.c, 'rgba(18,28,42,0.35)', 0.8);
}

function drawScoopBuoys(c, t, w) {
 for (const b of w.scoopBuoys || []) {
  const p = projectPoint(t, b.x, 1.4, b.z); if (!p || p.z > 1400) continue;
  const r = clamp(1.4 * p.scale, 3, 12);
  c.fillStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.ellipse(p.sx, p.sy + r * 0.4, r * 1.9, r * 0.55, 0, 0, TAU); c.fill();
  disc(c, p.sx, p.sy, r, '#ffbe2e'); c.strokeStyle = '#182430'; c.lineWidth = 1.2; c.stroke();
 }
}

function drawTargetRings(c, t, w, p) {
 const act = w.rings.find((r) => !r.cleared) || null;
 for (const { r, ctr, isA } of w.rings.filter((r) => !r.cleared).map((r) => ({ r, ctr: projectPoint(t, r.x, r.y, r.z), isA: act && r.id === act.id })).filter((x) => x.ctr && x.ctr.z <= CAMERA.farClip).sort((a, b) => b.ctr.z - a.ctr.z)) {
  const cY = cos(r.yaw), sY = sin(r.yaw), pu = 0.5 + 0.5 * sin(w.time * 4.5 + r.pulsePhase), pts = [];
  for (let s = 0; s < 24; s += 1) { const a = (s / 24) * TAU, lx = cos(a) * r.radius, sp = projectPoint(t, r.x + lx * cY, r.y + sin(a) * r.radius, r.z - lx * sY); if (sp) pts.push(sp); }
  if (pts.length < 8) continue;
  const sw = clamp((isA ? 3.57 : 2.21) * ctr.scale, 2.2, 16);
  c.beginPath(); c.moveTo(pts[0].sx, pts[0].sy); for (let s = 1; s < pts.length; s += 1) c.lineTo(pts[s].sx, pts[s].sy); c.closePath();
  if (isA) {
   c.fillStyle = `rgba(255,214,96,${(0.09 + pu * 0.06).toFixed(3)})`; c.fill();
   c.strokeStyle = `rgba(255,186,56,${(0.36 + pu * 0.22).toFixed(3)})`; c.lineWidth = sw * 2.35; c.stroke();
   c.strokeStyle = '#ffdf6b'; c.lineWidth = sw; c.stroke(); c.strokeStyle = '#79f4ff'; c.lineWidth = max(1.4, sw * 0.34); c.stroke();
   const tp = projectPoint(t, r.x, r.y + r.radius + 7, r.z);
   if (tp && tp.sy > 78 && tp.sy < t.height - 90) { const s = `RING ${r.id} · ${round(hypot(r.x - p.x, r.y - p.y, r.z - p.z))}m`; c.font = font(800, 12.5); const tw = c.measureText(s).width + 16; tag(c, tp.sx - tw * 0.5, tp.sy - 24, tw, 20, 'rgba(255,216,102,0.92)', s, '#ffe58f', 12.5); }
  } else { c.strokeStyle = 'rgba(118,224,255,0.45)'; c.lineWidth = sw * 1.5; c.stroke(); c.strokeStyle = 'rgba(204,245,255,0.78)'; c.lineWidth = max(1.5, sw * 0.65); c.stroke(); }
 }
}

function drawAirTrafficPlanes(c, t, tr, w) {
 for (const tp of tr?.planes || []) {
  const a = projectPoint(t, tp.x, tp.y, tp.z); if (!a || a.z > 2200) continue;
  drawBuiltAircraft(c, t, tp, w, tp.kind);
  if (a.z < 1200) tag(c, a.sx + 10, a.sy - 20, 62, 16, tp.color, tp.callsign || 'AI', '#fff', 9.5, 'left');
 }
}

function drawTrailsAndParticles(c, t, w, p) {
 for (const tr of p.wingtipTrails) for (let i = 1; i < tr.length; i += 1) {
  const a = projectPoint(t, tr[i - 1].x, tr[i - 1].y, tr[i - 1].z), b = projectPoint(t, tr[i].x, tr[i].y, tr[i].z);
  if (a && b) { const fr = i / tr.length; ln(c, a.sx, a.sy, b.sx, b.sy, `rgba(248,253,255,${(fr * tr[i].alpha * 0.82).toFixed(3)})`, max(1.6, fr * 5.2)); }
 }
 for (const pt of w.particles) {
  const sp = projectPoint(t, pt.x, pt.y, pt.z); if (!sp) continue;
  const lf = clamp(1 - pt.age / pt.life, 0, 1), r = clamp(pt.size * sp.scale * 0.28 * (0.6 + lf * 0.7), 2, 22);
  if (pt.soft) { const al = lf * 0.38; puff(c, sp.sx, sp.sy, r * 1.35, `rgba(128,112,106,${al.toFixed(2)})`, `rgba(104,92,88,${(al * 0.45).toFixed(2)})`, 'rgba(84,76,74,0)'); }
  else { c.globalAlpha = lf * 0.88; disc(c, sp.sx, sp.sy, r, pt.color); }
 }
 c.globalAlpha = 1;
}

export function drawWaterSpray(c, t, w, p) {
 if (!p?.scooping) return;
 const cy = cos(p.yaw), sy = sin(p.yaw);
 for (const s of [-1, 1]) for (let i = 0; i < 14; i += 1) {
  const f = i / 13, bk = 1.5 + f * 32, ot = s * (2.6 + f * 7.8), a = projectPoint(t, p.x + ot * cy - bk * sy, 0.6 + sin(f * PI * 0.85) * 6.8, p.z - ot * sy - bk * cy);
  if (a) disc(c, a.sx, a.sy, clamp((2.8 + f * 7.5) * a.scale * 0.56, 3.5, 34), `rgba(${i % 3 ? '255,255,255' : '182,246,255'},${((i % 3 ? 0.92 : 0.86) * (1 - f * 0.45)).toFixed(2)})`);
 }
}

function drawAtmosphericEffects(c, W, H, p, w, pal) {
 const sr = clamp((p.speed - 52) / 42, 0, 1);
 if (sr > 0.08 && !p.onGround) {
  c.strokeStyle = `rgba(240,250,255,${(sr * 0.24).toFixed(3)})`; c.lineWidth = 1.3; c.beginPath();
  for (let i = 0; i < 16; i += 1) {
   const a = (i / 16) * TAU + sin(i * 3.7) * 0.14, ph = (w.time * (2.6 + sr * 2.8) + i * 0.37) % 1, r0 = min(W, H) * (0.36 + ph * 0.24), r1 = r0 + 26 + sr * 48;
   c.moveTo(W * 0.5 + cos(a) * r0 * 1.45, H * 0.5 + sin(a) * r0); c.lineTo(W * 0.5 + cos(a) * r1 * 1.45, H * 0.5 + sin(a) * r1);
  }
  c.stroke();
 }
 if (pal.tint) { c.fillStyle = pal.tint; c.fillRect(0, 0, W, H); }
 if (p.damageFlash > 0.01) {
  const g = c.createRadialGradient(W * 0.5, H * 0.5, H * 0.28, W * 0.5, H * 0.5, W * 0.65);
  g.addColorStop(0, 'rgba(255,45,45,0)'); g.addColorStop(1, `rgba(255,48,36,${(p.damageFlash * 0.55).toFixed(3)})`); c.fillStyle = g; c.fillRect(0, 0, W, H);
 }
}
