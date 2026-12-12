"""Prints a garage.read() JSON for the screenshots: the real catalogue, plates and properties from the engine, with
made-up cars and spots filled in (the demo save has no garage). Not used by the app."""
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import freegarage  # noqa: E402,F401
from freegarage import demosave  # noqa: E402
import garage  # noqa: E402

g = garage.read(demosave.build())
cat = [c for c in g['catalogue'] if not c['crashWarn']]
car = lambda i, c, **k: dict({'model': c['model'], 'item': c['model'], 'label': c['label'], 'where': 'garage', 'storage': None, 'guid': '%016x' % (i + 1),
                              'tracked': False, 'modded': False, 'owner': 'lucia', 'policeLook': False, 'tagged': False, 'plate': 'FREE%d' % i,
                              'plateEdit': True, 'plateWhy': None, 'upgradeEdit': True, 'upgradeWhy': None, 'upgrades': {'installed': [], 'canAdd': ['turbo', 'transmission', 'nitrous'], 'blocked': []},
                              'conditionEdit': True, 'conditionWhy': None, 'ownerEdit': True, 'trackerEdit': False, 'trackerExp': False, 'key': '%08x' % (0xA0 + i), 'spotId': '72254fb4:%d' % i}, **k)
g['problem'] = None
g['vehicles'] = [car(i, c) for i, c in enumerate(cat[:4])]
g['vehicles'][2]['tracked'], g['vehicles'][2]['trackerEdit'], g['vehicles'][2]['trackerKind'] = True, True, 'advanced'
g['spots'] = [{'id': '72254fb4:%d' % i, 'property': '72254fb4', 'label': 'Safehouse', 'garage': 'garage_04', 'ambient': False, 'index': i, 'free': i > 3, 'experimental': False} for i in range(8)]
g['freeSpots'], g['items'], g['itemsFree'] = 4, 40, 200
g['untag'] = {'count': 0, 'experimental': True, 'tested': False}
json.dump(g, sys.stdout, default=str)
