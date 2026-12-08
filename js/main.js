import { Player } from './player.js';
import { Aim } from './aim.js';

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

// Mapa de teste: chão e caixas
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

const player = new
