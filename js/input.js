import { audio } from './audio.js';

const RADIUS = 60;
const keys = {};

export const input = {
  move: { x: 0, y: 0 },
  aimDX: 0,
  aimDY: 0,
  firing: false,
  jumpRequested: false,
  crouchRequested: false,
  reloadRequested: false,
  switchRequested: false,
  power1Requested: false,
  power2Requested: false,
  ultRequested: false,
};

let joyId = null, joyX = 0, joyY = 0;
let aimId = null, aimLastX = 0, aimLastY = 0;
const fireIds = new Set();
let mouseFiring = false;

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

function refreshFiring() {
  input.firing = fireIds.size > 0 || mouseFiring || !!keys.f;
}

// Cada dedo (ou o mouse) recebe um papel quando encosta e mantém até soltar
function onDown(id, x, y, target) {
  audio.resume();

  // Toques nos botões de ação
  const btn = target && target.closest ? target.closest('[data-action]') : null;
  if (btn) {
    switch (btn.dataset.action) {
      case 'fire': fireIds.add(id); break;
      case 'jump': input.jumpRequested = true; break;
      case 'crouch': input.crouchRequested = true; break;
      case 'reload': input.reloadRequested = true; break;
      case 'switch': input.switchRequested = true; break;
      case 'power1': case 'dash': input.power1Requested = true; break;
      case 'power2': case 'smoke': input.power2Requested = true; break;
      case 'ult': input.ultRequested = true; break;
    }
    refreshFiring();
    return;
  }

  // Toques nas telas de menu/pausa não viram controle
  if (target && target.closest && target.closest('.overlay')) return;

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
  refreshFiring();
}

// Zera tudo (pausa, troca de app, fim de partida)
export function resetInput() {
  fireIds.clear();
  mouseFiring = false;
  joyId = null;
  aimId = null;
  setMove(0, 0);
  input.aimDX = 0;
  input.aimDY = 0;
  input.jumpRequested = false;
  input.crouchRequested = false;
  input.reloadRequested = false;
  input.switchRequested = false;
  input.power1Requested = false;
  input.power2Requested = false;
  input.ultRequested = false;
  joyBase.style.display = 'none';
  refreshFiring();
}

// Teclado para testar no PC (só vale se nenhum joystick estiver ativo)
export function updateKeyboard() {
  if (joyId === null) {
    setMove((keys.d ? 1 : 0) - (keys.a ? 1 : 0), (keys.w ? 1 : 0) - (keys.s ? 1 : 0));
  }
  refreshFiring();
}

window.addEventListener('keydown', e => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  const k = e.key.toLowerCase();
  const repeat = !!keys[k];
  keys[k] = true;
  if (e.key === ' ') input.jumpRequested = true;
  if (k === 'c') input.crouchRequested = true;
  if (k === 'r') input.reloadRequested = true;
  if (k === '1' || k === '2') input.switchRequested = true;
  if (repeat) return;
  if (k === 'q' || k === 'shift') input.power1Requested = true;
  if (k === 'e' || k === 'g') input.power2Requested = true;
  if (k === 'x') input.ultRequested = true;
});
window.addEventListener('keyup', e => (keys[e.key.toLowerCase()] = false));

// No lobby, deixa o navegador cuidar dos toques (botões, digitar o nome, rolar)
function uiTarget(target) {
  return !!(target && target.closest && target.closest('input, textarea, select, .overlay'));
}

window.addEventListener('touchstart', e => {
  if (uiTarget(e.target)) return;
  e.preventDefault();
  for (const t of e.changedTouches) onDown(t.identifier, t.clientX, t.clientY, t.target);
}, { passive: false });

window.addEventListener('touchmove', e => {
  if (uiTarget(e.target)) return;
  e.preventDefault();
  for (const t of e.changedTouches) onMove(t.identifier, t.clientX, t.clientY);
}, { passive: false });

const touchEnd = e => {
  for (const t of e.changedTouches) onUp(t.identifier);
};
window.addEventListener('touchend', touchEnd);
window.addEventListener('touchcancel', touchEnd);

window.addEventListener('mousedown', e => {
  const btn = e.target.closest && e.target.closest('[data-action]');
  if (!btn && !(e.target.closest && e.target.closest('.overlay'))) mouseFiring = true;
  onDown('mouse', e.clientX, e.clientY, e.target);
  refreshFiring();
});
window.addEventListener('mousemove', e => onMove('mouse', e.clientX, e.clientY));
window.addEventListener('mouseup', () => { mouseFiring = false; onUp('mouse'); });

window.addEventListener('blur', resetInput);
window.addEventListener('contextmenu', e => e.preventDefault());
