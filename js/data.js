/* Stein Sim Floor — data panel: club at address, then ball and shot numbers. */
(function (SF) {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var st = { hole: null, players: {}, active: null, stroke: null, multi: false };

  function player(id) { return st.players[id] || (st.players[id] = { name: null, club: null, clubId: null, bag: null, distM: null, lie: null, ud: null, lr: null, hand: 'RH' }); }
  function cur() { return st.active != null ? player(st.active) : null; }
  function fmt(v, dp) { return v == null || !isFinite(v) ? '—' : (dp ? v.toFixed(dp) : Math.round(v).toLocaleString('en-US')); }
  function clubLabel(p) {
    if (!p || !p.club) return '—';
    if (p.bag && p.clubId) { for (var i = 0; i < p.bag.length; i++) if (p.bag[i].clubId === p.clubId && p.bag[i].name) return p.bag[i].name; }
    return SF.clubName(p.club);
  }
  function onGreen(p) { return p && (p.lie === 'Green' || (p.distM != null && p.distM < 20)); }

  /* ---------- top + address section ---------- */
  function renderAddress() {
    var h = st.hole, p = cur();
    $('d-hole').textContent = h ? ('Hole ' + h.number + ' · Par ' + h.par + (h.yards ? ' · ' + h.yards + ' yds' : '')) : 'Stein Golf';
    var right = [];
    if (st.multi && p && p.name) right.push(p.name);
    if (st.stroke) right.push('Shot ' + st.stroke);
    $('d-shot').textContent = right.join(' · ');
    $('d-club').textContent = clubLabel(p);

    var pin = $('d-pin');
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
    $('d-lie').innerHTML = lie.join(' · ');
    $('data').classList.toggle('idle', !h);
  }

  /* ---------- shot numbers ---------- */
  var CELLS = ['c-speed', 'c-launch', 'c-spin', 'c-dir', 'c-carry', 'c-total', 'c-apex', 'c-left'];
  function setCell(id, k, v, unit, flash) {
    var c = $(id); c.querySelector('.k').textContent = k;
    c.querySelector('.v').innerHTML = v + (unit && v !== '—' ? '<small>' + unit + '</small>' : '');
    if (flash && v !== '—') { c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); }
  }
  function setLabel(text, outcome, kind) {
    $('d-label-text').textContent = text;
    var o = $('d-outcome');
    o.style.display = outcome ? '' : 'none';
    o.textContent = outcome || '';
    o.className = 'd-outcome' + (kind ? ' ' + kind : '');
  }
  function launch(d, flash) {
    setCell('c-speed', 'Ball speed', fmt(SF.mph(d.ballSpeedMs), 1), 'mph', flash);
    setCell('c-launch', 'Launch', fmt(d.launchAngleDeg, 1), '°', flash);
    setCell('c-spin', 'Back spin', fmt(d.backSpinRpm), 'rpm', flash);
    var dir = d.directionDeg;
    setCell('c-dir', 'Start line', dir == null ? '—' : (Math.abs(dir) < 0.1 ? '0.0' : Math.abs(dir).toFixed(1)), dir == null || Math.abs(dir) < 0.1 ? '°' : ('° ' + (dir > 0 ? 'R' : 'L')), flash);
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
    else if (left != null && left < 20) setCell('c-left', 'To cup', fmt(SF.ft(left)), 'ft', flash);
    else setCell('c-left', 'To pin', fmt(SF.yd(left)), 'yds', flash);
  }
  function clearResult() {
    setCell('c-carry', 'Carry', '—'); setCell('c-total', 'Total', '—'); setCell('c-apex', 'Apex', '—'); setCell('c-left', 'To pin', '—');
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
    st = { hole: null, players: {}, active: null, stroke: null, multi: false };
    CELLS.forEach(function (id) { setCell(id, $(id).querySelector('.k').textContent, '—'); });
    setLabel('Last shot', null); $('d-grid').classList.add('stale');
    renderAddress();
  }

  SF.data = {
    init: function () { resetAll(); },
    handle: function (ev, d) {
      var p;
      switch (ev) {
        case 'state.snapshot':
          if (!d.session || (!d.session.matchActive && !d.course)) { resetAll(); break; }
          st.hole = d.hole ? { number: d.hole.number, par: d.hole.par, yards: d.hole.yards } : st.hole;
          (d.players || []).forEach(function (x) {
            p = player(x.playerId);
            p.name = x.name; p.club = x.club; p.clubId = x.clubId; p.bag = x.bag; p.distM = x.distanceToHoleM; p.lie = x.lie; p.hand = x.handedness;
          });
          st.multi = (d.players || []).length > 1;
          if (d.turn) st.active = d.turn.activeShooterId;
          if (d.shot) st.stroke = d.shot.strokeNumber;
          if (d.lie && cur()) { cur().ud = d.lie.slopeUpDownDeg; cur().lr = d.lie.slopeLeftRightDeg; }
          renderAddress();
          break;
        case 'match.started': st.multi = (d.playerIds || []).length > 1; break;
        case 'player.joined': p = player(d.playerId); p.name = d.name; p.hand = d.handedness || p.hand; p.bag = d.bag || p.bag; break;
        case 'player.changed': if (d.current) { p = player(d.playerId); p.name = d.current.name; p.hand = d.current.handedness; } renderAddress(); break;
        case 'player.bag_changed': player(d.playerId).bag = d.bag; renderAddress(); break;
        case 'hole.started':
          st.hole = { number: d.holeNumber, par: d.par, yards: d.yards }; st.stroke = null;
          st.multi = (d.playerIds || []).length > 1 || st.multi;
          renderAddress();
          break;
        case 'turn.changed': st.active = d.currentPlayerId; renderAddress(); break;
        case 'shot.initialized':
          st.active = d.playerId; st.stroke = d.strokeNumber;
          p = player(d.playerId);
          if (d.club) { p.club = d.club; p.clubId = d.clubId; }
          p.distM = d.distanceToHoleM; p.ud = p.lr = null;
          $('d-grid').classList.add('stale'); setLabel('Last shot', null);
          renderAddress();
          break;
        case 'player.club_changed':
          p = player(d.playerId); p.club = d.current; p.clubId = d.currentClubId; renderAddress();
          break;
        case 'lie.changed':
          p = player(d.playerId); if (d.surface) p.lie = d.surface; p.ud = d.slopeUpDownDeg; p.lr = d.slopeLeftRightDeg; renderAddress();
          break;
        case 'shot.launched':
          st.lastSide = d.sideSpinRpm;
          $('d-grid').classList.remove('stale'); setLabel('This shot', null);
          launch(d, true); clearResult();
          break;
        case 'shot.completed':
          p = player(d.playerId); p.distM = d.endDistToHoleM; if (d.lie) p.lie = d.lie;
          $('d-grid').classList.remove('stale');
          var b = outcomeBadge(d); setLabel(d.isPutt ? 'Putt' : 'This shot', b[0], b[1]);
          result(d, true); renderAddress();
          break;
        case 'context.invalidated': resetAll(); break;
      }
    }
  };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
})(window.SF = window.SF || {});
