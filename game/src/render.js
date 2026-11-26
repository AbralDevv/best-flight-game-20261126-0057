// 2.5D/3D Canvas chase-view renderer for SKYLINE COURIER:
// perspective projection with near-plane polygon clipping, atmospheric sky/sun/glare,
// sunlit ocean with swells, faceted shaded archipelago islands, coastal runway with PAPI lights,
// volumetric clouds + ground shadows, glowing 3D rings, and the articulated Kestrel-4 bush plane.

import { CAMERA, FLIGHT, WEATHER_PALETTES } from './config.js';
import { getTerrainHeight } from './world.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function normalizeAngle(rad) {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixRgb(c1, c2, t) {
  const k = clamp(t, 0, 1);
  const r = Math.round(lerp(c1[0], c2[0], k));
  const g = Math.round(lerp(c1[1], c2[1], k));
  const b = Math.round(lerp(c1[2], c2[2], k));
  return `rgb(${r},${g},${b})`;
}

/** Create smooth chase camera initialized directly behind the aircraft. */
export function createCameraState(plane) {
  return {
    x: plane.x - Math.sin(plane.yaw) * CAMERA.followDist,
    y: plane.y + CAMERA.followHeight,
    z: plane.z - Math.cos(plane.yaw) * CAMERA.followDist,
    yaw: plane.yaw,
    pitch: plane.pitch * CAMERA.horizonPitchRatio - 0.08,
    roll: plane.roll * CAMERA.horizonRollRatio,
  };
}

/** Smoothly advance chase camera so it follows naturally without fighting pilot inputs. */
export function updateCamera(cam, plane, world, dt, snap = false) {
  const targetYaw = plane.yaw;
  const targetPitch = plane.landedStopped
    ? -0.02
    : plane.onGround
      ? -0.08
      : clamp(plane.pitch * CAMERA.horizonPitchRatio - 0.075, -0.45, 0.34);
  const targetRoll = plane.onGround ? 0 : plane.roll * CAMERA.horizonRollRatio;

  if (snap) {
    cam.yaw = targetYaw;
    cam.pitch = targetPitch;
    cam.roll = targetRoll;
  } else {
    const yawDiff = normalizeAngle(targetYaw - cam.yaw);
    cam.yaw = normalizeAngle(cam.yaw + yawDiff * Math.min(1, CAMERA.yawLag * dt));
    cam.pitch += (targetPitch - cam.pitch) * Math.min(1, CAMERA.pitchLag * dt);
    cam.roll += (targetRoll - cam.roll) * Math.min(1, CAMERA.rollLag * dt);
  }

  const speedPull = clamp((plane.speed - 45) * 0.08, -2.5, 4.5);
  const dist = plane.landedStopped ? 21.5 : CAMERA.followDist + speedPull;
  const height = plane.landedStopped
    ? 5.9
    : plane.onGround
      ? 5.6
      : CAMERA.followHeight + clamp(-plane.pitch * 3.5, -1.6, 2.2);

  const sinY = Math.sin(cam.yaw);
  const cosY = Math.cos(cam.yaw);
  const desiredX = plane.x - sinY * dist;
  const desiredZ = plane.z - cosY * dist;
  const terrainAtCam = getTerrainHeight(world, desiredX, desiredZ);
  const desiredY = Math.max(terrainAtCam + 3.2, plane.y + height);

  if (snap) {
    cam.x = desiredX;
    cam.y = desiredY;
    cam.z = desiredZ;
  } else {
    const posRate = Math.min(1, 10.5 * dt);
    cam.x += (desiredX - cam.x) * posRate;
    cam.y += (desiredY - cam.y) * posRate;
    cam.z += (desiredZ - cam.z) * posRate;
  }
}

/** Build right-handed camera basis vectors and focal length for current viewport. */
function buildCameraTransform(cam, width, height) {
  const focal = (height * 0.5) / Math.tan(((CAMERA.fovDegrees * 0.5) * Math.PI) / 180);
  const cosY = Math.cos(cam.yaw);
  const sinY = Math.sin(cam.yaw);
  const cosP = Math.cos(cam.pitch);
  const sinP = Math.sin(cam.pitch);
  const cosR = Math.cos(cam.roll);
  const sinR = Math.sin(cam.roll);

  const fx = sinY * cosP;
  const fy = sinP;
  const fz = cosY * cosP;

  const r0x = cosY;
  const r0y = 0;
  const r0z = -sinY;

  const u0x = -sinY * sinP;
  const u0y = cosP;
  const u0z = -cosY * sinP;

  const rx = r0x * cosR - u0x * sinR;
  const ry = r0y * cosR - u0y * sinR;
  const rz = r0z * cosR - u0z * sinR;

  const ux = u0x * cosR + r0x * sinR;
  const uy = u0y * cosR + r0y * sinR;
  const uz = u0z * cosR + r0z * sinR;

  return {
    x: cam.x,
    y: cam.y,
    z: cam.z,
    yaw: cam.yaw,
    pitch: cam.pitch,
    roll: cam.roll,
    fx, fy, fz,
    rx, ry, rz,
    ux, uy, uz,
    focal,
    cx: width * 0.5,
    cy: height * 0.5,
    width,
    height,
  };
}

/** Transform world point into camera space. */
function toCameraSpace(t, wx, wy, wz) {
  const dx = wx - t.x;
  const dy = wy - t.y;
  const dz = wz - t.z;
  return {
    x: dx * t.rx + dy * t.ry + dz * t.rz,
    y: dx * t.ux + dy * t.uy + dz * t.uz,
    z: dx * t.fx + dy * t.fy + dz * t.fz,
  };
}

/** Project a world point to 2D canvas coordinates; returns null if behind near plane. */
function projectPoint(t, wx, wy, wz) {
  const p = toCameraSpace(t, wx, wy, wz);
  if (p.z <= CAMERA.nearClip) return null;
  const scale = t.focal / p.z;
  return {
    sx: t.cx + p.x * scale,
    sy: t.cy - p.y * scale,
    z: p.z,
    scale,
  };
}

/** Sutherland-Hodgman polygon clip against camera near plane (z >= nearClip), then project to 2D. */
function projectPolygon(t, worldVerts, nearClip = CAMERA.nearClip) {
  const camVerts = [];
  for (let i = 0; i < worldVerts.length; i += 1) {
    const v = worldVerts[i];
    camVerts.push(toCameraSpace(t, v.x, v.y, v.z));
  }

  const clipped = [];
  const count = camVerts.length;
  for (let i = 0; i < count; i += 1) {
    const a = camVerts[i];
    const b = camVerts[(i + 1) % count];
    const aIn = a.z >= nearClip;
    const bIn = b.z >= nearClip;
    if (aIn && bIn) {
      clipped.push(b);
    } else if (aIn && !bIn) {
      const frac = (nearClip - a.z) / (b.z - a.z);
      clipped.push({
        x: a.x + (b.x - a.x) * frac,
        y: a.y + (b.y - a.y) * frac,
        z: nearClip,
      });
    } else if (!aIn && bIn) {
      const frac = (nearClip - a.z) / (b.z - a.z);
      clipped.push({
        x: a.x + (b.x - a.x) * frac,
        y: a.y + (b.y - a.y) * frac,
        z: nearClip,
      });
      clipped.push(b);
    }
  }

  if (clipped.length < 3) return null;
  const pts = [];
  let avgZ = 0;
  for (let i = 0; i < clipped.length; i += 1) {
    const p = clipped[i];
    const scale = t.focal / p.z;
    pts.push({
      sx: t.cx + p.x * scale,
      sy: t.cy - p.y * scale,
    });
    avgZ += p.z;
  }
  return { pts, avgZ: avgZ / clipped.length };
}

function drawProjectedPoly(ctx, proj, fill, stroke = null, lineWidth = 1) {
  if (!proj) return;
  const pts = proj.pts;
  ctx.beginPath();
  ctx.moveTo(pts[0].sx, pts[0].sy);
  for (let i = 1; i < pts.length; i += 1) {
    ctx.lineTo(pts[i].sx, pts[i].sy);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

/** Paint sky dome, tilted sea plane, horizon atmospheric glow, sun disc, glare, and ocean shimmer. */
function drawSkyAndOcean(ctx, t, world, palette) {
  const diag = Math.hypot(t.width, t.height) * 1.45;
  const horizonLocalY = Math.tan(t.pitch) * t.focal;

  ctx.save();
  ctx.translate(t.cx, t.cy);
  ctx.rotate(-t.roll);

  // Sky gradient above horizon
  const skyGrad = ctx.createLinearGradient(0, horizonLocalY - diag * 0.58, 0, horizonLocalY);
  skyGrad.addColorStop(0, palette.skyTop);
  skyGrad.addColorStop(0.58, palette.skyMid);
  skyGrad.addColorStop(1, palette.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-diag, -diag, diag * 2, horizonLocalY + diag + 2);

  // Ocean gradient below horizon
  const seaGrad = ctx.createLinearGradient(0, horizonLocalY, 0, horizonLocalY + diag * 0.58);
  seaGrad.addColorStop(0, palette.seaFar);
  seaGrad.addColorStop(0.32, palette.seaMid);
  seaGrad.addColorStop(1, palette.seaNear);
  ctx.fillStyle = seaGrad;
  ctx.fillRect(-diag, horizonLocalY, diag * 2, diag);

  // Soft horizon atmospheric haze seam
  const hazeGrad = ctx.createLinearGradient(0, horizonLocalY - 42, 0, horizonLocalY + 30);
  hazeGrad.addColorStop(0, 'rgba(255,255,255,0)');
  hazeGrad.addColorStop(0.55, palette.hazeColor);
  hazeGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hazeGrad;
  ctx.fillRect(-diag, horizonLocalY - 42, diag * 2, 72);

  ctx.restore();

  // Sun disc + corona + ocean sun glitter column
  const sd = palette.sunDir;
  const sunWorldX = t.x + sd.x * 2600;
  const sunWorldY = t.y + sd.y * 2600;
  const sunWorldZ = t.z + sd.z * 2600;
  const sunProj = projectPoint(t, sunWorldX, sunWorldY, sunWorldZ);

  if (sunProj && sunProj.sx > -240 && sunProj.sx < t.width + 240 && sunProj.sy > -240 && sunProj.sy < t.height + 240) {
    const glowR = world.mission.weather === 'storm' ? 165 : 225;
    const sunGrad = ctx.createRadialGradient(sunProj.sx, sunProj.sy, 8, sunProj.sx, sunProj.sy, glowR);
    sunGrad.addColorStop(0, palette.sunColor);
    sunGrad.addColorStop(0.14, palette.sunGlow);
    sunGrad.addColorStop(0.55, world.mission.weather === 'storm' ? 'rgba(255,152,78,0.12)' : 'rgba(255,230,165,0.14)');
    sunGrad.addColorStop(1, 'rgba(255,230,165,0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunProj.sx, sunProj.sy, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle hexagonal/circular lens flare beads along sun-to-center axis
    const vx = t.cx - sunProj.sx;
    const vy = t.cy - sunProj.sy;
    const flares = [
      { k: 0.32, r: 18, a: 0.12, c: '#ffe7ad' },
      { k: 0.56, r: 11, a: 0.14, c: '#b8f3ff' },
      { k: 0.85, r: 24, a: 0.08, c: '#ffd18a' },
    ];
    for (let i = 0; i < flares.length; i += 1) {
      const f = flares[i];
      ctx.fillStyle = f.c;
      ctx.globalAlpha = f.a;
      ctx.beginPath();
      ctx.arc(sunProj.sx + vx * f.k, sunProj.sy + vy * f.k, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Sun specular shimmer sparkles dancing on the sea surface
  const sunAz = Math.atan2(sd.x, sd.z);
  const sinAz = Math.sin(sunAz);
  const cosAz = Math.cos(sunAz);
  ctx.fillStyle = world.mission.weather === 'storm' ? 'rgba(255, 198, 126, 0.28)' : 'rgba(255, 248, 212, 0.42)';
  for (let i = 0; i < 24; i += 1) {
    const dist = 140 + i * 78;
    const sway = Math.sin(world.time * 2.2 + i * 1.7) * (16 + i * 2.8);
    const wx = t.x + sinAz * dist + cosAz * sway;
    const wz = t.z + cosAz * dist - sinAz * sway;
    const sp = projectPoint(t, wx, 0.1, wz);
    if (!sp || sp.sx < -40 || sp.sx > t.width + 40) continue;
    const rw = clamp((16 + (i % 4) * 8) * sp.scale * 0.45, 5, 42);
    const rh = clamp(1.8 * sp.scale * 0.35, 1, 3.2);
    ctx.fillRect(sp.sx - rw * 0.5, sp.sy - rh * 0.5, rw, rh);
  }

  // Perspective ocean wave swells around the plane for crisp speed & height perception
  const gridStep = 135;
  const baseGx = Math.floor(t.x / gridStep) * gridStep;
  const baseGz = Math.floor(t.z / gridStep) * gridStep;
  const waveDrift = (world.time * 14) % gridStep;
  ctx.strokeStyle = palette.foamColor;
  ctx.lineCap = 'round';
  for (let gx = -5; gx <= 5; gx += 1) {
    for (let gz = -2; gz <= 9; gz += 1) {
      const wx = baseGx + gx * gridStep + Math.sin(gz * 2.1 + gx) * 28;
      const wz = baseGz + gz * gridStep + waveDrift;
      const p1 = projectPoint(t, wx - 16, 0.15, wz);
      const p2 = projectPoint(t, wx + 16, 0.15, wz + 2);
      if (!p1 || !p2 || p1.z > 1450) continue;
      const alpha = clamp(1 - p1.z / 1450, 0, 1) * 0.32;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = clamp(1.8 * p1.scale * 0.15, 0.8, 2.4);
      ctx.beginPath();
      ctx.moveTo(p1.sx, p1.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

/** Draw projected dark cloud shadows on the ocean surface. */
function drawCloudShadows(ctx, t, world, palette) {
  const sd = palette.sunDir;
  const shadowScale = 1 / Math.max(0.28, sd.y);
  ctx.fillStyle = palette.cloudShadow;

  for (let i = 0; i < world.clouds.length; i += 1) {
    const c = world.clouds[i];
    const sx = c.x - sd.x * c.y * shadowScale * 0.48;
    const sz = c.z - sd.z * c.y * shadowScale * 0.48;
    const center = projectPoint(t, sx, 0.35, sz);
    if (!center || center.z > 2200) continue;

    const r = c.shadowRadius;
    const verts = [];
    for (let k = 0; k < 10; k += 1) {
      const a = (k / 10) * Math.PI * 2;
      verts.push({
        x: sx + Math.cos(a) * r,
        y: 0.35,
        z: sz + Math.sin(a) * r * 0.78,
      });
    }
    const poly = projectPolygon(t, verts);
    if (poly) {
      const fade = clamp(1 - center.z / 2200, 0.15, 1);
      ctx.globalAlpha = fade;
      drawProjectedPoly(ctx, poly, palette.cloudShadow);
    }
  }
  ctx.globalAlpha = 1;
}

/** Shade an island terrain facet using directional sun Lambertian lighting + horizon fog. */
function facetColor(facet, dist, palette, isStorm) {
  const sd = palette.sunDir;
  const dot = clamp(facet.nx * sd.x + facet.ny * sd.y + facet.nz * sd.z, 0, 1);
  const light = 0.58 + dot * 0.52;

  let base;
  if (facet.kind === 'beach') {
    base = isStorm ? [188, 162, 126] : [244, 222, 166];
  } else if (facet.kind === 'grass') {
    base = isStorm ? [56, 98, 72] : [84, 172, 92];
  } else if (facet.kind === 'highland') {
    base = isStorm ? [46, 82, 64] : [64, 146, 78];
  } else {
    base = isStorm ? [76, 88, 92] : [102, 138, 108];
  }

  const lit = [
    clamp(base[0] * light, 0, 255),
    clamp(base[1] * light, 0, 255),
    clamp(base[2] * light, 0, 255),
  ];

  const fogTarget = isStorm ? [134, 112, 104] : [184, 222, 240];
  const fogT = clamp((dist - 750) / 2500, 0, 0.65);
  return mixRgb(lit, fogTarget, fogT);
}

/** Render a single 3D faceted island: turquoise reef, surf ring, hills, and stylized trees. */
function drawIsland(ctx, t, island, world, palette) {
  const isStorm = world.mission.weather === 'storm';
  const distToCam = Math.hypot(island.x - t.x, island.z - t.z);
  if (distToCam > CAMERA.farClip + island.boundingRadius) return;

  // Shallow turquoise lagoon shelf + surf foam edge
  const lagoonProj = projectPolygon(t, island.lagoonRing);
  if (lagoonProj) {
    const lagoonColor = isStorm ? 'rgba(34, 106, 118, 0.72)' : 'rgba(56, 198, 206, 0.76)';
    drawProjectedPoly(ctx, lagoonProj, lagoonColor);
  }

  // Animated white surf ring along the shoreline
  const beachBaseProj = projectPolygon(t, island.beachRing);
  if (beachBaseProj) {
    const surfPulse = 0.45 + 0.25 * Math.sin(world.time * 2.4 + island.x * 0.02);
    drawProjectedPoly(
      ctx,
      beachBaseProj,
      isStorm ? '#b89f78' : '#edd59c',
      `rgba(242, 253, 255, ${surfPulse.toFixed(2)})`,
      clamp(2.6 * (650 / Math.max(200, distToCam)), 1, 3.8),
    );
  }

  // Sort terrain facets back-to-front relative to camera
  const ordered = [];
  for (let i = 0; i < island.facets.length; i += 1) {
    const f = island.facets[i];
    const dSq = (f.cx - t.x) ** 2 + (f.cy - t.y) ** 2 + (f.cz - t.z) ** 2;
    ordered.push({ f, dSq });
  }
  ordered.sort((a, b) => b.dSq - a.dSq);

  for (let i = 0; i < ordered.length; i += 1) {
    const f = ordered[i].f;
    const poly = projectPolygon(t, f.verts);
    if (!poly) continue;
    const color = facetColor(f, Math.sqrt(ordered[i].dSq), palette, isStorm);
    drawProjectedPoly(ctx, poly, color, color, 0.65);
  }

  // Stylized palm / coastal trees on nearby islands
  if (distToCam < 1650) {
    const treeSort = [];
    for (let i = 0; i < island.trees.length; i += 1) {
      const tr = island.trees[i];
      const p = projectPoint(t, tr.x, tr.y, tr.z);
      if (!p || p.z > 1550) continue;
      treeSort.push({ tr, p });
    }
    treeSort.sort((a, b) => b.p.z - a.p.z);

    for (let i = 0; i < treeSort.length; i += 1) {
      const { tr, p } = treeSort[i];
      const top = projectPoint(t, tr.x, tr.y + tr.height, tr.z);
      if (!top) continue;
      const crownR = clamp(tr.radius * top.scale, 1.8, 22);
      ctx.strokeStyle = isStorm ? '#4a3d33' : '#6c4f37';
      ctx.lineWidth = Math.max(1, crownR * 0.24);
      ctx.beginPath();
      ctx.moveTo(p.sx, p.sy);
      ctx.lineTo(top.sx, top.sy);
      ctx.stroke();

      // Shaded canopy bottom
      ctx.fillStyle = isStorm ? '#244b39' : '#2d7a47';
      ctx.beginPath();
      ctx.arc(top.sx, top.sy + crownR * 0.14, crownR, 0, Math.PI * 2);
      ctx.fill();

      // Sunlit upper canopy crown
      ctx.fillStyle = isStorm ? '#3c6e4e' : '#53b35e';
      ctx.beginPath();
      ctx.arc(top.sx - crownR * 0.16, top.sy - crownR * 0.16, crownR * 0.78, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Render a 3D wireframe-free shaded box building (hangar, control tower). */
function drawBoxBuilding(ctx, t, center, w, d, h, heading, roofColor, wallLit, wallDark) {
  const cosH = Math.cos(heading);
  const sinH = Math.sin(heading);
  const hw = w * 0.5;
  const hd = d * 0.5;

  function pt(lx, ly, lz) {
    return {
      x: center.x + lx * cosH + lz * sinH,
      y: center.y + ly,
      z: center.z - lx * sinH + lz * cosH,
    };
  }

  const b0 = pt(-hw, 0, -hd);
  const b1 = pt(hw, 0, -hd);
  const b2 = pt(hw, 0, hd);
  const b3 = pt(-hw, 0, hd);
  const t0 = pt(-hw, h, -hd);
  const t1 = pt(hw, h, -hd);
  const t2 = pt(hw, h, hd);
  const t3 = pt(-hw, h, hd);

  const faces = [
    { verts: [b0, b1, t1, t0], color: wallLit },
    { verts: [b1, b2, t2, t1], color: wallDark },
    { verts: [b2, b3, t3, t2], color: wallDark },
    { verts: [b3, b0, t0, t3], color: wallLit },
    { verts: [t0, t1, t2, t3], color: roofColor },
  ];

  const projected = [];
  for (let i = 0; i < faces.length; i += 1) {
    const poly = projectPolygon(t, faces[i].verts);
    if (poly) projected.push({ poly, color: faces[i].color });
  }
  projected.sort((a, b) => b.poly.avgZ - a.poly.avgZ);
  for (let i = 0; i < projected.length; i += 1) {
    drawProjectedPoly(ctx, projected[i].poly, projected[i].color, 'rgba(18,28,42,0.35)', 0.8);
  }
}

/** Render coastal runway, markings, PAPI glide lights, hangar, tower, windsock, and lighthouse. */
function drawRunwayAndStructures(ctx, t, world, plane) {
  const rw = world.runway;
  const isStorm = world.mission.weather === 'storm';

  // Gravel shoulder apron
  const shoulder = projectPolygon(t, rw.shoulderCorners);
  if (shoulder) {
    drawProjectedPoly(ctx, shoulder, isStorm ? '#6e726b' : '#b7aa86');
  }

  // Dark weathered asphalt deck
  const deck = projectPolygon(t, rw.corners);
  if (deck) {
    drawProjectedPoly(ctx, deck, isStorm ? '#232a36' : '#313946', '#d8e2eb', 1.2);
  }

  // White piano-key threshold markings
  for (let i = 0; i < rw.thresholdBars.length; i += 1) {
    const bar = projectPolygon(t, rw.thresholdBars[i]);
    if (bar) drawProjectedPoly(ctx, bar, 'rgba(246, 250, 255, 0.92)');
  }

  // Dashed centerline
  for (let i = 0; i < rw.dashes.length; i += 1) {
    const dash = projectPolygon(t, rw.dashes[i]);
    if (dash) drawProjectedPoly(ctx, dash, 'rgba(255, 245, 206, 0.88)');
  }

  // Runway edge & threshold beacons (extra bright in storm dusk)
  for (let i = 0; i < rw.edgeLights.length; i += 1) {
    const light = rw.edgeLights[i];
    const p = projectPoint(t, light.pos.x, light.pos.y, light.pos.z);
    if (!p || p.z > 2100) continue;
    const r = clamp((light.end ? 2.4 : 1.55) * p.scale * 0.55, 1.5, 6.2);
    ctx.fillStyle = light.color;
    ctx.globalAlpha = isStorm ? 0.95 : 0.78;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
    ctx.fill();
    if (isStorm || light.end) {
      ctx.globalAlpha = isStorm ? 0.3 : 0.18;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, r * 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Authentic PAPI glide-slope lights (2 white + 2 red = perfect 4.5 deg glide slope!)
  const distToThresh = Math.max(
    10,
    Math.hypot(plane.x - rw.thresholdPos.x, plane.z - rw.thresholdPos.z),
  );
  const glideAngleDeg = (Math.atan2(Math.max(0, plane.y - rw.y), distToThresh) * 180) / Math.PI;
  for (let i = 0; i < rw.papiLights.length; i += 1) {
    const pl = rw.papiLights[i];
    const p = projectPoint(t, pl.pos.x, pl.pos.y, pl.pos.z);
    if (!p || p.z > 1900) continue;
    const isHigh = glideAngleDeg >= pl.thresholdAngleDeg;
    const color = isHigh ? '#ffffff' : '#ff3d47';
    const r = clamp(2.1 * p.scale * 0.52, 2.2, 7.5);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isHigh ? 'rgba(255,255,255,0.28)' : 'rgba(255,61,71,0.34)';
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, r * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Coastal structures (hangar, control tower, fluttering windsock, red-and-white lighthouse)
  for (let i = 0; i < rw.structures.length; i += 1) {
    const st = rw.structures[i];
    if (st.kind === 'hangar') {
      drawBoxBuilding(ctx, t, st.pos, st.width, st.depth, st.height, st.heading, '#d95341', '#f3ede2', '#c8c0b4');
    } else if (st.kind === 'tower') {
      drawBoxBuilding(ctx, t, st.pos, st.width, st.depth, st.height, st.heading, '#435870', '#e6edf4', '#b4c2d1');
      // Control cab glass band
      const cabPos = { x: st.pos.x, y: st.pos.y + st.height - 5.5, z: st.pos.z };
      drawBoxBuilding(ctx, t, cabPos, st.width + 2.5, st.depth + 2.5, 4.2, st.heading, '#2c3d50', '#63c8eb', '#3b96bd');
    } else if (st.kind === 'windsock') {
      const base = projectPoint(t, st.pos.x, st.pos.y, st.pos.z);
      const top = projectPoint(t, st.pos.x, st.pos.y + st.height, st.pos.z);
      if (base && top && base.z < 1400) {
        ctx.strokeStyle = '#dde5ed';
        ctx.lineWidth = Math.max(1.2, 0.9 * base.scale * 0.4);
        ctx.beginPath();
        ctx.moveTo(base.sx, base.sy);
        ctx.lineTo(top.sx, top.sy);
        ctx.stroke();

        const windLen = clamp(6 + world.currentWindSpeed * 0.7, 6, 15);
        const flutter = Math.sin(world.time * 9) * 1.4;
        const tipX = st.pos.x + (world.currentWindX / Math.max(1, world.currentWindSpeed)) * windLen;
        const tipZ = st.pos.z + (world.currentWindZ / Math.max(1, world.currentWindSpeed)) * windLen;
        const tip = projectPoint(t, tipX, st.pos.y + st.height - 1.2 + flutter * 0.35, tipZ);
        if (tip) {
          ctx.strokeStyle = '#ff6b2c';
          ctx.lineWidth = clamp(3.4 * top.scale * 0.45, 2.5, 9);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(top.sx, top.sy);
          ctx.lineTo(tip.sx, tip.sy);
          ctx.stroke();
        }
      }
    } else if (st.kind === 'lighthouse') {
      const base = projectPoint(t, st.pos.x, st.pos.y, st.pos.z);
      const mid1 = projectPoint(t, st.pos.x, st.pos.y + st.height * 0.33, st.pos.z);
      const mid2 = projectPoint(t, st.pos.x, st.pos.y + st.height * 0.68, st.pos.z);
      const top = projectPoint(t, st.pos.x, st.pos.y + st.height, st.pos.z);
      if (base && mid1 && mid2 && top && base.z < 2600) {
        const w0 = clamp(st.radius * base.scale * 0.85, 2, 16);
        const w1 = w0 * 0.82;
        const w2 = w0 * 0.66;
        const w3 = w0 * 0.5;
        const bands = [
          [base, mid1, w0, w1, '#f7f4ec'],
          [mid1, mid2, w1, w2, '#df4438'],
          [mid2, top, w2, w3, '#f7f4ec'],
        ];
        for (let b = 0; b < bands.length; b += 1) {
          const [pA, pB, rA, rB, col] = bands[b];
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(pA.sx - rA, pA.sy);
          ctx.lineTo(pA.sx + rA, pA.sy);
          ctx.lineTo(pB.sx + rB, pB.sy);
          ctx.lineTo(pB.sx - rB, pB.sy);
          ctx.closePath();
          ctx.fill();
        }
        // Rotating warm lighthouse beacon
        const pulse = 0.55 + 0.45 * Math.sin(world.time * 3.1);
        ctx.fillStyle = `rgba(255, 232, 140, ${(0.35 + pulse * 0.4).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(top.sx, top.sy - w3 * 0.8, w3 * (2.6 + pulse * 1.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff9d1';
        ctx.beginPath();
        ctx.arc(top.sx, top.sy - w3 * 0.8, Math.max(2, w3 * 0.85), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

/** Draw tiny coastal sailboats on the open sea for scale and atmosphere. */
function drawSailboats(ctx, t, world) {
  for (let i = 0; i < world.boats.length; i += 1) {
    const b = world.boats[i];
    const p = projectPoint(t, b.x, 0.5, b.z);
    if (!p || p.z > 1500) continue;
    const s = clamp(p.scale * 4.2, 1.5, 16);
    // Wake
    ctx.strokeStyle = 'rgba(225, 250, 255, 0.45)';
    ctx.lineWidth = Math.max(1, s * 0.16);
    ctx.beginPath();
    ctx.moveTo(p.sx, p.sy);
    ctx.lineTo(p.sx - s * 1.4, p.sy + s * 0.45);
    ctx.stroke();
    // Hull
    ctx.fillStyle = '#2d3b4e';
    ctx.fillRect(p.sx - s * 0.6, p.sy - s * 0.18, s * 1.2, s * 0.34);
    // Triangular sail
    ctx.fillStyle = b.sailColor;
    ctx.beginPath();
    ctx.moveTo(p.sx, p.sy - s * 1.65);
    ctx.lineTo(p.sx + s * 0.58, p.sy - s * 0.22);
    ctx.lineTo(p.sx - s * 0.12, p.sy - s * 0.22);
    ctx.closePath();
    ctx.fill();
  }
}

/** Render layered volumetric 3D clouds sorted back-to-front with painterly soft silhouettes. */
function drawClouds(ctx, t, world, palette) {
  const projected = [];
  for (let i = 0; i < world.clouds.length; i += 1) {
    const c = world.clouds[i];
    const center = projectPoint(t, c.x, c.y, c.z);
    if (!center || center.z > CAMERA.farClip + 300) continue;
    projected.push({ c, z: center.z });
  }
  projected.sort((a, b) => b.z - a.z);

  for (let i = 0; i < projected.length; i += 1) {
    const c = projected[i].c;
    const alpha = clamp(1 - projected[i].z / (CAMERA.farClip + 200), 0.2, 0.88);
    // First pass: soft shaded underside puffs
    ctx.fillStyle = palette.cloudShade;
    ctx.globalAlpha = alpha * 0.56;
    for (let p = 0; p < c.puffs.length; p += 1) {
      const pf = c.puffs[p];
      const sp = projectPoint(t, c.x + pf.ox, c.y + pf.oy, c.z + pf.oz);
      if (!sp) continue;
      const r = clamp(pf.r * sp.scale, 6, 250);
      if (sp.sx + r < -40 || sp.sx - r > t.width + 40 || sp.sy + r < -40 || sp.sy - r > t.height + 40) continue;
      ctx.beginPath();
      ctx.ellipse(sp.sx, sp.sy + r * 0.14, r * 1.18, r * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Second pass: luminous sunlit cloud crowns merged cleanly into one bright cloud body
    ctx.fillStyle = palette.cloudLight;
    ctx.globalAlpha = alpha * 0.84;
    for (let p = 0; p < c.puffs.length; p += 1) {
      const pf = c.puffs[p];
      const sp = projectPoint(t, c.x + pf.ox, c.y + pf.oy, c.z + pf.oz);
      if (!sp) continue;
      const r = clamp(pf.r * sp.scale, 6, 250);
      if (sp.sx + r < -40 || sp.sx - r > t.width + 40 || sp.sy + r < -40 || sp.sy - r > t.height + 40) continue;
      ctx.beginPath();
      ctx.ellipse(sp.sx - r * 0.06, sp.sy - r * 0.08, r * 1.0, r * 0.54, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/** Render glowing 3D perspective target rings with animated energy halo and distance tag. */
function drawTargetRings(ctx, t, world, plane) {
  const activeRing = world.rings.find((r) => !r.cleared) || null;
  const visible = [];

  for (let i = 0; i < world.rings.length; i += 1) {
    const ring = world.rings[i];
    if (ring.cleared) continue;
    const center = projectPoint(t, ring.x, ring.y, ring.z);
    if (!center || center.z > CAMERA.farClip) continue;
    visible.push({ ring, center, isActive: activeRing && ring.id === activeRing.id });
  }
  visible.sort((a, b) => b.center.z - a.center.z);

  const segments = 24;
  for (let idx = 0; idx < visible.length; idx += 1) {
    const { ring, center, isActive } = visible[idx];
    const cosY = Math.cos(ring.yaw);
    const sinY = Math.sin(ring.yaw);
    const pulse = 0.5 + 0.5 * Math.sin(world.time * 4.5 + ring.pulsePhase);

    const pts = [];
    for (let s = 0; s < segments; s += 1) {
      const a = (s / segments) * Math.PI * 2;
      const lx = Math.cos(a) * ring.radius;
      const ly = Math.sin(a) * ring.radius;
      const wx = ring.x + lx * cosY;
      const wy = ring.y + ly;
      const wz = ring.z - lx * sinY;
      const sp = projectPoint(t, wx, wy, wz);
      if (sp) pts.push(sp);
    }
    if (pts.length < 8) continue;

    const strokeW = clamp((isActive ? 4.2 : 2.6) * center.scale * 0.85, 2.2, 16);

    // Subtle glowing translucent portal sheen inside the active ring
    ctx.beginPath();
    ctx.moveTo(pts[0].sx, pts[0].sy);
    for (let s = 1; s < pts.length; s += 1) ctx.lineTo(pts[s].sx, pts[s].sy);
    ctx.closePath();

    if (isActive) {
      ctx.fillStyle = `rgba(255, 214, 96, ${(0.09 + pulse * 0.06).toFixed(3)})`;
      ctx.fill();

      // Outer radiant halo
      ctx.strokeStyle = `rgba(255, 186, 56, ${(0.34 + pulse * 0.22).toFixed(3)})`;
      ctx.lineWidth = strokeW * 2.35;
      ctx.stroke();

      // Core bright gold torus rim
      ctx.strokeStyle = '#ffdf6b';
      ctx.lineWidth = strokeW;
      ctx.stroke();

      // Inner electric cyan highlight
      ctx.strokeStyle = '#79f4ff';
      ctx.lineWidth = Math.max(1.4, strokeW * 0.34);
      ctx.stroke();

      // 4 glowing beacon nodes at N/E/S/W of the ring
      for (let q = 0; q < 4; q += 1) {
        const pt = pts[Math.floor((q / 4) * pts.length)];
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, Math.max(2.5, strokeW * 0.62), 0, Math.PI * 2);
        ctx.fill();
      }

      // Clean floating waypoint callout above active ring
      const distMeters = Math.round(Math.hypot(ring.x - plane.x, ring.y - plane.y, ring.z - plane.z));
      const topPt = projectPoint(t, ring.x, ring.y + ring.radius + 7, ring.z);
      if (topPt && topPt.sy > 74 && topPt.sy < t.height - 80) {
        const tag = `RING ${ring.id} · ${distMeters}m`;
        ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
        const tw = ctx.measureText(tag).width + 16;
        ctx.fillStyle = 'rgba(11, 22, 36, 0.78)';
        ctx.strokeStyle = 'rgba(255, 216, 102, 0.9)';
        ctx.lineWidth = 1.2;
        roundRect(ctx, topPt.sx - tw * 0.5, topPt.sy - 24, tw, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffe58f';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, topPt.sx, topPt.sy - 14);
      }
    } else {
      ctx.strokeStyle = 'rgba(118, 224, 255, 0.45)';
      ctx.lineWidth = strokeW * 1.5;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(204, 245, 255, 0.78)';
      ctx.lineWidth = Math.max(1.5, strokeW * 0.65);
      ctx.stroke();
    }
  }
}

/** Draw wingtip trails and ring/smoke particles. */
function drawTrailsAndParticles(ctx, t, world, plane) {
  // Smooth wingtip vapor ribbons
  for (let side = 0; side < 2; side += 1) {
    const trail = plane.wingtipTrails[side];
    if (trail.length < 2) continue;
    for (let i = 1; i < trail.length; i += 1) {
      const a = projectPoint(t, trail[i - 1].x, trail[i - 1].y, trail[i - 1].z);
      const b = projectPoint(t, trail[i].x, trail[i].y, trail[i].z);
      if (!a || !b) continue;
      const frac = i / trail.length;
      ctx.strokeStyle = `rgba(245, 252, 255, ${(frac * trail[i].alpha * 0.48).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, frac * 3.6);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }
  }

  // Particles
  for (let i = 0; i < world.particles.length; i += 1) {
    const pt = world.particles[i];
    const sp = projectPoint(t, pt.x, pt.y, pt.z);
    if (!sp) continue;
    const lifeFrac = 1 - pt.age / pt.life;
    ctx.globalAlpha = clamp(lifeFrac, 0, 1) * 0.88;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(sp.sx, sp.sy, clamp(pt.size * sp.scale * 0.22 * (0.6 + lifeFrac * 0.7), 1.5, 16), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Project crisp ground shadow directly under the aircraft for landing height judgement. */
function drawPlaneShadow(ctx, t, plane) {
  const agl = Math.max(0, plane.y - plane.groundHeight);
  if (agl > 190) return;
  const alpha = clamp(0.46 * (1 - agl / 190), 0.05, 0.46);
  const scale = 1 + agl * 0.005;
  const sy = plane.groundHeight + 0.25;
  const cosY = Math.cos(plane.yaw);
  const sinY = Math.sin(plane.yaw);

  const shape = [
    { lx: 0, lz: 5.5 * scale },
    { lx: 1.0 * scale, lz: 1.8 * scale },
    { lx: 7.4 * scale, lz: 0.6 * scale },
    { lx: 7.0 * scale, lz: -1.4 * scale },
    { lx: 0.9 * scale, lz: -1.4 * scale },
    { lx: 0.6 * scale, lz: -5.4 * scale },
    { lx: 2.8 * scale, lz: -6.4 * scale },
    { lx: -2.8 * scale, lz: -6.4 * scale },
    { lx: -0.6 * scale, lz: -5.4 * scale },
    { lx: -0.9 * scale, lz: -1.4 * scale },
    { lx: -7.0 * scale, lz: -1.4 * scale },
    { lx: -7.4 * scale, lz: 0.6 * scale },
    { lx: -1.0 * scale, lz: 1.8 * scale },
  ];

  const worldVerts = shape.map((v) => ({
    x: plane.x + v.lx * cosY + v.lz * sinY,
    y: sy,
    z: plane.z - v.lx * sinY + v.lz * cosY,
  }));

  const proj = projectPolygon(t, worldVerts);
  if (proj) {
    drawProjectedPoly(ctx, proj, `rgba(8, 22, 36, ${alpha.toFixed(3)})`);
  }
}

/**
 * Draw the articulated 3D Kestrel-4 Bush Courier aircraft in chase view.
 * Every control surface (ailerons, elevator, spinning prop, nav lights, landing gear) animates live.
 */
function drawAircraft(ctx, t, plane, world) {
  const cosY = Math.cos(plane.yaw);
  const sinY = Math.sin(plane.yaw);
  const cosP = Math.cos(plane.pitch);
  const sinP = Math.sin(plane.pitch);
  const cosR = Math.cos(plane.roll);
  const sinR = Math.sin(plane.roll);

  // Transform aircraft-local point (lx = right, ly = up, lz = forward) to world coordinates
  function toWorld(lx, ly, lz) {
    // 1. Roll around forward Z axis (roll > 0 drops right wing -> ly decreases for lx > 0)
    const rx = lx * cosR + ly * sinR;
    const ry = -lx * sinR + ly * cosR;
    const rz = lz;
    // 2. Pitch around right X axis (pitch > 0 lifts nose -> ly increases for lz > 0)
    const px = rx;
    const py = ry * cosP + rz * sinP;
    const pz = -ry * sinP + rz * cosP;
    // 3. Yaw around world up Y axis
    return {
      x: plane.x + px * cosY + pz * sinY,
      y: plane.y + py,
      z: plane.z - px * sinY + pz * cosY,
    };
  }

  const polys = [];
  function addQuad(p0, p1, p2, p3, fill, stroke = 'rgba(20, 32, 48, 0.45)', lw = 1.0) {
    const verts = [toWorld(...p0), toWorld(...p1), toWorld(...p2), toWorld(...p3)];
    const proj = projectPolygon(t, verts, 1.0);
    if (proj) polys.push({ proj, fill, stroke, lw });
  }
  function addTri(p0, p1, p2, fill, stroke = 'rgba(20, 32, 48, 0.45)', lw = 1.0) {
    const verts = [toWorld(...p0), toWorld(...p1), toWorld(...p2)];
    const proj = projectPolygon(t, verts, 1.0);
    if (proj) polys.push({ proj, fill, stroke, lw });
  }

  // Palette for Kestrel-4 Bush Courier: warm ivory, coral-vermilion livery, navy stripe, tinted canopy
  const ivoryTop = '#f8f5ec';
  const ivorySide = '#e2ddd0';
  const coralBright = '#e6503a';
  const coralDark = '#b83728';
  const navyTrim = '#1f3552';
  const bellyShade = '#8f9cac';
  const glassTint = '#5bc0eb';

  // Nose cowling & tapered fuselage
  addQuad([-0.75, 0.72, 4.4], [0.75, 0.72, 4.4], [0.95, 0.92, 1.6], [-0.95, 0.92, 1.6], coralBright);
  addQuad([-0.75, -0.58, 4.4], [0.75, -0.58, 4.4], [0.92, -0.74, 1.6], [-0.92, -0.74, 1.6], coralDark);
  addQuad([-0.75, 0.72, 4.4], [-0.95, 0.92, 1.6], [-0.92, -0.74, 1.6], [-0.75, -0.58, 4.4], coralDark);
  addQuad([0.75, 0.72, 4.4], [0.95, 0.92, 1.6], [0.92, -0.74, 1.6], [0.75, -0.58, 4.4], coralBright);

  // Main cabin & tapering tail boom
  addQuad([-0.95, 0.92, 1.6], [0.95, 0.92, 1.6], [0.78, 0.85, -1.6], [-0.78, 0.85, -1.6], ivoryTop);
  addQuad([-0.78, 0.85, -1.6], [0.78, 0.85, -1.6], [0.34, 0.42, -6.1], [-0.34, 0.42, -6.1], ivoryTop);
  addQuad([-0.92, -0.74, 1.6], [0.92, -0.74, 1.6], [0.68, -0.68, -1.6], [-0.68, -0.68, -1.6], bellyShade);
  addQuad([-0.68, -0.68, -1.6], [0.68, -0.68, -1.6], [0.28, -0.22, -6.1], [-0.28, -0.22, -6.1], bellyShade);

  // Left & Right fuselage sides + navy racing stripe
  addQuad([-0.95, 0.92, 1.6], [-0.78, 0.85, -1.6], [-0.68, -0.68, -1.6], [-0.92, -0.74, 1.6], ivorySide);
  addQuad([0.95, 0.92, 1.6], [0.78, 0.85, -1.6], [0.68, -0.68, -1.6], [0.92, -0.74, 1.6], ivoryTop);
  addQuad([-0.78, 0.85, -1.6], [-0.34, 0.42, -6.1], [-0.28, -0.22, -6.1], [-0.68, -0.68, -1.6], ivorySide);
  addQuad([0.78, 0.85, -1.6], [0.34, 0.42, -6.1], [0.28, -0.22, -6.1], [0.68, -0.68, -1.6], ivoryTop);
  // Racing stripe accent along tail
  addQuad([-0.82, 0.25, -1.4], [-0.33, 0.14, -5.9], [-0.31, -0.05, -5.9], [-0.78, -0.04, -1.4], navyTrim, null);
  addQuad([0.82, 0.25, -1.4], [0.33, 0.14, -5.9], [0.31, -0.05, -5.9], [0.78, -0.04, -1.4], navyTrim, null);

  // Cockpit canopy (sloped windshield + rear greenhouse)
  addQuad([-0.74, 0.92, 1.65], [0.74, 0.92, 1.65], [0.64, 1.52, 0.45], [-0.64, 1.52, 0.45], glassTint, '#1d364d', 1.1);
  addQuad([-0.64, 1.52, 0.45], [0.64, 1.52, 0.45], [0.58, 1.38, -1.15], [-0.58, 1.38, -1.15], '#3d8cb3', '#1d364d', 1.0);
  addQuad([-0.74, 0.92, 1.65], [-0.64, 1.52, 0.45], [-0.58, 1.38, -1.15], [-0.78, 0.85, -1.5], '#439dc7', '#1d364d', 0.9);
  addQuad([0.74, 0.92, 1.65], [0.64, 1.52, 0.45], [0.58, 1.38, -1.15], [0.78, 0.85, -1.5], '#6bd0f5', '#1d364d', 0.9);

  // High-mounted main wings (inner ivory + coral outer tips)
  const wingY = 1.32;
  addQuad([-5.8, wingY + 0.18, 1.15], [-0.55, wingY, 1.35], [-0.55, wingY, -1.15], [-5.8, wingY + 0.18, -0.82], ivoryTop);
  addQuad([0.55, wingY, 1.35], [5.8, wingY + 0.18, 1.15], [5.8, wingY + 0.18, -0.82], [0.55, wingY, -1.15], ivoryTop);
  // Coral wingtips
  addQuad([-7.55, wingY + 0.25, 0.92], [-5.8, wingY + 0.18, 1.15], [-5.8, wingY + 0.18, -0.82], [-7.4, wingY + 0.25, -0.66], coralBright);
  addQuad([5.8, wingY + 0.18, 1.15], [7.55, wingY + 0.25, 0.92], [7.4, wingY + 0.25, -0.66], [5.8, wingY + 0.18, -0.82], coralBright);
  // Wing top accent stripes
  addQuad([-4.6, wingY + 0.16, 0.82], [-3.7, wingY + 0.13, 0.88], [-3.7, wingY + 0.13, -0.78], [-4.6, wingY + 0.16, -0.72], navyTrim, null);
  addQuad([3.7, wingY + 0.13, 0.88], [4.6, wingY + 0.16, 0.82], [4.6, wingY + 0.16, -0.72], [3.7, wingY + 0.13, -0.78], navyTrim, null);

  // Articulated ailerons / airbrake flaps deflecting visibly with pilot control inputs
  const ailDeflect = plane.aileronInput * 0.42;
  const flapDrop = plane.airbrake ? -0.42 : 0;
  addQuad(
    [-5.7, wingY + 0.17, -0.82],
    [-2.4, wingY + 0.08, -1.04],
    [-2.4, wingY + 0.08 + ailDeflect + flapDrop, -1.58],
    [-5.7, wingY + 0.17 + ailDeflect + flapDrop, -1.36],
    plane.airbrake ? '#ff9f40' : coralDark,
  );
  addQuad(
    [2.4, wingY + 0.08, -1.04],
    [5.7, wingY + 0.17, -0.82],
    [5.7, wingY + 0.17 - ailDeflect + flapDrop, -1.36],
    [2.4, wingY + 0.08 - ailDeflect + flapDrop, -1.58],
    plane.airbrake ? '#ff9f40' : coralDark,
  );

  // Horizontal tailplane + articulated elevator
  const elevDeflect = -plane.elevatorInput * 0.36;
  addQuad([-2.95, 0.56, -5.25], [2.95, 0.56, -5.25], [2.7, 0.56, -6.28], [-2.7, 0.56, -6.28], ivoryTop);
  addQuad(
    [-2.65, 0.56, -6.28],
    [2.65, 0.56, -6.28],
    [2.45, 0.56 + elevDeflect, -6.82],
    [-2.45, 0.56 + elevDeflect, -6.82],
    coralBright,
  );

  // Sculpted 3D vertical tail fin (dual angled sides + navy top flash for solid depth from chase view)
  addQuad([-0.14, 0.42, -4.4], [-0.08, 0.38, -6.35], [-0.03, 2.75, -6.55], [-0.04, 2.58, -5.45], coralDark, '#223348', 1.0);
  addQuad([0.14, 0.42, -4.4], [0.08, 0.38, -6.35], [0.03, 2.75, -6.55], [0.04, 2.58, -5.45], coralBright, '#223348', 1.0);
  addQuad([-0.08, 0.38, -6.35], [0.08, 0.38, -6.35], [0.03, 2.75, -6.55], [-0.03, 2.75, -6.55], '#f8f5ec', '#223348', 0.9);
  addTri([-0.045, 2.58, -5.45], [-0.035, 2.75, -6.55], [-0.045, 1.92, -6.42], navyTrim, null);
  addTri([0.045, 2.58, -5.45], [0.035, 2.75, -6.55], [0.045, 1.92, -6.42], navyTrim, null);

  // Nose spinner cone + 3D depth-sorted spinning propeller disc & blades at nose (lz = 4.65)
  addTri([-0.42, 0.08, 4.45], [0.42, 0.08, 4.45], [0, 0.08, 5.18], '#f8f5ec');
  const propDiscVerts = [];
  for (let s = 0; s < 12; s += 1) {
    const a = (s / 12) * Math.PI * 2;
    propDiscVerts.push(toWorld(Math.cos(a) * 1.85, 0.08 + Math.sin(a) * 1.85, 4.62));
  }
  const propDiscProj = projectPolygon(t, propDiscVerts, 1.0);
  if (propDiscProj) {
    polys.push({
      proj: propDiscProj,
      fill: 'rgba(226, 244, 255, 0.22)',
      stroke: 'rgba(255, 255, 255, 0.38)',
      lw: 1.2,
    });
  }
  // Dual spinning propeller blades in 3D nose plane
  for (let b = 0; b < 2; b += 1) {
    const a = plane.propAngle + b * Math.PI;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const px = -sa * 0.16;
    const py = ca * 0.16;
    addQuad(
      [px, 0.08 + py, 4.66],
      [-px, 0.08 - py, 4.66],
      [ca * 1.92 - px * 0.6, 0.08 + sa * 1.92 - py * 0.6, 4.66],
      [ca * 1.92 + px * 0.6, 0.08 + sa * 1.92 + py * 0.6, 4.66],
      'rgba(40, 52, 68, 0.72)',
      null,
    );
  }

  // Sort aircraft polygons back-to-front relative to camera
  polys.sort((a, b) => b.proj.avgZ - a.proj.avgZ);

  // Draw wing struts & fixed bush landing gear first (underneath fuselage/wings)
  const strutPairs = [
    [[-0.86, -0.58, 0.45], [-3.8, wingY + 0.1, 0.25]],
    [[0.86, -0.58, 0.45], [3.8, wingY + 0.1, 0.25]],
    [[-0.78, -0.68, 0.6], [-1.55, -1.62, 0.65]],
    [[0.78, -0.68, 0.6], [1.55, -1.62, 0.65]],
    [[0, -0.22, -5.7], [0, -0.95, -5.9]],
  ];
  ctx.strokeStyle = '#253345';
  ctx.lineCap = 'round';
  for (let i = 0; i < strutPairs.length; i += 1) {
    const a = projectPoint(t, ...Object.values(toWorld(...strutPairs[i][0])));
    const b = projectPoint(t, ...Object.values(toWorld(...strutPairs[i][1])));
    if (!a || !b) continue;
    ctx.lineWidth = clamp(2.1 * a.scale * 0.06, 1.6, 4.2);
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();
  }

  // Bush tires
  const wheels = [
    [-1.55, -1.65, 0.65, 0.56],
    [1.55, -1.65, 0.65, 0.56],
    [0, -0.95, -5.9, 0.3],
  ];
  for (let i = 0; i < wheels.length; i += 1) {
    const w = wheels[i];
    const wp = projectPoint(t, ...Object.values(toWorld(w[0], w[1], w[2])));
    if (!wp) continue;
    const r = clamp(w[3] * wp.scale, 2.5, 16);
    ctx.fillStyle = '#1b222c';
    ctx.beginPath();
    ctx.ellipse(wp.sx, wp.sy, r * 0.65, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9aa8b8';
    ctx.beginPath();
    ctx.arc(wp.sx, wp.sy, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw sorted solid fuselage, wing, canopy, prop, and tail facets
  for (let i = 0; i < polys.length; i += 1) {
    drawProjectedPoly(ctx, polys[i].proj, polys[i].fill, polys[i].stroke, polys[i].lw);
  }

  // Glowing wingtip navigation beacons (Port = Red, Starboard = Emerald Green) + Tail strobe
  const navLights = [
    { pos: [-7.5, wingY + 0.25, 0.25], color: '#ff3b47', glow: 'rgba(255, 59, 71, 0.42)', on: true },
    { pos: [7.5, wingY + 0.25, 0.25], color: '#2dff8b', glow: 'rgba(45, 255, 139, 0.42)', on: true },
    {
      pos: [0, 2.68, -6.55],
      color: '#ffffff',
      glow: 'rgba(255, 255, 255, 0.55)',
      on: Math.sin(world.time * 9.5) > 0.2,
    },
  ];
  for (let i = 0; i < navLights.length; i += 1) {
    const nl = navLights[i];
    if (!nl.on) continue;
    const p = projectPoint(t, ...Object.values(toWorld(...nl.pos)));
    if (!p) continue;
    const r = clamp(0.24 * p.scale, 2.4, 6.2);
    ctx.fillStyle = nl.glow;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, r * 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = nl.color;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Speed lines, storm rain streaks, and hull damage flash overlay. */
function drawAtmosphericEffects(ctx, width, height, plane, world, palette) {
  // Subtle peripheral airspeed streak lines at brisk speeds
  const speedRatio = clamp((plane.speed - 50) / 42, 0, 1);
  if (speedRatio > 0.08 && !plane.onGround) {
    ctx.save();
    ctx.strokeStyle = `rgba(240, 250, 255, ${(speedRatio * 0.28).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    const count = 18;
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + Math.sin(i * 3.7) * 0.14;
      const phase = ((world.time * (2.6 + speedRatio * 2.8) + i * 0.37) % 1);
      const r0 = Math.min(width, height) * (0.34 + phase * 0.24);
      const r1 = r0 + 28 + speedRatio * 52;
      ctx.beginPath();
      ctx.moveTo(width * 0.5 + Math.cos(angle) * r0 * 1.45, height * 0.5 + Math.sin(angle) * r0);
      ctx.lineTo(width * 0.5 + Math.cos(angle) * r1 * 1.45, height * 0.5 + Math.sin(angle) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Storm rain & wind streaks in Mission 3
  if (palette.rainIntensity > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(218, 232, 246, 0.32)';
    ctx.lineWidth = 1.25;
    const drops = 78;
    const driftX = -46 - world.currentWindSpeed * 3.2;
    for (let i = 0; i < drops; i += 1) {
      const rx = ((i * 197.3 + world.time * (480 + (i % 5) * 70)) % (width + 180)) - 90;
      const ry = ((i * 113.7 + world.time * (760 + (i % 4) * 110)) % (height + 120)) - 60;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + driftX * 0.36, ry + 30);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (palette.ambientTint) {
    ctx.fillStyle = palette.ambientTint;
    ctx.fillRect(0, 0, width, height);
  }

  if (plane.damageFlash > 0.01) {
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      height * 0.28,
      width * 0.5,
      height * 0.5,
      width * 0.65,
    );
    grad.addColorStop(0, 'rgba(255, 45, 45, 0)');
    grad.addColorStop(1, `rgba(255, 48, 36, ${(plane.damageFlash * 0.55).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/** Render complete 3D chase-view world + aircraft scene onto the canvas. */
export function renderWorldScene(ctx, width, height, world, plane, cam) {
  const palette = WEATHER_PALETTES[world.mission.weather] || WEATHER_PALETTES.morning;
  const t = buildCameraTransform(cam, width, height);

  drawSkyAndOcean(ctx, t, world, palette);
  drawCloudShadows(ctx, t, world, palette);

  // Sort islands back-to-front; draw runway & island structures right after the runway island
  const sortedIslands = world.islands
    .map((isl) => ({ isl, dSq: (isl.x - t.x) ** 2 + (isl.z - t.z) ** 2 }))
    .sort((a, b) => b.dSq - a.dSq);

  for (let i = 0; i < sortedIslands.length; i += 1) {
    const isl = sortedIslands[i].isl;
    drawIsland(ctx, t, isl, world, palette);
    if (isl.isRunwayIsland) {
      drawRunwayAndStructures(ctx, t, world, plane);
    }
  }

  drawSailboats(ctx, t, world);
  drawClouds(ctx, t, world, palette);
  drawTargetRings(ctx, t, world, plane);
  drawPlaneShadow(ctx, t, plane);
  drawTrailsAndParticles(ctx, t, world, plane);
  drawAircraft(ctx, t, plane, world);
  drawAtmosphericEffects(ctx, width, height, plane, world, palette);

  return t;
}
