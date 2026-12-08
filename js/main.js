import { Player } from './player.js';
import { Aim } from './aim.js';
import { Weapon } from './weapon.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87a4b8);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 500);
camera.rotation.order = 'YXZ';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

// Iluminação
scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.2));

// Chão
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200),
  new THREE.MeshLambertMaterial({ color: 0x6b6b6b })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Caixas: também são alvos com vida
const targets = [];
for (let i = 0; i < 10; i++) {
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2, 2),
    new THREE.MeshLambertMaterial({ color: 0x8a6a4a })
  );
  box.position.set(Math.random() * 60 - 30, 1, Math.random() * 60 - 30);
  box.userData.hp = 100;
  scene.add(box);
  targets.push(box);
}

const player = new Player();
const aim = new Aim(document.getElementById('aim-zone'));
const weapon = new Weapon(scene, camera, player, targets);

// ---------- Movimento: joystick na esquerda + teclado para testar ----------
const move = { x: 0, y: 0 };
const joyZone = document.getElementById('joystick-zone');
const joy = { id: null, cx: 0, cy: 0 };
const JOY_RADIUS = 60;

function joyStart(t) {
  joy.id = t.identifier;
  joy.cx = t.clientX;
  joy.cy = t.clientY;
}
function joyMove(t) {
  const dx = t.clientX - joy.cx;
  const dy = t.clientY - joy.cy;
  const len = Math.hypot(dx, dy);
  const k = Math.min(len, JOY_RADIUS) / JOY_RADIUS;
  const nx = len ? dx / len : 0;
  const ny = len ? dy / len : 0;
  move.x = nx * k;
  move.y = -ny * k; // tela para baixo é +y, mas "frente" é -y
}
function joyEnd() {
  joy.id = null;
  move.x = 0;
  move.y = 0;
}

joyZone.style.pointerEvents = 'auto';
joyZone.addEventListener('touchstart', e => {
  e.preventDefault();
  const t = e.changedTouches[0];
  if (joy.id === null) joyStart(t);
}, { passive: false });
joyZone.addEventListener('touchmove', e => {
  e.preventDefault();
  for (const t of e.changedTouches) if (t.identifier === joy.id) joyMove(t);
}, { passive: false });
joyZone.addEventListener('touchend', e => {
  for (const t of e.changedTouches) if (t.identifier === joy.id) joyEnd();
});
joyZone.addEventListener('touchcancel', joyEnd);

// Teclado para testar no computador
const keys = {};
window.addEventListener('keydown', e => (keys[e.key] = true));
window.addEventListener('keyup', e => (keys[e.key] = false));
function readKeyboard() {
  if (joy.id !== null) return; // joystick de toque tem prioridade
  move.x = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
  move.y = (keys.w ? 1 : 0) - (keys.s ? 1 : 0);
}

// ---------- Tiro: botão separado no canto inferior direito ----------
const fireBtn = document.createElement('div');
Object.assign(fireBtn.style, {
  position: 'fixed', right: '24px', bottom: '24px',
  width: '96px', height: '96px', borderRadius: '50%',
  background: 'rgba(255, 180, 60, 0.35)',
  border: '3px solid rgba(255, 220, 150, 0.8)',
  pointerEvents: 'auto', touchAction: 'none', userSelect: 'none',
  zIndex: '10',
});
document.body.appendChild(fireBtn);

let firing = false;
fireBtn.addEventListener('touchstart', e => { e.preventDefault(); firing = true; }, { passive: false });
fireBtn.addEventListener('touchend', () => (firing = false));
fireBtn.addEventListener('touchcancel', () => (firing = false));
fireBtn.addEventListener('mousedown', () => (firing = true));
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

  camera.position.set(player.position.x, 1.6, player.position.z);
  camera.rotation.set(aim.pitch, aim.yaw, 0);

  if (firing) weapon.tryFire(aim.pitch, aim.yaw);

  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
