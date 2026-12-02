/* PIXEL FORGE — состояние, UI, коллекция, досье, экспорт, Capacitor.
   Полная версия: исправлены перетаскивание, чекбоксы, тосты, импорт и память observer'а. */
(function () {
  'use strict';

  var PF = window.PF, D = PF.DATA, H = PF.HERO, PX = PF.PIXEL, SFX = PF.SFX;
  var clamp = PF.clamp, rgba = PF.rgba, hashStr = PF.hashStr, randomSeed = PF.randomSeed;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var icon = function (id) { return '<svg class="ic" aria-hidden="true"><use href="#i-' + id + '"/></svg>'; };
  var num = function (v, fb) { return (typeof v === 'number' && isFinite(v)) ? v : fb; };
  var cint = function (v, a, b, fb) {
    v = (typeof v === 'number' && isFinite(v)) ? Math.round(v) : fb;
    return v < a ? a : (v > b ? b : v);
  };

  var CLS = {}, EL = {}, BIO = {};
  D.classes.forEach(function (c) { CLS[c.id] = c; });
  D.elements.forEach(function (e) { EL[e.id] = e; });
  D.biomes.forEach(function (b) { BIO[b.id] = b; });

  var DENS = [64, 80, 96, 112, 128];
  var ACTION_RU = { idle: 'покой', walk: 'ходьба', attack: 'атака', cast: 'каст' };
  var MAX_ROSTER = 600;

  /* ─────────── хранилище ─────────── */
  var KEY = {
    heroes: 'pf.heroes.v1', looks: 'pf.looks.v1', names: 'pf.names.v1',
    views: 'pf.views.v1', set: 'pf.settings.v1', meta: 'pf.meta.v1'
  };
  function load(k, fb) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }

  var DEF = {
    theme: 'forge', density: 2, speed: 1, glow: 60, particles: 60, spriteScale: 6, volume: 50,
    outline: true, guides: false, crt: true, soft: true, autosave: true, sound: true, ambience: false,
    bias: 35, action: 'idle', cls: '', el: '', biome: '', seed: ''
  };

  var state = {
    view: 'forge', heroes: [], current: null, batch: [],
    filters: { q: '', rarity: [], cls: 'all', el: 'all', fav: false },
    sort: 'new', page: 1, pageSize: 24, selection: new Set(), views: [], activeView: null,
    settings: Object.assign({}, DEF), forged: 0, tested: 0, drawerId: null, undo: null, idSet: new Set()
  };
  var reg = { looks: new Set(), names: new Set() };
  var saveTimer = null, storageWarned = false;

  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      var ok = save(KEY.heroes, state.heroes.slice(0, MAX_ROSTER));
      save(KEY.looks, Array.from(reg.looks).slice(-20000));
      save(KEY.names, Array.from(reg.names).slice(-20000));
      save(KEY.views, state.views);
      save(KEY.set, state.settings);
      save(KEY.meta, { forged: state.forged, tested: state.tested, inited: true });
      if (!ok && !storageWarned) {
        storageWarned = true;
        toast('Хранилище устройства переполнено — часть данных не сохранится', 'warn');
      }
    }, 250);
  }

  function reindex() { state.idSet = new Set(state.heroes.map(function (h) { return h.id; })); }
  function isSaved(id) { return state.idSet.has(id); }
  function byIdHero(id) {
    for (var i = 0; i < state.heroes.length; i++) if (state.heroes[i].id === id) return state.heroes[i];
    return null;
  }

  /* ─────────── приведение героя к рабочей структуре ─────────── */
  function calcPower(st) {
    return Math.round(st.hp * .12 + st.atk * 2.2 + st.def * 1.6 + st.spd * 1.4 + st.crit * 8 + st.luck * 3);
  }
  function normalizeHero(h) {
    if (!h || typeof h !== 'object' || !h.look || !h.stats) return null;
    if (!CLS[h.cls] || !EL[h.el] || !BIO[h.biome]) return null;
    var L = h.look, cls = CLS[h.cls];
    if (!D.weapons[L.weapon]) L.weapon = cls.weapons[0];
    if (['heavy', 'medium', 'light', 'robe'].indexOf(L.armor) < 0) L.armor = cls.armor;
    if (D.helms.indexOf(L.helm) < 0) L.helm = 'none';
    L.skin = cint(L.skin, 0, D.skins.length - 1, 0);
    L.hair = cint(L.hair, 0, D.hairStyles.length - 1, 0);
    L.hairColor = cint(L.hairColor, 0, D.hairColors.length - 1, 0);
    L.eyes = cint(L.eyes, 0, D.eyeColors.length - 1, 0);
    L.armorPal = cint(L.armorPal, 0, D.armorPals.length - 1, 0);
    L.plate = cint(L.plate, 2, 5, 3);
    L.pauldron = cint(L.pauldron, 0, 3, 1);
    L.cape = cint(L.cape, 0, 4, 0);
    L.bladeLen = cint(L.bladeLen, 7, 13, 9);
    L.height = cint(L.height, 20, 24, 22);
    L.headW = cint(L.headW, 7, 9, 8);
    L.build = Math.round(clamp(num(L.build, 1), .9, 1.12) * 100) / 100;
    ['scar', 'patch', 'beard', 'glowEyes', 'horns', 'halo', 'wings'].forEach(function (k) { L[k] = L[k] ? 1 : 0; });

    h.rarity = cint(h.rarity, 0, D.rarities.length - 1, 0);
    h.level = cint(h.level, 1, 60, 1);
    D.statMeta.forEach(function (m) {
      h.stats[m.k] = cint(h.stats[m.k], 1, 99999, 10);
    });
    h.power = cint(h.power, 1, 999999, calcPower(h.stats));

    h.skills = (Array.isArray(h.skills) ? h.skills : []).filter(function (s) { return s && s.name; })
      .slice(0, 6).map(function (s) {
        return {
          name: String(s.name).slice(0, 60), type: String(s.type || 'Удар').slice(0, 20),
          desc: String(s.desc || '').slice(0, 240), cost: cint(s.cost, 0, 9, 2)
        };
      });
    if (!h.skills.length) h.skills = [{ name: 'Удар', type: 'Удар', desc: 'Базовая атака по одной цели.', cost: 1 }];

    h.traits = (Array.isArray(h.traits) ? h.traits : []).map(String).slice(0, 4);
    h.tags = (Array.isArray(h.tags) ? h.tags : []).map(function (t) { return String(t).slice(0, 20); }).slice(0, 6);
    h.notes = typeof h.notes === 'string' ? h.notes.slice(0, 240) : '';
    h.name = String(h.name || 'Безымянный').slice(0, 40);
    h.title = String(h.title || 'Без титула').slice(0, 60);
    h.lore = String(h.lore || '').slice(0, 400);
    h.seed = String(h.seed || 'IMPORT').slice(0, 40);
    h.lookKey = String(h.lookKey || [h.cls, h.el, h.biome, h.rarity, L.skin, L.hair, L.hairColor, L.eyes,
      L.armorPal, L.plate, L.pauldron, L.helm, L.cape, L.weapon, L.bladeLen, L.build, L.height, L.headW].join('.'));
    h.lookHash = String(h.lookHash || hashStr(h.lookKey));
    h.id = String(h.id || ('h' + hashStr(h.lookKey + '|' + h.name)));
    h.code = String(h.code || h.id.replace(/^h/, '').slice(0, 6)).toUpperCase();
    h.genome = String(h.genome || (h.seed + '/' + h.cls + '-' + h.el + '-' + h.rarity));
    h.createdAt = num(h.createdAt, Date.now());
    h.fav = !!h.fav;
    h.variant = cint(h.variant, 0, 9999, 0);
    h.stars = cint(h.stars, 0, 60, 22);
    h.moon = h.moon ? 1 : 0;
    h.moonX = cint(h.moonX, 10, 86, 40);
    h.moonY = cint(h.moonY, 8, 40, 20);
    return h;
  }

  /* ─────────── опции рендера ─────────── */
  function opts(extra) {
    var s = state.settings;
    return Object.assign({
      grid: DENS[cint(s.density, 0, 4, 2)], scale: 4, glow: s.glow / 100, particles: s.particles,
      outline: s.outline, crt: s.crt, guides: s.guides, spriteScale: s.spriteScale, action: s.action
    }, extra || {});
  }

  /* ─────────── тосты и модалка ─────────── */
  function toast(msg, kind, action) {
    var box = $('#toasts');
    if (!box) return;
    while (box.children.length > 3) box.removeChild(box.firstChild);
    var t = document.createElement('div');
    t.className = 'toast ' + (kind || '');
    t.innerHTML = '<span>' + esc(msg) + '</span>';
    var timer;
    function dismiss() {
      clearTimeout(timer);
      t.classList.add('out');
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 260);
    }
    if (action) {
      var b = document.createElement('button');
      b.className = 'toast-act';
      b.textContent = action.label;
      b.addEventListener('click', function () { action.fn(); dismiss(); });
      t.appendChild(b);
    }
    box.appendChild(t);
    timer = setTimeout(dismiss, action ? 8000 : 3400);
  }

  var modalCb = null;
  function modal(o) {
    $('#modalTitle').textContent = o.title || '';
    $('#modalText').textContent = o.text || '';
    var inp = $('#modalInput');
    if (o.input !== undefined) { inp.hidden = false; inp.value = o.input; } else { inp.hidden = true; }
    $('#modalOk').textContent = o.ok || 'ОК';
    $('#modalScrim').hidden = false;
    modalCb = o.onOk || null;
    setTimeout(function () { (o.input !== undefined ? inp : $('#modalOk')).focus(); }, 40);
  }
  function closeModal() { $('#modalScrim').hidden = true; modalCb = null; }
  function modalOpen() { return !$('#modalScrim').hidden; }

  /* ─────────── генерация ─────────── */
  function register(h) { reg.looks.add(h.lookHash); reg.names.add(h.name); }

  function seedStarters() {
    var rar = [4, 3, 2, 5, 1, 3, 2, 0, 4, 2, 1, 3];
    for (var i = 0; i < 12; i++) {
      var h = H.forge({ seed: 'START-' + (i + 1), bias: 30, forceRarity: rar[i] }, reg);
      h.createdAt = Date.now() - (12 - i) * 60000;
      h.fav = (i === 0 || i === 3);
      register(h);
      state.heroes.push(normalizeHero(h));
    }
    state.forged += 12;
    reindex();
  }

  function pushToRoster(h) {
    if (isSaved(h.id)) return false;
    state.heroes.unshift(h);
    if (state.heroes.length > MAX_ROSTER) state.heroes.length = MAX_ROSTER;
    reindex();
    return true;
  }

  function doForge(n) {
    SFX.resume(); SFX.forge();
    var s = state.settings, locks = { cls: s.cls, el: s.el, biome: s.biome };
    var results = [], warned = false, i;
    for (i = 0; i < n; i++) {
      var h = H.forge({ locks: locks, bias: s.bias, seed: i === 0 ? s.seed : '' }, reg);
      if (h.variant > 0 && i === 0 && !warned) {
        warned = true;
        toast('Сид уже занят — создан вариант #' + (h.variant + 1), 'warn');
      }
      register(h);
      results.push(normalizeHero(h));
    }
    state.forged += n;
    state.current = results[0];
    state.batch = n > 1 ? results : [];
    if (s.autosave) results.forEach(pushToRoster);

    PX.invalidate(state.current.id);
    renderStage(true); renderBatch(); renderRoster(); updateMeters(); persist();

    var best = results.reduce(function (a, h) { return Math.max(a, h.rarity); }, 0);
    SFX.reveal(best);
    if (n > 1) toast('Призыв ×10 · лучший: ' + D.rarities[best].name.toLowerCase(), 'ok');
  }

  function saveCurrent() {
    var h = state.current;
    if (!h) return;
    if (isSaved(h.id)) { toast('Герой уже в отряде', 'warn'); return; }
    pushToRoster(h);
    renderStage(false); renderRoster(); updateMeters(); persist(); SFX.save();
    toast(h.name + ' — в отряде', 'ok');
  }

  /* ─────────── карточка на сцене ─────────── */
  function statHTML(h) {
    return D.statMeta.map(function (m) {
      var v = h.stats[m.k], p = Math.round(clamp(v / m.max, 0, 1) * 100);
      return '<div class="stat" data-pat="' + m.pat + '">' +
        '<span class="stat-l">' + m.label + '</span>' +
        '<span class="stat-v">' + v + (m.k === 'crit' ? '%' : '') + '</span>' +
        '<span class="bar" style="--c:' + m.color + '"><i style="width:' + p + '%"></i></span></div>';
    }).join('');
  }

  function renderStage(reveal) {
    var h = state.current;
    if (!h) return;
    var rar = D.rarities[h.rarity], cls = CLS[h.cls], el = EL[h.el], bio = BIO[h.biome];
    var card = $('#heroCard');
    card.dataset.rarity = rar.id;
    card.style.setProperty('--rarity', rar.color);
    card.style.setProperty('--rarity-soft', rgba(rar.color, .2));
    $('#rarityStars').textContent = '★'.repeat(rar.stars);
    $('#rarityName').textContent = rar.name;
    $('#cardCode').textContent = '#' + h.code;
    $('#heroName').textContent = h.name;
    $('#heroEpithet').textContent = h.title;
    $('#clsChip').innerHTML = '<i style="background:' + cls.accent + ';color:' + cls.accent + '"></i>' + esc(cls.name);
    $('#elChip').innerHTML = '<i style="background:' + el.color + ';color:' + el.color + '"></i>' + esc(el.name);
    $('#biomeChip').textContent = bio.name;
    $('#heroMeta').innerHTML =
      '<span>Ур. <b>' + h.level + '</b></span><span>Сила <b>' + h.power + '</b></span>' +
      '<span>' + esc(D.weapons[h.look.weapon].name) + '</span><span>' + esc(cls.role) + '</span>';
    $('#statBars').innerHTML = statHTML(h);
    $('#skillList').innerHTML = h.skills.map(function (s) {
      return '<li><b>' + esc(s.name) + '</b><em>' + esc(s.type) + ' · ' + s.cost + ' маны</em><p>' + esc(s.desc) + '</p></li>';
    }).join('');
    $('#traitRow').innerHTML = h.traits.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('');
    $('#heroLore').textContent = h.lore;
    $('#genomeRow').innerHTML = '<code>' + esc(h.genome) + '</code>';
    $('#dockLabel').textContent = ACTION_RU[state.settings.action] || 'покой';

    var saved = isSaved(h.id), sb = $('#saveBtn');
    sb.disabled = saved;
    sb.innerHTML = saved ? icon('check') + ' В отряде' : icon('plus') + ' В отряд <kbd>S</kbd>';
    $('#favBtn').setAttribute('aria-pressed', h.fav ? 'true' : 'false');

    if (reveal) {
      card.classList.remove('revealing', 'shake');
      void card.offsetWidth;
      card.classList.add('revealing');
      if (!state.settings.soft) {
        card.classList.add('shake');
        var bl = $('#bloom');
        bl.classList.remove('go'); void bl.offsetWidth; bl.classList.add('go');
      }
    }
  }

  function renderBatch() {
    var card = $('#batchCard'), box = $('#batch');
    if (!state.batch.length) { card.hidden = true; box.innerHTML = ''; return; }
    card.hidden = false;
    box.innerHTML = state.batch.map(function (h, i) {
      var r = D.rarities[h.rarity];
      return '<button data-batch="' + i + '" style="--rc:' + r.color + ';animation-delay:' + (i * 45) + 'ms" title="' + esc(h.name) + '">' +
        '<canvas width="96" height="112"></canvas><i>' + r.short + '</i></button>';
    }).join('');
    $$('canvas', box).forEach(function (c, i) { PX.thumb(c, state.batch[i]); });
    $('#batchSave').hidden = !!state.settings.autosave;
  }

  /* ─────────── коллекция ─────────── */
  function visible() {
    var f = state.filters, q = f.q.trim().toLowerCase();
    var list = state.heroes.filter(function (h) {
      if (f.fav && !h.fav) return false;
      if (f.cls !== 'all' && h.cls !== f.cls) return false;
      if (f.el !== 'all' && h.el !== f.el) return false;
      if (f.rarity.length && f.rarity.indexOf(h.rarity) < 0) return false;
      if (!q) return true;
      var hay = [h.name, h.title, CLS[h.cls].name, EL[h.el].name, BIO[h.biome].name, h.notes,
        h.tags.join(' '), h.traits.join(' '),
        h.skills.map(function (s) { return s.name; }).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
    var s = state.sort;
    if (s === 'power') list.sort(function (a, b) { return b.power - a.power; });
    else if (s === 'rarity') list.sort(function (a, b) { return b.rarity - a.rarity || b.power - a.power; });
    else if (s === 'name') list.sort(function (a, b) { return a.name.localeCompare(b.name); });
    else if (s === 'new') list.sort(function (a, b) { return b.createdAt - a.createdAt; });
    return list;
  }

  var thumbObserver = null;
  function ensureObserver() {
    if (thumbObserver || !('IntersectionObserver' in window)) return;
    thumbObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var c = en.target, h = byIdHero(c.dataset.id);
        if (h) { try { PX.thumb(c, h); } catch (e) {} }
        thumbObserver.unobserve(c);
      });
    }, { rootMargin: '280px' });
  }

  function renderRoster() {
    var list = visible(), grid = $('#grid');
    var slice = list.slice(0, state.page * state.pageSize);

    $('#rosterCount').textContent = state.heroes.length;
    $('#rosterCount2').textContent = state.heroes.length;
    $('#emptyState').hidden = list.length > 0;
    $('#loadMore').hidden = slice.length >= list.length;
    $('#loadMore').textContent = 'Показать ещё (' + Math.max(0, list.length - slice.length) + ')';
    $('#rosterHint').textContent = 'найдено ' + list.length + ' из ' + state.heroes.length +
      (state.sort === 'manual' ? ' · тяни за ⠿ — порядок сохранится' : ' · для перетаскивания выбери «Ручной порядок»');

    if (thumbObserver) thumbObserver.disconnect();

    grid.innerHTML = slice.map(function (h, i) {
      var r = D.rarities[h.rarity], sel = state.selection.has(h.id);
      return '<article class="rcard' + (sel ? ' is-sel' : '') + '" data-id="' + esc(h.id) + '" style="--rarity:' + r.color +
        ';animation-delay:' + Math.min(i * 18, 300) + 'ms">' +
        '<label class="rcard-check"><input type="checkbox" data-act="select"' + (sel ? ' checked' : '') + ' aria-label="Выбрать героя"></label>' +
        '<button class="rcard-fav" data-act="fav" aria-pressed="' + (h.fav ? 'true' : 'false') + '" aria-label="В избранное">' + icon('star') + '</button>' +
        '<div class="rcard-art"><canvas width="96" height="112" data-id="' + esc(h.id) + '"></canvas></div>' +
        '<div class="rcard-info"><b>' + esc(h.name) + '</b><span>' + esc(CLS[h.cls].name) + ' · ' + esc(EL[h.el].name) + '</span>' +
        '<div class="rcard-meta"><i class="rar">' + r.short + '</i><span>Ур.' + h.level + '</span><span class="pow">' + h.power + '</span></div></div>' +
        '<div class="rcard-tools">' +
        '<button data-act="open" aria-label="Открыть досье">' + icon('open') + '</button>' +
        '<button data-act="drag" class="drag-handle" aria-label="Перетащить">' + icon('drag') + '</button>' +
        '<button data-act="del" aria-label="Удалить">' + icon('trash') + '</button>' +
        '</div></article>';
    }).join('');

    ensureObserver();
    $$('canvas[data-id]', grid).forEach(function (c) {
      if (thumbObserver) thumbObserver.observe(c);
      else { var h = byIdHero(c.dataset.id); if (h) PX.thumb(c, h); }
    });

    var all = list.length > 0 && list.every(function (h) { return state.selection.has(h.id); });
    var some = list.some(function (h) { return state.selection.has(h.id); });
    var sa = $('#selectAll');
    sa.checked = all;
    sa.indeterminate = !all && some;

    renderBulk(); renderViews();
  }

  function renderBulk() {
    var n = state.selection.size;
    $('#bulkBar').hidden = n === 0;
    $('#bulkCount').textContent = n;
  }

  function renderViews() {
    var row = $('#viewsRow');
    if (!state.views.length) { row.innerHTML = '<span class="hint">нет сохранённых видов</span>'; return; }
    row.innerHTML = state.views.map(function (v) {
      return '<span class="view-chip' + (state.activeView === v.id ? ' is-on' : '') + '" data-view-id="' + esc(v.id) + '">' +
        '<button data-act="apply-view" title="Применить">' + esc(v.name) + '</button>' +
        '<button data-act="del-view" aria-label="Удалить вид">×</button></span>';
    }).join('');
  }

  function deleteHeroes(ids) {
    var removed = [];
    ids.forEach(function (id) {
      var idx = state.heroes.findIndex(function (h) { return h.id === id; });
      if (idx >= 0) removed.push({ idx: idx, hero: state.heroes[idx] });
    });
    if (!removed.length) return;
    removed.slice().sort(function (a, b) { return b.idx - a.idx; })
      .forEach(function (r) { state.heroes.splice(r.idx, 1); });
    ids.forEach(function (id) { state.selection.delete(id); });
    if (state.drawerId && ids.indexOf(state.drawerId) >= 0) closeDrawer();
    reindex(); renderRoster(); renderStage(false); updateMeters(); persist(); SFX.remove();
    state.undo = removed;
    toast('Удалено: ' + removed.length, 'bad', {
      label: 'Отменить',
      fn: function () {
        removed.slice().sort(function (a, b) { return a.idx - b.idx; }).forEach(function (r) {
          state.heroes.splice(Math.min(r.idx, state.heroes.length), 0, r.hero);
        });
        if (state.heroes.length > MAX_ROSTER) state.heroes.length = MAX_ROSTER;
        reindex(); renderRoster(); renderStage(false); updateMeters(); persist();
        toast('Восстановлено: ' + removed.length, 'ok'); SFX.save();
      }
    });
  }

  /* ─────────── досье (drawer) ─────────── */
  var drawerHero = null;

  function openDrawer(id) {
    var h = byIdHero(id);
    if (!h) return;
    drawerHero = h; state.drawerId = id;
    var rar = D.rarities[h.rarity], cls = CLS[h.cls], el = EL[h.el];

    $('#drawerBody').innerHTML =
      '<div class="d-art" style="--rarity:' + rar.color + '"><canvas id="dPortrait" width="288" height="336"></canvas>' +
      '<div class="d-sprite"><canvas id="dSprite" width="240" height="240"></canvas></div></div>' +
      '<div class="d-title" style="--rarity:' + rar.color + '"><div><h3>' + esc(h.name) + '</h3><p>' + esc(h.title) + '</p></div>' +
      '<span class="chip" style="border-color:' + rar.color + ';color:' + rar.color + '">' + rar.short + ' ' + '★'.repeat(rar.stars) + '</span></div>' +
      '<div class="meta-row"><span>' + esc(cls.name) + '</span><span>' + esc(el.name) + '</span><span>' + esc(BIO[h.biome].name) + '</span>' +
      '<span>Ур. <b>' + h.level + '</b></span><span>Сила <b>' + h.power + '</b></span></div>' +
      '<div class="d-sect"><h4>Профиль статов</h4><div class="radar-wrap"><canvas id="dRadar"></canvas></div>' +
      '<div class="stats">' + statHTML(h) + '</div></div>' +
      '<div class="d-sect"><h4>Навыки</h4><ul class="skills">' + h.skills.map(function (s) {
        return '<li style="--rarity:' + rar.color + '"><b>' + esc(s.name) + '</b><em>' + esc(s.type) + ' · ' + s.cost + ' маны</em><p>' + esc(s.desc) + '</p></li>';
      }).join('') + '</ul><div class="traits">' + h.traits.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') + '</div>' +
      '<p class="lore">' + esc(h.lore) + '</p>' +
      (h.notes ? '<p class="tiny">Заметка: ' + esc(h.notes) + '</p>' : '') +
      (h.tags.length ? '<div class="traits">' + h.tags.map(function (t) { return '<span class="tag">#' + esc(t) + '</span>'; }).join('') + '</div>' : '') +
      '</div>' +
      '<div class="d-sect"><h4>Правка</h4><form class="edit-form" id="editForm">' +
      '<label>Имя<input type="text" id="eName" maxlength="32" value="' + esc(h.name) + '" required></label>' +
      '<label>Титул<input type="text" id="eTitle" maxlength="40" value="' + esc(h.title) + '"></label>' +
      '<label>Теги через запятую<input type="text" id="eTags" maxlength="80" value="' + esc(h.tags.join(', ')) + '"></label>' +
      '<label>Заметка<textarea id="eNotes" rows="2" maxlength="240">' + esc(h.notes) + '</textarea></label>' +
      '<button class="btn btn-accent" type="submit">' + icon('check') + 'Сохранить правки</button></form></div>' +
      '<div class="d-sect"><h4>Геном</h4><div class="genome"><code>' + esc(h.genome) + '</code></div>' +
      '<p class="tiny">Сид: ' + esc(h.seed) + ' · вариант #' + (h.variant + 1) + ' · создан ' +
      new Date(h.createdAt).toLocaleString('ru-RU') + '</p></div>' +
      '<div class="d-actions">' +
      '<button class="btn" data-d="stage">' + icon('anvil') + 'На сцену</button>' +
      '<button class="btn" data-d="png">' + icon('down') + 'PNG</button>' +
      '<button class="btn" data-d="json">' + icon('copy') + 'JSON</button>' +
      '<button class="btn" data-d="fav">' + icon('star') + (h.fav ? 'Убрать ★' : 'В избранное') + '</button>' +
      '<button class="btn btn-danger" data-d="del">' + icon('trash') + 'Удалить</button></div>';

    try { PX.radar($('#dRadar'), h); } catch (e) {}

    $('#scrim').hidden = false;
    $('#drawer').classList.add('is-open');
    $('#drawer').setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    $('#drawerClose').focus();

    $('#editForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var nm = $('#eName').value.trim();
      if (!nm) { toast('Имя не может быть пустым', 'bad'); SFX.warn(); return; }
      var clash = state.heroes.some(function (x) { return x.id !== h.id && x.name === nm; }) ||
        (reg.names.has(nm) && nm !== h.name);
      if (clash) { toast('Имя уже занято — уникальность нарушена', 'bad'); SFX.warn(); return; }
      reg.names.delete(h.name);
      reg.names.add(nm);
      h.name = nm;
      h.title = $('#eTitle').value.trim() || h.title;
      h.notes = $('#eNotes').value.trim();
      h.tags = $('#eTags').value.split(',').map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 6);
      h.id = h.id; /* идентификатор не меняем — на него завязаны кэш и выделение */
      if (state.current && state.current.id === h.id) renderStage(false);
      renderRoster(); persist(); SFX.save();
      toast('Досье обновлено', 'ok');
      openDrawer(h.id);
    });
  }

  function closeDrawer() {
    state.drawerId = null; drawerHero = null;
    $('#drawer').classList.remove('is-open');
    $('#drawer').setAttribute('aria-hidden', 'true');
    $('#scrim').hidden = true;
    document.body.style.overflow = '';
  }

  /* ─────────── экспорт / импорт ─────────── */
  function plugins() {
    var C = window.Capacitor;
    return (C && C.Plugins) ? C.Plugins : {};
  }
  function blobToBase64(blob) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { res(String(fr.result).split(',')[1]); };
      fr.onerror = rej;
      fr.readAsDataURL(blob);
    });
  }
  function anchor(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
    toast('Файл сохранён: ' + filename, 'ok');
  }
  function deliver(blob, filename) {
    var P = plugins();
    if (P.Filesystem && P.Share) {
      return blobToBase64(blob).then(function (b64) {
        return P.Filesystem.writeFile({ path: filename, data: b64, directory: 'CACHE', recursive: true });
      }).then(function (r) {
        return P.Share.share({ title: 'Pixel Forge', files: [r.uri], dialogTitle: 'Сохранить или отправить' });
      }).then(function () {
        toast('Отправлено в «Поделиться»', 'ok');
      }).catch(function () { anchor(blob, filename); });
    }
    anchor(blob, filename);
    return Promise.resolve();
  }
  function exportPNG(h) {
    if (!h) return;
    try {
      var c = PX.card(h);
      c.toBlob(function (blob) {
        if (!blob) { toast('Браузер не смог создать PNG', 'bad'); return; }
        deliver(blob, 'pixel-forge-' + h.code + '.png');
      }, 'image/png');
    } catch (e) { toast('Ошибка экспорта PNG', 'bad'); }
  }
  function exportJSON(data, name) {
    try {
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      deliver(blob, name);
    } catch (e) { toast('Ошибка экспорта JSON', 'bad'); }
  }
  function importFile(file) {
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var data = JSON.parse(String(fr.result));
        var arr = Array.isArray(data) ? data : (data.heroes || (data.look ? [data] : []));
        if (!Array.isArray(arr)) throw new Error('bad');
        var added = 0, skipped = 0;
        arr.forEach(function (raw) {
          var h = normalizeHero(raw);
          if (!h) { skipped++; return; }
          if (reg.looks.has(h.lookHash) || isSaved(h.id)) { skipped++; return; }
          if (reg.names.has(h.name)) h.name = h.name + ' ' + H.roman(reg.names.size + 1);
          register(h);
          state.heroes.unshift(h);
          added++;
        });
        if (state.heroes.length > MAX_ROSTER) state.heroes.length = MAX_ROSTER;
        reindex(); renderRoster(); renderStage(false); updateMeters(); persist(); SFX.save();
        toast('Импорт: +' + added + ', пропущено ' + skipped, added ? 'ok' : 'warn');
      } catch (e) {
        toast('Не удалось прочитать JSON', 'bad'); SFX.warn();
      }
    };
    fr.onerror = function () { toast('Файл не читается', 'bad'); };
    fr.readAsText(file);
  }

  /* ─────────── контролы ─────────── */
  function fillSelect(sel, items, allLabel) {
    sel.innerHTML = (allLabel ? '<option value="">' + allLabel + '</option>' : '') +
      items.map(function (i) { return '<option value="' + i.id + '">' + esc(i.name) + '</option>'; }).join('');
  }

  function buildControls() {
    fillSelect($('#selClass'), D.classes, 'Авто (любой)');
    fillSelect($('#selElement'), D.elements, 'Авто (любая)');
    fillSelect($('#selBiome'), D.biomes, 'Авто (любой)');
    $('#filterClass').innerHTML = '<option value="all">Все классы</option>' +
      D.classes.map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + '</option>'; }).join('');
    $('#filterElement').innerHTML = '<option value="all">Все стихии</option>' +
      D.elements.map(function (e) { return '<option value="' + e.id + '">' + esc(e.name) + '</option>'; }).join('');
    $('#filterRarity').innerHTML = D.rarities.map(function (r, i) {
      return '<button class="rchip" data-r="' + i + '" style="--rc:' + r.color + '">' + r.short + ' · ' + esc(r.name) + '</button>';
    }).join('');
    syncControls();
  }

  function syncControls() {
    var s = state.settings;
    $('#rngBias').value = s.bias; $('#valBias').textContent = s.bias;
    $('#rngDensity').value = s.density;
    $('#valDensity').textContent = DENS[s.density] + '×' + Math.round(DENS[s.density] * 7 / 6);
    $('#rngGlow').value = s.glow; $('#valGlow').textContent = s.glow;
    $('#rngParticles').value = s.particles; $('#valParticles').textContent = s.particles;
    $('#rngSpeed').value = s.speed; $('#valSpeed').textContent = Number(s.speed).toFixed(1) + '×';
    $('#rngSprite').value = s.spriteScale; $('#valSprite').textContent = s.spriteScale + '×';
    $('#rngVolume').value = s.volume; $('#valVolume').textContent = s.volume;
    $('#selClass').value = s.cls; $('#selElement').value = s.el; $('#selBiome').value = s.biome;
    $('#selTheme').value = s.theme; $('#inpSeed').value = s.seed;
    $('#tglOutline').checked = s.outline; $('#tglCrt').checked = s.crt; $('#tglGuides').checked = s.guides;
    $('#tglSoft').checked = s.soft; $('#tglAuto').checked = s.autosave; $('#tglAmb').checked = s.ambience;
    $$('#segAction button').forEach(function (b) { b.classList.toggle('is-on', b.dataset.action === s.action); });

    $('#soundBtn').setAttribute('aria-pressed', s.sound ? 'true' : 'false');
    $('#soundBtn').classList.toggle('is-on', s.sound);
    $('#soundBtn').innerHTML = icon(s.sound ? 'sound' : 'mute') + '<span>Звук</span>';
    $('#soundBtn').title = 'Звук: ' + (s.sound ? 'включён' : 'выключен');
    $('#soundBtn2').innerHTML = icon(s.sound ? 'sound' : 'mute') + '<span>Звук</span>';
    $('#soundBtn2').classList.toggle('is-active', s.sound);
    $('#softBtn').setAttribute('aria-pressed', s.soft ? 'true' : 'false');
    $('#softBtn').classList.toggle('is-on', s.soft);

    document.documentElement.dataset.theme = s.theme;
    document.documentElement.classList.toggle('soft', s.soft);
    $('#dockLabel').textContent = ACTION_RU[s.action] || 'покой';
    renderChances();
  }

  function renderChances() {
    var p = H.rarityChances(state.settings.bias);
    $('#chanceList').innerHTML = p.map(function (v, i) {
      var r = D.rarities[i];
      return '<div title="' + r.name + ': ' + (v * 100).toFixed(1) + '%">' +
        '<i style="--c:' + r.color + ';height:' + (6 + v * 46).toFixed(1) + 'px"></i>' +
        '<small>' + (v * 100).toFixed(v < .1 ? 1 : 0) + '%</small></div>';
    }).join('');
    var tb = $('#rarityTable');
    if (tb) {
      tb.innerHTML = D.rarities.map(function (r, i) {
        return '<tr><td><span class="dot" style="background:' + r.color + '"></span>' + r.name + '</td>' +
          '<td style="color:' + r.color + '">' + (p[i] * 100).toFixed(2) + '%</td>' +
          '<td>×' + r.mult.toFixed(2) + '</td><td>' + r.skills + '</td></tr>';
      }).join('');
    }
  }

  function updateMeters() {
    $('#uniqCount').textContent = reg.looks.size;
    $('#mForged').textContent = state.forged;
    $('#mLooks').textContent = reg.looks.size;
    $('#mNames').textContent = reg.names.size;
    var sp = H.space();
    function fmt(l) { var e = Math.floor(l); return Math.pow(10, l - e).toFixed(1) + ' × 10<sup>' + e + '</sup>'; }
    $('#spaceLine').innerHTML = 'Пространство: ≈ ' + fmt(sp.look) + ' образов × ' + fmt(sp.name) + ' имён';
    var cs = $('#codexStats');
    if (cs) {
      var myth = state.heroes.filter(function (h) { return h.rarity === 5; }).length;
      cs.innerHTML = [
        ['Выковано', state.forged], ['В отряде', state.heroes.length], ['Образов занято', reg.looks.size],
        ['Имён занято', reg.names.size], ['Проверено тестом', state.tested], ['Мифических', myth], ['Повторов', 0]
      ].map(function (p) { return '<div><b>' + p[1] + '</b><small>' + p[0] + '</small></div>'; }).join('');
    }
  }

  /* ─────────── кодекс и тест уникальности ─────────── */
  function buildCodex() {
    $('#classGrid').innerHTML = D.classes.map(function (c) {
      return '<div class="ccard" style="--ca:' + c.accent + '"><b>' + esc(c.name) + '</b>' +
        '<span>' + esc(c.role) + ' · ' + esc(c.focus) + '</span>' +
        '<p>Оружие: ' + c.weapons.map(function (w) { return D.weapons[w].name; }).join(', ') +
        '<br>Стихии: ' + c.elements.map(function (e) { return EL[e].name; }).join(', ') + '</p></div>';
    }).join('');
    $('#elRow').innerHTML = D.elements.map(function (e) {
      return '<span class="el-pill" style="--ec:' + e.color + '"><i></i>' + esc(e.name) + '</span>';
    }).join('');
    renderChances(); updateMeters();
  }

  function stressTest() {
    var total = 200, done = 0, dupLook = 0, dupName = 0, t0 = performance.now();
    var seenL = new Set(), seenN = new Set();
    $('#stressOut').textContent = 'Прогон…';
    $('#btnStress').disabled = true;
    function chunk() {
      var end = Math.min(done + 25, total);
      for (; done < end; done++) {
        var h = H.forge({
          bias: state.settings.bias,
          locks: { cls: state.settings.cls, el: state.settings.el, biome: state.settings.biome }
        }, reg);
        if (seenL.has(h.lookHash)) dupLook++;
        if (seenN.has(h.name)) dupName++;
        seenL.add(h.lookHash); seenN.add(h.name);
        register(h);
      }
      state.tested += 25;
      $('#stressBar').style.width = (done / total * 100) + '%';
      if (done < total) { requestAnimationFrame(chunk); return; }
      var ms = Math.round(performance.now() - t0);
      var clean = (dupLook + dupName) === 0;
      $('#stressOut').textContent =
        'Создано образов: ' + total + '\n' +
        'Совпадений внешности: ' + dupLook + '\n' +
        'Совпадений имён: ' + dupName + '\n' +
        'Реестр образов: ' + reg.looks.size + ' · имён: ' + reg.names.size + '\n' +
        'Время: ' + ms + ' мс (' + (ms / total).toFixed(2) + ' мс/герой)\n' +
        'Итог: ' + (clean ? 'уникальность подтверждена ✔' : 'обнаружены повторы ✖');
      $('#btnStress').disabled = false;
      updateMeters(); persist(); SFX.reveal(clean ? 3 : 0);
      toast('Тест: ' + total + ' образов, повторов ' + (dupLook + dupName), clean ? 'ok' : 'bad');
    }
    requestAnimationFrame(chunk);
  }

  /* ─────────── цикл отрисовки ─────────── */
  var rafId = null, last = 0, clock = 0;

  function paintPair(pc, sc, hero, t, scale) {
    if (pc) PX.portrait(pc, hero, opts({ scale: scale || 4 }), t);
    if (sc) PX.sprite(sc, hero, opts(), t);
  }

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    var dt = last ? Math.min(.06, (now - last) / 1000) : 0;
    last = now;
    var speed = state.settings.soft ? Math.min(state.settings.speed, 1.2) : state.settings.speed;
    clock += dt * speed;
    try {
      if (state.view === 'forge' && state.current) paintPair($('#portrait'), $('#sprite'), state.current, clock, 4);
      if (state.drawerId && drawerHero) paintPair($('#dPortrait'), $('#dSprite'), drawerHero, clock, 3);
      if (state.current) {
        PX.sprite($('#brandSprite'), state.current,
          opts({ spriteScale: 3, particles: Math.min(12, state.settings.particles), crt: false, guides: false }), clock);
      }
    } catch (e) { /* кадр пропускаем, цикл не роняем */ }
  }
  function startLoop() { if (rafId == null) { last = 0; rafId = requestAnimationFrame(frame); } }
  function stopLoop() { if (rafId != null) { cancelAnimationFrame(rafId); rafId = null; } }

  /* ─────────── разделы ─────────── */
  function setView(v) {
    state.view = v;
    $$('.view').forEach(function (s) { s.classList.toggle('is-active', s.id === 'view-' + v); });
    $$('.tab').forEach(function (b) { b.classList.toggle('is-active', b.dataset.view === v); });
    $$('.btab[data-view]').forEach(function (b) { b.classList.toggle('is-active', b.dataset.view === v); });
    window.scrollTo({ top: 0, behavior: state.settings.soft ? 'auto' : 'smooth' });
    if (v === 'roster') renderRoster();
    if (v === 'codex') buildCodex();
    SFX.click();
  }

  /* ─────────── перетаскивание карточек ─────────── */
  var drag = null;

  function initDrag(handle, cardEl, ev) {
    if (!cardEl) return;
    var id = cardEl.dataset.id;
    if (state.sort !== 'manual') {
      state.sort = 'manual';
      $('#sortSel').value = 'manual';
      renderRoster();
      cardEl = $('#grid .rcard[data-id="' + id + '"]');
      toast('Включён ручной порядок', 'ok');
      if (!cardEl) return;
    }
    drag = { el: cardEl, id: id };
    cardEl.classList.add('dragging');
    try { if (ev && handle.setPointerCapture) handle.setPointerCapture(ev.pointerId); } catch (e) {}
  }

  function dragMove(ev) {
    if (!drag) return;
    if (ev.cancelable) ev.preventDefault();
    var t = document.elementFromPoint(ev.clientX, ev.clientY);
    var over = t && t.closest ? t.closest('.rcard') : null;
    if (!over || over === drag.el) return;
    var grid = $('#grid'), rect = over.getBoundingClientRect();
    var after = ev.clientY > rect.top + rect.height / 2;
    grid.insertBefore(drag.el, after ? over.nextSibling : over);
  }

  function dragEnd() {
    if (!drag) return;
    drag.el.classList.remove('dragging');
    var order = $$('#grid .rcard').map(function (c) { return c.dataset.id; });
    var map = {};
    state.heroes.forEach(function (h) { map[h.id] = h; });
    var head = order.map(function (id) { return map[id]; }).filter(Boolean);
    var tail = state.heroes.filter(function (h) { return order.indexOf(h.id) < 0; });
    state.heroes = head.concat(tail);
    drag = null;
    reindex(); persist(); renderRoster(); SFX.click();
  }

  /* ─────────── события ─────────── */
  function toggleSound() {
    state.settings.sound = !state.settings.sound;
    SFX.setOn(state.settings.sound);
    if (state.settings.sound) SFX.click();
    syncControls(); persist();
    toast(state.settings.sound ? 'Звук включён' : 'Звук выключен', 'ok');
  }

  function bind() {
    /* навигация и главные кнопки */
    $$('.tab, .btab[data-view]').forEach(function (b) {
      b.addEventListener('click', function () { setView(b.dataset.view); });
    });
    $('#forgeTop').addEventListener('click', function () { setView('forge'); doForge(1); });
    $('#forgeFab').addEventListener('click', function () { setView('forge'); doForge(1); });
    $('#forgeBtn').addEventListener('click', function () { doForge(1); });
    $('#forge10Btn').addEventListener('click', function () { doForge(10); });
    $('#emptyForge').addEventListener('click', function () { setView('forge'); doForge(1); });
    $('#saveBtn').addEventListener('click', saveCurrent);
    $('#exportBtn').addEventListener('click', function () { exportPNG(state.current); });
    $('#btnPng').addEventListener('click', function () { exportPNG(state.current); });
    $('#btnJson').addEventListener('click', function () {
      if (state.current) exportJSON(state.current, 'hero-' + state.current.code + '.json');
    });
    $('#favBtn').addEventListener('click', function () {
      var h = state.current;
      if (!h) return;
      h.fav = !h.fav;
      var saved = byIdHero(h.id);
      if (saved && saved !== h) saved.fav = h.fav;
      renderStage(false); renderRoster(); persist(); SFX.click();
      toast(h.fav ? 'В избранном' : 'Убрано из избранного', 'ok');
    });
    $('#copyBtn').addEventListener('click', function () {
      if (!state.current) return;
      var txt = state.current.genome;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(
          function () { toast('Геном скопирован', 'ok'); },
          function () { toast('Геном: ' + txt, 'warn'); }
        );
      } else { toast('Геном: ' + txt, 'warn'); }
    });

    $('#batch').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-batch]');
      if (!b) return;
      var h = state.batch[+b.dataset.batch];
      if (!h) return;
      state.current = h;
      PX.invalidate(h.id);
      renderStage(true); SFX.click();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    $('#batchSave').addEventListener('click', function () {
      var added = 0;
      state.batch.forEach(function (h) { if (pushToRoster(h)) added++; });
      renderRoster(); renderBatch(); renderStage(false); updateMeters(); persist(); SFX.save();
      toast('В отряд добавлено: ' + added, added ? 'ok' : 'warn');
    });

    /* звук и мягкий режим */
    $('#soundBtn').addEventListener('click', toggleSound);
    $('#soundBtn2').addEventListener('click', toggleSound);
    $('#softBtn').addEventListener('click', function () {
      state.settings.soft = !state.settings.soft;
      syncControls(); persist(); SFX.click();
      toast(state.settings.soft ? 'Мягкий режим: без вспышек и тряски' : 'Полные эффекты включены', 'ok');
    });
    $('#tglSoft').addEventListener('change', function () {
      state.settings.soft = this.checked; syncControls(); persist();
    });
    $('#tglAmb').addEventListener('change', function () {
      state.settings.ambience = this.checked;
      SFX.resume(); SFX.ambience(this.checked); persist();
    });

    /* ползунки */
    function bindRange(id, key, valId, fmt, after) {
      $(id).addEventListener('input', function () {
        var v = parseFloat(this.value);
        if (!isFinite(v)) return;
        state.settings[key] = v;
        if (valId) $(valId).textContent = fmt ? fmt(v) : v;
        if (after) after(v);
        persist();
      });
    }
    bindRange('#rngBias', 'bias', '#valBias', null, renderChances);
    bindRange('#rngDensity', 'density', '#valDensity',
      function (v) { return DENS[v] + '×' + Math.round(DENS[v] * 7 / 6); },
      function () { if (state.current) PX.invalidate(state.current.id); });
    bindRange('#rngGlow', 'glow', '#valGlow', null, function () {
      if (state.current) PX.invalidate(state.current.id);
    });
    bindRange('#rngParticles', 'particles', '#valParticles');
    bindRange('#rngSpeed', 'speed', '#valSpeed', function (v) { return v.toFixed(1) + '×'; });
    bindRange('#rngSprite', 'spriteScale', '#valSprite', function (v) { return v + '×'; });
    bindRange('#rngVolume', 'volume', '#valVolume', null, function (v) { SFX.setVol(v / 100); });

    [['#selClass', 'cls'], ['#selElement', 'el'], ['#selBiome', 'biome']].forEach(function (p) {
      $(p[0]).addEventListener('change', function () {
        state.settings[p[1]] = this.value; persist(); SFX.click();
      });
    });
    $('#selTheme').addEventListener('change', function () {
      state.settings.theme = this.value; syncControls(); persist(); SFX.click();
    });
    $('#inpSeed').addEventListener('input', function () {
      state.settings.seed = this.value.toUpperCase().replace(/\s+/g, '');
      persist();
    });
    $('#btnDice').addEventListener('click', function () {
      state.settings.seed = randomSeed();
      $('#inpSeed').value = state.settings.seed;
      persist(); SFX.click();
      toast('Сид: ' + state.settings.seed, 'ok');
    });
    [['#tglOutline', 'outline'], ['#tglCrt', 'crt'], ['#tglGuides', 'guides']].forEach(function (p) {
      $(p[0]).addEventListener('change', function () {
        state.settings[p[1]] = this.checked;
        if (state.current) PX.invalidate(state.current.id);
        persist();
      });
    });
    $('#tglAuto').addEventListener('change', function () {
      state.settings.autosave = this.checked; renderBatch(); persist();
    });
    $('#segAction').addEventListener('click', function (ev) {
      var b = ev.target.closest('button[data-action]');
      if (!b) return;
      state.settings.action = b.dataset.action;
      syncControls(); persist(); SFX.click();
    });
    $('#btnReset').addEventListener('click', function () {
      state.settings = Object.assign({}, DEF, { sound: state.settings.sound, theme: state.settings.theme });
      SFX.setVol(state.settings.volume / 100);
      SFX.ambience(false);
      if (state.current) PX.invalidate(state.current.id);
      syncControls(); renderStage(false); renderBatch(); persist(); SFX.save();
      toast('Параметры сброшены', 'ok');
    });

    /* фильтры */
    var qTimer = null;
    $('#searchInput').addEventListener('input', function () {
      var v = this.value;
      clearTimeout(qTimer);
      qTimer = setTimeout(function () {
        state.filters.q = v; state.page = 1; state.activeView = null; renderRoster();
      }, 130);
    });
    $('#filterClass').addEventListener('change', function () {
      state.filters.cls = this.value; state.page = 1; renderRoster();
    });
    $('#filterElement').addEventListener('change', function () {
      state.filters.el = this.value; state.page = 1; renderRoster();
    });
    $('#sortSel').addEventListener('change', function () {
      state.sort = this.value; state.page = 1; renderRoster();
    });
    $('#favOnly').addEventListener('click', function () {
      state.filters.fav = !state.filters.fav;
      this.setAttribute('aria-pressed', state.filters.fav ? 'true' : 'false');
      state.page = 1; renderRoster(); SFX.click();
    });
    $('#filterRarity').addEventListener('click', function (ev) {
      var b = ev.target.closest('.rchip');
      if (!b) return;
      var i = +b.dataset.r, k = state.filters.rarity.indexOf(i);
      if (k >= 0) state.filters.rarity.splice(k, 1); else state.filters.rarity.push(i);
      b.classList.toggle('is-on', k < 0);
      state.page = 1; renderRoster(); SFX.click();
    });
    $('#btnClearFilters').addEventListener('click', function () {
      state.filters = { q: '', rarity: [], cls: 'all', el: 'all', fav: false };
      state.activeView = null; state.page = 1;
      $('#searchInput').value = '';
      $('#filterClass').value = 'all';
      $('#filterElement').value = 'all';
      $('#favOnly').setAttribute('aria-pressed', 'false');
      $$('.rchip').forEach(function (c) { c.classList.remove('is-on'); });
      renderRoster(); toast('Фильтры сброшены', 'ok');
    });
    $('#loadMore').addEventListener('click', function () { state.page++; renderRoster(); });
    $('#selectAll').addEventListener('change', function () {
      var list = visible();
      if (this.checked) list.forEach(function (h) { state.selection.add(h.id); });
      else list.forEach(function (h) { state.selection.delete(h.id); });
      renderRoster();
    });

    /* сохранённые виды */
    $('#btnSaveView').addEventListener('click', function () {
      modal({
        title: 'Сохранить вид',
        text: 'Текущий поиск, фильтры и сортировка сохранятся как быстрый пресет.',
        input: 'Вид ' + (state.views.length + 1),
        ok: 'Сохранить',
        onOk: function (val) {
          var name = (val || '').trim() || ('Вид ' + (state.views.length + 1));
          var v = {
            id: 'v' + Date.now().toString(36),
            name: name.slice(0, 30),
            filters: JSON.parse(JSON.stringify(state.filters)),
            sort: state.sort
          };
          state.views.push(v);
          state.activeView = v.id;
          persist(); renderViews(); SFX.save();
          toast('Вид «' + v.name + '» сохранён', 'ok');
        }
      });
    });
    $('#viewsRow').addEventListener('click', function (ev) {
      var chip = ev.target.closest('[data-view-id]');
      if (!chip) return;
      var id = chip.dataset.viewId;
      var v = state.views.filter(function (x) { return x.id === id; })[0];
      if (!v) return;
      if (ev.target.dataset.act === 'del-view') {
        state.views = state.views.filter(function (x) { return x.id !== id; });
        if (state.activeView === id) state.activeView = null;
        persist(); renderViews(); SFX.remove();
        return;
      }
      state.filters = JSON.parse(JSON.stringify(v.filters));
      state.sort = v.sort; state.activeView = id; state.page = 1;
      $('#searchInput').value = state.filters.q;
      $('#filterClass').value = state.filters.cls;
      $('#filterElement').value = state.filters.el;
      $('#sortSel').value = state.sort;
      $('#favOnly').setAttribute('aria-pressed', state.filters.fav ? 'true' : 'false');
      $$('.rchip').forEach(function (c) {
        c.classList.toggle('is-on', state.filters.rarity.indexOf(+c.dataset.r) >= 0);
      });
      renderRoster(); SFX.click();
      toast('Вид «' + v.name + '» применён', 'ok');
    });

    /* массовые действия */
    $('#bulkClear').addEventListener('click', function () { state.selection.clear(); renderRoster(); });
    $('#bulkFav').addEventListener('click', function () {
      var n = 0;
      state.selection.forEach(function (id) {
        var h = byIdHero(id);
        if (h && !h.fav) { h.fav = true; n++; }
      });
      persist(); renderRoster(); renderStage(false); SFX.save();
      toast('В избранное: ' + n, 'ok');
    });
    $('#bulkExport').addEventListener('click', function () {
      var arr = state.heroes.filter(function (h) { return state.selection.has(h.id); });
      if (!arr.length) return;
      exportJSON({ app: 'pixel-forge', v: 1, heroes: arr }, 'pixel-forge-selection.json');
    });
    $('#bulkDelete').addEventListener('click', function () {
      deleteHeroes(Array.from(state.selection));
    });

    /* сетка карточек */
    var grid = $('#grid');
    grid.addEventListener('click', function (ev) {
      var card = ev.target.closest('.rcard');
      if (!card) return;
      if (ev.target.closest('.rcard-check')) return; /* чекбокс обрабатывает change */
      var id = card.dataset.id, h = byIdHero(id);
      if (!h) return;
      var act = ev.target.closest('[data-act]');
      if (!act) { openDrawer(id); SFX.click(); return; }
      var a = act.dataset.act;
      if (a === 'fav') {
        h.fav = !h.fav;
        act.setAttribute('aria-pressed', h.fav ? 'true' : 'false');
        if (state.current && state.current.id === id) renderStage(false);
        persist(); SFX.click();
        return;
      }
      if (a === 'open') { openDrawer(id); SFX.click(); return; }
      if (a === 'del') { deleteHeroes([id]); return; }
    });
    grid.addEventListener('change', function (ev) {
      if (!ev.target.dataset || ev.target.dataset.act !== 'select') return;
      var card = ev.target.closest('.rcard');
      if (!card) return;
      var id = card.dataset.id;
      if (ev.target.checked) state.selection.add(id); else state.selection.delete(id);
      card.classList.toggle('is-sel', ev.target.checked);
      var list = visible();
      var all = list.length > 0 && list.every(function (h) { return state.selection.has(h.id); });
      var some = list.some(function (h) { return state.selection.has(h.id); });
      $('#selectAll').checked = all;
      $('#selectAll').indeterminate = !all && some;
      renderBulk();
    });
    grid.addEventListener('pointerdown', function (ev) {
      var handle = ev.target.closest('[data-act="drag"]');
      if (!handle) return;
      ev.preventDefault();
      initDrag(handle, handle.closest('.rcard'), ev);
    });
    window.addEventListener('pointermove', dragMove, { passive: false });
    window.addEventListener('pointerup', dragEnd);
    window.addEventListener('pointercancel', dragEnd);

    /* досье */
    $('#drawerClose').addEventListener('click', closeDrawer);
    $('#scrim').addEventListener('click', closeDrawer);
    $('#drawerBody').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-d]');
      if (!b || !drawerHero) return;
      var h = drawerHero, a = b.dataset.d;
      if (a === 'stage') {
        state.current = h;
        PX.invalidate(h.id);
        setView('forge'); renderStage(true); closeDrawer();
      } else if (a === 'png') exportPNG(h);
      else if (a === 'json') exportJSON(h, 'hero-' + h.code + '.json');
      else if (a === 'fav') { h.fav = !h.fav; persist(); renderRoster(); renderStage(false); openDrawer(h.id); SFX.click(); }
      else if (a === 'del') deleteHeroes([h.id]);
    });

    /* модалка */
    $('#modalOk').addEventListener('click', function () {
      var cb = modalCb, val = $('#modalInput').value;
      closeModal();
      if (cb) cb(val);
    });
    $('#modalCancel').addEventListener('click', closeModal);
    $('#modalScrim').addEventListener('click', function (ev) { if (ev.target === this) closeModal(); });
    $('#modalInput').addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); $('#modalOk').click(); }
    });

    /* данные */
    $('#btnStress').addEventListener('click', stressTest);
    $('#btnExportAll').addEventListener('click', function () {
      exportJSON({
        app: 'pixel-forge', v: 1, exported: new Date().toISOString(), heroes: state.heroes
      }, 'pixel-forge-roster.json');
    });
    $('#btnImport').addEventListener('click', function () { $('#importFile').click(); });
    $('#importFile').addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (f) importFile(f);
      this.value = '';
    });
    $('#btnWipe').addEventListener('click', function () {
      if (!state.heroes.length) { toast('Отряд уже пуст', 'warn'); return; }
      modal({
        title: 'Удалить всех героев?',
        text: 'Отряд будет очищен (' + state.heroes.length + ' записей). Сразу после удаления можно нажать «Отменить».',
        ok: 'Удалить',
        onOk: function () { deleteHeroes(state.heroes.map(function (h) { return h.id; })); }
      });
    });

    /* клавиатура */
    document.addEventListener('keydown', function (ev) {
      var tag = (ev.target.tagName || '').toLowerCase();
      var typing = tag === 'input' || tag === 'textarea' || tag === 'select';
      if (ev.key === 'Escape') {
        if (modalOpen()) closeModal();
        else if (state.drawerId) closeDrawer();
        return;
      }
      if (typing) return;
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') {
        var t = $('#toasts .toast-act');
        if (t) { t.click(); ev.preventDefault(); }
        return;
      }
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      var k = ev.key.toLowerCase();
      if (k === 'f') { setView('forge'); doForge(1); }
      else if (k === 's') saveCurrent();
      else if (k === 'e') exportPNG(state.current);
      else if (k === '/') { setView('roster'); $('#searchInput').focus(); ev.preventDefault(); }
      else if (k === '1') setView('forge');
      else if (k === '2') setView('roster');
      else if (k === '3') setView('codex');
    });

    /* первое касание — будим аудио */
    var wake = function () {
      SFX.resume();
      SFX.setOn(state.settings.sound);
      SFX.setVol(state.settings.volume / 100);
      if (state.settings.ambience) SFX.ambience(true);
    };
    window.addEventListener('pointerdown', wake, { once: true });
    window.addEventListener('keydown', wake, { once: true });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopLoop(); else startLoop();
    });
    window.addEventListener('error', function (e) {
      if (!window.__pfErr) {
        window.__pfErr = true;
        toast('Ошибка в интерфейсе: ' + (e.message || 'неизвестно'), 'bad');
      }
    });
  }

  /* ─────────── Capacitor ─────────── */
  function native() {
    var C = window.Capacitor;
    if (!C) return;
    try {
      if (C.isNativePlatform && C.isNativePlatform()) {
        document.documentElement.classList.add('native');
        var P = C.Plugins || {};
        if (P.StatusBar) {
          P.StatusBar.setBackgroundColor({ color: '#0b0714' }).catch(function () {});
          P.StatusBar.setStyle({ style: 'DARK' }).catch(function () {});
        }
        if (P.App) {
          P.App.addListener('backButton', function () {
            if (modalOpen()) closeModal();
            else if (state.drawerId) closeDrawer();
            else if (state.view !== 'forge') setView('forge');
            else P.App.exitApp();
          });
        }
      }
    } catch (e) {}
  }

  /* ─────────── старт ─────────── */
  function boot() {
    var meta = load(KEY.meta, {}) || {};
    state.settings = Object.assign({}, DEF, load(KEY.set, {}) || {});
    state.settings.density = cint(state.settings.density, 0, 4, 2);
    state.settings.spriteScale = cint(state.settings.spriteScale, 3, 8, 6);
    state.settings.speed = clamp(num(state.settings.speed, 1), .2, 2.5);
    state.settings.bias = cint(state.settings.bias, 0, 100, 35);
    state.settings.glow = cint(state.settings.glow, 0, 100, 60);
    state.settings.particles = cint(state.settings.particles, 0, 120, 60);
    state.settings.volume = cint(state.settings.volume, 0, 100, 50);
    if (['idle', 'walk', 'attack', 'cast'].indexOf(state.settings.action) < 0) state.settings.action = 'idle';
    if (['forge', 'amethyst', 'verdant', 'crimson'].indexOf(state.settings.theme) < 0) state.settings.theme = 'forge';
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) state.settings.soft = true;

    state.forged = num(meta.forged, 0);
    state.tested = num(meta.tested, 0);
    state.views = (load(KEY.views, []) || []).filter(function (v) { return v && v.id && v.filters; });
    reg.looks = new Set(load(KEY.looks, []) || []);
    reg.names = new Set(load(KEY.names, []) || []);

    var stored = load(KEY.heroes, []) || [];
    state.heroes = [];
    stored.forEach(function (raw) {
      var h = normalizeHero(raw);
      if (!h) return;
      reg.looks.add(h.lookHash);
      reg.names.add(h.name);
      state.heroes.push(h);
    });
    reindex();

    if (!meta.inited && !state.heroes.length) seedStarters();

    state.current = state.heroes[0];
    if (!state.current) {
      state.current = normalizeHero(H.forge({ bias: state.settings.bias }, reg));
      register(state.current);
      state.forged += 1;
    }

    buildControls();
    buildCodex();
    bind();
    native();
    SFX.setVol(state.settings.volume / 100);

    $('#sortSel').value = state.sort;
    renderStage(true);
    renderBatch();
    renderRoster();
    updateMeters();
    startLoop();
    persist();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
