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
const targets = []
