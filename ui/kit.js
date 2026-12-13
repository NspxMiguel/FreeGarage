'use strict';
/* Shared pieces for the pages that edit a save: read a part, stage changes, one Save bar, one backup per Save. */
const PAGES = {};   // page id -> () => Element ; each page file registers itself here

const kit = {
  cache: new Map(),          // 'save|part' -> data
  stage: new Map(),          // 'completion.gyms' -> value  (a dotted path into the edits object)
  listeners: new Set(),
  ack: new Set(),            // sections whose loud warning was acknowledged this session

  /** Read one engine part for the open save. Never throws: a part that cannot read this save comes back as {problem}. */
  async part(id, fresh) {
    const key = state.current + '|' + id;
    if (!fresh && kit.cache.has(key)) return kit.cache.get(key);
    let data;
    try { data = await api('/api/saves/' + enc(state.current) + '/feature/' + enc(id)); }
    catch (e) { data = { problem: e.detail || e.code || 'unreadable', failed: true }; }
    kit.cache.set(key, data);
    return data;
  },
  forget() { kit.cache.clear(); },

  has: p => kit.stage.has(p),
  get: p => kit.stage.get(p),
  set(p, v) { kit.stage.set(p, v); kit.changed(); },
  clear(p) { kit.stage.delete(p); kit.changed(); },
  toggle(p, v) { kit.stage.has(p) ? kit.stage.delete(p) : kit.stage.set(p, v); kit.changed(); },
  discard() { kit.stage.clear(); kit.changed(); },
  changed() { for (const f of kit.listeners) f(); },

  /** The edits object the staged paths add up to: {'completion.gyms': x} -> {completion: {gyms: x}}. */
  edits() {
    const out = {};
    for (const [path, v] of kit.stage) {
      const keys = path.split('.'); let o = out;
      keys.slice(0, -1).forEach(k => { o = o[k] = o[k] || {}; });
      o[keys[keys.length - 1]] = v;
    }
    return out;
  },

  async save() {
    const edits = kit.edits();
    try {
      const r = await post('/api/saves/' + enc(state.current) + '/apply', { edits });
      kit.stage.clear(); kit.forget(); state.overview = r.overview; state.garage = null;
      kit.changed(); render();
      toast('Saved. Backup ' + r.backup + ' is in Settings.', 'ok');
      return r;
    } catch (e) { toast(say(e), 'err'); }
  },

  /** The floating Save bar. Put one at the end of a page; it shows itself when something is staged. */
  bar() {
    const el = h('div', { class: 'glass bar', hidden: true });
    const paint = () => {
      if (!el.isConnected && el.dataset.live) { kit.listeners.delete(paint); return; }
      const n = kit.stage.size; el.hidden = !n; el.dataset.live = '1';
      el.replaceChildren(h('span', {}, n + ' change' + (n === 1 ? '' : 's') + ' ready'),
        h('div', { class: 'act' }, h('button', { class: 'btn quiet', type: 'button', onclick: () => { kit.discard(); render(); } }, 'Discard'),
          h('button', { class: 'btn primary', type: 'button', onclick: () => kit.save() }, 'Save')));
    };
    kit.listeners.add(paint); paint();
    return el;
  },

  tag: (text, kind) => h('span', { class: 'tag ' + (kind || '') }, text),
  riskTag: r => r === 'experimental' ? kit.tag('experimental', 'warn') : r ? kit.tag(r) : null,
  note: (...kids) => h('p', { class: 'note' }, ...kids),
  loud: (...kids) => h('p', { class: 'note loud' }, ...kids),
  problem(p) { return h('p', { class: 'note' }, 'This save has no data for this part (' + p + '). A full decrypted save is needed.'); },

  /**
   * A collapsible section that reads its part the first time it opens.
   *   id: stable key, title, sub: one line, load: part id | [part ids] | null, risk: 'experimental' | ...,
   *   gate: a loud warning that must be ticked before the body shows,
   *   render(data, ctx): Element | Element[]   (data is one result, or an array of results for several load ids)
   * ctx = { refresh() } re-renders the body after a staged change.
   */
  section({ id, title, sub, load, risk, gate, render: draw, open }) {
    const body = h('div', { class: 'sec-body' }), head = h('button', { type: 'button', class: 'sec-head', 'aria-expanded': 'false' });
    const wrap = h('section', { class: 'sec' }, head, body);
    let loaded = false;
    head.append(h('span', { class: 'sec-title' }, title, sub ? h('span', { class: 'sub' }, sub) : null), kit.riskTag(risk));
    const fill = async () => {
      if (gate && !kit.ack.has(id)) {
        const cb = h('input', { type: 'checkbox', onchange: e => { if (e.target.checked) { kit.ack.add(id); fill(); } } });
        body.replaceChildren(kit.loud(h('b', {}, 'Read this first. '), gate), h('label', { class: 'switch' }, cb, 'I understand. FreeGarage backs up the save before it writes.'));
        return;
      }
      body.replaceChildren(h('p', { class: 'sub' }, 'Reading your save…'));
      const ids = [].concat(load || []);
      const data = await Promise.all(ids.map(i => kit.part(i)));
      const one = !Array.isArray(load);
      try {
        const out = draw(one ? data[0] : data, { refresh: fill });
        body.replaceChildren(...[].concat(out).flat(Infinity).filter(x => x != null && x !== false));
      } catch (e) { body.replaceChildren(kit.note('This part could not be shown for this save (' + (e.message || e) + ').')); }
    };
    const toggle = () => {
      const on = head.getAttribute('aria-expanded') !== 'true';
      head.setAttribute('aria-expanded', String(on)); body.hidden = !on;
      if (on && !loaded) { loaded = true; fill(); }
    };
    head.addEventListener('click', toggle); body.hidden = true;
    if (open) toggle();
    return wrap;
  },

  /** A checkbox row bound to a staged path. */
  check(label, path, value, extra) {
    return h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: kit.has(path) ? true : null, onchange: () => kit.toggle(path, value) }), label, extra || null);
  },
  /** A page shell: title, lede, content, and the Save bar. */
  page(title, lede, ...content) {
    if (!state.current) return noSave();
    return h('section', { class: 'page' }, h('h1', {}, title), h('p', { class: 'lede' }, lede), catalogueNote(), ...content, kit.bar());
  },
};
