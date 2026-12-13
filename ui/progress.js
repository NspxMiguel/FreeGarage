'use strict';
/* Progress page: the 100% checklist, every completion part, the player's numbers, the map and where you load in. */
(() => {
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const num = n => h('span', { class: 'num' }, String(n));
  /* [key, title, what it does, staged value, experimental?] one row per completion part */
  const PARTS = [
    ['compendium', 'Compendium', 'Every entry in every group', { groups: ['all'] }, false],
    ['discovery', 'Discovery', 'Every map discovery category', { categories: 'all' }, false],
    ['challenges', 'Challenges', 'Every challenge category', { categories: 'all' }, false],
    ['cheats', 'Cheats', 'Unlock every cheat', { cheats: 'all' }, true],
    ['gyms', 'Gyms', 'Every gym', { gyms: 'all' }, false],
    ['activities', 'Activity spots', 'Every spot, for Lucia', { spots: 'all', character: 'lucia' }, false],
    ['robberies', 'Robberies', 'Every robbery line', { lines: 'all' }, false],
    ['fencing', 'Fencing', 'Every fencing line', { lines: 'all' }, false],
    ['activities2', 'Activities', 'Every activity line, full', { lines: 'all', level: 'full' }, false],
    ['hoops', 'Hoops', 'Every hoop', { hoops: 'all' }, false],
    ['vehicles', 'Vehicle compendium', 'Every vehicle', { count: 'all' }, false],
    ['collectibles', 'Collectibles', 'Every collectible category', { categories: 'all' }, false],
    ['tasks', 'Optional tasks', 'Raise the counter only', { counter_only: true }, false],
    ['gangs', 'Gangs', 'Raise the counter only', { counter_only: true }, false],
    ['sidemissions', 'Side missions', 'The ones on offer', { experimental: true, tasks: 'offered' }, true],
    ['awards', 'Profile awards', 'All 54 awards', { awards: 'all' }, false],
    ['stuntDiscovery', 'Stunts in Discovery', 'Jumps, base jumps, bridges and knife flights', ['jumps', 'base', 'bridges'], false],
    ['shopIntros', 'Mod shop intros', 'Mark every intro as seen', { experimental: true, mark: 'all' }, true],
    // the last three only work (or only make sense) in some saves, so "Complete everything" leaves them out
    ['rangeRewards', 'Shooting range rewards', 'Needs all 42 courses at gold', { experimental: true, give: 'all' }, true, 'alone'],
    ['heistPrep', 'Cartel heist preparation', 'Three rigged towers and the intel, before the finale', { towers: 3, intel: true }, true, 'alone'],
    ['hideoutWatches', 'Gang hideout watches', 'Repair: takes the hideout watches out of the wardrobe', { locations: 'all' }, true, 'alone'],
  ];
  const cpath = k => 'completion.' + k;

  const checklist = () => kit.section({ id: 'checklist', title: 'Completion', sub: 'The 100% checklist and every part that can finish it', load: 'checklist', open: true, risk: 'low',
    render: d => {
      if (d && d.failed) return kit.problem(d.problem);
      const every = PARTS.filter(p => !p[5]);
      const stagedAll = () => every.every(p => kit.has(cpath(p[0])));
      const all = h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: stagedAll() ? true : null, onchange: ev => {
        every.forEach(p => { if (p[4] && !state.exp) return; ev.target.checked ? kit.stage.set(cpath(p[0]), p[3]) : kit.stage.delete(cpath(p[0])); }); kit.changed(); render(); } }),
        'Complete everything below' + (state.exp ? '' : ' (not the experimental parts)'));
      const lines = (d.lines || []);
      return [h('p', { class: 'sub' }, 'Overall ', num(Math.round((d.overall.computed || 0) * 10) / 10 + '%'), ' · ', num(d.complete + ' of ' + d.of), ' lines done'),
        h('p', { class: 'sub' }, 'The save only records the numbers. The PS5 Platinum trophy comes from the console itself when the game next saves.'),
        h('ul', { class: 'rows' }, lines.map(l => h('li', {}, h('div', { class: 'main' }, h('div', { class: 'title' }, l.label), h('div', { class: 'sub' }, l.section)),
          h('span', { class: 'num' }, (l.percent == null ? '—' : Math.round(l.percent) + '%'))))),
        h('div', { class: 'label' }, 'Finish it'), all,
        h('ul', { class: 'rows' }, PARTS.filter(p => !p[4] || state.exp).map(p => h('li', {}, h('div', { class: 'main' }, h('div', { class: 'title' }, p[1], p[4] ? kit.tag('experimental', 'warn') : null), h('div', { class: 'sub' }, p[2])),
          kit.check('Complete', cpath(p[0]), p[3]))))];
    } });

  /* --- the player's numbers --------------------------------------------- */
  const numField = (label, path, min, max, ph) => h('label', { class: 'field-col' }, h('span', { class: 'sub' }, label),
    h('input', { type: 'number', class: 'small-in', min: String(min), max: String(max), placeholder: ph || '', value: kit.get(path) != null ? kit.get(path) : '', 'aria-label': label,
      onchange: ev => { const v = ev.target.value; v === '' ? kit.clear(path) : kit.set(path, Math.max(min, Math.min(max, Math.floor(Number(v))))); } }));
  const player = () => kit.section({ id: 'player', title: 'Player', sub: 'Time of day, health, armour, Lucia\'s meter and skills, relationship', load: null, risk: 'experimental',
    render: () => [h('div', { class: 'grid2 fields' }, numField('Hour (0–23)', 'world.time.hour', 0, 23), numField('Minute (0–59)', 'world.time.minute', 0, 59)),
      h('ul', { class: 'rows' },
        h('li', {}, h('span', {}, 'Health to full'), kit.check('Fill', 'world.health', 'full')),
        h('li', {}, h('span', {}, 'Armour to full'), kit.check('Fill', 'world.armour', 'full')),
        h('li', {}, h('span', {}, 'Lucia\'s special meter full'), kit.check('Fill', 'world.lucia.meter', 'full')),
        h('li', {}, h('span', {}, 'Lucia\'s skills at 99'), kit.check('Set', 'world.lucia.skills', 99)),
        h('li', {}, h('span', {}, 'Body armour for Lucia'), kit.check('Give', 'world.lucia.vest', true))),
      h('div', { class: 'grid2 fields' }, numField('Relationship (0–100)', 'world.relationship', 0, 100), numField('Lucia\'s criminal profile (-100 to 100)', 'world.lucia.profile', -100, 100))] });

  /* --- levels and capacity ---------------------------------------------- */
  const levels = () => kit.section({ id: 'levels', title: 'Levels and capacity', sub: 'Muscle, cardio, focus, and the four capacity bars', load: null, risk: 'experimental',
    render: () => ['lucia', 'jason'].map(who => h('div', {}, h('h3', { class: 'who' }, cap(who)),
      h('div', { class: 'grid2 fields' }, ['muscle', 'cardio', 'focus'].map(a => numField(cap(a) + ' (0–' + (a === 'muscle' && who === 'lucia' ? 4 : 3) + ')', 'world.levels.' + who + '.' + a, 0, a === 'muscle' && who === 'lucia' ? 4 : 3))),
      h('div', { class: 'grid2 fields' }, ['healthmax', 'staminamax', 'meleestaminamax', 'specialabilitymax'].map(c => numField(c.replace('max', ' bar').replace('melee', 'melee '), 'world.growth.' + who + '.' + c, 0, 500, 'keep')))
    )) });

  /* --- the map, radio, phone, news --------------------------------------- */
  const world = () => kit.section({ id: 'world', title: 'Map, radio, phone and news', sub: 'Clear the fog, unlock radio stations, read every article', load: null, risk: 'experimental',
    render: () => h('ul', { class: 'rows' },
      h('li', {}, h('div', { class: 'main' }, h('div', { class: 'title' }, 'Reveal the whole map'), h('div', { class: 'sub' }, 'Clears the fog everywhere the game knows about')), kit.check('Reveal', 'world.fog', 'known')),
      h('li', {}, h('div', { class: 'main' }, h('div', { class: 'title' }, 'Unlock every music station')), kit.check('Unlock', 'world.radio', { unlock: 'music' })),
      h('li', {}, h('div', { class: 'main' }, h('div', { class: 'title' }, 'Unlock every station and the vault')), kit.check('Unlock', 'world.radio', { unlock: 'all', vault: true })),
      h('li', {}, h('div', { class: 'main' }, h('div', { class: 'title' }, 'Mark every news article read')), kit.check('Mark read', 'world.news', { read: 'all' })))
  });

  /* --- teleport ---------------------------------------------------------- */
  const teleport = () => kit.section({ id: 'teleport', title: 'Where you load in', sub: 'Pick a spot, or type coordinates; the game puts you there next time you load', load: null, risk: 'experimental',
    gate: 'Loading in at a bad spot can drop you under the map or inside a wall. Pick spots from the list; custom coordinates are on you. FreeGarage backs up first.',
    render: () => {
      const q = h('input', { type: 'text', class: 'full', placeholder: 'Search spots (diner, port, bridge)', 'aria-label': 'Search spots' });
      const area = h('select', { 'aria-label': 'Area' }, h('option', { value: '' }, 'Every area'));
      const list = h('ul', { class: 'rows scroll360' }), count = h('p', { class: 'sub' });
      let seq = 0, timer = 0;
      const picked = () => (kit.get('world.teleport') || {}).spot;
      const run = async () => { const my = ++seq; const r = await api('/api/teleport/spots?' + new URLSearchParams({ q: q.value, area: area.value })).catch(() => null); if (my !== seq || !r) return;
        if (area.options.length === 1) r.areas.forEach(a => area.append(h('option', { value: a }, a)));
        count.textContent = r.total + ' spots' + (r.total > r.spots.length ? ', showing the first ' + r.spots.length : '');
        list.replaceChildren(...r.spots.map(s => h('li', {}, h('div', { class: 'main' }, h('div', { class: 'title' }, s.what), h('div', { class: 'sub' }, s.area + ' · ' + s.kind)),
          h('label', { class: 'switch' }, h('input', { type: 'radio', name: 'tp', checked: picked() === s.id ? true : null, onchange: () => kit.set('world.teleport', { spot: s.id }) }), 'Go here')))); };
      q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 160); }); area.addEventListener('change', run); run();
      const c = k => { const t = kit.get('world.teleport'); return t && t.custom ? t.custom[k] : ''; };
      const setC = (k, v) => { const o = { x: c('x'), y: c('y'), z: c('z') }; o[k] = v === '' ? '' : Number(v); const ok = ['x', 'y', 'z'].every(a => o[a] !== '' && Number.isFinite(o[a])); ok ? kit.set('world.teleport', { custom: o }) : kit.clear('world.teleport'); };
      return [h('div', { class: 'grid2 fields' }, q, area), count, list, h('div', { class: 'label' }, 'Or your own coordinates'),
        h('div', { class: 'grid2 fields' }, ['x', 'y', 'z'].map(k => h('label', { class: 'field-col' }, h('span', { class: 'sub' }, k.toUpperCase()), h('input', { type: 'number', class: 'small-in', step: 'any', value: c(k), 'aria-label': k, onchange: ev => setC(k, ev.target.value) })))),
        h('p', { class: 'sub' }, 'The ground map is not bundled, so FreeGarage cannot check that a spot is on solid ground.')];
    } });

  /* --- contacts, story fixes and social posts: lists come from the save --- */
  const keyOf = x => x.key || x.id;
  const listSection = (id, title, sub, load, pick, path, mk) => kit.section({ id, title, sub, load, risk: 'experimental',
    render: d => {
      if (d && d.failed) return kit.problem(d.problem);
      if (d.problem) return kit.problem(d.problem);
      const rows = pick(d);
      if (!rows.length) return h('p', { class: 'sub' }, 'Nothing to put back in this save.');
      const cur = () => kit.get(path) || (mk.array ? [] : {});
      const flip = (k, on) => { if (mk.array) { const s = new Set(cur()); on ? s.add(k) : s.delete(k); s.size ? kit.set(path, [...s]) : kit.clear(path); } else { const o = { ...cur() }; on ? o[k] = true : delete o[k]; Object.keys(o).length ? kit.set(path, o) : kit.clear(path); } };
      const on = k => mk.array ? cur().includes(k) : !!cur()[k];
      return h('ul', { class: 'rows' }, rows.map(r => h('li', {}, h('div', { class: 'main' }, h('div', { class: 'title' }, r.name || r.label || keyOf(r)), h('div', { class: 'sub' }, mk.sub(r))),
        h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: on(keyOf(r)) ? true : null, onchange: ev => flip(keyOf(r), ev.target.checked) }), mk.verb))));
    } });
  const contacts = () => listSection('contacts', 'Phone contacts', 'Put back contacts the phone lost', 'phonecontacts', d => d.restore || [], 'world.contacts.restore', { array: true, verb: 'Put back', sub: r => (r.phones || []).join(', ') });
  const fixes = () => listSection('storyfixes', 'Story fixes', 'Unstick a mission the game left half-done', 'storyfixes', d => (d.fixes || []).filter(f => f.canFix), 'completion.storyFixes', { verb: 'Fix', sub: f => f.state || '' });
  const posts = () => listSection('socialposts', 'Missed social posts', 'Bring back posts you missed', 'socialposts', d => (d.events || []).filter(e => e.canReoffer), 'completion.missedEvents', { verb: 'Re-offer', sub: e => e.state || '' });

  PAGES.progress = () => kit.page('Progress', 'Completion, levels, the map and where you load in.', checklist(), player(), levels(), world(), contacts(), teleport(), fixes(), posts());
})();
