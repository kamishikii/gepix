/* Геном героя + гарантия неповторяемости. */
(function (g) {
  'use strict';
  var PF = g.PF, D = PF.DATA, RNG = PF.RNG, clamp = PF.clamp, hashStr = PF.hashStr, randomSeed = PF.randomSeed;

  function byId(arr, id) { for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i]; return null; }
  function roman(n) {
    var map = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    var out = ''; n = Math.max(1, Math.min(3999, n | 0));
    for (var i = 0; i < map.length; i++) while (n >= map[i][0]) { out += map[i][1]; n -= map[i][0]; }
    return out;
  }
  function rarityChances(bias) {
    var b = clamp(bias || 0, 0, 100) / 100, w = [], sum = 0, i;
    for (i = 0; i < D.rarities.length; i++) { w[i] = D.rarities[i].weight * Math.pow(1 + b * 2.6, i); sum += w[i]; }
    for (i = 0; i < w.length; i++) w[i] /= sum;
    return w;
  }
  function rollRarity(r, bias, forced) {
    if (forced !== null && forced !== undefined) return clamp(forced | 0, 0, D.rarities.length - 1);
    var p = rarityChances(bias), t = r.next(), acc = 0;
    for (var i = 0; i < p.length; i++) { acc += p[i]; if (t <= acc) return i; }
    return 0;
  }
  function makeName(r) {
    var first = r.pick(D.nameA) + r.pick(D.nameB) + r.pick(D.nameC);
    if (r.chance(.45)) first += ' ' + r.pick(D.clanA) + r.pick(D.clanB);
    return first;
  }
  function helmPool(cls, ri) {
    var p = ['none', 'none', 'circlet', 'hood', 'mask'];
    if (cls.armor === 'heavy') p.push('horned', 'visor', 'visor');
    if (cls.armor === 'robe') p.push('hood', 'circlet');
    if (cls.armor === 'light') p.push('mask', 'none');
    if (ri >= 4) p.push('crown', 'crown');
    return p;
  }
  function skillName(r, cls, el) {
    return r.chance(.5) ? r.pick(cls.skills) : (r.pick(D.skillA) + ' ' + r.pick(el.words));
  }
  function makeSkill(r, cls, el, rar, stats, ult) {
    var type = ult ? 'Ульта' : r.pick(['Удар', 'Волна', 'Поддержка', 'Контроль']);
    var dmg = Math.round((70 + r.f(0, 60)) * rar.mult + stats.atk * .25);
    var heal = Math.round(8 + r.f(0, 14) * rar.mult);
    var chance = Math.round(28 + r.f(0, 45));
    var turns = r.i(1, 3);
    var desc;
    if (type === 'Удар') desc = 'Наносит ' + dmg + '% урона одной цели и ' + el.debuff + ' на ' + turns + ' хода.';
    else if (type === 'Волна') desc = dmg + '% урона всем врагам, ' + chance + '% шанс ' + el.debuff + '.';
    else if (type === 'Поддержка') desc = 'Восстанавливает ' + heal + '% HP отряду и даёт ' + el.buff + ' на ' + turns + ' хода.';
    else if (type === 'Контроль') desc = chance + '% шанс оглушить цель на ' + turns + ' хода и снять ' + el.buff + '.';
    else desc = dmg + '% урона по всем врагам, поле «' + el.name + '» на ' + turns + ' хода.';
    return { name: skillName(r, cls, el), type: type, desc: desc, cost: ult ? r.i(4, 6) : r.i(1, 3) };
  }
  function makeLore(r, cls, el, biome, look) {
    var t = r.pick(D.lore);
    return t.replace('{biome}', biome.name)
      .replace('{material}', r.pick(D.materials))
      .replace('{el}', r.pick(el.words).toLowerCase())
      .replace('{weapon}', D.weapons[look.weapon].name.toLowerCase())
      .replace('{oath}', r.pick(D.oaths))
      .replace('{trait}', r.pick(D.traits).toLowerCase());
  }

  function make(seed, opts) {
    opts = opts || {};
    var locks = opts.locks || {};
    var r = RNG('PF1|' + seed + '|' + (locks.cls || '*') + '|' + (locks.el || '*') + '|' + (locks.biome || '*'));
    var cls = (locks.cls && byId(D.classes, locks.cls)) || r.pick(D.classes);
    var el = (locks.el && byId(D.elements, locks.el)) ||
      (r.chance(.5) ? byId(D.elements, r.pick(cls.elements)) : r.pick(D.elements));
    var ri = rollRarity(r, opts.bias, opts.forceRarity), rar = D.rarities[ri];
    var biome = (locks.biome && byId(D.biomes, locks.biome)) || r.pick(D.biomes);

    var L = {
      skin: r.i(0, D.skins.length - 1), hair: r.i(0, D.hairStyles.length - 1),
      hairColor: r.i(0, D.hairColors.length - 1), eyes: r.i(0, D.eyeColors.length - 1),
      armor: cls.armor, armorPal: r.i(0, D.armorPals.length - 1),
      plate: r.i(2, 5), pauldron: r.i(0, 3), helm: r.pick(helmPool(cls, ri)), cape: r.i(0, 4),
      weapon: r.pick(cls.weapons), bladeLen: r.i(7, 13),
      build: Math.round(r.f(.9, 1.12) * 100) / 100, height: r.i(20, 24), headW: r.i(7, 9),
      scar: r.chance(.28) ? 1 : 0, patch: r.chance(.10) ? 1 : 0, beard: r.chance(.30) ? 1 : 0,
      glowEyes: (ri >= 3 && r.chance(.55)) ? 1 : 0,
      horns: (el.id === 'void' && r.chance(.45)) ? 1 : 0,
      halo: (el.id === 'lumen' && ri >= 4 && r.chance(.5)) ? 1 : 0,
      wings: (ri === 5 && r.chance(.45)) ? 1 : 0
    };

    var level = clamp(r.i(1, 30) + rar.stars * 4, 1, 60);
    var stats = {}, k;
    for (k in D.statBase) {
      if (!Object.prototype.hasOwnProperty.call(D.statBase, k)) continue;
      var base = D.statBase[k];
      stats[k] = Math.round(r.f(base[0], base[1]) * cls.weights[k] * rar.mult * (1 + level * .035));
    }
    stats.crit = clamp(stats.crit, 3, 78);
    stats.spd = clamp(stats.spd, 20, 225);
    var power = Math.round(stats.hp * .12 + stats.atk * 2.2 + stats.def * 1.6 + stats.spd * 1.4 + stats.crit * 8 + stats.luck * 3);

    var skills = [], used = {}, n = rar.skills;
    for (var i = 0; i < n; i++) {
      var s = makeSkill(r, cls, el, rar, stats, i === n - 1 && n >= 3), guard = 0;
      while (used[s.name] && guard++ < 12) s = makeSkill(r, cls, el, rar, stats, i === n - 1 && n >= 3);
      used[s.name] = 1; skills.push(s);
    }

    var lookKey = [cls.id, el.id, biome.id, ri, L.skin, L.hair, L.hairColor, L.eyes, L.armorPal, L.plate,
      L.pauldron, L.helm, L.cape, L.weapon, L.bladeLen, L.build, L.height, L.headW, L.scar, L.patch,
      L.beard, L.glowEyes, L.horns, L.halo, L.wings].join('.');
    var name = makeName(RNG(seed + '|name0'));
    var code = hashStr(lookKey + '|' + name);

    return {
      v: 1, id: 'h' + code, code: code.slice(0, 6), seed: seed, name: name,
      title: r.pick(D.titles), cls: cls.id, el: el.id, biome: biome.id, rarity: ri,
      level: level, stats: stats, power: power, skills: skills, traits: r.some(D.traits, 2),
      lore: makeLore(r, cls, el, biome, L), look: L, lookKey: lookKey, lookHash: hashStr(lookKey),
      stars: r.i(14, 40), moon: r.chance(.5) ? 1 : 0, moonX: r.i(18, 78), moonY: r.i(12, 32),
      createdAt: Date.now(), fav: false, notes: '', tags: [], variant: 0,
      genome: seed + '/' + cls.id + '-' + el.id + '-' + ri + '/' + lookKey.split('.').slice(3).join('')
    };
  }

  /* Отбраковка повторов: и внешность, и имя обязаны быть свободны. */
  function forge(opts, reg) {
    opts = opts || {};
    reg = reg || { looks: new Set(), names: new Set() };
    var baseSeed = String(opts.seed || '').trim();
    var seed = baseSeed || randomSeed();
    var variant = 0, hero = null, a;
    for (a = 0; a < 600; a++) {
      var h = make(seed, opts);
      if (!reg.looks.has(h.lookHash)) {
        var nm = h.name, tries = 0;
        while (reg.names.has(nm) && tries < 120) { tries++; nm = makeName(RNG(seed + '|name' + tries)); }
        if (reg.names.has(nm)) nm = nm + ' ' + roman(reg.names.size + 1);
        h.name = nm;
        h.code = hashStr(h.lookKey + '|' + nm).slice(0, 6);
        h.id = 'h' + hashStr(h.lookKey + '|' + nm);
        hero = h; break;
      }
      variant++;
      seed = baseSeed ? baseSeed + '#' + variant : randomSeed();
    }
    if (!hero) {
      hero = make(randomSeed() + 'S' + Date.now().toString(36), opts);
      hero.lookHash = hashStr(hero.lookKey + '|' + Date.now());
      hero.name = hero.name + ' ' + roman(reg.names.size + 1);
      hero.id = 'h' + hashStr(hero.lookHash + hero.name);
      hero.code = hero.id.slice(1, 7);
    }
    hero.variant = variant;
    return hero;
  }

  function space() {
    var dims = [D.classes.length, D.elements.length, D.rarities.length, D.biomes.length, D.skins.length,
      D.hairStyles.length, D.hairColors.length, D.eyeColors.length, D.armorPals.length, 4, 4, D.helms.length,
      D.capes.length, 12, 7, 23, 5, 3, 2, 2, 2, 2, 2, 2, 2];
    var l = 0;
    for (var i = 0; i < dims.length; i++) l += Math.log10(dims[i]);
    var nl = Math.log10(D.nameA.length * D.nameB.length * D.nameC.length * (1 + D.clanA.length * D.clanB.length));
    return { look: l, name: nl, total: l + nl };
  }

  PF.HERO = { make: make, forge: forge, rarityChances: rarityChances, space: space, byId: byId, makeName: makeName, roman: roman };
})(window);
