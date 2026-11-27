export function createAudio() {
 let ctx, mG, oA, oB, eF, eG, wS, wF, wG, muted = false, init = false, cc = 0;
 function ensureStarted() {
  if (init) { if (ctx?.state === 'suspended') ctx.resume().catch(() => {}); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try {
   ctx = new AC(); mG = ctx.createGain(); mG.gain.value = muted ? 0 : 0.32; mG.connect(ctx.destination);
   eF = ctx.createBiquadFilter(); eF.type = 'lowpass'; eF.frequency.value = 240; eF.Q.value = 1.6;
   eG = ctx.createGain(); eG.gain.value = 0.001;
   oA = ctx.createOscillator(); oA.type = 'sawtooth'; oA.frequency.value = 64;
   oB = ctx.createOscillator(); oB.type = 'triangle'; oB.frequency.value = 128.5;
   oA.connect(eF); oB.connect(eF); eF.connect(eG); eG.connect(mG); oA.start(); oB.start();
   const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
   let last = 0; for (let i = 0; i < len; i += 1) { last = (last + 0.06 * (Math.random() * 2 - 1)) / 1.06; d[i] = last * 3.2; }
   wS = ctx.createBufferSource(); wS.buffer = buf; wS.loop = true;
   wF = ctx.createBiquadFilter(); wF.type = 'bandpass'; wF.frequency.value = 520; wF.Q.value = 0.9;
   wG = ctx.createGain(); wG.gain.value = 0.001; wS.connect(wF); wF.connect(wG); wG.connect(mG); wS.start(); init = true;
  } catch { init = false; }
 }
 const toggleMute = () => { muted = !muted; if (mG && ctx) mG.gain.setTargetAtTime(muted ? 0 : 0.32, ctx.currentTime, 0.05); return muted; };
 function updateFlightSound(p, w, act, dt) {
  if (!init || !ctx) return;
  const t = ctx.currentTime; cc = Math.max(0, cc - dt);
  if (!act || p.crashed) { eG.gain.setTargetAtTime(0.0001, t, 0.14); wG.gain.setTargetAtTime(0.0001, t, 0.14); return; }
  const pwr = p.fuel > 0, f = pwr ? 52 + p.throttle * 66 + p.speed * 0.28 : 28;
  oA.frequency.setTargetAtTime(f, t, 0.08); oB.frequency.setTargetAtTime(f * 2.01, t, 0.08);
  eF.frequency.setTargetAtTime(pwr ? 180 + p.throttle * 420 : 110, t, 0.08);
  eG.gain.setTargetAtTime(pwr ? 0.12 + p.throttle * 0.14 : 0.015, t, 0.1);
  const sf = Math.min(1, p.speed / 85), sb = w.mission.weather === 'storm' || w.mission.weather === 'night' ? 0.14 : 0;
  wF.frequency.setTargetAtTime(340 + sf * 920 + (p.airbrake ? 460 : 0), t, 0.08);
  wG.gain.setTargetAtTime(0.03 + sf * 0.2 + sb + (p.airbrake ? 0.1 : 0), t, 0.1);
  if ((p.stalling || p.terrainWarn) && cc <= 0) { const q = p.terrainWarn ? 980 : 760; tone(q, q, 0.11, 'square', 0.09); cc = 0.55; }
 }
 function tone(f0, f1, dur, type = 'sine', vol = 0.22, del = 0) {
  if (!init || !ctx || muted) return;
  const t0 = ctx.currentTime + del, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t0);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.015); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  o.connect(g); g.connect(mG); o.start(t0); o.stop(t0 + dur + 0.02);
 }
 return {
  ensureStarted, toggleMute, updateFlightSound,
  playRingChime: (b = false) => { tone(587, 587, 0.18, 'triangle', 0.24); tone(880, 880, 0.24, 'sine', 0.22, 0.06); if (b) tone(1175, 1175, 0.3, 'sine', 0.2, 0.12); },
  playTouchdownChirp: () => { tone(320, 140, 0.16, 'triangle', 0.25); tone(520, 390, 0.12, 'sine', 0.16, 0.05); },
  playImpactThud: (s = false) => { tone(135, 34, s ? 0.45 : 0.24, 'sawtooth', s ? 0.38 : 0.28); tone(90, 28, s ? 0.5 : 0.22, 'triangle', s ? 0.34 : 0.22, 0.02); },
  playMissionComplete: () => { [[523, 0.22, 0], [659, 0.24, 0.1], [784, 0.28, 0.2], [1046, 0.48, 0.32]].forEach(([f, d, dl], i) => tone(f, f, d, i < 3 ? 'triangle' : 'sine', 0.22 + i * 0.01, dl)); },
  playWaterDrop: () => { tone(420, 90, 0.5, 'sine', 0.3); tone(180, 60, 0.4, 'triangle', 0.22, 0.08); },
  playThunderCrack: () => { tone(70, 28, 0.9, 'sawtooth', 0.4); tone(48, 22, 1.2, 'triangle', 0.32, 0.12); },
  playDivertTone: () => { tone(660, 660, 0.14, 'square', 0.12); tone(660, 660, 0.14, 'square', 0.12, 0.2); tone(880, 880, 0.22, 'square', 0.12, 0.4); },
  playScoopSplash: () => { tone(900, 240, 0.32, 'sine', 0.2); tone(500, 140, 0.28, 'triangle', 0.16, 0.06); },
 };
}
