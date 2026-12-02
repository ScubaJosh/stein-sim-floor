# Changelog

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
