# Ashfall — Operação Cinzas

![Ashfall](ashfall-logo.svg)

FPS mobile de navegador inspirado em **Valorant × Free Fire**. Roda em Three.js (r128) e foi feito para jogar na horizontal, no celular, com no máximo três dedos.

> **Jogar:** https://edrim2.github.io/Ashfall/

## O que tem no jogo

### Lobby estilo Free Fire
Antes de entrar na partida, o lobby de tela cheia deixa você montar o seu agente:

- **3 personagens** com atributos e passivas diferentes:
  - **KAI** (duelista) — mais velocidade, dash recarrega 20% mais rápido.
  - **VEX** (controladora) — mais vida, fumaça dura 40% mais.
  - **ORION** (sentinela) — muita vida e recarga de arma 15% mais rápida.
- **3 slots de poder** (`Q`, `E`, `X`) com troca livre entre as opções.
- **Arsenal** com arma primária + secundária e **5 skins** de cor.
- Nome de operador editável e tudo salvo no `localStorage` do celular.

### Partida
- **Primeiro a 15 abates vence.** Você tem **5 vidas**; na quinta morte, derrota.
- **5 bots** com IA: perseguem, desviam de paredes, atiram com chance de acerto por distância e morrem com **headshot** (dano extra).
- **Zona que fecha** (estilo battle royale): aviso aos 10 s, dois fechamentos e dano de tempestade para quem ficar fora.
- **Mapa novo inspirado no Valorant:** dois sites (**A** e **B**), meio com portas e pilares, corredores longos, conectores, caixas de cobertura e marcações neon das bases.
- **Vida, munição, recarga, troca de arma, agachar, pular**, regeneração lenta depois de 6 s sem levar dano e 2,5 s de invulnerabilidade ao renascer.
- **Movimento rápido estilo Valorant:** aceleração/parada na hora (counter-strafe), dash, escorregada ao agachar correndo, balanço de câmera, inclinação ao andar de lado e FOV que abre na velocidade.

### Poderes (escolhidos no lobby)
**Slot Q — mobilidade**
- `DASH` — arranque curto na direção do movimento. 2 cargas.
- `IMPULSO` — salto alto para frente. 2 cargas.

**Slot E — utilitário**
- `FUMAÇA` — cortina que bloqueia a visão dos bots por 8 s. 2 cargas.
- `FLASH` — deixa os bots sem mira por 2,5 s. 2 cargas.
- `BARREIRA` — parede de energia por 12 s que corta a visão. 1 carga.

**Slot X — ultimate**
- `OVERDRIVE` — 9 s de munição infinita, cadência maior e +50% de dano.
- `BOMBARDEIO` — explosivos caem por 4 s na área mirada.
- `ÉGIDE` — cura total e 8 s de imunidade a dano.

Cada ultimate carrega com abates e o anel do botão mostra o progresso.

### Armas
- `VANDAL-9` — fuzil automático equilibrado.
- `PHANTOM-X` — cadência alta e recuo baixo.
- `SPECTRE-9` — SMG leve com reserva grande.
- `BREACH-12` — escopeta de 8 chumbos, letal de perto.
- `OPERATOR` — sniper de precisão extrema.
- `KUNAI-44` — lâmina corpo a corpo estilo CS2. Corte instantâneo, sem munição, letal.

Você leva **duas** para a partida (primária + secundária) e troca durante o combate.

### Modos e mapas
- **Modos:** `CAMPANHA` (15 abates · zona que fecha · 5 vidas) e `MORTE-MORTE` (sem zona · 10 abates).
- **Mapas:** `HAVEN-7` (padrão) e `FÁBRICA-09` (dois hangares industriais com corredores abertos).

### Interface e som
- HUD com vida, munição, placar, inimigos vivos, killfeed, mira dinâmica, hitmarker, aviso de zona e **três botões de poder grandes com anel de recarga, ícone e contador**.
- **Som sintetizado** (WebAudio): tiros por tipo de arma, tiros inimigos com distância, passos, pulo, pouso, dash, escorregada, fumaça, recarga, hitmarker, headshot, abate, dano, morte, zona, ultimate, explosões, vitória/derrota e ambiente.
- Telas de fim de partida com **JOGAR DE NOVO** e **LOBBY**, além de pausa automática ao trocar de app.

## Controles

| Ação | Celular | Teclado (teste no PC) |
| --- | --- | --- |
| Mover | Arraste na metade esquerda | `W A S D` |
| Mirar | Arraste na metade direita | Mouse |
| Atirar | Botão **ATIRAR** (segure) | `F` ou clique |
| Pular | Botão **PULAR** | `Espaço` |
| Agachar | Botão **AGACHAR** | `C` |
| Escorregar | **AGACHAR** correndo | `C` correndo |
| Recarregar | Botão **RECARGA** | `R` |
| Trocar arma | Botão **TROCAR** | `1` / `2` |
| Poder Q | Botão **Q** | `Q` / `Shift` |
| Poder E | Botão **E** | `E` / `G` |
| Ultimate X | Botão **X** | `X` |

O som só liga depois do primeiro toque (regra dos navegadores móveis); o botão **ENTRAR NA PARTIDA** já ativa o áudio e o ambiente.

O jogo tenta entrar em tela cheia e travar em paisagem no primeiro toque. Se o navegador não deixar, aparece o aviso para girar o celular.

## Rodar localmente

Como usa ES modules, precisa de um servidor (abrir o `index.html` direto não funciona):

```bash
cd Ashfall
python3 -m http.server 8080
# abra http://127.0.0.1:8080
```

Three.js vem por CDN (`cdnjs`), então precisa de internet na primeira carga.

Para depurar no console do navegador, abra com `?debug` na URL. Isso expõe `window.__ashfall` com jogador, bots, arma, mira, partida, zona, habilidades, lobby e o atalho `spawn(loadout)`.

## Deploy

O workflow `.github/workflows/deploy.yml` usa as ações oficiais do GitHub Pages (`configure-pages` + `deploy-pages`) e publica a branch `main` a cada push. Não precisa build: são arquivos estáticos.

## Estrutura

```
index.html          tela, loading, scripts
css/style.css       HUD, lobby, botões, telas e animações
js/main.js          cena, loop, regras da partida
js/loadout.js       personagens, poderes, armas, skins e persistência
js/lobby.js         interface do lobby (agente, poderes, arsenal)
js/player.js        movimento, dash, slide, colisão (inclusive em cima de caixas), vida
js/aim.js           mira por arrasto + recuo que recupera
js/input.js         roteador de toques/mouse/teclado
js/weapon.js        armas, munição, recarga, tiros, headshot e overdrive
js/bot.js           IA, modelo, tiro, dano e renascimento
js/abilities.js     poderes por slot (Q/E/X): dash, impulso, fumaça, flash, barreira, ultimates
js/zone.js          zona que fecha e dano fora dela
js/hud.js           interface e telas
js/audio.js         sons sintetizados com WebAudio
js/map.js           mapa inspirado no Valorant, caixas, alvos e pontos de spawn
```
#COMO JOGAR
acesse esse site:
https://edrim2.github.io/Ashfall/
