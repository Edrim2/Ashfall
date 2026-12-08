import { WEAPONS, SKINS } from './loadout.js';
import { getSettings, applySettings } from './settings.js';

// Corpo da arma em primeira pessoa: cada tipo tem um modelo próprio,
// montado com peças simples para rodar leve no celular.
export class Weapon {
  constructor(opts) {
    this.scene = opts.scene;
    this.camera = opts.camera;
    this.player = opts.player;
    this.targets = opts.targets;
    this.audio = opts.audio;
    this.hud = opts.hud;
    this.getBotMeshes = opts.getBotMeshes;
    this.getWalls = opts.getWalls || (() => []);
    this.onKill = opts.onKill || null;
    this.onTargetDestroyed = opts.onTargetDestroyed || null;
    this.onRecoil = opts.onRecoil || null;

    this.raycaster = new THREE.Raycaster();
    this.order = ['vandal', 'breach'];
    this.current = 'vandal';
    this.skin = SKINS.ember;
    this.ammo = {};
    this.cooldown = 0;
    this.reloading = false;
    this.reloadTimer = 0;
    this.switchTimer = 0;
    this.switchDur = 0.25;
    this.switchT = 0;
    this._switchFromPos = new THREE.Vector3();
    this._switchFromQuat = new THREE.Quaternion();
    this.traces = [];
    this.recoil = 0;
    this.flashTimer = 0;
    this.swayT = 0;
    this.tilt = 0;

    this.accentMats = [];
    this.models = {};
    this.gunBase = new THREE.Vector3(0.25, -0.23, -0.52);

    this.resetAmmo();
    this.buildModels();
  }

  get def() { return WEAPONS[this.current]; }
  get mag() { return this.ammo[this.current].mag; }
  get reserve() { return this.ammo[this.current].reserve; }
  get name() { return this.def.name; }

  setLoadout(weapons, skin, reloadMod = 1) {
    const primary = WEAPONS[weapons && weapons.primary] ? weapons.primary : 'vandal';
    let secondary = WEAPONS[weapons && weapons.secondary] ? weapons.secondary : 'breach';
    if (secondary === primary) secondary = primary === 'breach' ? 'operator' : 'breach';

    this.order = [primary, secondary];
    this.current = primary;
    this.skin = SKINS[skin] || SKINS.ember;
    this.reloadMod = reloadMod || 1;
    this.resetAmmo();
    this.showModel();
  }

  resetAmmo() {
    this.ammo = {};
    for (const id of this.order) {
      const def = WEAPONS[id];
      if (def) this.ammo[id] = { mag: def.mag, reserve: def.reserve };
    }
  }

  // ---------- Modelos ----------
  makeMats() {
    const skinColor = new THREE.Color(this.skin.color);
    const accent = new THREE.MeshLambertMaterial({
      color: skinColor,
      emissive: skinColor.clone().multiplyScalar(0.35),
    });
    this.accentMats.push(accent);

    return {
      metal: new THREE.MeshLambertMaterial({ color: 0x4b545c }),
      dark: new THREE.MeshLambertMaterial({ color: 0x191d22 }),
      steel: new THREE.MeshLambertMaterial({ color: 0x78838d }),
      warm: new THREE.MeshLambertMaterial({ color: 0x7a5233 }),
      glove: new THREE.MeshLambertMaterial({ color: 0x272e36 }),
      sleeve: new THREE.MeshLambertMaterial({ color: 0x1b2128 }),
      accent,
      glass: new THREE.MeshBasicMaterial({ color: 0x9df6ff }),
    };
  }

  buildModels() {
    for (const id of Object.keys(WEAPONS)) {
      const model = this.buildWeaponModel(id);
      const group = model.group;
      group.visible = false;
      this.camera.add(group);
      this.models[id] = model;
    }
    this.showModel();
  }

  buildWeaponModel(id) {
    const def = WEAPONS[id];
    const m = this.makeMats();
    const group = new THREE.Group();

    const box = (mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      group.add(mesh);
      return mesh;
    };

    const cyl = (mat, r1, r2, len, x, y, z, rx = 0, ry = 0, rz = 0, seg = 10) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, seg), mat);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      group.add(mesh);
      return mesh;
    };

    const dot = (mat, r, x, y, z) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), mat);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    };

    let muzzleZ = -0.8;
    let flashSize = 0.07;

    if (def.type === 'rifle' && id === 'vandal') {
      box(m.metal, 0.10, 0.13, 0.46, 0, 0, -0.05);
      box(m.dark, 0.088, 0.05, 0.44, 0, 0.085, -0.05);
      box(m.dark, 0.085, 0.085, 0.30, 0, 0.005, -0.34);
      cyl(m.steel, 0.019, 0.022, 0.42, 0, 0.015, -0.52, Math.PI / 2);
      cyl(m.dark, 0.045, 0.036, 0.10, 0, 0.015, -0.755, Math.PI / 2);
      for (let i = 0; i < 3; i++) box(m.accent, 0.09, 0.012, 0.028, 0, 0.055, -0.28 - i * 0.055);
      box(m.dark, 0.062, 0.24, 0.10, 0, -0.16, -0.055, -0.18);
      box(m.dark, 0.06, 0.10, 0.08, 0, -0.255, -0.015, -0.32);
      box(m.dark, 0.062, 0.16, 0.075, 0, -0.135, 0.10, 0.30);
      box(m.metal, 0.075, 0.10, 0.28, 0, -0.005, 0.30);
      box(m.dark, 0.085, 0.125, 0.045, 0, -0.005, 0.455);
      box(m.dark, 0.05, 0.035, 0.10, 0, 0.115, -0.03);
      box(m.dark, 0.075, 0.065, 0.09, 0, 0.155, -0.03);
      box(m.glass, 0.055, 0.045, 0.01, 0, 0.16, -0.076);
      box(m.accent, 0.006, 0.03, 0.18, -0.053, 0.02, -0.03);
      box(m.accent, 0.006, 0.03, 0.18, 0.053, 0.02, -0.03);
      muzzleZ = -0.805;
      flashSize = 0.07;

    } else if (def.type === 'rifle') {
      // PHANTOM: silenciador comprido, coronha vazada
      box(m.metal, 0.10, 0.13, 0.44, 0, 0, -0.05);
      box(m.dark, 0.09, 0.05, 0.42, 0, 0.085, -0.05);
      box(m.dark, 0.085, 0.08, 0.30, 0, 0.005, -0.32);
      cyl(m.steel, 0.018, 0.02, 0.40, 0, 0.015, -0.50, Math.PI / 2);
      cyl(m.dark, 0.042, 0.042, 0.32, 0, 0.015, -0.78, Math.PI / 2);
      for (let i = 0; i < 4; i++) cyl(m.metal, 0.045, 0.045, 0.014, 0, 0.015, -0.69 - i * 0.06, Math.PI / 2);
      box(m.dark, 0.058, 0.22, 0.095, 0, -0.15, -0.07, -0.10);
      box(m.dark, 0.062, 0.16, 0.075, 0, -0.135, 0.09, 0.30);
      box(m.metal, 0.02, 0.05, 0.24, -0.035, 0.005, 0.30);
      box(m.metal, 0.02, 0.05, 0.24, 0.035, 0.005, 0.30);
      box(m.metal, 0.09, 0.10, 0.06, 0, -0.005, 0.43);
      box(m.dark, 0.09, 0.13, 0.035, 0, -0.005, 0.47);
      box(m.dark, 0.05, 0.035, 0.11, 0, 0.115, -0.02);
      box(m.dark, 0.085, 0.075, 0.12, 0, 0.16, -0.02);
      box(m.glass, 0.065, 0.05, 0.01, 0, 0.165, -0.08);
      box(m.accent, 0.006, 0.03, 0.15, -0.053, 0.02, -0.02);
      box(m.accent, 0.006, 0.03, 0.15, 0.053, 0.02, -0.02);
      muzzleZ = -0.95;
      flashSize = 0.06;

    } else if (def.type === 'smg') {
      // SPECTRE: curta, carregador longo e coronha dobrável
      box(m.metal, 0.09, 0.12, 0.32, 0, 0, -0.02);
      box(m.dark, 0.082, 0.045, 0.30, 0, 0.078, -0.02);
      box(m.dark, 0.075, 0.075, 0.20, 0, 0.005, -0.25);
      cyl(m.steel, 0.018, 0.02, 0.22, 0, 0.012, -0.35, Math.PI / 2);
      cyl(m.dark, 0.038, 0.035, 0.16, 0, 0.012, -0.51, Math.PI / 2);
      box(m.dark, 0.055, 0.28, 0.09, 0, -0.18, -0.035, -0.10);
      box(m.dark, 0.052, 0.10, 0.075, 0, -0.31, 0.005, -0.28);
      box(m.dark, 0.06, 0.15, 0.07, 0, -0.13, 0.075, 0.30);
      box(m.metal, 0.018, 0.04, 0.20, -0.033, 0.005, 0.235);
      box(m.metal, 0.018, 0.04, 0.20, 0.033, 0.005, 0.235);
      box(m.metal, 0.085, 0.09, 0.045, 0, -0.005, 0.33);
      box(m.dark, 0.05, 0.03, 0.09, 0, 0.108, -0.01);
      box(m.accent, 0.02, 0.018, 0.10, 0, 0.13, -0.01);
      box(m.accent, 0.006, 0.025, 0.13, -0.048, 0.01, -0.01);
      box(m.accent, 0.006, 0.025, 0.13, 0.048, 0.01, -0.01);
      muzzleZ = -0.60;
      flashSize = 0.055;

    } else if (def.type === 'shotgun') {
      // BREACH: cano grosso, tubo de munição e bomba
      box(m.metal, 0.11, 0.14, 0.32, 0, 0, -0.01);
      box(m.dark, 0.10, 0.05, 0.30, 0, 0.09, -0.01);
      cyl(m.steel, 0.044, 0.048, 0.56, 0, 0.02, -0.44, Math.PI / 2, 0, 0, 12);
      cyl(m.metal, 0.031, 0.031, 0.48, 0, -0.055, -0.40, Math.PI / 2, 0, 0, 10);
      cyl(m.dark, 0.062, 0.052, 0.09, 0, 0.02, -0.74, Math.PI / 2, 0, 0, 12);
      box(m.warm, 0.115, 0.09, 0.20, 0, -0.005, -0.35);
      box(m.accent, 0.12, 0.018, 0.03, 0, -0.005, -0.30);
      box(m.dark, 0.062, 0.16, 0.075, 0, -0.135, 0.09, 0.30);
      box(m.warm, 0.09, 0.125, 0.30, 0, -0.005, 0.30);
      box(m.dark, 0.10, 0.145, 0.045, 0, -0.005, 0.46);
      box(m.dark, 0.045, 0.03, 0.09, 0, 0.115, -0.04);
      box(m.accent, 0.05, 0.015, 0.09, 0, 0.135, -0.04);
      for (let i = 0; i < 3; i++) box(m.warm, 0.012, 0.05, 0.03, 0.056, -0.03, -0.40 + i * 0.06);
      muzzleZ = -0.79;
      flashSize = 0.10;

    } else if (def.type === 'melee') {
      // KUNAI: guarda + cabo curto + lâmina curta (estilo CS2)
      box(m.dark, 0.034, 0.05, 0.055, 0, -0.05, -0.14);
      box(m.steel, 0.026, 0.032, 0.46, 0, -0.038, -0.40, Math.PI / 2);
      box(m.accent, 0.016, 0.016, 0.18, 0, -0.05, -0.56, Math.PI / 2);
      box(m.dark, 0.012, 0.012, 0.26, 0, -0.05, -0.32, Math.PI / 2);
      muzzleZ = -0.62;
      flashSize = 0.03;

    } else {
      // OPERATOR: cano longo, luneta grande e bipé
      box(m.metal, 0.095, 0.13, 0.38, 0, 0, -0.02);
      box(m.dark, 0.085, 0.05, 0.34, 0, 0.085, -0.02);
      cyl(m.steel, 0.026, 0.03, 1.0, 0, 0.02, -0.72, Math.PI / 2, 0, 0, 12);
      cyl(m.dark, 0.05, 0.058, 0.13, 0, 0.02, -1.27, Math.PI / 2, 0, 0, 12);
      cyl(m.dark, 0.055, 0.055, 0.30, 0, 0.16, -0.06, Math.PI / 2, 0, 0, 12);
      cyl(m.metal, 0.062, 0.062, 0.035, 0, 0.16, -0.215, Math.PI / 2, 0, 0, 12);
      cyl(m.glass, 0.046, 0.046, 0.012, 0, 0.16, -0.235, Math.PI / 2, 0, 0, 12);
      box(m.dark, 0.03, 0.06, 0.09, 0, 0.115, -0.16);
      box(m.dark, 0.03, 0.06, 0.09, 0, 0.115, 0.05);
      box(m.dark, 0.058, 0.045, 0.095, 0, 0.115, 0.05);
      box(m.dark, 0.058, 0.22, 0.10, 0, -0.15, -0.05, -0.08);
      box(m.dark, 0.062, 0.16, 0.075, 0, -0.135, 0.10, 0.30);
      box(m.metal, 0.085, 0.115, 0.34, 0, -0.005, 0.31);
      box(m.dark, 0.07, 0.055, 0.16, 0, 0.075, 0.27);
      box(m.dark, 0.095, 0.14, 0.045, 0, -0.005, 0.49);
      cyl(m.dark, 0.008, 0.008, 0.26, -0.075, -0.10, -0.60, 0, 0, -0.35, 6);
      cyl(m.dark, 0.008, 0.008, 0.26, 0.075, -0.10, -0.60, 0, 0, 0.35, 6);
      box(m.accent, 0.006, 0.028, 0.22, -0.049, 0.02, -0.02);
      box(m.accent, 0.006, 0.028, 0.22, 0.049, 0.02, -0.02);
      muzzleZ = -1.34;
      flashSize = 0.12;
    }

    // Mãos táticas e braços para a arma não parecer flutuando.
    const leftZ = id === 'operator' ? -0.62 : -0.34;

    box(m.glove, 0.086, 0.12, 0.10, 0.006, -0.175, 0.015, -0.12, 0, -0.06);
    box(m.accent, 0.092, 0.026, 0.104, 0.012, -0.243, 0.046, -0.3, 0, -0.06);
    box(m.sleeve, 0.105, 0.105, 0.36, 0.052, -0.30, 0.23, -0.62, 0, -0.06);

    box(m.glove, 0.086, 0.105, 0.10, -0.006, -0.075, leftZ, 0, 0, 0.14);
    box(m.accent, 0.09, 0.024, 0.104, -0.014, -0.122, leftZ + 0.018, 0.18, 0, 0.14);
    box(m.sleeve, 0.10, 0.10, 0.32, -0.078, -0.20, leftZ + 0.20, -0.5, 0, 0.5);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, def.type === 'sniper' ? 0.02 : 0.015, muzzleZ);
    group.add(muzzle);

    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(flashSize, 8, 8),
      new THREE.MeshBasicMaterial({ color: def.flash })
    );
    flash.position.copy(muzzle.position);
    flash.visible = false;
    group.add(flash);

    return { group, muzzle, flash };
  }

  showModel() {
    if (!this.models[this.current]) return;
    for (const id of Object.keys(this.models)) {
      const model = this.models[id];
      model.group.visible = id === this.current;
      model.flash.visible = false;
    }

    const model = this.models[this.current];
    this.gun = model.group;
    this.muzzle = model.muzzle;
    this.flash = model.flash;
    this.skinColor();
    this.gun.scale.setScalar(this.def.scale || 1);
  }

  skinColor() {
    const c = new THREE.Color(this.skin.color);
    for (const mat of this.accentMats) {
      mat.color.copy(c);
      mat.emissive.copy(c).multiplyScalar(0.35);
    }
  }

  applyVisual() {
    this.showModel();
  }

  reset() {
    this.current = this.order[0];
    this.resetAmmo();
    this.cooldown = 0;
    this.reloading = false;
    this.reloadTimer = 0;
    this.switchTimer = 0;
    this.recoil = 0;
    this.flashTimer = 0;
    this.tilt = 0;
    this.showModel();
    for (const t of this.traces) {
      this.scene.remove(t.mesh);
      t.mesh.geometry.dispose();
      t.mesh.material.dispose();
    }
    this.traces.length = 0;
  }

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.switchTimer = Math.max(0, this.switchTimer - dt);
    this.swayT += dt;

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) this.finishReload();
    }

    // Recuo e balanço: a arma respira, inclina ao recarregar e sobe ao atirar.
    this.recoil = Math.max(0, this.recoil - dt * 9);
    this.tilt += ((this.reloading ? 1 : 0) - this.tilt) * Math.min(1, dt * 11);

    const realism = getSettings().realism;
    const swayScale = realism ? 1 : 0.35;
    const fx = getSettings().graphics.effects;

    const swayX = Math.sin(this.swayT * 1.7) * 0.0045 * swayScale + Math.sin(this.swayT * 0.63) * 0.002 * swayScale;
    const swayY = Math.sin(this.swayT * 2.1) * 0.0035 * swayScale + Math.cos(this.swayT * 0.8) * 0.0015 * swayScale;
    const lean = realism ? (this.player.lean || 0) : 0;
    const recoilVis = realism ? this.recoil * 0.12 : 0;
    const reloadKick = this.reloading ? Math.sin(this.swayT * 24) * 0.09 : 0;

    // Durante o dash o canivete dá um recuo extra (arranque).
    if (this.player.dashing) this.recoil = Math.min(4, this.recoil + 0.45);

    this.gun.position.set(
      this.gunBase.x + swayX,
      this.gunBase.y + swayY + this.recoil * 0.02 - this.tilt * 0.10,
      this.gunBase.z + this.recoil * 0.07 + this.tilt * 0.055
    );
    this.gun.rotation.x = recoilVis + (realism ? this.tilt * 0.55 : 0) + reloadKick;
    this.gun.rotation.z = -swayX * 2.2 + lean * 0.012;
    this.gun.rotation.y = -0.03;
    this.gun.scale.setScalar(this.def.scale || 1);

    // Animação de troca de arma: canivete interpola da arma anterior pra nova.
    if (this.switchTimer > 0) {
      this.switchT = Math.min(1, this.switchT + dt / this.switchDur);
      const k = 1 - Math.pow(1 - this.switchT, 3);
      this.gun.quaternion.slerp(this._switchFromQuat, k);
      if (this.current === 'kunai') {
        // Kunai: animação de giro estilo CS2 na troca.
        const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(k * Math.PI * 2) * 0.9);
        this.gun.quaternion.multiply(spin);
      }
      this.gun.position.lerp(this._switchFromPos, k);
      this.gun.rotation.setFromQuaternion(this.gun.quaternion);
    } else {
      this.switchT = 0;
    }

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) this.flash.visible = false;
    }

    for (let i = this.traces.length - 1; i >= 0; i--) {
      const t = this.traces[i];
      t.life -= dt;
      t.mesh.material.opacity = Math.max(0, t.life / t.maxLife);
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        t.mesh.geometry.dispose();
        t.mesh.material.dispose();
        this.traces.splice(i, 1);
      }
    }
  }

  audioShot() {
    const type = this.def.type;
    if (type === 'shotgun') this.audio.shot('breach');
    else if (type === 'sniper') this.audio.shot('sniper');
    else if (type === 'smg') this.audio.shot('smg');
    else this.audio.shot('vandal');
  }

  tryFire(aimPitch, aimYaw) {
    if (this.reloading || this.switchTimer > 0 || this.cooldown > 0) return;
    if (!this.player.alive) return;

    const def = this.def;
    const melee = def.type === 'melee';
    const infinite = !!this.player.overdrive;
    const fx = getSettings().graphics.effects;

    // ---------- KUNAI (estilo CS2): corte corpo a corpo instantâneo ----------
    if (melee) {
      this.cooldown = def.rate;
      const base = new THREE.Vector3(0, 0, -1)
        .applyEuler(new THREE.Euler(aimPitch, aimYaw, 0, 'YXZ'));
      const origin = this.camera.position.clone();
      this.raycaster.set(origin, base);
      this.raycaster.far = 3;
      const hits = this.raycaster.intersectObjects(this.getMeleeTargets(), false);
      const end = hits.length ? hits[0].point.clone() : origin.clone().addScaledVector(base, 3);
      if (fx) this.drawTrace(origin, end);
      if (hits.length) {
        const hit = hits[0];
        const bot = hit.object.userData.bot;
        if (bot) {
          const head = hit.object.userData.part === 'head';
          let dmg = def.damage * (head ? def.headMult : 1);
          if (infinite) dmg *= 1.5;
          const killed = bot.takeDamage(dmg, true);
          if (killed && this.onKill) this.onKill(bot, head);
          this.audio.hit(head);
        }
      }
      return;
    }

    const ammo = this.ammo[this.current];

    if (!ammo || (ammo.mag <= 0 && !infinite)) {
      this.cooldown = 0.3;
      this.audio.empty();
      this.reload();
      return;
    }

    this.cooldown = infinite ? def.rate * 0.65 : def.rate;
    if (!infinite) ammo.mag--;

    this.recoil = Math.min(4, this.recoil + def.visual);
    if (fx) this.flash.visible = true;
    this.flashTimer = 0.05;
    this.audioShot();

    if (this.onRecoil) this.onRecoil(def.kick, (Math.random() - 0.5) * def.kick * 0.7);

    const spread = def.spread + this.player.spread();
    const base = new THREE.Vector3(0, 0, -1)
      .applyEuler(new THREE.Euler(aimPitch, aimYaw, 0, 'YXZ'));
    const origin = this.camera.position.clone();
    const from = this.muzzle.getWorldPosition(new THREE.Vector3());

    const bots = this.getBotMeshes ? this.getBotMeshes() : [];
    const crates = this.targets.filter(t => t.parent);
    const walls = this.getWalls().filter(w => w.parent && !crates.includes(w));
    const meshes = bots.concat(crates, walls);

    let hitBot = false;
    let hitHead = false;

    for (let p = 0; p < def.pellets; p++) {
      const dir = base.clone();
      dir.x += (Math.random() - 0.5) * spread * 2;
      dir.y += (Math.random() - 0.5) * spread * 2;
      dir.z += (Math.random() - 0.5) * spread * 2;
      dir.normalize();

      this.raycaster.set(origin, dir);
      this.raycaster.far = 320;
      const hits = this.raycaster.intersectObjects(meshes, false);

      let end = origin.clone().addScaledVector(dir, 320);
      if (hits.length) {
        const hit = hits[0];
        end = hit.point.clone();
        const obj = hit.object;
        const bot = obj.userData.bot;

        if (bot) {
          hitBot = true;
          const head = obj.userData.part === 'head';
          if (head) hitHead = true;
          let dmg = def.damage * (head ? def.headMult : 1);
          if (infinite) dmg *= 1.5;
          const killed = bot.takeDamage(dmg, true);
          if (killed && this.onKill) this.onKill(bot, head);
        } else if (obj.userData.hp !== undefined) {
          obj.userData.hp -= def.damage * (infinite ? 1.5 : 1);
          if (obj.userData.hp <= 0) this.destroyTarget(obj);
        }
      }

      if (fx) this.drawTrace(from, end);
    }

    if (hitBot) {
      this.audio.hit(hitHead);
      if (this.hud) this.hud.hitmarker(hitHead);
    }
  }

  getMeleeTargets() {
    const bots = this.getBotMeshes ? this.getBotMeshes() : [];
    const crates = this.targets.filter(t => t.parent);
    const walls = this.getWalls().filter(w => w.parent && !crates.includes(w));
    return bots.concat(crates, walls);
  }

  destroyTarget(target) {
    this.scene.remove(target);
    const i = this.targets.indexOf(target);
    if (i >= 0) this.targets.splice(i, 1);
    if (this.onTargetDestroyed) this.onTargetDestroyed(target);
  }

  reload() {
    if (this.reloading || this.player.overdrive) return;
    const def = this.def;
    const ammo = this.ammo[this.current];
    if (!ammo || ammo.mag >= def.mag || ammo.reserve <= 0) return;

    this.reloading = true;
    this.reloadTimer = def.reloadTime * (this.reloadMod || 1);
    this.audio.reload();
  }

  finishReload() {
    this.reloading = false;
    const def = this.def;
    const ammo = this.ammo[this.current];
    if (!ammo) return;
    const need = def.mag - ammo.mag;
    const take = Math.min(need, ammo.reserve);
    ammo.mag += take;
    ammo.reserve -= take;
  }

  switchWeapon() {
    if (this.reloading) return;
    const i = this.order.indexOf(this.current);
    const nextId = this.order[(i + 1) % this.order.length];
    this.current = nextId;
    this.switchTimer = nextId === 'kunai' ? 0.45 : 0.4;
    this.switchT = 0;
    this._switchFromPos.copy(this.gun.position);
    this._switchFromQuat.copy(this.gun.quaternion);
    this.cooldown = 0;
    this.recoil = 0;
    this.showModel();
    this.audio.switch();
  }

  drawTrace(from, to) {
    const geometry = new THREE.BufferGeometry().setFromPoints([from, to]);
    const material = new THREE.LineBasicMaterial({
      color: 0xffe08a,
      transparent: true,
      opacity: 1,
    });
    const mesh = new THREE.Line(geometry, material);
    this.scene.add(mesh);
    this.traces.push({ mesh, life: 0.08, maxLife: 0.08 });
  }
}
