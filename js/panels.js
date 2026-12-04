/* Stein Sim Floor — combo and history panels:
     combos   speeds, distance, flight (launch · spin · descent), spins, delivery, putter
     history  dispersion, session
     game     leaderboard, longdrive, ctp, skins
     card     lastshot
   Listens to the same events as the data tiles (wraps SF.data.handle). */
(function (SF) {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var TARGET = (SF.params.get('target') || 'right').toLowerCase();
  var TROT = ({ up: 0, right: 90, down: 180, left: -90 })[TARGET];
  if (TROT == null) TROT = -90;
  var KEEP = Math.max(5, Math.min(50, SF.num('keep', 20)));
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function f1(v) { return v == null || !isFinite(v) ? '—' : v.toFixed(1); }
  function f0(v) { return v == null || !isFinite(v) ? '—' : Math.round(v).toLocaleString('en-US'); }
  function lr(v, dp, tiny) { if (v == null || !isFinite(v)) return ['—', '']; if (Math.abs(v) < (tiny || 0.05)) return [(0).toFixed(dp), '']; return [Math.abs(v).toFixed(dp), v > 0 ? 'R' : 'L']; }
  function feetIn(m) { if (m < 0.05) return 'In the hole!'; var inches = Math.round(m * 39.3701), ft = Math.floor(inches / 12); return ft + ' ft ' + (inches % 12) + ' in'; }

  /* ---------- state ---------- */
  var S = { active: null, players: {}, order: [], hole: null, wagers: null, shots: {} };
  function P(id) { return S.players[id] || (S.players[id] = { name: null, club: null, hand: 'RH', card: {}, toPar: null, total: null, hist: {}, last: null }); }
  function cur() {
    if (S.active != null) return P(S.active);
    var ids = Object.keys(S.players);
    return ids.length === 1 ? S.players[ids[0]] : null;
  }
  function nameOf(id) { var p = S.players[id]; return (p && p.name) || ('Player ' + id); }
  function shot(id) { return S.shots[id] || (S.shots[id] = {}); }

  /* ---------- a row of stats ---------- */
  function stat(k, v, u, cls) { return '<div class="pn-st' + (cls ? ' ' + cls : '') + '"><div class="k">' + esc(k) + '</div><div class="v">' + v + (u ? '<small>' + esc(u) + '</small>' : '') + '</div></div>'; }
  function put(id, html) { var r = $(id); if (r) { r.innerHTML = html; fit(r); } }
  // shrink any row that would run past the box, so a combo fits whatever size the OBS source is
  function fit(root) {
    var avail = root.clientWidth - parseFloat(getComputedStyle(root).paddingLeft) - parseFloat(getComputedStyle(root).paddingRight);
    Array.prototype.forEach.call(root.querySelectorAll('.pn-row, .pn-card-top, .pn-tags'), function (row) {
      row.style.zoom = 1;
      var need = row.scrollWidth;
      if (need > avail && avail > 0) row.style.zoom = Math.max(0.3, avail / need * 0.98).toFixed(3);
    });
  }
  window.addEventListener('resize', function () { Array.prototype.forEach.call(document.querySelectorAll('.t-panel'), fit); });

  /* =====================================================================
     COMBOS
     ===================================================================== */
  function speedsCombo(sh) {
    var c = sh.club || {}, m = sh.measured || {};
    var cs = c.headSpeedMs != null ? SF.mph(c.headSpeedMs) : null, bs = sh.ballSpeedMs != null ? SF.mph(sh.ballSpeedMs) : null;
    var raw = m.ballSpeedMs != null ? SF.mph(m.ballSpeedMs) : null;
    var h = '<div class="pn-row">' + stat('Club', f1(cs), 'mph') + '<div class="pn-arrow">→</div>' + stat('Ball', f1(bs), 'mph', 'big') + stat('Smash', c.smashFactor != null ? c.smashFactor.toFixed(2) : '—', '') + '</div>';
    if (raw != null && bs != null && raw - bs >= 1) h += '<div class="pn-note">Raw ' + f0(raw) + ' → ' + f0(bs) + ' mph' + (sh.lie ? ' from the ' + esc(sh.lie.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()) : '') + '</div>';
    put('d-speeds', h);
  }
  function distanceCombo(sh) {
    if (sh.isPutt) { put('d-distance', '<div class="pn-row">' + stat('Putt', f0(SF.ft(sh.totalM)), 'ft', 'big') + '</div>'); return; }
    var roll = sh.totalM != null && sh.carryM != null ? SF.yd(sh.totalM - sh.carryM) : null;
    put('d-distance', '<div class="pn-row">' + stat('Total', f0(SF.yd(sh.totalM)), 'yds', 'big') + '</div>' +
      '<div class="pn-row sub">' + stat('Carry', f0(SF.yd(sh.carryM)), 'yds') + stat('Roll', roll == null ? '—' : (roll < 0 ? '−' : '') + Math.round(Math.abs(roll)), 'yds') + '</div>');
  }
  function launchCombo(sh) {
    put('d-flight', '<div class="pn-row">' + stat('Launch', f1(sh.launchAngleDeg), '°') + stat('Spin', f0(sh.backSpinRpm), 'rpm') +
      stat('Descent', f1(sh.descentAngleDeg != null ? sh.descentAngleDeg : (sh.projected || {}).descentAngleDeg), '°') + '</div>');
  }
  function spinsCombo(sh) {
    var m = sh.measured || {}, b = sh.backSpinRpm, sd = sh.sideSpinRpm;
    var tot = m.totalSpinRpm != null ? m.totalSpinRpm : (b != null ? Math.sqrt(b * b + (sd || 0) * (sd || 0)) : null);
    var side = sd == null ? ['—', ''] : [f0(Math.abs(sd)), Math.round(sd) === 0 ? 'rpm' : 'rpm ' + (sd > 0 ? 'R' : 'L')];
    put('d-spins', '<div class="pn-row">' + stat('Total', f0(tot), 'rpm', 'big') + stat('Back', f0(b), 'rpm') + stat('Side', side[0], side[1]) + '</div>');
  }
  function deliveryWords(c, hand) {
    var lh = hand === 'LH', pa = c.pathDeg, fa = c.faceAngleDeg, a = c.attackAngleDeg;
    return {
      path: pa == null ? ['—', ''] : [Math.abs(pa).toFixed(1), Math.abs(pa) < 0.05 ? '° Square' : '° ' + ((pa > 0) !== lh ? 'I-O' : 'O-I')],
      face: fa == null ? ['—', ''] : [Math.abs(fa).toFixed(1), Math.abs(fa) < 0.05 ? '° Square' : '° ' + ((fa > 0) !== lh ? 'Open' : 'Closed')],
      attack: a == null ? ['—', ''] : [Math.abs(a).toFixed(1), Math.abs(a) < 0.05 ? '°' : '° ' + (a > 0 ? 'Up' : 'Down')]
    };
  }
  function deliveryCombo(sh, hand) {
    var c = sh.club; if (!c) return;
    var w = deliveryWords(c, hand);
    put('d-delivery', '<div class="pn-row">' + stat('Path', w.path[0], w.path[1]) + stat('Face', w.face[0], w.face[1]) +
      stat('Attack', w.attack[0], w.attack[1]) + stat('Loft', f1(c.dynamicLoftDeg), '°') + '</div>');
  }
  function putterCombo(sh, hand) {
    var c = sh.club || {}, w = deliveryWords(c, hand);
    put('d-putter', '<div class="pn-row">' + stat('Putt speed', f1(sh.ballSpeedMs != null ? SF.mph(sh.ballSpeedMs) : null), 'mph', 'big') +
      stat('Path', w.path[0], w.path[1]) + stat('Face', w.face[0], w.face[1]) + '</div>' +
      (sh.totalM != null ? '<div class="pn-note">' + f0(SF.ft(sh.totalM)) + ' ft' + (sh.outcome === 'Holed' ? ' · Holed' : '') + '</div>' : ''));
  }
  function emptyCombos() {
    put('d-speeds', '<div class="pn-row">' + stat('Club', '—', 'mph') + '<div class="pn-arrow">→</div>' + stat('Ball', '—', 'mph', 'big') + stat('Smash', '—', '') + '</div>');
    put('d-distance', '<div class="pn-row">' + stat('Total', '—', 'yds', 'big') + '</div><div class="pn-row sub">' + stat('Carry', '—', 'yds') + stat('Roll', '—', 'yds') + '</div>');
    put('d-flight', '<div class="pn-row">' + stat('Launch', '—', '°') + stat('Spin', '—', 'rpm') + stat('Descent', '—', '°') + '</div>');
    put('d-spins', '<div class="pn-row">' + stat('Total', '—', 'rpm', 'big') + stat('Back', '—', 'rpm') + stat('Side', '—', 'rpm') + '</div>');
    put('d-delivery', '<div class="pn-row">' + stat('Path', '—', '°') + stat('Face', '—', '°') + stat('Attack', '—', '°') + stat('Loft', '—', '°') + '</div>');
    put('d-putter', '<div class="pn-row">' + stat('Putt speed', '—', 'mph', 'big') + stat('Path', '—', '°') + stat('Face', '—', '°') + '</div>');
  }

  /* =====================================================================
     DISPERSION — where your last shots with this club finished: left / right of the aim line and
     long / short of your average, with a 1-spread ring. Target points at the screen (?target=).
     ===================================================================== */
  function renderDispersion() {
    var root = $('d-disp'); if (!root) return;
    var p = cur(), club = p && p.club, L = (p && club && p.hist[club]) || [];
    var s = '<svg class="gx-svg" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid meet">';
    var title = club ? SF.clubName(club) : 'Dispersion';
    if (!L.length) {
      root.innerHTML = s + '<text class="pn-svgtitle" x="200" y="34" text-anchor="middle">' + esc(title) + '</text><text class="gx-cap" x="200" y="210" text-anchor="middle">No shots with this club yet</text></svg>';
      return;
    }
    var tot = L.map(function (x) { return x.t; }), off = L.map(function (x) { return x.o; });
    var mean = tot.reduce(function (a, b) { return a + b; }, 0) / tot.length, mo = off.reduce(function (a, b) { return a + b; }, 0) / off.length;
    var sd = function (a, m) { return Math.sqrt(a.reduce(function (s2, v) { return s2 + (v - m) * (v - m); }, 0) / Math.max(1, a.length - 1)); };
    var sdt = L.length > 1 ? sd(tot, mean) : 0, sdo = L.length > 1 ? sd(off, mo) : 0;
    var span = Math.max(15, Math.max.apply(null, L.map(function (x) { return Math.max(Math.abs(x.o), Math.abs(x.t - mean)); })) * 1.15);
    var k = 140 / span, C = 205;
    s += '<g transform="rotate(' + TROT + ' 200 ' + C + ')">';
    for (var r = 10; r <= span; r += span > 45 ? 20 : 10) s += '<circle cx="200" cy="' + C + '" r="' + (r * k).toFixed(1) + '" class="pn-ring"/>';
    s += '<line x1="200" y1="' + (C + 150) + '" x2="200" y2="' + (C - 156) + '" class="gx-tline"/><polygon points="200,' + (C - 166) + ' 192,' + (C - 150) + ' 208,' + (C - 150) + '" class="gx-tdot"/>';
    if (L.length > 1) s += '<ellipse cx="' + (200 + mo * k).toFixed(1) + '" cy="' + C + '" rx="' + Math.max(3, sdo * k).toFixed(1) + '" ry="' + Math.max(3, sdt * k).toFixed(1) + '" class="pn-spread"/>';
    L.forEach(function (x, i) {
      var newest = i === L.length - 1;
      s += '<circle cx="' + (200 + x.o * k).toFixed(1) + '" cy="' + (C - (x.t - mean) * k).toFixed(1) + '" r="' + (newest ? 9 : 6) + '" class="' + (newest ? 'gx-hit' : 'pn-dot') + '" style="' + (newest ? '' : 'opacity:' + (0.35 + 0.5 * i / L.length).toFixed(2)) + '"/>';
    });
    s += '</g>';
    var side = lr(mo, 0, 0.5);
    s += '<text class="pn-svgtitle" x="200" y="34" text-anchor="middle">' + esc(title) + ' · ' + L.length + (L.length === 1 ? ' shot' : ' shots') + '</text>' +
      '<text class="gx-cap" x="200" y="388" text-anchor="middle">Avg ' + f0(mean) + ' yds · ' + (side[1] ? side[0] + ' ' + side[1] : 'on line') + ' · spread ±' + f0(sdo) + '</text></svg>';
    root.innerHTML = s;
  }

  /* =====================================================================
     SESSION — per club this session: shots, average carry / total, longest, average ball speed.
     ===================================================================== */
  function renderSession() {
    var root = $('d-session'); if (!root) return;
    var p = cur();
    var rows = p ? Object.keys(p.hist).map(function (club) {
      var L = p.hist[club].filter(function (x) { return !x.putt; }); if (!L.length) return null;
      var avg = function (f) { var v = L.map(f).filter(function (x) { return x != null; }); return v.length ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : null; };
      return { club: club, n: p.allN[club] || L.length, carry: avg(function (x) { return x.c; }), total: avg(function (x) { return x.t; }), best: Math.max.apply(null, L.map(function (x) { return x.t; })), bs: avg(function (x) { return x.bs; }) };
    }).filter(Boolean) : [];
    rows.sort(function (a, b) { return (b.carry || 0) - (a.carry || 0); });
    var h = '<div class="pn-title">Session' + (p && p.name && S.order.length > 1 ? ' · ' + esc(p.name) : '') + '</div>';
    if (!rows.length) { root.innerHTML = h + '<div class="pn-empty">Hit a few shots and your clubs show here</div>'; return; }
    h += '<table class="pn-table"><tr><th>Club</th><th>Shots</th><th>Carry</th><th>Total</th><th>Long</th><th>Ball</th></tr>';
    rows.slice(0, SF.num('rows', 8)).forEach(function (r) {
      h += '<tr' + (p.club === r.club ? ' class="on"' : '') + '><td>' + esc(SF.clubName(r.club)) + '</td><td>' + r.n + '</td><td>' + f0(r.carry) + '</td><td>' + f0(r.total) + '</td><td>' + f0(r.best) + '</td><td>' + f0(r.bs) + '</td></tr>';
    });
    root.innerHTML = h + '</table><div class="pn-foot">yards · ball speed mph · last ' + KEEP + ' per club</div>';
  }

  /* =====================================================================
     GAME PANELS
     ===================================================================== */
  function toParOf(p) {
    var hs = Object.keys(p.card);
    if (!hs.length) return p.toPar;
    return hs.reduce(function (a, n) { return a + (p.card[n].toPar || 0); }, 0);
  }
  function parText(v) { return v == null ? '—' : v === 0 ? 'E' : (v > 0 ? '+' : '−') + Math.abs(v); }
  function renderLeaderboard() {
    var root = $('d-leader'); if (!root) return;
    var ids = S.order.length ? S.order : Object.keys(S.players).map(Number);
    var rows = ids.map(function (id) { var p = P(id); return { id: id, name: nameOf(id), tp: toParOf(p), thru: Object.keys(p.card).length, total: p.total }; });
    rows.sort(function (a, b) { return (a.tp == null ? 999 : a.tp) - (b.tp == null ? 999 : b.tp); });
    var h = '<div class="pn-title">Leaderboard</div>';
    if (!rows.length) { root.innerHTML = h + '<div class="pn-empty">Waiting for a round</div>'; return; }
    h += '<table class="pn-table lb">';
    rows.forEach(function (r, i) {
      var tied = rows.filter(function (x) { return x.tp === r.tp; }).length > 1, pos = rows.findIndex(function (x) { return x.tp === r.tp; }) + 1;
      h += '<tr' + (r.id === S.active ? ' class="on"' : '') + '><td class="pos">' + (r.tp == null ? '' : (tied ? 'T' : '') + pos) + '</td><td class="nm">' + esc(r.name) +
        '</td><td class="tp' + (r.tp < 0 ? ' under' : '') + '">' + parText(r.tp) + '</td><td class="th">' + (r.thru ? 'Thru ' + r.thru : '') + '</td></tr>';
    });
    root.innerHTML = h + '</table>';
  }
  // Longest drive / closest to the pin: Pureplay's contest when the round has wagers, else counted here.
  var mine = { ld: null, ldAny: null, ctp: null };
  function renderLongDrive() {
    var root = $('d-ld'); if (!root) return;
    var l = S.wagers && S.wagers.leaders, ld = l ? l.longestDrive : mine.ld, any = l ? l.longestDriveAnyLie : mine.ldAny;
    var h = '<div class="pn-title">Longest drive</div>';
    if (!ld && !any) { root.innerHTML = h + '<div class="pn-empty">Par 4 and 5 tee shots in the fairway count</div>'; return; }
    if (ld) h += '<div class="pn-leader"><div class="nm">' + esc(nameOf(ld.playerId)) + '</div><div class="v">' + f0(SF.yd(ld.distanceM)) + '<small>yds</small></div>' +
      (ld.holeNumber ? '<div class="sub">Hole ' + ld.holeNumber + ' · in the fairway</div>' : '') + '</div>';
    if (any && (!ld || any.playerId !== ld.playerId || Math.abs(any.distanceM - ld.distanceM) > 0.5))
      h += '<div class="pn-note">Longest any lie: ' + esc(nameOf(any.playerId)) + ' ' + f0(SF.yd(any.distanceM)) + ' yds</div>';
    root.innerHTML = h;
  }
  function renderCtp() {
    var root = $('d-ctp'); if (!root) return;
    var l = S.wagers && S.wagers.leaders, c3 = l ? l.nearestThePinPar3 : mine.ctp;
    var h = '<div class="pn-title">Closest to the pin</div>';
    if (!c3) { root.innerHTML = h + '<div class="pn-empty">Par 3 tee shots on the green count</div>'; return; }
    h += '<div class="pn-leader"><div class="nm">' + esc(nameOf(c3.playerId)) + '</div><div class="v">' + esc(feetIn(c3.distanceM)) + '</div>' +
      (c3.holeNumber ? '<div class="sub">Hole ' + c3.holeNumber + '</div>' : '') + '</div>';
    var more = [];
    if (l && l.nearestThePinPar4) more.push('Par 4: ' + esc(nameOf(l.nearestThePinPar4.playerId)) + ' ' + feetIn(l.nearestThePinPar4.distanceM));
    if (l && l.nearestThePinPar5) more.push('Par 5: ' + esc(nameOf(l.nearestThePinPar5.playerId)) + ' ' + feetIn(l.nearestThePinPar5.distanceM));
    if (more.length) h += '<div class="pn-note">' + more.join(' · ') + '</div>';
    root.innerHTML = h;
  }
  function renderSkins() {
    var root = $('d-skins'); if (!root) return;
    var w = S.wagers, sk = w && w.skins;
    var h = '<div class="pn-title">Skins</div>';
    if (!sk) { root.innerHTML = h + '<div class="pn-empty">' + (w ? 'Skins aren’t on in this round' : 'No skins in this round yet') + '</div>'; return; }
    h += '<div class="pn-stake">Next hole worth <b>' + sk.atStake + '</b> skin' + (sk.atStake === 1 ? '' : 's') + '</div><table class="pn-table lb">';
    (sk.totals || []).slice().sort(function (a, b) { return a.rank - b.rank; }).forEach(function (t) {
      var nm = t.playerId != null ? nameOf(t.playerId) : ('Team ' + (t.teamIndex + 1));
      h += '<tr' + (t.playerId === S.active ? ' class="on"' : '') + '><td class="nm">' + esc(nm) + '</td><td class="tp">' + t.skins + '</td></tr>';
    });
    h += '</table>';
    var last = (w.holes || []).filter(function (x) { return x.skins && (x.skins.winnerPlayerId != null || x.skins.winnerTeamIndex != null || x.skins.carried); }).pop();
    if (last) h += '<div class="pn-note">Hole ' + last.holeNumber + ': ' + (last.skins.carried ? 'tied, carried over' :
      esc(last.skins.winnerPlayerId != null ? nameOf(last.skins.winnerPlayerId) : 'Team ' + (last.skins.winnerTeamIndex + 1)) + ' won ' + last.skins.awarded) + '</div>';
    root.innerHTML = h;
  }

  /* =====================================================================
     LAST SHOT — a card of the shot you just hit.
     ===================================================================== */
  function renderLastShot() {
    var root = $('d-lastshot'); if (!root) return;
    var p = cur(), sh = p && p.last;
    if (!sh) { root.innerHTML = '<div class="pn-title">Last shot</div><div class="pn-empty">Waiting for a shot</div>'; return; }
    var who = S.order.length > 1 && p.name ? esc(p.name) + ' · ' : '';
    var h = '<div class="pn-card-top"><span class="club">' + esc(SF.clubName(sh.clubName)) + '</span><span class="who">' + who + 'Shot ' + (sh.strokeNumber || '') + '</span></div>';
    if (sh.isPutt) h += '<div class="pn-row">' + stat('Putt', f0(SF.ft(sh.totalM)), 'ft', 'big') + stat('Speed', f1(sh.ballSpeedMs != null ? SF.mph(sh.ballSpeedMs) : null), 'mph') + '</div>';
    else h += '<div class="pn-row">' + stat('Total', f0(SF.yd(sh.totalM)), 'yds', 'big') + stat('Carry', f0(SF.yd(sh.carryM)), 'yds') + stat('Ball', f0(sh.ballSpeedMs != null ? SF.mph(sh.ballSpeedMs) : null), 'mph') + '</div>';
    var tags = [];
    if (sh.shape) tags.push('<span class="pn-tag">' + esc(sh.shape) + '</span>');
    var res = sh.outcome === 'Holed' ? 'Holed' : sh.outcome === 'InPlay' && sh.lie ? sh.lie.replace(/([a-z])([A-Z])/g, '$1 $2') : sh.outcome;
    if (res) tags.push('<span class="pn-tag ' + (/Holed|Green|Fairway/.test(res) ? 'good' : /OB|Water|Lost|Unplayable/.test(res) ? 'bad' : '') + '">' + esc(res === 'OB' ? 'Out of bounds' : res) + '</span>');
    if (sh.endDistToHoleM != null && sh.outcome !== 'Holed') tags.push('<span class="pn-tag dim">' + ((sh.lie ? sh.lie === 'Green' : sh.endDistToHoleM < 20) ? f0(SF.ft(sh.endDistToHoleM)) + ' ft to cup' : f0(SF.yd(sh.endDistToHoleM)) + ' yds left') + '</span>');
    root.innerHTML = h + '<div class="pn-tags">' + tags.join('') + '</div>'; fit(root);
  }

  function renderAll() {
    renderDispersion(); renderSession(); renderLeaderboard(); renderLongDrive(); renderCtp(); renderSkins(); renderLastShot();
  }

  /* ---------- events ---------- */
  function cardRow(p, n) { return p.card[n] || (p.card[n] = {}); }
  function handle(ev, d) {
    var p, sh;
    switch (ev) {
      case 'state.snapshot':
        if (!SF.inSession(d)) { S.order = []; S.wagers = null; renderAll(); break; }
        if (d.hole) S.hole = { number: d.hole.number, par: d.hole.par };
        if (d.turn && d.turn.activeShooterId != null) S.active = d.turn.activeShooterId;
        S.order = (d.players || []).map(function (x) { return x.playerId; });
        (d.players || []).forEach(function (x) { p = P(x.playerId); p.name = x.name; p.club = x.club; p.hand = x.handedness || p.hand; if (x.toPar != null) p.toPar = x.toPar; if (x.totalStrokes != null) p.total = x.totalStrokes; });
        (d.scorecard || []).forEach(function (sc) { var cp = P(sc.playerId); (sc.holes || []).forEach(function (h) { cp.card[h.holeNumber] = { toPar: h.strokes != null && h.par != null ? h.strokes - h.par : null }; }); });
        if ('wagers' in d) S.wagers = d.wagers;
        renderAll();
        break;
      case 'match.started': if (d.playerIds) S.order = d.playerIds.slice(); mine = { ld: null, ldAny: null, ctp: null }; break;
      case 'player.joined': p = P(d.playerId); p.name = d.name; p.hand = d.handedness || p.hand; if (S.order.indexOf(d.playerId) < 0) S.order.push(d.playerId); renderLeaderboard(); break;
      case 'player.changed': if (d.current) { p = P(d.playerId); p.name = d.current.name; p.hand = d.current.handedness || p.hand; } renderAll(); break;
      case 'player.left': S.order = S.order.filter(function (id) { return id !== d.playerId; }); renderLeaderboard(); break;
      case 'hole.started': S.hole = { number: d.holeNumber, par: d.par }; break;
      case 'turn.changed': S.active = d.currentPlayerId; renderAll(); break;
      case 'player.club_changed': P(d.playerId).club = d.current; if (d.playerId === S.active) renderDispersion(); break;
      case 'wagers.updated': S.wagers = d.wagers; renderLongDrive(); renderCtp(); renderSkins(); break;
      case 'shot.initialized':
        S.active = d.playerId; p = P(d.playerId); if (d.club) p.club = d.club;
        sh = shot(d.shotId); sh.clubName = d.club || p.club; sh.strokeNumber = d.strokeNumber; sh.playerId = d.playerId;
        renderDispersion(); renderSession(); renderLeaderboard();
        break;
      case 'lie.changed': if (d.shotId) shot(d.shotId).lie = d.surface; break;
      case 'shot.launched':
        sh = shot(d.shotId); p = P(d.playerId);
        ['ballSpeedMs', 'launchAngleDeg', 'directionDeg', 'backSpinRpm', 'sideSpinRpm', 'measured', 'projected'].forEach(function (k) { if (d[k] !== undefined) sh[k] = d[k]; });
        if (d.club) sh.club = d.club;
        sh.clubName = sh.clubName || p.club;
        var sp = SF.shotShape && sh.clubName !== 'Putter' ? SF.shotShape(d.directionDeg, d.sideSpinRpm, p.hand, d.projected && d.projected.offlineM) : null; sh.shape = sp ? sp.name : null;
        speedsCombo(sh); launchCombo(sh); spinsCombo(sh);
        if (sh.club) { deliveryCombo(sh, p.hand); if (sh.clubName === 'Putter') putterCombo(sh, p.hand); }
        break;
      case 'shot.completed':
        sh = shot(d.shotId); p = P(d.playerId);
        ['isPutt', 'carryM', 'totalM', 'apexM', 'outcome', 'lie', 'endDistToHoleM', 'offlineM', 'descentAngleDeg', 'strokeNumber'].forEach(function (k) { if (d[k] !== undefined) sh[k] = d[k]; });
        if (d.club) sh.club = d.club;
        if (d.lie) sh.endLie = d.lie;
        sh.lie = sh.lie || null; sh.clubName = sh.clubName || p.club;
        var endLie = d.lie || null; sh.lieAfter = endLie;
        // last shot card shows where it finished
        p.last = { clubName: sh.clubName, strokeNumber: sh.strokeNumber, isPutt: sh.isPutt, totalM: sh.totalM, carryM: sh.carryM, ballSpeedMs: sh.ballSpeedMs,
          shape: sh.shape, outcome: d.outcome, lie: endLie, endDistToHoleM: d.endDistToHoleM };
        speedsCombo(sh); distanceCombo(sh); launchCombo(sh); spinsCombo(sh);
        if (sh.club) deliveryCombo(sh, p.hand);
        if (sh.isPutt || sh.clubName === 'Putter') putterCombo(sh, p.hand);
        // history for dispersion / session (full shots that landed somewhere measurable)
        if (!sh.isPutt && sh.totalM != null && !sh.counted && ['OB', 'Lost'].indexOf(d.outcome) < 0) {
          sh.counted = true;
          var off = d.offlineM != null ? d.offlineM : (sh.projected && sh.projected.offlineM != null ? sh.projected.offlineM : (sh.directionDeg != null ? sh.totalM * Math.sin(sh.directionDeg * Math.PI / 180) : 0));
          var H = p.hist[sh.clubName] || (p.hist[sh.clubName] = []);
          H.push({ t: SF.yd(sh.totalM), c: sh.carryM != null ? SF.yd(sh.carryM) : null, o: SF.yd(off), bs: sh.ballSpeedMs != null ? SF.mph(sh.ballSpeedMs) : null });
          while (H.length > KEEP) H.shift();
          p.allN = p.allN || {}; p.allN[sh.clubName] = (p.allN[sh.clubName] || 0) + 1;
          // our own contest count, used when the round has no wagers section
          var par = S.hole && S.hole.par;
          if (sh.strokeNumber === 1 && par >= 4) {
            var dist = sh.totalM;
            if (!mine.ldAny || dist > mine.ldAny.distanceM) mine.ldAny = { playerId: d.playerId, distanceM: dist, holeNumber: S.hole.number };
            if (endLie === 'Fairway' && (!mine.ld || dist > mine.ld.distanceM)) mine.ld = { playerId: d.playerId, distanceM: dist, holeNumber: S.hole.number };
          }
          if (sh.strokeNumber === 1 && par === 3 && (endLie === 'Green' || d.outcome === 'Green' || d.outcome === 'Holed') && d.endDistToHoleM != null &&
              (!mine.ctp || d.endDistToHoleM < mine.ctp.distanceM)) mine.ctp = { playerId: d.playerId, distanceM: d.endDistToHoleM, holeNumber: S.hole.number };
        }
        renderDispersion(); renderSession(); renderLastShot(); renderLongDrive(); renderCtp();
        break;
      case 'hole.completed':
        (d.results || []).forEach(function (r) { cardRow(P(r.playerId), d.holeNumber).toPar = r.grossToPar; if (r.holeStrokes != null) { /* total follows the snapshot */ } });
        renderLeaderboard();
        break;
      case 'score.updated':
        if (d.final && d.holeNumber != null) { p = P(d.playerId); cardRow(p, d.holeNumber).toPar = d.grossToPar; if (d.totalStrokes != null) p.total = d.totalStrokes; renderLeaderboard(); }
        break;
      case 'context.invalidated': S = { active: null, players: {}, order: [], hole: null, wagers: null, shots: {} }; mine = { ld: null, ldAny: null, ctp: null }; emptyCombos(); renderAll(); break;
    }
  }

  emptyCombos(); renderAll();
  if (SF.data && SF.data.handle) {
    var orig = SF.data.handle;
    SF.data.handle = function (ev, d, meta) { orig(ev, d, meta); try { handle(ev, d, meta); } catch (e) { console.error('[stein-floor] panels', e); } };
  }
  SF.panels = { handle: handle };
})(window.SF = window.SF || {});
