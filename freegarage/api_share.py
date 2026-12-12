"""Server side of the Share page: turn a parked car into a share code or file, and read a pasted code or file back (nothing is written here)."""
import json

import vehicleshare as vs

from . import routes
from .server import ApiError


def _refuse(e):
    return ApiError(400, getattr(e, 'code', None) or str(e) or 'bad_share', getattr(e, 'detail', None))


def _body(body):
    return json.loads(body) if isinstance(body, (bytes, str)) and body else (body or {})


@routes.post(r'/api/saves/([^/]+)/share/export')
def export(app, m, body, query):
    b = _body(body)
    try:
        r = vs.export(app.store.read(m.group(1)), b.get('key'))
        file = vs.build_file([dict(r['car'], label=r.get('label'))]) if b.get('file') else None
    except Exception as e:
        raise _refuse(e)
    return {'code': r['code'], 'label': r.get('label'), 'plate': r.get('plate'), 'length': r.get('length'), 'file': file}


@routes.post(r'/api/saves/([^/]+)/share/preview')
def preview(app, m, body, query):
    b = _body(body)
    save = app.store.read(m.group(1))
    out = []
    try:
        cars = vs.read({k: b[k] for k in ('code', 'file') if k in b})
    except Exception as e:
        raise _refuse(e)
    for car in cars:
        try:
            p = vs.preview(save, car)
        except Exception as e:
            p = {'refused': getattr(e, 'code', None) or str(e)}
        out.append({'code': vs.encode(car), 'label': car.get('label') or car.get('name'), 'plate': car.get('plate'), 'summary': p.get('summary'), 'refused': p.get('refused'), 'detail': p.get('detail')})
    return {'cars': out}
