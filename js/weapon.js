export class Weapon {
  constructor(scene, camera, player, targets) {
    this.scene = scene;
    this.camera = camera;
    this.player = player;
    this.targets = targets;      // lista de meshes que podem ser atingidos
    this.raycaster = new THREE.Raycaster();
    this.fireRate = 0.12;         // segundos entre tiros
    this.cooldown = 0;
    this.damage = 25;
    this.traces = [];
  }

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);

    // Remove rastros antigos
    for (let i = this.traces.length - 1; i >= 0; i--) {
      const t = this.traces[i];
      t.life -= dt;
      t.mesh.material.opacity = Math.max(0, t.life / t.maxLife);
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        t.mesh.geometry.dispose();
        t.mesh.material.dispose();
        this.traces.splice(i, 1);
      }
    }
  }

  tryFire(aimPitch, aimYaw) {
    if (this.cooldown > 0) return;
    this.cooldown = this.fireRate;

    // Dispersão: quanto maior o spread(), mais a bala se afasta do centro
    const spread = this.player.spread();
    const dir = new THREE.Vector3(0, 0, -1)
      .applyEuler(new THREE.Euler(aimPitch, aimYaw, 0, 'YXZ'));
    dir.x += (Math.random() - 0.5) * spread;
    dir.y += (Math.random() - 0.5) * spread;
    dir.normalize();

    const origin = this.camera.position.clone();
    this.raycaster.set(origin, dir);
    this.raycaster.far = 300;

    const hits = this.raycaster.intersectObjects(this.targets, false);
    const end = hits.length
      ? hits[0].point
      : origin.clone().add(dir.clone().multiplyScalar(300));

    this.drawTrace(origin, end);

    if (hits.length && hits[0].object.userData.hp !== undefined) {
      const target = hits[0].object;
      target.userData.hp -= this.damage;
      if (target.userData.hp <= 0) this.scene.remove(target);
    }
  }

  drawTrace(from, to) {
    const geometry = new THREE.BufferGeometry().setFromPoints([from, to]);
    const material = new THREE.LineBasicMaterial({
      color: 0xffe08a,
      transparent: true,
      opacity: 1,
    });
    const mesh = new THREE.Line(geometry, material);
    this.scene.add(mesh);
    this.traces.push({ mesh, life: 0.08, maxLife: 0.08 });
  }
}
