/* Stein Sim Floor — starts a layer and shares ONE connection to the sim across every source.

   All Stein Floor sources (data panel, each tile, animations) open at the same time in OBS.
   The first one to start becomes the "leader": it connects to the sim (or plays the demo round)
   and passes every event to the others over a BroadcastChannel. If the leader source is closed
   or refreshed, another source takes over automatically. Result: the sim sees a single app,
   "Stein Floor", no matter how many tiles you place.

   If sharing is not available (very old browser engine), each source connects on its own. */
(function (SF) {
  'use strict';

  var CHANNEL = 'stein-floor', LOCK = 'stein-floor-leader';
  var CACHE_MAX = 500;

  SF.boot = function (opts) {
    var demo = SF.params.get('demo');
    var shared = SF.params.get('shared') !== '0' && 'BroadcastChannel' in window && navigator.locks && navigator.locks.request;
    var myId = Math.random().toString(36).slice(2);
    var isLeader = false, heardLeader = false, ch = null;
    var cache = [], lastStatus = null;

    if (SF.params.get('bg') === 'black') document.body.classList.add('preview-bg');
    if (SF.params.get('status') === '0') { var s = document.getElementById('status'); if (s) s.style.display = 'none'; }
    if (SF.params.get('debug') === '1') {
      var log = document.createElement('pre');
      log.style.cssText = 'position:fixed;right:1vmin;top:1vmin;width:46vmin;max-height:60vh;overflow:hidden;font:1.6vmin/1.35 monospace;color:#8c8;margin:0;opacity:.85';
      document.body.appendChild(log);
      SF.debug = function (name, data) { log.textContent = name + ' ' + JSON.stringify(data).slice(0, 140) + '\n' + log.textContent.slice(0, 4000); };
    }

    function deliver(name, data, meta) {
      if (SF.debug) SF.debug(name, data);
      try { opts.onEvent(name, data || {}, meta || {}); } catch (e) { if (window.console) console.error(e); }
    }

    // Keep enough history that a source opened mid-round can catch up to the current state.
    function remember(name, data, msg) {
      var turnRefresh = msg && msg.requestId === 'turns';   // routine refresh: keep the shot history for late joiners
      if ((name === 'state.snapshot' && !turnRefresh) || name === 'context.invalidated') cache = [];
      cache.push([name, data]);
      if (cache.length > CACHE_MAX) cache.splice(1, cache.length - CACHE_MAX);
    }

    // The leader's job: get events (sim or demo), use them here, and pass them on.
    function lead() {
      if (isLeader) return;
      isLeader = true;
      var origStatus = SF.status;
      SF.status = function (text, kind) {
        lastStatus = [text, kind];
        origStatus(text, kind);
        if (ch) ch.postMessage({ t: 'status', text: text, kind: kind });
      };
      var onEvent = function (name, data, msg) {
        remember(name, data, msg);
        if (ch) ch.postMessage({ t: 'ev', name: name, data: data });
        deliver(name, data);
      };
      if (demo) {
        SF.status('Demo round', 'ok');
        SF.demo.play(onEvent, demo === 'fast' ? 0.4 : 1);
      } else {
        SF.connect({ key: shared ? 'hub' : opts.key, name: shared ? 'Stein Floor' : opts.name, onEvent: onEvent, onRestart: opts.onRestart });
      }
    }

    if (!shared) { lead(); return; }

    ch = new BroadcastChannel(CHANNEL + (demo ? '-demo' : ''));
    ch.onmessage = function (e) {
      var m = e.data || {};
      if (isLeader) {
        if (m.t === 'sync') ch.postMessage({ t: 'replay', to: m.from, events: cache, status: lastStatus });
        return;
      }
      if (m.t === 'ev') { heardLeader = true; deliver(m.name, m.data); }
      else if (m.t === 'status') { heardLeader = true; SF.status(m.text, m.kind); }
      else if (m.t === 'replay' && m.to === myId) {
        heardLeader = true;
        if (m.status) SF.status(m.status[0], m.status[1]);
        (m.events || []).forEach(function (ev) { deliver(ev[0], ev[1], { replay: true }); });
      }
    };

    // Whoever gets the lock leads. The lock is held until this source closes.
    navigator.locks.request(LOCK + (demo ? '-demo' : ''), function () { lead(); return new Promise(function () {}); });

    // Not the leader? Ask the leader for the current state.
    setTimeout(function () { if (!isLeader) { SF.status('Joining Stein Floor…', 'wait'); ch.postMessage({ t: 'sync', from: myId }); } }, 250);
    // Safety net: if no leader answers (sharing blocked), connect on our own.
    setTimeout(function () {
      if (!isLeader && !heardLeader) { shared = false; ch.close(); ch = null; lead(); }
    }, 5000);
  };
})(window.SF = window.SF || {});
