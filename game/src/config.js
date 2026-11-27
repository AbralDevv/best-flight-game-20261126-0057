export const FLIGHT = {
 minSpeed: 24, stallSpeed: 30, landingMaxSpeed: 47.5, hardLandingMaxSpeed: 64, cruiseSpeed: 58, maxSpeed: 96,
 gravity: 9.81, maxThrust: 31, dragBase: 0.0058, dragInduced: 0.0046, dragAirbrake: 0.0115,
 rollRate: 2.35, pitchRate: 1.55, maxRoll: 1.08, maxPitchUp: 0.56, maxPitchDown: -0.62,
 turnFactor: 1.18, rollAutoLevel: 1.05, pitchAutoLevel: 0.48, minControlAuthority: 0.58,
 fuelIdleBurn: 0.34, fuelThrottleBurn: 1.52, ceilingAlt: 520, runwaySafeRoll: 0.34, runwaySafeSink: 9.5, gearHeight: 1.7,
 flapLiftBonus: 0.32, flapDrag: 0.006, scoopFillRate: 34, scoopMaxAgl: 6.5, scoopMinSpeed: 34, scoopMaxSpeed: 64, dropRadius: 58,
};
export const WEATHER_PALETTES = {
 morning: { name: 'CLEAR MORNING', top: '#0e498c', mid: '#3296dc', hor: '#c8f0fa', haze: 'rgba(188,236,250,0.4)', sun: '#fff8d4', glow: 'rgba(255,228,150,0.58)', far: '#0e78a6', sea: '#0d8cb0', near: '#08607e', cl: '#fff', cs: '#b8d3ea', dir: { x: 0.52, y: 0.48, z: 0.71 }, rain: 0, tint: null },
 afternoon: { name: 'GOLDEN COAST', top: '#1d4078', mid: '#4e84b8', hor: '#f8d29c', haze: 'rgba(248,204,150,0.36)', sun: '#fff1b8', glow: 'rgba(255,186,94,0.62)', far: '#1b5a86', sea: '#166e8c', near: '#0c4864', cl: '#fff4e0', cs: '#c2a098', dir: { x: -0.46, y: 0.36, z: 0.81 }, rain: 0, tint: 'rgba(255,185,95,0.05)' },
 storm: { name: 'SQUALL DUSK', top: '#203860', mid: '#50729e', hor: '#ffd27e', haze: 'rgba(255,204,122,0.44)', sun: '#fff5c8', glow: 'rgba(255,190,88,0.66)', far: '#1b587e', sea: '#166c92', near: '#104664', cl: '#f6eadb', cs: '#5e7696', dir: { x: 0.36, y: 0.24, z: 0.9 }, rain: 0.85, tint: null },
 dusk: { name: 'DUSK ILS', top: '#0a132e', mid: '#262d5a', hor: '#c86c58', haze: 'rgba(88,58,96,0.6)', sun: '#ffd4a6', glow: 'rgba(246,124,84,0.48)', far: '#0c223c', sea: '#0a2c48', near: '#061626', cl: '#767498', cs: '#2c3050', dir: { x: 0.16, y: 0.1, z: 0.98 }, rain: 0.22, tint: 'rgba(14,18,42,0.12)' },
 sunset: { name: 'WILDFIRE SUNSET', top: '#241142', mid: '#b03628', hor: '#ffb642', haze: 'rgba(255,162,72,0.44)', sun: '#fff3b8', glow: 'rgba(255,130,44,0.78)', far: '#28587a', sea: '#1c4f72', near: '#0f334f', cl: '#ffdda2', cs: '#8c3d3c', dir: { x: 0.48, y: 0.24, z: 0.84 }, rain: 0, tint: 'rgba(255,134,56,0.04)' },
 night: { name: 'NIGHT STORM', top: '#09142c', mid: '#162d5c', hor: '#325290', haze: 'rgba(68,100,164,0.48)', sun: '#b8d0ff', glow: 'rgba(130,170,242,0.28)', far: '#0d2044', sea: '#122b56', near: '#091a38', cl: '#49639c', cs: '#20305a', dir: { x: -0.35, y: 0.58, z: 0.74 }, rain: 0.72, tint: 'rgba(20,36,80,0.06)' },
};
export const CAMERA = { fovDegrees: 62, nearClip: 3.5, farClip: 3800, followDist: 21.5, followHeight: 4.5, yawLag: 6.5, pitchLag: 5.5, rollLag: 6.2, horizonRollRatio: 0.42, horizonPitchRatio: 0.72 };
export const WORLD = { archipelagoRadius: 2300, ringRadius: 21, ringCaptureRadius: 27, runwayWidth: 42, runwayLength: 420, runwayAltitude: 4.5, cloudCount: 28, islandCount: 15, altRunwayLength: 340, altRunwayWidth: 36 };
export const SCORING = { ringBase: 300, ringBullseye: 150, landingClean: 1000, landingCenterlineMax: 300, landingSoftTouchMax: 250, timeBonusPerSec: 8, fuelBonusPerPct: 12, damagePenaltyPerPct: 15, fireOut: 600, scoopFull: 250, divertBonus: 350 };
export const GAME_TITLE = 'SKYLINE COURIER';
export const GAME_SUBTITLE = 'RESCUE & FIREWATCH';
export const STEP = 1 / 60;
export const MAX_FRAME_DT = 0.05;
export const MS_TO_KNOTS = 1.943844;
export const METERS_TO_FEET = 3.28084;
export const MS_TO_FPM = 196.8504;
export const SCREEN = { TITLE: 'title', PLAYING: 'playing', PAUSED: 'paused', CRASHED: 'crashed', LANDED: 'landed', COMPLETE: 'complete' };
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const normAngle = (r) => { let a = r; while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
export const font = (w, s) => `${w} ${s}px "Segoe UI",system-ui,sans-serif`;
export function roundRect(ctx, x, y, w, h, r) {
 const d = Math.min(r, w * 0.5, h * 0.5);
 ctx.beginPath(); ctx.moveTo(x + d, y);
 ctx.arcTo(x + w, y, x + w, y + h, d); ctx.arcTo(x + w, y + h, x, y + h, d);
 ctx.arcTo(x, y + h, x, y, d); ctx.arcTo(x, y, x + w, y, d); ctx.closePath();
}
