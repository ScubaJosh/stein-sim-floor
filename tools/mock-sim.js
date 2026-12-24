/* Stand-in for the sim's Accessory API, for testing without the game.
   Run:  npm install  then  npm run mock     (listens on ws://127.0.0.1:9770)
   Then start the console, or open a floor page with ?direct=1.
   Speaks the same protocol: binary frames, hello → pair (asks for "approval" once) → subscribe → events. */
'use strict';
const { WebSocketServer } = require('ws');
const demo = require('../js/demo.js');

const PORT = Number(process.env.PORT || 9770);
const SPEED = Number(process.env.SPEED || 0.4);
const serverInstanceId = 's-mock-' + Date.now().toString(16);
const tokens = new Set();
const clients = new Set();
let snapshotState = demo.snapshot();

const wss = new WebSocketServer({ host: '127.0.0.1', port: PORT, handleProtocols: (p) => (p.has('binary') ? 'binary' : false) });
const sendRaw = (ws, obj) => ws.readyState === 1 && ws.send(Buffer.from(JSON.stringify(obj), 'utf8'), { binary: true });

wss.on('connection', (ws) => {
  const c = { ws, seq: 0, paired: false, subscribed: false };
  clients.add(c);
  sendRaw(ws, { type: 'hello', data: { protocol: 'ppaccessory', version: 1, game: 'MockSim', gameVersion: 'mock', paired: false,
    connectionId: 'c-' + Math.random().toString(16).slice(2, 14), serverInstanceId, capabilities: { events: [], commands: [], snapshotSections: [] } } });
  ws.on('message', (buf) => {
    let m; try { m = JSON.parse(buf.toString('utf8')); } catch { return sendRaw(ws, { type: 'response', id: null, ok: false, error: { code: 'bad_request', message: 'Malformed JSON.' } }); }
    if (m.type === 'pair') {
      const ok = () => { const t = m.data.token && tokens.has(m.data.token) ? m.data.token : 'PPA-MOCK' + Math.random().toString(16).slice(2, 18).toUpperCase(); tokens.add(t); c.paired = true; sendRaw(ws, { type: 'paired', data: { token: t, clientId: 'mock-' + t.slice(-6), scopes: ['read'] } }); console.log('paired:', m.data.client); };
      if (m.data && m.data.token && tokens.has(m.data.token)) ok();
      else { sendRaw(ws, { type: 'pairing.pending', data: { expiresInSec: 60 } }); console.log('approval requested by', m.data && m.data.client, '(auto-approving in 1.5s)'); setTimeout(ok, 1500); }
    } else if (!c.paired) {
      sendRaw(ws, { type: 'response', id: m.id ?? null, ok: false, error: { code: 'unauthorised', message: 'Pair first.' } });
    } else if (m.type === 'subscribe') {
      sendRaw(ws, { type: 'response', id: m.id ?? null, ok: true, data: {} });
      c.subscribed = true;
      sendRaw(ws, { type: 'event', event: 'state.snapshot', seq: ++c.seq, time: new Date().toISOString(), data: snapshotState });
    } else if (m.type === 'state.get') {
      sendRaw(ws, { type: 'event', event: 'state.snapshot', requestId: m.id ?? null, seq: ++c.seq, time: new Date().toISOString(), data: snapshotState });
    } else {
      sendRaw(ws, { type: 'response', id: m.id ?? null, ok: false, error: { code: 'bad_request', message: 'Unknown message type.' } });
    }
  });
  ws.on('close', () => clients.delete(c));
});

function broadcast(name, data) {
  if (name === 'match.started') snapshotState = Object.assign(demo.snapshot(), { session: Object.assign(demo.snapshot().session, { matchActive: true, matchId: data.matchId }), course: { courseId: data.courseId, displayName: data.courseName, holeCount: data.holeCount, totalPar: data.totalPar } });
  if (name === 'context.invalidated') snapshotState = demo.snapshot();
  for (const c of clients) if (c.subscribed) sendRaw(c.ws, { type: 'event', event: name, seq: ++c.seq, time: new Date().toISOString(), data });
}

(function loop() {
  const round = demo.makeRound();
  let i = 0;
  broadcast('player.joined', { playerId: 1, name: 'Joshua', handedness: 'RH', isLocal: true, bag: null });
  (function step() {
    if (i >= round.length) return setTimeout(loop, 3000);
    const [ms, name, data] = round[i++];
    setTimeout(() => { broadcast(name, data); if (process.env.VERBOSE) console.log(name); step(); }, ms * SPEED);
  })();
})();
console.log(`Mock sim listening on ws://127.0.0.1:${PORT} (speed ${SPEED})`);
