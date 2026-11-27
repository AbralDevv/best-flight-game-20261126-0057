export function createAudio() {
 let ctx = null, mGain = null, oscA = null, oscB = null, eFilt = null, eGain = null;
 let wSrc = null, wFilt = null, wGain = null, muted = false, init = false, cCool = 0;
 function ensureStarted() {
  if (init) { if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
   ctx = new AC();
   mGain = ctx.createGain(); mGain.gain.value = muted ? 0 : 0.32; mGain.connect(ctx.destination);
   eFilt = ctx.createBiquadFilter(); eFilt.type = 'lowpass'; eFilt.frequency.value = 240; eFilt.Q.value = 1.6;
   eGain = ctx.createGain(); eGain.gain.value = 0.001;
   oscA = ctx.createOscillator(); oscA.type = 'sawtooth'; oscA.frequency.value = 64;
   oscB = ctx.createOscillator(); oscB.type = 'triangle'; oscB.frequency.value = 128.5;
   oscA.connect(eFilt); oscB.connect(eFilt); eFilt.connect(eGain); eGain.connect(mGain);
   oscA.start(); oscB.start();
   const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
   let last = 0;
   for (let i = 0; i < len; i += 1) { last = (last + 0.06 * (Math.random() * 2 - 1)) / 1.06; d[i] = last * 3.2; }
   wSrc = ctx.createBufferSource(); wSrc.buffer = buf; wSrc.loop = true;
   wFilt = ctx.createBiquadFilter(); wFilt.type = 'bandpass'; wFilt.frequency.value = 520; wFilt.Q.value = 0.9;
   wGain = ctx.createGain(); wGain.gain.value = 0.001;
   wSrc.connect(wFilt); wFilt.connect(wGain); wGain.connect(mGain); wSrc.start();
   init = true;
  } catch { init = false; }
 }
 function setMuted(f) {
  muted = Boolean(f);
  if (mGain && ctx) mGain.gain.setTargetAtTime(muted ? 0 : 0.32, ctx.currentTime, 0.05);
  return muted;
 }
 const toggleMute = () => setMuted(!muted);
 function updateFlightSound(p, w, act, dt) {
  if (!init || !ctx) return;
  const t = ctx.currentTime;
  cCool = Math.max(0, cCool - dt);
  if (!act || p.crashed) { eGain.gain.setTargetAtTime(0.0001, t, 0.14); wGain.gain.setTargetAtTime(0.0001, t, 0.14); return; }
  const pwr = p.fuel > 0, f = pwr ? 52 + p.throttle * 66 + p.speed * 0.28 : 28;
  oscA.frequency.setTargetAtTime(f, t, 0.08); oscB.frequency.setTargetAtTime(f * 2.01, t, 0.08);
  eFilt.frequency.setTargetAtTime(pwr ? 180 + p.throttle * 420 : 110, t, 0.08);
  eGain.gain.setTargetAtTime(pwr ? 0.12 + p.throttle * 0.14 : 0.015, t, 0.1);
  const sf = Math.min(1, p.speed / 85), sb = w.mission.weather === 'storm' ? 0.14 : 0, bb = p.airbrake ? 0.1 : 0;
  wFilt.frequency.setTargetAtTime(340 + sf * 920 + (p.airbrake ? 460 : 0), t, 0.08);
  wGain.gain.setTargetAtTime(0.03 + sf * 0.2 + sb + bb, t, 0.1);
  if ((p.stalling || p.terrainWarn) && cCool <= 0) { playCautionTone(p.terrainWarn ? 980 : 760); cCool = 0.55; }
 }
 function playTone(f0, f1, dur, type = 'sine', vol = 0.22, del = 0) {
  if (!init || !ctx || muted) return;
  const t0 = ctx.currentTime + del, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t0);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.015); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  o.connect(g); g.connect(mGain); o.start(t0); o.stop(t0 + dur + 0.02);
 }
 function playRingChime(bull = false) {
  playTone(587.33, 587.33, 0.18, 'triangle', 0.24, 0); playTone(880, 880, 0.24, 'sine', 0.22, 0.06);
  if (bull) playTone(1174.66, 1174.66, 0.3, 'sine', 0.2, 0.12);
 }
 function playTouchdownChirp() { playTone(320, 140, 0.16, 'triangle', 0.25, 0); playTone(520, 390, 0.12, 'sine', 0.16, 0.05); }
 function playImpactThud(sev = false) {
  playTone(135, 34, sev ? 0.45 : 0.24, 'sawtooth', sev ? 0.38 : 0.28, 0);
  playTone(90, 28, sev ? 0.5 : 0.22, 'triangle', sev ? 0.34 : 0.22, 0.02);
 }
 function playCautionTone(f = 780) { playTone(f, f, 0.11, 'square', 0.09, 0); }
 function playMissionComplete() {
  playTone(523.25, 523.25, 0.22, 'triangle', 0.22, 0); playTone(659.25, 659.25, 0.24, 'triangle', 0.22, 0.1);
  playTone(783.99, 783.99, 0.28, 'triangle', 0.24, 0.2); playTone(1046.5, 1046.5, 0.48, 'sine', 0.26, 0.32);
 }
 return { ensureStarted, toggleMute, updateFlightSound, playRingChime, playTouchdownChirp, playImpactThud, playMissionComplete };
}
