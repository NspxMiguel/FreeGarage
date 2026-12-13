'use strict';
/* Gear page: consumables, guns, ammo, weapon parts, the item catalogue, inventory repair. Everything is staged in kit and
   saved by the bar, one backup per Save. */
(() => {
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const num = n => h('span', { class: 'num' }, String(n));

  /** One block per character; a character the save cannot read says why and offers nothing. */
  function perChar(data, draw) {
    if (!data || data.failed) return kit.problem(data ? data.problem : 'unreadable');
    const blocks = (data.characters || []).map(c => c.problem
      ? h('div', {}, h('h3', { class: 'who' }, c.name || cap(c.key)), kit.problem(c.problem))
      : h('div', {}, h('h3', { class: 'who' }, c.name || cap(c.key), c.itemsFree != null ? h('span', { class: 'sub' }, num(c.itemsFree), ' item slots free') : null), draw(c)));
    return blocks.length ? blocks : kit.problem('nothing readable');
  }
  /** Check list that stages an array of ids at `path`. */
  function pickList(rows, path, label, sub) {
    const cur = () => kit.get(path) || [];
    return h('ul', { class: 'rows' }, rows.map(r => h('li', {},
      h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: Array.isArray(kit.get(path)) && cur().includes(r.id) ? true : null,
        onchange: ev => { const s = new Set(cur()); ev.target.checked ? s.add(r.id) : s.delete(r.id); s.size ? kit.set(path, [...s]) : kit.clear(path); } }),
        pic('weapons', r.name), h('span', {}, label(r), sub ? h('span', { class: 'sub' }, sub(r)) : null)))));
  }
  const allToggle = (text, path, count) => kit.check(text + (count != null ? ' (' + count + ')' : ''), path, 'all');

  const consumables = () => kit.section({ id: 'consumables', title: 'Consumables', sub: 'Adrenaline, cigarettes and the rest, up to what a character can carry', load: 'consumables', risk: 'experimental',
    render: (d, ctx) => perChar(d, c => {
      const path = 'consumables.' + c.key;
      const all = kit.get(path) === 'all';
      const cur = () => { const v = kit.get(path); return v && v !== 'all' ? v : {}; };
      const put = (id, v) => { const o = { ...cur() }; v == null ? delete o[id] : o[id] = v; Object.keys(o).length ? kit.set(path, o) : kit.clear(path); ctx.refresh(); };
      return [h('div', { class: 'row' }, kit.check('Set every one to the most', path, 'all', null)),
        h('ul', { class: 'rows' }, c.consumables.filter(x => !x.experimental || state.exp).map(x => h('li', {},
          h('div', { class: 'main' }, h('div', { class: 'title' }, x.label, x.experimental ? kit.tag('never seen in a save', 'warn') : null), h('div', { class: 'sub num' }, x.value + ' of ' + x.max)),
          all ? h('span', { class: 'sub' }, 'to ' + x.max) : h('div', { class: 'act' },
            h('input', { type: 'number', class: 'small-in', min: '0', max: String(x.max), value: cur()[x.id] != null && cur()[x.id] !== 'max' ? cur()[x.id] : x.value, 'aria-label': x.label,
              onchange: ev => { const n = Math.max(0, Math.min(x.max, Math.floor(Number(ev.target.value) || 0))); n === x.value ? put(x.id, null) : put(x.id, n); } }),
            h('button', { class: 'btn sm', type: 'button', disabled: x.state === 'full' ? true : null, onclick: () => put(x.id, 'max') }, 'Max')))))];
    }) });

  const ammo = () => kit.section({ id: 'ammo', title: 'Ammo', sub: 'Ammo types a character does not carry yet', load: 'ammo', risk: 'experimental',
    render: d => perChar(d, c => c.missing.length ? [kit.check('Add every ordinary type (not the special or non-lethal ones)', 'missingAmmo.' + c.key, 'all'),
      pickList(c.missing, 'missingAmmo.' + c.key, r => r.label || r.name, r => (r.special ? 'special · ' : '') + (r.nonLethal ? 'non-lethal · ' : '') + 'full load ' + r.full)] : h('p', { class: 'sub' }, 'Already carries every ammo type.')) });

  const guns = () => kit.section({ id: 'guns', title: 'Guns', sub: 'Guns, finishes, extra parts and standout weapons', load: 'guns', risk: 'experimental',
    render: d => {
      const out = perChar(d, c => {
        const k = c.key, rows = [];
        rows.push(c.offered.length ? [h('div', { class: 'label' }, 'Guns to add · ' + c.offered.length), kit.check('Add all of them', 'guns.' + k, 'all'),
          pickList(c.offered, 'guns.' + k, r => r.label, r => r.kind + (r.thrown ? ' · thrown' : ''))] : h('p', { class: 'sub' }, 'Owns every gun that can be added safely.'));
        if (state.exp && c.experimental.length) rows.push(h('div', { class: 'label' }, 'Experimental guns'), pickList(c.experimental, 'guns.experimental.' + k, r => r.label, r => r.kind));
        if (c.variants && c.variants.length) rows.push(h('div', { class: 'label' }, 'Weapon variants'), kit.check('Add every missing variant', 'guns.variants.' + k, 'all', null),
          h('p', { class: 'sub' }, c.variants.length + ' variants are missing.'));
        if (c.legendary && c.legendary.length) rows.push(h('div', { class: 'label' }, 'Legendary finishes'), pickList(c.legendary, 'guns.legendary.' + k, r => r.label, r => r.gunLabel + (r.withGun ? ' · adds the gun too' : '') + (r.experimental ? ' · experimental' : '')));
        return rows;
      });
      const all = [].concat(out);
      if (d && !d.failed) all.push(h('div', { class: 'label' }, 'Everything'), h('div', { class: 'grid2' }, kit.check('Mark every weapon and finish as discovered', 'guns.discover', true), kit.check('Standout weapons, both characters', 'guns.standout', 'all'),
        state.exp ? kit.check('Complete: every gun, finish and part (experimental)', 'guns.complete', true) : null));
      return all;
    } });

  const parts = () => kit.section({ id: 'gunparts', title: 'Weapon parts', sub: 'Put a gun back to its standard parts', load: 'guns', risk: 'experimental',
    render: d => perChar(d, c => c.owned.length ? h('ul', { class: 'rows' }, c.owned.map(r => h('li', {}, h('span', { class: 'title' }, r.label, h('span', { class: 'sub' }, r.kind)),
      h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: (kit.get('gunGear.reset') || []).some(x => x.owner === c.key && x.gun === r.id) ? true : null,
        onchange: ev => { const cur = (kit.get('gunGear.reset') || []).filter(x => !(x.owner === c.key && x.gun === r.id)); if (ev.target.checked) cur.push({ owner: c.key, gun: r.id }); cur.length ? kit.set('gunGear.reset', cur) : kit.clear('gunGear.reset'); } }), 'Reset'))))
      : h('p', { class: 'sub' }, 'No guns to reset.')) });

  /* the catalogue: searched on the server, a screenful at a time */
  const catalogue = () => kit.section({ id: 'items', title: 'Item catalogue', sub: 'Clothes, accessories, cosmetics, hair, tattoos, weapons, parts and camos', load: null, risk: 'experimental',
    render: () => {
      const q = h('input', { type: 'text', class: 'full', placeholder: 'Search by name', 'aria-label': 'Search items' });
      const cat = h('select', { 'aria-label': 'Category' }, h('option', { value: '' }, 'Every category'));
      const who = h('select', { 'aria-label': 'For' }, h('option', { value: '' }, 'Either character'), h('option', { value: 'L' }, 'Lucia'), h('option', { value: 'J' }, 'Jason'));
      const list = h('ul', { class: 'rows' }), count = h('p', { class: 'sub' }), staged = h('div', {});
      let timer = 0, seq = 0;
      const drawStaged = () => {
        const a = kit.get('items.add') || [];
        staged.replaceChildren(a.length ? h('div', {}, h('div', { class: 'label' }, 'To be added · ' + a.length), h('ul', { class: 'rows' }, a.map((x, i) => h('li', {}, h('span', {}, x.label, h('span', { class: 'sub' }, cap(x.owner))),
          h('button', { class: 'btn sm quiet', type: 'button', onclick: () => { const n = a.filter((_, j) => j !== i); n.length ? kit.set('items.add', n) : kit.clear('items.add'); drawStaged(); } }, 'Remove'))))) : '');
      };
      const stage = (it, owner, gun) => { const a = [...(kit.get('items.add') || [])]; if (a.some(x => x.item === it.id && x.owner === owner && x.gun === gun)) return;
        a.push({ owner, item: it.id, label: it.name, ...(gun ? { gun } : {}) }); kit.set('items.add', a); drawStaged(); };
      const run = async () => {
        const my = ++seq;
        const r = await api('/api/items/search?' + new URLSearchParams({ q: q.value, cat: cat.value, who: who.value })).catch(() => null);
        if (my !== seq || !r) return;
        if (cat.options.length === 1) r.categories.forEach(c => cat.append(h('option', { value: c }, cap(c))));
        count.textContent = r.total + ' match' + (r.total === 1 ? '' : 'es') + (r.total > r.shown ? ', showing the first ' + r.shown : '');
        list.replaceChildren(...r.items.map(it => {
          const gunSel = it.guns.length ? h('select', { 'aria-label': 'For which gun' }, it.guns.map(g => h('option', { value: g.id }, g.name))) : null;
          const btn = (key, lab) => h('button', { class: 'btn sm', type: 'button', onclick: () => stage(it, key, gunSel ? gunSel.value : null) }, lab);
          const who1 = it.who === 'J' ? 'jason' : it.who === 'L' ? 'lucia' : null;
          return h('li', {}, pic('clothes', it.id, who1) || pic('hair', it.id, who1), h('div', { class: 'main' }, h('div', { class: 'title' }, it.name), h('div', { class: 'sub' }, it.cat + ' · ' + it.kind + (it.tags.includes('story') ? ' · story item' : '') + (it.tags.includes('edited') ? ' · edited saves only' : ''))),
            h('div', { class: 'act' }, gunSel, it.who.includes('L') ? btn('lucia', 'Lucia') : null, it.who.includes('J') ? btn('jason', 'Jason') : null));
        }));
      };
      [q, cat, who].forEach(el => el.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 160); }));
      run(); drawStaged();
      return [h('p', { class: 'sub' }, 'Items a character already has are skipped. Story items added before their mission can clash with it.'), h('div', { class: 'filters' }, q, cat, who), count, list, staged];
    } });

  const repair = () => kit.section({ id: 'fixinv', title: 'Repair an inventory', sub: 'Only for a character the other parts refuse as damaged', load: null, risk: 'experimental', gate: 'This rewrites a character\'s inventory table. Use it only when a part above says the inventory is damaged.',
    render: () => h('div', { class: 'grid2' }, ['lucia', 'jason'].map(w => h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: (kit.get('fixInventory.characters') || []).includes(w) ? true : null,
      onchange: ev => { const s = new Set(kit.get('fixInventory.characters') || []); ev.target.checked ? s.add(w) : s.delete(w); s.size ? kit.set('fixInventory.characters', [...s]) : kit.clear('fixInventory.characters'); } }), 'Repair ' + cap(w) + '\'s inventory'))) });

  PAGES.gear = () => kit.page('Gear', 'What the characters carry: consumables, guns, ammo, clothes and more.', consumables(), guns(), ammo(), parts(), catalogue(), repair());
})();
