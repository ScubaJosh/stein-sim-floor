/* Stein Sim Floor — data panel: club at address, then ball and shot numbers. */
(function (SF) {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var NOOP = { textContent: '', innerHTML: '', style: {}, className: '', classList: { add: function () {}, remove: function () {}, toggle: function () {} }, querySelector: function () { return null; } };
  var el = function (id) { return $(id) || NOOP; };   // pages that show only some tiles simply skip the rest
  function setStale(on) {
    el('d-grid').classList.toggle('stale', on);
    Array.prototype.forEach.call(document.querySelectorAll('.cell'), function (c) { c.classList.toggle('stale', on); });
  }
  var st = { hole: null, players: {}, active: null, stroke: null, multi: false, remaining: [], order: [] };

  function player(id) { return st.players[id] || (st.players[id] = { name: null, club: null, clubId: null, bag: null, distM: null, lie: null, ud: null, lr: null, hand: 'RH' }); }
  function cur() {
    if (st.active != null) return player(st.active);
    var ids = Object.keys(st.players);                 // on the range there may be no turn: one player is "the" player
    return ids.length === 1 ? st.players[ids[0]] : null;
  }
  function fmt(v, dp) { return v == null || !isFinite(v) ? '—' : (dp ? v.toFixed(dp) : Math.round(v).toLocaleString('en-US')); }
  var CLUB_TYPE = /^(Driver|Putter|Wood[2-9]|Hybrid[2-9]|Iron[1-9]|PitchingWedge|GapWedge|SandWedge|LobWedge)$/;
  function clubLabel(p) {
    if (!p) return '—';
    var held = null;
    if (p.bag && p.clubId) { for (var i = 0; i < p.bag.length; i++) if (p.bag[i].clubId === p.clubId) held = p.bag[i]; }
    if (held && held.name && !/mode/i.test(held.name)) return held.name;
    if (CLUB_TYPE.test(p.club || '')) return SF.clubName(p.club);
    if (held && CLUB_TYPE.test(held.type || '')) return SF.clubName(held.type);
    return '—';                                        // anything outside Pureplay's club list is not a club
  }
  // Feet only on the green; everywhere else (fringe and chip shots included) yards. Before Pureplay
  // has said where the ball lies, fall back to "within 20 m".
  function onGreen(p) { return !!p && (p.lie ? p.lie === 'Green' : (p.distM != null && p.distM < 20)); }

  /* ---------- top + address section ---------- */
  function renderAddress() {
    var h = st.hole, p = cur();
    el('d-hole').textContent = h ? ('Hole ' + h.number + ' · Par ' + h.par + (h.yards ? ' · ' + h.yards + ' yds' : '')) : 'Stein Golf';
    var right = [];
    if (st.multi && p && p.name) right.push(p.name);
    if (st.stroke) right.push('Shot ' + st.stroke);
    el('d-shot').textContent = right.join(' · ');
    el('d-club').textContent = clubLabel(p);

    var pin = el('d-pin');
    if (p && p.distM === 0) pin.innerHTML = 'In the cup';
    else if (p && p.distM != null) {
      pin.innerHTML = onGreen(p) ? fmt(SF.ft(p.distM)) + '<small>FT TO CUP</small>' : fmt(SF.yd(p.distM)) + '<small>YDS TO PIN</small>';
    } else pin.innerHTML = '';

    var lie = [];
    if (p && p.lie) lie.push('<b>' + esc(p.lie.replace(/([a-z])([A-Z])/g, '$1 $2')) + '</b>');
    if (p && p.ud != null && Math.abs(p.ud) >= 0.5) lie.push((p.ud > 0 ? '↗ Uphill ' : '↘ Downhill ') + Math.abs(p.ud).toFixed(1) + '°');
    if (p && p.lr != null && Math.abs(p.lr) >= 0.5) {
      // >0 means ground rises to the right of the target line; for a right-hander that's ball above feet
      var above = (p.lr > 0) === (p.hand !== 'LH');
      lie.push('Ball ' + (above ? 'above' : 'below') + ' feet ' + Math.abs(p.lr).toFixed(1) + '°');
    }
    el('d-lie').innerHTML = lie.join(' · ');
    el('data').classList.toggle('idle', !h);

    el('d-player').textContent = p && p.name ? p.name : '';
    var nx = nextPlayer();
    el('d-next').innerHTML = nx ? '<small>Up next</small>' + esc(nx) : '';
  }

  /* Who's up after the current player. The game decides the real order (usually farthest from
     the hole), so this follows the game's list of players still to play, then the round order. */
  function nextPlayer() {
    if (!st.multi) return null;
    var pool = st.remaining.filter(function (id) { return id !== st.active && !(player(id).holed); });
    if (!pool.length) {
      var i = st.order.indexOf(st.active);
      for (var k = 1; k < st.order.length; k++) { var id = st.order[(i + k) % st.order.length]; if (!player(id).holed) { pool = [id]; break; } }
    }
    return pool.length ? (player(pool[0]).name || ('Player ' + pool[0])) : null;
  }

  /* ---------- ready-to-hit ring ---------- */
  /* Ready ring.
     Shows when the ball is truly ready to hit: Pureplay is waiting for the shot AND the launch monitor
     is armed (ball down, ready to read a swing). If the game reports no launch monitor (older game,
     none selected, or disconnected) it falls back to Pureplay's ready alone.
       ?ready=monitor  launch monitor armed only      ?ready=game  Pureplay ready only
     ?spin=N : the band spins N seconds, then settles into a plain white circle (default 3; spin=0 spins
     the whole time). */
  var READY_MODE = (SF.params.get('ready') || 'both').toLowerCase();
  var SPIN_S = SF.params.has('spin') ? SF.num('spin', 3) : 3, stillTimer = null;
  /* The launch monitor counts as "known" once Pureplay says it's connected (a blank name is fine).
     Ready from the monitor = armed, and when the device can sense the ball (ballDetection true)
     the ball must be detected too: "ball down and ready", not just "monitor on".
     &ready=armed ignores ball detection; &lmdebug=1 prints what the monitor reports under the ring. */
  var rs = { game: false, lmKnown: false, lmArmed: false, lmCanSee: false, lmBall: false, lm: null };
  function lmUpdate(o) {
    if (!o) return;
    rs.lm = o;
    rs.lmKnown = !!(o.connected || o.connection === 'Connected');
    rs.lmArmed = !!o.armed;
    rs.lmCanSee = o.ballDetection === true;
    rs.lmBall = o.ballDetected === true || (!rs.lmCanSee && o.readyState === 'BallDetected');
    lmDebug();
  }
  function lmReady() {
    if (!rs.lmKnown) return null;                     // no monitor reported: fall back to the game
    if (READY_MODE === 'armed') return rs.lmArmed;
    return rs.lmArmed && (rs.lmCanSee ? rs.lmBall : true);
  }
  function readyNow() {
    var lm = lmReady();
    if (READY_MODE === 'game') return rs.game;
    if (READY_MODE === 'monitor') return lm == null ? rs.game : lm;
    return rs.game && (lm == null ? true : lm);
  }
  function lmDebug() {
    if (SF.params.get('lmdebug') !== '1') return;
    var r = $('d-ready'); if (!r) return;
    var box = document.getElementById('lm-debug');
    if (!box) { box = document.createElement('div'); box.id = 'lm-debug'; document.body.appendChild(box); }
    var o = rs.lm || {};
    box.innerHTML = 'Monitor: ' + (o.name || '(no name)') + ' · ' + (rs.lmKnown ? 'connected' : 'not connected') +
      '<br>state ' + (o.readyState || '—') + ' · armed ' + (o.armed ? 'yes' : 'no') +
      ' · ball ' + (o.ballDetection === true ? (o.ballDetected ? 'seen' : 'not seen') : 'n/a') +
      '<br>game ready ' + (rs.game ? 'yes' : 'no') + ' → ring ' + (readyNow() ? 'ON' : 'off');
  }
  function refreshReady() { setReady(readyNow()); lmDebug(); }
  function setReady(on) {
    var r = $('d-ready'); if (!r) return;
    var wasOn = r.classList.contains('on');
    if (on) {
      r.classList.add('on');
      if (!wasOn) {                                  // a new ready period starts the spin clock again
        r.classList.remove('still'); clearTimeout(stillTimer);
        if (SPIN_S > 0) stillTimer = setTimeout(function () { r.classList.add('still'); }, SPIN_S * 1000);
      }
    } else {
      r.classList.remove('on'); clearTimeout(stillTimer);
      setTimeout(function () { if (!r.classList.contains('on')) r.classList.remove('still'); }, 400);
    }
  }

  /* ---------- low point (estimate) ----------
     The club moves on a tilted circle. From the attack angle at the ball, the swing radius and the
     plane's tilt, the bottom of that circle is: tan(psi) = tan(attack) / sin(plane), distance = R sin(psi).
     Down = low point ahead of the ball, up = behind it. Pureplay sends neither radius nor plane, so
     typical values per club are used (radius = lead arm + club, for a 5'10" golfer); ?height= (inches,
     or cm when over 100) scales the radius. ?units=cm shows centimetres instead of inches. */
  var LOW = { Driver: [1.80, 48], Wood3: [1.74, 51], Wood5: [1.72, 53], Wood7: [1.70, 54], Hybrid: [1.66, 56],
              Iron2: [1.68, 55], Iron3: [1.67, 56], Iron4: [1.66, 57], Iron5: [1.64, 58], Iron6: [1.62, 59], Iron7: [1.60, 60],
              Iron8: [1.58, 61], Iron9: [1.56, 62], Wedge: [1.54, 63] };
  var HEIGHT_IN = (function () { var h = SF.num('height', 70); return h > 100 ? h / 2.54 : h; })();
  var UNITS_CM = (SF.params.get('units') || '').toLowerCase() === 'cm';
  SF.lowPoint = function (club, attackDeg) {
    if (attackDeg == null || !club || club === 'Putter') return null;
    var k = LOW[club] || (/^Wood/.test(club) ? LOW.Wood5 : /^Hybrid/.test(club) ? LOW.Hybrid : /Wedge$/.test(club) ? LOW.Wedge : /^Iron/.test(club) ? LOW.Iron7 : null);
    if (!k) return null;
    var R = k[0] * HEIGHT_IN / 70, pl = k[1] * Math.PI / 180, a = attackDeg * Math.PI / 180;
    var psi = Math.atan(Math.tan(a) / Math.sin(pl));
    var m = -R * Math.sin(psi);                       // + = ahead of the ball (toward the target)
    var v = UNITS_CM ? m * 100 : m * 39.3701;
    return { m: m, value: v, unit: UNITS_CM ? 'cm' : 'in', ahead: m > 0,
             text: (UNITS_CM ? Math.round(Math.abs(v)) : Math.abs(v).toFixed(1)) + ' ' + (UNITS_CM ? 'cm' : 'in') + (Math.abs(v) < 0.05 ? ' at the ball' : m > 0 ? ' ahead' : ' behind') };
  };

  /* ---------- shot shape (from start direction + side spin) ----------
     Start: within ±2° is on line; right of that is a push, left is a pull (right-handed).
     Curve: side spin under 300 rpm is straight, 300-1200 a fade/draw, over 1200 a slice/hook.
     Left-handers are mirrored. Thresholds can be tuned with ?startdeg= and ?fade= / ?slice=.
     Whatever the spin, a ball that finishes within ?straight= yards of the line (default 5) is called
     Straight (uses Pureplay's projected offline; ?straight=0 turns the rule off). */
  var START_DEG = SF.num('startdeg', 2), FADE_RPM = SF.num('fade', 300), SLICE_RPM = SF.num('slice', 1200);
  var STRAIGHT_YD = SF.num('straight', 5);
  SF.shotShape = function (dirDeg, sideRpm, hand, offlineM) {
    if (dirDeg == null || sideRpm == null) return null;
    if (STRAIGHT_YD > 0 && offlineM != null && Math.abs(SF.yd(offlineM)) <= STRAIGHT_YD) return { name: 'Straight', dir: dirDeg, side: sideRpm };
    var lh = hand === 'LH', d = lh ? -dirDeg : dirDeg, sp = lh ? -sideRpm : sideRpm;   // mirror so "right" means away from a lefty's body too
    var start = d > START_DEG ? 'Push' : (d < -START_DEG ? 'Pull' : '');
    var a = Math.abs(sp), curve = '';
    if (a >= SLICE_RPM) curve = sp > 0 ? 'Slice' : 'Hook';
    else if (a >= FADE_RPM) curve = sp > 0 ? 'Fade' : 'Draw';
    var name = (start && curve) ? start + ' ' + curve : (start || curve || 'Straight');
    return { name: name, dir: dirDeg, side: sideRpm };
  };
  /* Which way the target is on the floor canvas: right (default, like the other arrow tiles), left, up, right or down. Set with
     ?target=left. Only the arrow turns; text stays upright. Lateral +l means the golfer's right
     (right-handed golfer), which is where a fade or slice bends. */
  var TARGET = (SF.params.get('target') || 'right').toLowerCase();
  var MIRROR = SF.params.get('mirror') === '1';   // projector image flipped: bend the other way
  function frame(W, H, pad) {
    // returns map(a, l): a = 0 at the ball .. 1 at the target, l = sideways offset in "cross units"
    pad = pad || 0;
    var f = rawFrame(W, H, pad);
    return MIRROR ? function (a, l) { return f(a, -l); } : f;
  }
  function rawFrame(W, H, pad) {
    if (TARGET === 'left')  return function (a, l) { return [W - pad - a * (W - 2 * pad), H / 2 - l]; };
    if (TARGET === 'right') return function (a, l) { return [pad + a * (W - 2 * pad), H / 2 + l]; };
    if (TARGET === 'down')  return function (a, l) { return [W / 2 - l, pad + a * (H - 2 * pad)]; };
    return function (a, l) { return [W / 2 + l, H - pad - a * (H - 2 * pad)]; };
  }
  function pt(xy) { return xy[0].toFixed(1) + ' ' + xy[1].toFixed(1); }
  function shapeSvg(sh) {
    // Seen from above with the target in the chosen direction; bends with the spin.
    var horiz = TARGET === 'left' || TARGET === 'right';
    var W = horiz ? 160 : 100, H = horiz ? 100 : 160 * 0 + 100, cross = 100;
    var m = frame(W, H, 6);
    var dx = Math.max(-26, Math.min(26, sh.dir * 4)), cx = Math.max(-34, Math.min(34, sh.side / 45));
    var s0 = m(0, 0), c1 = m(0.5, dx), e1 = m(0.95, dx * 1.6 + cx), t1 = m(1, 0);
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="shape-svg' + (horiz ? ' horiz' : '') + '" aria-hidden="true">' +
      '<line x1="' + s0[0] + '" y1="' + s0[1] + '" x2="' + t1[0] + '" y2="' + t1[1] + '" class="tl"/>' +
      '<path d="M' + pt(s0) + ' Q ' + pt(c1) + ' ' + pt(e1) + '" class="fl"/>' +
      '<circle cx="' + e1[0].toFixed(1) + '" cy="' + e1[1].toFixed(1) + '" r="4" class="bl"/></svg>';
  }
  /* ---------- tracer: a thin line that draws itself from the ball outward ----------
     Fills its OBS box. The ball sits on the edge opposite the target (bottom-centre for
     target=up, right-centre for target=left). */
  var TRACE_MS = SF.num('ms', 1200);
  function renderTracer(sh) {
    var e = $('d-tracer'); if (!e) return;
    if (!sh) { e.innerHTML = ''; return; }
    // Drawn in real pixels of this box so the line stays thin and solid. Start angle is real; the bend is scaled for visibility.
    var W = e.clientWidth || 400, H = e.clientHeight || 800;
    var horiz = TARGET === 'left' || TARGET === 'right', cross = horiz ? H : W;
    var dx = Math.max(-0.3, Math.min(0.3, sh.dir * 0.022)) * cross, cx = Math.max(-0.4, Math.min(0.4, sh.side / 4000)) * cross;
    var m = frame(W, H, 0);
    var s0 = m(0, 0), c1 = m(0.5, dx), e1 = m(0.98, dx * 2 + cx);
    e.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="tracer-svg">' +
      '<path d="M' + pt(s0) + ' Q ' + pt(c1) + ' ' + pt(e1) + '"/></svg>';
    var path = e.querySelector('path'), len = path.getTotalLength();
    path.style.strokeDasharray = len; path.style.strokeDashoffset = len;
    path.getBoundingClientRect();
    path.style.transition = 'stroke-dashoffset ' + TRACE_MS + 'ms cubic-bezier(.25,.6,.35,1)';
    path.style.strokeDashoffset = 0;
    e.classList.remove('fade');
  }
  function fadeTracer() { var e = $('d-tracer'); if (e) e.classList.add('fade'); }

  /* The shape (curve and name) fades out ?shapetime= seconds after the shot (default 5); shapetime=0 keeps it. */
  var SHAPE_S = SF.num('shapetime', 5), shapeTimer = null;
  function renderShape(sh, putt) {
    var e = $('d-shape'); if (!e) return;
    clearTimeout(shapeTimer); e.classList.remove('gone'); e.style.transition = 'none'; e.style.opacity = '';
    e.classList.remove('stale');
    if (putt) { e.innerHTML = '<span class="shape-name">Putt</span>'; return; }
    if (!sh) { e.innerHTML = '<span class="shape-name">—</span>'; return; }
    e.innerHTML = shapeSvg(sh) + '<span class="shape-name">' + sh.name + '</span>';
    e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash');
    // The fade is set on the element itself (not only in floor.css) so it works even if OBS is holding an
    // old copy of the stylesheet.
    if (SHAPE_S > 0) shapeTimer = setTimeout(function () { e.classList.add('gone'); e.style.transition = 'opacity .8s ease-out'; e.style.opacity = '0'; }, SHAPE_S * 1000);
  }

  /* ---------- shot numbers ---------- */
  var CELLS = ['c-speed', 'c-launch', 'c-spin', 'c-dir', 'c-carry', 'c-total', 'c-apex', 'c-left',
               'c-side', 'c-tspin', 'c-roll', 'c-off', 'c-desc', 'c-curve', 'c-raw',
               'c-cspd', 'c-smash', 'c-aoa', 'c-path', 'c-face', 'c-ftp', 'c-loft', 'c-low', 'c-elev', 'c-liep', 'c-score', 'c-putts'];
  function setCell(id, k, v, unit, flash) {
    var c = $(id); if (!c) return;
    c.querySelector('.k').textContent = k;
    c.querySelector('.v').innerHTML = v + (unit && v !== '—' ? '<small>' + unit + '</small>' : '');
    if (flash && v !== '—') { c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); }
  }
  function setLabel(text, outcome, kind) {
    el('d-label-text').textContent = text;
    var o = el('d-outcome');
    o.style.display = outcome ? '' : 'none';
    o.textContent = outcome || '';
    o.className = 'd-outcome' + (kind ? ' ' + kind : '');
  }
  function setShapeTag(sh) { var t = $('d-shape-tag'); if (t) { t.textContent = sh ? sh.name : ''; t.style.display = sh ? '' : 'none'; } }
  function launch(d, flash) {
    setCell('c-speed', 'Ball speed', fmt(SF.mph(d.ballSpeedMs), 1), 'mph', flash);
    setCell('c-launch', 'Launch', fmt(d.launchAngleDeg, 1), '°', flash);
    setCell('c-spin', 'Back spin', fmt(d.backSpinRpm), 'rpm', flash);
    var dir = d.directionDeg;
    setCell('c-dir', 'Start line', dir == null ? '—' : (Math.abs(dir) < 0.1 ? '0.0' : Math.abs(dir).toFixed(1)), dir == null || Math.abs(dir) < 0.1 ? '°' : ('° ' + (dir > 0 ? 'R' : 'L')), flash);
    ballCells(d, flash);
    var pl = player(d.playerId);
    clubCells(d.club || null, pl.hand, flash, pl.club);
    if (d.powerPct != null) { lieNow.pAt = d.powerPct; lieNow.sAt = d.spinPct; lieCells(); }
  }
  function result(d, flash) {
    if (d.isPutt) {
      setCell('c-carry', 'Putt', fmt(SF.ft(d.totalM)), 'ft', flash);
      setCell('c-total', 'From', fmt(SF.ft(d.startDistToHoleM)), 'ft', flash);
      setCell('c-apex', 'Side spin', fmt(st.lastSide), 'rpm', flash);
    } else {
      setCell('c-carry', 'Carry', fmt(SF.yd(d.carryM)), 'yds', flash);
      setCell('c-total', 'Total', fmt(SF.yd(d.totalM)), 'yds', flash);
      setCell('c-apex', 'Apex', fmt(SF.ft(d.apexM)), 'ft', flash);
    }
    var left = d.endDistToHoleM;
    if (d.outcome === 'Holed') setCell('c-left', 'To pin', 'In', '', flash);
    else if (left != null && (d.lie ? d.lie === 'Green' : left < 20)) setCell('c-left', 'To cup', fmt(SF.ft(left)), 'ft', flash);
    else setCell('c-left', 'To pin', fmt(SF.yd(left)), 'yds', flash);
    resultCells(d, flash);
    if (d.club) clubCells(d.club, player(d.playerId).hand, flash, player(d.playerId).club);
  }
  function clearResult() {
    setCell('c-carry', 'Carry', '—'); setCell('c-total', 'Total', '—'); setCell('c-apex', 'Apex', '—'); setCell('c-left', 'To pin', '—');
    ['c-roll', 'c-off', 'c-desc'].forEach(function (id) { var c = $(id); if (c) setCell(id, c.querySelector('.k').textContent, '—'); });
  }

  /* ---------- single number tiles (ball, result, club, lie, round) ----------
     Each is its own tile; combos are built from the same pieces. Positive = right, as the API sends;
     "In-to-out" / "Open" follow the player's handedness. */
  function lr(v, dp, unit, tiny) {         // 3.1 + "° R" / "° L"; under `tiny` reads as straight
    if (v == null || !isFinite(v)) return ['—', ''];
    if (Math.abs(v) < (tiny || 0.05)) return [(0).toFixed(dp), unit];
    return [Math.abs(v).toFixed(dp), unit + ' ' + (v > 0 ? 'R' : 'L')];
  }
  function lrInt(v, unit) {
    if (v == null || !isFinite(v)) return ['—', ''];
    return [Math.round(Math.abs(v)).toLocaleString('en-US'), unit + (Math.round(v) === 0 ? '' : (v > 0 ? ' R' : ' L'))];
  }
  function clubCells(c, hand, flash, clubName) {
    var lh = hand === 'LH';
    if (!c) { ['c-cspd', 'c-smash', 'c-aoa', 'c-path', 'c-face', 'c-ftp', 'c-loft', 'c-low'].forEach(function (id) { var e = $(id); if (e) setCell(id, e.querySelector('.k').textContent, '—'); }); return; }
    setCell('c-cspd', 'Club speed', fmt(SF.mph(c.headSpeedMs), 1), 'mph', flash);
    setCell('c-smash', 'Smash', fmt(c.smashFactor, 2), '', flash);
    var a = c.attackAngleDeg;
    setCell('c-aoa', 'Attack', a == null ? '—' : Math.abs(a).toFixed(1), a == null ? '' : (Math.abs(a) < 0.05 ? '°' : '° ' + (a > 0 ? 'Up' : 'Down')), flash);
    var pa = c.pathDeg;
    setCell('c-path', 'Club path', pa == null ? '—' : Math.abs(pa).toFixed(1), pa == null ? '' : (Math.abs(pa) < 0.05 ? '° Square' : '° ' + ((pa > 0) !== lh ? 'I-O' : 'O-I')), flash);
    var fa = c.faceAngleDeg;
    setCell('c-face', 'Face', fa == null ? '—' : Math.abs(fa).toFixed(1), fa == null ? '' : (Math.abs(fa) < 0.05 ? '° Square' : '° ' + ((fa > 0) !== lh ? 'Open' : 'Closed')), flash);
    var f2p = (fa != null && pa != null) ? lr(fa - pa, 1, '°') : ['—', ''];
    setCell('c-ftp', 'Face to path', f2p[0], f2p[1], flash);
    setCell('c-loft', 'Dynamic loft', fmt(c.dynamicLoftDeg, 1), '°', flash);
    var lp = SF.lowPoint(clubName, a);
    setCell('c-low', 'Low point', lp ? '~' + (lp.unit === 'cm' ? String(Math.round(Math.abs(lp.value))) : Math.abs(lp.value).toFixed(1)) : '—',
      lp ? lp.unit + (Math.abs(lp.value) < 0.05 ? '' : lp.ahead ? ' ahead' : ' behind') : '', flash);
  }
  function ballCells(d, flash) {
    var m = d.measured || {};
    var side = lrInt(d.sideSpinRpm, 'rpm');
    setCell('c-side', 'Side spin', side[0], side[1], flash);
    var tot = m.totalSpinRpm != null ? m.totalSpinRpm :
      (d.backSpinRpm != null ? Math.sqrt(d.backSpinRpm * d.backSpinRpm + (d.sideSpinRpm || 0) * (d.sideSpinRpm || 0)) : null);
    setCell('c-tspin', 'Total spin', fmt(tot), 'rpm', flash);
    var pj = d.projected;
    var cv = pj ? lr(SF.yd(pj.curveM), 1, 'yds', 0.1) : ['—', ''];
    setCell('c-curve', 'Curve', cv[0], cv[1], flash);
    setCell('c-raw', 'Raw carry', pj ? fmt(SF.yd(pj.carryM)) : '—', 'yds', flash);
  }
  function resultCells(d, flash) {
    if (d.isPutt) {
      setCell('c-roll', 'Roll', '—'); setCell('c-off', 'Offline', '—'); setCell('c-desc', 'Descent', '—');
      return;
    }
    var roll = (d.totalM != null && d.carryM != null) ? SF.yd(d.totalM - d.carryM) : null;
    setCell('c-roll', 'Roll', roll == null ? '—' : (roll < 0 ? '−' : '') + Math.round(Math.abs(roll)), 'yds', flash);
    var off = lr(d.offlineM == null ? null : SF.yd(d.offlineM), 0, 'yds', 0.5);
    if (off[0] !== '—') off[0] = Math.round(Math.abs(SF.yd(d.offlineM))).toString();
    setCell('c-off', 'Offline', off[0], off[1], flash);
    setCell('c-desc', 'Descent', fmt(d.descentAngleDeg, 1), '°', flash);
  }
  /* before the shot: elevation to the pin and the lie's power / spin range (the applied value after) */
  var lieNow = { elev: null, pMin: null, pMax: null, sMin: null, sMax: null, pAt: null, sAt: null };
  function lieCells() {
    var e = lieNow.elev;
    if (e == null) setCell('c-elev', 'To pin', '—');
    else {
      var ftv = SF.ft(e);
      setCell('c-elev', 'To pin', (Math.round(ftv) === 0 ? '' : (ftv > 0 ? '+' : '−')) + Math.round(Math.abs(ftv)), 'ft' + (Math.round(ftv) === 0 ? ' level' : (ftv > 0 ? ' uphill' : ' downhill')));
    }
    var c = $('c-liep'); if (!c) return;
    function rng(a, b) { return a == null ? '—' : (a === b ? String(a) : a + '–' + b); }
    var power, spin;
    if (lieNow.pAt != null) { power = String(Math.round(lieNow.pAt)); spin = lieNow.sAt != null ? String(Math.round(lieNow.sAt)) : '—'; }
    else { power = rng(lieNow.pMin, lieNow.pMax); spin = rng(lieNow.sMin, lieNow.sMax); }
    c.querySelector('.k').textContent = 'Lie penalty';
    c.querySelector('.v').innerHTML = power === '—' ? '—' :
      (power === '100' && spin === '100') ? 'None' :
      power + '<small>% power</small> ' + spin + '<small>% spin</small>';
  }
  function lieFrom(l) {
    if (!l) return;
    if ('elevationToPinM' in l) lieNow.elev = l.elevationToPinM;
    if ('powerMinPct' in l) { lieNow.pMin = l.powerMinPct; lieNow.pMax = l.powerMaxPct; lieNow.sMin = l.spinMinPct; lieNow.sMax = l.spinMaxPct; lieNow.pAt = lieNow.sAt = null; }
    lieCells();
  }
  /* round: score to par and putts, from the snapshot's scorecard, with score.updated between snapshots */
  function card(p) { return p.card || (p.card = {}); }
  function roundCells() {
    var p = cur(); if (!p) return;
    var c = card(p), toPar = p.toPar, putts = 0, any = toPar != null;
    Object.keys(c).forEach(function (h) { putts += c[h].putts || 0; });
    var cs = $('c-score');
    if (cs) setCell('c-score', 'Score', !any ? '—' : (toPar === 0 ? 'E' : (toPar > 0 ? '+' : '−') + Math.abs(toPar)), p.total != null ? p.total + ' strokes' : '');
    var hp = p.holePutts || 0, holeNum = st.hole && st.hole.number;
    if (holeNum != null && c[holeNum] && c[holeNum].done) hp = c[holeNum].putts || 0;
    else putts += hp;
    setCell('c-putts', 'Putts', String(hp), 'this hole · ' + putts + ' round');
  }
  function outcomeBadge(d) {
    var o = d.outcome;
    if (o === 'Holed') return ['Holed', 'good'];
    if (o === 'Green') return ['Green', 'good'];
    if (o === 'Gimme') return ['Gimme', 'good'];
    if (o === 'OB') return ['Out of bounds', 'bad'];
    if (o === 'Water' || o === 'Lost' || o === 'Unplayable') return [o, 'bad'];
    if (o === 'InPlay' && d.lie) return [d.lie.replace(/([a-z])([A-Z])/g, '$1 $2'), d.lie === 'Fairway' ? 'good' : ''];
    return [o, ''];
  }

  function resetAll() {
    st = { hole: null, players: {}, active: null, stroke: null, multi: false, remaining: [], order: [] };
    rs.game = false; rs.lmArmed = false; setReady(false); setShapeTag(null); fadeTracer();
    var se = $('d-shape'); if (se) se.innerHTML = '<span class="shape-name">—</span>';
    lieNow = { elev: null, pMin: null, pMax: null, sMin: null, sMax: null, pAt: null, sAt: null };
    CELLS.forEach(function (id) { var c = $(id); if (c) setCell(id, c.querySelector('.k').textContent, '—'); });
    setLabel('Last shot', null); setStale(true);
    renderAddress();
  }

  /* Test keys (OBS: right-click the source → Interact, click inside, press a key).
     Fakes a shot on THIS source only, so you can check layout without hitting a ball.
     1-9 = a 7-iron with that shape, Shift + 1-9 = a driver with the same shape. */
  // [start direction, side spin, club path, face angle]  (right-handed)
  var TEST_SHOTS = {
    '1': [0, 0, 0.2, 0.1], '2': [1, 700, -1.8, 1.3], '3': [-1, -700, 2.6, -0.8], '4': [0.5, 2000, -4.5, 2.0], '5': [-0.5, -2000, 4.8, -2.2],
    '6': [4, 100, 3.6, 4.2], '7': [-4, -100, -3.8, -4.3], '8': [4, -800, 6.2, 3.1], '9': [-4, 800, -6.0, -2.9]
  };
  var testN = 0;
  /* club: 'Iron7' (keys 1-9) or 'Driver' (Shift + 1-9): the same nine shapes, driver numbers
     (about 150 mph ball speed, 3° up, 13° loft, teed up, 260 yds out). */
  var TEST_CLUB = {
    Iron7:  { dist: 150, ball: [50, 56], launch: [15, 20], back: [5800, 7000], carry: [130, 138], total: [132, 141], apex: [24, 30], desc: [44, 50],
              speed: [38, 42], smash: [1.33, 1.38], attack: [-4.5, -2], loft: [24, 28], spinDiv: 1, lie: 'Green' },
    Driver: { dist: 260, ball: [66, 70], launch: [11, 14], back: [2300, 2900], carry: [228, 245], total: [250, 268], apex: [30, 36], desc: [36, 40],
              speed: [45, 47.5], smash: [1.46, 1.49], attack: [2, 4], loft: [12, 15], spinDiv: 1.6, lie: 'Fairway' }
  };
  function testShot(dir, side, cpath, cface, clubName) {
    var h = SF.data.handle, id = 'test' + (++testN), r = function (a) { return a[0] + Math.random() * (a[1] - a[0]); };
    var club = clubName || 'Iron7', T = TEST_CLUB[club], sideS = side / T.spinDiv;
    if (!st.hole) h('hole.started', { holeNumber: 7, par: 4, yards: 412, playerIds: [1] });
    // A separate pretend player, so a live round can't overwrite the test shot (e.g. switch it to a putter).
    if (!player(99).name) h('player.joined', { playerId: 99, name: 'Test', handedness: 'RH' });
    h('shot.initialized', { shotId: id, playerId: 99, strokeNumber: 1 + (testN % 3), club: club, distanceToHoleM: T.dist });
    h('shot.ready_changed', { shotId: id, playerId: 99, ready: true });
    if (rs.lmKnown) setTimeout(function () { h('launch_monitor.armed', { name: 'Test', connected: true, armed: true, readyState: 'BallDetected' }); }, 500);
    var far = T.dist / 150;                           // offline and curve grow with the distance
    setTimeout(function () {
      var back = Math.round(r(T.back));
      h('shot.launched', { shotId: id, playerId: 99, ballSpeedMs: r(T.ball), launchAngleDeg: r(T.launch), directionDeg: dir, backSpinRpm: back, sideSpinRpm: sideS,
        measured: { totalSpinRpm: Math.round(Math.sqrt(back * back + sideS * sideS)), spinAxisDeg: Math.atan2(sideS, back) * 180 / Math.PI },
        projected: { carryM: r(T.carry), apexM: r(T.apex), offlineM: (dir * 2.2 + side / 160) * far, curveM: side / 180 * far, descentAngleDeg: r(T.desc) },
        powerPct: 100, spinPct: 100 });
      setTimeout(function () {
        var wild = Math.abs(dir) > 3 || Math.abs(side) > 1500;
        h('shot.completed', { shotId: id, playerId: 99, strokeNumber: 1,
          club: { headSpeedMs: r(T.speed), smashFactor: r(T.smash), attackAngleDeg: r(T.attack), pathDeg: cpath, faceAngleDeg: cface, dynamicLoftDeg: r(T.loft), impactPointXMm: r([-8, 8]), impactPointYMm: r([-5, 5]) },
          outcome: wild ? 'InPlay' : (club === 'Driver' ? 'InPlay' : 'Green'), isPutt: false,
          carryM: r(T.carry) - 2, totalM: r(T.total), apexM: r(T.apex), startDistToHoleM: T.dist, endDistToHoleM: club === 'Driver' ? r([120, 150]) : r([3, 25]),
          offlineM: (dir * 2.2 + side / 160) * far, descentAngleDeg: r(T.desc), lie: wild ? 'Rough' : T.lie });
      }, 1600);
    }, 1500);
  }
  window.addEventListener('keydown', function (e) {
    var k = e.key.toLowerCase();
    // Shift + 1-9 (e.key would be "!", "@"…, so read the key's position instead): the driver versions
    var dg = /^Digit([1-9])$/.exec(e.code || '') || /^Numpad([1-9])$/.exec(e.code || '');
    if (e.shiftKey && dg) { var t = TEST_SHOTS[dg[1]]; testShot(t[0], t[1], t[2], t[3], 'Driver'); return; }
    if (TEST_SHOTS[k]) testShot(TEST_SHOTS[k][0], TEST_SHOTS[k][1], TEST_SHOTS[k][2], TEST_SHOTS[k][3]);
    if (k === 'r') setReady(!($('d-ready') && $('d-ready').classList.contains('on')));
  });

  /* ---------- path / face view (show=path) ----------
     Club data often arrives a moment after the ball data, so it is drawn from shot.launched when it
     has club data, otherwise from shot.completed. Each shot animates once. */
  /* Swing tiles: swingpath = the still top view with lines, swingmotion = the same in slow motion,
     looping ?loops= times (default 3, 0 = forever) at ?slowmo= seconds a swing (default 2.6),
     swingattack = the side view (attack angle, dynamic loft, launch). */
  var VIEWS = [['d-path', 'PathView', {}],
               ['d-swpath', 'PathView', { mode: 'still', flight: SF.params.get('flight') === '1' }],
               ['d-swmotion', 'PathView', { dur: SF.num('slowmo', 2.6), loops: SF.num('loops', 3), flight: SF.params.get('flight') !== '0' }],
               ['d-swattack', 'AttackView', { dur: SF.num('slowmo', 2.6), loops: SF.num('loops', 3), mode: SF.params.get('still') === '1' ? 'still' : null }]];
  var views = [], pathShown = null;
  function makeViews() {
    views = [];
    if (!SF.visual) return;
    VIEWS.forEach(function (v) { var e = $(v[0]); if (e) views.push({ kind: v[1], view: new SF.visual[v[1]](e, v[2]) }); });
  }
  function pathFrom(d) {
    if (!views.length) makeViews();
    if (!views.length) return;
    var c = d.club || null;
    if (!c || c.pathDeg == null || c.faceAngleDeg == null) return;
    if (pathShown === d.shotId) return;
    pathShown = d.shotId;
    var pl = player(d.playerId);
    var dir = (d.measured && d.measured.directionDeg != null) ? d.measured.directionDeg : (d.directionDeg != null ? d.directionDeg : st.lastDir);
    var data = { club: pl.club, hand: pl.hand, pathDeg: c.pathDeg, faceDeg: c.faceAngleDeg, attackDeg: c.attackAngleDeg,
      loftDeg: c.dynamicLoftDeg, launchDeg: d.launchAngleDeg != null ? d.launchAngleDeg : st.lastLaunch, directionDeg: dir,
      curveM: d.curveM != null ? d.curveM : (d.projected && d.projected.curveM != null ? d.projected.curveM : st.lastCurve),
      offlineM: d.offlineM != null ? d.offlineM : (d.projected && d.projected.offlineM != null ? d.projected.offlineM : st.lastOff) };
    views.forEach(function (v) { v.view.show(data); });
  }

  SF.data = {
    init: function () { resetAll(); makeViews(); },
    handle: function (ev, d) {
      var p;
      switch (ev) {
        case 'state.snapshot':
          if (!SF.inSession(d)) { resetAll(); break; }
          st.hole = d.hole ? { number: d.hole.number, par: d.hole.par, yards: d.hole.yards } : st.hole;
          (d.players || []).forEach(function (x) {
            p = player(x.playerId);
            p.name = x.name; p.club = x.club; p.clubId = x.clubId; p.bag = x.bag; p.distM = x.distanceToHoleM; p.lie = x.lie; p.hand = x.handedness;
            if (x.toPar != null) { p.toPar = x.toPar; p.counted = {}; if (x.hole && x.hole.holedOut && d.hole) p.counted[d.hole.number] = true; }
            if (x.totalStrokes != null) p.total = x.totalStrokes;
            if (x.hole) p.holePutts = x.hole.putts || 0;
          });
          (d.scorecard || []).forEach(function (sc) {
            var cp = player(sc.playerId), c = card(cp);
            cp.counted = cp.counted || {};
            (sc.holes || []).forEach(function (h) { c[h.holeNumber] = { putts: h.putts || 0, done: true }; cp.counted[h.holeNumber] = true; });
          });
          st.multi = (d.players || []).length > 1;
          st.order = (d.players || []).map(function (x) { return x.playerId; });
          (d.players || []).forEach(function (x) { player(x.playerId).holed = !!(x.hole && x.hole.holedOut); });
          if (d.turn) { st.active = d.turn.activeShooterId; st.remaining = d.turn.remainingPlayerIds || []; }
          if (d.readiness) rs.game = !!d.readiness.ready && !!d.readiness.shotId;
          if (d.launchMonitor) lmUpdate(d.launchMonitor);
          refreshReady();
          if (d.shot) st.stroke = d.shot.strokeNumber;
          if (d.lie && cur()) { cur().ud = d.lie.slopeUpDownDeg; cur().lr = d.lie.slopeLeftRightDeg; }
          if (d.lie) lieFrom(d.lie);
          renderAddress(); roundCells();
          break;
        case 'match.started': st.multi = (d.playerIds || []).length > 1; st.order = d.playerIds || []; break;
        case 'shot.ready_changed': rs.game = !!d.ready && !!d.shotId; refreshReady(); break;
        case 'launch_monitor.connected': case 'launch_monitor.disconnected': case 'launch_monitor.ready_changed':
        case 'launch_monitor.armed': case 'launch_monitor.disarmed':
          lmUpdate(d); refreshReady(); break;
        case 'player.joined': p = player(d.playerId); p.name = d.name; p.hand = d.handedness || p.hand; p.bag = d.bag || p.bag; break;
        case 'player.changed': if (d.current) { p = player(d.playerId); p.name = d.current.name; p.hand = d.current.handedness; } renderAddress(); break;
        case 'player.bag_changed': player(d.playerId).bag = d.bag; renderAddress(); break;
        case 'hole.started':
          st.hole = { number: d.holeNumber, par: d.par, yards: d.yards }; st.stroke = null;
          Object.keys(st.players).forEach(function (id) { st.players[id].holed = false; st.players[id].holePutts = 0; });
          lieNow.elev = null; lieNow.pAt = lieNow.sAt = null;
          st.remaining = d.playerIds || st.remaining;
          st.multi = (d.playerIds || []).length > 1 || st.multi;
          renderAddress(); roundCells(); lieCells();
          break;
        case 'turn.changed': st.active = d.currentPlayerId; renderAddress(); roundCells(); break;
        case 'score.updated':
          p = player(d.playerId);
          if (d.totalStrokes != null && d.final) p.total = d.totalStrokes;
          if (d.putts != null) p.holePutts = d.putts;
          if (d.final && d.holeNumber != null) {
            card(p)[d.holeNumber] = { putts: d.putts != null ? d.putts : (p.holePutts || 0), done: true };
            p.counted = p.counted || {};
            if (!p.counted[d.holeNumber] && d.grossToPar != null) { p.toPar = (p.toPar || 0) + d.grossToPar; p.counted[d.holeNumber] = true; }
          }
          roundCells();
          break;
        case 'player.left': st.order = st.order.filter(function (id) { return id !== d.playerId; }); st.remaining = st.remaining.filter(function (id) { return id !== d.playerId; }); renderAddress(); break;
        case 'shot.initialized':
          st.active = d.playerId; st.stroke = d.strokeNumber;
          p = player(d.playerId);
          if (d.club) { p.club = d.club; p.clubId = d.clubId; }
          p.distM = d.distanceToHoleM; p.ud = p.lr = null;
          lieNow.pAt = lieNow.sAt = null; lieCells(); roundCells();
          setStale(true); setLabel('Last shot', null);
          var se2 = $('d-shape'); if (se2) se2.classList.add('stale');
          fadeTracer();
          renderAddress();
          break;
        case 'player.club_changed':
          p = player(d.playerId); p.club = d.current; p.clubId = d.currentClubId;
          if (st.active == null) st.active = d.playerId;
          renderAddress();
          break;
        case 'lie.changed':
          p = player(d.playerId); if (d.surface) p.lie = d.surface; p.ud = d.slopeUpDownDeg; p.lr = d.slopeLeftRightDeg; renderAddress();
          if (d.playerId === st.active || st.active == null) lieFrom(d);
          break;
        case 'shot.launched':
          rs.game = false; rs.lmArmed = false; setReady(false);   // ball is struck: the ring goes away immediately
          st.lastDir = d.directionDeg; st.lastLaunch = d.launchAngleDeg; st.lastCurve = d.projected && d.projected.curveM; st.lastOff = d.projected && d.projected.offlineM; pathFrom(d);
          st.lastSide = d.sideSpinRpm;
          var pl = player(d.playerId), putt = pl.club === 'Putter';
          var sh = putt ? null : SF.shotShape(d.directionDeg, d.sideSpinRpm, pl.hand, d.projected && d.projected.offlineM);
          renderShape(sh, putt); setShapeTag(sh); renderTracer(sh);
          setStale(false); setLabel('This shot', null);
          launch(d, true); clearResult();
          break;
        case 'shot.completed':
          rs.game = false; refreshReady();
          p = player(d.playerId); p.distM = d.endDistToHoleM; if (d.lie) p.lie = d.lie;
          if (d.outcome === 'Holed') { p.holed = true; st.remaining = st.remaining.filter(function (id) { return id !== d.playerId; }); }
          if (d.isPutt) p.holePutts = (p.holePutts || 0) + 1;   // a snapshot or score.updated corrects this
          roundCells();
          setStale(false);
          var b = outcomeBadge(d); setLabel(d.isPutt ? 'Putt' : 'This shot', b[0], b[1]);
          result(d, true); renderAddress(); pathFrom(d);
          break;
        case 'context.invalidated': resetAll(); break;
        case 'match.ended': rs.game = false; refreshReady(); break;
      }
    }
  };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
})(window.SF = window.SF || {});
