import { Player } from './player.js';
import { Aim } from './aim.js';
import { Weapon } from './weapon.js';
import { buildMap } from './map.js';
import { input, updateKeyboard } from './input.js';
import { audio } from './audio.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fb8c8);
scene.fog = new THREE.Fog(0x9fb8c8, 70, 260);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 500);
camera.rotation.order = 'YXZ';
scene.add(camera); // a arma é filha da câmera, então precisa estar na cena

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 1.0));
const sun = new THREE.DirectionalLight(0xffe6c4, 0.8);
sun.position.set(40, 80, 30);
scene.add(sun);

// ---------- Mapa e jogador ----------
const { colliders, targets, spawns } = buildMap(scene);

const player = new Player();
player.position.set(spawns.A.x, 0, spawns.A.z);
player.setColliders(colliders);

const aim = new Aim();
const weapon = new Weapon(scene, camera, player, targets, audio);

// Quando uma caixa cai, a colisão precisa sair também
weapon.onKill = () => player.setColliders(colliders.filter(m => m.parent));

// ---------- Botões de ação (o roteador de toques lê o data-action) ----------
function makeButton(label, action, right, bottom, color) {
  const btn = document.createElement('div');
  btn.dataset.action = action;
  btn.textContent = label;
  Object.assign(btn.style, {
    position: 'fixed', right: right + 'px', bottom: bottom + 'px',
    width: '84px', height: '84px', borderRadius: '50%',
    background: color, color: '#fff', fontFamily: 'sans-serif', fontWeight: 'bold',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    border: '3px solid rgba(255,255,255,0.7)',
    touchAction: 'none', userSelect: 'none', zIndex: '10',
  });
  document.body.appendChild(btn);
}

makeButton('FIRE', 'fire', 24, 24, 'rgba(255,140,40,0.5)');
makeButton('JUMP', 'jump', 24, 124, 'rgba(60,160,255,0.5)');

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

  updateKeyboard();
  aim.update(input);

  if (input.jumpRequested) {
    player.jump();
    input.jumpRequested = false;
  }

  player.update(dt, input.move, aim.yaw);
  weapon.update(dt);

  const eye = player.crouching ? 0.9 : player.eyeHeight;
  camera.position.set(player.position.x, player.position.y + eye, player.position.z);
  camera.rotation.set(aim.pitch, aim.yaw, 0);

  if (input.firing) weapon.tryFire(aim.pitch, aim.yaw);

  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
