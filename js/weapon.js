import { WEAPONS, SKINS } from './loadout.js';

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
    this.traces = [];
    this.recoil = 0;
    this.flashTimer = 0;

    this.resetAmmo();
    this.buildModel();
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
    this.applyVisual();
  }

  resetAmmo() {
    this.ammo = {};
    for (const id of this.order) {
      const def = WEAPONS[id];
      if (def) this.ammo[id] = { mag: def.mag, reserve: def.reserve };
    }
  }

  buildModel() {
    const metal = new THREE.MeshLambertMaterial({ color: 0x3a3f45 });
    const dark = new THREE.MeshLambertMaterial({ color: 0x1f2328 });
    const accent = new THREE.MeshLambertMaterial({ color: this.skin.color, emissive: 0x120800 });
    this.accentMat = accent;
    const gun = new THREE.Group();

    const part = (geo, mat, x, y, z, rotX = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.x = rotX;
      gun.add(m);
      return m;
    };

    part(new THREE.BoxGeometry(0.09, 0.11, 0.42), metal, 0, 0, -0.1);      // corpo
    part(new THREE.BoxGeometry(0.05, 0.05, 0.3), dark, 0, 0.02, -0.4);     // cano
    part(new THREE.BoxGeometry(0.02, 0.04, 0.02), accent, 0, 0.08, -0.2);  // mira
    part(new THREE.BoxGeometry(0.06, 0.16, 0.07), dark, 0, -0.13, 0.06, -0.25); // pegada
    part(new THREE.BoxGeometry(0.08, 0.1, 0.22), dark, 0, -0.01, 0.3);    // coronha
    part(new THREE.BoxGeometry(0.02, 0.02, 0.08), accent, 0, 0.03, -0.12); // detalhe colorido

    this.muzzle = new THREE.Object3D();
    this.muzzle.position.set(0, 0.02, -0.56);
    gun.add(this.muzzle);

    this.flash = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 8, 8),
      new THREE.MeshBasicMaterial({ color: this.def.flash })
    );
    this.flash.position.copy(this.muzzle.position);
    this.flash.visible = false;
    gun.add(this.flash);

    this.gunBase = new THREE.Vector3(0.26, -0.24, -0.5);
    gun.position.copy(this.gunBase);
    this.camera.add(gun);
    this.gun = gun;
    this.applyVisual();
  }

  applyVisual() {
    if (!this.gun) return;
    const def = this.def;
    this.gun.scale.setScalar(def.scale || 1);
    this.flash.material.color.setHex(def.flash);
    this.accentMat.color.setHex(this.skin.color);
    this.accentMat.emissive.setHex(0x120800);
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
    this.flash.visible = false;
    this.applyVisual();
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

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) this.finishReload();
    }

    // Recuo: a arma sobe e volta para a posição normal
    this.recoil = Math.max(0, this.recoil - dt * 9);
    const scale = this.def.scale || 1;
    this.gun.position.set(
      this.gunBase.x,
      this.gunBase.y + this.recoil * 0.02,
      this.gunBase.z + this.recoil * 0.07
    );
    this.gun.rotation.x = this.recoil * 0.12;
    this.gun.scale.setScalar(scale);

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
    const ammo = this.ammo[this.current];
    const infinite = !!this.player.overdrive;

    if (!ammo || (ammo.mag <= 0 && !infinite)) {
      this.cooldown = 0.3;
      this.audio.empty();
      this.reload();
      return;
    }

    this.cooldown = infinite ? def.rate * 0.65 : def.rate;
    if (!infinite) ammo.mag--;

    this.recoil = Math.min(4, this.recoil + def.visual);
    this.flash.visible = true;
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

      this.drawTrace(from, end);
    }

    if (hitBot) {
      this.audio.hit(hitHead);
      if (this.hud) this.hud.hitmarker(hitHead);
    }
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
    this.current = this.order[(i + 1) % this.order.length];
    this.switchTimer = 0.4;
    this.cooldown = 0;
    this.recoil = 0;
    this.applyVisual();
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
