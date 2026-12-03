/* Stein Sim Floor — graphic tiles. First one: the club path / face view (show=path).

   A top-down view of impact, drawn in a fixed frame and then turned to match the floor:
     frame: target to the RIGHT, right-handed golfer standing at the TOP (so "out", away from the
     golfer, is toward the bottom). Positive path / face / direction = right of target, as the API sends.
   ?target=left|right|up|down turns it so the target points at your sim screen (default left).
   Left-handed players are mirrored automatically. Angles are exaggerated for visibility
   (?exaggerate=3 by default); the labels always show the real numbers. */
(function (SF) {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var EXAG = SF.num('exaggerate', 3);
  var TARGET = (SF.params.get('target') || 'left').toLowerCase();
  var ROTS = { right: 0, down: 90, left: 180, up: -90 };
  var ROT = ROTS.hasOwnProperty(TARGET) ? ROTS[TARGET] : 180;
  var IX = 300, IY = 200;                       // impact point in the frame (viewBox 600 x 400)

  /* Club heads seen from above, face centre at (0,0), face along x = 0, body behind (negative x),
     toe toward +y (away from a right-handed golfer), heel and hosel toward -y. */
  var HEADS = {
    driver: { body: 'M0 -56 C -22 -68 -112 -72 -152 -32 C -178 -2 -164 54 -112 68 C -62 80 -12 72 0 58 Q 7 0 0 -56 Z', hosel: [-12, -60], face: [-56, 58] },
    wood:   { body: 'M0 -44 C -18 -54 -86 -56 -116 -24 C -136 0 -126 42 -86 53 C -48 62 -10 56 0 45 Q 6 0 0 -44 Z', hosel: [-10, -48], face: [-44, 45] },
    hybrid: { body: 'M0 -40 C -16 -48 -66 -48 -90 -20 C -104 2 -96 36 -66 45 C -36 52 -8 48 0 41 Q 5 0 0 -40 Z', hosel: [-9, -44], face: [-40, 41] },
    iron:   { body: 'M0 -48 L -12 -50 Q -26 -18 -24 18 Q -22 46 -6 50 L 0 48 Q 3 0 0 -48 Z', hosel: [-10, -54], face: [-48, 48] },
    wedge:  { body: 'M0 -46 L -13 -48 Q -30 -14 -28 22 Q -24 50 -4 50 L 0 47 Q 3 0 0 -46 Z', hosel: [-10, -52], face: [-46, 47] },
    putter: { body: 'M0 -56 L -18 -56 L -18 56 L 0 56 Z', hosel: [-9, -30], face: [-56, 56] }
  };
  /* Joshua's own club art (assets/art/clubs/*.png): top-down, face on the LEFT edge, toe up, shaft down.
     ax/ay = face centre in image pixels, len = toe-to-heel in pixels, size = toe-to-heel in frame units.
     Turned 180° it lands in the frame above. Iron and wedge use Joshua's face-on pictures on purpose
     (they read better on the floor). Wood uses the driver picture, a little smaller. If a picture fails to load, the drawn head is used. */
  var BASE = (function () {
    var cs = document.currentScript && document.currentScript.src;
    return cs ? cs.replace(/js\/visuals\.js(\?.*)?$/, '') : '';
  })();
  var ART = {
    driver: { file: 'driver', w: 396, h: 640, ax: 4.0, ay: 222.2, len: 439.9, size: 138 },
    wood:   { file: 'driver', w: 396, h: 640, ax: 4.0, ay: 222.2, len: 439.9, size: 112 },
    hybrid: { file: 'hybrid', w: 357, h: 640, ax: 2.1, ay: 221.6, len: 440.5, size: 110 },
    iron:   { file: 'iron',   w: 238, h: 640, ax: 42.7, ay: 199.3, len: 393.2, size: 100 },
    wedge:  { file: 'wedge',  w: 308, h: 640, ax: 11.6, ay: 222.3, len: 440.0, size: 100 },
    putter: { file: 'putter', w: 493, h: 640, ax: 2.3, ay: 279.1, len: 555.5, size: 118 }
  };
  var artOK = {};
  if (SF.params.get('clubart') !== '0') Object.keys(ART).forEach(function (k) {
    var f = ART[k].file;
    if (artOK.hasOwnProperty(f)) return;
    artOK[f] = false;
    var img = new Image();
    img.onload = function () { artOK[f] = true; document.dispatchEvent(new Event('sf-clubart')); };
    img.src = BASE + 'assets/art/clubs/' + f + '.png';
  });

  function headFor(club) {
    if (!club) return 'iron';
    if (club === 'Driver') return 'driver';
    if (/^Wood/.test(club)) return 'wood';
    if (/^Hybrid/.test(club)) return 'hybrid';
    if (/Wedge$/.test(club)) return 'wedge';
    if (club === 'Putter') return 'putter';
    return 'iron';
  }

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function rad(d) { return d * Math.PI / 180; }
  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  function PathView(root) {
    this.root = root;
    root.innerHTML =
      '<div class="pv-label pv-path"><span class="k">Club path</span><span class="v">—</span><span class="d"></span></div>' +
      '<div class="pv-label pv-face"><span class="k">Face angle</span><span class="v">—</span><span class="d"></span></div>' +
      '<div class="pv-foot"><span class="pv-ftp"></span><span class="pv-aoa"></span></div>' +
      '<div class="pv-none">Waiting for club data</div>';
    var svg = el('svg', { viewBox: '0 0 600 400', class: 'pv-svg', preserveAspectRatio: 'xMidYMid meet' });
    root.insertBefore(svg, root.firstChild);
    var defs = el('defs', {}, svg);
    defs.innerHTML =
      '<linearGradient id="pv-steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9dde3"/><stop offset=".55" stop-color="#9aa1ab"/><stop offset="1" stop-color="#6c727c"/></linearGradient>' +
      '<filter id="pv-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>';
    // everything turns together to face the screen
    this.g = el('g', { transform: 'rotate(' + ROT + ' 300 200)' }, svg);
    this.flip = el('g', {}, this.g);              // left-handers: mirrored across the target line
    var f = this.flip;
    el('line', { x1: 0, y1: IY, x2: 600, y2: IY, class: 'pv-target' }, f);              // target line
    el('line', { x1: IX, y1: 20, x2: IX, y2: 380, class: 'pv-square' }, f);              // square-face line
    el('circle', { cx: IX, cy: IY, r: 26, class: 'pv-cross-ring' }, f);                  // impact cross
    this.pathLine = el('line', { class: 'pv-pathline' }, f);
    this.ballLine = el('line', { class: 'pv-ballline' }, f);
    this.club = el('g', { class: 'pv-club' }, f);
    this.faceLine = el('line', { class: 'pv-faceline', filter: 'url(#pv-glow)' }, f);
    this.ball = el('circle', { cx: IX + 17, cy: IY, r: 13, class: 'pv-ball' }, f);
    this.drawHead('iron');
    this.club.setAttribute('opacity', '0');
    var self = this;
    document.addEventListener('sf-clubart', function () { var k = self.kind; self.kind = null; self.drawHead(k); });
  }

  PathView.prototype.drawHead = function (kind) {
    if (this.kind === kind) return;
    this.kind = kind;
    var h = HEADS[kind], c = this.club, a = ART[kind];
    c.innerHTML = '';
    if (a && artOK[a.file]) {
      var sc = a.size / a.len;
      var g = el('g', { transform: 'rotate(180) scale(' + sc.toFixed(4) + ') translate(' + (-a.ax) + ' ' + (-a.ay) + ')', class: 'pv-art' }, c);
      el('image', { href: BASE + 'assets/art/clubs/' + a.file + '.png', width: a.w, height: a.h }, g);
      return;
    }
    el('line', { x1: h.hosel[0], y1: h.hosel[1], x2: h.hosel[0] - 70, y2: h.hosel[1] - 230, class: 'pv-shaft' }, c);
    el('path', { d: h.body, class: 'pv-head' }, c);
    el('line', { x1: 0, y1: h.face[0], x2: 0, y2: h.face[1], class: 'pv-faceedge' }, c);
    el('circle', { cx: h.hosel[0], cy: h.hosel[1], r: kind === 'putter' ? 5 : 7, class: 'pv-hoselcap' }, c);
  };

  /* data: { club, hand, pathDeg, faceDeg, attackDeg, directionDeg } */
  PathView.prototype.show = function (data) {
    var self = this;
    this.drawHead(headFor(data.club));
    this.flip.setAttribute('transform', data.hand === 'LH' ? 'translate(0 400) scale(1 -1)' : '');
    this.root.classList.toggle('lh', data.hand === 'LH');
    if (data.pathDeg == null || data.faceDeg == null) { this.root.classList.add('nodata'); return; }
    this.root.classList.remove('nodata');

    var lh = data.hand === 'LH';
    var path = data.pathDeg, face = data.faceDeg;
    var pth = rad(path * EXAG), fth = rad(face * EXAG);
    var faceDegShown = face * EXAG;

    // labels (real numbers). "Out" is right of target for a right-hander, left for a left-hander.
    var pAbs = Math.abs(path), fAbs = Math.abs(face);
    // Labels: "2.1° I-O" / "0.5° O-I" (degrees first, easier to read), "Face Open 2.6°" / "Face Closed 1.4°"
    var pathWord = pAbs < 0.05 ? 'Square' : ((path > 0) !== lh ? 'I-O' : 'O-I');
    var faceWord = fAbs < 0.05 ? 'Square' : ((face > 0) !== lh ? 'Open' : 'Closed');
    this.root.querySelector('.pv-path .v').textContent = pAbs.toFixed(1) + '° ' + pathWord;
    this.root.querySelector('.pv-path .d').textContent = '';
    this.root.querySelector('.pv-face .v').textContent = (fAbs < 0.05 ? 'Square ' : faceWord + ' ') + fAbs.toFixed(1) + '°';
    this.root.querySelector('.pv-face .d').textContent = '';
    this.root.querySelector('.pv-face .k').textContent = 'Face';
    var ftp = face - path;
    this.root.querySelector('.pv-ftp').textContent = 'Face to path ' + Math.abs(ftp).toFixed(1) + '°' + (Math.abs(ftp) < 0.05 ? '' : (ftp > 0 ? ' R' : ' L'));
    this.root.querySelector('.pv-aoa').textContent = data.attackDeg == null ? '' :
      'Attack ' + Math.abs(data.attackDeg).toFixed(1) + '° ' + (data.attackDeg >= 0 ? 'Up' : 'Down');

    // geometry along the path
    var cx = Math.cos(pth), cy = Math.sin(pth);
    var BACK = 250, THRU = 230;
    this.pathLine.setAttribute('x1', IX - cx * BACK); this.pathLine.setAttribute('y1', IY - cy * BACK);
    this.pathLine.setAttribute('x2', IX + cx * THRU); this.pathLine.setAttribute('y2', IY + cy * THRU);
    var len = BACK + THRU;
    this.pathLine.style.strokeDasharray = len; this.pathLine.style.strokeDashoffset = len;
    this.faceLine.setAttribute('opacity', '0'); this.ballLine.setAttribute('opacity', '0');
    this.root.classList.remove('done');
    var ux = Math.cos(fth), uy = Math.sin(fth);          // face normal direction
    var fx = -uy, fy = ux;                                // along the face
    this.faceLine.setAttribute('x1', IX - fx * 95); this.faceLine.setAttribute('y1', IY - fy * 95);
    this.faceLine.setAttribute('x2', IX + fx * 95); this.faceLine.setAttribute('y2', IY + fy * 95);
    var dth = rad((data.directionDeg != null ? data.directionDeg : face * 0.75 + path * 0.25) * EXAG);
    this.ballLine.setAttribute('x1', IX + 17); this.ballLine.setAttribute('y1', IY);
    this.ballLine.setAttribute('x2', IX + 17 + Math.cos(dth) * 210); this.ballLine.setAttribute('y2', IY + Math.sin(dth) * 210);
    this.ball.setAttribute('cx', IX + 17); this.ball.setAttribute('cy', IY);

    // animate: head swings in along the path, face rotating to its impact angle; path line draws behind it
    cancelAnimationFrame(this.raf);
    var t0 = performance.now(), DUR = 900;
    var club = this.club; club.setAttribute('opacity', '1');
    function frame(now) {
      var t = Math.min(1, (now - t0) / DUR), e = ease(t);
      var dist = (1 - e) * BACK;                          // distance still to travel to impact
      var hx = IX - 2 - cx * dist, hy = IY - cy * dist;
      var rot = faceDegShown * (0.35 + 0.65 * e);         // face squares/opens/closes into impact
      club.setAttribute('transform', 'translate(' + hx.toFixed(1) + ' ' + hy.toFixed(1) + ') rotate(' + rot.toFixed(2) + ')');
      self.pathLine.style.strokeDashoffset = (len - (BACK - dist) - (t === 1 ? THRU : 0)).toFixed(1);
      if (t < 1) { self.raf = requestAnimationFrame(frame); return; }
      // impact: path continues through, face line lights up, ball starts its line
      self.pathLine.style.transition = 'stroke-dashoffset .5s ease-out'; self.pathLine.style.strokeDashoffset = 0;
      self.faceLine.setAttribute('opacity', '1'); self.ballLine.setAttribute('opacity', '1');
      self.root.classList.add('done');
      setTimeout(function () { self.pathLine.style.transition = ''; }, 600);
    }
    this.pathLine.style.transition = '';
    this.raf = requestAnimationFrame(frame);
  };

  SF.visual = { PathView: PathView, headFor: headFor };
})(window.SF = window.SF || {});
