/* Stein Sim Floor — connection to the console on the sim PC (WebSocket, PurePlay's Accessory API v1).
   The console holds the one connection to PurePlay and passes every event on, in PurePlay's own
   format, at ws://<sim PC>:8780/floor. With direct=1 the floor connects to PurePlay by itself instead,
   as its own app there; it never does that on its own.
   Classic script (not a module) so it loads from file:// inside an OBS Browser Source. */
(function (SF) {
  'use strict';

  SF.VERSION = '1.5.2b3';

  /* Portrait: a source taller than it is wide (the strip above the mat, the strip behind the border)
     gets the "portrait" class, so titles wrap and birds fly away from the golfer instead of across. */
  /* Is the game in a session worth showing? A round, a course practice, the driving range or the
     training center all count (session.mode); only the menu (no mode, no match, no course) doesn't. */
  SF.inSession = function (d) {
    var s = d && d.session;
    return !!(s && (s.matchActive || s.mode || d.course));
  };
  function orient() { document.documentElement.classList.toggle('portrait', window.innerHeight > window.innerWidth * 1.15); }
  orient(); window.addEventListener('resize', orient);

  /* ---------- small shared helpers ---------- */
  /* Options come from the page address (?host=…&target=…). Anything the address leaves out falls back
     to stein-settings.js in the floor folder (copy stein-settings.example.js and rename it), so the
     PurePlay address, your height and the like are typed once for every page. The address always wins. */
  var URLP = new URLSearchParams(location.search);
  SF.settings = (window.STEIN_SETTINGS && typeof window.STEIN_SETTINGS === 'object') ? window.STEIN_SETTINGS : {};
  SF.params = {
    get: function (k) {
      if (URLP.has(k)) return URLP.get(k);
      var v = SF.settings[k];
      return v == null || v === '' ? null : String(v);
    },
    has: function (k) { return URLP.has(k) || (SF.settings[k] != null && SF.settings[k] !== ''); }
  };
  SF.num = function (k, d) { var v = parseFloat(SF.params.get(k)); return isFinite(v) ? v : d; };
  SF.M_TO_YD = 1.0936133; SF.M_TO_FT = 3.2808399; SF.MS_TO_MPH = 2.2369363;
  SF.yd = function (m) { return m == null ? null : m * SF.M_TO_YD; };
  SF.ft = function (m) { return m == null ? null : m * SF.M_TO_FT; };
  SF.mph = function (ms) { return ms == null ? null : ms * SF.MS_TO_MPH; };
  SF.clubName = function (t) {
    if (!t) return '—';
    var m;
    if (t === 'Driver' || t === 'Putter') return t;
    if ((m = /^Wood(\d)$/.exec(t))) return m[1] + ' Wood';
    if ((m = /^Hybrid(\d)$/.exec(t))) return m[1] + ' Hybrid';
    if ((m = /^Iron(\d)$/.exec(t))) return m[1] + ' Iron';
    return ({ PitchingWedge: 'Pitching Wedge', GapWedge: 'Gap Wedge', SandWedge: 'Sand Wedge', LobWedge: 'Lob Wedge' })[t] || t;
  };

  /* ---------- status line ---------- */
  var statusEl, hideTimer;
  SF.status = function (text, kind) {
    statusEl = statusEl || document.getElementById('status');
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.className = kind || '';
    clearTimeout(hideTimer);
    if (kind === 'ok') hideTimer = setTimeout(function () { statusEl.classList.add('hide'); }, 4000);
  };

  /* ---------- the connection ----------
     opts: { key, name, onEvent(name, data, msg), onRestart() } */
  SF.connect = function (opts) {
    var host = SF.params.get('host') || '127.0.0.1';  // 127.0.0.1, not localhost: the sim is IPv4-only
    var direct = SF.params.get('direct') === '1';
    var port = direct ? SF.num('port', 9770) : SF.num('consolePort', 8780);
    var url = 'ws://' + host + ':' + port + (direct ? '/' : '/floor');
    var who = direct ? 'Sim' : 'Console';
    var tokenKey = 'steinfloor_token_' + opts.key;
    var ws, timer, refreshTimer, backoff = 1000, lastSeq = 0, serverId = null, retryAfter = 0;

    function getToken() {
      if (!direct) return null;                 // the console is already approved in PurePlay
      if (SF.params.get('token')) return SF.params.get('token');
      try { return localStorage.getItem(tokenKey); } catch (e) { return null; }
    }
    function setToken(t) {
      if (!direct) return;
      try { if (t) localStorage.setItem(tokenKey, t); else localStorage.removeItem(tokenKey); } catch (e) { /* storage off */ }
    }
    function send(obj) { try { ws.send(JSON.stringify(obj)); } catch (e) { /* socket gone */ } }

    var stopped = false, quiet = false;
    function retry(ms, text) {
      if (stopped) return;
      clearTimeout(timer);
      var wait = ms || backoff;
      SF.status(text || who + ' not reachable — retrying in ' + Math.round(wait / 1000) + 's', 'wait');
      timer = setTimeout(open, wait);
      backoff = Math.min(backoff * 2, direct ? 30000 : 5000);
    }

    function open() {
      if (!quiet) SF.status('Connecting to ' + who.toLowerCase() + ' at ' + host + ':' + port + '…', 'wait');
      retryAfter = 0;
      try {
        ws = new WebSocket(url, 'binary'); // "binary" is the only subprotocol offered
      } catch (e) { retry(); return; }
      ws.binaryType = 'arraybuffer';

      ws.onmessage = function (e) {
        var text = (typeof e.data === 'string') ? e.data : new TextDecoder('utf-8').decode(e.data);
        var m; try { m = JSON.parse(text); } catch (err) { return; }

        switch (m.type) {
          case 'hello':
            if (serverId && m.data && m.data.serverInstanceId !== serverId && opts.onRestart) opts.onRestart();
            serverId = m.data && m.data.serverInstanceId;
            lastSeq = 0;
            send({ type: 'pair', id: 'pair', data: { client: opts.name, version: SF.VERSION, token: getToken() } });
            break;
          case 'pairing.pending':
            SF.status('Approve “' + opts.name + '” in the sim', 'wait');
            break;
          case 'paired':
            setToken(m.data.token);
            backoff = 1000; quiet = false;
            if (SF.setOff) SF.setOff(false);
            SF.status('Connected', 'ok');
            send({ type: 'subscribe', id: 'sub', data: { snapshot: true } });
            break;
          case 'response':
            if (!m.ok && m.error) {
              if (m.error.code === 'rate_limited') retryAfter = m.error.retryAfterMs || 120000;
              if (m.error.code === 'unauthorised') setToken(null);
              // Another source's approval prompt was already showing: back off and try again (by then the key is saved).
              if (m.id === 'pair' && m.error.code === 'bad_request') { try { ws.close(); } catch (err) { /* ignore */ } }
            }
            break;
          case 'event':
            if (lastSeq && m.seq !== lastSeq + 1) send({ type: 'state.get', id: 'resync' }); // missed something
            lastSeq = m.seq;
            if (SF.debug) SF.debug(m.event, m.data);
            opts.onEvent(m.event, m.data || {}, m);
            // The turn list ("who's still to play") lives only in the snapshot, so refresh it after turns.
            if (/^(turn\.changed|shot\.completed|hole\.started|session\.mode_changed)$/.test(m.event)) {
              clearTimeout(refreshTimer);
              refreshTimer = setTimeout(function () { send({ type: 'state.get', id: 'turns' }); }, 400);
            }
            break;
        }
      };

      ws.onclose = function (e) {
        if (stopped) return;
        if (SF.setOff) SF.setOff(e.code === 4410);
        quiet = e.code === 4410 || e.code === 4503;                              // the console is there: don't flicker between two messages
        if (e.code === 4410) { retry(2000, 'Turned off in the console'); return; }
        if (e.code === 4503) { retry(2000, 'Waiting for PurePlay'); return; }
        if (e.code === 4401) { setToken(null); retry(1000); return; }           // token rejected / app removed
        if (e.code === 4403) { SF.status('The sim refused this app. Check Settings > Accessories, then refresh this source.', 'err'); return; }
        if (e.code === 4408) { SF.status('Approval timed out — asking again shortly', 'wait'); retry(5000); return; }
        if (e.code === 4429) { retry(retryAfter || 120000); return; }
        retry();                                                                  // game closed or restarted
      };
    }

    open();
    return { stop: function () { stopped = true; clearTimeout(timer); clearTimeout(refreshTimer); try { ws.close(1000); } catch (e) { /* already closed */ } } };
  };
})(window.SF = window.SF || {});
