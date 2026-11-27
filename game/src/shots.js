import { clamp, FLIGHT, normAngle, SCREEN, STEP } from './config.js';
import { computeMissionBreakdown, createMissionProgress, fuelDecisionBingo, getMissionByIndex, gradeTouchdownFPM, recordRingCapture } from './missions.js';
import { createPlane, stepPlane } from './plane.js';
import { recordFlightEvent } from './recorder.js';
import { createCameraState, updateCamera } from './render.js';
import { createWorld, getRunwayLocal, spawnRingBurst, stepWorld } from './world.js';

export function computeAutopilotControls(w, p, m) {
 if (p.onGround) {
  const loc = getRunwayLocal(w.runway, p.x, p.z);
  const steer = clamp(normAngle(w.runway.heading - p.yaw) * 2.5 - loc.lateral * 0.04, -1, 1);
  return { roll: steer, pitch: 0, throttleDelta: -1, airbrake: true };
 }
 const nr = w.rings.find((r) => !r.cleared);
 let tx, ty, tz, dSpd = 59, app = false;
 if (nr) {
  tx = nr.x; ty = nr.y; tz = nr.z;
  if (m.requireLanding && w.rings.filter((r) => !r.cleared).length === 1) dSpd = 48;
 } else {
  app = true;
  const rw = w.runway, loc = getRunwayLocal(rw, p.x, p.z);
  const dThr = -loc.along - rw.length * 0.5 + 75;
  const aimA = dThr > 45 ? Math.min(-rw.length * 0.5 + 55, Math.abs(loc.lateral) > 22 ? loc.along + 420 : -rw.length * 0.5 + 55) : loc.along + 140;
  const aim = rw.toWorld(0, clamp(aimA, -rw.length * 0.5 + 35, rw.length * 0.5 - 40), 0);
  tx = aim.x; tz = aim.z;
  const dist = Math.max(15, Math.hypot(tx - p.x, tz - p.z));
  if (loc.along > -rw.length * 0.5 - 20 && Math.abs(loc.lateral) < rw.width * 0.55) {
   ty = rw.y + FLIGHT.gearHeight - 0.5; dSpd = 38;
  } else {
   ty = rw.y + Math.max(4, dist * 0.089); dSpd = dist > 560 ? 52 : dist > 240 ? 45 : 40;
  }
 }
 const dx = tx - p.x, dz = tz - p.z, hd = Math.max(12, Math.hypot(dx, dz));
 const dYaw = Math.atan2(dx - w.currentWindX * 0.85, dz - w.currentWindZ * 0.85);
 const yErr = normAngle(dYaw - p.yaw), mBank = app ? 0.32 : 0.68;
 const roll = clamp((clamp(yErr * 1.45, -mBank, mBank) - p.roll) * 2.8, -1, 1);
 const flare = app && p.agl < 12 ? 0.052 : 0;
 const pitch = clamp((clamp(Math.atan2(ty - p.y, hd) * 1.35 + flare, -0.28, 0.26) - p.pitch) * 3.4, -1, 1);
 const sErr = dSpd - p.speed;
 return { roll, pitch, throttleDelta: sErr > 2.5 ? 1 : sErr < -2.5 ? -1 : 0, airbrake: sErr < -6.5 || (app && p.speed > 43) };
}

function stepAutopilotTick(w, p, cam, m, prog, ov = null) {
 stepWorld(w, STEP);
 const ev = stepPlane(p, ov || computeAutopilotControls(w, p, m), w, STEP);
 prog.elapsed += STEP;
 recordFlightEvent(prog.recorder, 'SAMPLE', p, prog.elapsed);
 const fd = fuelDecisionBingo(p.fuel, m, Math.hypot(p.x - w.runway.x, p.z - w.runway.z));
 if (fd.atBingo) recordFlightEvent(prog.recorder, 'BINGO', fd.pill, prog.elapsed);
 if (ev.ringCaptured) {
  const { ring, offset } = ev.ringCaptured;
  const res = recordRingCapture(prog, offset, ring.radius, ring.id);
  spawnRingBurst(w, ring);
  p.alertText = res.isBullseye ? `BULLSEYE RING ${ring.id}! +${res.earned}` : `RING ${ring.id} CLEARED +${res.earned}`;
  p.alertTimer = 1.6;
 }
 if (ev.touchdown && p.landingMetrics) recordFlightEvent(prog.recorder, 'TOUCHDOWN', gradeTouchdownFPM(p.landingMetrics.sinkRate), prog.elapsed);
 updateCamera(cam, p, w, STEP, false);
 return ev;
}

export function parseShotParams(search = window.location.search) {
 const ps = new URLSearchParams(search), shot = ps.get('shot');
 if (!shot) return null;
 const raw = Number(ps.get('seed'));
 return { shot: shot.toLowerCase(), seed: Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 1 };
}

export function stageShotScene(shot, seed) {
 const mi = shot === 'play' && seed === 2 ? 2 : shot === 'end' ? 1 : 0;
 const m = getMissionByIndex(mi), w = createWorld(m, seed), p = createPlane(m), prog = createMissionProgress(m), cam = createCameraState(p);
 updateCamera(cam, p, w, STEP, true);
 if (shot === 'start') {
  for (let i = 0; i < Math.round(2.4 / STEP); i += 1) stepAutopilotTick(w, p, cam, m, prog);
  cam.distOverride = 16.2; cam.heightOverride = 4.3; cam.yawOffset = -0.22; cam.panYaw = -0.17; cam.pitchOverride = -0.075;
  updateCamera(cam, p, w, STEP, true);
  return { screen: SCREEN.TITLE, selectedMissionIndex: 0, missionIndex: 0, world: w, plane: p, cam, progress: prog, breakdown: null, campaignScore: 0, cockpitView: false };
 }
 if (shot === 'play' && seed === 2) {
  for (let i = 0; i < Math.round(45 / STEP); i += 1) {
   const ev = stepAutopilotTick(w, p, cam, m, prog);
   if (ev.crashed || ev.landed) break;
   const nr = w.rings.find((r) => !r.cleared);
   if (prog.ringsCleared >= 4 && nr) {
    const d = Math.hypot(nr.x - p.x, nr.z - p.z), ye = Math.abs(normAngle(Math.atan2(nr.x - p.x, nr.z - p.z) - p.yaw));
    if (d >= 95 && d <= 122 && ye < 0.1) break;
   }
  }
  p.alertTimer = 0; cam.cockpit = true; cam.pitchOverride = -0.175;
  updateCamera(cam, p, w, STEP, true);
  return { screen: SCREEN.PLAYING, selectedMissionIndex: mi, missionIndex: mi, world: w, plane: p, cam, progress: prog, breakdown: null, campaignScore: 2850, cockpitView: true };
 }
 if (shot === 'play') {
  let pt = 0;
  for (let i = 0; i < Math.round(25 / STEP); i += 1) {
   let ov = null;
   const nr = w.rings.find((r) => !r.cleared);
   if (prog.ringsCleared === 1 && nr) {
    pt += 1;
    ov = pt <= 16 ? { roll: -0.45, pitch: -0.02, throttleDelta: 1, airbrake: false } : { ...computeAutopilotControls(w, p, m), roll: clamp((0.46 - p.roll) * 3.8, -1, 1) };
   }
   const ev = stepAutopilotTick(w, p, cam, m, prog, ov);
   if (ev.crashed) break;
   if (prog.ringsCleared === 1 && pt > 36 && nr) {
    const d = Math.hypot(nr.x - p.x, nr.z - p.z), ye = Math.abs(normAngle(Math.atan2(nr.x - p.x, nr.z - p.z) - p.yaw));
    if (p.roll >= 0.4 && d > 190 && d < 270 && ye < 0.16 && p.wingtipTrails[0].length >= 16) break;
   }
  }
  cam.distOverride = 20.5; cam.panYaw = -0.08; updateCamera(cam, p, w, STEP, true);
  return { screen: SCREEN.PLAYING, selectedMissionIndex: mi, missionIndex: mi, world: w, plane: p, cam, progress: prog, breakdown: null, campaignScore: 0, cockpitView: false };
 }
 let landed = false;
 for (let i = 0; i < Math.round(65 / STEP); i += 1) {
  const ev = stepAutopilotTick(w, p, cam, m, prog);
  if (ev.crashed) break;
  if (ev.landed) { landed = true; updateCamera(cam, p, w, STEP, true); p.alertTimer = 0; break; }
 }
 const bd = computeMissionBreakdown(m, prog, p, p.landingMetrics || { speed: 38, lateralOffset: 1.4, sinkRate: 2.2 });
 return { screen: landed || !p.crashed ? SCREEN.COMPLETE : SCREEN.CRASHED, selectedMissionIndex: mi, missionIndex: mi, world: w, plane: p, cam, progress: prog, breakdown: bd, campaignScore: 2460 + bd.totalScore, cockpitView: false };
}
