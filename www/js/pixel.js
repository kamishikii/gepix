/* PIXEL FORGE — рендер: иллюстрация героя (гладкий арт) + пиксельная мини-фигурка.
   Оба рисунка строятся из одного генома: цвета, причёска, одежда, оружие совпадают. */
(function (g) {
  'use strict';

  var PF = g.PF, D = PF.DATA, RNG = PF.RNG, mix = PF.mixHex, shade = PF.shade, rgba = PF.rgba,
      clamp = PF.clamp, lerp = PF.lerp;
  var CLS = {}, EL = {}, BIO = {};
  D.classes.forEach(function (c) { CLS[c.id] = c; });
  D.elements.forEach(function (e) { EL[e.id] = e; });
  D.biomes.forEach(function (b) { BIO[b.id] = b; });

  var TAU = Math.PI * 2;
  var AW = 660, AH = 900;            /* дизайн-пространство иллюстрации */
  var GOLD = '#e8c46a', GOLDD = '#a8823a', PAPER = '#f4eee2', PAPERD = '#c6b9a3';

  /* ══════════ общие помощники графики ══════════ */
  function lg(c, x0, y0, x1, y1, stops) {
    var gr = c.createLinearGradient(x0, y0, x1, y1);
    for (var i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
    return gr;
  }
  function rg(c, x, y, r0, r1, stops) {
    var gr = c.createRadialGradient(x, y, Math.max(0, r0), x, y, Math.max(1, r1));
    for (var i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
    return gr;
  }
  function smoothPath(c, p, closed) {
    var n = p.length;
    function P(i) { return closed ? p[((i % n) + n) % n] : p[Math.max(0, Math.min(n - 1, i))]; }
    c.beginPath(); c.moveTo(P(0)[0], P(0)[1]);
    var last = closed ? n : n - 1;
    for (var i = 0; i < last; i++) {
      var p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      c.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
        p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
    }
    if (closed) c.closePath();
  }
  function shape(c, pts, closed, fill, ink, lw) {
    smoothPath(c, pts, closed);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (ink) { c.strokeStyle = ink; c.lineWidth = lw || 2; c.stroke(); }
  }
  function sampleSmooth(pts, per) {
    var n = pts.length, out = [];
    if (n < 2) return pts.slice();
    function P(i) { return pts[Math.max(0, Math.min(n - 1, i))]; }
    for (var i = 0; i < n - 1; i++) {
      var p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      for (var j = 0; j < per; j++) {
        var t = j / per, t2 = t * t, t3 = t2 * t;
        out.push([
          0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
        ]);
      }
    }
    out.push(pts[n - 1]);
    return out;
  }
  function ribbonPath(c, pts, w0, w1) {
    var s = sampleSmooth(pts, 9), n = s.length, L = [], R = [], i;
    for (i = 0; i < n; i++) {
      var a = s[Math.max(0, i - 1)], b = s[Math.min(n - 1, i + 1)];
      var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = -dy / len, ny = dx / len, t = i / (n - 1), w = (w0 + (w1 - w0) * t) / 2;
      L.push([s[i][0] + nx * w, s[i][1] + ny * w]);
      R.push([s[i][0] - nx * w, s[i][1] - ny * w]);
    }
    c.beginPath(); c.moveTo(L[0][0], L[0][1]);
    for (i = 1; i < n; i++) c.lineTo(L[i][0], L[i][1]);
    for (i = n - 1; i >= 0; i--) c.lineTo(R[i][0], R[i][1]);
    c.closePath();
  }
  function ribbon(c, pts, w0, w1, fill, ink, lw) {
    ribbonPath(c, pts, w0, w1);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (ink) { c.strokeStyle = ink; c.lineWidth = lw || 1.6; c.stroke(); }
  }
  function ell(c, x, y, rx, ry, rot, fill, ink, lw) {
    c.beginPath(); c.ellipse(x, y, Math.max(.5, rx), Math.max(.5, ry), rot || 0, 0, TAU);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (ink) { c.strokeStyle = ink; c.lineWidth = lw || 1.6; c.stroke(); }
  }
  function glow(c, x, y, r, col, a) {
    if (a <= 0) return;
    c.fillStyle = rg(c, x, y, 0, r, [[0, rgba(col, a)], [.45, rgba(col, a * .35)], [1, rgba(col, 0)]]);
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
  function limb(c, pts, w0, w1, fill, ink) { ribbon(c, pts, w0, w1, fill, ink, 2); }

  /* ══════════ палитра героя ══════════ */
  function palette(hero) {
    var L = hero.look, el = EL[hero.el], pal = D.armorPals[L.armorPal] || D.armorPals[0];
    var skin = D.skins[L.skin] || D.skins[0];
    var hair = D.hairColors[L.hairColor] || D.hairColors[0];
    return {
      L: L, el: el, cls: CLS[hero.cls], rar: D.rarities[hero.rarity], bio: BIO[hero.biome],
      skin: skin, skinL: shade(skin, .2), skinD: shade(skin, -.16), skinS: shade(skin, -.32),
      hair: hair, hairL: shade(hair, .3), hairD: shade(hair, -.3), hairT: mix(hair, el.color, .4),
      base: pal[0], baseL: shade(pal[0], .26), baseD: shade(pal[0], -.3),
      trim: pal[1], trimL: shade(pal[1], .34), trimD: shade(pal[1], -.28),
      eye: D.eyeColors[L.eyes] || '#3a6ea5',
      ink: 'rgba(30,17,42,.88)', inkSoft: 'rgba(30,17,42,.45)',
      white: '#fbf7ff', paper: PAPER, paperD: PAPERD, gold: GOLD, goldD: GOLDD
    };
  }

  /* ══════════ ФОН ИЛЛЮСТРАЦИИ ══════════ */
  function cloud(c, x, y, s, col, a) {
    c.save(); c.globalAlpha = a;
    shape(c, [[x - 74 * s, y + 12 * s], [x - 44 * s, y - 16 * s], [x - 8 * s, y - 28 * s],
      [x + 30 * s, y - 16 * s], [x + 68 * s, y + 6 * s], [x + 30 * s, y + 22 * s], [x - 24 * s, y + 24 * s]],
      true, col, null);
    c.restore();
  }

  function scrollBand(c, pts, w, alpha) {
    c.save();
    c.globalAlpha = alpha;
    ribbonPath(c, pts, w, w * .82);
    c.fillStyle = lg(c, 120, 200, 560, 800, [[0, '#fbf6ec'], [.45, PAPER], [1, PAPERD]]);
    c.fill();
    c.save(); c.clip();
    c.strokeStyle = 'rgba(150,130,100,.16)'; c.lineWidth = 1.2;
    for (var i = -20; i < 60; i++) {
      c.beginPath(); c.moveTo(i * 22, 0); c.lineTo(i * 22 + 260, AH); c.stroke();
    }
    c.strokeStyle = rgba(GOLDD, .35); c.lineWidth = 2.4;
    for (var k = 0; k < 7; k++) {
      var t = k / 6, x = lerp(pts[0][0], pts[pts.length - 1][0], t), y = lerp(pts[0][1], pts[pts.length - 1][1], t);
      c.beginPath(); c.moveTo(x - 16, y - 6); c.quadraticCurveTo(x, y + 10, x + 18, y - 4); c.stroke();
    }
    c.restore();
    ribbonPath(c, pts, w, w * .82);
    c.strokeStyle = rgba(GOLD, .8); c.lineWidth = 2.6; c.stroke();
    ribbon(c, pts, w * .62, w * .5, null, rgba(GOLDD, .3), 1.4);
    c.restore();
  }

  function rollEnd(c, x, y, r, ang) {
    c.save(); c.translate(x, y); c.rotate(ang);
    ell(c, 0, 0, r, r * 1.5, 0, lg(c, -r, 0, r, 0, [[0, PAPERD], [.4, PAPER], [1, '#9d907c']]), rgba(GOLDD, .6), 2);
    ell(c, 0, 0, r * .42, r * .7, 0, '#8d8069', rgba(GOLD, .7), 1.6);
    c.restore();
  }

  function drawBG(c, hero, o, detail) {
    var b = BIO[hero.biome], el = EL[hero.el], r = RNG(hero.seed + '|bg');
    var sky2 = b.sky[2], gl = o.glow;
    c.fillStyle = lg(c, 0, 0, 0, AH, [
      [0, shade(b.sky[0], .06)], [.34, b.sky[1]], [.62, mix(b.sky[1], sky2, .5)],
      [.82, mix(b.ground, sky2, .25)], [1, shade(b.ground, -.2)]]);
    c.fillRect(0, 0, AW, AH);

    glow(c, 330, 300, 340, el.color2, .34 * gl + .12);
    glow(c, 330, 296, 190, mix(el.color2, '#ffffff', .45), .5 * gl + .2);

    /* диск-нимб */
    c.fillStyle = rg(c, 330, 296, 40, 172, [
      [0, rgba(mix(el.color2, '#ffffff', .6), .92)], [.62, rgba(el.color2, .5)], [1, rgba(el.color2, 0)]]);
    c.beginPath(); c.arc(330, 296, 172, 0, TAU); c.fill();
    c.strokeStyle = rgba(GOLD, .5); c.lineWidth = 2.6;
    c.beginPath(); c.arc(330, 296, 152, 0, TAU); c.stroke();
    c.save(); c.setLineDash([5, 15]); c.lineWidth = 7; c.strokeStyle = rgba(el.color2, .55);
    c.beginPath(); c.arc(330, 296, 168, 0, TAU); c.stroke(); c.restore();
    if (detail) {
      for (var q = 0; q < 16; q++) {
        var aq = q / 16 * TAU, rx = 330 + Math.cos(aq) * 186, ry = 296 + Math.sin(aq) * 186;
        c.save(); c.translate(rx, ry); c.rotate(aq);
        c.fillStyle = rgba(GOLD, .5); c.fillRect(-3, -6, 6, 12);
        c.restore();
      }
    }

    /* облака */
    var cn = detail ? 8 : 4, cl = mix(sky2, '#ffffff', .62);
    for (var i = 0; i < cn; i++) {
      cloud(c, r.f(-40, 700), r.f(40, 620), r.f(.55, 1.5), cl, r.f(.07, .22));
    }

    /* горы */
    for (var layer = 0; layer < 2; layer++) {
      var base = layer ? 780 : 720, amp = layer ? 46 : 76, ph = r.f(0, 6.28), col = layer ? b.mid : b.far;
      c.beginPath(); c.moveTo(0, AH);
      for (var x = 0; x <= AW; x += 12) {
        var y = base - amp * Math.sin(x * .006 + ph) - amp * .45 * Math.sin(x * .017 + ph * 2);
        c.lineTo(x, y);
      }
      c.lineTo(AW, AH); c.closePath();
      c.fillStyle = rgba(col, layer ? .95 : .8); c.fill();
    }

    /* дымка внизу */
    c.fillStyle = lg(c, 0, 700, 0, AH, [[0, rgba(sky2, 0)], [.5, rgba(mix(sky2, '#ffffff', .5), .18)], [1, rgba('#ffffff', .1)]]);
    c.fillRect(0, 700, AW, AH - 700);

    /* большой свиток */
    scrollBand(c, [[-40, 660], [150, 700], [330, 640], [500, 700], [700, 610]], 96, .92);
    rollEnd(c, -30, 662, 20, .3); rollEnd(c, 690, 608, 20, -.25);
    if (detail) {
      scrollBand(c, [[700, 180], [520, 130], [330, 170], [140, 120], [-40, 190]], 54, .5);
    }

    /* золотая вязь и всплески стихии */
    if (detail) {
      c.strokeStyle = rgba(GOLD, .3); c.lineWidth = 2;
      for (var k = 0; k < 6; k++) {
        var sx = r.f(20, 640), sy = r.f(60, 840), rr = r.f(30, 90);
        c.beginPath(); c.arc(sx, sy, rr, r.f(0, 3), r.f(3.4, 6.2)); c.stroke();
      }
    }
    for (var w = 0; w < (detail ? 5 : 2); w++) {
      var wx = r.f(40, 620), wy = r.f(120, 760), s = r.f(.6, 1.4);
      ribbon(c, [[wx, wy], [wx + 30 * s, wy - 50 * s], [wx + 10 * s, wy - 110 * s], [wx + 44 * s, wy - 170 * s]],
        20 * s, 2, lg(c, wx, wy, wx, wy - 170 * s, [[0, rgba(el.color, .55)], [.6, rgba(el.color2, .4)], [1, rgba(el.color2, 0)]]), null);
    }
    /* боке */
    if (detail) for (var d = 0; d < 26; d++) glow(c, r.f(0, AW), r.f(0, AH), r.f(6, 26), mix(el.color2, '#ffffff', .4), r.f(.05, .16));
  }

  /* ══════════ ФИГУРА ГЕРОЯ ══════════ */
  function faceShade(c, P, pts) {
    c.save(); smoothPath(c, pts, true); c.clip();
    c.fillStyle = lg(c, 280, 210, 400, 340, [[0, rgba(P.skinL, .55)], [.5, rgba(P.skin, 0)], [1, rgba(P.skinS, .45)]]);
    c.fillRect(260, 190, 160, 170);
    c.restore();
  }

  function drawEye(c, P, x, y, flip, hero) {
    var el = P.el, glowEye = P.L.glowEyes;
    var w = 19, h = 23;
    c.save(); c.translate(x, y); c.scale(flip, 1);
    /* белок */
    shape(c, [[-w, -2], [-w * .5, -h * .62], [w * .45, -h * .55], [w, 2], [w * .4, h * .6], [-w * .55, h * .5]], true,
      '#fdfaff', null);
    /* радужка */
    c.save();
    smoothPath(c, [[-w, -2], [-w * .5, -h * .62], [w * .45, -h * .55], [w, 2], [w * .4, h * .6], [-w * .55, h * .5]], true);
    c.clip();
    ell(c, 1, 2, 12, 15, 0, lg(c, 0, -14, 0, 16, [
      [0, shade(P.eye, -.45)], [.5, P.eye], [1, mix(P.eye, el.color2, .75)]]), null);
    ell(c, 1, 3, 5.5, 8, 0, 'rgba(20,10,28,.85)', null);
    ell(c, -4, -6, 4.2, 5, -.3, 'rgba(255,255,255,.95)', null);
    ell(c, 5, 8, 2.2, 2.6, 0, rgba(el.color2, .8), null);
    c.fillStyle = 'rgba(40,20,50,.28)'; c.fillRect(-22, -26, 44, 12);
    c.restore();
    /* ресницы */
    c.strokeStyle = 'rgba(28,14,36,.95)'; c.lineWidth = 5.4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-w - 1, -3); c.quadraticCurveTo(-w * .3, -h * .78, w * .6, -h * .5);
    c.quadraticCurveTo(w * .95, -h * .2, w + 2, 1); c.stroke();
    c.lineWidth = 2.2; c.beginPath(); c.moveTo(-w * .5, h * .52); c.quadraticCurveTo(0, h * .72, w * .45, h * .5); c.stroke();
    c.lineWidth = 3.4; c.beginPath(); c.moveTo(w + 1, 0); c.lineTo(w + 7, -6); c.stroke();
    if (glowEye) glow(c, 0, 0, 26, el.color2, .35);
    c.restore();
  }

  function drawHead(c, P, hero, o) {
    var L = P.L, cx = 330;
    var face = [[cx, 212], [cx + 34, 222], [cx + 46, 258], [cx + 42, 292], [cx + 24, 320],
      [cx, 332], [cx - 24, 320], [cx - 42, 292], [cx - 46, 258], [cx - 34, 222]];
    /* уши */
    ell(c, cx - 45, 282, 7, 12, .2, P.skinD, o.outline ? P.ink : null, 1.8);
    ell(c, cx + 45, 282, 7, 12, -.2, P.skinD, o.outline ? P.ink : null, 1.8);
    shape(c, face, true, lg(c, cx - 46, 212, cx + 46, 332, [[0, P.skinL], [.45, P.skin], [1, P.skinD]]),
      o.outline ? P.ink : null, 2.2);
    faceShade(c, P, face);
    /* румянец */
    ell(c, cx - 32, 300, 12, 6, -.15, 'rgba(255,120,140,.22)', null);
    ell(c, cx + 32, 300, 12, 6, .15, 'rgba(255,120,140,.22)', null);
    /* глаза */
    drawEye(c, P, cx - 22, 284, 1, hero);
    drawEye(c, P, cx + 22, 284, -1, hero);
    /* брови */
    c.strokeStyle = shade(P.hair, -.2); c.lineWidth = 3.6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(cx - 34, 256); c.quadraticCurveTo(cx - 22, 250, cx - 10, 255); c.stroke();
    c.beginPath(); c.moveTo(cx + 10, 255); c.quadraticCurveTo(cx + 22, 250, cx + 34, 256); c.stroke();
    /* нос и рот */
    c.strokeStyle = rgba(P.skinS, .7); c.lineWidth = 2;
    c.beginPath(); c.moveTo(cx + 3, 298); c.lineTo(cx + 6, 303); c.stroke();
    shape(c, [[cx - 8, 312], [cx, 310], [cx + 8, 312], [cx + 4, 320], [cx - 4, 320]], true, 'rgba(160,50,70,.8)', null);
    shape(c, [[cx - 5, 316], [cx + 5, 316], [cx + 3, 319], [cx - 3, 319]], true, 'rgba(255,150,170,.7)', null);
    if (L.scar) {
      c.strokeStyle = 'rgba(190,80,90,.75)'; c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(cx - 38, 250); c.lineTo(cx - 30, 276); c.stroke();
    }
    if (L.patch) {
      shape(c, [[cx + 8, 266], [cx + 42, 262], [cx + 44, 296], [cx + 12, 300]], true, '#241a30', P.ink, 1.6);
      c.strokeStyle = '#241a30'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(cx - 44, 254); c.lineTo(cx + 44, 262); c.stroke();
    }
  }

  function drawHairBack(c, P, hero, o) {
    var st = D.hairStyles[P.L.hair], cx = 330;
    var grad = lg(c, 240, 200, 430, 560, [[0, P.hairL], [.35, P.hair], [.8, P.hairD], [1, P.hairT]]);
    if (st === 'bald') return;
    var long = (st === 'long' || st === 'braid' || st === 'ponytail' || st === 'wild' || st === 'tendrils');
    var mass = long
      ? [[cx - 48, 240], [cx - 74, 330], [cx - 82, 450], [cx - 52, 530], [cx, 552], [cx + 52, 530], [cx + 82, 450], [cx + 74, 330], [cx + 48, 240], [cx, 206]]
      : [[cx - 48, 240], [cx - 60, 310], [cx - 52, 372], [cx, 392], [cx + 52, 372], [cx + 60, 310], [cx + 48, 240], [cx, 206]];
    shape(c, mass, true, grad, o.outline ? P.ink : null, 2.2);
    /* хвосты */
    if (st === 'long' || st === 'wild' || st === 'tendrils') {
      ribbon(c, [[cx - 52, 262], [cx - 140, 330], [cx - 190, 430], [cx - 150, 520]], 40, 5, grad, o.outline ? P.ink : null, 2);
      ribbon(c, [[cx + 52, 262], [cx + 150, 320], [cx + 200, 430], [cx + 160, 520]], 40, 5, grad, o.outline ? P.ink : null, 2);
    } else if (st === 'ponytail') {
      ribbon(c, [[cx + 46, 240], [cx + 150, 280], [cx + 205, 400], [cx + 150, 500]], 46, 6, grad, o.outline ? P.ink : null, 2);
      ell(c, cx + 52, 244, 12, 9, .4, P.trim, P.ink, 1.6);
    } else if (st === 'braid') {
      var pts = [[cx - 50, 268], [cx - 96, 340], [cx - 84, 420], [cx - 110, 500]];
      ribbon(c, pts, 34, 10, grad, o.outline ? P.ink : null, 2);
      var s = sampleSmooth(pts, 6);
      for (var i = 2; i < s.length - 2; i += 3) ell(c, s[i][0], s[i][1], 13 - i * .18, 8, .3, rgba(P.hairL, .5), rgba(P.hairD, .6), 1.2);
      ell(c, cx - 110, 504, 9, 7, 0, P.trim, P.ink, 1.4);
    } else if (st === 'bun') {
      ell(c, cx + 52, 218, 26, 24, 0, grad, o.outline ? P.ink : null, 2);
      c.strokeStyle = P.trim; c.lineWidth = 4;
      c.beginPath(); c.moveTo(cx + 30, 206); c.lineTo(cx + 82, 226); c.stroke();
    } else if (st === 'mohawk') {
      shape(c, [[cx - 14, 210], [cx - 4, 150], [cx + 6, 196], [cx + 18, 142], [cx + 26, 200], [cx + 34, 168], [cx + 36, 220]],
        true, grad, o.outline ? P.ink : null, 2);
    }
    if (st === 'wild') {
      for (var k = 0; k < 7; k++) {
        var a = -3.0 + k * .42, r0 = 52, r1 = 52 + 34 + (k % 3) * 16;
        ribbon(c, [[cx + Math.cos(a) * r0, 250 + Math.sin(a) * 46],
          [cx + Math.cos(a) * r1, 250 + Math.sin(a) * (r1 * .8)]], 22, 3, grad, o.outline ? P.ink : null, 1.8);
      }
    }
  }

  function drawHairFront(c, P, hero, o) {
    var st = D.hairStyles[P.L.hair], cx = 330;
    if (st === 'bald') { ell(c, cx - 14, 232, 16, 8, -.4, 'rgba(255,255,255,.22)', null); return; }
    var grad = lg(c, 280, 200, 390, 280, [[0, P.hairL], [.5, P.hair], [1, P.hairD]]);
    /* чёлка */
    var bangs = [[cx - 48, 244], [cx - 40, 210], [cx - 10, 200], [cx + 22, 204], [cx + 46, 220], [cx + 48, 250],
      [cx + 30, 262], [cx + 16, 236], [cx + 2, 268], [cx - 14, 238], [cx - 28, 266], [cx - 40, 240]];
    shape(c, bangs, true, grad, o.outline ? P.ink : null, 2);
    /* боковые пряди */
    ribbon(c, [[cx - 46, 236], [cx - 56, 290], [cx - 50, 350]], 20, 7, grad, o.outline ? P.ink : null, 1.8);
    ribbon(c, [[cx + 46, 236], [cx + 56, 290], [cx + 50, 350]], 20, 7, grad, o.outline ? P.ink : null, 1.8);
    /* блик-нимб */
    c.save(); c.globalAlpha = .55; c.strokeStyle = P.hairL; c.lineWidth = 9; c.lineCap = 'round';
    c.beginPath(); c.moveTo(cx - 34, 240); c.quadraticCurveTo(cx, 216, cx + 34, 240); c.stroke(); c.restore();
    /* ахогэ */
    ribbon(c, [[cx + 4, 208], [cx + 20, 178], [cx + 40, 186]], 7, 2, grad, null);
    if (st === 'tendrils') {
      for (var i = 0; i < 4; i++) {
        var x = cx - 40 + i * 26;
        ribbon(c, [[x, 250], [x + (i % 2 ? 12 : -12), 320], [x + (i % 2 ? 6 : -6), 390]], 6, 2,
          rgba(P.el.color2, .8), null);
        glow(c, x + (i % 2 ? 6 : -6), 390, 12, P.el.color2, .5);
      }
    }
  }

  function drawHeadwear(c, P, hero, o) {
    var L = P.L, cx = 330, helm = L.helm;
    if (helm === 'circlet') {
      ribbon(c, [[cx - 46, 246], [cx, 236], [cx + 46, 246]], 9, 9, lg(c, cx - 46, 0, cx + 46, 0, [[0, P.goldD], [.5, P.gold], [1, P.goldD]]), P.ink, 1.4);
      ell(c, cx, 238, 7, 9, 0, P.el.color, P.gold, 1.6); glow(c, cx, 238, 18, P.el.color2, .5);
    } else if (helm === 'hood') {
      shape(c, [[cx - 62, 300], [cx - 66, 236], [cx - 20, 196], [cx + 24, 196], [cx + 66, 236], [cx + 62, 300],
        [cx + 44, 268], [cx + 40, 226], [cx - 40, 226], [cx - 44, 268]], true,
        lg(c, cx - 60, 200, cx + 60, 300, [[0, P.baseL], [1, P.baseD]]), o.outline ? P.ink : null, 2);
    } else if (helm === 'horned') {
      ribbon(c, [[cx - 46, 244], [cx, 234], [cx + 46, 244]], 11, 11, P.trimD, P.ink, 1.6);
      [-1, 1].forEach(function (s) {
        ribbon(c, [[cx + s * 44, 240], [cx + s * 74, 208], [cx + s * 86, 166]], 17, 4,
          lg(c, cx, 240, cx, 160, [[0, '#d8c8a4'], [1, '#f6ecd6']]), P.ink, 1.8);
      });
    } else if (helm === 'visor') {
      ribbon(c, [[cx - 48, 240], [cx, 228], [cx + 48, 240]], 16, 16,
        lg(c, cx - 48, 220, cx + 48, 250, [[0, P.trimL], [.5, P.trimD], [1, P.trim]]), P.ink, 1.8);
      ribbon(c, [[cx - 34, 238], [cx, 231], [cx + 34, 238]], 4, 4, rgba(P.el.color2, .95), null);
      glow(c, cx, 234, 40, P.el.color2, .35 * o.glow);
    } else if (helm === 'crown') {
      var pts = [[cx - 44, 216]];
      for (var i = 0; i < 5; i++) {
        var x = cx - 36 + i * 18;
        pts.push([x, 216 - (i % 2 ? 30 : 44)]); pts.push([x + 9, 214]);
      }
      pts.push([cx + 44, 216]); pts.push([cx + 40, 228]); pts.push([cx - 40, 228]);
      shape(c, pts, true, lg(c, cx, 170, cx, 230, [[0, '#fff0bd'], [.5, P.gold], [1, P.goldD]]), P.ink, 1.8);
      ell(c, cx, 220, 7, 8, 0, P.el.color, '#fff3c4', 1.4); glow(c, cx, 220, 22, P.el.color2, .55);
    } else if (helm === 'mask') {
      shape(c, [[cx - 26, 322], [cx + 26, 322], [cx + 20, 344], [cx - 20, 344]], true, P.trimD, P.ink, 1.6);
      for (var m = 0; m < 3; m++) ell(c, cx - 10 + m * 10, 334, 2.4, 2.4, 0, 'rgba(0,0,0,.5)', null);
    }
    if (L.horns) [-1, 1].forEach(function (s) {
      ribbon(c, [[cx + s * 40, 226], [cx + s * 62, 196], [cx + s * 58, 164]], 13, 3, '#3d2b4a', P.ink, 1.6);
    });
    if (L.halo) {
      c.save(); c.strokeStyle = rgba('#ffd85e', .95); c.lineWidth = 6;
      c.beginPath(); c.ellipse(cx, 176, 56, 17, 0, 0, TAU); c.stroke();
      c.strokeStyle = rgba('#fff3c4', .5); c.lineWidth = 14;
      c.beginPath(); c.ellipse(cx, 176, 56, 17, 0, 0, TAU); c.stroke(); c.restore();
      glow(c, cx, 176, 80, '#ffd85e', .3 * o.glow);
    }
  }

  function drawWings(c, P, o) {
    var cx = 330;
    [-1, 1].forEach(function (s) {
      for (var i = 0; i < 6; i++) {
        var len = 120 + i * 26, y0 = 372 + i * 16;
        ribbon(c, [[cx + s * 60, y0], [cx + s * (110 + i * 12), y0 - 40 + i * 8], [cx + s * len, y0 + 30 + i * 16]],
          22 - i * 2, 3, lg(c, cx, y0, cx + s * len, y0 + 40, [[0, rgba(P.el.color2, .8)], [1, rgba(P.el.color, .18)]]), null);
      }
      glow(c, cx + s * 150, 400, 110, P.el.color2, .18 * o.glow);
    });
  }

  function drawCape(c, P, hero, o) {
    var L = P.L; if (!L.cape) return;
    var col = L.cape === 4 ? P.trim : shade(P.base, -.1);
    var len = [0, 120, 210, 250, 250][L.cape], cx = 330;
    var pts = [[cx - 74, 356], [cx - 120, 430], [cx - 132, 356 + len], [cx - 40, 372 + len],
      [cx + 40, 372 + len], [cx + 132, 356 + len], [cx + 120, 430], [cx + 74, 356]];
    shape(c, pts, true, lg(c, cx - 130, 350, cx + 130, 356 + len, [[0, shade(col, .18)], [.5, col], [1, shade(col, -.32)]]),
      o.outline ? P.ink : null, 2);
    c.save(); smoothPath(c, pts, true); c.clip();
    c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 3;
    for (var i = 0; i < 6; i++) {
      c.beginPath(); c.moveTo(cx - 110 + i * 44, 360); c.quadraticCurveTo(cx - 100 + i * 44, 460, cx - 120 + i * 48, 380 + len); c.stroke();
    }
    c.restore();
    if (L.cape === 4) ribbon(c, [[cx - 128, 356 + len], [cx, 366 + len], [cx + 128, 356 + len]], 10, 10, P.gold, null);
  }

  function drawLegs(c, P, hero, o) {
    var L = P.L, robe = (L.armor === 'robe' || L.armor === 'light');
    var stock = robe ? '#f6f2fa' : P.baseD, stockD = robe ? '#d9d2e4' : shade(P.baseD, -.2);
    var far = [[304, 540], [296, 648], [292, 754]];
    var near = [[356, 540], [376, 636], [400, 722]];
    limb(c, far, 34, 20, lg(c, 280, 540, 310, 760, [[0, stock], [1, stockD]]), o.outline ? P.ink : null);
    limb(c, near, 34, 20, lg(c, 350, 540, 405, 726, [[0, stock], [1, stockD]]), o.outline ? P.ink : null);
    if (robe) {
      ribbon(c, [[300, 566], [298, 578]], 36, 36, P.trim, null);
      ribbon(c, [[362, 566], [368, 578]], 36, 36, P.trim, null);
    }
    /* обувь */
    var boot = L.armor === 'heavy' ? P.trimD : shade(P.base, -.35);
    limb(c, [[292, 742], [288, 772], [268, 782]], 24, 16, lg(c, 270, 740, 300, 786, [[0, shade(boot, .2)], [1, boot]]), o.outline ? P.ink : null);
    limb(c, [[398, 710], [406, 736], [428, 744]], 24, 16, lg(c, 396, 706, 430, 748, [[0, shade(boot, .2)], [1, boot]]), o.outline ? P.ink : null);
    ribbon(c, [[262, 786], [292, 780]], 7, 7, P.trim, null);
    ribbon(c, [[420, 748], [438, 742]], 7, 7, P.trim, null);
    if (L.armor === 'heavy') {
      ell(c, 296, 650, 17, 14, 0, P.trimD, P.ink, 1.6);
      ell(c, 376, 638, 17, 14, 0, P.trimD, P.ink, 1.6);
    }
  }

  function drawTorso(c, P, hero, o) {
    var L = P.L, cx = 330, armor = L.armor;
    var body = [[cx - 74, 356], [cx - 62, 412], [cx - 46, 462], [cx - 62, 508],
      [cx + 62, 508], [cx + 46, 462], [cx + 62, 412], [cx + 74, 356], [cx, 344]];
    /* шея */
    limb(c, [[cx, 316], [cx, 352]], 26, 30, P.skinD, o.outline ? P.ink : null);
    shape(c, body, true, lg(c, cx - 74, 344, cx + 74, 510, [[0, P.baseL], [.45, P.base], [1, P.baseD]]),
      o.outline ? P.ink : null, 2.2);
    c.save(); smoothPath(c, body, true); c.clip();
    c.fillStyle = lg(c, cx - 40, 340, cx + 80, 520, [[0, 'rgba(255,255,255,.16)'], [.55, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.3)']]);
    c.fillRect(cx - 90, 330, 190, 200);
    c.restore();

    if (armor === 'robe') {
      shape(c, [[cx - 30, 348], [cx, 392], [cx + 30, 348], [cx + 16, 344], [cx, 372], [cx - 16, 344]], true, P.white, P.inkSoft, 1.4);
      ribbon(c, [[cx - 52, 452], [cx, 462], [cx + 52, 452]], 34, 34, lg(c, cx - 52, 0, cx + 52, 0, [[0, P.trimD], [.5, P.trim], [1, P.trimD]]), P.ink, 1.8);
      ell(c, cx + 40, 458, 16, 13, .3, P.trimL, P.ink, 1.6);
    } else if (armor === 'heavy') {
      shape(c, [[cx - 58, 360], [cx - 48, 430], [cx, 452], [cx + 48, 430], [cx + 58, 360], [cx, 350]], true,
        lg(c, cx - 58, 350, cx + 58, 452, [[0, shade(P.baseL, .22)], [.5, P.base], [1, P.baseD]]), P.ink, 2);
      ribbon(c, [[cx - 56, 366], [cx, 356], [cx + 56, 366]], 8, 8, P.trim, null);
      for (var i = 0; i < 3; i++) ribbon(c, [[cx - 44, 388 + i * 20], [cx, 396 + i * 20], [cx + 44, 388 + i * 20]], 4, 4, rgba(P.trim, .8), null);
    } else if (armor === 'medium') {
      shape(c, [[cx - 34, 348], [cx - 6, 400], [cx - 22, 460], [cx - 46, 430]], true, P.baseD, P.inkSoft, 1.4);
      shape(c, [[cx + 34, 348], [cx + 6, 400], [cx + 22, 460], [cx + 46, 430]], true, P.baseD, P.inkSoft, 1.4);
      ribbon(c, [[cx - 50, 470], [cx, 478], [cx + 50, 470]], 20, 20, shade(P.base, -.4), P.ink, 1.6);
      ell(c, cx, 474, 12, 10, 0, P.trim, P.ink, 1.4);
    } else {
      ribbon(c, [[cx - 44, 352], [cx, 366], [cx + 44, 352]], 16, 16, P.trim, P.ink, 1.6);
      ribbon(c, [[cx - 46, 466], [cx, 474], [cx + 46, 466]], 16, 16, shade(P.base, -.35), P.ink, 1.4);
    }

    /* эмблема стихии */
    var ex = cx, ey = armor === 'heavy' ? 404 : 418;
    glow(c, ex, ey, 34, P.el.color2, .5 * o.glow);
    c.save(); c.translate(ex, ey);
    c.strokeStyle = P.el.color2; c.lineWidth = 3; c.fillStyle = rgba(P.el.color, .85);
    var id = P.el.id;
    if (id === 'ember') { shape(c, [[0, -14], [8, 0], [3, 14], [-4, 12], [-8, -2]], true, P.el.color2, null); }
    else if (id === 'frost') { for (var f = 0; f < 3; f++) { c.save(); c.rotate(f * Math.PI / 3); c.beginPath(); c.moveTo(0, -14); c.lineTo(0, 14); c.stroke(); c.restore(); } }
    else if (id === 'storm') { shape(c, [[4, -15], [-6, 1], [1, 1], [-3, 15], [8, -2], [1, -2]], true, P.el.color2, null); }
    else if (id === 'blight') { ell(c, 0, 0, 9, 9, 0, P.el.color2, null); ell(c, -10, -8, 3.5, 3.5, 0, P.el.color2, null); ell(c, 10, 7, 3, 3, 0, P.el.color2, null); }
    else if (id === 'lumen') { ell(c, 0, 0, 8, 8, 0, P.el.color2, null); c.beginPath(); c.arc(0, 0, 14, 0, TAU); c.stroke(); }
    else if (id === 'void') { c.beginPath(); c.arc(0, 0, 13, 0, TAU); c.stroke(); ell(c, 0, 0, 4, 4, 0, P.el.color2, null); }
    else { c.fillRect(-9, -9, 18, 18); c.fillStyle = P.trim; c.fillRect(-3, -3, 6, 6); }
    c.restore();

    /* наплечники */
    if (armor === 'heavy' || armor === 'medium') {
      [-1, 1].forEach(function (s) {
        var px = cx + s * 76, py = 366, r0 = armor === 'heavy' ? 34 : 24;
        ell(c, px, py, r0, r0 * .78, s * .2, lg(c, px - r0, py - r0, px + r0, py + r0,
          [[0, shade(P.baseL, .2)], [.6, P.base], [1, P.baseD]]), o.outline ? P.ink : null, 2);
        ribbon(c, [[px - r0 * .8, py + r0 * .5], [px, py + r0 * .78], [px + r0 * .8, py + r0 * .5]], 6, 6, P.trim, null);
        if (armor === 'heavy') for (var i = 0; i < 3; i++) ell(c, px - 14 + i * 14, py - 6, 3, 3, 0, P.trimL, null);
      });
    }
  }

  function drawSkirt(c, P, hero, o) {
    var L = P.L, cx = 330, armor = L.armor;
    if (armor === 'robe') {
      var hem = 646;
      var pts = [[cx - 60, 496], [cx - 108, 570], [cx - 122, hem], [cx - 70, hem + 12], [cx - 20, hem - 6],
        [cx + 26, hem + 14], [cx + 76, hem - 4], [cx + 122, hem + 8], [cx + 108, 570], [cx + 60, 496]];
      shape(c, pts, true, lg(c, cx - 120, 490, cx + 120, hem, [[0, P.baseL], [.45, P.base], [1, P.baseD]]), o.outline ? P.ink : null, 2.2);
      c.save(); smoothPath(c, pts, true); c.clip();
      c.fillStyle = lg(c, cx - 60, 490, cx + 120, hem, [[0, 'rgba(255,255,255,.14)'], [.6, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.32)']]);
      c.fillRect(cx - 140, 480, 280, 200);
      c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 3;
      for (var i = 0; i < 5; i++) { c.beginPath(); c.moveTo(cx - 60 + i * 30, 500); c.quadraticCurveTo(cx - 70 + i * 34, 580, cx - 96 + i * 46, hem); c.stroke(); }
      c.restore();
      ribbon(c, [[cx - 120, hem - 6], [cx - 40, hem + 6], [cx + 40, hem - 2], [cx + 120, hem + 2]], 14, 14, P.white, P.inkSoft, 1.4);
      ribbon(c, [[cx - 116, hem - 22], [cx, hem - 12], [cx + 116, hem - 18]], 7, 7, P.trim, null);
    } else if (armor === 'heavy') {
      for (var t = -1; t <= 1; t++) {
        var x = cx + t * 46;
        shape(c, [[x - 26, 500], [x + 26, 500], [x + 32, 578], [x - 32, 578]], true,
          lg(c, x - 30, 500, x + 30, 578, [[0, P.baseL], [1, P.baseD]]), o.outline ? P.ink : null, 2);
        ribbon(c, [[x - 30, 570], [x + 30, 570]], 6, 6, P.trim, null);
      }
    } else {
      var h2 = armor === 'light' ? 540 : 566;
      var p2 = [[cx - 60, 496], [cx - 92, h2 - 20], [cx - 74, h2], [cx - 20, h2 - 10], [cx + 24, h2 + 6],
        [cx + 78, h2 - 6], [cx + 92, h2 - 24], [cx + 60, 496]];
      shape(c, p2, true, lg(c, cx - 90, 490, cx + 90, h2, [[0, P.baseL], [.5, P.base], [1, P.baseD]]), o.outline ? P.ink : null, 2.2);
      ribbon(c, [[cx - 84, h2 - 12], [cx, h2 - 2], [cx + 84, h2 - 16]], 8, 8, P.trim, null);
    }
  }

  function drawArms(c, P, hero, o) {
    var L = P.L, cx = 330, sleeve = (L.armor === 'robe');
    var skinGrad = lg(c, 240, 360, 460, 470, [[0, P.skinL], [1, P.skinD]]);
    var cloth = lg(c, 240, 350, 460, 470, [[0, P.baseL], [1, P.baseD]]);
    /* дальняя рука */
    limb(c, [[cx - 70, 366], [cx - 92, 436], [cx - 44, 462]], sleeve ? 40 : 24, sleeve ? 30 : 17,
      sleeve ? cloth : skinGrad, o.outline ? P.ink : null);
    if (!sleeve) limb(c, [[cx - 70, 366], [cx - 88, 412]], 26, 22, cloth, o.outline ? P.ink : null);
    ell(c, cx - 42, 464, 12, 10, .3, skinGrad, o.outline ? P.ink : null, 1.6);
    /* ближняя рука */
    limb(c, [[cx + 70, 366], [cx + 122, 352], [cx + 101, 296]], sleeve ? 40 : 24, sleeve ? 28 : 17,
      sleeve ? cloth : skinGrad, o.outline ? P.ink : null);
    if (!sleeve) limb(c, [[cx + 70, 366], [cx + 106, 356]], 26, 22, cloth, o.outline ? P.ink : null);
    ell(c, cx + 101, 294, 12, 11, -.4, skinGrad, o.outline ? P.ink : null, 1.6);
    if (L.armor === 'heavy') {
      ell(c, cx - 88, 424, 15, 13, .3, P.trimD, P.ink, 1.6);
      ell(c, cx + 116, 348, 15, 13, -.3, P.trimD, P.ink, 1.6);
    }
  }

  function drawWeapon(c, P, hero, o) {
    var kind = P.L.weapon, el = P.el, bl = P.L.bladeLen;
    var x0 = 150, y0 = 620, x1 = 540, y1 = 170;
    var dx = x1 - x0, dy = y1 - y0, len = Math.sqrt(dx * dx + dy * dy);
    var ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    function at(t, off) { return [x0 + dx * t + nx * (off || 0), y0 + dy * t + ny * (off || 0)]; }
    var metal = lg(c, x0, y0, x1, y1, [[0, '#7d8798'], [.35, '#e6ecf6'], [.6, '#9aa5b6'], [1, '#d8e2f0']]);
    var wood = lg(c, x0, y0, x1, y1, [[0, '#4b3524'], [.5, '#8a6238'], [1, '#5c4128']]);
    var goldG = lg(c, x0, y0, x1, y1, [[0, P.goldD], [.5, '#ffe9a8'], [1, P.gold]]);

    if (kind === 'staff' || kind === 'spear' || kind === 'scythe' || kind === 'axe' || kind === 'hammer') {
      ribbon(c, [[x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2], [x1, y1]], 13, 11, wood, o.outline ? P.ink : null, 2);
      ribbon(c, [[x0 + ux * 10, y0 + uy * 10], [x1 - ux * 10, y1 - uy * 10]], 4, 3, 'rgba(255,255,255,.18)', null);
      for (var b = 0; b < 4; b++) { var pp = at(.16 + b * .2); ell(c, pp[0], pp[1], 9, 7, Math.atan2(uy, ux), goldG, P.ink, 1.2); }
    }
    if (kind === 'staff') {
      var h = at(1.02);
      glow(c, h[0], h[1], 74, el.color2, .6 * o.glow);
      shape(c, [[h[0] - 30, h[1] + 26], [h[0] - 40, h[1] - 10], [h[0] - 12, h[1] - 44], [h[0] + 24, h[1] - 40],
        [h[0] + 40, h[1] - 6], [h[0] + 26, h[1] + 26]], true, goldG, P.ink, 2);
      ell(c, h[0], h[1] - 8, 22, 24, 0, rg(c, h[0] - 6, h[1] - 16, 2, 26, [[0, '#ffffff'], [.4, el.color2], [1, el.color]]), P.gold, 2);
      glow(c, h[0], h[1] - 8, 46, el.color2, .55 * o.glow);
      ribbon(c, [[h[0] - 34, h[1] + 6], [h[0] - 60, h[1] + 40], [h[0] - 46, h[1] + 86]], 9, 2, rgba(el.color2, .8), null);
    } else if (kind === 'sword' || kind === 'dagger') {
      var L2 = kind === 'dagger' ? .55 : .82;
      var tipX = x0 + dx * (1 + (L2 - .8)), tipY = y0 + dy * (1 + (L2 - .8));
      ribbon(c, [[x0 + dx * .22, y0 + dy * .22], [x0 + dx * .6, y0 + dy * .6], [tipX, tipY]], 26, 3, metal, o.outline ? P.ink : null, 2);
      ribbon(c, [[x0 + dx * .24, y0 + dy * .24], [tipX - ux * 8, tipY - uy * 8]], 6, 2, 'rgba(255,255,255,.6)', null);
      var gd = at(.2);
      ribbon(c, [[gd[0] - nx * 40 - ux * 6, gd[1] - ny * 40 - uy * 6], [gd[0] + nx * 40 + ux * 6, gd[1] + ny * 40 + uy * 6]], 14, 14, goldG, P.ink, 1.8);
      ribbon(c, [[x0, y0], [x0 + dx * .19, y0 + dy * .19]], 15, 13, wood, P.ink, 1.6);
      ell(c, x0, y0, 11, 11, 0, goldG, P.ink, 1.6);
      ell(c, gd[0], gd[1], 8, 8, 0, el.color, P.gold, 1.4); glow(c, gd[0], gd[1], 30, el.color2, .45 * o.glow);
    } else if (kind === 'hammer') {
      var hh = at(.96);
      c.save(); c.translate(hh[0], hh[1]); c.rotate(Math.atan2(uy, ux));
      shape(c, [[-34, -40], [34, -40], [42, 40], [-42, 40]], true, metal, P.ink, 2.2);
      c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(-30, -34, 60, 12);
      ell(c, 0, 0, 12, 12, 0, el.color, P.gold, 2); c.restore();
      glow(c, hh[0], hh[1], 46, el.color2, .4 * o.glow);
    } else if (kind === 'axe') {
      var ha = at(.9);
      c.save(); c.translate(ha[0], ha[1]); c.rotate(Math.atan2(uy, ux));
      shape(c, [[-10, -46], [46, -30], [56, 6], [40, 40], [-10, 34], [4, 0]], true, metal, P.ink, 2.2);
      shape(c, [[6, -30], [40, -20], [46, 4], [34, 26], [8, 22]], true, 'rgba(255,255,255,.22)', null);
      ell(c, -4, 0, 9, 9, 0, el.color, P.gold, 1.6); c.restore();
    } else if (kind === 'scythe') {
      var hs = at(1);
      ribbon(c, [[hs[0], hs[1]], [hs[0] - 70, hs[1] - 40], [hs[0] - 140, hs[1] - 10], [hs[0] - 170, hs[1] + 50]], 26, 3, metal, P.ink, 2);
      glow(c, hs[0] - 90, hs[1], 60, el.color2, .3 * o.glow);
    } else if (kind === 'spear') {
      var hp2 = at(1);
      c.save(); c.translate(hp2[0], hp2[1]); c.rotate(Math.atan2(uy, ux));
      shape(c, [[-6, 0], [26, -18], [78, 0], [26, 18]], true, metal, P.ink, 2);
      shape(c, [[6, 0], [30, -9], [62, 0], [30, 9]], true, 'rgba(255,255,255,.35)', null);
      ell(c, -8, 0, 9, 9, 0, el.color, P.gold, 1.4); c.restore();
      glow(c, hp2[0], hp2[1], 40, el.color2, .4 * o.glow);
    } else if (kind === 'bow') {
      ribbon(c, [[x0 + 40, y0 - 40], [x0 + 130, y0 - 190], [x0 + 60, y0 - 330]], 16, 16, wood, P.ink, 2.2);
      c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x0 + 40, y0 - 40); c.lineTo(x0 + 60, y0 - 330); c.stroke();
      ell(c, x0 + 108, y0 - 190, 12, 16, 0, goldG, P.ink, 1.6);
      glow(c, x0 + 108, y0 - 190, 34, el.color2, .4 * o.glow);
    } else if (kind === 'claw') {
      for (var k = -1; k <= 1; k++) {
        ribbon(c, [[x0 + 120 + k * 16, y0 - 150], [x0 + 150 + k * 26, y0 - 220], [x0 + 140 + k * 34, y0 - 280]], 12, 2, metal, P.ink, 1.6);
      }
      ell(c, x0 + 120, y0 - 140, 22, 16, -.5, P.trimD, P.ink, 1.8);
    } else if (kind === 'tome') {
      var tb = at(.72);
      c.save(); c.translate(tb[0], tb[1]); c.rotate(-.35);
      shape(c, [[-40, -30], [40, -30], [44, 34], [-44, 34]], true, '#3b2a55', P.ink, 2);
      shape(c, [[-34, -24], [34, -24], [36, 28], [-36, 28]], true, PAPER, P.inkSoft, 1.2);
      c.fillStyle = rgba(el.color, .8); c.fillRect(-4, -24, 8, 52);
      glow(c, 0, 0, 50, el.color2, .45 * o.glow); c.restore();
    } else if (kind === 'lantern') {
      var lb = at(.78);
      ribbon(c, [[lb[0], lb[1] - 60], [lb[0], lb[1] - 20]], 4, 4, P.goldD, null);
      shape(c, [[lb[0] - 26, lb[1] - 20], [lb[0] + 26, lb[1] - 20], [lb[0] + 22, lb[1] + 40], [lb[0] - 22, lb[1] + 40]], true, P.goldD, P.ink, 2);
      ell(c, lb[0], lb[1] + 10, 16, 22, 0, rg(c, lb[0], lb[1], 2, 24, [[0, '#fff'], [.5, el.color2], [1, el.color]]), null);
      glow(c, lb[0], lb[1] + 10, 76, el.color2, .55 * o.glow);
    } else { /* orb */
      var ob = at(.8);
      glow(c, ob[0], ob[1], 86, el.color2, .6 * o.glow);
      ell(c, ob[0], ob[1], 30, 30, 0, rg(c, ob[0] - 10, ob[1] - 12, 3, 36, [[0, '#ffffff'], [.35, el.color2], [1, el.color]]), P.gold, 2);
      c.save(); c.strokeStyle = rgba(P.gold, .8); c.lineWidth = 3;
      c.beginPath(); c.ellipse(ob[0], ob[1], 46, 16, -.5, 0, TAU); c.stroke(); c.restore();
    }

    /* кисть и tassels */
    ribbon(c, [[x0 + 6, y0 + 6], [x0 - 16, y0 + 60], [x0 - 4, y0 + 116]], 10, 3, rgba(el.color2, .85), null);
    ell(c, x0 + 2, y0 + 14, 8, 10, .3, P.gold, P.ink, 1.2);
    if (bl > 9) ribbon(c, [[x0 + 14, y0 + 10], [x0 + 34, y0 + 66], [x0 + 20, y0 + 120]], 7, 2, rgba(P.trim, .8), null);
  }

  function drawGrips(c, P, o) {
    var pts = [[286, 462], [431, 296]];
    pts.forEach(function (p) {
      c.save(); c.translate(p[0], p[1]); c.rotate(-.86);
      for (var i = 0; i < 3; i++) {
        ribbon(c, [[-10 + i * 8, -9], [-8 + i * 8, 9]], 7, 6, P.skinL, o.outline ? P.inkSoft : null, 1.2);
      }
      c.restore();
    });
  }

  function drawRibbons(c, P, hero, o, front) {
    var r = RNG(hero.seed + '|rib' + (front ? 1 : 0)), cx = 330;
    var n = front ? 2 : 3;
    for (var i = 0; i < n; i++) {
      var s = i % 2 ? 1 : -1;
      var y0 = front ? 500 + i * 40 : 380 + i * 60;
      var col = i === 0 ? P.trim : (i === 1 ? P.el.color2 : P.trimL);
      var pts = front
        ? [[cx + s * 40, y0], [cx + s * 170, y0 + 60 + r.f(-20, 20)], [cx + s * 250, y0 - 10], [cx + s * 300, y0 + 70]]
        : [[cx + s * 60, y0], [cx + s * 180, y0 - 40], [cx + s * 260, y0 + 50], [cx + s * 320, y0 - 20]];
      ribbon(c, pts, 26 - i * 4, 3, lg(c, cx, y0, cx + s * 320, y0 + 60,
        [[0, rgba(col, .95)], [.6, rgba(col, .7)], [1, rgba(col, .15)]]), o.outline ? P.inkSoft : null, 1.4);
    }
  }

  function drawFigure(c, hero, o, detail) {
    var P = palette(hero);
    c.lineJoin = 'round'; c.lineCap = 'round';
    glow(c, 330, 430, 260, P.el.color, .16 * o.glow);
    if (P.L.wings) drawWings(c, P, o);
    drawCape(c, P, hero, o);
    drawHairBack(c, P, hero, o);
    drawRibbons(c, P, hero, o, false);
    drawLegs(c, P, hero, o);
    drawTorso(c, P, hero, o);
    drawSkirt(c, P, hero, o);
    drawArms(c, P, hero, o);
    drawHead(c, P, hero, o);
    drawHairFront(c, P, hero, o);
    drawHeadwear(c, P, hero, o);
    drawWeapon(c, P, hero, o);
    if (detail) drawGrips(c, P, o);
    drawRibbons(c, P, hero, o, true);
    /* передний край свитка — глубина */
    scrollBand(c, [[-40, 812], [180, 848], [400, 800], [700, 852]], 62, .95);
    /* рим-свет */
    c.save(); c.globalCompositeOperation = 'lighter';
    glow(c, 470, 300, 200, P.el.color2, .12 * o.glow);
    glow(c, 200, 520, 200, P.el.color, .08 * o.glow);
    c.restore();
    if (detail) {
      var rr = RNG(hero.seed + '|spark');
      for (var i = 0; i < 14; i++) glow(c, rr.f(120, 560), rr.f(180, 800), rr.f(3, 9), '#ffffff', rr.f(.2, .6));
    }
  }

  /* ══════════ сборка слоёв и кэш ══════════ */
  var artCache = new Map(), thumbCache = new Map();

  function mkCanvas(W, H) {
    var c = document.createElement('canvas'); c.width = W; c.height = H; return c;
  }
  function buildLayers(hero, W, o) {
    var H = Math.round(W * AH / AW), k = W / AW;
    var bg = mkCanvas(W, H), fig = mkCanvas(W, H);
    var cb = bg.getContext('2d'), cf = fig.getContext('2d');
    cb.setTransform(k, 0, 0, k, 0, 0); cf.setTransform(k, 0, 0, k, 0, 0);
    var detail = W >= 380;
    drawBG(cb, hero, o, detail);
    drawFigure(cf, hero, o, detail);
    return { W: W, H: H, k: k, bg: bg, fig: fig };
  }
  function layers(hero, W, o) {
    var key = hero.id + '|' + W + '|' + (o.glow || 0).toFixed(2) + '|' + (o.outline ? 1 : 0);
    var hit = artCache.get(key);
    if (hit) return hit;
    var L = buildLayers(hero, W, o);
    artCache.set(key, L);
    while (artCache.size > 3) artCache.delete(artCache.keys().next().value);
    return L;
  }

  /* ══════════ анимированный оверлей ══════════ */
  var psets = new Map();
  function pset(hero, n) {
    var key = hero.id + '|' + n, hit = psets.get(key);
    if (hit) return hit;
    var r = RNG(hero.seed + '|pet'), a = [];
    for (var i = 0; i < n; i++) a.push({ x: r.f(0, AW), y: r.f(0, AH), s: r.f(.4, 1.5), ph: r.f(0, TAU), sz: r.f(3, 9), c: r.next(), rot: r.f(0, TAU) });
    while (psets.size > 40) psets.delete(psets.keys().next().value);
    psets.set(key, a);
    return a;
  }
  function overlay(c, hero, o, t) {
    var el = EL[hero.el], kind = el.particle, n = Math.round(o.particles || 0);
    var set = pset(hero, Math.max(0, Math.min(140, n)));
    for (var i = 0; i < set.length; i++) {
      var p = set[i], x = p.x, y = p.y, a = .5, rot = p.rot;
      if (kind === 'ember') { y = (p.y - t * 26 * p.s) % AH; if (y < 0) y += AH; x = p.x + Math.sin(t * 1.1 + p.ph) * 16; a = .35 + .35 * Math.abs(Math.sin(t * 1.4 + p.ph)); }
      else if (kind === 'snow') { y = (p.y + t * 20 * p.s) % AH; x = p.x + Math.sin(t * .7 + p.ph) * 22; a = .6; }
      else if (kind === 'spark') { y = (p.y - t * 46 * p.s) % AH; if (y < 0) y += AH; x = p.x + Math.sin(t * 1.8 + p.ph) * 10; a = .3 + .25 * Math.sin(t * 2 + p.ph); }
      else if (kind === 'spore') { y = p.y + Math.sin(t * .5 + p.ph) * 26; x = p.x + Math.cos(t * .35 + p.ph) * 30; a = .45; }
      else if (kind === 'mote') { x = 330 + Math.cos(t * .4 * p.s + p.ph) * (90 + p.x * .45); y = 400 + Math.sin(t * .4 * p.s + p.ph) * (120 + p.y * .2); a = .55; }
      else if (kind === 'shard') { x = (p.x + t * 16 * p.s) % AW; y = (p.y + t * 9 * p.s) % AH; a = .5; rot = p.rot + t * .6; }
      else { x = (p.x + t * 34 * p.s) % AW; y = p.y + Math.sin(t * .9 + p.ph) * 12; a = .35; }
      var col = p.c < .5 ? el.color2 : mix(el.color, '#ffffff', .35);
      c.save(); c.globalAlpha = clamp(a * (.45 + .55 * o.glow), 0, 1); c.translate(x, y); c.rotate(rot);
      if (kind === 'shard') { c.fillStyle = col; c.beginPath(); c.moveTo(0, -p.sz); c.lineTo(p.sz * .6, 0); c.lineTo(0, p.sz); c.lineTo(-p.sz * .6, 0); c.closePath(); c.fill(); }
      else if (kind === 'snow' || kind === 'mote') { c.fillStyle = col; c.beginPath(); c.arc(0, 0, p.sz * .45, 0, TAU); c.fill(); }
      else { c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, p.sz, p.sz * .55, 0, 0, TAU); c.fill(); }
      c.restore();
    }
    /* искры по нимбу */
    if (o.glow > 0) {
      var nn = 5 + hero.rarity * 2;
      for (var q = 0; q < nn; q++) {
        var ang = t * .35 + q * TAU / nn;
        glow(c, 330 + Math.cos(ang) * 168, 296 + Math.sin(ang) * 168, 14, el.color2, .5 * o.glow);
      }
      c.save(); c.globalCompositeOperation = 'lighter';
      var sweep = ((t * .06) % 1) * (AW + 400) - 200;
      c.fillStyle = lg(c, sweep - 120, 0, sweep + 120, AH, [[0, rgba('#ffffff', 0)], [.5, rgba(el.color2, .05 * o.glow)], [1, rgba('#ffffff', 0)]]);
      c.fillRect(0, 0, AW, AH); c.restore();
    }
    /* виньетка и грейд */
    c.fillStyle = rg(c, 330, 430, 260, 620, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(6,3,12,.55)']]);
    c.fillRect(0, 0, AW, AH);
    c.fillStyle = lg(c, 0, 0, 0, AH, [[0, rgba(el.color2, .05)], [.5, 'rgba(0,0,0,0)'], [1, rgba(el.color, .07)]]);
    c.fillRect(0, 0, AW, AH);
    if (o.guides) {
      c.strokeStyle = 'rgba(34,211,238,.35)'; c.lineWidth = 1.5;
      [AW / 3, AW * 2 / 3].forEach(function (x) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, AH); c.stroke(); });
      [AH / 3, AH * 2 / 3].forEach(function (y) { c.beginPath(); c.moveTo(0, y); c.lineTo(AW, y); c.stroke(); });
      c.strokeStyle = 'rgba(255,45,149,.4)';
      c.beginPath(); c.moveTo(330, 0); c.lineTo(330, AH); c.stroke();
    }
  }

  function portrait(canvas, hero, o, t) {
    var grid = o.grid || 96, sc = (o.scale || 4) / 4;
    var W = Math.max(220, Math.round(grid * 7 * sc));
    var H = Math.round(W * AH / AW);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    canvas.style.imageRendering = 'auto';
    var L = layers(hero, W, o);
    var c = canvas.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W, H);
    c.imageSmoothingEnabled = true;
    c.drawImage(L.bg, 0, 0);
    var bob = Math.sin(t * .8) * 3 * L.k, breathe = 1 + Math.sin(t * .8) * .003;
    c.save();
    c.translate(W / 2, H * .62); c.scale(breathe, breathe); c.translate(-W / 2, -H * .62);
    c.drawImage(L.fig, 0, bob);
    c.restore();
    c.setTransform(L.k, 0, 0, L.k, 0, 0);
    overlay(c, hero, o, t);
    c.setTransform(1, 0, 0, 1, 0, 0);
  }

  function staticArt(hero, W, o) {
    var L = buildLayers(hero, W, o), out = mkCanvas(L.W, L.H), c = out.getContext('2d');
    c.drawImage(L.bg, 0, 0); c.drawImage(L.fig, 0, 0);
    c.setTransform(L.k, 0, 0, L.k, 0, 0);
    c.fillStyle = rg(c, 330, 430, 260, 620, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(6,3,12,.5)']]);
    c.fillRect(0, 0, AW, AH);
    c.setTransform(1, 0, 0, 1, 0, 0);
    return out;
  }

  function thumb(canvas, hero) {
    var W = 180, H = Math.round(W * AH / AW), key = hero.id;
    var src = thumbCache.get(key);
    if (!src) {
      src = staticArt(hero, W, { glow: .6, outline: true, particles: 0, guides: false });
      thumbCache.set(key, src);
      while (thumbCache.size > 30) thumbCache.delete(thumbCache.keys().next().value);
    }
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    canvas.style.imageRendering = 'auto';
    var c = canvas.getContext('2d');
    c.clearRect(0, 0, W, H); c.imageSmoothingEnabled = true;
    c.drawImage(src, 0, 0);
  }

  /* ══════════ ПИКСЕЛЬНАЯ МИНИ-ФИГУРКА ══════════ */
  function px(ctx, k) {
    function s(v) { return Math.round(v); }
    return {
      r: function (x, y, w, h, col) {
        if (!col) return;
        var X = s(x), Y = s(y), W2 = Math.max(1, s(x + w) - X), H2 = Math.max(1, s(y + h) - Y);
        ctx.fillStyle = col; ctx.fillRect(X * k, Y * k, W2 * k, H2 * k);
      },
      d: function (x, y, col) { this.r(x, y, 1, 1, col); },
      line: function (x0, y0, x1, y1, col, th) {
        th = th || 1;
        var dx = x1 - x0, dy = y1 - y0, n = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy))));
        for (var i = 0; i <= n; i++) { var t = i / n; this.r(x0 + dx * t - (th - 1) / 2, y0 + dy * t - (th - 1) / 2, th, th, col); }
      },
      ell: function (cx, cy, rx, ry, col) {
        if (rx <= 0 || ry <= 0) return;
        for (var y = -Math.round(ry); y <= Math.round(ry); y++) {
          var q = 1 - (y * y) / (ry * ry); if (q < 0) continue;
          var w = rx * Math.sqrt(q); this.r(cx - w, cy + y, w * 2, 1, col);
        }
      }
    };
  }

  function spriteWeapon(P, kind, hx, hy, ang, el, L) {
    var metal = '#dbe3f0', metalD = '#8b94a6', wood = '#7a5433', len = 6 + L.bladeLen * .5;
    var tx = hx + Math.cos(ang) * len, ty = hy + Math.sin(ang) * len;
    if (kind === 'orb' || kind === 'tome' || kind === 'lantern') {
      if (kind === 'tome') { P.r(hx - 1, hy - 3, 5, 5, '#3b2a55'); P.r(hx, hy - 2, 3, 3, PAPER); P.d(hx + 1, hy - 1, el.color); }
      else if (kind === 'lantern') { P.r(hx, hy - 4, 3, 5, GOLDD); P.r(hx + 1, hy - 3, 1, 3, el.color2); P.d(hx + 1, hy - 5, GOLD); }
      else { P.ell(hx + 1, hy - 2, 2.5, 2.5, el.color); P.d(hx, hy - 3, '#ffffff'); P.d(hx + 2, hy - 1, el.color2); }
      return;
    }
    if (kind === 'bow') {
      for (var i = 0; i < 9; i++) { var a = -1.2 + i * .3; P.d(hx + Math.cos(a) * 3, hy - 5 + Math.sin(a) * 6 + 5, wood); }
      P.line(hx + 1, hy - 6, hx + 1, hy + 5, 'rgba(255,255,255,.55)', 1); return;
    }
    if (kind === 'claw') { for (var c2 = -1; c2 <= 1; c2++) P.line(hx, hy, tx + c2 * 1.5, ty - 2 - Math.abs(c2), metal, 1); return; }
    var haft = (kind === 'staff' || kind === 'axe' || kind === 'hammer' || kind === 'spear' || kind === 'scythe');
    P.line(hx, hy, tx, ty, haft ? wood : metalD, 1);
    P.line(hx, hy - 1, tx, ty - 1, haft ? shade(wood, .2) : metal, 1);
    if (kind === 'hammer') { P.r(tx - 3, ty - 3, 6, 5, metalD); P.r(tx - 2, ty - 2, 4, 2, metal); P.d(tx, ty, el.color); }
    else if (kind === 'axe') { P.r(tx - 3, ty - 3, 5, 6, metalD); P.r(tx - 3, ty - 3, 2, 4, metal); P.d(tx - 1, ty, el.color); }
    else if (kind === 'scythe') { for (var s2 = 0; s2 < 6; s2++) P.d(tx - s2, ty - 1 + Math.round(Math.sin(s2 * .55) * 2.5), s2 < 2 ? metal : metalD); }
    else if (kind === 'staff') { P.ell(tx, ty, 2.5, 2.5, el.color); P.d(tx - 1, ty - 1, '#fff'); P.d(tx + 1, ty + 1, el.color2); P.r(tx - 3, ty - 3, 6, 1, GOLD); }
    else if (kind === 'spear') { P.line(tx, ty, tx + Math.cos(ang) * 4, ty + Math.sin(ang) * 4, metal, 2); P.d(tx, ty, el.color2); }
    else {
      P.d(tx, ty, '#ffffff');
      var gx = hx + Math.cos(ang) * len * .32, gy = hy + Math.sin(ang) * len * .32;
      P.line(gx - Math.sin(ang) * 2.5, gy + Math.cos(ang) * 2.5, gx + Math.sin(ang) * 2.5, gy - Math.cos(ang) * 2.5, GOLD, 1);
      P.d(gx, gy, el.color);
    }
  }

  function sprite(canvas, hero, o, t) {
    var S = clamp(o.spriteScale || 6, 2, 10) | 0, W = 40 * S;
    if (canvas.width !== W || canvas.height !== W) { canvas.width = W; canvas.height = W; }
    canvas.style.imageRendering = 'pixelated';
    var c = canvas.getContext('2d');
    c.imageSmoothingEnabled = false; c.clearRect(0, 0, W, W);
    var P = px(c, S);
    var L = hero.look, el = EL[hero.el], pal = D.armorPals[L.armorPal];
    var skin = D.skins[L.skin], skinD = shade(skin, -.2), skinL = shade(skin, .16);
    var hair = D.hairColors[L.hairColor], hairL = shade(hair, .26), hairD = shade(hair, -.3);
    var base = pal[0], baseL = shade(base, .24), baseD = shade(base, -.3), trim = pal[1];
    var pants = (L.armor === 'robe' || L.armor === 'light') ? '#efeaf6' : shade(base, -.42);
    var ink = o.outline ? '#160d22' : null;
    var st = D.hairStyles[L.hair], act = o.action || 'idle';
    var bob = 0, lean = 0, phase = 0, wAng = -1.05, slash = 0, cast = -1, up = 0;

    if (act === 'idle') { bob = Math.round(Math.sin(t * 2) * .7); wAng = -1.05 + Math.sin(t * 1.1) * .08; }
    else if (act === 'walk') { phase = Math.floor((t * 5) % 4); bob = (phase % 2) ? 0 : 1; wAng = -1.15 + Math.sin(t * 5) * .24; }
    else if (act === 'attack') {
      var p = (t * 1.05) % 1;
      if (p < .34) { wAng = lerp(-1.0, -2.45, p / .34); lean = -1; }
      else if (p < .5) { wAng = lerp(-2.45, .6, (p - .34) / .16); lean = 1; slash = (p - .34) / .16; }
      else if (p < .62) { wAng = .6; lean = 1; slash = 1 - (p - .5) / .12; }
      else { wAng = lerp(.6, -1.0, (p - .62) / .38); }
    } else { cast = (t * .8) % 1; up = 1; wAng = -1.6; bob = Math.round(Math.sin(t * 2.4) * .7); }

    var cx = 20 + lean, feet = 36, headTop = 6 + bob, headH = 12, headW = 14;
    var bodyY = headTop + headH, bodyH = 9, legY = bodyY + bodyH, legH = feet - legY;
    function part(x, y, w, h, col) { if (ink) P.r(x - 1, y - 1, w + 2, h + 2, ink); P.r(x, y, w, h, col); }

    P.ell(20, 37, 8, 2, 'rgba(6,3,12,.42)');
    /* плащ */
    if (L.cape) {
      var sway = Math.sin(t * 2.2), cl = [0, 7, 10, 12, 12][L.cape], cc = L.cape === 4 ? trim : shade(base, -.12);
      for (var y = 0; y < cl; y++) { var w = 6 + y * .3; P.r(cx - w + sway * (y / cl), bodyY - 1 + y, w * 2, 1, y % 4 === 3 ? shade(cc, -.18) : cc); }
    }
    if (L.wings) [-1, 1].forEach(function (s) { for (var i = 0; i < 3; i++) P.line(cx + s * 6, bodyY + 1, cx + s * (10 + i * 2), bodyY - 3 + i * 3, rgba(el.color2, .75), 1); });
    /* волосы сзади */
    if (st !== 'bald' && st !== 'mohawk') {
      P.r(cx - 8, headTop + 1, 16, st === 'short' ? 9 : 15, hairD);
      if (st === 'long' || st === 'wild') { P.r(cx - 10, headTop + 5, 3, 12, hairD); P.r(cx + 7, headTop + 5, 3, 12, hairD); }
      if (st === 'ponytail') P.r(cx + 8, headTop + 3, 4, 9, hairD);
      if (st === 'braid') for (var b = 0; b < 4; b++) P.r(cx - 10 + (b % 2), headTop + 6 + b * 3, 3, 3, b % 2 ? hairD : hair);
    }
    /* ноги */
    var o1 = phase === 1 ? 1 : phase === 3 ? -1 : 0, o2 = -o1;
    var l1 = legH - (phase === 1 ? 1 : 0), l2 = legH - (phase === 3 ? 1 : 0);
    part(cx - 5 + o1, legY, 3, l1, pants); P.r(cx - 5 + o1, legY + l1 - 2, 4, 2, shade(base, -.4));
    part(cx + 2 + o2, legY, 3, l2, pants); P.r(cx + 1 + o2, legY + l2 - 2, 4, 2, shade(base, -.4));
    if (L.armor === 'robe' || L.armor === 'light') { P.r(cx - 5 + o1, legY, 3, 1, trim); P.r(cx + 2 + o2, legY, 3, 1, trim); }
    /* дальняя рука */
    var sw = act === 'walk' ? [0, -1, 0, 1][phase] : 0, armY = bodyY + 1 - (up ? 3 : 0);
    part(cx - 9, armY + sw, 3, 6, baseD);
    /* корпус */
    part(cx - 6, bodyY, 12, bodyH, base);
    P.r(cx - 6, bodyY, 12, 1, trim);
    P.r(cx + 3, bodyY + 1, 3, bodyH - 1, baseD);
    P.r(cx - 6, bodyY + 1, 2, bodyH - 2, baseL);
    P.r(cx - 1, bodyY + 3, 3, 3, el.color); P.d(cx, bodyY + 3, el.color2);
    P.r(cx - 6, bodyY + bodyH - 2, 12, 2, shade(base, -.42)); P.r(cx - 1, bodyY + bodyH - 2, 3, 2, trim);
    if (L.armor === 'heavy') { P.r(cx - 8, bodyY, 3, 4, baseL); P.r(cx + 5, bodyY, 3, 4, baseL); P.d(cx - 7, bodyY + 1, trim); P.d(cx + 6, bodyY + 1, trim); }
    if (L.armor === 'robe') { P.r(cx - 7, bodyY + bodyH - 1, 14, 4, base); P.r(cx - 7, bodyY + bodyH + 2, 14, 1, trim); }
    /* ближняя рука */
    part(cx + 6, armY - sw, 3, 6, baseL);
    /* голова */
    part(cx - headW / 2, headTop, headW, headH, skin);
    P.r(cx + headW / 2 - 3, headTop + 2, 3, headH - 3, skinD);
    P.r(cx - headW / 2, headTop + 2, 2, headH - 4, skinL);
    var blink = (t % 3.6) < .13;
    if (blink) { P.r(cx - 4, headTop + 7, 3, 1, shade(skin, -.5)); P.r(cx + 2, headTop + 7, 3, 1, shade(skin, -.5)); }
    else {
      [-4, 2].forEach(function (dx) {
        P.r(cx + dx, headTop + 5, 3, 4, '#fdfaff');
        P.r(cx + dx + (dx < 0 ? 1 : 0), headTop + 6, 2, 3, L.glowEyes ? el.color2 : D.eyeColors[L.eyes]);
        P.d(cx + dx + (dx < 0 ? 1 : 0), headTop + 6, '#ffffff');
        P.r(cx + dx, headTop + 4, 3, 1, 'rgba(30,16,40,.9)');
      });
      if (L.glowEyes) { P.r(cx - 5, headTop + 5, 11, 4, rgba(el.color2, .28)); }
    }
    P.r(cx - 5, headTop + 9, 2, 1, 'rgba(255,120,140,.5)'); P.r(cx + 4, headTop + 9, 2, 1, 'rgba(255,120,140,.5)');
    P.r(cx - 1, headTop + 10, 3, 1, 'rgba(150,50,70,.8)');
    if (L.beard) P.r(cx - 3, headTop + 10, 7, 2, hairD);
    if (L.scar) P.d(cx - 6, headTop + 4, 'rgba(190,80,90,.9)');
    /* волосы спереди */
    if (st !== 'bald') {
      P.r(cx - headW / 2 - 1, headTop - 1, headW + 2, 4, hair);
      P.r(cx - headW / 2 - 1, headTop - 1, headW + 2, 1, hairL);
      P.r(cx - headW / 2 - 1, headTop + 3, 2, 4, hair); P.r(cx + headW / 2 - 1, headTop + 3, 2, 4, hair);
      P.d(cx - 2, headTop + 3, hair); P.d(cx + 3, headTop + 3, hair);
      if (st === 'mohawk') { P.r(cx - 2, headTop - 4, 4, 4, hair); P.d(cx, headTop - 5, hairL); }
      if (st === 'bun') { P.ell(cx + 7, headTop - 1, 3, 3, hair); P.d(cx + 6, headTop - 2, hairL); }
      if (st === 'wild') { P.d(cx - 9, headTop - 2, hair); P.d(cx + 8, headTop - 2, hair); P.d(cx - 10, headTop + 2, hairD); }
      if (st === 'tendrils') { P.d(cx - 9, headTop + 9, el.color2); P.d(cx + 8, headTop + 9, el.color2); }
      P.r(cx + 2, headTop - 3, 1, 2, hairL);
    }
    /* головной убор */
    if (L.helm === 'circlet') { P.r(cx - 8, headTop + 2, 16, 1, GOLD); P.d(cx, headTop + 2, el.color); }
    else if (L.helm === 'hood') { P.r(cx - 9, headTop - 2, 18, 4, base); P.r(cx - 9, headTop + 1, 2, 8, base); P.r(cx + 7, headTop + 1, 2, 8, base); P.r(cx - 9, headTop - 2, 18, 1, trim); }
    else if (L.helm === 'visor') { P.r(cx - 8, headTop + 2, 16, 2, shade(trim, -.3)); P.r(cx - 6, headTop + 3, 12, 1, rgba(el.color2, .9)); }
    else if (L.helm === 'horned') { P.r(cx - 8, headTop + 2, 16, 1, trim); P.d(cx - 9, headTop - 1, '#e8dcc0'); P.d(cx - 10, headTop - 3, '#f6ecd6'); P.d(cx + 8, headTop - 1, '#e8dcc0'); P.d(cx + 9, headTop - 3, '#f6ecd6'); }
    else if (L.helm === 'crown') { P.r(cx - 6, headTop - 3, 12, 2, GOLD); P.d(cx - 4, headTop - 5, GOLD); P.d(cx, headTop - 6, '#fff3c4'); P.d(cx + 4, headTop - 5, GOLD); P.d(cx, headTop - 3, el.color); }
    else if (L.helm === 'mask') P.r(cx - 3, headTop + 10, 7, 2, shade(trim, -.25));
    if (L.horns) { P.d(cx - 7, headTop - 2, '#3d2b4a'); P.d(cx + 6, headTop - 2, '#3d2b4a'); }
    if (L.halo) { P.r(cx - 5, headTop - 5, 10, 1, '#ffd85e'); P.d(cx - 6, headTop - 4, '#ffd85e'); P.d(cx + 5, headTop - 4, '#ffd85e'); }
    /* оружие и эффекты */
    var hx = cx + 9, hy = armY + 5 - sw;
    spriteWeapon(P, L.weapon, hx, hy, wAng, el, L);
    if (slash > 0) {
      for (var s3 = 0; s3 < 10; s3++) {
        var a3 = -2.45 + 3.05 * (s3 / 9) * clamp(slash * 1.4, 0, 1);
        P.r(cx + 2 + Math.cos(a3) * 12, bodyY + 2 + Math.sin(a3) * 12, 2, 2, rgba(el.color2, .6 * slash));
      }
    }
    if (cast >= 0) {
      var rr = 1.5 + cast * 3.5, oy = headTop - 7;
      P.ell(cx, oy, rr + 2, rr + 2, rgba(el.color, .22));
      P.ell(cx, oy, rr, rr, el.color); P.ell(cx - 1, oy - 1, Math.max(1, rr - 2), Math.max(1, rr - 2), mix(el.color, '#ffffff', .6));
      for (var q3 = 0; q3 < 3; q3++) { var a4 = t * 2 + q3 * 2.09; P.d(cx + Math.cos(a4) * (rr + 4), oy + Math.sin(a4) * (rr + 3), el.color2); }
      if (cast > .86) for (var e2 = 0; e2 < 12; e2++) { var a5 = e2 / 12 * TAU; P.d(cx + Math.cos(a5) * (rr + 7), oy + Math.sin(a5) * (rr + 6), rgba(el.color2, .6)); }
    }
    /* частицы стихии */
    var n = Math.min(16, Math.round((o.particles || 0) * .22));
    var set = pset(hero, n);
    for (var i2 = 0; i2 < set.length; i2++) {
      var pp = set[i2], yy = (pp.y - t * 22 * pp.s) % AH; if (yy < 0) yy += AH;
      P.d(pp.x / AW * 40, yy / AH * 40, rgba(pp.c < .5 ? el.color2 : el.color, .55));
    }
    if (hero.rarity >= 4 && o.glow > 0) {
      for (var i3 = 0; i3 < 5; i3++) { var a6 = t * .8 + i3 * 1.256; P.d(20 + Math.cos(a6) * 14, 22 + Math.sin(a6) * 11, rgba(el.color2, .55 * o.glow)); }
    }
    if (o.crt) { c.fillStyle = 'rgba(0,0,0,.14)'; for (var sy = 0; sy < W; sy += S) c.fillRect(0, sy, W, Math.max(1, Math.floor(S / 2))); }
    if (o.guides) { c.strokeStyle = 'rgba(34,211,238,.2)'; c.lineWidth = 1; for (var gx = 0; gx <= 40; gx += 8) { c.beginPath(); c.moveTo(gx * S, 0); c.lineTo(gx * S, W); c.moveTo(0, gx * S); c.lineTo(W, gx * S); c.stroke(); } }
  }

  /* ══════════ радар статов ══════════ */
  function radar(canvas, hero) {
    var W = 260, H = 230;
    canvas.width = W; canvas.height = H; canvas.style.imageRendering = 'auto';
    var c = canvas.getContext('2d');
    c.clearRect(0, 0, W, H);
    var cx = W / 2, cy = 108, R = 74, n = D.statMeta.length, i;
    var rar = D.rarities[hero.rarity];
    c.lineWidth = 1;
    for (var ring = 1; ring <= 3; ring++) {
      c.beginPath();
      for (i = 0; i < n; i++) {
        var a = -Math.PI / 2 + i * TAU / n, rr = R * ring / 3;
        var x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.closePath(); c.strokeStyle = 'rgba(166,149,201,.18)'; c.stroke();
    }
    for (i = 0; i < n; i++) {
      var a2 = -Math.PI / 2 + i * TAU / n;
      c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a2) * R, cy + Math.sin(a2) * R);
      c.strokeStyle = 'rgba(166,149,201,.14)'; c.stroke();
    }
    c.beginPath();
    for (i = 0; i < n; i++) {
      var m = D.statMeta[i], v = clamp(hero.stats[m.k] / m.max, .05, 1), a3 = -Math.PI / 2 + i * TAU / n;
      var x2 = cx + Math.cos(a3) * R * v, y2 = cy + Math.sin(a3) * R * v;
      i ? c.lineTo(x2, y2) : c.moveTo(x2, y2);
    }
    c.closePath(); c.fillStyle = rgba(rar.color, .24); c.fill();
    c.strokeStyle = rar.color; c.lineWidth = 2; c.stroke();
    c.font = '600 11px ui-monospace, monospace'; c.textAlign = 'center';
    for (i = 0; i < n; i++) {
      var m2 = D.statMeta[i], v2 = clamp(hero.stats[m2.k] / m2.max, .05, 1), a4 = -Math.PI / 2 + i * TAU / n;
      c.beginPath(); c.arc(cx + Math.cos(a4) * R * v2, cy + Math.sin(a4) * R * v2, 3.4, 0, TAU); c.fillStyle = m2.color; c.fill();
      var lx = cx + Math.cos(a4) * (R + 24), ly = cy + Math.sin(a4) * (R + 22);
      c.fillStyle = m2.color; c.fillText(m2.label, lx, ly);
      c.fillStyle = '#a695c9'; c.fillText(String(hero.stats[m2.k]) + (m2.k === 'crit' ? '%' : ''), lx, ly + 13);
    }
  }

  /* ══════════ экспорт PNG-карты ══════════ */
  function fitText(c, text, max, size, weight) {
    var s = size;
    do { c.font = (weight || 700) + ' ' + s + 'px ui-monospace, monospace'; if (c.measureText(text).width <= max) break; s -= 2; } while (s > 12);
    return s;
  }
  function card(hero) {
    var W = 880, H = 1500, cv = mkCanvas(W, H), c = cv.getContext('2d');
    var rar = D.rarities[hero.rarity], cls = CLS[hero.cls], el = EL[hero.el], bio = BIO[hero.biome];
    c.fillStyle = lg(c, 0, 0, W, H, [[0, '#170c2a'], [.5, '#241040'], [1, '#0c0618']]);
    c.fillRect(0, 0, W, H);
    c.strokeStyle = rar.color; c.lineWidth = 6; c.strokeRect(12, 12, W - 24, H - 24);
    var art = staticArt(hero, 800, { glow: .85, outline: true, particles: 0, guides: false });
    c.imageSmoothingEnabled = true;
    c.drawImage(art, 40, 40, 800, Math.round(800 * AH / AW));
    var sc = mkCanvas(240, 240);
    sprite(sc, hero, { spriteScale: 6, action: 'idle', particles: 18, glow: .85, outline: true, crt: false }, .35);
    var py = 40 + Math.round(800 * AH / AW) - 250;
    c.fillStyle = 'rgba(8,5,15,.8)'; c.fillRect(W - 290, py, 250, 250);
    c.strokeStyle = rar.color; c.lineWidth = 2; c.strokeRect(W - 290, py, 250, 250);
    c.drawImage(sc, W - 285, py + 5, 240, 240);
    var ty = 40 + Math.round(800 * AH / AW) + 54;
    c.textAlign = 'left';
    c.fillStyle = rar.color; c.font = '700 22px ui-monospace, monospace';
    c.fillText(rar.name.toUpperCase() + '  ' + '★'.repeat(rar.stars), 44, ty);
    c.fillStyle = '#f6ecff'; fitText(c, hero.name, 792, 48); c.fillText(hero.name, 44, ty + 50);
    c.fillStyle = rar.color; c.font = '600 20px ui-monospace, monospace'; c.fillText(hero.title, 44, ty + 80);
    c.fillStyle = '#c9b8e6'; c.font = '16px ui-monospace, monospace';
    c.fillText(cls.name + ' · ' + el.name + ' · ' + bio.name + ' · Ур.' + hero.level + ' · Сила ' + hero.power, 44, ty + 110);
    var bx = 44;
    for (var i = 0; i < D.statMeta.length; i++) {
      var m = D.statMeta[i];
      c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(bx, ty + 130, 128, 38);
      c.fillStyle = m.color; c.fillRect(bx, ty + 130, 4, 38);
      c.font = '600 11px ui-monospace, monospace'; c.fillText(m.label, bx + 12, ty + 146);
      c.font = '700 15px ui-monospace, monospace'; c.fillText(String(hero.stats[m.k]) + (m.k === 'crit' ? '%' : ''), bx + 12, ty + 163);
      bx += 134;
    }
    c.fillStyle = '#7c6b9c'; c.font = '13px ui-monospace, monospace';
    c.fillText('PIXEL FORGE · геном ' + hero.genome.slice(0, 66), 44, H - 34);
    return cv;
  }

  PF.PIXEL = {
    portrait: portrait, sprite: sprite, thumb: thumb, radar: radar, card: card,
    invalidate: function (id) {
      artCache.forEach(function (v, k) { if (k.indexOf(id + '|') === 0) artCache.delete(k); });
      thumbCache.delete(id);
      psets.forEach(function (v, k) { if (k.indexOf(id + '|') === 0) psets.delete(k); });
    }
  };
})(window);
