import { computeMissionBreakdown, createMissionProgress, fuelDecisionBingo, getMissionByIndex, gradeTouchdownFPM, recordRingCapture } from './missions.js';
import { createPlane, selectDivertRunway, stepPlane } from './plane.js';
import { createWorld, getActiveRunway, getRunwayLocal, spawnRingBurst, spawnSmokePuff, stepWorld } from './world.js';
import { createAirTraffic, stepAirTraffic } from './traffic.js';
import { recordFlightEvent } from './recorder.js';
import { createCameraState, updateCamera } from './render.js';
import { clamp, FLIGHT, normAngle, SCREEN, STEP } from './config.js';

const { sin, cos, hypot, max, min, abs, atan2, round } = Math;

export function stageShotScene(shot, seed) {
 const s = shot === 'start' ? 'cover' : shot === 'play' ? 'scoop' : shot;
 const mi = s === 'cover' ? 4 : s === 'cockpit' ? 6 : s === 'scoop' ? 3 : s === 'end' ? 4 : 0;
 const m = getMissionByIndex(mi), w = createWorld(m, seed), p = createPlane(m), pr = createMissionProgress(m), cam = createCameraState(p), tr = createAirTraffic(w);
 updateCamera(cam, p, w, STEP, true);
 const sim = (sec) => { for (let i = 0; i < round(sec / STEP); i += 1) { const ev = tick(w, p, cam, m, pr, tr); if (ev.crashed || ev.landed) break; } };
 const out = (sc, cs, ck = false, bd = null) => ({ screen: sc, selectedMissionIndex: mi, missionIndex: mi, world: w, plane: p, cam, traffic: tr, progress: pr, breakdown: bd, campaignScore: cs, cockpitView: ck });
 if (s === 'cover') {
  sim(14.5);
  const yaw = 0.07, sy = sin(yaw), cy = cos(yaw);
  Object.assign(p, { x: 150, y: 50, z: 482, yaw, pitch: -0.02, roll: 0.28, speed: 55.6, throttle: 0.72, vx: sy * 55.6, vz: cy * 55.6, vy: -1.4, fuel: 26, health: 82, waterTank: 65, droppingWater: true, dropAnim: 0.9, agl: 45, alertTimer: 0 });
  w.particles = []; w.fires[0].extinguished = false; w.fires[1].extinguished = false; w.fires[2].extinguished = true; pr.firesOut = 1;
  w.rings.forEach((r, i) => { r.cleared = i !== 2; }); pr.ringsCleared = 2; pr.ringScore = 820;
  if (w.rings[2]) Object.assign(w.rings[2], { x: p.x + sin(0.14) * 185, y: p.y + 13, z: p.z + cos(0.14) * 185, yaw: 0.14 });
  if (tr.planes[0]) Object.assign(tr.planes[0], { x: p.x + sin(-0.14) * 155, y: p.y + 24, z: p.z + cos(-0.14) * 155, yaw: 0.52, roll: 0.32, strobe: true });
  if (tr.planes[1]) Object.assign(tr.planes[1], { x: p.x + sin(0.32) * 235, y: p.y + 42, z: p.z + cos(0.32) * 235, yaw: -0.35, roll: -0.26, strobe: true });
  p.wingtipTrails = [[], []];
  for (let k = 0; k < 18; k += 1) { const d = k * 3.4; p.wingtipTrails[0].push({ x: p.x - 7.5 * cy - d * sy, y: p.y + 2.4 + k * 0.08, z: p.z + 7.5 * sy - d * cy, alpha: 0.75 }); p.wingtipTrails[1].push({ x: p.x + 7.5 * cy - d * sy, y: p.y - 1.8 + k * 0.08, z: p.z - 7.5 * sy - d * cy, alpha: 0.75 }); }
  Object.assign(cam, { distOverride: 20.6, heightOverride: 1.9, yawOffset: -0.45, panYaw: 0.38, pitchOverride: -0.025 }); updateCamera(cam, p, w, STEP, true);
  return out(SCREEN.PLAYING, 1450);
 }
 if (s === 'cockpit') {
  sim(18);
  const rw = w.runway, yaw = atan2(14, 405);
  Object.assign(p, { x: rw.x - 14, y: 35, z: rw.z - 405, yaw, pitch: -0.05, roll: -0.1, speed: 43.2, throttle: 0.44, vx: sin(yaw) * 43.2, vz: cos(yaw) * 43.2, vy: -1.6, flaps: 1, searchlightOn: true, fuel: 26, health: 78, waterTank: 0, agl: 33, alertTimer: 0 });
  w.rings.forEach((r) => { r.cleared = true; }); pr.ringsCleared = m.ringCount; pr.ringScore = 1180;
  if (w.rescueVessel) Object.assign(w.rescueVessel, { x: rw.x - 62, z: rw.z - 220 });
  w.lightning = { nextAt: 99, active: true, until: 99, x: rw.x + 102, z: rw.z + 110 };
  cam.cockpit = true; cam.pitchOverride = -0.09; updateCamera(cam, p, w, STEP, true);
  return out(SCREEN.PLAYING, 2840, true);
 }
 if (s === 'scoop') {
  sim(10);
  Object.assign(p, { x: 24, y: 4.6, z: 215, agl: 2.9, onGround: false, yaw: 0.14, pitch: 0.02, roll: -0.08, speed: 45.3, throttle: 0.64, vy: 0.1, waterTank: 72, scooping: true, fuel: 24, health: 92, alertTimer: 0 });
  p.vx = sin(p.yaw) * p.speed; p.vz = cos(p.yaw) * p.speed;
  w.rings.forEach((r, i) => { r.cleared = i < 1; }); pr.ringsCleared = 1; pr.ringScore = 420;
  if (w.rings[1]) Object.assign(w.rings[1], { x: 58, y: 26, z: 420, yaw: 0.12 });
  if (tr.planes[1]) Object.assign(tr.planes[1], { x: 84, y: 42, z: 365, yaw: -0.45, roll: -0.32, strobe: true });
  Object.assign(cam, { distOverride: 16.5, heightOverride: 2.6, yawOffset: 0.28, panYaw: -0.18, pitchOverride: -0.03 }); updateCamera(cam, p, w, STEP, true);
  return out(SCREEN.PLAYING, 1920);
 }
 sim(14);
 w.fires.forEach((f) => { f.extinguished = true; f.intensity = 0; }); pr.firesOut = w.fires.length; pr.waterDropped = true; selectDivertRunway(p, w);
 const alt = w.altRunway;
 for (const [x, z] of [[185, 545], [245, 650], [355, 710], [alt.thresholdPos.x - alt.sinH * 140, alt.thresholdPos.z - alt.cosH * 140], [alt.x, alt.z]]) recordFlightEvent(pr.recorder, 'SAMPLE', { x, y: 74, z, speed: 58, fuel: 19 }, pr.elapsed);
 Object.assign(p, { x: alt.x, z: alt.z, y: alt.y + FLIGHT.gearHeight, agl: 0, onGround: true, landedStopped: true, touchdownRecorded: true, yaw: alt.heading, pitch: 0.015, roll: 0, speed: 0, throttle: 0, flaps: 1, fuel: 19, health: 84, waterTank: 0, alertTimer: 0, landingMetrics: { speed: 38.6, lateralOffset: 1.1, sinkRate: 0.935 } });
 w.rings.forEach((r) => { r.cleared = true; }); pr.ringsCleared = m.ringCount; pr.ringScore = 1850;
 spawnSmokePuff(w, p.x - alt.sinH * 8, alt.y + 0.4, p.z - alt.cosH * 8, 8, '#dce8f2');
 const bd = computeMissionBreakdown(m, pr, p, p.landingMetrics, w);
 Object.assign(cam, { distOverride: 18.5, heightOverride: 3.4, yawOffset: 0.56, panYaw: -0.14, pitchOverride: 0.015 }); updateCamera(cam, p, w, STEP, true);
 return out(SCREEN.COMPLETE, 4250 + bd.totalScore, false, bd);
}

export function computeAutopilotControls(w, p, m) {
 const rw = getActiveRunway(w);
 if (p.onGround) { const l = getRunwayLocal(rw, p.x, p.z); return { roll: clamp(normAngle(rw.heading - p.yaw) * 2.5 - l.lateral * 0.04, -1, 1), pitch: 0, throttleDelta: -1, airbrake: true }; }
 const nr = w.rings.find((r) => !r.cleared); let tx, ty, tz, sp = 58, ap = false;
 if (nr && !p.divertedToAlt) { tx = nr.x; ty = nr.y; tz = nr.z; if (m.requireLanding && w.rings.filter((r) => !r.cleared).length === 1) sp = 47; }
 else {
  ap = true; const l = getRunwayLocal(rw, p.x, p.z), dT = -l.along - rw.length * 0.5 + 75, hL = rw.length * 0.5;
  const aim = rw.toWorld(0, clamp(dT > 45 ? min(-hL + 55, abs(l.lateral) > 22 ? l.along + 420 : -hL + 55) : l.along + 140, -hL + 35, hL - 40), 0);
  tx = aim.x; tz = aim.z; const d = max(15, hypot(tx - p.x, tz - p.z));
  if (l.along > -hL - 20 && abs(l.lateral) < rw.width * 0.55) { ty = rw.y + FLIGHT.gearHeight - 0.5; sp = 38; }
  else { ty = rw.y + max(4, d * 0.089); sp = d > 560 ? 52 : d > 240 ? 44 : 39; }
 }
 const dx = tx - p.x, dz = tz - p.z, hd = max(12, hypot(dx, dz)), yE = normAngle(atan2(dx - w.currentWindX * 0.85, dz - w.currentWindZ * 0.85) - p.yaw);
 const mb = ap ? 0.32 : 0.68, sE = sp - p.speed;
 return { roll: clamp((clamp(yE * 1.45, -mb, mb) - p.roll) * 2.8, -1, 1), pitch: clamp((clamp(atan2(ty - p.y, hd) * 1.35 + (ap && p.agl < 12 ? 0.052 : 0), -0.28, 0.26) - p.pitch) * 3.4, -1, 1), throttleDelta: sE > 2.5 ? 1 : sE < -2.5 ? -1 : 0, airbrake: sE < -6.5 || (ap && p.speed > 42) };
}

export function parseShotParams(search = window.location.search) {
 const ps = new URLSearchParams(search), sh = ps.get('shot'); if (!sh) return null;
 const r = Number(ps.get('seed')); return { shot: sh.toLowerCase(), seed: Number.isFinite(r) && r > 0 ? Math.floor(r) : 1 };
}

function tick(w, p, cam, m, pr, tr = null) {
 stepWorld(w, STEP); if (tr) stepAirTraffic(tr, w, STEP);
 const ev = stepPlane(p, computeAutopilotControls(w, p, m), w, STEP); pr.elapsed += STEP; recordFlightEvent(pr.recorder, 'SAMPLE', p, pr.elapsed);
 const fd = fuelDecisionBingo(p.fuel, m, hypot(p.x - getActiveRunway(w).x, p.z - getActiveRunway(w).z)); if (fd.atBingo) recordFlightEvent(pr.recorder, 'BINGO', fd.pill, pr.elapsed);
 if (ev.ringCaptured) { const { ring, offset } = ev.ringCaptured, r = recordRingCapture(pr, offset, ring.radius, ring.id); spawnRingBurst(w, ring); p.alertText = r.isBullseye ? `BULLSEYE RING ${ring.id}! +${r.earned}` : `RING ${ring.id} CLEARED +${r.earned}`; p.alertTimer = 1.6; }
 if (ev.touchdown && p.landingMetrics) recordFlightEvent(pr.recorder, 'TOUCHDOWN', gradeTouchdownFPM(p.landingMetrics.sinkRate), pr.elapsed);
 updateCamera(cam, p, w, STEP, false); return ev;
}
