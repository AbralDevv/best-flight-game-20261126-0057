import { createRng } from './world.js';
const { sin, cos, atan2, hypot, PI } = Math, TAU = PI * 2;
const ROLES = [['coastguard', 'CG-04', '#ff5247'], ['courier', 'KESTREL-7', '#ffbe47'], ['coastguard', 'RESCUE-2', '#58e8ff']];

export function createAirTraffic(w) {
 const rng = createRng(w.seed * 31 + w.mission.number * 17 + 7);
 return { planes: [[w.runway.x, w.runway.z], [240, 580], [-220, 320]].map(([cx, cz], id) => {
  const [kind, callsign, color] = ROLES[id % 3], radius = 240 + rng.next() * 140, alt = 84 + rng.next() * 48, phase = rng.next() * TAU;
  return { id, kind, callsign, color, x: cx + cos(phase) * radius, y: alt, z: cz + sin(phase) * radius, yaw: phase + PI, pitch: 0.02, roll: 0.28, propAngle: id * 1.4, speed: 34 + rng.next() * 12, radius, cx, cz, alt, phase, strobe: false, health: 100, flaps: 0, droppingWater: false, searchlightOn: false, damageFlash: 0 };
 }) };
}

export function stepAirTraffic(tr, w, dt) {
 for (const a of tr?.planes || []) {
  a.phase += (dt * a.speed) / a.radius; a.yaw = atan2(-sin(a.phase) * a.speed, cos(a.phase) * a.speed);
  a.x = a.cx + cos(a.phase) * a.radius; a.z = a.cz + sin(a.phase) * a.radius; a.y = a.alt + sin(w.time * 0.55 + a.id) * 5;
  a.roll = 0.26; a.propAngle = (a.propAngle + 42 * dt) % TAU; a.strobe = (w.time * 2.2 + a.id * 0.37) % 1 < 0.16;
 }
}

export function getTrafficRadarBlips(tr, p) { return (tr?.planes || []).map((a) => ({ dx: a.x - p.x, dz: a.z - p.z, dist: hypot(a.x - p.x, a.z - p.z), callsign: a.callsign, kind: a.kind, color: a.color, strobe: a.strobe })); }
export function trafficCount(tr) { return tr?.planes ? tr.planes.length : 0; }
