export class Player {
  constructor() {
    this.position = new THREE.Vector3(0, 0, 0); // position.y = altura dos pés
    this.velocity = new THREE.Vector3();
    this.maxSpeed = 6;
    this.accel = 60;
    this.decel = 90;      // desacelera mais rápido que acelera (counter-strafe)
    this.gravity = 28;
    this.jumpSpeed = 8;
    this.eyeHeight = 1.6;
    this.radius = 0.4;
    this.onGround = true;
    this.crouching = false;
    this.boxes = [];
  }

  setColliders(meshes) {
    // Só paredes e caixas: superfícies baixas (piso das bases) são ignoradas
    this.boxes = meshes
      .map(m => new THREE.Box3().setFromObject(m))
      .filter(b => b.max.y > 0.5);
  }

  jump() {
    if (!this.onGround || this.crouching) return;
    this.velocity.y = this.jumpSpeed;
    this.onGround = false;
  }

  // move.x = direita/esquerda, move.y = frente/trás, yaw = direção da mira
  update(dt, move, yaw) {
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

    // Gravidade e chão
    this.velocity.y -= this.gravity * dt;
    this.position.y += this.velocity.y * dt;
    if (this.position.y <= 0) {
      this.position.y = 0;
      if (this.velocity.y < 0) this.velocity.y = 0;
      this.onGround = true;
    }
  }

  resolveAxis(axis) {
    const R = this.radius;
    const p = this.position;

    for (const box of this.boxes) {
      // Acima do topo da caixa: passa por cima
      if (p.y >= box.max.y - 0.05) continue;

      const overlapX = p.x + R > box.min.x && p.x - R < box.max.x;
      const overlapZ = p.z + R > box.min.z && p.z - R < box.max.z;
      if (!overlapX || !overlapZ) continue;

      if (axis === 'x') {
        if (this.velocity.x > 0) p.x = box.min.x - R;
        else if (this.velocity.x < 0) p.x = box.max.x + R;
        this.velocity.x = 0;
      } else {
        if (this.velocity.z > 0) p.z = box.min.z - R;
        else if (this.velocity.z < 0) p.z = box.max.z + R;
        this.velocity.z = 0;
      }
    }
  }

  // Quanto a mira se abre: parado é preciso, andando e pulando perdem precisão.
  spread() {
    const speed = Math.hypot(this.velocity.x, this.velocity.z) / this.maxSpeed;
    let s = 0.005 + speed * 0.05;
    if (!this.onGround) s += 0.08;
    if (this.crouching) s *= 0.6;
    return s;
  }
}
