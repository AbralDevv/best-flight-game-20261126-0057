
import { MS_TO_KNOTS, SCORING } from './config.js';

export const MISSIONS = [
  {
    id: 'ring-run',
    number: 1,
    code: 'M01',
    name: 'RING RUN',
    subtitle: 'Archipelago Beacon Slalom',
    brief: 'Fly through 6 glowing sky rings weaving across the turquoise islands before fuel runs dry.',
    goalType: 'rings',
    ringCount: 6,
    requireLanding: false,
    startingFuel: 92,
    parTime: 95,
    timeLimit: 180,
    weather: 'morning',
    windSpeed: 2.2,
    windDir: 0.75,
    gustStrength: 0.4,
    startPos: { x: 0, y: 112, z: -260 },
    startYaw: 0.04,
    startSpeed: 58,
    startThrottle: 0.72,
    runwayHeading: 0.12,
  },
  {
    id: 'island-hop',
    number: 2,
    code: 'M02',
    name: 'ISLAND HOP',
    subtitle: 'Coastal Airstrip Approach & Landing',
    brief: 'Thread 2 approach gates, cut throttle, flare over the reef, and land under 92 KT on Kestrel Runway.',
    goalType: 'landing',
    ringCount: 2,
    requireLanding: true,
    startingFuel: 78,
    parTime: 85,
    timeLimit: 170,
    weather: 'afternoon',
    windSpeed: 5.5,
    windDir: 1.4,
    gustStrength: 1.2,
    startPos: { x: -45, y: 145, z: -340 },
    startYaw: 0.06,
    startSpeed: 62,
    startThrottle: 0.7,
    runwayHeading: 0.0,
  },
  {
    id: 'storm-courier',
    number: 3,
    code: 'M03',
    name: 'STORM COURIER',
    subtitle: 'Crosswind Cargo Run on Low Fuel',
    brief: 'Deliver medical cargo through 5 storm rings in 22 KT crosswinds on tight fuel, then land on the lit strip.',
    goalType: 'storm',
    ringCount: 5,
    requireLanding: true,
    startingFuel: 62,
    parTime: 115,
    timeLimit: 195,
    weather: 'storm',
    windSpeed: 11.4,
    windDir: 1.52,
    gustStrength: 3.4,
    startPos: { x: -75, y: 130, z: -380 },
    startYaw: 0.14,
    startSpeed: 64,
    startThrottle: 0.76,
    runwayHeading: 0.04,
  },
  {
    id: 'ridge-rescue',
    number: 4,
    code: 'M04',
    name: 'RIDGE RESCUE',
    subtitle: 'Lighthouse Medic Pickup',
    brief: 'Fly 3 approach gates through the ridge gap, then land on the short lighthouse strip to pick up the stranded medic crew.',
    goalType: 'landing',
    ringCount: 3,
    requireLanding: true,
    startingFuel: 70,
    parTime: 100,
    timeLimit: 185,
    weather: 'afternoon',
    windSpeed: 7.5,
    windDir: 1.1,
    gustStrength: 1.8,
    startPos: { x: -60, y: 150, z: -360 },
    startYaw: 0.08,
    startSpeed: 62,
    startThrottle: 0.72,
    runwayHeading: 0.06,
  },
  {
    id: 'wildfire-scoop',
    number: 5,
    code: 'M05',
    name: 'WILDFIRE SCOOP',
    subtitle: 'Sea Scoop & Ridge Fire Drop',
    brief: 'Scoop 5 low passes over the lagoon, drop water on the ridge fire line, then land on the lit strip on tight fuel.',
    goalType: 'storm',
    ringCount: 5,
    requireLanding: true,
    startingFuel: 58,
    parTime: 120,
    timeLimit: 200,
    weather: 'storm',
    windSpeed: 10.2,
    windDir: 1.6,
    gustStrength: 3.0,
    startPos: { x: -80, y: 135, z: -390 },
    startYaw: 0.12,
    startSpeed: 64,
    startThrottle: 0.76,
    runwayHeading: 0.02,
  },
];

export function gradeTouchdownFPM(sinkRateMs) {
  const fpm = Math.round(Math.max(0, sinkRateMs) * 196.85);
  if (fpm <= 200) return { fpm, label: 'GREASED IT', grade: 'S' };
  if (fpm <= 400) return { fpm, label: 'FIRM BUT FAIR', grade: 'A' };
  if (fpm <= 650) return { fpm, label: 'HARD TOUCHDOWN', grade: 'B' };
  return { fpm, label: 'SLAMMED IN', grade: 'C' };
}

export function fuelBurnDecision(throttle, fuelPct) {
  if (fuelPct <= 12) return 'CRITICAL — CUT THROTTLE, GLIDE HOME';
  if (throttle > 0.85 && fuelPct < 35) return 'HIGH BURN — EASE OFF FOR RANGE';
  if (throttle < 0.45) return 'ECONOMY CRUISE — GOOD RANGE';
  return 'CRUISE BURN — ON PLAN';
}

export function getMissionByIndex(index) {
  const clamped = ((index % MISSIONS.length) + MISSIONS.length) % MISSIONS.length;
  return MISSIONS[clamped];
}

export function createMissionProgress(mission) {
  return {
    missionId: mission.id,
    ringsCleared: 0,
    ringsTotal: mission.ringCount,
    bullseyeCount: 0,
    elapsed: 0,
    ringScore: 0,
    landingScore: 0,
    timeScore: 0,
    fuelScore: 0,
    damagePenalty: 0,
    totalScore: 0,
    landingTouchSpeedKt: 0,
    landingCenterOffset: 0,
    landingSinkRate: 0,
    landingFpm: 0,
    landingGrade: '',
    grade: 'B',
    completed: false,
    failReason: '',
  };
}

export function recordRingCapture(progress, centerOffset, ringRadius) {
  progress.ringsCleared += 1;
  const accuracy = Math.max(0, 1 - centerOffset / Math.max(1, ringRadius));
  const isBullseye = accuracy > 0.58;
  const earned = SCORING.ringBase + (isBullseye ? SCORING.ringBullseye : Math.round(accuracy * 100));
  progress.ringScore += earned;
  if (isBullseye) progress.bullseyeCount += 1;
  return { earned, isBullseye };
}

export function computeMissionBreakdown(mission, progress, plane, landingMetrics = null) {
  const timeLeft = Math.max(0, mission.parTime - progress.elapsed);
  const timeScore = Math.round(timeLeft * SCORING.timeBonusPerSec);
  const fuelScore = Math.round(Math.max(0, plane.fuel) * SCORING.fuelBonusPerPct);
  const damagePct = Math.round(Math.max(0, 100 - plane.health));
  const damagePenalty = damagePct * SCORING.damagePenaltyPerPct;

  let landingScore = 0;
  if (landingMetrics) {
    const centerFactor = Math.max(0, 1 - Math.abs(landingMetrics.lateralOffset) / 18);
    const softFactor = Math.max(0, 1 - landingMetrics.sinkRate / 9.5);
    landingScore =
      SCORING.landingClean +
      Math.round(centerFactor * SCORING.landingCenterlineMax) +
      Math.round(softFactor * SCORING.landingSoftTouchMax);
    progress.landingTouchSpeedKt = Math.round(landingMetrics.speed * MS_TO_KNOTS);
    progress.landingCenterOffset = Math.round(Math.abs(landingMetrics.lateralOffset) * 10) / 10;
    progress.landingSinkRate = Math.round(landingMetrics.sinkRate * 10) / 10;
    const td = gradeTouchdownFPM(landingMetrics.sinkRate);
    progress.landingFpm = td.fpm;
    progress.landingGrade = td.label;
  }

  const totalScore = Math.max(
    0,
    progress.ringScore + landingScore + timeScore + fuelScore - damagePenalty,
  );

  let grade = 'C';
  const benchmark = mission.ringCount * 360 + (mission.requireLanding ? 1200 : 0) + 600;
  if (totalScore >= benchmark * 1.12 && damagePct <= 5) grade = 'S';
  else if (totalScore >= benchmark * 0.88 && damagePct <= 20) grade = 'A';
  else if (totalScore >= benchmark * 0.62) grade = 'B';

  progress.landingScore = landingScore;
  progress.timeScore = timeScore;
  progress.fuelScore = fuelScore;
  progress.damagePenalty = damagePenalty;
  progress.totalScore = totalScore;
  progress.grade = grade;
  progress.completed = true;

  return {
    ringScore: progress.ringScore,
    landingScore,
    timeScore,
    fuelScore,
    damagePenalty,
    damagePct,
    totalScore,
    grade,
  };
}

export function getActiveObjective(mission, progress, world, plane) {
  const nextRing = world.rings.find((ring) => !ring.cleared);
  if (nextRing) {
    const dx = nextRing.x - plane.x;
    const dy = nextRing.y - plane.y;
    const dz = nextRing.z - plane.z;
    const dist = Math.hypot(dx, dy, dz);
    const bearing = ((Math.atan2(dx, dz) * 180) / Math.PI + 360) % 360;
    return {
      kind: 'ring',
      label:
        mission.goalType === 'landing'
          ? `Line up approach gate ${progress.ringsCleared + 1}/${mission.ringCount}`
          : `Fly through golden ring ${progress.ringsCleared + 1}/${mission.ringCount}`,
      sublabel: `${Math.round(dist)}m · HDG ${String(Math.round(bearing)).padStart(3, '0')}° · ALT ${Math.round(nextRing.y * 3.28084)} FT`,
      targetX: nextRing.x,
      targetY: nextRing.y,
      targetZ: nextRing.z,
      distance: dist,
      bearingDeg: bearing,
    };
  }

  if (mission.requireLanding) {
    const rw = world.runway;
    const dx = rw.x - plane.x;
    const dz = rw.z - plane.z;
    const dist = Math.hypot(dx, dz);
    const bearing = ((Math.atan2(dx, dz) * 180) / Math.PI + 360) % 360;
    const speedKt = plane.speed * MS_TO_KNOTS;
    const speedHint = speedKt > 92 ? 'SLOW TO <92 KT (CTRL / SPACE)' : 'FLARE & TOUCH DOWN SMOOTHLY';
    return {
      kind: 'runway',
      label: `Land on ${rw.name} (${Math.round(dist)}m)`,
      sublabel: speedHint,
      targetX: rw.x,
      targetY: rw.y,
      targetZ: rw.z,
      distance: dist,
      bearingDeg: bearing,
    };
  }

  return {
    kind: 'done',
    label: 'All objectives complete',
    sublabel: 'Sortie logged',
    targetX: plane.x,
    targetY: plane.y,
    targetZ: plane.z,
    distance: 0,
    bearingDeg: 0,
  };
}
