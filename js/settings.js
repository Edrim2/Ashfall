// Configurações do jogador (gráficos, realismo, animação) com persistência.
export const SETTINGS_DEFAULTS = {
  graphics: { quality: 'low', effects: true },
  realism: true,
  animation: true,
};

const KEY = 'ashfall.settings.v1';

let current = {
  graphics: { ...SETTINGS_DEFAULTS.graphics },
  realism: SETTINGS_DEFAULTS.realism,
  animation: SETTINGS_DEFAULTS.animation,
};

function clone(s) {
  return {
    graphics: { ...SETTINGS_DEFAULTS.graphics, ...(s && s.graphics) },
    realism: s && typeof s.realism === 'boolean' ? s.realism : SETTINGS_DEFAULTS.realism,
    animation: s && typeof s.animation === 'boolean' ? s.animation : SETTINGS_DEFAULTS.animation,
  };
}

export function loadSettings() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && typeof raw === 'object') {
      current = clone(raw);
    }
  } catch (e) {
    /* mantém os padrões */
  }
  return clone(current);
}

export function saveSettings(s) {
  current = clone(s);
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch (e) { /* storage indisponível */ }
  return clone(current);
}

export function getSettings() {
  return current;
}

export function applySettings(s) {
  const quality = (s && s.graphics && s.graphics.quality) || 'mid';
  const pr = quality === 'low' ? 0.5 : quality === 'high' ? 1.75 : 1;
  if (typeof window !== 'undefined') {
    if (window.__ashfallRenderer) window.__ashfallRenderer.setPixelRatio(pr);
    window.__ashfallFx = !!(s && s.graphics && s.graphics.effects);
    window.__ashfallRealism = !!(s && s.realism);
    window.__ashfallAnim = !!(s && s.animation);
  }
  return clone(s || current);
}

export function setQuality(quality) {
  current.graphics.quality = quality;
  saveSettings(current);
  applySettings(current);
  return clone(current);
}

export function setEffects(enabled) {
  current.graphics.effects = !!enabled;
  saveSettings(current);
  applySettings(current);
  return clone(current);
}

export function setRealism(enabled) {
  current.realism = !!enabled;
  saveSettings(current);
  applySettings(current);
  return clone(current);
}

export function setAnimation(enabled) {
  current.animation = !!enabled;
  saveSettings(current);
  applySettings(current);
  return clone(current);
}
