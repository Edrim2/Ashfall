// Personagens, poderes, armas e skins do lobby.
// Tudo fica em um só lugar para o lobby e a partida usarem a mesma verdade.

export const POWERS = {
  dash: {
    slot: 'q',
    name: 'DASH',
    icon: '»',
    color: '#18e0c8',
    charges: 2,
    recharge: 5.5,
    desc: 'Arranque rápido na direção do movimento. Duas cargas.',
  },
  impulse: {
    slot: 'q',
    name: 'IMPULSO',
    icon: '↑',
    color: '#7ad9ff',
    charges: 2,
    recharge: 7,
    desc: 'Salto alto com impulso para frente. Ótimo para pegar posição.',
  },
  smoke: {
    slot: 'e',
    name: 'FUMAÇA',
    icon: '☁',
    color: '#c7d8e2',
    charges: 2,
    recharge: 12,
    desc: 'Cortina de 8 s que bloqueia a visão dos bots.',
  },
  flash: {
    slot: 'e',
    name: 'FLASH',
    icon: '✦',
    color: '#ffe08a',
    charges: 2,
    recharge: 10,
    desc: 'Clarão que deixa os bots sem mira por 2,5 s.',
  },
  barrier: {
    slot: 'e',
    name: 'BARREIRA',
    icon: '▮',
    color: '#ffb45a',
    charges: 1,
    recharge: 14,
    desc: 'Parede de energia por 12 s que corta a visão dos bots.',
  },
  overdrive: {
    slot: 'x',
    name: 'OVERDRIVE',
    icon: '∞',
    color: '#ff2d55',
    gain: 25,
    duration: 9,
    desc: '9 s de munição infinita, cadência maior e +50% de dano.',
  },
  barrage: {
    slot: 'x',
    name: 'BOMBARDEIO',
    icon: '✹',
    color: '#ff7a2d',
    gain: 34,
    duration: 4,
    desc: 'Explosivos caem por 4 s na área mirada.',
  },
  aegis: {
    slot: 'x',
    name: 'ÉGIDE',
    icon: '◈',
    color: '#7ab6ff',
    gain: 25,
    duration: 8,
    desc: 'Escudo por 8 s: cura total e imunidade a dano.',
  },
  lunge: {
    slot: 'q',
    name: 'LUNGE',
    icon: '👊',
    color: '#ffb45a',
    charges: 2,
    recharge: 6,
    desc: 'Arranque com lâmina: avança e derruba 35 de dano.',
  },
  healing: {
    slot: 'e',
    name: 'CURA',
    icon: '✚',
    color: '#7dffa8',
    charges: 2,
    recharge: 16,
    desc: 'Pulso de cura: +45 de vida instantânea.',
  },
  teleport: {
    slot: 'x',
    name: 'TELEPORT',
    icon: '⇢',
    color: '#9df6ff',
    gain: 30,
    duration: 6,
    desc: 'Teletransporte curto em direção da mira (9 m).',
  },
};

export const POWER_SLOTS = [
  { slot: 'q', label: 'Q · MOBILIDADE', key: 'Q' },
  { slot: 'e', label: 'E · UTILIDADE', key: 'E' },
  { slot: 'x', label: 'X · ULTIMATE', key: 'X' },
];

export const AGENTS = {
  kai: {
    id: 'kai',
    name: 'KAI',
    role: 'DUELISTA',
    initial: 'K',
    color: '#18e0c8',
    desc: 'Entra primeiro e sai primeiro. KAI vive no limite: velocidade alta, dash curto e overdrive para limpar a área.',
    passive: '+8% de velocidade · dash recarrega 20% mais rápido',
    stats: { mobilidade: 95, vida: 70, poder: 85 },
    mods: { speed: 1.08, health: 100, dashRecharge: 0.8, smokeRecharge: 1, smokeLife: 1, ultGain: 1 },
    powers: { q: 'dash', e: 'smoke', x: 'overdrive' },
  },
  vex: {
    id: 'vex',
    name: 'VEX',
    role: 'CONTROLADORA',
    initial: 'V',
    color: '#b06bff',
    desc: 'Fecha corredores e obriga o inimigo a entrar no território dela. Fumaça mais longa e bombardeio para segurar o site.',
    passive: '+15 de vida · fumaça dura 40% mais e poderes E recarregam mais rápido',
    stats: { mobilidade: 75, vida: 85, poder: 95 },
    mods: { speed: 0.98, health: 115, dashRecharge: 1, smokeRecharge: 0.85, smokeLife: 1.4, ultGain: 1.05 },
    powers: { q: 'dash', e: 'smoke', x: 'barrage' },
  },
  orion: {
    id: 'orion',
    name: 'ORION',
    role: 'SENTINELA',
    initial: 'O',
    color: '#ffb45a',
    desc: 'Aguenta o primeiro impacto e segura a posição. Mais vida, recarga de arma rápida, impulso e barreira.',
    passive: '+30 de vida · recarrega arma 15% mais rápido',
    stats: { mobilidade: 60, vida: 98, poder: 78 },
    mods: { speed: 0.95, health: 130, dashRecharge: 1, smokeRecharge: 1, smokeLife: 1, reload: 0.85, ultGain: 1.1 },
    powers: { q: 'impulse', e: 'barrier', x: 'overdrive' },
  },
  ren: {
    id: 'ren',
    name: 'REN',
    role: 'TANQUE',
    initial: 'R',
    color: '#7dffa8',
    desc: 'Forte e lento. Maior vida do jogo e sobrevive ao que ninguém sobrevive.',
    passive: '+40 de vida · resistência passiva a dano contínuo',
    stats: { mobilidade: 55, vida: 135, poder: 70 },
    mods: { speed: 0.92, health: 170, dashRecharge: 1, smokeRecharge: 1, smokeLife: 1, ultGain: 1 },
    powers: { q: 'impulse', e: 'smoke', x: 'aegis' },
  },
  jax: {
    id: 'jax',
    name: 'JAX',
    role: 'CAÇADOR',
    initial: 'J',
    color: '#ff7a2d',
    desc: 'Caçador rápido e letal. Mobilidade alta, dash curto e bombardeo para flushar o alvo.',
    passive: '+10% de velocidade · dash recarrega 25% mais rápido',
    stats: { mobilidade: 98, vida: 62, poder: 90 },
    mods: { speed: 1.12, health: 100, dashRecharge: 0.8, smokeRecharge: 1, smokeLife: 1, ultGain: 1.05 },
    powers: { q: 'dash', e: 'flash', x: 'barrage' },
  },
};

export const AGENT_LIST = ['kai', 'vex', 'orion', 'ren', 'jax'];

export const WEAPONS = {
  vandal: {
    id: 'vandal',
    name: 'VANDAL-9',
    type: 'rifle',
    desc: 'Fuzil automático equilibrado. 2,6× na cabeça.',
    auto: true,
    damage: 27,
    headMult: 2.6,
    rate: 0.105,
    mag: 30,
    reserve: 120,
    reloadTime: 1.7,
    spread: 0.0035,
    pellets: 1,
    kick: 0.011,
    visual: 1,
    color: 0xff7a2d,
    flash: 0xffcc66,
    scale: 1,
  },
  phantom: {
    id: 'phantom',
    name: 'PHANTOM-X',
    type: 'rifle',
    desc: 'Cadência alta e recuo baixo. Perde um pouco de dano.',
    auto: true,
    damage: 23,
    headMult: 2.5,
    rate: 0.09,
    mag: 30,
    reserve: 120,
    reloadTime: 1.6,
    spread: 0.0028,
    pellets: 1,
    kick: 0.008,
    visual: 0.85,
    color: 0x7ad9ff,
    flash: 0xc8f4ff,
    scale: 1,
  },
  spectre: {
    id: 'spectre',
    name: 'SPECTRE-9',
    type: 'smg',
    desc: 'Metralhadora leve: cadência altíssima e reserva grande.',
    auto: true,
    damage: 17,
    headMult: 2.1,
    rate: 0.075,
    mag: 30,
    reserve: 150,
    reloadTime: 1.45,
    spread: 0.006,
    pellets: 1,
    kick: 0.007,
    visual: 0.65,
    color: 0x9dff4d,
    flash: 0xd6ffb0,
    scale: 0.9,
  },
  breach: {
    id: 'breach',
    name: 'BREACH-12',
    type: 'shotgun',
    desc: 'Escopeta semiautomática. 8 chumbos por tiro, letal de perto.',
    auto: false,
    damage: 14,
    headMult: 1.6,
    rate: 0.8,
    mag: 7,
    reserve: 35,
    reloadTime: 2.2,
    spread: 0.05,
    pellets: 8,
    kick: 0.03,
    visual: 2.4,
    color: 0x18e0c8,
    flash: 0x9ffff2,
    scale: 1.08,
  },
  operator: {
    id: 'operator',
    name: 'OPERATOR',
    type: 'sniper',
    desc: 'Precisão extrema. Um tiro no peito derruba quase tudo.',
    auto: false,
    damage: 95,
    headMult: 2,
    rate: 1.35,
    mag: 5,
    reserve: 20,
    reloadTime: 2.6,
    spread: 0.0007,
    pellets: 1,
    kick: 0.045,
    visual: 3.4,
    color: 0xffd76a,
    flash: 0xfff0b0,
    scale: 1.18,
  },
  kunai: {
    id: 'kunai',
    name: 'KUNAI-44',
    type: 'melee',
    desc: 'Lâmina curta estilo CS2. Combate corpo a corpo rápido e mortal. Sem munição.',
    auto: false,
    damage: 50,
    headMult: 1.6,
    rate: 0.75,
    mag: 12,
    reserve: 12,
    reloadTime: 2.2,
    spread: 0,
    pellets: 1,
    kick: 0.015,
    visual: 0.8,
    color: 0xff5a1f,
    flash: 0xffcc66,
    scale: 0.85,
  },
};

export const WEAPON_LIST = ['vandal', 'phantom', 'spectre', 'breach', 'operator', 'kunai'];

export const SKINS = {
  ember: { name: 'EMBER', color: 0xff7a2d, css: '#ff7a2d' },
  toxic: { name: 'TÓXICO', color: 0x9dff4d, css: '#9dff4d' },
  ice: { name: 'GELO', color: 0x7ad9ff, css: '#7ad9ff' },
  gold: { name: 'OURO', color: 0xffd76a, css: '#ffd76a' },
  violet: { name: 'VIOLETA', color: 0xb06bff, css: '#b06bff' },
};

export const SKIN_LIST = ['ember', 'toxic', 'ice', 'gold', 'violet'];

// Modos de partida disponíveis no lobby.
export const MODES = {
  campaign: {
    id: 'campaign',
    name: 'CAMPANHA',
    desc: '15 abates · zona que fecha · 5 vidas',
    targetKills: 15,
    maxDeaths: 5,
    zone: true,
  },
  deathmatch: {
    id: 'deathmatch',
    name: 'MORTE-MORTE',
    desc: 'Sem zona · 10 abates · respawn sem limite de eliminação',
    targetKills: 10,
    maxDeaths: 99,
    zone: false,
  },
};

export const MODE_LIST = Object.keys(MODES);

export const DEFAULT_LOADOUT = {
  name: 'AGENTE',
  agent: 'kai',
  powers: { q: 'dash', e: 'smoke', x: 'overdrive' },
  weapons: { primary: 'vandal', secondary: 'breach' },
  skin: 'ember',
};

const KEY = 'ashfall.loadout.v3';

// Garante que o que veio do localStorage (ou de uma versão antiga) é jogável.
export function normalizeLoadout(raw) {
  const out = {
    ...DEFAULT_LOADOUT,
    ...(raw && typeof raw === 'object' ? raw : {}),
  };
  if (!AGENTS[out.agent]) out.agent = DEFAULT_LOADOUT.agent;

  const agent = AGENTS[out.agent];
  const powers = { ...agent.powers, ...(out.powers || {}) };
  for (const slot of ['q', 'e', 'x']) {
    const id = powers[slot];
    if (!POWERS[id] || POWERS[id].slot !== slot) powers[slot] = agent.powers[slot];
  }
  out.powers = powers;

  const weapons = { ...DEFAULT_LOADOUT.weapons, ...(out.weapons || {}) };
  if (!WEAPONS[weapons.primary]) weapons.primary = DEFAULT_LOADOUT.weapons.primary;
  if (!WEAPONS[weapons.secondary]) weapons.secondary = DEFAULT_LOADOUT.weapons.secondary;
  if (weapons.primary === weapons.secondary) weapons.secondary = weapons.primary === 'breach' ? 'operator' : 'breach';
  out.weapons = weapons;

  if (!SKINS[out.skin]) out.skin = DEFAULT_LOADOUT.skin;
  out.name = String(out.name || DEFAULT_LOADOUT.name).slice(0, 12).toUpperCase();
  return out;
}

export function loadLoadout() {
  try {
    const raw = localStorage.getItem(KEY);
    return normalizeLoadout(raw ? JSON.parse(raw) : null);
  } catch (e) {
    return normalizeLoadout(null);
  }
}

export function saveLoadout(loadout) {
  try {
    localStorage.setItem(KEY, JSON.stringify(loadout));
  } catch (e) {
    // Modo privado / sem espaço: só ignora a persistência
  }
}
