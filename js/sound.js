/* Stein Sim Floor — synthesized sound effects (Web Audio, no audio files). */
(function (SF) {
  'use strict';

  var enabled = SF.params.get('sound') !== '0';
  var volume = Math.max(0, Math.min(1, SF.num('volume', 0.8)));
  var ctx = null, master = null, noiseBuf = null;

  function ac() {
    if (!enabled) return null;
    if (!ctx) {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) { enabled = false; return null; }
      ctx = new C();
      master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  // A normal browser blocks audio until a click; OBS does not. Unlock on any input just in case.
  ['pointerdown', 'keydown'].forEach(function (ev) { window.addEventListener(ev, function () { ac(); }, { passive: true }); });

  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }

  function tone(freq, at, dur, type, peak, opt) {
    var c = ac(); if (!c) return;
    opt = opt || {};
    var t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (opt.to) o.frequency.exponentialRampToValueAtTime(opt.to, t + dur);
    if (opt.vib) { var l = c.createOscillator(), lg = c.createGain(); l.frequency.value = opt.vib; lg.gain.value = freq * 0.03; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.1); }
    var out = g;
    if (opt.lp) { var f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opt.lp; g.connect(f); out = f; }
    env(g, t, opt.a || 0.01, peak || 0.3, dur);
    o.connect(g); out.connect(master); o.start(t); o.stop(t + dur + 0.2);
  }

  function noise(at, dur, peak, type, freq, q, attack) {
    var c = ac(); if (!c) return;
    attack = attack || 0.005;
    var t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = type || 'lowpass'; f.frequency.value = freq || 1000; f.Q.value = q || 0.7;
    env(g, t, attack, peak || 0.3, dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + attack + 0.2);
  }

  // A ball "whoosh": noise through a filter that sweeps upward, swelling then fading.
  function whoosh(at, dur) {
    var c = ac(); if (!c) return;
    var t = c.currentTime + at, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = noiseBuf; src.loop = true; f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(350, t); f.frequency.exponentialRampToValueAtTime(3200, t + dur * 0.7); f.frequency.exponentialRampToValueAtTime(1500, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + dur * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master); src.start(t, Math.random()); src.stop(t + dur + 0.1);
  }
  // A synthesized raptor cry: a high, raspy downward glide with fast warble.
  function screech(at) {
    if (clips.screech) { setTimeout(function () { playClip('screech'); }, (at || 0) * 1000); return; }   // your recording, if there is one
    var c = ac(); if (!c) return;
    var t = c.currentTime + at, dur = 1.0;
    [1, 1.5].forEach(function (mult, j) {
      var o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = j ? 'square' : 'sawtooth';
      o.frequency.setValueAtTime(2900 * mult, t); o.frequency.exponentialRampToValueAtTime(3300 * mult, t + 0.12); o.frequency.exponentialRampToValueAtTime(1500 * mult, t + dur);
      lfo.frequency.value = 38; lg.gain.value = 140 * mult; lfo.connect(lg); lg.connect(o.frequency);
      f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 2.5;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(j ? 0.05 : 0.14, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f); f.connect(g); g.connect(master); o.start(t); lfo.start(t); o.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1);
    });
    noise(at, 0.5, 0.06, 'highpass', 4000, 0.7, 0.03);
  }

  var N = { C4: 261.6, E4: 329.6, G4: 392, A4: 440, B4: 493.9, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784, A5: 880, C6: 1046.5, E6: 1318.5, G6: 1568 };

  function pop(at) { noise(at, 0.25, 0.5, 'highpass', 900); noise(at, 0.5, 0.25, 'lowpass', 300); for (var i = 0; i < 6; i++) noise(at + 0.15 + Math.random() * 0.6, 0.04, 0.12, 'highpass', 3000); }
  function crowd(at, dur, peak) { noise(at, dur, peak, 'bandpass', 900, 0.6, 0.8); noise(at, dur, peak * 0.6, 'bandpass', 1800, 0.8, 1.0); }
  function fanfare(at, big) {
    var seq = [N.C5, N.E5, N.G5, N.C6];
    seq.forEach(function (f, i) { tone(f, at + i * 0.13, 0.25, 'triangle', 0.25); tone(f / 2, at + i * 0.13, 0.25, 'square', 0.05, { lp: 1800 }); });
    var t = at + seq.length * 0.13;
    [N.C5, N.E5, N.G5, N.C6].forEach(function (f) { tone(f, t, big ? 2.2 : 1.4, 'triangle', 0.18, { a: 0.03, vib: 5 }); tone(f / 2, t, big ? 2.2 : 1.4, 'sawtooth', 0.04, { lp: 1500, a: 0.03 }); });
  }

  /* A V12 blip: engine firing frequency (rpm / 60 x 6) swept idle -> redline -> lift, a quick second
     blip, then back to idle, with exhaust crackle on the lift. Saw + square through a growling
     waveshaper and a filter that opens with the revs. */
  function rev(at) {
    var c = ac(); if (!c) return;
    var t = c.currentTime + (at || 0);
    // [time, firing Hz]: 1,000 rpm idle = 100 Hz, 8,500 rpm = 850 Hz
    var P = [[0, 95], [0.22, 100], [0.62, 760], [0.78, 850], [0.9, 820], [1.45, 210], [1.62, 190], [1.82, 560], [1.95, 600], [2.6, 110], [3.1, 95]];
    var shaper = c.createWaveShaper(), curve = new Float32Array(1024);
    for (var i = 0; i < 1024; i++) { var x = i / 511.5 - 1; curve[i] = Math.tanh(x * 3.2); }
    shaper.curve = curve;
    var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3.5;
    var g = c.createGain(), end = t + P[P.length - 1][0];
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.08);
    g.gain.setValueAtTime(0.16, t + 0.25); g.gain.exponentialRampToValueAtTime(0.34, t + 0.7); g.gain.setValueAtTime(0.34, t + 0.9);
    g.gain.exponentialRampToValueAtTime(0.14, t + 1.45); g.gain.exponentialRampToValueAtTime(0.28, t + 1.9); g.gain.exponentialRampToValueAtTime(0.12, t + 2.6);
    g.gain.exponentialRampToValueAtTime(0.0001, end + 0.4);
    function sweep(param, mult, lo) {
      param.setValueAtTime(Math.max(lo || 1, P[0][1] * mult), t);
      for (var k = 1; k < P.length; k++) param.exponentialRampToValueAtTime(Math.max(lo || 1, P[k][1] * mult), t + P[k][0]);
    }
    sweep(lp.frequency, 5, 300);
    [[1, 'sawtooth', 0.5], [0.5, 'square', 0.35], [2, 'sawtooth', 0.18], [1.5, 'square', 0.1]].forEach(function (h) {
      var o = c.createOscillator(), og = c.createGain();
      o.type = h[1]; o.detune.value = (Math.random() - 0.5) * 14; og.gain.value = h[2];
      sweep(o.frequency, h[0]);
      // cylinder pulse: a little amplitude flutter at half the firing rate
      var am = c.createOscillator(), amg = c.createGain(); am.type = 'sine'; amg.gain.value = 0.12; sweep(am.frequency, 0.5);
      am.connect(amg); amg.connect(og.gain);
      o.connect(og); og.connect(shaper); o.start(t); am.start(t); o.stop(end + 0.5); am.stop(end + 0.5);
    });
    shaper.connect(lp); lp.connect(g); g.connect(master);
    noise(at || 0, 0.9, 0.05, 'bandpass', 1800, 1.2, 0.3);                       // intake roar on the way up
    for (var j = 0; j < 9; j++) noise((at || 0) + 0.95 + Math.random() * 0.75, 0.03, 0.22 + Math.random() * 0.15, 'highpass', 1400 + Math.random() * 1600); // crackle
    for (var m = 0; m < 4; m++) noise((at || 0) + 2.0 + Math.random() * 0.6, 0.03, 0.15, 'highpass', 1600);
  }

  /* A recording beats the synth: assets/sound/local/<name>.mp3 (your own override, kept off GitHub; used with &local=1),
     then assets/sound/<name>.mp3 (in the project): "rev" (Joshua's Ferrari 599 GTO) and "screech" (the eagle
     cry on Eagle and Amazing Drive; until there's a file, the synthesized cry plays). */
  var BASE = (function () { var cs = document.currentScript && document.currentScript.src; return cs ? cs.replace(/js\/sound\.js(\?.*)?$/, '') : ''; })();
  var clips = {};
  function loadClip(name) {
    if (!enabled) return;
    var tries = (SF.params.get('local') === '1' ? ['assets/sound/local/' + name + '.mp3'] : []).concat(['assets/sound/' + name + '.mp3']);
    (function next() {
      if (!tries.length) return;
      var a = new Audio(); a.preload = 'auto';
      a.addEventListener('canplaythrough', function () { clips[name] = a; }, { once: true });
      a.addEventListener('error', next, { once: true });
      a.src = BASE + tries.shift();
    })();
  }
  function playClip(name) {
    var a = clips[name]; if (!a) return false;
    var p = a.cloneNode(); p.volume = volume;
    var r = p.play(); if (r && r.catch) r.catch(function () {});
    return true;
  }
  loadClip('rev'); loadClip('screech');

  SF.sound = {
    rev: function () { if (!enabled) return; if (!playClip('rev')) rev(0); },
    ace: function () { fanfare(0, true); fanfare(2.6, true); crowd(0.3, 6, 0.35); for (var i = 0; i < 14; i++) pop(0.8 + i * 0.45 + Math.random() * 0.2); },
    albatross: function () { fanfare(0, true); crowd(0.3, 5, 0.3); for (var i = 0; i < 10; i++) pop(0.8 + i * 0.5 + Math.random() * 0.2); },
    eagle: function () { screech(0.25); screech(1.0); fanfare(1.9, false); crowd(2.0, 3.5, 0.22); for (var i = 0; i < 6; i++) pop(2.3 + i * 0.5 + Math.random() * 0.2); },
    birdie: function () {
      [0, 0.18, 0.36].forEach(function (t) { tone(2100, t, 0.09, 'sine', 0.18, { to: 3300 }); });
      tone(N.G5, 0.6, 1.0, 'sine', 0.22); tone(N.C6, 0.75, 1.2, 'sine', 0.2); tone(N.E6, 0.9, 1.4, 'sine', 0.14);
    },
    par: function () { tone(N.G5, 0, 0.9, 'sine', 0.18); tone(N.C6, 0.22, 1.3, 'sine', 0.16); },
    bogey: function () { tone(N.E4, 0, 1.0, 'triangle', 0.16, { lp: 1200 }); tone(N.C4, 0.35, 1.4, 'triangle', 0.14, { lp: 1000 }); },
    double: function (at) {   // "wah wah wah wahhh"
      at = at || 0;
      var notes = [311, 294, 277, 262];
      notes.forEach(function (f, i) { var last = i === 3; tone(f, at + i * 0.45, last ? 1.5 : 0.38, 'sawtooth', 0.16, { lp: 900, a: 0.04, vib: last ? 6 : 0 }); });
    },
    triple: function () { noise(0, 0.15, 0.6, 'highpass', 2000); noise(0.05, 3.2, 0.55, 'lowpass', 180, 0.7, 0.25); SF.sound.double(1.1); },
    driveGood: function () { whoosh(0, 0.7); tone(N.G5, 0.45, 0.9, 'sine', 0.16); tone(N.C6, 0.6, 1.1, 'sine', 0.14); },
    driveGreat: function () {
      whoosh(0, 0.9);
      [N.C5, N.E5, N.G5, N.C6, N.E6].forEach(function (f, i) { tone(f, 0.35 + i * 0.09, 0.5, 'triangle', 0.16); });
      tone(N.C6, 0.85, 1.4, 'sine', 0.14, { vib: 5 }); crowd(0.4, 2.2, 0.15);
    },
    driveAmazing: function () {
      whoosh(0, 0.9); screech(0.45); screech(0.75); screech(3.0); fanfare(1.5, true); crowd(1.5, 5, 0.3);
      for (var i = 0; i < 10; i++) pop(1.9 + i * 0.5 + Math.random() * 0.2);
    },
    hole: function () { tone(N.C5, 0, 0.5, 'sine', 0.12); tone(N.G5, 0.12, 0.8, 'sine', 0.1); },
    round: function () { fanfare(0, false); },
    impact: function () { noise(0, 0.06, 0.15, 'bandpass', 2500, 2); }
  };
})(window.SF = window.SF || {});
