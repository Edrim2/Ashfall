// Mapa inspirado nos cenários do Valorant: dois sites (A e B), meio com
// portas, corredores longos e salas de spawn. Tudo em blocos, leve para celular.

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

const floorTex = makeTexture(512, (g, s) => {
  g.fillStyle = '#242b33';
  g.fillRect(0, 0, s, s);
  const cell = s / 8;
  g.strokeStyle = 'rgba(140, 165, 180, 0.13)';
  g.lineWidth = 2;
  for (let i = 0; i <= 8; i++) {
    g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, s); g.stroke();
    g.beginPath(); g.moveTo(0, i * cell); g.lineTo(s, i * cell); g.stroke();
  }
  for (let i = 0; i < 520; i++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.16})`;
    g.fillRect(Math.random() * s, Math.random() * s, 3, 3);
  }
}, 26);

const wallTex = makeTexture(256, (g, s) => {
  g.fillStyle = '#c4b299';
  g.fillRect(0, 0, s, s);
  g.fillStyle = 'rgba(0,0,0,0.06)';
  for (let y = 0; y < s; y += 64) g.fillRect(0, y, s, 2);
  g.strokeStyle = 'rgba(84, 68, 52, 0.22)';
  g.lineWidth = 3;
  g.strokeRect(0, 0, s, s);
  for (let i = 0; i < 240; i++) {
    g.fillStyle = `rgba(80,62,44,${Math.random() * 0.09})`;
    g.fillRect(Math.random() * s, Math.random() * s, 7, 4);
  }
}, 1);

const darkTex = makeTexture(256, (g, s) => {
  g.fillStyle = '#38424d';
  g.fillRect(0, 0, s, s);
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.lineWidth = 2;
  for (let y = 0; y < s; y += 32) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke();
  }
  g.fillStyle = 'rgba(255,255,255,0.07)';
  for (let i = 0; i < 60; i++) g.fillRect(Math.random() * s, Math.random() * s, 2, 2);
}, 1);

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
}, 1);

function letterTexture(letter, color) {
  return makeTexture(128, (g, s) => {
    g.clearRect(0, 0, s, s);
    g.fillStyle = color;
    g.globalAlpha = 0.5;
    g.font = 'italic 900 96px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(letter, s / 2, s / 2 + 4);
  }, 1);
}

function buildHaven7(scene) {
  const colliders = [];
  const targets = [];
  const decor = new THREE.Group();
  scene.add(decor);

  const MAT = {
    floor: new THREE.MeshLambertMaterial({ map: floorTex }),
    wall: new THREE.MeshLambertMaterial({ map: wallTex, color: 0xcbbba4 }),
    wallDark: new THREE.MeshLambertMaterial({ map: wallTex, color: 0x9e917f }),
    dark: new THREE.MeshLambertMaterial({ map: darkTex, color: 0x7d8894 }),
    crate: new THREE.MeshLambertMaterial({ map: crateTex, color: 0xffffff }),
    low: new THREE.MeshLambertMaterial({ map: darkTex, color: 0x8a9199 }),
    teal: new THREE.MeshBasicMaterial({ color: 0x18e0c8 }),
    red: new THREE.MeshBasicMaterial({ color: 0xff2d55 }),
    amber: new THREE.MeshBasicMaterial({ color: 0xffb45a }),
  };

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), MAT.floor);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // Caixa sólida. Se isTarget, também pode ser destruída a tiros.
  function solid(x, z, w, h, d, mat = MAT.wall, isTarget = false) {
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

  function addWall(x, z, w, d, h = 5, mat = MAT.wall) {
    return solid(x, z, w, h, d, mat);
  }

  function crate(x, z, s = 2.2) {
    return solid(x, z, s, s, s, MAT.crate, true);
  }

  function low(x, z, w, d, h = 1.25) {
    return solid(x, z, w, h, d, MAT.low);
  }

  function platform(x, z, w, d, color) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.16, d),
      new THREE.MeshLambertMaterial({ color })
    );
    m.position.set(x, 0.08, z);
    decor.add(m);
  }

  function strip(x, z, w, d, mat, y = 4.2) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), mat);
    m.position.set(x, y, z);
    decor.add(m);
    return m;
  }

  function siteMarker(x, z, mat, color, letter) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.7, 3.1, 48),
      new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.1, z);
    decor.add(ring);

    const letterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 3.6),
      new THREE.MeshBasicMaterial({
        map: letterTexture(letter, `#${color.toString(16).padStart(6, '0')}`),
        transparent: true,
        depthWrite: false,
      })
    );
    letterMesh.rotation.x = -Math.PI / 2;
    letterMesh.position.set(x, 0.12, z);
    decor.add(letterMesh);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 1.15, 15, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false,
      })
    );
    beam.position.set(x, 7.5, z);
    decor.add(beam);
  }

  // ---------- Limites ----------
  addWall(0, 70, 142, 2, 9, MAT.wallDark);
  addWall(0, -70, 142, 2, 9, MAT.wallDark);
  addWall(70, 0, 2, 142, 9, MAT.wallDark);
  addWall(-70, 0, 2, 142, 9, MAT.wallDark);

  // ---------- Spawn atacante (sul) ----------
  platform(0, 57, 25, 25, 0x163a38);
  addWall(-24, 57, 2, 26, 5);
  addWall(24, 57, 2, 26, 5);
  addWall(-19, 44, 10, 2, 4);
  addWall(19, 44, 10, 2, 4);
  strip(0, 43.2, 10, 0.3, MAT.teal, 3.1);
  siteMarker(0, 57, MAT.teal, 0x18e0c8, 'S');

  // ---------- Spawn defensor (norte) ----------
  platform(0, -57, 25, 25, 0x3a1520);
  addWall(-24, -57, 2, 26, 5);
  addWall(24, -57, 2, 26, 5);
  addWall(-19, -44, 10, 2, 4);
  addWall(19, -44, 10, 2, 4);
  strip(0, -43.2, 10, 0.3, MAT.red, 3.1);

  // ---------- Corredores longos (laterais) ----------
  addWall(-60, 8, 2, 64, 5);
  addWall(-60, -44, 2, 16, 5);
  addWall(60, 8, 2, 64, 5);
  addWall(60, -44, 2, 16, 5);

  // ---------- Site A ----------
  platform(-44, -36, 32, 32, 0x12363b);
  addWall(-44, -52, 32, 2, 6);
  addWall(-54, -20, 12, 2, 5);
  addWall(-34, -20, 12, 2, 5);
  addWall(-28, -46, 2, 12, 5);
  addWall(-28, -24, 2, 8, 5);
  strip(-44, -51, 30, 0.35, MAT.teal, 5.6);
  strip(-27.2, -34, 0.3, 18, MAT.teal, 4.2);
  siteMarker(-44, -36, MAT.teal, 0x18e0c8, 'A');
  crate(-53, -45);
  crate(-35, -45);
  crate(-53, -27);
  crate(-35, -27);
  crate(-44, -47.5);

  // ---------- Site B ----------
  platform(44, -36, 32, 32, 0x3b121c);
  addWall(44, -52, 32, 2, 6);
  addWall(54, -20, 12, 2, 5);
  addWall(34, -20, 12, 2, 5);
  addWall(28, -46, 2, 12, 5);
  addWall(28, -24, 2, 8, 5);
  strip(44, -51, 30, 0.35, MAT.red, 5.6);
  strip(27.2, -34, 0.3, 18, MAT.red, 4.2);
  siteMarker(44, -36, MAT.red, 0xff2d55, 'B');
  crate(53, -45);
  crate(35, -45);
  crate(53, -27);
  crate(35, -27);
  crate(44, -47.5);

  // ---------- Conectores meio -> sites ----------
  addWall(-20, -40, 16, 2, 4);
  addWall(-20, -28, 16, 2, 4);
  addWall(20, -40, 16, 2, 4);
  addWall(20, -28, 16, 2, 4);

  // ---------- Meio ----------
  addWall(-12, 27, 2, 14, 4);
  addWall(-12, 3, 2, 14, 4);
  addWall(12, 27, 2, 14, 4);
  addWall(12, 3, 2, 14, 4);
  strip(-12, 20.2, 0.35, 12, MAT.amber, 3.2);
  strip(12, 20.2, 0.35, 12, MAT.amber, 3.2);
  strip(-12, -3.2, 0.35, 12, MAT.amber, 3.2);
  strip(12, -3.2, 0.35, 12, MAT.amber, 3.2);

  addWall(-5, -13, 3, 3, 5, MAT.wallDark);
  addWall(5, -13, 3, 3, 5, MAT.wallDark);
  crate(0, 15);
  crate(-7, 26);
  crate(7, 26);
  crate(0, -20);
  low(-8, 5.5, 6, 1.4);
  low(8, 5.5, 6, 1.4);

  // ---------- Coberturas do mapa ----------
  const cover = [
    [-64, 30], [-64, 8], [-64, -14], [64, 30], [64, 8], [64, -14],
    [-36, 34], [36, 34], [-36, 18], [36, 18],
    [-36, -12], [36, -12], [-50, 12], [50, 12],
    [-16, 34], [16, 34], [-16, -34], [16, -34],
  ];
  for (const [x, z] of cover) crate(x, z);

  // Coberturas baixas nos acessos aos sites
  low(-48, -18, 8, 1.3);
  low(48, -18, 8, 1.3);
  low(-44, 34, 10, 1.3);
  low(44, 34, 10, 1.3);

  // Detalhes de luz no meio e nos corredores
  for (const [x, z, mat] of [
    [-12, 15, MAT.amber], [12, 15, MAT.amber],
    [-60, 20, MAT.teal], [60, 20, MAT.red],
    [-60, -20, MAT.teal], [60, -20, MAT.red],
  ]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.5), mat);
    lamp.position.set(x, 3.4, z);
    decor.add(lamp);
    const light = new THREE.PointLight(
      mat === MAT.teal ? 0x18e0c8 : mat === MAT.red ? 0xff2d55 : 0xffb45a,
      0.55, 14, 2
    );
    light.position.set(x, 3.2, z);
    decor.add(light);
  }

  const spawns = {
    A: { x: 0, z: 57 },
    B: { x: 0, z: -57 },
  };

  // Pontos de nascimento dos bots espalhados pelas áreas abertas do mapa
  const botSpawns = [
    { x: -44, z: -36 }, { x: 44, z: -36 },
    { x: -20, z: -34 }, { x: 20, z: -34 },
    { x: -64, z: 20 }, { x: 64, z: 20 },
    { x: -64, z: -10 }, { x: 64, z: -10 },
    { x: 0, z: 0 }, { x: 0, z: 26 }, { x: 0, z: -48 },
    { x: -20, z: 34 }, { x: 20, z: 34 },
    { x: -36, z: 8 }, { x: 36, z: 8 },
    { x: -44, z: -12 }, { x: 44, z: -12 },
  ];

  return { colliders, targets, spawns, botSpawns };
}

// Mapa industrial da fábrica: dois hangares com corredores abertos no meio.
function buildFactory(scene) {
  const colliders = [];
  const targets = [];
  const decor = new THREE.Group();
  scene.add(decor);

  const MAT = {
    floor: new THREE.MeshLambertMaterial({ map: floorTex }),
    wall: new THREE.MeshLambertMaterial({ map: wallTex, color: 0xcbbba4 }),
    wallDark: new THREE.MeshLambertMaterial({ map: wallTex, color: 0x9e917f }),
    dark: new THREE.MeshLambertMaterial({ map: darkTex, color: 0x7d8894 }),
    crate: new THREE.MeshLambertMaterial({ map: crateTex, color: 0xffffff }),
    low: new THREE.MeshLambertMaterial({ map: darkTex, color: 0x8a9199 }),
    teal: new THREE.MeshBasicMaterial({ color: 0x18e0c8 }),
    red: new THREE.MeshBasicMaterial({ color: 0xff2d55 }),
    amber: new THREE.MeshBasicMaterial({ color: 0xffb45a }),
  };

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), MAT.floor);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  function solid(x, z, w, h, d, mat = MAT.wall, isTarget = false) {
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

  function addWall(x, z, w, d, h = 5, mat = MAT.wall) { return solid(x, z, w, h, d, mat); }
  function crate(x, z, s = 2.2) { return solid(x, z, s, s, s, MAT.crate, true); }
  function low(x, z, w, d, h = 1.25) { return solid(x, z, w, d, h, MAT.low); }
  function platform(x, z, w, d, color) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), new THREE.MeshLambertMaterial({ color }));
    m.position.set(x, 0.08, z);
    decor.add(m);
  }
  function strip(x, z, w, d, mat, y = 4.2) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), mat);
    m.position.set(x, y, z);
    decor.add(m);
    return m;
  }
  function siteMarker(x, z, mat, color, letter) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.7, 3.1, 48),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.1, z);
    decor.add(ring);
    const letterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 3.6),
      new THREE.MeshBasicMaterial({ map: letterTexture(letter, `#${color.toString(16).padStart(6, '0')}`), transparent: true, depthWrite: false })
    );
    letterMesh.rotation.x = -Math.PI / 2;
    letterMesh.position.set(x, 0.12, z);
    decor.add(letterMesh);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 1.15, 15, 12, 1, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.set(x, 7.5, z);
    decor.add(beam);
  }

  addWall(0, 70, 142, 2, 9, MAT.wallDark);
  addWall(0, -70, 142, 2, 9, MAT.wallDark);
  addWall(70, 0, 2, 142, 9, MAT.wallDark);
  addWall(-70, 0, 2, 142, 9, MAT.wallDark);

  // Hangar de ataque (sul) — offset assimétrico no eixo X
  platform(10, -50, 30, 30, 0x12363b);
  addWall(10, -50, 30, 2, 6);
  addWall(-5, -50, 2, 24, 6);
  addWall(25, -50, 2, 24, 6);
  crate(-5, -62);
  crate(25, -38);
  crate(-5, -50);
  crate(25, -50);
  strip(0, -53, 30, 0.35, MAT.amber, 5.6);
  siteMarker(0, -50, MAT.amber, 0xffb45a, 'A');

  // Hangar de defesa (norte) — espelhado de forma diferente
  platform(-10, 50, 30, 30, 0x3b121c);
  addWall(-10, 50, 30, 2, 6);
  addWall(-25, 50, 2, 24, 6);
  addWall(5, 50, 2, 24, 6);
  crate(-25, 38);
  crate(5, 62);
  crate(-25, 50);
  crate(5, 50);
  strip(0, 53, 30, 0.35, MAT.amber, 5.6);
  siteMarker(0, 50, MAT.amber, 0xffb45a, 'B');

  // Conector entre hangares
  addWall(-10, 0, 2, 20, 3);
  addWall(10, 0, 2, 20, 3);
  low(-5, -14, 10, 6, 1.25);
  low(5, -14, 10, 6, 1.25);

  // Coberturas nos corredores e zonas abertas
  crate(30, -25);
  crate(-30, -25);
  crate(30, 25);
  crate(-30, 25);
  crate(-45, -18);
  crate(45, -18);
  crate(-45, 18);
  crate(45, 18);
  crate(0, -22);
  crate(0, 22);

  // Coberturas baixas
  low(20, -30, 12, 8, 1.25);
  low(-20, 30, 12, 8, 1.25);

  const spawns = { A: { x: 0, z: -30 }, B: { x: 0, z: 30 } };

  const botSpawns = [
    { x: -40, z: -8 }, { x: 40, z: -8 },
    { x: -40, z: 8 }, { x: 40, z: 8 },
    { x: -55, z: -25 }, { x: 55, z: -25 },
    { x: -55, z: 25 }, { x: 55, z: 25 },
    { x: -8, z: -20 }, { x: 8, z: -20 },
    { x: -8, z: 20 }, { x: 8, z: 20 },
  ];

  return { colliders, targets, spawns, botSpawns };
}

export const MAPS = [
  { id: 'haven7', name: 'HAVEN-7', build: buildHaven7 },
  { id: 'factory', name: 'FÁBRICA-09', build: buildFactory },
];

export function buildMap(scene, id = 'haven7') {
  const map = MAPS.find(m => m.id === id) || MAPS[0];
  return map.build(scene);
}
