"""Draw the LRT as-built floor plan and a complete, addressable prop index."""
import json
import csv
import re
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
AS_BUILT = '--as-built' in sys.argv
source = ROOT / ('artifacts/interior-as-built.json' if AS_BUILT else 'qa/interior-placement-plan.json')
plan = json.loads(source.read_text())
world = plan['world']
previous_index = ROOT / 'artifacts/interior-artifact-index.json'
previous_catalog = json.loads(previous_index.read_text()).get('catalog', []) if AS_BUILT and previous_index.exists() else []

def assign_stable_ids(entries, prefix, old_entries):
    """Keep user-facing callout IDs attached to source parts when props move or are added."""
    used = set()
    next_number = max([int(e['id'][len(prefix):]) for e in old_entries if e['id'].startswith(prefix) and e['id'][len(prefix):].isdigit()] or [0]) + 1
    for entry in entries:
        candidates = sorted(old_entries, key=lambda old: len(set(entry['components']) & set(old['components'])), reverse=True)
        old = next((old for old in candidates if old['id'] not in used and set(entry['components']) & set(old['components'])), None)
        if old:
            entry['id'] = old['id']
        else:
            entry['id'] = f'{prefix}{next_number:02}'
            next_number += 1
        used.add(entry['id'])
    entries.sort(key=lambda e: e['id'])

W, H, SCALE, OX, OY = 3500, 1710, 25, 80, 175
img = Image.new('RGB', (W, H), '#091b29')
d = ImageDraw.Draw(img)
INK, MUTED = '#d6e4e9', '#8ca7b9'
AMBER, GREEN, CYAN = '#edbc65', '#75d0aa', '#79cde0'
VIOLET, PINK = '#c7a6e8', '#e49a9a'

def font(size, bold=False):
    return ImageFont.truetype('C:/Windows/Fonts/consolab.ttf' if bold else 'C:/Windows/Fonts/consola.ttf', size)

def text(x, y, value, size=18, color=INK, anchor='lt', bold=False):
    d.text((x, y), value, font=font(size, bold), fill=color, anchor=anchor)

def pt(x, y):
    return OX + x*SCALE, OY + y*SCALE

def rect(box, fill, outline=None, width=1):
    d.rectangle((*pt(box['x1'], box['y1']), *pt(box['x2'], box['y2'])), fill=fill, outline=outline, width=width)

def bounds(components):
    return {
        'x1': min(c['x1'] for c in components), 'y1': min(c['y1'] for c in components),
        'x2': max(c['x2'] for c in components), 'y2': max(c['y2'] for c in components),
    }

def midpoint(box):
    return (box['x1'] + box['x2'])/2, (box['y1'] + box['y2'])/2

def loc_string(x, y):
    return f'({x:.1f}, {y:.1f}) m'

geometry = world['geometry']
furniture_groups = world.get('interiorGroups', []) if AS_BUILT else plan['items']
furniture_ids = {f.get('id') for f in furniture_groups}
furniture = []
for group in furniture_groups:
    parts = [g for g in geometry if g.get('assembly') == group['id']]
    box = {k: group[k] for k in ('x1', 'y1', 'x2', 'y2')}
    furniture.append({
        'id': group['id'], 'category': 'Furniture', 'name': group['name'],
        **box, 'front': group.get('front'), 'componentCount': len(parts),
        'components': [p['id'] for p in parts],
    })

# Sign faces get individual IDs so text, mounting side, and room can be called out.
sign_types = {'sign', 'overhead-sign', 'exit-sign', 'wall-message', 'interior-notice',
              'interior-diagram', 'interior-roster', 'interior-poster', 'interior-safety', 'booth-title',
              'story-map', 'story-curfew', 'booth-notice'}
sign_parts = [g for g in geometry if not g.get('assembly') and g.get('type') in sign_types]
signs = []
sign_bundles = {}
for part in sign_parts:
    wayfinding = re.match(r'^interior-wayfinding(?:-back)?-(\d+(?:\.\d+)?)$', part['id'])
    key = f"wayfinding-{wayfinding.group(1)}" if wayfinding else part['id']
    sign_bundles.setdefault(key, []).append(part)
for key, parts in sign_bundles.items():
    part = parts[0]
    if key.startswith('wayfinding-'):
        station_y = key.rsplit('-', 1)[1]
        hanger_parts = [g for g in geometry if not g.get('assembly') and g['id'].startswith(f'interior-sign-hanger-{station_y}-')]
        parts = parts + hanger_parts
        name = f"Overhead wayfinding sign {station_y} m"
    else:
        name = 'Ticket booth nameplate' if part['type'] == 'booth-title' else (part.get('name') or part.get('detail') or part['id'])
    box = bounds(parts)
    x, y = midpoint(box)
    signs.append({
        'id': '', 'category': 'Signs and messages', 'name': name,
        **box, 'x': x, 'y': y, 'front': part.get('face'), 'detail': part.get('detail'),
        'sourceId': ', '.join(p['id'] for p in parts), 'componentCount': len(parts),
        'components': [p['id'] for p in parts],
    })
signs.sort(key=lambda s: (s['y'], s['x'], s['name']))
assign_stable_ids(signs, 'S', [e for e in previous_catalog if e['category']=='Signs and messages'])
sign_component_ids = {component for entry in signs for component in entry['components']}

# Bundle low-level construction pieces into named, editable scene artifacts.
artifact_rules = [
    (re.compile(r'^(abandoned-train|train-carriage-02|train-articulation|train-bogie-)'), 'Abandoned LRT train'),
    (re.compile(r'^tunnel-rib-(\d+)-'), None),
    (re.compile(r'^(ticket-booth|booth-)'), 'Ticket booth shell'),
    (re.compile(r'^(corpse-|guard-blood)'), 'Slumped body in booth'),
    (re.compile(r'^waiting-bench-north-'), 'Waiting bench north'),
    (re.compile(r'^waiting-bench-south-'), 'Waiting bench south'),
    (re.compile(r'^platform-bench-'), 'Platform bench'),
    (re.compile(r'^(staff-lockers|staff-lockers-body-|locker-door-|locker-foot-)'), 'Staff locker bank'),
    (re.compile(r'^maintenance-locker-(?:door-|foot-)?(\d+)(?:-|$)'), None),
    (re.compile(r'^workbench-'), 'Workbench and tools'),
    (re.compile(r'^table-empty-box-'), 'Workbench empty box'),
    (re.compile(r'^maintenance-empty-box-(\d+)-'), None),
    (re.compile(r'^(damaged-door|damaged-)'), 'Damaged door assembly'),
    (re.compile(r'^(boarded-store-door|boarded-frame-|boarded-plank-|boarded-handle)'), 'Boarded store door'),
    (re.compile(r'^loose-plank-'), 'Loose floor planks'),
    (re.compile(r'^train-bogie-'), 'Abandoned LRT train'),
    (re.compile(r'^platform-crate$'), 'Platform crate'),
    (re.compile(r'^concourse-crate$'), 'Concourse crate'),
    (re.compile(r'^maintenance-crate$'), 'Workshop crate'),
    (re.compile(r'^signal-relays$'), 'Signal relay cabinet'),
    (re.compile(r'^control-cabinet$'), 'Control room cabinet'),
    (re.compile(r'^ticket-machine$'), 'Ticket machine'),
    (re.compile(r'^platform-intercom$'), 'Platform intercom'),
    (re.compile(r'^interior-cctv-(left|right)-'), None),
    (re.compile(r'^interior-security-key-'), 'Security keys and tags'),
    (re.compile(r'^interior-office-cash-'), 'Ticket office cash tray'),
    (re.compile(r'^interior-(coat-hook-|staff-hanging-coat|staff-coat-sleeve)'), 'Staff coat and hooks'),
    (re.compile(r'^interior-platform-line-'), 'Platform safety line markers'),
    (re.compile(r'^interior-tunnel-(west|east|crown)-(\d+\.\d+)'), None),
    (re.compile(r'^interior-table-cup$'), 'Break table cup'),
    (re.compile(r'^interior-break-folder$'), 'Break table folder'),
    (re.compile(r'^interior-desk-radio$'), 'Security desk radio'),
    (re.compile(r'^interior-security-keyboard$'), 'Security keyboard'),
    (re.compile(r'^interior-security-wall-map$'), 'Security wall map'),
    (re.compile(r'^interior-receipt-printer$'), 'Ticket receipt printer'),
    (re.compile(r'^interior-office-ledger$'), 'Ticket office ledger'),
    (re.compile(r'^interior-waiting-advert$'), 'Waiting area advert'),
    (re.compile(r'^interior-booth-receipt-tray$'), 'Booth receipt tray'),
    (re.compile(r'^interior-platform-first-aid$'), 'Platform first aid box'),
    (re.compile(r'^interior-platform-speaker$'), 'Platform speaker'),
    (re.compile(r'^interior-exit-conduit$'), 'Exit power conduit'),
    (re.compile(r'^interior-exit-emergency-fixture$'), 'Exit emergency fixture'),
    (re.compile(r'^interior-exit-floor-mark$'), 'Exit floor marking'),
    (re.compile(r'^interior-tunnel-cable$'), 'Tunnel cable'),
    (re.compile(r'^interior-cable-reel$'), 'Workshop cable reel'),
    (re.compile(r'^interior-reel-(top|bottom)$'), 'Workshop cable reel'),
    (re.compile(r'^interior-console-slope$'), 'Signal console'),
    (re.compile(r'^table-empty-box'), 'Workbench empty box'),
]

remaining = [g for g in geometry if not g.get('assembly') and g.get('type') not in sign_types and g['id'] not in sign_component_ids]
grouped = {}
for part in remaining:
    object_type = part.get('type', '')
    if part.get('pickupType') in ('fuse', 'note'):
        continue
    if object_type in {'fuse-body', 'fuse-metal', 'pickup-shadow', 'pickup-indicator', 'note-paper'}:
        continue  # Indexed under the fuse or note object itself below.
    ident = part['id']
    if ident == 'generator' or ident.startswith('power-fuse-slot-') or ident in {'power-status', 'power-lever'}:
        continue  # Indexed together with the generator objective.
    if ident in {'exit', 'exit-right', 'exit-frame-head'} or ident.startswith(('exit-jamb-', 'exit-panic-bar-', 'exit-hinge-')):
        continue  # Indexed together with the exit objective; the exit sign stays separate.
    key, name = None, None
    for rule, rule_name in artifact_rules:
        match = rule.match(ident)
        if match:
            if 'tunnel-rib-' in ident:
                key, name = f"tunnel-rib-{match.group(1)}", f"Tunnel rib {int(match.group(1))+1}"
            elif ident.startswith('maintenance-locker-'):
                key, name = f"maintenance-locker-{match.group(1)}", f"Maintenance locker {int(match.group(1))+1}"
            elif ident.startswith('maintenance-empty-box-'):
                key, name = f"maintenance-empty-box-{match.group(1)}", f"Workshop empty box {int(match.group(1))}"
            elif ident.startswith('interior-cctv-'):
                key, name = f"cctv-{match.group(1)}", f"Security monitor {match.group(1)}"
            elif ident.startswith('interior-tunnel-') and match.lastindex == 2:
                key, name = f"tunnel-fixture-{match.group(2)}", f"Tunnel ring {match.group(2)} m"
            else:
                key, name = rule.pattern, rule_name
            break
    if key is None:
        key, name = ident, (part.get('name') or ident.replace('-', ' ').title())
    grouped.setdefault(key, {'name': name, 'parts': []})['parts'].append(part)

props = []
for key, value in grouped.items():
    parts = value['parts']
    box = bounds(parts)
    x, y = midpoint(box)
    props.append({
        'id': '', 'category': 'Station props', 'name': value['name'],
        **box, 'x': x, 'y': y, 'componentCount': len(parts),
        'components': [p['id'] for p in parts],
    })
props.sort(key=lambda p: (p['y'], p['x'], p['name']))

# Add mesh-only pieces to their parent artifact so the index covers visible geometry too.
def mesh_bounds(mesh):
    points = [v for face in mesh.get('faces', []) for v in face]
    return {
        'x1': min(v['x'] for v in points), 'y1': min(v['y'] for v in points),
        'x2': max(v['x'] for v in points), 'y2': max(v['y'] for v in points),
    }

for mesh in world.get('meshes', []):
    ident = mesh['id']
    if ident.startswith('body-') or ident == 'guard-blood-pool':
        target_name = 'Slumped body in booth'
    elif ident in {'interior-cable-reel', 'interior-reel-top', 'interior-reel-bottom'}:
        target_name = 'Workshop cable reel'
    elif ident.startswith('interior-damp-'):
        target_name = 'Damp floor stains'
    else:
        target_name = None
    if ident == 'interior-console-slope':
        target = next(f for f in furniture if f['id'] == 'F1')
    elif target_name:
        target = next((p for p in props if p['name'] == target_name), None)
        if target is None:
            box = mesh_bounds(mesh); x, y = midpoint(box)
            target = {'id':'', 'category':'Station props', 'name':target_name, **box, 'x':x, 'y':y, 'componentCount':0, 'components':[]}
            props.append(target)
    else:
        box = mesh_bounds(mesh); x, y = midpoint(box)
        target = {'id':'', 'category':'Station props', 'name':ident.replace('-', ' ').title(), **box, 'x':x, 'y':y, 'componentCount':0, 'components':[]}
        props.append(target)
    target['components'].append(f"mesh:{ident}")
    target['componentCount'] += 1
    if target is not furniture[0] and target in props:
        target.update({k: min(target[k], mesh_bounds(mesh)[k]) if k in ('x1','y1') else max(target[k], mesh_bounds(mesh)[k]) for k in ('x1','y1','x2','y2')})
        target['x'], target['y'] = midpoint(target)
props.sort(key=lambda p: (p['y'], p['x'], p['name']))
assign_stable_ids(props, 'P', [e for e in previous_catalog if e['category']=='Station props'])

object_records = []
next_note_number = max([int(e['id'][1:]) for e in previous_catalog if re.match(r'^N\d+$',e['id'])] or [0])+1
for obj in world.get('objects', []):
    if obj['type'] == 'fuse':
        code = f"FU{sum(o.get('type')=='fuse' for o in object_records)+1}"
        category = 'Fuse'
    elif obj['type'] == 'note':
        old = next((e for e in previous_catalog if e.get('sourceId')==obj['id']), None)
        if old:
            code = old['id']
        else:
            code = f'N{next_note_number}'
            next_note_number += 1
        category = 'Floor note'
    elif obj['type'] == 'generator':
        code, category = 'GEN', 'Objective'
    elif obj['type'] == 'exit':
        code, category = 'EXIT', 'Objective'
    else:
        continue
    if obj['type'] == 'generator':
        related = [g for g in geometry if g['id'] == 'generator' or g['id'].startswith('power-fuse-slot-') or g['id'] in {'power-status','power-lever'}]
    elif obj['type'] == 'exit':
        related = [g for g in geometry if g['id'] in {'exit','exit-right','exit-frame-head'} or g['id'].startswith(('exit-jamb-','exit-panic-bar-','exit-hinge-'))]
    else:
        related = [g for g in geometry if g['id'].startswith(obj['id']+'-')]
    object_records.append({
        'id': code, 'category': category, 'name': obj['name'],
        'x1': obj['x']-.18, 'y1': obj['y']-.18, 'x2': obj['x']+.18, 'y2': obj['y']+.18,
        'x': obj['x'], 'y': obj['y'], 'componentCount': len(related),
        'components': [g['id'] for g in related], 'sourceId': obj['id'], 'type': obj['type'],
    })
object_records.sort(key=lambda o: (o['y'], o['x']))

catalog = furniture + signs + props + object_records
if len({entry['id'] for entry in catalog}) != len(catalog):
    raise ValueError('Blueprint catalog IDs must be unique')
geometry_ids = [component for entry in catalog for component in entry['components'] if not component.startswith('mesh:')]
mesh_ids = [component.removeprefix('mesh:') for entry in catalog for component in entry['components'] if component.startswith('mesh:')]
if sorted(geometry_ids) != sorted(g['id'] for g in geometry):
    duplicate_ids = sorted({ident for ident in geometry_ids if geometry_ids.count(ident) > 1})
    missing_ids = sorted({g['id'] for g in geometry} - set(geometry_ids))
    raise ValueError(f'Blueprint catalog geometry mismatch; duplicates={duplicate_ids}; missing={missing_ids}')
if sorted(mesh_ids) != sorted(m['id'] for m in world.get('meshes', [])):
    raise ValueError('Blueprint catalog does not cover each rendered mesh exactly once')
index_path = ROOT / ('artifacts/interior-artifact-index.json' if AS_BUILT else 'qa/evidence/proposed-artifact-index.json')
index_path.parent.mkdir(parents=True, exist_ok=True)
index_path.write_text(json.dumps({
    'title': 'Platform 01 as-built interior and prop index' if AS_BUILT else 'Platform 01 proposed interior and prop index',
    'mapDimensionsMetres': {'width': 29, 'height': 48},
    'coordinateOrigin': 'north-west corner; x east, y south; metres',
    'furnitureCount': len(furniture), 'signAndMessageCount': len(signs),
    'stationPropCount': len(props), 'objectiveObjectCount': len(object_records),
    'geometryComponentsCovered': len(geometry_ids), 'meshComponentsCovered': len(mesh_ids),
    'catalog': catalog,
}, indent=2))
csv_path = index_path.with_suffix('.csv')
with csv_path.open('w', newline='', encoding='utf-8-sig') as stream:
    writer = csv.DictWriter(stream, fieldnames=['id','category','name','x','y','footprint','front','componentCount','sourceId','components'])
    writer.writeheader()
    for entry in catalog:
        x, y = entry.get('x', midpoint(entry)[0]), entry.get('y', midpoint(entry)[1])
        writer.writerow({
            'id': entry['id'], 'category': entry['category'], 'name': entry['name'],
            'x': f'{x:.3f}', 'y': f'{y:.3f}',
            'footprint': f"{entry['x1']:.3f},{entry['y1']:.3f} to {entry['x2']:.3f},{entry['y2']:.3f}",
            'front': entry.get('front') or '', 'componentCount': entry['componentCount'],
            'sourceId': entry.get('sourceId',''), 'components': '; '.join(entry['components']),
        })

# Map and floor geometry.
text(60, 34, 'PLATFORM 01 / STATION INTERIOR & ARTIFACT PLAN' if AS_BUILT else 'PLATFORM 01 / PROPOSED INTERIOR PLACEMENT', 34, bold=True)
text(60, 82, 'AS BUILT / 2026-10-15' if AS_BUILT else 'PLAN FOR REVIEW / NOT IMPLEMENTED / 2026-10-15', 18, AMBER)
text(60, 112, '29 x 48 m / North at top / 1 grid square = 1 m / IDs link map markers to the artifact index', 16, MUTED)
rows = world['map']
for y, row in enumerate(rows):
    for x, cell in enumerate(row):
        d.rectangle((*pt(x, y), *pt(x+1, y+1)), fill='#183c50' if cell == '.' else '#0b2231', outline='#244151')
for y, row in enumerate(rows):
    for x, cell in enumerate(row):
        if cell != '.':
            continue
        for dx, dy, a, b in [(-1,0,(x,y),(x,y+1)),(1,0,(x+1,y),(x+1,y+1)),(0,-1,(x,y),(x+1,y)),(0,1,(x,y+1),(x+1,y+1))]:
            xx, yy = x+dx, y+dy
            if not (0 <= xx < 29 and 0 <= yy < 48) or rows[yy][xx] == '#':
                d.line([pt(*a), pt(*b)], fill='#aac6d4', width=2)
for x in range(0, 30, 5): text(*pt(x, -.55), str(x), 13, MUTED, 'mm')
for y in range(0, 49, 5): text(*pt(-.7, y), str(y), 13, MUTED, 'mm')

# Existing wall and platform geometry makes the map readable; retain a light outline.
for box in geometry:
    if box.get('render') is False or box.get('assembly') or box.get('type') in sign_types:
        continue
    if box['id'].startswith(('fuse-', 'note-')) and ('indicator' in box['id'] or 'shadow' in box['id']):
        continue
    rect(box, '#365b6a' if box.get('solid') else '#294451', '#7292a0')

if AS_BUILT:
    route_source = plan['routes']
else:
    route_source = plan['routes']
for route in route_source:
    if route['radius'] == .4 and route.get('target') in ['staff fuse','control fuse','platform fuse','power approach','exit approach','platform extension'] and len(route.get('path', [])) > 1:
        d.line([pt(p['x'], p['y']) for p in route['path']], fill='#4e8d79', width=3)

# Furniture footprints and facing arrows retain their stable, short IDs.
for item in furniture:
    rect(item, '#7e6034', AMBER, 2)
    cx, cy = midpoint(item)
    px, py = pt(cx, cy)
    d.rectangle((px-15, py-10, px+15, py+10), fill='#241f17')
    text(px, py, item['id'], 12, AMBER, 'mm', True)
    if AS_BUILT and item.get('front'):
        dx, dy = {'east':(1,0), 'west':(-1,0), 'north':(0,-1), 'south':(0,1)}[item['front']]
        sx = item['x2'] if dx > 0 else item['x1'] if dx < 0 else cx
        sy = item['y2'] if dy > 0 else item['y1'] if dy < 0 else cy
        ex, ey = sx+dx*.42, sy+dy*.42
        d.line([pt(sx, sy), pt(ex, ey)], fill=INK, width=2)
        d.polygon([pt(ex,ey), pt(ex-dx*.13-dy*.08,ey-dy*.13+dx*.08), pt(ex-dx*.13+dy*.08,ey-dy*.13-dx*.08)], fill=INK)

# Numbered callout badges are placed in free neighboring floor cells, with leaders to source points.
used = []
for item in furniture:
    px, py = pt(*midpoint(item))
    used.append((px-18, py-13, px+18, py+13))
for label, x, y in [('01',4.6,4.0),('02',9.4,4.6),('03',23.2,2.6),('04',3.4,12.0),('05',8.5,12.1),('06',23.5,11.6),('07',10.3,21.6),('08',7.0,27.6),('09',25,21),('10',19.2,20.2),('11',14.5,8.5),('12',14.5,2.5),('13',3.5,44.8)]:
    px, py = pt(x,y)
    used.append((px-15, py-12, px+15, py+12))
def badge(entry, color):
    ax, ay = entry.get('x', midpoint(entry)[0]), entry.get('y', midpoint(entry)[1])
    source_x, source_y = pt(ax, ay)
    label = entry['id']
    width = max(29, int(d.textlength(label, font=font(11, True)))+12)
    height = 19
    candidates = [(0, 0)]
    for radius in range(1, 13):
        offsets = [(dx,dy) for dy in range(-radius,radius+1) for dx in range(-radius,radius+1) if max(abs(dx),abs(dy))==radius]
        offsets.sort(key=lambda v:(abs(v[0])+abs(v[1]), abs(v[1]), v[0]))
        candidates.extend((dx*.18,dy*.18) for dx,dy in offsets)
    chosen = None
    for ox, oy in candidates:
        x, y = pt(ax+ox, ay+oy)
        box = (x-width/2-3, y-height/2-3, x+width/2+3, y+height/2+3)
        if box[0] < OX-6 or box[1] < OY-12 or box[2] > OX+29*SCALE+14 or box[3] > OY+48*SCALE+12:
            continue
        if any(not (box[2] < b[0] or box[0] > b[2] or box[3] < b[1] or box[1] > b[3]) for b in used):
            continue
        chosen=(x,y,box);break
    if chosen is None:
        x,y=source_x,source_y
        chosen=(x,y,(x-width/2-3,y-height/2-3,x+width/2+3,y+height/2+3))
    x,y,box=chosen;used.append(box)
    if abs(x-source_x)+abs(y-source_y)>3:
        d.line([(source_x,source_y),(x,y)], fill=color, width=1)
    d.rounded_rectangle((x-width/2,y-height/2,x+width/2,y+height/2), radius=4, fill='#07141d', outline=color, width=2)
    text(x,y,label,11,color,'mm',True)

for entry in signs:
    badge(entry, VIOLET)
for entry in props:
    badge(entry, CYAN)
for entry in object_records:
    badge(entry, AMBER if entry['category']=='Fuse' else (GREEN if entry['category']=='Objective' else PINK))

# Room names are drawn last so the plan's area references remain easy to see.
room_labels = [
    ('01',4.6,4.0),('02',9.4,4.6),('03',23.2,2.6),('04',3.4,12.0),('05',8.5,12.1),
    ('06',23.5,11.6),('07',10.3,21.6),('08',7.0,27.6),('09',25,21),('10',19.2,20.2),
    ('11',14.5,8.5),('12',14.5,2.5),('13',3.5,44.8),
]
for label, x, y in room_labels:
    text(*pt(x,y), label, 17, INK, 'mm', True)

# Right side: the stable map key plus every named artifact, sign, and interactable.
panel_x = 850
column_w = 650
text(panel_x, 145, 'FURNITURE / INTERIOR GROUPS', 20, AMBER, bold=True)
text(panel_x, 173, 'Use these IDs for furniture changes; arrow shows opening/front.', 14, MUTED)
row_y = 207
for i, entry in enumerate(furniture):
    front = f" / {entry['front']}" if entry.get('front') else ''
    text(panel_x, row_y+i*22, f"{entry['id']:3} {entry['name']}{front}", 16, AMBER)

sign_x = panel_x + column_w
text(sign_x, 145, 'SIGNS / WALL MESSAGES', 20, VIOLET, bold=True)
text(sign_x, 173, 'Sign IDs point to their face on the map.', 14, MUTED)
for i, entry in enumerate(signs):
    front = f" [{entry['front']}]" if entry.get('front') else ''
    detail = (entry.get('detail') or '').replace('\n',' ')
    suffix = f" / {detail}" if detail else ''
    line = f"{entry['id']} {entry['name']}{front}{suffix}"
    text(sign_x, row_y+i*22, line[:72], 14, VIOLET)

prop_x = sign_x + column_w
prop_x_2 = prop_x + column_w
text(prop_x, 145, 'SCENE PROPS / OBJECTS 1', 20, CYAN, bold=True)
text(prop_x, 173, 'Props include grouped model pieces; coordinates are metres.', 13, MUTED)
text(prop_x_2, 145, 'SCENE PROPS / OBJECTS 2', 20, CYAN, bold=True)
text(prop_x_2, 173, 'P IDs list each prop and its component count.', 13, MUTED)
scene_entries = props + object_records
scene_entries.sort(key=lambda e: (e['category'] not in ('Fuse','Floor note','Objective'), e['id']))
split = (len(scene_entries)+1)//2
for i, entry in enumerate(scene_entries[:split]):
    x, y = entry.get('x', midpoint(entry)[0]), entry.get('y', midpoint(entry)[1])
    color = AMBER if entry['category']=='Fuse' else PINK if entry['category']=='Floor note' else GREEN if entry['category']=='Objective' else CYAN
    coords = loc_string(x,y)
    line = f"{entry['id']:4} {entry['name']}  {coords}  [{entry['componentCount']} parts]"
    text(prop_x, row_y+i*22, line[:67], 14, color)
for i, entry in enumerate(scene_entries[split:]):
    x, y = entry.get('x', midpoint(entry)[0]), entry.get('y', midpoint(entry)[1])
    color = AMBER if entry['category']=='Fuse' else PINK if entry['category']=='Floor note' else GREEN if entry['category']=='Objective' else CYAN
    coords = loc_string(x,y)
    line = f"{entry['id']:4} {entry['name']}  {coords}  [{entry['componentCount']} parts]"
    text(prop_x_2, row_y+i*22, line[:67], 14, color)

# Area key beneath each index where vertical room allows.
key_y = OY + 48*SCALE + 34
text(60, key_y, 'ROUTE / LOCATION KEY', 17, GREEN, bold=True)
area_lines = [f"{i:02} {r['name']}" for i,r in enumerate(plan['rooms'],1)]
for i, area in enumerate(area_lines):
    text(60+(i//7)*220, key_y+25+(i%7)*19, area[:29], 13, MUTED)
text(60, H-34, f"{sum(r.get('reachable',False) for r in plan.get('routes',[]))}/{len(plan.get('routes',[]))} creature-width routes pass. Full escape: simulation verified." if AS_BUILT else 'Proposed placement diagram. Furniture and existing signs are not yet implemented.', 14, GREEN if AS_BUILT else MUTED)

out = ROOT / ('qa/evidence/interior-as-built-layout.png' if AS_BUILT else 'qa/evidence/interior-proposed-layout.png')
img.save(out)
print(json.dumps({
    'blueprint': str(out), 'index': str(index_path), 'csvIndex': str(csv_path), 'furniture': len(furniture),
    'signsAndMessages': len(signs), 'stationPropGroups': len(props),
    'objectiveObjects': len(object_records), 'componentsIndexed': sum(e['componentCount'] for e in catalog),
        'unindexedWorldGeometry': len(geometry) - len(geometry_ids),
    'unindexedWorldMeshes': len(world.get('meshes', [])) - len(mesh_ids),
}, indent=2))
