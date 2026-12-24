# Stein Sim Floor

**Current version: 1.5.2b3** (newer than 2.8; all the Stein products now share one version number) (also in `VERSION.txt`). Compare the `VERSION.txt` in your folder with the one on GitHub to know whether you're up to date.

**Settings, typed once (`stein-settings.js`):** copy `stein-settings.example.js` in the floor folder, name the copy `stein-settings.js`, and fill in what you need: the sim PC's address (`host`) if OBS runs on a different PC, your `height` and `units` for the low point. Every page uses it; a source's own `?host=` still wins. Updates never include `stein-settings.js`, so unzipping a new version keeps yours. No file, or nothing filled in, works with everything on the same PC.

**Running OBS on a second PC:** find the sim PC's address: it's the number in the address the iPad uses, such as `192.168.1.23` (reserve it in your router so it doesn't change). On the second PC put the floor folder, OBS and the floor projector, and set `host` in `stein-settings.js` to that address. There is nothing to approve. Use a wired network if you can; the connection is unencrypted, so home network only.

**Docs (PDF, one per version, in `docs/`):** *Panels & Options* (setup, floor layout, every option), *Tile Reference* (a section per tile: address, every `?` / `&` option, OBS Interact keys, debug options and a picture) and *Animation Workbook* (every animation with screenshots). The newest PDFs are the v2.8 ones, which also cover 1.5.2b3, except that the floor now connects through the console (below).

Floor projection for the Stein Golf sim bay. It works with Pureplay and runs as three OBS sources on the overhead (downward) projector:

| Source | What it shows | File |
|---|---|---|
| **Stein logo** | Static logo above the hitting area | `assets/stein-logo-cream.png` (also `-white`, `-gold`) |
| **Data panel** | Hole, club in hand, distance to pin, lie and slope, then ball speed, launch, spin, start line, carry, total, apex and what's left after each shot, all in one block | `data.html` |
| **Single tiles** | Any one of those items on its own, so you can place each one anywhere | `tile.html?show=…` |
| **Animations** | Hole intros, score celebrations (hole in one, albatross, eagle, birdie, par, bogey, double, triple+, snowman), drive celebrations (Good / Great / Amazing) and round summary, with sound | `fx.html` |

It reads live from the console on the sim PC (`ws://127.0.0.1:8780/floor`, read-only), which passes on what PurePlay's Accessory API sends. It cannot play shots or change anything in the game.

**One connection for everything.** However many tiles you add, they share one connection to the console, and the console holds the only connection to PurePlay, shared with SteinDash and the voice caddie. So the console has to be running, and the floor needs no approval of its own: you can remove **"Stein Floor"** from PurePlay's Settings > Accessories. The first Stein source to load connects and passes events to the others. If that source is refreshed or removed, another takes over by itself.

The floor can be turned off in the console, which blanks every source until you turn it on again. To use the floor without the console, set `direct: '1'` in `stein-settings.js`: it then connects to PurePlay as its own app, "Stein Floor", which takes a second place in PurePlay's list.

## One-time setup

### 1. Get the files on the sim PC
Clone or download this repo onto the sim PC, for example `D:\stein-sim-floor-main` (the paths below assume that folder, with `fx.html` directly inside it).

### 2. Start the console
Start the console (`SteinDash.exe`) and approve it in PurePlay once, as its own guide explains. The floor has nothing to approve.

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
| `swingpath` | Swing, still: your overhead club art at impact with the club path line, the face line, where the face pointed (dashed), and the face-to-path gap shaded and labelled (3.1° R). `&target=`, `&exaggerate=`, `&clubart=0` as on `path` | 1000 × 660 |
| `swingmotion` | Swing, slow motion: the same view, the head easing down the path into impact; loops `&loops=3` times (`0` = forever) at `&slowmo=2.6` seconds a swing, then holds on impact. Draws the ball flight after impact (shape only, finish in yds in the caption); `&flight=0` hides it, `&flight=1` adds it to `swingpath` | 1000 × 660 |
| `swingattack` | Swing, side view from the toe end: the head comes down (or up) the attack-angle arc into the ball, face laid back by dynamic loft, shaft leaning forward by how much loft was taken off, ball leaving at launch angle; driver teed. Same `&loops=` / `&slowmo=`, `&still=1` for no animation. Marks the estimated low point (and a divot for irons): `&units=cm` for centimetres, `&height=` your height in inches (or cm) to tune it, `&divot=0` hides the divot. Drawn heads until the side-view photos arrive | 1000 × 660 |
| `lowpoint` | Low point estimate as a number tile: "~5.1 in ahead" / "~5.2 in behind" the ball, from the attack angle and typical swing radius and plane for the club. `&units=cm`, `&height=` | 600 × 300 |
| `spreadside` | Ball flights to scale from the side: each shot's arc (launch angle, peak, descent angle, carry, then roll to total), the latest bright with its launch, peak and descent marked, average carry ticked on the ground. Zooms to fit; height stretched up to ×3 when flat (the caption says so). Club in hand, last `&keep=20`, starting fresh when you switch clubs (`&reset=0` keeps them); `&clubs=all` every club this session in its own colour | 1000 × 660 |
| `spreadtop` | Ball flights to scale from above: start line plus the curve from spin, landing dot, roll on along the heading, a ring round the group; yardage lines across and left/right lines out from the target line. `&target=`, `&clubs=all`, `&keep=` | 1000 × 1000 |
| `spread` | Both stacked, side on top | 800 × 1100 |
