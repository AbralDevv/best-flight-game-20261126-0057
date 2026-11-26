
import { createAudio } from './audio.js';
import { drawCockpitFrame } from './cockpit.js';
import { MAX_FRAME_DT, SCREEN, STEP } from './config.js';
import { renderHud, renderScreenOverlay } from './hud.js';
import { createInput } from './input.js';
import {
  computeMissionBreakdown,
  createMissionProgress,
  getMissionByIndex,
  MISSIONS,
  recordRingCapture,
} from './missions.js';
import { createPlane, stepPlane } from './plane.js';
import { createCameraState, renderWorldScene, updateCamera } from './render.js';
import { computeAutopilotControls, parseShotParams, stageShotScene } from './shots.js';
import { createWorld, spawnRingBurst, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

const audio = createAudio();
let width = 1280;
let height = 720;
let dpr = 1;
let activeButtons = [];

const state = {
  screen: SCREEN.TITLE,
  selectedMissionIndex: 0,
  missionIndex: 0,
  seed: 1,
  world: null,
  plane: null,
  cam: null,
  progress: null,
  breakdown: null,
  campaignScore: 0,
  muted: false,
  invertPitch: false,
  cockpitView: false,
  shotMode: false,
};

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function resizeCanvas() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = Math.max(320, window.innerWidth || 1280);
  height = Math.max(240, window.innerHeight || 720);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function loadMission(missionIndex, nextScreen = SCREEN.PLAYING, resetCampaign = false) {
  state.missionIndex = ((missionIndex % MISSIONS.length) + MISSIONS.length) % MISSIONS.length;
  state.selectedMissionIndex = state.missionIndex;
  if (resetCampaign) state.campaignScore = 0;

  const mission = getMissionByIndex(state.missionIndex);
  state.world = createWorld(mission, state.seed);
  state.plane = createPlane(mission);
  state.progress = createMissionProgress(mission);
  state.breakdown = null;
  state.cam = createCameraState(state.plane);
  state.cam.cockpit = state.cockpitView;
  updateCamera(state.cam, state.plane, state.world, STEP, true);
  state.screen = nextScreen;

  if (nextScreen === SCREEN.PLAYING) {
    announce(`Mission ${mission.number}: ${mission.name}. ${mission.brief}`);
  } else {
    announce(`Skyline Courier title screen. Mission ${mission.number} selected: ${mission.name}. Press Enter to take off.`);
  }
}

function startSelectedMission() {
  audio.ensureStarted();
  const resetCampaign = state.selectedMissionIndex === 0;
  loadMission(state.selectedMissionIndex, SCREEN.PLAYING, resetCampaign);
}

function advanceAfterComplete() {
  audio.ensureStarted();
  const isLast = state.missionIndex >= MISSIONS.length - 1;
  if (isLast) {
    loadMission(0, SCREEN.PLAYING, true);
  } else {
    loadMission(state.missionIndex + 1, SCREEN.PLAYING, false);
  }
}

function handleStartOrNext() {
  if (state.shotMode) return;
  audio.ensureStarted();
  if (state.screen === SCREEN.TITLE) {
    startSelectedMission();
  } else if (state.screen === SCREEN.COMPLETE || state.screen === SCREEN.LANDED) {
    advanceAfterComplete();
  } else if (state.screen === SCREEN.CRASHED) {
    loadMission(state.missionIndex, SCREEN.PLAYING, false);
  } else if (state.screen === SCREEN.PAUSED) {
    loadMission(state.missionIndex, SCREEN.TITLE, false);
  }
}

function handlePause() {
  if (state.shotMode) return;
  if (state.screen === SCREEN.PLAYING) {
    state.screen = SCREEN.PAUSED;
    announce('Flight paused. Press P to resume.');
  } else if (state.screen === SCREEN.PAUSED) {
    state.screen = SCREEN.PLAYING;
    announce('Flight resumed.');
  }
}

function handleRestart() {
  if (state.shotMode) return;
  audio.ensureStarted();
  if (state.screen === SCREEN.TITLE) {
    startSelectedMission();
  } else {
    loadMission(state.missionIndex, SCREEN.PLAYING, false);
  }
}

function handleMute() {
  audio.ensureStarted();
  state.muted = audio.toggleMute();
  announce(state.muted ? 'Audio muted.' : 'Audio enabled.');
}

function handleToggleCockpit() {
  if (state.shotMode || !state.cam) return;
  state.cockpitView = !state.cockpitView;
  state.cam.cockpit = state.cockpitView;
  announce(state.cockpitView ? 'Cockpit view. Press C for chase view.' : 'Chase view. Press C for cockpit view.');
}

function handleSelectMission(index) {
  if (state.shotMode || state.screen !== SCREEN.TITLE) return;
  loadMission(index, SCREEN.TITLE, false);
}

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
      else if (b.id.startsWith('mission-')) {
        const idx = Number(b.id.slice('mission-'.length));
        if (Number.isInteger(idx)) handleSelectMission(idx);
      }
      return;
    }
  }
}

const input = createInput(canvas, {
  onStartOrNext: handleStartOrNext,
  onPause: handlePause,
  onRestart: handleRestart,
  onMute: handleMute,
  onInvertToggle: (inverted) => {
    state.invertPitch = inverted;
  },
  onSelectMission: handleSelectMission,
  onToggleCockpit: handleToggleCockpit,
  onClick: handleCanvasClick,
});

function stepSimulation(dt) {
  const { world, plane, cam, progress } = state;
  const mission = world.mission;

  if (state.screen === SCREEN.TITLE) {
    stepWorld(world, dt);
    const auto = computeAutopilotControls(world, plane, mission);
    stepPlane(plane, auto, world, dt);
    plane.fuel = mission.startingFuel;
    const allCleared = world.rings.every((r) => r.cleared);
    if (plane.crashed || plane.onGround || allCleared || world.time > 42) {
      loadMission(state.selectedMissionIndex, SCREEN.TITLE, false);
      return;
    }
    updateCamera(cam, plane, world, dt, false);
    audio.updateFlightSound(plane, world, false, dt);
    return;
  }

  if (state.screen !== SCREEN.PLAYING) {
    if (state.screen !== SCREEN.PAUSED) {
      stepWorld(world, dt * 0.45);
      updateCamera(cam, plane, world, dt, false);
    }
    audio.updateFlightSound(plane, world, false, dt);
    return;
  }

  stepWorld(world, dt);
  const controls = input.sampleControls();
  const events = stepPlane(plane, controls, world, dt);
  progress.elapsed += dt;

  if (events.ringCaptured) {
    const { ring, offset } = events.ringCaptured;
    const res = recordRingCapture(progress, offset, ring.radius);
    spawnRingBurst(world, ring);
    cam.trauma = Math.max(cam.trauma || 0, 0.14);
    audio.playRingChime(res.isBullseye);
    plane.alertText = res.isBullseye
      ? `BULLSEYE RING ${ring.id}! +${res.earned}`
      : `RING ${ring.id} CLEARED +${res.earned}`;
    plane.alertTimer = 1.8;

    if (!mission.requireLanding && progress.ringsCleared >= mission.ringCount) {
      completeCurrentMission(null);
      return;
    }
  }

  if (events.touchdown) {
    cam.trauma = Math.max(cam.trauma || 0, 0.45);
    audio.playTouchdownChirp();
  }

  if (events.hardHit) {
    cam.trauma = Math.max(cam.trauma || 0, 0.85);
    audio.playImpactThud(false);
  }

  if (events.crashed) {
    audio.playImpactThud(true);
    state.screen = SCREEN.CRASHED;
    progress.failReason = plane.crashCause;
    announce(`Aircraft lost: ${plane.crashCause}. Press R to retry.`);
  } else if (events.landed) {
    if (!mission.requireLanding || progress.ringsCleared >= mission.ringCount) {
      completeCurrentMission(plane.landingMetrics);
    } else {
      plane.alertText = 'CLEARED TO TAXI — STILL NEED APPROACH RINGS (PRESS R TO RETRY)';
      plane.alertTimer = 4.0;
    }
  } else if (progress.elapsed >= mission.timeLimit) {
    plane.crashed = true;
    plane.crashCause = 'MISSION TIME WINDOW EXPIRED';
    state.screen = SCREEN.CRASHED;
    announce('Mission time expired. Press R to retry.');
  }

  updateCamera(cam, plane, world, dt, false);
  audio.updateFlightSound(plane, world, state.screen === SCREEN.PLAYING, dt);
}

function completeCurrentMission(landingMetrics) {
  const mission = state.world.mission;
  state.breakdown = computeMissionBreakdown(mission, state.progress, state.plane, landingMetrics);
  state.campaignScore += state.breakdown.totalScore;
  state.plane.alertTimer = 0;
  state.screen = SCREEN.COMPLETE;
  audio.playMissionComplete();
  announce(
    `Mission ${mission.number} ${mission.name} complete! Score ${state.breakdown.totalScore}, Grade ${state.breakdown.grade}. Press Enter for next mission.`,
  );
}

function renderFrame() {
  renderWorldScene(ctx, width, height, state.world, state.plane, state.cam);
  if (state.cockpitView && (state.screen === SCREEN.PLAYING || state.screen === SCREEN.PAUSED)) {
    drawCockpitFrame(ctx, width, height, state.plane, state.world);
  }
  renderHud(ctx, width, height, state);
  activeButtons = renderScreenOverlay(ctx, width, height, state);
}

window.__SKYLINE_STATE__ = () => ({
  screen: state.screen,
  mission: state.world?.mission?.id,
  ringsCleared: state.progress?.ringsCleared ?? 0,
  speedKt: state.plane ? Math.round(state.plane.speed * 1.943844) : 0,
  altFt: state.plane ? Math.round(state.plane.y * 3.28084) : 0,
  fuel: state.plane ? Math.round(state.plane.fuel) : 0,
  cockpit: state.cockpitView,
  missions: MISSIONS.length,
  score: state.campaignScore + (state.progress?.ringScore ?? 0),
});

resizeCanvas();
window.addEventListener('resize', () => {
  resizeCanvas();
  if (state.shotMode && state.world) renderFrame();
});

const shotParams = parseShotParams();
if (shotParams) {
  state.shotMode = true;
  state.seed = shotParams.seed;
  const staged = stageShotScene(shotParams.shot, shotParams.seed);
  Object.assign(state, staged);
  renderFrame();
} else {
  loadMission(0, SCREEN.TITLE, true);
  let lastTime = performance.now();
  let accumulator = 0;

  function frame(now) {
    const dt = Math.min(MAX_FRAME_DT, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    accumulator += dt;
    while (accumulator >= STEP) {
      stepSimulation(STEP);
      accumulator -= STEP;
    }
    renderFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
