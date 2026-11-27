import { clamp, font, GAME_SUBTITLE, GAME_TITLE, METERS_TO_FEET, MS_TO_FPM, MS_TO_KNOTS, normAngle, SCREEN } from './config.js';
import { drawILSIndicator } from './ils.js';
import { fuelDecisionBingo, getActiveObjective, gradeTouchdownFPM, MISSIONS } from './missions.js';
import { flightRecorderLog } from './recorder.js';
import { roundRect } from './render.js';
import { getPapiStatus } from './world.js';

function formatTime(sec) {
 const s = Math.max(0, Math.floor(sec));
 return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function cardinalsForDeg(deg) {
 const d = ((Math.round(deg) % 360) + 360) % 360;
 return d === 0 ? 'N' : d === 90 ? 'E' : d === 180 ? 'S' : d === 270 ? 'W' : String(d).padStart(3, '0');
}

function drawGlassPanel(ctx, x, y, w, h, r = 8, border = 'rgba(130,214,245,0.36)') {
 ctx.fillStyle = 'rgba(9,20,34,0.74)'; ctx.strokeStyle = border; ctx.lineWidth = 1.25;
 roundRect(ctx, x, y, w, h, r); ctx.fill(); ctx.stroke();
}

function drawAttitudeAndFpv(ctx, w, h, p) {
 const cx = w * 0.5, cy = h * 0.44;
 ctx.save(); ctx.beginPath(); ctx.rect(cx - 170, cy - 125, 340, 250); ctx.clip();
 ctx.translate(cx, cy); ctx.rotate(-p.roll);
 const ppd = 5.4, oy = ((p.pitch * 180) / Math.PI) * ppd;
 ctx.strokeStyle = 'rgba(116,255,198,0.56)'; ctx.fillStyle = 'rgba(116,255,198,0.78)'; ctx.font = font(700, 10.5); ctx.lineWidth = 1.5;
 for (let d = -20; d <= 20; d += 10) {
  const y = oy - d * ppd;
  if (Math.abs(y) > 120) continue;
  const hs = d === 0 ? 74 : 44, gp = 24;
  ctx.setLineDash(d < 0 ? [6, 5] : []); ctx.beginPath();
  ctx.moveTo(-hs, y); ctx.lineTo(-gp, y); ctx.moveTo(gp, y); ctx.lineTo(hs, y);
  if (d !== 0) { const tk = d > 0 ? 7 : -7; ctx.moveTo(-hs, y); ctx.lineTo(-hs, y + tk); ctx.moveTo(hs, y); ctx.lineTo(hs, y + tk); }
  ctx.stroke();
  if (d !== 0) {
   ctx.textBaseline = 'middle'; ctx.textAlign = 'right'; ctx.fillText(String(Math.abs(d)), -hs - 6, y);
   ctx.textAlign = 'left'; ctx.fillText(String(Math.abs(d)), hs + 6, y);
  }
 }
 ctx.setLineDash([]); ctx.restore();
 const nd = normAngle(Math.atan2(p.vx, p.vz) - p.yaw);
 const fx = clamp(cx + nd * 210, cx - 120, cx + 120), fy = clamp(cy - (p.vy / Math.max(20, p.speed)) * 180, cy - 95, cy + 95);
 ctx.save(); ctx.strokeStyle = 'rgba(132,255,206,0.9)'; ctx.lineWidth = 2; ctx.beginPath();
 ctx.arc(fx, fy, 7.5, 0, Math.PI * 2); ctx.moveTo(fx - 18, fy); ctx.lineTo(fx - 8, fy);
 ctx.moveTo(fx + 8, fy); ctx.lineTo(fx + 18, fy); ctx.moveTo(fx, fy - 8); ctx.lineTo(fx, fy - 15); ctx.stroke(); ctx.restore();
}

function drawHeadingCompass(ctx, width, p, obj) {
 const w = Math.min(360, width - 24), h = 48, x = (width - w) * 0.5, y = 14, cx = width * 0.5;
 drawGlassPanel(ctx, x, y, w, h, 8);
 const hdg = (((p.yaw * 180) / Math.PI) % 360 + 360) % 360, ppd = 3.2;
 ctx.save(); ctx.beginPath(); ctx.rect(x + 8, y + 2, w - 16, h - 4); ctx.clip();
 const sd = Math.floor((hdg - 55) / 5) * 5;
 ctx.font = font(800, 12); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
 for (let d = sd; d <= hdg + 55; d += 5) {
  const sx = cx + (d - hdg) * ppd, mj = ((d % 30) + 30) % 30 === 0, md = ((d % 15) + 15) % 15 === 0;
  ctx.strokeStyle = mj ? 'rgba(226,248,255,0.95)' : 'rgba(146,198,224,0.55)'; ctx.lineWidth = mj ? 1.8 : 1;
  ctx.beginPath(); ctx.moveTo(sx, y + h - 4); ctx.lineTo(sx, y + h - (mj ? 15 : md ? 11 : 8)); ctx.stroke();
  if (mj && sx > x + 22 && sx < x + w - 22) { const lb = cardinalsForDeg(d); ctx.fillStyle = lb.length === 1 ? '#ffd86b' : '#eaf7ff'; ctx.fillText(lb, sx, y + 5); }
 }
 if (obj && obj.kind !== 'done') {
  let df = obj.bearingDeg - hdg;
  while (df > 180) df -= 360; while (df < -180) df += 360;
  const bx = clamp(cx + df * ppd, x + 16, x + w - 16);
  ctx.fillStyle = obj.kind === 'runway' ? '#58ff9a' : '#ffcf4d';
  ctx.beginPath(); ctx.moveTo(bx, y + h - 18); ctx.lineTo(bx - 6, y + h - 8); ctx.lineTo(bx + 6, y + h - 8); ctx.closePath(); ctx.fill();
 }
 ctx.restore();
 ctx.fillStyle = 'rgba(7,17,30,0.95)'; ctx.strokeStyle = '#73e5ff'; ctx.lineWidth = 1.6;
 roundRect(ctx, cx - 45, y + h - 5, 90, 23, 5); ctx.fill(); ctx.stroke();
 ctx.fillStyle = '#fff'; ctx.font = font(900, 14); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
 ctx.fillText(`HDG ${String(Math.round(hdg)).padStart(3, '0')}°`, cx, y + h + 6.5);
}

function drawAirspeedTape(ctx, height, p) {
 const w = 88, h = 236, x = 18, y = Math.round(height * 0.5 - h * 0.5) - 18;
 drawGlassPanel(ctx, x, y, w, h, 8);
 const kt = p.speed * MS_TO_KNOTS, my = y + h * 0.5, pk = 2.6;
 ctx.fillStyle = '#9be2ff'; ctx.font = font(800, 11); ctx.textAlign = 'center'; ctx.fillText('SPEED · KT', x + w * 0.5, y + 14);
 ctx.save(); ctx.beginPath(); ctx.rect(x + 4, y + 22, w - 8, h - 28); ctx.clip();
 for (const [a0, a1, c] of [[0, 58, '#ff4d57'], [58, 92, '#e9f6ff'], [92, 165, '#3ee69a'], [165, 220, '#ffb84d']]) {
  ctx.fillStyle = c; ctx.fillRect(x + w - 10, my - (a1 - kt) * pk, 4, (a1 - a0) * pk);
 }
 const sk = Math.max(0, Math.floor((kt - 48) / 10) * 10);
 ctx.font = font(700, 12); ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
 for (let k = sk; k <= kt + 48; k += 10) {
  const sy = my - (k - kt) * pk, mj = k % 20 === 0;
  ctx.strokeStyle = mj ? 'rgba(238,251,255,0.92)' : 'rgba(148,200,224,0.5)'; ctx.lineWidth = mj ? 1.6 : 1;
  ctx.beginPath(); ctx.moveTo(x + w - 12, sy); ctx.lineTo(x + w - (mj ? 22 : 18), sy); ctx.stroke();
  if (mj) { ctx.fillStyle = '#eaf8ff'; ctx.fillText(String(k), x + w - 25, sy); }
 }
 ctx.restore();
 ctx.fillStyle = 'rgba(6,16,28,0.97)'; ctx.strokeStyle = p.stalling ? '#ff4d57' : p.overSpeedWarn ? '#ffb84d' : '#6de6ff'; ctx.lineWidth = 1.8;
 roundRect(ctx, x - 2, my - 17, w - 6, 34, 5); ctx.fill(); ctx.stroke();
 ctx.fillStyle = p.stalling ? '#ff737b' : '#fff'; ctx.font = font(900, 19); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
 ctx.fillText(String(Math.round(kt)), x + (w - 8) * 0.5 - 7, my + 1);
 ctx.font = font(800, 10.5); ctx.fillStyle = '#9be2ff'; ctx.fillText('KT', x + w - 19, my + 2);
 if (p.stalling || p.airbrake || p.overSpeedWarn) {
  ctx.fillStyle = p.stalling ? 'rgba(220,42,54,0.92)' : 'rgba(230,148,36,0.92)';
  roundRect(ctx, x, y + h + 8, w, 22, 5); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = font(800, 11); ctx.fillText(p.stalling ? 'STALL' : p.overSpeedWarn ? 'OVERSPEED' : 'AIRBRAKE', x + w * 0.5, y + h + 19);
 }
}

function drawAltimeterTape(ctx, width, height, p) {
 const w = 96, h = 236, x = width - w - 18, y = Math.round(height * 0.5 - h * 0.5) - 18;
 drawGlassPanel(ctx, x, y, w, h, 8);
 const alt = Math.max(0, p.y * METERS_TO_FEET), agl = Math.max(0, p.agl * METERS_TO_FEET), fpm = Math.round(p.vy * MS_TO_FPM);
 const my = y + h * 0.5, pf = 0.42;
 ctx.fillStyle = '#9be2ff'; ctx.font = font(800, 11); ctx.textAlign = 'center'; ctx.fillText('ALTITUDE · FT', x + w * 0.5, y + 14);
 ctx.save(); ctx.beginPath(); ctx.rect(x + 4, y + 22, w - 8, h - 28); ctx.clip();
 const sf = Math.max(0, Math.floor((alt - 260) / 50) * 50);
 ctx.font = font(700, 12); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
 for (let ft = sf; ft <= alt + 260; ft += 50) {
  const sy = my - (ft - alt) * pf, mj = ft % 100 === 0;
  ctx.strokeStyle = mj ? 'rgba(238,251,255,0.92)' : 'rgba(148,200,224,0.5)'; ctx.lineWidth = mj ? 1.6 : 1;
  ctx.beginPath(); ctx.moveTo(x + 8, sy); ctx.lineTo(x + (mj ? 20 : 15), sy); ctx.stroke();
  if (mj) { ctx.fillStyle = '#eaf8ff'; ctx.fillText(String(ft), x + 24, sy); }
 }
 ctx.restore();
 ctx.fillStyle = 'rgba(6,16,28,0.97)'; ctx.strokeStyle = p.terrainWarn ? '#ff4d57' : '#6de6ff'; ctx.lineWidth = 1.8;
 roundRect(ctx, x + 6, my - 17, w - 4, 34, 5); ctx.fill(); ctx.stroke();
 ctx.fillStyle = p.terrainWarn ? '#ff7d82' : '#fff'; ctx.font = font(900, 18); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
 ctx.fillText(String(Math.round(alt)), x + w * 0.5 - 4, my + 1);
 ctx.font = font(800, 10.5); ctx.fillStyle = '#9be2ff'; ctx.fillText('FT', x + w - 12, my + 2);
 drawGlassPanel(ctx, x, y + h + 8, w, 42, 6);
 ctx.font = font(800, 11); ctx.textAlign = 'left'; ctx.fillStyle = '#9be2ff'; ctx.fillText('AGL', x + 8, y + h + 21);
 ctx.textAlign = 'right'; ctx.fillStyle = agl < 70 && !p.onGround ? '#ffd166' : '#fff'; ctx.fillText(`${Math.round(agl)} FT`, x + w - 8, y + h + 21);
 ctx.textAlign = 'left'; ctx.fillStyle = '#9be2ff'; ctx.fillText('VSI', x + 8, y + h + 38);
 ctx.textAlign = 'right'; ctx.fillStyle = fpm < -1150 ? '#ff6d70' : '#a9f5cb'; ctx.fillText(`${fpm >= 0 ? '+' : ''}${fpm}`, x + w - 8, y + h + 38);
}

function drawSystemsCluster(ctx, width, height, p, w, screen) {
 const x = 18, h = 114, pw = Math.min(296, width - 36), y = height - h - 16;
 drawGlassPanel(ctx, x, y, pw, h, 10);
 const tx = x + 16, ty = y + 24, tw = 24, th = 68;
 ctx.fillStyle = '#8ad6f5'; ctx.font = font(700, 10); ctx.textAlign = 'center'; ctx.fillText('THR', tx + tw * 0.5, y + 14);
 ctx.fillStyle = 'rgba(255,255,255,0.1)'; roundRect(ctx, tx, ty, tw, th, 5); ctx.fill();
 const tfh = th * clamp(p.throttle, 0, 1), tg = ctx.createLinearGradient(0, ty + th, 0, ty);
 tg.addColorStop(0, '#36c9ff'); tg.addColorStop(0.65, '#42e89d'); tg.addColorStop(1, '#ffb648');
 ctx.fillStyle = tg; roundRect(ctx, tx + 2, ty + th - tfh, tw - 4, tfh, 3); ctx.fill();
 ctx.fillStyle = '#fff'; roundRect(ctx, tx - 3, ty + th - tfh - 3, tw + 6, 6, 2); ctx.fill();
 ctx.fillStyle = '#eefaff'; ctx.font = font(800, 11); ctx.fillText(`${Math.round(p.throttle * 100)}%`, tx + tw * 0.5, y + h - 8);

 const cx = x + 56, bw = Math.max(96, pw - 148), fp = clamp(p.fuel, 0, 100);
 const distRw = Math.hypot(p.x - w.runway.x, p.z - w.runway.z);
 const fd = fuelDecisionBingo(fp, w.mission, distRw);
 ctx.textAlign = 'left'; ctx.fillStyle = fd.atBingo ? '#ff8b78' : '#9dd6f2'; ctx.font = font(800, 11);
 ctx.fillText('FUEL', cx, y + 18);
 ctx.fillStyle = fd.atBingo ? '#ff5f56' : '#ffb84d'; ctx.font = font(900, 9.5);
 ctx.fillText(`BINGO ${fd.bingo}%`, cx + 34, y + 18);
 ctx.textAlign = 'right'; ctx.fillStyle = fd.atBingo ? '#ffd166' : '#fff'; ctx.font = font(800, 11);
 ctx.fillText(`${Math.round(fp)}%`, cx + bw, y + 18);
 ctx.fillStyle = 'rgba(255,255,255,0.12)'; roundRect(ctx, cx, y + 27, bw, 13, 4); ctx.fill();
 ctx.fillStyle = fd.critical ? '#ff4d57' : fd.atBingo ? '#ff9f38' : '#40e8a4';
 roundRect(ctx, cx, y + 27, bw * (fp / 100), 13, 4); ctx.fill();
 const bx = cx + bw * (fd.bingo / 100);
 ctx.fillStyle = '#ffd152'; ctx.fillRect(bx - 1.6, y + 25, 3.2, 17);
 ctx.fillStyle = '#ff5442'; ctx.fillRect(bx - 0.8, y + 26, 1.6, 15);

 const hp = clamp(p.health, 0, 100);
 ctx.textAlign = 'left'; ctx.fillStyle = '#9dd6f2'; ctx.font = font(700, 11); ctx.fillText('AIRFRAME', cx, y + 59);
 ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.fillText(`${Math.round(hp)}%`, cx + bw, y + 59);
 ctx.fillStyle = 'rgba(255,255,255,0.12)'; roundRect(ctx, cx, y + 65, bw, 12, 4); ctx.fill();
 ctx.fillStyle = hp < 35 ? '#ff4d57' : hp < 70 ? '#ffbc47' : '#58d4ff'; roundRect(ctx, cx, y + 65, bw * (hp / 100), 12, 4); ctx.fill();
 ctx.textAlign = 'left'; ctx.font = font(600, 10); ctx.fillStyle = '#9ac0d8';
 ctx.fillText(`BURN ${p.fuelBurnRate.toFixed(1)}%/s · LAND <92 KT`, cx, y + 97);

 const wx = x + pw - 42, wy = y + 48;
 ctx.strokeStyle = 'rgba(130,214,245,0.36)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(wx, wy, 24, 0, Math.PI * 2); ctx.stroke();
 ctx.save(); ctx.translate(wx, wy); ctx.rotate(Math.atan2(w.currentWindX, w.currentWindZ) - p.yaw);
 const wc = w.mission.weather === 'storm' || w.mission.weather === 'dusk' ? '#ffbc47' : '#7ae9ff';
 ctx.strokeStyle = wc; ctx.fillStyle = wc; ctx.lineWidth = 2.2;
 ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, -12); ctx.stroke();
 ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(-5, -6); ctx.lineTo(5, -6); ctx.closePath(); ctx.fill(); ctx.restore();
 ctx.textAlign = 'center'; ctx.fillStyle = wc; ctx.font = font(700, 10); ctx.fillText('WIND', wx, y + 86);
 ctx.fillStyle = '#fff'; ctx.font = font(800, 11); ctx.fillText(`${Math.round(w.currentWindSpeed * MS_TO_KNOTS)} KT`, wx, y + 100);

 if (screen === SCREEN.PLAYING && fd.atBingo) {
  const dw = Math.min(312, width - 36), dh = 46, dx = x, dy = y - dh - 8;
  ctx.fillStyle = 'rgba(24,11,10,0.93)'; ctx.strokeStyle = fd.critical ? '#ff544e' : '#ffb838'; ctx.lineWidth = 2;
  roundRect(ctx, dx, dy, dw, dh, 8); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd86b'; ctx.font = font(900, 11);
  ctx.fillText(`FUEL DECISION · ${Math.round(fp)}% ≤ ${fd.bingo}% BINGO`, dx + 12, dy + 14);
  ctx.fillStyle = '#ffffff'; ctx.font = font(900, 12.5);
  ctx.fillText(fd.pill, dx + 12, dy + 32);
 }
}

function drawTacticalRadar(ctx, width, height, w, p) {
 const r = width < 600 ? 44 : 64, cx = width - r - 20, cy = height - r - 20, sc = (r - 8) / 1450;
 ctx.save(); ctx.fillStyle = 'rgba(7,19,32,0.8)'; ctx.strokeStyle = 'rgba(116,214,248,0.55)'; ctx.lineWidth = 1.6;
 ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
 ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, Math.PI * 2); ctx.clip();
 ctx.strokeStyle = 'rgba(98,178,212,0.22)'; ctx.lineWidth = 1; ctx.beginPath();
 ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke();
 const cY = Math.cos(p.yaw), sY = Math.sin(p.yaw);
 const toR = (wx, wz) => { const dx = wx - p.x, dz = wz - p.z; return { x: cx + (dx * cY - dz * sY) * sc, y: cy - (dx * sY + dz * cY) * sc }; };
 for (let i = 0; i < w.islands.length; i += 1) {
  const o = w.islands[i], pt = toR(o.x, o.z);
  ctx.fillStyle = o.isRunwayIsland ? 'rgba(98,194,134,0.55)' : 'rgba(74,158,114,0.38)';
  ctx.beginPath(); ctx.arc(pt.x, pt.y, Math.max(3, o.radius * sc), 0, Math.PI * 2); ctx.fill();
 }
 const r0 = toR(w.runway.x - w.runway.sinH * 210, w.runway.z - w.runway.cosH * 210);
 const r1 = toR(w.runway.x + w.runway.sinH * 210, w.runway.z + w.runway.cosH * 210);
 ctx.strokeStyle = '#58ff9a'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(r0.x, r0.y); ctx.lineTo(r1.x, r1.y); ctx.stroke();
 const act = w.rings.find((rg) => !rg.cleared);
 for (let i = 0; i < w.rings.length; i += 1) {
  const rg = w.rings[i]; if (rg.cleared) continue;
  const pt = toR(rg.x, rg.z), isN = act && rg.id === act.id;
  ctx.fillStyle = isN ? '#ffd86b' : '#7ae7ff'; ctx.beginPath(); ctx.arc(pt.x, pt.y, isN ? 4.5 : 2.7, 0, Math.PI * 2); ctx.fill();
 }
 ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(cx, cy - 7); ctx.lineTo(cx + 5, cy + 5); ctx.lineTo(cx, cy + 2); ctx.lineTo(cx - 5, cy + 5); ctx.closePath(); ctx.fill();
 ctx.restore();
 ctx.fillStyle = '#92d6f4'; ctx.font = font(700, 10); ctx.textAlign = 'center'; ctx.fillText('RADAR · RWY', cx, cy + r + 12);
}

function drawTopTelemetry(ctx, width, w, p, prog, obj, campScore, muted, screen, showPills) {
 const compact = width < 960, lx = 18, ly = 14, lw = compact ? Math.min(260, width - 36) : 382;
 drawGlassPanel(ctx, lx, ly, lw, 60, 8);
 const m = w.mission, isC = screen === SCREEN.COMPLETE || screen === SCREEN.LANDED;
 ctx.fillStyle = m.weather === 'storm' || m.weather === 'dusk' ? '#ffb75e' : '#ffd86b'; ctx.font = font(800, 11); ctx.textAlign = 'left';
 ctx.fillText(compact ? `${m.code} · ${m.name}` : `${m.code} · ${m.name}  —  ${m.subtitle.toUpperCase()}`, lx + 12, ly + 18);
 ctx.fillStyle = isC ? '#6ef5b0' : '#fff'; ctx.font = font(700, 13);
 ctx.fillText(isC ? `Sortie complete · Secured on ${w.runway.name}` : obj.label, lx + 12, ly + 37);
 ctx.fillStyle = '#9edaf4'; ctx.font = font(600, 11);
 ctx.fillText(isC ? `Touchdown ${prog.landingTouchSpeedKt || 76} KT · Fuel remaining ${Math.round(p.fuel)}%` : obj.sublabel, lx + 12, ly + 52);

 if (!compact) {
  const rw = 310, rx = width - rw - 18;
  drawGlassPanel(ctx, rx, ly, rw, 60, 8);
  const sc = isC ? campScore : campScore + prog.ringScore;
  ctx.textAlign = 'left'; ctx.fillStyle = '#8ad6f5'; ctx.font = font(700, 10);
  ctx.fillText('SCORE', rx + 14, ly + 18); ctx.fillText('RINGS', rx + 114, ly + 18); ctx.fillText('TIME', rx + 190, ly + 18);
  ctx.fillStyle = '#fff'; ctx.font = font(800, 17); ctx.fillText(sc.toLocaleString('en-US'), rx + 14, ly + 39);
  ctx.fillStyle = '#ffd86b'; ctx.fillText(prog.ringsTotal > 0 ? `${prog.ringsCleared}/${prog.ringsTotal}` : 'ILS', rx + 114, ly + 39);
  ctx.fillStyle = '#c8f2ff'; ctx.fillText(formatTime(prog.elapsed), rx + 190, ly + 39);
  ctx.fillStyle = '#8ab6ce'; ctx.font = font(600, 10); ctx.fillText(`[P] PAUSE · [R] RESTART · [M] ${muted ? 'MUTED' : 'SFX ON'}`, rx + 14, ly + 54);
 }
 if (!isC && p.alertTimer > 0 && p.alertText) {
  ctx.font = font(800, 13);
  const bw = Math.min(width - 32, Math.max(260, ctx.measureText(p.alertText).width + 44)), bx = (width - bw) * 0.5, by = showPills ? 162 : 92;
  const dng = /HARD|FUEL|SCRAPE/.test(p.alertText);
  drawGlassPanel(ctx, bx, by, bw, 30, 7, dng ? 'rgba(255,100,96,0.88)' : 'rgba(255,218,108,0.86)');
  ctx.fillStyle = dng ? '#ff9d96' : '#ffe68e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(p.alertText, width * 0.5, by + 15);
 }
}

function drawLandingGrade(ctx, width, w, p) {
 const papi = getPapiStatus(w.runway, p), txt = `PAPI (${papi.redCount} red ${papi.whiteCount} white) ${papi.status}`;
 ctx.font = font(900, 14.5);
 const lw = 66, bw = Math.min(width - 24, Math.max(348, ctx.measureText(txt).width + lw + 34)), bx = (width - bw) * 0.5, by = 86, og = papi.status === 'ON GLIDE';
 ctx.fillStyle = 'rgba(7,17,30,0.9)'; ctx.strokeStyle = og ? 'rgba(88,240,162,0.95)' : 'rgba(255,196,76,0.92)'; ctx.lineWidth = 2;
 roundRect(ctx, bx, by, bw, 34, 8); ctx.fill(); ctx.stroke();
 for (let i = 0; i < 4; i += 1) {
  const iw = papi.lights[3 - i], lx = bx + 20 + i * 14, ly = by + 17;
  ctx.fillStyle = iw ? 'rgba(255,252,230,0.4)' : 'rgba(255,52,60,0.45)'; ctx.beginPath(); ctx.arc(lx, ly, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = iw ? '#fff' : '#ff3642'; ctx.beginPath(); ctx.arc(lx, ly, 4.4, 0, Math.PI * 2); ctx.fill();
 }
 ctx.fillStyle = og ? '#b8ffd8' : '#ffe59c'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(txt, bx + lw + 10, by + 17.5);
 const td = gradeTouchdownFPM(Math.max(0, -p.vy)), sl = og ? 'ON GLIDESLOPE' : papi.status === 'HIGH' ? 'TOO HIGH' : 'TOO LOW';
 const pc = td.fpm <= 200 ? 'GREASED PACE' : td.fpm <= 400 ? 'FIRM PACE' : 'EASE THE SINK', ft = `VS -${td.fpm} FPM · ${sl} · ${pc}`;
 ctx.font = font(900, 13.5);
 const fw = Math.min(width - 24, Math.max(326, ctx.measureText(ft).width + 44)), fx = (width - fw) * 0.5, fy = 125;
 ctx.fillStyle = 'rgba(7,17,30,0.88)'; ctx.strokeStyle = td.fpm <= 400 ? 'rgba(88,224,152,0.92)' : 'rgba(255,184,68,0.9)'; ctx.lineWidth = 1.8;
 roundRect(ctx, fx, fy, fw, 31, 7); ctx.fill(); ctx.stroke();
 ctx.fillStyle = td.fpm <= 400 ? '#c4ffe0' : '#ffe4a8'; ctx.textAlign = 'center'; ctx.fillText(ft, width * 0.5, fy + 16);
}

export function renderHud(ctx, width, height, state) {
 const { world: w, plane: p, progress: prog, screen, campaignScore, muted } = state;
 const obj = getActiveObjective(w.mission, prog, w, p);
 const distRw = Math.hypot(p.x - w.runway.x, p.z - w.runway.z);
 const left = prog.ringsTotal - prog.ringsCleared;
 const isIls = w.mission.goalType === 'ils';
 const showPills = screen === SCREEN.PLAYING && w.mission.requireLanding && !p.onGround && ((isIls && distRw < 1500) || (p.agl < 115 && (left <= 0 || (left === 1 && distRw < 680))));
 const showIls = screen === SCREEN.PLAYING && w.mission.requireLanding && !p.onGround && (isIls || showPills);
 if (screen === SCREEN.PLAYING || screen === SCREEN.PAUSED) drawAttitudeAndFpv(ctx, width, height, p);
 if (width >= 640) drawHeadingCompass(ctx, width, p, obj);
 if (width >= 560) { drawAirspeedTape(ctx, height, p); drawAltimeterTape(ctx, width, height, p); }
 drawSystemsCluster(ctx, width, height, p, w, screen);
 if (width >= 560) drawTacticalRadar(ctx, width, height, w, p);
 drawTopTelemetry(ctx, width, w, p, prog, obj, campaignScore, muted, screen, showPills);
 if (showPills) drawLandingGrade(ctx, width, w, p);
 if (showIls) drawILSIndicator(ctx, width, height, w, p);
}

export function renderScreenOverlay(ctx, width, height, state) {
 const btns = [];
 const { screen, selectedMissionIndex, progress: prog, breakdown: bd, plane: p, world: w, campaignScore, invertPitch } = state;

 if (screen === SCREEN.TITLE) {
  const pw = Math.min(314, width - 24), ph = 504, px = width < 520 ? (width - pw) * 0.5 : 112, py = 80;
  ctx.fillStyle = 'rgba(8,19,34,0.87)'; ctx.strokeStyle = 'rgba(130,216,248,0.6)'; ctx.lineWidth = 1.6;
  roundRect(ctx, px, py, pw, ph, 12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e85a40'; roundRect(ctx, px + 14, py + 12, 48, 4, 2); ctx.fill();
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffd86b'; ctx.font = font(800, 9.5); ctx.fillText('KESTREL AIR SERVICE · ARCHIPELAGO DISPATCH', px + 14, py + 21);
  ctx.fillStyle = '#fff'; ctx.font = font(900, 24); ctx.fillText(GAME_TITLE, px + 14, py + 35);
  ctx.fillStyle = '#7ee4ff'; ctx.font = font(700, 11.5); ctx.fillText(`${GAME_SUBTITLE} · 6 SORTIES · 6 MISSIONS`, px + 14, py + 64);
  ctx.fillStyle = '#ffd86b'; ctx.font = font(800, 9.5);
  ctx.fillText('ILS APPROACH · 6 SORTIES · FUEL DECISIONS', px + 14, py + 80);
  ctx.fillText('FLIGHT RECORDER · COCKPIT · PAPI + FPM GRADE', px + 14, py + 93);
  ctx.fillStyle = '#9cc6de'; ctx.font = font(700, 9.2); ctx.fillText('SELECT SORTIE (KEYS 1–6 OR CLICK)', px + 14, py + 109);
  const titles = [
   '1. RING RUN · Archipelago Slalom', '2. ISLAND HOP · Runway Landing', '3. STORM COURIER · Crosswind Run',
   '4. RIDGE RESCUE · Medic Pickup', '5. WILDFIRE SCOOP · Fire Drop', '6. DUSK ILS · Instrument Approach',
  ];
  const subs = [
   '6 golden sky rings · clear morning · manage fuel', '2 approach gates + runway flare landing (<92 KT)',
   '5 storm rings · 22 KT crosswind · bingo fuel land', '3 ridge gates + short lighthouse strip landing',
   '5 low scoop passes + fire drop + tight fuel land', 'No rings · low-vis dusk ILS 109.9 · tight fuel',
  ];
  for (let i = 0; i < MISSIONS.length; i += 1) {
   const by = py + 124 + i * 40, bh = 35, bw = pw - 28, sel = i === selectedMissionIndex;
   ctx.fillStyle = sel ? 'rgba(42,114,158,0.6)' : 'rgba(19,38,60,0.75)';
   ctx.strokeStyle = sel ? '#ffd86b' : i === 5 ? 'rgba(255,112,226,0.52)' : 'rgba(120,186,218,0.3)';
   ctx.lineWidth = sel ? 1.8 : 1; roundRect(ctx, px + 14, by, bw, bh, 7); ctx.fill(); ctx.stroke();
   ctx.fillStyle = sel ? '#ffd86b' : i === 5 ? '#ff9ef0' : '#9ad8f2'; ctx.font = font(800, 10.6); ctx.fillText(titles[i], px + 22, by + 5);
   ctx.fillStyle = '#d3e9f6'; ctx.font = font(500, 9.3); ctx.fillText(subs[i], px + 22, by + 19.5);
   btns.push({ id: `mission-${i}`, x: px + 14, y: by, w: bw, h: bh });
  }
  const cy = py + 370;
  ctx.fillStyle = '#9cc6de'; ctx.font = font(700, 9.2); ctx.fillText('FLIGHT CONTROLS', px + 14, cy);
  ctx.fillStyle = '#e4f4fc'; ctx.font = font(600, 9.5);
  ctx.fillText('WASD / Arrows : Pitch & Bank · Mouse : Gentle Steer', px + 14, cy + 13);
  ctx.fillText('Shift / Ctrl : Throttle · Space : Airbrake · C : Cockpit', px + 14, cy + 25.5);
  ctx.fillStyle = '#9acae3'; ctx.fillText(`P : Pause · R : Restart · I : Pitch ${invertPitch ? 'Inverted' : 'Normal'} · M : Audio`, px + 14, cy + 38);
  const bx = px + 14, by = py + ph - 44, bw = pw - 28, bh = 34;
  const g = ctx.createLinearGradient(bx, by, bx + bw, by); g.addColorStop(0, '#f0673a'); g.addColorStop(1, '#f4a938');
  ctx.fillStyle = g; roundRect(ctx, bx, by, bw, bh, 8); ctx.fill();
  ctx.fillStyle = '#111a26'; ctx.font = font(900, 12.5); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('TAKE OFF — PRESS ENTER OR CLICK', bx + bw * 0.5, by + bh * 0.5 + 1);
  btns.push({ id: 'start', x: bx, y: by, w: bw, h: bh });
 } else if (screen === SCREEN.PAUSED) {
  const pw = Math.min(360, width - 24), ph = 188, px = (width - pw) * 0.5, py = (height - ph) * 0.5;
  drawGlassPanel(ctx, px, py, pw, ph, 12, 'rgba(130,218,250,0.72)');
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffd86b'; ctx.font = font(900, 24); ctx.fillText('FLIGHT PAUSED', width * 0.5, py + 24);
  ctx.fillStyle = '#d7effa'; ctx.font = font(600, 13); ctx.fillText(`${w.mission.code} · ${w.mission.name}`, width * 0.5, py + 58);
  ctx.fillStyle = '#9ec6dc'; ctx.font = font(600, 12); ctx.fillText('Press P to Resume · R to Restart · Enter for Menu', width * 0.5, py + 86);
  const bw = Math.min(146, (pw - 64) * 0.5), bh = 38;
  ctx.fillStyle = '#42d49a'; roundRect(ctx, px + 24, py + ph - 58, bw, bh, 7); ctx.fill();
  ctx.fillStyle = '#091a28'; ctx.font = font(800, 13); ctx.textBaseline = 'middle'; ctx.fillText('RESUME (P)', px + 24 + bw * 0.5, py + ph - 39);
  btns.push({ id: 'resume', x: px + 24, y: py + ph - 58, w: bw, h: bh });
  ctx.fillStyle = '#f28b3c'; roundRect(ctx, px + pw - bw - 24, py + ph - 58, bw, bh, 7); ctx.fill();
  ctx.fillStyle = '#091a28'; ctx.fillText('RESTART (R)', px + pw - bw - 24 + bw * 0.5, py + ph - 39);
  btns.push({ id: 'restart', x: px + pw - bw - 24, y: py + ph - 58, w: bw, h: bh });
 } else if (screen === SCREEN.CRASHED) {
  const pw = Math.min(430, width - 24), ph = 248, px = (width - pw) * 0.5, py = (height - ph) * 0.5 - 12;
  ctx.fillStyle = 'rgba(20,10,14,0.88)'; ctx.strokeStyle = 'rgba(255,92,86,0.85)'; ctx.lineWidth = 2;
  roundRect(ctx, px, py, pw, ph, 12); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.fillStyle = '#ff6a64'; ctx.font = font(900, width < 480 ? 20 : 26); ctx.fillText('AIRCRAFT LOST — SORTIE FAILED', width * 0.5, py + 22);
  ctx.fillStyle = '#ffd59e'; ctx.font = font(800, 14); ctx.fillText(p.crashCause || 'CRITICAL AIRFRAME IMPACT', width * 0.5, py + 64);
  ctx.fillStyle = '#d3e4ef'; ctx.font = font(600, 12);
  ctx.fillText(`Rings: ${prog.ringsCleared}/${prog.ringsTotal} · Fuel Left: ${Math.round(p.fuel)}% · Time: ${formatTime(prog.elapsed)}`, width * 0.5, py + 104);
  ctx.fillStyle = '#9bb8cc'; ctx.fillText('Keep approach speed <92 KT with Ctrl + Space airbrake.', width * 0.5, py + 136);
  const bw = Math.min(176, (pw - 68) * 0.5), bh = 40;
  ctx.fillStyle = '#f26d44'; roundRect(ctx, px + 24, py + ph - 62, bw, bh, 8); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = font(800, 12.5); ctx.textBaseline = 'middle'; ctx.fillText('RETRY MISSION (R)', px + 24 + bw * 0.5, py + ph - 42);
  btns.push({ id: 'restart', x: px + 24, y: py + ph - 62, w: bw, h: bh });
  ctx.fillStyle = 'rgba(130,214,245,0.2)'; ctx.strokeStyle = 'rgba(130,214,245,0.65)'; ctx.lineWidth = 1.4;
  roundRect(ctx, px + pw - bw - 24, py + ph - 62, bw, bh, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#dff6ff'; ctx.fillText('DISPATCH MENU', px + pw - bw - 24 + bw * 0.5, py + ph - 42);
  btns.push({ id: 'menu', x: px + pw - bw - 24, y: py + ph - 62, w: bw, h: bh });
 } else if (screen === SCREEN.COMPLETE || screen === SCREEN.LANDED) {
  const wide = width >= 920;
  const pw = wide ? 486 : Math.min(460, width - 24), ph = 326;
  const rw = wide ? 344 : pw, rh = wide ? 326 : 220;
  const px = wide ? Math.round((width - (pw + rw + 16)) * 0.5) : Math.round((width - pw) * 0.5);
  const py = 82;
  const rx = wide ? px + pw + 16 : px, ryPanel = wide ? py : py + ph + 12;

  ctx.fillStyle = 'rgba(8,20,34,0.9)'; ctx.strokeStyle = 'rgba(255,216,107,0.88)'; ctx.lineWidth = 2;
  roundRect(ctx, px, py, pw, ph, 12); ctx.fill(); ctx.stroke();
  const isLast = w.mission.number >= MISSIONS.length;
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillStyle = '#62f2aa'; ctx.font = font(800, 11);
  ctx.fillText(isLast ? 'ALL 6 SORTIES DELIVERED · ARCHIPELAGO RUN COMPLETE' : `${w.mission.code} COMPLETE · LOGBOOK VERIFIED`, px + 20, py + 16);
  ctx.fillStyle = '#fff'; ctx.font = font(900, 23); ctx.fillText(`${w.mission.name} CLEARED`, px + 20, py + 33);
  const grade = bd ? bd.grade : 'A';
  ctx.fillStyle = grade === 'S' ? '#ffd86b' : grade === 'A' ? '#58f2a6' : '#7ae3ff';
  roundRect(ctx, px + pw - 68, py + 16, 46, 46, 10); ctx.fill();
  ctx.fillStyle = '#091826'; ctx.font = font(900, 26); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(grade, px + pw - 45, py + 40);

  const fuelOutcome = prog.fuelDecision || fuelDecisionBingo(p.fuel, w.mission, 0).outcome;
  const rows = [
   [w.mission.ringCount > 0 ? 'Sky Rings Bonus' : 'ILS Instrument Approach', `+${(bd?.ringScore ?? 0).toLocaleString('en-US')}`, '#ffe58f'],
   [
    w.mission.requireLanding
     ? `Landing (${prog.landingTouchSpeedKt || 74} KT · ${prog.landingCenterOffset}m CL · ${prog.landingFpm || 0} FPM · ${(prog.landingGrade || 'FIRM').split(' ')[0]})`
     : 'Clean Sortie Bonus',
    `+${(bd?.landingScore ?? 0).toLocaleString('en-US')}`, '#7ef5ba',
   ],
   ['Time & Fuel Efficiency', `+${((bd?.timeScore ?? 0) + (bd?.fuelScore ?? 0)).toLocaleString('en-US')}`, '#9ce6ff'],
   [`Fuel Decision: ${fuelOutcome}`, `${Math.round(p.fuel)}% LEFT`, '#ffd86b'],
   [`Airframe Damage Penalty (${bd?.damagePct ?? 0}%)`, `-${(bd?.damagePenalty ?? 0).toLocaleString('en-US')}`, (bd?.damagePenalty ?? 0) > 0 ? '#ff8078' : '#96b8cc'],
  ];
  let ry = py + 74;
  ctx.textBaseline = 'middle';
  for (let i = 0; i < rows.length; i += 1) {
   ctx.fillStyle = i === 3 ? 'rgba(255,204,88,0.12)' : 'rgba(255,255,255,0.05)';
   roundRect(ctx, px + 18, ry, pw - 36, 25, 5); ctx.fill();
   ctx.textAlign = 'left'; ctx.fillStyle = i === 3 ? '#ffe89c' : '#d8eef9'; ctx.font = font(i === 3 ? 800 : 600, 11.4);
   ctx.fillText(rows[i][0], px + 28, ry + 12.5);
   ctx.textAlign = 'right'; ctx.fillStyle = rows[i][2]; ctx.font = font(800, 12);
   ctx.fillText(rows[i][1], px + pw - 28, ry + 12.5);
   ry += 29;
  }
  ctx.strokeStyle = 'rgba(130,214,245,0.35)'; ctx.beginPath(); ctx.moveTo(px + 20, ry + 4); ctx.lineTo(px + pw - 20, ry + 4); ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = '#92d6f4'; ctx.font = font(800, 12); ctx.fillText('SORTIE TOTAL  /  CAMPAIGN TOTAL', px + 22, ry + 20);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffd86b'; ctx.font = font(900, 16.5);
  ctx.fillText(`${(bd?.totalScore ?? 0).toLocaleString('en-US')}  /  ${campaignScore.toLocaleString('en-US')}`, px + pw - 22, ry + 20);
  const bw = Math.min(206, (pw - 52) * 0.5), bh = 36;
  const g = ctx.createLinearGradient(px + 20, 0, px + 20 + bw, 0); g.addColorStop(0, '#44df9c'); g.addColorStop(1, '#4bc4f5');
  ctx.fillStyle = g; roundRect(ctx, px + 20, py + ph - 48, bw, bh, 8); ctx.fill();
  ctx.fillStyle = '#081826'; ctx.font = font(900, 12); ctx.textAlign = 'center';
  ctx.fillText(isLast ? 'PLAY CAMPAIGN AGAIN (ENTER)' : 'NEXT MISSION (ENTER)', px + 20 + bw * 0.5, py + ph - 30);
  btns.push({ id: 'next', x: px + 20, y: py + ph - 48, w: bw, h: bh });
  ctx.fillStyle = 'rgba(130,214,245,0.16)'; ctx.strokeStyle = 'rgba(130,214,245,0.6)'; ctx.lineWidth = 1.4;
  roundRect(ctx, px + pw - bw - 20, py + ph - 48, bw, bh, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e5f8ff'; ctx.fillText('FLY AGAIN (R)', px + pw - bw - 20 + bw * 0.5, py + ph - 30);
  btns.push({ id: 'restart', x: px + pw - bw - 20, y: py + ph - 48, w: bw, h: bh });

  const log = flightRecorderLog(prog.recorder);
  ctx.fillStyle = 'rgba(7,18,32,0.92)'; ctx.strokeStyle = 'rgba(116,222,255,0.85)'; ctx.lineWidth = 2;
  roundRect(ctx, rx, ryPanel, rw, rh, 12); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffd86b'; ctx.font = font(800, 10.5); ctx.fillText('BLACK BOX · SORTIE TELEMETRY', rx + 18, ryPanel + 16);
  ctx.fillStyle = '#ffffff'; ctx.font = font(900, 20); ctx.fillText('FLIGHT RECORDER', rx + 18, ryPanel + 32);
  ctx.fillStyle = '#58ff9a'; ctx.beginPath(); ctx.arc(rx + rw - 64, ryPanel + 42, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.font = font(800, 10.5); ctx.fillText('LOGGED', rx + rw - 54, ryPanel + 36);

  const tiles = [
   ['MAX ALT', `${log.maxAltFt} FT`, '#8ce8ff'], ['MAX SPEED', `${log.maxSpeedKt} KT`, '#ffe58f'],
   ['RINGS CLEARED', log.rings, '#7ef5ba'], ['FUEL USED', `${log.fuelUsed}%`, '#ffb86b'],
  ];
  const tw = (rw - 46) * 0.5, th = 44;
  for (let i = 0; i < 4; i += 1) {
   const tx = rx + 18 + (i % 2) * (tw + 10), ty = ryPanel + 66 + Math.floor(i / 2) * (th + 8);
   ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.strokeStyle = 'rgba(122,206,240,0.32)'; ctx.lineWidth = 1;
   roundRect(ctx, tx, ty, tw, th, 6); ctx.fill(); ctx.stroke();
   ctx.fillStyle = '#92cce8'; ctx.font = font(800, 9.5); ctx.fillText(tiles[i][0], tx + 10, ty + 7);
   ctx.fillStyle = tiles[i][2]; ctx.font = font(900, 16); ctx.fillText(tiles[i][1], tx + 10, ty + 21);
  }
  const tdY = ryPanel + 172;
  ctx.fillStyle = 'rgba(88,240,162,0.12)'; ctx.strokeStyle = 'rgba(88,240,162,0.48)'; ctx.lineWidth = 1.2;
  roundRect(ctx, rx + 18, tdY, rw - 36, 36, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#9ee8c4'; ctx.font = font(800, 9.5); ctx.fillText('TOUCHDOWN GRADE', rx + 28, tdY + 5);
  ctx.fillStyle = '#ffffff'; ctx.font = font(900, 13.5); ctx.fillText(log.touchdown, rx + 28, tdY + 18);

  if (wide) {
   const evY = ryPanel + 218;
   ctx.fillStyle = '#8ad6f5'; ctx.font = font(800, 10); ctx.fillText('EVENT LOG', rx + 18, evY);
   ctx.font = font(600, 10.5);
   for (let i = 0; i < log.events.length; i += 1) {
    const e = log.events[i], ly = evY + 18 + i * 20;
    ctx.fillStyle = '#ffd86b'; ctx.fillText(formatTime(e.t), rx + 18, ly);
    ctx.fillStyle = '#d9f0fc'; ctx.fillText(`${e.type} · ${e.detail}`, rx + 58, ly);
   }
  }
 }
 return btns;
}
