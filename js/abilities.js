import { audio as defaultAudio } from './audio.js';
import { POWERS } from './loadout.js';

const SLOTS = ['q', 'e', 'x'];
const ULT_MAX = 100;
const DEFAULT_POWERS = { q: 'dash', e: 'smoke', x: 'overdrive' };
const BOUNDS = 66;

// Sistema de poderes em três slots (Q/E/X), configurado pelo lobby.
export class Abilities {
  constructor({ scene, player, bots, colliders, audio = defaultAudio, hud, loadout }) {
    this.scene = scene;
    this.player = player;
    this.bots = bots;
    this.colliders = colliders || [];
    this.audio = audio;
    this.hud = hud;

    this.ids = { ...DEFAULT_POWERS };
    this.mods = { dashRecharge: 1, smokeRecharge: 1, smokeLife: 1, ultGain: 1 };
    this.slots = {
      q: { charges: 2, timer: 0 },
      e: { charges: 2, timer: 0 },
      x: { charge: 0, timer: 0 },
    };

    this.smokes = [];
    this.barriers = [];
    this.blasts = [];
    this.barrage = null;
    this.time = 0;

    this.raycaster = new THREE.Raycaster();
    this.tmpDir = new THREE.Vector3();
    this.tmpOrigin = new THREE.Vector3();

    this.buildAura();
    this.buildShield();
    this.setLoadout(loadout);
  }

  // ---------- Configuração vinda do lobby ----------
  setLoadout(loadout) {
    const powers = (loadout && loadout.powers) || {};
    const mods = (loadout && loadout.agentMods) || {};

    const ids = {};
    for (const slot of SLOTS) {
      const id = powers[slot];
      ids[slot] = POWERS[id] && POWERS[id].slot === slot ? id : DEFAULT_POWERS[slot];
    }
    this.ids = ids;
    this.mods = {
      dashRecharge: mods.dashRecharge || 1,
      smokeRecharge: mods.smokeRecharge || 1,
      smokeLife: mods.smokeLife || 1,
      ultGain: mods.ultGain || 1,
    };

    this.reset();
  }

  def(slot) { return POWERS[this.ids[slot]]; }
  get ultActive() { return this.slots.x.timer > 0; }
  get overdriveActive() { return this.ids.x === 'overdrive' && this.slots.x.timer > 0; }

  // ---------- Visuais ----------
  buildAura() {
    const g = new THREE.Group();

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 0.94, 36),
      new THREE.MeshBasicMaterial({
        color: 0xff2d55,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    g.add(ring);

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const shard = new THREE.Mesh(
        new THREE.TetrahedronGeometry(0.12, 0),
        new THREE.MeshBasicMaterial({ color: 0xff7088 })
      );
      shard.position.set(Math.cos(a) * 0.82, 0.3 + i * 0.22, Math.sin(a) * 0.82);
      g.add(shard);
    }

    const light = new THREE.PointLight(0xff2d55, 0, 6, 2);
    light.position.y = 1.1;
    g.add(light);

    g.visible = false;
    this.scene.add(g);
    this.aura = g;
    this.auraRing = ring;
    this.auraLight = light;
  }

  buildShield() {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.05, 18, 12),
      new THREE.MeshBasicMaterial({
        color: 0x7ab6ff,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    mesh.visible = false;
    this.scene.add(mesh);
    this.shield = mesh;
  }

  // ---------- Uso ----------
  use(slot, opts = {}) {
    if (!this.player.alive) return false;
    const def = this.def(slot);
    if (!def) return false;

    if (slot === 'x') {
      if (this.slots.x.timer > 0 || this.slots.x.charge < ULT_MAX) return false;
      if (!this.castUlt(def, opts)) return false;
      this.slots.x.charge = 0;
      this.slots.x.timer = def.duration || 8;
      this.banner(def.name, def.desc);
      if (this.audio) this.audio.ult();
      return true;
    }

    const state = this.slots[slot];
    if (state.charges <= 0) return false;
    if (!this.castTactical(slot, def, opts)) return false;

    state.charges--;
    if (state.timer <= 0) state.timer = this.rechargeFor(slot);
    if (this.audio) {
      if (slot === 'q') this.audio.dash();
      else this.audio.smoke();
    }
    return true;
  }

  rechargeFor(slot) {
    const def = this.def(slot);
    if (!def) return 0;
    if (slot === 'q') return def.recharge * this.mods.dashRecharge;
    if (slot === 'e') return def.recharge * this.mods.smokeRecharge;
    return def.recharge || 0;
  }

  banner(title, text) {
    if (this.hud) this.hud.banner(title, text, 1900);
  }

  castTactical(slot, def, { move = { x: 0, y: 0 }, yaw = 0, pitch = 0 }) {
    switch (this.ids[slot]) {
      case 'dash': return this.doDash(move, yaw);
      case 'impulse': return this.doImpulse(yaw);
      case 'smoke': return this.doSmoke(pitch, yaw);
      case 'flash': return this.doFlash();
      case 'barrier': return this.doBarrier(pitch, yaw);
      default: return false;
    }
  }

  castUlt(def, { pitch = 0, yaw = 0 }) {
    switch (this.ids.x) {
      case 'overdrive': return this.doOverdrive();
      case 'barrage': return this.doBarrage(pitch, yaw);
      case 'aegis': return this.doAegis();
      default: return false;
    }
  }

  // ---------- Poderes Q ----------
  doDash(move, yaw) {
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    let dx = rx * move.x + fx * move.y;
    let dz = rz * move.x + fz * move.y;
    if (Math.hypot(dx, dz) < 0.15) {
      dx = fx;
      dz = fz;
    }
    return this.player.startDash(dx, dz);
  }

  doImpulse(yaw) {
    if (!this.player.onGround || this.player.crouching || this.player.slideTime > 0) return false;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    this.player.velocity.x += fx * 8.5;
    this.player.velocity.z += fz * 8.5;
    this.player.velocity.y = 10.6;
    this.player.onGround = false;
    if (this.audio) this.audio.jump();
    return true;
  }

  // ---------- Poderes E ----------
  doSmoke(pitch, yaw) {
    const spot = this.aimSpot(pitch, yaw, 9, 3, 17);
    this.spawnSmoke(spot.x, spot.z, 8 * this.mods.smokeLife);
    return true;
  }

  doFlash() {
    let hit = false;
    for (const bot of this.bots) {
      if (!bot.alive) continue;
      bot.blindTimer = Math.max(bot.blindTimer || 0, 2.6);
      hit = true;
    }
    this.banner('FLASH', 'INIMIGOS SEM MIRA POR 2,5s');
    return hit;
  }

  doBarrier(pitch, yaw) {
    const spot = this.aimSpot(pitch, yaw, 7, 3, 14);
    const group = new THREE.Group();
    const w = 5.2, h = 3.2;

    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: 0xffb45a,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    glow.position.y = h / 2;
    glow.renderOrder = 2;
    group.add(glow);

    const frameMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
    for (const y of [0.12, h - 0.12]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.16, 0.16), frameMat);
      bar.position.y = y;
      group.add(bar);
    }
    for (const x of [-w / 2, w / 2]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.16, h, 0.16), frameMat);
      bar.position.set(x, h / 2, 0);
      group.add(bar);
    }

    group.position.set(spot.x, 0, spot.z);
    group.rotation.y = yaw;
    this.scene.add(group);
    group.updateMatrixWorld(true);

    this.barriers.push({
      group, meshes: [glow, ...group.children.filter(c => c !== glow)],
      life: 12, maxLife: 12, mat: glow.material,
    });
    this.banner('BARREIRA', 'VISÃO BLOQUEADA POR 12s');
    return true;
  }

  // ---------- Ultimates ----------
  doOverdrive() {
    this.player.overdrive = true;
    this.aura.visible = true;
    return true;
  }

  doBarrage(pitch, yaw) {
    const spot = this.aimSpot(pitch, yaw, 14, 5, 30);
    this.clearBarrage();

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3.4, 4.1, 42),
      new THREE.MeshBasicMaterial({
        color: 0xff7a2d,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(spot.x, 0.08, spot.z);
    this.scene.add(ring);

    this.barrage = { x: spot.x, z: spot.z, timer: 4, tick: 0.35, ring };
    this.banner('BOMBARDEIO', 'SAIA DA ÁREA');
    return true;
  }

  doAegis() {
    this.player.health = this.player.maxHealth;
    this.player.invulnerable = Math.max(this.player.invulnerable, 8);
    this.shield.visible = true;
    this.banner('ÉGIDE', 'ESCUDO E CURA POR 8s');
    return true;
  }

  // ---------- Mira / posição ----------
  aimSpot(pitch, yaw, fallback, min, max) {
    const dir = this.tmpDir.set(0, 0, -1)
      .applyEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
    const origin = this.tmpOrigin.set(
      this.player.position.x,
      this.player.position.y + this.player.eyeY,
      this.player.position.z
    );

    let dist = fallback;
    if (dir.y < -0.08) {
      dist = THREE.MathUtils.clamp((origin.y - 0.15) / -dir.y, min, max);
    }

    this.raycaster.set(origin, dir);
    this.raycaster.far = dist;
    const hit = this.raycaster.intersectObjects(this.colliders, false)[0];
    if (hit) dist = Math.max(min, hit.distance - 0.4);

    return {
      x: THREE.MathUtils.clamp(origin.x + dir.x * dist, -BOUNDS, BOUNDS),
      z: THREE.MathUtils.clamp(origin.z + dir.z * dist, -BOUNDS, BOUNDS),
    };
  }

  spawnSmoke(x, z, life) {
    const group = new THREE.Group();
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const mat = new THREE.MeshLambertMaterial({
      color: 0xaec4cf,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(geo, mat);
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 1.9;
      m.position.set(
        Math.cos(a) * r,
        0.75 + Math.random() * 1.5,
        Math.sin(a) * r
      );
      m.scale.setScalar(1.05 + Math.random() * 0.9);
      m.renderOrder = 2;
      group.add(m);
    }

    group.position.set(x, 0.7, z);
    group.scale.setScalar(0.45);
    group.rotation.y = Math.random() * Math.PI;
    this.scene.add(group);
    group.updateMatrixWorld(true);

    this.smokes.push({ group, geo, mat, life, maxLife: life });
  }

  clearSmokes() {
    for (const s of this.smokes) {
      this.scene.remove(s.group);
      s.geo.dispose();
      s.mat.dispose();
    }
    this.smokes.length = 0;
  }

  clearBarriers() {
    for (const b of this.barriers) {
      this.scene.remove(b.group);
    }
    this.barriers.length = 0;
  }

  clearBarrage() {
    if (this.barrage) {
      this.scene.remove(this.barrage.ring);
      this.barrage.ring.geometry.dispose();
      this.barrage.ring.material.dispose();
      this.barrage = null;
    }
  }

  clearBlasts() {
    for (const b of this.blasts) {
      this.scene.remove(b.mesh);
      b.mesh.geometry.dispose();
      b.mesh.material.dispose();
    }
    this.blasts.length = 0;
  }

  // Lista de malhas que bloqueiam a visão dos bots (não bloqueiam o jogador)
  blockers() {
    const out = [];
    for (const s of this.smokes) {
      if (s.life > 0.2) out.push(...s.group.children);
    }
    for (const b of this.barriers) {
      if (b.life > 0.2) out.push(...b.meshes);
    }
    return out;
  }

  // ---------- Ultimate: carga ----------
  addKill() {
    if (this.slots.x.timer > 0) return;
    if (this.slots.x.charge >= ULT_MAX) return;

    const def = this.def('x');
    const gain = (def.gain || 25) * this.mods.ultGain;
    this.slots.x.charge = Math.min(ULT_MAX, this.slots.x.charge + gain);
    if (this.slots.x.charge >= ULT_MAX) {
      if (this.audio) this.audio.ultReady();
      this.banner(`${def.name} PRONTA`, `TOQUE NO BOTÃO ${def.icon} PARA USAR`);
    }
  }

  cancelUlt() {
    this.slots.x.timer = 0;
    this.player.overdrive = false;
    this.aura.visible = false;
    this.auraLight.intensity = 0;
    this.shield.visible = false;
    this.clearBarrage();
  }

  // ---------- Ciclo ----------
  update(dt) {
    this.time += dt;

    for (const slot of ['q', 'e']) {
      const state = this.slots[slot];
      const def = this.def(slot);
      if (state.charges < def.charges) {
        state.timer = Math.max(0, state.timer - dt);
        if (state.timer <= 0) {
          state.charges++;
          state.timer = state.charges < def.charges ? this.rechargeFor(slot) : 0;
        }
      }
    }

    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const s = this.smokes[i];
      s.life -= dt;
      const age = s.maxLife - s.life;
      const fadeIn = Math.min(1, age / 0.4);
      const fadeOut = Math.min(1, Math.max(0, s.life / 1.4));
      s.mat.opacity = 0.38 * Math.min(fadeIn, fadeOut);
      s.group.scale.setScalar(0.55 + fadeIn * 0.45);
      s.group.rotation.y += dt * 0.22;
      if (s.life <= 0) {
        this.scene.remove(s.group);
        s.geo.dispose();
        s.mat.dispose();
        this.smokes.splice(i, 1);
      }
    }

    for (let i = this.barriers.length - 1; i >= 0; i--) {
      const b = this.barriers[i];
      b.life -= dt;
      const k = Math.min(1, b.life / 1.2);
      b.mat.opacity = 0.28 * k;
      if (b.life <= 0) {
        this.scene.remove(b.group);
        this.barriers.splice(i, 1);
      }
    }

    this.updateBarrage(dt);
    this.updateBlasts(dt);
    this.updateUlt(dt);

    for (let i = this.blasts.length - 1; i >= 0; i--) {
      const b = this.blasts[i];
      b.life -= dt;
      const k = 1 - Math.max(0, b.life / b.maxLife);
      b.mesh.scale.setScalar(0.5 + k * 3.2);
      b.mesh.material.opacity = Math.max(0, 0.8 * (1 - k));
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        b.mesh.material.dispose();
        this.blasts.splice(i, 1);
      }
    }
  }

  updateBarrage(dt) {
    const b = this.barrage;
    if (!b) return;
    b.timer -= dt;
    b.tick -= dt;
    if (b.ring) {
      b.ring.material.opacity = 0.55 + Math.sin(this.time * 10) * 0.2;
      b.ring.rotation.z += dt * 0.6;
    }

    if (b.tick <= 0 && b.timer > 0) {
      b.tick = 0.42;
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 3.8;
      const x = b.x + Math.cos(a) * r;
      const z = b.z + Math.sin(a) * r;

      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 10, 8),
        new THREE.MeshBasicMaterial({
          color: 0xff7a2d,
          transparent: true,
          opacity: 0.8,
          depthWrite: false,
        })
      );
      mesh.position.set(x, 0.55, z);
      this.scene.add(mesh);
      this.blasts.push({ mesh, life: 0.34, maxLife: 0.34 });

      if (this.audio) this.audio.explosion();
      for (const bot of this.bots) {
        if (!bot.alive) continue;
        if (Math.hypot(bot.position.x - b.x, bot.position.z - b.z) <= 5.6) {
          bot.takeDamage(24, true, true);
        }
      }
    }

    if (b.timer <= 0) this.clearBarrage();
  }

  updateBlasts() {
    // O ciclo dos clarões fica em update(); nada a fazer aqui.
  }

  updateUlt(dt) {
    if (this.slots.x.timer <= 0) return;
    this.slots.x.timer = Math.max(0, this.slots.x.timer - dt);

    if (this.ids.x === 'overdrive' && this.player.alive) {
      this.aura.visible = true;
      this.aura.position.set(
        this.player.position.x,
        this.player.position.y + 0.12,
        this.player.position.z
      );
      this.aura.rotation.y += dt * 4;
      const pulse = 1 + Math.sin(this.time * 9) * 0.05;
      this.aura.scale.setScalar(pulse);
      this.auraRing.material.opacity = 0.55 + Math.sin(this.time * 9) * 0.25;
      this.auraLight.intensity = 1.1 + Math.sin(this.time * 9) * 0.35;
    }

    if (this.ids.x === 'aegis' && this.player.alive) {
      this.shield.visible = true;
      this.shield.position.set(
        this.player.position.x,
        this.player.position.y + 1.05,
        this.player.position.z
      );
      this.shield.scale.setScalar(1 + Math.sin(this.time * 7) * 0.05);
      this.shield.material.opacity = 0.18 + Math.sin(this.time * 7) * 0.05;
    }

    if (this.slots.x.timer <= 0) {
      this.player.overdrive = false;
      this.aura.visible = false;
      this.auraLight.intensity = 0;
      this.shield.visible = false;
      if (this.audio) this.audio.ultEnd();
      this.banner('PODER ENCERRADO', '');
    }
  }

  // ---------- Estado para o HUD ----------
  state() {
    const make = slot => {
      const def = this.def(slot);
      const s = this.slots[slot];
      const isUlt = slot === 'x';
      const recharge = this.rechargeFor(slot);
      const timer = s.timer;
      let progress;
      let text;

      if (isUlt) {
        progress = timer > 0 ? timer / (def.duration || 1) : s.charge / ULT_MAX;
        text = timer > 0 ? `${Math.ceil(timer)}s` : `${Math.round(s.charge)}%`;
      } else {
        progress = (s.charges + (s.charges < def.charges && timer > 0 ? 1 - timer / recharge : 0)) / def.charges;
        text = s.charges > 0 ? String(s.charges) : `${Math.ceil(timer)}s`;
      }

      return {
        slot,
        id: this.ids[slot],
        name: def.name,
        icon: def.icon,
        color: def.color,
        charges: isUlt ? s.charge : s.charges,
        max: isUlt ? ULT_MAX : def.charges,
        timer,
        recharge,
        progress: Math.max(0, Math.min(1, progress)),
        ready: isUlt ? timer <= 0 && s.charge >= ULT_MAX : s.charges > 0,
        active: isUlt && timer > 0,
        text,
      };
    };

    return { q: make('q'), e: make('e'), x: make('x') };
  }

  reset() {
    for (const slot of SLOTS) {
      const def = this.def(slot);
      if (slot === 'x') {
        this.slots.x.charge = 0;
        this.slots.x.timer = 0;
      } else {
        this.slots[slot].charges = def.charges;
        this.slots[slot].timer = 0;
      }
    }
    this.player.overdrive = false;
    this.aura.visible = false;
    this.auraLight.intensity = 0;
    this.shield.visible = false;
    this.clearSmokes();
    this.clearBarriers();
    this.clearBarrage();
    this.clearBlasts();
  }
}
