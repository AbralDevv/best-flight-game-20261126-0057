export const GAME_TITLE = 'SKYLINE COURIER';
export const GAME_SUBTITLE = 'ISLAND RUN';
export const STEP = 1 / 60;
export const MAX_FRAME_DT = 0.05;
export const MS_TO_KNOTS = 1.943844;
export const METERS_TO_FEET = 3.28084;
export const MS_TO_FPM = 196.8504;
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const normAngle = (rad) => { let a = rad; while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
export const font = (w, s) => `${w} ${s}px "Segoe UI",system-ui,sans-serif`;
export const SCREEN = { TITLE: 'title', PLAYING: 'playing', PAUSED: 'paused', CRASHED: 'crashed', LANDED: 'landed', COMPLETE: 'complete' };
export const FLIGHT = {
 minSpeed: 24, stallSpeed: 30, landingMaxSpeed: 47.5, hardLandingMaxSpeed: 64, cruiseSpeed: 58, maxSpeed: 96,
 gravity: 9.81, maxThrust: 31.0, dragBase: 0.0058, dragInduced: 0.0046, dragAirbrake: 0.0115,
 rollRate: 2.35, pitchRate: 1.55, maxRoll: 1.08, maxPitchUp: 0.56, maxPitchDown: -0.62,
 turnFactor: 1.18, rollAutoLevel: 1.05, pitchAutoLevel: 0.48, minControlAuthority: 0.58,
 fuelIdleBurn: 0.34, fuelThrottleBurn: 1.52, ceilingAlt: 520, runwaySafeRoll: 0.34, runwaySafeSink: 9.5, gearHeight: 1.7,
};
export const CAMERA = {
 fovDegrees: 62, nearClip: 3.5, farClip: 3800, followDist: 23, followHeight: 6.2,
 yawLag: 6.5, pitchLag: 5.5, rollLag: 6.2, horizonRollRatio: 0.42, horizonPitchRatio: 0.72,
};
export const WORLD = { archipelagoRadius: 2300, ringRadius: 21, ringCaptureRadius: 27, runwayWidth: 42, runwayLength: 420, runwayAltitude: 4.5, cloudCount: 28, islandCount: 15 };
export const SCORING = { ringBase: 300, ringBullseye: 150, landingClean: 1000, landingCenterlineMax: 300, landingSoftTouchMax: 250, timeBonusPerSec: 8, fuelBonusPerPct: 12, damagePenaltyPerPct: 15 };
export const WEATHER_PALETTES = {
 morning: {
  name: 'CLEAR MORNING', skyTop: '#164d8f', skyMid: '#3c90d6', skyHorizon: '#d9eff8',
  hazeColor: 'rgba(205,236,250,0.42)', sunColor: '#fff8d4', sunGlow: 'rgba(255,224,145,0.55)',
  seaFar: '#1b6d9c', seaMid: '#1282a6', seaNear: '#0b5e7c', foamColor: 'rgba(235,252,255,0.65)',
  cloudLight: '#ffffff', cloudShade: '#bfd3e8', cloudShadow: 'rgba(11,41,68,0.24)',
  sunDir: { x: 0.52, y: 0.48, z: 0.71 }, rainIntensity: 0, ambientTint: null,
 },
 afternoon: {
  name: 'GOLDEN COAST', skyTop: '#1f427a', skyMid: '#4f86b8', skyHorizon: '#f8d39f',
  hazeColor: 'rgba(249,206,152,0.38)', sunColor: '#fff1b8', sunGlow: 'rgba(255,186,94,0.62)',
  seaFar: '#1d5b86', seaMid: '#176e8c', seaNear: '#0d4a66', foamColor: 'rgba(255,245,225,0.6)',
  cloudLight: '#fff4e0', cloudShade: '#c6a59e', cloudShadow: 'rgba(18,34,58,0.26)',
  sunDir: { x: -0.46, y: 0.36, z: 0.81 }, rainIntensity: 0, ambientTint: 'rgba(255,185,95,0.05)',
 },
 storm: {
  name: 'SQUALL DUSK', skyTop: '#243d66', skyMid: '#5678a3', skyHorizon: '#ffd584',
  hazeColor: 'rgba(255,208,128,0.44)', sunColor: '#fff5c8', sunGlow: 'rgba(255,192,92,0.68)',
  seaFar: '#1e5c82', seaMid: '#187096', seaNear: '#124a68', foamColor: 'rgba(234,248,255,0.68)',
  cloudLight: '#f8ede0', cloudShade: '#627a9a', cloudShadow: 'rgba(12,28,48,0.26)',
  sunDir: { x: 0.36, y: 0.24, z: 0.9 }, rainIntensity: 0.85, ambientTint: null,
 },
 dusk: {
  name: 'DUSK ILS', skyTop: '#0b1430', skyMid: '#262e5c', skyHorizon: '#c26f60',
  hazeColor: 'rgba(84,62,102,0.64)', sunColor: '#ffd4a6', sunGlow: 'rgba(245,126,90,0.44)',
  seaFar: '#0d233d', seaMid: '#0b2d4a', seaNear: '#061828', foamColor: 'rgba(170,208,236,0.36)',
  cloudLight: '#707194', cloudShade: '#2e3352', cloudShadow: 'rgba(6,12,24,0.38)',
  sunDir: { x: 0.16, y: 0.09, z: 0.98 }, rainIntensity: 0.22, ambientTint: 'rgba(14,18,42,0.14)',
 },
};
