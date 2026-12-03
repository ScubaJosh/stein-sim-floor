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
        // Bald eagle seen head-on, wings raised (original drawing). Dark brown body and wings with a warm
        // gold rim so it reads on a black floor; white head and tail; yellow beak and talons.
        p.x += p.vx * dt; p.y += p.vy * dt + Math.sin(p.ph += dt * 2) * U() * 4 * dt; p.flap += dt * 4.2;
        var sz = U() * p.size, f = Math.sin(p.flap) * 0.28;
        g.globalAlpha = Math.min(1, (p.max - p.life) * 2, k * 3);
        g.translate(p.x, p.y); g.scale(sz, sz); g.lineJoin = 'round';
        var BROWN = '#5b3b20', RIM = '#F3D58E';
        g.shadowColor = 'rgba(243,213,142,.85)'; g.shadowBlur = 14;
        [-1, 1].forEach(function (sd) {                  // wings
          g.beginPath();
          g.moveTo(0.12 * sd, -0.05);
          g.quadraticCurveTo(0.45 * sd, -0.35 - f, 0.85 * sd, -0.8 - f * 1.6);
          g.lineTo(1.15 * sd, -1.25 - f * 2.2);            // swept-up wing tip
          g.lineTo(1.08 * sd, -0.98 - f * 2.0);            // primaries
          g.lineTo(1.22 * sd, -1.02 - f * 2.0);
          g.lineTo(1.05 * sd, -0.78 - f * 1.7);
          g.lineTo(1.16 * sd, -0.76 - f * 1.6);
          g.lineTo(0.95 * sd, -0.55 - f * 1.3);
          g.quadraticCurveTo(0.55 * sd, -0.12 - f * 0.6, 0.14 * sd, 0.18);
          g.closePath();
          g.fillStyle = BROWN; g.fill(); g.strokeStyle = RIM; g.lineWidth = 0.035; g.stroke();
        });
        g.shadowBlur = 8;
        g.beginPath(); g.ellipse(0, 0.12, 0.2, 0.42, 0, 0, Math.PI * 2);                  // body
        g.fillStyle = BROWN; g.fill(); g.strokeStyle = RIM; g.lineWidth = 0.03; g.stroke();
        g.beginPath(); g.moveTo(-0.14, 0.45); g.lineTo(0.14, 0.45); g.lineTo(0.3, 0.86); g.lineTo(0, 0.78); g.lineTo(-0.3, 0.86); g.closePath(); // tail
        g.fillStyle = '#FFFFFF'; g.fill();
        g.fillStyle = '#F2B632';                                                            // talons
        [-1, 1].forEach(function (sd) { g.beginPath(); g.ellipse(0.1 * sd, 0.6, 0.05, 0.12, sd * 0.2, 0, Math.PI * 2); g.fill(); });
        g.beginPath(); g.arc(0, -0.32, 0.17, 0, Math.PI * 2); g.fillStyle = '#FFFFFF'; g.fill(); // white head
        g.beginPath(); g.moveTo(-0.06, -0.3); g.lineTo(0.06, -0.3); g.lineTo(0, -0.12); g.closePath(); g.fillStyle = '#F2B632'; g.fill(); // beak
        g.fillStyle = '#222'; [-1, 1].forEach(function (sd) { g.beginPath(); g.arc(0.075 * sd, -0.36, 0.022, 0, Math.PI * 2); g.fill(); });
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
  function eagles(n, dir) {
    // dir: 'up' (bottom to top) or 'ltr' (left to right). Custom art is drawn head-up.
    dir = dir || 'ltr';
    if (SF.art.eagle) {
      var hero = Math.floor(n / 2);                                     // one bird flies OVER the title, the rest under it, for depth
      for (var j = 0; j < n; j++) (function (j) {
        setTimeout(function () {
          var e = el('fx-eagle-fly dir-' + dir, '<div class="inner">' + SF.art.eagle + '</div>', null);
          var size = j === hero ? rnd(36, 42) : rnd(14, 28);          // vmin: near birds big, far birds small
          e.style.width = size + 'vmin'; e.style.height = (size * 0.5) + 'vmin';
          e.style.zIndex = j === hero ? 70 : Math.round(size);
          if (j === hero) e.classList.add('hero');
          if (dir === 'up') e.style.left = (j === hero ? rnd(35, 50) : rnd(4, 84)) + '%'; else e.style.top = (j === hero ? rnd(30, 42) : rnd(6, 80)) + '%';
          e.style.animationDuration = (5.6 - size / 12 + rnd(-0.4, 0.4)).toFixed(2) + 's';   // nearer = faster
          var flapMs = rnd(0.32, 0.46).toFixed(2) + 's';
          if (!wireWings(e, [['wing-left', 'cw-left', '100% 50%'], ['wing-right', 'cw-right', '0% 50%']])) e.classList.add('squash');
          Array.prototype.forEach.call(e.querySelectorAll('.custom-fold'), function (w) { w.style.animationDuration = flapMs; });
        }, j * rnd(180, 330));
      })(j);
      return;
    }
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
    if (delay !== null) e.style.animationDelay = (delay || 0) + 's';   // null: leave the CSS timing alone
    stage.appendChild(e); return e;
  }
  function fadeAll() { Array.prototype.forEach.call(stage.children, function (c) { c.classList.add('fx-out'); }); }

  function run(job) {
    if (busy) { queue.push(job); return; }
    busy = true; document.documentElement.classList.add('fx-busy');
    stage.innerHTML = '';
    var dur = 4000;
    try { dur = job(); } catch (e) { if (window.console) console.error(e); }
    endTimer = setTimeout(function () {
      fadeAll();
      setTimeout(function () { stage.innerHTML = ''; busy = false; if (queue.length) run(queue.shift()); else document.documentElement.classList.remove('fx-busy'); }, 1000);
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
      if (SF.art.albatross) el('fx-albatross', SF.art.albatross, null);
      fireworks(7000, 280, PARTY); confetti(140, PARTY);
      text([{ cls: 'fx-title', anim: 'in-stamp', text: 'Albatross', delay: 0.3 }, { cls: 'fx-sub', anim: 'in-rise', text: sub(i, over(i.toPar)), delay: 1 }, { cls: 'fx-line', anim: 'in-fade', text: 'Rarer than an ace.', delay: 2.2 }]);
      snd('albatross'); return 9000;
    },
    eagle: function (i) {
      // the eagle head slams in screaming, then pulls back for the title and fireworks
      add({ t: 'flash', c: '#FFF4D6', a: 0.6, life: 0.6, max: 0.6 });
      var head = el('fx-eaglehead', SF.art['eagle-head'] || EAGLE_HEAD, 0.2);
      setTimeout(function () { head.classList.add('away'); }, 1900);
      setTimeout(function () { eagles(9, 'up'); fireworks(5200, 380, GOLD.concat(['#3FA56B'])); confetti(90, GOLD); }, 1900);
      text([{ cls: 'fx-title', anim: 'in-stamp', text: 'Eagle', delay: 2.1 }, { cls: 'fx-sub', anim: 'in-rise', text: sub(i, over(i.toPar)), delay: 2.7 }]);
      snd('eagle'); return 9000;
    },
    birdie: function (i) {
      var bird = el('fx-birdie', '<div class="bob">' + (SF.art.birdie || SONGBIRD) + '</div>');
      if (SF.art.birdie && !wireWings(bird, [['wing', 'sb-wing-near', '85% 85%'], ['wing-far', 'sb-wing-far', '85% 85%']])) bird.classList.add('squash');
      rings(4, GOLD, 220); setTimeout(function () { confetti(70, GOLD, true); }, 900);
      text([{ cls: 'fx-title', anim: 'in-glow', text: 'Birdie', delay: 0.6 }, { cls: 'fx-sub', anim: 'in-rise', text: sub(i, '−1'), delay: 1.2 }]);
      snd('birdie'); return 6000;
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
      // 0.0 s flash · 0.4 s the eagle head slams in screaming · 2.3 s it pulls back, title stamps, eagles fly, fireworks
      add({ t: 'flash', c: '#FFF4D6', a: 0.85, life: 0.7, max: 0.7 });
      add({ t: 'rays', bg: true, x: W / 2, y: H / 2, a0: 0, life: 10, max: 10 });
      // two eagle heads, one on each side, screaming in toward the title
      var art = SF.art['eagle-head'] || EAGLE_HEAD;
      el('fx-eaglehead side left', art, null);
      el('fx-eaglehead side right', art, null);
      streaks(50, GOLD);
      setTimeout(function () { eagles(10, 'ltr'); streaks(50, PARTY); fireworks(6000, 300, PARTY); confetti(120, PARTY); }, 1600);
      text([{ cls: 'fx-title', anim: 'in-stamp', text: 'Amazing Drive', style: 'font-size:12vmin', delay: 1.4 },
        { cls: 'fx-sub', anim: 'in-rise', text: driveSub(i), delay: 2 }, { cls: 'fx-line', anim: 'in-fade', text: pick(DRIVE_LINES), delay: 2.8 }]);
      snd('driveAmazing'); return 9500;
    }
  };
  /* ---------- your own artwork ----------
     Drop SVG files in assets/art/ and they replace the built-in drawings:
       birdie.svg      songbird for Birdie. A group with id="wing" flaps (id="wing-far" for a second wing);
                       set data-origin="80% 90%" on it to say where the shoulder is. No wing group: the whole bird flutters.
       eagle.svg       eagle that flies across the floor on Amazing Drive. Groups id="wing-left" / id="wing-right" flap;
                       none: the whole bird flaps. Draw it facing right; it is mirrored when flying left.
       eagle-head.svg  screaming head that slams in on Eagle and (two of them) on Amazing Drive.
       albatross.svg   bird that glides across on Albatross (draw it flying left).
     A transparent .png with the same name works too. Missing files fall back to the built-in art. */
  SF.art = {};
  ['birdie', 'eagle', 'eagle-head', 'albatross'].forEach(function (n) {
    // Load the PNG straight away (in OBS a request for a missing file can hang instead of failing, which
    // used to leave the built-in drawing showing). An SVG of the same name, if there is one, replaces it.
    var img = new Image();
    img.onload = function () { if (!SF.art[n] || SF.art[n].indexOf('<svg') < 0) SF.art[n] = '<img class="art-img" alt="" src="assets/art/' + n + '.png">'; };
    img.src = 'assets/art/' + n + '.png';
    try {
      fetch('assets/art/' + n + '.svg', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : null; }).then(function (t) {
        if (t && /<svg[\s>]/i.test(t)) SF.art[n] = t.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son\w+="[^"]*"/gi, '');
      }).catch(function () {});
    } catch (e) {}
  });
  function wireWings(root, pairs) {   // give custom wing groups the flap animation
    var found = false;
    pairs.forEach(function (p) {
      var w = root.querySelector('#' + p[0]);
      if (!w) return;
      found = true;
      w.classList.add(p[1]);
      w.style.transformBox = 'fill-box';
      w.style.transformOrigin = w.getAttribute('data-origin') || p[2];
      var fl = (w.getAttribute('data-flap') || '').split(',').map(parseFloat);
      if (fl.length >= 2 && isFinite(fl[0]) && isFinite(fl[1])) {   // custom stroke: rotate from fl[0] to fl[1] degrees, scale to fl[2]
        w.style.setProperty('--fa', fl[0] + 'deg'); w.style.setProperty('--fb', fl[1] + 'deg'); w.style.setProperty('--fs', isFinite(fl[2]) ? fl[2] : 1);
        w.classList.add('custom-flap');
      }
      var fold = parseFloat(w.getAttribute('data-fold'));
      if (isFinite(fold)) { w.style.setProperty('--fold', fold); w.classList.add('custom-fold'); }   // seen from above: the wing folds in toward the body
    });
    return found;
  }

  /* Screaming bald eagle head, front-on — original vector drawing. Built once. */
  var EAGLE_HEAD = (function () {
    function mane(cx, cy, rx, ry, n, seed) {          // spiky feather outline
      var pts = [], r = seed;
      for (var i = 0; i < n; i++) {
        r = (r * 9301 + 49297) % 233280; var j = r / 233280;
        var a = (i / n) * Math.PI * 2, spike = i % 2 ? 1 : 1.06 + j * 0.09;
        pts.push((cx + Math.cos(a) * rx * spike).toFixed(1) + ',' + (cy + Math.sin(a) * ry * spike).toFixed(1));
      }
      return pts.join(' ');
    }
    var strokes = '';
    for (var i = 0; i < 26; i++) {                     // feather texture
      var a = -Math.PI * 0.95 + (i / 26) * Math.PI * 1.9, r1 = 110 + (i % 3) * 14, r2 = r1 + 26;
      strokes += '<path d="M' + (200 + Math.cos(a) * r1).toFixed(0) + ' ' + (205 + Math.sin(a) * r1 * 0.95).toFixed(0) + ' Q' + (200 + Math.cos(a + 0.06) * (r1 + 14)).toFixed(0) + ' ' + (205 + Math.sin(a + 0.06) * (r1 + 14)).toFixed(0) + ' ' + (200 + Math.cos(a + 0.02) * r2).toFixed(0) + ' ' + (205 + Math.sin(a + 0.02) * r2 * 0.95).toFixed(0) + '" />';
    }
    return '<svg viewBox="0 0 400 440" xmlns="http://www.w3.org/2000/svg">' +
      '<defs>' +
      '<radialGradient id="eh-iris" cx="45%" cy="40%"><stop offset="0" stop-color="#FFF4C0"/><stop offset=".65" stop-color="#E2C25C"/><stop offset="1" stop-color="#8A6A22"/></radialGradient>' +
      '<linearGradient id="eh-beak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE07A"/><stop offset=".5" stop-color="#F4B43A"/><stop offset="1" stop-color="#CF7F18"/></linearGradient>' +
      '<radialGradient id="eh-mouth" cx="50%" cy="25%"><stop offset="0" stop-color="#8A2228"/><stop offset="1" stop-color="#22070A"/></radialGradient>' +
      '<radialGradient id="eh-head" cx="50%" cy="38%"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".75" stop-color="#F0EDE5"/><stop offset="1" stop-color="#C9C3B8"/></radialGradient>' +
      '<clipPath id="eh-le"><path d="M108 194 Q130 178 168 199 Q142 214 110 202 Z"/></clipPath>' +
      '<clipPath id="eh-re"><path d="M292 194 Q270 178 232 199 Q258 214 290 202 Z"/></clipPath>' +
      '</defs>' +
      // shoulders
      '<path d="M0 440 L0 362 Q30 314 92 306 Q132 332 162 352 Q200 368 238 352 Q268 332 308 306 Q370 314 400 362 L400 440 Z" fill="#4E331C" stroke="#F3D58E" stroke-width="1.5"/>' +
      // feathered head
      '<polygon points="' + mane(200, 205, 148, 162, 120, 11) + '" fill="url(#eh-head)"/>' +
      '<g fill="none" stroke="#BDB7AB" stroke-width="2.2" stroke-linecap="round" opacity=".65">' + strokes + '</g>' +
      // eyes: narrow, tilted, glaring
      '<path d="M108 194 Q130 178 168 199 Q142 214 110 202 Z" fill="#2a1f10"/>' +
      '<g clip-path="url(#eh-le)"><circle cx="140" cy="198" r="13" fill="url(#eh-iris)"/><circle cx="143" cy="198" r="6.5" fill="#0d0904"/><circle cx="146" cy="195" r="2.2" fill="#fff"/></g>' +
      '<path d="M292 194 Q270 178 232 199 Q258 214 290 202 Z" fill="#2a1f10"/>' +
      '<g clip-path="url(#eh-re)"><circle cx="260" cy="198" r="13" fill="url(#eh-iris)"/><circle cx="257" cy="198" r="6.5" fill="#0d0904"/><circle cx="260" cy="195" r="2.2" fill="#fff"/></g>' +
      // heavy brow ridges sloping down to the beak
      '<path d="M88 168 Q140 156 188 208 L170 206 Q136 180 98 186 Z" fill="#E6E1D7"/><path d="M100 186 Q138 182 172 206" fill="none" stroke="#7E776A" stroke-width="3.5"/>' +
      '<path d="M312 168 Q260 156 212 208 L230 206 Q264 180 302 186 Z" fill="#E6E1D7"/><path d="M300 186 Q262 182 228 206" fill="none" stroke="#7E776A" stroke-width="3.5"/>' +
      // wide-open lower beak, mouth, tongue
      '<path d="M148 236 Q176 340 200 424 Q224 340 252 236 Q226 262 200 266 Q174 262 148 236 Z" fill="url(#eh-beak)" stroke="#B87416" stroke-width="2"/>' +
      '<path d="M163 248 Q184 330 200 394 Q216 330 237 248 Q216 270 200 273 Q184 270 163 248 Z" fill="url(#eh-mouth)"/>' +
      '<path d="M186 302 Q200 288 214 302 Q210 342 200 364 Q190 342 186 302 Z" fill="#B85C66"/>' +
      // gape corners
      '<path d="M150 236 Q152 214 162 196" fill="none" stroke="#E8A93A" stroke-width="5" stroke-linecap="round"/><path d="M250 236 Q248 214 238 196" fill="none" stroke="#E8A93A" stroke-width="5" stroke-linecap="round"/>' +
      // hooked upper beak + cere + nostrils + highlight
      '<path d="M162 190 Q170 166 200 164 Q230 166 238 190 Q244 222 228 248 Q216 268 206 294 Q200 302 195 290 Q190 266 176 246 Q156 222 162 190 Z" fill="url(#eh-beak)" stroke="#B87416" stroke-width="2.5"/>' +
      '<path d="M166 188 Q200 172 234 188" fill="none" stroke="#C98A20" stroke-width="3" opacity=".7"/>' +
      '<ellipse cx="186" cy="194" rx="5.5" ry="3" fill="#6B4410"/><ellipse cx="214" cy="194" rx="5.5" ry="3" fill="#6B4410"/>' +
      '<path d="M200 172 Q204 230 200 286" fill="none" stroke="#FFF2B8" stroke-width="4" opacity=".5" stroke-linecap="round"/>' +
      '</svg>';
  })();

  /* Songbird for Birdie — original drawing, side view facing right, with a fanned wing that flaps. */
  var SONGBIRD = (function () {
    var feathers = '';
    for (var i = 0; i < 10; i++) {                     // primaries + secondaries fanning back and up from the shoulder
      var ang = -158 + i * 11, len = 92 - Math.abs(i - 3) * 4;
      feathers += '<g transform="rotate(' + ang + ' 150 128)"><ellipse cx="' + (150 + len * 0.55) + '" cy="128" rx="' + (len * 0.55) + '" ry="9.5" fill="url(#sb-feather)" stroke="#55534A" stroke-width="2"/>' +
        '<line x1="152" y1="128" x2="' + (150 + len * 1.05) + '" y2="128" stroke="#6E6B5E" stroke-width="1.6"/></g>';
    }
    return '<svg viewBox="0 0 300 270" xmlns="http://www.w3.org/2000/svg">' +
      '<defs>' +
      '<linearGradient id="sb-feather" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8E8B78"/><stop offset=".35" stop-color="#E4E0CC"/><stop offset="1" stop-color="#C9C4AC"/></linearGradient>' +
      '<radialGradient id="sb-body" cx="55%" cy="45%"><stop offset="0" stop-color="#E8EC6A"/><stop offset=".7" stop-color="#B9C640"/><stop offset="1" stop-color="#7F8F2E"/></radialGradient>' +
      '</defs>' +
      // tail
      '<path d="M120 178 L74 258 L86 262 L102 230 L98 264 L110 264 L132 192 Z" fill="#3A3D44" stroke="#EDEBE0" stroke-width="1.5"/>' +
      '<path d="M100 236 L98 264" stroke="#F4F2EA" stroke-width="3"/>' +
      // far wing (small, behind)
      '<g class="sb-wing sb-wing-far"><path d="M150 126 Q120 70 96 64 Q118 96 140 134 Z" fill="#9A977F" opacity=".85"/></g>' +
      // body + belly
      '<ellipse cx="152" cy="152" rx="50" ry="36" transform="rotate(-24 152 152)" fill="url(#sb-body)"/>' +
      '<ellipse cx="160" cy="170" rx="24" ry="14" transform="rotate(-24 160 170)" fill="#EDEFE0" opacity=".7"/>' +
      // breast stripe
      '<path d="M196 130 Q186 160 170 192" fill="none" stroke="#1C1D24" stroke-width="9" stroke-linecap="round"/>' +
      // legs reaching forward
      '<path d="M170 182 L192 198 M192 198 L204 192 M192 198 L202 206 M192 198 L190 210" stroke="#5E6470" stroke-width="3.5" stroke-linecap="round" fill="none"/>' +
      // head: black cap, white cheek, eye, beak
      '<circle cx="203" cy="108" r="29" fill="#1C1D24"/>' +
      '<path d="M190 112 Q204 100 222 110 Q214 128 196 126 Z" fill="#F7F6F0"/>' +
      '<circle cx="214" cy="100" r="4.2" fill="#000"/><circle cx="215.5" cy="98.6" r="1.4" fill="#fff"/>' +
      '<path d="M228 104 L250 108 L228 113 Z" fill="#2B2C33"/>' +
      // near wing (fanned, flapping)
      '<g class="sb-wing sb-wing-near">' + feathers +
      '<path d="M138 140 Q150 112 176 118 Q170 136 150 146 Z" fill="#7C8C3A"/>' +
      '<path d="M146 132 Q156 120 170 122" fill="none" stroke="#2C2E26" stroke-width="3" stroke-linecap="round"/></g>' +
      '</svg>';
  })();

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
      // &logo=1 (or cream / gold / white): the Stein logo rests in the middle between animations and fades out while one plays
      var lg = (SF.params.get('logo') || '').toLowerCase();
      if (lg && lg !== '0') {
        var tone = { gold: 'gold', white: 'white' }[lg] || 'cream';
        var idle = document.createElement('div'); idle.className = 'fx-idle-logo';
        idle.style.backgroundImage = 'url("assets/stein-logo-' + tone + '.png")';
        root.insertBefore(idle, root.firstChild);
      }
    },
    kinds: Object.keys(KINDS),
    celebrate: function (kind, info) { if (KINDS[kind]) run(function () { return KINDS[kind](info || {}); }); },
    holeIntro: function (h, courseName, board) {
      run(function () {
        var rows = (board || []).map(function (b, i) {
          return '<tr><td class="n">' + b.pos + '</td><td>' + esc(b.name) + '</td><td class="n">' + b.total + '</td><td class="n">' + tpText(b.toPar) + '</td></tr>';
        }).join('');
        var c = el('card in-rise' + (rows ? ' with-board' : ''),
          '<div class="big">Hole ' + h.number + '</div>' +
          '<div class="meta">Par ' + h.par + (h.yards ? ' · ' + h.yards + ' yds' : '') + (h.strokeIndex ? ' · Hdcp ' + h.strokeIndex : '') + '</div>' +
          (courseName ? '<div class="course"></div>' : '') +
          (rows ? '<table class="standings hole-board">' + rows + '</table>' : ''));
        if (courseName) c.querySelector('.course').textContent = courseName;
        snd('hole'); return rows ? 7000 : 4500;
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
  function tpText(v) { return v == null ? '' : (v === 0 ? 'E' : (v > 0 ? '+' + v : String(v))); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

  /* ================= event handling for the animation layer ================= */
  var st = { matchId: null, course: null, hole: null, names: {}, clubs: {}, celebrated: {}, players: 0, score: {}, counted: {} };

  /* Standings on the hole intro, from hole 2 on, when more than one player is in the round.
     ?standings=0 turns it off. Sorted by score to par, then strokes; ties share a position (T2). */
  var BOARD_ON = SF.params.get('standings') !== '0';
  function board() {
    var ids = Object.keys(st.score).filter(function (id) { return st.score[id].total != null; });
    if (!BOARD_ON || ids.length < 2) return null;
    var list = ids.map(function (id) { var x = st.score[id]; return { name: st.names[id] || ('Player ' + id), toPar: x.toPar || 0, total: x.total }; });
    list.sort(function (a, b) { return a.toPar - b.toPar || a.total - b.total; });
    list.forEach(function (b, i) {
      var first = i; while (first > 0 && list[first - 1].toPar === b.toPar) first--;
      var tied = list.filter(function (o) { return o.toPar === b.toPar; }).length > 1;
      b.pos = (tied ? 'T' : '') + (first + 1);
    });
    return list;
  }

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
        if (!SF.inSession(d)) { st.score = {}; st.counted = {}; }
        (d.players || []).forEach(function (p) {
          st.names[p.playerId] = p.name; if (p.club) st.clubs[p.playerId] = p.club;
          if (p.totalStrokes != null) st.score[p.playerId] = { total: p.totalStrokes, toPar: p.toPar };
        });
        st.players = (d.players || []).length;
        break;
      case 'match.started':
        st.matchId = d.matchId; st.course = d.courseName; st.celebrated = {}; st.players = (d.playerIds || []).length;
        st.score = {}; st.counted = {};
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
        if (live) SF.fx.holeIntro(st.hole, d.holeNumber === 1 ? st.course : null, d.holeNumber > 1 ? board() : null);
        break;
      case 'score.updated': {
        if (d.holedOut && d.totalStrokes != null) {          // keep the running standings for the next hole intro
          var sc = st.score[d.playerId] || (st.score[d.playerId] = { total: null, toPar: 0 }), ck = d.holeNumber + '|' + d.playerId;
          sc.total = d.totalStrokes;
          if (!st.counted[ck] && d.grossToPar != null) { st.counted[ck] = d.grossToPar; sc.toPar = (sc.toPar || 0) + d.grossToPar; }
          else if (st.counted[ck] != null && d.grossToPar != null && st.counted[ck] !== d.grossToPar) { sc.toPar += d.grossToPar - st.counted[ck]; st.counted[ck] = d.grossToPar; }
        }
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
