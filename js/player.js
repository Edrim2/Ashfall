export class Player {
  constructor() {
    this.position = new THREE.Vector3(0, 0, 0); // position.y = altura dos pés
    this.velocity = new THREE.Vector3();
    this.maxSpeed = 6.2;
    this.accel = 62;
    this.decel = 95;      // desacelera mais rápido que acelera (counter-strafe)
    this.gravity = 28;
    this.jumpSpeed = 8;
    this.eyeHeight = 1.62;
    this.crouchEye = 0.98;
    this.radius = 0.4;
    this.onGround = true;
    this.crouching = false;

    this.maxHealth = 100;
    this.health = 100;
    this.alive = true;
    this.invulnerable = 0;
    this.sinceDamage = 99;

    this.walls = [];   // Box3: bloqueiam o corpo
    this.floors = [];  // Box3: dá para ficar em cima

    this.onDamage = null; // (amount, source)
    this.onDeath = null;
  }

  setColliders(meshes) {
    this.walls = [];
    this.floors = [];
    for (const m of meshes) {
      if (!m.parent) continue; // já foi removido da cena (caixa destruída)
      const b = new THREE.Box3().setFromObject(m);
      if (b.max.y > 0.05) this.floors.push(b);
      if (b.max.y > 0.5) this.walls.push(b);
    }
  }

  get eyeY() {
    return this.crouching ? this.crouchEye : this.eyeHeight;
  }

  toggleCrouch() {
    if (!this.alive) return;
    this.crouching = !this.crouching;
  }

  jump() {
    if (!this.alive || !this.onGround || this.crouching) return;
    this.velocity.y = this.jumpSpeed;
    this.onGround = false;
  }

  takeDamage(amount, source = 'bot') {
    if (!this.alive || this.invulnerable > 0 || amount <= 0) return;
    this.health = Math.max(0, this.health - amount);
    this.sinceDamage = 0;
    if (this.onDamage) this.onDamage(amount, source);
    if (this.health <= 0) {
      this.alive = false;
      if (this.onDeath) this.onDeath();
    }
  }

  respawn(spawn) {
    this.position.set(spawn.x, 0, spawn.z);
    this.velocity.set(0, 0, 0);
    this.health = this.maxHealth;
    this.alive = true;
    this.onGround = true;
    this.crouching = false;
    this.invulnerable = 2.5;
    this.sinceDamage = 99;
  }

  // move.x = direita/esquerda, move.y = frente/trás, yaw = direção da mira
  update(dt, move, yaw) {
    if (!this.alive) return;

    if (this.invulnerable > 0) this.invulnerable -= dt;

    // Regenera devagar depois de alguns segundos sem tomar dano (estilo BR)
    this.sinceDamage += dt;
    if (this.sinceDamage > 6 && this.health < this.maxHealth) {
      this.health = Math.min(this.maxHealth, this.health + 9 * dt);
    }

    // Converte o joystick para a direção que a câmera está olhando
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw); // frente
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);  // direita
    let dirX = rx * move.x + fx * move.y;
    let dirZ = rz * move.x + fz * move.y;
    const len = Math.hypot(dirX, dirZ);
    if (len > 1) { dirX /= len; dirZ /= len; }

    const speedCap = this.maxSpeed * (this.crouching ? 0.5 : 1);
    const targetX = dirX * speedCap;
    const targetZ = dirZ * speedCap;
    const moving = Math.hypot(move.x, move.y) > 0.05;
    const rate = (moving ? this.accel : this.decel) * dt;

    this.velocity.x += THREE.MathUtils.clamp(targetX - this.velocity.x, -rate, rate);
    this.velocity.z += THREE.MathUtils.clamp(targetZ - this.velocity.z, -rate, rate);

    // Move e resolve cada eixo separado: assim o personagem desliza na parede
    this.position.x += this.velocity.x * dt;
    this.resolveAxis('x');

    this.position.z += this.velocity.z * dt;
    this.resolveAxis('z');

    // Gravidade e chão (inclusive em cima de caixas)
    const prevY = this.position.y;
    this.velocity.y -= this.gravity * dt;
    this.position.y += this.velocity.y * dt;

    let ground = 0;
    if (this.velocity.y <= 0) {
      const R = this.radius;
      for (const b of this.floors) {
        if (this.position.x + R > b.min.x && this.position.x - R < b.max.x &&
            this.position.z + R > b.min.z && this.position.z - R < b.max.z &&
            prevY >= b.max.y - 0.02 && this.position.y <= b.max.y) {
          ground = Math.max(ground, b.max.y);
        }
      }
    }

    if (this.position.y <= ground) {
      this.position.y = ground;
      if (this.velocity.y < 0) this.velocity.y = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }
  }

  resolveAxis(axis) {
    const R = this.radius;
    const p = this.position;

    for (const box of this.walls) {
      // Acima do topo da caixa: passa por cima
      if (p.y >= box.max.y - 0.05) continue;

      const overlapX = p.x + R > box.min.x && p.x - R < box.max.x;
      const overlapZ = p.z + R > box.min.z && p.z - R < box.max.z;
      if (!overlapX || !overlapZ) continue;

      if (axis === 'x') {
        if (this.velocity.x > 0) p.x = box.min.x - R;
        else if (this.velocity.x < 0) p.x = box.max.x + R;
        else {
          const right = box.max.x + R - p.x;
          const left = p.x - (box.min.x - R);
          p.x += right < left ? right : -left;
        }
        this.velocity.x = 0;
      } else {
        if (this.velocity.z > 0) p.z = box.min.z - R;
        else if (this.velocity.z < 0) p.z = box.max.z + R;
        else {
          const front = box.max.z + R - p.z;
          const back = p.z - (box.min.z - R);
          p.z += front < back ? front : -back;
        }
        this.velocity.z = 0;
      }
    }
  }

  // Quanto a mira se abre: parado é preciso, andando e pulando perdem precisão.
  spread() {
    const speed = Math.hypot(this.velocity.x, this.velocity.z) / this.maxSpeed;
    let s = 0.004 + speed * 0.045;
    if (!this.onGround) s += 0.075;
    if (this.crouching) s *= 0.6;
    return s;
  }
}
