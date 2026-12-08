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
  var TARGET = (SF.params.get('target') || 'right').toLowerCase();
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
     (they read better on the floor). If a picture fails to load, the drawn head is used. */
  var BASE = (function () {
    var cs = document.currentScript && document.currentScript.src;
    return cs ? cs.replace(/js\/visuals\.js(\?.*)?$/, '') : '';
  })();
  var ART = {
    driver: { file: 'driver', w: 396, h: 640, ax: 4.0, ay: 222.2, len: 439.9, size: 138 },
    wood:   { file: 'wood',   w: 413, h: 640, ax: 7.3, ay: 224.2, len: 438.8, size: 116 },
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
  /* Joshua's golf ball picture over the plain circle (the circle stays underneath if the picture can't load).
     ?ballart=0 uses the plain white circle. */
  function ballArt(circle, parent) {
    if (SF.params.get('ballart') === '0') return null;
    var r = +circle.getAttribute('r');
    var img = el('image', { href: BASE + 'assets/art/ball.png', width: 2 * r, height: 2 * r, class: 'pv-ballart' }, parent);
    img.addEventListener('error', function () { img.remove(); });
    syncBall(circle, img);
    return img;
  }
  function syncBall(circle, img) {
    if (!img) return;
    var r = +circle.getAttribute('r');
    img.setAttribute('x', (+circle.getAttribute('cx') - r).toFixed(1)); img.setAttribute('y', (+circle.getAttribute('cy') - r).toFixed(1));
  }
  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  /* opts.mode: 'motion' (default; the head swings in) or 'still' (impact drawn at once).
     opts.dur: seconds for the head to reach impact. opts.loops: how many times the swing plays
     (0 = forever), then it holds on impact. opts.wedge: shade and label the face-to-path gap. */
  function PathView(root, opts) {
    this.root = root;
    this.opts = opts || {};
    root.innerHTML =
      '<div class="pv-label pv-path"><span class="k">Club path</span><span class="v">—</span><span class="d"></span></div>' +
      '<div class="pv-label pv-face"><span class="k">Face angle</span><span class="v">—</span><span class="d"></span></div>' +
      '<div class="pv-foot"><span class="pv-ftp"></span><span class="pv-aoa"></span><span class="pv-fin"></span></div>' +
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
    this.wedge = el('path', { class: 'pv-wedge', opacity: 0 }, f);                   // face-to-path gap, shaded
    this.pathLine = el('line', { class: 'pv-pathline' }, f);
    this.normLine = el('line', { class: 'pv-normline', opacity: 0 }, f);             // where the face pointed
    this.ballLine = el('line', { class: 'pv-ballline' }, f);
    this.flight = el('path', { class: 'pv-flight', opacity: 0 }, f);                 // ball flight, shape only (not to scale)
    this.fdot = el('circle', { r: 7, class: 'pv-fdot', opacity: 0 }, f);
    this.club = el('g', { class: 'pv-club' }, f);
    this.faceLine = el('line', { class: 'pv-faceline', filter: 'url(#pv-glow)' }, f);
    this.ball = el('circle', { cx: IX + 17, cy: IY, r: 13, class: 'pv-ball' }, f);
    this.ballImg = ballArt(this.ball, f);
    // the wedge's label sits outside the mirror and is turned back upright, so it always reads from your stance
    this.wlab = el('text', { class: 'pv-wlab', 'text-anchor': 'middle', 'dominant-baseline': 'middle', opacity: 0 }, this.g);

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
    this.ball.setAttribute('cx', IX + 17); this.ball.setAttribute('cy', IY); syncBall(this.ball, this.ballImg);
    // Ball flight (opts.flight): starts on the real start line, bends by the real curve, ends with the real
    // offline. Squeezed into the tile, so the shape is true but the distances are not to scale.
    var flightOn = !!this.opts.flight && (data.curveM != null || data.offlineM != null);
    if (flightOn) {
      var x0 = IX + 17, L = 580 - x0, sl = Math.tan(dth);
      var curveYd = data.curveM != null ? data.curveM * 1.09361 : 0;
      var bend = Math.max(-70, Math.min(70, curveYd * 4));
      var ey = Math.max(30, Math.min(370, IY + L * sl + bend));
      var cx1 = x0 + L * 0.55, cy1 = IY + L * 0.55 * sl;
      this.flight.setAttribute('d', 'M' + x0 + ' ' + IY + ' Q' + cx1.toFixed(1) + ' ' + cy1.toFixed(1) + ' 580 ' + ey.toFixed(1));
      var offYd = data.offlineM != null ? data.offlineM * 1.09361 : null;
      this.fdot.setAttribute('cx', 580); this.fdot.setAttribute('cy', ey.toFixed(1));
      this.root.querySelector('.pv-fin').textContent = offYd == null ? '' : 'Finish ' + (Math.abs(offYd) < 0.5 ? 'on line' : Math.round(Math.abs(offYd)) + ' yds ' + ((offYd > 0) !== lh ? 'R' : 'L'));
      var flen = this.flight.getTotalLength ? this.flight.getTotalLength() : 320;
      this.flight.style.strokeDasharray = flen; this.flight.style.strokeDashoffset = flen; this.flight.style.transition = '';
    }
    if (!flightOn) this.root.querySelector('.pv-fin').textContent = '';
    var flight = this.flight, flab = this.fdot, fin = this.root.querySelector('.pv-fin');
    function flightShow(on, animate) {
      if (!flightOn) { flight.setAttribute('opacity', '0'); flab.setAttribute('opacity', '0'); return; }
      flight.setAttribute('opacity', on ? '1' : '0'); flab.setAttribute('opacity', '0'); fin.style.opacity = on ? '' : '0';
      if (!on) { flight.style.transition = ''; flight.style.strokeDashoffset = flight.style.strokeDasharray; return; }
      flight.style.transition = animate ? 'stroke-dashoffset 1.1s ease-out' : '';
      void flight.getBoundingClientRect(); flight.style.strokeDashoffset = 0;
      setTimeout(function () { flab.setAttribute('opacity', '1'); fin.style.opacity = '1'; }, animate ? 1000 : 0);
    }

    // the face-to-path wedge: between the path direction and the direction the face pointed
    var WR = 190;
    this.normLine.setAttribute('x1', IX); this.normLine.setAttribute('y1', IY);
    this.normLine.setAttribute('x2', IX + ux * WR); this.normLine.setAttribute('y2', IY + uy * WR);
    var sweep = fth > pth ? 1 : 0;
    this.wedge.setAttribute('d', 'M' + IX + ' ' + IY + ' L' + (IX + cx * WR).toFixed(1) + ' ' + (IY + cy * WR).toFixed(1) +
      ' A' + WR + ' ' + WR + ' 0 0 ' + sweep + ' ' + (IX + ux * WR).toFixed(1) + ' ' + (IY + uy * WR).toFixed(1) + ' Z');
    // label past the wedge's end; a thin wedge pushes it off to its own side so it never sits on the lines
    var mid = (pth + fth) / 2, lx = IX + Math.cos(mid) * (WR + 52), ly = IY + Math.sin(mid) * (WR + 52);
    var thin = Math.abs(fth - pth) < rad(12);
    var away = fth > pth ? 1 : -1;
    if (thin) ly += (lh ? -away : away) * 30;
    if (lh) ly = 400 - ly;
    this.wlab.setAttribute('x', lx.toFixed(1)); this.wlab.setAttribute('y', ly.toFixed(1));
    this.wlab.setAttribute('transform', 'rotate(' + (-ROT) + ' ' + lx.toFixed(1) + ' ' + ly.toFixed(1) + ')');
    this.wlab.textContent = Math.abs(ftp).toFixed(1) + '°' + (Math.abs(ftp) < 0.05 ? '' : (ftp > 0 ? ' R' : ' L'));
    var wedgeOn = this.opts.wedge !== false && Math.abs(ftp) >= 0.05;

    var club = this.club;
    function place(dist, e) {                              // dist: + before impact, - after
      var hx = IX - 2 - cx * dist, hy = IY - cy * dist;
      var rot = faceDegShown * (0.35 + 0.65 * Math.min(1, e));   // face squares/opens/closes into impact
      club.setAttribute('transform', 'translate(' + hx.toFixed(1) + ' ' + hy.toFixed(1) + ') rotate(' + rot.toFixed(2) + ')');
    }
    function impactLines(on) {
      var o = on ? '1' : '0';
      self.faceLine.setAttribute('opacity', o); self.ballLine.setAttribute('opacity', o);
      self.normLine.setAttribute('opacity', on && wedgeOn ? '1' : '0');
      self.wedge.setAttribute('opacity', on && wedgeOn ? '1' : '0');
      self.wlab.setAttribute('opacity', on && wedgeOn && !flightOn ? '1' : '0');   // with the flight on, the gap is in the caption
    }
    function hold() {                                      // the finished picture: head at impact, every line drawn
      club.setAttribute('opacity', '1'); place(0, 1);
      self.pathLine.style.transition = ''; self.pathLine.style.strokeDashoffset = 0;
      impactLines(true); self.root.classList.add('done'); flightShow(true, false);
    }
    cancelAnimationFrame(this.raf); clearTimeout(this.tmo);
    this.pathLine.style.transition = '';
    club.setAttribute('opacity', '1');
    if (this.opts.mode === 'still') { hold(); return; }

    var DUR = (this.opts.dur || 0.9) * 1000, slow = (this.opts.dur || 0.9) > 1.2;
    var loops = this.opts.loops == null ? 1 : this.opts.loops, n = 0;
    function swing() {
      n++;
      var t0 = performance.now();
      impactLines(false); club.setAttribute('opacity', '1'); flightShow(false);
      self.pathLine.style.transition = ''; self.pathLine.style.strokeDashoffset = len;
      function frame(now) {
        var t = Math.min(1, (now - t0) / DUR);
        var e = slow ? 1 - Math.pow(1 - t, 3) : ease(t);  // slow motion eases right down into impact
        var dist = (1 - e) * BACK;
        place(dist, e);
        self.pathLine.style.strokeDashoffset = (len - (BACK - dist)).toFixed(1);
        if (t < 1) { self.raf = requestAnimationFrame(frame); return; }
        // impact: path continues through, face line lights up, ball starts its line
        self.pathLine.style.transition = 'stroke-dashoffset .5s ease-out'; self.pathLine.style.strokeDashoffset = 0;
        impactLines(true); self.root.classList.add('done'); flightShow(true, true);
        var last = loops > 0 && n >= loops;
        if (!slow) return;                                 // the quick version stops at impact
        // slow motion: pause on impact, follow through and fade, then go again (or hold on impact)
        self.tmo = setTimeout(function () {
          if (last) { hold(); return; }
          var t1 = performance.now(), FT = DUR * 0.6;
          function thru(now) {
            var u = Math.min(1, (now - t1) / FT);
            place(-u * THRU * 0.8, 1); club.setAttribute('opacity', (1 - u).toFixed(2));
            if (u < 1) { self.raf = requestAnimationFrame(thru); return; }
            self.tmo = setTimeout(swing, 600);
          }
          self.raf = requestAnimationFrame(thru);
        }, flightOn ? 1900 : 900);
      }
      self.raf = requestAnimationFrame(frame);
    }
    swing();
  };


  /* ---------- side view: angle of attack and dynamic loft (show=swingattack) ----------
     Seen from the toe end, standing across the target line: target to the RIGHT, ground at the bottom.
     The head comes in along an arc whose slope at the ball is the attack angle (exaggerated like the
     top view, labels show the real numbers), the face tilted back by the dynamic loft, then the ball
     leaves at the launch angle. These heads are drawn stand-ins until Joshua's side-view photos arrive.
     Toe-view profiles: face centre at (0,0), face along x = 0, body behind (negative x), sole at +y. */
  var SIDE = {
    driver: { body: 'M0 -30 Q 5 0 1 28 L -14 33 Q -96 36 -118 16 Q -132 -10 -96 -30 Q -50 -46 0 -30 Z', fill: 'url(#av-black)', trim: 'M -110 -6 Q -60 -30 -6 -26', hosel: [-18, -26], h: 30 },
    wood:   { body: 'M0 -22 Q 4 0 1 22 L -12 26 Q -78 28 -96 12 Q -106 -8 -76 -22 Q -40 -34 0 -22 Z', fill: 'url(#av-black)', trim: 'M -88 -4 Q -48 -22 -6 -19', hosel: [-14, -20], h: 22 },
    hybrid: { body: 'M0 -20 Q 4 0 1 21 L -10 24 Q -60 26 -74 10 Q -80 -8 -56 -19 Q -28 -28 0 -20 Z', fill: 'url(#av-black)', trim: 'M -68 -4 Q -36 -19 -6 -17', hosel: [-12, -18], h: 21 },
    iron:   { body: 'M0 -24 L 1 22 Q -2 28 -12 28 L -22 26 Q -26 2 -14 -22 Z', fill: 'url(#av-steel)', hosel: [-10, -22], h: 24 },
    wedge:  { body: 'M0 -27 L 1 24 Q -3 30 -15 30 L -26 27 Q -30 0 -16 -25 Z', fill: 'url(#av-steel)', hosel: [-11, -25], h: 27 },
    putter: { body: 'M0 -14 L 0 14 L -30 14 L -30 -14 Z', fill: 'url(#av-steel)', hosel: [-15, -14], h: 14 }
  };
  /* Joshua's side-view pictures (assets/art/clubs/side/*.png), seen from the side with the target to the right.
     top / bot = the face line (top of the face, leading edge) in image pixels, loft = that line's lean from
     vertical as drawn, sole = the lowest point. len = face length to draw, in frame units. These sit beside the
     overhead and face-on pictures, not in place of them. If one fails to load, the drawn head is used. */
  var SIDEART = {"driver": {"w": 720, "h": 672, "top": [685.3, 375.6], "bot": [723.5, 644.5], "loft": 8.1, "sole": [626.5, 670.1], "len": 84}, "wood": {"w": 720, "h": 673, "top": [678.1, 407.6], "bot": [721.7, 640.5], "loft": 10.6, "sole": [647.6, 671.8], "len": 74}, "hybrid": {"w": 608, "h": 720, "top": [497.4, 455.8], "bot": [531.9, 693.6], "loft": 8.3, "sole": [395.4, 718.6], "len": 72}, "iron": {"w": 382, "h": 720, "top": [46.0, 303.9], "bot": [204.6, 706.2], "loft": 21.5, "sole": [147.6, 718.6], "len": 96}, "wedge": {"w": 479, "h": 720, "top": [39.6, 311.9], "bot": [303.6, 704.4], "loft": 33.9, "sole": [246.4, 718.6], "len": 96}, "putter": {"w": 720, "h": 720, "top": [708.5, 501.8], "bot": [718.8, 699.4], "loft": 3.0, "sole": [587.8, 718.5], "len": 36}};
  var sideOK = {};
  if (SF.params.get('clubart') !== '0') Object.keys(SIDEART).forEach(function (k) {
    sideOK[k] = false;
    var img = new Image();
    img.onload = function () { sideOK[k] = true; document.dispatchEvent(new Event('sf-sideart')); };
    img.src = BASE + 'assets/art/clubs/side/' + k + '.png';
  });
  SF.sideArt = SIDEART; SF.sideArtOK = sideOK; SF.artBase = BASE;
  var GY = 300, BX = 330, BR = 20;                // ground line and ball in the side frame (viewBox 600 x 400)
  // static loft per head: the shaft leans forward by (static - dynamic loft), so hands-ahead shows as it does
  var STATIC = { driver: 10.5, wood: 15, hybrid: 21, iron: 34, wedge: 52, putter: 3 };

  function AttackView(root, opts) {
    this.root = root; this.opts = opts || {};
    root.innerHTML =
      '<div class="pv-label pv-path"><span class="k">Attack</span><span class="v">—</span></div>' +
      '<div class="pv-label pv-face"><span class="k">Dynamic loft</span><span class="v">—</span></div>' +
      '<div class="pv-foot"><span class="av-launch"></span><span class="av-lowtxt"></span></div>' +
      '<div class="pv-none">Waiting for club data</div>';
    var svg = el('svg', { viewBox: '0 0 600 400', class: 'pv-svg', preserveAspectRatio: 'xMidYMid meet' });
    root.insertBefore(svg, root.firstChild);
    el('defs', {}, svg).innerHTML =
      '<linearGradient id="av-steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e3e6ea"/><stop offset=".55" stop-color="#a3a9b2"/><stop offset="1" stop-color="#6c727c"/></linearGradient>' +
      '<linearGradient id="av-black" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3c40"/><stop offset=".6" stop-color="#16171a"/><stop offset="1" stop-color="#050506"/></linearGradient>' +
      '<filter id="av-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>';
    var SROT = { right: 0, left: 180, up: -90, down: 90 }[TARGET] || 0;
    // turning a side view upside down would put the ground on top, so left mirrors instead of turning
    var tf = TARGET === 'left' ? 'translate(600 0) scale(-1 1)' : 'rotate(' + SROT + ' 300 200)';
    this.g = el('g', { transform: tf }, svg);
    var g = this.g;
    el('line', { x1: 20, y1: GY, x2: 580, y2: GY, class: 'av-ground' }, g);
    this.divot = el('path', { class: 'av-divot', opacity: 0 }, g);
    this.arc = el('path', { class: 'pv-pathline av-arc' }, g);

    this.launchLine = el('line', { class: 'pv-ballline', opacity: 0 }, g);
    this.tee = el('line', { class: 'av-tee', opacity: 0 }, g);
    this.club = el('g', { class: 'av-club' }, g);
    this.shaft = el('line', { class: 'av-shaft' }, this.club);
    this.head = el('g', {}, this.club);
    this.loftLine = el('line', { class: 'pv-faceline', filter: 'url(#av-glow)', opacity: 0 }, g);
    this.ball = el('circle', { cx: BX, cy: GY - BR, r: BR, class: 'pv-ball' }, g);
    this.ballImg = ballArt(this.ball, g);
    var me = this;
    document.addEventListener('sf-sideart', function () { if (me.last) me.show(me.last); });
    this.lowMark = el('g', { class: 'av-low', opacity: 0 }, g);      // on top, so the driver head can't hide it
    el('line', { x1: 0, y1: -70, x2: 0, y2: 0, class: 'av-lowline' }, this.lowMark);
    el('path', { d: 'M -9 12 L 9 12 L 0 0 Z', class: 'av-lowtri' }, this.lowMark);
  }
  AttackView.prototype.drawHead = function (kind) {
    var useArt = !!(SIDEART[kind] && sideOK[kind]);
    if (this.kind === kind && this.art === useArt) return;
    this.kind = kind; this.art = useArt;
    var h = SIDE[kind], c = this.head; c.innerHTML = '';
    this.shaft.style.display = useArt ? 'none' : '';       // the picture has its own shaft
    if (useArt) {
      var A = SIDEART[kind], fl = Math.hypot(A.bot[0] - A.top[0], A.bot[1] - A.top[1]);
      this.sc = A.len / fl;
      this.fc = [(A.top[0] + A.bot[0]) / 2, (A.top[1] + A.bot[1]) / 2];     // face centre, the head's origin
      // inner group: picture moved so the face centre is at (0,0), scaled; the outer rotate sets the loft
      this.artG = el('g', {}, c);
      el('image', { href: BASE + 'assets/art/clubs/side/' + kind + '.png', width: A.w, height: A.h,
        transform: 'scale(' + this.sc.toFixed(4) + ') translate(' + (-this.fc[0]).toFixed(1) + ' ' + (-this.fc[1]).toFixed(1) + ')' }, this.artG);
      return;
    }
    this.sc = kind === 'driver' ? 1.5 : 1.5 * BR / h.h;   // face half again as tall as the ball; driver teed
    c = el('g', { transform: 'scale(' + this.sc.toFixed(3) + ')' }, c);
    el('path', { d: h.body, fill: h.fill, class: 'av-head' }, c);
    if (h.trim) el('path', { d: h.trim, class: 'av-trim' }, c);
    el('line', { x1: 0.5, y1: -h.h + 2, x2: 0.5, y2: h.h - 2, class: 'av-face' }, c);
  };
  /* data: { club, attackDeg, loftDeg, launchDeg } */
  AttackView.prototype.show = function (data) {
    var self = this, kind = headFor(data.club), h = SIDE[kind];
    this.last = data;
    this.drawHead(kind);
    if (data.attackDeg == null) { this.root.classList.add('nodata'); return; }
    this.root.classList.remove('nodata');
    var aoa = data.attackDeg, loft = data.loftDeg;
    this.root.querySelector('.pv-path .v').textContent = Math.abs(aoa).toFixed(1) + '° ' + (Math.abs(aoa) < 0.05 ? 'Level' : aoa > 0 ? 'Up' : 'Down');
    this.root.querySelector('.pv-face .v').textContent = loft == null ? '—' : loft.toFixed(1) + '°';
    this.root.querySelector('.av-launch').textContent = data.launchDeg == null ? '' : 'Launch ' + data.launchDeg.toFixed(1) + '°';

    // the arc: a circle whose slope at impact is the attack angle (up = rising toward the target), sized
    // so its bottom sits at the estimated low point (1 frame unit is about 1 mm, the ball being 20 units)
    var lp = SF.lowPoint ? SF.lowPoint(data.club, aoa) : null;
    this.root.querySelector('.av-lowtxt').textContent = lp ? 'Low point ~' + lp.text : '';
    var a = rad(aoa * EXAG), R = 900;
    if (lp && Math.abs(a) > 0.003) {
      var dpx = Math.max(-230, Math.min(230, lp.m * 1000 * 20 / 21.3));
      R = Math.max(250, Math.min(4000, Math.abs(dpx / Math.sin(a))));
    }
    var teed = kind === 'driver', hh = h.h * this.sc;
    var artRot = 0;
    if (this.art) {
      var A = SIDEART[kind], Ld = loft == null ? A.loft : loft;
      artRot = A.loft - Ld;                                    // turn the drawn face to the real dynamic loft
      var rr = artRot * Math.PI / 180, sc0 = this.sc, fc = this.fc;
      var lowY = function (p) { var vx = (p[0] - fc[0]) * sc0, vy = (p[1] - fc[1]) * sc0; return vx * Math.sin(rr) + vy * Math.cos(rr); };
      hh = Math.max(lowY(A.sole), lowY(A.bot));                 // face centre down to the lowest point, once turned
    }
    var by = teed ? GY - hh - 2 : GY - BR;            // driver: ball teed so the face centre meets it
    this.ball.setAttribute('cy', by.toFixed(1)); syncBall(this.ball, this.ballImg);
    this.tee.setAttribute('x1', BX); this.tee.setAttribute('x2', BX); this.tee.setAttribute('y1', (by + BR).toFixed(1)); this.tee.setAttribute('y2', GY + 6);
    this.tee.setAttribute('opacity', teed ? '1' : '0');
    var ix = BX - BR - 1, iy = by;                    // face meets the back of the ball at its centre height
    var dy = teed ? 0 : (GY - hh) - by;               // sole on the ground: the ball meets the lower half of the face
    var Lt = Math.tan(rad(loft == null ? (this.art ? SIDEART[kind].loft : 0) : loft));
    var dxs = this.art ? dy * Lt : 0;                    // slide along so the lofted face still touches the ball
    var ccx = ix - R * Math.sin(a), ccy = iy - R * Math.cos(a);   // centre above, so the arc bottoms out behind the ball when hitting up
    // a circle centred above: points are (ccx + R sin phi, ccy + R cos phi); at impact phi0 gives (ix, iy)
    var phi0 = Math.atan2(ix - ccx, iy - ccy);
    function at(s) {                                  // s = distance along the arc, 0 at impact, + toward the target
      var phi = phi0 + s / R;
      return { x: ccx + R * Math.sin(phi), y: ccy + R * Math.cos(phi), ang: a + s / R };
    }
    var BACK = 230, THRU = 170, p0 = at(-BACK), p1 = at(THRU);
    // low point marker on the arc's bottom, and for irons a divot from the ball to just past it
    var lowx = ccx, lowy = ccy + R, showLow = !!lp && lowx > 30 && lowx < 570;
    this.lowMark.setAttribute('transform', 'translate(' + lowx.toFixed(1) + ' ' + GY + ')');
    var dv = showLow && aoa < 0 && !teed && kind !== 'putter' && SF.params.get('divot') !== '0';
    if (dv) this.divot.setAttribute('d', 'M' + (BX + 4) + ' ' + GY + ' Q ' + ((BX + lowx) / 2).toFixed(1) + ' ' + (GY + 9) + ' ' + (lowx + 45).toFixed(1) + ' ' + GY + ' Z');
    this.arc.setAttribute('d', 'M' + p0.x.toFixed(1) + ' ' + p0.y.toFixed(1) + ' A' + R + ' ' + R + ' 0 0 0 ' + p1.x.toFixed(1) + ' ' + p1.y.toFixed(1));
    var len = BACK + THRU;
    this.arc.style.strokeDasharray = len;
    // loft line along the face at impact, and the launch line off the ball
    var L = rad((loft == null ? 0 : loft)), fl = hh + 40 - (teed ? 0 : (GY - hh) - by), down = (GY - iy) / Math.max(0.2, Math.cos(L));
    this.loftLine.setAttribute('x1', (ix + Math.sin(L) * down).toFixed(1)); this.loftLine.setAttribute('y1', (iy + Math.cos(L) * down).toFixed(1));
    this.loftLine.setAttribute('x2', (ix - Math.sin(L) * fl).toFixed(1)); this.loftLine.setAttribute('y2', (iy - Math.cos(L) * fl).toFixed(1));
    var la = rad(data.launchDeg == null ? 0 : data.launchDeg);
    this.launchLine.setAttribute('x1', BX); this.launchLine.setAttribute('y1', by.toFixed(1));
    this.launchLine.setAttribute('x2', (BX + Math.cos(la) * 240).toFixed(1)); this.launchLine.setAttribute('y2', (by - Math.sin(la) * 240).toFixed(1));
    // shaft: from the hosel up toward the hands, leaning forward by static minus dynamic loft (hands ahead)
    var lean = rad(loft == null ? 0 : Math.max(-15, Math.min(25, STATIC[kind] - loft)));
    var hs = [h.hosel[0] * this.sc, h.hosel[1] * this.sc], Lr = rad(-(loft == null ? 0 : loft));
    var hx0 = hs[0] * Math.cos(Lr) - hs[1] * Math.sin(Lr), hy0 = hs[0] * Math.sin(Lr) + hs[1] * Math.cos(Lr);
    this.shaft.setAttribute('x1', hx0.toFixed(1)); this.shaft.setAttribute('y1', (hy0 + dy).toFixed(1));
    this.shaft.setAttribute('x2', (hx0 + Math.sin(lean) * 270).toFixed(1)); this.shaft.setAttribute('y2', (hy0 + dy - Math.cos(lean) * 270).toFixed(1));
    var head = this.head, artOn = this.art;

    var club = this.club;
    function place(s) {
      var p = at(s), tilt = -(loft == null ? 0 : loft);
      // the head rides the arc with its face laid back by the dynamic loft (loft is measured from vertical)
      club.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')');
      head.setAttribute('transform', 'translate(' + dxs.toFixed(1) + ' ' + dy.toFixed(1) + ') rotate(' + (artOn ? artRot : tilt).toFixed(2) + ')');
    }
    var lowMark = this.lowMark, divot = this.divot;
    function lines(on) {
      var o = on ? '1' : '0';
      lowMark.setAttribute('opacity', on && showLow ? '1' : '0'); divot.setAttribute('opacity', on && dv ? '1' : '0');
      self.loftLine.setAttribute('opacity', loft == null ? '0' : o); self.launchLine.setAttribute('opacity', data.launchDeg == null ? '0' : o);
    }
    function hold() { club.setAttribute('opacity', '1'); place(0); self.arc.style.strokeDashoffset = 0; lines(true); self.root.classList.add('done'); }
    cancelAnimationFrame(this.raf); clearTimeout(this.tmo);
    this.root.classList.remove('done');
    if (this.opts.mode === 'still') { hold(); return; }
    var DUR = (this.opts.dur || 2.6) * 1000, loops = this.opts.loops == null ? 3 : this.opts.loops, n = 0;
    function swing() {
      n++; var t0 = performance.now();
      lines(false); club.setAttribute('opacity', '1'); self.arc.style.strokeDashoffset = len;
      function frame(now) {
        var t = Math.min(1, (now - t0) / DUR), e = 1 - Math.pow(1 - t, 3), s = -(1 - e) * BACK;
        place(s); self.arc.style.strokeDashoffset = (len - (BACK + s)).toFixed(1);
        if (t < 1) { self.raf = requestAnimationFrame(frame); return; }
        lines(true); self.root.classList.add('done'); self.arc.style.strokeDashoffset = 0;
        var last = loops > 0 && n >= loops;
        self.tmo = setTimeout(function () {
          if (last) { hold(); return; }
          var t1 = performance.now(), FT = DUR * 0.6;
          function thru(now) {
            var u = Math.min(1, (now - t1) / FT);
            place(u * THRU * 0.8); club.setAttribute('opacity', (1 - u).toFixed(2));
            if (u < 1) { self.raf = requestAnimationFrame(thru); return; }
            self.tmo = setTimeout(swing, 600);
          }
          self.raf = requestAnimationFrame(thru);
        }, 900);
      }
      self.raf = requestAnimationFrame(frame);
    }
    swing();
  };

  SF.visual = { PathView: PathView, AttackView: AttackView, headFor: headFor };
})(window.SF = window.SF || {});
