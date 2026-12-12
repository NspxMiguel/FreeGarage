"""Print the shape of an engine part's read() on the demo save: python scripts/shape.py guns [depth]"""
import json, sys
sys.path.insert(0, 'core'); sys.path.insert(0, '.')
from freegarage import demosave

def shape(v, d, depth):
    if isinstance(v, dict):
        if d >= depth: return '{%s}' % ','.join(list(v)[:12])
        return {k: shape(x, d + 1, depth) for k, x in list(v.items())[:30]}
    if isinstance(v, list):
        return ['len=%d' % len(v)] + ([shape(v[0], d + 1, depth)] if v else [])
    return v if not isinstance(v, str) or len(v) < 40 else v[:40] + '…'

m = __import__(sys.argv[1])
print(json.dumps(shape(m.read(demosave.build()), 0, int(sys.argv[2]) if len(sys.argv) > 2 else 3), indent=1, default=str))
