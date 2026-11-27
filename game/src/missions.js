import { getActiveRunway } from './world.js';
import { createFlightRecorder, recordFlightEvent } from './recorder.js';
import { MS_TO_KNOTS, SCORING } from './config.js';

const { round, max, abs, hypot, atan2, PI } = Math;
const mk = (id, number, code, name, subtitle, brief, goalType, ringCount, requireLanding, startingFuel, bingoFuel, parTime, timeLimit, weather, windSpeed, windDir, gustStrength, sx, sy, sz, startYaw, startSpeed, startThrottle, runwayHeading) =>
 ({ id, number, code, name, subtitle, brief, goalType, ringCount, requireLanding, startingFuel, bingoFuel, parTime, timeLimit, weather, windSpeed, windDir, gustStrength, startPos: { x: sx, y: sy, z: sz }, startYaw, startSpeed, startThrottle, runwayHeading });

export function gradeTouchdownFPM(sinkMs) {
 const fpm = round(max(0, sinkMs) * 196.85);
 return fpm <= 200 ? { fpm, label: 'GREASED IT', grade: 'S' } : fpm <= 400 ? { fpm, label: 'FIRM BUT FAIR', grade: 'A' } : fpm <= 650 ? { fpm, label: 'HARD TOUCHDOWN', grade: 'B' } : { fpm, label: 'SLAMMED IN', grade: 'C' };
}

export function evaluateFuelDivert(m, p, w) {
 const dP = hypot(p.x - w.runway.x, p.z - w.runway.z), dA = w.altRunway ? hypot(p.x - w.altRunway.x, p.z - w.altRunway.z) : Infinity;
 const atBingo = p.fuel <= (m.bingoFuel ?? 25), recommend = atBingo && w.altRunway && dA < dP * 1.35 ? 'DIVERT' : 'COMMIT';
 const pill = atBingo ? (recommend === 'DIVERT' ? `BINGO FUEL ${round(p.fuel)}% — [G] DIVERT REEF ALT ${round(dA)}m` : `BINGO FUEL ${round(p.fuel)}% — COMMIT PRIMARY`) : '';
 return { atBingo, divertAvailable: Boolean(w.altRunway), distAlt: round(dA), distPrimary: round(dP), recommend, pill, diverted: Boolean(p.divertedToAlt) };
}

export function scoreFireSuppression(w) {
 const fs = w.fires || [], out = fs.filter((f) => f.extinguished).length;
 return { firesOut: out, firesTotal: fs.length, score: out * SCORING.fireOut, allOut: fs.length > 0 && out === fs.length };
}

export const MISSIONS = [
 mk('ring-run', 1, 'M01', 'RING RUN', 'Courier Mail Slalom', 'Thread 6 coastal mail beacons across turquoise islands before fuel runs low.', 'rings', 6, false, 92, 25, 95, 180, 'morning', 2.2, 0.75, 0.4, 0, 112, -260, 0.04, 58, 0.72, 0.12),
 mk('island-hop', 2, 'M02', 'ISLAND HOP', 'Coastal Airstrip Delivery', 'Clear 2 approach gates, deploy flaps, flare over the reef, land under 92 KT.', 'landing', 2, true, 78, 25, 85, 170, 'afternoon', 5.5, 1.4, 1.2, -45, 145, -340, 0.06, 62, 0.7, 0),
 mk('storm-courier', 3, 'M03', 'STORM COURIER', 'Crosswind Medical Run', 'Deliver medical cargo through 5 squall rings in 22 KT crosswind on tight fuel.', 'storm', 5, true, 54, 35, 115, 195, 'storm', 11.4, 1.52, 3.4, -75, 130, -380, 0.14, 64, 0.76, 0.04),
 mk('lagoon-scoop', 4, 'M04', 'LAGOON SCOOP', 'Pontoon Sea-Skim Fill', 'Skim the turquoise lagoon under 6.5m to fill tank, drop on ridge fire, land.', 'scoop', 5, true, 62, 28, 120, 200, 'morning', 4.5, 1.1, 1, -65, 115, -360, 0.1, 60, 0.72, 0.02),
 mk('wildfire-scoop', 5, 'M05', 'WILDFIRE DROP', 'Sunset Firewatch Dispatch', 'Drop water cascade on blazing sunset ridge fires, divert to Reef Alt at BINGO.', 'fire', 5, true, 58, 28, 120, 200, 'sunset', 9.8, 1.55, 2.8, -75, 130, -380, 0.12, 62, 0.74, 0.02),
 mk('dusk-ils', 6, 'M06', 'DUSK ILS', 'Instrument Approach 109.9', 'Zero rings in low-vis dusk. Follow ILS 109.9 localizer & glideslope to strip.', 'ils', 0, true, 58, 28, 85, 160, 'dusk', 8.8, 1.35, 2.2, -125, 120, -410, 0.14, 58, 0.68, 0),
 mk('night-rescue', 7, 'M07', 'NIGHT RESCUE', 'Midnight Storm Searchlight', 'Sweep nose searchlight over distress trawler flares, land ILS 109.9 in lightning.', 'rescue', 3, true, 60, 28, 110, 190, 'night', 9.2, 1.35, 2.4, -115, 118, -390, 0.12, 58, 0.68, 0),
];

export function fuelBurnDecision(thr, fuelPct) {
 return fuelPct <= 12 ? 'CRITICAL — CUT THROTTLE, GLIDE HOME' : thr > 0.85 && fuelPct < 35 ? 'HIGH BURN — EASE OFF FOR RANGE' : thr < 0.45 ? 'ECONOMY CRUISE — GOOD RANGE' : 'CRUISE BURN — ON PLAN';
}

export function fuelDecisionBingo(fuelPct, mission, distToRw = 0, diverted = false) {
 const bingo = mission?.bingoFuel ?? 25, f = round(max(0, fuelPct)), atBingo = fuelPct <= bingo, critical = fuelPct <= 12;
 const outcome = diverted ? `DIVERTED AT ${f}% BINGO · REEF ALT` : critical ? `CRITICAL (${f}%) — COMMITTED FINAL` : atBingo ? `BINGO (${f}% ≤ ${bingo}%) — COMMITTED STRIP` : `ABOVE BINGO (${f}% > ${bingo}%) — DIRECT`;
 return { bingo, atBingo, critical, commit: distToRw < 950 || !mission?.requireLanding, pill: critical ? 'BINGO FUEL — COMMIT LANDING NOW' : atBingo ? 'BINGO FUEL — COMMIT OR DIVERT' : '', outcome };
}

export function getMissionByIndex(i) { return MISSIONS[((i % MISSIONS.length) + MISSIONS.length) % MISSIONS.length]; }

export function createMissionProgress(m) {
 return { missionId: m.id, ringsCleared: 0, ringsTotal: m.ringCount, bullseyeCount: 0, elapsed: 0, ringScore: 0, landingScore: 0, timeScore: 0, fuelScore: 0, damagePenalty: 0, totalScore: 0, landingTouchSpeedKt: 0, landingCenterOffset: 0, landingSinkRate: 0, landingFpm: 0, landingGrade: '', fireScore: 0, firesOut: 0, waterDropped: false, vesselReached: false, divertedBonus: 0, fuelDecision: '', grade: 'B', completed: false, failReason: '', recorder: createFlightRecorder(m) };
}

export function recordRingCapture(prog, off, rad, ringId = 0) {
 prog.ringsCleared += 1; const acc = max(0, 1 - off / max(1, rad)), bull = acc > 0.58, earned = SCORING.ringBase + (bull ? SCORING.ringBullseye : round(acc * 100));
 prog.ringScore += earned; if (bull) prog.bullseyeCount += 1; recordFlightEvent(prog.recorder, 'RING', `#${ringId || prog.ringsCleared}${bull ? ' BULLSEYE' : ''} +${earned}`, prog.elapsed);
 return { earned, isBullseye: bull };
}

export function computeMissionBreakdown(m, prog, p, lm = null, w = null) {
 const timeScore = round(max(0, m.parTime - prog.elapsed) * SCORING.timeBonusPerSec), fuelScore = round(max(0, p.fuel) * SCORING.fuelBonusPerPct);
 const damagePct = round(max(0, 100 - p.health)), damagePenalty = damagePct * SCORING.damagePenaltyPerPct;
 const fs = w && (m.goalType === 'fire' || m.goalType === 'scoop') ? scoreFireSuppression(w) : { score: 0, firesOut: 0 };
 prog.fireScore = fs.score; prog.firesOut = fs.firesOut;
 let landingScore = 0;
 if (lm) {
  landingScore = SCORING.landingClean + round(max(0, 1 - abs(lm.lateralOffset) / 18) * SCORING.landingCenterlineMax) + round(max(0, 1 - lm.sinkRate / 9.5) * SCORING.landingSoftTouchMax);
  prog.landingTouchSpeedKt = round(lm.speed * MS_TO_KNOTS); prog.landingCenterOffset = round(abs(lm.lateralOffset) * 10) / 10; prog.landingSinkRate = round(lm.sinkRate * 10) / 10;
  const td = gradeTouchdownFPM(lm.sinkRate); prog.landingFpm = td.fpm; prog.landingGrade = td.label;
  if (prog.recorder && !prog.recorder.touchdownFpm) recordFlightEvent(prog.recorder, 'TOUCHDOWN', td, prog.elapsed);
 }
 const divertedBonus = p.divertedToAlt && lm ? SCORING.divertBonus : 0; prog.divertedBonus = divertedBonus;
 const fd = fuelDecisionBingo(p.fuel, m, 0, Boolean(p.divertedToAlt)); prog.fuelDecision = fd.outcome;
 const totalScore = max(0, prog.ringScore + landingScore + timeScore + fuelScore + fs.score + divertedBonus - damagePenalty);
 const bench = m.ringCount * 350 + (m.requireLanding ? 1150 : 0) + 520 + (m.goalType === 'fire' ? 1400 : m.goalType === 'scoop' ? 600 : 0);
 const grade = totalScore >= bench * 1.05 && damagePct <= 20 ? 'S' : totalScore >= bench * 0.82 && damagePct <= 35 ? 'A' : totalScore >= bench * 0.58 ? 'B' : 'C';
 Object.assign(prog, { landingScore, timeScore, fuelScore, damagePenalty, totalScore, grade, completed: true });
 recordFlightEvent(prog.recorder, 'COMPLETE', { fuelLeft: p.fuel, grade, outcome: fd.outcome }, prog.elapsed);
 return { ringScore: prog.ringScore, landingScore, timeScore, fuelScore, fireScore: fs.score, firesOut: fs.firesOut, divertedBonus, damagePenalty, damagePct, totalScore, grade, fuelDecision: fd.outcome };
}

export function getActiveObjective(m, prog, w, p) {
 const brg = (dx, dz) => ((atan2(dx, dz) * 180) / PI + 360) % 360, fs = w.fires || [], out = fs.filter((f) => f.extinguished).length;
 if (m.goalType === 'scoop' && p.waterTank < 95 && !prog.waterDropped) return { kind: 'scoop', label: `Scoop lagoon water — tank ${round(p.waterTank)}%`, sublabel: 'SKIM <6.5m · [X] DROP ON RIDGE FIRE · [G] DIVERT', targetX: 40, targetY: 5, targetZ: 300, distance: hypot(40 - p.x, 300 - p.z), bearingDeg: brg(40 - p.x, 300 - p.z) };
 if ((m.goalType === 'fire' || m.goalType === 'scoop') && fs.length && out < fs.length && p.waterTank > 5) {
  const f = fs.find((x) => !x.extinguished);
  return { kind: 'fire', label: `Drop water on fire ${out + 1}/${fs.length} · TANK ${round(p.waterTank)}%`, sublabel: '[X] WATER DROP OVER RIDGE · [G] REEF ALT DIVERT', targetX: f.x, targetY: f.y, targetZ: f.z, distance: hypot(f.x - p.x, f.z - p.z), bearingDeg: brg(f.x - p.x, f.z - p.z) };
 }
 if (m.goalType === 'rescue' && w.rescueVessel && !prog.vesselReached) {
  const v = w.rescueVessel, d = hypot(v.x - p.x, v.z - p.z);
  return { kind: 'rescue', label: `Spot distress trawler (${round(d)}m) · ILS 109.9`, sublabel: '[X] SEARCHLIGHT ON · [F] FLAPS · LAND STORM HARBOR', targetX: v.x, targetY: 2, targetZ: v.z, distance: d, bearingDeg: brg(v.x - p.x, v.z - p.z) };
 }
 const nr = w.rings.find((r) => !r.cleared);
 if (nr) {
  const dx = nr.x - p.x, dz = nr.z - p.z, dist = hypot(dx, nr.y - p.y, dz), b = brg(dx, dz);
  return { kind: 'ring', label: m.goalType === 'landing' ? `Approach gate ${prog.ringsCleared + 1}/${m.ringCount}` : `Courier ring ${prog.ringsCleared + 1}/${m.ringCount}`, sublabel: `${round(dist)}m · HDG ${String(round(b)).padStart(3, '0')}° · ALT ${round(nr.y * 3.28084)} FT`, targetX: nr.x, targetY: nr.y, targetZ: nr.z, distance: dist, bearingDeg: b };
 }
 if (m.requireLanding) {
  const rw = getActiveRunway(w), dx = rw.x - p.x, dz = rw.z - p.z, dist = hypot(dx, dz);
  return { kind: 'runway', label: `${p.divertedToAlt ? 'DIVERTED · ' : ''}Land ${rw.name} (${round(dist)}m)`, sublabel: `${w.diverted ? 'ILS 111.3 ALT' : 'ILS 109.9'} · ${p.speed * MS_TO_KNOTS > 92 ? 'SLOW <92 KT ([F] FLAPS · SPACE)' : 'FLARE & TOUCH DOWN'}`, targetX: rw.x, targetY: rw.y, targetZ: rw.z, distance: dist, bearingDeg: brg(dx, dz) };
 }
 return { kind: 'done', label: 'All objectives complete', sublabel: 'Sortie logged', targetX: p.x, targetY: p.y, targetZ: p.z, distance: 0, bearingDeg: 0 };
}
