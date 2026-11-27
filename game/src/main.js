import { createAudio } from './audio.js';
import { drawCockpitFrame } from './cockpit.js';
import { MAX_FRAME_DT, SCREEN, STEP } from './config.js';
import { renderHud, renderScreenOverlay } from './hud.js';
import { computeILSDeviation } from './ils.js';
import { createInput } from './input.js';
import { computeMissionBreakdown, createMissionProgress, fuelDecisionBingo, getMissionByIndex, gradeTouchdownFPM, MISSIONS, recordRingCapture } from './missions.js';
import { createPlane, stepPlane } from './plane.js';
import { flightRecorderLog, recordFlightEvent } from './recorder.js';
import { createCameraState, renderWorldScene, updateCamera } from './render.js';
import { computeAutopilotControls, parseShotParams, stageShotScene } from './shots.js';
import { createWorld, spawnRingBurst, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');
const audio = createAudio();
let width = 1280, height = 720, dpr = 1, activeButtons = [];

const state = {
 screen: SCREEN.TITLE, selectedMissionIndex: 0, missionIndex: 0, seed: 1,
 world: null, plane: null, cam: null, progress: null, breakdown: null, ils: null,
 campaignScore: 0, muted: false, invertPitch: false, cockpitView: false, shotMode: false,
};

function announce(t) { if (statusEl) statusEl.textContent = t; }

function resizeCanvas() {
 dpr = Math.min(window.devicePixelRatio || 1, 2);
 width = Math.max(320, window.innerWidth || 1280);
 height = Math.max(240, window.innerHeight || 720);
 canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
 ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function loadMission(idx, next = SCREEN.PLAYING, reset = false) {
 state.missionIndex = ((idx % MISSIONS.length) + MISSIONS.length) % MISSIONS.length;
 state.selectedMissionIndex = state.missionIndex;
 if (reset) state.campaignScore = 0;
 const m = getMissionByIndex(state.missionIndex);
 state.world = createWorld(m, state.seed);
 state.plane = createPlane(m);
 state.progress = createMissionProgress(m);
 state.breakdown = null;
 state.ils = m.requireLanding ? computeILSDeviation(state.world.runway, state.plane) : null;
 state.cam = createCameraState(state.plane);
 state.cam.cockpit = state.cockpitView;
 updateCamera(state.cam, state.plane, state.world, STEP, true);
 state.screen = next;
 announce(next === SCREEN.PLAYING ? `Mission ${m.number}: ${m.name}. ${m.brief}` : `Skyline Courier title screen. Mission ${m.number} selected: ${m.name}. Press Enter to take off.`);
}

function startSelectedMission() { audio.ensureStarted(); loadMission(state.selectedMissionIndex, SCREEN.PLAYING, state.selectedMissionIndex === 0); }

function advanceAfterComplete() {
 audio.ensureStarted();
 loadMission(state.missionIndex >= MISSIONS.length - 1 ? 0 : state.missionIndex + 1, SCREEN.PLAYING, state.missionIndex >= MISSIONS.length - 1);
}

function handleStartOrNext() {
 if (state.shotMode) return;
 audio.ensureStarted();
 if (state.screen === SCREEN.TITLE) startSelectedMission();
 else if (state.screen === SCREEN.COMPLETE || state.screen === SCREEN.LANDED) advanceAfterComplete();
 else if (state.screen === SCREEN.CRASHED) loadMission(state.missionIndex, SCREEN.PLAYING, false);
 else if (state.screen === SCREEN.PAUSED) loadMission(state.missionIndex, SCREEN.TITLE, false);
}

function handlePause() {
 if (state.shotMode) return;
 if (state.screen === SCREEN.PLAYING) { state.screen = SCREEN.PAUSED; announce('Flight paused. Press P to resume.'); }
 else if (state.screen === SCREEN.PAUSED) { state.screen = SCREEN.PLAYING; announce('Flight resumed.'); }
}

function handleRestart() {
 if (state.shotMode) return;
 audio.ensureStarted();
 if (state.screen === SCREEN.TITLE) startSelectedMission();
 else loadMission(state.missionIndex, SCREEN.PLAYING, false);
}

function handleMute() { audio.ensureStarted(); state.muted = audio.toggleMute(); announce(state.muted ? 'Audio muted.' : 'Audio enabled.'); }

function handleToggleCockpit() {
 if (state.shotMode || !state.cam) return;
 state.cockpitView = !state.cockpitView; state.cam.cockpit = state.cockpitView;
 announce(state.cockpitView ? 'Cockpit view. Press C for chase view.' : 'Chase view. Press C for cockpit view.');
}

function handleSelectMission(i) { if (!state.shotMode && state.screen === SCREEN.TITLE) loadMission(i, SCREEN.TITLE, false); }

function handleCanvasClick(x, y) {
 if (state.shotMode) return;
 audio.ensureStarted();
 for (let i = 0; i < activeButtons.length; i += 1) {
  const b = activeButtons[i];
  if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
   if (b.id === 'start') startSelectedMission();
   else if (b.id === 'resume') handlePause();
   else if (b.id === 'restart') handleRestart();
   else if (b.id === 'next') advanceAfterComplete();
   else if (b.id === 'menu') loadMission(state.missionIndex, SCREEN.TITLE, false);
   else if (b.id.startsWith('mission-')) { const idx = Number(b.id.slice(8)); if (Number.isInteger(idx)) handleSelectMission(idx); }
   return;
  }
 }
}

const input = createInput(canvas, {
 onStartOrNext: handleStartOrNext, onPause: handlePause, onRestart: handleRestart, onMute: handleMute,
 onInvertToggle: (inv) => { state.invertPitch = inv; }, onSelectMission: handleSelectMission,
 onToggleCockpit: handleToggleCockpit, onClick: handleCanvasClick,
});

function stepSimulation(dt) {
 const { world: w, plane: p, cam, progress: prog } = state, m = w.mission;
 if (state.screen === SCREEN.TITLE) {
  stepWorld(w, dt);
  stepPlane(p, computeAutopilotControls(w, p, m), w, dt);
  p.fuel = m.startingFuel;
  const allCleared = w.rings.length > 0 && w.rings.every((r) => r.cleared);
  if (p.crashed || p.onGround || allCleared || w.time > 42) { loadMission(state.selectedMissionIndex, SCREEN.TITLE, false); return; }
  updateCamera(cam, p, w, dt, false); audio.updateFlightSound(p, w, false, dt); return;
 }
 if (state.screen !== SCREEN.PLAYING) {
  if (state.screen !== SCREEN.PAUSED) { stepWorld(w, dt * 0.45); updateCamera(cam, p, w, dt, false); }
  audio.updateFlightSound(p, w, false, dt); return;
 }
 stepWorld(w, dt);
 const ev = stepPlane(p, input.sampleControls(), w, dt);
 prog.elapsed += dt;
 recordFlightEvent(prog.recorder, 'SAMPLE', p, prog.elapsed);
 const distRw = Math.hypot(p.x - w.runway.x, p.z - w.runway.z);
 const fd = fuelDecisionBingo(p.fuel, m, distRw);
 if (fd.atBingo) recordFlightEvent(prog.recorder, 'BINGO', fd.pill, prog.elapsed);
 state.ils = m.requireLanding ? computeILSDeviation(w.runway, p) : null;

 if (ev.ringCaptured) {
  const { ring, offset } = ev.ringCaptured, res = recordRingCapture(prog, offset, ring.radius, ring.id);
  spawnRingBurst(w, ring); cam.trauma = Math.max(cam.trauma || 0, 0.14); audio.playRingChime(res.isBullseye);
  p.alertText = res.isBullseye ? `BULLSEYE RING ${ring.id}! +${res.earned}` : `RING ${ring.id} CLEARED +${res.earned}`; p.alertTimer = 1.8;
  if (!m.requireLanding && prog.ringsCleared >= m.ringCount) { completeCurrentMission(null); return; }
 }
 if (ev.touchdown) {
  cam.trauma = Math.max(cam.trauma || 0, 0.45); audio.playTouchdownChirp();
  if (p.landingMetrics) recordFlightEvent(prog.recorder, 'TOUCHDOWN', gradeTouchdownFPM(p.landingMetrics.sinkRate), prog.elapsed);
 }
 if (ev.hardHit) { cam.trauma = Math.max(cam.trauma || 0, 0.85); audio.playImpactThud(false); }
 if (ev.crashed) {
  audio.playImpactThud(true); state.screen = SCREEN.CRASHED; prog.failReason = p.crashCause;
  announce(`Aircraft lost: ${p.crashCause}. Press R to retry.`);
 } else if (ev.landed) {
  if (!m.requireLanding || prog.ringsCleared >= m.ringCount) completeCurrentMission(p.landingMetrics);
  else { p.alertText = 'CLEARED TO TAXI — STILL NEED APPROACH RINGS (PRESS R TO RETRY)'; p.alertTimer = 4.0; }
 } else if (prog.elapsed >= m.timeLimit) {
  p.crashed = true; p.crashCause = 'MISSION TIME WINDOW EXPIRED'; state.screen = SCREEN.CRASHED;
  announce('Mission time expired. Press R to retry.');
 }
 updateCamera(cam, p, w, dt, false);
 audio.updateFlightSound(p, w, state.screen === SCREEN.PLAYING, dt);
}

function completeCurrentMission(lm) {
 const m = state.world.mission;
 state.breakdown = computeMissionBreakdown(m, state.progress, state.plane, lm);
 state.campaignScore += state.breakdown.totalScore;
 state.plane.alertTimer = 0; state.screen = SCREEN.COMPLETE; audio.playMissionComplete();
 announce(`Mission ${m.number} ${m.name} complete! Score ${state.breakdown.totalScore}, Grade ${state.breakdown.grade}. Press Enter for next mission.`);
}

function renderFrame() {
 renderWorldScene(ctx, width, height, state.world, state.plane, state.cam);
 if (state.cockpitView && (state.screen === SCREEN.PLAYING || state.screen === SCREEN.PAUSED)) drawCockpitFrame(ctx, width, height, state.plane, state.world);
 renderHud(ctx, width, height, state);
 activeButtons = renderScreenOverlay(ctx, width, height, state);
}

window.__SKYLINE_STATE__ = () => ({
 screen: state.screen, mission: state.world?.mission?.id, ringsCleared: state.progress?.ringsCleared ?? 0,
 speedKt: state.plane ? Math.round(state.plane.speed * 1.943844) : 0, altFt: state.plane ? Math.round(state.plane.y * 3.28084) : 0,
 fuel: state.plane ? Math.round(state.plane.fuel) : 0, cockpit: state.cockpitView, missions: MISSIONS.length,
 score: state.campaignScore + (state.progress?.ringScore ?? 0),
 ils: state.world?.mission?.requireLanding && state.plane ? computeILSDeviation(state.world.runway, state.plane) : null,
 bingo: state.plane && state.world ? fuelDecisionBingo(state.plane.fuel, state.world.mission) : null,
 recorder: flightRecorderLog(state.progress?.recorder),
});

resizeCanvas();
window.addEventListener('resize', () => { resizeCanvas(); if (state.shotMode && state.world) renderFrame(); });

const shotParams = parseShotParams();
if (shotParams) {
 state.shotMode = true; state.seed = shotParams.seed;
 Object.assign(state, stageShotScene(shotParams.shot, shotParams.seed));
 state.ils = state.world.mission.requireLanding ? computeILSDeviation(state.world.runway, state.plane) : null;
 renderFrame();
} else {
 loadMission(0, SCREEN.TITLE, true);
 let last = performance.now(), acc = 0;
 function frame(now) {
  acc += Math.min(MAX_FRAME_DT, Math.max(0, (now - last) / 1000)); last = now;
  while (acc >= STEP) { stepSimulation(STEP); acc -= STEP; }
  renderFrame(); requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);
}
