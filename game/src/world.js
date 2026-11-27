import { normAngle, WORLD } from './config.js';
import { createRng } from './random.js';

function buildIsland(rng, cx, cz, radius, maxHeight, opt = {}) {
 const sec = opt.sectors || 14, lobes = [], lc = opt.isRunwayIsland ? 2 : 3;
 for (let i = 0; i < lc; i += 1) lobes.push({ freq: i + 2, phase: rng.range(0, Math.PI * 2), amp: opt.isRunwayIsland ? 0.08 : rng.range(0.08, 0.2) });
 const sx = opt.stretchX ?? rng.range(0.82, 1.25), sz = opt.stretchZ ?? rng.range(0.85, 1.32);
 const rot = opt.rotation ?? rng.range(0, Math.PI * 2), cR = Math.cos(rot), sR = Math.sin(rot);
 const pox = opt.isRunwayIsland ? radius * 0.44 : rng.range(-0.18, 0.18) * radius;
 const poz = opt.isRunwayIsland ? radius * 0.18 : rng.range(-0.18, 0.18) * radius;
 function shapeRadius(a) {
  let m = 1;
  for (let i = 0; i < lobes.length; i += 1) m += Math.sin(a * lobes[i].freq + lobes[i].phase) * lobes[i].amp;
  return radius * Math.max(0.62, m);
 }
 function lp(a, rf, y) {
  const r = shapeRadius(a) * rf, lx = Math.cos(a) * r * sx, lz = Math.sin(a) * r * sz;
  return { x: cx + lx * cR - lz * sR, y, z: cz + lx * sR + lz * cR };
 }
 const lagoonRing = [], beachRing = [], midRing = [], ridgeRing = [];
 const peak = { x: cx + pox * cR - poz * sR, y: maxHeight, z: cz + pox * sR + poz * cR };
 for (let i = 0; i < sec; i += 1) {
  const a = (i / sec) * Math.PI * 2, sn = 0.88 + 0.24 * Math.sin(a * 3 + lobes[0].phase);
  lagoonRing.push(lp(a, 1.26, 0.15)); beachRing.push(lp(a, 1.0, 0.7));
  midRing.push(lp(a, 0.76, opt.isRunwayIsland ? WORLD.runwayAltitude : Math.max(4, maxHeight * 0.36 * sn)));
  ridgeRing.push(lp(a, 0.42, opt.isRunwayIsland ? Math.max(WORLD.runwayAltitude + 2, maxHeight * (Math.cos(a) > 0.15 ? 0.72 : 0.2)) : Math.max(8, maxHeight * 0.74 * sn)));
 }
 const facets = [];
 for (let i = 0; i < sec; i += 1) {
  const j = (i + 1) % sec;
  facets.push({ kind: 'beach', verts: [beachRing[i], beachRing[j], midRing[j], midRing[i]] });
  facets.push({ kind: 'grass', verts: [midRing[i], midRing[j], ridgeRing[j], ridgeRing[i]] });
  facets.push({ kind: maxHeight > 52 ? 'rock' : 'highland', verts: [ridgeRing[i], ridgeRing[j], peak] });
 }
 for (let i = 0; i < facets.length; i += 1) {
  const f = facets[i], [v0, v1, v2] = f.verts;
  const ax = v1.x - v0.x, ay = v1.y - v0.y, az = v1.z - v0.z, bx = v2.x - v0.x, by = v2.y - v0.y, bz = v2.z - v0.z;
  let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
  if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
  const len = Math.hypot(nx, ny, nz) || 1;
  f.nx = nx / len; f.ny = ny / len; f.nz = nz / len;
  let tx = 0, ty = 0, tz = 0;
  for (let k = 0; k < f.verts.length; k += 1) { tx += f.verts[k].x; ty += f.verts[k].y; tz += f.verts[k].z; }
  f.cx = tx / f.verts.length; f.cy = ty / f.verts.length; f.cz = tz / f.verts.length;
 }
 const trees = [], tc = opt.isRunwayIsland ? 14 : Math.min(22, Math.floor(radius / 12));
 for (let i = 0; i < tc; i += 1) {
  const a = rng.range(0, Math.PI * 2), fr = rng.range(0.28, 0.8);
  if (opt.isRunwayIsland && Math.abs(Math.cos(a)) < 0.45) continue;
  const by = opt.isRunwayIsland ? WORLD.runwayAltitude + (Math.cos(a) > 0.25 ? rng.range(4, maxHeight * 0.55) : 1.5) : maxHeight * (1 - fr * 0.82) * 0.72 + 2;
  const pt = lp(a, fr, by);
  trees.push({ x: pt.x, y: pt.y, z: pt.z, height: rng.range(9, 17), radius: rng.range(5, 9.5), shade: rng.range(0.84, 1.15) });
 }
 return { x: cx, z: cz, radius, boundingRadius: radius * Math.max(sx, sz) * 1.35, maxHeight, stretchX: sx, stretchZ: sz, rotation: rot, cosR: cR, sinR: sR, isRunwayIsland: Boolean(opt.isRunwayIsland), lagoonRing, beachRing, midRing, facets, trees, shapeRadius };
}

function buildRunway(cx, cz, hdg, name) {
 const sH = Math.sin(hdg), cH = Math.cos(hdg), hL = WORLD.runwayLength * 0.5, hW = WORLD.runwayWidth * 0.5, y = WORLD.runwayAltitude;
 const toWorld = (lat, along, el = 0) => ({ x: cx + lat * cH + along * sH, y: y + el, z: cz - lat * sH + along * cH });
 const corners = [toWorld(-hW, -hL), toWorld(hW, -hL), toWorld(hW, hL), toWorld(-hW, hL)];
 const shoulderCorners = [toWorld(-hW - 8, -hL - 12, -0.15), toWorld(hW + 8, -hL - 12, -0.15), toWorld(hW + 8, hL + 12, -0.15), toWorld(-hW - 8, hL + 12, -0.15)];
 const dashes = [], thresholdBars = [], edgeLights = [];
 for (let a = -hL + 42; a <= hL - 52; a += 34) dashes.push([toWorld(-1.1, a, 0.08), toWorld(1.1, a, 0.08), toWorld(1.1, a + 18, 0.08), toWorld(-1.1, a + 18, 0.08)]);
 for (const es of [-1, 1]) {
  const ba = es * (hL - 22);
  for (let l = -3; l <= 3; l += 1) {
   if (l === 0) continue;
   const lat = l * 4.7;
   thresholdBars.push([toWorld(lat - 1.3, ba - 9, 0.08), toWorld(lat + 1.3, ba - 9, 0.08), toWorld(lat + 1.3, ba + 9, 0.08), toWorld(lat - 1.3, ba + 9, 0.08)]);
  }
 }
 for (let a = -hL; a <= hL; a += 42) {
  const end = Math.abs(a) >= hL - 5, col = a < -hL + 5 ? '#38ff98' : a > hL - 5 ? '#ff5454' : '#ffe696';
  edgeLights.push({ pos: toWorld(-hW - 2.2, a, 0.8), color: col, end }, { pos: toWorld(hW + 2.2, a, 0.8), color: col, end });
 }
 const pa = -hL + 48;
 const papiLights = [6.9, 5.8, 4.4, 3.4].map((deg, i) => ({ pos: toWorld(-hW - 14 - i * 9.5, pa, 2.6), thresholdAngleDeg: deg }));
 const papiHousing = [toWorld(-hW - 9, pa - 4.5, 0.45), toWorld(-hW - 48, pa - 4.5, 0.45), toWorld(-hW - 48, pa + 4.5, 0.45), toWorld(-hW - 9, pa + 4.5, 0.45)];
 const papiAimPos = toWorld(0, -hL + 135, 0);
 const structures = [
  { kind: 'hangar', pos: toWorld(hW + 34, -20, 0), width: 28, depth: 38, height: 12, heading: hdg },
  { kind: 'tower', pos: toWorld(hW + 32, 46, 0), width: 11, depth: 11, height: 24, heading: hdg },
  { kind: 'windsock', pos: toWorld(-hW - 22, -hL + 110, 0), height: 11 },
  { kind: 'lighthouse', pos: toWorld(hW + 82, hL + 42, 4), height: 36, radius: 6.5 },
 ];
 return { name, x: cx, y, z: cz, heading: hdg, sinH: sH, cosH: cH, length: WORLD.runwayLength, width: WORLD.runwayWidth, thresholdPos: toWorld(0, -hL + 26, 0), papiAimPos, papiHousing, corners, shoulderCorners, dashes, thresholdBars, edgeLights, papiLights, structures, toWorld };
}

function buildMissionCourse(m, rng) {
 let rwC = { x: 40, z: 640 }, wps = [], rB = 0, jx = 0, jy = 0, jz = 0, ps = 0.85;
 if (m.id === 'ring-run') {
  rwC = { x: -125, z: 490 };
  wps = [{ x: 18, y: 102, z: 135, yaw: 0.08 }, { x: 145, y: 92, z: 455, yaw: 0.42 }, { x: 385, y: 112, z: 755, yaw: 0.78 }, { x: 520, y: 84, z: 1110, yaw: -0.18 }, { x: 235, y: 96, z: 1390, yaw: -0.95 }, { x: -115, y: 88, z: 1230, yaw: -1.42 }];
  jx = 12; jy = 5; jz = 10; ps = 0.9;
 } else if (m.id === 'island-hop') {
  rwC = { x: 0, z: 760 }; wps = [{ x: -16, y: 112, z: 45, yaw: 0.05 }, { x: 0, y: 58, z: 345, yaw: 0.0 }]; rB = 2; ps = 1.1;
 } else if (m.id === 'ridge-rescue') {
  rwC = { x: -40, z: 820 }; wps = [{ x: -52, y: 128, z: -40, yaw: 0.1 }, { x: -95, y: 92, z: 330, yaw: -0.3 }, { x: -42, y: 48, z: 600, yaw: 0.05 }]; rB = 2; ps = 1.1;
 } else if (m.id === 'wildfire-scoop') {
  rwC = { x: 55, z: 1140 }; wps = [{ x: -30, y: 62, z: 30, yaw: 0.2 }, { x: 90, y: 58, z: 300, yaw: 0.4 }, { x: 170, y: 64, z: 560, yaw: -0.3 }, { x: 120, y: 70, z: 800, yaw: -0.15 }, { x: 58, y: 52, z: 940, yaw: 0.04 }]; rB = 1; jx = 6;
 } else if (m.id === 'dusk-ils') {
  rwC = { x: 0, z: 980 }; wps = [];
 } else {
  rwC = { x: 55, z: 1140 }; wps = [{ x: -20, y: 112, z: 20, yaw: 0.16 }, { x: 110, y: 88, z: 260, yaw: 0.34 }, { x: 135, y: 58, z: 455, yaw: -0.22 }, { x: 46, y: 39, z: 645, yaw: 0.04 }, { x: 42, y: 31, z: 825, yaw: 0.04 }]; rB = 1; jx = 4;
 }
 const rings = wps.map((w, i) => ({
  id: i + 1, x: w.x + (jx ? rng.range(-jx, jx) : 0), y: w.y + (jy ? rng.range(-jy, jy) : 0), z: w.z + (jz ? rng.range(-jz, jz) : 0),
  yaw: w.yaw, radius: WORLD.ringRadius + rB, cleared: false, pulsePhase: i * ps,
 }));
 return { rings, runwayCenter: rwC };
}

export function getPapiStatus(rw, p) {
 const aim = rw.papiAimPos || rw.thresholdPos;
 const dist = Math.max(12, Math.hypot(p.x - aim.x, p.z - aim.z));
 const deg = (Math.atan2(Math.max(0, p.y - rw.y), dist) * 180) / Math.PI;
 let w = 0;
 const lights = rw.papiLights.map((pl) => { const iw = deg >= pl.thresholdAngleDeg; if (iw) w += 1; return iw; });
 return { lights, whiteCount: w, redCount: rw.papiLights.length - w, glideAngleDeg: deg, status: w === 2 ? 'ON GLIDE' : w > 2 ? 'HIGH' : 'LOW' };
}

export function createWorld(m, seed = 1) {
 const rng = createRng(seed * 997 + m.number * 131);
 const { rings, runwayCenter } = buildMissionCourse(m, rng);
 const rwNames = { 'storm-courier': 'STORM POINT STRIP 04', 'wildfire-scoop': 'FIRELINE STRIP 04', 'ridge-rescue': 'LIGHTHOUSE STRIP 09', 'dusk-ils': 'DUSK HARBOR ILS 09' };
 const runway = buildRunway(runwayCenter.x, runwayCenter.z, m.runwayHeading, rwNames[m.id] || 'KESTREL ATOLL RWY 09');
 const islands = [buildIsland(rng, runway.x + 28, runway.z, 275, 42, { isRunwayIsland: true, stretchX: 0.92, stretchZ: 1.18, rotation: runway.heading, sectors: 16 })];
 const spots = [{ x: 225, z: 240, r: 155, h: 68 }, { x: -290, z: 160, r: 165, h: 74 }, { x: 470, z: 640, r: 195, h: 92 }, { x: -340, z: 860, r: 175, h: 78 }, { x: 310, z: 1280, r: 210, h: 96 }, { x: -240, z: 1410, r: 185, h: 82 }, { x: 640, z: 1080, r: 180, h: 86 }];
 for (let i = 0; i < spots.length; i += 1) {
  const s = spots[i];
  if (Math.hypot(s.x - runway.x, s.z - runway.z) < 340) continue;
  islands.push(buildIsland(rng, s.x + rng.range(-25, 25), s.z + rng.range(-25, 25), s.r, s.h));
 }
 for (let att = 0; islands.length < WORLD.islandCount && att < 90; att += 1) {
  const a = rng.range(0, Math.PI * 2), d = rng.range(520, WORLD.archipelagoRadius), ix = Math.cos(a) * d + 80, iz = Math.sin(a) * d + 580, r = rng.range(115, 210);
  if (islands.some((o) => Math.hypot(ix - o.x, iz - o.z) < r + o.radius + 95)) continue;
  islands.push(buildIsland(rng, ix, iz, r, rng.range(36, 98)));
 }
 const clouds = [];
 const lowCloud = m.weather === 'storm' || m.weather === 'dusk';
 for (let i = 0; i < WORLD.cloudCount; i += 1) {
  const cx = rng.range(-1550, 1750), cz = rng.range(-550, 2200), cy = lowCloud ? rng.range(210, 330) : rng.range(250, 410);
  const br = rng.range(62, 128), puffs = [], pc = rng.int(4, 6);
  for (let p = 0; p < pc; p += 1) puffs.push({ ox: rng.range(-br * 0.9, br * 0.9), oy: rng.range(-br * 0.16, br * 0.28), oz: rng.range(-br * 0.5, br * 0.5), r: br * rng.range(0.45, 0.78) });
  clouds.push({ x: cx, y: cy, z: cz, shadowRadius: br * 1.15, driftX: Math.sin(m.windDir) * Math.max(3, m.windSpeed * 0.8), driftZ: Math.cos(m.windDir) * Math.max(3, m.windSpeed * 0.8), puffs });
 }
 const boats = [];
 for (let i = 0; i < 10; i += 1) {
  const bx = rng.range(-520, 680), bz = rng.range(-120, 1380);
  if (islands.some((o) => Math.hypot(bx - o.x, bz - o.z) < o.boundingRadius + 35)) continue;
  boats.push({ x: bx, z: bz, heading: rng.range(0, Math.PI * 2), speed: rng.range(2.2, 4.5), sailColor: rng.pick(['#fff9ee', '#ff7b54', '#ffd166', '#8ecae6']) });
 }
 return {
  seed, mission: m, runway, islands, rings, clouds, boats, particles: [], time: 0,
  windGustPhase: rng.range(0, Math.PI * 2), currentWindX: Math.sin(m.windDir) * m.windSpeed,
  currentWindZ: Math.cos(m.windDir) * m.windSpeed, currentWindSpeed: m.windSpeed,
 };
}

export function getRunwayLocal(rw, x, z) {
 const dx = x - rw.x, dz = z - rw.z;
 return { lateral: dx * rw.cosH - dz * rw.sinH, along: dx * rw.sinH + dz * rw.cosH };
}

export function isOverRunway(rw, x, z, margin = 0) {
 const { lateral, along } = getRunwayLocal(rw, x, z);
 return Math.abs(lateral) <= rw.width * 0.5 + margin && Math.abs(along) <= rw.length * 0.5 + margin;
}

export function getTerrainHeight(w, x, z) {
 if (isOverRunway(w.runway, x, z, 26)) return WORLD.runwayAltitude;
 let best = 0;
 for (let i = 0; i < w.islands.length; i += 1) {
  const o = w.islands[i], dx = x - o.x, dz = z - o.z;
  if (dx * dx + dz * dz > o.boundingRadius * o.boundingRadius) continue;
  const lx = (dx * o.cosR + dz * o.sinR) / o.stretchX, lz = (-dx * o.sinR + dz * o.cosR) / o.stretchZ;
  const d = Math.hypot(lx, lz), a = Math.atan2(lz, lx), eR = o.shapeRadius(a);
  if (d >= eR) continue;
  const fr = d / eR;
  let h;
  if (o.isRunwayIsland) h = WORLD.runwayAltitude + Math.max(0, Math.cos(a) - 0.15) * (1 - fr) * o.maxHeight * 0.85;
  else if (fr > 0.76) h = 0.7 + ((1 - fr) / 0.24) * Math.max(3.5, o.maxHeight * 0.34);
  else h = Math.max(4, o.maxHeight * (0.34 + 0.66 * Math.pow(1 - fr / 0.76, 0.85)));
  if (h > best) best = h;
 }
 return best;
}

export function stepWorld(w, dt) {
 w.time += dt;
 const m = w.mission;
 const g = Math.sin(w.time * 0.75 + w.windGustPhase) * m.gustStrength + Math.sin(w.time * 1.9 + w.windGustPhase * 1.7) * m.gustStrength * 0.45;
 const spd = Math.max(0, m.windSpeed + g), dir = normAngle(m.windDir + Math.sin(w.time * 0.42 + w.windGustPhase) * 0.18);
 w.currentWindSpeed = spd; w.currentWindX = Math.sin(dir) * spd; w.currentWindZ = Math.cos(dir) * spd;
 for (let i = 0; i < w.clouds.length; i += 1) {
  const c = w.clouds[i];
  c.x += c.driftX * dt; c.z += c.driftZ * dt;
  if (c.x > 2100) c.x -= 4200; if (c.x < -2100) c.x += 4200;
  if (c.z > 2500) c.z -= 3300; if (c.z < -800) c.z += 3300;
 }
 for (let i = 0; i < w.boats.length; i += 1) {
  const b = w.boats[i];
  b.x += Math.sin(b.heading) * b.speed * dt; b.z += Math.cos(b.heading) * b.speed * dt;
  if (Math.hypot(b.x, b.z - 600) > 1500) b.heading = normAngle(b.heading + Math.PI);
 }
 for (let i = w.particles.length - 1; i >= 0; i -= 1) {
  const p = w.particles[i];
  p.age += dt;
  if (p.age >= p.life) { w.particles.splice(i, 1); continue; }
  p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy += (p.gravity || 0) * dt;
 }
}

export function spawnRingBurst(w, r) {
 const cy = Math.cos(r.yaw), sy = Math.sin(r.yaw);
 for (let i = 0; i < 22; i += 1) {
  const a = (i / 22) * Math.PI * 2, spd = 16 + (i % 3) * 9, lx = Math.cos(a) * r.radius * 0.85, ly = Math.sin(a) * r.radius * 0.85;
  w.particles.push({ x: r.x + lx * cy, y: r.y + ly, z: r.z - lx * sy, vx: Math.cos(a) * spd * cy, vy: Math.sin(a) * spd, vz: -Math.cos(a) * spd * sy, size: 3.4, color: i % 2 === 0 ? '#ffd86b' : '#6df0ff', age: 0, life: 0.72, gravity: -2.5 });
 }
}

export function spawnSmokePuff(w, x, y, z, n = 6, col = '#e6eef5') {
 for (let i = 0; i < n; i += 1) {
  const a = (i / n) * Math.PI * 2 + w.time;
  w.particles.push({ x: x + Math.cos(a) * 1.4, y: y + 0.5, z: z + Math.sin(a) * 1.4, vx: Math.cos(a) * 4.5, vy: 1.8 + (i % 3) * 0.9, vz: Math.sin(a) * 4.5, size: 2.6 + (i % 2) * 1.2, color: col, age: 0, life: 0.65, gravity: -0.4 });
 }
}
