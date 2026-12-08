export function buildMap(scene) {
  const colliders = [];   // caixas que bloqueiam o movimento
  const targets = [];     // alvos que podem ser atingidos

  // Materiais compartilhados para não criar um por objeto
  const floorMat = new THREE.MeshLambertMaterial({ color: 0x6b6b6b });
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x8a6a4a });
  const baseAMat = new THREE.MeshLambertMaterial({ color: 0x4a7ab8 });
  const baseBMat = new THREE.MeshLambertMaterial({ color: 0xb8554a });

  // Chão
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), floorMat);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // Helper: cria uma caixa com colisão
  function addBox(x, z, w, h, d, mat, isTarget = false) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, h / 2, z);
    scene.add(mesh);
    colliders.push(mesh);
    if (isTarget) {
      mesh.userData.hp = 100;
      targets.push(mesh);
    }
    return mesh;
  }

  // Base A (sul) e base B (norte), com paredes baixas em volta
  function buildBase(cx, cz, mat) {
    addBox(cx, cz, 16, 0.2, 16, mat);            // piso elevado marcando a base
    addBox(cx, cz - 8, 16, 3, 1, wallMat);       // muro frontal
    addBox(cx, cz + 8, 16, 3, 1, wallMat);       // muro traseiro
    addBox(cx - 8, cz, 1, 3, 16, wallMat);       // muro lateral esquerdo
    addBox(cx + 8, cz, 1, 3, 16, wallMat);       // muro lateral direito
  }

  buildBase(0, 45, baseAMat);
  buildBase(0, -45, baseBMat);

  // Três rotas: esquerda, central e direita
  // Esquerda
  addBox(-22, 0, 2, 3, 30, wallMat);
  addBox(-22, 26, 10, 2, 2, wallMat, true);
  // Direita
  addBox(22, 0, 2, 3, 30, wallMat);
  addBox(22, -26, 10, 2, 2, wallMat, true);

  // Área central com cobertura
  for (let i = 0; i < 8; i++) {
    const x = (Math.random() - 0.5) * 30;
    const z = (Math.random() - 0.5) * 30;
    addBox(x, z, 2, 2, 2, wallMat, true);
  }

  // Zona de spawn: retorna as posições para o player nascer
  const spawns = {
    A: { x: 0, z: 40 },
    B: { x: 0, z: -40 },
  };

  return { colliders, targets, spawns };
}
