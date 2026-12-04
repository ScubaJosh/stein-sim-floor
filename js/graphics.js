/* Stein Sim Floor — picture tiles: strike map, spin axis ball, wind, fairways, greens, scorecard,
   plus the bar under the smash number. A first pass at each; artwork can be swapped (see
   assets/art/README.txt). Listens to the same events as the data tiles (wraps SF.data.handle). */
(function (SF) {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var TARGET = (SF.params.get('target') || 'right').toLowerCase();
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
  // The club in hand by type: the bag entry for the held club id wins (on the range Pureplay can keep
  // updating the id while players[].club lags), then the club field.
  function clubOf(p) {
    if (!p) return null;
    if (p.bag && p.clubId) for (var i = 0; i < p.bag.length; i++) if (p.bag[i].clubId === p.clubId && p.bag[i].type) return p.bag[i].type;
    return p.club;
  }
  function curP() {
    if (g.active != null) return P(g.active);
    var ids = Object.keys(g.players);
    return ids.length === 1 ? g.players[ids[0]] : null;
  }

  /* =====================================================================
     STRIKE MAP — face-on club with a dot where the ball was struck.
     Units are millimetres from the sweet spot (+X toe, +Y high), drawn toe RIGHT, top edge UP.
     Iron and wedge use Joshua's face pictures (assets/art/clubs/face/, toe right); the rest are drawn.
     sx/sy = sweet spot in picture pixels, ppm = picture pixels per millimetre.
     ===================================================================== */
  /* Face pictures (Joshua's photos of his own clubs), all stored TOE RIGHT, top edge UP.
     sx/sy = sweet spot in picture pixels, ppm = pixels per mm. assets/art/local/clubs/face/ (kept off
     GitHub) overrides assets/art/clubs/face/ when the address has &local=1; with neither, a drawn face.
     Sweet spot = where the centre of gravity projects onto the face, not the middle of the grooves:
     irons and wedges ~20 mm above the leading edge and a few mm toward the heel (the hosel's weight);
     drivers near centre heel-to-toe and a little above the middle of the face; woods, hybrids and
     putters near the middle. */
  var FACE = {
    iron:   { w: 397, h: 218, sx: 237, sy: 141, ppm: 3.2 },
    wedge:  { w: 522, h: 330, sx: 315, sy: 227, ppm: 4.2 },
    driver: { w: 412, h: 210, sx: 225, sy: 116, ppm: 2.9 },
    wood:   { w: 631, h: 253, sx: 341, sy: 150, ppm: 5.0 },
    hybrid: { w: 494, h: 194, sx: 299, sy: 112, ppm: 4.4 },
    putter: { w: 640, h: 218, sx: 318, sy: 140, ppm: 5.4 }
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
  if (SF.params.get('clubart') !== '0') Object.keys(FACE).forEach(function (k) {
    var tries = (SF.params.get('local') === '1' ? ['assets/art/local/clubs/face/'] : []).concat(['assets/art/clubs/face/']);
    (function next() {
      if (!tries.length) return;
      var im = new Image();
      im.onload = function () { faceUse[k] = { src: im.src, m: FACE[k] }; renderStrike(); };
      im.onerror = next;
      im.src = BASE + tries.shift() + k + '.png';
    })();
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
  /* ?windmirror=1 flips the crosswind (arrow and words) if the sim reports it the other way round;
     ?mirror=1 flips only the drawing, for a projector image that is flipped. */
  var WMIRROR = SF.params.get('windmirror') === '1', DMIRROR = SF.params.get('mirror') === '1';
  /* ?windflip=1 swaps helping and into (mirrors the arrow across the line that crosses the target line);
     windmirror=1 swaps L to R and R to L (mirrors it across the target line). Both together turn it 180°. */
  var WFLIP = SF.params.get('windflip') === '1';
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
      // Matched to Pureplay's own wind arrow on Joshua's floor (2.4 with windmirror=1&windturn=90 read right):
      // the wind angle runs the other way round from the ball-to-aim bearing, so mirror it and turn it 270°.
      rel = ((270 - (w.toward - bearing(p.ball, tgt)) + WTURN) % 360 + 360) % 360;     // 0 = blowing at the target
      if (WMIRROR) rel = (360 - rel) % 360;
      if (WFLIP) rel = ((180 - rel) % 360 + 360) % 360;
      var r = rel * Math.PI / 180, along = Math.cos(r), across = Math.sin(r), out = [];
      if (along > 0.38) out.push('Helping'); else if (along < -0.38) out.push('Into');
      if (across > 0.38) out.push('L to R'); else if (across < -0.38) out.push('R to L');
      words = out.join(', ');
    } else {
      words = 'Toward ' + ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(w.toward / 45) % 8];
    }
    var C = 150;
    // Without the ball and aim positions (Pureplay keeps world positions for approved apps since its
    // 2026-12-04 update) the wind can't be turned to the shot: show it on a compass instead, N at the top.
    var compass = rel == null;
    s += '<g transform="rotate(' + (compass ? 0 : TROT) + ' 200 ' + C + ')">' +
      '<circle cx="200" cy="' + C + '" r="120" class="gx-ring"/>' +
      (compass ? '<text x="200" y="' + (C - 96) + '" text-anchor="middle" class="gx-cap">N</text>'
               : '<line x1="200" y1="' + C + '" x2="200" y2="' + (C - 118) + '" class="gx-tline"/><polygon points="200,' + (C - 132) + ' 191,' + (C - 114) + ' 209,' + (C - 114) + '" class="gx-tdot"/>') +
      '<circle cx="200" cy="' + C + '" r="7" class="gx-tdot"/>';
    if (mph >= 0.5) {
      var ang = rel != null ? rel : w.toward;
      if (DMIRROR) ang = (360 - ang) % 360;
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


  /* =====================================================================
     GAUGE — a sports-car dial (classic yellow face, warmed toward Stein gold) with a digital readout
     in the middle. ?speed=ball (default) | club | raw (before the lie penalty) | smash.
     ?face=black for a black face. The scale fits the club; the red zone is the top 15% (?red=80 moves it);
     a mark on the rim shows your best this session with that club. ?best=keep remembers bests on this computer.
     ===================================================================== */
  var GKIND = (window.STEIN_GAUGE || SF.params.get('speed') || 'ball').toLowerCase();
  var GFACE = (SF.params.get('face') || 'yellow').toLowerCase();
  var GLABEL = { ball: 'Ball speed', club: 'Club speed', raw: 'Raw ball speed', smash: 'Smash' }[GKIND] || 'Ball speed';
  var A0 = 135, SWEEP = 270;                                    // degrees: 0 at bottom-left, max at bottom-right
  function gScale(club) {
    var k = kindOf(club), ironN = /^Iron(\d)/.exec(club || '');
    // Smash tops out at 1.5 in real life; 1.5-1.6 is misread territory, so that's the red rim.
    if (GKIND === 'smash') return { min: 1.0, max: 1.6, major: 0.1, minor: 0.02, dp: 2, red: 1.5 };
    var ball = GKIND !== 'club';
    var max = { driver: ball ? 200 : 125, wood: ball ? 175 : 125, hybrid: ball ? 175 : 120, iron: ball ? 150 : 110, wedge: ball ? 125 : 100, putter: ball ? 20 : 15 }[k] || (ball ? 175 : 120);
    if (k === 'iron' && ironN && +ironN[1] >= 8) max = ball ? 125 : 100;
    if (k === 'putter') return { min: 0, max: max, major: ball ? 2 : 3, minor: ball ? 0.5 : 1, dp: 1 };
    // Ball speed starts at 25 mph so the numbers can spread out; anything slower shows in the readout only.
    if (ball) return { min: 25, max: max, major: 25, minor: 5, dp: 1 };
    return { min: 0, max: max, major: max === 125 ? 25 : 20, minor: 5, dp: 1 };
  }
  var gs = { club: null, val: 0, shown: 0, vel: 0, target: 0, raf: null, best: {}, scale: gScale(null), newBest: 0 };
  try { if (SF.params.get('best') === 'keep') gs.best = JSON.parse(localStorage.getItem('sf-best-' + GKIND) || '{}'); } catch (e) {}
  function gAng(v) { var sc = gs.scale; return A0 + SWEEP * Math.max(0, Math.min(1.04, (v - sc.min) / (sc.max - sc.min))); }
  function pol(r, a) { var t = a * Math.PI / 180; return [200 + r * Math.cos(t), 200 + r * Math.sin(t)]; }
  function arc(r, a1, a2) {
    var p1 = pol(r, a1), p2 = pol(r, a2);
    return 'M' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2) + ' A' + r + ' ' + r + ' 0 ' + (a2 - a1 > 180 ? 1 : 0) + ' 1 ' + p2[0].toFixed(2) + ' ' + p2[1].toFixed(2);
  }
  function buildGauge() {
    var root = $('d-gauge'); if (!root) return;
    var sc = gs.scale, black = GFACE === 'black';
    var best = gs.best[gs.club || '-'];
    var s = '<svg class="gx-svg gx-gauge' + (black ? ' black' : '') + '" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid meet"><defs>' +
      '<radialGradient id="gg-face" cx="50%" cy="42%" r="62%">' + (black
        ? '<stop offset="0" stop-color="#2a2925"/><stop offset=".75" stop-color="#151513"/><stop offset="1" stop-color="#0b0b0a"/>'
        : '<stop offset="0" stop-color="#FBE08A"/><stop offset=".55" stop-color="#EEC453"/><stop offset=".9" stop-color="#D2A23E"/><stop offset="1" stop-color="#B8892F"/>') + '</radialGradient>' +
      '<linearGradient id="gg-chrome" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f4f2"/><stop offset=".45" stop-color="#8d8f93"/><stop offset=".55" stop-color="#5d5f63"/><stop offset="1" stop-color="#d9dadc"/></linearGradient>' +
      '<linearGradient id="gg-needle" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8f0c14"/><stop offset=".5" stop-color="#E3262E"/><stop offset="1" stop-color="#8f0c14"/></linearGradient>' +
      '<filter id="gg-shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="2" dy="3" stdDeviation="2.5" flood-opacity=".45"/></filter>' +
      '<filter id="gg-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';
    // bezel: chrome, black, a thin Stein-gold ring, then the face
    s += '<circle cx="200" cy="200" r="198" fill="url(#gg-chrome)"/><circle cx="200" cy="200" r="189" fill="#0c0c0b"/>' +
      '<circle cx="200" cy="200" r="183" fill="none" stroke="#D9B46A" stroke-width="2.5"/><circle cx="200" cy="200" r="179" fill="url(#gg-face)"/>';
    // red zone: the top of the scale, like a real tach
    var redFrom = SF.params.has('red') || sc.red == null ? sc.min + (sc.max - sc.min) * (SF.num('red', 85) / 100) : sc.red;
    s += '<path d="' + arc(160, gAng(redFrom), A0 + SWEEP) + '" class="gg-red"/>';
    // ticks and numbers
    var ink = black ? '#EEECE2' : '#141412';
    for (var v = sc.min; v <= sc.max + 1e-9; v += sc.minor) {
      var major = Math.abs((v - sc.min) / sc.major - Math.round((v - sc.min) / sc.major)) < 1e-6;
      var half = !major && Math.abs((v - sc.min) / (sc.major / 2) - Math.round((v - sc.min) / (sc.major / 2))) < 1e-6;
      var a = gAng(v), p1 = pol(172, a), p2 = pol(major ? 142 : half ? 154 : 160, a);
      var hot = v >= redFrom - 1e-9;
      s += '<line x1="' + p1[0].toFixed(1) + '" y1="' + p1[1].toFixed(1) + '" x2="' + p2[0].toFixed(1) + '" y2="' + p2[1].toFixed(1) +
        '" stroke="' + (hot && !major ? '#B3121C' : ink) + '" stroke-width="' + (major ? 8 : half ? 4.5 : 3) + '" stroke-linecap="butt"/>';
      if (major) {
        var pn = pol(118, a), txt = sc.dp === 2 ? v.toFixed(1) : (sc.max <= 20 ? String(Math.round(v)) : String(Math.round(v)));
        s += '<text x="' + pn[0].toFixed(1) + '" y="' + (pn[1] + 12).toFixed(1) + '" text-anchor="middle" class="gg-num' + (hot ? ' hot' : '') + '">' + txt + '</text>';
      }
    }
    // Stein mark and the label
    s += '<image href="' + BASE + 'assets/stein-logo-' + (black ? 'gold' : 'white') + '.png" x="172" y="280" width="56" height="34.8" class="gg-logo' + (black ? '' : ' ink') + '"/>';
    s += '<text x="200" y="336" text-anchor="middle" class="gg-label">' + esc(GLABEL) + '</text>';
    s += '<text x="200" y="357" text-anchor="middle" class="gg-unit">' + (GKIND === 'smash' ? '' : 'mph') + '</text>';
    // best-of-session mark
    if (best != null) { var bp = pol(182, gAng(best)), bi = pol(160, gAng(best));
      s += '<line id="gg-best" x1="' + bp[0].toFixed(1) + '" y1="' + bp[1].toFixed(1) + '" x2="' + bi[0].toFixed(1) + '" y2="' + bi[1].toFixed(1) + '" class="gg-best"/>'; }
    // needle (outer pointer, its ring rotates around the readout) and the readout
    s += '<g id="gg-ptr" filter="url(#gg-shadow)"><path d="M 254 200 L 350 192 L 366 200 L 350 208 Z" fill="url(#gg-needle)" stroke="#5e070c" stroke-width="1.5"/>' +
      '<path d="M 146 200 L 120 193 L 120 207 Z" fill="#8f0c14"/>' +
      '<circle cx="200" cy="200" r="58" fill="none" stroke="url(#gg-chrome)" stroke-width="8"/><circle cx="258" cy="200" r="8" fill="#E3262E" stroke="#5e070c" stroke-width="1.5"/></g>' +
      '<circle cx="200" cy="200" r="53" class="gg-disc"/>' +
      '<text id="gg-read" x="200" y="213" text-anchor="middle" class="gg-read">' + (gs.has ? gs.shown.toFixed(sc.dp) : '—') + '</text>' +
      '<text id="gg-note" x="200" y="234" text-anchor="middle" class="gg-note">' + (best != null ? 'Best ' + best.toFixed(sc.dp) : '') + '</text>';
    root.innerHTML = s + '</svg>';
    gNeedle();
  }
  function gNeedle() {
    var n = $('gg-ptr'); if (!n) return;
    n.setAttribute('transform', 'rotate(' + gAng(gs.shown).toFixed(2) + ' 200 200)');
    var r = $('gg-read'); if (r && gs.has) r.textContent = gs.target.toFixed(gs.scale.dp);   // the number shows at once; only the needle swings
  }
  function gStep(now) {
    var dt = gs.t ? Math.min(0.033, (now - gs.t) / 1000) : 0.016; gs.t = now;
    var span = gs.scale.max - gs.scale.min;
    var k = 160, c = 17;                                        // a stiff spring: whips up, overshoots a touch, settles in about half a second
    var acc = k * (gs.target - gs.shown) - c * gs.vel;
    gs.vel += acc * dt; gs.shown += gs.vel * dt;
    gNeedle();
    if (Math.abs(gs.target - gs.shown) < span * 0.0005 && Math.abs(gs.vel) < span * 0.002) {
      gs.shown = gs.target; gs.vel = 0; gNeedle(); gs.raf = null; gs.t = null;
      var r = $('gg-read'); if (r && gs.has) r.textContent = gs.target.toFixed(gs.scale.dp);
      return;
    }
    gs.raf = requestAnimationFrame(gStep);
  }
  function gSet(v) {
    gs.target = v; var r = $('gg-read'); if (r) r.textContent = v.toFixed(gs.scale.dp);
    if (!gs.raf) { gs.t = null; gs.raf = requestAnimationFrame(gStep); }
  }
  /* A new club rescales the dial but keeps the last reading up until the next shot: on the range Pureplay
     sets up the next ball (and its club) a moment after a shot, which used to wipe the reading at once. */
  // Never peg the needle on a wrong guess of the club: a reading past the top of the dial picks the next
  // bigger scale (ball up to 200 mph, club up to 125).
  function fitScale(v) {
    if (v == null || v <= gs.scale.max || GKIND === 'smash') return;
    // Ball speed never needs more than 200 mph and club speed 125: those are the biggest dials.
    var steps = GKIND === 'smash' ? [gScale(null)] :
      (GKIND === 'club' ? [100, 110, 120, 125].map(function (m) { return { min: 0, max: m, major: m === 125 ? 25 : 20, minor: 5, dp: 1 }; })
                        : [125, 150, 175, 200].map(function (m) { return { min: 25, max: m, major: 25, minor: 5, dp: 1 }; }));
    for (var i = 0; i < steps.length; i++) if (v <= steps[i].max) { gs.scale = steps[i]; return; }
    gs.scale = steps[steps.length - 1];
  }
  function gaugeClub(club) {
    if (!club && gs.scale) return;
    if (club === gs.club && gs.scale) return;
    gs.club = club; gs.scale = gScale(club);
    if (gs.has) { fitScale(gs.target); gs.shown = gs.target; gs.vel = 0; }
    else { gs.shown = gs.scale.min; gs.target = gs.scale.min; gs.vel = 0; }
    buildGauge();
  }
  function gaugeShot(d, p, meta) {
    if (!$('d-gauge')) return;
    var v = null, m = d.measured || {}, c = d.club || {};
    if (GKIND === 'ball') v = d.ballSpeedMs != null ? SF.mph(d.ballSpeedMs) : null;
    else if (GKIND === 'raw') v = m.ballSpeedMs != null ? SF.mph(m.ballSpeedMs) : (d.ballSpeedMs != null ? SF.mph(d.ballSpeedMs) : null);
    else if (GKIND === 'club') v = c.headSpeedMs != null ? SF.mph(c.headSpeedMs) : null;
    else if (GKIND === 'smash') v = c.smashFactor != null ? c.smashFactor : null;
    if (v == null) return;
    if (gs.lastShot === d.shotId + ':' + GKIND && gs.has) return;
    gs.lastShot = d.shotId + ':' + GKIND;
    gaugeClub(clubOf(p));
    var key = gs.club || '-', prev = gs.best[key], isBest = prev == null || v > prev;
    if (isBest) { gs.best[key] = v; try { if (SF.params.get('best') === 'keep') localStorage.setItem('sf-best-' + GKIND, JSON.stringify(gs.best)); } catch (e) {} }
    fitScale(v);
    var startFrom = gs.scale.min;
    buildGauge();                                             // red zone / best mark follow the new best
    gs.has = true; gs.shown = startFrom; gs.vel = 0; gNeedle();
    gSet(v);
    var note = $('gg-note');
    if (note) {
      if (isBest && prev != null) {
        note.textContent = 'New best!'; note.classList.add('hot'); var bm = $('gg-best'); if (bm) bm.classList.add('flash');
        if (SF.sound && SF.sound.rev && !(meta && meta.replay)) SF.sound.rev();          // a V12 blip; &sound=0 turns it off
        if (!(meta && meta.replay)) {                         // the dial that set the best glows while the rev plays
          var gr = $('d-gauge'); gr.classList.remove('revving'); void gr.offsetWidth; gr.classList.add('revving');
          clearTimeout(gs.revT); gs.revT = setTimeout(function () { gr.classList.remove('revving'); }, 3200);
        }
      }
      else note.textContent = 'Best ' + gs.best[key].toFixed(gs.scale.dp);
    }
  }

  /* ---------- events ---------- */
  function cardRow(p, n) { return p.card[n] || (p.card[n] = {}); }
  function handle(ev, d, meta) {
    var p;
    switch (ev) {
      case 'state.snapshot':
        if (!SF.inSession(d)) { g = { active: null, players: {}, hole: null, pin: null, wind: g.wind }; break; }
        if (d.hole) { g.hole = { number: d.hole.number, par: d.hole.par }; if (d.hole.pin) g.pin = d.hole.pin; }
        if (d.turn && d.turn.activeShooterId != null) g.active = d.turn.activeShooterId;
        (d.players || []).forEach(function (x) { p = P(x.playerId); p.club = x.club; if (x.bag) p.bag = x.bag; if (x.clubId !== undefined) p.clubId = x.clubId; p.hand = x.handedness || p.hand; p.ball = x.ball || p.ball; p.aim = x.aim; });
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
        if (d.clubId !== undefined) p.clubId = d.clubId; renderStrike(); renderWind(); if (clubOf(p) !== gs.club) gaugeClub(clubOf(p));
        break;
      case 'player.club_changed': P(d.playerId).club = d.current; if (d.currentClubId !== undefined) P(d.playerId).clubId = d.currentClubId; renderStrike(); if (d.playerId === g.active || g.active == null) gaugeClub(clubOf(P(d.playerId))); break;
      case 'shot.launched': spinFrom(d); gaugeShot(d, P(d.playerId), meta); if (d.club) { strikeFrom(d); smashBar(d); } break;
      case 'shot.completed':
        p = P(d.playerId); if (d.end) p.ball = d.end;
        if (d.club) { strikeFrom(d); smashBar(d); gaugeShot(d, p, meta); }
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
  buildSpin(); renderSpin(); renderStrike(); renderWind(); renderRound(); buildGauge();
  if (SF.data && SF.data.handle) {
    var orig = SF.data.handle;
    SF.data.handle = function (ev, d, meta) { orig(ev, d, meta); try { handle(ev, d, meta); } catch (e) { console.error('[stein-floor] graphics', e); } };
  }
  SF.gfx = { handle: handle, idealSmash: idealSmash };
})(window.SF = window.SF || {});
