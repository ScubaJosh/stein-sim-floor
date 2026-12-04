# Stein Sim Floor

**Current version: 2.7** (also in `VERSION.txt`). Compare the `VERSION.txt` in your folder with the one on GitHub to know whether you're up to date.

**Docs (PDF, one per version, in `docs/`):** *Panels & Options* (setup, floor layout, every option), *Tile Reference* (a section per tile: address, every `?` / `&` option, OBS Interact keys, debug options and a picture) and *Animation Workbook* (every animation with screenshots). Each doc's version matches the code version; the newest PDFs are the ones with the highest version number.

Floor projection for the Stein Golf sim bay. It works with Pureplay and runs as three OBS sources on the overhead (downward) projector:

| Source | What it shows | File |
|---|---|---|
| **Stein logo** | Static logo above the hitting area | `assets/stein-logo-cream.png` (also `-white`, `-gold`) |
| **Data panel** | Hole, club in hand, distance to pin, lie and slope, then ball speed, launch, spin, start line, carry, total, apex and what's left after each shot, all in one block | `data.html` |
| **Single tiles** | Any one of those items on its own, so you can place each one anywhere | `tile.html?show=…` |
| **Animations** | Hole intros, score celebrations (hole in one, albatross, eagle, birdie, par, bogey, double, triple+, snowman), drive celebrations (Good / Great / Amazing) and round summary, with sound | `fx.html` |

It reads live from the sim's Accessory API (`ws://127.0.0.1:9770`, read-only). It cannot play shots or change anything in the game.

**One connection for everything.** However many tiles you add, the sim sees one app, **"Stein Floor"**. The first Stein source to load connects and passes events to the others. If that source is refreshed or removed, another takes over on its own with the saved key, so there is no new approval.

## One-time setup

### 1. Get the files on the sim PC
Clone or download this repo onto the sim PC, for example `D:\stein-sim-floor-main` (the paths below assume that folder, with `fx.html` directly inside it).

### 2. Turn on accessories in Pureplay
**Settings > Accessories**
- **Allow apps from:** *This PC*
- **Ask about new apps:** on (for the first connection; you can turn it off after)
- **Let Apps Change Aim and Club:** off. These pages only read.

Press **Apply**.

### 3. Build the floor scene in OBS
Create a scene named **Floor** and add three sources.

**a) Stein logo** – *Sources > + > Image* and pick `assets/stein-logo-cream.png`. Drag it above the hitting area.

**b) Data panel** – *Sources > + > Browser*
- Tick **Local file** and pick `data.html` (or untick it and use `http://absolute/D:/stein-sim-floor-main/data.html`).
- Width **1600**, height **900**.
- Leave **Custom CSS** as OBS fills it (that keeps the background transparent).
- Place and size it where you want it on the mat.

**c) Animations** – *Sources > + > Browser*
- Tick **Local file** and pick `fx.html`.
- Width and height = your floor projector's resolution (for example **1920 × 1080**).
- Untick **Control audio via OBS** so sound plays through the PC's speakers. (Tick it instead if you want to mix it in OBS.)
- Untick **Shutdown source when not visible**.
- Make it fill the whole canvas, and keep it at the **top** of the source list so celebrations play over everything.

Turn on **Refresh browser when scene becomes active** for both browser sources. Then right-click the **Floor** scene and choose **Fullscreen Projector (Scene) → [the floor projector]**. In OBS Settings > General, turn on **Save projectors on exit** so the floor comes back on its own.

**d) Single tiles (optional, instead of or alongside the data panel)** – one *Browser* source per item: tick **Local file** and **Browse** to the tile's file in the `tiles` folder, e.g. `D:\stein-sim-floor-main\tiles\shape.html`. The file name is the tile name in the table below (`club.html`, `tracer.html`, `ready.html`…).

> Why separate files: OBS won't load `file:///` addresses typed into the URL box, and its *Local file* option drops anything after a `?`. One file per tile avoids both. The options further down (`&width=`, `&ring=`, `&align=`…) need the URL form `tile.html?show=…`, so if you want one of them baked into a tile, ask and it can be added as its own file.

| Tile (`tiles/<name>.html`) | Shows | Suggested size |
|---|---|---|
| `club` | Club in hand (your bag's name for it) | 900 × 250 |
| `pin` | Yards to pin, or feet to the cup on the green | 700 × 220 |
| `hole` | Hole · Par · Yards | 1200 × 140 |
| `shot` | Shot number (and player name in multiplayer) | 600 × 140 |
| `lie` | Lie, uphill/downhill, ball above/below feet | 1300 × 110 |
| `result` | "This shot" / "Last shot" plus where it finished (Fairway, Green, Holed, OB…) | 900 × 120 |
| `player` | Who's hitting now | 800 × 220 |
| `next` | Who's up next (multiplayer only; blank when playing alone). Follows the game's list of players still to play | 800 × 260 |
| `ready` | White disc with a colored band spinning around it. Appears when the game is ready for your shot **and** the launch monitor is armed with a ball down (game ready alone if no launch monitor is reported), and disappears the instant the ball is hit. The band spins 3 seconds, then it's a plain white circle: `&spin=8` for 8 seconds, `&spin=0` to spin the whole time. `&ready=monitor` or `&ready=game` uses one signal only. `&ring=D9B46A` changes the band color | 400 × 400 |
| `shape` | Shot shape with a small curve icon: Straight, Fade, Draw, Slice, Hook, Push, Pull, or combinations like Push Draw | 800 × 300 |
| `path` | Top-down impact view: club head for the selected club, impact cross, club path animating through impact (2.6° I-O / 1.8° O-I), glowing face line (Face Open / Closed), face to path and attack angle. `&target=right` (default) / `left` / `up` / `down`; `&exaggerate=1` for true-scale angles. Needs Pureplay 1.1 club data | 1000 × 660 |
| `tracer` | A thin line that draws itself from the ball outward as you hit, bending with the shot. The ball is the bottom-center of the box and the target is straight up, so line the box up with your hitting line. `&width=3` sets line thickness in pixels, `&color=FFFFFF` the color, `&ms=1500` the draw time | tall, e.g. 400 × 1000 |
| `ballspeed` `launch` `spin` `startline` | Ball data, the instant it's hit | 600 × 300 each |
| `carry` `total` `apex` `left` | Shot result when the ball stops (on putts: putt length, starting distance, side spin, feet left) | 600 × 300 each |
| `sidespin` `totalspin` | Side spin (rpm R / L) and total spin, the instant it's hit | 600 × 300 each |
| `curve` `rawcarry` | Curve (yds R / L) and "raw" carry: the same strike on flat ground, sea level, no wind | 600 × 300 each |
| `roll` `offline` `descent` | When the ball stops: roll (total − carry), yards right / left of the aim line, landing angle. Blank on putts | 600 × 300 each |
| `clubspeed` `smash` `attack` `pathnum` `face` `facetopath` `loft` | Club data (Pureplay 1.1): club speed, smash factor, attack angle (Up / Down), club path (2.6° I-O / O-I), face angle (Open / Closed), face to path (R / L), dynamic loft. Smash has a bar against a good smash for that club (`&bar=0` hides it). Left-handers read correctly. Club data usually arrives as the ball stops | 600 × 300 each |
| `elevation` | Pin height above the ball before you hit: +12 ft uphill / −8 ft downhill | 600 × 300 |
| `liepenalty` | The lie's power and spin range before the swing (85–95% power 60–80% spin, or None), the value used after | 900 × 300 |
| `strike` | Strike map: the club face (your iron and wedge art; drawn faces for the rest) with a green dot where you hit it and faint dots for your last 10 with that club. "Toe 4.0 mm · Low 2.0 mm". `&keep=20` keeps more | 800 × 480 |
| `spinaxis` | A ball seen from behind with its stripes spinning around the tilted axis, faster with more spin. "Axis 5.7° R", total rpm | 500 × 500 |
| `wind` | Wind arrow turned to your shot, mph, and Helping / Into / L to R / R to L. Points at your screen like the path tile (`&target=`). If it ever points wrong on a course, `&windturn=90` (or 180 / -90) turns it | 500 × 500 |
| `fairways` `gir` | One mark per hole: the tee shot in, left or right of a strip of fairway (par 4s and 5s), and greens made or missed long / short / left / right. Count at the top | 900 × 300 each |
| `scorecard` | Hole, par, score; circles for birdies (two for eagle), squares for bogeys (two for double or worse); current hole highlighted | 1100 × 300 |
| `gauge` | Sports-car speed dial: yellow face warmed toward Stein gold, red zone at the top, red needle that whips up past the reading and settles, digital readout in the middle, a green mark at your best this session with that club ("New best!"). The scale fits the club (driver 0–200 mph, putter 0–20). Pages: `tiles/gauge.html` (ball speed), `gauge-club.html`, `gauge-raw.html` (before the lie penalty), `gauge-smash.html`. `&face=black` for a black face, `&red=80` moves the red zone, `&best=keep` remembers bests on this computer. A new best plays a V12 rev: your Ferrari 599 GTO recording (`assets/sound/rev.mp3`; drop a different one in `assets/sound/local/rev.mp3` and add `&local=1` to override it), or a synthesized one if neither is there (`&sound=0` silences it, `&volume=0.5` turns it down; in OBS tick "Control audio via OBS" if you want it on a mixer channel) | 600 × 600 |
| `speeds` `distance` `flight` `spins` `delivery` `putter` | Combos: club → ball speed with smash (and "raw 152 → 141 from the rough" when the lie took speed off); total big with carry and roll; launch · spin · descent; total · back · side spin; path · face · attack · loft; putt speed · path · face (updates on putts only). Rows shrink to fit the box you draw | e.g. 1000 × 300 |
| `dispersion` | Your last 20 finishes with the club in hand: left / right of the aim line, long / short of your average, with a spread ring; points at your screen (`&target=`); `&keep=30` keeps more | 600 × 600 |
| `session` | This session by club: shots, average carry and total, longest, average ball speed; the club in hand is highlighted. `&rows=10` shows more clubs | 1000 × 600 |
| `leaderboard` | Everyone ranked by score to par with "Thru 6"; whoever is hitting is highlighted | 800 × 500 |
| `longdrive` `ctp` `skins` | Pureplay's own contests: longest drive in the fairway (any-lie longest under it), closest to the pin on par 3s, skins standings and what the next hole is worth. Without wagers in the round, longest drive and closest to the pin are counted here | 800 × 420–500 |
| `lastshot` | A card of the shot just hit: club, total / carry / ball speed (putts: length and speed), shape, where it finished, what's left | 1000 × 460 |
| `score` `putts` | Score to par for the round (E / +3 / −1) with total strokes; putts this hole and this round | 600 × 300 / 700 × 300 |

**Which way is the target?** Arrow tiles default to `target=right`. Set `&target=left` (or `up` / `down`) on any arrow tile (shape, tracer, path, wind, dispersion) to match where your sim screen is. Only the arrow turns, the text stays upright. With `target=left` the ball is the right end of the arrow (and the right-middle edge of the tracer box), the line travels left toward the screen, and a right-hander's fade bends toward the top of the canvas.

**Floor check:** stand at address and press `2` (fade) on the tracer: the line should bend *away from your feet*. If it bends toward your feet, the projector image is mirrored; add `&mirror=1` to the `shape` and `tracer` URLs.

**Shot shape rules** (right-handed; left-handed is mirrored): start line within 2° is "on line", right of that is a push, left a pull. Side spin under 300 rpm is straight, 300–1,200 a fade or draw, over 1,200 a slice or hook. Tune with `&startdeg=`, `&fade=` and `&slice=`. If shapes come out backwards on real shots (the game's side-spin sign isn't documented), tell Claude and it's a one-line flip.

Extras: `&align=center` or `&align=right`; `&label=0` hides the small label for a bigger number; `show=carry,total` stacks two in one source. Text scales to the box you draw, so resize freely in OBS.

### 4. Approve the connection
The first Stein source to load makes Pureplay ask you to approve **"Stein Floor"**. Approve it once. It saves its key and reconnects silently from then on, including after Pureplay restarts.

### 5. Orientation
Text faces "up" in each source. Use OBS's **Transform** (right-click → Transform → Rotate 90°/180°, or Flip) on each source so it reads correctly from your stance.

**Panels that point at the target** (`shape`, `tracer`, `path`, `dispersion`, `wind`) turn with the source, so when you rotate one, set its `target=` to match and the arrows still point at the screen:

| Rotation in OBS | Add to the address |
|---|---|
| 0° (not rotated) | `target=left` |
| 90° | `target=down` |
| 180° | `target=right` |
| 270° | `target=up` |

Everything else (numbers, gauges, club, ready ring, strike map, spin ball, scorecard, leaderboard, next player, animations) can be rotated freely.

## Ready-made floor layout (OBS scene collection)

`obs/Stein-Floor-Scenes.json` has every panel already placed for the bay. In OBS: **Scene Collection → Import**, pick the file, then **Scene Collection → Stein Floor**. (Your current scenes stay in your current collection; switch back any time from the same menu.) It holds two scenes:

- **Stein - In Round.** Animations (with the Stein logo resting between them) along the screen side, and next player plus leaderboard behind the border. Both of those are turned 270° so they read toward the screen for everyone. Between them, facing the golfer at address (not rotated): the ready ring on the ball, club under the Eye Mini, to pin, lie, hole, wind, distance and shot shape by the Tour Caddy, and the ball speed, smash and club speed gauges in front of the border.
- **Stein - Calibration.** `grid.html` over the whole floor: 100 px squares labelled column·row (for example `7·4` is x 700–800, y 400–500). Project it, take one photo from above and send it to fine-tune the positions.

Open `layout.html` in Chrome to see the same layout with sample data (the dashed green shapes are only guides for the mat, Eye Mini and border). The layout is generated by `tools/make-obs-scenes.py`; pass a different install folder as its argument if yours isn't `D:/stein-sim-floor-main`.

## Testing without hitting balls

- **Demo round:** add `?demo=1` to a source's file path (OBS: untick Local file and use the URL `http://absolute/D:/stein-sim-floor-main/fx.html?demo=1`). It plays a 9-hole round that hits every animation. Use `?demo=fast` for a quicker one.
- **Test keys:** right-click the Animations source → **Interact**, then press:
  `1` Ace · `2` Albatross · `3` Eagle · `4` Birdie · `5` Par · `6` Bogey · `7` Double · `8` Triple · `9` Snowman · `D` Good drive · `F` Great drive · `G` Amazing drive · `H` Hole intro · `R` Round summary
- **Test keys on the tiles and data panel** (live shots from the game always take over from a test shot): right-click a tile → **Interact**, click inside, then press:
  `1` Straight · `2` Fade · `3` Draw · `4` Slice · `5` Hook · `6` Push · `7` Pull · `8` Push Draw · `9` Pull Fade · `R` toggle the ready ring.
  Each key fakes a 7-iron on that one source: ready ring appears, then 1.5 s later the "hit" (ring vanishes, shape, tracer and ball numbers update), then the result numbers.
- **Tile gallery:** open `gallery.html` in Chrome to see every tile at its suggested size with sample data, so you can plan the layout.
- **Preview everything at once:** open `preview.html` in Chrome. It shows the logo, the data panel and the animations together on a black "floor" with the demo round. Click once to turn on sound.
- **Mock sim (developers):** `npm install`, then `npm run mock`. This runs a fake Accessory API on port 9770 that pairs and plays the demo round, so you can test the live connection code.

## After updating the files
OBS caches pages. After replacing the files, refresh every Stein source. One click: load `tools/stein-refresh-all.lua` once (OBS > Tools > Scripts > + > pick the file), then press **Refresh all Stein sources** in that window, or give it a hotkey under Settings > Hotkeys ("Stein: refresh all sources"). Without the script, open each Stein source's properties and click **Refresh cache of current page**.

## Options (add to the URL)

| Option | Example | What it does |
|---|---|---|
| `sound` | `fx.html?sound=0` | Turn sounds off |
| `volume` | `fx.html?volume=0.5` | Volume from 0 to 1 (default 0.8) |
| `status` | `data.html?status=0` | Hide the small connection line in the corner |
| `host` / `port` | `?host=192.168.1.20` | Point at a sim on another PC (that PC's Pureplay must allow *Your network*) |
| `debug` | `?debug=1` | Show the raw event feed |
| `shared` | `?shared=0` | Make this source connect on its own instead of sharing |
| `demo` | `?demo=1` / `?demo=fast` | Play the scripted demo round |
| `logo` | `fx.html?logo=1` | Rest the Stein logo in the middle of the animations between celebrations (`gold` / `white` for those versions) |
| `ready` | `ready.html?ready=armed` | Ready ring signal: default waits for Pureplay ready and the launch monitor armed with the ball seen; `armed` ignores ball detection, `monitor` / `game` use one side only |
| `lmdebug` | `ready.html?lmdebug=1` | Print what the launch monitor reports (name, state, armed, ball) under the ring |
| `local` | `?local=1` | Use art and sounds from `assets/art/local/` and `assets/sound/local/` instead of the project's |

## Drive celebrations
With the **Driver** selected, a drive that finishes in the **fairway** (or on the green) gets a celebration by **total** distance: **Good Drive** 220–250 yds, **Great Drive** 250–300, **Amazing Drive** 300+ (eagles across the floor, a screech, fireworks). Rough, OB and water get nothing; holing out with the driver plays the hole-in-one/score celebration instead.
Options on `fx.html`: `good=230`, `great=260`, `amazing=310` (yards), `drivelie=any` (count any lie in play), `drives=0` (turn off).

## Your own artwork
Put SVG files in `assets/art/` to replace the built-in drawings: `birdie.svg` (Birdie songbird; a group `id="wing"` flaps), `eagle.svg` (eagles flying across on Amazing Drive; groups `id="wing-left"` / `id="wing-right"` flap) and `eagle-head.svg` (the screaming head). Details in `assets/art/README.txt`. Refresh the Animations source's cache after adding files.

## Notes

- **Celebrations** fire once per player per hole, when the ball goes in. A mulligan that undoes a hole-out allows the redo to celebrate again. In multiplayer, the player's name is shown.
- **Hole in one** is any hole holed in 1. **Albatross** is 3 or more under par. **Snowman** is an 8.
- **Club data:** the sim sends ball data (speed, launch, direction, spin) and shot results. It doesn't send club speed, path or face angle, so those aren't shown.
- **Launch monitor light:** if you use a camera-based launch monitor, keep projected light off the ball and the area right around it. Bright light there can confuse the cameras.
- **Missed events:** events that happen while a page is disconnected aren't replayed by the sim. A page that reconnects shows the current state, but it won't celebrate a hole it missed.
