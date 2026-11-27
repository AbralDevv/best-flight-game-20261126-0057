import { normAngle, WORLD } from './config.js';

const { sin, cos, hypot, max, min, abs, PI, floor, atan2, pow } = Math, TAU = PI * 2;
export function buildAlternateRunway(cx, cz, h, n) { return buildRunway(cx, cz, h, n, WORLD.altRunwayLength, WORLD.altRunwayWidth, true); }

export function buildWildfireZones(w, rng) {
 const o = w.islands.find((k) => k.isFireIsland) || w.islands[1]; if (!o) return w.fires;
 [[-46, -42], [-18, 12], [-34, 62]].forEach(([dx, dz], i) => {
  const x = o.x + dx, z = o.z + dz;
  w.fires.push({ x, y: max(10, getTerrainHeight(w, x, z) + 1.5), z, radius: 18 + i * 2.5, intensity: 1, extinguished: false, phase: rng.range(0, 6.2) });
 });
 return w.fires;
}

export function buildRescueVessel() { return { x: -94, z: 455, heading: 0.42, flarePhase: 0, flares: [[-16, -10], [18, -6], [6, 18], [-14, 14]].map(([dx, dz]) => ({ dx, dz })) }; }

export function getPapiStatus(rw, p) {
 const a = rw.papiAimPos || rw.thresholdPos, dg = (atan2(max(0, p.y - rw.y), max(12, hypot(p.x - a.x, p.z - a.z))) * 180) / PI;
 let n = 0; const lights = rw.papiLights.map((pl) => { const iw = dg >= pl.thresholdAngleDeg; if (iw) n += 1; return iw; });
 return { lights, whiteCount: n, redCount: rw.papiLights.length - n, glideAngleDeg: dg, status: n === 2 ? 'ON GLIDE' : n > 2 ? 'HIGH' : 'LOW' };
}

export function stepWildfireSuppression(w, dt, drop) {
 let out = 0; if (!w.fires?.length) return { out };
 if (drop) for (const f of w.fires) if (!f.extinguished && hypot(f.x - drop.x, f.z - drop.z) < (drop.radius || 58) + f.radius) {
  f.intensity -= 1.65 * max(0.55, drop.power || 1); spawnSmokePuff(w, f.x, f.y + 8, f.z, 6, '#d8f6ff');
  if (f.intensity <= 0) { f.intensity = 0; f.extinguished = true; out += 1; }
 }
 for (const f of w.fires) if (!f.extinguished && f.intensity > 0.3 && sin(w.time * 13 + f.phase) > 0.88)
  w.particles.push({ x: f.x + sin(w.time * 4 + f.phase) * 5, y: f.y + 10, z: f.z, vx: 3.2, vy: 11, vz: -1.4, size: 7.5, color: '#7a665c', soft: true, age: 0, life: 1.4, gravity: -0.4 });
 return { out };
}

export function createRng(seed) {
 let s = (seed >>> 0) || 1;
 const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
 const range = (a, b) => a + next() * (b - a);
 return { next, range, int: (a, b) => floor(range(a, b + 1)), pick: (xs) => xs[floor(next() * xs.length)] };
}

export function getActiveRunway(w) { return w.diverted && w.altRunway ? w.altRunway : w.runway; }

function buildIsland(rng, cx, cz, rad, mH, opt = {}) {
 const sec = opt.sectors || 14, rwI = Boolean(opt.isRunwayIsland), lb = Array.from({ length: rwI ? 2 : 3 }, (_, i) => ({ f: i + 2, p: rng.range(0, TAU), a: rwI ? 0.06 : rng.range(0.08, 0.2) }));
 const sx = opt.stretchX ?? rng.range(0.84, 1.22), sz = opt.stretchZ ?? rng.range(0.86, 1.28), rot = opt.rotation ?? rng.range(0, TAU), cR = cos(rot), sR = sin(rot);
 const px = rwI ? rad * 0.44 : rng.range(-0.16, 0.16) * rad, pz = rwI ? rad * 0.16 : rng.range(-0.16, 0.16) * rad;
 const shapeRadius = (a) => { let m = 1; for (const l of lb) m += sin(a * l.f + l.p) * l.a; return rad * max(0.64, m); };
 const lp = (a, rf, y) => { const r = shapeRadius(a) * rf, x = cos(a) * r * sx, z = sin(a) * r * sz; return { x: cx + x * cR - z * sR, y, z: cz + x * sR + z * cR }; };
 const lR = [], bR = [], mR = [], rR = [], pk = { x: cx + px * cR - pz * sR, y: mH, z: cz + px * sR + pz * cR };
 for (let i = 0; i < sec; i += 1) {
  const a = (i / sec) * TAU, sn = 0.88 + 0.24 * sin(a * 3 + lb[0].p);
  lR.push(lp(a, 1.26, 0.15)); bR.push(lp(a, 1, 0.7)); mR.push(lp(a, 0.76, rwI ? WORLD.runwayAltitude : max(4, mH * 0.36 * sn)));
  rR.push(lp(a, 0.42, rwI ? max(WORLD.runwayAltitude + 1.5, mH * (cos(a) > 0.2 ? 0.68 : 0.14)) : max(8, mH * 0.74 * sn)));
 }
 const facets = [];
 for (let i = 0; i < sec; i += 1) { const j = (i + 1) % sec; facets.push({ kind: 'beach', verts: [bR[i], bR[j], mR[j], mR[i]] }, { kind: 'grass', verts: [mR[i], mR[j], rR[j], rR[i]] }, { kind: mH > 52 ? 'rock' : 'highland', verts: [rR[i], rR[j], pk] }); }
 for (const f of facets) {
  const [v0, v1, v2] = f.verts, ax = v1.x - v0.x, ay = v1.y - v0.y, az = v1.z - v0.z, bx = v2.x - v0.x, by = v2.y - v0.y, bz = v2.z - v0.z;
  let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
  const l = hypot(nx, ny, nz) || 1; f.nx = nx / l; f.ny = ny / l; f.nz = nz / l;
  let tx = 0, ty = 0, tz = 0; for (const v of f.verts) { tx += v.x; ty += v.y; tz += v.z; }
  f.cx = tx / f.verts.length; f.cy = ty / f.verts.length; f.cz = tz / f.verts.length;
 }
 const trees = [];
 for (let i = 0; i < (rwI ? 12 : min(20, floor(rad / 12))); i += 1) {
  const a = rng.range(0, TAU), fr = rng.range(0.28, 0.8); if (rwI && abs(cos(a)) < 0.48) continue;
  const pt = lp(a, fr, rwI ? WORLD.runwayAltitude + (cos(a) > 0.25 ? rng.range(3, mH * 0.45) : 1.5) : mH * (1 - fr * 0.82) * 0.72 + 2);
  trees.push({ x: pt.x, y: pt.y, z: pt.z, height: rng.range(10, 18), radius: rng.range(5, 9), shade: rng.range(0.84, 1.15) });
 }
 return { x: cx, z: cz, radius: rad, boundingRadius: rad * max(sx, sz) * 1.35, maxHeight: mH, stretchX: sx, stretchZ: sz, rotation: rot, cosR: cR, sinR: sR, isRunwayIsland: rwI, isAltRunwayIsland: Boolean(opt.isAltRunwayIsland), isFireIsland: Boolean(opt.isFireIsland), lagoonRing: lR, beachRing: bR, midRing: mR, facets, trees, shapeRadius };
}

function buildRunway(cx, cz, hdg, name, len = WORLD.runwayLength, wid = WORLD.runwayWidth, isAlt = false) {
 const sH = sin(hdg), cH = cos(hdg), hL = len * 0.5, hW = wid * 0.5, y = WORLD.runwayAltitude;
 const toWorld = (lt, al, el = 0) => ({ x: cx + lt * cH + al * sH, y: y + el, z: cz - lt * sH + al * cH });
 const q = (l0, a0, l1, a1, el = 0) => [toWorld(l0, a0, el), toWorld(l1, a0, el), toWorld(l1, a1, el), toWorld(l0, a1, el)];
 const dashes = [], thresholdBars = [], edgeLights = [];
 for (let a = -hL + 40; a <= hL - 48; a += 34) dashes.push(q(-1.1, a, 1.1, a + 18, 0.08));
 for (const es of [-1, 1]) for (let l = -3; l <= 3; l += 1) if (l) { const lt = l * wid * 0.11, ba = es * (hL - 20); thresholdBars.push(q(lt - 1.2, ba - 8, lt + 1.2, ba + 8, 0.08)); }
 for (let a = -hL; a <= hL; a += 42) { const end = abs(a) >= hL - 6, color = a < -hL + 6 ? '#38ff98' : a > hL - 6 ? '#ff5454' : isAlt ? '#ffbe55' : '#ffe696'; edgeLights.push({ pos: toWorld(-hW - 2.2, a, 0.8), color, end }, { pos: toWorld(hW + 2.2, a, 0.8), color, end }); }
 const pa = -hL + 44, papiLights = [6.9, 5.8, 4.4, 3.4].map((d, i) => ({ pos: toWorld(-hW - 13 - i * 9.5, pa, 2.6), thresholdAngleDeg: d }));
 const structures = [{ kind: 'hangar', pos: toWorld(hW + 30, -18), width: 26, depth: 34, height: 12, heading: hdg }, { kind: 'tower', pos: toWorld(hW + 28, 42), width: 11, depth: 11, height: 22, heading: hdg }, { kind: 'windsock', pos: toWorld(-hW - 20, -hL + 95), height: 11 }, { kind: 'lighthouse', pos: toWorld(hW + 68, hL + 26, 3), height: 34, radius: 6.2 }];
 return { name, isAlt, x: cx, y, z: cz, heading: hdg, sinH: sH, cosH: cH, length: len, width: wid, thresholdPos: toWorld(0, -hL + 24), papiAimPos: toWorld(0, -hL + 125), papiHousing: q(-hW - 8, pa - 4.5, -hW - 47, pa + 4.5, 0.45), corners: q(-hW, -hL, hW, hL), shoulderCorners: q(-hW - 8, -hL - 12, hW + 8, hL + 12, -0.15), dashes, thresholdBars, edgeLights, papiLights, structures, toWorld };
}

const C = {
 'ring-run': [[-125, 490], [[18, 102, 135, 0.08], [145, 92, 455, 0.42], [385, 112, 755, 0.78], [520, 84, 1110, -0.18], [235, 96, 1390, -0.95], [-115, 88, 1230, -1.42]], 0, 12, 5, 10, 0.9],
 'island-hop': [[0, 760], [[-16, 112, 45, 0.05], [0, 58, 345, 0]], 2, 0, 0, 0, 1.1],
 'lagoon-scoop': [[55, 1140], [[-12, 24, 40, 0.1], [42, 22, 310, 0.2], [122, 34, 560, -0.15], [88, 38, 790, -0.1], [58, 28, 940, 0.02]], 1, 4, 0, 0, 0.85],
 'night-rescue': [[-40, 820], [[-58, 118, -30, 0.08], [-72, 84, 310, -0.12], [-42, 46, 580, 0.02]], 2, 0, 0, 0, 1.1],
 'wildfire-scoop': [[55, 1140], [[-20, 66, 30, 0.22], [88, 62, 295, 0.34], [158, 68, 545, -0.18], [108, 64, 785, -0.15], [58, 48, 940, 0.02]], 1, 4, 0, 0, 0.85],
 'dusk-ils': [[0, 980], [], 0, 0, 0, 0, 0.85],
 'storm-courier': [[55, 1140], [[-20, 112, 20, 0.16], [110, 88, 260, 0.34], [135, 58, 455, -0.22], [46, 39, 645, 0.04], [42, 31, 825, 0.04]], 1, 4, 0, 0, 0.85],
};
const RN = { 'storm-courier': 'STORM POINT STRIP 04', 'wildfire-scoop': 'FIRELINE STRIP 04', 'lagoon-scoop': 'LAGOON SCOOP STRIP 04', 'night-rescue': 'STORM HARBOR RWY 09', 'dusk-ils': 'DUSK HARBOR ILS 09' };

export function createWorld(m, seed = 1) {
 const rng = createRng(seed * 997 + m.number * 131), [rwC, wps, rB, jx, jy, jz, ps] = C[m.id] || C['storm-courier'];
 const rings = wps.map(([x, y, z, yaw], i) => ({ id: i + 1, x: x + (jx ? rng.range(-jx, jx) : 0), y: y + (jy ? rng.range(-jy, jy) : 0), z: z + (jz ? rng.range(-jz, jz) : 0), yaw, radius: WORLD.ringRadius + rB, cleared: false, pulsePhase: i * ps }));
 const rw = buildRunway(rwC[0], rwC[1], m.runwayHeading, RN[m.id] || 'KESTREL ATOLL RWY 09'), ax = rw.x + 420, az = rw.z - 220, ah = normAngle(rw.heading + 0.36);
 const alt = buildAlternateRunway(ax, az, ah, 'REEF ALT STRIP 27');
 const isls = [buildIsland(rng, rw.x + 24, rw.z, 265, 40, { isRunwayIsland: true, stretchX: 0.92, stretchZ: 1.18, rotation: rw.heading, sectors: 16 }), buildIsland(rng, ax + 14, az, 215, 22, { isRunwayIsland: true, isAltRunwayIsland: true, stretchX: 0.9, stretchZ: 1.16, rotation: ah, sectors: 14 })];
 const fm = m.id === 'wildfire-scoop' || m.id === 'lagoon-scoop';
 if (fm) isls.push(buildIsland(rng, 245, 575, 148, 62, { isFireIsland: true, stretchX: 0.96, stretchZ: 1.12, rotation: 0.2, sectors: 14 }));
 const clr = (ix, iz, r) => hypot(ix - rw.x, iz - rw.z) < r + 290 || hypot(ix - ax, iz - az) < r + 250 || (m.id === 'night-rescue' && hypot(ix + 94, iz - 455) < r + 150) || (fm && ix > -120 && ix < 150 && iz > -220 && iz < 440) || isls.some((o) => hypot(ix - o.x, iz - o.z) < r + o.radius + 75);
 for (const [x, z, r, h] of [[-290, 180, 155, 74], [490, 640, 185, 90], [-340, 860, 170, 78], [310, 1320, 195, 94], [-250, 1410, 180, 82], [660, 1120, 175, 86]]) { const ix = x + rng.range(-18, 18), iz = z + rng.range(-18, 18); if (!clr(ix, iz, r)) isls.push(buildIsland(rng, ix, iz, r, h)); }
 for (let k = 0; isls.length < WORLD.islandCount && k < 90; k += 1) { const a = rng.range(0, TAU), d = rng.range(540, WORLD.archipelagoRadius), ix = cos(a) * d + 80, iz = sin(a) * d + 580, r = rng.range(115, 195); if (!clr(ix, iz, r)) isls.push(buildIsland(rng, ix, iz, r, rng.range(38, 96))); }
 const low = m.weather !== 'morning' && m.weather !== 'afternoon', clouds = Array.from({ length: WORLD.cloudCount }, () => {
  const br = rng.range(60, 124), puffs = Array.from({ length: rng.int(4, 6) }, () => ({ ox: rng.range(-br * 0.88, br * 0.88), oy: rng.range(-br * 0.14, br * 0.28), oz: rng.range(-br * 0.48, br * 0.48), r: br * rng.range(0.46, 0.78) }));
  return { x: rng.range(-1500, 1700), y: low ? rng.range(195, 310) : rng.range(235, 385), z: rng.range(-500, 2150), driftX: sin(m.windDir) * max(3, m.windSpeed * 0.8), driftZ: cos(m.windDir) * max(3, m.windSpeed * 0.8), puffs };
 });
 const scoopBuoys = m.id === 'lagoon-scoop' ? [[-24, 120], [24, 120], [-4, 240], [48, 240], [24, 360], [74, 360]].map(([x, z]) => ({ x, z })) : [];
 const w0 = { seed, mission: m, runway: rw, altRunway: alt, diverted: false, islands: isls, rings, clouds, scoopBuoys, particles: [], fires: [], time: 0, windGustPhase: rng.range(0, TAU), currentWindX: sin(m.windDir) * m.windSpeed, currentWindZ: cos(m.windDir) * m.windSpeed, currentWindSpeed: m.windSpeed, rescueVessel: m.id === 'night-rescue' ? buildRescueVessel() : null, lightning: { nextAt: 2.2, active: false, until: 0, x: 45, z: 980 } };
 if (fm) buildWildfireZones(w0, rng);
 return w0;
}

export function getRunwayLocal(rw, x, z) { const dx = x - rw.x, dz = z - rw.z; return { lateral: dx * rw.cosH - dz * rw.sinH, along: dx * rw.sinH + dz * rw.cosH }; }
export function isOverRunway(rw, x, z, m = 0) { if (!rw) return false; const { lateral, along } = getRunwayLocal(rw, x, z); return abs(lateral) <= rw.width * 0.5 + m && abs(along) <= rw.length * 0.5 + m; }

export function getTerrainHeight(w, x, z) {
 if (isOverRunway(w.runway, x, z, 28) || isOverRunway(w.altRunway, x, z, 28)) return WORLD.runwayAltitude;
 let best = 0;
 for (const o of w.islands) {
  const dx = x - o.x, dz = z - o.z; if (dx * dx + dz * dz > o.boundingRadius * o.boundingRadius) continue;
  const lx = (dx * o.cosR + dz * o.sinR) / o.stretchX, lz = (-dx * o.sinR + dz * o.cosR) / o.stretchZ, d = hypot(lx, lz), a = atan2(lz, lx), eR = o.shapeRadius(a);
  if (d >= eR) continue; const fr = d / eR;
  const h = o.isRunwayIsland ? WORLD.runwayAltitude + max(0, cos(a) - 0.2) * (1 - fr) * o.maxHeight * 0.8 : fr > 0.76 ? 0.7 + ((1 - fr) / 0.24) * max(3.5, o.maxHeight * 0.34) : max(4, o.maxHeight * (0.34 + 0.66 * pow(1 - fr / 0.76, 0.85)));
  if (h > best) best = h;
 }
 return best;
}

export function stepWorld(w, dt) {
 w.time += dt; const m = w.mission, g = sin(w.time * 0.75 + w.windGustPhase) * m.gustStrength + sin(w.time * 1.9 + w.windGustPhase * 1.7) * m.gustStrength * 0.45;
 const sp = max(0, m.windSpeed + g), dr = normAngle(m.windDir + sin(w.time * 0.42 + w.windGustPhase) * 0.18);
 w.currentWindSpeed = sp; w.currentWindX = sin(dr) * sp; w.currentWindZ = cos(dr) * sp;
 if (w.lightning && m.weather === 'night') {
  const L = w.lightning;
  if (!L.active && w.time >= L.nextAt) { L.active = true; L.until = w.time + 0.32; L.x = (sin(w.time * 1.7) * 0.5 + 0.5) * 600 - 240; L.z = 520 + (cos(w.time * 1.3) * 0.5 + 0.5) * 580; }
  if (L.active && w.time >= L.until) { L.active = false; L.nextAt = w.time + 3 + (sin(w.time * 2.3) * 0.5 + 0.5) * 4; }
 }
 if (w.rescueVessel) w.rescueVessel.flarePhase += dt;
 if (w.fires?.length) stepWildfireSuppression(w, dt, null);
 for (const c of w.clouds) { c.x += c.driftX * dt; c.z += c.driftZ * dt; if (c.x > 2100) c.x -= 4200; if (c.x < -2100) c.x += 4200; if (c.z > 2400) c.z -= 3100; if (c.z < -700) c.z += 3100; }
 for (let i = w.particles.length - 1; i >= 0; i -= 1) { const q = w.particles[i]; q.age += dt; if (q.age >= q.life) { w.particles.splice(i, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vy += (q.gravity || 0) * dt; }
}

export function spawnRingBurst(w, r) {
 const cy = cos(r.yaw), sy = sin(r.yaw);
 for (let i = 0; i < 20; i += 1) { const a = (i / 20) * TAU, sp = 16 + (i % 3) * 9, lx = cos(a) * r.radius * 0.85; w.particles.push({ x: r.x + lx * cy, y: r.y + sin(a) * r.radius * 0.85, z: r.z - lx * sy, vx: cos(a) * sp * cy, vy: sin(a) * sp, vz: -cos(a) * sp * sy, size: 3.4, color: i % 2 ? '#6df0ff' : '#ffd86b', age: 0, life: 0.72, gravity: -2.5 }); }
}

export function spawnSmokePuff(w, x, y, z, n = 6, col = '#e6eef5') {
 for (let i = 0; i < n; i += 1) { const a = (i / n) * TAU + w.time; w.particles.push({ x: x + cos(a) * 1.4, y: y + 0.5, z: z + sin(a) * 1.4, vx: cos(a) * 4.5, vy: 1.8 + (i % 3) * 0.9, vz: sin(a) * 4.5, size: 2.8 + (i % 2) * 1.3, color: col, soft: true, age: 0, life: 0.65, gravity: -0.4 }); }
}
