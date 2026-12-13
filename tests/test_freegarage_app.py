"""FreeGarage's own server, store and network guard, against a real server on 127.0.0.1 with a throwaway data folder."""
import http.client
import json
import pathlib
import sys
import threading

import pytest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from freegarage import demosave, netguard, server  # noqa: E402
from freegarage.store import Store, StoreError  # noqa: E402


@pytest.fixture()
def app(tmp_path):
    httpd, a = server.serve(0, tmp_path / 'home')
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    yield a
    httpd.shutdown()
    httpd.server_close()


def call(app, method, path, body=None, headers=None, raw=None):
    c = http.client.HTTPConnection('127.0.0.1', app.port, timeout=10)
    h = {'Host': '127.0.0.1:%d' % app.port}
    h.update(headers or {})
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    c.request(method, path, body=data, headers=h)
    r = c.getresponse()
    out = r.read()
    c.close()
    try:
        return r.status, json.loads(out)
    except ValueError:
        return r.status, out


def cash(ov, who):
    return next(x for x in ov['money'] if x['who'] == who and x['kind'] == 'cash')


def test_ui_is_served_with_a_strict_policy(app):
    c = http.client.HTTPConnection('127.0.0.1', app.port)
    c.request('GET', '/', headers={'Host': '127.0.0.1:%d' % app.port})
    r = c.getresponse()
    assert r.status == 200
    assert "default-src 'self'" in r.getheader('Content-Security-Policy')
    assert b'Based on Save Garage by NotHGM' in r.read()


def test_wrong_host_and_origin_are_refused(app):
    assert call(app, 'GET', '/api/state', headers={'Host': 'evil.example'})[0] == 403
    assert call(app, 'GET', '/api/state', headers={'Origin': 'https://evil.example'})[0] == 403
    assert call(app, 'POST', '/api/demo', headers={'Origin': 'https://evil.example'})[0] == 403
    assert call(app, 'GET', '/api/state')[0] == 200


def test_no_path_escapes_the_ui_folder(app):
    for p in ('/../README.md', '/..%2fREADME.md', '/%2e%2e/core/money.py', '/core/money.py'):
        assert call(app, 'GET', p)[0] == 404


def test_demo_edit_backup_undo_roundtrip(app):
    assert call(app, 'POST', '/api/demo')[1]['name'] == 'demo-save'
    _, ov = call(app, 'GET', '/api/saves/demo-save/overview')
    before = cash(ov, 'Lucia')
    assert before['value'] == 12000
    st, res = call(app, 'POST', '/api/saves/demo-save/apply', {'edits': {'money': [
        {'inv': 0, 'idx': before['idx'], 'value': before['value'], 'newValue': 15000}]}})
    assert st == 200, res
    assert cash(res['overview'], 'Lucia')['value'] == 15000
    assert cash(call(app, 'GET', '/api/saves/demo-save/overview')[1], 'Lucia')['value'] == 15000
    backups = call(app, 'GET', '/api/saves/demo-save/backups')[1]['backups']
    assert [b['id'] for b in backups] == [res['backup']]
    st, back = call(app, 'POST', '/api/saves/demo-save/restore', {'id': res['backup']})
    assert st == 200 and cash(back['overview'], 'Lucia')['value'] == 12000
    assert len(call(app, 'GET', '/api/saves/demo-save/backups')[1]['backups']) == 2      # the restore is undoable too


def test_a_value_over_the_limit_is_cut_back_not_written_raw(app):
    call(app, 'POST', '/api/demo')
    before = cash(call(app, 'GET', '/api/saves/demo-save/overview')[1], 'Jason')
    _, res = call(app, 'POST', '/api/saves/demo-save/apply', {'edits': {'money': [
        {'inv': 1, 'idx': before['idx'], 'value': before['value'], 'newValue': 9999999}]}})
    assert cash(res['overview'], 'Jason')['value'] == before['max']


def test_save_is_not_written_when_the_backup_fails(app, monkeypatch):
    call(app, 'POST', '/api/demo')
    p = app.store.path('demo-save')
    old = p.read_bytes()
    ov = call(app, 'GET', '/api/saves/demo-save/overview')[1]
    c = cash(ov, 'Lucia')

    def boom(*a, **k):
        raise StoreError('backup_failed', 'disk full')
    monkeypatch.setattr(app.store, 'backup', boom)
    st, res = call(app, 'POST', '/api/saves/demo-save/apply', {'edits': {'money': [
        {'inv': 0, 'idx': c['idx'], 'value': c['value'], 'newValue': 1}]}})
    assert st == 400 and res['error'] == 'backup_failed'
    assert p.read_bytes() == old


def test_a_save_that_fails_the_check_is_put_back(tmp_path):
    s = Store(tmp_path)
    s.import_save('a', b'original-bytes')

    def bad(_b):
        raise ValueError('does not parse')
    with pytest.raises(StoreError):
        s.write_edit('a', b'new-bytes', bad)
    assert s.read('a') == b'original-bytes'
    assert len(s.list_backups('a')) == 1


def test_names_cannot_climb_out_of_the_data_folder(app):
    for n in ('../x', 'a/b', '..', '.hidden', ''):
        assert call(app, 'POST', '/api/saves?name=' + n, raw=demosave.build())[0] in (400, 404), n
    assert call(app, 'GET', '/api/saves/..%2f..%2fetc/overview')[0] in (400, 404)


def test_a_file_that_is_not_a_save_is_refused(app):
    st, res = call(app, 'POST', '/api/saves?name=junk', raw=b'not a save at all')
    assert st == 422 and res['error'] == 'not_a_decrypted_save'
    assert 'junk' not in call(app, 'GET', '/api/state')[1]['saves']


def test_importing_over_an_existing_save_keeps_the_old_one(app):
    call(app, 'POST', '/api/saves?name=mine', raw=demosave.build())
    call(app, 'POST', '/api/saves?name=mine', raw=demosave.build(lucia=(1, 2), jason=(3, 4)))
    assert len(call(app, 'GET', '/api/saves/mine/backups')[1]['backups']) == 1


def test_only_garlicsaves_is_ever_allowed_and_only_after_agreeing(app):
    yes = {'mode': 'garlic', 'agree': True}
    assert netguard.allowed('garlicsaves.com', yes)
    assert netguard.allowed('api.garlicsaves.com', yes)
    for host in ('evil.example', 'garlicsaves.com.evil.example', 'notgarlicsaves.com', 'savegarage.dev', '127.0.0.1', ''):
        assert not netguard.allowed(host, yes), host
    for consent in (None, {}, {'mode': 'garlic', 'agree': False}, {'mode': 'own', 'agree': True}, {'mode': 'later'}):
        assert not netguard.allowed('garlicsaves.com', consent), consent
    assert call(app, 'POST', '/api/consent', {'mode': 'garlic'})[0] == 400          # Cancel is not consent
    assert call(app, 'POST', '/api/consent', {'mode': 'garlic', 'agree': True})[0] == 200
    assert call(app, 'GET', '/api/state')[1]['consent'] == yes
    assert call(app, 'POST', '/api/consent', {'mode': 'own'})[1] == {'mode': 'own', 'agree': False}


def test_features_are_listed_honestly_for_a_money_only_save(app):
    call(app, 'POST', '/api/demo')
    st, res = call(app, 'GET', '/api/saves/demo-save/features')
    assert st == 200 and 'Experimental' in res['note']
    ids = [f['id'] for f in res['features']]
    assert ids[0] == 'garage' and 'charlooks' in ids and 'mmchar' in ids
    assert all(f['status'] in ('ready', 'needs_full_save') for f in res['features'])
    assert next(f for f in res['features'] if f['id'] == 'garage')['status'] == 'needs_full_save'


def test_unknown_feature_is_404_and_no_module_name_is_taken_from_the_page(app):
    call(app, 'POST', '/api/demo')
    for f in ('os', 'socket', '..', 'garage.py', 'money'):
        assert call(app, 'GET', '/api/saves/demo-save/feature/' + f)[0] == 404, f
    st, g = call(app, 'GET', '/api/saves/demo-save/feature/garage')
    assert st == 200 and g['catalogue'] and not g.get('problem')   # the demo shows the catalogue


def test_setup_wizard_maps_each_console_to_the_right_consent(app):
    assert call(app, 'POST', '/api/setup', {'platform': 'ps5'})[0] == 400                    # must answer the GarlicSaves question
    st, r = call(app, 'POST', '/api/setup', {'platform': 'ps5', 'garlic': True})
    assert st == 200 and r['consent'] == {'mode': 'garlic', 'agree': True}
    assert netguard.allowed('garlicsaves.com', r['consent'])
    r = call(app, 'POST', '/api/setup', {'platform': 'ps5', 'garlic': False})[1]
    assert r['consent'] == {'mode': 'later', 'agree': False} and not netguard.allowed('garlicsaves.com', r['consent'])
    r = call(app, 'POST', '/api/setup', {'platform': 'ps5-unlocked', 'consoleIp': '192.168.1.50'})[1]
    assert r['consent']['mode'] == 'own' and not netguard.allowed('garlicsaves.com', r['consent'])
    for bad in ('8.8.8.8', '1.2.3', 'evil.example', '192.169.0.1', '172.32.0.1'):
        assert call(app, 'POST', '/api/setup', {'platform': 'ps5-unlocked', 'consoleIp': bad})[0] == 400, bad
    assert call(app, 'POST', '/api/setup', {'platform': 'xbox'})[1]['consent']['mode'] == 'later'
    assert call(app, 'POST', '/api/setup', {'platform': 'switch'})[0] == 400
    assert call(app, 'GET', '/api/state')[1]['setup']['platform'] == 'xbox'


def _demo_name(app):
    return call(app, 'POST', '/api/demo')[1]['name']


def test_search_routes_return_trimmed_pages(app):
    s, r = call(app, 'GET', '/api/items/search?q=cap')
    assert s == 200 and r['shown'] <= 60 and r['total'] >= r['shown']
    s, r = call(app, 'GET', '/api/wardrobe/kits?q=hat')
    assert s == 200 and r['total'] > 0 and all('id' in k for k in r['kits'])
    s, r = call(app, 'GET', '/api/teleport/spots?q=diner')
    assert s == 200 and r['total'] > 0 and all(('x' in x and 'y' in x) for x in r['spots'])
    s, r = call(app, 'GET', '/api/teleport/spots?area=Nowhere')
    assert s == 200 and r['total'] == 0


def test_share_preview_refuses_garbage_and_never_writes(app):
    name = _demo_name(app)
    before = app.store.read(name)
    s, r = call(app, 'POST', '/api/saves/%s/share/preview' % name, {'code': 'not a code'})
    assert s == 400
    s, r = call(app, 'POST', '/api/saves/%s/share/export' % name, {'key': '00000000'})
    assert s == 400
    assert app.store.read(name) == before


def test_new_pages_are_served(app):
    for f in ('gear.js', 'wardrobe.js', 'progress.js', 'share.js', 'garage2.js'):
        c = http.client.HTTPConnection('127.0.0.1', app.port)
        c.request('GET', '/' + f, headers={'Host': '127.0.0.1:%d' % app.port})
        assert c.getresponse().status == 200


def test_pictures_are_copied_from_a_zip_and_nothing_else_is_reachable(tmp_path):
    import io
    import zipfile

    from freegarage import pictures
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        z.writestr('x/ui/art/vehicles/aa-320.webp', b'car')
        z.writestr('x/ui/art/vehicles/../../../evil.webp', b'no')
        z.writestr('x/engine/app.py', b'no')
        z.writestr('x/ui/art/pictures.js', "window.SG_ART = " + '{"vehicles":{"airbus":["Bus","aa-320.webp",320,180]}};')
    root = tmp_path / 'pictures'
    assert pictures.import_zip(buf.getvalue(), root) == 1
    assert pictures.index(root)['vehicles']['airbus'] == '/pictures/vehicles/aa-320.webp'
    assert sorted(p.name for p in tmp_path.rglob('*') if p.is_file()) == ['aa-320.webp', 'art.json']
    assert not pictures.SAFE.match('vehicles/../art.json')
    assert not pictures.SAFE.match('../demo.sav')
    with pytest.raises(ValueError):
        pictures.import_zip(b'not a zip', root)


@pytest.mark.parametrize('key,choice', [('awards', {'awards': 'all'}), ('stuntDiscovery', ['jumps', 'base', 'bridges']),
                                        ('shopIntros', {'experimental': True, 'mark': 'all'}),
                                        ('rangeRewards', {'experimental': True, 'give': 'all'}),
                                        ('heistPrep', {'towers': 3, 'intel': True}), ('hideoutWatches', {'locations': 'all'})])
def test_progress_page_choices_are_understood_by_the_engine(key, choice):
    """The demo save has no progress data, so the engine refuses it, but never because the choice itself is wrong."""
    import savedit

    from freegarage import demosave
    try:
        savedit.apply(demosave.build(), {'completion': {key: choice}})
    except Exception as e:
        assert 'bad_request' not in str(e), e


def test_demo_shows_the_whole_catalogue_and_only_money_can_change(tmp_path):
    from freegarage import demosave, preview, server
    b = demosave.build()
    for fid in server.READ_IDS:
        d = preview.data(fid, b)
        assert isinstance(d, dict) and not d.get('problem'), fid
    for fid in ('guns', 'consumables', 'ammo'):
        assert all(any(c.get(k) for k in ('offered', 'consumables', 'missing')) for c in preview.data(fid, b)['characters']), fid
    assert len(preview.data('outfits', b)['characters'][0]['outfits']) > 50
    assert preview.data('nails', b)['characters']['lucia']['kinds']['manicure']['rows']
    httpd, app = server.serve(0, tmp_path)
    try:
        with pytest.raises(server.ApiError):
            app.apply(app.demo(), {'edits': {'garage': {'renumber': 'all'}}})
    finally:
        httpd.server_close()
