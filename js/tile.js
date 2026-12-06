/* Stein Sim Floor — builds a tile page. The tile comes from window.STEIN_TILE (tiles/*.html)
   or from ?show= (tile.html?show=club). */
(function () {
    var P = new URLSearchParams(location.search);
    var CELL = { ballspeed: ['c-speed', 'Ball speed'], launch: ['c-launch', 'Launch'], spin: ['c-spin', 'Back spin'], startline: ['c-dir', 'Start line'],
                 carry: ['c-carry', 'Carry'], total: ['c-total', 'Total'], apex: ['c-apex', 'Apex'], left: ['c-left', 'To pin'],
                 // ball
                 sidespin: ['c-side', 'Side spin'], totalspin: ['c-tspin', 'Total spin'],
                 // result
                 roll: ['c-roll', 'Roll'], offline: ['c-off', 'Offline'], descent: ['c-desc', 'Descent'], curve: ['c-curve', 'Curve'], rawcarry: ['c-raw', 'Raw carry'],
                 // club (Pureplay 1.1 club data)
                 clubspeed: ['c-cspd', 'Club speed'], smash: ['c-smash', 'Smash'], attack: ['c-aoa', 'Attack'], pathnum: ['c-path', 'Club path'],
                 face: ['c-face', 'Face'], facetopath: ['c-ftp', 'Face to path'], loft: ['c-loft', 'Dynamic loft'], lowpoint: ['c-low', 'Low point'],
                 // before the shot / round
                 elevation: ['c-elev', 'To pin'], liepenalty: ['c-liep', 'Lie penalty'], score: ['c-score', 'Score'], putts: ['c-putts', 'Putts'] };
    var OTHER = {
      hole:   '<div class="t-hole" id="d-hole">Stein Golf</div>',
      shot:   '<div class="t-shot" id="d-shot"></div>',
      club:   '<div class="t-club" id="d-club">—</div>',
      pin:    '<div class="t-pin d-pin" id="d-pin"></div>',
      lie:    '<div class="t-lie d-lie" id="d-lie"></div>',
      result: '<div class="t-result d-label"><span id="d-label-text">Last shot</span><span class="d-outcome" id="d-outcome" style="display:none"></span></div>',
      player: '<div class="t-player" id="d-player"></div>',
      next:   '<div class="t-next" id="d-next"></div>',
      ready:  '<div class="t-ready" id="d-ready"><div class="ring"></div><div class="dot"></div></div>',
      shape:  '<div class="t-shape" id="d-shape"><span class="shape-name">—</span></div>',
      tracer: '<div class="t-tracer" id="d-tracer"></div>',
      path:   '<div class="t-pathview" id="d-path"></div>',
      swingpath:   '<div class="t-pathview" id="d-swpath"></div>',
      swingmotion: '<div class="t-pathview" id="d-swmotion"></div>',
      swingattack: '<div class="t-pathview t-attack" id="d-swattack"></div>',
      strike:    '<div class="t-gfx" id="d-strike"></div>',
      spinaxis:  '<div class="t-gfx" id="d-spinaxis"></div>',
      wind:      '<div class="t-gfx" id="d-wind"></div>',
      fairways:  '<div class="t-gfx" id="d-fir"></div>',
      gir:       '<div class="t-gfx" id="d-gir"></div>',
      scorecard: '<div class="t-gfx" id="d-card"></div>',
      gauge:     '<div class="t-gfx" id="d-gauge"></div>',
      // combos and panels (panels.js)
      speeds:      '<div class="t-panel combo" id="d-speeds"></div>',
      distance:    '<div class="t-panel combo" id="d-distance"></div>',
      flight:      '<div class="t-panel combo" id="d-flight"></div>',
      spins:       '<div class="t-panel combo" id="d-spins"></div>',
      delivery:    '<div class="t-panel combo" id="d-delivery"></div>',
      putter:      '<div class="t-panel combo" id="d-putter"></div>',
      dispersion:  '<div class="t-gfx" id="d-disp"></div>',
      spreadtop:   '<div class="t-gfx" id="d-sptop"></div>',
      spreadside:  '<div class="t-gfx" id="d-spside"></div>',
      spread:      '<div class="t-gfx sp-both" id="d-spread"></div>',
      session:     '<div class="t-panel" id="d-session"></div>',
      leaderboard: '<div class="t-panel" id="d-leader"></div>',
      longdrive:   '<div class="t-panel" id="d-ld"></div>',
      ctp:         '<div class="t-panel" id="d-ctp"></div>',
      skins:       '<div class="t-panel" id="d-skins"></div>',
      lastshot:    '<div class="t-panel" id="d-lastshot"></div>'
    };
    var GFX = { tracer: 1, path: 1, swingpath: 1, swingmotion: 1, swingattack: 1, strike: 1, spinaxis: 1, wind: 1, fairways: 1, gir: 1, scorecard: 1, gauge: 1,
                speeds: 1, distance: 1, flight: 1, spins: 1, delivery: 1, putter: 1, dispersion: 1, spreadtop: 1, spreadside: 1, spread: 1, session: 1, leaderboard: 1, longdrive: 1, ctp: 1, skins: 1, lastshot: 1 };
    var show = (window.STEIN_TILE || P.get('show') || 'club').toLowerCase().split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    var html = show.map(function (k) {
      if (CELL[k]) return '<div class="cell t-cell" id="' + CELL[k][0] + '"><div class="k">' + CELL[k][1] + '</div><div class="v">—</div></div>';
      return OTHER[k] || '<div class="t-lie">Unknown tile “' + k.replace(/[<>&"]/g, '') + '”</div>';
    }).join('');
    var box = document.getElementById('tiles');
    box.innerHTML = html;
    box.className = 'n' + show.length + ' align-' + (P.get('align') || (show.length === 1 && (show[0] === 'ready' || show[0] === 'shape') ? 'center' : 'left'));
    if (show.length === 1 && GFX[show[0]]) document.body.classList.add('tracer-page');
    if (P.get('color')) document.documentElement.style.setProperty('--trace', '#' + P.get('color').replace(/[^0-9a-f]/gi, '').slice(0, 6));
    if (P.get('width')) document.documentElement.style.setProperty('--trace-w', Math.max(1, Math.min(40, +P.get('width') || 4)) + 'px');
    if (P.get('ring')) document.documentElement.style.setProperty('--ring', '#' + P.get('ring').replace(/[^0-9a-f]/gi, '').slice(0, 6));
    if (P.get('label') === '0') document.body.classList.add('no-label');
    document.title = 'Stein Floor — ' + show.join(', ');

    /* One-line words (club, player, lie, hole, shot, next, pin, cell values) shrink to fit the source's
       width, so "Gap Wedge" or "Driver" never runs off the edge. They never grow past the CSS size. */
    var FIT = '.t-club,.t-player,.t-next,.t-lie,.t-hole,.t-shot,.t-pin,.t-cell .v';
    function fitOne(e) {
      if (!e.dataset.base) e.dataset.base = parseFloat(getComputedStyle(e).fontSize);
      var base = +e.dataset.base, room = (box.clientWidth || window.innerWidth) * 0.96;
      e.style.fontSize = base + 'px';
      var w = e.scrollWidth;
      if (w > room && w > 0) e.style.fontSize = Math.max(8, base * room / w * 0.98) + 'px';
    }
    function fitAll() { Array.prototype.forEach.call(box.querySelectorAll(FIT), fitOne); }
    var pending = false;
    function soon() { if (pending) return; pending = true; requestAnimationFrame(function () { pending = false; fitAll(); }); }
    if (window.MutationObserver) new MutationObserver(soon).observe(box, { childList: true, characterData: true, subtree: true });
    window.addEventListener('resize', function () { Array.prototype.forEach.call(box.querySelectorAll(FIT), function (e) { delete e.dataset.base; e.style.fontSize = ''; }); soon(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon);
    soon();
})();
