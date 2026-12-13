"""The local web server: 127.0.0.1 only, JSON API under /api, the bundled UI under /.

Nothing here talks to the internet. Requests are accepted only when the Host header names this computer, and a request
that carries an Origin must be from this very page, so a web page you happen to have open cannot drive the editor."""
import json
import re
import sys
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlsplit

import freegarage
from freegarage import demosave, netguard, routes
from freegarage import pictures, preview
from freegarage.store import MAX_SAVE, Store, StoreError

import money
import savedit

UI = freegarage.ROOT / 'ui'
HOST = '127.0.0.1'
LUCIA, JASON = 0, 1
CSP = ("default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; "
       "object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
MIME = {'.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
        '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json'}
ATTRIBUTION = 'Based on Save Garage by NotHGM (https://github.com/NotHGM/save-garage)'
MODIFIED = 'FreeGarage is a modified, unofficial version. It is not made, checked or supported by NotHGM.'
DEMO = 'demo-save'          # made up: its pages show the whole catalogue, and only its money can be changed
SAVE_URL = re.compile(r'/api/saves/([^/]+)/([a-z]+)\Z')


class ApiError(Exception):
    def __init__(self, status, code, detail=''):
        super().__init__(code)
        self.status, self.code, self.detail = status, code, detail


def overview(b):
    """What the page shows for a save: the money items and the wallet limits, read from the file."""
    info = money.scan(b)
    items = [{'inv': x['inv'], 'who': 'Lucia' if x['inv'] == LUCIA else 'Jason', 'kind': x['kind'], 'idx': x['idx'],
              'value': x['value'], 'max': x.get('max'), 'experimental': bool(x.get('experimental'))}
             for x in info['items'] if x['kind'] in ('cash', 'bank', 'savings')]
    return {'size': len(b), 'money': items}


# The engine parts the page can read, in the order the owner asked for them. Each module has read(bytes) -> dict.
FEATURES = (('garage', 'Garage and cars'), ('items', 'Items and gear'), ('consumables', 'Consumables'),
            ('outfits', 'Outfits and wardrobe'), ('barber', 'Barber and hair'), ('nails', 'Nail salon'),
            ('tattoos', 'Tattoos'), ('charlooks', 'Character looks'), ('levels', 'Levels and body'),
            ('mmchar', 'Character model glitches'))
# Extra read-only parts a page may ask for (Wardrobe, Gear, Progress). Module name -> reader function.
EXTRA_READERS = {k: 'read' for k in ('guns', 'ammo', 'storyhair', 'player', 'world', 'teleport', 'fog', 'radio', 'phonecontacts',
                                      'newsapp', 'challenges', 'checklist', 'compendium', 'discovery', 'gyms', 'activities',
                                      'robberies', 'fencing', 'activities2', 'hoops', 'vehicles_compendium', 'collectibles2',
                                      'sidemissions', 'socialposts', 'storyfixes', 'tasks', 'gangs', 'growth')}
READ_IDS = frozenset(dict(FEATURES)) | frozenset(EXTRA_READERS)
EXPERIMENTAL_NOTE = 'Experimental: made by the original author without a console to test on. Keep the backup.'


def feature_summary(b):
    """One row per part: can it read this save, and under which risk label. Never raises."""
    out = []
    for fid, title in FEATURES:
        row = {'id': fid, 'title': title, 'status': 'ready', 'risk': None, 'problem': None}
        try:
            r = __import__(fid).read(b)
            row['risk'] = r.get('risk') or 'experimental'
            if r.get('problem'):
                row['status'], row['problem'] = 'needs_full_save', r['problem']
        except Exception as e:
            row['status'], row['problem'] = 'needs_full_save', getattr(e, 'code', None) or str(e)[:80] or type(e).__name__
            row['risk'] = 'experimental'
        out.append(row)
    return out


def check_save(b):
    """Used after a write: the file must still parse with the editor's own reader."""
    money.scan(b)


class App:
    def __init__(self, store, port):
        self.store, self.port = store, port
        self.lock = threading.Lock()

    def state(self):
        s = self.store.settings()
        return {'version': freegarage.__version__, 'attribution': ATTRIBUTION, 'modified': MODIFIED,
                'consent': s.get('consent'), 'setup': s.get('setup'), 'saves': self.store.names(), 'allowedHosts': sorted(netguard.ALLOWED_HOSTS),
                'ps5Transfer': False}

    def consent(self, body):
        mode = body.get('mode')
        if mode not in ('garlic', 'own', 'later'):
            raise ApiError(400, 'bad_mode')
        agree = body.get('agree') is True
        if mode == 'garlic' and not agree:
            raise ApiError(400, 'agree_needed')
        c = {'mode': mode, 'agree': agree if mode == 'garlic' else False}
        s = self.store.settings()
        s['consent'] = c
        self.store.set_settings(s)
        return c

    def setup(self, body):
        """The first-run wizard: which console, GarlicSaves yes/no (normal PS5 only), the console's LAN address (unlocked PS5)."""
        platform = body.get('platform')
        if platform not in ('ps5', 'ps5-unlocked', 'xbox'):
            raise ApiError(400, 'bad_platform')
        s = self.store.settings()
        if platform == 'ps5':
            if not isinstance(body.get('garlic'), bool):
                raise ApiError(400, 'garlic_answer_needed')
            consent = {'mode': 'garlic', 'agree': True} if body['garlic'] else {'mode': 'later', 'agree': False}
        elif platform == 'ps5-unlocked':
            consent = {'mode': 'own', 'agree': False}
        else:
            consent = {'mode': 'later', 'agree': False}
        ip = body.get('consoleIp') or None
        if ip is not None:
            parts = str(ip).split('.')
            ok = len(parts) == 4 and all(x.isdigit() and 0 <= int(x) <= 255 for x in parts)
            a, b = (int(parts[0]), int(parts[1])) if ok else (0, 0)
            if not (ok and (a == 10 or (a == 192 and b == 168) or (a == 172 and 16 <= b <= 31))):
                raise ApiError(400, 'console_ip_must_be_on_your_home_network')   # never an internet address
        s['consent'] = consent
        s['setup'] = {'platform': platform, 'consoleIp': ip, 'experimental': bool(body.get('experimental')), 'done': True}
        self.store.set_settings(s)
        return {'consent': consent, 'setup': s['setup']}

    def demo(self):
        with self.lock:
            name = DEMO
            self.store.import_save(name, demosave.build())
        return name

    def apply(self, name, body):
        edits = body.get('edits')
        if name == DEMO and isinstance(edits, dict) and set(edits) - {'money'}:
            raise ApiError(409, 'open_your_save', 'open your own save in Home to apply this')
        if not isinstance(edits, dict) or not edits:
            raise ApiError(400, 'no_edits')
        with self.lock:
            old = self.store.read(name)
            try:
                new, log = savedit.apply(old, edits)
            except savedit.SaveError as e:
                raise ApiError(422, str(e) or 'refused', getattr(e, 'detail', '') or '') from e
            if new == old:
                raise ApiError(422, 'no_change')
            bid = self.store.write_edit(name, new, check_save)
        return {'backup': bid, 'log': log, 'overview': overview(new)}


routes.load()


def make_handler(app):
    class H(BaseHTTPRequestHandler):
        server_version = 'FreeGarage'
        sys_version = ''

        def log_message(self, *a):               # no access log: nothing about the user's files leaves this process
            pass

        # ---- guards
        def _local(self):
            host = (self.headers.get('Host') or '').lower()
            if host not in ('127.0.0.1:%d' % app.port, 'localhost:%d' % app.port):
                raise ApiError(403, 'bad_host')
            origin = self.headers.get('Origin')
            if origin and origin not in ('http://127.0.0.1:%d' % app.port, 'http://localhost:%d' % app.port):
                raise ApiError(403, 'bad_origin')

        def _send(self, status, body, ctype, extra=()):
            self.send_response(status)
            self.send_header('Content-Type', ctype)
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Content-Security-Policy', CSP)
            self.send_header('X-Content-Type-Options', 'nosniff')
            self.send_header('Referrer-Policy', 'no-referrer')
            self.send_header('Cache-Control', 'no-store')
            for k, v in extra:
                self.send_header(k, v)
            self.end_headers()
            if self.command != 'HEAD':
                self.wfile.write(body)

        def _json(self, obj, status=200):
            self._send(status, json.dumps(obj).encode(), 'application/json')

        def _body(self, limit):
            n = int(self.headers.get('Content-Length') or 0)
            if n < 0 or n > limit:
                raise ApiError(413, 'too_big')
            return self.rfile.read(n)

        def _dispatch(self, fn):
            try:
                self._local()
                fn()
            except ApiError as e:
                self._json({'error': e.code, 'detail': e.detail}, e.status)
            except StoreError as e:
                self._json({'error': e.code, 'detail': e.detail}, 404 if e.code == 'not_found' else 400)
            except (ValueError, KeyError, TypeError) as e:
                self._json({'error': 'bad_request', 'detail': str(e)[:200]}, 400)
            except Exception as e:                  # never leak a path or a stack trace to the page
                print('error:', type(e).__name__, e, file=sys.stderr)
                self._json({'error': 'internal'}, 500)

        # ---- GET
        def do_GET(self):
            self._dispatch(self._get)

        do_HEAD = do_GET

        def _get(self):
            path = unquote(urlsplit(self.path).path)
            if path == '/api/state':
                return self._json(app.state())
            m = SAVE_URL.match(path)
            if m:
                name, what = m.groups()
                if what == 'overview':
                    return self._json(overview(app.store.read(name)))
                if what == 'features':
                    return self._json({'note': EXPERIMENTAL_NOTE, 'features': feature_summary(app.store.read(name))})
                if what == 'backups':
                    return self._json({'backups': app.store.list_backups(name)})
                if what == 'download':
                    return self._send(200, app.store.read(name), 'application/octet-stream',
                                      [('Content-Disposition', 'attachment; filename="%s"' % name)])
            m = re.match(r'/api/saves/([^/]+)/feature/([a-z]+)\Z', path)
            if m:
                name, fid = m.groups()
                if fid not in READ_IDS:
                    raise ApiError(404, 'not_found')
                try:
                    read = preview.data if name == DEMO else (lambda f, b: __import__(f).read(b))
                    data = read(fid, app.store.read(name))
                    if fid == 'outfits':
                        preview.outfit_parts(data)
                except Exception as e:
                    raise ApiError(422, 'needs_full_save', getattr(e, 'code', None) or str(e)[:120]) from e
                return self._send(200, json.dumps(data, default=str).encode(), 'application/json')
            if path == '/api/pictures':
                return self._json(pictures.index(app.store.home / 'pictures'))
            if path.startswith('/pictures/'):
                rel = path[len('/pictures/'):]
                f = app.store.home / 'pictures' / rel
                if not pictures.SAFE.match(rel) or not f.is_file():
                    raise ApiError(404, 'not_found')
                return self._send(200, f.read_bytes(), MIME.get(f.suffix, 'image/jpeg'))
            for rx, fn in routes.GET:
                m = rx.match(path)
                if m:
                    return self._json(fn(app, m, None, parse_qs(urlsplit(self.path).query)))
            if path.startswith('/api/'):
                raise ApiError(404, 'not_found')
            rel = 'index.html' if path in ('', '/') else path.lstrip('/')
            f = (UI / rel).resolve()
            if UI.resolve() not in f.parents or not f.is_file():
                raise ApiError(404, 'not_found')
            self._send(200, f.read_bytes(), MIME.get(f.suffix, 'application/octet-stream'))

        # ---- POST
        def do_POST(self):
            self._dispatch(self._post)

        def _post(self):
            u = urlsplit(self.path)
            path = unquote(u.path)
            if path == '/api/consent':
                return self._json(app.consent(json.loads(self._body(4096) or b'{}')))
            if path == '/api/setup':
                return self._json(app.setup(json.loads(self._body(4096) or b'{}')))
            if path == '/api/pictures':
                try:
                    with app.lock:
                        return self._json({'copied': pictures.import_zip(self._body(pictures.MAX_ZIP), app.store.home / 'pictures')})
                except ValueError as e:
                    raise ApiError(422, 'no_pictures', str(e)) from None
            if path == '/api/demo':
                return self._json({'name': app.demo()})
            if path == '/api/saves':
                name = (parse_qs(u.query).get('name') or [''])[0]
                data = self._body(MAX_SAVE)
                try:
                    check_save(data)
                except Exception:
                    raise ApiError(422, 'not_a_decrypted_save', 'this file is not a decrypted GTA VI save') from None
                with app.lock:
                    app.store.import_save(name, data)
                return self._json({'name': name})
            m = SAVE_URL.match(path)
            if m:
                name, what = m.groups()
                if what == 'apply':
                    return self._json(app.apply(name, json.loads(self._body(1 << 20) or b'{}')))
                if what == 'restore':
                    body = json.loads(self._body(4096) or b'{}')
                    with app.lock:
                        n = app.store.restore(name, body.get('id'))
                    return self._json({'size': n, 'overview': overview(app.store.read(name))})
            for rx, fn in routes.POST:
                m = rx.match(path)
                if m:
                    return self._json(fn(app, m, json.loads(self._body(1 << 20) or b'{}'), parse_qs(urlsplit(self.path).query)))
            raise ApiError(404, 'not_found')
    return H


def serve(port=0, home=None):
    """A server bound to 127.0.0.1 (port 0 picks a free one). Returns (httpd, app)."""
    store = Store(home)
    httpd = ThreadingHTTPServer((HOST, port), BaseHTTPRequestHandler)
    app = App(store, httpd.server_address[1])
    httpd.RequestHandlerClass = make_handler(app)
    return httpd, app


def main(argv=None):
    import argparse
    ap = argparse.ArgumentParser(prog='freegarage', description='FreeGarage: a local-only save editor.')
    ap.add_argument('--port', type=int, default=8765)
    ap.add_argument('--home', help='data folder (default ~/.freegarage)')
    ap.add_argument('--no-open', action='store_true')
    a = ap.parse_args(argv)
    httpd, app = serve(a.port, a.home)
    url = 'http://127.0.0.1:%d/' % app.port
    print('FreeGarage on', url, '(this computer only). Ctrl+C to stop.')
    if not a.no_open:
        threading.Timer(0.4, lambda: webbrowser.open(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
    return 0
