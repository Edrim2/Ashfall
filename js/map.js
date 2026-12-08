export function buildMap(scene) {
  const colliders = [];
  const targets = [];

  const floorMat = new THREE.MeshLambertMaterial({ color: 0x6b6b6b });
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x8a6a4a });
  const coverMat = new THREE.MeshLambertMaterial({ color: 0x7a5a3a });
  const baseAMat = new THREE.MeshLambertMaterial({ color: 0x4a7ab8 });
  const baseBMat = new THREE.MeshLambertMaterial({ color: 0xb8554a });

  // Chão
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), floorMat);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // Caixa com colisão. y do centro = metade da altura, então ela fica apoiada no chão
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

  // Base com muros e uma entrada de 6 de largura voltada para o centro
  // dir = -1 para a base sul (entrada em direção ao centro negativo de z)
  function buildBase(cx, cz, mat, dir) {
    addBox(cx, cz, 16, 0.2, 16, mat);             // piso marcando a base
    const frontZ = cz + dir * 8;                  // muro da frente, virado para o centro
    const backZ = cz - dir * 8;                   // muro de trás
    addBox(cx - 5.5, frontZ, 5, 3, 1, wallMat);   // frente, lado esquerdo
    addBox(cx + 5.5, frontZ, 5, 3, 1, wallMat);   // frente, lado direito (deixa a entrada no meio)
    addBox(cx, backZ, 16, 3, 1, wallMat);         // trás
    addBox(cx - 8, cz, 1, 3, 16, wallMat);        // lateral esquerda
    addBox(cx + 8, cz, 1, 3, 16, wallMat);        // lateral direita
  }

  buildBase(0, 45, baseAMat, -1);
  buildBase(0, -45, baseBMat, 1);

  // Rotas laterais: muros longos com espaço nas pontas
  addBox(-22, 0, 2, 3, 30, wallMat);
  addBox(22, 0, 2, 3, 30, wallMat);
  addBox(-22, 26, 10, 2, 2, wallMat);
  addBox(22, -26, 10, 2, 2, wallMat);

  // Cobertura da área central (posições fixas, para o layout ser sempre o mesmo)
  const cover = [
    [-8, -6], [8, 6], [-4, 12], [5, -14],
    [0, 0], [-12, -20], [12, -22], [-14, 18], [14, 16],
  ];
  for (const [x, z] of cover) {
    addBox(x, z, 2, 2, 2, coverMat, true);
  }

  // Spawns no centro de cada base
  const spawns = {
    A: { x: 0, z: 45 },
    B: { x: 0, z: -45 },
  };

  return { colliders, targets, spawns };
}
