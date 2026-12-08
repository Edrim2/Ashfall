export class Player {
  constructor() {
    this.position = new THREE.Vector3(0, 0, 0); // position.y = altura dos pés
    this.velocity = new THREE.Vector3();
    this.baseSpeed = 6.9;
    this.maxSpeed = this.baseSpeed;
    this.accel = 82;       // resposta rápida, pegada Valorant
    this.decel = 118;      // counter-strafe: para quase na hora
    this.airControl = 24;
    this.gravity = 28;
    this.jumpSpeed = 8.3;
    this.eyeHeight = 1.62;
    this.crouchEye = 0.98;
    this.slideEye = 0.74;
    this.radius = 0.4;
    this.onGround = true;
    this.crouching = false;

    // Dash e slide deixam o movimento mais agressivo
    this.dashTime = 0;
    this.dashDir = new THREE.Vector2();
    this.slideTime = 0;
    this.slideCooldown = 0;
    this.slideDir = new THREE.Vector2();

    // Efeitos de câmera (usados no loop principal)
    this.landPunch = 0;
    this.bob = 0;
    this.bobAmp = 0;
    this.lean = 0;
    this.stepEvent = false;
    this.landEvent = false;
    this.overdrive = false;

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

  // Aplica os atributos do personagem escolhido no lobby.
  applyAgent(agent) {
    const mods = (agent && agent.mods) || {};
    this.baseSpeed = 6.9 * (mods.speed || 1);
    this.maxSpeed = this.baseSpeed;
    this.maxHealth = mods.health || 100;
    this.health = this.maxHealth;
    this.reloadMod = mods.reload || 1;
    this.slideCooldown = 0;
  }

  get eyeY() {
    if (this.slideTime > 0) return this.slideEye;
    return this.crouching ? this.crouchEye : this.eyeHeight;
  }

  get dashing() { return this.dashTime > 0; }
  get sliding() { return this.slideTime > 0; }
  get speed() { return Math.hypot(this.velocity.x, this.velocity.z); }
  get speedRatio() { return this.speed / this.maxSpeed; }

  toggleCrouch() {
    if (!this.alive) return 'none';
    // Agachado em movimento = escorregada curta (estilo Fire Fire)
    if (!this.crouching && this.onGround && this.speed > 3.5 &&
        this.slideCooldown <= 0 && this.startSlide()) {
      return 'slide';
    }
    this.crouching = !this.crouching;
    return this.crouching ? 'crouch' : 'stand';
  }

  jump() {
    if (!this.alive || !this.onGround || this.crouching || this.slideTime > 0) return false;
    this.velocity.y = this.jumpSpeed;
    this.onGround = false;
    return true;
  }

  // Impulso rápido na direção do movimento (ou da mira, se parado)
  startDash(dx, dz) {
    if (!this.alive || this.dashTime > 0) return false;
    const len = Math.hypot(dx, dz) || 1;
    this.dashDir.set(dx / len, dz / len);
    this.dashTime = 0.17;
    this.slideTime = 0;
    this.crouching = false;
    const sp = this.overdrive ? 26 : 23;
    this.velocity.x = this.dashDir.x * sp;
    this.velocity.z = this.dashDir.y * sp;
    if (this.onGround) this.velocity.y = Math.max(this.velocity.y, 0.6);
    return true;
  }

  startSlide() {
    const sp = this.speed;
    if (sp < 3.4 || !this.onGround || this.slideTime > 0 || this.slideCooldown > 0) return false;
    this.slideTime = 0.62;
    this.slideCooldown = 1.7;
    this.slideDir.set(this.velocity.x / sp, this.velocity.z / sp);
    const boost = Math.min(16, sp * 1.75);
    this.velocity.x = this.slideDir.x * boost;
    this.velocity.z = this.slideDir.y * boost;
    return true;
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
    this.dashTime = 0;
    this.slideTime = 0;
    this.slideCooldown = 0;
    this.landPunch = 0;
    this.bob = 0;
    this.bobAmp = 0;
    this.lean = 0;
    this.stepEvent = false;
    this.landEvent = false;
    this.overdrive = false;
  }

  // move.x = direita/esquerda, move.y = frente/trás, yaw = direção da mira
  update(dt, move, yaw) {
    if (!this.alive) return;

    if (this.invulnerable > 0) this.invulnerable -= dt;
    this.slideCooldown = Math.max(0, this.slideCooldown - dt);
    this.landPunch = Math.max(0, this.landPunch - dt * 2.2);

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

    const moving = Math.hypot(move.x, move.y) > 0.05;

    if (this.dashTime > 0) {
      // Durante o dash a direção está travada: é um arranque, não um sprint
      this.dashTime = Math.max(0, this.dashTime - dt);
      const sp = this.overdrive ? 26 : 23;
      this.velocity.x = this.dashDir.x * sp;
      this.velocity.z = this.dashDir.y * sp;
    } else if (this.slideTime > 0) {
      // Escorregada perde velocidade aos poucos e aceita uma leve direção
      this.slideTime = Math.max(0, this.slideTime - dt);
      const sp = this.speed;
      const next = Math.max(0, sp - 13 * dt);
      if (sp > 0.001) {
        this.velocity.x = (this.velocity.x / sp) * next;
        this.velocity.z = (this.velocity.z / sp) * next;
      }
      const steer = move.x * 7 * dt;
      this.velocity.x -= this.slideDir.y * steer;
      this.velocity.z += this.slideDir.x * steer;
    } else {
      const speedCap = this.maxSpeed * (this.crouching ? 0.5 : 1) * (this.overdrive ? 1.08 : 1);
      const targetX = dirX * speedCap;
      const targetZ = dirZ * speedCap;
      const accel = this.onGround ? this.accel : this.airControl;
      const rate = (moving ? accel : (this.onGround ? this.decel : 8)) * dt;

      this.velocity.x += THREE.MathUtils.clamp(targetX - this.velocity.x, -rate, rate);
      this.velocity.z += THREE.MathUtils.clamp(targetZ - this.velocity.z, -rate, rate);
    }

    // Move e resolve cada eixo separado: assim o personagem desliza na parede
    this.position.x += this.velocity.x * dt;
    this.resolveAxis('x');

    this.position.z += this.velocity.z * dt;
    this.resolveAxis('z');

    // Gravidade e chão (inclusive em cima de caixas)
    const wasGround = this.onGround;
    const prevY = this.position.y;
    const fallSpeed = this.velocity.y;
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
      if (!wasGround && fallSpeed < -5) {
        this.landPunch = Math.min(0.3, -fallSpeed * 0.022);
        this.landEvent = true;
      }
    } else {
      this.onGround = false;
    }

    // Balanço de caminhada e inclinação ao andar de lado
    if (this.onGround && this.speed > 0.8) {
      const before = this.bob;
      this.bob += dt * (5.5 + this.speed * 1.05);
      if (Math.floor(this.bob / Math.PI) !== Math.floor(before / Math.PI)) {
        this.stepEvent = true;
      }
    }
    // Durante dash/rolagem/agachamento o balanço deixa de existir (estado de animação).
    const bobSrc = (this.dashTime > 0 || this.slideTime > 0 || this.crouching) ? 0 : Math.min(1, this.speed / this.maxSpeed);
    this.bobAmp += (bobSrc - this.bobAmp) * Math.min(1, dt * 9);
    this.lean += (move.x - this.lean) * Math.min(1, dt * 10);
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
    let s = 0.004 + Math.min(1.4, this.speed / this.maxSpeed) * 0.032;
    if (!this.onGround) s += 0.07;
    if (this.crouching) s *= 0.55;
    if (this.slideTime > 0) s *= 0.9;
    if (this.overdrive) s *= 0.82;
    return s;
  }
}
