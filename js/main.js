import { Player } from './player.js';
import { Aim } from './aim.js';
import { Weapon } from './weapon.js';
import { Bot } from './bot.js';
import { Zone } from './zone.js';
import { Abilities } from './abilities.js';
import { HUD } from './hud.js';
import { Lobby } from './lobby.js';
import { buildMap } from './map.js';
import { loadLoadout, normalizeLoadout, AGENTS, MODES } from './loadout.js';
import { loadSettings, applySettings, getSettings } from './settings.js';
import { GAME_VERSION, checkForUpdate } from './version.js';
import { input, updateKeyboard, resetInput } from './input.js';
import { audio } from './audio.js';

// ---------- Cena ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d1117);
scene.fog = new THREE.Fog(0x0d1117, 45, 190);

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
window.__ashfallRenderer = renderer;
const settings = loadSettings();
applySettings(settings);

scene.add(new THREE.HemisphereLight(0xa9c1e8, 0x2a2028, 1.05));
const sun = new THREE.DirectionalLight(0xffbe8a, 0.85);
sun.position.set(40, 80, 30);
scene.add(sun);

// Luzes das bases dão o ar "Valorant" de time azul x time vermelho
const blueLight = new THREE.PointLight(0x3f8cff, 1.1, 85, 2);
blueLight.position.set(-44, 8, -36);
scene.add(blueLight);
const redLight = new THREE.PointLight(0xff2d55, 1.1, 85, 2);
redLight.position.set(44, 8, -36);
scene.add(redLight);
const midLight = new THREE.PointLight(0xffb45a, 0.7, 60, 2);
midLight.position.set(0, 9, 12);
scene.add(midLight);

// ---------- Mapa, jogador e interface ----------
let mapId = 'haven7';
let colliders, targets, spawns, botSpawns;
const builtMap = buildMap(scene, mapId);
colliders = builtMap.colliders;
targets = builtMap.targets;
spawns = builtMap.spawns;
botSpawns = builtMap.botSpawns;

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
  mode: 'campaign',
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
let currentLoadout = loadLoadout();
function addShake(v) {
  if (!getSettings().animation) return;
  shake = Math.min(1.6, shake + v);
}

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
  getWalls: () => colliders,
  onTargetDestroyed: mesh => {
    const i = colliders.indexOf(mesh);
    if (i >= 0) colliders.splice(i, 1);
    player.setColliders(colliders);
  },
  onRecoil: (kick, side) => {
    aim.applyRecoil(kick, side);
  },
});

const abilities = new Abilities({ scene, player, bots, colliders, audio, hud, loadout: currentLoadout });

function applyLoadout(l) {
  const agent = AGENTS[l.agent] || AGENTS.kai;
  player.applyAgent(agent);
  weapon.setLoadout(l.weapons, l.skin, agent.mods.reload || 1);
  abilities.setLoadout({ powers: l.powers, agentMods: agent.mods });
  hud.setOperator(agent);
  hud.setHealth(player.health);
}

applyLoadout(currentLoadout);

const lobby = new Lobby({
  loadout: currentLoadout,
  onStart: (loadout, mode) => startMatch(loadout, mode),
});

hud.setScore(0, match.targetKills);
hud.setAlive(BOT_COUNT);
hud.setHealth(player.health);

// Gancho de desenvolvimento: só aparece com ?debug na URL
if (window.location && window.location.search.includes('debug')) {
  window.__ashfall = {
    player, bots, weapon, aim, match, zone, hud, input, abilities, audio, lobby,
    mapId: () => mapId,
    spawn: (loadout) => startMatch(normalizeLoadout(loadout), lobby.mode, lobby.mapId),
  };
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
    abilities.addKill();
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
  abilities.cancelUlt();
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
  abilities.reset();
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

function startMatch(newLoadout, mode, map) {
  if (newLoadout) currentLoadout = normalizeLoadout(newLoadout);
  if (mode && MODES[mode]) {
    match.mode = mode;
    match.targetKills = MODES[mode].targetKills;
    match.maxDeaths = MODES[mode].maxDeaths;
  }
  mapId = map || 'haven7';
  const built = buildMap(scene, mapId);
  colliders = built.colliders;
  targets = built.targets;
  spawns = built.spawns;
  botSpawns = built.botSpawns;
  player.setColliders(colliders);
  applyLoadout(currentLoadout);
  resetInput();
  resetMatch();
  aim.pitch = 0;
  aim.yaw = 0;
  aim.recoil = 0;
  shake = 0;
  fireHeld = false;
  camEye = player.eyeHeight;
  lobby.hide();
  hud.hideStart();
  hud.hideEnd();
  hud.hidePause();
  match.state = 'playing';
  last = performance.now();
  audio.resume();
  audio.ui();
}

function openLobby() {
  match.state = 'menu';
  resetInput();
  abilities.cancelUlt();
  hud.hideEnd();
  hud.hidePause();
  hud.banner('', '');
  hud.storm(false);
  lobby.show();
}

function endMatch(win) {
  if (match.state === 'over') return;
  match.state = 'over';
  resetInput();
  abilities.cancelUlt();
  hud.banner('', '');
  hud.storm(false);
  hud.showEnd(win, { kills: match.kills, deaths: match.deaths, time: match.time }, startMatch, openLobby);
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
  }, openLobby);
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
let camEye = player.eyeHeight;

function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;

  const playing = match.state === 'playing';

  updateKeyboard();
  aim.update(input, dt);

  if (input.jumpRequested) {
    if (playing && player.jump()) audio.jump();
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
    if (playing) {
      const state = player.toggleCrouch();
      if (state === 'slide') audio.slide();
    }
    input.crouchRequested = false;
  }
  if (input.power1Requested) {
    if (playing) abilities.use('q', { move: input.move, yaw: aim.yaw });
    input.power1Requested = false;
  }
  if (input.power2Requested) {
    if (playing) abilities.use('e', { pitch: aim.viewPitch, yaw: aim.yaw });
    input.power2Requested = false;
  }
  if (input.ultRequested) {
    if (playing) abilities.use('x', { pitch: aim.viewPitch, yaw: aim.yaw });
    input.ultRequested = false;
  }

  if (playing) {
    match.time += dt;

    player.update(dt, input.move, aim.yaw);
    weapon.update(dt);
    abilities.update(dt);

    if (player.stepEvent) {
      audio.step(player.speed > player.maxSpeed * 0.72);
      player.stepEvent = false;
    }
    if (player.landEvent) {
      audio.land();
      addShake(0.12);
      player.landEvent = false;
    }

    zone.update(dt, true);

    const ctx = {
      player,
      walls: colliders,
      boxes: player.walls,
      blockers: abilities.blockers(),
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

    // Dano da zona (desligada no modo morte-morte)
    const inZone = match.mode !== 'deathmatch';
    const outside = inZone && player.alive && !zone.inside(player.position);
    if (outside) player.takeDamage(9 * dt, 'storm');
    hud.storm(outside);

    const warning = inZone ? zone.warning() : null;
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
  const eyeTarget = player.alive ? player.eyeY : 0.45;
  camEye += (eyeTarget - camEye) * Math.min(1, dt * 13);

  const speedRatio = Math.min(1.6, player.speed / player.maxSpeed);
  const bobY = player.alive ? Math.sin(player.bob * 2) * 0.032 * player.bobAmp : 0;
  const bobX = player.alive ? Math.cos(player.bob) * 0.02 * player.bobAmp : 0;
  const rightX = Math.cos(aim.yaw);
  const rightZ = -Math.sin(aim.yaw);

  camera.position.set(
    player.position.x + rightX * bobX,
    player.position.y + camEye + bobY - player.landPunch,
    player.position.z + rightZ * bobX
  );

  const roll = -player.lean * 0.022 + (player.dashing ? 0.02 : 0) + (player.sliding ? -0.015 : 0);
  camera.rotation.set(aim.viewPitch, aim.yaw, roll);

  // FOV abre no dash/slide para vender a sensação de velocidade
  const targetFov = 75 + speedRatio * 3.5 + (player.dashing ? 8 : 0) +
    (player.sliding ? 5 : 0) + (abilities.overdriveActive ? 4 : 0);
  if (Math.abs(camera.fov - targetFov) > 0.02) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 8);
    camera.updateProjectionMatrix();
  }

  if (shake > 0) {
    shake = Math.max(0, shake - dt * 2.4);
    camera.position.x += (Math.random() - 0.5) * shake * 0.12;
    camera.position.y += (Math.random() - 0.5) * shake * 0.12;
  }

  // ---------- HUD ----------
  hud.setHealth(player.health);
  hud.setAmmo(weapon.mag, weapon.reserve, weapon.name, weapon.reloading, abilities.overdriveActive);
  hud.setSpread(player.spread());
  hud.setAlive(bots.filter(b => b.alive).length);
  hud.setAbilities(abilities.state());
  hud.setOverdrive(abilities.overdriveActive);
  hud.setSpeed(player.dashing || player.sliding ? 0.95 : Math.max(0, speedRatio - 0.85) * 0.7);

  renderer.render(scene, camera);

  if (firstFrame) {
    firstFrame = false;
    const loading = document.getElementById('loading');
    if (loading) loading.remove();
    lobby.show();
  }

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// ---------- Atualização ----------
const updateModal = document.getElementById('update-modal');
const updateVerEl = document.getElementById('update-ver');
const btnUpdate = document.getElementById('btn-update');
const btnUpdateLater = document.getElementById('btn-update-later');
let updateSeenVersion = null;

function showUpdateModal(latest) {
  if (!updateModal) return;
  updateSeenVersion = latest;
  if (updateVerEl) updateVerEl.textContent = latest;
  updateModal.classList.add('show');
}
function hideUpdateModal() {
  if (updateModal) updateModal.classList.remove('show');
}

async function doUpdate() {
  hideUpdateModal();
  const isNative = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  if (isNative) {
    // No APK, a atualização real é baixar o novo APK.
    const url = 'https://edrim2.github.io/Ashfall/Ashfall.apk';
    try { window.open(url, '_blank'); } catch (e) { location.href = url; }
    return;
  }
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.update().catch(() => {})));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
    }
  } catch (e) { /* noop */ }
  const url = new URL(location.href);
  url.searchParams.set('v', String(Date.now()));
  location.replace(url.toString());
}

if (btnUpdate) btnUpdate.addEventListener('click', doUpdate);
if (btnUpdateLater) btnUpdateLater.addEventListener('click', hideUpdateModal);

async function notifyUpdate(latest) {
  // Notificação do sistema quando o jogador não está no jogo
  try {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'default') {
      await Notification.requestPermission().catch(() => {});
    }
    if (Notification.permission !== 'granted') return;
    const title = 'Ashfall — Nova atualização';
    const body = `A versão ${latest} já está disponível. Toque para atualizar.`;
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(title, {
        body,
        icon: './ashfall-logo.svg',
        badge: './ashfall-logo.svg',
        tag: 'ashfall-update',
        renotify: true,
        data: { url: location.href },
      });
    } else {
      const n = new Notification(title, { body, icon: './ashfall-logo.svg', tag: 'ashfall-update' });
      n.onclick = () => { window.focus(); doUpdate(); };
    }
  } catch (e) { /* noop */ }
}

async function runUpdateCheck() {
  const latest = await checkForUpdate((v) => {
    showUpdateModal(v);
    if (document.hidden || match.state !== 'playing') notifyUpdate(v);
  });
  // também notifica se já vimos versão e usuário voltou (hidden->visible)
  if (latest && (document.hidden || match.state !== 'playing')) notifyUpdate(latest);
  return latest;
}

async function maybeAskNotificationPermission() {
  try {
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission().catch(() => {});
    }
  } catch (e) { /* noop */ }
}
// pede permissão no primeiro gesto (suave, junto com outros gestos)
document.addEventListener('touchstart', maybeAskNotificationPermission, { once: true, passive: true });
document.addEventListener('click', maybeAskNotificationPermission, { once: true });

// Registra service worker (para notificação/offline shell)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'ashfall-update') runUpdateCheck();
  });
}

// Checa no boot e periodicamente (a cada 5 min) + ao voltar pro app
runUpdateCheck();
setInterval(() => runUpdateCheck(), 5 * 60 * 1000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) runUpdateCheck();
});

console.log('[Ashfall] versão', GAME_VERSION);
