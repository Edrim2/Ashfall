// Versão do jogo e checagem de atualização (GitHub Pages -> version.json).
export const GAME_VERSION = '1.0.7';
// URL canônica (funciona no APK/Capacitor e no web)
const VERSION_URLS = [
  './version.json',
  'https://edrim2.github.io/Ashfall/version.json',
];

// Compara a versão servida no GitHub (version.json) com a versão do jogo.
// Se houver diferença, avisa o jogador que existe uma nova versão.
export async function checkForUpdate(onNewVersion) {
  for (const url of VERSION_URLS) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) continue;
      const data = await res.json();
      const latest = String((data && data.version) || '').trim();
      if (latest && latest !== GAME_VERSION) {
        onNewVersion(latest);
        return latest;
      }
      if (latest) return false; // same version, no need to try fallback
    } catch (e) {
      /* offline ou falha de rede: tenta próximo */
    }
  }
  return false;
}
