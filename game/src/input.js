export function createInput(canvas, cb = {}) {
 const keys = new Set(), m = { active: false, nx: 0, ny: 0, t: 0 };
 let inv = false;
 const prev = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
 function onKD(e) {
  const c = e.code;
  if (prev.has(c)) e.preventDefault();
  keys.add(c);
  if (e.repeat) return;
  if (c === 'Enter') cb.onStartOrNext?.();
  else if (c === 'KeyP' || c === 'Escape') cb.onPause?.();
  else if (c === 'KeyR') cb.onRestart?.();
  else if (c === 'KeyM') cb.onMute?.();
  else if (c === 'KeyC') cb.onToggleCockpit?.();
  else if (c === 'KeyI') { inv = !inv; cb.onInvertToggle?.(inv); }
  else if (/^Digit[1-6]$/.test(c)) cb.onSelectMission?.(Number(c[5]) - 1);
 }
 const onKU = (e) => keys.delete(e.code);
 const onBlur = () => { keys.clear(); m.active = false; m.nx = m.ny = 0; };
 function onMM(e) {
  const r = canvas.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return;
  m.nx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
  m.ny = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
  m.active = true; m.t = performance.now();
 }
 const onML = () => { m.active = false; m.nx = m.ny = 0; };
 const onPD = (e) => { const r = canvas.getBoundingClientRect(); cb.onClick?.(e.clientX - r.left, e.clientY - r.top, r.width, r.height); };
 window.addEventListener('keydown', onKD, { passive: false });
 window.addEventListener('keyup', onKU);
 window.addEventListener('blur', onBlur);
 canvas.addEventListener('mousemove', onMM);
 canvas.addEventListener('mouseleave', onML);
 canvas.addEventListener('pointerdown', onPD);
 function sampleControls() {
  let roll = 0, pitch = 0, thr = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) pitch += 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) pitch -= 1;
  if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyE') || keys.has('PageUp')) thr += 1;
  if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyQ') || keys.has('PageDown')) thr -= 1;
  if (roll === 0 && pitch === 0 && m.active && performance.now() - m.t < 3500) {
   const dz = 0.08;
   roll = (Math.abs(m.nx) > dz ? (m.nx - Math.sign(m.nx) * dz) / (1 - dz) : 0) * 0.62;
   pitch = -(Math.abs(m.ny) > dz ? (m.ny - Math.sign(m.ny) * dz) / (1 - dz) : 0) * 0.56;
  }
  if (inv) pitch = -pitch;
  return { roll, pitch, throttleDelta: thr, airbrake: keys.has('Space'), invertPitch: inv };
 }
 function destroy() {
  window.removeEventListener('keydown', onKD); window.removeEventListener('keyup', onKU);
  window.removeEventListener('blur', onBlur); canvas.removeEventListener('mousemove', onMM);
  canvas.removeEventListener('mouseleave', onML); canvas.removeEventListener('pointerdown', onPD);
 }
 return { sampleControls, destroy };
}
