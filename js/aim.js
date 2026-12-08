export class Aim {
  constructor(zoneEl) {
    this.yaw = 0;
    this.pitch = 0;
    this.sensitivity = 0.0045; // radianos por pixel de arrasto
    this.maxPitch = Math.PI / 2.4;
    this.activeTouch = null;
    this.lastX = 0;
    this.lastY = 0;

    // A zona de mira precisa receber toque, então ativamos pointer-events só nela
    zoneEl.style.pointerEvents = 'auto';

    zoneEl.addEventListener('touchstart', e => this.onStart(e), { passive: false });
    zoneEl.addEventListener('touchmove', e => this.onMove(e), { passive: false });
    zoneEl.addEventListener('touchend', e => this.onEnd(e));
    zoneEl.addEventListener('touchcancel', e => this.onEnd(e));

    // Mouse para testar no computador
    zoneEl.addEventListener('mousedown', e => this.onMouseDown(e));
    window.addEventListener('mousemove', e => this.onMouseMove(e));
    window.addEventListener('mouseup', () => (this.mouseDown = false));
  }

  onStart(e) {
    e.preventDefault();
    const t = e.changedTouches[0];
    this.activeTouch = t.identifier;
    this.lastX = t.clientX;
    this.lastY = t.clientY;
  }

  onMove(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier !== this.activeTouch) continue;
      this.applyDelta(t.clientX - this.lastX, t.clientY - this.lastY);
      this.lastX = t.clientX;
      this.lastY = t.clientY;
    }
  }

  onEnd(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === this.activeTouch) this.activeTouch = null;
    }
  }

  onMouseDown(e) {
    this.mouseDown = true;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  }

  onMouseMove(e) {
    if (!this.mouseDown) return;
    this.applyDelta(e.clientX - this.lastX, e.clientY - this.lastY);
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  }

  applyDelta(dx, dy) {
    this.yaw -= dx * this.sensitivity;
    this.pitch -= dy * this.sensitivity;
    this.pitch = Math.max(-this.maxPitch, Math.min(this.maxPitch, this.pitch));
  }
}
