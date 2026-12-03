#!/usr/bin/env python3
"""Build the importable OBS scene collection for the floor (obs/Stein-Floor-Scenes.json).

    python3 tools/make-obs-scenes.py [install folder]      # default D:/stein-sim-floor-main

Scenes:
  Stein - In Round      every in-round panel placed for Joshua's bay (canvas 1920 x 1080, nothing rotated:
                        the top of the canvas points at the Eye Mini, so tiles read upright from the stance)
  Stein - Calibration   grid.html filling the canvas, to photograph and fine-tune positions

Who reads what: the animations (screen side) and the strip behind the border are for everyone, so they
are turned 270 (their top faces the screen). Everything between them is for the golfer at address and
is not rotated: the top of the canvas points at the Eye Mini, which is what the golfer faces.

Boxes are (x, y, w, h) on the OBS canvas. Each browser source renders at about twice its box for
sharp text and is scaled into the box ("scale to inner bounds"), so you can resize it freely in OBS.
"""
import json, sys, uuid, os

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'D:/stein-sim-floor-main').replace('\\', '/').rstrip('/')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'obs', 'Stein-Floor-Scenes.json')

def url(page, q=''):
    return 'http://absolute/' + BASE + '/' + page + (('?' + q) if q else '')

# name, page, query, box (x, y, w, h), render scale, rotation (optional, degrees clockwise like OBS)
# A rotated item: (x, y) is where its own top-left corner lands, and (w, h) is its size before turning.
# Animations stay 1920 x 1080 and are turned 270 so their top faces the screen: they fill the strip
# x 0-608 along the screen side (x 0 is the screen edge on the calibration grid). &logo=1 shows the Stein logo between animations.
IN_ROUND = [
    # Joshua's layout, set on the floor over the calibration grid (2026-12-03). Squares are column-row in hundreds.
    # screen side, for everyone (turned 270): fills x 0-500 along the whole strip. The page is widened to
    # 2330 x 1080 (still landscape) so it runs the full length instead of stopping short like 1920 x 1080 would.
    ('Animations',         'fx.html',                'logo=1',      (0, 1080, 1080, 500),  2330 / 1080, 270),
    # golfer's side, facing the Eye Mini
    ('Shot Shape',         'tiles/shape.html',       'target=left', (0, 320, 810, 360),    2.2),        # straight line sits on the aim line (y 500)
    ('Hole',               'tiles/hole.html',        '',            (399, 839, 595, 255),  2.2, 270),   # x 399-654, y 244-839
    ('To Pin',             'tiles/pin.html',         '',            (528, 839, 383, 126),  2.4, 270),   # x 528-654, y 456-839, under Hole
    ('Wind',               'tiles/wind.html',        'target=up',   (499, 1001, 201, 202), 2.5, 270),   # 5-8 to 5-9 / 6-8; turned, so target=up
    ('Lie',                'tiles/lie.html',         '',            (705, 120, 380, 110),  2.4),        # text along the bottom of 7-1 into 8-1
    ('Club',               'tiles/club.html',        '',            (705, 180, 215, 120),  2.8),        # under Lie, centred on row 2, 7 to 9
    ('Ready',              'tiles/ready.html',       '',            (700, 300, 350, 300),  2),          # 7-3 to halfway through 10-5
    ('Distance',           'tiles/distance.html',    '',            (1100, 300, 650, 300), 1.8),        # 11-3 to the middle of 17-5
    ('Gauge - Ball Speed', 'tiles/gauge.html',       '',            (1435, 300, 200, 200), 3),          # gauges stacked: bottom of 14-2
    ('Gauge - Smash',      'tiles/gauge-smash.html', '',            (1435, 500, 200, 200), 3),
    ('Gauge - Club Speed', 'tiles/gauge-club.html',  '',            (1435, 700, 200, 200), 3),          # ... to the top of 16-9
    # behind the border, for everyone (turned 270)
    ('Next Player',        'tiles/next.html',        '',            (1700, 650, 550, 220), 2, 270),     # 17-1 to the right edge, halfway down 18-6
    ('Leaderboard',        'tiles/leaderboard.html', '',            (1705, 1065, 400, 210), 2, 270, False),   # off for now (hidden in OBS)
]
# Bay guides (from the same grid): Eye Mini and kit along row 0 from 5-0 to 14-0; the launch square on the
# mat is x 700-1000, y 400-500 (7-5 to 9-4); the aim line is the line between rows 4 and 5 (y 500).
CALIBRATION = [('Calibration Grid', 'grid.html', '', (0, 0, 1920, 1080), 1)]

COMMON = {'prev_ver': 553648131, 'mixers': 255, 'sync': 0, 'flags': 0, 'volume': 1.0, 'balance': 0.5,
          'enabled': True, 'muted': False, 'push-to-mute': False, 'push-to-mute-delay': 0,
          'push-to-talk': False, 'push-to-talk-delay': 0, 'hotkeys': {}, 'deinterlace_mode': 0,
          'deinterlace_field_order': 0, 'monitoring_type': 0, 'private_settings': {}}

sources = []

def browser(name, page, q, box, k):
    w, h = box[2], box[3]
    s = dict(COMMON, name=name, uuid=str(uuid.uuid4()), id='browser_source', versioned_id='browser_source',
             settings={'is_local_file': False, 'url': url(page, q), 'width': int(round(w * k)), 'height': int(round(h * k)),
                       'css': '', 'reroute_audio': False, 'shutdown': False, 'restart_when_active': False,
                       'fps_custom': False})
    sources.append(s); return s

def image(name, path):
    s = dict(COMMON, name=name, uuid=str(uuid.uuid4()), id='image_source', versioned_id='image_source',
             settings={'file': BASE + '/' + path, 'unload': False, 'linear_alpha': False})
    sources.append(s); return s

def item(src, box, n, rot=0, visible=True):
    x, y, w, h = box
    return {'name': src['name'], 'source_uuid': src['uuid'], 'visible': visible, 'locked': False, 'rot': float(rot),
            'pos': {'x': float(x), 'y': float(y)}, 'scale': {'x': 1.0, 'y': 1.0}, 'align': 5,
            'bounds_type': 2, 'bounds_align': 0, 'bounds_crop': False, 'bounds': {'x': float(w), 'y': float(h)},
            'crop_left': 0, 'crop_top': 0, 'crop_right': 0, 'crop_bottom': 0, 'id': n, 'group_item_backup': False,
            'scale_filter': 'disable', 'blend_method': 'default', 'blend_type': 'normal',
            'show_transition': {'duration': 0}, 'hide_transition': {'duration': 0}, 'private_settings': {}}

def scene(name, rows):
    items = []
    for n, row in enumerate(rows, 1):
        nm, page, q, box, k = row[:5]; rot = row[5] if len(row) > 5 else 0; vis = row[6] if len(row) > 6 else True
        src = image(nm, 'assets/stein-logo-cream.png') if page is None else browser(nm, page, q, box, k)
        items.append(item(src, box, n, rot, vis))
    s = dict(COMMON, name=name, uuid=str(uuid.uuid4()), id='scene', versioned_id='scene',
             settings={'id_counter': len(items), 'custom_size': False, 'items': items})
    sources.append(s); return s

scene('Stein - In Round', IN_ROUND)
scene('Stein - Calibration', CALIBRATION)

collection = {
    'name': 'Stein Floor', 'current_scene': 'Stein - In Round', 'current_program_scene': 'Stein - In Round',
    'scene_order': [{'name': 'Stein - In Round'}, {'name': 'Stein - Calibration'}],
    'sources': sources, 'groups': [], 'quick_transitions': [], 'transitions': [], 'saved_projectors': [],
    'current_transition': 'Fade', 'transition_duration': 300, 'preview_locked': False,
    'scaling_enabled': False, 'scaling_level': 0, 'scaling_off_x': 0.0, 'scaling_off_y': 0.0, 'modules': {}}

# layout.html: the same boxes as a page you can open in Chrome (sample data) to see the layout before importing
def preview_html():
    parts = []
    for row in IN_ROUND:
        nm, page, q, box, k = row[:5]; rot = row[5] if len(row) > 5 else 0
        if len(row) > 6 and not row[6]: continue
        x, y, w, h = box
        turn = 'transform-origin:0 0;transform:rotate(%ddeg);' % rot if rot else ''
        if page is None:
            parts.append('<img src="assets/stein-logo-cream.png" style="left:%gpx;top:%gpx;width:%gpx;height:%gpx;object-fit:contain;%s">' % (x, y, w, h, turn)); continue
        sw, sh = int(round(w * k)), int(round(h * k))
        src = page + '?sample=1&status=0&sound=0' + ('&' + q if q else '')
        parts.append('<div class="box" style="left:%gpx;top:%gpx;width:%gpx;height:%gpx;%s"><iframe src="%s" style="width:%dpx;height:%dpx;transform:scale(%.4f)"></iframe><span>%s</span></div>' % (x, y, w, h, turn, src, sw, sh, min(w / sw, h / sh), nm))
    return '''<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Stein Floor - In Round layout</title>
<style>html,body{margin:0;background:#111;overflow:hidden}#c{position:relative;width:1920px;height:1080px;background:#000;transform-origin:0 0}
#c>*{position:absolute}.box iframe{border:0;transform-origin:0 0;background:transparent}.box span{position:absolute;left:4px;top:2px;font:12px system-ui;color:#3FE07A;opacity:.7}
.guide{border:2px dashed rgba(63,224,122,.35);border-radius:6px;font:16px system-ui;color:rgba(63,224,122,.6);padding:4px}</style></head><body>
<!-- Generated by tools/make-obs-scenes.py: the In Round boxes with sample data. The dashed green shapes are the bay
     as estimated from a photo (mat, ball, Eye Mini, border); they are guides only and never appear in OBS. -->
<div id="c">
<div class="guide" style="left:500px;top:0;width:1000px;height:96px">Eye Mini and kit (row 0)</div>
<div class="guide" style="left:700px;top:400px;width:300px;height:100px">launch square</div>
<div class="guide" style="left:0;top:500px;width:1690px;height:0;border-width:2px 0 0 0">aim line</div>
<div class="guide" style="left:1690px;top:0;width:0;height:1076px;border-width:0 0 0 3px"></div>
<div class="guide" style="left:1580px;top:1040px;border:0">border</div>
<div class="guide" style="left:8px;top:1040px;border:0">screen side</div>
''' + '\n'.join(parts) + '''
</div><script>function fit(){var s=Math.min(innerWidth/1920,innerHeight/1080);document.getElementById('c').style.transform='scale('+s+')'}fit();addEventListener('resize',fit)</script></body></html>'''

with open(os.path.join(os.path.dirname(OUT), '..', 'layout.html'), 'w') as f: f.write(preview_html())

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, 'w') as f: json.dump(collection, f, indent=2)
print('wrote', os.path.normpath(OUT), '-', len(sources), 'sources, install folder', BASE)
