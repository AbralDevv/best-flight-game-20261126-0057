import { MS_TO_KNOTS, SCORING } from './config.js';
import { createFlightRecorder, recordFlightEvent } from './recorder.js';

export const MISSIONS = [
 {
  id: 'ring-run', number: 1, code: 'M01', name: 'RING RUN', subtitle: 'Archipelago Beacon Slalom',
  brief: 'Fly through 6 glowing sky rings weaving across the turquoise islands before fuel runs dry.',
  goalType: 'rings', ringCount: 6, requireLanding: false, startingFuel: 92, bingoFuel: 25,
  parTime: 95, timeLimit: 180, weather: 'morning', windSpeed: 2.2, windDir: 0.75, gustStrength: 0.4,
  startPos: { x: 0, y: 112, z: -260 }, startYaw: 0.04, startSpeed: 58, startThrottle: 0.72, runwayHeading: 0.12,
 },
 {
  id: 'island-hop', number: 2, code: 'M02', name: 'ISLAND HOP', subtitle: 'Coastal Airstrip Approach & Landing',
  brief: 'Thread 2 approach gates, cut throttle, flare over the reef, and land under 92 KT on Kestrel Runway.',
  goalType: 'landing', ringCount: 2, requireLanding: true, startingFuel: 78, bingoFuel: 25,
  parTime: 85, timeLimit: 170, weather: 'afternoon', windSpeed: 5.5, windDir: 1.4, gustStrength: 1.2,
  startPos: { x: -45, y: 145, z: -340 }, startYaw: 0.06, startSpeed: 62, startThrottle: 0.7, runwayHeading: 0.0,
 },
 {
  id: 'storm-courier', number: 3, code: 'M03', name: 'STORM COURIER', subtitle: 'Crosswind Cargo Run on Low Fuel',
  brief: 'Deliver medical cargo through 5 storm rings in 22 KT crosswinds on tight fuel, then land on the lit strip.',
  goalType: 'storm', ringCount: 5, requireLanding: true, startingFuel: 54, bingoFuel: 35,
  parTime: 115, timeLimit: 195, weather: 'storm', windSpeed: 11.4, windDir: 1.52, gustStrength: 3.4,
  startPos: { x: -75, y: 130, z: -380 }, startYaw: 0.14, startSpeed: 64, startThrottle: 0.76, runwayHeading: 0.04,
 },
 {
  id: 'ridge-rescue', number: 4, code: 'M04', name: 'RIDGE RESCUE', subtitle: 'Lighthouse Medic Pickup',
  brief: 'Fly 3 approach gates through the ridge gap, then land on the short lighthouse strip to pick up the stranded medic crew.',
  goalType: 'landing', ringCount: 3, requireLanding: true, startingFuel: 70, bingoFuel: 28,
  parTime: 100, timeLimit: 185, weather: 'afternoon', windSpeed: 7.5, windDir: 1.1, gustStrength: 1.8,
  startPos: { x: -60, y: 150, z: -360 }, startYaw: 0.08, startSpeed: 62, startThrottle: 0.72, runwayHeading: 0.06,
 },
 {
  id: 'wildfire-scoop', number: 5, code: 'M05', name: 'WILDFIRE SCOOP', subtitle: 'Sea Scoop & Ridge Fire Drop',
  brief: 'Scoop 5 low passes over the lagoon, drop water on the ridge fire line, then land on the lit strip on tight fuel.',
  goalType: 'storm', ringCount: 5, requireLanding: true, startingFuel: 58, bingoFuel: 25,
  parTime: 120, timeLimit: 200, weather: 'storm', windSpeed: 10.2, windDir: 1.6, gustStrength: 3.0,
  startPos: { x: -80, y: 135, z: -390 }, startYaw: 0.12, startSpeed: 64, startThrottle: 0.76, runwayHeading: 0.02,
 },
 {
  id: 'dusk-ils', number: 6, code: 'M06', name: 'DUSK ILS', subtitle: 'Night/Dusk ILS Instrument Approach',
  brief: 'Zero rings in low-vis dusk. Follow ILS 109.9 localizer & glideslope to the lit strip on tight fuel.',
  goalType: 'ils', ringCount: 0, requireLanding: true, startingFuel: 58, bingoFuel: 28,
  parTime: 85, timeLimit: 160, weather: 'dusk', windSpeed: 8.8, windDir: 1.35, gustStrength: 2.2,
  startPos: { x: -135, y: 122, z: -420 }, startYaw: 0.16, startSpeed: 58, startThrottle: 0.68, runwayHeading: 0.0,
 },
];

export function gradeTouchdownFPM(sinkMs) {
 const fpm = Math.round(Math.max(0, sinkMs) * 196.85);
 if (fpm <= 200) return { fpm, label: 'GREASED IT', grade: 'S' };
 if (fpm <= 400) return { fpm, label: 'FIRM BUT FAIR', grade: 'A' };
 if (fpm <= 650) return { fpm, label: 'HARD TOUCHDOWN', grade: 'B' };
 return { fpm, label: 'SLAMMED IN', grade: 'C' };
}

export function fuelBurnDecision(thr, fuelPct) {
 if (fuelPct <= 12) return 'CRITICAL — CUT THROTTLE, GLIDE HOME';
 if (thr > 0.85 && fuelPct < 35) return 'HIGH BURN — EASE OFF FOR RANGE';
 if (thr < 0.45) return 'ECONOMY CRUISE — GOOD RANGE';
 return 'CRUISE BURN — ON PLAN';
}

export function fuelDecisionBingo(fuelPct, mission, distToRw = 0) {
 const bingo = mission?.bingoFuel ?? 25;
 const f = Math.round(Math.max(0, fuelPct));
 const atBingo = fuelPct <= bingo;
 const critical = fuelPct <= 12;
 const commit = distToRw < 950 || !mission?.requireLanding;
 const pill = critical ? 'BINGO FUEL — COMMIT LANDING NOW' : atBingo ? 'BINGO FUEL — COMMIT OR DIVERT' : '';
 const outcome = critical
  ? `CRITICAL (${f}%) — COMMITTED FINAL`
  : atBingo
   ? `BINGO (${f}% ≤ ${bingo}%) — COMMITTED TO STRIP`
   : `ABOVE BINGO (${f}% > ${bingo}%) — DIRECT COMMIT`;
 return { bingo, atBingo, critical, commit, pill, outcome };
}

export function getMissionByIndex(index) {
 return MISSIONS[((index % MISSIONS.length) + MISSIONS.length) % MISSIONS.length];
}

export function createMissionProgress(m) {
 return {
  missionId: m.id, ringsCleared: 0, ringsTotal: m.ringCount, bullseyeCount: 0, elapsed: 0,
  ringScore: 0, landingScore: 0, timeScore: 0, fuelScore: 0, damagePenalty: 0, totalScore: 0,
  landingTouchSpeedKt: 0, landingCenterOffset: 0, landingSinkRate: 0, landingFpm: 0, landingGrade: '',
  fuelDecision: '', grade: 'B', completed: false, failReason: '', recorder: createFlightRecorder(m),
 };
}

export function recordRingCapture(prog, off, rad, ringId = 0) {
 prog.ringsCleared += 1;
 const acc = Math.max(0, 1 - off / Math.max(1, rad));
 const bull = acc > 0.58;
 const earned = SCORING.ringBase + (bull ? SCORING.ringBullseye : Math.round(acc * 100));
 prog.ringScore += earned;
 if (bull) prog.bullseyeCount += 1;
 recordFlightEvent(prog.recorder, 'RING', `#${ringId || prog.ringsCleared}${bull ? ' BULLSEYE' : ''} +${earned}`, prog.elapsed);
 return { earned, isBullseye: bull };
}

export function computeMissionBreakdown(m, prog, p, lm = null) {
 const timeScore = Math.round(Math.max(0, m.parTime - prog.elapsed) * SCORING.timeBonusPerSec);
 const fuelScore = Math.round(Math.max(0, p.fuel) * SCORING.fuelBonusPerPct);
 const damagePct = Math.round(Math.max(0, 100 - p.health));
 const damagePenalty = damagePct * SCORING.damagePenaltyPerPct;
 let landingScore = 0;
 if (lm) {
  const cf = Math.max(0, 1 - Math.abs(lm.lateralOffset) / 18);
  const sf = Math.max(0, 1 - lm.sinkRate / 9.5);
  landingScore = SCORING.landingClean + Math.round(cf * SCORING.landingCenterlineMax) + Math.round(sf * SCORING.landingSoftTouchMax);
  prog.landingTouchSpeedKt = Math.round(lm.speed * MS_TO_KNOTS);
  prog.landingCenterOffset = Math.round(Math.abs(lm.lateralOffset) * 10) / 10;
  prog.landingSinkRate = Math.round(lm.sinkRate * 10) / 10;
  const td = gradeTouchdownFPM(lm.sinkRate);
  prog.landingFpm = td.fpm; prog.landingGrade = td.label;
  if (prog.recorder && prog.recorder.touchdownFpm === 0) recordFlightEvent(prog.recorder, 'TOUCHDOWN', td, prog.elapsed);
 }
 const fd = fuelDecisionBingo(p.fuel, m, 0);
 prog.fuelDecision = fd.outcome;
 const totalScore = Math.max(0, prog.ringScore + landingScore + timeScore + fuelScore - damagePenalty);
 const bench = m.ringCount * 360 + (m.requireLanding ? 1200 : 0) + 600;
 let grade = 'C';
 if (totalScore >= bench * 1.12 && damagePct <= 5) grade = 'S';
 else if (totalScore >= bench * 0.88 && damagePct <= 20) grade = 'A';
 else if (totalScore >= bench * 0.62) grade = 'B';
 prog.landingScore = landingScore; prog.timeScore = timeScore; prog.fuelScore = fuelScore;
 prog.damagePenalty = damagePenalty; prog.totalScore = totalScore; prog.grade = grade; prog.completed = true;
 recordFlightEvent(prog.recorder, 'COMPLETE', { fuelLeft: p.fuel, grade, outcome: fd.outcome }, prog.elapsed);
 return { ringScore: prog.ringScore, landingScore, timeScore, fuelScore, damagePenalty, damagePct, totalScore, grade, fuelDecision: fd.outcome };
}

export function getActiveObjective(m, prog, w, p) {
 const nr = w.rings.find((r) => !r.cleared);
 if (nr) {
  const dx = nr.x - p.x, dy = nr.y - p.y, dz = nr.z - p.z, dist = Math.hypot(dx, dy, dz);
  const brg = ((Math.atan2(dx, dz) * 180) / Math.PI + 360) % 360;
  return {
   kind: 'ring',
   label: m.goalType === 'landing' ? `Line up approach gate ${prog.ringsCleared + 1}/${m.ringCount}` : `Fly through golden ring ${prog.ringsCleared + 1}/${m.ringCount}`,
   sublabel: `${Math.round(dist)}m · HDG ${String(Math.round(brg)).padStart(3, '0')}° · ALT ${Math.round(nr.y * 3.28084)} FT`,
   targetX: nr.x, targetY: nr.y, targetZ: nr.z, distance: dist, bearingDeg: brg,
  };
 }
 if (m.requireLanding) {
  const rw = w.runway, dx = rw.x - p.x, dz = rw.z - p.z, dist = Math.hypot(dx, dz);
  const brg = ((Math.atan2(dx, dz) * 180) / Math.PI + 360) % 360;
  const hint = p.speed * MS_TO_KNOTS > 92 ? 'SLOW TO <92 KT (CTRL / SPACE)' : 'FLARE & TOUCH DOWN SMOOTHLY';
  return {
   kind: 'runway',
   label: m.goalType === 'ils' ? `ILS 109.9 → ${rw.name} (${Math.round(dist)}m)` : `Land on ${rw.name} (${Math.round(dist)}m)`,
   sublabel: m.goalType === 'ils' ? `FOLLOW LOC/GS · ${hint}` : hint,
   targetX: rw.x, targetY: rw.y, targetZ: rw.z, distance: dist, bearingDeg: brg,
  };
 }
 return { kind: 'done', label: 'All objectives complete', sublabel: 'Sortie logged', targetX: p.x, targetY: p.y, targetZ: p.z, distance: 0, bearingDeg: 0 };
}
