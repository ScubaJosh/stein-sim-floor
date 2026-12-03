/* Stein Sim Floor — scripted demo round. Produces the same events the sim sends, so every
   animation and the data panel can be seen without the sim running. Used by ?demo=1 in the
   browser and by tools/mock-sim.js (Node). */
(function (root) {
  'use strict';

  // Each hole: par, yards, and the shots as [club, carryYd, totalYd, outcome, lie]. The last shot is holed.
  var HOLES = [
    { par: 4, yards: 402, shots: [['Driver', 268, 285, 'InPlay', 'Fairway'], ['Iron8', 112, 114, 'Green', 'Green'], ['Putter', 0, 24, 'Green', 'Green'], ['Putter', 0, 4, 'Holed', 'Green']] }, // par (4)
    { par: 3, yards: 168, shots: [['Iron7', 160, 168, 'Holed', 'Green']] },                                                                                     // hole in one
    { par: 5, yards: 540, shots: [['Driver', 281, 300, 'InPlay', 'Fairway'], ['Wood3', 228, 240, 'Holed', 'Green']] },                                            // albatross (2)
    { par: 4, yards: 365, shots: [['Driver', 262, 279, 'InPlay', 'Fairway'], ['GapWedge', 84, 86, 'Holed', 'Green']] },                                            // eagle (2)
    { par: 5, yards: 525, shots: [['Driver', 275, 290, 'InPlay', 'Fairway'], ['Iron5', 182, 190, 'InPlay', 'Fringe'], ['GapWedge', 30, 33, 'Green', 'Green'], ['Putter', 0, 6, 'Holed', 'Green']] }, // birdie (4)
    { par: 4, yards: 431, shots: [['Driver', 248, 262, 'InPlay', 'Rough'], ['Iron6', 158, 162, 'InPlay', 'Fringe'], ['SandWedge', 12, 14, 'Green', 'Green'], ['Putter', 0, 21, 'Green', 'Green'], ['Putter', 0, 3, 'Holed', 'Green']] }, // bogey (5)
    { par: 4, yards: 395, shots: [['Driver', 230, 236, 'Water', 'Water'], ['Iron5', 170, 176, 'InPlay', 'Rough'], ['SandWedge', 58, 61, 'Green', 'Green'], ['Putter', 0, 14, 'Green', 'Green'], ['Putter', 0, 2, 'Holed', 'Green']] }, // double (5 + 1 penalty)
    { par: 4, yards: 440, shots: [['Driver', 210, 214, 'OB', 'Rough'], ['Driver', 255, 268, 'InPlay', 'DeepRough'], ['Iron7', 120, 124, 'InPlay', 'Bunker'], ['SandWedge', 18, 22, 'InPlay', 'Fringe'], ['Putter', 0, 30, 'Green', 'Green'], ['Putter', 0, 6, 'Green', 'Green'], ['Putter', 0, 2, 'Holed', 'Green']] }, // snowman (7 + 1 penalty)
    { par: 3, yards: 185, shots: [['Iron6', 179, 182, 'Green', 'Green'], ['Putter', 0, 12, 'Holed', 'Green']] }                                                    // birdie (2)
  ];

  var YD = 0.9144;
  function r1(x) { return Math.round(x * 10) / 10; }
  var BALL = { Driver: [70, 11, 2500], Wood3: [64, 12, 3400], Iron5: [59, 14, 4800], Iron6: [57, 16, 5600], Iron7: [54, 18, 6400], Iron8: [51, 20, 7300], Iron9: [48, 22, 8200], GapWedge: [43, 27, 9300], SandWedge: [33, 32, 9800], Putter: [3, 2, 0] };

  /* Builds [[delayMs, eventName, data], ...] for one round. */
  function makeRound(opt) {
    opt = opt || {};
    var only = opt.holes || HOLES, out = [], mid = 'demo-' + Date.now(), shotN = 0;
    var totalPar = only.reduce(function (a, h) { return a + h.par; }, 0), total = 0, toPar = 0;
    function ev(ms, name, data) { out.push([ms, name, data]); }

    ev(500, 'match.started', { matchId: mid, courseId: 'SteinDemo', courseName: 'Stein Demo Links', holeCount: only.length, totalPar: totalPar, scoringModel: 'Stroke', isTeamGame: false, playerIds: [1],
      settings: { conditions: { weather: 'Clear', wind: 'GentleBreeze', windSpeedMs: 4.2, windTowardDeg: 60 } } });
    only.forEach(function (h, hi) {
      var hn = hi + 1, dist = h.yards * YD, strokes = 0;
      ev(300, 'hole.started', { matchId: mid, holeNumber: hn, par: h.par, strokeIndex: (hi * 7) % 18 + 1, yards: h.yards, pin: [0, r1(h.yards * YD), 0], playerIds: [1] });
      var firV = null, girV = null;
      ev(200, 'turn.changed', { matchId: mid, previousPlayerId: hi ? 1 : null, currentPlayerId: 1, holeNumber: hn, reason: 'new_hole' });
      h.shots.forEach(function (s, si) {
        var club = s[0], isPutt = club === 'Putter', sid = 'shot-' + (++shotN), outcome = s[3];
        strokes++;
        var start = dist;
        var b = BALL[club] || [50, 18, 6000];
        var totalM = isPutt ? s[2] * 0.3048 : s[2] * YD;
        var end = outcome === 'Holed' ? 0 : (isPutt ? s[2] * 0.3048 : Math.max(0.6, Math.abs(start - totalM) + (outcome === 'Green' ? 0 : 3)));
        if (outcome === 'OB' || outcome === 'Water') end = start;     // re-hit / drop from about the same place
        var lie = si === 0 ? 'Tee' : (h.shots[si - 1][4] === 'Water' ? 'Rough' : h.shots[si - 1][4]);
        ev(si === 0 ? 4800 : 3500, 'shot.initialized', { shotId: sid, matchId: mid, playerId: 1, holeNumber: hn, strokeNumber: strokes, ballLocation: [0, r1(h.yards * YD - start), 0], club: club, clubId: 'demo-' + club, distanceToHoleM: r1(start), replacesShotId: null });
        var LP = { Tee: [100, 100, 100, 100], Fairway: [100, 100, 100, 100], Green: [100, 100, 100, 100], Fringe: [95, 100, 90, 100], Rough: [85, 95, 60, 80], Bunker: [75, 90, 50, 70] }[lie] || [90, 100, 80, 100];
        ev(300, 'lie.changed', { shotId: sid, playerId: 1, surface: lie, normalWorld: [0, 0, 1], slopeUpDownDeg: lie === 'Tee' ? 0 : r1(Math.random() * 4 - 2), slopeLeftRightDeg: lie === 'Tee' ? 0 : r1(Math.random() * 3 - 1.5), slopeFrame: 'target_line', reason: lie === 'Tee' ? 'teed' : 'ball_at_rest',
          powerMinPct: LP[0], powerMaxPct: LP[1], spinMinPct: LP[2], spinMaxPct: LP[3], elevationToAimM: r1(Math.random() * 8 - 4), elevationToPinM: r1(Math.random() * 8 - 4) });
        ev(400, 'shot.ready_changed', { shotId: sid, playerId: 1, ready: true, controllable: false, allowedCommands: [], blockers: ['controls_disabled'] });
        ev(800, 'launch_monitor.armed', { name: 'Demo Monitor', connection: 'Connected', connected: true, readyState: 'BallDetected', ballDetection: true, ballDetected: true, armed: true });
        var bs = r1(b[0] * (0.97 + Math.random() * 0.06) * (isPutt ? s[2] / 12 + 0.3 : 1)), dirD = r1(Math.random() * 6 - 3);
        var bk = Math.round(b[2] * (0.9 + Math.random() * 0.2)), sd = Math.round(Math.random() * 900 - 450);
        var cpath = r1(Math.random() * 6 - 3), cface = r1(dirD * 0.8 + Math.random() - 0.5);
        var clubData = { headSpeedMs: r1(bs / (isPutt ? 1.6 : club === 'Driver' ? 1.48 : 1.36)), smashFactor: isPutt ? 1.6 : (club === 'Driver' ? 1.47 : 1.36), attackAngleDeg: r1(club === 'Driver' ? 2 + Math.random() * 2 : -4 + Math.random() * 2),
          pathDeg: isPutt ? r1(cpath / 3) : cpath, faceAngleDeg: isPutt ? r1(cface / 3) : cface, dynamicLoftDeg: r1(b[1] + 4), impactPointXMm: r1(Math.random() * 24 - 12), impactPointYMm: r1(Math.random() * 12 - 6) };
        var lieP = LP[0] === LP[1] ? LP[0] : Math.round(LP[0] + Math.random() * (LP[1] - LP[0])), lieS = LP[2] === LP[3] ? LP[2] : Math.round(LP[2] + Math.random() * (LP[3] - LP[2]));
        ev(1800, 'shot.launched', { shotId: sid, playerId: 1, ballSpeedMs: bs, launchAngleDeg: r1(b[1] + Math.random() * 2 - 1), directionDeg: dirD, backSpinRpm: bk, sideSpinRpm: sd,
          powerPct: lieP, spinPct: lieS, club: null,
          measured: { ballSpeedMs: bs, launchAngleDeg: b[1], directionDeg: dirD, totalSpinRpm: Math.round(Math.sqrt(bk * bk + sd * sd)), spinAxisDeg: r1(Math.atan2(sd, bk) * 180 / Math.PI), backSpinRpm: bk, sideSpinRpm: sd },
          projected: isPutt ? null : { carryM: r1(s[1] * YD * 1.02), apexM: r1(b[1] * 1.6), offlineM: r1(dirD * 2 + sd / 150), curveM: r1(sd / 170), descentAngleDeg: r1(35 + b[1]) } });
        ev(50, 'launch_monitor.disarmed', { name: 'Demo Monitor', connection: 'Connected', connected: true, readyState: 'Processing', ballDetection: true, ballDetected: false, armed: false });
        ev(isPutt ? 2150 : 4150, 'shot.completed', { shotId: sid, matchId: mid, playerId: 1, holeNumber: hn, strokeNumber: strokes, outcome: outcome, penaltyStrokes: (outcome === 'OB' || outcome === 'Water') ? 1 : 0, isPutt: isPutt, carryM: isPutt ? 0 : r1(s[1] * YD), totalM: r1(totalM), apexM: isPutt ? 0 : r1(b[1] * 1.6), startDistToHoleM: r1(start), endDistToHoleM: r1(end), start: [0, 0, 0], end: [0, 0, 0], lie: outcome === 'Holed' ? 'Green' : s[4], holeStrokes: strokes,
          club: clubData, offlineM: isPutt ? null : r1(dirD * 2 + sd / 150), descentAngleDeg: isPutt ? null : r1(35 + b[1]) });
        if (si === 0 && h.par >= 4) firV = s[4] === 'Fairway' ? 'Fairway' : (Math.random() < 0.5 ? 'Left' : 'Right');
        if (girV == null && (outcome === 'Green' || outcome === 'Holed') && strokes <= h.par - 2) girV = 'Made';
        if (outcome === 'OB' || outcome === 'Water') strokes++;      // penalty stroke
        var holed = outcome === 'Holed';
        var g = strokes - h.par;
        var res = holed ? (g <= -2 ? 'Eagle' : g === -1 ? 'Birdie' : g === 0 ? 'Par' : g === 1 ? 'Bogey' : 'DoubleBogey') : null;
        ev(150, 'score.updated', { matchId: mid, shotId: sid, holeNumber: hn, playerId: 1, teamIndex: null, holeStrokes: strokes, totalStrokes: total + strokes, grossToPar: holed ? g : strokes - h.par, netToPar: null, holeResult: res || (strokes - h.par <= -2 ? 'Eagle' : strokes - h.par === -1 ? 'Birdie' : strokes - h.par === 0 ? 'Par' : strokes - h.par === 1 ? 'Bogey' : 'DoubleBogey'), holedOut: holed, final: false, reason: 'shot_completed' });
        dist = end;
        if (holed) {
          total += strokes; toPar += g;
          ev(2500, 'hole.completed', { matchId: mid, holeNumber: hn, results: [{ playerId: 1, holeStrokes: strokes, grossToPar: g, netToPar: g, holeResult: res, holedOut: true,
            fairwayInRegulation: firV || 'NotApplicable', greenInRegulation: girV || ['Short', 'Long', 'Left', 'Right'][hn % 4] }] });
          ev(100, 'score.updated', { matchId: mid, shotId: sid, holeNumber: hn, playerId: 1, teamIndex: null, holeStrokes: strokes, totalStrokes: total, grossToPar: g, netToPar: g, holeResult: res, holedOut: true, final: true, reason: 'hole_completed' });
          ev(6500, 'phase.changed', { matchId: mid, previous: 'HoleScoring', current: 'InitHole' });
        }
      });
    });
    ev(1000, 'match.ended', { matchId: mid, reason: 'completed', standings: [{ playerId: 1, rank: 1, totalStrokes: total, toPar: toPar }] });
    ev(18000, 'context.invalidated', { reason: 'ended', matchId: null });
    return out;
  }

  function snapshot(name) {
    return { session: { apiVersion: 1, matchId: null, phase: null, isTeamGame: false, scoringModel: null, matchActive: false, paused: false },
      course: null, hole: null, turn: null, players: [], shot: null,
      launchMonitor: { name: 'Demo Monitor', connection: 'Connected', connected: true, readyState: 'Ready', ballDetection: true, ballDetected: false, armed: false },
      readiness: { shotId: null, playerId: null, ready: false, controllable: false, allowedCommands: [], blockers: ['not_in_play'] }, lie: null, ruling: null };
  }

  /* Browser: play the round into a handler. speed < 1 = faster. Loops forever. */
  function play(handler, speed) {
    speed = speed || 1;
    var seq = 0, timer;
    function loop() {
      var round = makeRound(), i = 0;
      handler('player.joined', { playerId: 1, name: 'Joshua', handedness: 'RH', isLocal: true, bag: null }, { seq: ++seq });
      (function step() {
        if (i >= round.length) { timer = setTimeout(loop, 3000); return; }
        var e = round[i++];
        timer = setTimeout(function () { handler(e[1], e[2], { seq: ++seq }); step(); }, e[0] * speed);
      })();
    }
    handler('state.snapshot', snapshot(), { seq: ++seq });
    loop();
    return function stop() { clearTimeout(timer); };
  }

  var api = { makeRound: makeRound, snapshot: snapshot, play: play, HOLES: HOLES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.SF = root.SF || {}).demo = api;
})(typeof window !== 'undefined' ? window : globalThis);
