import { METERS_TO_FEET, MS_TO_KNOTS } from './config.js';

export function createFlightRecorder(mission) {
 return {
  missionCode: mission.code,
  missionName: mission.name,
  startFuel: mission.startingFuel,
  maxAltFt: Math.round(mission.startPos.y * METERS_TO_FEET),
  maxSpeedKt: Math.round(mission.startSpeed * MS_TO_KNOTS),
  ringsCleared: 0,
  ringsTotal: mission.ringCount,
  touchdownFpm: 0,
  touchdownGrade: mission.requireLanding ? 'PENDING' : 'AIRBORNE',
  fuelUsed: 0,
  fuelDecision: '',
  bingoLogged: false,
  events: [{ t: 0, type: 'TAKEOFF', detail: `${mission.code} ${mission.name}` }],
 };
}

export function recordFlightEvent(rec, type, detail, timeSec = 0) {
 if (!rec) return;
 if (type === 'SAMPLE' && detail) {
  const altFt = Math.round(Math.max(0, detail.y * METERS_TO_FEET));
  const spdKt = Math.round(detail.speed * MS_TO_KNOTS);
  if (altFt > rec.maxAltFt) rec.maxAltFt = altFt;
  if (spdKt > rec.maxSpeedKt) rec.maxSpeedKt = spdKt;
  rec.fuelUsed = Math.max(0, rec.startFuel - detail.fuel);
  return;
 }
 if (type === 'RING') rec.ringsCleared += 1;
 else if (type === 'BINGO') { if (rec.bingoLogged) return; rec.bingoLogged = true; }
 else if (type === 'TOUCHDOWN' && detail && typeof detail === 'object') {
  rec.touchdownFpm = detail.fpm;
  rec.touchdownGrade = detail.label;
  detail = `${detail.fpm} FPM ${detail.label.split(' ')[0]}`;
 } else if (type === 'COMPLETE' && detail && typeof detail === 'object') {
  rec.fuelUsed = Math.max(0, rec.startFuel - detail.fuelLeft);
  rec.fuelDecision = detail.outcome || rec.fuelDecision;
  detail = `GRADE ${detail.grade} · USED ${Math.round(rec.fuelUsed)}%`;
 }
 rec.events.push({ t: Math.max(0, Math.floor(timeSec)), type, detail: String(detail || '') });
 if (rec.events.length > 24) rec.events.shift();
}

export function flightRecorderLog(rec) {
 if (!rec) return { maxAltFt: 0, maxSpeedKt: 0, rings: '0/0', touchdown: 'N/A', fuelUsed: 0, fuelDecision: '', events: [] };
 const td = rec.touchdownFpm > 0 ? `${rec.touchdownFpm} FPM (${rec.touchdownGrade.split(' ')[0]})` : rec.touchdownGrade;
 return {
  maxAltFt: rec.maxAltFt,
  maxSpeedKt: rec.maxSpeedKt,
  rings: rec.ringsTotal > 0 ? `${rec.ringsCleared}/${rec.ringsTotal}` : 'ILS ONLY',
  touchdown: td,
  fuelUsed: Math.round(rec.fuelUsed),
  fuelDecision: rec.fuelDecision,
  events: rec.events.slice(-4),
 };
}
