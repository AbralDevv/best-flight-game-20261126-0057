import { METERS_TO_FEET, MS_TO_KNOTS } from './config.js';
const { round, max, floor, hypot } = Math;

export function createFlightRecorder(m) {
 return { missionCode: m.code, missionName: m.name, startFuel: m.startingFuel, maxAltFt: round(m.startPos.y * METERS_TO_FEET), maxSpeedKt: round(m.startSpeed * MS_TO_KNOTS), ringsCleared: 0, ringsTotal: m.ringCount, touchdownFpm: 0, touchdownGrade: m.requireLanding ? 'PENDING' : 'AIRBORNE', fuelUsed: 0, fuelDecision: '', bingoLogged: false, trackPoints: [{ x: round(m.startPos.x), z: round(m.startPos.z), t: 0 }], events: [{ t: 0, type: 'TAKEOFF', detail: `${m.code} ${m.name}` }] };
}

export function recordFlightTrackPoint(r, p, t = 0) {
 if (!r?.trackPoints || !p) return;
 const l = r.trackPoints[r.trackPoints.length - 1];
 if (!l || hypot(p.x - l.x, p.z - l.z) >= 22) { r.trackPoints.push({ x: round(p.x), z: round(p.z), t: floor(t) }); if (r.trackPoints.length > 220) r.trackPoints.shift(); }
}

export function flightRecorderLog(r) {
 if (!r) return { maxAltFt: 0, maxSpeedKt: 0, rings: '0/0', touchdown: 'N/A', fuelUsed: 0, fuelDecision: '', events: [], trackPoints: [] };
 return { maxAltFt: r.maxAltFt, maxSpeedKt: r.maxSpeedKt, rings: r.ringsTotal > 0 ? `${r.ringsCleared}/${r.ringsTotal}` : 'ILS ONLY', touchdown: r.touchdownFpm > 0 ? `${r.touchdownFpm} FPM (${r.touchdownGrade.split(' ')[0]})` : r.touchdownGrade, fuelUsed: round(r.fuelUsed), fuelDecision: r.fuelDecision, events: r.events.slice(-4), trackPoints: (r.trackPoints || []).slice() };
}

export function recordFlightEvent(r, tp, d, t = 0) {
 if (!r) return;
 if (tp === 'SAMPLE' && d) { r.maxAltFt = max(r.maxAltFt, round(d.y * METERS_TO_FEET)); r.maxSpeedKt = max(r.maxSpeedKt, round(d.speed * MS_TO_KNOTS)); r.fuelUsed = max(0, r.startFuel - d.fuel); recordFlightTrackPoint(r, d, t); return; }
 if (tp === 'RING') r.ringsCleared += 1;
 if (tp === 'BINGO') { if (r.bingoLogged) return; r.bingoLogged = true; }
 if (tp === 'TOUCHDOWN' && d && typeof d === 'object') { r.touchdownFpm = d.fpm; r.touchdownGrade = d.label; d = `${d.fpm} FPM ${d.label.split(' ')[0]}`; }
 if (tp === 'COMPLETE' && d && typeof d === 'object') { r.fuelUsed = max(0, r.startFuel - d.fuelLeft); r.fuelDecision = d.outcome || r.fuelDecision; d = `GRADE ${d.grade} · USED ${round(r.fuelUsed)}%`; }
 r.events.push({ t: max(0, floor(t)), type: tp, detail: String(d || '') }); if (r.events.length > 24) r.events.shift();
}
