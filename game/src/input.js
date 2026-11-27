export function createInput(cv, cb = {}) {
 const K = new Set(), m = { a: false, x: 0, y: 0, t: 0 }, pv = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
 let inv = false;
 const onKD = (e) => {
  const c = e.code; if (pv.has(c)) e.preventDefault(); K.add(c); if (e.repeat) return;
  if (c === 'Enter') cb.onStartOrNext?.(); else if (c === 'KeyP' || c === 'Escape') cb.onPause?.();
  else if (c === 'KeyR') cb.onRestart?.(); else if (c === 'KeyM') cb.onMute?.();
  else if (c === 'KeyC') cb.onToggleCockpit?.(); else if (c === 'KeyF') cb.onToggleFlaps?.();
  else if (c === 'KeyX') cb.onDropOrLight?.(); else if (c === 'KeyG') cb.onDivert?.();
  else if (c === 'KeyI') { inv = !inv; cb.onInvertToggle?.(inv); }
  else if (/^Digit[1-7]$/.test(c)) cb.onSelectMission?.(Number(c[5]) - 1);
 };
 const onKU = (e) => K.delete(e.code), onBl = () => { K.clear(); m.a = false; m.x = m.y = 0; }, onML = () => { m.a = false; m.x = m.y = 0; };
 const onMM = (e) => { const r = cv.getBoundingClientRect(); if (r.width <= 0 || r.height <= 0) return; m.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1)); m.y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1)); m.a = true; m.t = performance.now(); };
 const onPD = (e) => { const r = cv.getBoundingClientRect(); cb.onClick?.(e.clientX - r.left, e.clientY - r.top, r.width, r.height); };
 window.addEventListener('keydown', onKD, { passive: false }); window.addEventListener('keyup', onKU); window.addEventListener('blur', onBl);
 cv.addEventListener('mousemove', onMM); cv.addEventListener('mouseleave', onML); cv.addEventListener('pointerdown', onPD);
 const sampleControls = () => {
  let rl = (K.has('ArrowRight') || K.has('KeyD') ? 1 : 0) - (K.has('ArrowLeft') || K.has('KeyA') ? 1 : 0);
  let pt = (K.has('ArrowUp') || K.has('KeyW') ? 1 : 0) - (K.has('ArrowDown') || K.has('KeyS') ? 1 : 0);
  const th = (K.has('ShiftLeft') || K.has('ShiftRight') || K.has('KeyE') || K.has('PageUp') ? 1 : 0) - (K.has('ControlLeft') || K.has('ControlRight') || K.has('KeyQ') || K.has('PageDown') ? 1 : 0);
  if (!rl && !pt && m.a && performance.now() - m.t < 3500) {
   const dz = 0.08, s = (v) => (Math.abs(v) > dz ? (v - Math.sign(v) * dz) / (1 - dz) : 0);
   rl = s(m.x) * 0.62; pt = -s(m.y) * 0.56;
  }
  return { roll: rl, pitch: inv ? -pt : pt, throttleDelta: th, airbrake: K.has('Space'), invertPitch: inv };
 };
 const destroy = () => { window.removeEventListener('keydown', onKD); window.removeEventListener('keyup', onKU); window.removeEventListener('blur', onBl); cv.removeEventListener('mousemove', onMM); cv.removeEventListener('mouseleave', onML); cv.removeEventListener('pointerdown', onPD); };
 return { sampleControls, destroy };
}
