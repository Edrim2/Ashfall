export class Aim {
  constructor() {
    this.yaw = 0;
    this.pitch = 0;
    this.recoil = 0;
    this.sensitivity = 0.0045; // radianos por pixel
    this.maxPitch = Math.PI / 2.4;
  }

  // Consome o arrasto acumulado pelo roteador de toques
  update(input, dt = 0.016) {
    this.applyDelta(input.aimDX, input.aimDY);
    input.aimDX = 0;
    input.aimDY = 0;

    // O recuo volta sozinho para o centro
    this.recoil *= Math.exp(-dt * 5);
    if (this.recoil < 0.0005) this.recoil = 0;
  }

  applyDelta(dx, dy) {
    this.yaw -= dx * this.sensitivity;
    this.pitch -= dy * this.sensitivity;
    this.pitch = Math.max(-this.maxPitch, Math.min(this.maxPitch, this.pitch));
  }

  applyRecoil(kick, yawKick) {
    this.recoil = Math.min(0.18, this.recoil + kick);
    this.yaw += yawKick;
  }

  // O que a câmera e o tiro enxergam: mira + recuo temporário
  get viewPitch() {
    return Math.max(-this.maxPitch, Math.min(this.maxPitch, this.pitch + this.recoil));
  }
}
