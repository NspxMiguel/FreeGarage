'use strict';
/* Garage extras (experimental): replace a car, move a car, renumber records, remove the tracker. Staged under 'garage.<key>'. */
(() => {
  const arr = k => kit.get('garage.' + k) || [];
  const put = (k, a) => { a.length ? kit.set('garage.' + k, a) : kit.clear('garage.' + k); };
  const upsert = (k, key, entry) => { const a = arr(k).filter(x => x.key !== key); if (entry) a.push(entry); put(k, a); };
  const find = (k, key) => arr(k).find(x => x.key === key);

  PAGES.garageExtra = (g, { repaint, repaintCount }) => {
    if (!state.exp) return h('p', { class: 'sub top12' }, 'Turn on experimental changes above to replace or move cars, renumber records and remove the tracker.');
    const cars = g.vehicles.filter(v => v.key);
    const after = () => { repaintCount(); };
    const move = () => kit.section({ id: 'g-move', title: 'Move a car', sub: 'To a free spot in its own garage', load: null, risk: 'experimental',
      render: () => !cars.length ? h('p', { class: 'sub' }, 'No cars.') : h('ul', { class: 'rows' }, cars.map(v => {
        const own = g.spots.filter(s => s.free && s.property === (v.property || String(v.spotId || '').split(':')[0]));
        return h('li', {}, h('div', { class: 'main' }, h('div', { class: 'title' }, v.name || v.label || v.model), h('div', { class: 'sub' }, v.spotId || '')),
          own.length ? h('select', { 'aria-label': 'Move ' + (v.name || v.model), onchange: ev => { upsert('moves', v.key, ev.target.value ? { key: v.key, to: ev.target.value } : null); after(); } },
            h('option', { value: '' }, 'Stay'), own.map(s => h('option', { value: s.id, selected: (find('moves', v.key) || {}).to === s.id ? true : null }, s.label + ' ' + (s.index + 1)))) : h('span', { class: 'sub' }, 'no free spot'));
      })) });
    const replace = () => kit.section({ id: 'g-replace', title: 'Replace a car', sub: 'Take a car out and put another model in its spot', load: null, risk: 'experimental',
      render: () => {
        const q = h('input', { type: 'text', class: 'full', placeholder: 'Search ' + g.catalogue.length + ' vehicles', 'aria-label': 'Search vehicles' });
        const pick = h('select', { 'aria-label': 'Car to replace' }, cars.map(v => h('option', { value: v.key }, (v.name || v.label || v.model) + (v.plate ? ' · ' + v.plate : ''))));
        const list = h('ul', { class: 'rows scroll360' });
        const draw = () => { const t = q.value.trim().toLowerCase();
          list.replaceChildren(...g.catalogue.filter(c => !t || (c.label + ' ' + c.name + ' ' + c.class).toLowerCase().includes(t)).slice(0, 40).map(c => h('li', { class: 'pick-row', onclick: () => { upsert('replace', pick.value, { key: pick.value, model: c.model || c.id, record: 'auto' }); toast('Replacing with ' + c.label + '.', 'ok'); after(); repaint(); } }, h('span', {}, c.label), h('span', { class: 'sub' }, c.class)))); };
        q.addEventListener('input', draw); draw();
        const now = arr('replace');
        const out = cars.length ? [pick, q, list] : [h('p', { class: 'sub' }, 'No cars.')];
        if (now.length) out.push(h('p', { class: 'sub' }, now.length + ' replacement' + (now.length > 1 ? 's' : '') + ' ready. ', h('button', { class: 'btn quiet sm', type: 'button', onclick: () => { put('replace', []); after(); repaint(); } }, 'Undo')));
        return out;
      } });
    const tidy = () => kit.section({ id: 'g-tidy', title: 'Tidy up', sub: 'Record numbers, tracker', load: null, risk: 'experimental', render: () => h('ul', { class: 'rows' },
      h('li', {}, h('div', { class: 'main' }, h('div', { class: 'title' }, 'Renumber every car record'), h('div', { class: 'sub' }, 'Makes the numbers run 1, 2, 3 again after removals')), kit.check('Renumber', 'garage.renumber', 'all')),
      h('li', {}, h('div', { class: 'main' }, h('div', { class: 'title' }, 'Remove the tracker from every car')), kit.check('Remove', 'garage.tracker', true)),
      h('li', {}, h('div', { class: 'main' }, h('div', { class: 'title' }, 'Keep the autosave when it gets big'), h('div', { class: 'sub' }, 'Only with the tracker removal')), kit.check('Allow', 'garage.autosave', true))) });
    return [h('h2', { class: 'label top12' }, 'More garage tools'), move(), replace(), tidy()];
  };
})();
