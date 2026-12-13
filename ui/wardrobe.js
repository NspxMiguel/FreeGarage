'use strict';
/* Wardrobe page: saved outfits, barber, nails, tattoos, story hair, character looks and body sliders, model swap. */
(() => {
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const WHO = ['lucia', 'jason'];
  const hex = id => h('span', { class: 'num hexid' }, id);
  const nm = (name, id) => name || hex(id);
  const sel = (opts, value, onchange, label) => h('select', { 'aria-label': label, onchange: ev => onchange(ev.target.value) },
    opts.map(o => h('option', { value: o.id, selected: o.id === value ? true : null }, o.name)));
  const charBlocks = (list, draw) => list.map(c => h('div', {}, h('h3', { class: 'who' }, c.name || cap(c.key)), c.problem ? kit.problem(c.problem) : draw(c)));
  const asList = o => Array.isArray(o) ? o : Object.entries(o || {}).map(([key, v]) => ({ key, ...v }));
  const bad = d => d && d.failed ? kit.problem(d.problem) : null;

  /* --- saved outfits -------------------------------------------------- */
  const outfits = () => kit.section({ id: 'outfits', title: 'Saved outfits', sub: 'Put ready-made outfits into a character\'s outfit slots', load: 'outfits', risk: 'experimental',
    render: (d, ctx) => bad(d) || charBlocks(d.characters, c => {
      const add = () => kit.get('outfits.' + c.key + '.add') || [], clr = () => kit.get('outfits.' + c.key + '.clear') || [];
      const set = (key, arr) => { const p = 'outfits.' + c.key + '.' + key; arr.length ? kit.set(p, arr) : kit.clear(p); ctx.refresh(); };
      const q = h('input', { type: 'text', class: 'full', placeholder: 'Search ' + c.outfits.length + ' outfits', 'aria-label': 'Search outfits' });
      const list = h('ul', { class: 'rows scroll360' });
      const draw = () => { const t = q.value.trim().toLowerCase();
        list.replaceChildren(...c.outfits.filter(o => !t || ((o.name || '') + ' ' + (o.variant || '')).toLowerCase().includes(t)).slice(0, 60).map(o => h('li', {}, h('span', { class: 'pieces' }, (o.parts || []).map(i => pic('clothes', i, c.key)).filter(Boolean).slice(0, 6)),
          h('div', { class: 'main' }, h('div', { class: 'title' }, nm(o.name || 'Outfit ' + o.number, o.id), o.variant ? h('span', { class: 'sub' }, o.variant.replace('_', ' ')) : null),
            h('div', { class: 'sub' }, [o.state === 'has' ? 'already in a slot' : null, o.tested ? null : 'not tested on a console', ...(o.notes || [])].filter(Boolean).join(' · '))),
          h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: add().includes(o.id) ? true : null, onchange: ev => { const s = new Set(add()); ev.target.checked ? s.add(o.id) : s.delete(o.id); set('add', [...s]); } }), 'Add')))); };
      q.addEventListener('input', draw); draw();
      const slots = (c.outfitSlots || []).filter(s => !s.empty);
      return [h('p', { class: 'sub' }, 'Slots in use ', h('span', { class: 'num' }, c.inUse + ' of ' + (d.limit || 10)), ' · room for ', h('span', { class: 'num' }, c.free), ' more' + (c.over ? ' · over the limit already' : '')),
        slots.length ? h('div', {}, h('div', { class: 'label' }, 'Clear a slot first'), h('ul', { class: 'rows' }, slots.map(s => h('li', {}, h('span', {}, 'Slot ' + s.number, s.has ? h('span', { class: 'sub' }, String(s.has)) : null),
          h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: clr().includes(s.slot) ? true : null, onchange: ev => { const x = new Set(clr()); ev.target.checked ? x.add(s.slot) : x.delete(s.slot); set('clear', [...x]); } }), 'Clear'))))) : null,
        q, list];
    }) });

  /* --- barber --------------------------------------------------------- */
  const KIND = { style: 'Hairstyle', colour: 'Hair colour', brows: 'Brows', lashes: 'Lashes', beard: 'Beard', beardColour: 'Beard colour' };
  const barber = () => kit.section({ id: 'barber', title: 'Barber', sub: 'Hairstyle and colour, brows, lashes and beards', load: 'barber', risk: 'experimental',
    render: (d, ctx) => bad(d) || charBlocks(d.characters, c => {
      const offer = d.offer[c.key] || {}, path = 'barber.' + c.key + '.';
      return [h('div', { class: 'grid2 fields' }, Object.keys(offer).map(kind => {
        const cur = c.current && c.current[kind], staged = kit.get(path + kind);
        const swatch = id => { const s = (d.swatches || {})[id]; return s && s[0] ? s[0] : null; };
        const s = swatch(staged || (cur && cur.id)); const shots = offer[kind].filter(o => ((state.pics.hair || {})[c.key] || {})[o.id]);
        const dot = s ? h('i', { class: 'dot' }) : null; if (dot) dot.style.background = s;
        return h('label', { class: 'field-col' }, h('span', { class: 'sub' }, KIND[kind] || kind, dot),
          h('select', { 'aria-label': KIND[kind] || kind, onchange: ev => ev.target.value ? kit.set(path + kind, ev.target.value) : kit.clear(path + kind) },
            h('option', { value: '' }, cur ? 'Now: ' + (cur.name || cur.id) : 'Keep as it is'), offer[kind].map(o => h('option', { value: o.id, selected: staged === o.id ? true : null }, o.name || o.id))),
          shots.length ? h('div', { class: 'shots' }, shots.map(o => h('button', { type: 'button', class: 'shot' + (staged === o.id ? ' on' : ''), title: o.name || o.id, onclick: () => { kit.set(path + kind, o.id); ctx.refresh(); } }, pic('hair', o.id, c.key)))) : null);
      })), c.key === 'jason' ? kit.check('Take the beard off first', path + 'beardReset', true) : null,
        c.skipped && c.skipped.length ? h('p', { class: 'sub' }, c.skipped.length + ' look record(s) are left alone.') : null];
    }) });

  /* --- nails ---------------------------------------------------------- */
  const nails = () => kit.section({ id: 'nails', title: 'Nail salon', sub: 'One polish for the hands, one for the feet', load: 'nails', risk: 'experimental',
    render: d => bad(d) || charBlocks(asList(d.characters), c => {
      const kinds = asList(c.kinds);
      if (!kinds.length) return h('p', { class: 'sub' }, 'No nail polish owned.');
      return h('div', { class: 'grid2 fields' }, kinds.map(k => {
        const path = 'nails.' + c.key + '.' + k.key, rows = k.rows || [];
        return h('label', { class: 'field-col' }, h('span', { class: 'sub' }, cap(k.key) + ' · ' + (k.count || rows.length) + ' owned'),
          h('select', { 'aria-label': cap(k.key), onchange: ev => ev.target.value ? kit.set(path, ev.target.value) : kit.clear(path) },
            h('option', { value: '' }, k.applied ? 'Now: ' + ((rows.find(r => r.id === k.applied) || {}).name || k.applied) : 'None applied'),
            h('option', { value: 'none', selected: kit.get(path) === 'none' ? true : null }, 'Take them all off'),
            rows.map(r => h('option', { value: r.id, selected: kit.get(path) === r.id ? true : null }, r.name || r.id))));
      }));
    }) });

  /* --- tattoos -------------------------------------------------------- */
  const tattoos = () => kit.section({ id: 'tattoos', title: 'Tattoos', sub: 'Give a character any tattoo the parlours sell, or take one off', load: 'tattoos', risk: 'experimental',
    render: (d, ctx) => {
      if (bad(d)) return bad(d);
      if (d.problem && !Object.keys(d.characters || {}).length) return kit.problem(d.problem);
      return charBlocks(asList(d.characters), c => {
        const have = c.have || {}, mine = (d.offer || []).filter(o => o.who === c.key);
        const q = h('input', { type: 'text', class: 'full', placeholder: 'Search ' + mine.length + ' tattoos', 'aria-label': 'Search tattoos' }), list = h('ul', { class: 'rows scroll360' });
        const addP = 'tattoos.add', remP = 'tattoos.remove';
        const has = (p, o) => (kit.get(p) || []).some(x => x.owner === c.key && x.item === o.id);
        const flip = (p, o, on) => { const a = (kit.get(p) || []).filter(x => !(x.owner === c.key && x.item === o.id)); if (on) a.push({ owner: c.key, item: o.id }); a.length ? kit.set(p, a) : kit.clear(p); };
        const draw = () => { const t = q.value.trim().toLowerCase();
          list.replaceChildren(...mine.filter(o => !t || (o.name || '').toLowerCase().includes(t)).slice(0, 60).map(o => { const owned = have[o.id] && have[o.id].owned;
            return h('li', {}, pic('clothes', o.id, c.key), h('div', { class: 'main' }, h('div', { class: 'title' }, nm(o.name, o.id)), h('div', { class: 'sub' }, [owned ? 'has it' + (have[o.id].worn ? ', worn' : '') : null, o.retired ? 'no longer sold' : null, o.way === 'experimental' ? 'experimental way' : null].filter(Boolean).join(' · '))),
              owned ? h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: has(remP, o) ? true : null, onchange: ev => flip(remP, o, ev.target.checked) }), 'Take off')
                : h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: has(addP, o) ? true : null, onchange: ev => flip(addP, o, ev.target.checked) }), 'Add')); })); };
        q.addEventListener('input', draw); draw();
        return [h('p', { class: 'sub' }, 'At most ', h('span', { class: 'num' }, d.kitsMost), ' tattoos fit at once.'), q, list];
      });
    } });

  /* --- story hair ----------------------------------------------------- */
  const storyhair = () => kit.section({ id: 'storyhair', title: 'Story hairstyles', sub: 'Give Lucia one of her story hairstyles', load: 'storyhair', risk: 'experimental',
    render: d => {
      if (bad(d)) return bad(d);
      const c = (d.characters || []).find(x => x.key === 'lucia');
      if (!c) return kit.problem('no character');
      if (c.problem && c.problem !== 'no_hair') return kit.problem(c.problem + (c.problemReason ? ': ' + c.problemReason : ''));
      const p = 'storyHair.lucia.';
      const rep = d.repair && d.repair.lucia && d.repair.lucia.length;
      return [h('div', { class: 'shots' }, d.styles.map(s => pic('hair', s.id, 'lucia'))), h('p', { class: 'sub' }, 'Now: ', c.styleName || c.style || 'unknown', c.colourName ? ' · ' + c.colourName : ''),
        h('div', { class: 'grid2 fields' }, h('label', { class: 'field-col' }, h('span', { class: 'sub' }, 'Hairstyle'), h('select', { 'aria-label': 'Hairstyle', onchange: ev => ev.target.value ? kit.set(p + 'style', ev.target.value) : kit.clear(p + 'style') },
          h('option', { value: '' }, 'Keep'), d.styles.map(s => h('option', { value: s.id, selected: kit.get(p + 'style') === s.id ? true : null }, s.name + (s.tested ? '' : ' (not tested)'))))),
          h('label', { class: 'field-col' }, h('span', { class: 'sub' }, 'Colour'), h('select', { 'aria-label': 'Colour', onchange: ev => kit.set(p + 'colour', ev.target.value) }, h('option', { value: 'keep' }, 'Keep my colour'), h('option', { value: 'story', selected: kit.get(p + 'colour') === 'story' ? true : null }, 'Her story colour')))),
        rep ? kit.check('Fix her look after a story hairstyle (' + d.repair.lucia.length + ' change' + (d.repair.lucia.length > 1 ? 's' : '') + ')', p + 'repair', true) : null];
    } });

  /* --- character looks and body sliders ------------------------------- */
  const stageLook = (who, key, val) => {
    const base = 'charLooks.' + who + '.' + key;
    val == null ? kit.clear(base) : kit.set(base, val);
    const any = [...kit.stage.keys()].some(k => k.startsWith('charLooks.') && k !== 'charLooks.experimental');
    any ? kit.set('charLooks.experimental', true) : kit.clear('charLooks.experimental');
  };
  const looks = () => kit.section({ id: 'charlooks', title: 'Character looks', sub: 'Another character\'s face, hair and body on Lucia or Jason, and body sliders', load: 'charlooks', risk: 'experimental',
    gate: 'These put another character\'s head, hair and body into the player\'s look records. They were not tested on a console: the game may show the pieces wrongly or refuse the save. Your original is backed up first and can be restored from Settings.',
    render: (d, ctx) => {
      if (bad(d)) return bad(d);
      return WHO.map(who => {
        const c = (d.characters || {})[who] || {};
        if (c.problem) return h('div', {}, h('h3', { class: 'who' }, cap(who)), kit.problem(c.problem));
        const q = h('input', { type: 'text', class: 'full', placeholder: 'Search looks for ' + cap(who), 'aria-label': 'Search looks' }), list = h('ul', { class: 'rows scroll360' }), count = h('p', { class: 'sub' });
        let seq = 0, timer = 0;
        const run = async () => { const my = ++seq; const r = await api('/api/saves/' + enc(state.current) + '/wardrobe/presets?' + new URLSearchParams({ who, q: q.value })).catch(() => null); if (my !== seq || !r) return;
          count.textContent = r.total + ' looks' + (r.total > r.shown ? ', showing the first ' + r.shown : '');
          list.replaceChildren(...r.presets.map(p => h('li', {}, h('div', { class: 'main' }, h('div', { class: 'title' }, p.name), h('div', { class: 'sub' }, [p.about, p.confirmed ? 'players report it works' : p.tested ? 'tested' : 'not tested', p.outfit ? 'with outfit' : null].filter(Boolean).join(' · '))),
            h('label', { class: 'switch' }, h('input', { type: 'radio', name: 'look-' + who, checked: kit.get('charLooks.' + who + '.preset') === p.id ? true : null, onchange: () => stageLook(who, 'preset', p.id) }), 'Use')))); };
        q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 160); }); run();
        const sliders = (d.sliders || []);
        const shape = () => kit.get('charLooks.' + who + '.shape') || {};
        const setShape = (layer, kitId) => { const o = { ...shape() }; kitId == null ? delete o[layer] : o[layer] = kitId; Object.keys(o).length ? stageLook(who, 'shape', o) : stageLook(who, 'shape', null); };
        const own = c.own && c.own.records && Object.keys(c.own.records).length;
        return h('div', {}, h('h3', { class: 'who' }, cap(who)), kit.check('Put my own look back', 'charLooks.' + who + '.restore', c.own, null), q, count, list,
          h('div', { class: 'label' }, 'Body sliders'), h('div', { class: 'grid2 fields' }, sliders.map(s => h('label', { class: 'field-col' }, h('span', { class: 'sub' }, s.name),
            h('select', { 'aria-label': s.name, onchange: ev => ev.target.value === '__keep' ? setShape(s.id, null) : setShape(s.id, ev.target.value) }, h('option', { value: '__keep' }, 'Keep'), h('option', { value: '', selected: shape()[s.id] === '' ? true : null }, 'Remove this control'),
              s.opts.map(o => h('option', { value: o[1], selected: shape()[s.id] === o[1] ? true : null }, String(o[0]))))))));
      });
    } });

  /* --- model swap and look kits --------------------------------------- */
  const model = () => kit.section({ id: 'mmchar', title: 'Model swap and look kits', sub: 'Play as another model; put any hair, tattoo or garment kit on a character', load: 'mmchar', risk: 'experimental',
    gate: 'This is the riskiest thing here. Swapping the model the player loads as, or putting kits on a character who is not meant to wear them, can stop the save from loading. It was not tested on a console. FreeGarage backs up first, and you can restore from Settings.',
    render: d => {
      if (bad(d)) return bad(d);
      const stageM = (path, val) => { val == null || val === '' ? kit.clear(path) : kit.set(path, val); const any = [...kit.stage.keys()].some(k => k.startsWith('mmChar.') && k !== 'mmChar.experimental'); any ? kit.set('mmChar.experimental', true) : kit.clear('mmChar.experimental'); };
      const models = h('label', { class: 'field-col' }, h('span', { class: 'sub' }, 'Player model' + (d.modelName ? ' · now ' + d.modelName : '')),
        h('select', { 'aria-label': 'Player model', onchange: ev => stageM('mmChar.model', ev.target.value) }, h('option', { value: '' }, 'Keep'), (d.models || []).map(m => h('option', { value: m.id, selected: kit.get('mmChar.model') === m.id ? true : null }, m.name))));
      const chars = WHO.map(who => {
        const c = (d.characters || {})[who] || {};
        if (c.error) return h('div', {}, h('h3', { class: 'who' }, cap(who)), kit.problem(c.error));
        const q = h('input', { type: 'text', class: 'full', placeholder: 'Search kits to put on ' + cap(who), 'aria-label': 'Search kits' }), list = h('ul', { class: 'rows scroll360' });
        let seq = 0, timer = 0;
        const arr = k => kit.get('mmChar.' + who + '.' + k) || [];
        const flip = (k, id, on) => { const s = new Set(arr(k)); on ? s.add(id) : s.delete(id); stageM('mmChar.' + who + '.' + k, s.size ? [...s] : null); };
        const run = async () => { const my = ++seq; const r = await api('/api/wardrobe/kits?' + new URLSearchParams({ q: q.value })).catch(() => null); if (my !== seq || !r) return;
          list.replaceChildren(...r.kits.map(k => h('li', {}, h('div', { class: 'main' }, h('div', { class: 'title' }, k.n || k.id), h('div', { class: 'sub' }, k.k + (k.c ? ' · ' + k.c : ''))),
            h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: arr('add').includes(k.id) ? true : null, onchange: ev => flip('add', k.id, ev.target.checked) }), 'Add')))); };
        q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 160); }); run();
        return h('div', {}, h('h3', { class: 'who' }, cap(who), h('span', { class: 'sub' }, h('span', { class: 'num' }, (c.kits || []).length), ' kits on now')),
          (c.kits || []).length ? h('ul', { class: 'rows scroll360' }, c.kits.map(k => h('li', {}, h('span', {}, k.name || hex(k.id)), h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: arr('drop').includes(k.id) ? true : null, onchange: ev => flip('drop', k.id, ev.target.checked) }), 'Take off')))) : null, q, list);
      });
      return [models, ...chars];
    } });

  PAGES.wardrobe = () => kit.page('Wardrobe', 'Outfits, hair, nails, tattoos, character looks and model swaps.', outfits(), barber(), nails(), tattoos(), storyhair(), looks(), model());
})();
