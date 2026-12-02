/* Весь арт рисуется кодом: сцена, бюст, анимированная фигурка, радар, PNG-карта. */
(function (g) {
  'use strict';
  var PF = g.PF, D = PF.DATA, RNG = PF.RNG, mix = PF.mixHex, shade = PF.shade, rgba = PF.rgba,
      clamp = PF.clamp, lerp = PF.lerp;
  var CLS = {}, EL = {}, BIO = {};
  D.classes.forEach(function (c) { CLS[c.id] = c; });
  D.elements.forEach(function (e) { EL[e.id] = e; });
  D.biomes.forEach(function (b) { BIO[b.id] = b; });

  /* ── кисть: всё выравнивается по логической пиксельной сетке ── */
  function painter(ctx, k, q) {
    function snap(v) { return Math.round(v / q) * q; }
    var P = {
      ctx: ctx, k: k, q: q,
      rect: function (x, y, w, h, c) {
        if (!c) return;
        var x0 = snap(x), y0 = snap(y), x1 = snap(x + w), y1 = snap(y + h);
        var X = Math.round(x0 * k), Y = Math.round(y0 * k);
        var W = Math.max(1, Math.round((x1 - x0) * k)), H = Math.max(1, Math.round((y1 - y0) * k));
        ctx.fillStyle = c; ctx.fillRect(X, Y, W, H);
      },
      dot: function (x, y, c) { this.rect(x, y, this.q, this.q, c); },
      line: function (x0, y0, x1, y1, c, th) {
        th = th || 1;
        var dx = x1 - x0, dy = y1 - y0, n = Math.max(Math.abs(dx), Math.abs(dy)), i;
        n = Math.max(1, Math.round(n));
        for (i = 0; i <= n; i++) {
          var t = i / n;
          this.rect(x0 + dx * t - (th - 1) / 2, y0 + dy * t - (th - 1) / 2, th, th, c);
        }
      },
      ellipse: function (cx, cy, rx, ry, c) {
        if (rx <= 0 || ry <= 0) return;
        var RY = Math.round(ry);
        for (var y = -RY; y <= RY; y++) {
          var kk = 1 - (y * y) / (ry * ry); if (kk < 0) continue;
          var w = rx * Math.sqrt(kk);
          this.rect(cx - w, cy + y, w * 2, 1, c);
        }
      },
      ring: function (cx, cy, rx, ry, c) {
        var RY = Math.round(ry);
        for (var y = -RY; y <= RY; y++) {
          var kk = 1 - (y * y) / (ry * ry); if (kk < 0) continue;
          var w = rx * Math.sqrt(kk);
          this.rect(cx - w, cy + y, 1, 1, c); this.rect(cx + w - 1, cy + y, 1, 1, c);
        }
      }
    };
    return P;
  }

  /* ── сцена ── */
  function drawProps(P, hero, b, r, HZ) {
    var n = r.i(4, 7), i, y;
    for (i = 0; i < n; i++) {
      var x = r.i(3, 92), s = r.f(.7, 1.35), col = mix(b.mid, b.sky[2], .12 + r.next() * .18), h, w, ww, d;
      if (b.prop === 'peaks') {
        h = r.i(14, 30) * s; w = r.i(8, 16) * s;
        for (y = 0; y < h; y++) { ww = Math.max(1, w * (1 - y / h)); P.rect(x - ww / 2, HZ - y, ww, 1, y > h * .76 ? mix(col, '#ffffff', .4) : col); }
      } else if (b.prop === 'crystals') {
        h = r.i(12, 26) * s; w = r.i(3, 7) * s;
        for (y = 0; y < h; y++) { var t = y / h; ww = Math.max(1, w * (t < .7 ? t / .7 : (1 - t) / .3)); P.rect(x - ww / 2, HZ - y, ww, 1, col); }
        P.rect(x - 1, HZ - h * .6, 1, h * .4, rgba('#ffffff', .35));
      } else if (b.prop === 'shrooms') {
        h = r.i(8, 18) * s; w = r.i(6, 12) * s;
        P.rect(x - 1, HZ - h, 2, h, mix(col, '#ffffff', .3));
        P.ellipse(x, HZ - h, w / 2, Math.max(2, w / 3), col);
        for (d = 0; d < 3; d++) P.rect(x - w / 3 + d * w / 3, HZ - h - 1, 1, 1, rgba('#ffffff', .45));
      } else if (b.prop === 'pillars') {
        h = r.i(16, 34) * s; w = r.i(5, 8) * s;
        P.rect(x - w / 2, HZ - h, w, h, col);
        P.rect(x - w / 2 - 1, HZ - h - 2, w + 2, 2, mix(col, '#ffffff', .22));
        P.rect(x - w / 2, HZ - h, 1, h, rgba('#ffffff', .14));
      } else if (b.prop === 'obelisks') {
        h = r.i(18, 34) * s; w = r.i(4, 7) * s;
        for (y = 0; y < h; y++) { ww = Math.max(2, w * (1 - y / h * .45)); P.rect(x - ww / 2, HZ - y, ww, 1, col); }
        for (d = 0; d < 3; d++) P.rect(x - 1, HZ - h * .72 + d * 4, 2, 2, rgba(EL[hero.el].color, .75));
      } else if (b.prop === 'towers') {
        h = r.i(20, 40) * s; w = r.i(7, 12) * s;
        P.rect(x - w / 2, HZ - h, w, h, col);
        for (y = 0; y < 4; y++) P.rect(x - w / 2 + y * .6, HZ - h - 4 + y, Math.max(1, w - y * 1.2), 1, mix(col, '#000000', .3));
        for (d = 0; d < 3; d++) P.rect(x - 1, HZ - h + 6 + d * 7, 2, 3, rgba('#ffb020', .8));
      } else if (b.prop === 'shards') {
        h = r.i(8, 18) * s; w = r.i(4, 8) * s; var fy = r.i(10, 42);
        for (y = 0; y < h; y++) { ww = Math.max(1, w * Math.sin(Math.PI * (y / h))); P.rect(x - ww / 2, fy + y, ww, 1, rgba(col, .92)); }
      } else {
        h = r.i(14, 28) * s; w = r.i(6, 10) * s;
        P.rect(x - w / 2, HZ - h, w, h, col);
        P.rect(x - w / 2 - 1, HZ - h - 2, w + 2, 2, mix(col, '#000000', .25));
        for (d = 0; d < 4; d++) P.rect(x - 1 + r.i(-2, 2), HZ - h - 4 - d * 3, 2, 2, rgba('#ffffff', .09));
        P.rect(x - 1, HZ - h + 4, 2, 3, rgba('#ff7a1a', .85));
      }
    }
  }

  function drawScene(P, hero, o) {
    var r = RNG(hero.seed + '|scene'), b = BIO[hero.biome], HZ = 74, i, x;
    var bands = 24;
    for (i = 0; i < bands; i++) {
      var t = i / (bands - 1);
      var c = t < .55 ? mix(b.sky[0], b.sky[1], t / .55) : mix(b.sky[1], b.sky[2], (t - .55) / .45);
      P.rect(0, i * HZ / bands, 96, HZ / bands, c);
    }
    for (i = 0; i < hero.stars; i++) P.dot(r.i(0, 95), r.i(0, 50), rgba('#ffffff', .14 + r.next() * .5));
    var mx = hero.moonX, my = hero.moonY, cc = b.sky[2];
    for (i = 5; i >= 1; i--) P.ellipse(mx, my, 6 + i * 2.2, 6 + i * 2.2, rgba(cc, .05));
    P.ellipse(mx, my, 7, 7, mix(cc, '#ffffff', .55));
    P.ellipse(mx - 2, my - 1, 5, 5, mix(cc, '#ffffff', .82));
    if (hero.moon) P.ellipse(mx + 3.5, my - 2, 5, 5, b.sky[0]);
    var p1 = r.f(0, 6.28), p2 = r.f(0, 6.28), p3 = r.f(0, 6.28), h;
    for (x = 0; x < 96; x++) {
      h = 16 + 9 * Math.sin(x * .055 + p1) + 5 * Math.sin(x * .13 + p2) + 3 * Math.sin(x * .31 + p3);
      P.rect(x, HZ - h, 1, h, b.far);
    }
    for (x = 0; x < 96; x++) {
      h = 9 + 6 * Math.sin(x * .09 + p2) + 3 * Math.sin(x * .22 + p1);
      P.rect(x, HZ - h, 1, h, b.mid);
    }
    drawProps(P, hero, b, r, HZ);
    P.rect(0, HZ, 96, 112 - HZ, b.ground);
    P.rect(0, HZ, 96, 1, mix(b.ground, b.sky[2], .45));
    for (i = 0; i < 150; i++) P.dot(r.i(0, 95), r.i(HZ + 1, 111), rgba(r.chance(.5) ? '#000000' : '#ffffff', .05 + r.next() * .07));
    if (o.glow > 0) {
      for (var s = 0; s < 3; s++) {
        var ox = mx + (s - 1) * 11;
        for (var y = 0; y < HZ; y++) {
          var w = 2 + y * .12;
          P.rect(ox - w / 2 + y * .22 * (s - 1), y, w, 1, rgba(cc, .022 * o.glow));
        }
      }
    }
  }

  /* ── оружие ── */
  function drawWeaponBust(P, hero) {
    var L = hero.look, el = EL[hero.el], kind = L.weapon, hold = D.weapons[kind].hold;
    var metal = '#c9d3e4', metalD = '#7c8798', wood = '#6b4a2f', gem = el.color;
    var bl = L.bladeLen;
    if (hold === 'shoulder') {
      var x0 = 66, y0 = 112, x1 = 84, y1 = 34 - (bl - 7);
      if (kind === 'staff') {
        P.line(x0, y0, x1, y1 + 8, wood, 3);
        P.line(x0 + 1, y0, x1 + 1, y1 + 8, shade(wood, .2), 1);
        for (var i = 4; i >= 1; i--) P.ellipse(x1, y1 + 4, 4 + i * 2, 4 + i * 2, rgba(gem, .07));
        P.ellipse(x1, y1 + 4, 5, 5, gem); P.ellipse(x1 - 1, y1 + 2, 2.5, 2.5, mix(gem, '#ffffff', .6));
        P.ring(x1, y1 + 4, 8, 8, rgba(el.color2, .5));
      } else if (kind === 'hammer') {
        P.line(x0, y0, x1, y1 + 12, wood, 3);
        P.rect(x1 - 8, y1 + 2, 17, 12, metalD); P.rect(x1 - 7, y1 + 3, 15, 5, metal);
        P.rect(x1 - 8, y1 + 8, 17, 2, shade(metalD, -.3)); P.rect(x1 - 2, y1 + 5, 3, 3, gem);
      } else if (kind === 'axe') {
        P.line(x0, y0, x1, y1 + 10, wood, 3);
        for (var y = 0; y < 14; y++) {
          var w = 11 * Math.sin(Math.PI * (y / 14)) + 3;
          P.rect(x1 - w + 3, y1 + 2 + y, w, 1, y < 4 ? metal : metalD);
        }
        P.rect(x1 - 1, y1 + 6, 3, 4, gem);
      } else if (kind === 'scythe') {
        P.line(x0, y0, x1, y1 + 6, wood, 3);
        for (var a = 0; a < 16; a++) {
          var ang = -1.9 + a * .11, rr = 15;
          P.rect(x1 + Math.cos(ang) * rr - 6, y1 + 6 + Math.sin(ang) * rr + 8, 3, 2, a < 4 ? metal : metalD);
        }
      } else if (kind === 'spear') {
        P.line(x0, y0, x1, y1 + 10, wood, 2);
        for (var yy = 0; yy < 14; yy++) {
          var ww = Math.max(1, 6 * Math.sin(Math.PI * (yy / 14)));
          P.rect(x1 - ww / 2, y1 - 4 + yy, ww, 1, yy < 6 ? metal : metalD);
        }
        P.rect(x1 - 2, y1 + 10, 5, 2, gem);
      } else {
        P.line(x0, y0, x1, y1, metalD, 3);
        P.line(x0 + 1, y0, x1 + 1, y1, metal, 1);
        P.line(x1 - 5, y1 + 22, x1 + 6, y1 + 18, shade(metalD, -.2), 3);
        P.rect(x1 - 1, y1 + 20, 3, 3, gem);
        P.rect(x0 - 2, y0 - 6, 5, 5, wood);
        P.dot(x1, y1, mix(metal, '#ffffff', .7));
      }
    } else if (hold === 'float') {
      var fx = 76, fy = 86;
      for (var q = 4; q >= 1; q--) P.ellipse(fx, fy, 5 + q * 2.4, 5 + q * 2.4, rgba(gem, .06));
      if (kind === 'tome') {
        P.rect(fx - 8, fy - 6, 16, 13, '#3b2a55'); P.rect(fx - 7, fy - 5, 14, 11, '#efe6d2');
        P.rect(fx - 1, fy - 5, 2, 11, '#3b2a55'); P.rect(fx - 5, fy - 2, 4, 1, gem); P.rect(fx + 2, fy + 1, 4, 1, gem);
      } else {
        P.ellipse(fx, fy, 6, 6, gem); P.ellipse(fx - 2, fy - 2, 3, 3, mix(gem, '#ffffff', .65));
        P.ring(fx, fy, 9, 4, rgba(el.color2, .6));
      }
    } else {
      var hx = 70, hy = 100;
      if (kind === 'bow') {
        for (var b2 = 0; b2 < 18; b2++) {
          var ang2 = -1.2 + b2 * .13;
          P.rect(hx + Math.cos(ang2) * 10, hy - 12 + Math.sin(ang2) * 14 + 8, 2, 2, wood);
        }
        P.line(hx + 3, hy - 16, hx + 3, hy + 8, rgba('#ffffff', .5), 1);
      } else if (kind === 'lantern') {
        P.rect(hx - 5, hy - 10, 10, 13, metalD); P.rect(hx - 3, hy - 8, 6, 9, gem);
        P.rect(hx - 6, hy - 12, 12, 2, metal); P.line(hx, hy - 12, hx, hy - 18, metalD, 1);
        for (var l = 3; l >= 1; l--) P.ellipse(hx, hy - 4, 4 + l * 3, 5 + l * 3, rgba(gem, .07));
      } else if (kind === 'claw') {
        for (var c2 = 0; c2 < 3; c2++) P.line(hx - 3 + c2 * 3, hy + 4, hx - 6 + c2 * 4, hy - 10, metal, 2);
        P.rect(hx - 5, hy + 3, 11, 4, metalD);
      } else {
        P.line(hx, hy + 6, hx + 4, hy - 14, metalD, 3);
        P.line(hx + 1, hy + 6, hx + 5, hy - 14, metal, 1);
        P.line(hx - 3, hy + 2, hx + 7, hy - 1, shade(metalD, -.2), 2);
        P.rect(hx - 1, hy + 5, 4, 4, wood);
      }
    }
  }

  function drawGlyph(P, id, cx, cy, trim, color) {
    P.rect(cx - 5, cy - 5, 10, 10, rgba('#000000', .22));
    if (id === 'ember') { P.rect(cx - 1, cy - 4, 2, 8, color); P.rect(cx - 3, cy - 1, 6, 3, color); }
    else if (id === 'frost') { P.line(cx - 4, cy, cx + 4, cy, color, 1); P.line(cx, cy - 4, cx, cy + 4, color, 1); P.line(cx - 3, cy - 3, cx + 3, cy + 3, color, 1); }
    else if (id === 'storm') { P.line(cx + 2, cy - 4, cx - 2, cy, color, 2); P.line(cx - 2, cy, cx + 2, cy + 4, color, 2); }
    else if (id === 'blight') { P.ellipse(cx, cy, 3, 3, color); P.dot(cx - 3, cy - 3, color); P.dot(cx + 3, cy + 2, color); }
    else if (id === 'lumen') { P.ellipse(cx, cy, 3, 3, color); P.ring(cx, cy, 5, 5, rgba(color, .7)); }
    else if (id === 'void') { P.ring(cx, cy, 4, 4, color); P.dot(cx, cy, color); }
    else { P.rect(cx - 3, cy - 3, 6, 6, color); P.rect(cx - 1, cy - 1, 2, 2, trim); }
  }

  /* ── бюст ── */
  function drawBust(P, hero, o) {
    var L = hero.look, el = EL[hero.el], cls = CLS[hero.cls], rar = D.rarities[hero.rarity];
    var r = RNG(hero.seed + '|bust');
    var skin = D.skins[L.skin], skinD = shade(skin, -.2), skinL = shade(skin, .14);
    var hair = D.hairColors[L.hairColor], hairD = shade(hair, -.28), hairL = shade(hair, .22);
    var pal = D.armorPals[L.armorPal], base = pal[0], trim = pal[1];
    var baseD = shade(base, -.3), baseL = shade(base, .2);
    var out = o.outline ? '#0c0616' : null;
    var style = D.hairStyles[L.hair];
    var cx = 48, hw = 11 + (L.headW - 7), headTop = 38, headH = 30, sY = 84;
    var sw = 23 + Math.round((L.build - .9) * 22), tw = sw * .78, i, y, s;

    if (o.glow > 0) {
      var gk = o.glow * (hero.rarity + 1) / 6;
      for (i = 6; i >= 1; i--) P.ellipse(cx, 58, hw + 4 + i * 3.2, 20 + i * 3.4, rgba(el.color, .028 * gk));
    }
    if (L.wings) {
      [-1, 1].forEach(function (sg) {
        for (i = 0; i < 7; i++) {
          var len = 16 + i * 3.4;
          P.line(cx + sg * (tw + 2), 88 + i * 2, cx + sg * (tw + len), 62 + i * 5, rgba(el.color2, .55), 2);
        }
      });
    }
    if (L.cape > 0) {
      var capeCol = L.cape === 4 ? trim : shade(base, -.12);
      var len2 = [0, 14, 24, 28, 28][L.cape];
      for (y = 0; y < len2; y++) {
        var t2 = y / len2, w2 = sw * .9 + t2 * 10;
        var col2 = (y % 6 === 5) ? shade(capeCol, -.16) : capeCol;
        if (L.cape === 3 && y > len2 - 5 && (y % 2)) col2 = rgba(capeCol, .35);
        P.rect(cx - w2, sY - 4 + y, w2 * 2, 1, col2);
      }
    }
    if (D.weapons[L.weapon].hold === 'shoulder') drawWeaponBust(P, hero);

    P.rect(cx - 5, 64, 10, 9, skinD);
    if (out) P.rect(cx - tw - 1, sY - 1, tw * 2 + 2, 30, out);
    P.rect(cx - tw, sY, tw * 2, 28, base);
    P.rect(cx + tw * .34, sY, tw * .66, 28, baseD);
    P.rect(cx - tw, sY, tw * 2, 3, trim);
    for (i = 0; i < L.plate; i++) {
      y = sY + 5 + i * (20 / L.plate);
      P.rect(cx - tw + 2, y, tw * 2 - 4, 1, baseL);
      P.rect(cx - tw + 2, y + 1, tw * 2 - 4, 1, baseD);
    }
    if (L.armor === 'robe') for (i = 0; i < 5; i++) P.rect(cx - tw + 4 + i * (tw * 2 - 8) / 5, sY + 4, 1, 24, rgba('#000000', .18));
    var pw = 8 + L.pauldron * 2.2, ph = 7 + L.pauldron * 1.6;
    [-1, 1].forEach(function (sg) {
      var px = cx + sg * (tw + pw * .3) - pw / 2, py = sY + ph / 2 + 1;
      if (out) P.ellipse(px + pw / 2, py, pw / 2 + 1, ph / 2 + 1, out);
      P.ellipse(px + pw / 2, py, pw / 2, ph / 2, base);
      P.ellipse(px + pw / 2, py - 1.5, pw / 2 - 1, ph / 2 - 2, baseL);
      P.rect(px, sY + ph, pw, 1, trim);
      for (i = 0; i < 2 + L.pauldron; i++) P.rect(px + 2 + i * 3, sY + ph - 2, 1, 1, trim);
      if (L.pauldron >= 2) for (i = 0; i < 3; i++) P.line(px + 2 + i * (pw - 4) / 2, sY, px + 2 + i * (pw - 4) / 2 + sg * 2, sY - 4 - i, trim, 1);
    });
    drawGlyph(P, el.id, cx, 98, trim, el.color);
    P.rect(cx - tw, 108, tw * 2, 3, shade(trim, -.32));
    P.rect(cx - 3, 107, 6, 5, trim);

    /* волосы сзади */
    if (style === 'long' || style === 'braid' || style === 'ponytail' || style === 'wild') P.rect(cx - hw - 2, 40, (hw + 2) * 2, 36, hairD);
    if (style === 'hooded' || L.helm === 'hood') {
      P.ellipse(cx, 48, hw + 5, 16, base);
      P.ellipse(cx, 50, hw + 3, 13, baseD);
    }
    /* голова */
    function profile(t) { return t < .16 ? .80 + t * 1.25 : (t < .60 ? 1 : 1 - (t - .60) * .62); }
    if (out) for (y = -1; y <= headH; y++) { var w0 = hw * profile(clamp(y / (headH - 1), 0, 1)) + 1; P.rect(cx - w0, headTop + y, w0 * 2, 1, out); }
    for (y = 0; y < headH; y++) {
      var t = y / (headH - 1), w = hw * profile(t);
      P.rect(cx - w, headTop + y, w * 2, 1, t > .82 ? skinD : skin);
    }
    P.rect(cx + hw * .42, 44, hw * .5, 20, rgba('#000000', .08));
    P.rect(cx - hw + 1, 44, 2, 16, rgba('#ffffff', .1));
    P.rect(cx - hw - 1, 52, 2, 6, skinD); P.rect(cx + hw - 1, 52, 2, 6, skinD);
    /* глаза */
    var eyeY = 53, ex = 6;
    [-1, 1].forEach(function (sg) {
      var x = cx + sg * ex - 2;
      if (L.glowEyes) P.rect(x - 1, eyeY - 1, 7, 5, rgba(el.color, .4));
      P.rect(x, eyeY, 5, 3, '#f6f1e6');
      P.rect(x + (sg < 0 ? 2 : 1), eyeY, 2, 3, D.eyeColors[L.eyes]);
      P.rect(x + (sg < 0 ? 2 : 1), eyeY + 1, 1, 1, '#160e22');
      P.rect(x - 1, eyeY - 2, 6, 1, hairD);
    });
    P.rect(cx - 1, 58, 2, 2, skinD);
    if (L.beard) for (y = 0; y < 9; y++) { var bw2 = (hw - 2) * (1 - y / 13); P.rect(cx - bw2, 60 + y, bw2 * 2, 1, y % 3 === 2 ? hairD : hair); }
    P.rect(cx - 3, 62, 6, 1, shade(skin, -.4));
    if (L.scar) { P.line(cx - hw + 3, 45, cx - hw + 6, 57, rgba('#b03a4a', .85), 1); P.line(cx - hw + 4, 45, cx - hw + 7, 57, rgba('#ffffff', .18), 1); }
    if (L.patch) { P.rect(cx + ex - 3, eyeY - 2, 8, 6, '#20182c'); P.line(cx - hw, 48, cx + hw, 51, '#20182c', 1); }
    /* волосы спереди */
    if (style !== 'bald' && style !== 'hooded') {
      P.rect(cx - hw - 1, 36, (hw + 1) * 2, 7, hair);
      P.rect(cx - hw - 1, 36, (hw + 1) * 2, 2, hairL);
    }
    if (style === 'short') { P.rect(cx - hw - 1, 40, 3, 9, hairD); P.rect(cx + hw - 2, 40, 3, 9, hairD); }
    else if (style === 'long') { P.rect(cx - hw - 2, 40, 4, 36, hair); P.rect(cx + hw - 2, 40, 4, 36, hair); P.rect(cx - hw - 2, 40, 1, 36, hairL); }
    else if (style === 'braid') { for (i = 0; i < 8; i++) P.rect(cx - hw - 2 + (i % 2), 44 + i * 4, 4, 4, i % 2 ? hairD : hair); P.rect(cx - hw - 1, 76, 3, 2, trim); }
    else if (style === 'mohawk') { P.rect(cx - hw, 38, hw * 2, 3, shade(skin, -.28)); for (i = 0; i < 7; i++) P.rect(cx - 6 + i * 2, 26 + (i % 3) * 3, 2, 12 - (i % 3) * 3, i % 2 ? hair : hairL); }
    else if (style === 'wild') { for (i = 0; i < 10; i++) { var ang = -3.05 + i * .32, ln = 6 + r.f(0, 8); P.line(cx + Math.cos(ang) * hw, 42 + Math.sin(ang) * 12, cx + Math.cos(ang) * (hw + ln), 42 + Math.sin(ang) * (12 + ln), i % 2 ? hair : hairL, 2); } }
    else if (style === 'bun') { P.ellipse(cx + hw - 2, 33, 5, 5, hair); P.ellipse(cx + hw - 3, 31, 2.5, 2.5, hairL); P.rect(cx + hw - 6, 37, 8, 2, trim); }
    else if (style === 'ponytail') { for (i = 0; i < 5; i++) P.rect(cx + hw - 1 + i * 2, 40 + i * 5, 4, 6, i % 2 ? hair : hairD); P.rect(cx + hw - 2, 39, 5, 2, trim); }
    else if (style === 'bald') { P.rect(cx - 5, 40, 6, 2, rgba('#ffffff', .18)); }
    else if (style === 'tendrils') { for (i = 0; i < 4; i++) { var tx = cx - hw + 2 + i * (hw * 2 - 4) / 3; P.line(tx, 42, tx + (i % 2 ? 2 : -2), 62 + i * 2, hair, 1); P.dot(tx + (i % 2 ? 2 : -2), 62 + i * 2, el.color2); } }
    else if (style === 'hooded') { P.rect(cx - hw - 3, 36, (hw + 3) * 2, 6, base); P.rect(cx - hw - 3, 40, 3, 16, base); P.rect(cx + hw, 40, 3, 16, base); }
    /* шлем */
    if (L.helm === 'circlet') { P.rect(cx - hw - 1, 44, (hw + 1) * 2, 3, trim); P.rect(cx - 2, 43, 4, 4, el.color); }
    else if (L.helm === 'hood') { P.rect(cx - hw - 3, 34, (hw + 3) * 2, 8, base); P.rect(cx - hw - 3, 40, 3, 18, base); P.rect(cx + hw, 40, 3, 18, base); P.rect(cx - hw - 3, 34, (hw + 3) * 2, 2, trim); }
    else if (L.helm === 'horned') {
      P.rect(cx - hw - 1, 42, (hw + 1) * 2, 4, shade(trim, -.2));
      [-1, 1].forEach(function (sg) { for (i = 0; i < 9; i++) P.rect(cx + sg * (hw + i * .8), 42 - i * 1.6, 3 - i * .2, 2, i > 5 ? '#f3e9cf' : '#d9c9a6'); });
    } else if (L.helm === 'visor') {
      P.rect(cx - hw - 1, 46, (hw + 1) * 2, 12, shade(trim, -.35));
      P.rect(cx - hw + 1, 52, (hw - 1) * 2, 3, rgba(el.color, .85));
      P.rect(cx - hw - 1, 46, (hw + 1) * 2, 2, trim);
    } else if (L.helm === 'crown') {
      P.rect(cx - hw, 36, hw * 2, 4, '#ffd85e');
      for (i = 0; i < 5; i++) { var sx2 = cx - hw + 1 + i * (hw * 2 - 3) / 4; P.rect(sx2, 28 + (i % 2) * 3, 2, 8 - (i % 2) * 3, '#ffd85e'); P.dot(sx2, 28 + (i % 2) * 3, i % 2 ? el.color : '#ff2d95'); }
      P.rect(cx - 2, 36, 4, 4, el.color);
    } else if (L.helm === 'mask') {
      P.rect(cx - hw + 1, 58, (hw - 1) * 2, 12, shade(trim, -.25));
      for (i = 0; i < 3; i++) P.rect(cx - 4 + i * 4, 64, 2, 2, rgba('#000000', .5));
      P.rect(cx - hw + 1, 58, (hw - 1) * 2, 1, trim);
    }
    if (L.horns) [-1, 1].forEach(function (sg) { for (i = 0; i < 6; i++) P.rect(cx + sg * (hw - 2 + i * .5), 36 - i * 2, 2, 2, '#3a2a44'); });
    if (L.halo) { P.ring(cx, 26, 13, 4, '#ffd85e'); P.ring(cx, 26, 15, 5, rgba('#ffd85e', .4)); }
    if (D.weapons[L.weapon].hold !== 'shoulder') drawWeaponBust(P, hero);
    for (i = 0; i < hero.rarity + 1; i++) {
      var rx = 20 + r.f(0, 56), ry = 30 + r.f(0, 46);
      P.rect(rx, ry, 2, 2, rgba(el.color2, .5)); P.rect(rx, ry, 1, 1, rgba('#ffffff', .5));
    }
    if (rar.stars >= 5) P.rect(0, 110, 96, 2, rgba(el.color, .35));
  }

  function vignette(P) {
    for (var i = 0; i < 10; i++) {
      var a = .05 * (1 - i / 10);
      P.rect(0, i, 96, 1, rgba('#000000', a)); P.rect(0, 111 - i, 96, 1, rgba('#000000', a * 1.5));
      P.rect(i, 0, 1, 112, rgba('#000000', a)); P.rect(95 - i, 0, 1, 112, rgba('#000000', a));
    }
  }

  /* ── частицы ── */
  var pCache = new Map();
  function particleSet(hero, n) {
    var key = hero.id + '|' + n, hit = pCache.get(key);
    if (hit) return hit;
    var r = RNG(hero.seed + '|particles'), arr = [];
    for (var i = 0; i < n; i++) arr.push({ x: r.f(0, 96), y: r.f(0, 112), s: r.f(.3, 1.4), ph: r.f(0, 6.28), sz: r.chance(.25) ? 2 : 1, c: r.next() });
    if (pCache.size > 60) pCache.delete(pCache.keys().next().value);
    pCache.set(key, arr);
    return arr;
  }
  function drawParticles(P, hero, o, t, area, mul) {
    var el = EL[hero.el], kind = el.particle;
    var n = Math.max(0, Math.round((o.particles || 0) * (mul || 1)));
    if (!n) return;
    var set = particleSet(hero, n), sx = area.w / 96, sy = area.h / 112;
    for (var i = 0; i < set.length; i++) {
      var p = set[i], x = p.x, y = p.y, a = .5;
      if (kind === 'ember') { y = (p.y - t * 8 * p.s) % 112; if (y < 0) y += 112; x = p.x + Math.sin(t * 1.2 + p.ph) * 2; a = .35 + .35 * Math.abs(Math.sin(t * 1.6 + p.ph)); }
      else if (kind === 'snow') { y = (p.y + t * 5 * p.s) % 112; x = p.x + Math.sin(t * .8 + p.ph) * 3; a = .55; }
      else if (kind === 'spark') { y = (p.y - t * 13 * p.s) % 112; if (y < 0) y += 112; x = p.x + Math.sin(t * 2 + p.ph) * 1.5; a = .3 + .22 * Math.sin(t * 2.4 + p.ph); }
      else if (kind === 'spore') { y = p.y + Math.sin(t * .6 + p.ph) * 5; x = p.x + Math.cos(t * .4 + p.ph) * 4; a = .45; }
      else if (kind === 'mote') { x = 48 + Math.cos(t * .5 * p.s + p.ph) * (12 + p.x * .32); y = 60 + Math.sin(t * .5 * p.s + p.ph) * (16 + p.y * .16); a = .5; }
      else if (kind === 'shard') { x = (p.x + t * 4 * p.s) % 96; y = (p.y + t * 2 * p.s) % 112; a = .45; }
      else { x = (p.x + t * 9 * p.s) % 96; y = p.y + Math.sin(t + p.ph) * 1.5; a = .35; }
      var col = p.c < .5 ? el.color : el.color2;
      P.rect(x * sx, y * sy, p.sz * (area.w / 96), p.sz * (area.h / 112), rgba(col, a * (.4 + .6 * (o.glow || 0))));
    }
  }
  function drawAura(P, hero, o, t) {
    if (!o.glow) return;
    var el = EL[hero.el], n = 4 + hero.rarity * 2;
    for (var i = 0; i < n; i++) {
      var ang = t * .55 + i * 6.283 / n;
      P.rect(48 + Math.cos(ang) * 30, 58 + Math.sin(ang) * 21, 2, 2, rgba(el.color2, .5 * o.glow));
    }
  }
  function scanlines(ctx, W, H, S) {
    ctx.fillStyle = 'rgba(0,0,0,.13)';
    var step = Math.max(2, S), th = Math.max(1, Math.floor(S / 2));
    for (var y = 0; y < H; y += step) ctx.fillRect(0, y, W, th);
  }
  function guides(P) {
    for (var x = 0; x <= 96; x += 8) P.rect(x, 0, .4, 112, rgba('#22d3ee', .16));
    for (var y = 0; y <= 112; y += 8) P.rect(0, y, 96, .4, rgba('#22d3ee', .16));
    P.rect(47.6, 0, .4, 112, rgba('#ff2d95', .3)); P.rect(0, 55.6, 96, .4, rgba('#ff2d95', .3));
  }

  /* ── база портрета с кэшем ── */
  var baseCache = new Map();
  function buildBase(hero, grid, S, o) {
    var W = grid * S, H = Math.round(112 * grid * S / 96);
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
    var P = painter(ctx, W / 96, 96 / grid);
    drawScene(P, hero, o); drawBust(P, hero, o); vignette(P);
    return c;
  }
  function portrait(canvas, hero, o, t) {
    var grid = o.grid || 96, S = o.scale || 4;
    var W = grid * S, H = Math.round(112 * grid * S / 96);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    var key = [hero.id, grid, S, (o.glow || 0).toFixed(2), o.outline ? 1 : 0].join('|');
    var base = baseCache.get(key);
    if (!base) {
      base = buildBase(hero, grid, S, o);
      baseCache.set(key, base);
      if (baseCache.size > 44) baseCache.delete(baseCache.keys().next().value);
    }
    var ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H); ctx.drawImage(base, 0, 0);
    var P = painter(ctx, W / 96, 96 / grid);
    drawParticles(P, hero, o, t, { w: 96, h: 112 }, 1);
    drawAura(P, hero, o, t);
    if (o.crt) scanlines(ctx, W, H, S);
    if (o.guides) guides(P);
  }
  function thumb(canvas, hero) {
    portrait(canvas, hero, { grid: 96, scale: 1, glow: .5, outline: true, particles: 0, crt: false, guides: false }, 0);
  }

  /* ── анимированная мини-фигурка ── */
  function drawWeaponSprite(P, kind, hx, hy, ang, trim, el, bladeLen) {
    var metal = '#c9d3e4', metalD = '#7c8798', wood = '#6b4a2f';
    var L2 = 5 + bladeLen * .45;
    if (kind === 'orb' || kind === 'tome' || kind === 'lantern') {
      var bob = Math.round(Math.sin(hy) * 0);
      if (kind === 'tome') { P.rect(hx - 1, hy - 2 + bob, 4, 4, '#3b2a55'); P.rect(hx, hy - 1 + bob, 2, 2, '#efe6d2'); }
      else if (kind === 'lantern') { P.rect(hx - 1, hy - 2, 3, 4, metalD); P.rect(hx, hy - 1, 1, 2, el.color); }
      else { P.ellipse(hx + 1, hy - 1, 2, 2, el.color); P.dot(hx, hy - 2, el.color2); }
      return;
    }
    var tx = hx + Math.cos(ang) * L2, ty = hy + Math.sin(ang) * L2;
    if (kind === 'bow') {
      for (var i = 0; i < 9; i++) { var a2 = -1.1 + i * .26; P.rect(hx + Math.cos(a2) * 3, hy - 4 + Math.sin(a2) * 5 + 4, 1, 1, wood); }
      P.line(hx + 1, hy - 5, hx + 1, hy + 4, rgba('#ffffff', .45), 1);
      return;
    }
    if (kind === 'claw') { for (var c = 0; c < 3; c++) P.line(hx, hy, tx + c - 1, ty - c, metal, 1); return; }
    var haft = (kind === 'staff' || kind === 'axe' || kind === 'hammer' || kind === 'spear' || kind === 'scythe');
    P.line(hx, hy, tx, ty, haft ? wood : metalD, 1);
    if (haft) P.line(hx, hy, tx, ty, rgba('#ffffff', .12), 1);
    if (kind === 'hammer') { P.rect(tx - 2, ty - 2, 5, 4, metalD); P.rect(tx - 1, ty - 1, 3, 1, metal); }
    else if (kind === 'axe') { P.rect(tx - 2, ty - 2, 4, 4, metalD); P.rect(tx - 2, ty - 2, 2, 3, metal); }
    else if (kind === 'scythe') { for (var s = 0; s < 5; s++) P.rect(tx - s, ty - 1 + Math.round(Math.sin(s * .6) * 2), 1, 1, metal); }
    else if (kind === 'staff') { P.ellipse(tx, ty, 2, 2, el.color); P.dot(tx - 1, ty - 1, el.color2); P.ring(tx, ty, 3, 3, rgba(el.color2, .5)); }
    else if (kind === 'spear') { P.line(tx, ty, tx + Math.cos(ang) * 3, ty + Math.sin(ang) * 3, metal, 2); }
    else {
      P.dot(tx, ty, mix(metal, '#ffffff', .7));
      var gx = hx + Math.cos(ang) * L2 * .3, gy = hy + Math.sin(ang) * L2 * .3;
      P.line(gx - Math.sin(ang) * 2, gy + Math.cos(ang) * 2, gx + Math.sin(ang) * 2, gy - Math.cos(ang) * 2, trim, 1);
    }
  }

  function sprite(canvas, hero, o, t) {
    var S = clamp(o.spriteScale || 6, 2, 10) | 0, W = 40 * S;
    if (canvas.width !== W || canvas.height !== W) { canvas.width = W; canvas.height = W; }
    var ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, W, W);
    var P = painter(ctx, S, 1);
    var L = hero.look, el = EL[hero.el], pal = D.armorPals[L.armorPal];
    var skin = D.skins[L.skin], skinD = shade(skin, -.22);
    var hair = D.hairColors[L.hairColor], hairD = shade(hair, -.25);
    var base = pal[0], baseD = shade(base, -.26), baseL = shade(base, .2), trim = pal[1];
    var pants = shade(base, -.42), out = o.outline ? '#0c0616' : null;
    var style = D.hairStyles[L.hair], act = o.action || 'idle';
    var bob = 0, lean = 0, legPhase = 0, wAng = -1.05, slash = 0, cast = -1, armUp = 0;

    if (act === 'idle') { bob = Math.round(Math.sin(t * 2) * .6); wAng = -1.05 + Math.sin(t * 1.1) * .07; }
    else if (act === 'walk') { legPhase = Math.floor((t * 5) % 4); bob = (legPhase % 2) ? 0 : 1; wAng = -1.15 + Math.sin(t * 5) * .22; }
    else if (act === 'attack') {
      var p = (t * 1.05) % 1;
      if (p < .34) { wAng = lerp(-1.0, -2.4, p / .34); lean = -1; }
      else if (p < .5) { wAng = lerp(-2.4, .55, (p - .34) / .16); lean = 1; slash = (p - .34) / .16; }
      else if (p < .62) { wAng = .55; lean = 1; slash = 1 - (p - .5) / .12; }
      else { wAng = lerp(.55, -1.0, (p - .62) / .38); lean = 0; }
    } else { cast = (t * .8) % 1; armUp = 1; wAng = -1.6; bob = Math.round(Math.sin(t * 2.4) * .6); }

    var h = L.height, feet = 34, headH = 8, torsoH = Math.round(h * .36), legH = h - headH - torsoH;
    var headTop = feet - h + bob, torsoY = headTop + headH, legY = torsoY + torsoH;
    var bw = 4 + Math.round((L.build - .9) * 10), cx = 20 + lean, hwd = L.headW;
    function part(x, y, w, hh, c) { if (out) P.rect(x - 1, y - 1, w + 2, hh + 2, out); P.rect(x, y, w, hh, c); }

    P.ellipse(20, 35.5, 7, 2, 'rgba(5,3,10,.45)');
    if (L.wings) [-1, 1].forEach(function (sg) { for (var i = 0; i < 4; i++) P.line(cx + sg * bw, torsoY + 1, cx + sg * (bw + 5 + i), torsoY - 3 + i * 2, rgba(el.color2, .6), 1); });
    if (L.cape > 0) {
      var sway = Math.sin(t * 2.2), cl = [0, 6, 9, 10, 10][L.cape], cc = L.cape === 4 ? trim : shade(base, -.16);
      for (var y = 0; y < cl; y++) { var w = bw + 1 + y * .25; P.rect(cx - w + sway * (y / cl), torsoY - 1 + y, w * 2, 1, y % 4 === 3 ? shade(cc, -.16) : cc); }
    }
    var o1 = legPhase === 1 ? 1 : legPhase === 3 ? -1 : 0, o2 = -o1;
    var l1 = legH - (legPhase === 1 ? 1 : 0), l2 = legH - (legPhase === 3 ? 1 : 0);
    part(cx - 3 + o1, legY, 2, l1, pants); P.rect(cx - 3 + o1, legY + l1 - 1, 3, 1, trim);
    part(cx + 1 + o2, legY, 2, l2, pants); P.rect(cx + o2, legY + l2 - 1, 3, 1, trim);

    var armSwing = act === 'walk' ? [0, -1, 0, 1][legPhase] : 0;
    var armY = torsoY + 1 + (armUp ? -3 : 0);
    part(cx - bw - 2, armY + armSwing, 2, 5, baseD);
    part(cx - bw, torsoY, bw * 2, torsoH, base);
    P.rect(cx - bw, torsoY, bw * 2, 1, trim);
    P.rect(cx + bw - 2, torsoY + 1, 2, torsoH - 1, baseD);
    P.rect(cx - 1, torsoY + 2, 2, 2, el.color);
    if (L.armor === 'heavy') { P.rect(cx - bw - 1, torsoY, 2, 3, baseL); P.rect(cx + bw - 1, torsoY, 2, 3, baseL); }
    part(cx + bw, armY - armSwing, 2, 5, baseL);

    part(cx - hwd / 2, headTop, hwd, headH, skin);
    P.rect(cx + hwd / 2 - 2, headTop + 2, 2, headH - 3, skinD);
    var blink = (t % 3.6) < .13;
    if (blink) { P.rect(cx - 2, headTop + 4, 1, 1, shade(skin, -.5)); P.rect(cx + 1, headTop + 4, 1, 1, shade(skin, -.5)); }
    else {
      if (L.glowEyes) { P.rect(cx - 3, headTop + 3, 2, 2, rgba(el.color, .5)); P.rect(cx + 1, headTop + 3, 2, 2, rgba(el.color, .5)); }
      P.rect(cx - 2, headTop + 3, 1, 1, L.glowEyes ? el.color2 : D.eyeColors[L.eyes]);
      P.rect(cx + 1, headTop + 3, 1, 1, L.glowEyes ? el.color2 : D.eyeColors[L.eyes]);
    }
    if (L.beard) P.rect(cx - 2, headTop + 5, 4, 3, hairD);
    if (L.scar) P.dot(cx - 3, headTop + 2, rgba('#b03a4a', .9));
    if (style !== 'bald' && style !== 'hooded') P.rect(cx - hwd / 2 - 1, headTop - 1, hwd + 2, 3, hair);
    if (style === 'long') { P.rect(cx - hwd / 2 - 1, headTop, 1, 8, hair); P.rect(cx + hwd / 2, headTop, 1, 8, hair); }
    if (style === 'mohawk') for (var m = 0; m < 3; m++) P.rect(cx - 2 + m * 2, headTop - 3, 1, 3, hair);
    if (style === 'ponytail') P.rect(cx + hwd / 2, headTop + 1, 3, 2, hairD);
    if (style === 'wild') { P.dot(cx - hwd / 2 - 1, headTop - 2, hair); P.dot(cx + hwd / 2, headTop - 2, hair); }
    if (style === 'bun') P.ellipse(cx + hwd / 2 - 1, headTop - 2, 2, 2, hair);
    if (style === 'tendrils') { P.dot(cx - hwd / 2 - 1, headTop + 6, el.color2); P.dot(cx + hwd / 2, headTop + 6, el.color2); }
    if (L.helm === 'circlet') { P.rect(cx - hwd / 2 - 1, headTop + 1, hwd + 2, 1, trim); P.dot(cx, headTop + 1, el.color); }
    else if (L.helm === 'hood' || style === 'hooded') { P.rect(cx - hwd / 2 - 1, headTop - 2, hwd + 2, 3, base); P.rect(cx - hwd / 2 - 1, headTop, 1, 6, base); P.rect(cx + hwd / 2, headTop, 1, 6, base); }
    else if (L.helm === 'visor') { P.rect(cx - hwd / 2 - 1, headTop + 2, hwd + 2, 3, shade(trim, -.3)); P.rect(cx - hwd / 2, headTop + 3, hwd, 1, rgba(el.color, .9)); }
    else if (L.helm === 'horned') { P.rect(cx - hwd / 2 - 1, headTop + 1, hwd + 2, 1, trim); P.dot(cx - hwd / 2 - 1, headTop - 1, '#e8dcc0'); P.dot(cx + hwd / 2, headTop - 1, '#e8dcc0'); }
    else if (L.helm === 'crown') { P.rect(cx - hwd / 2, headTop - 2, hwd, 2, '#ffd85e'); P.dot(cx - 2, headTop - 3, '#ffd85e'); P.dot(cx + 1, headTop - 3, '#ffd85e'); }
    else if (L.helm === 'mask') P.rect(cx - 2, headTop + 5, 4, 3, shade(trim, -.25));
    if (L.horns) { P.dot(cx - hwd / 2, headTop - 2, '#3a2a44'); P.dot(cx + hwd / 2 - 1, headTop - 2, '#3a2a44'); }
    if (L.halo) P.ring(cx, headTop - 4, 5, 2, '#ffd85e');

    var hx = cx + bw + 2, hy = armY + 4 - armSwing;
    drawWeaponSprite(P, L.weapon, hx, hy, wAng, trim, el, L.bladeLen);
    if (slash > 0) {
      for (var s2 = 0; s2 < 9; s2++) {
        var a3 = -2.4 + (2.95 * s2 / 8) * clamp(slash * 1.4, 0, 1);
        P.rect(cx + 2 + Math.cos(a3) * 10, torsoY + 2 + Math.sin(a3) * 10, 2, 2, rgba(el.color2, .55 * slash));
      }
    }
    if (cast >= 0) {
      var rr = 1 + cast * 3.4, oy = headTop - 6;
      P.ellipse(cx, oy, rr + 2, rr + 2, rgba(el.color, .18));
      P.ellipse(cx, oy, rr, rr, el.color);
      P.ellipse(cx - 1, oy - 1, Math.max(1, rr - 2), Math.max(1, rr - 2), mix(el.color, '#ffffff', .6));
      for (var q2 = 0; q2 < 3; q2++) { var a4 = t * 2 + q2 * 2.09; P.dot(cx + Math.cos(a4) * (rr + 4), oy + Math.sin(a4) * (rr + 3), el.color2); }
      if (cast > .86) P.ring(cx, oy, rr + 6, rr + 5, rgba(el.color2, .5));
    }
    drawParticles(P, hero, o, t, { w: 40, h: 40 }, .3);
    if (hero.rarity >= 4 && o.glow > 0) {
      for (var i2 = 0; i2 < 5; i2++) { var a5 = t * .8 + i2 * 1.256; P.dot(20 + Math.cos(a5) * 12, 24 + Math.sin(a5) * 9, rgba(el.color2, .5 * o.glow)); }
    }
    if (o.crt) scanlines(ctx, W, W, S);
    if (o.guides) { for (var gx = 0; gx <= 40; gx += 8) { P.rect(gx, 0, .3, 40, rgba('#22d3ee', .16)); P.rect(0, gx, 40, .3, rgba('#22d3ee', .16)); } }
  }

  /* ── радар статов ── */
  function radar(canvas, hero) {
    var W = 260, H = 230;
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    var cx = W / 2, cy = 108, R = 74, n = D.statMeta.length, i;
    var rar = D.rarities[hero.rarity];
    ctx.lineWidth = 1;
    for (var ring = 1; ring <= 3; ring++) {
      ctx.beginPath();
      for (i = 0; i < n; i++) {
        var a = -Math.PI / 2 + i * 6.283 / n, rr = R * ring / 3;
        var x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath(); ctx.strokeStyle = 'rgba(166,149,201,.18)'; ctx.stroke();
    }
    for (i = 0; i < n; i++) {
      var a2 = -Math.PI / 2 + i * 6.283 / n;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a2) * R, cy + Math.sin(a2) * R);
      ctx.strokeStyle = 'rgba(166,149,201,.14)'; ctx.stroke();
    }
    ctx.beginPath();
    for (i = 0; i < n; i++) {
      var m = D.statMeta[i], v = clamp(hero.stats[m.k] / m.max, .05, 1);
      var a3 = -Math.PI / 2 + i * 6.283 / n;
      var x2 = cx + Math.cos(a3) * R * v, y2 = cy + Math.sin(a3) * R * v;
      if (i === 0) ctx.moveTo(x2, y2); else ctx.lineTo(x2, y2);
    }
    ctx.closePath();
    ctx.fillStyle = rgba(rar.color, .24); ctx.fill();
    ctx.strokeStyle = rar.color; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = '600 11px ui-monospace, monospace'; ctx.textAlign = 'center';
    for (i = 0; i < n; i++) {
      var m2 = D.statMeta[i], v2 = clamp(hero.stats[m2.k] / m2.max, .05, 1);
      var a4 = -Math.PI / 2 + i * 6.283 / n;
      var px = cx + Math.cos(a4) * R * v2, py = cy + Math.sin(a4) * R * v2;
      ctx.beginPath(); ctx.arc(px, py, 3.4, 0, 6.283); ctx.fillStyle = m2.color; ctx.fill();
      var lx = cx + Math.cos(a4) * (R + 24), ly = cy + Math.sin(a4) * (R + 22);
      ctx.fillStyle = m2.color; ctx.fillText(m2.label, lx, ly);
      ctx.fillStyle = '#a695c9'; ctx.fillText(String(hero.stats[m2.k]) + (m2.k === 'crit' ? '%' : ''), lx, ly + 13);
    }
  }

  /* ── PNG-карта ── */
  function fitText(ctx, text, max, size, weight) {
    var s = size;
    do { ctx.font = (weight || 700) + ' ' + s + 'px ui-monospace, monospace'; if (ctx.measureText(text).width <= max) break; s -= 2; } while (s > 12);
    return s;
  }
  function card(hero) {
    var W = 800, H = 1120, c = document.createElement('canvas');
    c.width = W; c.height = H;
    var x = c.getContext('2d');
    var rar = D.rarities[hero.rarity], cls = CLS[hero.cls], el = EL[hero.el], bio = BIO[hero.biome];
    var grd = x.createLinearGradient(0, 0, W, H);
    grd.addColorStop(0, '#170c2a'); grd.addColorStop(.5, '#241040'); grd.addColorStop(1, '#0c0618');
    x.fillStyle = grd; x.fillRect(0, 0, W, H);
    x.strokeStyle = rar.color; x.lineWidth = 6; x.strokeRect(12, 12, W - 24, H - 24);
    var base = buildBase(hero, 96, 4, { glow: .85, outline: true });
    x.imageSmoothingEnabled = false;
    x.drawImage(base, 40, 40, 720, 840);
    var sc = document.createElement('canvas');
    sprite(sc, hero, { spriteScale: 6, action: 'idle', particles: 24, glow: .85, outline: true, crt: false }, .35);
    x.fillStyle = 'rgba(8,5,15,.78)'; x.fillRect(548, 612, 212, 268);
    x.strokeStyle = rar.color; x.lineWidth = 2; x.strokeRect(548, 612, 212, 268);
    x.drawImage(sc, 554, 618, 200, 200);
    x.fillStyle = '#a695c9'; x.font = '600 14px ui-monospace, monospace'; x.textAlign = 'center';
    x.fillText('мини-фигурка', 654, 848);
    x.textAlign = 'left';
    x.fillStyle = rar.color; x.font = '700 20px ui-monospace, monospace';
    x.fillText(rar.name.toUpperCase() + '  ' + '★'.repeat(rar.stars), 44, 926);
    x.fillStyle = '#f6ecff';
    fitText(x, hero.name, 712, 46); x.fillText(hero.name, 44, 972);
    x.fillStyle = rar.color; x.font = '600 19px ui-monospace, monospace';
    x.fillText(hero.title, 44, 1000);
    x.fillStyle = '#c9b8e6'; x.font = '16px ui-monospace, monospace';
    x.fillText(cls.name + ' · ' + el.name + ' · ' + bio.name + ' · Ур.' + hero.level + ' · Сила ' + hero.power, 44, 1028);
    var bx = 44;
    for (var i = 0; i < D.statMeta.length; i++) {
      var m = D.statMeta[i], v = hero.stats[m.k];
      x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(bx, 1044, 116, 34);
      x.fillStyle = m.color; x.fillRect(bx, 1044, 4, 34);
      x.font = '600 11px ui-monospace, monospace'; x.fillText(m.label, bx + 12, 1058);
      x.font = '700 14px ui-monospace, monospace'; x.fillText(String(v) + (m.k === 'crit' ? '%' : ''), bx + 12, 1073);
      bx += 122;
    }
    x.fillStyle = '#7c6b9c'; x.font = '13px ui-monospace, monospace';
    x.fillText('PIXEL FORGE · геном ' + hero.genome.slice(0, 62), 44, 1098);
    return c;
  }

  PF.PIXEL = {
    portrait: portrait, sprite: sprite, thumb: thumb, radar: radar, card: card,
    invalidate: function (id) {
      baseCache.forEach(function (v, k) { if (k.indexOf(id + '|') === 0) baseCache.delete(k); });
    }
  };
})(window);
