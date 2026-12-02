/* Детерминированный ГПСЧ + цветовая математика. Ничего внешнего. */
(function (g) {
  'use strict';
  function xmur3(str) {
    var h = 1779033703 ^ str.length;
    for (var i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      h ^= h >>> 16;
      return h >>> 0;
    };
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function RNG(seed) {
    var s = String(seed), next = mulberry32(xmur3(s)());
    var api = {
      seed: s,
      next: next,
      f: function (a, b) { return b === undefined ? next() * a : a + next() * (b - a); },
      i: function (a, b) { return Math.floor(a + next() * (b - a + 1)); },
      pick: function (arr) { return arr[Math.floor(next() * arr.length)]; },
      chance: function (p) { return next() < p; },
      sign: function () { return next() < 0.5 ? -1 : 1; },
      shuffle: function (arr) {
        var a = arr.slice();
        for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(next() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
        return a;
      },
      some: function (arr, n) { return api.shuffle(arr).slice(0, Math.min(n, arr.length)); },
      fork: function (tag) { return RNG(s + '::' + tag); }
    };
    return api;
  }
  function randomSeed() {
    var a, b;
    if (g.crypto && g.crypto.getRandomValues) {
      var buf = new Uint32Array(2); g.crypto.getRandomValues(buf); a = buf[0]; b = buf[1];
    } else { a = Math.floor(Math.random() * 4294967296); b = Math.floor(Math.random() * 4294967296); }
    return (a.toString(36) + b.toString(36)).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || 'SEED000001';
  }
  function hashStr(s) { return xmur3(String(s))().toString(36).toUpperCase(); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function hexToRgb(hex) {
    var h = String(hex).replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (isNaN(n)) return { r: 255, g: 255, b: 255 };
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  function toHex(n) { n = Math.round(clamp(n, 0, 255)); return (n < 16 ? '0' : '') + n.toString(16); }
  function mixHex(a, b, t) {
    var A = hexToRgb(a), B = hexToRgb(b); t = clamp(t, 0, 1);
    return '#' + toHex(lerp(A.r, B.r, t)) + toHex(lerp(A.g, B.g, t)) + toHex(lerp(A.b, B.b, t));
  }
  function shade(hex, amt) { return amt >= 0 ? mixHex(hex, '#ffffff', amt) : mixHex(hex, '#000000', -amt); }
  function rgba(hex, a) { var c = hexToRgb(hex); return 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + clamp(a, 0, 1).toFixed(3) + ')'; }

  g.PF = g.PF || {};
  g.PF.RNG = RNG; g.PF.randomSeed = randomSeed; g.PF.hashStr = hashStr;
  g.PF.clamp = clamp; g.PF.lerp = lerp; g.PF.mixHex = mixHex; g.PF.shade = shade;
  g.PF.rgba = rgba; g.PF.hexToRgb = hexToRgb;
})(window);
