// Unified keyboard + gentle mouse flight input handler.
// Arrows / WASD steer pitch and bank; Shift/Ctrl adjust throttle; Space deploys airbrake;
// P pauses, R restarts, Enter starts/advances, M toggles sound, I toggles inverted pitch.

export function createInput(canvas, callbacks = {}) {
  const keys = new Set();
  const mouse = {
    active: false,
    nx: 0, // -1..1 horizontal offset from screen center
    ny: 0, // -1..1 vertical offset from screen center
    lastMoveTime: 0,
  };
  let invertPitch = false;

  const preventKeys = new Set([
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'Space',
  ]);

  function onKeyDown(event) {
    const code = event.code;
    if (preventKeys.has(code)) event.preventDefault();
    keys.add(code);

    if (event.repeat) return;
    if (code === 'Enter') callbacks.onStartOrNext?.();
    else if (code === 'KeyP' || code === 'Escape') callbacks.onPause?.();
    else if (code === 'KeyR') callbacks.onRestart?.();
    else if (code === 'KeyM') callbacks.onMute?.();
    else if (code === 'KeyI') {
      invertPitch = !invertPitch;
      callbacks.onInvertToggle?.(invertPitch);
    } else if (code === 'Digit1') callbacks.onSelectMission?.(0);
    else if (code === 'Digit2') callbacks.onSelectMission?.(1);
    else if (code === 'Digit3') callbacks.onSelectMission?.(2);
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onBlur() {
    keys.clear();
    mouse.active = false;
    mouse.nx = 0;
    mouse.ny = 0;
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    mouse.nx = Math.max(-1, Math.min(1, nx));
    mouse.ny = Math.max(-1, Math.min(1, ny));
    mouse.active = true;
    mouse.lastMoveTime = performance.now();
  }

  function onMouseLeave() {
    mouse.active = false;
    mouse.nx = 0;
    mouse.ny = 0;
  }

  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    callbacks.onClick?.(x, y, rect.width, rect.height);
  }

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mouseleave', onMouseLeave);
  canvas.addEventListener('pointerdown', onPointerDown);

  /** Sample current flight control axes combining crisp keyboard inputs and gentle mouse steering. */
  function sampleControls() {
    let roll = 0;
    let pitch = 0;
    let throttleDelta = 0;

    if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) pitch += 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) pitch -= 1;

    if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyE') || keys.has('PageUp')) {
      throttleDelta += 1;
    }
    if (
      keys.has('ControlLeft') ||
      keys.has('ControlRight') ||
      keys.has('KeyQ') ||
      keys.has('PageDown')
    ) {
      throttleDelta -= 1;
    }

    const keyboardSteering = roll !== 0 || pitch !== 0;

    // Gentle mouse steering when keyboard axes are idle and pointer moved recently
    if (!keyboardSteering && mouse.active && performance.now() - mouse.lastMoveTime < 3500) {
      const deadzone = 0.08;
      const mx = Math.abs(mouse.nx) > deadzone ? (mouse.nx - Math.sign(mouse.nx) * deadzone) / (1 - deadzone) : 0;
      const my = Math.abs(mouse.ny) > deadzone ? (mouse.ny - Math.sign(mouse.ny) * deadzone) / (1 - deadzone) : 0;
      roll = mx * 0.62;
      pitch = -my * 0.56;
    }

    if (invertPitch) pitch = -pitch;

    return {
      roll,
      pitch,
      throttleDelta,
      airbrake: keys.has('Space'),
      invertPitch,
    };
  }

  function destroy() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mouseleave', onMouseLeave);
    canvas.removeEventListener('pointerdown', onPointerDown);
  }

  return {
    sampleControls,
    isInvertPitch: () => invertPitch,
    destroy,
  };
}
