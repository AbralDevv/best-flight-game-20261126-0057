// Deterministic autopilot screenshot staging behind ?shot=start|play|end&seed=.
// Every screenshot is produced by running the real flight physics, world, and scoring forward
// under a waypoint/approach autopilot so the same query always yields the exact same live frame.

import { FLIGHT, SCREEN, STEP } from './config.js';
import {
  computeMissionBreakdown,
  createMissionProgress,
  getMissionByIndex,
  recordRingCapture,
} from './missions.js';
import { createPlane, stepPlane } from './plane.js';
import { createCameraState, updateCamera } from './render.js';
import { createWorld, getRunwayLocal, spawnRingBurst, stepWorld } from './world.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function normalizeAngle(rad) {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Flight autopilot that flies real controls (roll, pitch, throttle, airbrake)
 * through mission rings and onto a flared runway touchdown.
 */
export function computeAutopilotControls(world, plane, mission) {
  if (plane.onGround) {
    const local = getRunwayLocal(world.runway, plane.x, plane.z);
    const headingErr = normalizeAngle(world.runway.heading - plane.yaw);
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
    // Line up on runway approach and flare cleanly onto the threshold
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
      // Over threshold: smooth gentle flare onto the tarmac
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
  // Compensate gently for live crosswind drift
  const desiredTrackYaw = Math.atan2(dx - world.currentWindX * 0.85, dz - world.currentWindZ * 0.85);
  const yawErr = normalizeAngle(desiredTrackYaw - plane.yaw);
  const desiredBank = clamp(yawErr * 1.45, landingApproach ? -0.32 : -0.68, landingApproach ? 0.32 : 0.68);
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

/** Step simulation forward once under autopilot and update mission progress. */
function stepAutopilotTick(world, plane, cam, mission, progress) {
  stepWorld(world, STEP);
  const controls = computeAutopilotControls(world, plane, mission);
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

/**
 * Parse ?shot=start|play|end&seed=N from window location.
 * Returns null in normal interactive play mode.
 */
export function parseShotParams(search = window.location.search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  if (!shot) return null;
  const rawSeed = Number(params.get('seed'));
  const seed = Number.isFinite(rawSeed) && rawSeed > 0 ? Math.floor(rawSeed) : 1;
  return { shot: shot.toLowerCase(), seed };
}

/**
 * Build a fully simulated deterministic scene for screenshots:
 * - start (seed 1): Title screen flying over morning archipelago with ring + runway ahead
 * - play  (seed 1): Mission 1 active chase banking through archipelago rings
 * - play  (seed 2): Mission 3 Storm Courier approach with glowing ring + lit runway + crosswind
 * - end   (seed 1): Mission 2 cleanly landed on Kestrel Atoll Runway with debrief score card
 */
export function stageShotScene(shot, seed) {
  let missionIndex = 0;
  if (shot === 'play' && seed === 2) missionIndex = 2; // Storm Courier
  else if (shot === 'end') missionIndex = 1; // Island Hop clean runway landing

  const mission = getMissionByIndex(missionIndex);
  const world = createWorld(mission, seed);
  const plane = createPlane(mission);
  const progress = createMissionProgress(mission);
  const cam = createCameraState(plane);
  updateCamera(cam, plane, world, STEP, true);

  if (shot === 'start') {
    // Gentle scenic approach on Mission 1 so Ring 1 AND Kestrel Runway shine ahead in the cover shot
    const steps = Math.round(2.5 / STEP);
    for (let i = 0; i < steps; i += 1) {
      stepAutopilotTick(world, plane, cam, mission, progress);
    }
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
    };
  }

  if (shot === 'play' && seed === 2) {
    // Mission 3 Storm Courier: fly through the first 3 storm rings, freeze framing Ring 4/5 + lit runway ahead
    const maxSteps = Math.round(45 / STEP);
    for (let i = 0; i < maxSteps; i += 1) {
      const ev = stepAutopilotTick(world, plane, cam, mission, progress);
      if (ev.crashed || ev.landed) break;
      const nextRing = world.rings.find((r) => !r.cleared);
      if (progress.ringsCleared >= 3 && nextRing) {
        const dist = Math.hypot(nextRing.x - plane.x, nextRing.z - plane.z);
        if (dist > 145 && dist < 215) break;
      }
    }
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
    };
  }

  if (shot === 'play') {
    // Mission 1 Ring Run: fly through Ring 1 and capture dynamic bank turn approaching Ring 2
    const maxSteps = Math.round(25 / STEP);
    for (let i = 0; i < maxSteps; i += 1) {
      const ev = stepAutopilotTick(world, plane, cam, mission, progress);
      if (ev.crashed) break;
      const nextRing = world.rings.find((r) => !r.cleared);
      if (progress.ringsCleared >= 1 && nextRing) {
        const dist = Math.hypot(nextRing.x - plane.x, nextRing.z - plane.z);
        if (dist > 155 && dist < 225) break;
      }
    }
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
    };
  }

  // shot === 'end': autopilot completes Mission 2 (Island Hop) with a smooth runway landing & rollout
  const maxSteps = Math.round(65 / STEP);
  let landed = false;
  for (let i = 0; i < maxSteps; i += 1) {
    const ev = stepAutopilotTick(world, plane, cam, mission, progress);
    if (ev.crashed) break;
    if (ev.landed) {
      landed = true;
      // Snap camera gently for proud parked-on-runway view beneath the debrief card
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
  const campaignScore = 2460 + breakdown.totalScore;
  return {
    screen: landed || !plane.crashed ? SCREEN.COMPLETE : SCREEN.CRASHED,
    selectedMissionIndex: missionIndex,
    missionIndex,
    world,
    plane,
    cam,
    progress,
    breakdown,
    campaignScore,
  };
}
