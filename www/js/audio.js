/* Мягкий чиптюн-звук: короткие ноты с плавной атакой, без резких ударов. */
(function (g) {
  'use strict';
  var ctx = null, master = null, on = true, vol = .5, ambNodes = null;

  function ensure() {
    if (ctx) return ctx;
    var AC = g.AudioContext || g.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = on ? vol * .45 : 0;
      master.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }
  function resume() { var c = ensure(); if (c && c.state === 'suspended') { try { c.resume(); } catch (e) {} } }
  function tone(freq, dur, type, gain, delay, slide) {
    var c = ensure(); if (!c || !on) return;
    var t0 = c.currentTime + (delay || 0);
    var o = c.createOscillator(), gn = c.createGain();
    o.type = type || 'triangle';
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t0 + dur);
    gn.gain.setValueAtTime(0.0001, t0);
    gn.gain.linearRampToValueAtTime(gain, t0 + Math.min(.035, dur * .35));
    gn.gain.exponentialRampToValueAtTime(.0008, t0 + dur);
    o.connect(gn); gn.connect(master);
    o.start(t0); o.stop(t0 + dur + .06);
  }
  var API = {
    resume: resume,
    click: function () { tone(494, .07, 'triangle', .035); },
    forge: function () { tone(164, .5, 'sine', .05, 0, 720); tone(330, .42, 'triangle', .028, .03, 900); },
    reveal: function (rarity) {
      var scale = [261.6, 329.6, 392, 523.3, 659.3, 784, 987.8];
      var n = Math.min(scale.length, 3 + rarity);
      for (var i = 0; i < n; i++) {
        tone(scale[i], .42 + i * .05, 'triangle', .045, i * .075);
        tone(scale[i] / 2, .5, 'sine', .022, i * .075);
      }
      if (rarity >= 4) tone(1318.5, .7, 'sine', .022, n * .075 + .05);
    },
    save: function () { tone(523.3, .12, 'triangle', .04); tone(784, .16, 'triangle', .035, .08); },
    remove: function () { tone(392, .13, 'sine', .038); tone(261.6, .2, 'sine', .032, .08); },
    soft: function () { tone(349.2, .12, 'sine', .03); },
    warn: function () { tone(220, .18, 'sine', .035); },
    setOn: function (v) {
      on = !!v;
      var c = ensure();
      if (c && master) {
        try {
          master.gain.cancelScheduledValues(c.currentTime);
          master.gain.linearRampToValueAtTime(on ? vol * .45 : 0, c.currentTime + .14);
        } catch (e) { master.gain.value = on ? vol * .45 : 0; }
      }
      if (on) resume();
    },
    setVol: function (v) {
      vol = Math.max(0, Math.min(1, v));
      var c = ensure();
      if (c && master && on) { try { master.gain.linearRampToValueAtTime(vol * .45, c.currentTime + .1); } catch (e) {} }
    },
    ambience: function (v) {
      var c = ensure();
      if (!v) {
        if (ambNodes) {
          try { ambNodes.g.gain.linearRampToValueAtTime(0, c.currentTime + .4); ambNodes.o1.stop(c.currentTime + .5); ambNodes.o2.stop(c.currentTime + .5); } catch (e) {}
          ambNodes = null;
        }
        return;
      }
      if (!c || ambNodes) return;
      try {
        var o1 = c.createOscillator(), o2 = c.createOscillator(), gn = c.createGain();
        o1.type = 'sine'; o2.type = 'sine';
        o1.frequency.value = 110; o2.frequency.value = 110.6;
        gn.gain.value = 0;
        o1.connect(gn); o2.connect(gn); gn.connect(master);
        o1.start(); o2.start();
        gn.gain.linearRampToValueAtTime(.05, c.currentTime + 1.4);
        ambNodes = { o1: o1, o2: o2, g: gn };
      } catch (e) { ambNodes = null; }
    },
    isOn: function () { return on; }
  };
  g.PF = g.PF || {};
  g.PF.SFX = API;
})(window);
