import { clamp, FLIGHT, normAngle, SCREEN, STEP } from './config.js';
import {
  computeMissionBreakdown,
  createMissionProgress,
  getMissionByIndex,
  recordRingCapture,
} from './missions.js';
import { createPlane, stepPlane } from './plane.js';
import { createCameraState, updateCamera } from './render.js';
import { createWorld, getRunwayLocal, spawnRingBurst, stepWorld } from './world.js';

export function computeAutopilotControls(world, plane, mission) {
  if (plane.onGround) {
    const local = getRunwayLocal(world.runway, plane.x, plane.z);
    const headingErr = normAngle(world.runway.heading - plane.yaw);
    const steer = clamp(headingErr * 2.5 - local.lateral * 0.04, -1, 1);
    return { roll: steer, pitch: 0, throttleDelta: -1, airbrake: true };
  }

  const nextRing = world.rings.find((r) => !r.cleared);
  let targetX;
  let targetY;
  let targetZ;
  let desiredSpeed = 59;
  let landingApproach = false;

  if (nextRing) {
    targetX = nextRing.x;
    targetY = nextRing.y;
    targetZ = nextRing.z;
    if (mission.requireLanding && world.rings.filter((r) => !r.cleared).length === 1) {
      desiredSpeed = 48;
    }
  } else {
    landingApproach = true;
    const rw = world.runway;
    const local = getRunwayLocal(rw, plane.x, plane.z);
    const distToThreshold = -local.along - rw.length * 0.5 + 75;
    const aimAlong = distToThreshold > 45 ? -rw.length * 0.5 + 55 : local.along + 140;
    const aim = rw.toWorld(0, clamp(aimAlong, -rw.length * 0.5 + 35, rw.length * 0.5 - 40), 0);
    targetX = aim.x;
    targetZ = aim.z;
    const dist = Math.max(15, Math.hypot(targetX - plane.x, targetZ - plane.z));
    if (local.along > -rw.length * 0.5 - 20 && Math.abs(local.lateral) < rw.width * 0.55) {
      targetY = rw.y + FLIGHT.gearHeight - 0.6;
      desiredSpeed = 39;
    } else {
      targetY = rw.y + Math.max(4, dist * 0.088);
      desiredSpeed = dist < 240 ? 41 : 45;
    }
  }

  const dx = targetX - plane.x;
  const dz = targetZ - plane.z;
  const horizDist = Math.max(12, Math.hypot(dx, dz));
  const desiredTrackYaw = Math.atan2(dx - world.currentWindX * 0.85, dz - world.currentWindZ * 0.85);
  const yawErr = normAngle(desiredTrackYaw - plane.yaw);
  const maxBank = landingApproach ? 0.32 : 0.68;
  const desiredBank = clamp(yawErr * 1.45, -maxBank, maxBank);
  const rollCmd = clamp((desiredBank - plane.roll) * 2.8, -1, 1);

  const dy = targetY - plane.y;
  const desiredPitch = clamp(
    Math.atan2(dy, horizDist) * 1.35 + (landingApproach && plane.agl < 12 ? 0.045 : 0),
    -0.28,
    0.26,
  );
  const pitchCmd = clamp((desiredPitch - plane.pitch) * 3.4, -1, 1);

  const speedErr = desiredSpeed - plane.speed;
  const throttleDelta = speedErr > 2.5 ? 1 : speedErr < -2.5 ? -1 : 0;
  const airbrake = speedErr < -6.5 || (landingApproach && plane.speed > 43);
  return { roll: rollCmd, pitch: pitchCmd, throttleDelta, airbrake };
}

function stepAutopilotTick(world, plane, cam, mission, progress, overrideControls = null) {
  stepWorld(world, STEP);
  const controls = overrideControls || computeAutopilotControls(world, plane, mission);
  const events = stepPlane(plane, controls, world, STEP);
  progress.elapsed += STEP;

  if (events.ringCaptured) {
    const { ring, offset } = events.ringCaptured;
    const res = recordRingCapture(progress, offset, ring.radius);
    spawnRingBurst(world, ring);
    plane.alertText = res.isBullseye
      ? `BULLSEYE RING ${ring.id}! +${res.earned}`
      : `RING ${ring.id} CLEARED +${res.earned}`;
    plane.alertTimer = 1.6;
  }

  updateCamera(cam, plane, world, STEP, false);
  return events;
}

export function parseShotParams(search = window.location.search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  if (!shot) return null;
  const rawSeed = Number(params.get('seed'));
  const seed = Number.isFinite(rawSeed) && rawSeed > 0 ? Math.floor(rawSeed) : 1;
  return { shot: shot.toLowerCase(), seed };
}

export function stageShotScene(shot, seed) {
  let missionIndex = 0;
  if (shot === 'play' && seed === 2) missionIndex = 2;
  else if (shot === 'end') missionIndex = 1;

  const mission = getMissionByIndex(missionIndex);
  const world = createWorld(mission, seed);
  const plane = createPlane(mission);
  const progress = createMissionProgress(mission);
  const cam = createCameraState(plane);
  updateCamera(cam, plane, world, STEP, true);

  if (shot === 'start') {
    const steps = Math.round(2.4 / STEP);
    for (let i = 0; i < steps; i += 1) {
      stepAutopilotTick(world, plane, cam, mission, progress);
    }
    cam.distOverride = 16.2;
    cam.heightOverride = 4.3;
    cam.yawOffset = -0.22;
    cam.panYaw = -0.17;
    cam.pitchOverride = -0.075;
    updateCamera(cam, plane, world, STEP, true);
    return {
      screen: SCREEN.TITLE,
      selectedMissionIndex: 0,
      missionIndex: 0,
      world,
      plane,
      cam,
      progress,
      breakdown: null,
      campaignScore: 0,
      cockpitView: false,
    };
  }

  if (shot === 'play' && seed === 2) {
    const maxSteps = Math.round(45 / STEP);
    for (let i = 0; i < maxSteps; i += 1) {
      const ev = stepAutopilotTick(world, plane, cam, mission, progress);
      if (ev.crashed || ev.landed) break;
      const nextRing = world.rings.find((r) => !r.cleared);
      if (progress.ringsCleared >= 4 && nextRing) {
        const dist = Math.hypot(nextRing.x - plane.x, nextRing.z - plane.z);
        const yawErr = Math.abs(normAngle(Math.atan2(nextRing.x - plane.x, nextRing.z - plane.z) - plane.yaw));
        if (dist >= 95 && dist <= 122 && yawErr < 0.1) break;
      }
    }
    plane.alertTimer = 0;
    cam.cockpit = true;
    cam.pitchOverride = -0.175;
    updateCamera(cam, plane, world, STEP, true);
    return {
      screen: SCREEN.PLAYING,
      selectedMissionIndex: missionIndex,
      missionIndex,
      world,
      plane,
      cam,
      progress,
      breakdown: null,
      campaignScore: 2850,
      cockpitView: true,
    };
  }

  if (shot === 'play') {
    const maxSteps = Math.round(25 / STEP);
    let postRing1Ticks = 0;
    for (let i = 0; i < maxSteps; i += 1) {
      let override = null;
      const nextRing = world.rings.find((r) => !r.cleared);
      if (progress.ringsCleared === 1 && nextRing) {
        postRing1Ticks += 1;
        if (postRing1Ticks <= 16) {
          override = { roll: -0.45, pitch: -0.02, throttleDelta: 1, airbrake: false };
        } else {
          const base = computeAutopilotControls(world, plane, mission);
          const wantBank = 0.46;
          override = { ...base, roll: clamp((wantBank - plane.roll) * 3.8, -1, 1) };
        }
      }
      const ev = stepAutopilotTick(world, plane, cam, mission, progress, override);
      if (ev.crashed) break;
      if (progress.ringsCleared === 1 && postRing1Ticks > 36 && nextRing) {
        const dist = Math.hypot(nextRing.x - plane.x, nextRing.z - plane.z);
        const yawErr = Math.abs(normAngle(Math.atan2(nextRing.x - plane.x, nextRing.z - plane.z) - plane.yaw));
        if (plane.roll >= 0.40 && dist > 190 && dist < 270 && yawErr < 0.16 && plane.wingtipTrails[0].length >= 16) {
          break;
        }
      }
    }
    cam.distOverride = 20.5;
    cam.panYaw = -0.08;
    updateCamera(cam, plane, world, STEP, true);
    return {
      screen: SCREEN.PLAYING,
      selectedMissionIndex: missionIndex,
      missionIndex,
      world,
      plane,
      cam,
      progress,
      breakdown: null,
      campaignScore: 0,
      cockpitView: false,
    };
  }

  const maxSteps = Math.round(65 / STEP);
  let landed = false;
  for (let i = 0; i < maxSteps; i += 1) {
    const ev = stepAutopilotTick(world, plane, cam, mission, progress);
    if (ev.crashed) break;
    if (ev.landed) {
      landed = true;
      updateCamera(cam, plane, world, STEP, true);
      plane.alertTimer = 0;
      break;
    }
  }
  const breakdown = computeMissionBreakdown(
    mission,
    progress,
    plane,
    plane.landingMetrics || { speed: 38, lateralOffset: 1.4, sinkRate: 2.2 },
  );
  return {
    screen: landed || !plane.crashed ? SCREEN.COMPLETE : SCREEN.CRASHED,
    selectedMissionIndex: missionIndex,
    missionIndex,
    world,
    plane,
    cam,
    progress,
    breakdown,
    campaignScore: 2460 + breakdown.totalScore,
    cockpitView: false,
  };
}
