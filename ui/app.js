'use strict';
/* FreeGarage UI: plain JavaScript, no framework, no network except this computer's own API. */
const $ = (s, r = document) => r.querySelector(s);
const state = { info: null, current: null, overview: null, view: 'home', edits: new Map(), garage: null, pend: null, open: null, exp: false };

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k));
  return el;
}
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const ERR = {
  not_a_decrypted_save: 'That file is not a decrypted GTA VI save, so it was not opened.',
  backup_failed: 'The backup could not be made, so nothing was changed.',
  verify_failed: 'The saved file did not check out, so the previous one was put back.',
  no_change: 'Nothing would change.', bad_name: 'That file name is not allowed.', too_big: 'That file is too big to be a save.',
  not_found: 'That item was not found.', console_ip_must_be_on_your_home_network: 'That address is not on a home network (10.x, 192.168.x or 172.16-31.x).',
  garlic_answer_needed: 'Pick Yes or No first.', needs_full_save: 'This save does not have what this part needs.',
};
function say(e) { return (ERR[e.code] || 'Refused (' + (e.code || 'error') + ')') + (e.detail ? ': ' + e.detail : ''); }
async function api(path, opts = {}) {
  const r = await fetch(path, opts);
  let body = null; try { body = await r.json(); } catch { /* not JSON */ }
  if (!r.ok) { const e = new Error(body && body.error || 'error'); e.code = body && body.error; e.detail = body && body.detail; throw e; }
  return body;
}
const post = (p, b) => api(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
const enc = encodeURIComponent;
function toast(msg, kind) { const t = h('div', { class: 'toast ' + (kind || '') }, msg); $('#toasts').append(t); setTimeout(() => t.remove(), 4200); }

const NAV = [['home', 'Home'], ['money', 'Money'], ['garage', 'Garage'], ['more', 'Other parts'], ['backups', 'Backups'], ['privacy', 'Privacy']];
function renderNav() {
  const ul = $('#nav'); ul.replaceChildren();
  for (const [id, label] of NAV) ul.append(h('li', {}, h('button', { type: 'button', 'aria-current': state.view === id ? 'page' : null, onclick: () => go(id) }, label)));
}
function go(v) { state.view = v; renderNav(); render(); $('#view').focus({ preventScroll: true }); window.scrollTo(0, 0); }
function noSave() {
  return h('section', { class: 'page' }, h('h1', {}, 'No save open.'), h('p', { class: 'lede' }, 'Open a decrypted save, or try the demo.'),
    h('button', { class: 'btn primary', type: 'button', onclick: () => go('home') }, 'Go to Home'));
}

async function load() {
  state.info = await api('/api/state');
  state.exp = !!(state.info.setup && state.info.setup.experimental);
  $('#version').textContent = 'v' + state.info.version;
  if (!state.current && state.info.saves.length) await openSave(state.info.saves[0], true);
  renderNav(); render();
  if (!state.info.setup) wizard();
}
async function openSave(name, quiet) {
  state.current = name; state.edits.clear(); state.garage = null; state.pend = null; state.open = null;
  state.overview = await api('/api/saves/' + enc(name) + '/overview');
  if (!quiet) { renderNav(); render(); }
}
async function useFile(file) {
  if (!file) return;
  const name = file.name.replace(/[^A-Za-z0-9._-]/g, '_').replace(/^[._-]+/, '') || 'save';
  try {
    await api('/api/saves?name=' + enc(name), { method: 'POST', body: await file.arrayBuffer() });
    state.info = await api('/api/state'); await openSave(name); toast('Opened ' + name, 'ok'); go('garage');
  } catch (e) { toast(say(e), 'err'); }
}
async function demo() {
  try { const r = await api('/api/demo', { method: 'POST' }); state.info = await api('/api/state'); await openSave(r.name); toast('Demo save ready. It is made up, not from the game.', 'ok'); go('money'); }
  catch (e) { toast(say(e), 'err'); }
}

/* ---------- setup wizard ---------- */
function wizard() {
  const m = $('#modal'); m.hidden = false;
  const a = { platform: null, garlic: null, consoleIp: '', experimental: false };
  const close = () => { m.hidden = true; m.replaceChildren(); };
  const finish = async () => {
    try {
      await post('/api/setup', { platform: a.platform, garlic: a.platform === 'ps5' ? a.garlic : undefined, consoleIp: a.platform === 'ps5-unlocked' && a.consoleIp ? a.consoleIp : undefined, experimental: a.experimental });
      state.info = await api('/api/state'); state.exp = a.experimental; close(); render(); toast('Setup saved. You can run it again from Privacy.', 'ok');
    } catch (e) { toast(say(e), 'err'); }
  };
  const frame = (n, total, title, ...body) => {
    const again = m.firstChild;
    m.replaceChildren(h('div', { class: 'glass sheet', style: again ? 'animation:none' : null, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'wz' },
      h('div', { class: 'steps' }, Array.from({ length: total }, (_, i) => h('i', { class: i < n ? 'on' : '' }))), h('h2', { id: 'wz' }, title), ...body));
    const f = $('button', m); if (f) f.focus();
  };
  const pick = (title, text, fn) => h('button', { type: 'button', onclick: fn }, h('b', {}, title), h('span', {}, text));
  const platform = () => {
    frame(1, 4, 'Where do you play?',
      h('p', { class: 'muted' }, 'This decides how FreeGarage gets your save. You can change it later.'),
      h('div', { class: 'pick' },
        pick('PS5, regular', 'A normal console. The save is encrypted for your account, so something has to decrypt it.', () => { a.platform = 'ps5'; garlic(); }),
        pick('PS5, unlocked', 'Your own jailbroken console decrypts it. Nothing leaves your home network.', () => { a.platform = 'ps5-unlocked'; consoleStep(); }),
        pick('Xbox', 'Xbox and Xbox on PC.', () => { a.platform = 'xbox'; xbox(); })),
      h('div', { class: 'row' }, h('button', { class: 'btn quiet', type: 'button', onclick: close }, 'Skip for now')));
  };
  const garlic = () => frame(2, 4, 'Use GarlicSaves?',
    h('p', { class: 'muted' }, 'GarlicSaves is an outside service that decrypts PS5 saves. If you say yes, your encrypted save and your PSN account ID are sent to garlicsaves.com. FreeGarage contacts that one address and nothing else. Your password is never typed into FreeGarage.'),
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', type: 'button', onclick: () => { a.garlic = true; safety(); } }, 'Agree'),
      h('button', { class: 'btn', type: 'button', onclick: () => { a.garlic = false; safety(); } }, 'No, I will bring a decrypted file'),
      h('button', { class: 'btn quiet', type: 'button', onclick: platform }, 'Back')));
  const consoleStep = () => {
    const ip = h('input', { type: 'text', placeholder: '192.168.1.50', value: a.consoleIp, 'aria-label': 'Console address', inputmode: 'decimal' });
    frame(2, 4, 'Your console\'s address',
      h('p', { class: 'muted' }, 'The address of your PS5 on your home network, if you know it. It must start with 10., 192.168. or 172.16 to 172.31, so it can never be an internet address. You can leave it empty and add it later.'),
      h('div', { class: 'field' }, ip),
      h('p', { class: 'note' }, h('b', {}, 'Not built yet. '), 'The unlocked-console connection is a later step. Your choice is kept for when it exists.'),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => { a.consoleIp = ip.value.trim(); safety(); } }, 'Continue'), h('button', { class: 'btn quiet', type: 'button', onclick: platform }, 'Back')));
  };
  const xbox = () => frame(2, 4, 'Xbox',
    h('p', { class: 'muted' }, 'Xbox saves are tied to your Microsoft account, and reading them would need a sign-in token that must not leave your computer. That part is not built. Until it is, you can edit a decrypted save file you bring yourself.'),
    h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: safety }, 'Continue'), h('button', { class: 'btn quiet', type: 'button', onclick: platform }, 'Back')));
  const safety = () => {
    const cb = h('input', { type: 'checkbox', id: 'exp', checked: a.experimental ? true : null });
    frame(3, 4, 'How careful should it be?',
      h('p', { class: 'muted' }, 'Money edits are tested. Many Garage, looks and model changes are marked experimental by the original author, who could not test them on a console. A wrong one can make the game refuse the save.'),
      h('label', { class: 'switch' }, cb, h('span', {}, 'Let me use experimental changes (off is safer)')),
      h('p', { class: 'note' }, h('b', {}, 'Either way: '), 'FreeGarage backs up the original before every write, refuses to write if the backup fails, and checks the result.'),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => { a.experimental = cb.checked; summary(); } }, 'Continue'), h('button', { class: 'btn quiet', type: 'button', onclick: platform }, 'Back')));
  };
  const summary = () => {
    const where = { ps5: a.garlic ? 'PS5 through GarlicSaves (garlicsaves.com is the only outside address)' : 'PS5, with a decrypted file you bring', 'ps5-unlocked': 'Your unlocked PS5, on your home network' + (a.consoleIp ? ' (' + a.consoleIp + ')' : ''), xbox: 'Xbox, with a decrypted file you bring' }[a.platform];
    frame(4, 4, 'Ready',
      h('ul', { class: 'list' }, h('li', {}, h('span', { class: 'muted' }, 'Console'), h('span', {}, where)),
        h('li', {}, h('span', { class: 'muted' }, 'Experimental changes'), h('span', {}, a.experimental ? 'Allowed' : 'Off')),
        h('li', {}, h('span', { class: 'muted' }, 'Backups'), h('span', {}, 'Always, before every write'))),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: finish }, 'Finish setup'), h('button', { class: 'btn quiet', type: 'button', onclick: platform }, 'Start over')));
  };
  platform();
}

/* ---------- views ---------- */
function viewHome() {
  const input = h('input', { type: 'file', hidden: true, onchange: ev => useFile(ev.target.files[0]) });
  const drop = h('div', { class: 'drop', tabindex: '0', role: 'button', onclick: () => input.click(),
    onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } },
    ondragover: e => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'),
    ondrop: e => { e.preventDefault(); drop.classList.remove('over'); useFile(e.dataTransfer.files[0]); } },
    h('div', {}, h('b', {}, 'Drop a decrypted save here'), h('div', { class: 'muted small' }, 'or press to choose a file. It is copied into FreeGarage\'s own folder.')), input);
  return h('section', { class: 'page' }, h('h1', {}, 'Edit your save here.'),
    h('p', { class: 'lede' }, 'Everything runs on this computer. The original is backed up before every change.'),
    h('div', { class: 'glass sheet' }, h('h2', {}, state.current ? 'Open: ' + state.current : 'Open a save'), h('div', { style: 'height:14px' }), drop,
      h('div', { style: 'height:16px' }), h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: demo }, 'Try the demo save'),
        state.current ? h('button', { class: 'btn', type: 'button', onclick: () => go('garage') }, 'Open the garage') : null)),
    state.info.saves.length > 1 ? h('div', { class: 'glass sheet' }, h('h2', {}, 'Your saves'),
      h('ul', { class: 'list' }, state.info.saves.map(n => h('li', {}, h('span', {}, n), h('button', { class: 'btn small', type: 'button', onclick: async () => { await openSave(n); go('garage'); } }, 'Open'))))) : null);
}

function viewMoney() {
  if (!state.overview) return noSave();
  const bar = h('div', { class: 'glass bar', hidden: true });
  const refresh = () => {
    const n = state.edits.size; bar.hidden = !n; bar.replaceChildren(h('span', {}, n + ' change' + (n > 1 ? 's' : '') + ' ready. A backup is made first.'),
      h('div', { class: 'row' }, h('button', { class: 'btn quiet', type: 'button', onclick: () => { state.edits.clear(); render(); } }, 'Discard'), h('button', { class: 'btn primary', type: 'button', onclick: save }, 'Save changes')));
  };
  async function save() {
    const list = [...state.edits.values()];
    try { const r = await post('/api/saves/' + enc(state.current) + '/apply', { edits: { money: list } }); state.overview = r.overview; state.edits.clear(); render(); toast('Saved. Backup ' + r.backup + ' is in Backups.', 'ok'); }
    catch (e) { toast(say(e), 'err'); }
  }
  const cards = ['Lucia', 'Jason'].map(who => h('div', { class: 'glass sheet' }, h('h2', {}, who),
    state.overview.money.filter(x => x.who === who && (x.kind === 'cash' || x.kind === 'bank')).map(item => {
      const key = item.inv + ':' + item.idx, pending = state.edits.get(key);
      const input = h('input', { type: 'number', min: '0', max: item.max || null, step: '100', value: pending ? pending.newValue : item.value, 'aria-label': who + ' ' + item.kind,
        oninput: ev => { const n = Math.max(0, Math.min(item.max || Infinity, Math.floor(Number(ev.target.value) || 0)));
          if (n === item.value) state.edits.delete(key); else state.edits.set(key, { inv: item.inv, idx: item.idx, value: item.value, newValue: n }); refresh(); } });
      return h('div', { class: 'money-row' }, h('div', { class: 'muted small' }, item.kind === 'cash' ? 'Cash in wallet' : 'Checking account'),
        h('div', { class: 'big' + (pending ? ' dirty' : '') }, usd.format(item.value)),
        item.max ? h('div', { class: 'muted small' }, 'The game holds up to ' + usd.format(item.max) + ' here.') : null,
        h('div', { class: 'field' }, input, item.max ? h('button', { class: 'btn small', type: 'button', onclick: () => { input.value = item.max; input.dispatchEvent(new Event('input')); } }, 'Max') : null));
    })));
  refresh();
  return h('section', { class: 'page' }, h('h1', {}, 'Money.'), h('p', { class: 'lede' }, 'Cash and bank for each character. Amounts above the game\'s own limit are cut back to it.'), h('div', { class: 'cols' }, cards), bar);
}

/* ---------- garage: every function the original's Garage has ---------- */
const emptyPend = () => ({ add: [], remove: new Set(), plates: new Map(), upg: new Map(), cond: new Map(), owner: new Map(), untrack: new Set(), untag: false, give: new Set() });
const vkey = v => v.key || ('guid:' + v.guid);
function pendCount(p) { return p.add.length + p.remove.size + p.plates.size + p.upg.size + p.cond.size + p.owner.size + p.untrack.size + (p.untag ? 1 : 0) + p.give.size; }
function buildChoice(p) {
  const c = { experimental: state.exp };
  if (p.add.length) c.add = p.add.map(a => ({ model: a.model, record: 'auto', ...(a.spot ? { spot: a.spot } : {}), ...(a.plate ? { plate: a.plate } : {}), ...(a.police ? { police: true } : {}) }));
  if (p.remove.size) c.remove = [...p.remove];
  if (p.plates.size) c.plates = [...p.plates].map(([key, x]) => ({ key, from: x.from, to: x.to }));
  if (p.upg.size) c.upgrades = [...p.upg].map(([key, s]) => ({ key, add: [...s] }));
  if (p.cond.size) c.condition = [...p.cond].map(([key, x]) => ({ key, ...x }));
  if (p.owner.size) c.owners = [...p.owner].map(([key, owner]) => ({ key, owner }));
  if (p.untrack.size) c.untrack = [...p.untrack];
  if (p.untag) c.untag = 'all';
  if (p.give.size) c.properties = { give: [...p.give] };
  return c;
}
function viewGarage() {
  if (!state.current) return noSave();
  const host = h('div', {}, h('p', { class: 'muted' }, 'Reading the garage…'));
  const paint = () => host.replaceChildren(garageBody());
  if (state.garage) paint();
  else api('/api/saves/' + enc(state.current) + '/feature/garage').then(g => { state.garage = g; state.pend = state.pend || emptyPend(); paint(); }).catch(e => host.replaceChildren(h('p', { class: 'note' }, say(e))));
  state.pend = state.pend || emptyPend();
  return h('section', { class: 'page' }, h('h1', {}, 'Garage.'),
    h('p', { class: 'lede' }, 'Your cars, plates, parts and properties. Pick changes, then save them all at once.'), host);
}
function garageBody() {
  const g = state.garage, p = state.pend, wrap = h('div', {}), repaint = () => { const par = wrap.parentNode; if (par) par.replaceChildren(garageBody()); };
  const expBox = h('input', { type: 'checkbox', checked: state.exp ? true : null, onchange: ev => { state.exp = ev.target.checked; repaint(); } });
  wrap.append(h('div', { class: 'row spread', style: 'margin-bottom:18px' },
    h('label', { class: 'switch' }, expBox, h('span', {}, 'Allow experimental changes')),
    h('span', { class: 'muted small' }, g.problem ? '' : (g.freeSpots + ' free spots · ' + g.itemsFree + ' item slots free'))));
  if (state.exp) wrap.append(h('p', { class: 'note', style: 'margin-bottom:18px' }, h('b', {}, 'Experimental is on. '), 'The original author could not test these on a console, and some can make the game refuse the save. Your backup is how you undo it.'));
  if (g.problem) {
    wrap.append(h('div', { class: 'glass sheet' }, h('h2', {}, 'No garage in this save'), h('p', { class: 'muted' }, 'This file has no garage FreeGarage can read (' + g.problem + '). The demo save is only a money skeleton. Open a full decrypted save to use this page. The catalogue holds ' + g.catalogue.length + ' vehicles.')));
    return wrap;
  }
  // cars
  const cars = h('div', { class: 'glass sheet' }, h('h2', {}, 'Your cars (' + g.vehicles.length + ')'));
  const flags = v => [v.where !== 'garage' ? h('span', { class: 'tag' }, v.where) : null, v.spotId ? h('span', { class: 'tag' }, v.spotId) : null, v.plate ? h('span', { class: 'tag' }, 'Plate ' + v.plate) : null,
    v.owner ? h('span', { class: 'tag' }, v.owner) : null, v.policeLook ? h('span', { class: 'tag' }, 'police') : null, v.tracked ? h('span', { class: 'tag warn' }, 'tracked') : null, v.tagged ? h('span', { class: 'tag warn' }, 'red tag') : null];
  const setOrDel = (map, k, val, on) => { if (on) map.set(k, val); else map.delete(k); };
  for (const v of g.vehicles) {
    const k = vkey(v), removed = p.remove.has(k), open = state.open === k;
    const edit = !open ? null : h('div', { class: 'edit' },
      v.plateEdit ? h('div', { class: 'field' }, h('span', { class: 'muted small' }, 'Plate'), h('input', { type: 'text', maxlength: String(g.plates.length), value: p.plates.has(k) ? p.plates.get(k).to : (v.plate || ''), 'aria-label': 'Plate',
        oninput: ev => { const t = ev.target.value.toUpperCase(); setOrDel(p.plates, k, { from: v.plate, to: t }, t && t !== v.plate); } })) : null,
      v.upgrades && v.upgrades.canAdd.length ? h('div', {}, h('span', { class: 'muted small' }, 'Add parts'), h('div', { class: 'row' }, v.upgrades.canAdd.map(id => h('label', { class: 'switch' },
        h('input', { type: 'checkbox', checked: (p.upg.get(k) || new Set()).has(id) ? true : null, onchange: ev => { const s = p.upg.get(k) || new Set(); ev.target.checked ? s.add(id) : s.delete(id); s.size ? p.upg.set(k, s) : p.upg.delete(k); repaintCount(); } }), id)))) : null,
      v.conditionEdit ? h('div', { class: 'row' }, ['repair', 'refuel', 'clean'].map(w => h('label', { class: 'switch' },
        h('input', { type: 'checkbox', checked: (p.cond.get(k) || {})[w] ? true : null, onchange: ev => { const c = { ...(p.cond.get(k) || {}) }; c[w] = ev.target.checked; (c.repair || c.refuel || c.clean) ? p.cond.set(k, c) : p.cond.delete(k); repaintCount(); } }), w[0].toUpperCase() + w.slice(1)))) : null,
      v.ownerEdit ? h('div', { class: 'field' }, h('span', { class: 'muted small' }, 'Owner'), h('select', { 'aria-label': 'Owner', onchange: ev => { setOrDel(p.owner, k, ev.target.value, ev.target.value !== v.owner); repaintCount(); } },
        ['lucia', 'jason'].map(o => h('option', { value: o, selected: (p.owner.get(k) || v.owner) === o ? true : null }, o)))) : null,
      v.trackerEdit || v.trackerExp ? h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: p.untrack.has(k) ? true : null, onchange: ev => { ev.target.checked ? p.untrack.add(k) : p.untrack.delete(k); repaintCount(); } }), 'Remove the tracker (' + (v.trackerKind || 'tracker') + ')') : null,
      !(v.plateEdit || (v.upgrades && v.upgrades.canAdd.length) || v.conditionEdit || v.ownerEdit || v.trackerEdit) ? h('span', { class: 'muted small' }, 'Nothing here can be changed for this car (' + [v.plateWhy, v.upgradeWhy, v.conditionWhy].filter(Boolean)[0] + ').') : null);
    cars.append(h('div', { class: 'car' + (removed ? ' removed' : '') },
      h('div', {}, h('h3', {}, v.label), h('div', { class: 'meta' }, flags(v))),
      h('div', { class: 'acts' }, h('button', { class: 'btn small', type: 'button', onclick: () => { state.open = open ? null : k; repaint(); } }, open ? 'Close' : 'Edit'),
        h('button', { class: 'btn small danger', type: 'button', onclick: () => { removed ? p.remove.delete(k) : p.remove.add(k); repaint(); } }, removed ? 'Keep' : 'Remove')), edit));
  }
  if (!g.vehicles.length) cars.append(h('p', { class: 'muted' }, 'No cars in this save yet.'));
  if (g.untag && g.untag.count) cars.append(h('label', { class: 'switch', style: 'margin-top:12px' }, h('input', { type: 'checkbox', checked: p.untag ? true : null, onchange: ev => { p.untag = ev.target.checked; repaintCount(); } }), 'Clear the red tag on ' + g.untag.count + ' car(s) (experimental)'));
  wrap.append(cars);
  // add a car
  const q = h('input', { type: 'text', placeholder: 'Search ' + g.catalogue.length + ' vehicles', 'aria-label': 'Search vehicles' });
  const results = h('ul', { class: 'list picker' }), form = h('div', {});
  const freeSpots = g.spots.filter(s => s.free && (state.exp || !s.experimental));
  const showList = () => {
    const t = q.value.trim().toLowerCase();
    results.replaceChildren(...g.catalogue.filter(c => !t || (c.label + ' ' + c.name + ' ' + c.class).toLowerCase().includes(t)).slice(0, 40).map(c => h('li', { onclick: () => chooseCar(c) },
      h('span', {}, c.label, ' ', h('span', { class: 'muted small' }, c.class)), h('span', { class: 'row' }, c.owned ? h('span', { class: 'tag ok' }, 'owned') : null, c.crashWarn ? h('span', { class: 'tag warn' }, 'can crash') : null))));
  };
  const chooseCar = c => {
    const spot = h('select', { 'aria-label': 'Spot' }, h('option', { value: '' }, 'First free spot'), freeSpots.map(s => h('option', { value: s.id }, s.label + ' · spot ' + (s.index + 1))));
    const plate = h('input', { type: 'text', maxlength: String(g.plates.length), placeholder: 'Plate (optional)', 'aria-label': 'Plate' });
    const police = c.policeLook ? h('label', { class: 'switch' }, h('input', { type: 'checkbox' }), 'Police look') : null;
    form.replaceChildren(h('div', { class: 'edit', style: 'margin-top:12px' }, h('b', {}, c.label), c.crashWarn ? h('p', { class: 'note' }, g.crashWarnText) : null,
      h('div', { class: 'field' }, spot, plate), police,
      h('div', { class: 'row' }, h('button', { class: 'btn primary small', type: 'button', onclick: () => { p.add.push({ model: c.model, label: c.label, spot: spot.value || null, plate: plate.value.toUpperCase() || null, police: police ? $('input', police).checked : false }); form.replaceChildren(); repaint(); } }, 'Add to the list'),
        h('button', { class: 'btn quiet small', type: 'button', onclick: () => form.replaceChildren() }, 'Cancel'))));
  };
  q.addEventListener('input', showList); showList();
  wrap.append(h('div', { class: 'glass sheet' }, h('h2', {}, 'Add a car'), h('p', { class: 'muted small' }, 'Every vehicle the game knows, with its own record so it spawns with wheels.'), h('div', { style: 'height:10px' }), q, results, form,
    p.add.length ? h('ul', { class: 'list' }, p.add.map((a, i) => h('li', {}, h('span', {}, a.label + (a.plate ? ' · ' + a.plate : '') + (a.police ? ' · police' : '')), h('button', { class: 'btn small quiet', type: 'button', onclick: () => { p.add.splice(i, 1); repaint(); } }, 'Undo')))) : null));
  // properties
  const props = g.properties.filter(x => !x.owned && (state.exp || !x.experimental) && x.garages.length);
  if (props.length) wrap.append(h('div', { class: 'glass sheet' }, h('h2', {}, 'Garages you do not own'), h('ul', { class: 'list' }, props.map(x => h('li', {}, h('span', {}, x.label, ' ', h('span', { class: 'muted small' }, x.garages.length + ' garage' + (x.garages.length > 1 ? 's' : ''))),
    h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: p.give.has(x.id) ? true : null, onchange: ev => { ev.target.checked ? p.give.add(x.id) : p.give.delete(x.id); repaintCount(); } }), 'Give'))))));
  // save bar
  const bar = h('div', { class: 'glass bar', id: 'gbar' });
  function repaintCount() { const n = pendCount(p); bar.hidden = !n; bar.replaceChildren(h('span', {}, n + ' change' + (n === 1 ? '' : 's') + ' ready. A backup is made first.'),
    h('div', { class: 'row' }, h('button', { class: 'btn quiet', type: 'button', onclick: () => { state.pend = emptyPend(); state.open = null; repaint(); } }, 'Discard'), h('button', { class: 'btn primary', type: 'button', onclick: saveGarage }, 'Save changes'))); }
  async function saveGarage() {
    try {
      const r = await post('/api/saves/' + enc(state.current) + '/apply', { edits: { garage: buildChoice(p) } });
      state.pend = emptyPend(); state.open = null; state.garage = await api('/api/saves/' + enc(state.current) + '/feature/garage'); state.overview = r.overview;
      render(); toast('Saved. Backup ' + r.backup + ' is in Backups.', 'ok');
    } catch (e) { toast(say(e), 'err'); }
  }
  repaintCount(); wrap.append(bar);
  return wrap;
}

function viewMore() {
  if (!state.current) return noSave();
  const host = h('div', { class: 'glass sheet' }, h('p', { class: 'muted' }, 'Reading your save…'));
  api('/api/saves/' + enc(state.current) + '/features').then(r => {
    host.replaceChildren(h('h2', {}, 'What this save can use'), h('p', { class: 'note', style: 'margin:12px 0' }, h('b', {}, 'Heads up. '), r.note),
      h('ul', { class: 'list' }, r.features.map(f => h('li', {}, h('div', {}, h('div', {}, f.title), h('div', { class: 'muted small' }, f.status === 'ready' ? 'Readable. Its page is not built yet.' : 'This save does not have what it needs (' + f.problem + ').')),
        h('div', { class: 'row' }, h('span', { class: 'tag warn' }, f.risk || 'experimental'), h('span', { class: 'tag' }, f.status === 'ready' ? 'ready' : 'needs a full save'))))));
  }).catch(e => host.replaceChildren(h('p', {}, say(e))));
  return h('section', { class: 'page' }, h('h1', {}, 'Other parts.'), h('p', { class: 'lede' }, 'Wardrobe, looks, levels and more. Each says if it fits your save and how risky it is.'), host);
}

function viewBackups() {
  if (!state.current) return noSave();
  const host = h('div', { class: 'glass sheet' }, h('p', { class: 'muted' }, 'Loading…'));
  api('/api/saves/' + enc(state.current) + '/backups').then(r => {
    host.replaceChildren(h('h2', {}, 'Backups of ' + state.current), h('p', { class: 'muted' }, 'Made before every change and every restore. FreeGarage never overwrites or deletes them.'),
      r.backups.length ? h('ul', { class: 'list' }, r.backups.map(b => h('li', {}, h('div', {}, h('div', {}, new Date(b.time * 1000).toLocaleString()), h('div', { class: 'muted small' }, b.id + ' · ' + b.size + ' bytes')),
        h('button', { class: 'btn small', type: 'button', onclick: async () => { try { const x = await post('/api/saves/' + enc(state.current) + '/restore', { id: b.id }); state.overview = x.overview; state.garage = null; toast('Restored. What you had before is in the list too.', 'ok'); render(); } catch (e) { toast(say(e), 'err'); } } }, 'Restore'))))
        : h('p', { class: 'note', style: 'margin-top:12px' }, 'No backups yet. The first one is made when you save a change.'));
  }).catch(e => host.replaceChildren(h('p', {}, say(e))));
  return h('section', { class: 'page' }, h('h1', {}, 'Undo anything.'), h('p', { class: 'lede' }, 'Every change can be taken back.'), host);
}

function viewPrivacy() {
  const c = state.info.consent, s = state.info.setup;
  const label = { ps5: 'PS5', 'ps5-unlocked': 'Unlocked PS5', xbox: 'Xbox' };
  return h('section', { class: 'page' }, h('h1', {}, 'What leaves this computer.'), h('p', { class: 'lede' }, 'Right now: nothing. No telemetry, no updater, no server of ours.'),
    h('div', { class: 'glass sheet' }, h('h2', {}, 'Your setup'),
      h('ul', { class: 'list' }, h('li', {}, h('span', { class: 'muted' }, 'Console'), h('span', {}, s ? label[s.platform] : 'Not chosen')),
        h('li', {}, h('span', { class: 'muted' }, 'GarlicSaves'), h('span', {}, c && c.mode === 'garlic' && c.agree ? 'Agreed' : 'Not used')),
        h('li', {}, h('span', { class: 'muted' }, 'Experimental changes'), h('span', {}, s && s.experimental ? 'Allowed' : 'Off'))),
      h('div', { style: 'height:12px' }), h('button', { class: 'btn', type: 'button', onclick: wizard }, 'Run setup again'),
      h('p', { class: 'note', style: 'margin-top:14px' }, h('b', {}, 'Not built yet. '), 'Fetching a save from a console is a later step, so no connection is made in any mode today.')),
    h('div', { class: 'glass sheet' }, h('h2', {}, 'The only outside address FreeGarage may ever use'),
      h('ul', { class: 'list' }, state.info.allowedHosts.map(x => h('li', {}, h('code', {}, x), h('span', { class: 'tag' }, c && c.mode === 'garlic' && c.agree ? 'allowed' : 'blocked')))),
      h('p', { class: 'muted small' }, 'Only if you choose GarlicSaves and press Agree. Nothing else is ever contacted.')));
}
function render() { const v = $('#view'); v.replaceChildren(({ home: viewHome, money: viewMoney, garage: viewGarage, more: viewMore, backups: viewBackups, privacy: viewPrivacy }[state.view] || viewHome)()); }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) { $('#modal').hidden = true; $('#modal').replaceChildren(); } });
load().catch(e => { $('#view').replaceChildren(h('p', { class: 'note' }, 'FreeGarage could not start: ' + (e.message || e))); });
