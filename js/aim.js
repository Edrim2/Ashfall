export class Aim {
  constructor(zoneEl) {
    this.yaw = 0;
    this.pitch = 0;
    this.sensitivity = 0.0045; // radianos por pixel de arrasto
    this.maxPitch = Math.PI / 2.4;

    this.activeId = null; // identificador do dedo que está mirando
    this.lastX = 0;
    this.lastY = 0;

    zoneEl.style.pointerEvents = 'auto';

    zoneEl.addEventListener('touchstart', e => this.onTouchStart(e), { passive: false });
    zoneEl.addEventListener('touchmove', e => this.onTouchMove(e), { passive: false });
    zoneEl.addEventListener('touchend', e => this.onTouchEnd(e));
    zoneEl.addEventListener('touchcancel', e => this.onTouchEnd(e));

    // Mouse para testar no computador
    this.mouseDown = false;
    zoneEl.addEventListener('mousedown', e => {
      this.mouseDown = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });
    window.addEventListener('mousemove', e => {
      if (!this.mouseDown) return;
      this.applyDelta(e.clientX - this.lastX, e.clientY - this.lastY);
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });
    window.addEventListener('mouseup', () => (this.mouseDown = false));
  }

  onTouchStart(e) {
    e.preventDefault();
    // Só assume a mira se ninguém estiver mirando ainda.
    // Um segundo dedo na zona não rouba o controle do primeiro.
    if (this.activeId !== null) return;
    const t = e.changedTouches[0];
    this.activeId = t.identifier;
    this.lastX = t.clientX;
    this.lastY = t.clientY;
  }

  onTouchMove(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier !== this.activeId) continue;
      this.applyDelta(t.clientX - this.lastX, t.clientY - this.lastY);
      this.lastX = t.clientX;
      this.lastY = t.clientY;
    }
  }

  onTouchEnd(e) {
    for (const t of e.changedTouches) {
      if (t.identifier !== this.activeId) continue;
      this.activeId = null;
      // Se ainda tiver outro dedo encostado na zona, ele assume a mira sem salto
      const other = [...e.touches].find(
        touch => touch.identifier !== t.identifier
      );
      if (other) {
        this.activeId = other.identifier;
        this.lastX = other.clientX;
        this.lastY = other.clientY;
      }
    }
  }

  applyDelta(dx, dy) {
    this.yaw -= dx * this.sensitivity;
    this.pitch -= dy * this.sensitivity;
    this.pitch = Math.max(-this.maxPitch, Math.min(this.maxPitch, this.pitch));
  }
}
