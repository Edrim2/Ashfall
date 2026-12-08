import { Player } from './player.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87a4b8);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 500);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

// Mapa de teste: chão e algumas caixas
scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.2));
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200),
  new THREE.MeshLambertMaterial({ color: 0x6b6b6b })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);
for (let i = 0; i < 10; i++) {
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2, 2),
    new THREE.MeshLambertMaterial({ color: 0x8a6a4a })
  );
  box.position.set(Math.random() * 60 - 30, 1, Math.random() * 60 - 30);
  scene.add(box);
}

const player = new Player();

// Entrada provisória: o joystick real entra no próximo passo
const move = { x: 0, y: 0 };
window.addEventListener('keydown', e => {
  if (e.key === 'w') move.y = 1;
  if (e.key === 's') move.y = -1;
  if (e.key === 'a') move.x = -1;
  if (e.key === 'd') move.x = 1;
});
window.addEventListener('keyup', e => {
  if (['w', 's'].includes(e.key)) move.y = 0;
  if (['a', 'd'].includes(e.key)) move.x = 0;
});

let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;

  player.update(dt, move);
  camera.position.copy(player.position);
  camera.rotation.set(0, 0, 0);

  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
