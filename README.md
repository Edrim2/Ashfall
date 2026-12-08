# Ashfall — Operação Cinzas

FPS mobile de navegador inspirado em **Valorant × Free Fire**. Roda em Three.js (r128) e foi feito para jogar na horizontal, no celular, com no máximo três dedos.

> **Jogar:** https://edrim2.github.io/Ashfall/

## O que tem no jogo

- **Partida:** primeiro a **15 abates** vence. Você tem **5 vidas**; na quinta morte, derrota.
- **5 bots** com IA: perseguem, desviam de paredes, atiram com chance de acerto por distância e morrem com **headshot** (dano extra).
- **Zona que fecha** (estilo battle royale): aviso aos 10 s, dois fechamentos e dano de tempestade para quem ficar fora.
- **Duas armas:**
  - `VANDAL-9` — fuzil automático, 30 balas, 27 de dano (2,6× na cabeça).
  - `BREACH-12` — escopeta semiautomática, 8 chumbos por tiro, letal de perto.
- **Vida, munição, recarga, troca de arma, agachar, pular**, regeneração lenta depois de 6 s sem levar dano e 2,5 s de invulnerabilidade ao renascer.
- **Movimento rápido estilo Valorant:** aceleração/parada na hora (counter-strafe), **dash** com duas cargas, **escorregada** ao agachar correndo, balanço de câmera, inclinação ao andar de lado e FOV que abre na velocidade.
- **Poderes com botões próprios:**
  - `DASH` — arranque curto na direção do movimento (2 cargas, recarrega em 5,5 s).
  - `FUMAÇA` — cortina que bloqueia a visão dos bots por 8 s (2 cargas, recarga de 12 s).
  - `ULT` — **OVERDRIVE** por 9 s: munição infinita, cadência maior e +50% de dano. Carrega com 4 abates.
- **Som sintetizado** (WebAudio): tiros, tiros inimigos com distância, passos, pulo, pouso, dash, escorregada, fumaça, recarga, hitmarker, headshot, abate, dano, morte, zona, ultimate, vitória/derrota e ambiente.
- HUD com vida, munição, placar, inimigos vivos, killfeed, mira dinâmica, hitmarker, aviso de zona, cargas das habilidades e telas de início/vitória/derrota/pausa.
- Pausa automática ao trocar de app ou perder o foco.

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
| Trocar arma | Botão **TROCAR** | `Q` / `1` / `2` |
| Dash | Botão **DASH** | `Shift` |
| Fumaça | Botão **FUMAÇA** | `G` / `E` |
| Ultimate | Botão **ULT** | `X` |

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

Para depurar no console do navegador, abra com `?debug` na URL. Isso expõe `window.__ashfall` com jogador, bots, arma, mira, partida, zona e habilidades.

## Deploy

O workflow `.github/workflows/deploy.yml` usa as ações oficiais do GitHub Pages (`configure-pages` + `deploy-pages`) e publica a branch `main` a cada push. Não precisa build: são arquivos estáticos.

## Estrutura

```
index.html          tela, loading, scripts
css/style.css       HUD, botões, telas e animações
js/main.js          cena, loop, regras da partida
js/player.js        movimento, dash, slide, colisão (inclusive em cima de caixas), vida
js/aim.js           mira por arrasto + recuo que recupera
js/input.js         roteador de toques/mouse/teclado
js/weapon.js        armas, munição, recarga, tiros, headshot e overdrive
js/bot.js           IA, modelo, tiro, dano e renascimento
js/abilities.js     dash, fumaça que bloqueia a visão e ultimate
js/zone.js          zona que fecha e dano fora dela
js/hud.js           interface e telas
js/audio.js         sons sintetizados com WebAudio
js/map.js           mapa, caixas, alvos e pontos de spawn
```
