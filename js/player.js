export class Player {
  constructor() {
    this.position = new THREE.Vector3(0, 0, 0); // position.y = altura dos pés
    this.velocity = new THREE.Vector3();
    this.maxSpeed = 6;
    this.accel = 60;      // quão rápido ganha velocidade
    this.decel = 90;      // desacelera mais rápido que acelera (counter-strafe)
    this.gravity = 28;    // puxa o personagem para baixo
    this.jumpSpeed = 8;   // impulso inicial do pulo
    this.eyeHeight = 1.6;
    this.radius = 0.4;    // raio de colisão do personagem
    this.onGround = true;
    this.crouching = false;
    this.boxes = [];      // caixas sólidas do mapa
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

  update(dt, move) {
    // Movimento horizontal com aceleração e desaceleração
    const speedCap = this.maxSpeed * (this.crouching ? 0.5 : 1);
    const target = new THREE.Vector3(move.x, 0, move.y).multiplyScalar(speedCap);
    const moving = Math.abs(move.x) + Math.abs(move.y) > 0.05;
    const rate = (moving ? this.accel : this.decel) * dt;

    this.velocity.x += THREE.MathUtils.clamp(target.x - this.velocity.x, -rate, rate);
    this.velocity.z += THREE.MathUtils.clamp(target.z - this.velocity.z, -rate, rate);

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
      // Se o personagem está acima do topo da caixa, ele passa por cima
      if (p.y >= box.max.y - 0.05) continue;

      // Testa sobreposição com o retângulo do personagem no plano XZ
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
