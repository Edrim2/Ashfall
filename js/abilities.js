import { audio as defaultAudio } from './audio.js';

const DASH_MAX = 2;
const DASH_RECHARGE = 5.5;
const SMOKE_MAX = 2;
const SMOKE_RECHARGE = 12;
const SMOKE_LIFE = 8;
const ULT_MAX = 100;
const ULT_GAIN = 25; // 4 abates carregam a ultimate
const ULT_TIME = 9;

// Poderes estilo Valorant: dash (Jett), cortina de fumaça (Omen) e ultimate.
export class Abilities {
  constructor({ scene, player, bots, colliders, audio = defaultAudio, hud }) {
    this.scene = scene;
    this.player = player;
    this.bots = bots;
    this.colliders = colliders || [];
    this.audio = audio;
    this.hud = hud;

    this.dashCharges = DASH_MAX;
    this.dashTimer = 0;
    this.smokeCharges = SMOKE_MAX;
    this.smokeTimer = 0;
    this.smokes = [];
    this.ultCharge = 0;
    this.ultTimer = 0;
    this.time = 0;

    this.raycaster = new THREE.Raycaster();
    this.tmpDir = new THREE.Vector3();
    this.tmpOrigin = new THREE.Vector3();

    this.buildAura();
  }

  get ultActive() { return this.ultTimer > 0; }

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

  // ---------- Dash ----------
  useDash(move, yaw) {
    if (!this.player.alive || this.dashCharges <= 0) return false;

    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    let dx = rx * move.x + fx * move.y;
    let dz = rz * move.x + fz * move.y;
    if (Math.hypot(dx, dz) < 0.15) {
      dx = fx;
      dz = fz;
    }
    if (!this.player.startDash(dx, dz)) return false;

    this.dashCharges--;
    if (this.dashTimer <= 0) this.dashTimer = DASH_RECHARGE;
    if (this.audio) this.audio.dash();
    return true;
  }

  // ---------- Fumaça ----------
  useSmoke(aimPitch, aimYaw) {
    if (!this.player.alive || this.smokeCharges <= 0) return false;

    const dir = this.tmpDir.set(0, 0, -1)
      .applyEuler(new THREE.Euler(aimPitch, aimYaw, 0, 'YXZ'));
    const origin = this.tmpOrigin.set(
      this.player.position.x,
      this.player.position.y + this.player.eyeY,
      this.player.position.z
    );

    // Onde a mira bate no chão? Se estiver mirando longe, joga a fumaça à frente.
    let dist = 9;
    if (dir.y < -0.08) {
      dist = THREE.MathUtils.clamp((origin.y - 0.15) / -dir.y, 3, 17);
    }

    // Não atravessa parede: para um pouco antes do primeiro obstáculo
    this.raycaster.set(origin, dir);
    this.raycaster.far = dist;
    const hit = this.raycaster.intersectObjects(this.colliders, false)[0];
    if (hit) dist = Math.max(2.2, hit.distance - 0.4);

    let px = origin.x + dir.x * dist;
    let pz = origin.z + dir.z * dist;
    px = THREE.MathUtils.clamp(px, -168, 168);
    pz = THREE.MathUtils.clamp(pz, -168, 168);

    this.spawnSmoke(px, pz);

    this.smokeCharges--;
    if (this.smokeTimer <= 0) this.smokeTimer = SMOKE_RECHARGE;
    if (this.audio) this.audio.smoke();
    return true;
  }

  spawnSmoke(x, z) {
    const group = new THREE.Group();
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const mat = new THREE.MeshLambertMaterial({
      color: 0xaec4cf,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const meshes = [];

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
      meshes.push(m);
    }

    group.position.set(x, 0.7, z);
    group.scale.setScalar(0.45);
    group.rotation.y = Math.random() * Math.PI;
    this.scene.add(group);
    group.updateMatrixWorld(true);

    this.smokes.push({ group, meshes, geo, mat, life: SMOKE_LIFE, maxLife: SMOKE_LIFE });
  }

  clearSmokes() {
    for (const s of this.smokes) {
      this.scene.remove(s.group);
      s.geo.dispose();
      s.mat.dispose();
    }
    this.smokes.length = 0;
  }

  // Lista de malhas que bloqueiam a visão dos bots (não bloqueiam o jogador)
  blockers() {
    const out = [];
    for (const s of this.smokes) {
      if (s.life > 0.2) out.push(...s.meshes);
    }
    return out;
  }

  // ---------- Ultimate ----------
  addKill() {
    if (this.ultTimer > 0 || this.ultCharge >= ULT_MAX) return;
    this.ultCharge = Math.min(ULT_MAX, this.ultCharge + ULT_GAIN);
    if (this.ultCharge >= ULT_MAX) {
      if (this.audio) this.audio.ultReady();
      if (this.hud) this.hud.banner('ULTIMATE PRONTA', 'OVERDRIVE · TOQUE NO BOTÃO ULT', 2200);
    }
  }

  useUlt() {
    if (!this.player.alive || this.ultTimer > 0 || this.ultCharge < ULT_MAX) return false;
    this.ultCharge = 0;
    this.ultTimer = ULT_TIME;
    this.player.overdrive = true;
    this.aura.visible = true;
    if (this.audio) this.audio.ult();
    if (this.hud) this.hud.banner('OVERDRIVE', 'MUNIÇÃO INFINITA · DANO EXTRA', 2400);
    return true;
  }

  cancelUlt() {
    if (this.ultTimer <= 0 && !this.player.overdrive) return;
    this.ultTimer = 0;
    this.player.overdrive = false;
    this.aura.visible = false;
    this.auraLight.intensity = 0;
  }

  // ---------- Ciclo ----------
  update(dt) {
    this.time += dt;

    if (this.dashCharges < DASH_MAX) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      if (this.dashTimer <= 0) {
        this.dashCharges++;
        this.dashTimer = this.dashCharges < DASH_MAX ? DASH_RECHARGE : 0;
      }
    }

    if (this.smokeCharges < SMOKE_MAX) {
      this.smokeTimer = Math.max(0, this.smokeTimer - dt);
      if (this.smokeTimer <= 0) {
        this.smokeCharges++;
        this.smokeTimer = this.smokeCharges < SMOKE_MAX ? SMOKE_RECHARGE : 0;
      }
    }

    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const s = this.smokes[i];
      s.life -= dt;
      const age = s.maxLife - s.life;
      const fadeIn = Math.min(1, age / 0.4);
      const fadeOut = Math.min(1, Math.max(0, s.life / 1.4));
      const alpha = 0.38 * Math.min(fadeIn, fadeOut);
      s.mat.opacity = alpha;
      s.group.scale.setScalar(0.55 + fadeIn * 0.45);
      s.group.rotation.y += dt * 0.22;

      if (s.life <= 0) {
        this.scene.remove(s.group);
        s.geo.dispose();
        s.mat.dispose();
        this.smokes.splice(i, 1);
      }
    }

    if (this.ultTimer > 0) {
      this.ultTimer = Math.max(0, this.ultTimer - dt);
      if (this.player.alive) {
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
      } else {
        this.aura.visible = false;
        this.auraLight.intensity = 0;
      }

      if (this.ultTimer <= 0) {
        this.player.overdrive = false;
        this.aura.visible = false;
        this.auraLight.intensity = 0;
        if (this.audio) this.audio.ultEnd();
        if (this.hud) this.hud.banner('OVERDRIVE ENCERRADO', '', 1400);
      }
    }
  }

  state() {
    return {
      dashCharges: this.dashCharges,
      dashMax: DASH_MAX,
      dashTimer: this.dashTimer,
      dashRecharge: DASH_RECHARGE,
      smokeCharges: this.smokeCharges,
      smokeMax: SMOKE_MAX,
      smokeTimer: this.smokeTimer,
      smokeRecharge: SMOKE_RECHARGE,
      ultCharge: this.ultCharge,
      ultActive: this.ultTimer > 0,
      ultTimer: this.ultTimer,
      ultDuration: ULT_TIME,
    };
  }

  reset() {
    this.dashCharges = DASH_MAX;
    this.dashTimer = 0;
    this.smokeCharges = SMOKE_MAX;
    this.smokeTimer = 0;
    this.ultCharge = 0;
    this.ultTimer = 0;
    this.player.overdrive = false;
    this.aura.visible = false;
    this.auraLight.intensity = 0;
    this.clearSmokes();
  }
}
