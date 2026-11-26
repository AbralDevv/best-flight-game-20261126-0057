// Procedural archipelago generator: islands with 3D faceted terrain, beaches, reefs, trees,
// coastal lighthouse, runway airstrip with PAPI lights, volumetric cloud clusters, and mission rings.

import { WORLD } from './config.js';
import { createRng } from './random.js';

function normalizeAngle(rad) {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** Build a single faceted island with lagoon, beach, terraced green slopes, peak, and trees. */
function buildIsland(rng, cx, cz, radius, maxHeight, options = {}) {
  const sectors = options.sectors || 14;
  const lobes = [];
  const lobeCount = options.isRunwayIsland ? 2 : 3;
  for (let i = 0; i < lobeCount; i += 1) {
    lobes.push({
      freq: i + 2,
      phase: rng.range(0, Math.PI * 2),
      amp: options.isRunwayIsland ? 0.08 : rng.range(0.08, 0.2),
    });
  }

  const stretchX = options.stretchX ?? rng.range(0.82, 1.25);
  const stretchZ = options.stretchZ ?? rng.range(0.85, 1.32);
  const rotation = options.rotation ?? rng.range(0, Math.PI * 2);
  const cosR = Math.cos(rotation);
  const sinR = Math.sin(rotation);
  const peakOffsetX = options.isRunwayIsland ? radius * 0.44 : rng.range(-0.18, 0.18) * radius;
  const peakOffsetZ = options.isRunwayIsland ? radius * 0.18 : rng.range(-0.18, 0.18) * radius;

  function shapeRadius(angle) {
    let mod = 1;
    for (let i = 0; i < lobes.length; i += 1) {
      mod += Math.sin(angle * lobes[i].freq + lobes[i].phase) * lobes[i].amp;
    }
    return radius * Math.max(0.62, mod);
  }

  function localPoint(angle, rFrac, y) {
    const r = shapeRadius(angle) * rFrac;
    const lx = Math.cos(angle) * r * stretchX;
    const lz = Math.sin(angle) * r * stretchZ;
    return {
      x: cx + lx * cosR - lz * sinR,
      y,
      z: cz + lx * sinR + lz * cosR,
    };
  }

  const lagoonRing = [];
  const beachRing = [];
  const midRing = [];
  const ridgeRing = [];
  const peak = {
    x: cx + peakOffsetX * cosR - peakOffsetZ * sinR,
    y: maxHeight,
    z: cz + peakOffsetX * sinR + peakOffsetZ * cosR,
  };

  for (let i = 0; i < sectors; i += 1) {
    const angle = (i / sectors) * Math.PI * 2;
    lagoonRing.push(localPoint(angle, 1.26, 0.15));
    beachRing.push(localPoint(angle, 1.0, 0.7));
    const slopeNoise = 0.88 + 0.24 * Math.sin(angle * 3 + lobes[0].phase);
    const midY = options.isRunwayIsland
      ? WORLD.runwayAltitude
      : Math.max(4, maxHeight * 0.36 * slopeNoise);
    const ridgeY = options.isRunwayIsland
      ? Math.max(WORLD.runwayAltitude + 2, maxHeight * (Math.cos(angle) > 0.15 ? 0.72 : 0.2))
      : Math.max(8, maxHeight * 0.74 * slopeNoise);
    midRing.push(localPoint(angle, 0.76, midY));
    ridgeRing.push(localPoint(angle, 0.42, ridgeY));
  }

  // Precompute shaded low-poly facets (triangles/quads) for fast 3D rendering.
  const facets = [];
  for (let i = 0; i < sectors; i += 1) {
    const j = (i + 1) % sectors;
    // Beach band
    facets.push({
      kind: 'beach',
      verts: [beachRing[i], beachRing[j], midRing[j], midRing[i]],
    });
    // Lower lush vegetation band
    facets.push({
      kind: 'grass',
      verts: [midRing[i], midRing[j], ridgeRing[j], ridgeRing[i]],
    });
    // Upper ridge / rocky peak
    facets.push({
      kind: maxHeight > 52 ? 'rock' : 'highland',
      verts: [ridgeRing[i], ridgeRing[j], peak],
    });
  }

  // Compute unit normals and centers for Lambert shading and depth sorting.
  for (let i = 0; i < facets.length; i += 1) {
    const f = facets[i];
    const v0 = f.verts[0];
    const v1 = f.verts[1];
    const v2 = f.verts[2];
    const ax = v1.x - v0.x;
    const ay = v1.y - v0.y;
    const az = v1.z - v0.z;
    const bx = v2.x - v0.x;
    const by = v2.y - v0.y;
    const bz = v2.z - v0.z;
    let nx = ay * bz - az * by;
    let ny = az * bx - ax * bz;
    let nz = ax * by - ay * bx;
    if (ny < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    const len = Math.hypot(nx, ny, nz) || 1;
    f.nx = nx / len;
    f.ny = ny / len;
    f.nz = nz / len;
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (let k = 0; k < f.verts.length; k += 1) {
      sx += f.verts[k].x;
      sy += f.verts[k].y;
      sz += f.verts[k].z;
    }
    f.cx = sx / f.verts.length;
    f.cy = sy / f.verts.length;
    f.cz = sz / f.verts.length;
  }

  // Populate stylized island trees outside any flat runway zone.
  const trees = [];
  const treeCount = options.isRunwayIsland ? 14 : Math.min(22, Math.floor(radius / 12));
  for (let i = 0; i < treeCount; i += 1) {
    const angle = rng.range(0, Math.PI * 2);
    const frac = rng.range(0.28, 0.8);
    if (options.isRunwayIsland && Math.abs(Math.cos(angle)) < 0.45) continue;
    const baseY = options.isRunwayIsland
      ? WORLD.runwayAltitude + (Math.cos(angle) > 0.25 ? rng.range(4, maxHeight * 0.55) : 1.5)
      : maxHeight * (1 - frac * 0.82) * 0.72 + 2;
    const pt = localPoint(angle, frac, baseY);
    trees.push({
      x: pt.x,
      y: pt.y,
      z: pt.z,
      height: rng.range(9, 17),
      radius: rng.range(5, 9.5),
      shade: rng.range(0.84, 1.15),
    });
  }

  return {
    x: cx,
    z: cz,
    radius,
    boundingRadius: radius * Math.max(stretchX, stretchZ) * 1.35,
    maxHeight,
    stretchX,
    stretchZ,
    rotation,
    cosR,
    sinR,
    isRunwayIsland: Boolean(options.isRunwayIsland),
    lagoonRing,
    beachRing,
    midRing,
    facets,
    trees,
    shapeRadius,
  };
}

/** Create the main coastal airstrip, PAPI glide lights, hangar, control tower, and lighthouse. */
function buildRunway(cx, cz, heading, name) {
  const sinH = Math.sin(heading);
  const cosH = Math.cos(heading);
  const halfL = WORLD.runwayLength * 0.5;
  const halfW = WORLD.runwayWidth * 0.5;
  const y = WORLD.runwayAltitude;

  function toWorld(lateral, along, elev = 0) {
    return {
      x: cx + lateral * cosH + along * sinH,
      y: y + elev,
      z: cz - lateral * sinH + along * cosH,
    };
  }

  const corners = [
    toWorld(-halfW, -halfL),
    toWorld(halfW, -halfL),
    toWorld(halfW, halfL),
    toWorld(-halfW, halfL),
  ];

  const shoulderCorners = [
    toWorld(-halfW - 8, -halfL - 12, -0.15),
    toWorld(halfW + 8, -halfL - 12, -0.15),
    toWorld(halfW + 8, halfL + 12, -0.15),
    toWorld(-halfW - 8, halfL + 12, -0.15),
  ];

  // Centerline dashes
  const dashes = [];
  for (let along = -halfL + 42; along <= halfL - 52; along += 34) {
    dashes.push([
      toWorld(-1.1, along, 0.08),
      toWorld(1.1, along, 0.08),
      toWorld(1.1, along + 18, 0.08),
      toWorld(-1.1, along + 18, 0.08),
    ]);
  }

  // Threshold piano-key bars on both ends
  const thresholdBars = [];
  for (const endSign of [-1, 1]) {
    const baseAlong = endSign * (halfL - 22);
    for (let lane = -3; lane <= 3; lane += 1) {
      if (lane === 0) continue;
      const lat = lane * 4.7;
      thresholdBars.push([
        toWorld(lat - 1.3, baseAlong - 9, 0.08),
        toWorld(lat + 1.3, baseAlong - 9, 0.08),
        toWorld(lat + 1.3, baseAlong + 9, 0.08),
        toWorld(lat - 1.3, baseAlong + 9, 0.08),
      ]);
    }
  }

  // Runway edge lights
  const edgeLights = [];
  for (let along = -halfL; along <= halfL; along += 42) {
    const isEnd = Math.abs(along) >= halfL - 5;
    edgeLights.push({
      pos: toWorld(-halfW - 2.2, along, 0.8),
      color: along < -halfL + 5 ? '#38ff98' : along > halfL - 5 ? '#ff5454' : '#ffe696',
      end: isEnd,
    });
    edgeLights.push({
      pos: toWorld(halfW + 2.2, along, 0.8),
      color: along < -halfL + 5 ? '#38ff98' : along > halfL - 5 ? '#ff5454' : '#ffe696',
      end: isEnd,
    });
  }

  // 4 PAPI glide-slope indicator lights beside the approach threshold
  const papiLights = [];
  for (let i = 0; i < 4; i += 1) {
    papiLights.push({
      pos: toWorld(-halfW - 14 - i * 5.2, -halfL + 52, 1.3),
      thresholdAngleDeg: 3.1 + i * 0.75, // outer lights turn red as you drop below glideslope
    });
  }

  const structures = [
    {
      kind: 'hangar',
      pos: toWorld(halfW + 34, -20, 0),
      width: 28,
      depth: 38,
      height: 12,
      heading,
    },
    {
      kind: 'tower',
      pos: toWorld(halfW + 32, 46, 0),
      width: 11,
      depth: 11,
      height: 24,
      heading,
    },
    {
      kind: 'windsock',
      pos: toWorld(-halfW - 22, -halfL + 110, 0),
      height: 11,
    },
    {
      kind: 'lighthouse',
      pos: toWorld(halfW + 82, halfL + 42, 4),
      height: 36,
      radius: 6.5,
    },
  ];

  return {
    name,
    x: cx,
    y,
    z: cz,
    heading,
    sinH,
    cosH,
    length: WORLD.runwayLength,
    width: WORLD.runwayWidth,
    thresholdPos: toWorld(0, -halfL + 26, 0),
    corners,
    shoulderCorners,
    dashes,
    thresholdBars,
    edgeLights,
    papiLights,
    structures,
    toWorld,
  };
}

/** Generate mission-specific ring courses integrated directly with the archipelago & runway. */
function buildMissionCourse(mission, rng) {
  const rings = [];
  let runwayCenter = { x: 40, z: 640 };

  if (mission.id === 'ring-run') {
    // Sweeping coastal archipelago slalom; runway island is visible ahead-right from start!
    const waypoints = [
      { x: 18, y: 102, z: 135, yaw: 0.08 },
      { x: 145, y: 92, z: 455, yaw: 0.42 },
      { x: 385, y: 112, z: 755, yaw: 0.78 },
      { x: 520, y: 84, z: 1110, yaw: -0.18 },
      { x: 235, y: 96, z: 1390, yaw: -0.95 },
      { x: -115, y: 88, z: 1230, yaw: -1.42 },
    ];
    runwayCenter = { x: -125, z: 490 };
    for (let i = 0; i < waypoints.length; i += 1) {
      const wp = waypoints[i];
      rings.push({
        id: i + 1,
        x: wp.x + rng.range(-12, 12),
        y: wp.y + rng.range(-5, 5),
        z: wp.z + rng.range(-10, 10),
        yaw: wp.yaw,
        radius: WORLD.ringRadius,
        cleared: false,
        pulsePhase: i * 0.9,
      });
    }
  } else if (mission.id === 'island-hop') {
    // Scenic final approach corridor straight into Kestrel Atoll Runway.
    runwayCenter = { x: 0, z: 760 };
    const waypoints = [
      { x: -16, y: 112, z: 45, yaw: 0.05 },
      { x: 0, y: 58, z: 345, yaw: 0.0 },
    ];
    for (let i = 0; i < waypoints.length; i += 1) {
      const wp = waypoints[i];
      rings.push({
        id: i + 1,
        x: wp.x,
        y: wp.y,
        z: wp.z,
        yaw: wp.yaw,
        radius: WORLD.ringRadius + 2,
        cleared: false,
        pulsePhase: i * 1.1,
      });
    }
  } else {
    // Storm Courier: 5 dramatic storm rings curving back toward an illuminated coastal runway!
    runwayCenter = { x: 55, z: 1140 };
    const waypoints = [
      { x: -20, y: 118, z: 20, yaw: 0.16 },
      { x: 110, y: 98, z: 330, yaw: 0.34 },
      { x: 195, y: 84, z: 620, yaw: -0.22 },
      { x: 112, y: 66, z: 815, yaw: -0.18 },
      { x: 58, y: 46, z: 910, yaw: 0.04 },
    ];
    for (let i = 0; i < waypoints.length; i += 1) {
      const wp = waypoints[i];
      rings.push({
        id: i + 1,
        x: wp.x + rng.range(-6, 6),
        y: wp.y,
        z: wp.z,
        yaw: wp.yaw,
        radius: WORLD.ringRadius + 1,
        cleared: false,
        pulsePhase: i * 0.85,
      });
    }
  }

  return { rings, runwayCenter };
}

/** Generate complete deterministic archipelago world for a mission and seed. */
export function createWorld(mission, seed = 1) {
  const rng = createRng(seed * 997 + mission.number * 131);
  const { rings, runwayCenter } = buildMissionCourse(mission, rng);

  const runway = buildRunway(
    runwayCenter.x,
    runwayCenter.z,
    mission.runwayHeading,
    mission.id === 'storm-courier' ? 'STORM POINT STRIP 04' : 'KESTREL ATOLL RWY 09',
  );

  const islands = [];

  // 1. Primary Runway Island: wide plateau supporting the tarmac + scenic coastal bluff on the east flank.
  islands.push(
    buildIsland(rng, runway.x + 28, runway.z, 275, 42, {
      isRunwayIsland: true,
      stretchX: 0.92,
      stretchZ: 1.18,
      rotation: runway.heading,
      sectors: 16,
    }),
  );

  // 2. Hero foreground & scenic islands placed along the flight path so every vista is rich with recognizable terrain.
  const heroSpots = [
    { x: 225, z: 240, r: 155, h: 68 },
    { x: -290, z: 160, r: 165, h: 74 },
    { x: 470, z: 640, r: 195, h: 92 },
    { x: -340, z: 860, r: 175, h: 78 },
    { x: 310, z: 1280, r: 210, h: 96 },
    { x: -240, z: 1410, r: 185, h: 82 },
    { x: 640, z: 1080, r: 180, h: 86 },
  ];

  for (let i = 0; i < heroSpots.length; i += 1) {
    const spot = heroSpots[i];
    const distToRw = Math.hypot(spot.x - runway.x, spot.z - runway.z);
    if (distToRw < 340) continue;
    islands.push(
      buildIsland(rng, spot.x + rng.range(-25, 25), spot.z + rng.range(-25, 25), spot.r, spot.h),
    );
  }

  // 3. Outer archipelago islands filling the horizon in every direction.
  let attempts = 0;
  while (islands.length < WORLD.islandCount && attempts < 90) {
    attempts += 1;
    const angle = rng.range(0, Math.PI * 2);
    const dist = rng.range(520, WORLD.archipelagoRadius);
    const ix = Math.cos(angle) * dist + 80;
    const iz = Math.sin(angle) * dist + 580;
    const r = rng.range(115, 210);
    let overlaps = false;
    for (let k = 0; k < islands.length; k += 1) {
      const other = islands[k];
      if (Math.hypot(ix - other.x, iz - other.z) < r + other.radius + 95) {
        overlaps = true;
        break;
      }
    }
    if (overlaps) continue;
    islands.push(buildIsland(rng, ix, iz, r, rng.range(36, 98)));
  }

  // 4. Layered volumetric cumulus cloud clusters (with ground shadow footprints).
  const clouds = [];
  for (let i = 0; i < WORLD.cloudCount; i += 1) {
    const cx = rng.range(-1550, 1750);
    const cz = rng.range(-550, 2200);
    const cy = mission.weather === 'storm' ? rng.range(230, 340) : rng.range(250, 410);
    const baseRadius = rng.range(62, 128);
    const puffs = [];
    const puffCount = rng.int(4, 6);
    for (let p = 0; p < puffCount; p += 1) {
      puffs.push({
        ox: rng.range(-baseRadius * 0.9, baseRadius * 0.9),
        oy: rng.range(-baseRadius * 0.16, baseRadius * 0.28),
        oz: rng.range(-baseRadius * 0.5, baseRadius * 0.5),
        r: baseRadius * rng.range(0.45, 0.78),
      });
    }
    clouds.push({
      x: cx,
      y: cy,
      z: cz,
      shadowRadius: baseRadius * 1.15,
      driftX: Math.sin(mission.windDir) * Math.max(3, mission.windSpeed * 0.8),
      driftZ: Math.cos(mission.windDir) * Math.max(3, mission.windSpeed * 0.8),
      puffs,
    });
  }

  // 5. Sea buoys & sailboats for scale cues on the water.
  const boats = [];
  for (let i = 0; i < 10; i += 1) {
    const bx = rng.range(-520, 680);
    const bz = rng.range(-120, 1380);
    let onLand = false;
    for (let k = 0; k < islands.length; k += 1) {
      if (Math.hypot(bx - islands[k].x, bz - islands[k].z) < islands[k].boundingRadius + 35) {
        onLand = true;
        break;
      }
    }
    if (onLand) continue;
    boats.push({
      x: bx,
      z: bz,
      heading: rng.range(0, Math.PI * 2),
      speed: rng.range(2.2, 4.5),
      sailColor: rng.pick(['#fff9ee', '#ff7b54', '#ffd166', '#8ecae6']),
    });
  }

  return {
    seed,
    mission,
    runway,
    islands,
    rings,
    clouds,
    boats,
    particles: [],
    time: 0,
    windGustPhase: rng.range(0, Math.PI * 2),
    currentWindX: Math.sin(mission.windDir) * mission.windSpeed,
    currentWindZ: Math.cos(mission.windDir) * mission.windSpeed,
    currentWindSpeed: mission.windSpeed,
  };
}

/** Query local runway coordinates (lateral offset, along offset) for any world (x, z). */
export function getRunwayLocal(runway, x, z) {
  const dx = x - runway.x;
  const dz = z - runway.z;
  const lateral = dx * runway.cosH - dz * runway.sinH;
  const along = dx * runway.sinH + dz * runway.cosH;
  return { lateral, along };
}

/** Whether (x, z) lies inside the paved runway surface (with optional margin). */
export function isOverRunway(runway, x, z, margin = 0) {
  const { lateral, along } = getRunwayLocal(runway, x, z);
  return (
    Math.abs(lateral) <= runway.width * 0.5 + margin &&
    Math.abs(along) <= runway.length * 0.5 + margin
  );
}

/** Exact terrain elevation at (x, z) in meters above sea level (0 = open ocean). */
export function getTerrainHeight(world, x, z) {
  // Runway deck and apron are guaranteed flat at WORLD.runwayAltitude.
  if (isOverRunway(world.runway, x, z, 26)) {
    return WORLD.runwayAltitude;
  }

  let bestH = 0;
  for (let i = 0; i < world.islands.length; i += 1) {
    const isl = world.islands[i];
    const dx = x - isl.x;
    const dz = z - isl.z;
    if (dx * dx + dz * dz > isl.boundingRadius * isl.boundingRadius) continue;

    // Transform into island's unrotated ellipse coordinates
    const lx = (dx * isl.cosR + dz * isl.sinR) / isl.stretchX;
    const lz = (-dx * isl.sinR + dz * isl.cosR) / isl.stretchZ;
    const dist = Math.hypot(lx, lz);
    const angle = Math.atan2(lz, lx);
    const edgeR = isl.shapeRadius(angle);
    if (dist >= edgeR) continue;

    const frac = dist / edgeR;
    let h;
    if (isl.isRunwayIsland) {
      // Flat plateau on runway half, gentle scenic bluff on east side
      const bluff = Math.max(0, Math.cos(angle) - 0.15) * (1 - frac);
      h = WORLD.runwayAltitude + bluff * isl.maxHeight * 0.85;
    } else if (frac > 0.76) {
      const t = (1 - frac) / 0.24;
      h = 0.7 + t * Math.max(3.5, isl.maxHeight * 0.34);
    } else {
      const t = 1 - frac / 0.76;
      h = Math.max(4, isl.maxHeight * (0.34 + 0.66 * Math.pow(t, 0.85)));
    }
    if (h > bestH) bestH = h;
  }
  return bestH;
}

/** Advance dynamic world elements: wind gusts, clouds, boats, and particles. */
export function stepWorld(world, dt) {
  world.time += dt;
  const m = world.mission;

  // Dynamic wind gusts (especially palpable in Storm Courier)
  const gust =
    Math.sin(world.time * 0.75 + world.windGustPhase) * m.gustStrength +
    Math.sin(world.time * 1.9 + world.windGustPhase * 1.7) * m.gustStrength * 0.45;
  const dirShift = Math.sin(world.time * 0.42 + world.windGustPhase) * 0.18;
  const speed = Math.max(0, m.windSpeed + gust);
  const dir = normalizeAngle(m.windDir + dirShift);
  world.currentWindSpeed = speed;
  world.currentWindX = Math.sin(dir) * speed;
  world.currentWindZ = Math.cos(dir) * speed;

  for (let i = 0; i < world.clouds.length; i += 1) {
    const c = world.clouds[i];
    c.x += c.driftX * dt;
    c.z += c.driftZ * dt;
    if (c.x > 2100) c.x -= 4200;
    if (c.x < -2100) c.x += 4200;
    if (c.z > 2500) c.z -= 3300;
    if (c.z < -800) c.z += 3300;
  }

  for (let i = 0; i < world.boats.length; i += 1) {
    const b = world.boats[i];
    b.x += Math.sin(b.heading) * b.speed * dt;
    b.z += Math.cos(b.heading) * b.speed * dt;
    if (Math.hypot(b.x, b.z - 600) > 1500) b.heading = normalizeAngle(b.heading + Math.PI);
  }

  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.age += dt;
    if (p.age >= p.life) {
      world.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.vy += (p.gravity || 0) * dt;
  }
}

export function spawnRingBurst(world, ring) {
  for (let i = 0; i < 22; i += 1) {
    const angle = (i / 22) * Math.PI * 2;
    const speed = 16 + (i % 3) * 9;
    const cosY = Math.cos(ring.yaw);
    const sinY = Math.sin(ring.yaw);
    const lx = Math.cos(angle) * ring.radius * 0.85;
    const ly = Math.sin(angle) * ring.radius * 0.85;
    world.particles.push({
      x: ring.x + lx * cosY,
      y: ring.y + ly,
      z: ring.z - lx * sinY,
      vx: Math.cos(angle) * speed * cosY,
      vy: Math.sin(angle) * speed,
      vz: -Math.cos(angle) * speed * sinY,
      size: 3.4,
      color: i % 2 === 0 ? '#ffd86b' : '#6df0ff',
      age: 0,
      life: 0.72,
      gravity: -2.5,
    });
  }
}

export function spawnSmokePuff(world, x, y, z, count = 6, color = '#e6eef5') {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + world.time;
    world.particles.push({
      x: x + Math.cos(angle) * 1.4,
      y: y + 0.5,
      z: z + Math.sin(angle) * 1.4,
      vx: Math.cos(angle) * 4.5,
      vy: 1.8 + (i % 3) * 0.9,
      vz: Math.sin(angle) * 4.5,
      size: 2.6 + (i % 2) * 1.2,
      color,
      age: 0,
      life: 0.65,
      gravity: -0.4,
    });
  }
}
