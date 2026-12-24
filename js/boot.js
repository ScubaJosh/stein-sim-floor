/* Stein Sim Floor — starts a layer and shares ONE connection to the sim across every source.

   All Stein Floor sources (data panel, each tile, animations) run at the same time in OBS.
   They elect a "leader" among themselves over a BroadcastChannel: the leader connects to the
   console (or plays the demo round) and passes every event to the others. The leader sends a
   heartbeat every second; if it stops (source closed or refreshed), another source takes over
   within a few seconds using the saved key, so there is no new approval. If two sources ever
   both lead, the one with the lower id keeps the job and the other steps down.

   No browser locks are used: OBS serves local pages from http://absolute/, which is not a
   "secure context", so features like navigator.locks are switched off there.

   Only if BroadcastChannel itself is missing does each source connect on its own. */
(function (SF) {
  'use strict';

  var CHANNEL = 'stein-floor';
  var CACHE_MAX = 500, BEAT_MS = 1000, DEAD_MS = 3500, ELECT_MS = 1200;

  SF.boot = function (opts) {
    var demo = SF.params.get('demo');
    var shared = SF.params.get('shared') !== '0' && 'BroadcastChannel' in window;
    var myId = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    var isLeader = false, ch = null, source = null, beatTimer = null, lastBeat = 0;
    var cache = [], lastStatus = null, followLogged = false;
    var baseStatus = SF.status, off = false;

    // Turned off in the console: every source goes blank until it's turned on again.
    function blank(on) { off = !!on; document.documentElement.style.visibility = off ? 'hidden' : ''; }
    SF.setOff = function (on) {
      if (!!on === off) return;
      blank(on);
      if (ch && isLeader) ch.postMessage({ t: 'off', on: off });
    };

    if (SF.params.get('bg') === 'black') document.body.classList.add('preview-bg');
    if (SF.params.get('status') === '0') { var s = document.getElementById('status'); if (s) s.style.display = 'none'; }
    if (SF.params.get('debug') === '1') {
      var log = document.createElement('pre');
      log.style.cssText = 'position:fixed;right:1vmin;top:1vmin;width:46vmin;max-height:60vh;overflow:hidden;font:1.6vmin/1.35 monospace;color:#8c8;margin:0;opacity:.85';
      document.body.appendChild(log);
      SF.debug = function (name, data) { log.textContent = name + ' ' + JSON.stringify(data).slice(0, 140) + '\n' + log.textContent.slice(0, 4000); };
    }

    var page = (window.STEIN_TILE || SF.params.get('show') || location.pathname.split('/').pop() || '?');
    function diag(msg) {
      try { console.error('[stein-floor] ' + page + ': ' + msg + ' | origin=' + location.origin + ' bc=' + ('BroadcastChannel' in window) + ' ls=' + (function () { try { localStorage.setItem('_t', '1'); return 'ok'; } catch (e) { return 'off'; } })() + ' v=' + SF.VERSION + ' sim=' + (SF.params.get('host') || '127.0.0.1') + (SF.settings && SF.settings.host && !/[?&]host=/.test(location.search) ? ' (settings)' : '')); } catch (e) { /* ignore */ }
    }
    function deliver(name, data, meta) {
      if (SF.debug) SF.debug(name, data);
      try { opts.onEvent(name, data || {}, meta || {}); } catch (e) { if (window.console) console.error(e); }
    }

    // Everyone keeps recent history, so whoever leads next can catch late joiners up.
    function remember(name, data, msg) {
      var turnRefresh = msg && msg.requestId === 'turns';   // routine refresh: keep the shot history
      if ((name === 'state.snapshot' && !turnRefresh) || name === 'context.invalidated') cache = [];
      cache.push([name, data]);
      if (cache.length > CACHE_MAX) cache.splice(1, cache.length - CACHE_MAX);
    }

    /* ?sample=1 — show a fixed example shot (for gallery.html and layout planning). No connection. */
    if (SF.params.get('sample') === '1') {
      baseStatus('Sample data', 'ok');
      var P1 = { playerId: 1, name: 'Joshua', handedness: 'RH', club: 'Iron7', clubId: null, distanceToHoleM: 139, lie: 'Fairway', toPar: 3, totalStrokes: 26, hole: { strokes: 1, putts: 0 }, ball: [0, 238, 0], aim: null };
      var P2 = { playerId: 2, name: 'Will', handedness: 'RH', club: 'Driver', clubId: null, distanceToHoleM: 160, lie: 'Rough', toPar: 6, totalStrokes: 29 };
      var WAG = { enabled: true, skins: { atStake: 2, totals: [{ playerId: 1, teamIndex: null, skins: 3, rank: 1 }, { playerId: 2, teamIndex: null, skins: 1, rank: 2 }] },
        holes: [{ holeNumber: 5, skins: { winnerPlayerId: 1, winnerTeamIndex: null, awarded: 2, carried: false } }, { holeNumber: 6, skins: { winnerPlayerId: null, winnerTeamIndex: null, awarded: 0, carried: true } }],
        leaders: { nearestThePinPar3: { playerId: 1, distanceM: 2.46, holeNumber: 2 }, nearestThePinPar4: null, nearestThePinPar5: null,
          longestDrive: { playerId: 2, distanceM: 246.9, holeNumber: 4 }, longestDriveAnyLie: { playerId: 2, distanceM: 259.1, holeNumber: 1 } } };
      var EARLY = [[131, 135, 2.1], [127, 129, -3.4], [134, 139, 5.2], [129, 133, -1.0]].map(function (x, i) {
        return [['shot.initialized', { shotId: 'e' + i, playerId: 1, strokeNumber: 2, club: 'Iron7', distanceToHoleM: 140 }],
                ['shot.completed', { shotId: 'e' + i, playerId: 1, strokeNumber: 2, outcome: 'Green', isPutt: false, carryM: x[0] * 0.9144, totalM: x[1] * 0.9144, apexM: 26, startDistToHoleM: 140, endDistToHoleM: 6, lie: 'Green', offlineM: x[2] * 0.9144 }]];
      }).reduce(function (a, b) { return a.concat(b); }, []);
      [
        ['state.snapshot', { session: { matchActive: true, matchId: 'sample' }, course: { displayName: 'Stein Demo Links' }, hole: { number: 7, par: 4, yards: 412, pin: [0, 377, 0] }, settings: { conditions: { windSpeedMs: 4.0, windTowardDeg: 135 } },
          turn: { activeShooterId: 1, remainingPlayerIds: [1, 2] }, players: [P1, P2], lie: { surface: 'Fairway', slopeUpDownDeg: 1.8, slopeLeftRightDeg: -0.9, powerMinPct: 100, powerMaxPct: 100, spinMinPct: 100, spinMaxPct: 100, elevationToPinM: -2.4 }, readiness: { ready: false, shotId: null },
          wagers: WAG,
          scorecard: [{ playerId: 2, holes: [[1, 4, 6], [2, 3, 3], [3, 5, 6], [4, 4, 5], [5, 4, 5], [6, 3, 4]].map(function (h) { return { holeNumber: h[0], par: h[1], strokes: h[2] }; }) }, { playerId: 1, holes: [[1, 4, 5, 2, 'Left', 'Short'], [2, 3, 2, 1, 'NotApplicable', 'Made'], [3, 5, 5, 1, 'Fairway', 'Made'], [4, 4, 4, 2, 'Fairway', 'Made'], [5, 4, 6, 2, 'Right', 'Right'], [6, 3, 4, 2, 'NotApplicable', 'Long']].map(function (h) { return { holeNumber: h[0], par: h[1], strokes: h[2], putts: h[3], fairwayInRegulation: h[4], greenInRegulation: h[5] }; }) }] }],
      ].concat(EARLY).concat([
        ['shot.initialized', { shotId: 's', playerId: 1, strokeNumber: 2, club: 'Iron7', distanceToHoleM: 139 }],
        ['lie.changed', { shotId: 's', playerId: 1, surface: 'Fairway', slopeUpDownDeg: 1.8, slopeLeftRightDeg: -0.9, powerMinPct: 100, powerMaxPct: 100, spinMinPct: 100, spinMaxPct: 100, elevationToPinM: -2.4 }],
        ['shot.launched', { shotId: 's', playerId: 1, ballSpeedMs: 53.4, launchAngleDeg: 17.6, directionDeg: 1.4, backSpinRpm: 6480, sideSpinRpm: 650,
          measured: { totalSpinRpm: 6512, spinAxisDeg: 5.7 }, projected: { carryM: 135.6, apexM: 27.9, offlineM: 6.1, curveM: 3.4, descentAngleDeg: 47.2 }, powerPct: 100, spinPct: 100 }],
        ['shot.completed', { shotId: 's', playerId: 1, strokeNumber: 2, outcome: 'Green', isPutt: false, carryM: 133.2, totalM: 137.5, apexM: 27.4, startDistToHoleM: 139, endDistToHoleM: 5.5, lie: 'Green', holeStrokes: 2,
          offlineM: 4.8, descentAngleDeg: 46.8,
          club: { headSpeedMs: 38.6, smashFactor: 1.38, attackAngleDeg: -3.4, pathDeg: -1.8, faceAngleDeg: 1.3, dynamicLoftDeg: 24.1, impactPointXMm: 4, impactPointYMm: -2 } }],
        ['shot.ready_changed', { shotId: 's2', playerId: 1, ready: true }]
      ]).forEach(function (e, i) { setTimeout(function () { deliver(e[0], e[1]); }, 150 + i * 60); });
      return;
    }

    /* ---------- leading: get events (sim or demo), use them here, pass them on ---------- */
    function lead() {
      if (isLeader) return;
      isLeader = true;
      diag(shared ? 'leading (connecting for everyone)' : 'sharing unavailable, connecting on its own');
      SF.status = function (text, kind) {
        lastStatus = [text, kind];
        baseStatus(text, kind);
        if (ch && isLeader) ch.postMessage({ t: 'status', text: text, kind: kind });
      };
      var onEvent = function (name, data, msg) {
        if (!isLeader) return;
        remember(name, data, msg);
        if (ch) ch.postMessage({ t: 'ev', name: name, data: data, refresh: !!(msg && msg.requestId === 'turns') });
        deliver(name, data);
      };
      if (demo) {
        SF.status('Demo round', 'ok');
        var stopDemo = SF.demo.play(onEvent, demo === 'fast' ? 0.4 : 1);
        source = { stop: stopDemo };
      } else {
        source = SF.connect({ key: shared ? 'hub' : opts.key, name: shared ? 'Stein Floor' : opts.name, onEvent: onEvent, onRestart: opts.onRestart });
      }
      if (ch) { beat(); beatTimer = setInterval(beat, BEAT_MS); }
    }
    function beat() { if (ch && isLeader) ch.postMessage({ t: 'beat', id: myId, vis: visible() }); }
    function stepDown() {
      if (!isLeader) return;
      diag('another source is leading, handing over');
      isLeader = false;
      clearInterval(beatTimer); beatTimer = null;
      if (source && source.stop) source.stop();
      source = null;
      SF.status = baseStatus;
      lastBeat = Date.now();
    }

    if (!shared) { lead(); return; }

    /* A source that OBS isn't showing (in another scene, or hidden) gets put to sleep by the browser and
       only wakes about once a minute. So a visible source should hold the connection: visible beats
       hidden, then the lower id wins. */
    var obsVisible = true, leaderVis = true, takeoverTimer = null;
    function visible() { return obsVisible && !document.hidden; }
    function maybeTakeOver() {
      if (isLeader || leaderVis || !visible() || takeoverTimer) return;
      takeoverTimer = setTimeout(function () { takeoverTimer = null; if (!isLeader && !leaderVis && visible()) lead(); }, 200 + Math.random() * 600);
    }
    function visChanged() {
      if (isLeader) beat();            // tell the others straight away
      else maybeTakeOver();
    }
    window.addEventListener('obsSourceVisibleChanged', function (e) { obsVisible = !!(e.detail && e.detail.visible); visChanged(); });
    window.addEventListener('obsSourceActiveChanged', function (e) { if (e.detail && e.detail.active === false) obsVisible = false; else if (e.detail && e.detail.active) obsVisible = true; visChanged(); });
    document.addEventListener('visibilitychange', visChanged);

    ch = new BroadcastChannel(CHANNEL + (demo ? '-demo' : ''));
    ch.onmessage = function (e) {
      var m = e.data || {};
      if (m.t === 'beat') {
        if (m.id === myId) return;
        var mine = visible(), theirs = m.vis !== false;
        if (isLeader) {                                                      // two leaders: visible wins, then lower id
          if ((theirs && !mine) || (theirs === mine && m.id < myId)) stepDown(); else { beat(); return; }
        }
        lastBeat = Date.now(); leaderVis = theirs;
        maybeTakeOver();
        return;
      }
      if (m.t === 'sync') {
        if (isLeader) { beat(); ch.postMessage({ t: 'replay', to: m.from, events: cache, status: lastStatus, off: off }); }
        return;
      }
      if (isLeader) return;
      if (!followLogged && (m.t === 'ev' || m.t === 'replay' || m.t === 'status')) { followLogged = true; diag('following the leader (sharing works)'); }
      if (m.t === 'ev') { lastBeat = Date.now(); remember(m.name, m.data, m.refresh ? { requestId: 'turns' } : null); deliver(m.name, m.data); }
      else if (m.t === 'off') { lastBeat = Date.now(); blank(m.on); }
      else if (m.t === 'status') { lastBeat = Date.now(); baseStatus(m.text, m.kind); }
      else if (m.t === 'replay' && m.to === myId) {
        lastBeat = Date.now();
        blank(m.off);
        if (m.status) baseStatus(m.status[0], m.status[1]);
        cache = (m.events || []).slice();
        cache.forEach(function (ev) { deliver(ev[0], ev[1], { replay: true }); });
      }
    };

    // On start: ask whether anyone already leads. If nobody answers, take the job.
    baseStatus('Joining Stein Floor…', 'wait');
    ch.postMessage({ t: 'sync', from: myId });
    setTimeout(function () {
      if (!isLeader && Date.now() - lastBeat > ELECT_MS) lead();
    }, ELECT_MS + Math.random() * 1500);

    // Watchdog: if the leader goes quiet, step in (with a little random delay so sources don't all jump at once).
    setInterval(function () {
      if (isLeader || !lastBeat) return;
      var dead = visible() ? DEAD_MS : DEAD_MS * 3;                        // hidden sources wait longer, so a visible one steps in first
      if (Date.now() - lastBeat > dead) {
        setTimeout(function () { if (!isLeader && Date.now() - lastBeat > dead) { lead(); } }, Math.random() * 800);
      }
    }, BEAT_MS);
  };
})(window.SF = window.SF || {});
