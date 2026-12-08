import { Player } from './player.js';
import { Aim } from './aim.js';
import { Weapon } from './weapon.js';
import { buildMap } from './map.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87a4b8);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 500);
camera.rotation.order = 'YXZ';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.2));

// ---------- Mapa ----------
const { colliders, targets, spawns } = buildMap(scene);

// ---------- Jogador ----------
const player = new Player();
player.position.set(spawns.A.x, 0, spawns.A.z);
player.setColliders(colliders);

const aim = new Aim(document.getElementById('aim-zone'));
const weapon = new Weapon(scene, camera, player, targets);

// ---------- Movimento: joystick na esquerda + teclado ----------
const move = { x: 0, y: 0 };
const joyZone = document.getElementById('joystick-zone');
const joy = { id: null, cx: 0, cy: 0 };
const JOY_RADIUS = 60;

joyZone.style.pointerEvents = 'auto';
joyZone.addEventListener('touchstart', e => {
  e.preventDefault();
  const t = e.changedTouches[0];
  if (joy.id === null) {
    joy.id = t.identifier;
    joy.cx = t.clientX;
    joy.cy = t.clientY;
  }
}, { passive: false });

joyZone.addEventListener('touchmove', e => {
  e.preventDefault();
  for (const t of e.changedTouches) {
    if (t.identifier !== joy.id) continue;
    const dx = t.clientX - joy.cx;
    const dy = t.clientY - joy.cy;
    const len = Math.hypot(dx, dy);
    const k = Math.min(len, JOY_RADIUS) / JOY_RADIUS;
    move.x = len ? (dx / len) * k : 0;
    move.y = len ? -(dy / len) * k : 0;
  }
}, { passive: false });

function joyEnd(e) {
  for (const t of e.changedTouches) {
    if (t.identifier === joy.id) {
      joy.id = null;
      move.x = 0;
      move.y = 0;
    }
  }
}
joyZone.addEventListener('touchend', joyEnd);
joyZone.addEventListener('touchcancel', joyEnd);

const keys = {};
window.addEventListener('keydown', e => {
  keys[e.key] = true;
  if (e.key === ' ') player.jump();
});
window.addEventListener('keyup', e => (keys[e.key] = false));
function readKeyboard() {
  if (joy.id !== null) return;
  move.x = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
  move.y = (keys.w ? 1 : 0) - (keys.s ? 1 : 0);
}

// ---------- Botões de ação (canto inferior direito) ----------
function makeButton(label, right, bottom, color) {
  const btn = document.createElement('div');
  btn.textContent = label;
  Object.assign(btn.style, {
    position: 'fixed', right: right + 'px', bottom: bottom + 'px',
    width: '84px', height: '84px', borderRadius: '50%',
    background: color, color: '#fff', fontFamily: 'sans-serif',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    border: '3px solid rgba(255,255,255,0.7)',
    pointerEvents: 'auto', touchAction: 'none', userSelect: 'none',
    zIndex: '10',
  });
  document.body.appendChild(btn);
  return btn;
}

// Tiro (embaixo) e pulo (acima do tiro)
const fireBtn = makeButton('FIRE', 24, 24, 'rgba(255, 140, 40, 0.45)');
const jumpBtn = makeButton('JUMP', 24, 124, 'rgba(60, 160, 255, 0.45)');

let firing = false;
fireBtn.addEventListener('touchstart', e => { e.preventDefault(); firing = true; }, { passive: false });
fireBtn.addEventListener('touchend', () => (firing = false));
fireBtn.addEventListener('touchcancel', () => (firing = false));
fireBtn.addEventListener('mousedown', () => (firing = true));

jumpBtn.addEventListener('touchstart', e => { e.preventDefault(); player.jump(); }, { passive: false });
jumpBtn.addEventListener('mousedown', () => player.jump());

window.addEventListener('mouseup', () => (firing = false));

// ---------- Janela ----------
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------- Loop ----------
let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;

  readKeyboard();
  player.update(dt, move);
  weapon.update(dt);

  // A câmera acompanha os pés do jogador e sobe junto no pulo
  const eye = player.crouching ? 0.9 : player.eyeHeight;
  camera.position.set(player.position.x, player.position.y + eye, player.position.z);
  camera.rotation.set(aim.pitch, aim.yaw, 0);

  if (firing) weapon.tryFire(aim.pitch, aim.yaw);

  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
