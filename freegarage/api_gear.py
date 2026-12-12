"""Server side of the Gear page: a search over the item catalogue (the full list is over a megabyte, so the page asks for
at most a screenful at a time)."""
import items as _items

from . import routes

_CACHE = {}
PAGE = 60


def _catalog():
    if not _CACHE:
        c = _items.catalog()
        labels = c['labels']
        names, rows = {}, []
        for i in c['items']:
            lab = labels.get(i['id'])
            name = (lab[0] if lab else None) or i.get('t') or i.get('n') or i['id']
            rows.append((name.lower(), {'id': i['id'], 'name': name, 'cat': i['cat'], 'kind': i['k'], 'who': i['c'],
                                        'tags': i.get('tg') or [], 'guns': i.get('g') or []}))
            if i['cat'] == 'weapons':
                names[i['id']] = name
        rows.sort(key=lambda r: (r[1]['name'] == r[1]['id'], r[0]))   # items with a real name first
        _CACHE.update(rows=rows, guns=names, cats=sorted({r[1]['cat'] for r in rows}), tags=c['tags'])
    return _CACHE


@routes.get(r'/api/items/search')
def search(app, m, body, query):
    c = _catalog()
    q = (query.get('q') or [''])[0].strip().lower()
    cat = (query.get('cat') or [''])[0]
    who = (query.get('who') or [''])[0]            # 'L' (Lucia) or 'J' (Jason): the catalogue's own letters
    words = q.split()
    out, total = [], 0
    for low, row in c['rows']:
        if cat and row['cat'] != cat:
            continue
        if who and who not in row['who']:
            continue
        if words and not all(w in low or w in row['id'] for w in words):
            continue
        total += 1
        if len(out) < PAGE:
            out.append(dict(row, guns=[{'id': g, 'name': c['guns'].get(g, g)} for g in row['guns']]))
    return {'total': total, 'shown': len(out), 'items': out, 'categories': c['cats'], 'tags': c['tags']}
