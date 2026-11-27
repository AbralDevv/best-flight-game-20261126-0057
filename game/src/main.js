import { computeMissionBreakdown, createMissionProgress, evaluateFuelDivert, fuelDecisionBingo, getMissionByIndex, gradeTouchdownFPM, MISSIONS, recordRingCapture } from './missions.js';
import { createPlane, releaseWaterDrop, selectDivertRunway, stepPlane, toggleFlaps } from './plane.js';
import { createWorld, getActiveRunway, spawnRingBurst, stepWorld } from './world.js';
import { createAirTraffic, stepAirTraffic, trafficCount } from './traffic.js';
import { computeILSDeviation } from './ils.js';
import { drawCockpitFrame } from './cockpit.js';
import { createCameraState, renderWorldScene, updateCamera } from './render.js';
import { renderHud } from './hud.js';
import { renderScreenOverlay } from './screens.js';
import { flightRecorderLog, recordFlightEvent } from './recorder.js';
import { MAX_FRAME_DT, SCREEN, STEP } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { computeAutopilotControls, parseShotParams, stageShotScene } from './shots.js';

const { max, min, round, hypot } = Math, cv = document.getElementById('game'), stEl = document.getElementById('status'), ctx = cv.getContext('2d'), au = createAudio();
let W = 1280, H = 720, dpr = 1, btns = [];
const S = { screen: SCREEN.TITLE, selectedMissionIndex: 0, missionIndex: 0, seed: 1, world: null, plane: null, cam: null, traffic: null, progress: null, breakdown: null, ils: null, campaignScore: 0, muted: false, invertPitch: false, cockpitView: false, shotMode: false };
const say = (t) => { if (stEl) stEl.textContent = t; };

export function stepSimulation(dt) {
 const { world: w, plane: p, cam, progress: pr } = S, m = w.mission;
 if (S.screen === SCREEN.TITLE) {
  stepWorld(w, dt); if (S.traffic) stepAirTraffic(S.traffic, w, dt); stepPlane(p, computeAutopilotControls(w, p, m), w, dt); p.fuel = m.startingFuel;
  if (p.crashed || p.onGround || (w.rings.length && w.rings.every((r) => r.cleared)) || w.time > 42) { loadM(S.selectedMissionIndex, SCREEN.TITLE, false); return; }
  updateCamera(cam, p, w, dt, false); au.updateFlightSound(p, w, false, dt); return;
 }
 if (S.screen !== SCREEN.PLAYING) { if (S.screen !== SCREEN.PAUSED) { stepWorld(w, dt * 0.45); updateCamera(cam, p, w, dt, false); } au.updateFlightSound(p, w, false, dt); return; }
 stepWorld(w, dt); if (S.traffic) stepAirTraffic(S.traffic, w, dt); const ev = stepPlane(p, inp.sampleControls(), w, dt);
 if (p.scooping && !p._sp) { au.playScoopSplash(); p._sp = true; } if (!p.scooping) p._sp = false;
 if (evaluateFuelDivert(m, p, w).atBingo && !p._bg) { p._bg = true; au.playDivertTone(); }
 if (w.lightning?.active && !w._th) { w._th = true; au.playThunderCrack(); } if (w.lightning && !w.lightning.active) w._th = false;
 if (w.rescueVessel && p.searchlightOn && !pr.vesselReached && hypot(p.x - w.rescueVessel.x, p.z - w.rescueVessel.z) < 210) { pr.vesselReached = true; p.alertText = 'DISTRESS TRAWLER SPOTTED — ILS 109.9'; p.alertTimer = 2.8; au.playRingChime(true); }
 pr.elapsed += dt; recordFlightEvent(pr.recorder, 'SAMPLE', p, pr.elapsed);
 const rw = getActiveRunway(w), fd = fuelDecisionBingo(p.fuel, m, hypot(p.x - rw.x, p.z - rw.z), Boolean(p.divertedToAlt));
 if (fd.atBingo) recordFlightEvent(pr.recorder, 'BINGO', fd.pill, pr.elapsed);
 S.ils = m.requireLanding ? computeILSDeviation(rw, p) : null;
 if (ev.ringCaptured) {
  const { ring, offset } = ev.ringCaptured, r = recordRingCapture(pr, offset, ring.radius, ring.id);
  spawnRingBurst(w, ring); cam.trauma = max(cam.trauma || 0, 0.14); au.playRingChime(r.isBullseye);
  p.alertText = r.isBullseye ? `BULLSEYE RING ${ring.id}! +${r.earned}` : `RING ${ring.id} CLEARED +${r.earned}`; p.alertTimer = 1.8;
  if (!m.requireLanding && pr.ringsCleared >= m.ringCount) { done(null); return; }
 }
 if (ev.touchdown) { cam.trauma = max(cam.trauma || 0, 0.45); au.playTouchdownChirp(); if (p.landingMetrics) recordFlightEvent(pr.recorder, 'TOUCHDOWN', gradeTouchdownFPM(p.landingMetrics.sinkRate), pr.elapsed); }
 if (ev.hardHit) { cam.trauma = max(cam.trauma || 0, 0.85); au.playImpactThud(false); }
 if (ev.crashed) { au.playImpactThud(true); S.screen = SCREEN.CRASHED; pr.failReason = p.crashCause; say(`Aircraft lost: ${p.crashCause}.`); }
 else if (ev.landed) { if (!m.requireLanding || p.divertedToAlt || pr.ringsCleared >= m.ringCount) done(p.landingMetrics); else { p.alertText = 'STILL NEED APPROACH RINGS (R TO RETRY)'; p.alertTimer = 4; } }
 else if (pr.elapsed >= m.timeLimit) { p.crashed = true; p.crashCause = 'MISSION TIME EXPIRED'; S.screen = SCREEN.CRASHED; }
 updateCamera(cam, p, w, dt, false); au.updateFlightSound(p, w, S.screen === SCREEN.PLAYING, dt);
}

export function triggerWaterDropOrLight() {
 if (S.shotMode || !S.plane || S.screen !== SCREEN.PLAYING) return;
 if (S.plane.waterTank > 5) {
  const r = releaseWaterDrop(S.plane, S.world); au.playWaterDrop(); S.progress.waterDropped = true;
  if (r?.firesOut > 0) { S.progress.firesOut = (S.progress.firesOut || 0) + r.firesOut; S.plane.alertText = `${r.firesOut} FIRE${r.firesOut > 1 ? 'S' : ''} EXTINGUISHED!`; S.plane.alertTimer = 2.4; }
 } else { S.plane.searchlightOn = !S.plane.searchlightOn; say(S.plane.searchlightOn ? 'Searchlight on.' : 'Searchlight off.'); }
}

export function triggerBingoDivert() {
 if (!S.shotMode && S.plane && S.screen === SCREEN.PLAYING && selectDivertRunway(S.plane, S.world)) { au.playDivertTone(); say(`Diverting to ${S.world.altRunway.name}`); }
}

function resize() { dpr = min(window.devicePixelRatio || 1, 2); W = max(320, window.innerWidth || 1280); H = max(240, window.innerHeight || 720); cv.width = round(W * dpr); cv.height = round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }

function loadM(idx, next = SCREEN.PLAYING, reset = false) {
 S.missionIndex = ((idx % MISSIONS.length) + MISSIONS.length) % MISSIONS.length; S.selectedMissionIndex = S.missionIndex; if (reset) S.campaignScore = 0;
 const m = getMissionByIndex(S.missionIndex), w = createWorld(m, S.seed), p = createPlane(m), cam = createCameraState(p);
 cam.cockpit = S.cockpitView; updateCamera(cam, p, w, STEP, true);
 Object.assign(S, { world: w, plane: p, traffic: createAirTraffic(w), progress: createMissionProgress(m), breakdown: null, ils: m.requireLanding ? computeILSDeviation(getActiveRunway(w), p) : null, cam, screen: next });
 say(`Mission ${m.number}: ${m.name}.`);
}

function done(lm) {
 const m = S.world.mission; S.breakdown = computeMissionBreakdown(m, S.progress, S.plane, lm, S.world);
 S.campaignScore += S.breakdown.totalScore; S.plane.alertTimer = 0; S.screen = SCREEN.COMPLETE; au.playMissionComplete();
 say(`Mission ${m.number} complete! Grade ${S.breakdown.grade}.`);
}

function render() {
 renderWorldScene(ctx, W, H, S.world, S.plane, S.cam, S.traffic);
 if (S.cockpitView && (S.screen === SCREEN.PLAYING || S.screen === SCREEN.PAUSED)) drawCockpitFrame(ctx, W, H, S.plane, S.world);
 renderHud(ctx, W, H, S); btns = renderScreenOverlay(ctx, W, H, S);
}

const goSel = () => { au.ensureStarted(); loadM(S.selectedMissionIndex, SCREEN.PLAYING, S.selectedMissionIndex === 0); };
const goNxt = () => { au.ensureStarted(); loadM(S.missionIndex >= MISSIONS.length - 1 ? 0 : S.missionIndex + 1, SCREEN.PLAYING, S.missionIndex >= MISSIONS.length - 1); };
const onP = () => { if (!S.shotMode) { if (S.screen === SCREEN.PLAYING) S.screen = SCREEN.PAUSED; else if (S.screen === SCREEN.PAUSED) S.screen = SCREEN.PLAYING; } };
const onR = () => { if (!S.shotMode) { au.ensureStarted(); if (S.screen === SCREEN.TITLE) goSel(); else loadM(S.missionIndex, SCREEN.PLAYING, false); } };

const inp = createInput(cv, {
 onStartOrNext: () => { if (S.shotMode) return; au.ensureStarted(); if (S.screen === SCREEN.TITLE) goSel(); else if (S.screen === SCREEN.COMPLETE || S.screen === SCREEN.LANDED) goNxt(); else if (S.screen === SCREEN.CRASHED) loadM(S.missionIndex, SCREEN.PLAYING, false); else if (S.screen === SCREEN.PAUSED) loadM(S.missionIndex, SCREEN.TITLE, false); },
 onPause: onP, onRestart: onR, onMute: () => { au.ensureStarted(); S.muted = au.toggleMute(); }, onInvertToggle: (v) => { S.invertPitch = v; },
 onSelectMission: (i) => { if (!S.shotMode && S.screen === SCREEN.TITLE) loadM(i, SCREEN.TITLE, false); },
 onToggleCockpit: () => { if (!S.shotMode && S.cam) { S.cockpitView = !S.cockpitView; S.cam.cockpit = S.cockpitView; } },
 onToggleFlaps: () => { if (!S.shotMode && S.plane && S.screen === SCREEN.PLAYING) toggleFlaps(S.plane); },
 onDropOrLight: triggerWaterDropOrLight, onDivert: triggerBingoDivert,
 onClick: (x, y) => {
  if (S.shotMode) return; au.ensureStarted();
  for (const b of btns) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
   if (b.id === 'start') goSel(); else if (b.id === 'resume') onP(); else if (b.id === 'restart') onR(); else if (b.id === 'next') goNxt();
   else if (b.id === 'menu') loadM(S.missionIndex, SCREEN.TITLE, false); else if (b.id.startsWith('mission-')) loadM(Number(b.id.slice(8)), SCREEN.TITLE, false);
   return;
  }
 },
});

window.__SKYLINE_STATE__ = () => {
 const p = S.plane, w = S.world;
 return { screen: S.screen, mission: w?.mission?.id, ringsCleared: S.progress?.ringsCleared ?? 0, speedKt: p ? round(p.speed * 1.943844) : 0, altFt: p ? round(p.y * 3.28084) : 0, fuel: p ? round(p.fuel) : 0, hull: p ? round(p.health) : 0, waterTank: p ? round(p.waterTank) : 0, flaps: p ? p.flaps : 0, searchlightOn: Boolean(p?.searchlightOn), diverted: Boolean(p?.divertedToAlt), firesLeft: w?.fires ? w.fires.filter((f) => !f.extinguished).length : 0, trafficCount: S.traffic ? trafficCount(S.traffic) : 0, cockpit: S.cockpitView, missions: MISSIONS.length, score: S.campaignScore + (S.progress?.ringScore ?? 0), ils: w?.mission?.requireLanding && p ? computeILSDeviation(getActiveRunway(w), p) : null, bingo: p && w ? fuelDecisionBingo(p.fuel, w.mission, 0, Boolean(p.divertedToAlt)) : null, recorder: flightRecorderLog(S.progress?.recorder) };
};

resize();
window.addEventListener('resize', () => { resize(); if (S.shotMode && S.world) render(); });
const sp = parseShotParams();
if (sp) {
 S.shotMode = true; S.seed = sp.seed; Object.assign(S, stageShotScene(sp.shot, sp.seed));
 if (!S.traffic) S.traffic = createAirTraffic(S.world);
 S.ils = S.world.mission.requireLanding ? computeILSDeviation(getActiveRunway(S.world), S.plane) : null; render();
} else {
 loadM(0, SCREEN.TITLE, true); let last = performance.now(), acc = 0;
 const frame = (now) => { acc += min(MAX_FRAME_DT, max(0, (now - last) / 1000)); last = now; while (acc >= STEP) { stepSimulation(STEP); acc -= STEP; } render(); requestAnimationFrame(frame); };
 requestAnimationFrame(frame);
}
