import { getActiveRunway, getRunwayLocal, getTerrainHeight, isOverRunway, spawnSmokePuff, stepWildfireSuppression } from './world.js';
import { clamp, FLIGHT, MS_TO_KNOTS, normAngle, WORLD } from './config.js';

const { sin, cos, abs, max, min, floor, round, hypot, atan2, pow, PI } = Math, TAU = PI * 2, F = FLIGHT;
const alrt = (p, t, d = 2.4) => { p.alertText = t; p.alertTimer = d; };
const pushT = (tr, x, y, z, a) => { tr.push({ x, y, z, alpha: a }); if (tr.length > 26) tr.shift(); };

export function computeLiftCoefficient(pt, sp, fl = 0) { return clamp(0.85 + (pt + 0.06) * 2.4 + fl * F.flapLiftBonus, 0.15, 1.82); }

export function stepAmphibiousScoop(p, w, dt) {
 if (!p.onGround && p.agl <= F.scoopMaxAgl && p.agl >= 0 && p.speed >= F.scoopMinSpeed && p.speed <= F.scoopMaxSpeed && abs(p.roll) < 0.36 && getTerrainHeight(w, p.x, p.z) <= 0.4) {
  p.scooping = true; p.waterTank = min(100, p.waterTank + F.scoopFillRate * dt); p.speed = max(F.scoopMinSpeed, p.speed - 2 * dt);
  if (floor(w.time * 24) !== floor((w.time - dt) * 24)) {
   const cy = cos(p.yaw), sy = sin(p.yaw);
   for (const s of [-1, 1]) w.particles.push({ x: p.x + s * 3.4 * cy - 2 * sy, y: 0.9, z: p.z - s * 3.4 * sy - 2 * cy, vx: s * 5.2 * cy - sy * 8, vy: 4.8, vz: -s * 5.2 * sy - cy * 8, size: 5.5, color: '#eafcff', age: 0, life: 0.65, gravity: -3.2 });
  }
  return true;
 }
 p.scooping = false; return false;
}

export function releaseWaterDrop(p, w) {
 if (p.waterTank <= 5 || p.onGround) return null;
 p.droppingWater = true; p.dropAnim = 1.4;
 const res = stepWildfireSuppression(w, 0.5, { x: p.x, z: p.z, radius: F.dropRadius, power: p.waterTank / 100 });
 for (let i = 0; i < 12; i += 1) w.particles.push({ x: p.x + (i - 6) * 0.9, y: p.y - 2 - (i % 4) * 2.4, z: p.z - i * 0.8, vx: p.vx * 0.3, vy: -18 - (i % 3) * 4, vz: p.vz * 0.3, size: 5, color: i % 2 ? '#8cecff' : '#eafcff', age: 0, life: 0.85, gravity: -14 });
 p.waterTank = 0; return { firesOut: res ? res.out : 0, dropped: true };
}

export function selectDivertRunway(p, w) {
 if (!w.altRunway || p.divertedToAlt || p.onGround) return false;
 p.divertedToAlt = true; w.diverted = true; alrt(p, `DIVERTED — ${w.altRunway.name} (ILS 111.3)`, 3.2); return true;
}

export function toggleFlaps(p) { p.flaps = p.flaps ? 0 : 1; alrt(p, p.flaps ? 'FLAPS 20° — APPROACH CONFIG' : 'FLAPS UP', 1.6); return p.flaps; }
export function damageModel(p, a) { p.health = max(0, p.health - a); p.damageFlash = 1; return a; }

export function createPlane(m) {
 const s = m.startPos;
 return { x: s.x, y: s.y, z: s.z, vx: sin(m.startYaw) * m.startSpeed, vy: 0, vz: cos(m.startYaw) * m.startSpeed, yaw: m.startYaw, pitch: -0.02, roll: 0, speed: m.startSpeed, throttle: m.startThrottle, airbrake: false, aileronInput: 0, elevatorInput: 0, propAngle: 0, fuel: m.startingFuel, fuelBurnRate: 0, health: 100, agl: s.y, groundHeight: 0, onGround: false, touchdownRecorded: false, landingMetrics: null, stalling: false, lowFuelWarn: false, terrainWarn: false, overSpeedWarn: false, crashed: false, crashCause: '', landedStopped: false, wingtipTrails: [[], []], damageFlash: 0, scrapeCooldown: 0, alertText: '', alertTimer: 0, flaps: 0, waterTank: m.goalType === 'fire' ? 100 : 0, scooping: false, droppingWater: false, dropAnim: 0, searchlightOn: m.goalType === 'rescue', divertedToAlt: false };
}

export function stepPlane(p, ctrl, w, dt) {
 const ev = { ringCaptured: null, touchdown: false, hardHit: false, crashed: false, landed: false, damageTaken: 0, divertedLanding: false };
 if (p.crashed) return ev;
 const px = p.x, py = p.y, pz = p.z, die = (why) => { p.crashed = true; p.crashCause = why; ev.crashed = true; return ev; };
 p.damageFlash = max(0, p.damageFlash - dt * 2.2); p.scrapeCooldown = max(0, p.scrapeCooldown - dt); p.alertTimer = max(0, p.alertTimer - dt);
 if (ctrl.throttleDelta) p.throttle = clamp(p.throttle + ctrl.throttleDelta * 0.58 * dt, 0, 1);
 p.airbrake = Boolean(ctrl.airbrake);
 if (p.fuel > 0 && !p.landedStopped) {
  p.fuelBurnRate = (F.fuelIdleBurn + F.fuelThrottleBurn * pow(p.throttle, 1.35)) * (p.onGround ? 0.35 : 1);
  p.fuel = max(0, p.fuel - p.fuelBurnRate * dt); if (!p.fuel) alrt(p, 'FUEL EXHAUSTED — ENGINE FLAMEOUT!', 4);
 } else p.fuelBurnRate = 0;
 stepAmphibiousScoop(p, w, dt);
 p.dropAnim = max(0, (p.dropAnim || 0) - dt); if (p.dropAnim <= 0) p.droppingWater = false;
 const auth = F.minControlAuthority + (1 - F.minControlAuthority) * clamp((p.speed - 14) / 42, 0, 1);
 const tA = clamp(ctrl.roll, -1, 1), tE = clamp(ctrl.pitch, -1, 1);
 p.aileronInput += (tA - p.aileronInput) * min(1, dt * 12); p.elevatorInput += (tE - p.elevatorInput) * min(1, dt * 12);
 if (p.onGround) {
  p.roll -= p.roll * min(1, dt * 8); p.pitch += (0.015 - p.pitch) * min(1, dt * 6); p.yaw = normAngle(p.yaw + p.aileronInput * 0.65 * dt);
  p.speed = max(0, p.speed + ((p.fuel > 0 ? p.throttle * F.maxThrust * 0.55 : 0) - ((p.airbrake ? 22 : 9.5) + (p.throttle < 0.12 ? 8.5 : 0)) - 0.008 * p.speed * p.speed) * dt);
  if (p.throttle > 0.78 && p.speed > 42 && p.elevatorInput > 0.45 && !p.touchdownRecorded) { p.onGround = false; p.pitch = 0.16; }
  p.vx = sin(p.yaw) * p.speed; p.vz = cos(p.yaw) * p.speed; p.vy = 0; p.x += p.vx * dt; p.z += p.vz * dt;
  const gh = getTerrainHeight(w, p.x, p.z); p.groundHeight = gh; p.y = gh + F.gearHeight; p.agl = 0;
  if (!(isOverRunway(getActiveRunway(w), p.x, p.z, 6) || isOverRunway(w.altRunway, p.x, p.z, 6)) && p.speed > 18) {
   if (gh <= 0.4) return die('OVERRAN RUNWAY INTO OPEN SEA');
   p.speed = max(0, p.speed - 28 * dt);
   if (p.scrapeCooldown <= 0) { damageModel(p, 12); p.scrapeCooldown = 0.65; ev.damageTaken += 12; alrt(p, 'OFF-RUNWAY EXCURSION', 1.8); if (p.health <= 0) return die('AIRFRAME LOST IN RUNWAY EXCURSION'); }
  }
  if (p.speed > 6 && floor(w.time * 14) !== floor((w.time - dt) * 14)) spawnSmokePuff(w, p.x, gh + 0.3, p.z, 2, '#d8e3ec');
  if (p.touchdownRecorded && p.speed <= 8.5) { p.speed = 0; p.landedStopped = true; ev.landed = true; ev.divertedLanding = Boolean(p.divertedToAlt); }
  return ev;
 }
 const tb = w.mission.gustStrength > 1.5 ? sin(w.time * 2.9 + p.z * 0.015) * 0.085 * (w.mission.gustStrength / 3.4) : 0;
 p.roll = clamp((abs(tA) > 0.03 ? p.roll + tA * F.rollRate * auth * dt : p.roll - p.roll * min(1, F.rollAutoLevel * dt)) + tb * dt, -F.maxRoll, F.maxRoll);
 p.pitch = abs(tE) > 0.03 ? clamp(p.pitch + tE * F.pitchRate * auth * dt, F.maxPitchDown, F.maxPitchUp) : p.pitch - p.pitch * min(1, F.pitchAutoLevel * dt);
 p.yaw = normAngle(p.yaw + sin(p.roll) * F.turnFactor * (48 / max(32, p.speed)) * dt);
 const cl = computeLiftCoefficient(p.pitch, p.speed, p.flaps), cd = 0.0038 + 0.0028 * cl * cl + sin(p.roll) ** 2 * F.dragInduced + (p.airbrake ? F.dragAirbrake : 0) + (p.flaps ? F.flapDrag : 0);
 p.speed = clamp(p.speed + ((p.fuel > 0 ? p.throttle * F.maxThrust : 0) - cd * p.speed * p.speed - F.gravity * sin(p.pitch)) * dt, F.minSpeed * 0.72, F.maxSpeed);
 const es = F.stallSpeed - p.flaps * 6; if (p.y > F.ceilingAlt) p.pitch -= 0.45 * dt;
 const lr = clamp((cl * p.speed * p.speed) / (1.25 * es * es), 0.28, 1); p.stalling = p.speed < es;
 if (p.stalling) { p.pitch = max(F.maxPitchDown, p.pitch - 0.34 * dt); p.roll = clamp(p.roll + sin(w.time * 23) * 0.16 * dt, -F.maxRoll, F.maxRoll); }
 const ge = p.agl < 14 ? (1 - p.agl / 14) * 0.45 : 0, cp = cos(p.pitch), sp = sin(p.pitch);
 p.vx = sin(p.yaw) * cp * p.speed + w.currentWindX * 0.72; p.vy = sp * p.speed - (1 - lr) * 11.5 * (1 - ge) - (1 - cos(p.roll)) * 3.1 + (p.airbrake && p.speed > 26 ? 1.4 : 0) + ge * 1.6; p.vz = cos(p.yaw) * cp * p.speed + w.currentWindZ * 0.72;
 p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
 if (hypot(p.x, p.z - 600) > WORLD.archipelagoRadius + 300) { p.yaw = normAngle(p.yaw + clamp(normAngle(atan2(-p.x, 600 - p.z) - p.yaw), -1, 1) * 1.1 * dt); alrt(p, 'ARCHIPELAGO BOUNDARY — TURNING BACK', 1.2); }
 const gh = getTerrainHeight(w, p.x, p.z); p.groundHeight = gh; p.agl = max(0, p.y - F.gearHeight - gh);
 const nr = w.rings.find((r) => !r.cleared);
 if (nr) { const h = sweptRing(px, py, pz, p.x, p.y, p.z, nr); if (h.captured) { nr.cleared = true; ev.ringCaptured = { ring: nr, offset: h.offset }; } }
 if (p.y - F.gearHeight <= gh) {
  const sn = max(0, -p.vy), ar = abs(p.roll), hA = isOverRunway(w.altRunway, p.x, p.z, 4), hP = isOverRunway(w.runway, p.x, p.z, 4);
  if (hP || hA) {
   if (hA && !p.divertedToAlt) { p.divertedToAlt = true; w.diverted = true; }
   const loc = getRunwayLocal(hA ? w.altRunway : w.runway, p.x, p.z);
   if (p.speed <= F.landingMaxSpeed && ar <= F.runwaySafeRoll && p.pitch > -0.24 && sn <= F.runwaySafeSink) {
    Object.assign(p, { onGround: true, y: gh + F.gearHeight, vy: 0, agl: 0, touchdownRecorded: true, landingMetrics: { speed: p.speed, lateralOffset: loc.lateral, sinkRate: sn } });
    ev.touchdown = true; ev.divertedLanding = Boolean(p.divertedToAlt); spawnSmokePuff(w, p.x, gh + 0.3, p.z, 8, '#eef5fa'); alrt(p, 'TOUCHDOWN! HOLD BRAKES TO STOP', 2.6);
   } else if (p.speed <= F.hardLandingMaxSpeed && ar <= 0.54 && sn <= 16.5) {
    const ov = max(0, p.speed - F.landingMaxSpeed), dm = damageModel(p, round(16 + ov * 1.15 + max(0, sn - 8) * 2.2));
    ev.damageTaken += dm; ev.hardHit = true; spawnSmokePuff(w, p.x, gh + 0.4, p.z, 10, '#ffd3a0');
    if (p.health <= 0) return die(ov > 6 ? `HARD LANDING TOO FAST (${round(p.speed * MS_TO_KNOTS)} KT)` : 'HEAVY SINK IMPACT ON RUNWAY');
    if (p.speed <= F.landingMaxSpeed + 9 && ar <= 0.38) { Object.assign(p, { onGround: true, y: gh + F.gearHeight, vy: 0, touchdownRecorded: true, landingMetrics: { speed: p.speed, lateralOffset: loc.lateral, sinkRate: sn } }); alrt(p, `HARD TOUCHDOWN (-${dm}% HULL)`, 2.5); }
    else { p.y = gh + F.gearHeight + 2.5; p.pitch = max(0.12, p.pitch); p.speed = max(F.stallSpeed + 6, p.speed * 0.84); alrt(p, `BOUNCED (-${dm}% HULL)`, 2.6); }
   } else { spawnSmokePuff(w, p.x, gh + 0.8, p.z, 14, '#ff8d5c'); return die(p.speed > F.hardLandingMaxSpeed ? `EXCESSIVE SPEED (${round(p.speed * MS_TO_KNOTS)} KT)` : ar > 0.54 ? 'WING STRIKE ON RUNWAY' : 'NOSE IMPACT ON RUNWAY'); }
  } else if (gh <= 0.4) { p.y = 0.8; spawnSmokePuff(w, p.x, 1, p.z, 14, '#c8f2ff'); return die(p.fuel <= 0 ? 'FUEL EXHAUSTED — DITCHED IN SEA' : 'DITCHED IN OPEN SEA'); }
  else if (sn < 6.5 && p.speed < 48 && p.health > 34 && p.scrapeCooldown <= 0) { const dm = damageModel(p, 32); p.scrapeCooldown = 0.8; p.y = gh + F.gearHeight + 4.2; p.pitch = max(0.18, p.pitch); p.speed = max(F.stallSpeed + 5, p.speed * 0.82); ev.damageTaken += dm; ev.hardHit = true; spawnSmokePuff(w, p.x, gh + 1, p.z, 10, '#d8c29d'); alrt(p, `TERRAIN SCRAPE (-${dm}% HULL)`, 2.6); }
  else { p.y = gh + 1; spawnSmokePuff(w, p.x, gh + 1.2, p.z, 14, '#ff9461'); return die('TERRAIN IMPACT ON ISLAND RIDGE'); }
 }
 p.propAngle = (p.propAngle + (p.fuel > 0 ? 18 + p.throttle * 44 : max(0, p.speed * 0.35)) * dt) % TAU;
 p.lowFuelWarn = p.fuel <= (w.mission.bingoFuel ?? 25); p.overSpeedWarn = p.speed * MS_TO_KNOTS > 170;
 p.terrainWarn = !p.onGround && p.agl < 22 && p.vy < -5 && !isOverRunway(getActiveRunway(w), p.x, p.z, 45);
 const ts = clamp((abs(p.roll) - 0.14) * 1.4 + (p.speed - 52) / 55, 0, 0.85), cy = cos(p.yaw), sy = sin(p.yaw), cr = cos(p.roll), sr = sin(p.roll);
 for (let i = 0; i < 2; i += 1) {
  if (!p.onGround && ts > 0.12) { const s = i ? 1 : -1, lx = s * 7.6 * cr; pushT(p.wingtipTrails[i], p.x + lx * cy - 1.2 * sy, p.y - s * 7.6 * sr + 0.9, p.z - lx * sy - 1.2 * cy, ts); }
  else if (p.wingtipTrails[i].length) p.wingtipTrails[i].shift();
 }
 return ev;
}

function sweptRing(x0, y0, z0, x1, y1, z1, r) {
 const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, t = clamp(((r.x - x0) * dx + (r.y - y0) * dy + (r.z - z0) * dz) / (dx * dx + dy * dy + dz * dz || 1), 0, 1);
 const d = hypot(x0 + dx * t - r.x, y0 + dy * t - r.y, z0 + dz * t - r.z);
 return { captured: d <= max(WORLD.ringCaptureRadius, r.radius + 5.5), offset: d };
}
