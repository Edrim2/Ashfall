export class Aim {
  constructor() {
    this.yaw = 0;
    this.pitch = 0;
    this.sensitivity = 0.0045; // radianos por pixel
    this.maxPitch = Math.PI / 2.4;
  }

  // Consome o arrasto acumulado pelo roteador de toques
  update(input) {
    this.applyDelta(input.aimDX, input.aimDY);
    input.aimDX = 0;
    input.aimDY = 0;
  }

  applyDelta(dx, dy) {
    this.yaw -= dx * this.sensitivity;
    this.pitch -= dy * this.sensitivity;
    this.pitch = Math.max(-this.maxPitch, Math.min(this.maxPitch, this.pitch));
  }
}
