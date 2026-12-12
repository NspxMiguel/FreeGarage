"""Fixtures shaped like the engine's read() results, for parts the demo save cannot read. Printed as JSON by part id."""
import json

def chars(f):
    return [dict(key=k, name=n, problem=None, items=3800, itemsFree=295, **f(k)) for k, n in (('lucia', 'Lucia'), ('jason', 'Jason'))]

def gun(i, label, kind, **kw):
    return dict(dict(id='%08x' % (0xa1000000 + i), name='weaponspec_%d' % i, label=label, kind=kind, type='pistol', rows=3, thrown=False, ammo=None, discovered=False), **kw)

F = {}
F['consumables'] = dict(feature='consumables', risk='experimental', itemLimit=4095, itemMax=5492, itemSeen=5492, itemHeadroom=300, characters=chars(lambda k: dict(consumables=[
    dict(id='11111111', key='adrenaline', name='x', label='Adrenaline', value=2, max=5, state='raise', experimental=False),
    dict(id='22222222', key='cigs', name='x', label='Cigarettes', value=0, max=20, state='add', experimental=False),
    dict(id='33333333', key='zombix', name='x', label='Zombix', value=5, max=5, state='full', experimental=False),
    dict(id='44444444', key='cigar', name='x', label='Macizo Cigar', value=0, max=10, state='add', experimental=True)])))
F['ammo'] = dict(feature='missing_ammo', risk='experimental', itemLimit=4095, itemMax=5492, itemSeen=5492, itemHeadroom=300, characters=chars(lambda k: dict(missing=[
    dict(id='5555000%d' % i, type='t', name='n', label=l, full=f, special=s, nonLethal=nl) for i, (l, f, s, nl) in enumerate([('9mm rounds', 120, False, False), ('Shotgun shells', 48, False, False), ('Rubber bullets', 30, False, True), ('Explosive rounds', 6, True, False)])])))
F['guns'] = dict(feature='guns', risk='experimental', discover=None, itemLimit=4095, itemReserve=300, itemMax=5492, itemSeen=5492, itemHeadroom=300, notOffered={}, characters=chars(lambda k: dict(
    offered=[gun(1, 'Hillinger M306', 'Pistol'), gun(2, 'Vance Compact', 'SMG'), gun(3, 'Grenade', 'Thrown', thrown=True)],
    owned=[gun(9, 'Beretti 92', 'Pistol')], left=[], experimental=[gun(7, 'Prototype Rifle', 'Rifle', experimental=True)], experimentalOwned=[], experimentalLeft=[], copyable=[],
    legendary=[dict(id='99990001', label='Gold finish', gun='a1000009', gunLabel='Beretti 92', withGun=False, experimental=False, ps5Tested=True)], legendaryOwned=[], finishOnly=[],
    variants=[dict(id='88880001', label='Camo variant', gunLabel='Beretti 92')] * 4, variantsOwned=2)))
def opt(i, n): return dict(id='%08x' % (0xb0000000 + i), name=n, source='shop', row=1, model='m', wears=None)
F['outfits'] = dict(feature='outfits', risk='experimental', types={}, slots=11, limit=10, itemLimit=4095, itemMax=5492, itemSeen=5492, itemHeadroom=300, characters=[
    dict(key=k, name=n, problem=None, items=3000, itemsFree=200, free=3, empty=4, inUse=7, over=False, leftovers=0, unknownSlots=[],
         outfitSlots=[dict(slot='%08x' % (0x1000 + i), number=i + 1, empty=i > 6, has='Dirt Bike' if i < 7 else None) for i in range(11)],
         outfits=[dict(id='l-%d' % i, name=nm, variant='hood_up' if i == 1 else None, number=i + 1, label='x', flag=0, slot='x', src='both', tested=i != 2, notes=['Goggles are saveable'] if i == 0 else [], gameOutfit=None, state='has' if i == 3 else 'add')
                  for i, nm in enumerate(['Dirt Bike', 'Hoodie', 'SWAT', 'Boiler Suit', 'Scuba', 'Tennis'])]) for k, n in (('lucia', 'Lucia'), ('jason', 'Jason'))])
F['barber'] = dict(feature='barber', risk='experimental', swatches={'b0000001': ['#7d3f22', None], 'b0000002': ['#d6bd8a', None]}, offer=dict(
    lucia=dict(style=[opt(3, 'Long Waves'), opt(4, 'Bob')], colour=[opt(1, 'Chestnut'), opt(2, 'Blonde')], brows=[opt(5, 'Natural')], lashes=[opt(6, 'Full')]),
    jason=dict(style=[opt(7, 'Buzz Cut')], colour=[opt(1, 'Chestnut')], beard=[opt(8, 'Stubble')], beardColour=[opt(2, 'Blonde')])),
    characters=[dict(key='lucia', name='Lucia', current=dict(style=dict(id='b0000003', name='Long Waves'), colour=dict(id='b0000001', name='Chestnut')), rows={}, records=4, skipped=[], doubled=[], problem=None),
                dict(key='jason', name='Jason', current={}, rows={}, records=4, skipped=[], doubled=[], problem=None)])
F['nails'] = dict(feature='nails', risk='experimental', characters=dict(
    lucia=dict(key='lucia', name='Lucia', problem=None, kinds=dict(manicure=dict(slot=1, applied='c0000001', count=2, rows=[dict(id='c0000001', name='Candy Red', applied=True), dict(id='c0000002', name='Ice Blue', applied=False)]),
        pedicure=dict(slot=2, applied=None, count=1, rows=[dict(id='c0000003', name='Coral', applied=False)]))),
    jason=dict(key='jason', name='Jason', problem='no_nail_polish', kinds={})))
F['tattoos'] = dict(feature='tattoos', risk='experimental', seenMost=17, kitsMost=60, problem=None, detail=None, offer=[
    dict(id='d00000%02x' % i, who=w, name=n, style=None, group='g', shelf=True, retired=i == 4, seen=False, way='shop') for i, (w, n) in enumerate([('lucia', 'Rose Vine'), ('lucia', 'Anchor'), ('jason', 'Wreath'), ('lucia', 'Palm'), ('lucia', 'Old Flash')])],
    characters=dict(lucia=dict(key='lucia', name='Lucia', problem=None, have={'d0000001': dict(owned=True, worn=True, flag=1)}, other=[], otherHave={}, looks=[], lookKits=3),
                    jason=dict(key='jason', name='Jason', problem=None, have={}, other=[], otherHave={}, looks=[], lookKits=2)))
F['storyhair'] = dict(feature='storyhair', repair=dict(problem=None, lucia=['a']), storyColour='e0000001', barberColour='e0000002', styles=[dict(id='e0000010', name='Story Bob', model='m', tested=True), dict(id='e0000011', name='Story Braid', model='m', tested=False)],
    characters=[dict(key='lucia', name='Lucia', style='e0000010', colour='e0000001', styleName='Story Bob', colourName='Story Brown', records=4, styles=[], colours=[], problem=None)])
F['charlooks'] = dict(presets={}, sliders=[dict(id='f0000001', name='Butt: shape', opts=[[0.1, 'f1000001'], [0.5, 'f1000002'], [1.0, 'f1000003']]), dict(id='f0000002', name='Arms: muscle', opts=[[0.2, 'f1000004'], [0.8, 'f1000005']])],
    characters=dict(lucia=dict(problem=None, detail=None, records=[1], now=None, own=dict(records={'3db5f65a': [['aaaaaaaa', 'bbbbbbbb']]}), shape={}), jason=dict(problem='looks_layout', detail='section', records=[], now=None, own=None, shape={})))
F['mmchar'] = dict(characters=dict(lucia=dict(records=3, kits=[dict(id='a0000001', name='Story Bob'), dict(id='a0000002', name='Rose Vine tattoo')]), jason=dict(records=3, kits=[dict(id='a0000003', name='Buzz Cut')])),
    models=[dict(id='a1000001', name='Lucia (story)', model='player_lucia'), dict(id='a1000002', name='Jason (story)', model='player_jason')], model='a1000001', modelName='Lucia (story)')
F['checklist'] = dict(feature='checklist', risk='low', complete=9, of=24, possible=[], overall=dict(label='100% COMPLETION', stored=41.2, computed=41.2, consistent=True), lines=[
    dict(key=k, label=l, section=s, value=v, shown=v, of=o, unit='count', percent=p, done=p >= 100) for k, l, s, v, o, p in [
        ('story', 'STORY COMPLETION', 'Story', 52, 100, 52.0), ('gyms', 'GYMS', 'Fitness', 4, 4, 100.0), ('guns', 'WEAPONS', 'Collection', 31, 50, 62.0), ('vehicles', 'VEHICLES', 'Collection', 12, 80, 15.0)]])
F['phonecontacts'] = dict(feature='contacts', risk='experimental', add=[], restore=[dict(id='c1000001', name='Brian', phones=['Burner']), dict(id='c1000002', name='Dre', phones=['Main'])])
F['storyfixes'] = dict(feature='storyFixes', risk='experimental', fixes=[dict(key='fix1', name='Stuck bank job', state='stuck', canFix=True), dict(key='fix2', name='Other', state='armed', canFix=False)])
F['socialposts'] = dict(feature='missedEvents', risk='tested', events=[dict(key='p1', name='Beach party post', state='missed', canReoffer=True)])
print(json.dumps(F))
