Put your own SVG artwork here (a transparent PNG with the same name works too, e.g. eagle-head.png). Any file that is missing uses the built-in drawing.

  birdie.svg      Songbird for the Birdie celebration (draw it facing right).
                  Put the near wing in a group:  <g id="wing"> ... </g>   (optional second wing: id="wing-far")
                  It flaps by rotating around its shoulder. If the pivot looks wrong, add data-origin, e.g.
                  <g id="wing" data-origin="80% 90%">  (percent of the wing's own box: left-right, top-bottom).
                  No wing group: the whole bird flutters.

  eagle.svg       Eagle that flies across the floor on Amazing Drive (draw it facing right; it is mirrored
                  when it flies left). Optional groups id="wing-left" and id="wing-right" flap.
                  No wing groups: the whole bird flaps.

  eagle-head.svg  Screaming eagle head: one on Eagle, two (mirrored) on Amazing Drive.

  albatross.svg   Albatross that glides across on the Albatross celebration (draw it flying left).

  clubs/          Club heads for the path tile, seen from ABOVE: face on the LEFT edge, toe up, shaft down
                  (driver.png, wood.png, hybrid.png, iron.png, wedge.png, putter.png).
                  Iron and wedge are face-on pictures, used on purpose. If you replace one, keep the same
                  layout; the face-centre position and size are set in js/visuals.js (ART table).
  clubs/face/     Joshua's photos of his own club faces for the strike map: iron, wedge, driver, wood, hybrid,
                  putter .png, stored TOE RIGHT, top edge UP (right-handers see them mirrored, toe left).
                  Where the sweet spot is (sx, sy) and pixels per millimetre (ppm) are in js/graphics.js (FACE).
  local/          Anything here (same folder layout, e.g. local/clubs/face/iron.png) overrides the project
                  file on this computer only, when the page address has &local=1; this folder is never uploaded to GitHub.

Overhead wings (seen from above) can fold instead of rotate: add data-fold="0.5" to the wing group.

Tips: a transparent background, a viewBox, and bright colors with light edges show up best on a black floor.
After adding or changing files, click "Refresh cache of current page" on the Animations source in OBS.
Use artwork you own or are licensed to use.

Sounds: assets/sound/rev.mp3 is the speed gauge's new-best rev (Joshua's Ferrari 599 GTO). A file at
assets/sound/local/rev.mp3 (kept on this computer only) overrides it when the address has &local=1; with neither, a synthesized rev plays.
