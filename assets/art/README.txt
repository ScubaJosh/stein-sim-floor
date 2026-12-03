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
                  (driver.png, hybrid.png, iron.png, wedge.png, putter.png; wood uses driver.png smaller).
                  Iron and wedge are face-on pictures, used on purpose. If you replace one, keep the same
                  layout; the face-centre position and size are set in js/visuals.js (ART table).
  clubs/face/     Face-on pictures for the strike map, turned TOE RIGHT, top edge UP (iron.png, wedge.png).
                  Add driver.png, wood.png, hybrid.png or putter.png the same way and set where the sweet
                  spot is (sx, sy) and how many pixels make a millimetre (ppm) in js/graphics.js (FACE_ART).
                  Until then those clubs use a drawn face.

Overhead wings (seen from above) can fold instead of rotate: add data-fold="0.5" to the wing group.

Tips: a transparent background, a viewBox, and bright colors with light edges show up best on a black floor.
After adding or changing files, click "Refresh cache of current page" on the Animations source in OBS.
Use artwork you own or are licensed to use.
