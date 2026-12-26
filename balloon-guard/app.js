/* Balloon Guard - App Shell */
(function () {
  'use strict';

  const NS = 'balloon-guard:v1:';
  const KEYS = {
    settings: NS + 'settings',
    lb:       NS + 'leaderboard',
    stats:    NS + 'stats',
    lastName: NS + 'lastName'
  };

  function lsGet(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : JSON.parse(v);
    } catch (e) { return fallback; }
  }
  function lsSet(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  function defaultSettings() {
    return {
      sfxVol: 0.8,
      haptics: true,
      reducedMotion: false,
      sensitivity: 1.0,
      shieldSize: 'normal'
    };
  }

  const state = {
    settings: null,
    leaderboard: [],
    stats: { highScore: 0, bestWaves: 0 },
    game: null,
    _hudTimer: null
  };

  function loadAll() {
    state.settings = Object.assign(defaultSettings(), lsGet(KEYS.settings, {}));
    const lb = lsGet(KEYS.lb, []);
    state.leaderboard = Array.isArray(lb) ? lb : [];
    state.stats = Object.assign({ highScore: 0, bestWaves: 0 }, lsGet(KEYS.stats, {}));
  }

  function saveAll() {
    lsSet(KEYS.settings, state.settings);
    lsSet(KEYS.lb, state.leaderboard);
    lsSet(KEYS.stats, state.stats);
  }

  const app = document.getElementById('app');
  const toastHost = document.getElementById('toastHost');

  function clearApp() {
    while (app.firstChild) app.removeChild(app.firstChild);
  }

  function el(tag, attrs, children) {
    const e = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        if (k === 'class') e.className = attrs[k];
        else if (k === 'html') e.innerHTML = attrs[k];
        else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]);
        else e.setAttribute(k, attrs[k]);
      }
    }
    if (children) {
      if (!Array.isArray(children)) children = [children];
      for (const c of children) {
        if (c === null || c === undefined) continue;
        if (typeof c === 'string') e.appendChild(document.createTextNode(c));
        else e.appendChild(c);
      }
    }
    return e;
  }

  function toast(msg) {
    if (!toastHost) return;
    const t = el('div', { class: 'toast', role: 'status' }, msg);
    toastHost.appendChild(t);
    setTimeout(() => t.classList.add('show'), 10);
    setTimeout(() => {
      t.classList.remove('show');
      setTimeout(() => t.remove(), 300);
    }, 3000);
  }

  function navigate(hash) {
    if (location.hash !== hash) location.hash = hash;
    else renderRoute();
  }

  function renderRoute() {
    const h = location.hash || '#menu';
    if (h === '#play')        return renderGame();
    if (h === '#settings')    return renderSettings();
    if (h === '#leaderboard') return renderLeaderboard();
    if (h === '#how-to')      return renderHowTo();
    return renderMenu();
  }
  window.addEventListener('hashchange', renderRoute);

  function topBar() {
    return el('div', { class: 'topbar' }, [
      el('div', { class: 'topbar-stat' }, [
        el('span', { class: 'tb-icon' }, '★'),
        el('span', null, String(state.stats.highScore || 0))
      ]),
      el('div', { class: 'topbar-stat' }, [
        el('span', { class: 'tb-icon' }, '▲'),
        el('span', null, String(state.stats.bestWaves || 0))
      ]),
      el('div', { class: 'topbar-actions' }, [
        el('button', { class: 'icon-btn', 'aria-label': 'Settings', onclick: () => navigate('#settings') }, '⚙'),
        el('button', { class: 'icon-btn', 'aria-label': 'Leaderboard', onclick: () => navigate('#leaderboard') }, '🏆'),
        el('button', { class: 'icon-btn', 'aria-label': 'How to play', onclick: () => navigate('#how-to') }, '?'),
        el('button', { class: 'icon-btn', 'aria-label': 'Exit', onclick: () => { location.href = '../'; } }, '🚪')
      ])
    ]);
  }

  function backHeader(title) {
    return el('div', { class: 'sub-header' }, [
      el('button', { class: 'icon-btn', 'aria-label': 'Back', onclick: () => navigate('#menu') }, '←'),
      el('h2', null, title)
    ]);
  }

  function renderMenu() {
    clearApp();
    document.body.classList.remove('in-game');
    const screen = el('div', { class: 'screen menu-screen', style: 'position:relative;overflow:hidden;' });

    // Живой фон меню на Canvas
    const bgWrap = el('div', {
      style: 'position:absolute;inset:0;pointer-events:none;opacity:0.45;'
    }, [el('canvas', { id: 'menuBgCanvas', style: 'width:100%;height:100%;display:block;' })]);
    screen.appendChild(bgWrap);

    const top = topBar();
    top.style.position = 'relative';
    top.style.zIndex = '2';
    screen.appendChild(top);

    const logo = el('div', {
      html: `<svg width="92" height="92" viewBox="0 0 96 96" fill="none" aria-hidden="true">
        <circle cx="48" cy="48" r="44" fill="rgba(56,189,248,0.1)" stroke="rgba(56,189,248,0.28)" stroke-width="1.5"/>
        <path d="M26 34 C34 23, 62 23, 70 34" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/>
        <circle cx="48" cy="21" r="6" fill="#ffffff" stroke="#38bdf8" stroke-width="2.5"/>
        <ellipse cx="48" cy="54" rx="15" ry="18" fill="#38bdf8"/>
        <ellipse cx="43" cy="48" rx="4" ry="6" fill="rgba(255,255,255,0.5)"/>
        <path d="M48 72 C48 77, 44 79, 45 84" stroke="rgba(255,255,255,0.6)" stroke-width="2.5" stroke-linecap="round"/>
      </svg>`,
      style: 'filter:drop-shadow(0 8px 20px rgba(56,189,248,0.25));'
    });

    const card = el('div', {
      style: 'position:relative;z-index:2;width:min(92%,360px);margin:auto;padding:26px 22px;border-radius:20px;background:rgba(15,23,42,0.72);border:1px solid rgba(255,255,255,0.12);backdrop-filter:blur(10px);display:flex;flex-direction:column;align-items:center;text-align:center;gap:14px;box-shadow:0 20px 40px rgba(0,0,0,0.35);'
    }, [
      logo,
      el('h1', { class: 'game-title-small', style: 'margin:0;letter-spacing:0.06em;' }, 'BALLOON GUARD'),
      el('p', { class: 'tagline-small', style: 'margin:0;opacity:0.8;' }, 'Protect the rising balloon.'),
      el('div', {
        style: 'display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border-radius:999px;background:rgba(56,189,248,0.14);border:1px solid rgba(56,189,248,0.35);font-weight:700;font-size:14px;'
      }, [
        el('span', { style: 'color:#38bdf8;' }, '★'),
        el('span', null, 'Best: ' + (state.stats.highScore || 0))
      ]),
      el('div', {
        class: 'pace-row',
        role: 'radiogroup',
        'aria-label': 'Shield size',
        style: 'width:100%;justify-content:center;flex-wrap:wrap;gap:6px;margin-top:4px;'
      }, [
        ...[['small', 'Hard'], ['normal', 'Normal'], ['large', 'Easy']].map(([val, lbl]) => {
          const on = (state.settings.shieldSize || 'normal') === val;
          return el('button', {
            class: 'pace-btn' + (on ? ' on' : ''),
            role: 'radio',
            'aria-checked': on ? 'true' : 'false',
            style: 'flex:1;min-width:84px;padding:8px 10px;',
            onclick: () => { state.settings.shieldSize = val; saveAll(); renderMenu(); }
          }, lbl);
        })
      ]),
      el('button', {
        class: 'btn-primary',
        style: 'width:100%;margin-top:6px;font-size:17px;padding:14px 24px;letter-spacing:0.06em;',
        onclick: () => navigate('#play')
      }, 'PLAY')
    ]);

    screen.appendChild(card);
    app.appendChild(screen);

    if (!state.game) state.game = new window.BalloonGuardGame();
    state.game.startPreview(document.getElementById('menuBgCanvas'));
  }

  function renderGame() {
    clearApp();
    document.body.classList.add('in-game');

    const screen = el('div', { class: 'screen game-screen' });
    const header = el('div', { class: 'game-header' }, [
      el('button', { class: 'icon-btn', 'aria-label': 'Back to menu', onclick: quitToMenu }, '←'),
      el('div', { class: 'hud' }, [
        el('div', null, [el('span', { class: 'hud-label' }, 'SCORE'), el('span', { id: 'hudScore', class: 'hud-val' }, '0')]),
        el('div', null, [el('span', { class: 'hud-label' }, 'BEST'), el('span', { id: 'hudBest', class: 'hud-val' }, String(state.stats.highScore || 0))]),
        el('div', null, [el('span', { class: 'hud-label' }, 'TIME'), el('span', { id: 'hudTime', class: 'hud-val' }, '0s')])
      ]),
      el('div', { class: 'hud-actions' }, [
        el('button', { class: 'icon-btn', 'aria-label': 'Pause', onclick: () => state.game && state.game.togglePause() }, '‖'),
        el('button', { class: 'icon-btn', id: 'soundBtn', 'aria-label': 'Toggle sound', onclick: toggleSound }, state.settings.sfxVol > 0 ? '♪' : '♪̸')
      ])
    ]);

    const canvasWrap = el('div', { class: 'canvas-wrap' }, [
      el('canvas', { id: 'gameCanvas', 'aria-label': 'Game canvas' })
    ]);

    const pauseOverlay = el('div', { class: 'pause-overlay hidden', id: 'pauseOverlay' }, [
      el('div', { class: 'pause-content' }, [
        el('h2', null, 'PAUSED'),
        el('div', { class: 'button-row' }, [
          el('button', { class: 'btn-primary', onclick: () => state.game && state.game.togglePause() }, 'RESUME'),
          el('button', { class: 'btn-secondary', onclick: quitToMenu }, 'QUIT')
        ])
      ])
    ]);

    screen.appendChild(header);
    screen.appendChild(canvasWrap);
    screen.appendChild(pauseOverlay);
    app.appendChild(screen);

    const hudScore = document.getElementById('hudScore');
    const hudBest = document.getElementById('hudBest');
    const hudTime = document.getElementById('hudTime');

    if (!state.game) state.game = new window.BalloonGuardGame();
    const g = state.game;
    g.setSettings(state.settings);
    g.onScoreChange = (s) => {
      if (hudScore) hudScore.textContent = String(s);
      if (hudBest && s > (state.stats.highScore || 0)) hudBest.textContent = String(s);
    };
    g.onPaused = () => pauseOverlay.classList.remove('hidden');
    g.onResumed = () => pauseOverlay.classList.add('hidden');
    g.onQuit = quitToMenu;
    g.onGameOver = (r) => handleGameOver(r);

    g.attach(document.getElementById('gameCanvas'));
    g.startGame();

    if (state._hudTimer) clearInterval(state._hudTimer);
    state._hudTimer = setInterval(() => {
      if (g && hudTime) hudTime.textContent = g.elapsedSec + 's';
    }, 250);
  }

  function quitToMenu() {
    if (state._hudTimer) { clearInterval(state._hudTimer); state._hudTimer = null; }
    if (state.game) {
      state.game.detach();
      state.game.state = 'menu';
    }
    navigate('#menu');
  }

  function toggleSound() {
    state.settings.sfxVol = state.settings.sfxVol > 0 ? 0 : 0.8;
    if (state.game) state.game.setSettings(state.settings);
    saveAll();
    const btn = document.getElementById('soundBtn');
    if (btn) btn.textContent = state.settings.sfxVol > 0 ? '♪' : '♪̸';
  }

  function handleGameOver(r) {
    if (state._hudTimer) { clearInterval(state._hudTimer); state._hudTimer = null; }
    const isNewBest = r.score > (state.stats.highScore || 0);
    if (isNewBest) state.stats.highScore = r.score;
    if (r.waves > (state.stats.bestWaves || 0)) state.stats.bestWaves = r.waves;
    saveAll();

    const overlay = el('div', { class: 'modal-overlay', role: 'dialog', 'aria-label': 'Game Over' });
    const content = el('div', {
      class: 'modal-content',
      style: 'width:min(92%,360px);box-sizing:border-box;padding:24px 18px;'
    }, [
      el('h2', { style: 'margin-bottom:10px;' }, 'BALLOON POPPED!'),
      isNewBest ? el('div', { class: 'mc-row coins' }, 'NEW HIGH SCORE!') : null,
      el('div', { class: 'mc-row' }, 'Score: ' + r.score),
      el('div', { class: 'mc-row' }, 'Best: ' + state.stats.highScore),
      el('div', { class: 'mc-row' }, 'Waves: ' + r.waves),
      buildLeaderboardEntryBox(r),
      el('div', {
        class: 'button-row',
        style: 'display:flex;flex-wrap:wrap;justify-content:center;gap:8px;width:100%;margin-top:14px;'
      }, [
        el('button', {
          class: 'btn-primary',
          style: 'flex:1 1 55%;padding:12px 16px;',
          onclick: () => { overlay.remove(); renderGame(); }
        }, 'PLAY AGAIN'),
        el('button', {
          class: 'btn-secondary',
          style: 'flex:1 1 35%;padding:12px 14px;',
          onclick: () => { overlay.remove(); quitToMenu(); }
        }, 'MENU')
      ])
    ]);
    overlay.appendChild(content);
    app.appendChild(overlay);
  }

  function buildLeaderboardEntryBox(r) {
    if (r.score <= 0) return null;
    if (state.leaderboard.length >= 10 && r.score <= state.leaderboard[state.leaderboard.length - 1].score) {
      return null;
    }
    const wrap = el('div', {
      class: 'new-best',
      style: 'width:100%;box-sizing:border-box;padding:12px;margin-top:10px;'
    });
    wrap.appendChild(el('div', { class: 'new-best-label' }, 'NEW LEADERBOARD ENTRY!'));

    const row = el('div', {
      style: 'display:flex;justify-content:center;align-items:center;gap:8px;margin-top:8px;'
    });
    const input = el('input', {
      type: 'text',
      maxlength: '3',
      class: 'arcade-input',
      placeholder: '',
      'aria-label': '3-letter name',
      style: 'width:76px;text-align:center;margin:0;'
    });
    input.value = lsGet(KEYS.lastName, '');
    input.addEventListener('input', () => {
      input.value = input.value.toUpperCase().replace(/[^A-ZА-ЯЁ0-9]/g, '').slice(0, 3);
    });
    const saveBtn = el('button', {
      class: 'btn-secondary small',
      style: 'margin:0;padding:10px 16px;',
      onclick: () => {
        const name = input.value.trim();
        lsSet(KEYS.lastName, name);
        addLeaderboardEntry(name || '---', r);
        saveAll();
        wrap.innerHTML = '<div class="new-best-label">' + (name ? 'Saved as ' + name : 'Saved!') + '</div>';
      }
    }, 'SAVE');

    row.appendChild(input);
    row.appendChild(saveBtn);
    wrap.appendChild(row);
    return wrap;
  }

  function addLeaderboardEntry(name, r) {
    const entry = { name, score: r.score, waves: r.waves, time: r.timeSec };
    try {
      if (window.MGIdentity) {
        entry.playerId = MGIdentity.uuid();
        const dn = MGIdentity.name();
        if (dn) entry.displayName = dn;
      }
    } catch (e) {}

    state.leaderboard.push(entry);
    state.leaderboard.sort((a, b) => b.score - a.score || b.waves - a.waves);
    state.leaderboard = state.leaderboard.slice(0, 10);

    try {
      if (window.MGRemote && MGRemote.enabled()) {
        MGRemote.submit('balloon-guard', 'endless', {
          name,
          score: r.score,
          detail: r.waves + ' waves • ' + r.timeSec + 's',
          payload: { waves: r.waves, time: r.timeSec }
        }).catch(() => {});
      }
    } catch (e) {}
  }

  function shareResult(r) {
    if (!window.MGShare) return;
    const name = (window.MGIdentity && MGIdentity.name()) || lsGet(KEYS.lastName, '') || 'Anonymous';
    MGShare.share({
      gameTitle: 'Balloon Guard',
      subtitle: 'Endless survival',
      score: r.score,
      name,
      detail: r.waves + ' waves • ' + r.timeSec + 's',
      url: location.origin + location.pathname,
      accent: '#38bdf8', bg1: '#0f172a', bg2: '#1e293b'
    });
  }
  function renderLeaderboard() {
    clearApp();
    document.body.classList.remove('in-game');
    const screen = el('div', { class: 'screen sub-screen' });
    screen.appendChild(backHeader('LEADERBOARD'));
    const body = el('div', { class: 'sub-body' });

    const remoteOn = !!(window.MGRemote && MGRemote.enabled());
    const localSection = el('div', { class: 'lb-local' });
    const globalSection = el('div', { class: 'lb-global' });

    if (remoteOn) {
      const tabs = el('div', { class: 'lb-tabs' });
      const lBtn = el('button', { class: 'btn-secondary small active', onclick: () => switchTab('local') }, 'LOCAL');
      const gBtn = el('button', { class: 'btn-secondary small', onclick: () => switchTab('global') }, 'GLOBAL');
      tabs.appendChild(lBtn);
      tabs.appendChild(gBtn);
      body.appendChild(tabs);

      function switchTab(mode) {
        lBtn.classList.toggle('active', mode === 'local');
        gBtn.classList.toggle('active', mode === 'global');
        localSection.style.display = mode === 'local' ? '' : 'none';
        globalSection.style.display = mode === 'global' ? '' : 'none';
        if (mode === 'global') {
          globalSection.innerHTML = '';
          globalSection.appendChild(el('div', { class: 'lb-row' }, [el('span', null, 'Loading…'), el('span', null, '')]));
          MGRemote.top('balloon-guard', 'endless', { limit: 10 }).then((rows) => {
            globalSection.innerHTML = '';
            if (!rows || !rows.length) {
              globalSection.appendChild(el('div', { class: 'lb-row' }, [el('span', null, 'No global scores yet.'), el('span', null, '')]));
              return;
            }
            rows.forEach((e, idx) => {
              globalSection.appendChild(el('div', { class: 'lb-row' }, [
                el('span', null, (idx + 1) + '. ' + (e.display_name || '???')),
                el('span', null, e.score + ' pts')
              ]));
            });
          });
        }
      }
    }

    localSection.appendChild(el('h3', null, 'Top 10 Local'));
    if (!state.leaderboard.length) {
      localSection.appendChild(el('div', { class: 'lb-row' }, [el('span', null, 'No scores yet.'), el('span', null, '')]));
    } else {
      state.leaderboard.forEach((e, idx) => {
        localSection.appendChild(el('div', { class: 'lb-row' }, [
          el('span', null, (idx + 1) + '. ' + (e.displayName || e.name)),
          el('span', null, e.score + ' pts · ' + (e.waves || 0) + 'w')
        ]));
      });
    }

    body.appendChild(localSection);
    if (remoteOn) { globalSection.style.display = 'none'; body.appendChild(globalSection); }
    screen.appendChild(body);
    app.appendChild(screen);
  }

  function renderSettings() {
    clearApp();
    document.body.classList.remove('in-game');
    const screen = el('div', { class: 'screen sub-screen' });
    screen.appendChild(backHeader('SETTINGS'));
    const body = el('div', { class: 'sub-body' });

    const sfxRow = el('div', { class: 'setting-row' }, [el('label', null, 'SFX volume')]);
    const sfxIn = el('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(state.settings.sfxVol) });
    sfxIn.addEventListener('input', () => { state.settings.sfxVol = parseFloat(sfxIn.value); saveAll(); });
    sfxRow.appendChild(sfxIn);
    body.appendChild(sfxRow);

    const sensRow = el('div', { class: 'setting-row' }, [el('label', null, 'Sensitivity')]);
    const sensIn = el('input', { type: 'range', min: '0.5', max: '2', step: '0.05', value: String(state.settings.sensitivity) });
    sensIn.addEventListener('input', () => { state.settings.sensitivity = parseFloat(sensIn.value); saveAll(); });
    sensRow.appendChild(sensIn);
    body.appendChild(sensRow);

    [['Haptics', 'haptics'], ['Reduced motion', 'reducedMotion']].forEach(([label, key]) => {
      const row = el('div', { class: 'setting-row' }, [el('label', null, label)]);
      const btn = el('button', {
        class: 'toggle' + (state.settings[key] ? ' on' : ''),
        'aria-pressed': state.settings[key] ? 'true' : 'false',
        onclick: () => {
          state.settings[key] = !state.settings[key];
          btn.classList.toggle('on', state.settings[key]);
          btn.textContent = state.settings[key] ? 'ON' : 'OFF';
          saveAll();
        }
      }, state.settings[key] ? 'ON' : 'OFF');
      row.appendChild(btn);
      body.appendChild(row);
    });

    if (window.MGTheme) {
      const THEME_KEY = NS + 'theme';
      const row = el('div', { class: 'setting-row' }, [el('label', null, 'Theme')]);
      const group = el('div', { class: 'theme-toggle', role: 'radiogroup', 'aria-label': 'Theme' });
      const cur = MGTheme.get(THEME_KEY) || 'system';
      const btns = [['light', 'Light'], ['dark', 'Dark'], ['system', 'Auto']].map(([pref, lbl]) => {
        const b = el('button', {
          type: 'button',
          'aria-pressed': pref === cur ? 'true' : 'false',
          onclick: () => {
            MGTheme.set(pref, THEME_KEY);
            btns.forEach((x, i) => x.setAttribute('aria-pressed', ['light', 'dark', 'system'][i] === pref ? 'true' : 'false'));
          }
        }, lbl);
        group.appendChild(b);
        return b;
      });
      row.appendChild(group);
      body.appendChild(row);
    }

    if (window.MGIdentity) {
      body.appendChild(el('h3', { class: 'lb-h4' }, 'PLAYER'));
      const nameRow = el('div', { class: 'setting-row' }, [el('label', { for: 'mg-player-name' }, 'Your name')]);
      const nameIn = el('input', {
        type: 'text', id: 'mg-player-name', maxlength: '24',
        placeholder: 'Anonymous', value: MGIdentity.name() || ''
      });
      nameIn.addEventListener('input', () => MGIdentity.setName(nameIn.value));
      nameRow.appendChild(nameIn);
      body.appendChild(nameRow);
    }

    body.appendChild(el('button', {
      class: 'btn-secondary danger',
      onclick: () => {
        if (confirm('Reset ALL progress, settings, leaderboards?')) {
          for (const k in KEYS) try { localStorage.removeItem(KEYS[k]); } catch (e) {}
          loadAll();
          toast('Progress reset.');
          navigate('#menu');
        }
      }
    }, 'RESET PROGRESS'));

    screen.appendChild(body);
    app.appendChild(screen);
  }

  function renderHowTo() {
    clearApp();
    document.body.classList.remove('in-game');
    const screen = el('div', { class: 'screen sub-screen' });
    screen.appendChild(backHeader('HOW TO PLAY'));
    const body = el('div', { class: 'sub-body howto' }, [
      el('p', null, 'Move the shield with finger or mouse to push falling blocks away from the balloon.'),
      el('p', null, 'Pause: P. Quit to menu: Esc.')
    ]);
    screen.appendChild(body);
    app.appendChild(screen);
  }

  function init() {
    if (window.MGTheme) MGTheme.init(NS + 'theme');
    loadAll();
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => navigator.serviceWorker.register('service-worker.js').catch(() => {}));
    }
    if (!location.hash) location.hash = '#menu';
    renderRoute();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
