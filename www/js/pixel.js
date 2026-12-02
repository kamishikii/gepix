/* PIXEL FORGE — анатомический риг + позы + модульное лицо.
   Один скелет обслуживает и иллюстрацию, и пиксельную мини-фигурку. */
(function (g) {
  'use strict';

  var PF = g.PF, D = PF.DATA, RNG = PF.RNG, mix = PF.mixHex, shade = PF.shade, rgba = PF.rgba,
      clamp = PF.clamp, lerp = PF.lerp;
  var CLS = {}, EL = {}, BIO = {};
  D.classes.forEach(function (c) { CLS[c.id] = c; });
  D.elements.forEach(function (e) { EL[e.id] = e; });
  D.biomes.forEach(function (b) { BIO[b.id] = b; });

  var TAU = Math.PI * 2, DEG = Math.PI / 180;
  var AW = 660, AH = 900;
  var GOLD = '#e8c46a', GOLDD = '#a8823a', PAPER = '#f2ece0', PAPERD = '#c3b6a0';

  /* ═════════ графические помощники ═════════ */
  function lg(c, x0, y0, x1, y1, st) {
    var gr = c.createLinearGradient(x0, y0, x1, y1);
    for (var i = 0; i < st.length; i++) gr.addColorStop(st[i][0], st[i][1]);
    return gr;
  }
  function rg(c, x, y, r0, r1, st) {
    var gr = c.createRadialGradient(x, y, Math.max(0, r0), x, y, Math.max(1, r1));
    for (var i = 0; i < st.length; i++) gr.addColorStop(st[i][0], st[i][1]);
    return gr;
  }
  function smooth(c, p, closed) {
    var n = p.length;
    function P(i) { return closed ? p[((i % n) + n) % n] : p[Math.max(0, Math.min(n - 1, i))]; }
    c.beginPath(); c.moveTo(P(0)[0], P(0)[1]);
    var last = closed ? n : n - 1;
    for (var i = 0; i < last; i++) {
      var a = P(i - 1), b = P(i), d = P(i + 1), e = P(i + 2);
      c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6,
        d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]);
    }
    if (closed) c.closePath();
  }
  function shape(c, p, closed, fill, ink, lw) {
    smooth(c, p, closed);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (ink) { c.strokeStyle = ink; c.lineWidth = lw || 2; c.stroke(); }
  }
  function samp(pts, per) {
    var n = pts.length, out = [];
    if (n < 2) return pts.slice();
    function P(i) { return pts[Math.max(0, Math.min(n - 1, i))]; }
    for (var i = 0; i < n - 1; i++) {
      var a = P(i - 1), b = P(i), d = P(i + 1), e = P(i + 2);
      for (var j = 0; j < per; j++) {
        var t = j / per, t2 = t * t, t3 = t2 * t;
        out.push([
          0.5 * (2 * b[0] + (-a[0] + d[0]) * t + (2 * a[0] - 5 * b[0] + 4 * d[0] - e[0]) * t2 + (-a[0] + 3 * b[0] - 3 * d[0] + e[0]) * t3),
          0.5 * (2 * b[1] + (-a[1] + d[1]) * t + (2 * a[1] - 5 * b[1] + 4 * d[1] - e[1]) * t2 + (-a[1] + 3 * b[1] - 3 * d[1] + e[1]) * t3)
        ]);
      }
    }
    out.push(pts[n - 1]);
    return out;
  }
  function ribbonPath(c, pts, w0, w1) {
    var s = samp(pts, 8), n = s.length, L = [], R = [], i;
    for (i = 0; i < n; i++) {
      var a = s[Math.max(0, i - 1)], b = s[Math.min(n - 1, i + 1)];
      var dx = b[0] - a[0], dy = b[1] - a[1], ln = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = -dy / ln, ny = dx / ln, t = i / (n - 1), w = (w0 + (w1 - w0) * t) / 2;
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
    if (ink) { c.strokeStyle = ink; c.lineWidth = lw || 1.5; c.stroke(); }
  }
  function ell(c, x, y, rx, ry, rot, fill, ink, lw) {
    c.beginPath(); c.ellipse(x, y, Math.max(.4, rx), Math.max(.4, ry), rot || 0, 0, TAU);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (ink) { c.strokeStyle = ink; c.lineWidth = lw || 1.5; c.stroke(); }
  }
  function glow(c, x, y, r, col, a) {
    if (a <= 0 || r <= 0) return;
    c.fillStyle = rg(c, x, y, 0, r, [[0, rgba(col, a)], [.45, rgba(col, a * .34)], [1, rgba(col, 0)]]);
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
  /* анатомическая конечность: капсула с мышечным утолщением */
  function bone(c, a, b, w0, w1, bulge, fill, ink, lw, t0, t1) {
    t0 = t0 == null ? 0 : t0; t1 = t1 == null ? 1 : t1;
    var dx = b[0] - a[0], dy = b[1] - a[1], ln = Math.sqrt(dx * dx + dy * dy) || 1;
    var ux = dx / ln, uy = dy / ln, nx = -uy, ny = ux;
    var A = [a[0] + dx * t0, a[1] + dy * t0], B = [a[0] + dx * t1, a[1] + dy * t1];
    function W(t) { return (lerp(w0, w1, t) + bulge * Math.sin(Math.PI * Math.pow(clamp(t, 0, 1), .85))) / 2; }
    var N = 12, L = [], R = [], i;
    for (i = 0; i <= N; i++) {
      var tt = i / N, t = lerp(t0, t1, tt), w = W(t);
      var x = a[0] + dx * t, y = a[1] + dy * t;
      L.push([x + nx * w, y + ny * w]); R.push([x - nx * w, y - ny * w]);
    }
    var an = Math.atan2(ny, nx);
    c.beginPath(); c.moveTo(L[0][0], L[0][1]);
    for (i = 1; i <= N; i++) c.lineTo(L[i][0], L[i][1]);
    c.arc(B[0], B[1], Math.max(.5, W(t1)), an, an - Math.PI, true);
    for (i = N - 1; i >= 0; i--) c.lineTo(R[i][0], R[i][1]);
    c.arc(A[0], A[1], Math.max(.5, W(t0)), an + Math.PI, an, true);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (ink) { c.strokeStyle = ink; c.lineWidth = lw || 2; c.stroke(); }
  }
  function ik(root, target, l1, l2, bend) {
    var dx = target[0] - root[0], dy = target[1] - root[1];
    var d = Math.sqrt(dx * dx + dy * dy) || .0001;
    var dd = clamp(d, Math.abs(l1 - l2) + .001, l1 + l2 - .001);
    var ux = dx / d, uy = dy / d, base = Math.atan2(uy, ux);
    var A = Math.acos(clamp((dd * dd + l1 * l1 - l2 * l2) / (2 * dd * l1), -1, 1));
    var ang = base + bend * A;
    return [[root[0] + Math.cos(ang) * l1, root[1] + Math.sin(ang) * l1], [root[0] + ux * dd, root[1] + uy * dd]];
  }

  /* ═════════ палитра ═════════ */
  function palette(hero) {
    var L = hero.look, el = EL[hero.el], pal = D.armorPals[L.armorPal] || D.armorPals[0];
    var skin = D.skins[L.skin] || D.skins[0], hair = D.hairColors[L.hairColor] || D.hairColors[0];
    return {
      L: L, el: el, cls: CLS[hero.cls], rar: D.rarities[hero.rarity], bio: BIO[hero.biome],
      skin: skin, skinL: shade(skin, .22), skinD: shade(skin, -.17), skinS: shade(skin, -.34),
      hair: hair, hairL: shade(hair, .32), hairD: shade(hair, -.32), hairT: mix(hair, el.color, .42),
      base: pal[0], baseL: shade(pal[0], .28), baseD: shade(pal[0], -.32),
      trim: pal[1], trimL: shade(pal[1], .34), trimD: shade(pal[1], -.3),
      eye: D.eyeColors[L.eyes] || '#3a6ea5',
      ink: 'rgba(28,16,40,.9)', inkS: 'rgba(28,16,40,.42)',
      white: '#fbf7ff', gold: GOLD, goldD: GOLDD
    };
  }

  /* ═════════ позы (цели кистей и стоп в долях головы) ═════════ */
  var POSES = {
    idle: { spine: -2, head: 2, root: [0, 0], lift: 0, far: 'L', grip: 'one', wAng: 74,
      handL: [-1.24, .16], handR: [1.34, .04], bendArmL: 1, bendArmR: -1,
      footL: [-.52, 3.5], footR: [.62, 3.48], bendLegL: 1, bendLegR: -1 },
    guard: { spine: 3, head: -2, root: [0, .04], lift: 0, far: 'L', grip: 'two', wAng: -52,
      handL: [.30, -1.25], handR: [1.30, -2.55], bendArmL: 1, bendArmR: 1,
      footL: [-.88, 3.44], footR: [.96, 3.4], bendLegL: 1, bendLegR: -1 },
    strike: { spine: 8, head: -6, root: [.06, .1], lift: 0, far: 'L', grip: 'one', wAng: -34,
      handL: [-1.55, -1.05], handR: [2.02, -3.2], bendArmL: 1, bendArmR: 1,
      footL: [-1.78, 3.12], footR: [1.36, 3.34], bendLegL: -1, bendLegR: -1 },
    cast: { spine: -3, head: -4, root: [0, -.06], lift: 1, far: 'L', grip: 'up', wAng: -84,
      handL: [-1.74, -1.86], handR: [1.14, -4.02], bendArmL: -1, bendArmR: 1,
      footL: [-.74, 3.08], footR: [1.0, 2.62], bendLegL: 1, bendLegR: -1 },
    aim: { spine: 2, head: -4, root: [0, .02], lift: 0, far: 'R', grip: 'bow', wAng: 0,
      handL: [-2.82, -2.26], handR: [.56, -2.66], bendArmL: -1, bendArmR: 1,
      footL: [-1.16, 3.44], footR: [.98, 3.44], bendLegL: 1, bendLegR: -1 },
    float: { spine: -4, head: 3, root: [0, -.1], lift: 1, far: 'L', grip: 'float', wAng: -20,
      handL: [-2.04, -1.34], handR: [2.04, -1.5], bendArmL: -1, bendArmR: 1,
      footL: [-.66, 3.0], footR: [.86, 2.84], bendLegL: 1, bendLegR: -1 },
    sprint: { spine: 12, head: -8, root: [.04, .06], lift: 0, far: 'L', grip: 'one', wAng: 148,
      handL: [-1.76, -.56], handR: [1.62, -1.16], bendArmL: 1, bendArmR: 1,
      footL: [-1.56, 2.56], footR: [1.16, 3.34], bendLegL: -1, bendLegR: -1 },
    poise: { spine: -4, head: 4, root: [0, 0], lift: 0, far: 'R', grip: 'shoulder', wAng: -18,
      handL: [-.86, -.76], handR: [1.16, -2.94], bendArmL: 1, bendArmR: 1,
      footL: [-.46, 3.5], footR: [.78, 3.42], bendLegL: 1, bendLegR: -1 }
  };
  var CLASS_POSES = {
    guard: ['guard', 'poise', 'idle', 'guard'], blade: ['strike', 'guard', 'sprint', 'poise'],
    mystic: ['cast', 'float', 'idle', 'cast'], ranger: ['aim', 'idle', 'sprint', 'aim'],
    shade: ['sprint', 'strike', 'poise', 'strike'], smith: ['guard', 'poise', 'strike', 'idle'],
    skald: ['float', 'cast', 'poise', 'idle'], alch: ['cast', 'idle', 'poise', 'float']
  };

  /* ═════════ конструкция персонажа ═════════ */
  var designs = new Map();
  function design(hero) {
    var hit = designs.get(hero.id);
    if (hit) return hit;
    var P = palette(hero), L = hero.look;
    var br = RNG(hero.seed + '|body'), fr = RNG(hero.seed + '|face'), pr = RNG(hero.seed + '|pose');
    var fem = clamp((L.armor === 'robe' ? .72 : L.armor === 'heavy' ? .34 : .55) + br.f(-.28, .28), 0, 1);
    var U = 96;
    var body = {
      U: U, tx: 1, ty: 1,
      waistLen: .98, chestLen: 1.82, shoulderLen: 2.14, neckLen: 2.34, headH: 1.0,
      shoulderW: lerp(1.02, .86, fem) * (0.94 + L.build * .06),
      hipW: lerp(.40, .50, fem), waistW: lerp(.46, .37, fem), chestW: lerp(.66, .57, fem),
      upperArm: 1.30, foreArm: 1.14, hand: .40,
      thigh: 1.86, shin: 1.64, foot: .48,
      limb: lerp(1.06, .93, fem) * (0.94 + (L.build - .9) * .5), fem: fem
    };
    var chibi = {
      U: 6.6, tx: .60, ty: .52,
      waistLen: .52, chestLen: .92, shoulderLen: 1.12, neckLen: 1.22, headH: 1.30,
      shoulderW: body.shoulderW * .66, hipW: body.hipW * .74, waistW: body.waistW * .8, chestW: body.chestW * .78,
      upperArm: .72, foreArm: .62, hand: .26, thigh: .96, shin: .86, foot: .32,
      limb: 1.5, fem: fem
    };
    var pool = CLASS_POSES[hero.cls] || ['idle', 'guard', 'poise'];
    var pid = pr.pick(pool);
    if (hero.rarity === 5 && pr.chance(.4)) pid = 'float';
    var base = POSES[pid], pose = {};
    for (var k in base) if (Object.prototype.hasOwnProperty.call(base, k)) pose[k] = base[k];
    pose.id = pid;
    pose.mirror = pr.chance(.5);
    pose.spine = base.spine + pr.f(-3, 3);
    pose.head = base.head + pr.f(-4, 4);
    pose.root = [base.root[0] + pr.f(-.05, .05), base.root[1]];
    pose.handL = [base.handL[0] + pr.f(-.09, .09), base.handL[1] + pr.f(-.09, .09)];
    pose.handR = [base.handR[0] + pr.f(-.09, .09), base.handR[1] + pr.f(-.09, .09)];
    pose.footL = [base.footL[0] + pr.f(-.07, .07), base.footL[1]];
    pose.footR = [base.footR[0] + pr.f(-.07, .07), base.footR[1]];
    pose.wAng = base.wAng + pr.f(-7, 7);

    var face = {
      shape: fr.pick(['oval', 'round', 'sharp', 'heart']),
      eye: fr.pick(['almond', 'round', 'sharp', 'droopy']),
      eyeSize: fr.f(.92, 1.14),
      brow: fr.pick(['soft', 'straight', 'angled']),
      mouth: fr.pick(['smile', 'smirk', 'open', 'calm', 'fang']),
      nose: fr.pick(['dot', 'line', 'tiny']),
      blush: fr.chance(.6), freckles: fr.chance(.22),
      lash: fr.f(.022, .034)
    };
    var d = {
      hero: hero, pal: P, body: body, chibi: chibi, pose: pose, face: face,
      cx: 330, cy: 560, hairStyle: D.hairStyles[L.hair]
    };
    d.rig = makeRig(d, body, null);
    designs.set(hero.id, d);
    while (designs.size > 24) designs.delete(designs.keys().next().value);
    return d;
  }

  /* ═════════ скелет ═════════ */
  function makeRig(d, b, anim) {
    var p = d.pose, U = b.U, A = anim || {};
    var spine = (p.spine + (A.spine || 0)) * DEG;
    var headA = spine + (p.head + (A.head || 0)) * DEG;
    var root = [d.cx + (p.root[0] + (A.dx || 0)) * U, d.cy + (p.root[1] + (A.dy || 0)) * U - (p.lift || 0) * .30 * U];
    var cs = Math.cos(spine), sn = Math.sin(spine);
    function up(x, y) { return [root[0] + x * cs - y * sn, root[1] + x * sn + y * cs]; }
    function tgt(t) { return up(t[0] * b.tx * U, t[1] * b.ty * U); }
    function foot(t) { return [root[0] + t[0] * b.tx * U, root[1] + t[1] * b.ty * U]; }

    var shL = up(-b.shoulderW * U, -b.shoulderLen * U), shR = up(b.shoulderW * U, -b.shoulderLen * U);
    var hipL = [root[0] - b.hipW * U, root[1] - .04 * U], hipR = [root[0] + b.hipW * U, root[1] - .04 * U];
    var aL = ik(shL, tgt(A.handL || p.handL), b.upperArm * U, b.foreArm * U, p.bendArmL);
    var aR = ik(shR, tgt(A.handR || p.handR), b.upperArm * U, b.foreArm * U, p.bendArmR);
    var lL = ik(hipL, foot(A.footL || p.footL), b.thigh * U, b.shin * U, p.bendLegL);
    var lR = ik(hipR, foot(A.footR || p.footR), b.thigh * U, b.shin * U, p.bendLegR);
    function dir(a, b2) { var dx = b2[0] - a[0], dy = b2[1] - a[1], l = Math.sqrt(dx * dx + dy * dy) || 1; return [dx / l, dy / l]; }
    var fLd = dir(lL[0], lL[1]), fRd = dir(lR[0], lR[1]);
    var toeL = [lL[1][0] + (p.mirror ? -1 : 1) * b.foot * U * .8, lL[1][1] + b.foot * U * .34];
    var toeR = [lR[1][0] + (p.mirror ? -1 : 1) * b.foot * U * .9, lR[1][1] + b.foot * U * .3];
    var headC = up(0, -(b.neckLen + b.headH * .5 + .05) * U);
    var rig = {
      U: U, b: b, pose: p, spine: spine, headA: headA, headC: headC,
      pelvis: root, waist: up(0, -b.waistLen * U), chest: up(0, -b.chestLen * U), neck: up(0, -b.neckLen * U),
      shL: shL, shR: shR, elL: aL[0], wrL: aL[1], elR: aR[0], wrR: aR[1],
      hipL: hipL, hipR: hipR, knL: lL[0], anL: lL[1], knR: lR[0], anR: lR[1],
      toeL: toeL, toeR: toeR, fLd: fLd, fRd: fRd,
      top: headC[1] - b.headH * .55 * U, far: p.far
    };
    rig.feet = Math.max(rig.anL[1], rig.anR[1], rig.toeL[1], rig.toeR[1]);
    rig.hp = function (x, y, fall) {
      var a = headA * (1 - (fall || 0)), cc = Math.cos(a), ss = Math.sin(a);
      return [headC[0] + (x * cc - y * ss) * U, headC[1] + (x * ss + y * cc) * U];
    };
    rig.up = up;
    return rig;
  }

  /* ═════════ фон ═════════ */
  function arch(c, b, el, gl) {
    var w = 250, x = 330, top = 120, bot = 760;
    c.save();
    c.beginPath();
    c.moveTo(x - w, bot); c.lineTo(x - w, top + 190);
    c.quadraticCurveTo(x - w, top, x, top);
    c.quadraticCurveTo(x + w, top, x + w, top + 190);
    c.lineTo(x + w, bot); c.closePath();
    c.fillStyle = lg(c, x, top, x, bot, [[0, rgba(mix(b.sky[2], '#ffffff', .5), .30)], [.55, rgba(b.sky[2], .12)], [1, rgba(b.sky[0], .35)]]);
    c.fill();
    c.strokeStyle = rgba(GOLD, .35); c.lineWidth = 5; c.stroke();
    c.save(); c.clip();
    c.strokeStyle = rgba(mix(b.sky[2], '#ffffff', .6), .18); c.lineWidth = 3;
    for (var i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(x + i * 62, top); c.lineTo(x + i * 62, bot); c.stroke(); }
    for (var j = 0; j < 6; j++) { c.beginPath(); c.moveTo(x - w, top + 120 + j * 100); c.lineTo(x + w, top + 120 + j * 100); c.stroke(); }
    glow(c, x, 380, 260, el.color2, .18 * gl);
    c.restore(); c.restore();
  }
  function scroll(c, pts, w, alpha) {
    c.save(); c.globalAlpha = alpha;
    ribbonPath(c, pts, w, w * .8);
    c.fillStyle = lg(c, 100, 600, 600, 880, [[0, '#fbf6ec'], [.5, PAPER], [1, PAPERD]]);
    c.fill();
    c.save(); c.clip();
    c.strokeStyle = 'rgba(150,130,100,.13)'; c.lineWidth = 1.1;
    for (var i = -10; i < 44; i++) { c.beginPath(); c.moveTo(i * 26, 500); c.lineTo(i * 26 + 200, AH); c.stroke(); }
    c.strokeStyle = rgba(GOLDD, .3); c.lineWidth = 2.2;
    for (var k = 0; k < 6; k++) {
      var t = k / 5, x = lerp(pts[0][0], pts[pts.length - 1][0], t), y = lerp(pts[0][1], pts[pts.length - 1][1], t);
      c.beginPath(); c.moveTo(x - 14, y - 5); c.quadraticCurveTo(x, y + 9, x + 16, y - 3); c.stroke();
    }
    c.restore();
    ribbonPath(c, pts, w, w * .8);
    c.strokeStyle = rgba(GOLD, .75); c.lineWidth = 2.4; c.stroke();
    c.restore();
  }
  function drawBG(c, hero, o, det) {
    var b = BIO[hero.biome], el = EL[hero.el], r = RNG(hero.seed + '|bg'), gl = o.glow;
    c.fillStyle = lg(c, 0, 0, 0, AH, [[0, shade(b.sky[0], .05)], [.32, b.sky[1]], [.62, mix(b.sky[1], b.sky[2], .45)], [1, shade(b.ground, -.22)]]);
    c.fillRect(0, 0, AW, AH);
    arch(c, b, el, gl);
    for (var p = 0; p < (det ? 6 : 3); p++) {
      var px2 = r.f(-30, 690), pw = r.f(24, 54), ph = r.f(200, 460);
      c.fillStyle = rgba(b.far, .55);
      c.fillRect(px2, 760 - ph, pw, ph);
      c.fillStyle = rgba(mix(b.far, b.sky[2], .3), .5);
      c.fillRect(px2 - 5, 760 - ph - 12, pw + 10, 14);
    }
    glow(c, 330, 300, 330, el.color2, .3 * gl + .1);
    c.fillStyle = rg(c, 330, 292, 40, 178, [[0, rgba(mix(el.color2, '#ffffff', .6), .85)], [.6, rgba(el.color2, .42)], [1, rgba(el.color2, 0)]]);
    c.beginPath(); c.arc(330, 292, 178, 0, TAU); c.fill();
    c.strokeStyle = rgba(GOLD, .45); c.lineWidth = 2.4;
    c.beginPath(); c.arc(330, 292, 156, 0, TAU); c.stroke();
    c.save(); c.setLineDash([4, 16]); c.lineWidth = 6; c.strokeStyle = rgba(el.color2, .5);
    c.beginPath(); c.arc(330, 292, 172, 0, TAU); c.stroke(); c.restore();
    if (det) for (var q = 0; q < 18; q++) {
      var aq = q / 18 * TAU;
      c.save(); c.translate(330 + Math.cos(aq) * 192, 292 + Math.sin(aq) * 192); c.rotate(aq);
      c.fillStyle = rgba(GOLD, .42); c.fillRect(-2.5, -5, 5, 10); c.restore();
    }
    for (var m = 0; m < 2; m++) {
      var base = m ? 792 : 726, amp = m ? 40 : 70, ph2 = r.f(0, 6.28);
      c.beginPath(); c.moveTo(0, AH);
      for (var x = 0; x <= AW; x += 12) c.lineTo(x, base - amp * Math.sin(x * .006 + ph2) - amp * .4 * Math.sin(x * .017 + ph2 * 2));
      c.lineTo(AW, AH); c.closePath();
      c.fillStyle = rgba(m ? b.mid : b.far, m ? .95 : .78); c.fill();
    }
    c.fillStyle = lg(c, 0, 690, 0, AH, [[0, rgba(b.sky[2], 0)], [.55, rgba(mix(b.sky[2], '#ffffff', .5), .16)], [1, rgba('#ffffff', .08)]]);
    c.fillRect(0, 690, AW, AH - 690);
    scroll(c, [[-40, 800], [170, 842], [400, 792], [700, 846]], 74, .92);
    if (det) {
      c.strokeStyle = rgba(GOLD, .26); c.lineWidth = 2;
      for (var k2 = 0; k2 < 5; k2++) { var sx = r.f(20, 640), sy = r.f(70, 300), rr = r.f(26, 70); c.beginPath(); c.arc(sx, sy, rr, r.f(0, 3), r.f(3.4, 6.2)); c.stroke(); }
      for (var d2 = 0; d2 < 22; d2++) glow(c, r.f(0, AW), r.f(0, AH), r.f(5, 22), mix(el.color2, '#ffffff', .4), r.f(.05, .14));
    }
    for (var w2 = 0; w2 < (det ? 4 : 2); w2++) {
      var wx = r.f(30, 630), wy = r.f(560, 820), s = r.f(.6, 1.3);
      ribbon(c, [[wx, wy], [wx + 26 * s, wy - 60 * s], [wx + 6 * s, wy - 130 * s], [wx + 40 * s, wy - 190 * s]], 18 * s, 2,
        lg(c, wx, wy, wx, wy - 190 * s, [[0, rgba(el.color, .5)], [.6, rgba(el.color2, .32)], [1, rgba(el.color2, 0)]]), null);
    }
  }

  /* ═════════ лицо ═════════ */
  function faceOutline(f) {
    var jaw = .24, chin = .50, cheek = .36, temple = .33;
    if (f.shape === 'round') { jaw = .30; chin = .45; cheek = .39; temple = .35; }
    if (f.shape === 'sharp') { jaw = .19; chin = .55; cheek = .34; temple = .32; }
    if (f.shape === 'heart') { jaw = .21; chin = .53; cheek = .39; temple = .36; }
    return [[0, -.53], [temple, -.38], [cheek, -.02], [jaw, .30], [0, chin],
      [-jaw, .30], [-cheek, -.02], [-temple, -.38]];
  }
  function eyePath(c, f, s) {
    var w = .118 * s, h = .104 * s, up = -.9, out = .2, low = .82;
    if (f.eye === 'round') { h = .122 * s; up = -1.05; low = .95; out = 0; }
    if (f.eye === 'sharp') { h = .088 * s; up = -1.0; out = -.42; low = .6; }
    if (f.eye === 'droopy') { h = .108 * s; up = -.8; out = .45; low = .9; }
    c.beginPath();
    c.moveTo(-w, h * out * .5);
    c.bezierCurveTo(-w * .5, h * up, w * .45, h * up * .95, w, h * out);
    c.bezierCurveTo(w * .5, h * low, -w * .45, h * low * .9, -w, h * out * .5);
    c.closePath();
  }
  function drawEye(c, d, sx, flip) {
    var P = d.pal, f = d.face, s = f.eyeSize;
    c.save(); c.translate(sx, .045); c.scale(flip, 1);
    eyePath(c, f, s); c.fillStyle = '#fdfaff'; c.fill();
    c.save(); eyePath(c, f, s); c.clip();
    ell(c, .012, .012, .072 * s, .094 * s, 0, lg(c, 0, -.09, 0, .1, [[0, shade(P.eye, -.5)], [.5, P.eye], [1, mix(P.eye, P.el.color2, .8)]]), null);
    ell(c, .012, .02, .032 * s, .05 * s, 0, 'rgba(18,8,26,.88)', null);
    ell(c, -.028, -.038, .026 * s, .03 * s, -.3, 'rgba(255,255,255,.96)', null);
    ell(c, .038, .05, .014 * s, .016 * s, 0, rgba(P.el.color2, .85), null);
    c.fillStyle = 'rgba(40,20,50,.26)'; c.fillRect(-.2, -.2, .4, .11);
    c.restore();
    c.strokeStyle = 'rgba(26,12,34,.95)'; c.lineWidth = f.lash; c.lineCap = 'round';
    var w = .118 * s, h = .104 * s;
    c.beginPath(); c.moveTo(-w, -.01); c.bezierCurveTo(-w * .5, -h * 1.12, w * .45, -h * 1.05, w * 1.05, -h * .18); c.stroke();
    c.lineWidth = f.lash * .5;
    c.beginPath(); c.moveTo(-w * .55, h * .78); c.quadraticCurveTo(0, h * .98, w * .5, h * .72); c.stroke();
    c.lineWidth = f.lash * .8;
    c.beginPath(); c.moveTo(w * 1.02, -h * .2); c.lineTo(w * 1.32, -h * .62); c.stroke();
    if (d.pal.L.glowEyes) glow(c, 0, 0, .19, P.el.color2, .4);
    c.restore();
  }
  function drawHead(c, d, rig, o) {
    var P = d.pal, f = d.face, U = rig.U;
    c.save();
    c.translate(rig.headC[0], rig.headC[1]); c.rotate(rig.headA); c.scale(U, U);
    c.lineJoin = 'round'; c.lineCap = 'round';
    ell(c, -.345, .05, .045, .075, .2, P.skinD, o.outline ? P.ink : null, .014);
    ell(c, .345, .05, .045, .075, -.2, P.skinD, o.outline ? P.ink : null, .014);
    var fo = faceOutline(f);
    shape(c, fo, true, lg(c, -.36, -.5, .36, .5, [[0, P.skinL], [.45, P.skin], [1, P.skinD]]), o.outline ? P.ink : null, .018);
    c.save(); smooth(c, fo, true); c.clip();
    c.fillStyle = lg(c, -.3, -.4, .38, .5, [[0, rgba(P.skinL, .5)], [.5, rgba(P.skin, 0)], [1, rgba(P.skinS, .42)]]);
    c.fillRect(-.5, -.6, 1, 1.2);
    c.fillStyle = rgba(P.skinS, .18); c.beginPath(); c.ellipse(0, -.34, .34, .16, 0, 0, TAU); c.fill();
    c.restore();
    if (f.blush) { ell(c, -.255, .19, .075, .036, -.12, 'rgba(255,118,140,.24)', null); ell(c, .255, .19, .075, .036, .12, 'rgba(255,118,140,.24)', null); }
    if (f.freckles) for (var i = 0; i < 6; i++) ell(c, (i < 3 ? -.2 : .2) + (i % 3 - 1) * .035, .13 + (i % 2) * .022, .008, .008, 0, rgba(P.skinS, .5), null);
    drawEye(c, d, -.165, 1); drawEye(c, d, .165, -1);
    c.strokeStyle = shade(P.hair, -.18); c.lineWidth = .022;
    var by = -.135, tilt = f.brow === 'angled' ? .03 : f.brow === 'straight' ? 0 : -.012;
    c.beginPath(); c.moveTo(-.26, by + tilt); c.quadraticCurveTo(-.17, by - .028, -.075, by); c.stroke();
    c.beginPath(); c.moveTo(.075, by); c.quadraticCurveTo(.17, by - .028, .26, by + tilt); c.stroke();
    c.strokeStyle = rgba(P.skinS, .6); c.lineWidth = .014;
    if (f.nose === 'line') { c.beginPath(); c.moveTo(.012, .17); c.lineTo(.03, .215); c.stroke(); }
    else if (f.nose === 'dot') ell(c, .018, .205, .012, .009, 0, rgba(P.skinS, .55), null);
    else { c.beginPath(); c.moveTo(.008, .2); c.lineTo(.024, .208); c.stroke(); }
    var my = .325;
    c.fillStyle = 'rgba(158,48,68,.85)'; c.strokeStyle = 'rgba(120,32,50,.7)'; c.lineWidth = .012;
    if (f.mouth === 'open') { shape(c, [[-.055, my - .012], [0, my - .022], [.055, my - .012], [.03, my + .042], [-.03, my + .042]], true, 'rgba(150,40,60,.9)', null); shape(c, [[-.03, my + .018], [.03, my + .018], [.018, my + .04], [-.018, my + .04]], true, 'rgba(255,150,170,.8)', null); }
    else if (f.mouth === 'smile') { c.beginPath(); c.moveTo(-.05, my - .008); c.quadraticCurveTo(0, my + .036, .05, my - .008); c.stroke(); }
    else if (f.mouth === 'smirk') { c.beginPath(); c.moveTo(-.04, my + .006); c.quadraticCurveTo(.01, my + .028, .055, my - .016); c.stroke(); }
    else if (f.mouth === 'fang') { shape(c, [[-.05, my - .01], [.05, my - .01], [.028, my + .03], [-.028, my + .03]], true, 'rgba(150,40,60,.85)', null); shape(c, [[.012, my - .008], [.032, my - .008], [.022, my + .018]], true, '#fff', null); }
    else { c.beginPath(); c.moveTo(-.036, my); c.lineTo(.036, my); c.stroke(); }
    if (P.L.scar) { c.strokeStyle = 'rgba(190,80,90,.7)'; c.lineWidth = .016; c.beginPath(); c.moveTo(-.3, -.16); c.lineTo(-.235, .12); c.stroke(); }
    if (P.L.patch) {
      shape(c, [[.06, -.06], [.32, -.09], [.34, .16], [.09, .19]], true, '#241a30', o.outline ? P.ink : null, .014);
      c.strokeStyle = '#241a30'; c.lineWidth = .022; c.beginPath(); c.moveTo(-.35, -.14); c.lineTo(.34, -.07); c.stroke();
    }
    c.restore();
  }

  /* ═════════ волосы ═════════ */
  function hairPts(rig, list) { return list.map(function (p) { return rig.hp(p[0], p[1], p[2] || 0); }); }
  function drawHairBack(c, d, rig, o) {
    var P = d.pal, st = d.hairStyle;
    if (st === 'bald') return;
    var grad = lg(c, rig.headC[0] - 90, rig.headC[1] - 60, rig.headC[0] + 90, rig.headC[1] + 220,
      [[0, P.hairL], [.32, P.hair], [.78, P.hairD], [1, P.hairT]]);
    var long = (st === 'long' || st === 'braid' || st === 'ponytail' || st === 'wild' || st === 'tendrils');
    var mass = long
      ? [[-.40, -.42, 0], [-.56, .1, .1], [-.62, .9, .4], [-.5, 1.7, .7], [0, 2.0, .8], [.5, 1.7, .7], [.62, .9, .4], [.56, .1, .1], [.40, -.42, 0], [0, -.62, 0]]
      : [[-.40, -.42, 0], [-.52, .05, .05], [-.46, .6, .2], [0, .82, .3], [.46, .6, .2], [.52, .05, .05], [.40, -.42, 0], [0, -.62, 0]];
    shape(c, hairPts(rig, mass), true, grad, o.outline ? P.ink : null, 2);
    if (st === 'long' || st === 'wild' || st === 'tendrils') {
      ribbon(c, hairPts(rig, [[-.44, -.1, 0], [-.9, .6, .3], [-1.15, 1.6, .7], [-.95, 2.6, 1]]), 46, 6, grad, o.outline ? P.ink : null, 2);
      ribbon(c, hairPts(rig, [[.44, -.1, 0], [.92, .6, .3], [1.18, 1.6, .7], [.98, 2.6, 1]]), 46, 6, grad, o.outline ? P.ink : null, 2);
    } else if (st === 'ponytail') {
      ribbon(c, hairPts(rig, [[.4, -.34, 0], [1.0, .1, .2], [1.35, 1.2, .6], [1.05, 2.3, 1]]), 52, 7, grad, o.outline ? P.ink : null, 2);
      ell(c, rig.hp(.44, -.3, 0)[0], rig.hp(.44, -.3, 0)[1], 13, 10, .4, P.trim, P.ink, 1.5);
    } else if (st === 'braid') {
      var pts = hairPts(rig, [[-.44, 0, 0], [-.78, .7, .3], [-.66, 1.5, .6], [-.86, 2.3, 1]]);
      ribbon(c, pts, 38, 11, grad, o.outline ? P.ink : null, 2);
      var s = samp(pts, 6);
      for (var i = 2; i < s.length - 2; i += 3) ell(c, s[i][0], s[i][1], 15 - i * .2, 9, .3, rgba(P.hairL, .45), rgba(P.hairD, .55), 1.2);
    } else if (st === 'bun') {
      var bp = rig.hp(.46, -.5, 0);
      ell(c, bp[0], bp[1], 27, 25, 0, grad, o.outline ? P.ink : null, 2);
      c.strokeStyle = P.trim; c.lineWidth = 4; c.beginPath(); c.moveTo(bp[0] - 22, bp[1] - 10); c.lineTo(bp[0] + 26, bp[1] + 10); c.stroke();
    } else if (st === 'mohawk') {
      shape(c, hairPts(rig, [[-.14, -.5, 0], [-.06, -1.15, 0], [.04, -.62, 0], [.14, -1.2, 0], [.22, -.6, 0], [.3, -1.0, 0], [.32, -.42, 0]]),
        true, grad, o.outline ? P.ink : null, 2);
    }
    if (st === 'wild') for (var k = 0; k < 6; k++) {
      var a = -2.9 + k * .48;
      ribbon(c, hairPts(rig, [[Math.cos(a) * .42, -.2 + Math.sin(a) * .34, 0], [Math.cos(a) * .95, -.2 + Math.sin(a) * .8, .3]]), 26, 4, grad, o.outline ? P.ink : null, 1.8);
    }
  }
  function drawHairFront(c, d, rig, o) {
    var P = d.pal, st = d.hairStyle;
    if (st === 'bald') { var sp = rig.hp(-.14, -.34, 0); ell(c, sp[0], sp[1], 17, 9, -.4, 'rgba(255,255,255,.2)', null); return; }
    var grad = lg(c, rig.headC[0] - 60, rig.headC[1] - 60, rig.headC[0] + 60, rig.headC[1] + 20, [[0, P.hairL], [.5, P.hair], [1, P.hairD]]);
    var bangs = [[-.42, -.2, 0], [-.38, -.5, 0], [-.1, -.6, 0], [.2, -.56, 0], [.42, -.34, 0], [.44, -.02, 0],
      [.28, .06, 0], [.16, -.24, 0], [.02, .1, 0], [-.14, -.22, 0], [-.28, .08, 0], [-.4, -.14, 0]];
    shape(c, hairPts(rig, bangs), true, grad, o.outline ? P.ink : null, 2);
    ribbon(c, hairPts(rig, [[-.4, -.24, 0], [-.5, .2, .1], [-.44, .78, .3]]), 22, 8, grad, o.outline ? P.ink : null, 1.8);
    ribbon(c, hairPts(rig, [[.4, -.24, 0], [.5, .2, .1], [.44, .78, .3]]), 22, 8, grad, o.outline ? P.ink : null, 1.8);
    c.save(); c.globalAlpha = .5; c.strokeStyle = P.hairL; c.lineWidth = 9; c.lineCap = 'round';
    var a1 = rig.hp(-.3, -.3, 0), a2 = rig.hp(0, -.5, 0), a3 = rig.hp(.3, -.3, 0);
    c.beginPath(); c.moveTo(a1[0], a1[1]); c.quadraticCurveTo(a2[0], a2[1], a3[0], a3[1]); c.stroke(); c.restore();
    ribbon(c, hairPts(rig, [[.04, -.56, 0], [.2, -.9, 0], [.4, -.82, 0]]), 7, 2, grad, null);
    if (st === 'tendrils') for (var i = 0; i < 4; i++) {
      var x = -.36 + i * .24;
      var pts = hairPts(rig, [[x, -.1, 0], [x + (i % 2 ? .12 : -.12), .5, .3], [x + (i % 2 ? .06 : -.06), 1.1, .8]]);
      ribbon(c, pts, 7, 2, rgba(P.el.color2, .85), null);
      glow(c, pts[2][0], pts[2][1], 13, P.el.color2, .5);
    }
  }
  function drawHeadwear(c, d, rig, o) {
    var P = d.pal, L = P.L, U = rig.U, helm = L.helm;
    function hp(x, y) { return rig.hp(x, y, 0); }
    if (helm === 'circlet') {
      ribbon(c, [hp(-.4, -.24), hp(0, -.32), hp(.4, -.24)], 10, 10, lg(c, hp(-.4, 0)[0], 0, hp(.4, 0)[0], 0, [[0, P.goldD], [.5, P.gold], [1, P.goldD]]), P.ink, 1.4);
      var gp = hp(0, -.3); ell(c, gp[0], gp[1], 7, 9, 0, P.el.color, P.gold, 1.5); glow(c, gp[0], gp[1], 20, P.el.color2, .5);
    } else if (helm === 'hood') {
      shape(c, [hp(-.56, .3), hp(-.6, -.3), hp(-.2, -.72), hp(.22, -.72), hp(.6, -.3), hp(.56, .3), hp(.4, .02), hp(.36, -.4), hp(-.36, -.4), hp(-.4, .02)],
        true, lg(c, hp(-.6, 0)[0], hp(0, -.7)[1], hp(.6, 0)[0], hp(0, .3)[1], [[0, P.baseL], [1, P.baseD]]), o.outline ? P.ink : null, 2);
    } else if (helm === 'horned') {
      ribbon(c, [hp(-.4, -.26), hp(0, -.34), hp(.4, -.26)], 12, 12, P.trimD, P.ink, 1.5);
      [-1, 1].forEach(function (s) {
        ribbon(c, [hp(s * .38, -.28), hp(s * .68, -.62), hp(s * .8, -1.05)], 18, 4,
          lg(c, hp(0, -.3)[0], hp(0, -.3)[1], hp(0, -1)[0], hp(0, -1)[1], [[0, '#d8c8a4'], [1, '#f6ecd6']]), P.ink, 1.8);
      });
    } else if (helm === 'visor') {
      ribbon(c, [hp(-.42, -.3), hp(0, -.4), hp(.42, -.3)], 17, 17, lg(c, hp(-.4, 0)[0], 0, hp(.4, 0)[0], 0, [[0, P.trimL], [.5, P.trimD], [1, P.trim]]), P.ink, 1.8);
      ribbon(c, [hp(-.3, -.31), hp(0, -.38), hp(.3, -.31)], 4, 4, rgba(P.el.color2, .95), null);
      var vg = hp(0, -.34); glow(c, vg[0], vg[1], 44, P.el.color2, .3 * o.glow);
    } else if (helm === 'crown') {
      var pts = [hp(-.38, -.42)];
      for (var i = 0; i < 5; i++) { var x = -.3 + i * .15; pts.push(hp(x, -.42 - (i % 2 ? .22 : .34))); pts.push(hp(x + .075, -.44)); }
      pts.push(hp(.38, -.42)); pts.push(hp(.34, -.52)); pts.push(hp(-.34, -.52));
      shape(c, pts, true, lg(c, hp(0, -.8)[0], hp(0, -.8)[1], hp(0, -.4)[0], hp(0, -.4)[1], [[0, '#fff0bd'], [.5, P.gold], [1, P.goldD]]), P.ink, 1.7);
      var cg = hp(0, -.47); ell(c, cg[0], cg[1], 7, 8, 0, P.el.color, '#fff3c4', 1.4); glow(c, cg[0], cg[1], 24, P.el.color2, .5);
    } else if (helm === 'mask') {
      shape(c, [hp(-.22, .36), hp(.22, .36), hp(.17, .56), hp(-.17, .56)], true, P.trimD, P.ink, 1.5);
    }
    if (L.horns) [-1, 1].forEach(function (s) {
      ribbon(c, [hp(s * .34, -.4), hp(s * .56, -.72), hp(s * .5, -1.05)], 14, 3, '#3d2b4a', P.ink, 1.6);
    });
    if (L.halo) {
      var hc = hp(0, -.95);
      c.save(); c.strokeStyle = rgba('#ffd85e', .95); c.lineWidth = 6;
      c.beginPath(); c.ellipse(hc[0], hc[1], 58, 18, rig.headA, 0, TAU); c.stroke();
      c.strokeStyle = rgba('#fff3c4', .45); c.lineWidth = 15;
      c.beginPath(); c.ellipse(hc[0], hc[1], 58, 18, rig.headA, 0, TAU); c.stroke(); c.restore();
      glow(c, hc[0], hc[1], 84, '#ffd85e', .28 * o.glow);
    }
  }

  /* ═════════ тело и одежда ═════════ */
  function skinGrad(c, P, a, b, dark) {
    return lg(c, a[0] - 30, a[1] - 30, b[0] + 40, b[1] + 40,
      [[0, dark ? P.skin : P.skinL], [.5, dark ? P.skinD : P.skin], [1, dark ? P.skinS : P.skinD]]);
  }
  function clothGrad(c, P, a, b, dark) {
    return lg(c, a[0] - 30, a[1] - 30, b[0] + 40, b[1] + 40,
      [[0, dark ? P.base : P.baseL], [.5, dark ? P.baseD : P.base], [1, dark ? shade(P.baseD, -.2) : P.baseD]]);
  }
  function drawArm(c, d, rig, side, o, dark) {
    var P = d.pal, b = rig.b, U = rig.U, L = P.L;
    var sh = side === 'L' ? rig.shL : rig.shR, el = side === 'L' ? rig.elL : rig.elR, wr = side === 'L' ? rig.wrL : rig.wrR;
    var s = b.limb, ink = o.outline ? (dark ? P.inkS : P.ink) : null;
    var sleeve = L.armor === 'robe', short = L.armor === 'light';
    bone(c, sh, el, .30 * U * s, .195 * U * s, .035 * U * s, skinGrad(c, P, sh, el, dark), ink, 2);
    bone(c, el, wr, .195 * U * s, .12 * U * s, .028 * U * s, skinGrad(c, P, el, wr, dark), ink, 2);
    var hd = [wr[0] + (wr[0] - el[0]) * .22, wr[1] + (wr[1] - el[1]) * .22];
    ell(c, hd[0], hd[1], .115 * U * s, .155 * U * s, Math.atan2(wr[1] - el[1], wr[0] - el[0]), skinGrad(c, P, wr, hd, dark), ink, 1.8);
    if (sleeve) {
      bone(c, sh, el, .42 * U * s, .40 * U * s, .05 * U * s, clothGrad(c, P, sh, el, dark), ink, 2);
      bone(c, el, wr, .40 * U * s, .30 * U * s, .03 * U * s, clothGrad(c, P, el, wr, dark), ink, 2, 0, .55);
      ribbon(c, [sh, el], .1 * U, .1 * U, rgba(P.trim, .8), null);
    } else if (short) {
      bone(c, sh, el, .36 * U * s, .30 * U * s, .03 * U * s, clothGrad(c, P, sh, el, dark), ink, 2, 0, .42);
    } else {
      bone(c, sh, el, .35 * U * s, .26 * U * s, .03 * U * s, clothGrad(c, P, sh, el, dark), ink, 2, 0, .62);
      bone(c, el, wr, .24 * U * s, .16 * U * s, .02 * U * s, clothGrad(c, P, el, wr, dark), ink, 2, .35, 1);
    }
    if (L.armor === 'heavy') {
      ell(c, el[0], el[1], .17 * U * s, .15 * U * s, 0, P.trimD, ink, 1.6);
      bone(c, el, wr, .25 * U * s, .18 * U * s, .02 * U, lg(c, el[0], el[1], wr[0], wr[1], [[0, shade(P.baseL, .25)], [1, P.baseD]]), ink, 1.8, .45, .95);
    }
    if (L.armor === 'heavy' || L.armor === 'medium') {
      var ang = Math.atan2(el[1] - sh[1], el[0] - sh[0]);
      ell(c, sh[0], sh[1] - .04 * U, (L.armor === 'heavy' ? .34 : .26) * U, (L.armor === 'heavy' ? .27 : .21) * U, ang * .3,
        lg(c, sh[0] - 30, sh[1] - 30, sh[0] + 30, sh[1] + 30, [[0, shade(P.baseL, .22)], [.6, P.base], [1, P.baseD]]), ink, 2);
      ribbon(c, [[sh[0] - .26 * U, sh[1] + .16 * U], [sh[0], sh[1] + .22 * U], [sh[0] + .26 * U, sh[1] + .16 * U]], 6, 6, P.trim, null);
    }
  }
  function drawLeg(c, d, rig, side, o, dark) {
    var P = d.pal, b = rig.b, U = rig.U, L = P.L;
    var hip = side === 'L' ? rig.hipL : rig.hipR, kn = side === 'L' ? rig.knL : rig.knR, an = side === 'L' ? rig.anL : rig.anR;
    var toe = side === 'L' ? rig.toeL : rig.toeR;
    var s = b.limb, ink = o.outline ? (dark ? P.inkS : P.ink) : null;
    var robe = (L.armor === 'robe' || L.armor === 'light');
    bone(c, hip, kn, .44 * U * s, .26 * U * s, .05 * U * s, skinGrad(c, P, hip, kn, dark), ink, 2);
    bone(c, kn, an, .26 * U * s, .145 * U * s, .055 * U * s, skinGrad(c, P, kn, an, dark), ink, 2);
    bone(c, an, toe, .16 * U * s, .10 * U * s, 0, skinGrad(c, P, an, toe, dark), ink, 1.8);
    if (robe) {
      var stc = dark ? '#ddd6e6' : '#f7f3fb';
      bone(c, hip, kn, .45 * U * s, .27 * U * s, .05 * U * s, lg(c, hip[0], hip[1], kn[0], kn[1], [[0, stc], [1, shade(stc, -.12)]]), ink, 2, .42, 1);
      bone(c, kn, an, .27 * U * s, .155 * U * s, .05 * U * s, lg(c, kn[0], kn[1], an[0], an[1], [[0, stc], [1, shade(stc, -.14)]]), ink, 2);
      var tp = [lerp(hip[0], kn[0], .42), lerp(hip[1], kn[1], .42)];
      ell(c, tp[0], tp[1], .235 * U * s, .07 * U * s, Math.atan2(kn[1] - hip[1], kn[0] - hip[0]) + Math.PI / 2, P.trim, null);
    } else {
      bone(c, hip, kn, .46 * U * s, .28 * U * s, .05 * U * s, clothGrad(c, P, hip, kn, dark), ink, 2);
      bone(c, kn, an, .28 * U * s, .16 * U * s, .05 * U * s, clothGrad(c, P, kn, an, dark), ink, 2);
    }
    var boot = L.armor === 'heavy' ? P.trimD : shade(P.base, -.38);
    bone(c, kn, an, .29 * U * s, .17 * U * s, .04 * U * s, lg(c, kn[0], kn[1], an[0], an[1], [[0, shade(boot, .22)], [1, boot]]), ink, 2, .42, 1);
    bone(c, an, toe, .19 * U * s, .12 * U * s, 0, lg(c, an[0], an[1], toe[0], toe[1], [[0, shade(boot, .2)], [1, boot]]), ink, 1.8);
    ribbon(c, [[an[0], an[1] + .08 * U], [toe[0], toe[1] + .05 * U]], 6, 5, P.trim, null);
    if (L.armor === 'heavy') ell(c, kn[0], kn[1], .19 * U * s, .16 * U * s, 0, P.trimD, ink, 1.6);
  }
  function drawTorso(c, d, rig, o) {
    var P = d.pal, b = rig.b, U = rig.U, L = P.L, fem = b.fem;
    var up = rig.up;
    var neck = rig.neck, chest = rig.chest, waist = rig.waist, pel = rig.pelvis;
    bone(c, [neck[0], neck[1] - .12 * U], [chest[0], chest[1] + .1 * U], .21 * U, .26 * U, 0, skinGrad(c, P, neck, chest, false), o.outline ? P.ink : null, 2);
    var pts = [
      rig.shR, up(b.chestW * U, -b.chestLen * U), up(b.waistW * U, -b.waistLen * U),
      up(b.hipW * U * 1.12, -.02 * U), up(0, .2 * U), up(-b.hipW * U * 1.12, -.02 * U),
      up(-b.waistW * U, -b.waistLen * U), up(-b.chestW * U, -b.chestLen * U), rig.shL, up(0, -b.shoulderLen * U - .06 * U)
    ];
    shape(c, pts, true, lg(c, rig.shL[0], rig.shL[1], rig.shR[0] + 30, pel[1], [[0, P.skinL], [.45, P.skin], [1, P.skinD]]), o.outline ? P.ink : null, 2.2);
    c.save(); smooth(c, pts, true); c.clip();
    c.fillStyle = lg(c, chest[0] - 70, chest[1] - 60, chest[0] + 90, pel[1], [[0, 'rgba(255,255,255,.14)'], [.55, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.28)']]);
    c.fillRect(pel[0] - 160, chest[1] - 120, 320, 400);
    if (fem > .45) {
      var by = chest[1] + .30 * U;
      ell(c, chest[0] - .22 * U, by, .22 * U, .19 * U, -.15, rgba(P.skinS, .16), null);
      ell(c, chest[0] + .22 * U, by, .22 * U, .19 * U, .15, rgba(P.skinS, .16), null);
      c.strokeStyle = rgba(P.skinS, .3); c.lineWidth = 2;
      c.beginPath(); c.moveTo(chest[0] - .05 * U, by - .1 * U); c.quadraticCurveTo(chest[0], by + .12 * U, chest[0] + .05 * U, by - .1 * U); c.stroke();
    } else {
      c.strokeStyle = rgba(P.skinS, .22); c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(chest[0] - .3 * U, chest[1] + .18 * U); c.quadraticCurveTo(chest[0], chest[1] + .3 * U, chest[0] + .3 * U, chest[1] + .18 * U); c.stroke();
      c.beginPath(); c.moveTo(chest[0], chest[1] + .34 * U); c.lineTo(chest[0], waist[1]); c.stroke();
    }
    c.strokeStyle = rgba(P.skinS, .25); c.lineWidth = 2;
    c.beginPath(); c.moveTo(rig.shL[0] + .1 * U, rig.shL[1] + .1 * U); c.quadraticCurveTo(chest[0], rig.shL[1] + .2 * U, rig.shR[0] - .1 * U, rig.shR[1] + .1 * U); c.stroke();
    c.restore();

    /* одежда на корпусе */
    var armor = L.armor;
    var garment = [
      rig.shR, up(b.chestW * U * 1.03, -b.chestLen * U), up(b.waistW * U * 1.06, -b.waistLen * U),
      up(b.hipW * U * 1.14, -.02 * U), up(0, .16 * U), up(-b.hipW * U * 1.14, -.02 * U),
      up(-b.waistW * U * 1.06, -b.waistLen * U), up(-b.chestW * U * 1.03, -b.chestLen * U), rig.shL,
      up(0, -b.shoulderLen * U + (armor === 'light' ? .34 : .12) * U)
    ];
    shape(c, garment, true, clothGrad(c, P, rig.shL, pel, false), o.outline ? P.ink : null, 2.2);
    c.save(); smooth(c, garment, true); c.clip();
    c.fillStyle = lg(c, chest[0] - 60, chest[1] - 60, chest[0] + 90, pel[1], [[0, 'rgba(255,255,255,.18)'], [.55, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.34)']]);
    c.fillRect(pel[0] - 160, chest[1] - 120, 320, 400);
    if (armor === 'robe') {
      shape(c, [up(-.3 * U, -b.shoulderLen * U), up(0, -b.chestLen * U + .3 * U), up(.3 * U, -b.shoulderLen * U), up(.16 * U, -b.shoulderLen * U), up(0, -b.chestLen * U + .05 * U), up(-.16 * U, -b.shoulderLen * U)], true, P.white, P.inkS, 1.4);
    } else if (armor === 'medium') {
      shape(c, [up(-.34 * U, -b.shoulderLen * U), up(-.06 * U, -b.chestLen * U), up(-.22 * U, -b.waistLen * U), up(-.46 * U, -b.chestLen * U)], true, P.baseD, P.inkS, 1.4);
      shape(c, [up(.34 * U, -b.shoulderLen * U), up(.06 * U, -b.chestLen * U), up(.22 * U, -b.waistLen * U), up(.46 * U, -b.chestLen * U)], true, P.baseD, P.inkS, 1.4);
    } else if (armor === 'heavy') {
      for (var i = 0; i < 3; i++) {
        var yy = -b.chestLen * U + (.28 + i * .22) * U;
        ribbon(c, [up(-.44 * U, yy), up(0, yy + .07 * U), up(.44 * U, yy)], 5, 5, rgba(P.trim, .85), null);
      }
    }
    c.restore();
    /* пояс */
    var beltY = armor === 'robe' ? -b.waistLen * U + .06 * U : -.24 * U;
    ribbon(c, [up(-b.waistW * U * 1.16, beltY), up(0, beltY + .05 * U), up(b.waistW * U * 1.16, beltY)],
      (armor === 'robe' ? .30 : .18) * U, (armor === 'robe' ? .30 : .18) * U,
      lg(c, waist[0] - 60, 0, waist[0] + 60, 0, [[0, P.trimD], [.5, P.trim], [1, P.trimD]]), o.outline ? P.ink : null, 1.6);
    ell(c, up(.06 * U, beltY)[0], up(.06 * U, beltY)[1], .1 * U, .085 * U, 0, P.trimL, P.ink, 1.4);
    /* эмблема */
    var ep = up(0, -b.chestLen * U + .34 * U);
    glow(c, ep[0], ep[1], 36, P.el.color2, .5 * o.glow);
    c.save(); c.translate(ep[0], ep[1]); c.rotate(rig.spine);
    c.strokeStyle = P.el.color2; c.lineWidth = 3; c.fillStyle = P.el.color2;
    var id = P.el.id, S = U * .14;
    if (id === 'ember') shape(c, [[0, -S], [S * .6, 0], [S * .2, S], [-S * .3, S * .85], [-S * .6, -.1 * S]], true, P.el.color2, null);
    else if (id === 'frost') { for (var f2 = 0; f2 < 3; f2++) { c.save(); c.rotate(f2 * Math.PI / 3); c.beginPath(); c.moveTo(0, -S); c.lineTo(0, S); c.stroke(); c.restore(); } }
    else if (id === 'storm') shape(c, [[S * .3, -S], [-S * .45, .1 * S], [.05 * S, .1 * S], [-S * .2, S], [S * .6, -.15 * S], [.05 * S, -.15 * S]], true, P.el.color2, null);
    else if (id === 'blight') { ell(c, 0, 0, S * .6, S * .6, 0, P.el.color2, null); ell(c, -S * .7, -S * .55, S * .24, S * .24, 0, P.el.color2, null); }
    else if (id === 'lumen') { ell(c, 0, 0, S * .55, S * .55, 0, P.el.color2, null); c.beginPath(); c.arc(0, 0, S, 0, TAU); c.stroke(); }
    else if (id === 'void') { c.beginPath(); c.arc(0, 0, S * .9, 0, TAU); c.stroke(); ell(c, 0, 0, S * .3, S * .3, 0, P.el.color2, null); }
    else { c.fillRect(-S * .65, -S * .65, S * 1.3, S * 1.3); c.fillStyle = P.trim; c.fillRect(-S * .22, -S * .22, S * .44, S * .44); }
    c.restore();
  }
  function drawSkirt(c, d, rig, o) {
    var P = d.pal, L = P.L, U = rig.U, pel = rig.pelvis, armor = L.armor;
    var sway = Math.sin(d.hero.look.bladeLen) * .1;
    if (armor === 'robe') {
      var hem = pel[1] + 1.5 * U, w = 1.25 * U;
      shape(c, [[pel[0] - .55 * U, pel[1] - .1 * U], [pel[0] - w * .86, pel[1] + .7 * U], [pel[0] - w, hem],
        [pel[0] - .45 * U, hem + .12 * U], [pel[0], hem - .04 * U], [pel[0] + .5 * U, hem + .14 * U],
        [pel[0] + w, hem - .02 * U], [pel[0] + w * .86, pel[1] + .7 * U], [pel[0] + .55 * U, pel[1] - .1 * U]],
        true, clothGrad(c, P, [pel[0] - w, pel[1]], [pel[0] + w, hem], false), o.outline ? P.ink : null, 2.2);
      c.save(); c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 3;
      for (var i = 0; i < 5; i++) { c.beginPath(); c.moveTo(pel[0] - .45 * U + i * .22 * U, pel[1]); c.quadraticCurveTo(pel[0] - .6 * U + i * .3 * U, pel[1] + .8 * U, pel[0] - .85 * U + i * .42 * U + sway * U, hem); c.stroke(); }
      c.restore();
      ribbon(c, [[pel[0] - w, hem - .05 * U], [pel[0], hem + .04 * U], [pel[0] + w, hem - .03 * U]], 13, 13, P.white, P.inkS, 1.3);
      ribbon(c, [[pel[0] - w * .96, hem - .22 * U], [pel[0], hem - .13 * U], [pel[0] + w * .96, hem - .2 * U]], 6, 6, P.trim, null);
    } else if (armor === 'heavy') {
      for (var t = -1; t <= 1; t++) {
        var x = pel[0] + t * .46 * U;
        shape(c, [[x - .26 * U, pel[1] - .06 * U], [x + .26 * U, pel[1] - .06 * U], [x + .32 * U, pel[1] + .78 * U], [x - .32 * U, pel[1] + .78 * U]],
          true, clothGrad(c, P, [x - 30, pel[1]], [x + 30, pel[1] + .8 * U], false), o.outline ? P.ink : null, 2);
        ribbon(c, [[x - .3 * U, pel[1] + .7 * U], [x + .3 * U, pel[1] + .7 * U]], 6, 6, P.trim, null);
      }
    } else {
      var h2 = pel[1] + (armor === 'light' ? .5 : .72) * U, w2 = (armor === 'light' ? .82 : .95) * U;
      shape(c, [[pel[0] - .55 * U, pel[1] - .08 * U], [pel[0] - w2, h2 - .18 * U], [pel[0] - w2 * .8, h2],
        [pel[0] - .2 * U, h2 - .08 * U], [pel[0] + .24 * U, h2 + .06 * U], [pel[0] + w2 * .85, h2 - .06 * U],
        [pel[0] + w2, h2 - .22 * U], [pel[0] + .55 * U, pel[1] - .08 * U]],
        true, clothGrad(c, P, [pel[0] - w2, pel[1]], [pel[0] + w2, h2], false), o.outline ? P.ink : null, 2.2);
      ribbon(c, [[pel[0] - w2 * .9, h2 - .12 * U], [pel[0], h2 - .02 * U], [pel[0] + w2 * .9, h2 - .16 * U]], 7, 7, P.trim, null);
    }
  }
  function drawCape(c, d, rig, o) {
    var P = d.pal, L = P.L, U = rig.U;
    if (!L.cape) return;
    var col = L.cape === 4 ? P.trim : shade(P.base, -.08);
    var len = [0, 1.3, 2.2, 2.6, 2.6][L.cape] * U;
    var a = rig.shL, b = rig.shR, mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    var sway = Math.sin(d.hero.look.plate) * .22 * U;
    shape(c, [[a[0] - .1 * U, a[1]], [mid[0] - 1.35 * U + sway, mid[1] + len * .55], [mid[0] - 1.15 * U + sway, mid[1] + len],
      [mid[0], mid[1] + len * 1.06], [mid[0] + 1.15 * U + sway, mid[1] + len], [mid[0] + 1.35 * U + sway, mid[1] + len * .55], [b[0] + .1 * U, b[1]]],
      true, lg(c, mid[0] - 130, mid[1], mid[0] + 130, mid[1] + len, [[0, shade(col, .2)], [.5, col], [1, shade(col, -.34)]]), o.outline ? P.ink : null, 2);
    c.save(); c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 3;
    for (var i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(mid[0] + i * .3 * U, mid[1]); c.quadraticCurveTo(mid[0] + i * .5 * U + sway * .5, mid[1] + len * .6, mid[0] + i * .55 * U + sway, mid[1] + len); c.stroke(); }
    c.restore();
    ribbon(c, [a, [mid[0], mid[1] + .12 * U], b], 9, 9, P.trim, null);
  }
  function drawWings(c, d, rig, o) {
    var P = d.pal, U = rig.U, m = rig.chest;
    [-1, 1].forEach(function (s) {
      for (var i = 0; i < 6; i++) {
        var len = (1.3 + i * .28) * U, y0 = m[1] - .2 * U + i * .16 * U;
        ribbon(c, [[m[0] + s * .5 * U, y0], [m[0] + s * (1.1 + i * .12) * U, y0 - .5 * U + i * .1 * U], [m[0] + s * len, y0 + .3 * U + i * .2 * U]],
          (24 - i * 2), 3, lg(c, m[0], y0, m[0] + s * len, y0 + 40, [[0, rgba(P.el.color2, .8)], [1, rgba(P.el.color, .16)]]), null);
      }
      glow(c, m[0] + s * 1.5 * U, m[1], 110, P.el.color2, .16 * o.glow);
    });
  }

  /* ═════════ оружие в руке ═════════ */
  function weaponAxis(d, rig) {
    var p = rig.pose, U = rig.U;
    var hR = rig.wrR, hL = rig.wrL;
    function ext(a, b, k1, k2) {
      var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy) || 1;
      return [[a[0] - dx / l * k1, a[1] - dy / l * k1], [b[0] + dx / l * k2, b[1] + dy / l * k2]];
    }
    if (p.grip === 'two') return ext(hL, hR, 1.9 * U, 1.5 * U);
    if (p.grip === 'bow') return [[hL[0], hL[1] - 1.5 * U], [hL[0], hL[1] + 1.5 * U]];
    if (p.grip === 'shoulder') {
      var a = p.wAng * DEG;
      return [[hR[0] - Math.cos(a) * 1.1 * U, hR[1] - Math.sin(a) * 1.1 * U], [hR[0] + Math.cos(a) * 2.4 * U, hR[1] + Math.sin(a) * 2.4 * U]];
    }
    if (p.grip === 'float') return [[hR[0] - .3 * U, hR[1] + .9 * U], [hR[0] + .3 * U, hR[1] - .9 * U]];
    var ang = p.wAng * DEG;
    var back = p.grip === 'up' ? 1.5 : 1.0, fwd = 2.6;
    return [[hR[0] - Math.cos(ang) * back * U, hR[1] - Math.sin(ang) * back * U],
      [hR[0] + Math.cos(ang) * fwd * U, hR[1] + Math.sin(ang) * fwd * U]];
  }
  function drawWeapon(c, d, rig, o) {
    var P = d.pal, U = rig.U, kind = P.L.weapon, el = P.el;
    var ax = weaponAxis(d, rig), A = ax[0], B = ax[1];
    var dx = B[0] - A[0], dy = B[1] - A[1], ln = Math.sqrt(dx * dx + dy * dy) || 1;
    var ux = dx / ln, uy = dy / ln, nx = -uy, ny = ux, ang = Math.atan2(uy, ux);
    function at(t, off) { return [A[0] + dx * t + nx * (off || 0), A[1] + dy * t + ny * (off || 0)]; }
    var metal = lg(c, A[0], A[1], B[0], B[1], [[0, '#7d8798'], [.35, '#e9eff8'], [.62, '#98a3b4'], [1, '#dbe4f2']]);
    var wood = lg(c, A[0], A[1], B[0], B[1], [[0, '#4b3524'], [.5, '#8a6238'], [1, '#5c4128']]);
    var goldG = lg(c, A[0], A[1], B[0], B[1], [[0, P.goldD], [.5, '#ffe9a8'], [1, P.gold]]);
    var ink = o.outline ? P.ink : null;
    var hafted = (kind === 'staff' || kind === 'spear' || kind === 'scythe' || kind === 'axe' || kind === 'hammer');
    if (hafted) {
      bone(c, A, B, .13 * U, .11 * U, 0, wood, ink, 2);
      bone(c, A, B, .04 * U, .03 * U, 0, 'rgba(255,255,255,.16)', null, 0, .05, .95);
      for (var b = 0; b < 4; b++) { var pp = at(.16 + b * .2); ell(c, pp[0], pp[1], .09 * U, .07 * U, ang, goldG, ink, 1.2); }
    }
    if (kind === 'staff') {
      var h = at(1.02);
      glow(c, h[0], h[1], .78 * U, el.color2, .6 * o.glow);
      c.save(); c.translate(h[0], h[1]); c.rotate(ang);
      shape(c, [[-.3 * U, .26 * U], [-.4 * U, -.1 * U], [-.12 * U, -.44 * U], [.24 * U, -.4 * U], [.4 * U, -.06 * U], [.26 * U, .26 * U]], true, goldG, ink, 2);
      ell(c, 0, -.08 * U, .22 * U, .24 * U, 0, rg(c, -.06 * U, -.16 * U, 2, .26 * U, [[0, '#fff'], [.4, el.color2], [1, el.color]]), P.gold, 2);
      c.restore();
      ribbon(c, [at(.98, -.05 * U), at(.9, -.4 * U), at(.8, -.28 * U)], 9, 2, rgba(el.color2, .8), null);
    } else if (kind === 'sword' || kind === 'dagger') {
      var k = kind === 'dagger' ? .62 : 1;
      bone(c, at(.24), B, .24 * U * k, .02 * U, 0, metal, ink, 2);
      bone(c, at(.26), at(.97), .05 * U, .015 * U, 0, 'rgba(255,255,255,.6)', null);
      var gd = at(.22);
      bone(c, [gd[0] - nx * .4 * U, gd[1] - ny * .4 * U], [gd[0] + nx * .4 * U, gd[1] + ny * .4 * U], .13 * U, .13 * U, 0, goldG, ink, 1.8);
      bone(c, A, at(.2), .14 * U, .12 * U, 0, wood, ink, 1.6);
      ell(c, A[0], A[1], .1 * U, .1 * U, 0, goldG, ink, 1.5);
      ell(c, gd[0], gd[1], .075 * U, .075 * U, 0, el.color, P.gold, 1.3);
      glow(c, gd[0], gd[1], .3 * U, el.color2, .45 * o.glow);
    } else if (kind === 'hammer') {
      var hh = at(.96);
      c.save(); c.translate(hh[0], hh[1]); c.rotate(ang);
      shape(c, [[-.34 * U, -.4 * U], [.34 * U, -.4 * U], [.42 * U, .4 * U], [-.42 * U, .4 * U]], true, metal, ink, 2.2);
      c.fillStyle = 'rgba(255,255,255,.24)'; c.fillRect(-.3 * U, -.34 * U, .6 * U, .12 * U);
      ell(c, 0, 0, .12 * U, .12 * U, 0, el.color, P.gold, 2); c.restore();
      glow(c, hh[0], hh[1], .46 * U, el.color2, .4 * o.glow);
    } else if (kind === 'axe') {
      var ha = at(.9);
      c.save(); c.translate(ha[0], ha[1]); c.rotate(ang);
      shape(c, [[-.1 * U, -.46 * U], [.46 * U, -.3 * U], [.56 * U, .06 * U], [.4 * U, .4 * U], [-.1 * U, .34 * U], [.04 * U, 0]], true, metal, ink, 2.2);
      shape(c, [[.06 * U, -.3 * U], [.4 * U, -.2 * U], [.46 * U, .04 * U], [.34 * U, .26 * U], [.08 * U, .22 * U]], true, 'rgba(255,255,255,.22)', null);
      ell(c, -.04 * U, 0, .09 * U, .09 * U, 0, el.color, P.gold, 1.5); c.restore();
    } else if (kind === 'scythe') {
      var hs = at(1);
      ribbon(c, [hs, [hs[0] - .7 * U, hs[1] - .4 * U], [hs[0] - 1.4 * U, hs[1] - .1 * U], [hs[0] - 1.7 * U, hs[1] + .5 * U]], .26 * U, 3, metal, ink, 2);
      glow(c, hs[0] - .9 * U, hs[1], .6 * U, el.color2, .3 * o.glow);
    } else if (kind === 'spear') {
      var hp2 = at(1);
      c.save(); c.translate(hp2[0], hp2[1]); c.rotate(ang);
      shape(c, [[-.06 * U, 0], [.26 * U, -.18 * U], [.78 * U, 0], [.26 * U, .18 * U]], true, metal, ink, 2);
      shape(c, [[.06 * U, 0], [.3 * U, -.09 * U], [.62 * U, 0], [.3 * U, .09 * U]], true, 'rgba(255,255,255,.35)', null);
      ell(c, -.08 * U, 0, .09 * U, .09 * U, 0, el.color, P.gold, 1.3); c.restore();
      glow(c, hp2[0], hp2[1], .4 * U, el.color2, .4 * o.glow);
    } else if (kind === 'bow') {
      var mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
      ribbon(c, [A, [mid[0] + nx * .55 * U, mid[1] + ny * .55 * U], B], .16 * U, .16 * U, wood, ink, 2.2);
      c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke();
      ell(c, mid[0] + nx * .5 * U, mid[1] + ny * .5 * U, .12 * U, .16 * U, ang, goldG, ink, 1.5);
      var draw = rig.wrR;
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(draw[0], draw[1]); c.lineTo(B[0], B[1]); c.stroke();
      bone(c, draw, [draw[0] - nx * 1.6 * U, draw[1] - ny * 1.6 * U], .04 * U, .02 * U, 0, metal, null);
      glow(c, mid[0], mid[1], .34 * U, el.color2, .4 * o.glow);
    } else if (kind === 'claw') {
      var cw = rig.wrR;
      for (var q = -1; q <= 1; q++) ribbon(c, [[cw[0] + q * .1 * U, cw[1]], [cw[0] + q * .22 * U + .2 * U, cw[1] - .5 * U], [cw[0] + q * .3 * U + .3 * U, cw[1] - .95 * U]], .1 * U, 2, metal, ink, 1.5);
      ell(c, cw[0], cw[1], .2 * U, .15 * U, 0, P.trimD, ink, 1.6);
    } else if (kind === 'tome') {
      var tb = rig.wrR;
      c.save(); c.translate(tb[0], tb[1] - .2 * U); c.rotate(-.3 + rig.spine);
      shape(c, [[-.4 * U, -.3 * U], [.4 * U, -.3 * U], [.44 * U, .34 * U], [-.44 * U, .34 * U]], true, '#3b2a55', ink, 2);
      shape(c, [[-.34 * U, -.24 * U], [.34 * U, -.24 * U], [.36 * U, .28 * U], [-.36 * U, .28 * U]], true, PAPER, P.inkS, 1.2);
      c.fillStyle = rgba(el.color, .85); c.fillRect(-.04 * U, -.24 * U, .08 * U, .52 * U);
      glow(c, 0, 0, .5 * U, el.color2, .45 * o.glow); c.restore();
    } else if (kind === 'lantern') {
      var lb = rig.wrR;
      ribbon(c, [[lb[0], lb[1]], [lb[0], lb[1] + .3 * U]], 4, 4, P.goldD, null);
      var ly = lb[1] + .55 * U;
      shape(c, [[lb[0] - .24 * U, ly - .25 * U], [lb[0] + .24 * U, ly - .25 * U], [lb[0] + .2 * U, ly + .3 * U], [lb[0] - .2 * U, ly + .3 * U]], true, P.goldD, ink, 2);
      ell(c, lb[0], ly, .15 * U, .21 * U, 0, rg(c, lb[0], ly - .06 * U, 2, .22 * U, [[0, '#fff'], [.5, el.color2], [1, el.color]]), null);
      glow(c, lb[0], ly, .8 * U, el.color2, .55 * o.glow);
    } else {
      var ob = rig.wrR, oy = ob[1] - (rig.pose.grip === 'float' || rig.pose.grip === 'up' ? .7 * U : .3 * U);
      glow(c, ob[0], oy, .9 * U, el.color2, .6 * o.glow);
      ell(c, ob[0], oy, .3 * U, .3 * U, 0, rg(c, ob[0] - .1 * U, oy - .12 * U, 3, .36 * U, [[0, '#fff'], [.35, el.color2], [1, el.color]]), P.gold, 2);
      c.save(); c.strokeStyle = rgba(P.gold, .8); c.lineWidth = 3;
      c.beginPath(); c.ellipse(ob[0], oy, .46 * U, .16 * U, -.5, 0, TAU); c.stroke(); c.restore();
    }
    if (hafted || kind === 'sword' || kind === 'dagger') {
      ribbon(c, [A, [A[0] - .16 * U, A[1] + .55 * U], [A[0] - .02 * U, A[1] + 1.1 * U]], 9, 2, rgba(el.color2, .85), null);
      ell(c, A[0], A[1] + .12 * U, 8, 10, .3, P.gold, ink, 1.2);
    }
  }
  function drawGrips(c, d, rig, o) {
    if (rig.pose.grip !== 'two') return;
    var P = d.pal, U = rig.U;
    [rig.wrL, rig.wrR].forEach(function (p, i) {
      var el = i ? rig.elR : rig.elL;
      var a = Math.atan2(p[1] - el[1], p[0] - el[0]);
      c.save(); c.translate(p[0], p[1]); c.rotate(a);
      for (var k = 0; k < 3; k++) bone(c, [-.06 * U + k * .07 * U, -.09 * U], [-.05 * U + k * .07 * U, .09 * U], .06 * U, .055 * U, 0, P.skinL, o.outline ? P.inkS : null, 1.1);
      c.restore();
    });
  }
  function drawRibbons(c, d, rig, o, front) {
    var P = d.pal, U = rig.U, r = RNG(d.hero.seed + '|rb' + (front ? 1 : 0));
    var anchor = front ? rig.pelvis : rig.chest;
    for (var i = 0; i < (front ? 1 : 2); i++) {
      var s = i % 2 ? 1 : -1, col = i === 0 ? P.trim : P.el.color2;
      var y0 = anchor[1] + (front ? .2 : -.1 + i * .5) * U;
      ribbon(c, [[anchor[0] + s * .4 * U, y0], [anchor[0] + s * 1.5 * U, y0 + .5 * U + r.f(-.2, .2) * U],
        [anchor[0] + s * 2.3 * U, y0 - .1 * U], [anchor[0] + s * 2.9 * U, y0 + .6 * U]],
        (front ? 20 : 26) - i * 5, 3, lg(c, anchor[0], y0, anchor[0] + s * 2.9 * U, y0 + 60,
          [[0, rgba(col, .92)], [.6, rgba(col, .6)], [1, rgba(col, .1)]]), o.outline ? P.inkS : null, 1.3);
    }
  }
  function drawSkeleton(c, rig) {
    var B = [[rig.pelvis, rig.waist], [rig.waist, rig.chest], [rig.chest, rig.neck], [rig.neck, rig.headC],
      [rig.shL, rig.shR], [rig.shL, rig.elL], [rig.elL, rig.wrL], [rig.shR, rig.elR], [rig.elR, rig.wrR],
      [rig.hipL, rig.hipR], [rig.hipL, rig.knL], [rig.knL, rig.anL], [rig.anL, rig.toeL],
      [rig.hipR, rig.knR], [rig.knR, rig.anR], [rig.anR, rig.toeR], [rig.chest, rig.shL], [rig.chest, rig.shR],
      [rig.pelvis, rig.hipL], [rig.pelvis, rig.hipR]];
    c.save(); c.strokeStyle = 'rgba(34,211,238,.85)'; c.lineWidth = 2;
    B.forEach(function (b) { c.beginPath(); c.moveTo(b[0][0], b[0][1]); c.lineTo(b[1][0], b[1][1]); c.stroke(); });
    [rig.pelvis, rig.waist, rig.chest, rig.neck, rig.headC, rig.shL, rig.shR, rig.elL, rig.elR, rig.wrL, rig.wrR,
      rig.hipL, rig.hipR, rig.knL, rig.knR, rig.anL, rig.anR].forEach(function (p) {
        c.beginPath(); c.arc(p[0], p[1], 4.5, 0, TAU); c.fillStyle = '#ff2d95'; c.fill();
        c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.stroke();
      });
    c.restore();
  }

  /* ═════════ сборка иллюстрации ═════════ */
  function drawFigure(c, d, o, det) {
    var rig = d.rig, P = d.pal, U = rig.U;
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.save();
    if (d.pose.mirror) { c.translate(d.cx * 2, 0); c.scale(-1, 1); }
    glow(c, rig.chest[0], rig.chest[1], 2.6 * U, P.el.color, .14 * o.glow);
    if (!P.L.wings) { /* нет крыльев */ } else drawWings(c, d, rig, o);
    /* контактная тень */
    if (!rig.pose.lift) ell(c, (rig.anL[0] + rig.anR[0]) / 2, rig.feet + .1 * U, 1.15 * U, .18 * U, 0, 'rgba(6,3,12,.42)', null);
    else { var fp = [(rig.anL[0] + rig.anR[0]) / 2, rig.feet + .35 * U]; glow(c, fp[0], fp[1], 1.1 * U, P.el.color2, .35 * o.glow); ell(c, fp[0], fp[1], .8 * U, .12 * U, 0, rgba(P.el.color2, .3), null); }
    drawCape(c, d, rig, o);
    drawHairBack(c, d, rig, o);
    drawRibbons(c, d, rig, o, false);
    var farL = rig.far === 'L';
    drawLeg(c, d, rig, farL ? 'L' : 'R', o, true);
    drawArm(c, d, rig, farL ? 'L' : 'R', o, true);
    drawLeg(c, d, rig, farL ? 'R' : 'L', o, false);
    drawSkirt(c, d, rig, o);
    drawTorso(c, d, rig, o);
    drawHead(c, d, rig, o);
    drawHairFront(c, d, rig, o);
    drawHeadwear(c, d, rig, o);
    drawArm(c, d, rig, farL ? 'R' : 'L', o, false);
    drawWeapon(c, d, rig, o);
    if (det) drawGrips(c, d, rig, o);
    drawRibbons(c, d, rig, o, true);
    c.save(); c.globalCompositeOperation = 'lighter';
    glow(c, rig.chest[0] + 1.2 * U, rig.chest[1] - .6 * U, 2 * U, P.el.color2, .1 * o.glow);
    glow(c, rig.headC[0] - .8 * U, rig.headC[1], 1.2 * U, P.el.color2, .07 * o.glow);
    c.restore();
    if (o.guides) drawSkeleton(c, rig);
    if (det) { var rr = RNG(d.hero.seed + '|sp'); for (var i = 0; i < 12; i++) glow(c, rr.f(140, 540), rr.f(200, 800), rr.f(3, 8), '#ffffff', rr.f(.2, .55)); }
    c.restore();
  }

  var artCache = new Map(), thumbCache = new Map();
  function mk(W, H) { var c = document.createElement('canvas'); c.width = W; c.height = H; return c; }
  function build(hero, W, o) {
    var d = design(hero), H = Math.round(W * AH / AW), k = W / AW;
    var bg = mk(W, H), fig = mk(W, H);
    var cb = bg.getContext('2d'), cf = fig.getContext('2d');
    cb.setTransform(k, 0, 0, k, 0, 0); cf.setTransform(k, 0, 0, k, 0, 0);
    var det = W >= 380;
    drawBG(cb, hero, o, det);
    drawFigure(cf, d, o, det);
    return { W: W, H: H, k: k, bg: bg, fig: fig };
  }
  function layers(hero, W, o) {
    var key = hero.id + '|' + W + '|' + (o.glow || 0).toFixed(2) + '|' + (o.outline ? 1 : 0) + '|' + (o.guides ? 1 : 0);
    var hit = artCache.get(key);
    if (hit) return hit;
    var L = build(hero, W, o);
    artCache.set(key, L);
    while (artCache.size > 3) artCache.delete(artCache.keys().next().value);
    return L;
  }
  var psets = new Map();
  function pset(hero, n) {
    var key = hero.id + '|' + n, hit = psets.get(key);
    if (hit) return hit;
    var r = RNG(hero.seed + '|pt'), a = [];
    for (var i = 0; i < n; i++) a.push({ x: r.f(0, AW), y: r.f(0, AH), s: r.f(.4, 1.5), ph: r.f(0, TAU), sz: r.f(3, 9), c: r.next(), rot: r.f(0, TAU) });
    while (psets.size > 40) psets.delete(psets.keys().next().value);
    psets.set(key, a); return a;
  }
  function overlay(c, hero, o, t) {
    var el = EL[hero.el], kind = el.particle;
    var set = pset(hero, clamp(Math.round(o.particles || 0), 0, 140));
    for (var i = 0; i < set.length; i++) {
      var p = set[i], x = p.x, y = p.y, a = .5, rot = p.rot;
      if (kind === 'ember') { y = (p.y - t * 26 * p.s) % AH; if (y < 0) y += AH; x = p.x + Math.sin(t * 1.1 + p.ph) * 16; a = .35 + .3 * Math.abs(Math.sin(t * 1.4 + p.ph)); }
      else if (kind === 'snow') { y = (p.y + t * 20 * p.s) % AH; x = p.x + Math.sin(t * .7 + p.ph) * 22; a = .6; }
      else if (kind === 'spark') { y = (p.y - t * 44 * p.s) % AH; if (y < 0) y += AH; a = .3 + .22 * Math.sin(t * 2 + p.ph); }
      else if (kind === 'spore') { y = p.y + Math.sin(t * .5 + p.ph) * 26; x = p.x + Math.cos(t * .35 + p.ph) * 30; a = .45; }
      else if (kind === 'mote') { x = 330 + Math.cos(t * .4 * p.s + p.ph) * (90 + p.x * .45); y = 420 + Math.sin(t * .4 * p.s + p.ph) * (120 + p.y * .2); a = .55; }
      else if (kind === 'shard') { x = (p.x + t * 16 * p.s) % AW; y = (p.y + t * 9 * p.s) % AH; a = .5; rot = p.rot + t * .6; }
      else { x = (p.x + t * 34 * p.s) % AW; y = p.y + Math.sin(t * .9 + p.ph) * 12; a = .35; }
      var col = p.c < .5 ? el.color2 : mix(el.color, '#ffffff', .35);
      c.save(); c.globalAlpha = clamp(a * (.45 + .55 * o.glow), 0, 1); c.translate(x, y); c.rotate(rot); c.fillStyle = col;
      if (kind === 'shard') { c.beginPath(); c.moveTo(0, -p.sz); c.lineTo(p.sz * .6, 0); c.lineTo(0, p.sz); c.lineTo(-p.sz * .6, 0); c.closePath(); c.fill(); }
      else if (kind === 'snow' || kind === 'mote') { c.beginPath(); c.arc(0, 0, p.sz * .45, 0, TAU); c.fill(); }
      else { c.beginPath(); c.ellipse(0, 0, p.sz, p.sz * .55, 0, 0, TAU); c.fill(); }
      c.restore();
    }
    if (o.glow > 0) {
      var nn = 5 + hero.rarity * 2;
      for (var q = 0; q < nn; q++) { var ang = t * .35 + q * TAU / nn; glow(c, 330 + Math.cos(ang) * 172, 292 + Math.sin(ang) * 172, 14, el.color2, .5 * o.glow); }
      c.save(); c.globalCompositeOperation = 'lighter';
      var sw = ((t * .06) % 1) * (AW + 400) - 200;
      c.fillStyle = lg(c, sw - 120, 0, sw + 120, AH, [[0, rgba('#ffffff', 0)], [.5, rgba(el.color2, .05 * o.glow)], [1, rgba('#ffffff', 0)]]);
      c.fillRect(0, 0, AW, AH); c.restore();
    }
    c.fillStyle = rg(c, 330, 440, 270, 640, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(6,3,12,.52)']]);
    c.fillRect(0, 0, AW, AH);
    if (o.guides) {
      c.strokeStyle = 'rgba(34,211,238,.22)'; c.lineWidth = 1.5;
      [AW / 3, AW * 2 / 3].forEach(function (x) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, AH); c.stroke(); });
      [AH / 3, AH * 2 / 3].forEach(function (y) { c.beginPath(); c.moveTo(0, y); c.lineTo(AW, y); c.stroke(); });
    }
  }
  function portrait(canvas, hero, o, t) {
    var W = Math.max(220, Math.round((o.grid || 96) * 7 * ((o.scale || 4) / 4))), H = Math.round(W * AH / AW);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    canvas.style.imageRendering = 'auto';
    var L = layers(hero, W, o), c = canvas.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); c.imageSmoothingEnabled = true;
    c.drawImage(L.bg, 0, 0);
    var bob = Math.sin(t * .8) * 3 * L.k, br = 1 + Math.sin(t * .8) * .003;
    c.save(); c.translate(W / 2, H * .62); c.scale(br, br); c.translate(-W / 2, -H * .62);
    c.drawImage(L.fig, 0, bob); c.restore();
    c.setTransform(L.k, 0, 0, L.k, 0, 0); overlay(c, hero, o, t);
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
  function staticArt(hero, W, o) {
    var L = build(hero, W, o), out = mk(L.W, L.H), c = out.getContext('2d');
    c.drawImage(L.bg, 0, 0); c.drawImage(L.fig, 0, 0);
    c.setTransform(L.k, 0, 0, L.k, 0, 0);
    c.fillStyle = rg(c, 330, 440, 270, 640, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(6,3,12,.48)']]);
    c.fillRect(0, 0, AW, AH); c.setTransform(1, 0, 0, 1, 0, 0);
    return out;
  }
  function thumb(canvas, hero) {
    var W = 180, H = Math.round(W * AH / AW), src = thumbCache.get(hero.id);
    if (!src) {
      src = staticArt(hero, W, { glow: .6, outline: true, particles: 0, guides: false });
      thumbCache.set(hero.id, src);
      while (thumbCache.size > 30) thumbCache.delete(thumbCache.keys().next().value);
    }
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    canvas.style.imageRendering = 'auto';
    var c = canvas.getContext('2d'); c.clearRect(0, 0, W, H); c.imageSmoothingEnabled = true; c.drawImage(src, 0, 0);
  }

  /* ═════════ пиксельная фигурка из того же рига ═════════ */
  function pxr(ctx, k) {
    function s(v) { return Math.round(v); }
    return {
      r: function (x, y, w, h, col) {
        if (!col) return;
        var X = s(x), Y = s(y), W = Math.max(1, s(x + w) - X), H = Math.max(1, s(y + h) - Y);
        ctx.fillStyle = col; ctx.fillRect(X * k, Y * k, W * k, H * k);
      },
      d: function (x, y, col) { this.r(x, y, 1, 1, col); },
      line: function (a, b, col, th) {
        th = th || 1;
        var dx = b[0] - a[0], dy = b[1] - a[1], n = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy))));
        for (var i = 0; i <= n; i++) { var t = i / n; this.r(a[0] + dx * t - (th - 1) / 2, a[1] + dy * t - (th - 1) / 2, th, th, col); }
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
  function animPose(d, act, t) {
    var p = d.pose, A = {};
    if (act === 'idle') { A.dy = Math.sin(t * 2) * .035; A.head = Math.sin(t * 1.3) * 1.5; A.spine = Math.sin(t * 2) * .6; }
    else if (act === 'walk') {
      var w = t * 5, s1 = Math.sin(w), s2 = Math.sin(w + Math.PI);
      A.dy = Math.abs(Math.sin(w)) * -.06; A.spine = 2;
      A.footL = [p.footL[0] + s1 * .55, p.footL[1] - Math.max(0, s1) * .5];
      A.footR = [p.footR[0] + s2 * .55, p.footR[1] - Math.max(0, s2) * .5];
      A.handL = [p.handL[0] + s2 * .45, p.handL[1] - Math.abs(s2) * .15];
      A.handR = [p.handR[0] + s1 * .45, p.handR[1] - Math.abs(s1) * .15];
    } else if (act === 'attack') {
      var q = (t * 1.05) % 1;
      if (q < .34) { var k = q / .34; A.handR = [lerp(p.handR[0], .5, k), lerp(p.handR[1], -3.5, k)]; A.spine = -4 * k; }
      else if (q < .52) { var k2 = (q - .34) / .18; A.handR = [lerp(.5, 2.3, k2), lerp(-3.5, -.6, k2)]; A.spine = lerp(-4, 9, k2); }
      else { var k3 = (q - .52) / .48; A.handR = [lerp(2.3, p.handR[0], k3), lerp(-.6, p.handR[1], k3)]; A.spine = lerp(9, 0, k3); }
      A.dx = Math.sin(q * Math.PI) * .12;
    } else {
      var c2 = (t * .8) % 1;
      A.handR = [p.handR[0] * .5 + .55, -3.9 - Math.sin(t * 2) * .1];
      A.handL = [-1.6, -1.9 + Math.sin(t * 1.6) * .12];
      A.dy = -.12 + Math.sin(t * 2.2) * .05; A.head = -3;
    }
    return A;
  }
  function sprite(canvas, hero, o, t) {
    var S = clamp(o.spriteScale || 6, 2, 10) | 0, W = 40 * S;
    if (canvas.width !== W || canvas.height !== W) { canvas.width = W; canvas.height = W; }
    canvas.style.imageRendering = 'pixelated';
    var c = canvas.getContext('2d'); c.imageSmoothingEnabled = false; c.clearRect(0, 0, W, W);
    var P = pxr(c, S), d = design(hero), pal = d.pal, L = hero.look, el = pal.el;
    var act = o.action || 'idle';
    var rig = makeRig(d, d.chibi, animPose(d, act, t));
    var mir = d.pose.mirror ? -1 : 1;
    var kx = 1, top = rig.top, feet = rig.feet;
    var kk = 30 / Math.max(1, feet - top);
    function M(p) { return [20 + mir * (p[0] - d.cx) * kk * kx, 35 - (feet - p[1]) * kk]; }
    var ink = o.outline ? '#160d22' : null;
    var skin = pal.skin, skinD = pal.skinD, hair = pal.hair, hairD = pal.hairD, hairL = pal.hairL;
    var base = pal.base, baseL = pal.baseL, baseD = pal.baseD, trim = pal.trim;
    var pants = (L.armor === 'robe' || L.armor === 'light') ? '#efeaf6' : shade(base, -.42);
    function limbP(a, b, w, col) { var A = M(a), B = M(b); if (ink) P.line(A, B, ink, w + 2); P.line(A, B, col, w); }
    var pel = M(rig.pelvis), ch = M(rig.chest), hd = M(rig.headC);
    P.ell(20, 37, 8, 2, 'rgba(6,3,12,.4)');
    /* плащ */
    if (L.cape) {
      var mid = [(M(rig.shL)[0] + M(rig.shR)[0]) / 2, (M(rig.shL)[1] + M(rig.shR)[1]) / 2];
      var cl = [0, 6, 9, 11, 11][L.cape], cc = L.cape === 4 ? trim : shade(base, -.12), sw = Math.sin(t * 2.2);
      for (var y = 0; y < cl; y++) { var w = 5 + y * .32; P.r(mid[0] - w + sw * (y / cl), mid[1] + y, w * 2, 1, y % 4 === 3 ? shade(cc, -.18) : cc); }
    }
    if (L.wings) [-1, 1].forEach(function (s) { for (var i = 0; i < 3; i++) P.line([ch[0] + s * 4, ch[1]], [ch[0] + s * (8 + i * 2), ch[1] - 3 + i * 3], rgba(el.color2, .75), 1); });
    /* волосы сзади */
    var st = d.hairStyle;
    if (st !== 'bald' && st !== 'mohawk') {
      var long = (st === 'long' || st === 'braid' || st === 'ponytail' || st === 'wild' || st === 'tendrils');
      P.r(hd[0] - 5, hd[1] - 3, 10, long ? 13 : 8, hairD);
      if (st === 'ponytail') P.r(hd[0] + mir * 4, hd[1] - 1, 3, 8, hairD);
    }
    var farL = rig.far === 'L';
    function legP(side, dark) {
      var hip = side === 'L' ? rig.hipL : rig.hipR, kn = side === 'L' ? rig.knL : rig.knR, an = side === 'L' ? rig.anL : rig.anR, toe = side === 'L' ? rig.toeL : rig.toeR;
      var col = dark ? shade(pants, -.18) : pants;
      limbP(hip, kn, 3, col); limbP(kn, an, 2, col); limbP(an, toe, 2, dark ? shade(base, -.5) : shade(base, -.38));
    }
    function armP(side, dark) {
      var sh = side === 'L' ? rig.shL : rig.shR, el2 = side === 'L' ? rig.elL : rig.elR, wr = side === 'L' ? rig.wrL : rig.wrR;
      var col = L.armor === 'light' ? (dark ? skinD : skin) : (dark ? baseD : baseL);
      limbP(sh, el2, 2, col); limbP(el2, wr, 2, L.armor === 'robe' ? (dark ? baseD : base) : (dark ? skinD : skin));
      var H2 = M(wr); P.r(H2[0] - 1, H2[1] - 1, 2, 2, dark ? skinD : skin);
    }
    legP(farL ? 'L' : 'R', true); armP(farL ? 'L' : 'R', true);
    legP(farL ? 'R' : 'L', false);
    /* корпус */
    limbP(rig.chest, rig.pelvis, 7, base);
    limbP(rig.shL, rig.shR, 4, baseL);
    P.r(ch[0] - 3, ch[1], 6, 1, trim);
    P.r(pel[0] - 4, pel[1] - 2, 8, 2, shade(base, -.42));
    P.r(pel[0] - 1, pel[1] - 2, 2, 2, trim);
    P.r(ch[0] - 1, ch[1] + 1, 2, 2, el.color); P.d(ch[0], ch[1] + 1, el.color2);
    if (L.armor === 'heavy') { var sL = M(rig.shL), sR = M(rig.shR); P.r(sL[0] - 2, sL[1] - 2, 4, 3, baseL); P.r(sR[0] - 2, sR[1] - 2, 4, 3, baseL); }
    if (L.armor === 'robe') { P.r(pel[0] - 5, pel[1], 10, 4, base); P.r(pel[0] - 5, pel[1] + 3, 10, 1, trim); }
    /* шея и голова */
    limbP(rig.neck, rig.chest, 2, skinD);
    var hw = 5, hh = 5;
    if (ink) P.r(hd[0] - hw - 1, hd[1] - hh - 1, hw * 2 + 2, hh * 2 + 2, ink);
    P.r(hd[0] - hw, hd[1] - hh, hw * 2, hh * 2, skin);
    P.r(hd[0] + hw - 3, hd[1] - hh + 2, 3, hh * 2 - 3, skinD);
    var blink = (t % 3.6) < .13;
    if (blink) { P.r(hd[0] - 3, hd[1] + 1, 2, 1, shade(skin, -.5)); P.r(hd[0] + 1, hd[1] + 1, 2, 1, shade(skin, -.5)); }
    else {
      [-3, 1].forEach(function (dx) {
        P.r(hd[0] + dx, hd[1], 2, 3, '#fdfaff');
        P.r(hd[0] + dx, hd[1] + 1, 2, 2, L.glowEyes ? el.color2 : pal.eye);
        P.d(hd[0] + dx, hd[1], '#ffffff');
        P.r(hd[0] + dx, hd[1] - 1, 2, 1, 'rgba(26,12,34,.9)');
      });
    }
    P.r(hd[0] - 1, hd[1] + 3, 2, 1, 'rgba(150,50,70,.85)');
    if (d.face.blush) { P.d(hd[0] - 4, hd[1] + 2, 'rgba(255,120,140,.6)'); P.d(hd[0] + 3, hd[1] + 2, 'rgba(255,120,140,.6)'); }
    if (st !== 'bald') {
      P.r(hd[0] - hw - 1, hd[1] - hh - 1, hw * 2 + 2, 3, hair);
      P.r(hd[0] - hw - 1, hd[1] - hh - 1, hw * 2 + 2, 1, hairL);
      P.r(hd[0] - hw - 1, hd[1] - hh + 2, 2, 3, hair); P.r(hd[0] + hw - 1, hd[1] - hh + 2, 2, 3, hair);
      if (st === 'mohawk') P.r(hd[0] - 1, hd[1] - hh - 3, 3, 3, hair);
      if (st === 'bun') P.ell(hd[0] + mir * 5, hd[1] - hh, 2.5, 2.5, hair);
      if (st === 'wild') { P.d(hd[0] - hw - 2, hd[1] - hh, hair); P.d(hd[0] + hw + 1, hd[1] - hh, hair); }
    }
    if (L.helm === 'circlet') { P.r(hd[0] - hw, hd[1] - hh + 2, hw * 2, 1, GOLD); P.d(hd[0], hd[1] - hh + 2, el.color); }
    else if (L.helm === 'crown') { P.r(hd[0] - 4, hd[1] - hh - 2, 8, 2, GOLD); P.d(hd[0] - 3, hd[1] - hh - 3, GOLD); P.d(hd[0] + 2, hd[1] - hh - 3, GOLD); }
    else if (L.helm === 'hood') { P.r(hd[0] - hw - 1, hd[1] - hh - 2, hw * 2 + 2, 3, base); P.r(hd[0] - hw - 1, hd[1] - hh, 2, 6, base); P.r(hd[0] + hw - 1, hd[1] - hh, 2, 6, base); }
    else if (L.helm === 'visor') { P.r(hd[0] - hw, hd[1] - hh + 2, hw * 2, 2, shade(trim, -.3)); P.r(hd[0] - hw + 1, hd[1] - hh + 3, hw * 2 - 2, 1, rgba(el.color2, .9)); }
    if (L.halo) { P.r(hd[0] - 4, hd[1] - hh - 4, 8, 1, '#ffd85e'); P.d(hd[0] - 5, hd[1] - hh - 3, '#ffd85e'); P.d(hd[0] + 4, hd[1] - hh - 3, '#ffd85e'); }
    armP(farL ? 'R' : 'L', false);
    /* оружие */
    var ax = weaponAxis(d, rig), A2 = M(ax[0]), B2 = M(ax[1]);
    var kind = L.weapon;
    var hafted = (kind === 'staff' || kind === 'spear' || kind === 'scythe' || kind === 'axe' || kind === 'hammer');
    if (ink) P.line(A2, B2, ink, 3);
    P.line(A2, B2, hafted ? '#7a5433' : '#c8d2e2', 2);
    P.line(A2, B2, hafted ? '#96683c' : '#eef3fa', 1);
    if (kind === 'staff' || kind === 'orb') { P.ell(B2[0], B2[1], 2.5, 2.5, el.color); P.d(B2[0] - 1, B2[1] - 1, '#fff'); P.r(B2[0] - 3, B2[1] - 3, 6, 1, GOLD); }
    else if (kind === 'hammer' || kind === 'axe') { P.r(B2[0] - 3, B2[1] - 3, 6, 5, '#98a3b4'); P.r(B2[0] - 2, B2[1] - 2, 4, 2, '#e9eff8'); P.d(B2[0], B2[1], el.color); }
    else if (kind === 'bow') { P.line([A2[0], A2[1]], [B2[0], B2[1]], 'rgba(255,255,255,.6)', 1); P.d((A2[0] + B2[0]) / 2 + 2, (A2[1] + B2[1]) / 2, GOLD); }
    else { P.d(B2[0], B2[1], '#ffffff'); var gx = lerp(A2[0], B2[0], .3), gy = lerp(A2[1], B2[1], .3); P.r(gx - 2, gy - 1, 5, 2, GOLD); P.d(gx, gy, el.color); }
    /* эффекты */
    if (act === 'attack') {
      var q2 = (t * 1.05) % 1;
      if (q2 > .34 && q2 < .62) {
        var sl = 1 - Math.abs(q2 - .48) / .14;
        for (var s3 = 0; s3 < 10; s3++) { var a3 = -2.4 + 3 * (s3 / 9); P.r(20 + Math.cos(a3) * 13, 22 + Math.sin(a3) * 13, 2, 2, rgba(el.color2, .6 * clamp(sl, 0, 1))); }
      }
    }
    if (act === 'cast') {
      var cq = (t * .8) % 1, rr = 1.5 + cq * 3.5, oy = hd[1] - 9;
      P.ell(20, oy, rr + 2, rr + 2, rgba(el.color, .22)); P.ell(20, oy, rr, rr, el.color);
      P.ell(19, oy - 1, Math.max(1, rr - 2), Math.max(1, rr - 2), mix(el.color, '#ffffff', .6));
      for (var q3 = 0; q3 < 3; q3++) { var a4 = t * 2 + q3 * 2.09; P.d(20 + Math.cos(a4) * (rr + 4), oy + Math.sin(a4) * (rr + 3), el.color2); }
    }
    var set = pset(hero, Math.min(16, Math.round((o.particles || 0) * .22)));
    for (var i2 = 0; i2 < set.length; i2++) {
      var pp = set[i2], yy = (pp.y - t * 22 * pp.s) % AH; if (yy < 0) yy += AH;
      P.d(pp.x / AW * 40, yy / AH * 40, rgba(pp.c < .5 ? el.color2 : el.color, .55));
    }
    if (hero.rarity >= 4 && o.glow > 0) for (var i3 = 0; i3 < 5; i3++) { var a6 = t * .8 + i3 * 1.256; P.d(20 + Math.cos(a6) * 14, 22 + Math.sin(a6) * 11, rgba(el.color2, .55 * o.glow)); }
    if (o.guides) {
      [[rig.pelvis, rig.chest], [rig.chest, rig.headC], [rig.shL, rig.elL], [rig.elL, rig.wrL], [rig.shR, rig.elR], [rig.elR, rig.wrR],
        [rig.hipL, rig.knL], [rig.knL, rig.anL], [rig.hipR, rig.knR], [rig.knR, rig.anR]].forEach(function (b) { P.line(M(b[0]), M(b[1]), 'rgba(34,211,238,.75)', 1); });
    }
    if (o.crt) { c.fillStyle = 'rgba(0,0,0,.14)'; for (var sy = 0; sy < W; sy += S) c.fillRect(0, sy, W, Math.max(1, Math.floor(S / 2))); }
  }

  /* ═════════ радар и экспорт ═════════ */
  function radar(canvas, hero) {
    var W = 260, H = 230;
    canvas.width = W; canvas.height = H; canvas.style.imageRendering = 'auto';
    var c = canvas.getContext('2d'); c.clearRect(0, 0, W, H);
    var cx = W / 2, cy = 108, R = 74, n = D.statMeta.length, i, rar = D.rarities[hero.rarity];
    c.lineWidth = 1;
    for (var ring = 1; ring <= 3; ring++) {
      c.beginPath();
      for (i = 0; i < n; i++) { var a = -Math.PI / 2 + i * TAU / n, rr = R * ring / 3, x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr; i ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.closePath(); c.strokeStyle = 'rgba(166,149,201,.18)'; c.stroke();
    }
    for (i = 0; i < n; i++) { var a2 = -Math.PI / 2 + i * TAU / n; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a2) * R, cy + Math.sin(a2) * R); c.strokeStyle = 'rgba(166,149,201,.14)'; c.stroke(); }
    c.beginPath();
    for (i = 0; i < n; i++) { var m = D.statMeta[i], v = clamp(hero.stats[m.k] / m.max, .05, 1), a3 = -Math.PI / 2 + i * TAU / n; var x2 = cx + Math.cos(a3) * R * v, y2 = cy + Math.sin(a3) * R * v; i ? c.lineTo(x2, y2) : c.moveTo(x2, y2); }
    c.closePath(); c.fillStyle = rgba(rar.color, .24); c.fill(); c.strokeStyle = rar.color; c.lineWidth = 2; c.stroke();
    c.font = '600 11px ui-monospace, monospace'; c.textAlign = 'center';
    for (i = 0; i < n; i++) {
      var m2 = D.statMeta[i], v2 = clamp(hero.stats[m2.k] / m2.max, .05, 1), a4 = -Math.PI / 2 + i * TAU / n;
      c.beginPath(); c.arc(cx + Math.cos(a4) * R * v2, cy + Math.sin(a4) * R * v2, 3.4, 0, TAU); c.fillStyle = m2.color; c.fill();
      var lx = cx + Math.cos(a4) * (R + 24), ly = cy + Math.sin(a4) * (R + 22);
      c.fillStyle = m2.color; c.fillText(m2.label, lx, ly);
      c.fillStyle = '#a695c9'; c.fillText(String(hero.stats[m2.k]) + (m2.k === 'crit' ? '%' : ''), lx, ly + 13);
    }
  }
  function fitText(c, text, max, size) {
    var s = size;
    do { c.font = '700 ' + s + 'px ui-monospace, monospace'; if (c.measureText(text).width <= max) break; s -= 2; } while (s > 12);
    return s;
  }
  function card(hero) {
    var W = 880, H = 1500, cv = mk(W, H), c = cv.getContext('2d');
    var rar = D.rarities[hero.rarity], cls = CLS[hero.cls], el = EL[hero.el], bio = BIO[hero.biome];
    c.fillStyle = lg(c, 0, 0, W, H, [[0, '#170c2a'], [.5, '#241040'], [1, '#0c0618']]); c.fillRect(0, 0, W, H);
    c.strokeStyle = rar.color; c.lineWidth = 6; c.strokeRect(12, 12, W - 24, H - 24);
    var art = staticArt(hero, 800, { glow: .85, outline: true, particles: 0, guides: false });
    var ah = Math.round(800 * AH / AW);
    c.imageSmoothingEnabled = true; c.drawImage(art, 40, 40, 800, ah);
    var sc = mk(240, 240);
    sprite(sc, hero, { spriteScale: 6, action: 'idle', particles: 18, glow: .85, outline: true, crt: false }, .35);
    var py = 40 + ah - 250;
    c.fillStyle = 'rgba(8,5,15,.8)'; c.fillRect(W - 290, py, 250, 250);
    c.strokeStyle = rar.color; c.lineWidth = 2; c.strokeRect(W - 290, py, 250, 250);
    c.drawImage(sc, W - 285, py + 5, 240, 240);
    var ty = 40 + ah + 54;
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
    c.fillText('PIXEL FORGE · поза ' + design(hero).pose.id + ' · геном ' + hero.genome.slice(0, 52), 44, H - 34);
    return cv;
  }

  PF.PIXEL = {
    portrait: portrait, sprite: sprite, thumb: thumb, radar: radar, card: card,
    invalidate: function (id) {
      artCache.forEach(function (v, k) { if (k.indexOf(id + '|') === 0) artCache.delete(k); });
      thumbCache.delete(id); designs.delete(id);
      psets.forEach(function (v, k) { if (k.indexOf(id + '|') === 0) psets.delete(k); });
    }
  };
})(window);
