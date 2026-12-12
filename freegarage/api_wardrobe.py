"""Server side of the Wardrobe page: trimmed, searchable lists so the page never downloads the whole catalogue."""
import re

import charlooks as _cl
import mmchar as _mm

from . import routes

PAGE = 50
_KITS = []


def _kits():
    if not _KITS:
        _KITS.extend((k['n'].lower() if k.get('n') else '', k) for k in _mm.catalogue())
    return _KITS


@routes.get(r'/api/saves/([^/]+)/wardrobe/presets')
def presets(app, m, body, query):
    """Character-look presets for one character, searched by name. Needs the save only to know which look source it is."""
    who = (query.get('who') or ['lucia'])[0]
    if who not in ('lucia', 'jason'):
        who = 'lucia'
    q = (query.get('q') or [''])[0].strip().lower()
    data = _cl.read(app.store.read(m.group(1)), lazy=True)
    rows = [p for p in data['presets'].get(who, []) if not q or q in (p.get('name') or '').lower() or q in (p.get('about') or '').lower()]
    slim = [{k: p.get(k) for k in ('id', 'name', 'about', 'model', 'src', 'kits', 'tested', 'confirmed')} | {'outfit': bool(p.get('outfit'))} for p in rows[:PAGE]]
    return {'total': len(rows), 'shown': len(slim), 'presets': slim}


@routes.get(r'/api/wardrobe/kits')
def kits(app, m, body, query):
    """Look kits (hair, tattoos, piercings, garments) the model-swap part can add, searched by name."""
    q = (query.get('q') or [''])[0].strip().lower()
    kind = (query.get('kind') or [''])[0]
    words = q.split()
    out, total = [], 0
    for low, k in _kits():
        if kind and k.get('k') != kind:
            continue
        if words and not all(w in low or w in k['id'] for w in words):
            continue
        total += 1
        if len(out) < PAGE:
            out.append(k)
    return {'total': total, 'shown': len(out), 'kits': out, 'kinds': sorted({k.get('k') for _, k in _kits() if k.get('k')})}
