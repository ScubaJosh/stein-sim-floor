/* Stein Sim Floor — picture tiles: strike map, spin axis ball, wind, fairways, greens, scorecard,
   plus the bar under the smash number. A first pass at each; artwork can be swapped (see
   assets/art/README.txt). Listens to the same events as the data tiles (wraps SF.data.handle). */
(function (SF) {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var TARGET = (SF.params.get('target') || 'left').toLowerCase();
  var ROTS = { up: 0, right: 90, down: 180, left: -90 };               // these tiles draw the target "up"
  var TROT = ROTS.hasOwnProperty(TARGET) ? ROTS[TARGET] : -90;
  var BASE = (function () {
    var cs = document.currentScript && document.currentScript.src;
    return cs ? cs.replace(/js\/graphics\.js(\?.*)?$/, '') : '';
  })();
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function kindOf(club) { return SF.visual ? SF.visual.headFor(club) : 'iron'; }

  /* ---------- what these tiles need to know ---------- */
  var g = { active: null, players: {}, hole: null, pin: null, wind: null };
  function P(id) { return g.players[id] || (g.players[id] = { club: null, hand: 'RH', ball: null, aim: null, card: {}, strikes: {} }); }
  function curP() { return g.active != null ? P(g.active) : null; }

  /* =====================================================================
     STRIKE MAP — face-on club with a dot where the ball was struck.
     Units are millimetres from the sweet spot (+X toe, +Y high), drawn toe RIGHT, top edge UP.
     Iron and wedge use Joshua's face pictures (assets/art/clubs/face/, toe right); the rest are drawn.
     sx/sy = sweet spot in picture pixels, ppm = picture pixels per millimetre.
     ===================================================================== */
  /* Face pictures, all stored TOE RIGHT, top edge UP. sx/sy = sweet spot in picture pixels, ppm = pixels per mm.
     assets/art/local/clubs/face/ is checked first: pictures kept on this computer only (not on GitHub).
     Then assets/art/clubs/face/ (Joshua's own iron and wedge art). Then a drawn face. */
  var FACE_LOCAL = {
    // Sweet spot = where the centre of gravity projects onto the face, not the middle of the grooves:
    // irons and wedges ~20 mm above the leading edge and a few mm toward the heel (the hosel's weight);
    // drivers near centre heel-to-toe and a little above the middle of the face; woods, hybrids and
    // putters near the middle.
    iron:   { w: 397, h: 218, sx: 237, sy: 141, ppm: 3.2 },
    wedge:  { w: 522, h: 330, sx: 315, sy: 227, ppm: 4.2 },
    driver: { w: 412, h: 210, sx: 225, sy: 116, ppm: 2.9 },
    wood:   { w: 631, h: 253, sx: 341, sy: 150, ppm: 5.0 },
    hybrid: { w: 494, h: 194, sx: 299, sy: 112, ppm: 4.4 },
    putter: { w: 640, h: 218, sx: 318, sy: 140, ppm: 5.4 }
  };
  var FACE_ART = {
    iron:  { w: 640, h: 238, sx: 395, sy: 132, ppm: 5.1 },
    wedge: { w: 640, h: 308, sx: 390, sy: 162, ppm: 5.0 }
  };
  var FACE_DRAWN = {   // outline in mm, sweet spot at 0,0 (SVG y is down, so "up" is negative)
    driver: 'M-52 -4 C -52 -26 -30 -30 0 -30 C 34 -30 56 -24 56 0 C 56 22 36 27 0 27 C -32 27 -52 20 -52 -4 Z',
    wood:   'M-44 -2 C -44 -19 -26 -22 0 -22 C 28 -22 46 -18 46 0 C 46 16 30 20 0 20 C -28 20 -44 14 -44 -2 Z',
    hybrid: 'M-38 -1 C -38 -15 -22 -18 0 -18 C 24 -18 40 -14 40 0 C 40 13 26 16 0 16 C -24 16 -38 11 -38 -1 Z',
    putter: 'M-52 -11 L 52 -11 Q 56 -11 56 -7 L 56 9 Q 56 12 52 12 L -52 12 Q -56 12 -56 9 L -56 -7 Q -56 -11 -52 -11 Z',
    iron:   'M-30 -16 L 24 -24 Q 40 -24 40 -8 L 38 14 Q 37 20 30 20 L -30 20 Q -36 20 -36 14 L -36 -10 Q -36 -15 -30 -16 Z',
    wedge:  'M-30 -18 L 22 -27 Q 42 -28 42 -6 L 38 16 Q 36 22 28 22 L -30 22 Q -36 22 -36 16 L -36 -12 Q -36 -17 -30 -18 Z'
  };
  var faceUse = {};   // kind -> { src, m }
  if (SF.params.get('clubart') !== '0') ['iron', 'wedge', 'driver', 'wood', 'hybrid', 'putter'].forEach(function (k) {
    function tryRepo() {
      if (!FACE_ART[k]) return;
      var r = new Image();
      r.onload = function () { if (!faceUse[k]) { faceUse[k] = { src: r.src, m: FACE_ART[k] }; renderStrike(); } };
      r.src = BASE + 'assets/art/clubs/face/' + k + '.png';
    }
    var im = new Image();
    im.onload = function () { faceUse[k] = { src: im.src, m: FACE_LOCAL[k] }; renderStrike(); };
    im.onerror = tryRepo;
    im.src = BASE + 'assets/art/local/clubs/face/' + k + '.png';
  });
  var KEEP = Math.max(1, Math.min(30, SF.num('keep', 10)));   // how many earlier strikes stay as faint dots
  function renderStrike() {
    var root = $('d-strike'); if (!root) return;
    var p = curP(), kind = kindOf(p && p.club);
    var list = (p && p.strikes[kind]) || [];
    var last = list[list.length - 1];
    // drawn toe-right, then mirrored for a right-hander so the face looks the way you see your own club (toe left)
    var lh = p && p.hand === 'LH';
    var s = '<svg class="gx-svg" viewBox="-80 -44 160 96" preserveAspectRatio="xMidYMid meet"><g transform="' + (lh ? '' : 'scale(-1 1)') + '">';
    var u = faceUse[kind];
    if (u) {
      var a = u.m;
      s += '<image href="' + u.src + '" x="' + (-a.sx / a.ppm).toFixed(2) + '" y="' + (-a.sy / a.ppm).toFixed(2) +
        '" width="' + (a.w / a.ppm).toFixed(2) + '" height="' + (a.h / a.ppm).toFixed(2) + '" preserveAspectRatio="none"/>';
    } else {
      s += '<path class="gx-face" d="' + FACE_DRAWN[kind] + '"/>';
      if (kind !== 'putter') for (var i = -3; i <= 3; i++) s += '<line class="gx-groove" x1="-26" x2="28" y1="' + (i * 4.2) + '" y2="' + (i * 4.2) + '"/>';
      else s += '<line class="gx-groove" x1="0" x2="0" y1="-11" y2="12" style="stroke-opacity:.7"/>';
    }
    s += '<line class="gx-cross" x1="-6" x2="6" y1="0" y2="0"/><line class="gx-cross" x1="0" x2="0" y1="-6" y2="6"/>';
    list.slice(0, -1).forEach(function (pt, i, arr) {
      s += '<circle class="gx-old" cx="' + pt[0] + '" cy="' + (-pt[1]) + '" r="2.6" style="opacity:' + (0.18 + 0.5 * (i + 1) / (arr.length + 1)).toFixed(2) + '"/>';
    });
    if (last) s += '<circle class="gx-hit" cx="' + last[0] + '" cy="' + (-last[1]) + '" r="4.2"/>';
    s += '</g>';
    var label;
    if (!last) label = p && p.noStrike ? 'No strike data from the launch monitor' : 'Strike';
    else {
      var x = last[0], y = last[1], parts = [];
      if (Math.abs(x) >= 1) parts.push((x > 0 ? 'Toe ' : 'Heel ') + Math.abs(x).toFixed(1) + ' mm');
      if (Math.abs(y) >= 1) parts.push((y > 0 ? 'High ' : 'Low ') + Math.abs(y).toFixed(1) + ' mm');
      label = parts.length ? parts.join(' · ') : 'Centred';
    }
    s += '<text class="gx-cap" x="0" y="46" text-anchor="middle">' + esc(label) + '</text></svg>';
    root.innerHTML = s;
  }
  function strikeFrom(d) {
    var c = d.club; if (!c) return;
    var p = P(d.playerId);
    if (c.impactPointXMm == null || (c.impactPointXMm === 0 && c.impactPointYMm === 0)) { p.noStrike = true; renderStrike(); return; }
    p.noStrike = false;
    var kind = kindOf(p.club), L = p.strikes[kind] || (p.strikes[kind] = []);
    if (L.length && L[L.length - 1].shot === d.shotId) return;
    var pt = [Math.max(-70, Math.min(70, c.impactPointXMm)), Math.max(-40, Math.min(40, c.impactPointYMm))]; pt.shot = d.shotId;
    L.push(pt); while (L.length > KEEP + 1) L.shift();
    renderStrike();
  }

  /* =====================================================================
     SPIN AXIS — a ball seen from behind, its stripes spinning around a tilted axis.
     Positive axis = tilted right (fades / slices for anyone; the API mirrors nothing).
     ===================================================================== */
  var spin = { axis: 0, rpm: 0, off: 0, t: null, raf: null };
  function buildSpin() {
    var root = $('d-spinaxis'); if (!root) return;
    var s = '<svg class="gx-svg" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid meet"><defs>' +
      '<radialGradient id="gx-ball" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#e3e1d8"/><stop offset="1" stop-color="#8f8d86"/></radialGradient>' +
      '<radialGradient id="gx-shade" cx="38%" cy="32%" r="72%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>' +
      '<pattern id="gx-dimples" width="16" height="14" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2.4" fill="#000" fill-opacity=".09"/><circle cx="12" cy="11" r="2.4" fill="#000" fill-opacity=".09"/></pattern>' +
      '<clipPath id="gx-clip"><circle cx="200" cy="200" r="130"/></clipPath></defs>' +
      '<g transform="translate(0 -6)"><circle cx="200" cy="200" r="130" fill="url(#gx-ball)"/>' +
      '<g clip-path="url(#gx-clip)"><g id="gx-tilt"><g id="gx-roll">';
    for (var i = -6; i <= 12; i++) s += '<rect x="40" y="' + (i * 52) + '" width="320" height="9" rx="4" class="gx-stripe"/>';
    s += '<rect x="40" y="-340" width="320" height="1100" fill="url(#gx-dimples)"/></g></g></g>' +
      '<circle cx="200" cy="200" r="130" fill="url(#gx-shade)"/>' +
      '<g id="gx-axis"><line x1="40" y1="200" x2="360" y2="200" class="gx-axisline"/><circle cx="40" cy="200" r="5" class="gx-axisend"/><circle cx="360" cy="200" r="5" class="gx-axisend"/></g>' +
      '<line x1="200" y1="56" x2="200" y2="344" class="gx-level"/></g>' +
      '<text class="gx-big" id="gx-spin-axis" x="200" y="34" text-anchor="middle">—</text>' +
      '<text class="gx-cap" id="gx-spin-rpm" x="200" y="388" text-anchor="middle"></text></svg>';
    root.innerHTML = s;
  }
  function renderSpin() {
    if (!$('gx-tilt')) return;
    var a = spin.axis || 0;
    $('gx-tilt').setAttribute('transform', 'rotate(' + a.toFixed(2) + ' 200 200)');
    $('gx-axis').setAttribute('transform', 'rotate(' + a.toFixed(2) + ' 200 200)');
    $('gx-spin-axis').textContent = spin.has ? 'Axis ' + Math.abs(a).toFixed(1) + '°' + (Math.abs(a) < 0.05 ? '' : (a > 0 ? ' R' : ' L')) : 'Spin axis';
    $('gx-spin-rpm').textContent = spin.has ? Math.round(spin.rpm).toLocaleString('en-US') + ' rpm' : '';
    if (!spin.raf) spin.raf = requestAnimationFrame(spinFrame);
  }
  function spinFrame(now) {
    var dt = spin.t ? Math.min(0.05, (now - spin.t) / 1000) : 0; spin.t = now;
    spin.off = (spin.off + dt * Math.min(spin.rpm, 12000) / 25) % 52;      // stripes drift down (backspin from behind)
    var r = $('gx-roll'); if (r) r.setAttribute('transform', 'translate(0 ' + spin.off.toFixed(2) + ')');
    spin.raf = requestAnimationFrame(spinFrame);
  }
  function spinFrom(d) {
    var m = d.measured || {};
    var back = d.backSpinRpm, side = d.sideSpinRpm;
    var axis = m.spinAxisDeg != null ? m.spinAxisDeg : (back ? Math.atan2(side || 0, back) * 180 / Math.PI : null);
    var tot = m.totalSpinRpm != null ? m.totalSpinRpm : (back != null ? Math.sqrt(back * back + (side || 0) * (side || 0)) : null);
    if (axis == null || tot == null) return;
    spin.axis = axis; spin.rpm = tot; spin.has = true; renderSpin();
  }

  /* =====================================================================
     WIND — arrow turned to the shot (the target points at your screen, ?target= like the path tile).
     The game gives a compass bearing; the shot's bearing comes from the ball and the aim marker (or the
     pin). If the arrow is off on your course, ?windturn=90 (or 180, -90) turns it.
     ===================================================================== */
  var WTURN = SF.num('windturn', 0);
  function bearing(a, b) { return (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI + 360) % 360; }   // x east, y north
  function renderWind() {
    var root = $('d-wind'); if (!root) return;
    var w = g.wind, p = curP();
    var s = '<svg class="gx-svg" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid meet">';
    if (!w || w.speed == null) { root.innerHTML = s + '<text class="gx-cap" x="200" y="210" text-anchor="middle">Wind</text></svg>'; return; }
    var mph = SF.mph(w.speed);
    var tgt = p && p.ball ? (p.aim || g.pin) : null;
    var rel = null, words = '';
    if (mph < 0.5) words = 'Calm';
    else if (tgt && p.ball) {
      rel = ((w.toward - bearing(p.ball, tgt) + WTURN) % 360 + 360) % 360;     // 0 = blowing at the target
      var r = rel * Math.PI / 180, along = Math.cos(r), across = Math.sin(r), out = [];
      if (along > 0.38) out.push('Helping'); else if (along < -0.38) out.push('Into');
      if (across > 0.38) out.push('L to R'); else if (across < -0.38) out.push('R to L');
      words = out.join(', ');
    } else {
      words = 'Toward ' + ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(w.toward / 45) % 8];
    }
    var C = 150;
    s += '<g transform="rotate(' + TROT + ' 200 ' + C + ')">' +
      '<circle cx="200" cy="' + C + '" r="120" class="gx-ring"/>' +
      '<line x1="200" y1="' + C + '" x2="200" y2="' + (C - 118) + '" class="gx-tline"/><polygon points="200,' + (C - 132) + ' 191,' + (C - 114) + ' 209,' + (C - 114) + '" class="gx-tdot"/>' +
      '<circle cx="200" cy="' + C + '" r="7" class="gx-tdot"/>';
    if (mph >= 0.5) {
      var ang = rel != null ? rel : w.toward;
      s += '<g transform="rotate(' + ang.toFixed(1) + ' 200 ' + C + ')"><line x1="200" y1="' + (C + 92) + '" x2="200" y2="' + (C - 60) + '" class="gx-wind"/>' +
        '<polygon points="200,' + (C - 96) + ' 178,' + (C - 54) + ' 222,' + (C - 54) + '" class="gx-windhead"/></g>';
    }
    s += '</g><text class="gx-big" x="200" y="342" text-anchor="middle">' + Math.round(mph) + '<tspan class="gx-unit" dx="10">mph</tspan></text>' +
      '<text class="gx-cap" x="200" y="388" text-anchor="middle">' + esc(words) + '</text></svg>';
    root.innerHTML = s;
  }

  /* =====================================================================
     FAIRWAYS and GREENS — one mark per hole: where the tee shot finished (a strip of fairway with the
     ball in it, left of it or right of it) and where the green was hit or missed.
     ===================================================================== */
  function holesOf(p) { return Object.keys(p.card).map(Number).sort(function (a, b) { return a - b; }).map(function (n) { var h = p.card[n]; h.n = n; return h; }); }
  function renderFir() {
    var root = $('d-fir'); if (!root) return;
    var p = curP(), hs = p ? holesOf(p).filter(function (h) { return h.fir && h.fir !== 'NotApplicable'; }) : [];
    var hit = hs.filter(function (h) { return h.fir === 'Fairway'; }).length;
    var n = Math.max(hs.length, 1), cw = Math.min(90, 900 / Math.max(n, 9));
    var W = Math.max(cw * hs.length, 360), s = '<svg class="gx-svg" viewBox="0 0 ' + W + ' 300" preserveAspectRatio="xMidYMid meet">';
    s += '<text class="gx-title" x="0" y="44">Fairways <tspan class="gx-num">' + (hs.length ? hit + '/' + hs.length : '—') + '</tspan></text>';
    hs.forEach(function (h, i) {
      var cx = i * cw + cw / 2;
      s += '<rect x="' + (cx - cw * 0.17) + '" y="90" width="' + (cw * 0.34) + '" height="150" rx="' + cw * 0.17 + '" class="gx-fairway"/>';
      var bx = h.fir === 'Left' ? cx - cw * 0.36 : h.fir === 'Right' ? cx + cw * 0.36 : cx;
      s += '<circle cx="' + bx + '" cy="150" r="' + cw * 0.12 + '" class="' + (h.fir === 'Fairway' ? 'gx-ok' : 'gx-miss') + '"/>';
      s += '<text class="gx-holeno" x="' + cx + '" y="282" text-anchor="middle">' + h.n + '</text>';
    });
    if (!hs.length) s += '<text class="gx-cap" x="0" y="160">Tee shots on par 4s and 5s show here</text>';
    root.innerHTML = s + '</svg>';
  }
  function renderGir() {
    var root = $('d-gir'); if (!root) return;
    var p = curP(), hs = p ? holesOf(p).filter(function (h) { return h.gir && h.gir !== 'NotApplicable'; }) : [];
    var hit = hs.filter(function (h) { return h.gir === 'Made'; }).length;
    var cw = Math.min(90, 900 / Math.max(hs.length, 9));
    var W = Math.max(cw * hs.length, 360), s = '<svg class="gx-svg" viewBox="0 0 ' + W + ' 300" preserveAspectRatio="xMidYMid meet">';
    s += '<text class="gx-title" x="0" y="44">Greens <tspan class="gx-num">' + (hs.length ? hit + '/' + hs.length : '—') + '</tspan></text>';
    hs.forEach(function (h, i) {
      var cx = i * cw + cw / 2, cy = 165, r = cw * 0.26, off = cw * 0.4;
      s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" class="gx-green"/>';
      var bx = cx, by = cy;
      if (h.gir === 'Left') bx -= off; else if (h.gir === 'Right') bx += off; else if (h.gir === 'Long') by -= off; else if (h.gir === 'Short') by += off;
      s += '<circle cx="' + bx + '" cy="' + by + '" r="' + cw * 0.1 + '" class="' + (h.gir === 'Made' ? 'gx-ok' : 'gx-miss') + '"/>';
      s += '<text class="gx-holeno" x="' + cx + '" y="282" text-anchor="middle">' + h.n + '</text>';
    });
    if (!hs.length) s += '<text class="gx-cap" x="0" y="160">Greens in regulation show here</text>';
    root.innerHTML = s + '</svg>';
  }

  /* =====================================================================
     SCORECARD — hole, par, score; circle = birdie (two = eagle or better), square = bogey (two = double+).
     ===================================================================== */
  function renderCard() {
    var root = $('d-card'); if (!root) return;
    var p = curP(), hs = p ? holesOf(p).filter(function (h) { return h.strokes != null; }) : [];
    var last = hs.length ? hs[hs.length - 1].n : 0, cur = g.hole ? g.hole.number : 0;
    var nHoles = Math.max(9, last, cur) > 9 ? 18 : 9;
    var rows = nHoles === 18 ? [[1, 9, 'Out'], [10, 18, 'In']] : [[1, 9, 'Tot']];
    var CW = 64, LW = 92, W = LW + CW * 10, RH = 58, BH = RH * 3 + 26;
    var s = '<svg class="gx-svg" viewBox="0 0 ' + W + ' ' + (BH * rows.length) + '" preserveAspectRatio="xMidYMid meet">';
    rows.forEach(function (rw, ri) {
      var y0 = ri * BH, parSum = 0, scSum = 0, any = false;
      ['Hole', 'Par', 'Score'].forEach(function (lab, li) { s += '<text class="gx-rowlab" x="0" y="' + (y0 + li * RH + 38) + '">' + lab + '</text>'; });
      for (var n = rw[0]; n <= rw[1]; n++) {
        var h = p && p.card[n], x = LW + (n - rw[0]) * CW + CW / 2;
        if (n === cur && !(h && h.strokes != null)) s += '<rect x="' + (x - CW / 2 + 3) + '" y="' + (y0 + 4) + '" width="' + (CW - 6) + '" height="' + (RH * 3 - 8) + '" rx="8" class="gx-now"/>';
        s += '<text class="gx-hno" x="' + x + '" y="' + (y0 + 38) + '" text-anchor="middle">' + n + '</text>';
        var par = h && h.par != null ? h.par : (n === cur && g.hole ? g.hole.par : null);
        if (par != null) { s += '<text class="gx-par" x="' + x + '" y="' + (y0 + RH + 38) + '" text-anchor="middle">' + par + '</text>'; }
        if (h && h.strokes != null) {
          any = true; scSum += h.strokes; parSum += h.par || 0;
          var diff = h.par != null ? h.strokes - h.par : 0, cy = y0 + RH * 2 + 26;
          if (diff <= -1) s += '<circle cx="' + x + '" cy="' + cy + '" r="22" class="gx-mark-good"/>';
          if (diff <= -2) s += '<circle cx="' + x + '" cy="' + cy + '" r="27" class="gx-mark-good"/>';
          if (diff >= 1) s += '<rect x="' + (x - 22) + '" y="' + (cy - 22) + '" width="44" height="44" class="gx-mark-bad"/>';
          if (diff >= 2) s += '<rect x="' + (x - 27) + '" y="' + (cy - 27) + '" width="54" height="54" class="gx-mark-bad"/>';
          s += '<text class="gx-score" x="' + x + '" y="' + (cy + 12) + '" text-anchor="middle">' + h.strokes + '</text>';
        }
      }
      var tx = LW + 9 * CW + CW / 2;
      s += '<text class="gx-hno gx-tot" x="' + tx + '" y="' + (y0 + 38) + '" text-anchor="middle">' + rw[2] + '</text>';
      if (any) {
        s += '<text class="gx-par" x="' + tx + '" y="' + (y0 + RH + 38) + '" text-anchor="middle">' + parSum + '</text>';
        s += '<text class="gx-score gx-tot" x="' + tx + '" y="' + (y0 + RH * 2 + 38) + '" text-anchor="middle">' + scSum + '</text>';
      }
      s += '<line x1="0" x2="' + W + '" y1="' + (y0 + RH + 4) + '" y2="' + (y0 + RH + 4) + '" class="gx-rule"/>';
    });
    root.innerHTML = s + '</svg>';
  }
  function renderRound() { renderFir(); renderGir(); renderCard(); }

  /* =====================================================================
     SMASH BAR — under the smash number: how close to a good smash for that club.
     ===================================================================== */
  function idealSmash(club) {
    if (!club || club === 'Putter') return null;
    if (club === 'Driver') return 1.50;
    if (/^Wood/.test(club)) return 1.48;
    if (/^Hybrid/.test(club)) return 1.45;
    var m = /^Iron(\d)/.exec(club);
    if (m) return +m[1] <= 5 ? 1.42 : +m[1] <= 7 ? 1.38 : 1.33;
    if (club === 'PitchingWedge') return 1.25;
    if (/Wedge$/.test(club)) return 1.20;
    return 1.38;
  }
  function smashBar(d) {
    var cell = $('c-smash'); if (!cell || SF.params.get('bar') === '0' || !d.club) return;
    var ideal = idealSmash(P(d.playerId).club), v = d.club.smashFactor;
    var bar = cell.querySelector('.gx-smashbar');
    if (!bar) { bar = document.createElement('div'); bar.className = 'gx-smashbar'; bar.innerHTML = '<i></i><b></b><span></span>'; cell.appendChild(bar); }
    if (ideal == null || v == null) { bar.style.display = 'none'; return; }
    bar.style.display = '';
    var lo = ideal - 0.3, pct = Math.max(0, Math.min(1, (v - lo) / (ideal + 0.06 - lo)));
    var tick = (ideal - lo) / (ideal + 0.06 - lo);
    bar.querySelector('i').style.width = (pct * 100).toFixed(1) + '%';
    bar.querySelector('b').style.left = (tick * 100).toFixed(1) + '%';
    bar.querySelector('span').textContent = 'Good ' + ideal.toFixed(2);
    bar.classList.toggle('good', v >= ideal - 0.03);
  }

  /* ---------- events ---------- */
  function cardRow(p, n) { return p.card[n] || (p.card[n] = {}); }
  function handle(ev, d) {
    var p;
    switch (ev) {
      case 'state.snapshot':
        if (!d.session || (!d.session.matchActive && !d.course)) { g = { active: null, players: {}, hole: null, pin: null, wind: g.wind }; break; }
        if (d.hole) { g.hole = { number: d.hole.number, par: d.hole.par }; if (d.hole.pin) g.pin = d.hole.pin; }
        if (d.turn && d.turn.activeShooterId != null) g.active = d.turn.activeShooterId;
        (d.players || []).forEach(function (x) { p = P(x.playerId); p.club = x.club; p.hand = x.handedness || p.hand; p.ball = x.ball || p.ball; p.aim = x.aim; });
        (d.scorecard || []).forEach(function (sc) {
          var cp = P(sc.playerId);
          (sc.holes || []).forEach(function (h) { cp.card[h.holeNumber] = { par: h.par, strokes: h.strokes, fir: h.fairwayInRegulation, gir: h.greenInRegulation }; });
        });
        if (d.settings && d.settings.conditions) g.wind = { speed: d.settings.conditions.windSpeedMs, toward: d.settings.conditions.windTowardDeg };
        renderRound(); renderWind(); renderStrike();
        break;
      case 'match.started': case 'match.settings_changed':
        if (d.settings && d.settings.conditions) { g.wind = { speed: d.settings.conditions.windSpeedMs, toward: d.settings.conditions.windTowardDeg }; renderWind(); }
        break;
      case 'hole.started': g.hole = { number: d.holeNumber, par: d.par }; if (d.pin) g.pin = d.pin; renderCard(); renderWind(); break;
      case 'turn.changed': g.active = d.currentPlayerId; renderRound(); renderStrike(); renderWind(); break;
      case 'player.joined': P(d.playerId).hand = d.handedness || P(d.playerId).hand; break;
      case 'shot.initialized':
        g.active = d.playerId; p = P(d.playerId); if (d.club) p.club = d.club; if (d.ballLocation) p.ball = d.ballLocation;
        renderStrike(); renderWind();
        break;
      case 'player.club_changed': P(d.playerId).club = d.current; renderStrike(); break;
      case 'shot.launched': spinFrom(d); if (d.club) { strikeFrom(d); smashBar(d); } break;
      case 'shot.completed':
        p = P(d.playerId); if (d.end) p.ball = d.end;
        if (d.club) { strikeFrom(d); smashBar(d); }
        break;
      case 'hole.completed':
        (d.results || []).forEach(function (r) {
          var row = cardRow(P(r.playerId), d.holeNumber);
          row.strokes = r.holeStrokes; if (row.par == null && g.hole && g.hole.number === d.holeNumber) row.par = g.hole.par;
          if (r.fairwayInRegulation !== undefined) row.fir = r.fairwayInRegulation;
          if (r.greenInRegulation !== undefined) row.gir = r.greenInRegulation;
        });
        renderRound();
        break;
      case 'score.updated':
        if (d.final && d.holeNumber != null) {
          var row = cardRow(P(d.playerId), d.holeNumber);
          row.strokes = d.holeStrokes; if (row.par == null && g.hole && g.hole.number === d.holeNumber) row.par = g.hole.par;
          if (d.fairwayInRegulation !== undefined) row.fir = d.fairwayInRegulation;
          if (d.greenInRegulation !== undefined) row.gir = d.greenInRegulation;
          renderRound();
        }
        break;
      case 'context.invalidated': g = { active: null, players: {}, hole: null, pin: null, wind: null }; renderRound(); renderWind(); renderStrike(); break;
    }
  }

  // start: draw empty states, then listen to everything the data tiles hear
  buildSpin(); renderSpin(); renderStrike(); renderWind(); renderRound();
  if (SF.data && SF.data.handle) {
    var orig = SF.data.handle;
    SF.data.handle = function (ev, d, meta) { orig(ev, d, meta); try { handle(ev, d); } catch (e) { console.error('[stein-floor] graphics', e); } };
  }
  SF.gfx = { handle: handle, idealSmash: idealSmash };
})(window.SF = window.SF || {});
