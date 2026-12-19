// Keyboard and mouse flight controls: throttle, bank, pitch, flaps, gear, camera.
export function createInput(canvas, onAction) {
  const keys = new Set();
  const input = {
    keys, mousePitch: 0, mouseRoll: 0, dragging: false,
    throttleUp: false, throttleDown: false, airBrake: false,
  };
  const handled = ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyW','KeyA','KeyS','KeyD'];
  window.addEventListener('keydown', (event) => {
    if (handled.includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    const actions = { KeyF:'flaps', KeyG:'gear', KeyC:'camera', KeyP:'pause', KeyR:'restart', KeyM:'mute', Enter:'confirm', Escape:'pause' };
    if (actions[event.code]) onAction(actions[event.code]);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  let lastX = 0, lastY = 0;
  canvas.addEventListener('pointerdown', (event) => {
    input.dragging = true; lastX = event.clientX; lastY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
    onAction('pointer', event);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!input.dragging) return;
    input.mouseRoll = Math.max(-1, Math.min(1, input.mouseRoll + (event.clientX - lastX) * 0.006));
    input.mousePitch = Math.max(-1, Math.min(1, input.mousePitch + (event.clientY - lastY) * 0.006));
    lastX = event.clientX; lastY = event.clientY;
  });
  const release = () => { input.dragging = false; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  return input;
}
export function readFlightControls(input) {
  const k = input.keys;
  const bank = (k.has('ArrowLeft') || k.has('KeyA') ? -1 : 0) + (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) + input.mouseRoll;
  const pitch = (k.has('ArrowUp') ? 1 : 0) + (k.has('ArrowDown') ? -1 : 0) - input.mousePitch;
  return {
    bank: Math.max(-1, Math.min(1, bank)),
    pitch: Math.max(-1, Math.min(1, pitch)),
    throttleUp: k.has('KeyW') || k.has('ShiftLeft') || k.has('ShiftRight'),
    throttleDown: k.has('KeyS') || k.has('ControlLeft') || k.has('ControlRight'),
    airBrake: k.has('Space'),
  };
}
export function decayMouseInput(input, dt) {
  if (!input.dragging) {
    input.mousePitch *= Math.pow(0.12, dt);
    input.mouseRoll *= Math.pow(0.12, dt);
  }
}
