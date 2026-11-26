// Procedural WebAudio flight soundscape: propeller engine oscillators, aerodynamic wind noise,
// ring capture chimes, touchdown tire chirp, damage impacts, stall cautions, and victory fanfare.
// Zero external audio files — synthesized entirely with native WebAudio nodes.

export function createAudio() {
  let ctx = null;
  let masterGain = null;
  let engineOscA = null;
  let engineOscB = null;
  let engineFilter = null;
  let engineGain = null;
  let windSource = null;
  let windFilter = null;
  let windGain = null;
  let muted = false;
  let initialized = false;
  let cautionCooldown = 0;

  function ensureStarted() {
    if (initialized) {
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.32;
      masterGain.connect(ctx.destination);

      // Propeller engine synth (dual detuned oscillators through warm lowpass filter)
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 240;
      engineFilter.Q.value = 1.6;

      engineGain = ctx.createGain();
      engineGain.gain.value = 0.001;

      engineOscA = ctx.createOscillator();
      engineOscA.type = 'sawtooth';
      engineOscA.frequency.value = 64;

      engineOscB = ctx.createOscillator();
      engineOscB.type = 'triangle';
      engineOscB.frequency.value = 128.5;

      engineOscA.connect(engineFilter);
      engineOscB.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(masterGain);

      engineOscA.start();
      engineOscB.start();

      // Continuous filtered noise buffer for slipstream wind and storm gusts
      const bufferLen = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferLen; i += 1) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.06 * white) / 1.06;
        data[i] = lastOut * 3.2;
      }

      windSource = ctx.createBufferSource();
      windSource.buffer = noiseBuffer;
      windSource.loop = true;

      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 520;
      windFilter.Q.value = 0.9;

      windGain = ctx.createGain();
      windGain.gain.value = 0.001;

      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(masterGain);
      windSource.start();

      initialized = true;
    } catch {
      initialized = false;
    }
  }

  function setMuted(flag) {
    muted = Boolean(flag);
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.32, ctx.currentTime, 0.05);
    }
    return muted;
  }

  function toggleMute() {
    return setMuted(!muted);
  }

  /** Update continuous engine hum and wind rush from live aircraft telemetry. */
  function updateFlightSound(plane, world, active, dt) {
    if (!initialized || !ctx) return;
    const now = ctx.currentTime;
    cautionCooldown = Math.max(0, cautionCooldown - dt);

    if (!active || plane.crashed) {
      engineGain.gain.setTargetAtTime(0.0001, now, 0.14);
      windGain.gain.setTargetAtTime(0.0001, now, 0.14);
      return;
    }

    const hasPower = plane.fuel > 0;
    const baseFreq = hasPower ? 52 + plane.throttle * 66 + plane.speed * 0.28 : 28;
    engineOscA.frequency.setTargetAtTime(baseFreq, now, 0.08);
    engineOscB.frequency.setTargetAtTime(baseFreq * 2.01, now, 0.08);
    engineFilter.frequency.setTargetAtTime(hasPower ? 180 + plane.throttle * 420 : 110, now, 0.08);
    engineGain.gain.setTargetAtTime(hasPower ? 0.12 + plane.throttle * 0.14 : 0.015, now, 0.1);

    const speedFactor = Math.min(1, plane.speed / 85);
    const stormBoost = world.mission.weather === 'storm' ? 0.14 : 0;
    const brakeBoost = plane.airbrake ? 0.1 : 0;
    windFilter.frequency.setTargetAtTime(340 + speedFactor * 920 + (plane.airbrake ? 460 : 0), now, 0.08);
    windGain.gain.setTargetAtTime(0.03 + speedFactor * 0.2 + stormBoost + brakeBoost, now, 0.1);

    if ((plane.stalling || plane.terrainWarn) && cautionCooldown <= 0) {
      playCautionTone(plane.terrainWarn ? 980 : 760);
      cautionCooldown = 0.55;
    }
  }

  function playTone(freqStart, freqEnd, duration, type = 'sine', volume = 0.22, delay = 0) {
    if (!initialized || !ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    }
    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function playRingChime(bullseye = false) {
    playTone(587.33, 587.33, 0.18, 'triangle', 0.24, 0);
    playTone(880, 880, 0.24, 'sine', 0.22, 0.06);
    if (bullseye) playTone(1174.66, 1174.66, 0.3, 'sine', 0.2, 0.12);
  }

  function playTouchdownChirp() {
    playTone(320, 140, 0.16, 'triangle', 0.25, 0);
    playTone(520, 390, 0.12, 'sine', 0.16, 0.05);
  }

  function playImpactThud(severe = false) {
    playTone(135, 34, severe ? 0.45 : 0.24, 'sawtooth', severe ? 0.38 : 0.28, 0);
    playTone(90, 28, severe ? 0.5 : 0.22, 'triangle', severe ? 0.34 : 0.22, 0.02);
  }

  function playCautionTone(freq = 780) {
    playTone(freq, freq, 0.11, 'square', 0.09, 0);
  }

  function playMissionComplete() {
    playTone(523.25, 523.25, 0.22, 'triangle', 0.22, 0);
    playTone(659.25, 659.25, 0.24, 'triangle', 0.22, 0.1);
    playTone(783.99, 783.99, 0.28, 'triangle', 0.24, 0.2);
    playTone(1046.5, 1046.5, 0.48, 'sine', 0.26, 0.32);
  }

  return {
    ensureStarted,
    toggleMute,
    isMuted: () => muted,
    updateFlightSound,
    playRingChime,
    playTouchdownChirp,
    playImpactThud,
    playMissionComplete,
  };
}
