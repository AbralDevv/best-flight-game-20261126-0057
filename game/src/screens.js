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
  const wd = W >= 920, lw = wd ? 500 : min(460, W - 24), rw = wd ? 440 : lw, px = round((W - (wd ? lw + rw + 16 : lw)) * 0.5);
  drawDebriefScorecard(c, px, 82, lw, 258, w, p, pr, bd, cs, bs);
  if (wd) drawArchipelagoTrackMap(c, px + lw + 16, 82, rw, 258, w, pr);
  else if (H > 620) drawArchipelagoTrackMap(c, px, 352, rw, 200, w, pr);
 }
 return bs;
}

export function drawDebriefScorecard(c, x, y, w, h, wd, p, pr, bd, cs, bs) {
 bx(c, x, y, w, h, 12, 'rgba(7,16,28,0.92)', 'rgba(255,216,104,0.92)', 2.2);
 const gr = bd ? bd.grade : 'S', last = wd.mission.number >= MISSIONS.length;
 bx(c, x + 16, y + 16, 74, 74, 14, gr === 'S' ? '#ffd24c' : gr === 'A' ? '#4ef29c' : '#64dcff');
 bx(c, x + 19, y + 19, 68, 68, 11, null, '#fff6cc', 2.4); tx(c, gr, x + 53, y + 55, '#08121e', 900, 48, 'center', 'middle');
 tx(c, `${wd.mission.code} CLEARED · ${p.divertedToAlt ? 'REEF ALT STRIP 27' : wd.runway.name}`, x + 104, y + 16, '#7cf8ff', 800, 11);
 tx(c, `${wd.mission.name} COMPLETE`, x + 104, y + 31, '#fff', 900, 22);
 bx(c, x + 104, y + 60, w - 120, 30, 7, 'rgba(66,232,148,0.22)', '#52f29e', 1.6);
 tx(c, `${pr.landingFpm || 184} FPM · ${(pr.landingGrade || 'GREASED').split(' ')[0]}`, x + 116, y + 75.5, '#7cffb8', 900, 17, 'left', 'middle');
 bx(c, x + 16, y + 102, w - 32, 32, 7, 'rgba(255,168,48,0.22)', '#ffbe42', 1.5);
 tx(c, pr.fuelDecision || fuelDecisionBingo(p.fuel, wd.mission, 0, Boolean(p.divertedToAlt)).outcome, x + 26, y + 118.5, '#ffe082', 900, 14, 'left', 'middle');
 tx(c, `${round(p.fuel)}% FUEL`, x + w - 26, y + 118.5, '#fff', 900, 14, 'right', 'middle');
 const ft = wd.fires ? wd.fires.length : 0, dm = bd?.damagePct ?? round(100 - p.health), cw = (w - 48) / 3;
 [ft > 0 ? ['FIRES OUT', `${pr.firesOut || 0}/${ft}`, '#ff9452'] : ['RINGS', `${pr.ringsCleared}/${pr.ringsTotal}`, '#ffd86b'], ['HULL DAMAGE', `${round(p.health)}% (-${dm}%)`, dm > 0 ? '#ff7c74' : '#6ef5b0'], ['SORTIE SCORE', (bd?.totalScore ?? 0).toLocaleString('en-US'), '#ffd86b']].forEach(([k, v, cl], i) => {
  const cx = x + 16 + i * (cw + 8); bx(c, cx, y + 144, cw, 50, 7, 'rgba(255,255,255,0.06)', 'rgba(132,208,242,0.32)', 1);
  tx(c, k, cx + 10, y + 151, '#92cce8', 800, 9.5); tx(c, v, cx + 10, y + 167, cl, 900, 17);
 });
 const bw = (w - 44) * 0.5, by = y + h - 48, g = c.createLinearGradient(x + 16, 0, x + 16 + bw, 0); g.addColorStop(0, '#44df9c'); g.addColorStop(1, '#4bc4f5');
 bx(c, x + 16, by, bw, 36, 8, g); tx(c, last ? 'PLAY AGAIN (ENTER)' : 'NEXT SORTIE (ENTER)', x + 16 + bw * 0.5, by + 18, '#07141e', 900, 12, 'center', 'middle');
 bx(c, x + w - bw - 16, by, bw, 36, 8, 'rgba(130,214,245,0.16)', 'rgba(130,214,245,0.65)', 1.4); tx(c, `CAMPAIGN ${cs.toLocaleString('en-US')} · [R]`, x + w - bw - 16 + bw * 0.5, by + 18, '#e5f8ff', 900, 11.5, 'center', 'middle');
 bs.push({ id: 'next', x: x + 16, y: by, w: bw, h: 36 }, { id: 'restart', x: x + w - bw - 16, y: by, w: bw, h: 36 });
}

export function drawArchipelagoTrackMap(c, x, y, w, h, wd, pr) {
 bx(c, x, y, w, h, 12, 'rgba(7,16,28,0.92)', 'rgba(116,222,255,0.88)', 2.2);
 tx(c, 'ARCHIPELAGO FLIGHT-TRACK MAP', x + 16, y + 12, '#ffd86b', 900, 12);
 const lg = flightRecorderLog(pr.recorder), tr = lg.trackPoints || [], mx = x + 14, my = y + 34, mw = w - 28, mh = h - 78;
 tx(c, `MAX ${lg.maxSpeedKt} KT · ${lg.maxAltFt} FT`, x + w - 16, y + 13, '#8ce8ff', 800, 10.5, 'right');
 bx(c, mx, my, mw, mh, 8, '#0c3552', 'rgba(110,204,242,0.35)', 1);
 let a = 1e9, b = -1e9, e = 1e9, d = -1e9;
 for (const q of [wd.runway, ...(wd.altRunway ? [wd.altRunway] : []), ...tr, ...(wd.fires || []), ...wd.islands.slice(0, 6)]) { a = min(a, q.x); b = max(b, q.x); e = min(e, q.z); d = max(d, q.z); }
 a -= 160; b += 160; e -= 160; d += 160;
 const sx = (wx) => mx + 10 + ((wx - a) / max(1, b - a)) * (mw - 20), sz = (wz) => my + mh - 10 - ((wz - e) / max(1, d - e)) * (mh - 20);
 c.save(); roundRect(c, mx, my, mw, mh, 8); c.clip();
 for (const o of wd.islands) {
  const rx = max(5, (o.radius / max(1, b - a)) * mw * 0.72), rz = max(5, (o.radius / max(1, d - e)) * mh * 0.72);
  c.fillStyle = 'rgba(56,204,212,0.34)'; c.beginPath(); c.ellipse(sx(o.x), sz(o.z), rx * 1.25, rz * 1.25, 0, 0, TAU); c.fill();
  c.fillStyle = o.isFireIsland ? '#7e4832' : '#2f7c54'; c.beginPath(); c.ellipse(sx(o.x), sz(o.z), rx, rz, 0, 0, TAU); c.fill();
 }
 const rL = (rw, cl, lb) => { c.strokeStyle = cl; c.lineWidth = 4; c.beginPath(); c.moveTo(sx(rw.corners[0].x), sz(rw.corners[0].z)); c.lineTo(sx(rw.corners[2].x), sz(rw.corners[2].z)); c.stroke(); tx(c, lb, sx(rw.x), sz(rw.z) - 14, cl, 900, 9.5, 'center'); };
 rL(wd.runway, '#58f2a6', 'PRIMARY'); if (wd.altRunway) rL(wd.altRunway, '#ffae38', 'REEF ALT');
 for (const f of wd.fires || []) { c.fillStyle = f.extinguished ? '#64e8ff' : '#ff5630'; c.beginPath(); c.arc(sx(f.x), sz(f.z), 5, 0, TAU); c.fill(); }
 if (tr.length > 1) {
  c.strokeStyle = 'rgba(255,198,64,0.38)'; c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); tr.forEach((pt, i) => (i ? c.lineTo(sx(pt.x), sz(pt.z)) : c.moveTo(sx(pt.x), sz(pt.z)))); c.stroke();
  c.strokeStyle = '#ffd86b'; c.lineWidth = 3; c.stroke();
  const l = tr[tr.length - 1]; c.fillStyle = '#fff'; c.beginPath(); c.arc(sx(l.x), sz(l.z), 5.5, 0, TAU); c.fill();
 }
 c.restore();
 const by = y + h - 34, bw = (mw - 24) / 7;
 MISSIONS.forEach((m, i) => {
  const b0 = mx + i * (bw + 4), dn = i < wd.mission.number, cr = i === wd.mission.number - 1;
  bx(c, b0, by, bw, 22, 5, cr ? '#ffd24c' : dn ? 'rgba(72,224,154,0.28)' : 'rgba(255,255,255,0.08)', cr ? '#fff4b8' : dn ? '#58f2a6' : 'rgba(130,190,224,0.3)', 1.2);
  tx(c, m.code, b0 + bw * 0.5, by + 11.5, cr ? '#07121e' : dn ? '#a4ffd0' : '#96bad0', 900, 10, 'center', 'middle');
 });
}
