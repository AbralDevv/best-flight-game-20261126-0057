import { clamp, FLIGHT, MS_TO_KNOTS, normAngle, WORLD } from './config.js';
import { getRunwayLocal, getTerrainHeight, isOverRunway, spawnSmokePuff } from './world.js';

export function createPlane(m) {
 const st = m.startPos;
 return {
  x: st.x, y: st.y, z: st.z, vx: Math.sin(m.startYaw) * m.startSpeed, vy: 0, vz: Math.cos(m.startYaw) * m.startSpeed,
  yaw: m.startYaw, pitch: -0.02, roll: 0, speed: m.startSpeed, throttle: m.startThrottle, airbrake: false,
  aileronInput: 0, elevatorInput: 0, propAngle: 0, fuel: m.startingFuel, fuelBurnRate: 0, health: 100,
  agl: st.y, groundHeight: 0, onGround: false, touchdownRecorded: false, landingMetrics: null,
  stalling: false, lowFuelWarn: false, terrainWarn: false, overSpeedWarn: false, crashed: false, crashCause: '',
  landedStopped: false, wingtipTrails: [[], []], damageFlash: 0, scrapeCooldown: 0, alertText: '', alertTimer: 0,
 };
}

function setAlert(p, text, dur = 2.4) { p.alertText = text; p.alertTimer = dur; }

export function computeLiftCoefficient(pitch, speed) {
 return clamp(0.85 + (pitch + 0.06) * 2.4, 0.15, 1.55);
}

export function damageModel(p, amt) {
 p.health = Math.max(0, p.health - amt);
 p.damageFlash = 1.0;
 return amt;
}

function recordTrailPoint(tr, x, y, z, a) { tr.push({ x, y, z, alpha: a }); if (tr.length > 26) tr.shift(); }

export function stepPlane(p, ctrl, w, dt) {
 const ev = { ringCaptured: null, touchdown: false, hardHit: false, crashed: false, landed: false, damageTaken: 0 };
 if (p.crashed) return ev;
 const px = p.x, py = p.y, pz = p.z;
 p.damageFlash = Math.max(0, p.damageFlash - dt * 2.2);
 p.scrapeCooldown = Math.max(0, p.scrapeCooldown - dt);
 if (p.alertTimer > 0) p.alertTimer = Math.max(0, p.alertTimer - dt);
 if (ctrl.throttleDelta !== 0) p.throttle = clamp(p.throttle + ctrl.throttleDelta * 0.58 * dt, 0, 1);
 p.airbrake = Boolean(ctrl.airbrake);
 if (p.fuel > 0 && !p.landedStopped) {
  const b = (FLIGHT.fuelIdleBurn + FLIGHT.fuelThrottleBurn * Math.pow(p.throttle, 1.35)) * (p.onGround ? 0.35 : 1);
  p.fuelBurnRate = b; p.fuel = Math.max(0, p.fuel - b * dt);
  if (p.fuel === 0) setAlert(p, 'FUEL EXHAUSTED — ENGINE FLAMEOUT!', 4.0);
 } else p.fuelBurnRate = 0;

 const auth = FLIGHT.minControlAuthority + (1 - FLIGHT.minControlAuthority) * clamp((p.speed - 14) / 42, 0, 1);
 const tAil = clamp(ctrl.roll, -1, 1), tElv = clamp(ctrl.pitch, -1, 1);
 p.aileronInput += (tAil - p.aileronInput) * Math.min(1, dt * 12);
 p.elevatorInput += (tElv - p.elevatorInput) * Math.min(1, dt * 12);

 if (p.onGround) {
  p.roll += -p.roll * Math.min(1, dt * 8);
  p.pitch += (0.015 - p.pitch) * Math.min(1, dt * 6);
  p.yaw = normAngle(p.yaw + p.aileronInput * 0.65 * dt);
  const thr = p.fuel > 0 ? p.throttle * FLIGHT.maxThrust * 0.55 : 0;
  const brk = (p.airbrake ? 22 : 9.5) + (p.throttle < 0.12 ? 8.5 : 0);
  p.speed = Math.max(0, p.speed + (thr - brk - 0.008 * p.speed * p.speed) * dt);
  if (p.throttle > 0.78 && p.speed > 42 && p.elevatorInput > 0.45 && !p.touchdownRecorded) { p.onGround = false; p.pitch = 0.16; }
  p.vx = Math.sin(p.yaw) * p.speed; p.vz = Math.cos(p.yaw) * p.speed; p.vy = 0;
  p.x += p.vx * dt; p.z += p.vz * dt;
  const gh = getTerrainHeight(w, p.x, p.z);
  p.groundHeight = gh; p.y = gh + FLIGHT.gearHeight; p.agl = 0;
  if (!isOverRunway(w.runway, p.x, p.z, 5) && p.speed > 18) {
   if (gh <= 0.4) { p.crashed = true; p.crashCause = 'OVERRAN RUNWAY INTO OPEN SEA'; ev.crashed = true; return ev; }
   p.speed = Math.max(0, p.speed - 28 * dt);
   if (p.scrapeCooldown <= 0) {
    p.health = Math.max(0, p.health - 12); p.damageFlash = 0.85; p.scrapeCooldown = 0.65; ev.damageTaken += 12;
    setAlert(p, 'OFF-RUNWAY EXCURSION — ROUGH GROUND', 1.8);
    if (p.health <= 0) { p.crashed = true; p.crashCause = 'AIRFRAME LOST IN RUNWAY EXCURSION'; ev.crashed = true; return ev; }
   }
  }
  if (p.speed > 6 && Math.floor(w.time * 14) !== Math.floor((w.time - dt) * 14)) spawnSmokePuff(w, p.x, gh + 0.3, p.z, 2, '#d8e3ec');
  if (p.touchdownRecorded && p.speed <= 8.5) { p.speed = 0; p.landedStopped = true; ev.landed = true; }
 } else {
  const turb = w.mission.gustStrength > 1.5 ? Math.sin(w.time * 2.9 + p.z * 0.015) * 0.085 * (w.mission.gustStrength / 3.4) : 0;
  p.roll = Math.abs(tAil) > 0.03 ? clamp(p.roll + tAil * FLIGHT.rollRate * auth * dt, -FLIGHT.maxRoll, FLIGHT.maxRoll) : p.roll - p.roll * Math.min(1, FLIGHT.rollAutoLevel * dt);
  p.roll = clamp(p.roll + turb * dt, -FLIGHT.maxRoll, FLIGHT.maxRoll);
  p.pitch = Math.abs(tElv) > 0.03 ? clamp(p.pitch + tElv * FLIGHT.pitchRate * auth * dt, FLIGHT.maxPitchDown, FLIGHT.maxPitchUp) : p.pitch - p.pitch * Math.min(1, FLIGHT.pitchAutoLevel * dt);
  p.yaw = normAngle(p.yaw + Math.sin(p.roll) * FLIGHT.turnFactor * (48 / Math.max(32, p.speed)) * dt);
  const thr = p.fuel > 0 ? p.throttle * FLIGHT.maxThrust : 0;
  const cl = computeLiftCoefficient(p.pitch, p.speed);
  const cd = 0.0038 + 0.0028 * cl * cl + Math.sin(p.roll) ** 2 * FLIGHT.dragInduced + (p.airbrake ? FLIGHT.dragAirbrake : 0);
  p.speed = clamp(p.speed + (thr - cd * p.speed * p.speed - FLIGHT.gravity * Math.sin(p.pitch)) * dt, FLIGHT.minSpeed * 0.72, FLIGHT.maxSpeed);
  if (p.y > FLIGHT.ceilingAlt) p.pitch -= 0.45 * dt;
  const lr = clamp((cl * p.speed * p.speed) / (1.25 * FLIGHT.stallSpeed * FLIGHT.stallSpeed), 0.28, 1.0);
  p.stalling = p.speed < FLIGHT.stallSpeed;
  if (p.stalling) {
   p.pitch = Math.max(FLIGHT.maxPitchDown, p.pitch - 0.34 * dt);
   p.roll = clamp(p.roll + Math.sin(w.time * 23) * 0.16 * dt, -FLIGHT.maxRoll, FLIGHT.maxRoll);
  }
  const ge = p.agl < 14 ? (1 - p.agl / 14) * 0.45 : 0;
  const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
  p.vx = Math.sin(p.yaw) * cp * p.speed + w.currentWindX * 0.72;
  p.vy = sp * p.speed - (1 - lr) * 11.5 * (1 - ge) - (1 - Math.cos(p.roll)) * 3.1 + (p.airbrake && p.speed > 26 ? 1.4 : 0) + ge * 1.6;
  p.vz = Math.cos(p.yaw) * cp * p.speed + w.currentWindZ * 0.72;
  p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
  if (Math.hypot(p.x, p.z - 600) > WORLD.archipelagoRadius + 300) {
   p.yaw = normAngle(p.yaw + clamp(normAngle(Math.atan2(-p.x, 600 - p.z) - p.yaw), -1, 1) * 1.1 * dt);
   setAlert(p, 'ARCHIPELAGO BOUNDARY — TURNING BACK', 1.2);
  }
  const gh = getTerrainHeight(w, p.x, p.z);
  p.groundHeight = gh; p.agl = Math.max(0, p.y - FLIGHT.gearHeight - gh);
  const nr = w.rings.find((r) => !r.cleared);
  if (nr) {
   const h = checkSweptRingHit(px, py, pz, p.x, p.y, p.z, nr);
   if (h.captured) { nr.cleared = true; ev.ringCaptured = { ring: nr, offset: h.offset }; }
  }
  if (p.y - FLIGHT.gearHeight <= gh) {
   const sink = Math.max(0, -p.vy), ar = Math.abs(p.roll);
   if (isOverRunway(w.runway, p.x, p.z, 3)) {
    const loc = getRunwayLocal(w.runway, p.x, p.z);
    if (p.speed <= FLIGHT.landingMaxSpeed && ar <= FLIGHT.runwaySafeRoll && p.pitch > -0.24 && sink <= FLIGHT.runwaySafeSink) {
     p.onGround = true; p.y = gh + FLIGHT.gearHeight; p.vy = 0; p.agl = 0; p.touchdownRecorded = true;
     p.landingMetrics = { speed: p.speed, lateralOffset: loc.lateral, sinkRate: sink };
     ev.touchdown = true; spawnSmokePuff(w, p.x, gh + 0.3, p.z, 8, '#eef5fa'); setAlert(p, 'TOUCHDOWN! HOLD BRAKES TO STOP', 2.6);
    } else if (p.speed <= FLIGHT.hardLandingMaxSpeed && ar <= 0.54 && sink <= 16.5) {
     const over = Math.max(0, p.speed - FLIGHT.landingMaxSpeed);
     const dmg = damageModel(p, Math.round(16 + over * 1.15 + Math.max(0, sink - 8) * 2.2));
     ev.damageTaken += dmg; ev.hardHit = true; spawnSmokePuff(w, p.x, gh + 0.4, p.z, 10, '#ffd3a0');
     if (p.health <= 0) {
      p.crashed = true; p.crashCause = over > 6 ? `HARD LANDING TOO FAST (${Math.round(p.speed * MS_TO_KNOTS)} KT)` : 'HEAVY SINK IMPACT ON RUNWAY';
      ev.crashed = true; return ev;
     }
     if (p.speed <= FLIGHT.landingMaxSpeed + 9 && ar <= 0.38) {
      p.onGround = true; p.y = gh + FLIGHT.gearHeight; p.vy = 0; p.touchdownRecorded = true;
      p.landingMetrics = { speed: p.speed, lateralOffset: loc.lateral, sinkRate: sink };
      setAlert(p, `HARD TOUCHDOWN (-${dmg}% HULL) — BRAKING`, 2.5);
     } else {
      p.y = gh + FLIGHT.gearHeight + 2.5; p.pitch = Math.max(0.12, p.pitch); p.speed = Math.max(FLIGHT.stallSpeed + 6, p.speed * 0.84);
      setAlert(p, `TOO FAST (${Math.round(p.speed * MS_TO_KNOTS)} KT) — BOUNCED (-${dmg}% HULL)`, 2.6);
     }
    } else {
     p.crashed = true;
     p.crashCause = p.speed > FLIGHT.hardLandingMaxSpeed ? `EXCESSIVE LANDING SPEED (${Math.round(p.speed * MS_TO_KNOTS)} KT > 92 KT LIMIT)` : ar > 0.54 ? 'WING STRIKE ON RUNWAY APPROACH' : 'NOSE-FIRST IMPACT ON RUNWAY';
     ev.crashed = true; spawnSmokePuff(w, p.x, gh + 0.8, p.z, 14, '#ff8d5c'); return ev;
    }
   } else if (gh <= 0.4) {
    p.y = 0.8; p.crashed = true; p.crashCause = p.fuel <= 0 ? 'FUEL EXHAUSTED — DITCHED IN OPEN SEA' : 'DITCHED IN OPEN SEA';
    ev.crashed = true; spawnSmokePuff(w, p.x, 1.0, p.z, 14, '#c8f2ff'); return ev;
   } else if (sink < 6.5 && p.speed < 48 && p.health > 34 && p.scrapeCooldown <= 0) {
    const dmg = damageModel(p, 32); p.scrapeCooldown = 0.8; p.y = gh + FLIGHT.gearHeight + 4.2;
    p.pitch = Math.max(0.18, p.pitch); p.speed = Math.max(FLIGHT.stallSpeed + 5, p.speed * 0.82);
    ev.damageTaken += dmg; ev.hardHit = true; spawnSmokePuff(w, p.x, gh + 1, p.z, 10, '#d8c29d');
    setAlert(p, `OFF-RUNWAY TERRAIN SCRAPE (-${dmg}% HULL) — PULL UP!`, 2.6);
   } else {
    p.y = gh + 1.0; p.crashed = true; p.crashCause = 'TERRAIN IMPACT ON ISLAND RIDGE';
    ev.crashed = true; spawnSmokePuff(w, p.x, gh + 1.2, p.z, 14, '#ff9461'); return ev;
   }
  }
 }
 const rpm = p.fuel > 0 ? 18 + p.throttle * 44 : Math.max(0, p.speed * 0.35);
 p.propAngle = (p.propAngle + rpm * dt) % (Math.PI * 2);
 p.lowFuelWarn = p.fuel <= (w.mission.bingoFuel ?? 25);
 p.overSpeedWarn = p.speed * MS_TO_KNOTS > 170;
 p.terrainWarn = !p.onGround && p.agl < 22 && p.vy < -5 && !isOverRunway(w.runway, p.x, p.z, 45);
 const ts = clamp((Math.abs(p.roll) - 0.14) * 1.4 + (p.speed - 52) / 55, 0, 0.85);
 const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw), cr = Math.cos(p.roll), sr = Math.sin(p.roll);
 if (!p.onGround && ts > 0.12) {
  for (let i = 0; i < 2; i += 1) {
   const s = i === 0 ? -1 : 1, lx = s * 7.4 * cr, ly = -s * 7.4 * sr + 0.9;
   recordTrailPoint(p.wingtipTrails[i], p.x + lx * cy - 1.2 * sy, p.y + ly, p.z - lx * sy - 1.2 * cy, ts);
  }
 } else {
  for (let i = 0; i < 2; i += 1) if (p.wingtipTrails[i].length > 0) p.wingtipTrails[i].shift();
 }
 return ev;
}

function checkSweptRingHit(x0, y0, z0, x1, y1, z1, r) {
 const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l2 = dx * dx + dy * dy + dz * dz || 1;
 const t = clamp(((r.x - x0) * dx + (r.y - y0) * dy + (r.z - z0) * dz) / l2, 0, 1);
 const d = Math.hypot(x0 + dx * t - r.x, y0 + dy * t - r.y, z0 + dz * t - r.z);
 return { captured: d <= Math.max(WORLD.ringCaptureRadius, r.radius + 5.5), offset: d };
}
