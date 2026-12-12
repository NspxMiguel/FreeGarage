"""Server side of the Progress page: the teleport spot list (the ground grid is not bundled, so the engine's own read is not used)."""
import teleportdata as _t

from . import routes


@routes.get(r'/api/teleport/spots')
def spots(app, m, body, query):
    q = (query.get('q') or [''])[0].strip().lower()
    area = (query.get('area') or [''])[0]
    rows = [dict(id=s[0], area=s[1], what=s[2], n=s[3], kind=s[4], x=s[5], y=s[6], z=s[7]) for s in _t.SPOTS
            if (not area or s[1] == area) and (not q or q in (s[2] + ' ' + s[1]).lower())]
    return {'total': len(rows), 'areas': list(_t.AREA_ORDER), 'spots': rows[:80]}
