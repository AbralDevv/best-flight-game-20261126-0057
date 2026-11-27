import { drawGlassPanel, formatTime } from './hud.js';
import { fuelDecisionBingo, MISSIONS } from './missions.js';
import { flightRecorderLog } from './recorder.js';
import { font, GAME_SUBTITLE, GAME_TITLE, roundRect, SCREEN } from './config.js';

const { min, max, round, floor, PI } = Math, TAU = PI * 2;
const tx = (c, s, x, y, cl, w, sz, al = 'left', bl = 'top') => { c.fillStyle = cl; c.font = font(w, sz); c.textAlign = al; c.textBaseline = bl; c.fillText(s, x, y); };
const bx = (c, x, y, w, h, r, fl, st = null, lw = 1.6) => { roundRect(c, x, y, w, h, r); if (fl) { c.fillStyle = fl; c.fill(); } if (st) { c.strokeStyle = st; c.lineWidth = lw; c.stroke(); } };

export function renderScreenOverlay(c, W, H, st) {
 const bs = [], { screen: sc, selectedMissionIndex: si, progress: pr, breakdown: bd, plane: p, world: w, campaignScore: cs, invertPitch: inv } = st;
 const btn = (id, x, y, bw, bh, r, fl, sk, lb, cl, sz = 12.5) => { bx(c, x, y, bw, bh, r, fl, sk, 1.4); tx(c, lb, x + bw * 0.5, y + bh * 0.5, cl, 900, sz, 'center', 'middle'); bs.push({ id, x, y, w: bw, h: bh }); };
 if (sc === SCREEN.TITLE) {
  const pw = min(342, W - 24), ph = min(542, H - 100), px = W < 520 ? (W - pw) * 0.5 : 112, py = max(74, round((H - ph) * 0.5));
  bx(c, px, py, pw, ph, 12, 'rgba(7,17,30,0.9)', 'rgba(255,212,108,0.72)', 1.8); bx(c, px + 14, py + 11, 52, 4, 2, '#e85a40');
  tx(c, 'KESTREL AIR SERVICE · EMERGENCY COURIER DISPATCH', px + 14, py + 19, '#ffd86b', 800, 9.5);
  tx(c, GAME_TITLE, px + 14, py + 32, '#fff', 900, 23); tx(c, `${GAME_SUBTITLE} · 7 SORTIES · NO-GUNS FLIGHT SIM`, px + 14, py + 60, '#7ee4ff', 800, 11);
  tx(c, 'FIRE DROP · LAGOON SCOOP · NIGHT RESCUE · BINGO DIVERT', px + 14, py + 76, '#ffd86b', 800, 9.5);
  tx(c, 'SELECT SORTIE (KEYS 1–7 OR CLICK)', px + 14, py + 93, '#9cc6de', 700, 9);
  const sH = min(38, floor((ph - 210) / MISSIONS.length)), rH = sH - 4;
  MISSIONS.forEach((m, i) => {
   const by = py + 108 + i * sH, bw = pw - 28, sl = i === si;
   bx(c, px + 14, by, bw, rH, 6, sl ? 'rgba(42,114,158,0.68)' : 'rgba(18,36,58,0.78)', sl ? '#ffd86b' : i >= 4 ? 'rgba(255,152,82,0.48)' : 'rgba(120,186,218,0.32)', sl ? 1.8 : 1);
   tx(c, `${m.number}. ${m.name} · ${m.subtitle}`, px + 22, by + 4, sl ? '#ffd86b' : i === 4 ? '#ffa45c' : i === 6 ? '#9ed0ff' : '#9ad8f2', 800, 10.5);
   if (rH >= 30) tx(c, m.brief.slice(0, 52), px + 22, by + 17.5, '#d3e9f6', 500, 9);
   bs.push({ id: `mission-${i}`, x: px + 14, y: by, w: bw, h: rH });
  });
  const cy = py + 114 + MISSIONS.length * sH;
  tx(c, 'FLIGHT CONTROLS', px + 14, cy, '#9cc6de', 800, 9);
  tx(c, 'WASD/Arrows: Pitch & Bank · Shift/Ctrl: Thr · Space: Brake', px + 14, cy + 12, '#e4f4fc', 600, 9.2);
  tx(c, 'F: Flaps · X: Drop/Searchlight · G: Divert · C: Cockpit', px + 14, cy + 24, '#e4f4fc', 600, 9.2);
  tx(c, `P: Pause · R: Retry · M: Audio · I: Pitch ${inv ? 'Inv' : 'Norm'}`, px + 14, cy + 36, '#9acae3', 600, 9.2);
  const b0 = px + 14, by = py + ph - 42, bw = pw - 28, g = c.createLinearGradient(b0, by, b0 + bw, by); g.addColorStop(0, '#f0673a'); g.addColorStop(1, '#f4a938');
  btn('start', b0, by, bw, 32, 8, g, null, 'TAKE OFF — PRESS ENTER OR CLICK', '#111a26');
 } else if (sc === SCREEN.PAUSED) {
  const pw = min(360, W - 24), ph = 186, px = (W - pw) * 0.5, py = (H - ph) * 0.5, bw = min(146, (pw - 64) * 0.5);
  drawGlassPanel(c, px, py, pw, ph, 12, 'rgba(130,218,250,0.75)');
  tx(c, 'FLIGHT PAUSED', W * 0.5, py + 22, '#ffd86b', 900, 24, 'center');
  tx(c, `${w.mission.code} · ${w.mission.name}`, W * 0.5, py + 56, '#d7effa', 700, 13, 'center');
  tx(c, 'P: Resume · R: Restart · Enter: Dispatch Menu', W * 0.5, py + 84, '#9ec6dc', 600, 11.5, 'center');
  btn('resume', px + 24, py + 130, bw, 38, 7, '#42d49a', null, 'RESUME (P)', '#091a28', 13);
  btn('restart', px + pw - bw - 24, py + 130, bw, 38, 7, '#f28b3c', null, 'RESTART (R)', '#091a28', 13);
 } else if (sc === SCREEN.CRASHED) {
  const pw = min(430, W - 24), ph = 244, px = (W - pw) * 0.5, py = (H - ph) * 0.5 - 12, bw = min(176, (pw - 68) * 0.5);
  bx(c, px, py, pw, ph, 12, 'rgba(20,10,14,0.9)', 'rgba(255,92,86,0.88)', 2);
  tx(c, 'AIRCRAFT LOST — SORTIE FAILED', W * 0.5, py + 20, '#ff6a64', 900, W < 480 ? 20 : 25, 'center');
  tx(c, p.crashCause || 'CRITICAL AIRFRAME IMPACT', W * 0.5, py + 60, '#ffd59e', 800, 14, 'center');
  tx(c, `Rings: ${pr.ringsCleared}/${pr.ringsTotal} · Fuel: ${round(p.fuel)}% · Time: ${formatTime(pr.elapsed)}`, W * 0.5, py + 98, '#d3e4ef', 600, 12, 'center');
  tx(c, 'Deploy Flaps [F], approach <92 KT, flare on touchdown.', W * 0.5, py + 128, '#9bb8cc', 600, 12, 'center');
  btn('restart', px + 24, py + 184, bw, 40, 8, '#f26d44', null, 'RETRY MISSION (R)', '#fff');
  btn('menu', px + pw - bw - 24, py + 184, bw, 40, 8, 'rgba(130,214,245,0.2)', 'rgba(130,214,245,0.65)', 'DISPATCH MENU', '#dff6ff');
 } else if (sc === SCREEN.COMPLETE || sc === SCREEN.LANDED) {
  const wd = W >= 920, lw = wd ? 516 : min(460, W - 24), rw = wd ? 560 : lw, px = round((W - (wd ? lw + rw + 18 : lw)) * 0.5);
  drawDebriefScorecard(c, px, 84, lw, 304, w, p, pr, bd, cs, bs);
  if (wd) drawArchipelagoTrackMap(c, px + lw + 18, 84, rw, 304, w, pr);
  else if (H > 620) drawArchipelagoTrackMap(c, px, 402, rw, 220, w, pr);
 }
 return bs;
}

export function drawDebriefScorecard(c, x, y, w, h, wd, p, pr, bd, cs, bs) {
 bx(c, x, y, w, h, 14, 'rgba(6,15,28,0.94)', 'rgba(255,218,104,0.94)', 2.4);
 const gr = bd ? bd.grade : 'S', last = wd.mission.number >= MISSIONS.length;
 bx(c, x + 14, y + 14, 118, 118, 18, 'rgba(255,210,76,0.28)');
 bx(c, x + 18, y + 18, 110, 110, 16, gr === 'S' ? '#ffd44c' : gr === 'A' ? '#4ef29c' : '#64dcff');
 bx(c, x + 23, y + 23, 100, 100, 12, null, '#fff8d4', 3); tx(c, gr, x + 73, y + 76, '#07111e', 900, 76, 'center', 'middle');
 tx(c, `${wd.mission.code} ${wd.mission.name}`, x + 142, y + 18, '#fff', 900, 26);
 bx(c, x + 142, y + 54, w - 160, 42, 9, 'rgba(66,238,154,0.24)', '#58f8a6', 2);
 tx(c, `${pr.landingFpm || 184} FPM · ${(pr.landingGrade || 'GREASED').split(' ')[0]}`, x + 156, y + 76, '#8affc4', 900, 23, 'left', 'middle');
 bx(c, x + 142, y + 104, w - 160, 34, 8, 'rgba(255,168,48,0.24)', '#ffbe44', 1.8);
 tx(c, p.divertedToAlt ? 'DIVERTED · REEF ALT' : (pr.fuelDecision || fuelDecisionBingo(p.fuel, wd.mission).outcome).slice(0, 22), x + 154, y + 121.5, '#ffe48e', 900, 15.5, 'left', 'middle');
 tx(c, `${round(p.fuel)}% FUEL`, x + w - 28, y + 121.5, '#fff', 900, 15.5, 'right', 'middle');
 const ft = wd.fires ? wd.fires.length : 0, cw = (w - 48) * 0.5;
 [[ft > 0 ? 'FIRES & HULL' : 'RINGS & HULL', ft > 0 ? `${pr.firesOut || 0}/${ft} · ${round(p.health)}%` : `${pr.ringsCleared}/${pr.ringsTotal} · ${round(p.health)}%`, '#ff9c64'], ['SORTIE SCORE', (bd?.totalScore ?? 0).toLocaleString('en-US'), '#ffd86b']].forEach(([k, v, cl], i) => {
  const cx = x + 18 + i * (cw + 12); bx(c, cx, y + 150, cw, 76, 9, 'rgba(255,255,255,0.07)', 'rgba(132,212,248,0.42)', 1.4);
  tx(c, k, cx + 14, y + 160, '#92d6f4', 900, 12.5); tx(c, v, cx + 14, y + 184, cl, 900, 28);
 });
 const bw = (w - 48) * 0.5, by = y + h - 60, g = c.createLinearGradient(x + 18, 0, x + 18 + bw, 0); g.addColorStop(0, '#44e6a0'); g.addColorStop(1, '#52c8fa');
 bx(c, x + 18, by, bw, 44, 9, g); tx(c, last ? 'PLAY AGAIN (ENTER)' : 'NEXT SORTIE (ENTER)', x + 18 + bw * 0.5, by + 22.5, '#07141e', 900, 15, 'center', 'middle');
 bx(c, x + w - bw - 18, by, bw, 44, 9, 'rgba(130,214,245,0.16)', 'rgba(130,214,245,0.72)', 1.6); tx(c, `TOTAL ${cs.toLocaleString('en-US')} · [R]`, x + w - bw - 18 + bw * 0.5, by + 22.5, '#e8f9ff', 900, 14.5, 'center', 'middle');
 bs.push({ id: 'next', x: x + 18, y: by, w: bw, h: 44 }, { id: 'restart', x: x + w - bw - 18, y: by, w: bw, h: 44 });
}

export function drawArchipelagoTrackMap(c, x, y, w, h, wd, pr) {
 bx(c, x, y, w, h, 14, 'rgba(6,15,28,0.94)', 'rgba(116,226,255,0.92)', 2.4);
 tx(c, 'FLIGHT-TRACK MAP', x + 18, y + 13, '#ffd86b', 900, 17);
 const lg = flightRecorderLog(pr.recorder), tr = lg.trackPoints || [], mx = x + 16, my = y + 40, mw = w - 32, mh = h - 90;
 tx(c, `${lg.maxSpeedKt} KT · ${lg.maxAltFt} FT`, x + w - 18, y + 15, '#8ceeff', 900, 14, 'right');
 bx(c, mx, my, mw, mh, 10, '#0d3b5c', 'rgba(116,216,252,0.45)', 1.4);
 let a = 1e9, b = -1e9, e = 1e9, d = -1e9;
 for (const q of [wd.runway, ...(wd.altRunway ? [wd.altRunway] : []), ...tr, ...(wd.fires || []), ...wd.islands.slice(0, 6)]) { a = min(a, q.x); b = max(b, q.x); e = min(e, q.z); d = max(d, q.z); }
 a -= 140; b += 140; e -= 140; d += 140;
 const sx = (wx) => mx + 14 + ((wx - a) / max(1, b - a)) * (mw - 28), sz = (wz) => my + mh - 14 - ((wz - e) / max(1, d - e)) * (mh - 28);
 c.save(); roundRect(c, mx, my, mw, mh, 10); c.clip();
 for (const o of wd.islands) {
  const rx = max(7, (o.radius / max(1, b - a)) * mw * 0.76), rz = max(7, (o.radius / max(1, d - e)) * mh * 0.76);
  c.fillStyle = 'rgba(64,218,226,0.38)'; c.beginPath(); c.ellipse(sx(o.x), sz(o.z), rx * 1.28, rz * 1.28, 0, 0, TAU); c.fill();
  c.fillStyle = o.isFireIsland ? '#8c5238' : '#328c5c'; c.beginPath(); c.ellipse(sx(o.x), sz(o.z), rx, rz, 0, 0, TAU); c.fill();
 }
 const rL = (rw, cl, lb) => { c.strokeStyle = cl; c.lineWidth = 6.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(sx(rw.corners[0].x), sz(rw.corners[0].z)); c.lineTo(sx(rw.corners[2].x), sz(rw.corners[2].z)); c.stroke(); tx(c, lb, sx(rw.x), sz(rw.z) - 20, cl, 900, 13, 'center'); };
 rL(wd.runway, '#58f8ac', 'PRIMARY'); if (wd.altRunway) rL(wd.altRunway, '#ffbe48', 'REEF ALT');
 for (const f of wd.fires || []) { c.fillStyle = f.extinguished ? '#72f0ff' : '#ff5630'; c.beginPath(); c.arc(sx(f.x), sz(f.z), 6.5, 0, TAU); c.fill(); }
 if (tr.length > 1) {
  c.strokeStyle = 'rgba(255,204,68,0.46)'; c.lineWidth = 12; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); tr.forEach((pt, i) => (i ? c.lineTo(sx(pt.x), sz(pt.z)) : c.moveTo(sx(pt.x), sz(pt.z)))); c.stroke();
  c.strokeStyle = '#ffe072'; c.lineWidth = 5; c.stroke();
  const l = tr[tr.length - 1]; c.fillStyle = '#fff'; c.beginPath(); c.arc(sx(l.x), sz(l.z), 7.5, 0, TAU); c.fill();
 }
 c.restore();
 const by = y + h - 38, bw = (mw - 24) / 7;
 MISSIONS.forEach((m, i) => {
  const b0 = mx + i * (bw + 4), dn = i < wd.mission.number, cr = i === wd.mission.number - 1;
  bx(c, b0, by, bw, 28, 6, cr ? '#ffd44c' : dn ? 'rgba(72,232,158,0.32)' : 'rgba(255,255,255,0.08)', cr ? '#fff6be' : dn ? '#58f8ac' : 'rgba(130,190,224,0.34)', 1.4);
  tx(c, m.code, b0 + bw * 0.5, by + 14.5, cr ? '#07121e' : dn ? '#b2ffd8' : '#a4c8de', 900, 12.5, 'center', 'middle');
 });
}
