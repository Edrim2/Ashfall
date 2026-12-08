import {
  AGENTS, AGENT_LIST, POWERS, POWER_SLOTS, WEAPONS, WEAPON_LIST,
  SKINS, SKIN_LIST, normalizeLoadout, saveLoadout,
} from './loadout.js';

function tap(el, fn) {
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    fn(e);
  });
}

const TYPE_LABEL = {
  rifle: 'FUZIL',
  smg: 'SMG',
  shotgun: 'ESCOPETA',
  sniper: 'SNIPER',
};

export class Lobby {
  constructor({ loadout, onStart }) {
    this.loadout = normalizeLoadout(loadout);
    this.onStart = onStart;
    this.tab = 'powers';
    this.weaponSlot = 'primary';
    this.build();
    this.refresh();
  }

  build() {
    const el = document.createElement('div');
    el.className = 'overlay';
    el.id = 'lobby';
    el.innerHTML = `
      <div class="lobby-grid">
        <header class="lobby-head">
          <div class="lobby-brand">ASHFALL<span>LOBBY</span></div>
          <label class="lobby-op">
            <span>OPERADOR</span>
            <input id="lobby-name" maxlength="12" spellcheck="false" autocomplete="off">
          </label>
          <div class="lobby-map">MAPA<b>HAVEN-7</b></div>
        </header>

        <aside class="lobby-agents">
          <div class="lobby-label">PERSONAGENS</div>
          <div class="agent-list" id="agent-list"></div>
        </aside>

        <section class="lobby-hero">
          <div class="hero-art">
            <div class="hero-ring"></div>
            <div class="hero-initial"></div>
            <div class="hero-role"></div>
            <div class="hero-name"></div>
          </div>
          <p class="hero-desc"></p>
          <div class="hero-stats"></div>
          <div class="hero-passive"></div>
        </section>

        <section class="lobby-config">
          <div class="lobby-tabs">
            <button data-tab="powers" class="on">PODERES</button>
            <button data-tab="arsenal">ARSENAL</button>
          </div>
          <div class="tab" id="tab-powers">
            <div class="power-slots"></div>
          </div>
          <div class="tab" id="tab-arsenal" hidden>
            <div class="weapon-slots"></div>
            <div class="weapon-list"></div>
            <div class="skin-row"></div>
          </div>
        </section>

        <footer class="lobby-foot">
          <div class="lobby-summary"></div>
          <button class="cta" id="lobby-start">ENTRAR NA PARTIDA</button>
        </footer>
      </div>
    `;
    document.body.appendChild(el);

    this.el = el;
    this.nameInput = el.querySelector('#lobby-name');
    this.agentList = el.querySelector('#agent-list');
    this.hero = el.querySelector('.lobby-hero');
    this.heroArt = el.querySelector('.hero-art');
    this.heroInitial = el.querySelector('.hero-initial');
    this.heroRole = el.querySelector('.hero-role');
    this.heroName = el.querySelector('.hero-name');
    this.heroDesc = el.querySelector('.hero-desc');
    this.heroStats = el.querySelector('.hero-stats');
    this.heroPassive = el.querySelector('.hero-passive');
    this.powerSlots = el.querySelector('.power-slots');
    this.weaponSlots = el.querySelector('.weapon-slots');
    this.weaponList = el.querySelector('.weapon-list');
    this.skinRow = el.querySelector('.skin-row');
    this.summary = el.querySelector('.lobby-summary');

    this.nameInput.value = this.loadout.name;
    this.nameInput.addEventListener('input', () => {
      this.loadout.name = (this.nameInput.value || 'AGENTE').toUpperCase().slice(0, 12);
      this.save();
    });
    this.nameInput.addEventListener('focus', () => this.nameInput.select());
    this.nameInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.start();
      }
    });

    // Fecha o teclado ao tocar fora do campo de nome
    el.addEventListener('pointerdown', e => {
      if (e.target !== this.nameInput) this.nameInput.blur();
    }, true);

    tap(el.querySelector('#lobby-start'), () => this.start());
    tap(el.querySelector('.lobby-tabs'), e => {
      const btn = e.target.closest('[data-tab]');
      if (!btn) return;
      this.tab = btn.dataset.tab;
      this.refresh();
    });

    tap(this.agentList, e => {
      const btn = e.target.closest('[data-agent]');
      if (!btn) return;
      const id = btn.dataset.agent;
      if (!AGENTS[id]) return;
      this.loadout.agent = id;
      // Cada personagem vem com o kit recomendado; depois dá para trocar à vontade.
      this.loadout.powers = { ...AGENTS[id].powers };
      this.refresh();
      this.save();
    });

    tap(this.powerSlots, e => {
      const btn = e.target.closest('[data-power]');
      if (!btn) return;
      const slot = btn.dataset.slot;
      const id = btn.dataset.power;
      if (!POWERS[id] || POWERS[id].slot !== slot) return;
      this.loadout.powers[slot] = id;
      this.refresh();
      this.save();
    });

    tap(this.weaponSlots, e => {
      const btn = e.target.closest('[data-weapon-slot]');
      if (!btn) return;
      this.weaponSlot = btn.dataset.weaponSlot;
      this.refresh();
    });

    tap(this.weaponList, e => {
      const btn = e.target.closest('[data-weapon]');
      if (!btn) return;
      const id = btn.dataset.weapon;
      if (!WEAPONS[id]) return;
      const other = this.weaponSlot === 'primary' ? 'secondary' : 'primary';
      if (this.loadout.weapons[other] === id) {
        this.loadout.weapons[other] = this.loadout.weapons[this.weaponSlot];
      }
      this.loadout.weapons[this.weaponSlot] = id;
      this.refresh();
      this.save();
    });

    tap(this.skinRow, e => {
      const btn = e.target.closest('[data-skin]');
      if (!btn) return;
      if (!SKINS[btn.dataset.skin]) return;
      this.loadout.skin = btn.dataset.skin;
      this.refresh();
      this.save();
    });
  }

  save() {
    saveLoadout(this.loadout);
  }

  show() {
    this.refresh();
    this.el.classList.add('show');
  }

  hide() {
    this.el.classList.remove('show');
  }

  start() {
    this.save();
    this.hide();
    if (this.onStart) this.onStart(this.loadout);
  }

  getLoadout() {
    return normalizeLoadout(this.loadout);
  }

  refresh() {
    const agent = AGENTS[this.loadout.agent];
    this.el.style.setProperty('--agent', agent.color);

    // Cabeçalho
    if (document.activeElement !== this.nameInput) this.nameInput.value = this.loadout.name;

    // Personagens
    this.agentList.innerHTML = AGENT_LIST.map(id => {
      const a = AGENTS[id];
      const on = id === this.loadout.agent ? ' on' : '';
      return `
        <button class="agent-card${on}" data-agent="${id}" style="--c:${a.color}">
          <b>${a.initial}</b>
          <span>${a.name}</span>
          <em>${a.role}</em>
        </button>
      `;
    }).join('');

    // Herói
    this.heroArt.style.setProperty('--c', agent.color);
    this.heroInitial.textContent = agent.initial;
    this.heroRole.textContent = agent.role;
    this.heroName.textContent = agent.name;
    this.heroDesc.textContent = agent.desc;
    this.heroStats.innerHTML = Object.entries(agent.stats).map(([k, v]) => `
      <div class="stat-row">
        <span>${k.toUpperCase()}</span>
        <i><b style="width:${v}%;background:${agent.color}"></b></i>
        <em>${v}</em>
      </div>
    `).join('');
    this.heroPassive.textContent = agent.passive;

    // Abas
    for (const btn of this.el.querySelectorAll('[data-tab]')) {
      btn.classList.toggle('on', btn.dataset.tab === this.tab);
    }
    this.el.querySelector('#tab-powers').hidden = this.tab !== 'powers';
    this.el.querySelector('#tab-arsenal').hidden = this.tab !== 'arsenal';

    this.renderPowers();
    this.renderArsenal();
    this.renderSummary();
  }

  renderPowers() {
    this.powerSlots.innerHTML = POWER_SLOTS.map(({ slot, label }) => {
      const current = this.loadout.powers[slot];
      // Object.values não carrega o id; usa as chaves do mapa.
      const chips = Object.keys(POWERS)
        .filter(id => POWERS[id].slot === slot)
        .map(id => {
          const p = POWERS[id];
          return `
            <button class="power-chip${id === current ? ' on' : ''}"
                    data-slot="${slot}" data-power="${id}" style="--c:${p.color}">
              <b>${p.icon}</b>
              <span>${p.name}</span>
              <em>${p.slot === 'x' ? `ULT · ${p.gain}%` : `${p.charges} CARGA${p.charges > 1 ? 'S' : ''}`}</em>
            </button>
          `;
        }).join('');
      return `
        <div class="power-slot">
          <div class="power-head"><span>${label}</span><b>${POWERS[current].name}</b></div>
          <div class="power-options">${chips}</div>
        </div>
      `;
    }).join('');
  }

  renderArsenal() {
    const w = this.loadout.weapons;
    this.weaponSlots.innerHTML = `
      <button class="weapon-slot${this.weaponSlot === 'primary' ? ' on' : ''}" data-weapon-slot="primary">
        <span>PRIMÁRIA</span><b>${WEAPONS[w.primary].name}</b><em>${TYPE_LABEL[WEAPONS[w.primary].type]}</em>
      </button>
      <button class="weapon-slot${this.weaponSlot === 'secondary' ? ' on' : ''}" data-weapon-slot="secondary">
        <span>SECUNDÁRIA</span><b>${WEAPONS[w.secondary].name}</b><em>${TYPE_LABEL[WEAPONS[w.secondary].type]}</em>
      </button>
    `;

    this.weaponList.innerHTML = WEAPON_LIST.map(id => {
      const def = WEAPONS[id];
      const active = w[this.weaponSlot] === id;
      return `
        <button class="weapon-card${active ? ' on' : ''}" data-weapon="${id}" style="--c:#${def.color.toString(16).padStart(6, '0')}">
          <div class="weapon-top"><b>${def.name}</b><em>${TYPE_LABEL[def.type]}</em></div>
          <div class="weapon-stats">
            <span>DANO <b>${def.damage}</b></span>
            <span>PENTE <b>${def.mag}</b></span>
            <span>CADÊNCIA <b>${(1 / def.rate).toFixed(1)}/s</b></span>
          </div>
          <p>${def.desc}</p>
        </button>
      `;
    }).join('');

    this.skinRow.innerHTML = `
      <span class="skin-label">SKIN DA ARMA</span>
      ${SKIN_LIST.map(id => {
        const s = SKINS[id];
        return `<button class="skin-chip${this.loadout.skin === id ? ' on' : ''}"
                        data-skin="${id}" style="--c:${s.css}">${s.name}</button>`;
      }).join('')}
    `;
  }

  renderSummary() {
    const agent = AGENTS[this.loadout.agent];
    const p = this.loadout.powers;
    const w = this.loadout.weapons;
    this.summary.innerHTML = `
      <div class="sum-agent" style="--c:${agent.color}"><b>${agent.initial}</b><span>${agent.name}<em>${agent.role}</em></span></div>
      <div class="sum-powers">
        <span>${POWERS[p.q].icon} ${POWERS[p.q].name}</span>
        <span>${POWERS[p.e].icon} ${POWERS[p.e].name}</span>
        <span>${POWERS[p.x].icon} ${POWERS[p.x].name}</span>
      </div>
      <div class="sum-guns"><span>${WEAPONS[w.primary].name}</span><i>+</i><span>${WEAPONS[w.secondary].name}</span></div>
    `;
  }
}
