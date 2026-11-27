import { CAMERA, clamp, font, normAngle, WEATHER_PALETTES } from './config.js';
import { getPapiStatus, getTerrainHeight } from './world.js';

const lerp = (a, b, t) => a + (b - a) * t;
const mixRgb = (c1, c2, t) => { const k = clamp(t, 0, 1); return `rgb(${Math.round(lerp(c1[0], c2[0], k))},${Math.round(lerp(c1[1], c2[1], k))},${Math.round(lerp(c1[2], c2[2], k))})`; };

export function createCameraState(p) {
 return {
  x: p.x - Math.sin(p.yaw) * CAMERA.followDist, y: p.y + CAMERA.followHeight, z: p.z - Math.cos(p.yaw) * CAMERA.followDist,
  yaw: p.yaw, pitch: p.pitch * CAMERA.horizonPitchRatio - 0.08, roll: p.roll * CAMERA.horizonRollRatio, cockpit: false, trauma: 0,
 };
}

export function updateCamera(cam, p, w, dt, snap = false) {
 const oY = normAngle(p.yaw + (cam.yawOffset ?? (p.landedStopped ? 0.42 : 0)));
 const tY = normAngle(oY + (cam.panYaw || 0));
 const tP = cam.pitchOverride ?? (cam.cockpit ? clamp(p.pitch * 0.72 - 0.11, -0.34, 0.25) : p.landedStopped ? -0.035 : p.onGround ? -0.08 : clamp(p.pitch * CAMERA.horizonPitchRatio - 0.075, -0.45, 0.34));
 const tR = cam.cockpit ? p.roll * 0.38 : p.onGround ? 0 : p.roll * CAMERA.horizonRollRatio;
 if (snap) { cam.yaw = tY; cam.pitch = tP; cam.roll = tR; }
 else {
  cam.yaw = normAngle(cam.yaw + normAngle(tY - cam.yaw) * Math.min(1, CAMERA.yawLag * dt));
  cam.pitch += (tP - cam.pitch) * Math.min(1, CAMERA.pitchLag * dt);
  cam.roll += (tR - cam.roll) * Math.min(1, CAMERA.rollLag * dt);
 }
 const dist = cam.distOverride ?? (cam.cockpit ? -2.4 : p.landedStopped ? 16.4 : CAMERA.followDist + clamp((p.speed - 45) * 0.08, -2.5, 4.5));
 const h = cam.heightOverride ?? (cam.cockpit ? 1.35 : p.landedStopped ? 4.7 : p.onGround ? 5.6 : CAMERA.followHeight + clamp(-p.pitch * 3.5, -1.6, 2.2));
 const dX = p.x - Math.sin(oY) * dist, dZ = p.z - Math.cos(oY) * dist, dY = Math.max(getTerrainHeight(w, dX, dZ) + 3.0, p.y + h);
 if (snap) { cam.x = dX; cam.y = dY; cam.z = dZ; }
 else { const r = Math.min(1, (cam.cockpit ? 16 : 10.5) * dt); cam.x += (dX - cam.x) * r; cam.y += (dY - cam.y) * r; cam.z += (dZ - cam.z) * r; }
 cam.trauma = Math.max(0, (cam.trauma || 0) - dt * 1.5);
 if (cam.trauma > 0.01) { const sh = cam.trauma * cam.trauma; cam.x += Math.sin(w.time * 39.7) * sh * 0.55; cam.y += Math.sin(w.time * 51.3 + 1.7) * sh * 0.4; }
}

function buildCameraTransform(cam, width, height) {
 const focal = (height * 0.5) / Math.tan((CAMERA.fovDegrees * 0.5 * Math.PI) / 180);
 const cY = Math.cos(cam.yaw), sY = Math.sin(cam.yaw), cP = Math.cos(cam.pitch), sP = Math.sin(cam.pitch), cR = Math.cos(cam.roll), sR = Math.sin(cam.roll);
 const fx = sY * cP, fy = sP, fz = cY * cP, u0x = -sY * sP, u0z = -cY * sP;
 return {
  x: cam.x, y: cam.y, z: cam.z, yaw: cam.yaw, pitch: cam.pitch, roll: cam.roll,
  fx, fy, fz, rx: cY * cR - u0x * sR, ry: -cP * sR, rz: -sY * cR - u0z * sR,
  ux: u0x * cR + cY * sR, uy: cP * cR, uz: u0z * cR - sY * sR,
  focal, cx: width * 0.5, cy: height * 0.5, width, height,
 };
}

function toCameraSpace(t, wx, wy, wz) {
 const dx = wx - t.x, dy = wy - t.y, dz = wz - t.z;
 return { x: dx * t.rx + dy * t.ry + dz * t.rz, y: dx * t.ux + dy * t.uy + dz * t.uz, z: dx * t.fx + dy * t.fy + dz * t.fz };
}

function projectPoint(t, wx, wy, wz) {
 const p = toCameraSpace(t, wx, wy, wz);
 if (p.z <= CAMERA.nearClip) return null;
 const sc = t.focal / p.z;
 return { sx: t.cx + p.x * sc, sy: t.cy - p.y * sc, z: p.z, scale: sc };
}

function projectPolygon(t, verts, nc = CAMERA.nearClip) {
 const cv = verts.map((v) => toCameraSpace(t, v.x, v.y, v.z)), cl = [], n = cv.length;
 for (let i = 0; i < n; i += 1) {
  const a = cv[i], b = cv[(i + 1) % n], aI = a.z >= nc, bI = b.z >= nc;
  if (aI && bI) cl.push(b);
  else if (aI !== bI) {
   const f = (nc - a.z) / (b.z - a.z);
   cl.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: nc });
   if (bI) cl.push(b);
  }
 }
 if (cl.length < 3) return null;
 const pts = []; let avgZ = 0;
 for (let i = 0; i < cl.length; i += 1) { const p = cl[i], s = t.focal / p.z; pts.push({ sx: t.cx + p.x * s, sy: t.cy - p.y * s }); avgZ += p.z; }
 return { pts, avgZ: avgZ / cl.length };
}

function drawProjectedPoly(ctx, proj, fill, stroke = null, lw = 1) {
 if (!proj) return;
 const pts = proj.pts;
 ctx.beginPath(); ctx.moveTo(pts[0].sx, pts[0].sy);
 for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].sx, pts[i].sy);
 ctx.closePath();
 if (fill) { ctx.fillStyle = fill; ctx.fill(); }
 if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function drawSkyAndOcean(ctx, t, w, pal) {
 const diag = Math.hypot(t.width, t.height) * 1.45, hy = Math.tan(t.pitch) * t.focal;
 const wx = w.mission.weather, isS = wx === 'storm', isD = wx === 'dusk';
 ctx.save(); ctx.translate(t.cx, t.cy); ctx.rotate(-t.roll);
 const span = isS || isD ? t.height * 0.44 : diag * 0.58;
 const sg = ctx.createLinearGradient(0, hy - span, 0, hy);
 sg.addColorStop(0, pal.skyTop); sg.addColorStop(isS ? 0.46 : isD ? 0.52 : 0.58, pal.skyMid);
 if (isS) sg.addColorStop(0.78, '#eda65a'); else if (isD) sg.addColorStop(0.82, '#6a4468');
 sg.addColorStop(1, pal.skyHorizon);
 ctx.fillStyle = sg; ctx.fillRect(-diag, -diag, diag * 2, hy + diag + 2);
 const og = ctx.createLinearGradient(0, hy, 0, hy + diag * 0.58);
 og.addColorStop(0, pal.seaFar); og.addColorStop(0.32, pal.seaMid); og.addColorStop(1, pal.seaNear);
 ctx.fillStyle = og; ctx.fillRect(-diag, hy, diag * 2, diag);
 const hg = ctx.createLinearGradient(0, hy - (isD ? 72 : 42), 0, hy + (isD ? 54 : 30));
 hg.addColorStop(0, 'rgba(255,255,255,0)'); hg.addColorStop(0.55, pal.hazeColor); hg.addColorStop(1, 'rgba(255,255,255,0)');
 ctx.fillStyle = hg; ctx.fillRect(-diag, hy - (isD ? 72 : 42), diag * 2, isD ? 126 : 72);
 ctx.restore();

 const sd = pal.sunDir, sp = projectPoint(t, t.x + sd.x * 2600, t.y + sd.y * 2600, t.z + sd.z * 2600);
 if (sp && sp.sx > -240 && sp.sx < t.width + 240 && sp.sy > -240 && sp.sy < t.height + 240) {
  const gR = isS || isD ? 165 : 225, rg = ctx.createRadialGradient(sp.sx, sp.sy, 8, sp.sx, sp.sy, gR);
  rg.addColorStop(0, pal.sunColor); rg.addColorStop(0.14, pal.sunGlow);
  rg.addColorStop(0.55, isS || isD ? 'rgba(255,152,78,0.12)' : 'rgba(255,230,165,0.14)'); rg.addColorStop(1, 'rgba(255,230,165,0)');
  ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(sp.sx, sp.sy, gR, 0, Math.PI * 2); ctx.fill();
  const vx = t.cx - sp.sx, vy = t.cy - sp.sy;
  for (const f of [{ k: 0.32, r: 18, a: 0.12, c: '#ffe7ad' }, { k: 0.56, r: 11, a: 0.14, c: '#b8f3ff' }, { k: 0.85, r: 24, a: 0.08, c: '#ffd18a' }]) {
   ctx.fillStyle = f.c; ctx.globalAlpha = isD ? f.a * 0.5 : f.a; ctx.beginPath(); ctx.arc(sp.sx + vx * f.k, sp.sy + vy * f.k, f.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
 }
 const az = Math.atan2(sd.x, sd.z), sA = Math.sin(az), cA = Math.cos(az);
 ctx.fillStyle = isD ? 'rgba(240,148,116,0.2)' : isS ? 'rgba(255,198,126,0.28)' : 'rgba(255,248,212,0.42)';
 for (let i = 0; i < 24; i += 1) {
  const d = 140 + i * 78, sw = Math.sin(w.time * 2.2 + i * 1.7) * (16 + i * 2.8);
  const p = projectPoint(t, t.x + sA * d + cA * sw, 0.1, t.z + cA * d - sA * sw);
  if (!p || p.sx < -40 || p.sx > t.width + 40) continue;
  const rw = clamp((16 + (i % 4) * 8) * p.scale * 0.45, 5, 42), rh = clamp(1.8 * p.scale * 0.35, 1, 3.2);
  ctx.fillRect(p.sx - rw * 0.5, p.sy - rh * 0.5, rw, rh);
 }
 const gs = 135, bx = Math.floor(t.x / gs) * gs, bz = Math.floor(t.z / gs) * gs, wd = (w.time * 14) % gs;
 ctx.strokeStyle = pal.foamColor; ctx.lineCap = 'round';
 for (let gx = -5; gx <= 5; gx += 1) for (let gz = -2; gz <= 9; gz += 1) {
  const x = bx + gx * gs + Math.sin(gz * 2.1 + gx) * 28, z = bz + gz * gs + wd;
  const p1 = projectPoint(t, x - 16, 0.15, z), p2 = projectPoint(t, x + 16, 0.15, z + 2);
  if (!p1 || !p2 || p1.z > 1450) continue;
  ctx.globalAlpha = clamp(1 - p1.z / 1450, 0, 1) * 0.32; ctx.lineWidth = clamp(1.8 * p1.scale * 0.15, 0.8, 2.4);
  ctx.beginPath(); ctx.moveTo(p1.sx, p1.sy); ctx.lineTo(p2.sx, p2.sy); ctx.stroke();
 }
 ctx.globalAlpha = 1;
}

function drawCloudShadows(ctx, t, w, pal) {
 const sd = pal.sunDir, ss = 1 / Math.max(0.28, sd.y);
 for (let i = 0; i < w.clouds.length; i += 1) {
  const c = w.clouds[i], sx = c.x - sd.x * c.y * ss * 0.48, sz = c.z - sd.z * c.y * ss * 0.48;
  const ctr = projectPoint(t, sx, 0.35, sz);
  if (!ctr || ctr.z > 2200) continue;
  const vs = [];
  for (let k = 0; k < 10; k += 1) { const a = (k / 10) * Math.PI * 2; vs.push({ x: sx + Math.cos(a) * c.shadowRadius, y: 0.35, z: sz + Math.sin(a) * c.shadowRadius * 0.78 }); }
  const poly = projectPolygon(t, vs);
  if (poly) { ctx.globalAlpha = clamp(1 - ctr.z / 2200, 0.15, 1); drawProjectedPoly(ctx, poly, pal.cloudShadow); }
 }
 ctx.globalAlpha = 1;
}

function facetColor(f, dist, pal, wx) {
 const sd = pal.sunDir, dot = clamp(f.nx * sd.x + f.ny * sd.y + f.nz * sd.z, 0, 1);
 const isS = wx === 'storm', isD = wx === 'dusk', lt = (isD ? 0.38 : 0.58) + dot * (isD ? 0.36 : 0.52);
 const b = f.kind === 'beach' ? (isD ? [144, 128, 118] : isS ? [236, 208, 156] : [244, 222, 166])
  : f.kind === 'grass' ? (isD ? [42, 78, 66] : isS ? [78, 152, 98] : [84, 172, 92])
   : f.kind === 'highland' ? (isD ? [34, 62, 58] : isS ? [62, 128, 88] : [64, 146, 78])
    : (isD ? [58, 64, 82] : isS ? [108, 128, 138] : [102, 138, 108]);
 const lit = [clamp(b[0] * lt, 0, 255), clamp(b[1] * lt, 0, 255), clamp(b[2] * lt, 0, 255)];
 const fog = isD ? [52, 46, 76] : isS ? [204, 180, 152] : [184, 222, 240];
 const ft = isD ? clamp((dist - 240) / 1350, 0, 0.84) : clamp((dist - 750) / 2500, 0, 0.58);
 return mixRgb(lit, fog, ft);
}

function drawIsland(ctx, t, isl, w, pal) {
 const wx = w.mission.weather, isS = wx === 'storm', isD = wx === 'dusk';
 const dC = Math.hypot(isl.x - t.x, isl.z - t.z);
 if (dC > CAMERA.farClip + isl.boundingRadius) return;
 const lp = projectPolygon(t, isl.lagoonRing);
 if (lp) drawProjectedPoly(ctx, lp, isD ? 'rgba(22,82,102,0.72)' : isS ? 'rgba(54,182,194,0.8)' : 'rgba(56,198,206,0.76)');
 const bp = projectPolygon(t, isl.beachRing);
 if (bp) {
  const sp = 0.45 + 0.25 * Math.sin(w.time * 2.4 + isl.x * 0.02);
  drawProjectedPoly(ctx, bp, isD ? '#6a6164' : isS ? '#e2c188' : '#edd59c', `rgba(220,242,255,${(isD ? sp * 0.45 : sp).toFixed(2)})`, clamp(2.6 * (650 / Math.max(200, dC)), 1, 3.8));
 }
 const ord = isl.facets.map((f) => ({ f, dSq: (f.cx - t.x) ** 2 + (f.cy - t.y) ** 2 + (f.cz - t.z) ** 2 })).sort((a, b) => b.dSq - a.dSq);
 for (let i = 0; i < ord.length; i += 1) {
  const poly = projectPolygon(t, ord[i].f.verts);
  if (!poly) continue;
  const col = facetColor(ord[i].f, Math.sqrt(ord[i].dSq), pal, wx);
  drawProjectedPoly(ctx, poly, col, col, 0.65);
 }
 if (dC < 1650) {
  const ts = [];
  for (let i = 0; i < isl.trees.length; i += 1) {
   const tr = isl.trees[i], p = projectPoint(t, tr.x, tr.y, tr.z);
   if (p && p.z <= 1550) ts.push({ tr, p });
  }
  ts.sort((a, b) => b.p.z - a.p.z);
  for (let i = 0; i < ts.length; i += 1) {
   const { tr, p } = ts[i], top = projectPoint(t, tr.x, tr.y + tr.height, tr.z);
   if (!top) continue;
   const r = clamp(tr.radius * top.scale, 1.8, 22);
   ctx.strokeStyle = isD ? '#2c2526' : isS ? '#4a3d33' : '#6c4f37'; ctx.lineWidth = Math.max(1, r * 0.24);
   ctx.beginPath(); ctx.moveTo(p.sx, p.sy); ctx.lineTo(top.sx, top.sy); ctx.stroke();
   ctx.fillStyle = isD ? '#1c3e32' : isS ? '#2e704c' : '#2d7a47'; ctx.beginPath(); ctx.arc(top.sx, top.sy + r * 0.14, r, 0, Math.PI * 2); ctx.fill();
   ctx.fillStyle = isD ? '#2c5b46' : isS ? '#5cb06e' : '#53b35e'; ctx.beginPath(); ctx.arc(top.sx - r * 0.16, top.sy - r * 0.16, r * 0.78, 0, Math.PI * 2); ctx.fill();
  }
 }
}

function drawBoxBuilding(ctx, t, c, w, d, h, hdg, rC, wL, wD) {
 const cH = Math.cos(hdg), sH = Math.sin(hdg), hw = w * 0.5, hd = d * 0.5;
 const pt = (x, y, z) => ({ x: c.x + x * cH + z * sH, y: c.y + y, z: c.z - x * sH + z * cH });
 const b0 = pt(-hw, 0, -hd), b1 = pt(hw, 0, -hd), b2 = pt(hw, 0, hd), b3 = pt(-hw, 0, hd);
 const t0 = pt(-hw, h, -hd), t1 = pt(hw, h, -hd), t2 = pt(hw, h, hd), t3 = pt(-hw, h, hd);
 const fs = [{ v: [b0, b1, t1, t0], c: wL }, { v: [b1, b2, t2, t1], c: wD }, { v: [b2, b3, t3, t2], c: wD }, { v: [b3, b0, t0, t3], c: wL }, { v: [t0, t1, t2, t3], c: rC }];
 const pr = [];
 for (let i = 0; i < fs.length; i += 1) { const p = projectPolygon(t, fs[i].v); if (p) pr.push({ p, c: fs[i].c }); }
 pr.sort((a, b) => b.p.avgZ - a.p.avgZ);
 for (let i = 0; i < pr.length; i += 1) drawProjectedPoly(ctx, pr[i].p, pr[i].c, 'rgba(18,28,42,0.35)', 0.8);
}

function drawRunwayAndStructures(ctx, t, w, plane) {
 const rw = w.runway, wx = w.mission.weather, isS = wx === 'storm', isD = wx === 'dusk', isLit = isS || isD;
 const sh = projectPolygon(t, rw.shoulderCorners);
 if (sh) drawProjectedPoly(ctx, sh, isD ? '#3b404c' : isS ? '#6e726b' : '#b7aa86');
 const dk = projectPolygon(t, rw.corners);
 if (dk) drawProjectedPoly(ctx, dk, isD ? '#18202c' : isS ? '#232a36' : '#313946', '#d8e2eb', 1.2);
 for (let i = 0; i < rw.thresholdBars.length; i += 1) { const b = projectPolygon(t, rw.thresholdBars[i]); if (b) drawProjectedPoly(ctx, b, 'rgba(246,250,255,0.92)'); }
 for (let i = 0; i < rw.dashes.length; i += 1) { const d = projectPolygon(t, rw.dashes[i]); if (d) drawProjectedPoly(ctx, d, 'rgba(255,245,206,0.88)'); }
 for (let i = 0; i < rw.edgeLights.length; i += 1) {
  const lt = rw.edgeLights[i], p = projectPoint(t, lt.pos.x, lt.pos.y, lt.pos.z);
  if (!p || p.z > 2400) continue;
  const r = clamp((lt.end ? 2.5 : isD ? 2.1 : 1.55) * p.scale * 0.55, isD ? 2.0 : 1.5, 7.2);
  ctx.fillStyle = lt.color; ctx.globalAlpha = isLit ? 0.98 : 0.78;
  ctx.beginPath(); ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2); ctx.fill();
  if (isLit || lt.end) { ctx.globalAlpha = isD ? 0.42 : isS ? 0.3 : 0.18; ctx.beginPath(); ctx.arc(p.sx, p.sy, r * (isD ? 3.8 : 2.8), 0, Math.PI * 2); ctx.fill(); }
 }
 ctx.globalAlpha = 1;
 const pb = rw.papiHousing && projectPolygon(t, rw.papiHousing);
 if (pb) drawProjectedPoly(ctx, pb, '#0d1620', '#5a7691', 1.4);
 const papi = getPapiStatus(rw, plane);
 for (let i = 0; i < rw.papiLights.length; i += 1) {
  const pl = rw.papiLights[i], p = projectPoint(t, pl.pos.x, pl.pos.y, pl.pos.z);
  if (!p || p.z > 2200) continue;
  const iw = papi.lights[i], r = clamp(3.6 * p.scale * 0.65, 3.8, 11.5);
  ctx.fillStyle = iw ? 'rgba(255,252,232,0.46)' : 'rgba(255,46,56,0.54)'; ctx.beginPath(); ctx.arc(p.sx, p.sy, r * 3.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0c141e'; ctx.beginPath(); ctx.arc(p.sx, p.sy, r + 1.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = iw ? '#ffffff' : '#ff3240'; ctx.beginPath(); ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = iw ? '#fffbe6' : '#ffd2d6'; ctx.beginPath(); ctx.arc(p.sx, p.sy, r * 0.42, 0, Math.PI * 2); ctx.fill();
 }
 for (let i = 0; i < rw.structures.length; i += 1) {
  const st = rw.structures[i];
  if (st.kind === 'hangar') drawBoxBuilding(ctx, t, st.pos, st.width, st.depth, st.height, st.heading, '#d95341', '#f3ede2', '#c8c0b4');
  else if (st.kind === 'tower') {
   drawBoxBuilding(ctx, t, st.pos, st.width, st.depth, st.height, st.heading, '#435870', '#e6edf4', '#b4c2d1');
   drawBoxBuilding(ctx, t, { x: st.pos.x, y: st.pos.y + st.height - 5.5, z: st.pos.z }, st.width + 2.5, st.depth + 2.5, 4.2, st.heading, '#2c3d50', '#63c8eb', '#3b96bd');
  } else if (st.kind === 'windsock') {
   const b = projectPoint(t, st.pos.x, st.pos.y, st.pos.z), tp = projectPoint(t, st.pos.x, st.pos.y + st.height, st.pos.z);
   if (b && tp && b.z < 1400) {
    ctx.strokeStyle = '#dde5ed'; ctx.lineWidth = Math.max(1.2, 0.9 * b.scale * 0.4); ctx.beginPath(); ctx.moveTo(b.sx, b.sy); ctx.lineTo(tp.sx, tp.sy); ctx.stroke();
    const wl = clamp(6 + w.currentWindSpeed * 0.7, 6, 15), sp = Math.max(1, w.currentWindSpeed);
    const tip = projectPoint(t, st.pos.x + (w.currentWindX / sp) * wl, st.pos.y + st.height - 1.2 + Math.sin(w.time * 9) * 0.5, st.pos.z + (w.currentWindZ / sp) * wl);
    if (tip) { ctx.strokeStyle = '#ff6b2c'; ctx.lineWidth = clamp(3.4 * tp.scale * 0.45, 2.5, 9); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(tp.sx, tp.sy); ctx.lineTo(tip.sx, tip.sy); ctx.stroke(); }
   }
  } else if (st.kind === 'lighthouse') {
   const p0 = projectPoint(t, st.pos.x, st.pos.y, st.pos.z), p1 = projectPoint(t, st.pos.x, st.pos.y + st.height * 0.33, st.pos.z);
   const p2 = projectPoint(t, st.pos.x, st.pos.y + st.height * 0.68, st.pos.z), p3 = projectPoint(t, st.pos.x, st.pos.y + st.height, st.pos.z);
   if (p0 && p1 && p2 && p3 && p0.z < 2600) {
    const w0 = clamp(st.radius * p0.scale * 0.85, 2, 16), w1 = w0 * 0.82, w2 = w0 * 0.66, w3 = w0 * 0.5;
    for (const [a, b, rA, rB, c] of [[p0, p1, w0, w1, '#f7f4ec'], [p1, p2, w1, w2, '#df4438'], [p2, p3, w2, w3, '#f7f4ec']]) {
     ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(a.sx - rA, a.sy); ctx.lineTo(a.sx + rA, a.sy); ctx.lineTo(b.sx + rB, b.sy); ctx.lineTo(b.sx - rB, b.sy); ctx.closePath(); ctx.fill();
    }
    const pu = 0.55 + 0.45 * Math.sin(w.time * 3.1);
    ctx.fillStyle = `rgba(255,232,140,${(0.35 + pu * 0.4).toFixed(2)})`; ctx.beginPath(); ctx.arc(p3.sx, p3.sy - w3 * 0.8, w3 * (2.6 + pu * 1.4), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff9d1'; ctx.beginPath(); ctx.arc(p3.sx, p3.sy - w3 * 0.8, Math.max(2, w3 * 0.85), 0, Math.PI * 2); ctx.fill();
   }
  }
 }
}

function drawSailboats(ctx, t, w) {
 for (let i = 0; i < w.boats.length; i += 1) {
  const b = w.boats[i], p = projectPoint(t, b.x, 0.5, b.z);
  if (!p || p.z > 1500) continue;
  const s = clamp(p.scale * 4.2, 1.5, 16);
  ctx.strokeStyle = 'rgba(225,250,255,0.45)'; ctx.lineWidth = Math.max(1, s * 0.16);
  ctx.beginPath(); ctx.moveTo(p.sx, p.sy); ctx.lineTo(p.sx - s * 1.4, p.sy + s * 0.45); ctx.stroke();
  ctx.fillStyle = '#2d3b4e'; ctx.fillRect(p.sx - s * 0.6, p.sy - s * 0.18, s * 1.2, s * 0.34);
  ctx.fillStyle = b.sailColor; ctx.beginPath(); ctx.moveTo(p.sx, p.sy - s * 1.65); ctx.lineTo(p.sx + s * 0.58, p.sy - s * 0.22); ctx.lineTo(p.sx - s * 0.12, p.sy - s * 0.22); ctx.closePath(); ctx.fill();
 }
}

function drawClouds(ctx, t, w, pal) {
 const pr = [];
 for (let i = 0; i < w.clouds.length; i += 1) { const c = w.clouds[i], p = projectPoint(t, c.x, c.y, c.z); if (p && p.z <= CAMERA.farClip + 300) pr.push({ c, z: p.z }); }
 pr.sort((a, b) => b.z - a.z);
 for (let i = 0; i < pr.length; i += 1) {
  const c = pr[i].c, a = clamp(1 - pr[i].z / (CAMERA.farClip + 200), 0.2, 0.88);
  for (const [col, ga, ox, oy, rx, ry] of [[pal.cloudShade, 0.56, 0, 0.14, 1.18, 0.58], [pal.cloudLight, 0.84, -0.06, -0.08, 1.0, 0.54]]) {
   ctx.fillStyle = col; ctx.globalAlpha = a * ga;
   for (let p = 0; p < c.puffs.length; p += 1) {
    const pf = c.puffs[p], sp = projectPoint(t, c.x + pf.ox, c.y + pf.oy, c.z + pf.oz);
    if (!sp) continue;
    const r = clamp(pf.r * sp.scale, 6, 250);
    if (sp.sx + r < -40 || sp.sx - r > t.width + 40 || sp.sy + r < -40 || sp.sy - r > t.height + 40) continue;
    ctx.beginPath(); ctx.ellipse(sp.sx + r * ox, sp.sy + r * oy, r * rx, r * ry, 0, 0, Math.PI * 2); ctx.fill();
   }
  }
 }
 ctx.globalAlpha = 1;
}

function drawTargetRings(ctx, t, w, plane) {
 const act = w.rings.find((r) => !r.cleared) || null, vis = [];
 for (let i = 0; i < w.rings.length; i += 1) {
  const r = w.rings[i];
  if (r.cleared) continue;
  const ctr = projectPoint(t, r.x, r.y, r.z);
  if (ctr && ctr.z <= CAMERA.farClip) vis.push({ r, ctr, isA: act && r.id === act.id });
 }
 vis.sort((a, b) => b.ctr.z - a.ctr.z);
 for (let idx = 0; idx < vis.length; idx += 1) {
  const { r, ctr, isA } = vis[idx], cY = Math.cos(r.yaw), sY = Math.sin(r.yaw), pu = 0.5 + 0.5 * Math.sin(w.time * 4.5 + r.pulsePhase), pts = [];
  for (let s = 0; s < 24; s += 1) {
   const a = (s / 24) * Math.PI * 2, lx = Math.cos(a) * r.radius;
   const sp = projectPoint(t, r.x + lx * cY, r.y + Math.sin(a) * r.radius, r.z - lx * sY);
   if (sp) pts.push(sp);
  }
  if (pts.length < 8) continue;
  const sw = clamp((isA ? 4.2 : 2.6) * ctr.scale * 0.85, 2.2, 16);
  ctx.beginPath(); ctx.moveTo(pts[0].sx, pts[0].sy);
  for (let s = 1; s < pts.length; s += 1) ctx.lineTo(pts[s].sx, pts[s].sy);
  ctx.closePath();
  if (isA) {
   ctx.fillStyle = `rgba(255,214,96,${(0.09 + pu * 0.06).toFixed(3)})`; ctx.fill();
   ctx.strokeStyle = `rgba(255,186,56,${(0.34 + pu * 0.22).toFixed(3)})`; ctx.lineWidth = sw * 2.35; ctx.stroke();
   ctx.strokeStyle = '#ffdf6b'; ctx.lineWidth = sw; ctx.stroke();
   ctx.strokeStyle = '#79f4ff'; ctx.lineWidth = Math.max(1.4, sw * 0.34); ctx.stroke();
   for (let q = 0; q < 4; q += 1) { const pt = pts[Math.floor((q / 4) * pts.length)]; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(pt.sx, pt.sy, Math.max(2.5, sw * 0.62), 0, Math.PI * 2); ctx.fill(); }
   const dm = Math.round(Math.hypot(r.x - plane.x, r.y - plane.y, r.z - plane.z));
   const tP = projectPoint(t, r.x, r.y + r.radius + 7, r.z), bP = projectPoint(t, r.x, r.y - r.radius - 7, r.z);
   const below = tP && tP.sy < 178 && bP && bP.sy < t.height - 150, aP = below ? bP : tP;
   if (aP && aP.sy > 74 && aP.sy < t.height - 80) {
    const tag = `RING ${r.id} · ${dm}m`; ctx.font = font(800, 12.5);
    const tw = ctx.measureText(tag).width + 16, ty = below ? aP.sy + 14 : aP.sy - 14;
    ctx.fillStyle = 'rgba(11,22,36,0.84)'; ctx.strokeStyle = 'rgba(255,216,102,0.92)'; ctx.lineWidth = 1.2;
    roundRect(ctx, aP.sx - tw * 0.5, ty - 10, tw, 20, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe58f'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(tag, aP.sx, ty);
   }
  } else {
   ctx.strokeStyle = 'rgba(118,224,255,0.45)'; ctx.lineWidth = sw * 1.5; ctx.stroke();
   ctx.strokeStyle = 'rgba(204,245,255,0.78)'; ctx.lineWidth = Math.max(1.5, sw * 0.65); ctx.stroke();
  }
 }
}

function drawTrailsAndParticles(ctx, t, w, plane) {
 for (let s = 0; s < 2; s += 1) {
  const tr = plane.wingtipTrails[s];
  for (let i = 1; i < tr.length; i += 1) {
   const a = projectPoint(t, tr[i - 1].x, tr[i - 1].y, tr[i - 1].z), b = projectPoint(t, tr[i].x, tr[i].y, tr[i].z);
   if (!a || !b) continue;
   const fr = i / tr.length;
   ctx.strokeStyle = `rgba(248,253,255,${(fr * tr[i].alpha * 0.78).toFixed(3)})`; ctx.lineWidth = Math.max(1.4, fr * 4.8);
   ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
  }
 }
 for (let i = 0; i < w.particles.length; i += 1) {
  const pt = w.particles[i], sp = projectPoint(t, pt.x, pt.y, pt.z);
  if (!sp) continue;
  const lf = 1 - pt.age / pt.life;
  ctx.globalAlpha = clamp(lf, 0, 1) * 0.88; ctx.fillStyle = pt.color;
  ctx.beginPath(); ctx.arc(sp.sx, sp.sy, clamp(pt.size * sp.scale * 0.22 * (0.6 + lf * 0.7), 1.5, 16), 0, Math.PI * 2); ctx.fill();
 }
 ctx.globalAlpha = 1;
}

function drawPlaneShadow(ctx, t, p) {
 const agl = Math.max(0, p.y - p.groundHeight);
 if (agl > 190) return;
 const a = clamp(0.46 * (1 - agl / 190), 0.05, 0.46), sc = 1 + agl * 0.005, sy = p.groundHeight + 0.25, cY = Math.cos(p.yaw), sY = Math.sin(p.yaw);
 const sh = [[0, 5.5], [1, 1.8], [7.4, 0.6], [7, -1.4], [0.9, -1.4], [0.6, -5.4], [2.8, -6.4], [-2.8, -6.4], [-0.6, -5.4], [-0.9, -1.4], [-7, -1.4], [-7.4, 0.6], [-1, 1.8]];
 const proj = projectPolygon(t, sh.map(([lx, lz]) => ({ x: p.x + lx * sc * cY + lz * sc * sY, y: sy, z: p.z - lx * sc * sY + lz * sc * cY })));
 if (proj) drawProjectedPoly(ctx, proj, `rgba(8,22,36,${a.toFixed(3)})`);
}

function drawAircraft(ctx, t, p, w) {
 const cY = Math.cos(p.yaw), sY = Math.sin(p.yaw), cP = Math.cos(p.pitch), sP = Math.sin(p.pitch), cR = Math.cos(p.roll), sR = Math.sin(p.roll);
 const toW = (lx, ly, lz) => {
  const rx = lx * cR + ly * sR, ry = -lx * sR + ly * cR, py = ry * cP + lz * sP, pz = -ry * sP + lz * cP;
  return { x: p.x + rx * cY + pz * sY, y: p.y + py, z: p.z - rx * sY + pz * cY };
 };
 const polys = [], dS = 'rgba(20,32,48,0.45)';
 const addQ = (a, b, c, d, f, s = dS, lw = 1) => { const pr = projectPolygon(t, [toW(...a), toW(...b), toW(...c), toW(...d)], 1); if (pr) polys.push({ pr, f, s, lw }); };
 const addT = (a, b, c, f, s = dS, lw = 1) => { const pr = projectPolygon(t, [toW(...a), toW(...b), toW(...c)], 1); if (pr) polys.push({ pr, f, s, lw }); };
 const ivT = '#f8f5ec', ivS = '#e2ddd0', coB = '#e6503a', coD = '#b83728', nv = '#1f3552', be = '#8f9cac', wy = 1.32;
 addQ([-0.75, 0.72, 4.4], [0.75, 0.72, 4.4], [0.95, 0.92, 1.6], [-0.95, 0.92, 1.6], coB);
 addQ([-0.75, -0.58, 4.4], [0.75, -0.58, 4.4], [0.92, -0.74, 1.6], [-0.92, -0.74, 1.6], coD);
 addQ([-0.75, 0.72, 4.4], [-0.95, 0.92, 1.6], [-0.92, -0.74, 1.6], [-0.75, -0.58, 4.4], coD);
 addQ([0.75, 0.72, 4.4], [0.95, 0.92, 1.6], [0.92, -0.74, 1.6], [0.75, -0.58, 4.4], coB);
 addQ([-0.95, 0.92, 1.6], [0.95, 0.92, 1.6], [0.78, 0.85, -1.6], [-0.78, 0.85, -1.6], ivT);
 addQ([-0.78, 0.85, -1.6], [0.78, 0.85, -1.6], [0.34, 0.42, -6.1], [-0.34, 0.42, -6.1], ivT);
 addQ([-0.92, -0.74, 1.6], [0.92, -0.74, 1.6], [0.68, -0.68, -1.6], [-0.68, -0.68, -1.6], be);
 addQ([-0.68, -0.68, -1.6], [0.68, -0.68, -1.6], [0.28, -0.22, -6.1], [-0.28, -0.22, -6.1], be);
 addQ([-0.95, 0.92, 1.6], [-0.78, 0.85, -1.6], [-0.68, -0.68, -1.6], [-0.92, -0.74, 1.6], ivS);
 addQ([0.95, 0.92, 1.6], [0.78, 0.85, -1.6], [0.68, -0.68, -1.6], [0.92, -0.74, 1.6], ivT);
 addQ([-0.78, 0.85, -1.6], [-0.34, 0.42, -6.1], [-0.28, -0.22, -6.1], [-0.68, -0.68, -1.6], ivS);
 addQ([0.78, 0.85, -1.6], [0.34, 0.42, -6.1], [0.28, -0.22, -6.1], [0.68, -0.68, -1.6], ivT);
 addQ([-0.82, 0.25, -1.4], [-0.33, 0.14, -5.9], [-0.31, -0.05, -5.9], [-0.78, -0.04, -1.4], nv, null);
 addQ([0.82, 0.25, -1.4], [0.33, 0.14, -5.9], [0.31, -0.05, -5.9], [0.78, -0.04, -1.4], nv, null);
 addQ([-0.74, 0.92, 1.65], [0.74, 0.92, 1.65], [0.64, 1.52, 0.45], [-0.64, 1.52, 0.45], '#5bc0eb', '#1d364d', 1.1);
 addQ([-0.64, 1.52, 0.45], [0.64, 1.52, 0.45], [0.58, 1.38, -1.15], [-0.58, 1.38, -1.15], '#3d8cb3', '#1d364d', 1);
 addQ([-0.74, 0.92, 1.65], [-0.64, 1.52, 0.45], [-0.58, 1.38, -1.15], [-0.78, 0.85, -1.5], '#439dc7', '#1d364d', 0.9);
 addQ([0.74, 0.92, 1.65], [0.64, 1.52, 0.45], [0.58, 1.38, -1.15], [0.78, 0.85, -1.5], '#6bd0f5', '#1d364d', 0.9);
 addQ([-5.8, wy + 0.18, 1.15], [-0.55, wy, 1.35], [-0.55, wy, -1.15], [-5.8, wy + 0.18, -0.82], ivT);
 addQ([0.55, wy, 1.35], [5.8, wy + 0.18, 1.15], [5.8, wy + 0.18, -0.82], [0.55, wy, -1.15], ivT);
 addQ([-7.55, wy + 0.25, 0.92], [-5.8, wy + 0.18, 1.15], [-5.8, wy + 0.18, -0.82], [-7.4, wy + 0.25, -0.66], coB);
 addQ([5.8, wy + 0.18, 1.15], [7.55, wy + 0.25, 0.92], [7.4, wy + 0.25, -0.66], [5.8, wy + 0.18, -0.82], coB);
 addQ([-4.6, wy + 0.16, 0.82], [-3.7, wy + 0.13, 0.88], [-3.7, wy + 0.13, -0.78], [-4.6, wy + 0.16, -0.72], nv, null);
 addQ([3.7, wy + 0.13, 0.88], [4.6, wy + 0.16, 0.82], [4.6, wy + 0.16, -0.72], [3.7, wy + 0.13, -0.78], nv, null);
 const aD = p.aileronInput * 0.42, fD = p.airbrake ? -0.42 : 0, aC = p.airbrake ? '#ff9f40' : coD, eD = -p.elevatorInput * 0.36;
 addQ([-5.7, wy + 0.17, -0.82], [-2.4, wy + 0.08, -1.04], [-2.4, wy + 0.08 + aD + fD, -1.58], [-5.7, wy + 0.17 + aD + fD, -1.36], aC);
 addQ([2.4, wy + 0.08, -1.04], [5.7, wy + 0.17, -0.82], [5.7, wy + 0.17 - aD + fD, -1.36], [2.4, wy + 0.08 - aD + fD, -1.58], aC);
 addQ([-2.95, 0.56, -5.25], [2.95, 0.56, -5.25], [2.7, 0.56, -6.28], [-2.7, 0.56, -6.28], ivT);
 addQ([-2.65, 0.56, -6.28], [2.65, 0.56, -6.28], [2.45, 0.56 + eD, -6.82], [-2.45, 0.56 + eD, -6.82], coB);
 addQ([-0.14, 0.42, -4.4], [-0.08, 0.38, -6.35], [-0.03, 2.75, -6.55], [-0.04, 2.58, -5.45], coD, '#223348', 1);
 addQ([0.14, 0.42, -4.4], [0.08, 0.38, -6.35], [0.03, 2.75, -6.55], [0.04, 2.58, -5.45], coB, '#223348', 1);
 addQ([-0.08, 0.38, -6.35], [0.08, 0.38, -6.35], [0.03, 2.75, -6.55], [-0.03, 2.75, -6.55], ivT, '#223348', 0.9);
 addT([-0.045, 2.58, -5.45], [-0.035, 2.75, -6.55], [-0.045, 1.92, -6.42], nv, null);
 addT([0.045, 2.58, -5.45], [0.035, 2.75, -6.55], [0.045, 1.92, -6.42], nv, null);
 addT([-0.42, 0.08, 4.45], [0.42, 0.08, 4.45], [0, 0.08, 5.18], ivT);
 const pd = [];
 for (let s = 0; s < 12; s += 1) { const a = (s / 12) * Math.PI * 2; pd.push(toW(Math.cos(a) * 1.85, 0.08 + Math.sin(a) * 1.85, 4.62)); }
 const pp = projectPolygon(t, pd, 1);
 if (pp) polys.push({ pr: pp, f: 'rgba(226,244,255,0.22)', s: 'rgba(255,255,255,0.38)', lw: 1.2 });
 for (let b = 0; b < 2; b += 1) {
  const a = p.propAngle + b * Math.PI, ca = Math.cos(a), sa = Math.sin(a), px = -sa * 0.16, py = ca * 0.16;
  addQ([px, 0.08 + py, 4.66], [-px, 0.08 - py, 4.66], [ca * 1.92 - px * 0.6, 0.08 + sa * 1.92 - py * 0.6, 4.66], [ca * 1.92 + px * 0.6, 0.08 + sa * 1.92 + py * 0.6, 4.66], 'rgba(40,52,68,0.72)', null);
 }
 polys.sort((a, b) => b.pr.avgZ - a.pr.avgZ);
 const pW = (pt) => { const v = toW(...pt); return projectPoint(t, v.x, v.y, v.z); };
 ctx.strokeStyle = '#253345'; ctx.lineCap = 'round';
 for (const [sA, sB] of [[[-0.86, -0.58, 0.45], [-3.8, wy + 0.1, 0.25]], [[0.86, -0.58, 0.45], [3.8, wy + 0.1, 0.25]], [[-0.78, -0.68, 0.6], [-1.55, -1.62, 0.65]], [[0.78, -0.68, 0.6], [1.55, -1.62, 0.65]], [[0, -0.22, -5.7], [0, -0.95, -5.9]]]) {
  const a = pW(sA), b = pW(sB);
  if (!a || !b) continue;
  ctx.lineWidth = clamp(2.1 * a.scale * 0.06, 1.6, 4.2); ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
 }
 for (const wh of [[-1.55, -1.65, 0.65, 0.56], [1.55, -1.65, 0.65, 0.56], [0, -0.95, -5.9, 0.3]]) {
  const wp = pW(wh); if (!wp) continue;
  const r = clamp(wh[3] * wp.scale, 2.5, 16);
  ctx.fillStyle = '#1b222c'; ctx.beginPath(); ctx.ellipse(wp.sx, wp.sy, r * 0.65, r, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#9aa8b8'; ctx.beginPath(); ctx.arc(wp.sx, wp.sy, r * 0.28, 0, Math.PI * 2); ctx.fill();
 }
 for (let i = 0; i < polys.length; i += 1) drawProjectedPoly(ctx, polys[i].pr, polys[i].f, polys[i].s, polys[i].lw);
 for (const nl of [{ pos: [-7.5, wy + 0.25, 0.25], c: '#ff3b47', g: 'rgba(255,59,71,0.42)', on: true }, { pos: [7.5, wy + 0.25, 0.25], c: '#2dff8b', g: 'rgba(45,255,139,0.42)', on: true }, { pos: [0, 2.68, -6.55], c: '#fff', g: 'rgba(255,255,255,0.55)', on: Math.sin(w.time * 9.5) > 0.2 }]) {
  if (!nl.on) continue;
  const pt = pW(nl.pos); if (!pt) continue;
  const r = clamp(0.24 * pt.scale, 2.4, 6.2);
  ctx.fillStyle = nl.g; ctx.beginPath(); ctx.arc(pt.sx, pt.sy, r * 2.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = nl.c; ctx.beginPath(); ctx.arc(pt.sx, pt.sy, r, 0, Math.PI * 2); ctx.fill();
 }
}

function drawAtmosphericEffects(ctx, width, height, p, w, pal) {
 const sr = clamp((p.speed - 50) / 42, 0, 1);
 if (sr > 0.08 && !p.onGround) {
  ctx.save(); ctx.strokeStyle = `rgba(240,250,255,${(sr * 0.28).toFixed(3)})`; ctx.lineWidth = 1.4;
  for (let i = 0; i < 18; i += 1) {
   const a = (i / 18) * Math.PI * 2 + Math.sin(i * 3.7) * 0.14, ph = (w.time * (2.6 + sr * 2.8) + i * 0.37) % 1;
   const r0 = Math.min(width, height) * (0.34 + ph * 0.24), r1 = r0 + 28 + sr * 52;
   ctx.beginPath(); ctx.moveTo(width * 0.5 + Math.cos(a) * r0 * 1.45, height * 0.5 + Math.sin(a) * r0); ctx.lineTo(width * 0.5 + Math.cos(a) * r1 * 1.45, height * 0.5 + Math.sin(a) * r1); ctx.stroke();
  }
  ctx.restore();
 }
 if (pal.rainIntensity > 0) {
  ctx.save(); ctx.strokeStyle = 'rgba(236,248,255,0.42)'; ctx.lineWidth = 1.45;
  const n = Math.round(78 * pal.rainIntensity), dx = -46 - w.currentWindSpeed * 3.2;
  for (let i = 0; i < n; i += 1) {
   const rx = ((i * 197.3 + w.time * (480 + (i % 5) * 70)) % (width + 180)) - 90;
   const ry = ((i * 113.7 + w.time * (760 + (i % 4) * 110)) % (height + 120)) - 60;
   ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + dx * 0.36, ry + 30); ctx.stroke();
  }
  ctx.restore();
 }
 if (pal.ambientTint) { ctx.fillStyle = pal.ambientTint; ctx.fillRect(0, 0, width, height); }
 if (p.damageFlash > 0.01) {
  const g = ctx.createRadialGradient(width * 0.5, height * 0.5, height * 0.28, width * 0.5, height * 0.5, width * 0.65);
  g.addColorStop(0, 'rgba(255,45,45,0)'); g.addColorStop(1, `rgba(255,48,36,${(p.damageFlash * 0.55).toFixed(3)})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, width, height);
 }
}

export function roundRect(ctx, x, y, w, h, r) {
 const rad = Math.min(r, w * 0.5, h * 0.5);
 ctx.beginPath(); ctx.moveTo(x + rad, y);
 ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad);
 ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath();
}

export function renderWorldScene(ctx, width, height, w, p, cam) {
 const pal = WEATHER_PALETTES[w.mission.weather] || WEATHER_PALETTES.morning;
 const t = buildCameraTransform(cam, width, height);
 drawSkyAndOcean(ctx, t, w, pal);
 drawCloudShadows(ctx, t, w, pal);
 const sorted = w.islands.map((isl) => ({ isl, dSq: (isl.x - t.x) ** 2 + (isl.z - t.z) ** 2 })).sort((a, b) => b.dSq - a.dSq);
 for (let i = 0; i < sorted.length; i += 1) {
  drawIsland(ctx, t, sorted[i].isl, w, pal);
  if (sorted[i].isl.isRunwayIsland) drawRunwayAndStructures(ctx, t, w, p);
 }
 drawSailboats(ctx, t, w);
 drawClouds(ctx, t, w, pal);
 drawTargetRings(ctx, t, w, p);
 drawPlaneShadow(ctx, t, p);
 drawTrailsAndParticles(ctx, t, w, p);
 if (!cam.cockpit) drawAircraft(ctx, t, p, w);
 drawAtmosphericEffects(ctx, width, height, p, w, pal);
 return t;
}
