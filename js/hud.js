function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

// Aceita pointerdown e click, mas só dispara uma vez por toque
function onTap(el, fn) {
  let last = 0;
  const handler = e => {
    e.preventDefault();
    const t = performance.now();
    if (t - last < 500) return;
    last = t;
    fn();
  };
  el.addEventListener('pointerdown', handler);
  el.addEventListener('click', handler);
}

export class HUD {
  constructor() {
    this.root = document.getElementById('hud');
    this.root.innerHTML = `
      <div id="vignette"></div>
      <div id="storm"></div>
      <div id="speed"></div>
      <div id="overdrive"></div>

      <div id="topbar">
        <div class="brand">ASHFALL<span>OPERAÇÃO CINZAS</span></div>
        <div id="scoreboard">
          <b id="kills">0</b><i>/</i><span id="target">15</span>
          <em>ABATES</em>
        </div>
        <div id="zone-pill"><span class="dot"></span><span id="zone-text">ZONA ESTÁVEL</span></div>
        <button id="hud-toggle" class="top-toggle" data-action="toggle-hud"><span>HUD</span></button>
      </div>

      <div id="panel-left">
        <div class="micro">OPERADOR</div>
        <div class="hp"><span id="hp-num">100</span><em>HP</em></div>
        <div class="hp-bar"><i id="hp-fill"></i></div>
        <div class="gun">
          <span id="gun-name">VANDAL-9</span>
          <span id="ammo">30<i>/</i>120</span>
        </div>
        <div id="reload-tag">RECARREGANDO</div>
      </div>

      <div id="panel-right">
        <div class="micro">INIMIGOS</div>
        <div id="alive"><b>5</b><em>ATIVOS</em></div>
        <div id="killfeed"></div>
      </div>

      <div id="crosshair">
        <span class="ch ch-t"></span>
        <span class="ch ch-b"></span>
        <span class="ch ch-l"></span>
        <span class="ch ch-r"></span>
        <span class="ch-dot"></span>
      </div>

      <div id="hitmarker">
        <span></span><span></span><span></span><span></span>
      </div>

      <div id="banner"><b></b><span></span></div>
    `;

    this.healthEl = document.getElementById('hp-num');
    this.healthFill = document.getElementById('hp-fill');
    this.hpPanel = document.getElementById('panel-left');
    this.ammoEl = document.getElementById('ammo');
    this.gunNameEl = document.getElementById('gun-name');
    this.reloadTag = document.getElementById('reload-tag');
    this.killsEl = document.getElementById('kills');
    this.targetEl = document.getElementById('target');
    this.aliveEl = document.querySelector('#alive b');
    this.zoneText = document.getElementById('zone-text');
    this.zonePill = document.getElementById('zone-pill');
    this.feed = document.getElementById('killfeed');
    this.crosshair = document.getElementById('crosshair');
    this.hitmarkerEl = document.getElementById('hitmarker');
    this.vignette = document.getElementById('vignette');
    this.stormEl = document.getElementById('storm');
    this.speedEl = document.getElementById('speed');
    this.overdriveEl = document.getElementById('overdrive');
    this.bannerEl = document.getElementById('banner');
    this.abilityWrap = document.getElementById('abilities');
    this.hudToggle = document.getElementById('hud-toggle');
    this.visible = true;

    this._hp = -1;
    this._ammo = '';
    this._kills = -1;
    this._alive = -1;
    this._zone = '';
    this._warn = false;
    this._gap = -1;
    this._ab = '';
    this._od = false;
    this._spd = -1;
    this._bannerTimer = 0;
    this._vignetteTimer = 0;
    this._onStart = null;
    this._onRestart = null;
    this._onResume = null;

    this.buildButtons();
    this.buildOverlays();
    onTap(this.hudToggle, () => this.toggleVisible());
  }

  toggleVisible() {
    this.visible = !this.visible;
    this.root.classList.toggle('hidden-hud', !this.visible);
    if (this.abilityWrap) this.abilityWrap.classList.toggle('hidden-hud', !this.visible);
    return this.visible;
  }

  buildButtons() {
    const defs = [
      { action: 'fire', label: 'ATIRAR', cls: 'btn-fire' },
      { action: 'jump', label: 'PULAR', cls: 'btn-jump' },
      { action: 'crouch', label: 'AGACHAR', cls: 'btn-crouch' },
      { action: 'reload', label: 'RECARGA', cls: 'btn-reload' },
      { action: 'switch', label: 'TROCAR', cls: 'btn-switch' },
    ];
    for (const d of defs) {
      const b = document.createElement('div');
      b.className = `hud-btn ${d.cls}`;
      b.dataset.action = d.action;
      b.innerHTML = `<span>${d.label}</span>`;
      document.body.appendChild(b);
    }

    // Habilidades no centro de baixo: Q (mobilidade), E (utilitário), X (ultimate)
    const wrap = document.createElement('div');
    wrap.id = 'abilities';
    const abilities = [
      { action: 'power1', slot: 'q', cls: 'btn-power-q', key: 'Q' },
      { action: 'power2', slot: 'e', cls: 'btn-power-e', key: 'E' },
      { action: 'ult', slot: 'x', cls: 'btn-power-x', key: 'X' },
    ];
    this.ab = {};
    for (const d of abilities) {
      const b = document.createElement('div');
      b.className = `hud-btn btn-ability ${d.cls}`;
      b.dataset.action = d.action;
      b.innerHTML = `
        <i class="ab-ring"></i>
        <b class="ab-icon"></b>
        <span class="ab-name"></span>
        <b class="ab-count"></b>
        <em class="ab-key">${d.key}</em>
      `;
      wrap.appendChild(b);
      this.ab[d.slot] = {
        el: b,
        ring: b.querySelector('.ab-ring'),
        icon: b.querySelector('.ab-icon'),
        name: b.querySelector('.ab-name'),
        count: b.querySelector('.ab-count'),
      };
    }
    document.body.appendChild(wrap);
  }

  buildOverlays() {
    const start = document.createElement('div');
    start.className = 'overlay';
    start.id = 'start-screen';
    start.innerHTML = `
      <div class="scan"></div>
      <div class="start-inner">
        <div class="kicker">PROTOCOLO 07 // ILHA CINZA</div>
        <h1>ASH<span>FALL</span></h1>
        <div class="rule"><i></i><span>OPERAÇÃO CINZAS</span><i></i></div>
        <p class="brief">15 abates para vencer. 5 mortes e acabou.<br>A zona fecha. Não fique parado.</p>
        <button class="cta" id="btn-start">ENTRAR NA PARTIDA</button>
        <div class="hint">
          <span>ESQUERDA</span> MOVER
          <span>DIREITA</span> MIRAR
          <span>BOTÕES</span> AÇÃO
        </div>
        <div class="hint hint-powers">
          <span>DASH</span> ARRANQUE
          <span>FUMAÇA</span> ESCONDE
          <span>ULT</span> 4 ABATES
        </div>
        <div class="credit">INSPIRADO EM VALORANT × FREE FIRE</div>
      </div>
    `;
    document.body.appendChild(start);
    this.startEl = start;
    onTap(start.querySelector('#btn-start'), () => {
      if (this._onStart) this._onStart();
    });

    const end = document.createElement('div');
    end.className = 'overlay';
    end.id = 'end-screen';
    end.innerHTML = `
      <div class="end-card">
        <div class="kicker" id="end-kicker">PARTIDA ENCERRADA</div>
        <h2 id="end-title">VITÓRIA</h2>
        <div class="end-stats" id="end-stats"></div>
        <div class="end-actions">
          <button class="cta" id="btn-again">JOGAR DE NOVO</button>
          <button class="cta ghost" id="btn-lobby">LOBBY</button>
        </div>
      </div>
    `;
    document.body.appendChild(end);
    this.endEl = end;
    this.endTitle = end.querySelector('#end-title');
    this.endKicker = end.querySelector('#end-kicker');
    this.endStats = end.querySelector('#end-stats');
    onTap(end.querySelector('#btn-again'), () => {
      if (this._onRestart) this._onRestart();
    });
    onTap(end.querySelector('#btn-lobby'), () => {
      if (this._onLobby) this._onLobby();
    });

    const pause = document.createElement('div');
    pause.className = 'overlay';
    pause.id = 'pause-screen';
    pause.innerHTML = `
      <div class="end-card small">
        <div class="kicker">SINAL PERDIDO</div>
        <h2>PAUSA</h2>
        <p class="brief">A partida está congelada.</p>
        <div class="end-actions">
          <button class="cta" id="btn-resume">VOLTAR AO COMBATE</button>
          <button class="cta ghost" id="btn-quit-lobby">LOBBY</button>
        </div>
      </div>
    `;
    document.body.appendChild(pause);
    this.pauseEl = pause;
    onTap(pause.querySelector('#btn-resume'), () => {
      if (this._onResume) this._onResume();
    });
    onTap(pause.querySelector('#btn-quit-lobby'), () => {
      if (this._onLobby) this._onLobby();
    });
  }

  // ---------- Telas ----------
  showStart(cb) {
    this._onStart = cb;
    this.startEl.classList.add('show');
  }

  hideStart() {
    this.startEl.classList.remove('show');
  }

  showEnd(win, stats, cb, onLobby) {
    this._onRestart = cb;
    this._onLobby = onLobby || null;
    this.endTitle.textContent = win ? 'VITÓRIA' : 'DERROTA';
    this.endTitle.classList.toggle('win', win);
    this.endTitle.classList.toggle('lose', !win);
    this.endKicker.textContent = win ? 'PROTOCOLO CUMPRIDO' : 'MISSÃO FALHOU';
    this.endStats.innerHTML = `
      <div><b>${stats.kills}</b><span>ABATES</span></div>
      <div><b>${stats.deaths}</b><span>MORTES</span></div>
      <div><b>${fmtTime(stats.time)}</b><span>TEMPO</span></div>
    `;
    this.endEl.classList.add('show');
    this.startEl.classList.remove('show');
  }

  hideEnd() {
    this.endEl.classList.remove('show');
  }

  showPause(cb, onLobby) {
    this._onResume = cb;
    this._onLobby = onLobby || this._onLobby;
    this.pauseEl.classList.add('show');
  }

  hidePause() {
    this.pauseEl.classList.remove('show');
  }

  // ---------- HUD ----------
  setHealth(hp) {
    const v = Math.max(0, Math.round(hp));
    if (v === this._hp) return;
    this._hp = v;
    this.healthEl.textContent = v;
    this.healthFill.style.width = `${Math.max(0, Math.min(100, v))}%`;
    this.hpPanel.classList.toggle('low', v <= 30);
  }

  setAmmo(mag, reserve, name, reloading, infinite = false) {
    const key = `${mag}|${reserve}|${name}|${reloading ? 1 : 0}|${infinite ? 1 : 0}`;
    if (key === this._ammo) return;
    this._ammo = key;
    this.gunNameEl.textContent = name;
    if (infinite && !reloading) this.ammoEl.innerHTML = '∞<i>/</i>∞';
    else this.ammoEl.innerHTML = reloading ? '—' : `${mag}<i>/</i>${reserve}`;
    this.reloadTag.classList.toggle('on', !!reloading);
    this.ammoEl.classList.toggle('empty', mag === 0 && !infinite);
    this.ammoEl.classList.toggle('infinite', !!infinite);
  }

  setScore(kills, target) {
    if (kills === this._kills && target === this._target) return;
    this._kills = kills;
    this._target = target;
    this.killsEl.textContent = kills;
    this.targetEl.textContent = target;
  }

  setAlive(n) {
    if (n === this._alive) return;
    this._alive = n;
    this.aliveEl.textContent = n;
    this.aliveEl.parentElement.classList.toggle('zero', n === 0);
  }

  setZone(text, warning) {
    if (text !== this._zone) {
      this._zone = text;
      this.zoneText.textContent = text;
    }
    if (warning !== this._warn) {
      this._warn = warning;
      this.zonePill.classList.toggle('warn', warning);
    }
  }

  setSpread(spread) {
    const gap = Math.round(THREE.MathUtils.clamp(3 + spread * 130, 3, 24));
    if (gap === this._gap) return;
    this._gap = gap;
    this.crosshair.style.setProperty('--gap', `${gap}px`);
  }

  applyAbility(node, s) {
    node.ring.style.setProperty('--p', s.progress.toFixed(3));
    node.ring.style.setProperty('--ring', s.color);
    if (node.icon.textContent !== s.icon) node.icon.textContent = s.icon;
    if (node.name.textContent !== s.name) node.name.textContent = s.name;
    if (node.count.textContent !== s.text) node.count.textContent = s.text;
    node.el.classList.toggle('ready', s.ready);
    node.el.classList.toggle('active', s.active);
    node.el.classList.toggle('cooling', !s.ready && !s.active);
  }

  setAbilities(s) {
    const key = ['q', 'e', 'x'].map(slot => {
      const a = s[slot];
      return `${a.id}|${a.charges}|${Math.ceil(a.timer * 10)}|${a.ready ? 1 : 0}|${a.active ? 1 : 0}`;
    }).join('|');
    if (key === this._ab) return;
    this._ab = key;

    for (const slot of ['q', 'e', 'x']) {
      const node = this.ab[slot];
      if (node) this.applyAbility(node, s[slot]);
    }
  }

  setOperator(agent) {
    const brand = this.root.querySelector('.brand');
    if (!brand || !agent) return;
    brand.innerHTML = `ASHFALL<span>${agent.name} · ${agent.role}</span>`;
  }

  setOverdrive(on) {
    on = !!on;
    if (on === this._od) return;
    this._od = on;
    this.overdriveEl.classList.toggle('on', on);
  }

  setSpeed(v) {
    const p = Math.max(0, Math.min(1, v));
    if (Math.abs(p - this._spd) < 0.03) return;
    this._spd = p;
    this.speedEl.style.opacity = (p * 0.65).toFixed(2);
  }

  hitmarker(headshot) {
    const el = this.hitmarkerEl;
    el.classList.remove('show', 'head');
    void el.offsetWidth;
    el.classList.add('show');
    if (headshot) el.classList.add('head');
  }

  damage(amount) {
    this.vignette.style.transition = 'none';
    this.vignette.style.opacity = String(Math.min(0.95, 0.4 + amount / 45));
    clearTimeout(this._vignetteTimer);
    this._vignetteTimer = setTimeout(() => {
      this.vignette.style.transition = 'opacity .5s ease-out';
      this.vignette.style.opacity = '0';
    }, 70);
  }

  storm(on) {
    this.stormEl.classList.toggle('on', !!on);
  }

  killfeed(text, kind = 'you') {
    const item = document.createElement('div');
    item.className = `kf ${kind}`;
    item.textContent = text;
    this.feed.prepend(item);
    while (this.feed.children.length > 4) this.feed.lastChild.remove();
    setTimeout(() => {
      item.classList.add('out');
      setTimeout(() => item.remove(), 400);
    }, 3600);
  }

  clearFeed() {
    this.feed.innerHTML = '';
  }

  banner(title, sub = '', ms = 0) {
    clearTimeout(this._bannerTimer);
    if (!title) {
      this.bannerEl.classList.remove('show');
      return;
    }
    this.bannerEl.querySelector('b').textContent = title;
    this.bannerEl.querySelector('span').textContent = sub;
    this.bannerEl.classList.add('show');
    if (ms > 0) {
      this._bannerTimer = setTimeout(() => this.bannerEl.classList.remove('show'), ms);
    }
  }
}
