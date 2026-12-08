export class Weapon {
  constructor(scene, camera, player, targets, audio) {
    this.scene = scene;
    this.camera = camera;
    this.player = player;
    this.targets = targets;
    this.audio = audio;
    this.raycaster = new THREE.Raycaster();
    this.fireRate = 0.11;
    this.cooldown = 0;
    this.damage = 25;
    this.traces = [];
    this.recoil = 0;
    this.flashTimer = 0;
    this.onKill = null; // main.js usa para atualizar as colisões

    // Modelo da arma: caixas simples, presas na câmera
    const metal = new THREE.MeshLambertMaterial({ color: 0x3a3f45 });
    const dark = new THREE.MeshLambertMaterial({ color: 0x1f2328 });
    const accent = new THREE.MeshLambertMaterial({ color: 0xc86b2b });
    const gun = new THREE.Group();

    const part = (geo, mat, x, y, z, rotX = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.x = rotX;
      gun.add(m);
      return m;
    };

    part(new THREE.BoxGeometry(0.09, 0.11, 0.42), metal, 0, 0, -0.1);      // corpo
    part(new THREE.BoxGeometry(0.05, 0.05, 0.3), dark, 0, 0.02, -0.4);     // cano
    part(new THREE.BoxGeometry(0.02, 0.04, 0.02), accent, 0, 0.08, -0.2);  // mira
    part(new THREE.BoxGeometry(0.06, 0.16, 0.07), dark, 0, -0.13, 0.06, -0.25); // pegada
    part(new THREE.BoxGeometry(0.08, 0.1, 0.22), dark, 0, -0.01, 0.3);    // coronha
    part(new THREE.BoxGeometry(0.02, 0.02, 0.08), accent, 0, 0.03, -0.12); // detalhe laranja

    this.muzzle = new THREE.Object3D();
    this.muzzle.position.set(0, 0.02, -0.56);
    gun.add(this.muzzle);

    this.flash = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffcc66 })
    );
    this.flash.position.copy(this.muzzle.position);
    this.flash.visible = false;
    gun.add(this.flash);

    this.gunBase = new THREE.Vector3(0.26, -0.24, -0.5);
    gun.position.copy(this.gunBase);
    camera.add(gun);
    this.gun = gun;
  }

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);

    // Recuo: a arma sobe e volta para a posição normal
    this.recoil = Math.max(0, this.recoil - dt * 9);
    this.gun.position.set(
      this.gunBase.x,
      this.gunBase.y + this.recoil * 0.02,
      this.gunBase.z + this.recoil * 0.07
    );
    this.gun.rotation.x = this.recoil * 0.12;

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) this.flash.visible = false;
    }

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

    this.recoil = 1;
    this.flash.visible = true;
    this.flashTimer = 0.05;
    this.audio.shot();

    // Dispersão vinda do estado do jogador (parado, andando, no ar)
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
      ? hits[0].point.clone()
      : origin.clone().addScaledVector(dir, 300);

    // O rastro sai da ponta do cano
    const from = this.muzzle.getWorldPosition(new THREE.Vector3());
    this.drawTrace(from, end);

    if (hits.length) {
      const target = hits[0].object;
      target.userData.hp -= this.damage;
      this.audio.hit();
      if (target.userData.hp <= 0) {
        this.scene.remove(target);
        const i = this.targets.indexOf(target);
        if (i >= 0) this.targets.splice(i, 1);
        if (this.onKill) this.onKill();
      }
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
