"""End-to-end check against a running FreeGarage (stdlib only): demo save -> edit -> backup -> write -> re-read -> undo.

Usage: python3 scripts/e2e_flow.py [port]   (start `python3 -m freegarage --no-open --port N` first)"""
import http.client
import json
import sys

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765


def call(method, path, body=None):
    c = http.client.HTTPConnection('127.0.0.1', port, timeout=10)
    c.request(method, path, body=json.dumps(body) if body is not None else None, headers={'Host': '127.0.0.1:%d' % port})
    r = c.getresponse()
    data = json.loads(r.read() or b'null')
    assert r.status == 200, (method, path, r.status, data)
    return data


def cash(ov):
    return next(x for x in ov['money'] if x['who'] == 'Lucia' and x['kind'] == 'cash')


assert call('GET', '/api/state')['allowedHosts'] == ['garlicsaves.com']
name = call('POST', '/api/demo')['name']
before = cash(call('GET', '/api/saves/%s/overview' % name))
print('open      : Lucia cash', before['value'])
res = call('POST', '/api/saves/%s/apply' % name, {'edits': {'money': [{'inv': 0, 'idx': before['idx'], 'value': before['value'], 'newValue': 17000}]}})
after = cash(call('GET', '/api/saves/%s/overview' % name))
print('edit+write: Lucia cash', after['value'], '| backup', res['backup'])
assert after['value'] == 17000
back = call('POST', '/api/saves/%s/restore' % name, {'id': res['backup']})
final = cash(back['overview'])
print('undo      : Lucia cash', final['value'])
assert final['value'] == before['value']
print('backups   :', len(call('GET', '/api/saves/%s/backups' % name)['backups']))
print('E2E PASS')
