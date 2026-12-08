import { audio } from './audio.js';

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpC = new THREE.Vector3();
const ray = new THREE.Raycaster();

export class Bot {
  constructor(scene, name) {
    this.scene = scene;
    this.name = name;

    this.position = new THREE.Vector3();
    this.radius = 0.45;
    this.maxHealth = 100;
    this.health = 100;
    this.alive = false;
    this.respawnTimer = 0;
    this.shootTimer = 1;
    this.strafeDir = Math.random() < 0.5 ? -1 : 1;
    this.strafeTimer = 1 + Math.random() * 2;
    this.avoidDir = this.strafeDir;
    this.avoidTimer = 0;
    this.flash = 0;
    this.blindTimer = 0;
    this.muzzleTimer = 0;
    this.tracers = [];
    this.hitMeshes = [];
    this.onDeath = null;
    this.bobPhase = Math.random() * 10;

    this.build();
  }

  build() {
    const g = new THREE.Group();

    const armor = new THREE.MeshLambertMaterial({ color: 0x343a44 });
    const cloth = new THREE.MeshLambertMaterial({ color: 0x1b1e24 });
    const accent = new THREE.MeshLambertMaterial({ color: 0xff2d55, emissive: 0x550011 });
    const visorMat = new THREE.MeshBasicMaterial({ color: 0xff5b6e });
    this.flashMats = [armor, cloth];

    const addHit = (geo, mat, x, y, z, part) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.userData.bot = this;
      m.userData.part = part;
      g.add(m);
      this.hitMeshes.push(m);
      return m;
    };

    addHit(new THREE.BoxGeometry(0.62, 0.72, 0.38), armor, 0, 1.16, 0, 'body');
    addHit(new THREE.BoxGeometry(0.5, 0.26, 0.34), cloth, 0, 0.74, 0, 'body');
    addHit(new THREE.BoxGeometry(0.2, 0.62, 0.24), cloth, -0.16, 0.31, 0, 'legs');
    addHit(new THREE.BoxGeometry(0.2, 0.62, 0.24), cloth, 0.16, 0.31, 0, 'legs');
    addHit(new THREE.BoxGeometry(0.16, 0.56, 0.2), armor, -0.39, 1.18, 0.02, 'body');
    addHit(new THREE.BoxGeometry(0.16, 0.56, 0.2), armor, 0.39, 1.18, 0.02, 'body');
    addHit(new THREE.BoxGeometry(0.34, 0.34, 0.34), armor, 0, 1.74, 0, 'head');
    addHit(new THREE.BoxGeometry(0.28, 0.1, 0.03), visorMat, 0, 1.76, 0.18, 'head');

    // Ombreiras vermelhas (decoração, não contam como acerto)
    for (const x of [-0.42, 0.42]) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.26), accent);
      pad.position.set(x, 1.48, 0.04);
      g.add(pad);
    }

    // Arma
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.48), new THREE.MeshLambertMaterial({ color: 0x111318 }));
    gun.position.set(0.3, 1.2, 0.34);
    g.add(gun);

    this.muzzle = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd07a })
    );
    this.muzzle.position.set(0.3, 1.22, 0.62);
    this.muzzle.visible = false;
    g.add(this.muzzle);

    // Marcador flutuante estilo time inimigo
    this.marker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshBasicMaterial({ color: 0xff2d55 })
    );
    this.marker.position.set(0, 2.3, 0);
    g.add(this.marker);

    g.visible = false;
    this.scene.add(g);
    this.group = g;
  }

  setFlash(on) {
    for (const m of this.flashMats) m.emissive.setHex(on ? 0x991122 : 0x000000);
  }

  spawn(pos) {
    this.position.set(pos.x, 0, pos.z);
    this.group.position.copy(this.position);
    this.group.rotation.set(0, 0, 0);
    this.group.visible = true;
    this.health = this.maxHealth;
    this.alive = true;
    this.flash = 0;
    this.blindTimer = 0;
    this.setFlash(false);
    this.shootTimer = 0.8 + Math.random() * 1.2;
    this.strafeTimer = 1 + Math.random() * 2;
    this.shootTimer = Math.max(this.shootTimer, 1.2); // respiro ao nascer
    this.clearEffects();
  }

  takeDamage(amount, byPlayer = false, showFlash = true) {
    if (!this.alive || amount <= 0) return false;
    this.health -= amount;
    if (showFlash) this.flash = 0.12;
    if (this.health <= 0) {
      this.die(byPlayer);
      return true;
    }
    return false;
  }

  die(byPlayer) {
    this.alive = false;
    this.health = 0;
    this.group.visible = false;
    this.respawnTimer = 6;
    this.clearEffects();
    if (this.onDeath) this.onDeath(this, byPlayer);
  }

  update(dt, ctx) {
    this.updateEffects(dt);

    if (this.flash > 0) {
      this.flash -= dt;
      this.setFlash(true);
      if (this.flash <= 0) this.setFlash(false);
    }
    if (this.blindTimer > 0) this.blindTimer = Math.max(0, this.blindTimer - dt);

    this.marker.rotation.y += dt * 2.4;

    if (!this.alive) return;

    const { player, walls, zone, active, blockers } = ctx;

    // Zona mata devagar quem fica fora
    if (active && zone && !zone.inside(this.position)) {
      this.takeDamage(8 * dt, false, false);
      if (!this.alive) return;
    }

    if (!active || !player.alive) return;

    const dx = player.position.x - this.position.x;
    const dz = player.position.z - this.position.z;
    const dist = Math.max(0.001, Math.hypot(dx, dz));

    tmpA.set(this.position.x, 1.62, this.position.z);
    tmpB.set(player.position.x, player.position.y + (player.crouching ? 0.85 : 1.35), player.position.z);
    const losWalls = blockers && blockers.length ? walls.concat(blockers) : walls;
    const los = this.hasLOS(tmpA, tmpB, losWalls);

    this.group.rotation.y = Math.atan2(dx, dz);

    // ---------- Movimento ----------
    let mx = 0, mz = 0;
    const preferred = 12;
    if (!los || dist > preferred + 7) {
      mx = dx / dist;
      mz = dz / dist;
    } else if (dist < 5) {
      mx = -dx / dist;
      mz = -dz / dist;
    } else {
      this.strafeTimer -= dt;
      if (this.strafeTimer <= 0) {
        this.strafeDir *= -1;
        this.strafeTimer = 1.2 + Math.random() * 2;
      }
      mx = (-dz / dist) * this.strafeDir;
      mz = (dx / dist) * this.strafeDir;
    }

    if (mx !== 0 || mz !== 0) {
      // Parede na frente? Escolhe um lado e desliza por ~1.5s antes de tentar de novo
      if (this.blocked(mx, mz, walls)) {
        if (this.avoidTimer <= 0) {
          this.avoidDir = Math.random() < 0.5 ? -1 : 1;
          this.avoidTimer = 1.5;
        }
        const angle = Math.atan2(mx, mz) + this.avoidDir * (Math.PI / 2);
        mx = Math.sin(angle);
        mz = Math.cos(angle);
      }
      this.avoidTimer = Math.max(0, this.avoidTimer - dt);

      const speed = los ? 2.8 : 4.4;
      this.position.x += mx * speed * dt;
      this.resolve('x', ctx.boxes);
      this.position.z += mz * speed * dt;
      this.resolve('z', ctx.boxes);
      this.group.position.copy(this.position);
    }

    // Animação de caminhada: balanço suave no marcador do robô.
    const movingNow = mx !== 0 || mz !== 0;
    if (movingNow) {
      this.bobPhase += dt * 7;
      this.marker.position.y = 2.3 + Math.sin(this.bobPhase) * 0.035;
    } else {
      this.marker.position.y = 2.3;
    }

    // ---------- Tiro ----------
    this.shootTimer -= dt;
    if (los && dist < 48 && this.shootTimer <= 0 && this.blindTimer <= 0) {
      this.shootTimer = 0.85 + Math.random() * 0.7;
      this.fire(player, dist);
    }
  }

  hasLOS(from, to, walls) {
    tmpC.copy(to).sub(from);
    const len = tmpC.length();
    if (len < 0.01) return true;
    tmpC.normalize();
    ray.set(from, tmpC);
    ray.far = Math.max(0, len - 0.6);
    return ray.intersectObjects(walls, false).length === 0;
  }

  blocked(mx, mz, walls) {
    tmpA.set(this.position.x, 0.9, this.position.z);
    tmpC.set(mx, 0, mz).normalize();
    ray.set(tmpA, tmpC);
    ray.far = 1.9;
    return ray.intersectObjects(walls, false).length > 0;
  }

  resolve(axis, boxes) {
    if (!boxes) return;
    const R = this.radius;
    const p = this.position;

    for (const box of boxes) {
      if (p.y >= box.max.y - 0.05) continue;
      const overlapX = p.x + R > box.min.x && p.x - R < box.max.x;
      const overlapZ = p.z + R > box.min.z && p.z - R < box.max.z;
      if (!overlapX || !overlapZ) continue;

      if (axis === 'x') {
        p.x += (p.x < (box.min.x + box.max.x) / 2)
          ? box.min.x - R - p.x
          : box.max.x + R - p.x;
      } else {
        p.z += (p.z < (box.min.z + box.max.z) / 2)
          ? box.min.z - R - p.z
          : box.max.z + R - p.z;
      }
    }
  }

  fire(player, dist) {
    const from = this.muzzle.getWorldPosition(new THREE.Vector3());
    const end = new THREE.Vector3(
      player.position.x,
      player.position.y + (player.crouching ? 0.8 : 1.15),
      player.position.z
    );

    // Chance de acerto cai com distância e se o jogador está se mexendo
    let acc = THREE.MathUtils.clamp(0.95 - dist / 70, 0.2, 0.62);
    if (Math.hypot(player.velocity.x, player.velocity.z) > 3) acc *= 0.78;
    if (player.crouching) acc *= 1.12;

    if (Math.random() < acc) {
      player.takeDamage(5 + Math.random() * 4, 'bot');
    } else {
      end.x += (Math.random() - 0.5) * 2.4;
      end.y += (Math.random() - 0.5) * 1.4;
      end.z += (Math.random() - 0.5) * 2.4;
    }

    this.addTracer(from, end);
    this.muzzle.visible = true;
    this.muzzleTimer = 0.06;
    audio.enemyShot(dist);
  }

  addTracer(from, to) {
    const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
    const mat = new THREE.LineBasicMaterial({
      color: 0xff7a86,
      transparent: true,
      opacity: 0.9,
    });
    const mesh = new THREE.Line(geo, mat);
    this.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.09, maxLife: 0.09 });
  }

  updateEffects(dt) {
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) this.muzzle.visible = false;
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      t.mesh.material.opacity = Math.max(0, t.life / t.maxLife) * 0.9;
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        t.mesh.geometry.dispose();
        t.mesh.material.dispose();
        this.tracers.splice(i, 1);
      }
    }
  }

  clearEffects() {
    this.muzzle.visible = false;
    for (const t of this.tracers) {
      this.scene.remove(t.mesh);
      t.mesh.geometry.dispose();
      t.mesh.material.dispose();
    }
    this.tracers.length = 0;
  }
}
