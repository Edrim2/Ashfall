import { Player } from './player.js';
import { Aim } from './aim.js';
import { Weapon } from './weapon.js';
import { Bot } from './bot.js';
import { Zone } from './zone.js';
import { HUD } from './hud.js';
import { buildMap } from './map.js';
import { input, updateKeyboard, resetInput } from './input.js';
import { audio } from './audio.js';

// ---------- Cena ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d1117);
scene.fog = new THREE.Fog(0x0d1117, 55, 235);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 500);
camera.rotation.order = 'YXZ';
scene.add(camera); // a arma é filha da câmera, então precisa estar na cena

const renderer = (() => {
  try {
    return new THREE.WebGLRenderer({ antialias: true });
  } catch (err) {
    const msg = document.querySelector('#loading p');
    if (msg) msg.textContent = 'Não foi possível iniciar o WebGL neste navegador.';
    throw err;
  }
})();
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xa9c1e8, 0x2a2028, 1.05));
const sun = new THREE.DirectionalLight(0xffbe8a, 0.85);
sun.position.set(40, 80, 30);
scene.add(sun);

// Luzes das bases dão o ar "Valorant" de time azul x time vermelho
const blueLight = new THREE.PointLight(0x3f8cff, 1.1, 85, 2);
blueLight.position.set(0, 7, 80);
scene.add(blueLight);
const redLight = new THREE.PointLight(0xff2d55, 1.1, 85, 2);
redLight.position.set(0, 7, -80);
scene.add(redLight);

// ---------- Mapa, jogador e interface ----------
const { colliders, targets, spawns, botSpawns } = buildMap(scene);

const hud = new HUD();

const player = new Player();
player.position.set(spawns.A.x, 0, spawns.A.z);
player.setColliders(colliders);

const aim = new Aim();
const zone = new Zone(scene);

const BOT_COUNT = 5;
const bots = [];
for (let i = 0; i < BOT_COUNT; i++) {
  const bot = new Bot(scene, `BOT-${String(i + 1).padStart(2, '0')}`);
  bot.onDeath = (b, byPlayer) => handleBotDeath(b, byPlayer);
  bots.push(bot);
}

// ---------- Partida ----------
const match = {
  state: 'menu', // menu | playing | paused | over
  kills: 0,
  deaths: 0,
  targetKills: 15,
  maxDeaths: 5,
  time: 0,
  respawn: 0,
  zoneWarned: false,
};

let shake = 0;
let fireHeld = false;
function addShake(v) { shake = Math.min(1.6, shake + v); }

player.onDamage = (amount, source) => {
  if (source === 'bot') {
    hud.damage(amount);
    addShake(0.35 + amount * 0.03);
    audio.hurt();
  }
};
player.onDeath = () => handlePlayerDeath();

const weapon = new Weapon({
  scene,
  camera,
  player,
  targets,
  audio,
  hud,
  getBotMeshes: () => {
    const out = [];
    for (const b of bots) if (b.alive) out.push(...b.hitMeshes);
    return out;
  },
  onTargetDestroyed: mesh => {
    const i = colliders.indexOf(mesh);
    if (i >= 0) colliders.splice(i, 1);
    player.setColliders(colliders);
  },
  onRecoil: (kick, side) => {
    aim.applyRecoil(kick, side);
  },
});

hud.setScore(0, match.targetKills);
hud.setAlive(BOT_COUNT);
hud.setHealth(player.health);

// Gancho de desenvolvimento: só aparece com ?debug na URL
if (window.location && window.location.search.includes('debug')) {
  window.__ashfall = { player, bots, weapon, aim, match, zone, hud, input };
}

// ---------- Nascimento e fim ----------
function pickSpawn() {
  let best = botSpawns[0];
  let bestScore = -Infinity;
  for (const p of botSpawns) {
    const d = Math.hypot(p.x - player.position.x, p.z - player.position.z);
    // Quer nascer a uma distância média: perto o bastante para achar o jogador,
    // longe o bastante para não aparecer na cara dele.
    let score = -Math.abs(d - 45) + Math.random() * 18;
    if (d < 22) score -= 70;
    if (d > 95) score -= 70;
    for (const b of bots) {
      if (b.alive && Math.hypot(b.position.x - p.x, b.position.z - p.z) < 10) score -= 40;
    }
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

function spawnBot(bot) {
  const p = pickSpawn();
  bot.spawn({
    x: p.x + (Math.random() - 0.5) * 4,
    z: p.z + (Math.random() - 0.5) * 4,
  });
  hud.setAlive(bots.filter(b => b.alive).length);
}

function handleBotDeath(bot, byPlayer) {
  if (match.state !== 'playing') return;
  hud.setAlive(bots.filter(b => b.alive).length);

  if (byPlayer) {
    match.kills++;
    hud.setScore(match.kills, match.targetKills);
    hud.killfeed(`VOCÊ ▸ ${bot.name}`, 'you');
    audio.kill();
    if (match.kills >= match.targetKills) endMatch(true);
  } else {
    hud.killfeed(`${bot.name} ▸ ZONA`, 'zone');
  }
}

function handlePlayerDeath() {
  if (match.state !== 'playing') return;
  match.deaths++;
  audio.death();
  hud.killfeed('VOCÊ ▸ ABATIDO', 'bad');

  if (match.deaths >= match.maxDeaths) {
    endMatch(false);
    return;
  }
  match.respawn = 3;
  hud.banner('ELIMINADO', 'RETORNANDO EM 3s', 3200);
}

function resetMatch() {
  match.kills = 0;
  match.deaths = 0;
  match.time = 0;
  match.respawn = 0;
  match.zoneWarned = false;

  player.respawn(spawns.A);
  weapon.reset();
  zone.reset();
  hud.setHealth(player.health);
  hud.setScore(0, match.targetKills);
  hud.setAlive(BOT_COUNT);
  hud.clearFeed();
  hud.banner('', '');
  hud.storm(false);

  for (const bot of bots) spawnBot(bot);
  hud.setAlive(bots.filter(b => b.alive).length);
}

function startMatch() {
  resetInput();
  resetMatch();
  aim.pitch = 0;
  aim.yaw = 0;
  aim.recoil = 0;
  shake = 0;
  fireHeld = false;
  hud.hideStart();
  hud.hideEnd();
  hud.hidePause();
  match.state = 'playing';
  last = performance.now();
  audio.resume();
}

function endMatch(win) {
  if (match.state === 'over') return;
  match.state = 'over';
  resetInput();
  hud.banner('', '');
  hud.storm(false);
  hud.showEnd(win, { kills: match.kills, deaths: match.deaths, time: match.time }, startMatch);
  if (win) audio.win();
  else audio.lose();
}

function pauseGame() {
  if (match.state !== 'playing') return;
  match.state = 'paused';
  resetInput();
  hud.showPause(() => {
    if (match.state !== 'paused') return;
    match.state = 'playing';
    hud.hidePause();
    audio.resume();
    last = performance.now();
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseGame();
});
window.addEventListener('blur', pauseGame);

// ---------- Janela ----------
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------- Loop ----------
let last = performance.now();
let firstFrame = true;

function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;

  const playing = match.state === 'playing';

  updateKeyboard();
  aim.update(input, dt);

  if (input.jumpRequested) {
    if (playing) player.jump();
    input.jumpRequested = false;
  }
  if (input.reloadRequested) {
    if (playing) weapon.reload();
    input.reloadRequested = false;
  }
  if (input.switchRequested) {
    if (playing) weapon.switchWeapon();
    input.switchRequested = false;
  }
  if (input.crouchRequested) {
    if (playing) player.toggleCrouch();
    input.crouchRequested = false;
  }

  if (playing) {
    match.time += dt;

    player.update(dt, input.move, aim.yaw);
    weapon.update(dt);
    zone.update(dt, true);

    const ctx = {
      player,
      walls: colliders,
      boxes: player.walls,
      zone,
      active: true,
    };

    for (const bot of bots) {
      bot.update(dt, ctx);
      if (!bot.alive) {
        bot.respawnTimer -= dt;
        if (bot.respawnTimer <= 0) spawnBot(bot);
      }
    }

    // Renascimento do jogador
    if (!player.alive) {
      match.respawn -= dt;
      if (match.respawn <= 0) {
        player.respawn(spawns.A);
        hud.banner('', '');
        hud.setHealth(player.health);
      }
    }

    // Dano da zona
    const outside = player.alive && !zone.inside(player.position);
    if (outside) player.takeDamage(9 * dt, 'storm');
    hud.storm(outside);

    const warning = zone.warning();
    if (warning && !match.zoneWarned) {
      match.zoneWarned = true;
      audio.zone();
      hud.banner('A ZONA ESTÁ FECHANDO', 'MOVA-SE PARA O CENTRO', 2600);
    } else if (!warning) {
      match.zoneWarned = false;
    }

    if (input.firing) {
      if (weapon.def.auto || !fireHeld) weapon.tryFire(aim.viewPitch, aim.yaw);
      fireHeld = true;
    } else {
      fireHeld = false;
    }

    hud.setZone(zone.status(), warning);
  }

  // ---------- Câmera ----------
  if (player.alive) {
    camera.position.set(
      player.position.x,
      player.position.y + player.eyeY,
      player.position.z
    );
  } else {
    camera.position.set(
      player.position.x,
      player.position.y + 0.45,
      player.position.z
    );
  }
  camera.rotation.set(aim.viewPitch, aim.yaw, 0);

  if (shake > 0) {
    shake = Math.max(0, shake - dt * 2.4);
    camera.position.x += (Math.random() - 0.5) * shake * 0.12;
    camera.position.y += (Math.random() - 0.5) * shake * 0.12;
  }

  // ---------- HUD ----------
  hud.setHealth(player.health);
  hud.setAmmo(weapon.mag, weapon.reserve, weapon.name, weapon.reloading);
  hud.setSpread(player.spread());
  hud.setAlive(bots.filter(b => b.alive).length);

  renderer.render(scene, camera);

  if (firstFrame) {
    firstFrame = false;
    const loading = document.getElementById('loading');
    if (loading) loading.remove();
    hud.showStart(startMatch);
  }

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
