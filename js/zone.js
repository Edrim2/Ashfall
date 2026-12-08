// Zona que fecha, no espírito de battle royale (Free Fire) com visual neon (Valorant)
const STEPS = [
  { type: 'wait', duration: 22 },
  { type: 'shrink', duration: 30, to: 62 },
  { type: 'wait', duration: 16 },
  { type: 'shrink', duration: 26, to: 30 },
  { type: 'hold' },
];

const START_RADIUS = 180;

export class Zone {
  constructor(scene) {
    this.scene = scene;

    this.wallMat = new THREE.MeshBasicMaterial({
      color: 0xff2d55,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.wall = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 40, 72, 1, true),
      this.wallMat
    );
    this.wall.position.y = 20;
    this.wall.renderOrder = 2;
    scene.add(this.wall);

    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0xff2d55,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.982, 1, 96), this.ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.07;
    this.ring.renderOrder = 2;
    scene.add(this.ring);

    this.reset();
  }

  reset() {
    this.radius = START_RADIUS;
    this.fromRadius = START_RADIUS;
    this.stepIndex = 0;
    this.stepTime = 0;
    this.elapsed = 0;
    this.warned = false;
    this.visible = false;
    this.wall.visible = false;
    this.ring.visible = false;
    this.applyScale();
  }

  get step() {
    return STEPS[this.stepIndex];
  }

  applyScale() {
    this.wall.scale.set(this.radius, 1, this.radius);
    this.ring.scale.set(this.radius, this.radius, 1);
  }

  nextStep() {
    if (this.stepIndex < STEPS.length - 1) {
      this.stepIndex++;
      this.stepTime = 0;
      const s = this.step;
      this.visible = true;
      this.wall.visible = true;
      this.ring.visible = true;
      if (s.type === 'shrink') this.fromRadius = this.radius;
      this.applyScale();
    }
  }

  update(dt, active) {
    if (!active) return;

    this.elapsed += dt;
    this.stepTime += dt;
    const s = this.step;

    if (s.type === 'wait') {
      if (this.stepTime >= s.duration) this.nextStep();
    } else if (s.type === 'shrink') {
      const k = Math.min(1, this.stepTime / s.duration);
      const eased = k * k * (3 - 2 * k);
      this.radius = this.fromRadius + (s.to - this.fromRadius) * eased;
      this.applyScale();
      if (k >= 1) this.nextStep();
    }

    // Pulso da parede
    this.wallMat.opacity = 0.12 + 0.05 * Math.sin(performance.now() * 0.004);
    this.ringMat.opacity = 0.45 + 0.15 * Math.sin(performance.now() * 0.006);
  }

  inside(pos) {
    return Math.hypot(pos.x, pos.z) <= this.radius;
  }

  // Texto do HUD
  status() {
    if (this.stepIndex === 0) {
      const left = Math.max(0, Math.ceil(this.step.duration - this.stepTime));
      return left <= 10 ? `ZONA FECHA EM ${left}s` : `ZONA ESTÁVEL · ${left}s`;
    }
    if (this.step.type === 'shrink') return `ZONA FECHANDO · ${Math.round(this.radius)}m`;
    if (this.step.type === 'wait') return 'ZONA ESTÁVEL';
    return `ZONA FINAL · ${Math.round(this.radius)}m`;
  }

  warning() {
    if (!this.visible) return this.stepIndex === 0 && this.stepTime > this.step.duration - 10;
    return this.step.type === 'shrink';
  }
}
