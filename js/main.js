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
player.position.set(spawns.A.x, 1.6, spawns.A.z);
const aim = new Aim(document.getElementById('aim-zone'));
const weapon = new Weapon(scene, camera, player, targets);

// Checagem de colisão provisória: empurra o jogador para fora de caixas
const PLAYER_RADIUS = 0.4;
const boxes = colliders.map(m => new THREE.Box3().setFromObject(m));

function resolveCollisions() {
