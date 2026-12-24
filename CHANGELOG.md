# Changelog

## Unreleased (next version)

## 1.5.2b3 — 2026-12-24

- **One PurePlay connection.** The floor now connects to the console on the sim PC (`ws://<host>:8780/floor`) instead of to PurePlay, so PurePlay sees one app for SteinDash, the voice caddie and the floor. The console has to be running (1.5.2b3 or newer). There is nothing to approve, and "Stein Floor" can be removed from PurePlay's Accessories.
- `host` in `stein-settings.js` still means the sim PC, so a settings file from before works as it is. `port` is only used with `direct`. New: `consolePort` (8780) and `direct: '1'`, which connects to PurePlay without the console.
- The floor goes blank while it's turned off in the console.

## 1.5.2b1 — 2026-12-24

New numbering: the console, SteinDash, the voice caddie and the floor now share one version number, starting at 1.5.2b1 (b1 = beta 1). It comes after 2.8. Nothing on the floor changes, and the v2.8 PDFs still apply.

## 2.8 — 2026-12-05

Swing dashboard release: swing tiles, low point, ball flight graphs, driver test keys, and a settings file for running OBS on a second PC.
- Settings file: `stein-settings.js` (copy `stein-settings.example.js`) holds PurePlay's address, port, your height and units once for every page, so OBS can run on a second PC without adding `host=` to each source. A source's own address still wins. Not included in updates, so yours is kept. With no file, nothing changes. The OBS log line shows which address a page uses (`sim=192.168.1.50 (settings)`).
- `lowpoint` tile page added (`tiles/lowpoint.html`); the tile existed but had no page of its own.
- Ball flight graphs, to scale (`spreadside`, `spreadtop`, and `spread` for both stacked):
  - Side: each shot's arc built from launch angle, peak height and descent angle to carry, roll on to total; the latest shot has its launch, peak and descent marked.
  - Above: each flight leaves on its start line and bends by Pureplay's curve from spin (estimated from the spin axis if missing), then rolls on along its heading; yardage lines across, left/right lines out from the target line, a ring round the group.
  - Club in hand, last 20 (`keep=`), starting fresh whenever you switch to a different club (`reset=0` keeps every shot with that club this session); `clubs=all` shows every club this session by colour. This session only. Zooms to fit, stretching height or width up to ×3 when the shots are flat or narrow (the caption says so).
- Test keys: Shift + 1–9 fakes a driver with the same nine shapes as 1–9 (about 150 mph ball speed, 3° up, teed, 260 yds out), on every tile page, so the swing tiles, gauges and the rest can be shown with a driver.
- Golf ball: Joshua's ball picture (`assets/art/ball.png`) replaces the plain white circle on `path`, `swingpath`, `swingmotion` and `swingattack`. `ballart=0` brings back the circle.
- Swing tiles, for the Swing dashboard (each its own source, placed independently):
  - `swingpath`: still top view with club path, face line, face direction and the face-to-path gap shaded and labelled.
  - `swingmotion`: the same in slow motion, looping `loops=3` times (0 = forever) at `slowmo=2.6` seconds a swing, then holding on impact. After impact the ball flight draws itself: starts on the real start line, bends by the real curve, ends with "Finish 12 yds R" in the caption (shape only, not to scale). `flight=0` hides it; `flight=1` adds it to `swingpath`.
  - `swingattack`: side view of attack angle, dynamic loft, shaft lean and launch, with drawn heads until the side-view photos arrive.
- Low point: an estimate of where the bottom of the swing is, ahead of the ball (attack down) or behind it (up), from the attack angle and typical swing radius and plane for each club. Shown on `swingattack` (marker, divot for irons) and as the `lowpoint` tile. `units=cm` for centimetres, `height=` (your height in inches, or cm) tunes it.

## 2.7 — 2026-12-04

Pureplay 2026-12-04 update and snappier gauges.
- Wind: Pureplay's 2026-12-04 update stops sending ball, aim and pin positions to apps it hasn't approved, and the wind needs them to turn to your shot. Without them the tile now shows a plain compass (N at the top, "Toward NE") instead of an arrow that would point the wrong way. Everything else on the floor uses distances, which are not restricted.
- Gauges: the number in the middle shows the reading the moment it arrives (it used to count up with the needle), and the needle settles in about half a second instead of a second and a half.

## 2.6 — 2026-12-03

Gauge release: the right club and scale on the range, smash and speed limits, room on the dials.
- Shot shape fade no longer depends on the stylesheet: it's set on the tile itself, so it fades even when OBS still holds an old copy of floor.css.
- Ball speed dials start at 25 mph and are labelled every 25 (driver 25–200, woods and hybrids to 175, long irons to 150, short irons and wedges to 125), so the numbers spread out; anything slower shows only in the readout. The readout in the middle of every gauge is smaller so the dial has more room.
- Gauge scales: smash is 1.0–1.6 for every club with the red rim from 1.5 (real smash tops out at 1.5; above it is a misread). Ball speed tops out at 200 mph and club speed at 125 mph (driver and wood dials now go to 125, labelled every 25).
- Gauges read the right numbers: the dial took its scale from a stale club (a putter, 0–20 mph) and pegged a 46 mph wedge shot at 20. The club now comes from the bag's held-club id first, a reading past the top of the dial switches to the next bigger scale, and the number shown is always the real one.

## 2.5 — 2026-12-03

Wind and gauge fixes from the first night on the floor, plus one-click refresh for OBS.
- `tools/stein-refresh-all.lua`: an OBS script that refreshes every Stein browser source (clearing its cache) with one button or a hotkey. Load it once under Tools > Scripts.
- Gauges keep the last reading up until the next shot. On the range they flashed the number for under a second, because Pureplay sets up the next ball (and its club) right after a shot and that wiped the dial.
- Wind fixed to match Pureplay's own arrow with no options (it now does what 2.4 did with `windmirror=1&windturn=90`). Drop `windflip`, `windmirror` and `windturn` from the Wind source after updating.
- Wind: `windflip=1` swaps helping and into (mirrors the arrow across the line square to the target line); `windmirror=1` still swaps L to R and R to L. Use both to turn it 180°.

## 2.4 — 2026-12-03

Floor readability release: bolder gauges, new-best pulse, shot shape fade, feet only on the green, and the new Tile Reference doc.
- Gauges are bolder so they read on the grass carpet: heavier ticks and numbers, a wider needle and hub, a bigger readout, label and best mark.
- Gauges: the dial that sets a new best (the one that plays the Ferrari rev) glows gold and pulses (brighter, a touch smaller, gold halo) for about 3 seconds, so you can see which one fired.
- Distance to the hole is in yards everywhere except on the green, where it's feet (to pin, left, the last-shot card). Before, anything within 20 m (about 22 yds) showed feet, even from the fringe or rough.
- Shot shape: the curve and name fade out 5 seconds after the shot. `shapetime=8` keeps it 8 seconds, `shapetime=0` never hides it.
- Wind: `windmirror=1` flips the crosswind (arrow and words) when it reads the opposite way to Pureplay; `mirror=1` now also works on wind (flips only the drawing).
- New doc: *Tile Reference*, a section per tile with its address, options, OBS Interact keys, debug options and a rendered picture. Its PDF ships in `docs/` with each release from now on.
- Arrow tiles (shot shape, tracer, path, wind, dispersion) default to `target=right`. Sources that set `target=` are unchanged.
- README shows the version number.

## 2.3 — 2026-12-03

Fit and sound release: club names fit their tile, your eagle screech.
- One-line tiles (club, player, next, lie, hole, shot, to pin, single numbers) shrink to fit the source's width, so long club names like Gap Wedge or 7 Wood no longer get cut off. They never grow past their normal size.
- Eagle screech: Joshua's recording is now `assets/sound/screech.mp3` (plays on Eagle and Amazing Drive).

## 2.2 — 2026-12-03

Range and layout release: your floor layout, the club on the range, standings between holes.
- Shot shape: a ball projected to finish within 5 yards of the line is called Straight whatever the spin. Change the window with `?straight=` (yards) on any page that names the shape; `?straight=0` turns it off.
- Hole intro shows the standings (position, strokes, to par; ties as T2) from hole 2 on when two or more are playing. `?standings=0` on the Animations source turns it off.
- Club tile only shows real clubs from Pureplay's club list (or the bag's name for the club in hand), never a stray word.
- Driving range, training center and course practice count as a live session (Pureplay's `session.mode`): the club, ready ring and other tiles no longer blank out when there's no round. With one player and no turn order, that player is the one shown. A mode change refreshes the full state.
- Floor layout: Joshua's positions from the calibration grid are now the In Round scene and `layout.html` (shot shape on the aim line, hole / to pin / wind turned along the screen side, lie and club under the Eye Mini, distance and the gauge stack by the Tour Caddy, next player behind the border; leaderboard hidden). The animations page is widened to 2330 × 1080 so it fills the whole screen-side strip. The preview shows the launch square and aim line.
- Animations use your own art even when OBS stalls on a missing file (the eagle head PNG no longer falls back to the drawn one).
- Eagle screech: a recording at `assets/sound/screech.mp3` replaces the synthesized cry on Eagle and Amazing Drive.

## 2.1 — 2026-12-03

Floor layout release: OBS scene collection, calibration grid, ready ring fix for the Eye Mini.
- `grid.html`: calibration grid for the floor. 100 px squares labelled column·row, edges marked; project it and photograph it to place panels exactly.
- Portrait mode for panels: a source taller than it is wide (like the strip behind the border) stacks "Up next" over the name and fits the leaderboard. Animations always keep their 1920 × 1080 format; turn them in OBS.
- Animations page: `&logo=1` (or `gold` / `white`) rests the Stein logo in the middle between animations and fades it out while one plays.
- OBS scene collection `obs/Stein-Floor-Scenes.json` (built by `tools/make-obs-scenes.py`): **Stein - In Round** with every panel placed for the bay, and **Stein - Calibration** with the grid. `layout.html` previews the same layout in Chrome with sample data.
- Shared connection: a source OBS is showing always holds the sim connection. Sources in another scene get put to sleep by the browser and woke once a minute to fight over it (the "leading… handing over" lines every minute in the OBS log); now visible beats hidden, and a hidden leader hands over straight away.
- Ready ring: the launch monitor counts once Pureplay says it's connected, even with a blank name; when the monitor can sense the ball, the ring waits for the ball to be detected as well as armed. `&ready=armed` ignores ball detection. `&lmdebug=1` shows what the monitor reports under the ring.

## 2.0 — 2026-12-03

The big panel release: club data, picture tiles, the speed gauge, combos and game panels.
- Ready ring waits for the launch monitor: it shows when Pureplay is ready **and** the launch monitor is armed (ball down). With no launch monitor reported it falls back to Pureplay's ready. `&ready=monitor` / `&ready=game` choose one signal.
- Ready ring spins 3 seconds by default, then settles to a plain white circle; `&spin=0` spins the whole time.
- Demo round and mock sim include a launch monitor that arms after the game is ready.
- New `path` tile: top-down impact view with a club head for the selected club (driver, wood, hybrid, iron, wedge, putter), impact cross, animated club path (2.6° I-O / 1.8° O-I), glowing face line (Face Open / Closed), start line, face to path and attack angle. `target=`, `exaggerate=`; left-handers mirrored. Uses Pureplay 1.1 club data.
- Test keys 1–9 now send club data (path and face matching each shot shape).
- Combos: `speeds`, `distance`, `flight` (launch · spin · descent), `spins`, `delivery`, `putter`; rows shrink to fit the box.
- History panels: `dispersion` (last 20 finishes per club with a spread ring), `session` (averages and bests per club).
- Game panels: `leaderboard`, `longdrive`, `ctp`, `skins` (from Pureplay's wagers; longest drive and closest to the pin counted here when a round has none).
- `lastshot` card.
- New `gauge` tile: sports-car speed dial with a digital readout, for ball speed, club speed, raw ball speed or smash (`tiles/gauge*.html`). Stein-gold yellow face (`&face=black` option), needle overshoot, best-this-session mark, and a V12 rev on a new best: Joshua's Ferrari 599 GTO recording (`assets/sound/rev.mp3`, two revs), else synthesized (`&sound=0` to silence).
- Strike map sweet spots moved to where clubs actually have them: irons and wedges about 20 mm above the leading edge and a little toward the heel, drivers slightly above the middle of the face.
- Strike map uses Joshua's photos of his own club faces (iron, wedge, driver, wood, hybrid, putter) in `assets/art/clubs/face/`, mirrored so a right-hander sees toe-left like their own club; left-handers see toe-right. `assets/art/local/` overrides on one computer with `&local=1`. Path tile wood now uses Joshua's overhead fairway wood art.
- Picture tiles (first pass, art can be swapped): `strike` (strike map on your iron and wedge art), `spinaxis` (spinning ball on its tilted axis), `wind` (arrow turned to the shot), `fairways`, `gir`, `scorecard`; and a bar under `smash`. Sample data and the demo round fill them.
- 18 new single tiles, each with its own OBS page in `tiles/`: `sidespin`, `totalspin`, `curve`, `rawcarry`, `roll`, `offline`, `descent`, `clubspeed`, `smash`, `attack`, `pathnum`, `face`, `facetopath`, `loft`, `elevation`, `liepenalty`, `score`, `putts`. All in the gallery; test keys, sample data and the demo round fill them.
- Path tile uses Joshua's own club art for every club from `assets/art/clubs/`: driver, wood, hybrid, iron, wedge and putter. `&clubart=0` goes back to the drawn heads.

## 1.9 — 2026-12-03
- Docs: versioned PDFs of *Panels & Options* and *Animation Workbook* now live in `docs/`, updated with every release.
- Ready ring: `&spin=8` stops the spinning after 8 seconds and leaves a plain white circle; without `spin` it spins the whole time.

## 1.8 — 2026-12-03
- Eagle flocks: one big eagle flies over the title, the rest under it, for depth.

## 1.7 — 2026-12-03
- Joshua's overhead bald eagle replaces the drawn flying eagles; wings split from the body so they beat from the shoulders.
- Eagle score: one eagle head, then a flock of 9 eagles flies bottom to top.
- Amazing Drive (300+): two eagle heads, then a flock of 10 eagles flies left to right.
- Albatross: Joshua's albatross glides across the floor, banking gently.
- Titles stay on top of the birds.

## 1.6 — 2026-12-03
- Birdie uses Joshua's songbird (background removed, wing split from the body so it flaps from the shoulder); it hovers beside the title.
- Eagle score: the eagle head slams in screaming before the title.
- Amazing Drive: two eagle heads, one on each side, facing the title.
- Art slots: `data-flap="from,to,scale"` on a wing group sets a custom wing stroke.

## 1.5 — 2026-12-03
- Your screaming eagle artwork (`assets/art/eagle-head.png`, background removed) is now the head that slams in on Amazing Drive.
- Art slots accept transparent PNGs as well as SVGs.

## 1.4 — 2026-12-03
- Amazing Drive: a screaming eagle head slams in with the screech before the title; flying eagles redrawn as bald eagles.
- Birdie: a songbird flies in flapping, hovers over the title and flits off.
- Your own artwork: drop `birdie.svg`, `eagle.svg` or `eagle-head.svg` into `assets/art/` to replace the built-in drawings (see `assets/art/README.txt`).

## 1.3 — 2026-12-03
- Drive celebrations on the animations layer: Driver + finishes in the fairway (or on the green), by total distance — Good Drive 220–250 yds, Great Drive 250–300, Amazing Drive 300+ (eagles, screech, fireworks).
- Options: `good=`, `great=`, `amazing=` (yards), `drivelie=any` (drop the fairway rule), `drives=0` (off).
- Test keys D / F / G on the animations source.

## 1.2 — 2026-12-02
- Added `VERSION.txt` and this changelog.
- Version number shown at the top of `gallery.html` and in the OBS log lines.

## 1.1 — 2026-12-02
- Sources share one sim connection with a heartbeat "leader" instead of browser locks (OBS local pages don't have them).
- Each source writes a `[stein-floor]` line to the OBS log saying whether it leads, follows, or connects on its own.
- Shape arrow and tracer: `&target=left|right|up|down` and `&mirror=1`.
- One file per tile in `tiles/`, test-shot keys 1–9 and R, tile gallery, sample-data mode.
- Player, up next, ready ring, shot shape and tracer tiles.

## 1.0 — 2026-12-02
- First version: data panel, score animations with sound, hole intro, round summary, demo round, mock sim.
