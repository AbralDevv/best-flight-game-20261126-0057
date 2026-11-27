import { evaluateFuelDivert, fuelDecisionBingo, getActiveObjective, gradeTouchdownFPM } from './missions.js';
import { drawILSIndicator } from './ils.js';
import { getActiveRunway, getPapiStatus } from './world.js';
import { clamp, font, GAME_TITLE, METERS_TO_FEET, MS_TO_FPM, MS_TO_KNOTS, normAngle, roundRect, SCREEN } from './config.js';

const { round, floor, max, min, abs, hypot, sin, cos, atan2, PI } = Math, TAU = PI * 2;
const tx = (c, s, x, y, cl, w, sz, al = 'left', bl = 'top') => { c.fillStyle = cl; c.font = font(w, sz); c.textAlign = al; c.textBaseline = bl; c.fillText(s, x, y); };
const bx = (c, x, y, w, h, r, fl, st = null, lw = 1.6) => { roundRect(c, x, y, w, h, r); if (fl) { c.fillStyle = fl; c.fill(); } if (st) { c.strokeStyle = st; c.lineWidth = lw; c.stroke(); } };
const dt = (c, x, y, r, fl) => { c.fillStyle = fl; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const tri = (c, x, y, dx, dy, fl) => { c.fillStyle = fl; c.beginPath(); c.moveTo(x, y - dy); c.lineTo(x + dx, y + dy); c.lineTo(x - dx, y + dy); c.closePath(); c.fill(); };

export function renderHud(c, W, H, st) {
 const { world: w, plane: p, progress: pr, screen: sc, campaignScore: cs, muted, cockpitView: ck } = st;
 const obj = getActiveObjective(w.mission, pr, w, p), rw = getActiveRunway(w), dR = hypot(p.x - rw.x, p.z - rw.z);
 const lft = pr.ringsTotal - pr.ringsCleared, ils = w.mission.goalType === 'ils' || w.mission.goalType === 'rescue', pl = sc === SCREEN.PLAYING;
 const pls = pl && w.mission.requireLanding && !p.onGround && ((ils && dR < 1600) || (p.agl < 115 && (lft <= 0 || (lft === 1 && dR < 680))));
 if (pl || sc === SCREEN.PAUSED) drawAttitudeAndFpv(c, W, H, p, ck);
 if (W >= 640) drawHeadingCompass(c, W, p, obj);
 if (W >= 560) { const th = ck ? H - 140 : H; drawAirspeedTape(c, th, p); drawAltimeterTape(c, W, th, p); }
 if (!ck) drawSystemsCluster(c, W, H, p, w);
 if ((pl || sc === SCREEN.PAUSED) && !ck && W >= 640 && (p.waterTank > 0 || p.scooping || p.droppingWater || w.mission.goalType === 'fire' || w.mission.goalType === 'scoop'))
  drawWaterTankGauge(c, 322, H - 124, 174, 108, p, w);
 if (W >= 560 && !ck) drawDualRunwayRadar(c, W, H, w, p, st.traffic);
 drawTopTelemetry(c, W, w, p, pr, obj, cs, muted, sc, pls);
 if (pls) drawLandingGrade(c, W, w, p);
 if (pl && !ck && w.mission.requireLanding && !p.onGround && (ils || pls) && W >= 920) drawILSIndicator(c, W, H, w, p);
 if (pl) drawDivertDecisionBanner(c, W, p, w, pr, pls);
}

export function drawDivertDecisionBanner(c, W, p, w, pr, pls = false) {
 const dv = evaluateFuelDivert(w.mission, p, w); if (!dv.atBingo || p.divertedToAlt || !w.altRunway) return;
 const sz = W < 640 ? 11.5 : 14, s = `BINGO ${round(p.fuel)}% — [G] DIVERT ${w.altRunway.name} (${dv.distAlt}m)`;
 c.font = font(900, sz); const tw = min(W - 24, c.measureText(s).width + 32), by = pls ? 162 : 90;
 bx(c, (W - tw) * 0.5, by, tw, 30, 7, 'rgba(255,154,36,0.94)', '#fff3b8', 1.8);
 tx(c, s, W * 0.5, by + 15.5, '#09121c', 900, sz, 'center', 'middle');
}

export function drawWaterTankGauge(c, x, y, w, h, p, wd) {
 const fr = clamp(p.waterTank / 100, 0, 1), fs = wd.fires || [], out = fs.filter((f) => f.extinguished).length;
 drawGlassPanel(c, x, y, w, h, 10, p.scooping ? '#5ef2ff' : p.droppingWater ? '#64dcff' : 'rgba(130,214,245,0.45)');
 tx(c, p.scooping ? 'SCOOPING WATER' : p.droppingWater ? 'WATER CASCADE' : 'WATER TANK [X]', x + 12, y + 10, p.scooping ? '#7cf8ff' : '#8ce4ff', 900, 12);
 tx(c, `${round(p.waterTank)}%`, x + 12, y + 27, '#fff', 900, 22);
 if (fs.length) tx(c, `FIRES ${out}/${fs.length}`, x + w - 12, y + 34, '#ff9854', 900, 12, 'right');
 bx(c, x + 12, y + 58, w - 24, 18, 5, 'rgba(255,255,255,0.14)');
 if (fr > 0.01) { const g = c.createLinearGradient(x + 12, 0, x + w - 12, 0); g.addColorStop(0, '#1fa8e0'); g.addColorStop(1, '#7cf8ff'); bx(c, x + 12, y + 58, (w - 24) * fr, 18, 5, g); }
 tx(c, p.scooping ? 'PONTOON SKIM ACTIVE' : p.waterTank > 5 ? 'READY — PRESS [X] DROP' : 'SKIM LAGOON <6.5m', x + 12, y + 84, p.scooping ? '#a4ffff' : '#a8d4ea', 800, 10);
}

export function drawDualRunwayRadar(c, W, H, w, p, tr = null) {
 const rs = 136, rx = W - rs - 16, ry = H - rs - 16, sc = rs / 1900, cx = rx + 68, cy = ry + 68;
 drawGlassPanel(c, rx, ry, rs, rs, 12, 'rgba(116,220,255,0.65)');
 c.save(); roundRect(c, rx + 4, ry + 18, rs - 8, rs - 22, 8); c.clip();
 c.fillStyle = 'rgba(7,24,42,0.92)'; c.fillRect(rx, ry, rs, rs);
 const cY = cos(-p.yaw), sY = sin(-p.yaw), toR = (x, z) => { const dx = x - p.x, dz = z - p.z; return { x: cx + (dx * cY + dz * sY) * sc, y: cy - (-dx * sY + dz * cY) * sc }; };
 for (const o of w.islands) { const q = toR(o.x, o.z); dt(c, q.x, q.y, max(3, o.radius * sc * 0.85), o.isFireIsland ? 'rgba(136,72,48,0.68)' : 'rgba(42,118,86,0.62)'); }
 c.strokeStyle = 'rgba(255,216,104,0.65)'; c.lineWidth = 1.6; c.setLineDash([4, 3]); c.beginPath();
 [{ x: p.x, z: p.z }, ...w.rings.filter((r) => !r.cleared), getActiveRunway(w)].forEach((pt, i) => { const q = toR(pt.x, pt.z); if (i) c.lineTo(q.x, q.y); else c.moveTo(q.x, q.y); });
 c.stroke(); c.setLineDash([]);
 const st = (rw, cl) => { const a = toR(rw.corners[0].x, rw.corners[0].z), b = toR(rw.corners[2].x, rw.corners[2].z); c.strokeStyle = cl; c.lineWidth = 3.5; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); };
 st(w.runway, '#58f2a6'); if (w.altRunway) st(w.altRunway, '#ffae38');
 for (const r of w.rings) if (!r.cleared) { const q = toR(r.x, r.z); dt(c, q.x, q.y, 2.8, '#ffd86b'); }
 for (const f of w.fires || []) if (!f.extinguished) { const q = toR(f.x, f.z); dt(c, q.x, q.y, 4, '#ff522e'); }
 if (w.rescueVessel) { const q = toR(w.rescueVessel.x, w.rescueVessel.z); dt(c, q.x, q.y, 4, '#ff7038'); }
 for (const tp of tr?.planes || []) { const q = toR(tp.x, tp.z); tri(c, q.x, q.y, 3.5, 3.5, tp.strobe ? '#fff' : '#64f0ff'); }
 tri(c, cx, cy, 4.5, 5.5, '#fff'); c.restore();
 tx(c, 'ARCHIPELAGO ROUTE MAP', cx, ry + 5, '#a4e4ff', 900, 9.5, 'center');
}

export function formatTime(sec) { const s = max(0, floor(sec)); return `${String(floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }
export function drawGlassPanel(c, x, y, w, h, r = 8, b = 'rgba(130,214,245,0.42)') { bx(c, x, y, w, h, r, 'rgba(7,16,28,0.78)', b, 1.4); }

function drawAttitudeAndFpv(c, W, H, p, ck) {
 const cx = W * 0.5, cy = ck ? H * 0.36 : H * 0.44;
 c.save(); c.beginPath(); c.rect(cx - 160, cy - 110, 320, 220); c.clip(); c.translate(cx, cy); c.rotate(-p.roll);
 const oy = ((p.pitch * 180) / PI) * 5.2; c.strokeStyle = 'rgba(116,255,198,0.52)'; c.fillStyle = 'rgba(116,255,198,0.78)'; c.font = font(700, 10.5); c.lineWidth = 1.5;
 for (let d = -20; d <= 20; d += 10) {
  const y = oy - d * 5.2; if (abs(y) > 105) continue; const hs = d ? 42 : 70;
  c.setLineDash(d < 0 ? [6, 5] : []); c.beginPath(); c.moveTo(-hs, y); c.lineTo(-22, y); c.moveTo(22, y); c.lineTo(hs, y);
  if (d) { const tk = d > 0 ? 7 : -7; c.moveTo(-hs, y); c.lineTo(-hs, y + tk); c.moveTo(hs, y); c.lineTo(hs, y + tk); }
  c.stroke();
  if (d) { c.textBaseline = 'middle'; c.textAlign = 'right'; c.fillText(String(abs(d)), -hs - 6, y); c.textAlign = 'left'; c.fillText(String(abs(d)), hs + 6, y); }
 }
 c.setLineDash([]); c.restore();
 const fx = clamp(cx + normAngle(atan2(p.vx, p.vz) - p.yaw) * 200, cx - 110, cx + 110), fy = clamp(cy - (p.vy / max(20, p.speed)) * 170, cy - 85, cy + 85);
 c.strokeStyle = 'rgba(132,255,206,0.92)'; c.lineWidth = 2; c.beginPath(); c.arc(fx, fy, 7.5, 0, TAU); c.moveTo(fx - 18, fy); c.lineTo(fx - 8, fy); c.moveTo(fx + 8, fy); c.lineTo(fx + 18, fy); c.moveTo(fx, fy - 8); c.lineTo(fx, fy - 15); c.stroke();
}

function drawHeadingCompass(c, W, p, obj) {
 const w = min(340, W - 24), h = 46, x = (W - w) * 0.5, y = 14, cx = W * 0.5; drawGlassPanel(c, x, y, w, h, 8);
 const hdg = (((p.yaw * 180) / PI) % 360 + 360) % 360; c.save(); c.beginPath(); c.rect(x + 8, y + 2, w - 16, h - 4); c.clip();
 for (let d = floor((hdg - 55) / 5) * 5; d <= hdg + 55; d += 5) {
  const sx = cx + (d - hdg) * 3.2, mj = ((d % 30) + 30) % 30 === 0, md = ((d % 15) + 15) % 15 === 0;
  c.strokeStyle = mj ? 'rgba(226,248,255,0.95)' : 'rgba(146,198,224,0.55)'; c.lineWidth = mj ? 1.8 : 1;
  c.beginPath(); c.moveTo(sx, y + 42); c.lineTo(sx, y + h - (mj ? 15 : md ? 11 : 8)); c.stroke();
  if (mj && sx > x + 22 && sx < x + w - 22) { const n = ((round(d) % 360) + 360) % 360, lb = ({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' })[n] || String(n).padStart(3, '0'); tx(c, lb, sx, y + 5, lb.length === 1 ? '#ffd86b' : '#eaf7ff', 800, 12, 'center'); }
 }
 if (obj && obj.kind !== 'done') {
  let df = obj.bearingDeg - hdg; while (df > 180) df -= 360; while (df < -180) df += 360;
  tri(c, clamp(cx + df * 3.2, x + 16, x + w - 16), y + 33, 6, 5, obj.kind === 'runway' ? '#58ff9a' : '#ffcf4d');
 }
 c.restore(); bx(c, cx - 46, y + 41, 92, 23, 5, 'rgba(7,17,30,0.96)', '#73e5ff', 1.6);
 tx(c, `HDG ${String(round(hdg)).padStart(3, '0')}°`, cx, y + 52.5, '#fff', 900, 14, 'center', 'middle');
}

function drawAirspeedTape(c, H, p) {
 const w = 86, h = 216, x = 16, y = max(92, round(H * 0.48 - 108)), kt = p.speed * MS_TO_KNOTS, my = y + 108;
 drawGlassPanel(c, x, y, w, h, 8); tx(c, 'SPEED · KT', x + 43, y + 7, '#9be2ff', 800, 10.5, 'center');
 c.save(); c.beginPath(); c.rect(x + 4, y + 22, w - 8, h - 28); c.clip();
 for (const [a0, a1, cl] of [[0, 58, '#ff4d57'], [58, 92, '#e9f6ff'], [92, 165, '#3ee69a'], [165, 220, '#ffb84d']]) { c.fillStyle = cl; c.fillRect(x + w - 10, my - (a1 - kt) * 2.5, 4, (a1 - a0) * 2.5); }
 for (let k = max(0, floor((kt - 44) / 10) * 10); k <= kt + 44; k += 10) {
  const sy = my - (k - kt) * 2.5, mj = k % 20 === 0; c.strokeStyle = mj ? 'rgba(238,251,255,0.92)' : 'rgba(148,200,224,0.5)'; c.lineWidth = mj ? 1.6 : 1;
  c.beginPath(); c.moveTo(x + 74, sy); c.lineTo(x + w - (mj ? 22 : 17), sy); c.stroke();
  if (mj) tx(c, String(k), x + 61, sy, '#eaf8ff', 700, 11.5, 'right', 'middle');
 }
 c.restore(); bx(c, x - 2, my - 17, w - 4, 34, 5, 'rgba(6,16,28,0.97)', p.stalling ? '#ff4d57' : '#6de6ff', 1.8);
 tx(c, String(round(kt)), x + 33, my + 1, p.stalling ? '#ff737b' : '#fff', 900, 19, 'center', 'middle');
 tx(c, 'KT', x + 69, my + 2, '#9be2ff', 800, 10.5, 'center', 'middle');
 if (p.stalling || p.airbrake || p.flaps) {
  bx(c, x, y + h + 6, w, 22, 5, p.stalling ? 'rgba(220,42,54,0.94)' : p.flaps ? 'rgba(46,196,132,0.94)' : 'rgba(230,148,36,0.94)');
  tx(c, p.stalling ? 'STALL' : p.airbrake ? 'AIRBRAKE' : 'FLAPS 20°', x + 43, y + h + 17, p.flaps && !p.stalling ? '#07141e' : '#fff', 900, 10.5, 'center', 'middle');
 }
}

function drawAltimeterTape(c, W, H, p) {
 const w = 94, h = 216, x = W - 110, y = max(92, round(H * 0.48 - 108)), alt = max(0, p.y * METERS_TO_FEET), agl = max(0, p.agl * METERS_TO_FEET), fpm = round(p.vy * MS_TO_FPM), my = y + 108;
 drawGlassPanel(c, x, y, w, h, 8); tx(c, 'ALTITUDE · FT', x + 47, y + 7, '#9be2ff', 800, 10.5, 'center');
 c.save(); c.beginPath(); c.rect(x + 4, y + 22, w - 8, h - 28); c.clip();
 for (let ft = max(0, floor((alt - 240) / 50) * 50); ft <= alt + 240; ft += 50) {
  const sy = my - (ft - alt) * 0.4, mj = ft % 100 === 0; c.strokeStyle = mj ? 'rgba(238,251,255,0.92)' : 'rgba(148,200,224,0.5)'; c.lineWidth = mj ? 1.6 : 1;
  c.beginPath(); c.moveTo(x + 8, sy); c.lineTo(x + (mj ? 20 : 15), sy); c.stroke();
  if (mj) tx(c, String(ft), x + 23, sy, '#eaf8ff', 700, 11.5, 'left', 'middle');
 }
 c.restore(); bx(c, x + 4, my - 17, w - 2, 34, 5, 'rgba(6,16,28,0.97)', p.terrainWarn ? '#ff4d57' : '#6de6ff', 1.8);
 tx(c, String(round(alt)), x + 42, my + 1, p.terrainWarn ? '#ff7d82' : '#fff', 900, 18, 'center', 'middle');
 tx(c, 'FT', x + 82, my + 2, '#9be2ff', 800, 10.5, 'center', 'middle');
 drawGlassPanel(c, x, y + h + 6, w, 40, 6);
 tx(c, 'AGL', x + 7, y + h + 18, '#9be2ff', 800, 10.5, 'left', 'middle'); tx(c, `${round(agl)} FT`, x + w - 7, y + h + 18, agl < 70 && !p.onGround ? '#ffd166' : '#fff', 800, 10.5, 'right', 'middle');
 tx(c, 'VSI', x + 7, y + h + 34, '#9be2ff', 800, 10.5, 'left', 'middle'); tx(c, `${fpm >= 0 ? '+' : ''}${fpm}`, x + w - 7, y + h + 34, fpm < -1150 ? '#ff6d70' : '#a9f5cb', 800, 10.5, 'right', 'middle');
}

function drawSystemsCluster(c, W, H, p, w) {
 const x = 16, h = 108, pw = min(294, W - 32), y = H - 124, tx0 = 30, ty = y + 22, th = 64;
 drawGlassPanel(c, x, y, pw, h, 10); tx(c, 'THR', 41, y + 12, '#8ad6f5', 800, 9.5, 'center', 'middle');
 bx(c, tx0, ty, 22, th, 4, 'rgba(255,255,255,0.1)');
 const tfh = th * clamp(p.throttle, 0, 1), tg = c.createLinearGradient(0, ty + th, 0, ty); tg.addColorStop(0, '#36c9ff'); tg.addColorStop(0.65, '#42e89d'); tg.addColorStop(1, '#ffb648');
 bx(c, tx0 + 2, ty + th - tfh, 18, tfh, 3, tg); bx(c, tx0 - 2, ty + th - tfh - 2, 26, 5, 2, '#fff');
 tx(c, `${round(p.throttle * 100)}%`, 41, y + 98, '#eefaff', 800, 10.5, 'center', 'middle');
 const cx = 66, bw = max(96, pw - 134), fp = clamp(p.fuel, 0, 100), fd = fuelDecisionBingo(fp, w.mission, hypot(p.x - getActiveRunway(w).x, p.z - getActiveRunway(w).z));
 tx(c, 'FUEL', cx, y + 17, fd.atBingo ? '#ff8b78' : '#9dd6f2', 800, 11, 'left', 'middle'); tx(c, `BINGO ${fd.bingo}%`, cx + 34, y + 17, fd.atBingo ? '#ff5f56' : '#ffb84d', 900, 9.5, 'left', 'middle');
 tx(c, `${round(fp)}%`, cx + bw, y + 17, fd.atBingo ? '#ffd166' : '#fff', 900, 12, 'right', 'middle');
 bx(c, cx, y + 26, bw, 13, 4, 'rgba(255,255,255,0.12)'); bx(c, cx, y + 26, bw * (fp / 100), 13, 4, fd.critical ? '#ff4d57' : fd.atBingo ? '#ff9f38' : '#40e8a4');
 c.fillStyle = '#ffd152'; c.fillRect(cx + bw * (fd.bingo / 100) - 1.5, y + 24, 3, 17);
 const hp = clamp(p.health, 0, 100);
 tx(c, 'HULL', cx, y + 54, hp < 85 ? '#ff9282' : '#9dd6f2', 800, 11, 'left', 'middle'); tx(c, `${round(hp)}%`, cx + bw, y + 54, hp < 85 ? '#ff988a' : '#fff', 800, 11, 'right', 'middle');
 bx(c, cx, y + 63, bw, 12, 4, 'rgba(255,255,255,0.12)'); bx(c, cx, y + 63, bw * (hp / 100), 12, 4, hp < 45 ? '#ff4d57' : hp < 85 ? '#ff9f38' : '#58d4ff');
 tx(c, `[F] FLAPS ${p.flaps ? '20°' : '0°'} · [G] ${p.divertedToAlt ? 'ALT' : 'DIVERT'} · [C] CKPT`, cx, y + 92, '#9ac6de', 700, 9.5, 'left', 'middle');
 const wx = x + pw - 38, wy = y + 46, wc = w.mission.weather === 'morning' ? '#7ae9ff' : '#ffbc47';
 c.strokeStyle = 'rgba(130,214,245,0.36)'; c.lineWidth = 1.3; c.beginPath(); c.arc(wx, wy, 22, 0, TAU); c.stroke();
 c.save(); c.translate(wx, wy); c.rotate(atan2(w.currentWindX, w.currentWindZ) - p.yaw);
 c.strokeStyle = wc; c.lineWidth = 2.2; c.beginPath(); c.moveTo(0, 11); c.lineTo(0, -11); c.stroke(); tri(c, 0, -10, 4.5, 4, wc); c.restore();
 tx(c, 'WIND', wx, y + 81, wc, 700, 9.5, 'center', 'middle'); tx(c, `${round(w.currentWindSpeed * MS_TO_KNOTS)} KT`, wx, y + 95, '#fff', 800, 10.5, 'center', 'middle');
}

function drawTopTelemetry(c, W, w, p, pr, obj, cs, muted, sc, pls) {
 const cp = W < 960, lw = cp ? min(358, W - 32) : 396, m = w.mission, isC = sc === SCREEN.COMPLETE || sc === SCREEN.LANDED;
 drawGlassPanel(c, 16, 14, lw, 60, 8, 'rgba(255,212,102,0.52)');
 tx(c, `${GAME_TITLE} · ${m.code} ${m.name} (${m.subtitle.toUpperCase()})`, 28, 22, '#ffd86b', 900, 10.5);
 tx(c, isC ? `Sortie complete · ${getActiveRunway(w).name}` : obj.label, 28, 39, isC ? '#6ef5b0' : '#fff', 800, 13);
 tx(c, isC ? `Touchdown ${pr.landingFpm || 184} FPM · Fuel ${round(p.fuel)}% · Hull ${round(p.health)}%` : obj.sublabel, 28, 57, '#9edaf4', 700, 10.5);
 if (!cp) {
  const rx = W - 320, tot = isC ? cs : cs + pr.ringScore + (pr.firesOut || 0) * 600;
  drawGlassPanel(c, rx, 14, 304, 60, 8);
  tx(c, 'SCORE', rx + 14, 22, '#8ad6f5', 700, 9.5); tx(c, w.fires?.length ? 'FIRES' : 'RINGS', rx + 114, 22, '#8ad6f5', 700, 9.5); tx(c, 'TIME', rx + 194, 22, '#8ad6f5', 700, 9.5);
  tx(c, tot.toLocaleString('en-US'), rx + 14, 36, '#fff', 900, 17);
  tx(c, w.fires?.length ? `${w.fires.filter((f) => f.extinguished).length}/${w.fires.length}` : pr.ringsTotal > 0 ? `${pr.ringsCleared}/${pr.ringsTotal}` : 'ILS', rx + 114, 36, '#ffd86b', 900, 17);
  tx(c, formatTime(pr.elapsed), rx + 194, 36, '#c8f2ff', 900, 17);
  tx(c, `[P] PAUSE · [R] RETRY · [M] ${muted ? 'MUTE' : 'SFX'}`, rx + 14, 58, '#8ab6ce', 700, 9.5);
 }
 if (!isC && p.alertTimer > 0 && p.alertText) {
  c.font = font(800, 12.5); const bw = min(W - 32, max(250, c.measureText(p.alertText).width + 38)), by = pls ? 198 : 126, dng = /HARD|FUEL|SCRAPE/.test(p.alertText);
  drawGlassPanel(c, (W - bw) * 0.5, by, bw, 28, 7, dng ? 'rgba(255,100,96,0.9)' : 'rgba(255,218,108,0.88)');
  tx(c, p.alertText, W * 0.5, by + 14, dng ? '#ff9d96' : '#ffe68e', 800, 12.5, 'center', 'middle');
 }
}

function drawLandingGrade(c, W, w, p) {
 const papi = getPapiStatus(getActiveRunway(w), p), txt = `PAPI (${papi.redCount}R ${papi.whiteCount}W) ${papi.status}`, og = papi.status === 'ON GLIDE';
 c.font = font(900, 14); const bw = min(W - 24, max(326, c.measureText(txt).width + 94)), x0 = (W - bw) * 0.5;
 bx(c, x0, 88, bw, 32, 8, 'rgba(7,17,30,0.92)', og ? 'rgba(88,240,162,0.95)' : 'rgba(255,196,76,0.92)', 2);
 for (let i = 0; i < 4; i += 1) { const iw = papi.lights[3 - i], lx = x0 + 18 + i * 14; dt(c, lx, 104, 7, iw ? 'rgba(255,252,230,0.42)' : 'rgba(255,52,60,0.48)'); dt(c, lx, 104, 4.2, iw ? '#fff' : '#ff3642'); }
 tx(c, txt, x0 + 74, 104.5, og ? '#b8ffd8' : '#ffe59c', 900, 14, 'left', 'middle');
 const td = gradeTouchdownFPM(max(0, -p.vy)), ft = `VS -${td.fpm} FPM · ${og ? 'ON GLIDE' : papi.status} · ${td.label}`;
 c.font = font(900, 13); const fw = min(W - 24, max(306, c.measureText(ft).width + 36));
 bx(c, (W - fw) * 0.5, 125, fw, 29, 7, 'rgba(7,17,30,0.9)', td.fpm <= 400 ? 'rgba(88,224,152,0.92)' : 'rgba(255,184,68,0.9)', 1.8);
 tx(c, ft, W * 0.5, 140, td.fpm <= 400 ? '#c4ffe0' : '#ffe4a8', 900, 13, 'center', 'middle');
}
