// Flight dynamics model for the Kestrel-4 bush courier aircraft:
// lift, drag, throttle, fuel burn, coordinated bank-turns, wind drift, stall recovery,
// runway touchdown/rollout, hull damage, and swept ring intersection.

import { FLIGHT, MS_TO_KNOTS, WORLD } from './config.js';
import { getRunwayLocal, getTerrainHeight, isOverRunway, spawnSmokePuff } from './world.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function normalizeAngle(rad) {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createPlane(mission) {
  const start = mission.startPos;
  return {
    x: start.x,
    y: start.y,
    z: start.z,
    vx: Math.sin(mission.startYaw) * mission.startSpeed,
    vy: 0,
    vz: Math.cos(mission.startYaw) * mission.startSpeed,
    yaw: mission.startYaw,
    pitch: -0.02,
    roll: 0,
    speed: mission.startSpeed,
    throttle: mission.startThrottle,
    airbrake: false,
    aileronInput: 0,
    elevatorInput: 0,
    propAngle: 0,
    fuel: mission.startingFuel,
    fuelBurnRate: 0,
    health: 100,
    agl: start.y,
    groundHeight: 0,
    onGround: false,
    touchdownRecorded: false,
    landingMetrics: null,
    stalling: false,
    lowFuelWarn: false,
    terrainWarn: false,
    overSpeedWarn: false,
    crashed: false,
    crashCause: '',
    landedStopped: false,
    wingtipTrails: [[], []],
    damageFlash: 0,
    scrapeCooldown: 0,
    alertText: '',
    alertTimer: 0,
  };
}

function setAlert(plane, text, duration = 2.4) {
  plane.alertText = text;
  plane.alertTimer = duration;
}

function recordTrailPoint(trail, x, y, z, alpha) {
  trail.push({ x, y, z, alpha });
  if (trail.length > 26) trail.shift();
}

/**
 * Advance aircraft physics by `dt` seconds given pilot controls and world state.
 * Returns an events object describing rings cleared, touchdowns, damage, or crash.
 */
export function stepPlane(plane, controls, world, dt) {
  const events = {
    ringCaptured: null,
    touchdown: false,
    hardHit: false,
    crashed: false,
    landed: false,
    damageTaken: 0,
  };

  if (plane.crashed) return events;

  const prevX = plane.x;
  const prevY = plane.y;
  const prevZ = plane.z;

  plane.damageFlash = Math.max(0, plane.damageFlash - dt * 2.2);
  plane.scrapeCooldown = Math.max(0, plane.scrapeCooldown - dt);
  if (plane.alertTimer > 0) plane.alertTimer = Math.max(0, plane.alertTimer - dt);

  // Throttle adjustment (Shift/E up, Ctrl/Q down)
  if (controls.throttleDelta !== 0) {
    plane.throttle = clamp(plane.throttle + controls.throttleDelta * 0.58 * dt, 0, 1);
  }
  plane.airbrake = Boolean(controls.airbrake);

  // Fuel consumption rewards disciplined throttle settings
  const hasFuel = plane.fuel > 0;
  if (hasFuel && !plane.landedStopped) {
    const burn =
      (FLIGHT.fuelIdleBurn + FLIGHT.fuelThrottleBurn * Math.pow(plane.throttle, 1.35)) *
      (plane.onGround ? 0.35 : 1);
    plane.fuelBurnRate = burn;
    plane.fuel = Math.max(0, plane.fuel - burn * dt);
    if (plane.fuel === 0) {
      setAlert(plane, 'FUEL EXHAUSTED — ENGINE FLAMEOUT!', 4.0);
    }
  } else {
    plane.fuelBurnRate = 0;
  }

  // Controls respond across the full speed envelope (with a guaranteed floor at low speed)
  const speedRatio = clamp((plane.speed - 14) / 42, 0, 1);
  const authority = FLIGHT.minControlAuthority + (1 - FLIGHT.minControlAuthority) * speedRatio;

  const targetAileron = clamp(controls.roll, -1, 1);
  const targetElevator = clamp(controls.pitch, -1, 1);
  plane.aileronInput += (targetAileron - plane.aileronInput) * Math.min(1, dt * 12);
  plane.elevatorInput += (targetElevator - plane.elevatorInput) * Math.min(1, dt * 12);

  if (plane.onGround) {
    // Runway rollout & steering physics
    plane.roll += (0 - plane.roll) * Math.min(1, dt * 8);
    plane.pitch += (0.015 - plane.pitch) * Math.min(1, dt * 6);
    plane.yaw = normalizeAngle(plane.yaw + plane.aileronInput * 0.65 * dt);

    const thrust = plane.fuel > 0 ? plane.throttle * FLIGHT.maxThrust * 0.55 : 0;
    const brakeDecel = (plane.airbrake ? 22 : 9.5) + (plane.throttle < 0.12 ? 8.5 : 0);
    const rollingDrag = 0.008 * plane.speed * plane.speed;
    plane.speed = Math.max(0, plane.speed + (thrust - brakeDecel - rollingDrag) * dt);

    // Allow taking off again only if pilot intentionally advances high throttle and pulls back
    if (plane.throttle > 0.78 && plane.speed > 42 && plane.elevatorInput > 0.45 && !plane.touchdownRecorded) {
      plane.onGround = false;
      plane.pitch = 0.16;
    }

    plane.vx = Math.sin(plane.yaw) * plane.speed;
    plane.vz = Math.cos(plane.yaw) * plane.speed;
    plane.vy = 0;
    plane.x += plane.vx * dt;
    plane.z += plane.vz * dt;

    const gh = getTerrainHeight(world, plane.x, plane.z);
    plane.groundHeight = gh;
    plane.y = gh + FLIGHT.gearHeight;
    plane.agl = 0;

    // Check if aircraft rolled off the runway at speed
    const onStrip = isOverRunway(world.runway, plane.x, plane.z, 5);
    if (!onStrip && plane.speed > 18) {
      if (gh <= 0.4) {
        plane.crashed = true;
        plane.crashCause = 'OVERRAN RUNWAY INTO OPEN SEA';
        events.crashed = true;
        return events;
      }
      plane.speed = Math.max(0, plane.speed - 28 * dt);
      if (plane.scrapeCooldown <= 0) {
        plane.health = Math.max(0, plane.health - 12);
        plane.damageFlash = 0.85;
        plane.scrapeCooldown = 0.65;
        events.damageTaken += 12;
        setAlert(plane, 'OFF-RUNWAY EXCURSION — ROUGH GROUND', 1.8);
        if (plane.health <= 0) {
          plane.crashed = true;
          plane.crashCause = 'AIRFRAME LOST IN RUNWAY EXCURSION';
          events.crashed = true;
          return events;
        }
      }
    }

    if (plane.speed > 6 && Math.floor(world.time * 14) !== Math.floor((world.time - dt) * 14)) {
      spawnSmokePuff(world, plane.x, gh + 0.3, plane.z, 2, '#d8e3ec');
    }

    if (plane.touchdownRecorded && plane.speed <= 8.5) {
      plane.speed = 0;
      plane.landedStopped = true;
      events.landed = true;
    }
  } else {
    // Airborne aerodynamics
    const gustTurbulence =
      world.mission.gustStrength > 1.5
        ? Math.sin(world.time * 2.9 + plane.z * 0.015) * 0.085 * (world.mission.gustStrength / 3.4)
        : 0;

    // Roll dynamics with smooth self-leveling when neutral
    if (Math.abs(targetAileron) > 0.03) {
      plane.roll = clamp(
        plane.roll + targetAileron * FLIGHT.rollRate * authority * dt,
        -FLIGHT.maxRoll,
        FLIGHT.maxRoll,
      );
    } else {
      plane.roll += (0 - plane.roll) * Math.min(1, FLIGHT.rollAutoLevel * dt);
    }
    plane.roll = clamp(plane.roll + gustTurbulence * dt, -FLIGHT.maxRoll, FLIGHT.maxRoll);

    // Pitch dynamics with gentle trim stability
    if (Math.abs(targetElevator) > 0.03) {
      plane.pitch = clamp(
        plane.pitch + targetElevator * FLIGHT.pitchRate * authority * dt,
        FLIGHT.maxPitchDown,
        FLIGHT.maxPitchUp,
      );
    } else {
      plane.pitch += (0 - plane.pitch) * Math.min(1, FLIGHT.pitchAutoLevel * dt);
    }

    // Coordinated banked turning: bank angle drives heading turn rate smoothly
    const turnScale = 48 / Math.max(32, plane.speed);
    const yawRate = Math.sin(plane.roll) * FLIGHT.turnFactor * turnScale;
    plane.yaw = normalizeAngle(plane.yaw + yawRate * dt);

    // Longitudinal energy balance: thrust - drag - gravity*sin(pitch)
    const thrust = plane.fuel > 0 ? plane.throttle * FLIGHT.maxThrust : 0;
    const bankDrag = Math.sin(plane.roll) * Math.sin(plane.roll) * FLIGHT.dragInduced;
    const brakeDrag = plane.airbrake ? FLIGHT.dragAirbrake : 0;
    const drag = (FLIGHT.dragBase + bankDrag + brakeDrag) * plane.speed * plane.speed;
    const gravityClimb = FLIGHT.gravity * Math.sin(plane.pitch);

    plane.speed = clamp(
      plane.speed + (thrust - drag - gravityClimb) * dt,
      FLIGHT.minSpeed * 0.72,
      FLIGHT.maxSpeed,
    );

    // Soft service ceiling nudges nose down gently if pilot climbs excessively high
    if (plane.y > FLIGHT.ceilingAlt) {
      plane.pitch -= 0.45 * dt;
    }

    // Lift and stall behavior
    const liftRatio = clamp(
      (plane.speed * plane.speed) / (FLIGHT.stallSpeed * FLIGHT.stallSpeed),
      0.28,
      1.0,
    );
    plane.stalling = plane.speed < FLIGHT.stallSpeed;
    if (plane.stalling) {
      plane.pitch = Math.max(FLIGHT.maxPitchDown, plane.pitch - 0.34 * dt);
    }

    // Bank-induced slight sink unless pilot adds lift (rewards smooth turns)
    const bankSink = (1 - Math.cos(plane.roll)) * 3.1;
    const stallSink = (1 - liftRatio) * 11.5;
    const flapLift = plane.airbrake && plane.speed > 26 ? 1.4 : 0;

    // Velocity in world space including live wind drift
    const cosP = Math.cos(plane.pitch);
    const sinP = Math.sin(plane.pitch);
    const airVx = Math.sin(plane.yaw) * cosP * plane.speed;
    const airVy = sinP * plane.speed - stallSink - bankSink + flapLift;
    const airVz = Math.cos(plane.yaw) * cosP * plane.speed;

    plane.vx = airVx + world.currentWindX * 0.72;
    plane.vy = airVy;
    plane.vz = airVz + world.currentWindZ * 0.72;

    plane.x += plane.vx * dt;
    plane.y += plane.vy * dt;
    plane.z += plane.vz * dt;

    // Keep plane within outer archipelago airspace with soft turn-back guidance
    const distFromCenter = Math.hypot(plane.x, plane.z - 600);
    if (distFromCenter > WORLD.archipelagoRadius + 300) {
      const toCenterYaw = Math.atan2(-plane.x, 600 - plane.z);
      const diff = normalizeAngle(toCenterYaw - plane.yaw);
      plane.yaw = normalizeAngle(plane.yaw + clamp(diff, -1, 1) * 1.1 * dt);
      setAlert(plane, 'ARCHIPELAGO BOUNDARY — TURNING BACK', 1.2);
    }

    // Terrain & runway collision evaluation
    const groundH = getTerrainHeight(world, plane.x, plane.z);
    plane.groundHeight = groundH;
    plane.agl = Math.max(0, plane.y - FLIGHT.gearHeight - groundH);

    // Check swept ring intersection before landing check
    const nextRing = world.rings.find((r) => !r.cleared);
    if (nextRing) {
      const hit = checkSweptRingHit(prevX, prevY, prevZ, plane.x, plane.y, plane.z, nextRing);
      if (hit.captured) {
        nextRing.cleared = true;
        events.ringCaptured = { ring: nextRing, offset: hit.offset };
      }
    }

    // Ground/water contact
    if (plane.y - FLIGHT.gearHeight <= groundH) {
      const sinkRate = Math.max(0, -plane.vy);
      const absRoll = Math.abs(plane.roll);
      const onStrip = isOverRunway(world.runway, plane.x, plane.z, 3);

      if (onStrip) {
        const local = getRunwayLocal(world.runway, plane.x, plane.z);
        const speedSafe = plane.speed <= FLIGHT.landingMaxSpeed;
        const speedSurvivable = plane.speed <= FLIGHT.hardLandingMaxSpeed;
        const attitudeSafe = absRoll <= FLIGHT.runwaySafeRoll && plane.pitch > -0.24;
        const sinkSafe = sinkRate <= FLIGHT.runwaySafeSink;

        if (speedSafe && attitudeSafe && sinkSafe) {
          // Clean runway touchdown!
          plane.onGround = true;
          plane.y = groundH + FLIGHT.gearHeight;
          plane.vy = 0;
          plane.agl = 0;
          plane.touchdownRecorded = true;
          plane.landingMetrics = {
            speed: plane.speed,
            lateralOffset: local.lateral,
            sinkRate,
          };
          events.touchdown = true;
          spawnSmokePuff(world, plane.x, groundH + 0.3, plane.z, 8, '#eef5fa');
          setAlert(plane, 'TOUCHDOWN! HOLD BRAKES TO STOP', 2.6);
        } else if (speedSurvivable && absRoll <= 0.54 && sinkRate <= 16.5) {
          // Hard touchdown — takes hull damage and either settles or bounces
          const speedOver = Math.max(0, plane.speed - FLIGHT.landingMaxSpeed);
          const damage = Math.round(16 + speedOver * 1.15 + Math.max(0, sinkRate - 8) * 2.2);
          plane.health = Math.max(0, plane.health - damage);
          plane.damageFlash = 1.0;
          events.damageTaken += damage;
          events.hardHit = true;
          spawnSmokePuff(world, plane.x, groundH + 0.4, plane.z, 10, '#ffd3a0');

          if (plane.health <= 0) {
            plane.crashed = true;
            plane.crashCause =
              speedOver > 6
                ? `HARD LANDING TOO FAST (${Math.round(plane.speed * MS_TO_KNOTS)} KT)`
                : 'HEAVY SINK IMPACT ON RUNWAY';
            events.crashed = true;
            return events;
          }

          if (plane.speed <= FLIGHT.landingMaxSpeed + 9 && absRoll <= 0.38) {
            plane.onGround = true;
            plane.y = groundH + FLIGHT.gearHeight;
            plane.vy = 0;
            plane.touchdownRecorded = true;
            plane.landingMetrics = {
              speed: plane.speed,
              lateralOffset: local.lateral,
              sinkRate,
            };
            setAlert(plane, `HARD TOUCHDOWN (-${damage}% HULL) — BRAKING`, 2.5);
          } else {
            plane.y = groundH + FLIGHT.gearHeight + 2.5;
            plane.pitch = Math.max(0.12, plane.pitch);
            plane.speed = Math.max(FLIGHT.stallSpeed + 6, plane.speed * 0.84);
            setAlert(
              plane,
              `TOO FAST (${Math.round(plane.speed * MS_TO_KNOTS)} KT) — BOUNCED (-${damage}% HULL)`,
              2.6,
            );
          }
        } else {
          plane.crashed = true;
          if (plane.speed > FLIGHT.hardLandingMaxSpeed) {
            plane.crashCause = `EXCESSIVE LANDING SPEED (${Math.round(plane.speed * MS_TO_KNOTS)} KT > 92 KT LIMIT)`;
          } else if (absRoll > 0.54) {
            plane.crashCause = 'WING STRIKE ON RUNWAY APPROACH';
          } else {
            plane.crashCause = 'NOSE-FIRST IMPACT ON RUNWAY';
          }
          events.crashed = true;
          spawnSmokePuff(world, plane.x, groundH + 0.8, plane.z, 14, '#ff8d5c');
          return events;
        }
      } else if (groundH <= 0.4) {
        // Sea ditching
        plane.y = 0.8;
        plane.crashed = true;
        plane.crashCause =
          plane.fuel <= 0 ? 'FUEL EXHAUSTED — DITCHED IN OPEN SEA' : 'DITCHED IN OPEN SEA';
        events.crashed = true;
        spawnSmokePuff(world, plane.x, 1.0, plane.z, 14, '#c8f2ff');
        return events;
      } else {
        // Off-runway island terrain contact
        if (sinkRate < 6.5 && plane.speed < 48 && plane.health > 34 && plane.scrapeCooldown <= 0) {
          const damage = 32;
          plane.health = Math.max(0, plane.health - damage);
          plane.damageFlash = 1.0;
          plane.scrapeCooldown = 0.8;
          plane.y = groundH + FLIGHT.gearHeight + 4.2;
          plane.pitch = Math.max(0.18, plane.pitch);
          plane.speed = Math.max(FLIGHT.stallSpeed + 5, plane.speed * 0.82);
          events.damageTaken += damage;
          events.hardHit = true;
          spawnSmokePuff(world, plane.x, groundH + 1, plane.z, 10, '#d8c29d');
          setAlert(plane, `OFF-RUNWAY TERRAIN SCRAPE (-${damage}% HULL) — PULL UP!`, 2.6);
        } else {
          plane.y = groundH + 1.0;
          plane.crashed = true;
          plane.crashCause = 'TERRAIN IMPACT ON ISLAND RIDGE';
          events.crashed = true;
          spawnSmokePuff(world, plane.x, groundH + 1.2, plane.z, 14, '#ff9461');
          return events;
        }
      }
    }
  }

  // Propeller rotation & HUD caution flags
  const rpm = plane.fuel > 0 ? 18 + plane.throttle * 44 : Math.max(0, plane.speed * 0.35);
  plane.propAngle = (plane.propAngle + rpm * dt) % (Math.PI * 2);
  plane.lowFuelWarn = plane.fuel < 22;
  plane.overSpeedWarn = plane.speed * MS_TO_KNOTS > 170;
  plane.terrainWarn = !plane.onGround && plane.agl < 22 && plane.vy < -5 && !isOverRunway(world.runway, plane.x, plane.z, 45);

  // Wingtip vapor trails during spirited turns or high speed
  const trailStrength = clamp((Math.abs(plane.roll) - 0.14) * 1.4 + (plane.speed - 52) / 55, 0, 0.85);
  const cosY = Math.cos(plane.yaw);
  const sinY = Math.sin(plane.yaw);
  const cosR = Math.cos(plane.roll);
  const sinR = Math.sin(plane.roll);
  const wingHalf = 7.4;
  if (!plane.onGround && trailStrength > 0.12) {
    for (let side = 0; side < 2; side += 1) {
      const s = side === 0 ? -1 : 1;
      const lx = s * wingHalf * cosR;
      const ly = -s * wingHalf * sinR + 0.9;
      const lz = -1.2;
      const wx = plane.x + lx * cosY + lz * sinY;
      const wy = plane.y + ly;
      const wz = plane.z - lx * sinY + lz * cosY;
      recordTrailPoint(plane.wingtipTrails[side], wx, wy, wz, trailStrength);
    }
  } else {
    for (let side = 0; side < 2; side += 1) {
      if (plane.wingtipTrails[side].length > 0) plane.wingtipTrails[side].shift();
    }
  }

  return events;
}

/** Swept segment distance test so fast passes cleanly register ring captures. */
function checkSweptRingHit(x0, y0, z0, x1, y1, z1, ring) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const lenSq = dx * dx + dy * dy + dz * dz || 1;
  const t = clamp(((ring.x - x0) * dx + (ring.y - y0) * dy + (ring.z - z0) * dz) / lenSq, 0, 1);
  const cx = x0 + dx * t;
  const cy = y0 + dy * t;
  const cz = z0 + dz * t;
  const dist = Math.hypot(cx - ring.x, cy - ring.y, cz - ring.z);
  const maxR = Math.max(WORLD.ringCaptureRadius, ring.radius + 5.5);
  return { captured: dist <= maxR, offset: dist };
}
