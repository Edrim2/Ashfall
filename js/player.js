export class Player {
  constructor() {
    this.position = new THREE.Vector3(0, 1.6, 0);
    this.velocity = new THREE.Vector3();
    this.maxSpeed = 6;
    this.accel = 60;   // quão rápido o personagem ganha velocidade
    this.decel = 90;   // desacelera mais rápido que acelera (counter-strafe)
    this.onGround = true;
    this.crouching = false;
  }

  update(dt, move) {
    const speedCap = this.maxSpeed * (this.crouching ? 0.5 : 1);
    const target = new THREE.Vector3(move.x, 0, move.y).multiplyScalar(speedCap);
    const moving = Math.abs(move.x) + Math.abs(move.y) > 0.05;
    const rate = (moving ? this.accel : this.decel) * dt;

    this.velocity.x += THREE.MathUtils.clamp(target.x - this.velocity.x, -rate, rate);
    this.velocity.z += THREE.MathUtils.clamp(target.z - this.velocity.z, -rate, rate);

    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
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
