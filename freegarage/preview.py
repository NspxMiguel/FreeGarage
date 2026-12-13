"""What the pages show with no save of your own open: every car, item, hair, gun and checklist line the engine knows,
shaped like the parts' read() results. Built over the demo save; nothing here is ever written to a save."""
import freegarage  # noqa: F401  (puts core/ on the import path)

WHO = (('lucia', 'Lucia'), ('jason', 'Jason'))


def _items(cat, kind, who=None):
    from .api_gear import _catalog
    return [r for _, r in _catalog()['rows'] if r['cat'] == cat and r['kind'] == kind and (not who or who[0].upper() in r['who'])]


def _chars(fill):
    return [dict(key=k, name=n, problem=None, items=0, itemsFree=4095, **fill(k)) for k, n in WHO]


def _real(fid, b):
    try:
        return __import__(fid).read(b)
    except Exception:           # this part can't read a save with nothing in it
        return {}


def data(fid, b):
    """The preview for part `fid`; b is the demo save."""
    d = _real(fid, b)
    if isinstance(d, dict):
        d.pop('problem', None)
    if fid == 'garage':
        for key in ('vehicles', 'spots', 'properties', 'shared'):
            d.setdefault(key, [])
        d.setdefault('freeSpots', 0)
        d.setdefault('plates', {'length': 8})
    elif fid == 'barber':
        for c in d['characters']:
            c['problem'] = None
    elif fid == 'outfits':
        import outfitdata
        d['characters'] = [dict(key=k, name=n, problem=None, items=0, itemsFree=4095, free=10, empty=11, inUse=0, over=False,
                                leftovers=0, unknownSlots=[], outfitSlots=[],
                                outfits=[dict(id=o['id'], name=o['name'], variant=None, state='add', tested=True, notes=[])
                                         for o in outfitdata.OUTFITS if o['who'] == k]) for k, n in WHO]
    elif fid == 'nails':
        d['characters'] = {k: dict(key=k, name=n, problem=None, kinds={
            kind: dict(slot=None, applied=None, count=len(rows), rows=[dict(id=r['id'], name=r['name'], applied=False) for r in rows])
            for kind, rows in (('manicure', _items('cosmetics', 'nail_polish', k)), ('pedicure', _items('cosmetics', 'toenail_polish', k)))})
            for k, n in WHO}
    elif fid == 'tattoos':
        d['characters'] = {k: dict(key=k, name=n, problem=None, have={}, other=[], otherHave={}, looks=[], lookKits=0) for k, n in WHO}
    elif fid == 'guns':
        d['characters'] = _chars(lambda k: dict(offered=[dict(id=r['id'], name=r['id'], label=r['name'], kind='weapon', thrown=False)
                                                         for r in _items('weapons', 'weapon', k)],
                                                owned=[], left=[], experimental=[], experimentalOwned=[], experimentalLeft=[],
                                                copyable=[], legendary=[], legendaryOwned=[], finishOnly=[], variants=[]))
    elif fid == 'consumables':
        import consumables as c
        d['characters'] = _chars(lambda k: dict(consumables=[
            dict(id='%08x' % h, key=key, label=c.LABEL.get(h, key), value=0, max=most, state='add', experimental=h in c.EXP)
            for key, h, most in c.ALL]))
    elif fid == 'ammo':
        import ammo as a
        d['characters'] = _chars(lambda k: dict(missing=[
            dict(id='%08x' % h, label=a.LABEL.get(h, '%08x' % h), full=a.FULL.get(h, 0), special=h in a.SPECIAL,
                 nonLethal=h in a.NONLETHAL) for h in a.ALL]))
    elif fid == 'storyhair':
        import storyhair as s
        d = dict(feature='storyhair', repair=dict(problem=None, lucia=[]), storyColour=None, barberColour=None,
                 styles=[dict(id=x[0], name=x[1], model=x[2], tested=x[3]) for x in s.STYLES],
                 characters=[dict(key='lucia', name='Lucia', style=None, colour=None, styleName='none', colourName='none',
                                  records=0, styles=[], colours=[], problem=None)])
    elif fid == 'mmchar':
        d = dict(characters={k: dict(records=0, kits=[]) for k, _ in WHO}, models=[], model=None, modelName=None)
    elif fid == 'checklist':
        import checklist
        d = dict(feature='checklist', risk='low', complete=0, of=len(checklist.LINES), possible=[],
                 overall=dict(label='100% COMPLETION', stored=0, computed=0, consistent=True),
                 lines=[dict(key=x['key'], label=x['label'], section=x['section'], value=0, shown=0, of=x['of'],
                             unit=x['unit'], percent=0, done=False) for x in checklist.LINES])
    elif fid == 'charlooks':
        for c in d.get('characters', {}).values():
            c['problem'] = None
    return d


def outfit_parts(d):
    """Give each outfit the ids of its pieces, so the page can show their pictures (an outfit has no picture itself)."""
    import outfitdata
    parts = {o['id']: [k for k, _ in o['kits']] for o in outfitdata.OUTFITS}
    for c in d.get('characters', []):
        for o in c.get('outfits', []):
            o['parts'] = parts.get(o['id'], [])
