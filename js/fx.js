/* Stein Sim Floor — animation layer: score celebrations, hole intros, round summary. */
(function (SF) {
  'use strict';

  var root, canvas, g, W = 0, H = 0, parts = [], emitters = [], running = false, last = 0;
  var stage, endTimer, busy = false, queue = [];
  var GOLD = ['#F3D58E', '#D9B46A', '#FFF4D6'], PARTY = ['#F3D58E', '#EEECE2', '#3FA56B', '#E0644F', '#6FB7FF', '#D9B46A'];
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  function snd(n) { try { SF.sound[n](); } catch (e) { if (window.console) console.error(e); } }
  var U = function () { return Math.min(W, H) / 100; };

  /* ================= particle engine ================= */
  function resize() {
    var dpr = window.devicePixelRatio || 1;
    W = root.clientWidth; H = root.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function add(p) { parts.push(p); kick(); }
  function emit(every, until, fn) { emitters.push({ every: every, next: 0, until: performance.now() + until, fn: fn }); kick(); }
  function kick() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); } }

  function tick(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    emitters = emitters.filter(function (e) {
      if (now > e.until) return false;
      if (now >= e.next) { e.fn(); e.next = now + e.every * rnd(0.6, 1.4); }
      return true;
    });
    g.clearRect(0, 0, W, H);
    parts = parts.filter(function (p) { p.life -= dt; return p.life > 0; });
    // background effects first, then everything else
    parts.forEach(function (p) { if (p.bg) draw(p, dt); });
    parts.forEach(function (p) { if (!p.bg) draw(p, dt); });
    if (parts.length || emitters.length) requestAnimationFrame(tick);
    else { running = false; g.clearRect(0, 0, W, H); }
  }

  function draw(p, dt) {
    var k = Math.max(0, p.life / p.max); // 1 → 0 over the particle's life
    g.save();
    switch (p.t) {
      case 'spark': {
        p.vx *= Math.pow(p.drag, dt * 60); p.vy *= Math.pow(p.drag, dt * 60); p.vy += p.grav * dt;
        var px = p.x, py = p.y; p.x += p.vx * dt; p.y += p.vy * dt;
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = Math.min(1, k * 1.6) * (p.twinkle && Math.random() < 0.3 ? 0.3 : 1);
        g.strokeStyle = p.c; g.lineWidth = p.s; g.lineCap = 'round';
        g.beginPath(); g.moveTo(px - p.vx * 0.05, py - p.vy * 0.05); g.lineTo(p.x, p.y); g.stroke();
        break;
      }
      case 'confetti': {
        p.vy += p.grav * dt; p.vx *= Math.pow(0.99, dt * 60); p.x += (p.vx + Math.sin(p.ph += dt * 4) * U() * 6) * dt; p.y += p.vy * dt; p.r += p.vr * dt;
        g.globalAlpha = Math.min(1, k * 3); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.cos(p.ph * 1.7));
        g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        break;
      }
      case 'ring': {
        p.r += p.vr * dt; g.globalCompositeOperation = 'lighter';
        g.globalAlpha = k; g.strokeStyle = p.c; g.lineWidth = p.w * k + 1;
        g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.stroke();
        break;
      }
      case 'rain': {
        p.y += p.vy * dt; p.x += p.vx * dt;
        g.globalAlpha = 0.55 * Math.min(1, k * 4); g.strokeStyle = '#9DB8D6'; g.lineWidth = U() * 0.35;
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.03, p.y - U() * 3.2); g.stroke();
        break;
      }
      case 'snow': {
        p.y += p.vy * dt; p.x += Math.sin(p.ph += dt * 1.5) * U() * 3 * dt;
        g.globalAlpha = 0.9 * Math.min(1, k * 3); g.fillStyle = '#FFFFFF';
        g.beginPath(); g.arc(p.x, p.y, p.s, 0, Math.PI * 2); g.fill();
        break;
      }
      case 'cloud': {
        p.x += (p.tx - p.x) * Math.min(1, dt * 1.6);
        g.globalAlpha = Math.min(1, k * 3, (p.max - p.life) * 2) * p.a; g.fillStyle = p.c;
        p.blobs.forEach(function (b) { g.beginPath(); g.arc(p.x + b[0] * U(), p.y + b[1] * U(), b[2] * U(), 0, Math.PI * 2); g.fill(); });
        break;
      }
      case 'flash': {
        g.globalAlpha = k * p.a; g.fillStyle = p.c; g.fillRect(0, 0, W, H);
        break;
      }
      case 'bolt': {
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = k; g.strokeStyle = '#E8F0FF'; g.lineWidth = U() * 0.7; g.lineJoin = 'round';
        g.shadowColor = '#9EC1FF'; g.shadowBlur = U() * 3;
        g.beginPath(); p.pts.forEach(function (q, i) { if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.stroke();
        break;
      }
      case 'rays': {
        p.a0 += dt * 0.25; g.globalCompositeOperation = 'lighter';
        var grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(W, H) * 0.7);
        grad.addColorStop(0, 'rgba(243,213,142,0.28)'); grad.addColorStop(1, 'rgba(243,213,142,0)');
        g.globalAlpha = Math.min(1, k * 3, (p.max - p.life)) * 0.6; g.fillStyle = grad;
        for (var i = 0; i < 16; i++) {
          var a = p.a0 + i * Math.PI / 8;
          g.beginPath(); g.moveTo(p.x, p.y);
          g.arc(p.x, p.y, Math.max(W, H), a, a + Math.PI / 22); g.closePath(); g.fill();
        }
        break;
      }
      case 'bird': {
        // Spread-wing eagle (seen from the front), gliding across with slow wing beats.
        p.x += p.vx * dt; p.y += p.vy * dt + Math.sin(p.ph += dt * 2) * U() * 4 * dt; p.flap += dt * 5;
        var sz = U() * p.size, f = Math.sin(p.flap) * 0.32;
        g.globalAlpha = Math.min(1, (p.max - p.life) * 2, k * 3);
        g.translate(p.x, p.y); g.scale(sz, sz); g.fillStyle = p.c; g.shadowColor = p.c; g.shadowBlur = 8;
        [-1, 1].forEach(function (sd) {
          g.beginPath();
          g.moveTo(0.08 * sd, -0.18);
          g.quadraticCurveTo(0.55 * sd, -0.55 - f, 1.0 * sd, -0.5 - f);
          g.lineTo(1.42 * sd, -0.42 - f);                      // wing tip
          g.lineTo(1.24 * sd, -0.26 - f * 0.8);               // primary feathers
          g.lineTo(1.36 * sd, -0.16 - f * 0.7);
          g.lineTo(1.14 * sd, -0.08 - f * 0.6);
          g.lineTo(1.24 * sd, 0.02 - f * 0.5);
          g.lineTo(0.98 * sd, 0.04 - f * 0.4);
          g.quadraticCurveTo(0.5 * sd, 0.06 - f * 0.2, 0.1 * sd, 0.16);
          g.closePath(); g.fill();
        });
        g.beginPath(); g.ellipse(0, 0.02, 0.17, 0.42, 0, 0, Math.PI * 2); g.fill();          // body
        g.beginPath(); g.arc(0, -0.46, 0.13, 0, Math.PI * 2); g.fill();                       // head
        g.beginPath(); g.moveTo(-0.04, -0.4); g.lineTo(0.07, -0.3); g.lineTo(0.03, -0.42); g.fill(); // beak
        g.beginPath(); g.moveTo(-0.13, 0.36); g.lineTo(0.13, 0.36); g.lineTo(0.26, 0.82); g.lineTo(0, 0.74); g.lineTo(-0.26, 0.82); g.closePath(); g.fill(); // tail
        break;
      }
      case 'streak': {
        p.x += p.vx * dt; p.y += p.vy * dt;
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = k; g.strokeStyle = p.c; g.lineWidth = p.s; g.lineCap = 'round';
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.12, p.y - p.vy * 0.12); g.stroke();
        break;
      }
      case 'snowman': {
        var s = U() * p.size, a2 = Math.min(1, (p.max - p.life) * 1.5, k * 3);
        g.globalAlpha = a2; g.fillStyle = '#F4F7FF'; g.strokeStyle = '#B9C7DA'; g.lineWidth = U() * 0.5;
        [[0, 0, 1], [0, -1.55, 0.72]].forEach(function (b) { g.beginPath(); g.arc(p.x + b[0] * s, p.y + b[1] * s, b[2] * s, 0, Math.PI * 2); g.fill(); g.stroke(); });
        g.fillStyle = '#222'; [[-0.25, -1.7], [0.25, -1.7], [0, -0.35], [0, 0.05], [0, 0.45]].forEach(function (d) { g.beginPath(); g.arc(p.x + d[0] * s, p.y + d[1] * s, s * 0.07, 0, Math.PI * 2); g.fill(); });
        g.fillStyle = '#E8873A'; g.beginPath(); g.moveTo(p.x, p.y - 1.55 * s); g.lineTo(p.x + 0.5 * s, p.y - 1.5 * s); g.lineTo(p.x, p.y - 1.45 * s); g.fill();
        break;
      }
    }
    g.restore();
  }

  /* ---------- effect recipes ---------- */
  function burst(x, y, colors, n, speed) {
    var c = pick(colors), c2 = pick(colors);
    n = n || 70; speed = speed || 38;
    for (var i = 0; i < n; i++) {
      var a = Math.PI * 2 * i / n + rnd(-0.05, 0.05), v = U() * speed * rnd(0.55, 1);
      add({ t: 'spark', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.955, grav: U() * 6, s: U() * rnd(0.35, 0.6),
        c: Math.random() < 0.7 ? c : c2, life: rnd(1.1, 1.9), max: 1.9, twinkle: Math.random() < 0.3 });
    }
    add({ t: 'ring', x: x, y: y, r: U(), vr: U() * 45, w: U() * 0.8, c: c, life: 0.6, max: 0.6 });
  }
  function fireworks(ms, every, colors) {
    emit(every, ms, function () { burst(rnd(0.12, 0.88) * W, rnd(0.15, 0.85) * H, colors, Math.round(rnd(55, 90)), rnd(30, 46)); });
  }
  function confetti(n, colors, fromCenter) {
    for (var i = 0; i < n; i++) {
      var p = { t: 'confetti', w: U() * rnd(0.8, 1.6), h: U() * rnd(1.6, 2.8), c: pick(colors), r: rnd(0, 6), vr: rnd(-6, 6), ph: rnd(0, 6), grav: U() * 22, life: rnd(3, 5), max: 5 };
      if (fromCenter) { var a = rnd(0, Math.PI * 2), v = U() * rnd(20, 60); p.x = W / 2; p.y = H / 2; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v - U() * 25; }
      else { p.x = rnd(0, W); p.y = rnd(-H * 0.4, -U() * 2); p.vx = rnd(-1, 1) * U() * 5; p.vy = U() * rnd(10, 25); }
      add(p);
    }
  }
  function rings(n, colors, gap) {
    for (var i = 0; i < n; i++) (function (i) { setTimeout(function () { add({ t: 'ring', x: W / 2, y: H / 2, r: U() * 6, vr: U() * 55, w: U() * 1.4, c: pick(colors), life: 1.6, max: 1.6 }); }, i * gap); })(i);
  }
  function cloud(dark, life) {
    var blobs = [[-14, 2, 10], [-4, -4, 13], [8, -1, 11], [17, 3, 8], [0, 5, 10], [-20, 6, 6]];
    add({ t: 'cloud', bg: true, x: -W * 0.3, tx: W / 2, y: H * 0.16, blobs: blobs, c: dark ? '#4A505A' : '#8A929E', a: dark ? 0.95 : 0.8, life: life, max: life });
  }
  function rain(ms, heavy) {
    emit(heavy ? 12 : 28, ms, function () {
      var n = heavy ? 3 : 2;
      for (var i = 0; i < n; i++) add({ t: 'rain', x: W / 2 + rnd(-U() * 24, U() * 24), y: H * 0.2, vx: heavy ? -U() * 6 : -U() * 2, vy: U() * rnd(70, 95), life: 1.3, max: 1.3 });
    });
  }
  function lightning() {
    var pts = [], x = W / 2 + rnd(-U() * 10, U() * 10), y = H * 0.2;
    pts.push([x, y]);
    while (y < H * 0.95) { x += rnd(-U() * 5, U() * 5); y += U() * rnd(3, 7); pts.push([x, y]); }
    add({ t: 'bolt', pts: pts, life: 0.35, max: 0.35 });
    add({ t: 'flash', c: '#DDE8FF', a: 0.45, life: 0.3, max: 0.3 });
  }
  function streaks(n, colors) {   // a burst of light streaks flying toward the screen side
    for (var i = 0; i < n; i++) {
      var a = rnd(-0.35, 0.35) + Math.PI, v = U() * rnd(70, 140);
      add({ t: 'streak', x: W * rnd(0.55, 0.95), y: H * rnd(0.2, 0.8), vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: U() * rnd(0.3, 0.7), c: pick(colors), life: rnd(0.6, 1.2), max: 1.2 });
    }
  }
  function eagles(n) {
    for (var i = 0; i < n; i++) (function (i) {
      setTimeout(function () {
        var fromLeft = Math.random() < 0.5, y = H * rnd(0.2, 0.8);
        add({ t: 'bird', x: fromLeft ? -W * 0.1 : W * 1.1, y: y, vx: (fromLeft ? 1 : -1) * W * rnd(0.22, 0.3), vy: rnd(-1, 1) * U() * 3,
          size: rnd(6, 9), flap: rnd(0, 6), ph: rnd(0, 6), c: pick(['#F3D58E', '#FFF4D6', '#D9B46A']), life: 5.5, max: 5.5 });
      }, i * 700);
    })(i);
  }
  function snowfall(ms) { emit(60, ms, function () { add({ t: 'snow', x: rnd(0, W), y: -U(), vy: U() * rnd(6, 14), s: U() * rnd(0.4, 1), ph: rnd(0, 6), life: 9, max: 9 }); }); }

  /* ================= text + timing ================= */
  function text(parts) {
    var box = document.createElement('div'); box.className = 'fx-text';
    parts.forEach(function (p) {
      if (!p) return;
      var el = document.createElement('div');
      el.className = p.cls + ' ' + p.anim; el.textContent = p.text;
      if (p.style) el.setAttribute('style', p.style);
      el.style.animationDelay = (p.delay || 0) + 's';
      box.appendChild(el);
    });
    stage.appendChild(box);
    return box;
  }
  function el(cls, html, delay) {
    var e = document.createElement('div'); e.className = cls; if (html) e.innerHTML = html;
    e.style.animationDelay = (delay || 0) + 's'; stage.appendChild(e); return e;
  }
  function fadeAll() { Array.prototype.forEach.call(stage.children, function (c) { c.classList.add('fx-out'); }); }

  function run(job) {
    if (busy) { queue.push(job); return; }
    busy = true;
    stage.innerHTML = '';
    var dur = 4000;
    try { dur = job(); } catch (e) { if (window.console) console.error(e); }
    endTimer = setTimeout(function () {
      fadeAll();
      setTimeout(function () { stage.innerHTML = ''; busy = false; if (queue.length) run(queue.shift()); }, 1000);
    }, dur);
  }

  var ROAST_DOUBLE = ['Two over. The course sends its regards.', 'Forecast: scattered bogeys.', 'That hole owes you an apology.', 'Shake it off. Next tee.', 'We will not be framing this scorecard.'];
  var ROAST_TRIPLE = ["Let's never speak of this hole.", 'The scorecard has requested a lawyer.', 'Somewhere, a golf ball is laughing.', 'Mulligan budget: exceeded.', 'Character building. Lots of character.'];

  function sub(info, extra) {
    var bits = [];
    if (info.name) bits.push(info.name);
    if (info.hole) bits.push('Hole ' + info.hole);
    if (extra) bits.push(extra);
    return bits.join(' · ');
  }
  function over(n) { return n === 0 ? 'even' : (n > 0 ? '+' + n : String(n)); }

  var KINDS = {
    ace: function (i) {
      add({ t: 'flash', c: '#FFF4D6', a: 0.9, life: 0.8, max: 0.8 });
      add({ t: 'rays', bg: true, x: W / 2, y: H / 2, a0: 0, life: 10, max: 10 });
      fireworks(8500, 230, PARTY); confetti(160, PARTY); setTimeout(function () { confetti(120, GOLD); }, 3000);
      var t = text([{ cls: 'fx-title', anim: 'in-stamp', text: 'Hole in One', delay: 0.3 }, { cls: 'fx-sub', anim: 'in-rise', text: sub(i, 'Ace'), delay: 1.1 }]);
      setTimeout(function () { t.classList.add('fx-out'); el('fx-logo in-fade'); }, 6800);
      snd('ace'); return 10500;
    },
    albatross: function (i) {
      add({ t: 'flash', c: '#FFF4D6', a: 0.8, life: 0.7, max: 0.7 });
      add({ t: 'rays', bg: true, x: W / 2, y: H / 2, a0: 0, life: 9, max: 9 });
      fireworks(7000, 280, PARTY); confetti(140, PARTY);
      text([{ cls: 'fx-title', anim: 'in-stamp', text: 'Albatross', delay: 0.3 }, { cls: 'fx-sub', anim: 'in-rise', text: sub(i, over(i.toPar)), delay: 1 }, { cls: 'fx-line', anim: 'in-fade', text: 'Rarer than an ace.', delay: 2.2 }]);
      snd('albatross'); return 9000;
    },
    eagle: function (i) {
      add({ t: 'flash', c: '#FFF4D6', a: 0.6, life: 0.6, max: 0.6 });
      fireworks(5200, 380, GOLD.concat(['#3FA56B'])); confetti(90, GOLD);
      text([{ cls: 'fx-title', anim: 'in-stamp', text: 'Eagle', delay: 0.2 }, { cls: 'fx-sub', anim: 'in-rise', text: sub(i, over(i.toPar)), delay: 0.9 }]);
      snd('eagle'); return 7500;
    },
    birdie: function (i) {
      rings(4, GOLD, 220); confetti(70, GOLD, true);
      text([{ cls: 'fx-title', anim: 'in-glow', text: 'Birdie', delay: 0.1 }, { cls: 'fx-sub', anim: 'in-rise', text: sub(i, '−1'), delay: 0.8 }]);
      snd('birdie'); return 5500;
    },
    par: function (i) {
      rings(1, ['#EEECE2'], 0);
      text([{ cls: 'fx-title serif', anim: 'in-rise', text: 'Par', style: 'color:var(--cream);text-shadow:none' }, { cls: 'fx-sub', anim: 'in-fade', text: sub(i), delay: 0.6 }]);
      snd('par'); return 4000;
    },
    bogey: function (i) {
      text([{ cls: 'fx-title serif', anim: 'in-rise', text: 'Bogey', style: 'color:var(--cream);text-shadow:none;filter:brightness(.8)' }, { cls: 'fx-sub', anim: 'in-fade', text: sub(i, '+1'), delay: 0.6 }]);
      snd('bogey'); return 4000;
    },
    double: function (i) {
      cloud(false, 6); setTimeout(function () { rain(4200, false); }, 700);
      text([{ cls: 'fx-title serif', anim: 'in-drop', text: 'Double Bogey', style: 'color:#B9C7DA;text-shadow:none;font-size:15vmin', delay: 0.4 },
        { cls: 'fx-sub', anim: 'in-fade', text: sub(i, '+2'), delay: 1.1 }, { cls: 'fx-line', anim: 'in-fade', text: pick(ROAST_DOUBLE), delay: 1.8 }]);
      snd('double'); return 6000;
    },
    triple: function (i) {
      var snowman = i.strokes === 8;
      cloud(true, 7); setTimeout(function () { rain(5200, !snowman); }, 500);
      setTimeout(lightning, 300); setTimeout(lightning, 1900); setTimeout(lightning, 2300);
      if (snowman) { snowfall(6000); add({ t: 'snowman', x: W * 0.82, y: H * 0.78, size: 7, life: 7, max: 7 }); }
      var title = snowman ? 'Snowman' : (i.toPar === 3 ? 'Triple Bogey' : '+' + i.toPar);
      text([{ cls: 'fx-title serif', anim: 'in-shake', text: title, style: 'color:#C9D3E2;text-shadow:none;font-size:15vmin', delay: 0.3 },
        { cls: 'fx-sub', anim: 'in-fade', text: sub(i, i.strokes + ' strokes'), delay: 1.1 },
        { cls: 'fx-line', anim: 'in-fade', text: snowman ? 'Chilly. Very chilly.' : pick(ROAST_TRIPLE), delay: 1.9 }]);
      snd('triple'); return 7000;
    }
  };

  var DRIVE = {
    driveGood: function (i) {
      rings(2, ['#EEECE2', '#D9B46A'], 260); streaks(18, ['#EEECE2', '#D9B46A']);
      text([{ cls: 'fx-title serif', anim: 'in-rise', text: 'Good Drive', style: 'color:var(--cream);text-shadow:none;font-size:15vmin' },
        { cls: 'fx-sub', anim: 'in-fade', text: driveSub(i), delay: 0.6 }]);
      snd('driveGood'); return 4200;
    },
    driveGreat: function (i) {
      add({ t: 'flash', c: '#FFF4D6', a: 0.35, life: 0.5, max: 0.5 });
      rings(3, GOLD, 200); streaks(45, GOLD); confetti(60, GOLD);
      text([{ cls: 'fx-title', anim: 'in-stamp', text: 'Great Drive', style: 'font-size:20vmin', delay: 0.15 },
        { cls: 'fx-sub', anim: 'in-rise', text: driveSub(i), delay: 0.8 }]);
      snd('driveGreat'); return 5800;
    },
    driveAmazing: function (i) {
      add({ t: 'flash', c: '#FFF4D6', a: 0.85, life: 0.7, max: 0.7 });
      add({ t: 'rays', bg: true, x: W / 2, y: H / 2, a0: 0, life: 8.5, max: 8.5 });
      eagles(3); streaks(70, PARTY); fireworks(6500, 300, PARTY); confetti(120, PARTY);
      text([{ cls: 'fx-title', anim: 'in-stamp', text: 'Amazing Drive', style: 'font-size:20vmin', delay: 0.3 },
        { cls: 'fx-sub', anim: 'in-rise', text: driveSub(i), delay: 1 }, { cls: 'fx-line', anim: 'in-fade', text: pick(DRIVE_LINES), delay: 2 }]);
      snd('driveAmazing'); return 8800;
    }
  };
  var DRIVE_LINES = ['Somebody call the long-drive tour.', 'That one has a passport.', 'The fairway felt that.', 'Grip it and rip it.', 'Air traffic control has questions.'];
  function driveSub(i) {
    var bits = [];
    if (i.name) bits.push(i.name);
    bits.push(Math.round(i.yards) + ' yds');
    if (i.hole) bits.push('Hole ' + i.hole);
    return bits.join(' · ');
  }
  Object.keys(DRIVE).forEach(function (k) { KINDS[k] = DRIVE[k]; });

  SF.fx = {
    init: function () {
      root = document.getElementById('fx'); canvas = root.querySelector('canvas'); g = canvas.getContext('2d');
      stage = document.createElement('div'); stage.style.cssText = 'position:absolute;inset:0'; root.appendChild(stage);
      resize(); window.addEventListener('resize', resize);
    },
    kinds: Object.keys(KINDS),
    celebrate: function (kind, info) { if (KINDS[kind]) run(function () { return KINDS[kind](info || {}); }); },
    holeIntro: function (h, courseName) {
      run(function () {
        var c = el('card in-rise',
          '<div class="big">Hole ' + h.number + '</div>' +
          '<div class="meta">Par ' + h.par + (h.yards ? ' · ' + h.yards + ' yds' : '') + (h.strokeIndex ? ' · Hdcp ' + h.strokeIndex : '') + '</div>' +
          (courseName ? '<div class="course"></div>' : ''));
        if (courseName) c.querySelector('.course').textContent = courseName;
        snd('hole'); return 4500;
      });
    },
    roundEnd: function (standings, names, courseName) {
      run(function () {
        var rows = (standings || []).map(function (s) {
          var tp = s.toPar == null ? '' : (s.toPar === 0 ? 'E' : (s.toPar > 0 ? '+' + s.toPar : s.toPar));
          return '<tr><td>' + esc(names[s.playerId] || ('Player ' + s.playerId)) + '</td><td class="n">' + (s.totalStrokes == null ? '' : s.totalStrokes) + '</td><td class="n">' + tp + '</td></tr>';
        }).join('');
        el('card in-rise', '<div class="big" style="font-size:14vmin">Round Complete</div>' +
          (courseName ? '<div class="course">' + esc(courseName) + '</div>' : '') +
          '<table class="standings">' + rows + '</table>');
        confetti(80, GOLD); snd('round'); return 16000;
      });
    }
  };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

  /* ================= event handling for the animation layer ================= */
  var st = { matchId: null, course: null, hole: null, names: {}, clubs: {}, celebrated: {}, players: 0 };

  /* Drive celebrations: Driver + finishes in the fairway (or on the green), by TOTAL distance in yards.
     Tune with ?good=220&great=250&amazing=300, ?drivelie=any to drop the fairway rule, ?drives=0 to turn off. */
  var DRIVE_ON = SF.params.get('drives') !== '0';
  var D_GOOD = SF.num('good', 220), D_GREAT = SF.num('great', 250), D_AMAZING = SF.num('amazing', 300);
  var D_ANYLIE = SF.params.get('drivelie') === 'any';
  SF.driveTier = function (club, d) {
    if (!DRIVE_ON || club !== 'Driver' || d.isPutt || d.outcome === 'Holed') return null;
    if (d.outcome !== 'InPlay' && d.outcome !== 'Green') return null;           // OB, water, lost, unplayable: nothing
    if (!D_ANYLIE && !(d.lie === 'Fairway' || d.outcome === 'Green' || d.lie === 'Green')) return null;
    var yd = SF.yd(d.totalM);
    if (yd == null) return null;
    if (yd >= D_AMAZING) return 'driveAmazing';
    if (yd >= D_GREAT) return 'driveGreat';
    if (yd >= D_GOOD) return 'driveGood';
    return null;
  };

  SF.classify = function (d) {
    var s = d.holeStrokes, g2 = d.grossToPar;
    if (s === 1) return 'ace';
    if (g2 == null) return ({ Eagle: 'eagle', Birdie: 'birdie', Par: 'par', Bogey: 'bogey', DoubleBogey: 'double' })[d.holeResult] || null;
    if (g2 <= -3) return 'albatross';
    return ({ '-2': 'eagle', '-1': 'birdie', '0': 'par', '1': 'bogey', '2': 'double' })[g2] || 'triple';
  };

  SF.fxHandle = function (ev, d, meta) {
    var live = !(meta && meta.replay);   // caught-up history updates state but never replays an animation
    switch (ev) {
      case 'state.snapshot':
        if (d.session) st.matchId = d.session.matchId;
        st.course = d.course ? d.course.displayName : null;
        st.hole = d.hole;
        (d.players || []).forEach(function (p) { st.names[p.playerId] = p.name; if (p.club) st.clubs[p.playerId] = p.club; });
        st.players = (d.players || []).length;
        break;
      case 'match.started':
        st.matchId = d.matchId; st.course = d.courseName; st.celebrated = {}; st.players = (d.playerIds || []).length;
        break;
      case 'player.joined': st.names[d.playerId] = d.name; break;
      case 'shot.initialized': if (d.club) st.clubs[d.playerId] = d.club; break;
      case 'player.club_changed': st.clubs[d.playerId] = d.current; break;
      case 'shot.completed': {
        var tier = SF.driveTier(st.clubs[d.playerId], d);
        if (tier && live) SF.fx.celebrate(tier, { yards: SF.yd(d.totalM), hole: d.holeNumber, name: st.players > 1 ? st.names[d.playerId] : null });
        break;
      }
      case 'player.changed': if (d.current) st.names[d.playerId] = d.current.name; break;
      case 'hole.started':
        st.hole = { number: d.holeNumber, par: d.par, yards: d.yards, strokeIndex: d.strokeIndex };
        st.players = (d.playerIds || []).length || st.players;
        if (live) SF.fx.holeIntro(st.hole, d.holeNumber === 1 ? st.course : null);
        break;
      case 'score.updated': {
        if (!d.holedOut || d.reason === 'corrected') break;
        var key = d.matchId + '|' + d.holeNumber + '|' + d.playerId;
        if (st.celebrated[key]) break;               // once per player per hole
        st.celebrated[key] = 1;
        var kind = SF.classify(d);
        if (kind && live) SF.fx.celebrate(kind, {
          strokes: d.holeStrokes, toPar: d.grossToPar, hole: d.holeNumber,
          name: st.players > 1 ? st.names[d.playerId] : null
        });
        break;
      }
      case 'shot.replayed':  // a mulligan can undo a hole-out; allow the redo to celebrate
        Object.keys(st.celebrated).forEach(function (k) { if (k.split('|')[2] === String(d.playerId)) delete st.celebrated[k]; });
        break;
      case 'match.ended':
        if (d.reason === 'completed' && live) SF.fx.roundEnd(d.standings, st.names, st.course);
        break;
    }
  };
  SF.fxReset = function () { st.celebrated = {}; };
})(window.SF = window.SF || {});
