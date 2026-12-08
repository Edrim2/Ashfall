function makeTexture(size, draw, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}

const floorTex = makeTexture(256, (g, s) => {
  g.fillStyle = '#5d6360';
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 700; i++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.18})`;
    g.fillRect(Math.random() * s, Math.random() * s, 3, 3);
  }
  g.strokeStyle = '#3c4140';
  g.lineWidth = 4;
  g.strokeRect(0, 0, s, s);
}, 40);

const crateTex = makeTexture(128, (g, s) => {
  g.fillStyle = '#8a6a4a';
  g.fillRect(0, 0, s, s);
  g.strokeStyle = '#5e4630';
  g.lineWidth = 4;
  for (let x = 0; x <= s; x += s / 4) {
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, s); g.stroke();
  }
  g.strokeRect(4, 4, s - 8, s - 8);
  g.fillStyle = '#2e2418';
  [[10, 10], [s - 14, 10], [10, s - 14], [s - 14, s - 14]].forEach(([x, y]) => g.fillRect(x, y, 4, 4));
});

const brickTex = makeTexture(128, (g, s) => {
  g.fillStyle = '#9a7a5a';
  g.fillRect(0, 0, s, s);
  g.strokeStyle = '#6e5238';
  g.lineWidth = 3;
  for (let y = 0; y <= s; y += 32) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke();
    const off = (y / 32) % 2 ? 0 : 32;
    for (let x = off; x <= s; x += 64) {
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke();
    }
  }
});

// Cada caixa ganha uma cópia da textura com repetição proporcional ao tamanho
function boxMat(tex, w, h, d, tint = 0xffffff) {
  const t = tex.clone();
  t.repeat.set(Math.max(w, d) / 3, h / 3);
  t.needsUpdate = true;
  return new THREE.MeshLambertMaterial({ map: t, color: tint });
}

export function buildMap(scene) {
  const colliders = [];
  const targets = [];

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshLambertMaterial({ map: floorTex })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // Caixa sólida. Se isTarget, também pode ser atingida
  function solid(x, z, w, h, d, tex, tint = 0xffffff, isTarget = false) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat(tex, w, h, d, tint));
    mesh.position.set(x, h / 2, z);
    scene.add(mesh);
    colliders.push(mesh);
    if (isTarget) {
      mesh.userData.hp = 100;
      targets.push(mesh);
    }
    return mesh;
  }

  // Base com piso colorido, muro com entrada no centro e duas caixas de cobertura
  function buildBase(cz, dir, tint) {
    const platform = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.2, 20),
      new THREE.MeshLambertMaterial({ color: tint })
    );
    platform.position.set(0, 0.1, cz);
    scene.add(platform);

    const front = cz + dir * 10; // muro voltado para o centro
    const back = cz - dir * 10;
    solid(-6.5, front, 7, 4, 1.5, brickTex);  // frente, esquerda
    solid(6.5, front, 7, 4, 1.5, brickTex);   // frente, direita (entrada no meio)
    solid(0, back, 20, 4, 1.5, brickTex);     // trás
    solid(-10, cz, 1.5, 4, 20, brickTex);     // lateral esquerda
    solid(10, cz, 1.5, 4, 20, brickTex);      // lateral direita
    solid(-4, cz, 2, 2.2, 2, crateTex, 0xffffff, true);
    solid(4, cz, 2, 2.2, 2, crateTex, 0xffffff, true);
  }

  buildBase(80, -1, 0x3f6fa8);   // base A (azul), sul
  buildBase(-80, 1, 0xa84a3f);   // base B (vermelha), norte

  // Muro externo para o jogador não sair do mapa
  solid(0, 120, 240, 8, 2, brickTex);
  solid(0, -120, 240, 8, 2, brickTex);
  solid(120, 0, 2, 8, 240, brickTex);
  solid(-120, 0, 2, 8, 240, brickTex);

  // Corredores laterais, com abertura no meio
  for (const x of [-40, 40]) {
    solid(x, -30, 3, 4, 40, brickTex);
    solid(x, 30, 3, 4, 40, brickTex);
  }

  // Pilares do centro
  for (const [x, z] of [[-12, -12], [12, -12], [-12, 12], [12, 12]]) {
    solid(x, z, 4, 6, 4, brickTex);
  }

  // Caixas de cobertura, alvos que somem depois de levar tiros
  const cover = [
    [-20, -30], [20, -30], [-20, 30], [20, 30],
    [-28, 0], [28, 0], [0, -55], [0, 55],
    [-12, -70], [12, 70], [-60, -20], [60, 20],
    [-60, 40], [60, -40], [-70, 0], [70, 0],
    [30, -75], [-30, 75],
  ];
  for (const [x, z] of cover) {
    solid(x, z, 2, 2, 2, crateTex, 0xffffff, true);
  }

  const spawns = {
    A: { x: 0, z: 48 },
    B: { x: 0, z: -84 },
  };

  // Pontos de nascimento dos bots espalhados pelo mapa
  const botSpawns = [
    { x: -70, z: -70 }, { x: 70, z: -70 },
    { x: -70, z: 70 }, { x: 70, z: 70 },
    { x: 0, z: -102 }, { x: 0, z: 102 },
    { x: -100, z: 0 }, { x: 100, z: 0 },
    { x: -36, z: 0 }, { x: 36, z: 0 },
    { x: 0, z: -36 }, { x: 0, z: 36 },
    { x: -55, z: 45 }, { x: 55, z: 45 },
    { x: -55, z: -45 }, { x: 55, z: -45 },
  ];

  return { colliders, targets, spawns, botSpawns };
}
