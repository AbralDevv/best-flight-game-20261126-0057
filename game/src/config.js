// Configuration constants for SKYLINE COURIER — Island Run.
// All units are metric internally (meters, seconds, radians) with display helpers for knots & feet.

export const GAME_TITLE = 'SKYLINE COURIER';
export const GAME_SUBTITLE = 'ISLAND RUN';

export const STEP = 1 / 60;
export const MAX_FRAME_DT = 0.05;

export const MS_TO_KNOTS = 1.943844;
export const METERS_TO_FEET = 3.28084;
export const MS_TO_FPM = 196.8504;

export const SCREEN = {
  TITLE: 'title',
  PLAYING: 'playing',
  PAUSED: 'paused',
  CRASHED: 'crashed',
  LANDED: 'landed',
  COMPLETE: 'complete',
};

export const FLIGHT = {
  minSpeed: 24,            // ~47 kt minimum stall boundary
  stallSpeed: 30,          // ~58 kt stall warning threshold
  landingMaxSpeed: 47.5,   // ~92 kt safe touchdown limit
  hardLandingMaxSpeed: 64, // ~124 kt survives with hull damage
  cruiseSpeed: 58,         // ~113 kt comfortable cruise
  maxSpeed: 96,            // ~186 kt redline dive speed
  gravity: 9.81,
  maxThrust: 31.0,
  dragBase: 0.0058,
  dragInduced: 0.0046,
  dragAirbrake: 0.0115,
  liftCoeff: 0.0031,
  rollRate: 2.35,
  pitchRate: 1.55,
  maxRoll: 1.08,           // ~62 deg max bank
  maxPitchUp: 0.56,        // ~32 deg climb
  maxPitchDown: -0.62,     // ~35 deg dive
  turnFactor: 1.18,
  rollAutoLevel: 1.05,
  pitchAutoLevel: 0.48,
  minControlAuthority: 0.58, // controls remain responsive even at low speeds
  fuelIdleBurn: 0.34,      // % per second at idle
  fuelThrottleBurn: 1.52,  // extra % per second at full throttle
  ceilingAlt: 520,         // soft service ceiling in meters (~1700 ft)
  runwaySafeRoll: 0.34,    // ~19.5 deg max bank at touchdown
  runwaySafeSink: 9.5,     // m/s vertical sink speed for clean touchdown
  gearHeight: 1.7,         // aircraft belly-to-wheel clearance
};

export const CAMERA = {
  fovDegrees: 62,
  nearClip: 3.5,
  farClip: 3800,
  followDist: 23,
  followHeight: 6.2,
  lookAhead: 46,
  yawLag: 6.5,
  pitchLag: 5.5,
  rollLag: 6.2,
  horizonRollRatio: 0.42,
  horizonPitchRatio: 0.72,
};

export const WORLD = {
  archipelagoRadius: 2300,
  ringRadius: 21,
  ringCaptureRadius: 27,
  ringDepthTolerance: 24,
  runwayWidth: 42,
  runwayLength: 420,
  runwayAltitude: 4.5,
  cloudCount: 28,
  islandCount: 15,
};

export const SCORING = {
  ringBase: 300,
  ringBullseye: 150,
  landingClean: 1000,
  landingCenterlineMax: 300,
  landingSoftTouchMax: 250,
  timeBonusPerSec: 8,
  fuelBonusPerPct: 12,
  damagePenaltyPerPct: 15,
};

export const WEATHER_PALETTES = {
  morning: {
    name: 'CLEAR MORNING',
    skyTop: '#164d8f',
    skyMid: '#3c90d6',
    skyHorizon: '#d9eff8',
    hazeColor: 'rgba(205, 236, 250, 0.42)',
    sunColor: '#fff8d4',
    sunGlow: 'rgba(255, 224, 145, 0.55)',
    seaFar: '#1b6d9c',
    seaMid: '#1282a6',
    seaNear: '#0b5e7c',
    foamColor: 'rgba(235, 252, 255, 0.65)',
    cloudLight: '#ffffff',
    cloudShade: '#bfd3e8',
    cloudShadow: 'rgba(11, 41, 68, 0.24)',
    sunDir: { x: 0.52, y: 0.48, z: 0.71 },
    rainIntensity: 0,
    ambientTint: null,
  },
  afternoon: {
    name: 'GOLDEN COAST',
    skyTop: '#1f427a',
    skyMid: '#4f86b8',
    skyHorizon: '#f8d39f',
    hazeColor: 'rgba(249, 206, 152, 0.38)',
    sunColor: '#fff1b8',
    sunGlow: 'rgba(255, 186, 94, 0.62)',
    seaFar: '#1d5b86',
    seaMid: '#176e8c',
    seaNear: '#0d4a66',
    foamColor: 'rgba(255, 245, 225, 0.6)',
    cloudLight: '#fff4e0',
    cloudShade: '#c6a59e',
    cloudShadow: 'rgba(18, 34, 58, 0.26)',
    sunDir: { x: -0.46, y: 0.36, z: 0.81 },
    rainIntensity: 0,
    ambientTint: 'rgba(255, 185, 95, 0.05)',
  },
  storm: {
    name: 'SQUALL DUSK',
    skyTop: '#1a2338',
    skyMid: '#3a4966',
    skyHorizon: '#c9885b',
    hazeColor: 'rgba(148, 114, 96, 0.36)',
    sunColor: '#ffbe78',
    sunGlow: 'rgba(244, 146, 72, 0.52)',
    seaFar: '#1c354c',
    seaMid: '#17384d',
    seaNear: '#0d2233',
    foamColor: 'rgba(205, 222, 232, 0.52)',
    cloudLight: '#c8b8b2',
    cloudShade: '#3d485e',
    cloudShadow: 'rgba(10, 18, 30, 0.34)',
    sunDir: { x: 0.42, y: 0.24, z: 0.87 },
    rainIntensity: 0.85,
    ambientTint: 'rgba(24, 34, 56, 0.12)',
  },
};
