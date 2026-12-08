import { audio } from './audio.js';

const RADIUS = 60;
const keys = {};

export const input = {
  move: { x: 0, y: 0 },
  aimDX: 0,
  aimDY: 0,
  firing: false,
  jumpRequested: false,
};

let joyId = null, joyX = 0, joyY = 0;
let aimId = null, aimLastX = 0, aimLastY = 0;
const fireIds = new Set();

// Joystick visual: aparece onde o dedo encostou
const joyBase = document.createElement('div');
Object.assign(joyBase.style, {
  position: 'fixed', width: '120px', height: '120px',
  marginLeft: '-60px', marginTop: '-60px', borderRadius: '50%',
  border: '2px solid rgba(255,255,255,0.5)', background: 'rgba(255,255,255,0.08)',
  display: 'none', pointerEvents: 'none', zIndex: '5',
});
const knob = document.createElement('div');
Object.assign(knob.style, {
  position: 'absolute', left: '35px', top: '35px', width: '50px', height: '50px',
  borderRadius: '50%', background: 'rgba(255,255,255,0.35)',
});
joyBase.appendChild(knob);
document.body.appendChild(joyBase);

function setMove(x, y) {
  input.move.x = x;
  input.move.y = y;
}

function updateFiring() {
  input.firing = fireIds.size > 0;
}

// Cada dedo (ou o mouse) recebe um papel quando encosta e mantém até soltar
function onDown(id, x, y, target) {
  audio.resume();

  const btn = target && target.closest ? target.closest('[data-action]') : null;
  if (btn) {
    if (btn.dataset.action === 'fire') fireIds.add(id);
    if (btn.dataset.action === 'jump') input.jumpRequested = true;
    updateFiring();
    return;
  }

  const onLeft = x < innerWidth / 2;
  if (onLeft && joyId === null) {
    joyId = id;
    joyX = x;
    joyY = y;
    Object.assign(joyBase.style, { display: 'block', left: x + 'px', top: y + 'px' });
    knob.style.transform = 'translate(0px, 0px)';
    setMove(0, 0);
  } else if (!onLeft && aimId === null) {
    aimId = id;
    aimLastX = x;
    aimLastY = y;
  }
}

function onMove(id, x, y) {
  if (id === joyId) {
    const dx = x - joyX, dy = y - joyY;
    const len = Math.hypot(dx, dy);
    const k = Math.min(len, RADIUS) / RADIUS;
    const nx = len ? dx / len : 0;
    const ny = len ? dy / len : 0;
    setMove(nx * k, -ny * k); // arrastar para cima = andar para frente
    knob.style.transform = `translate(${nx * k * RADIUS}px, ${ny * k * RADIUS}px)`;
  } else if (id === aimId) {
    input.aimDX += x - aimLastX;
    input.aimDY += y - aimLastY;
    aimLastX = x;
    aimLastY = y;
  }
}

function onUp(id) {
  fireIds.delete(id);
  if (id === joyId) {
    joyId = null;
    setMove(0, 0);
    joyBase.style.display = 'none';
  }
  if (id === aimId) aimId = null;
  updateFiring();
}

// Teclado para testar no PC (só vale se nenhum joystick estiver ativo)
export function updateKeyboard() {
  if (joyId !== null) return;
  setMove((keys.d ? 1 : 0) - (keys.a ? 1 : 0), (keys.w ? 1 : 0) - (keys.s ? 1 : 0));
}

window.addEventListener('keydown', e => {
  keys[e.key] = true;
  if (e.key === ' ') input.jumpRequested = true;
});
window.addEventListener('keyup', e => (keys[e.key] = false));

window.addEventListener('touchstart', e => {
  e.preventDefault();
  for (const t of e.changedTouches) onDown(t.identifier, t.clientX, t.clientY, t.target);
}, { passive: false });

window.addEventListener('touchmove', e => {
  e.preventDefault();
  for (const t of e.changedTouches) onMove(t.identifier, t.clientX, t.clientY);
}, { passive: false });

const touchEnd = e => {
  for (const t of e.changedTouches) onUp(t.identifier);
};
window.addEventListener('touchend', touchEnd);
window.addEventListener('touchcancel', touchEnd);

window.addEventListener('mousedown', e => onDown('mouse', e.clientX, e.clientY, e.target));
window.addEventListener('mousemove', e => onMove('mouse', e.clientX, e.clientY));
window.addEventListener('mouseup', () => onUp('mouse'));
