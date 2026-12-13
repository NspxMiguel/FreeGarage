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
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k));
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
function say(e) { return (e.code === 'open_your_save' ? 'Open your own save first' : ERR[e.code] || 'Refused (' + (e.code || 'error') + ')') + (e.detail ? ': ' + e.detail : ''); }
async function api(path, opts = {}) {
  const r = await fetch(path, opts);
  let body = null; try { body = await r.json(); } catch { /* not JSON */ }
  if (!r.ok) { const e = new Error(body && body.error || 'error'); e.code = body && body.error; e.detail = body && body.detail; throw e; }
  return body;
}
const post = (p, b) => api(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
const enc = encodeURIComponent;
function toast(msg, kind) { const t = h('div', { class: 'toast ' + (kind || '') }, msg); $('#toasts').append(t); setTimeout(() => t.remove(), 4200); }

const NAV = [['home', 'Home', 'M4 11l8-7 8 7v8a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1z'], ['money', 'Money', 'M3 7h18v10H3zM12 9.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z'],
  ['garage', 'Garage', 'M4 14l2-5a2 2 0 012-1.4h8A2 2 0 0118 9l2 5v4h-3v-2H7v2H4zM7.5 14h.01M16.5 14h.01'],
  ['wardrobe', 'Wardrobe', 'M9 4l-5 3 2 3 2-1v11h8V9l2 1 2-3-5-3a3 3 0 01-6 0z'],
  ['gear', 'Gear', 'M4 8h16v10H4zM9 8V6h6v2M4 13h16'],
  ['progress', 'Progress', 'M4 18V9M10 18V5M16 18v-7M22 18H2'],
  ['share', 'Share', 'M12 4v11M8 8l4-4 4 4M5 13v6h14v-6'],
  ['settings', 'Settings', 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12a7 7 0 00-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 00-2-1.2L14 3h-4l-.6 2.6a7 7 0 00-2 1.2l-2.3-.9-2 3.4 2 1.5A7 7 0 005 12a7 7 0 00.1 1.2l-2 1.5 2 3.4 2.3-.9a7 7 0 002 1.2L10 21h4l.6-2.6a7 7 0 002-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z']];
function icon(d) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.append(p); return s; }
function renderNav() {
  const ul = $('#nav'); ul.replaceChildren();
  for (const [id, label, d] of NAV) ul.append(h('li', {}, h('button', { type: 'button', 'aria-current': state.view === id ? 'page' : null, onclick: () => go(id) }, icon(d), label)));
}
function go(v) { state.view = v; renderNav(); render(); $('#view').focus({ preventScroll: true }); window.scrollTo(0, 0); }
function noSave() {
  return h('section', { class: 'page' }, h('h1', {}, 'No save open'), h('p', { class: 'lede' }, 'Open a decrypted save, or try the demo.'),
    h('button', { class: 'btn primary', type: 'button', onclick: () => go('home') }, 'Go to Home'));
}

/** On the demo save the pages are a catalogue: say so once, under the title. */
function catalogueNote() {
  return state.current === 'demo-save' ? h('p', { class: 'note' }, 'Catalogue view: everything is listed. Open your save in Home to change it.') : null;
}
/** A picture the player supplied (Settings, Pictures), or null. kind: vehicles, weapons, hair, clothes; key or keys. */
function pic(kind, key, who) {
  let set = (state.pics || {})[kind] || {};
  if (kind === 'hair' || kind === 'clothes') set = who ? set[who] || {} : { ...set.jason, ...set.lucia };
  const k = [].concat(key).find(x => x && set[x]);
  return k ? h('img', { class: 'thumb', src: set[k], alt: '', loading: 'lazy' }) : null;
}
function viewPictures() {
  const n = o => Object.values(o || {}).reduce((t, v) => t + (typeof v === 'string' ? 1 : Object.keys(v).length), 0);
  const counts = Object.entries(state.pics || {}).filter(([, v]) => n(v)).map(([k, v]) => k + ' ' + n(v)).join(' · ');
  const file = h('input', { type: 'file', accept: '.zip', 'aria-label': 'Save Garage zip', onchange: async () => {
    if (!file.files[0]) return;
    try { const r = await api('/api/pictures', { method: 'POST', body: file.files[0] }); state.pics = await api('/api/pictures'); toast(r.copied + ' pictures copied.', 'ok'); render(); }
    catch (e) { toast(say(e), 'err'); }
  } });
  return h('div', {}, h('h2', {}, 'Pictures'),
    h('p', { class: 'sub' }, 'FreeGarage ships no game artwork. Download Save Garage (the zip, or its "Source code (zip)") yourself and pick it here to copy its car and weapon pictures into your data folder.'),
    h('p', { class: 'sub' }, 'Hair and clothes pictures are not in that zip. Put your own in the data folder, in pictures/hair/lucia, pictures/clothes/jason and so on, named with the item id (.webp, .png or .jpg).'),
    h('div', { class: 'row top10' }, file), h('p', { class: 'sub num top10' }, counts || 'No pictures yet.'));
}

async function load() {
  state.info = await api('/api/state');
  state.pics = await api('/api/pictures').catch(() => ({}));
  state.exp = !!(state.info.setup && state.info.setup.experimental);
  $('#version').textContent = 'v' + state.info.version;
  if (!state.info.saves.length) { await api('/api/demo', { method: 'POST' }); state.info = await api('/api/state'); }
  if (!state.current) await openSave(state.info.saves.find(n => n !== 'demo-save') || state.info.saves[0], true);
  renderNav(); render();
  if (!state.info.setup) wizard();
}
async function openSave(name, quiet) {
  state.current = name; state.edits.clear(); state.garage = null; state.pend = null; state.open = null; kit.forget(); kit.discard();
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
      state.info = await api('/api/state'); state.exp = a.experimental; close(); render(); toast('Setup saved. You can run it again from Settings.', 'ok');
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
      h('p', { class: 'sub' }, 'This decides how FreeGarage gets your save. You can change it later.'),
      h('div', { class: 'pick' },
        pick('PS5, regular', 'A normal console. The save is encrypted for your account, so something has to decrypt it.', () => { a.platform = 'ps5'; garlic(); }),
        pick('PS5, unlocked', 'Your own jailbroken console decrypts it. Nothing leaves your home network.', () => { a.platform = 'ps5-unlocked'; consoleStep(); }),
        pick('Xbox', 'Xbox and Xbox on PC.', () => { a.platform = 'xbox'; xbox(); })),
      h('div', { class: 'row' }, h('button', { class: 'btn quiet', type: 'button', onclick: close }, 'Skip for now')));
  };
  const garlic = () => frame(2, 4, 'Use GarlicSaves?',
    h('p', { class: 'sub' }, 'GarlicSaves is an outside service that decrypts PS5 saves. If you say yes, your encrypted save and your PSN account ID are sent to garlicsaves.com. FreeGarage contacts that one address and nothing else. Your password is never typed into FreeGarage.'),
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', type: 'button', onclick: () => { a.garlic = true; safety(); } }, 'Agree'),
      h('button', { class: 'btn', type: 'button', onclick: () => { a.garlic = false; safety(); } }, 'No, I will bring a decrypted file'),
      h('button', { class: 'btn quiet', type: 'button', onclick: platform }, 'Back')));
  const consoleStep = () => {
    const ip = h('input', { type: 'text', placeholder: '192.168.1.50', value: a.consoleIp, 'aria-label': 'Console address', inputmode: 'decimal' });
    frame(2, 4, 'Your console\'s address',
      h('p', { class: 'sub' }, 'The address of your PS5 on your home network, if you know it. It must start with 10., 192.168. or 172.16 to 172.31, so it can never be an internet address. You can leave it empty and add it later.'),
      h('div', { class: 'field' }, ip),
      h('p', { class: 'note' }, h('b', {}, 'Not built yet. '), 'The unlocked-console connection is a later step. Your choice is kept for when it exists.'),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => { a.consoleIp = ip.value.trim(); safety(); } }, 'Continue'), h('button', { class: 'btn quiet', type: 'button', onclick: platform }, 'Back')));
  };
  const xbox = () => frame(2, 4, 'Xbox',
    h('p', { class: 'sub' }, 'Xbox saves are tied to your Microsoft account, and reading them would need a sign-in token that must not leave your computer. That part is not built. Until it is, you can edit a decrypted save file you bring yourself.'),
    h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: safety }, 'Continue'), h('button', { class: 'btn quiet', type: 'button', onclick: platform }, 'Back')));
  const safety = () => {
    const cb = h('input', { type: 'checkbox', id: 'exp', checked: a.experimental ? true : null });
    frame(3, 4, 'How careful should it be?',
      h('p', { class: 'sub' }, 'Money edits are tested. Many Garage, looks and model changes are marked experimental by the original author, who could not test them on a console. A wrong one can make the game refuse the save.'),
      h('label', { class: 'switch' }, cb, h('span', {}, 'Let me use experimental changes (off is safer)')),
      h('p', { class: 'note' }, h('b', {}, 'Either way: '), 'FreeGarage backs up the original before every write, refuses to write if the backup fails, and checks the result.'),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => { a.experimental = cb.checked; summary(); } }, 'Continue'), h('button', { class: 'btn quiet', type: 'button', onclick: platform }, 'Back')));
  };
  const summary = () => {
    const where = { ps5: a.garlic ? 'PS5 through GarlicSaves (garlicsaves.com is the only outside address)' : 'PS5, with a decrypted file you bring', 'ps5-unlocked': 'Your unlocked PS5, on your home network' + (a.consoleIp ? ' (' + a.consoleIp + ')' : ''), xbox: 'Xbox, with a decrypted file you bring' }[a.platform];
    frame(4, 4, 'Ready',
      h('ul', { class: 'rows' }, h('li', {}, h('span', { class: 'sub' }, 'Console'), h('span', {}, where)),
        h('li', {}, h('span', { class: 'sub' }, 'Experimental changes'), h('span', {}, a.experimental ? 'Allowed' : 'Off')),
        h('li', {}, h('span', { class: 'sub' }, 'Backups'), h('span', {}, 'Always, before every write'))),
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
    h('div', {}, h('b', {}, 'Drop a decrypted save here'), h('div', { class: 'sub' }, 'or press to choose a file')), input);
  return h('section', { class: 'page' }, h('h1', {}, 'Your save, on your computer.'),
    h('p', { class: 'lede' }, 'Open a decrypted save and change it here. The original is backed up first, every time.'), drop,
    h('div', { class: 'row row top16' }, h('button', { class: 'btn primary', type: 'button', onclick: demo }, 'Try the demo save'),
      state.current ? h('button', { class: 'btn', type: 'button', onclick: () => go('garage') }, 'Open the garage') : null),
    state.info.saves.length ? h('div', {}, h('div', { class: 'label' }, 'Saves'), h('ul', { class: 'rows' }, state.info.saves.map(n => h('li', {}, h('span', { class: 'title' }, n, n === state.current ? h('span', { class: 'tag ok ml8' }, 'open') : null),
      h('button', { class: 'btn sm', type: 'button', onclick: async () => { await openSave(n); go('garage'); } }, 'Open'))))) : null);
}

function viewMoney() {
  if (!state.overview) return noSave();
  const bar = h('div', { class: 'glass bar', hidden: true });
  const refresh = () => {
    const n = state.edits.size; bar.hidden = !n; bar.replaceChildren(h('span', {}, n + ' change' + (n > 1 ? 's' : '') + ' ready'),
      h('div', { class: 'act' }, h('button', { class: 'btn quiet', type: 'button', onclick: () => { state.edits.clear(); render(); } }, 'Discard'), h('button', { class: 'btn primary', type: 'button', onclick: save }, 'Save')));
  };
  async function save() {
    try { const r = await post('/api/saves/' + enc(state.current) + '/apply', { edits: { money: [...state.edits.values()] } }); state.overview = r.overview; state.edits.clear(); render(); toast('Saved. Backup ' + r.backup + ' is in Backups.', 'ok'); }
    catch (e) { toast(say(e), 'err'); }
  }
  const person = who => h('div', { class: 'col' }, h('div', { class: 'label' }, who),
    state.overview.money.filter(x => x.who === who && (x.kind === 'cash' || x.kind === 'bank')).map(item => {
      const key = item.inv + ':' + item.idx, pending = state.edits.get(key);
      const input = h('input', { type: 'number', min: '0', max: item.max || null, step: '100', value: pending ? pending.newValue : item.value, 'aria-label': who + ' ' + item.kind,
        oninput: ev => { const n = Math.max(0, Math.min(item.max || Infinity, Math.floor(Number(ev.target.value) || 0)));
          if (n === item.value) state.edits.delete(key); else state.edits.set(key, { inv: item.inv, idx: item.idx, value: item.value, newValue: n }); refresh(); } });
      return h('div', { class: 'amount' }, h('div', { class: 'sub' }, item.kind === 'cash' ? 'Cash in wallet' : 'Checking account'),
        h('div', { class: 'hero' + (pending ? ' dirty' : '') }, usd.format(item.value)),
        h('div', { class: 'field top12' }, input, item.max ? h('button', { class: 'btn sm', type: 'button', onclick: () => { input.value = item.max; input.dispatchEvent(new Event('input')); } }, 'Max') : null),
        item.max ? h('div', { class: 'small top6' }, 'The game holds up to ' + usd.format(item.max) + ' here.') : null);
    }));
  refresh();
  return h('section', { class: 'page' }, h('h1', {}, 'Money'), h('p', { class: 'lede' }, 'Amounts above the game\'s own limit are cut back to it.'), person('Lucia'), person('Jason'), bar);
}

/* ---------- garage: every function the original's Garage has ---------- */
const emptyPend = () => ({ add: [], remove: new Set(), plates: new Map(), upg: new Map(), cond: new Map(), owner: new Map(), untrack: new Set(), untag: false, give: new Set() });
const vkey = v => v.key || ('guid:' + v.guid);
function kitGarage() { return [...kit.stage.keys()].filter(k => k.startsWith('garage.')); }
function pendCount(p) { return kitGarage().length + p.add.length + p.remove.size + p.plates.size + p.upg.size + p.cond.size + p.owner.size + p.untrack.size + (p.untag ? 1 : 0) + p.give.size; }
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
  const host = h('div', {}, h('p', { class: 'sub' }, 'Reading the garage…'));
  const paint = () => host.replaceChildren(garageBody());
  if (state.garage) paint();
  else api('/api/saves/' + enc(state.current) + '/feature/garage').then(g => { state.garage = g; state.pend = state.pend || emptyPend(); paint(); }).catch(e => host.replaceChildren(h('p', { class: 'note' }, say(e))));
  state.pend = state.pend || emptyPend();
  return h('section', { class: 'page' }, h('h1', {}, 'Garage'),
    h('p', { class: 'lede' }, 'Cars, plates, parts and properties. Pick changes, then save them all at once.'), catalogueNote(), host);
}
function garageBody() {
  const g = state.garage, p = state.pend, wrap = h('div', {}), repaint = () => { const par = wrap.parentNode; if (par) par.replaceChildren(garageBody()); };
  const expBox = h('input', { type: 'checkbox', checked: state.exp ? true : null, onchange: ev => { state.exp = ev.target.checked; repaint(); } });
  wrap.append(h('label', { class: 'switch' }, expBox, h('span', {}, 'Allow experimental changes')));
  if (state.exp) wrap.append(h('p', { class: 'note top8' }, h('b', {}, 'Experimental is on. '), 'The original author could not test these on a console, and some can make the game refuse the save. Your backup is how you undo it.'));
  if (g.problem) {
    wrap.append(h('div', { class: 'label' }, 'No garage in this save'), h('p', { class: 'note' }, 'This file has no garage FreeGarage can read (' + g.problem + '). The demo save is only a money skeleton. Open a full decrypted save to use this page. The catalogue holds ' + g.catalogue.length + ' vehicles.'));
    return wrap;
  }
  wrap.append(h('div', { class: 'label' }, 'Your cars · ' + g.vehicles.length + ' · ' + g.freeSpots + ' free spots'));
  const list = h('ul', { class: 'rows' });
  const meta = v => [v.where !== 'garage' ? v.where : null, v.spotId, v.plate ? 'plate ' + v.plate : null, v.owner, v.policeLook ? 'police' : null, v.tracked ? 'tracked' : null, v.tagged ? 'red tag' : null].filter(Boolean).join(' · ');
  const setOrDel = (map, k, val, on) => { if (on) map.set(k, val); else map.delete(k); };
  for (const v of g.vehicles) {
    const k = vkey(v), removed = p.remove.has(k), open = state.open === k;
    list.append(h('li', {}, pic('vehicles', [(g.catalogue.find(c => c.model === v.model) || {}).name, v.model]), h('div', { class: 'main' }, h('div', { class: 'title' + (removed ? ' struck' : '') }, v.label), h('div', { class: 'sub num' }, meta(v))),
      h('div', { class: 'act' }, h('button', { class: 'btn sm', type: 'button', onclick: () => { state.open = open ? null : k; repaint(); } }, open ? 'Close' : 'Edit'),
        h('button', { class: 'btn sm danger', type: 'button', onclick: () => { removed ? p.remove.delete(k) : p.remove.add(k); repaint(); } }, removed ? 'Keep' : 'Remove'))));
    if (!open) continue;
    list.append(h('div', { class: 'detail' },
      v.plateEdit ? h('div', { class: 'field' }, h('span', { class: 'sub' }, 'Plate'), h('input', { type: 'text', class: 'num', maxlength: String(g.plates.length), value: p.plates.has(k) ? p.plates.get(k).to : (v.plate || ''), 'aria-label': 'Plate',
        oninput: ev => { const t = ev.target.value.toUpperCase(); setOrDel(p.plates, k, { from: v.plate, to: t }, t && t !== v.plate); repaintCount(); } })) : null,
      v.upgrades && v.upgrades.canAdd.length ? h('div', { class: 'row' }, h('span', { class: 'sub' }, 'Add'), v.upgrades.canAdd.map(id => h('label', { class: 'switch' },
        h('input', { type: 'checkbox', checked: (p.upg.get(k) || new Set()).has(id) ? true : null, onchange: ev => { const s = p.upg.get(k) || new Set(); ev.target.checked ? s.add(id) : s.delete(id); s.size ? p.upg.set(k, s) : p.upg.delete(k); repaintCount(); } }), id))) : null,
      v.conditionEdit ? h('div', { class: 'row' }, h('span', { class: 'sub' }, 'Condition'), ['repair', 'refuel', 'clean'].map(w => h('label', { class: 'switch' },
        h('input', { type: 'checkbox', checked: (p.cond.get(k) || {})[w] ? true : null, onchange: ev => { const c = { ...(p.cond.get(k) || {}) }; c[w] = ev.target.checked; (c.repair || c.refuel || c.clean) ? p.cond.set(k, c) : p.cond.delete(k); repaintCount(); } }), w[0].toUpperCase() + w.slice(1)))) : null,
      v.ownerEdit ? h('div', { class: 'field' }, h('span', { class: 'sub' }, 'Owner'), h('select', { 'aria-label': 'Owner', onchange: ev => { setOrDel(p.owner, k, ev.target.value, ev.target.value !== v.owner); repaintCount(); } },
        ['lucia', 'jason'].map(o => h('option', { value: o, selected: (p.owner.get(k) || v.owner) === o ? true : null }, o)))) : null,
      v.trackerEdit || v.trackerExp ? h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: p.untrack.has(k) ? true : null, onchange: ev => { ev.target.checked ? p.untrack.add(k) : p.untrack.delete(k); repaintCount(); } }), 'Remove the tracker (' + (v.trackerKind || 'tracker') + ')') : null,
      !(v.plateEdit || (v.upgrades && v.upgrades.canAdd.length) || v.conditionEdit || v.ownerEdit || v.trackerEdit) ? h('span', { class: 'sub' }, 'Nothing can be changed for this car (' + [v.plateWhy, v.upgradeWhy, v.conditionWhy].filter(Boolean)[0] + ').') : null));
  }
  if (!g.vehicles.length) list.append(h('li', {}, h('span', { class: 'sub' }, 'No cars in this save yet. Add one below.')));
  wrap.append(list);
  if (g.untag && g.untag.count) wrap.append(h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: p.untag ? true : null, onchange: ev => { p.untag = ev.target.checked; repaintCount(); } }), 'Clear the red tag on ' + g.untag.count + ' car(s) (experimental)'));
  // add a car
  wrap.append(h('div', { class: 'label' }, 'Add a car'));
  const q = h('input', { type: 'text', placeholder: 'Search ' + g.catalogue.length + ' vehicles', 'aria-label': 'Search vehicles', class: 'full' });
  const results = h('ul', { class: 'rows scroll360' }), form = h('div', {});
  const freeSpots = g.spots.filter(s => s.free && (state.exp || !s.experimental));
  const showList = () => {
    const t = q.value.trim().toLowerCase();
    results.replaceChildren(...g.catalogue.filter(c => !t || (c.label + ' ' + c.name + ' ' + c.class).toLowerCase().includes(t)).slice(0, 40).map(c => h('li', { class: 'pick-row', onclick: () => chooseCar(c) },
      pic('vehicles', [c.name, c.model]), h('span', { class: 'grow' }, c.label, ' ', h('span', { class: 'sub' }, c.class)), h('span', { class: 'act' }, c.owned ? h('span', { class: 'tag ok' }, 'owned') : null, c.crashWarn ? h('span', { class: 'tag warn' }, 'can crash') : null))));
  };
  const chooseCar = c => {
    const spot = h('select', { 'aria-label': 'Spot' }, h('option', { value: '' }, 'First free spot'), freeSpots.map(s => h('option', { value: s.id }, s.label + ' · spot ' + (s.index + 1))));
    const plate = h('input', { type: 'text', class: 'num', maxlength: String(g.plates.length), placeholder: 'Plate (optional)', 'aria-label': 'Plate' });
    const police = c.policeLook ? h('label', { class: 'switch' }, h('input', { type: 'checkbox' }), 'Police look') : null;
    form.replaceChildren(h('div', { class: 'detail top12' }, h('b', {}, c.label), c.crashWarn ? h('p', { class: 'note' }, g.crashWarnText) : null, h('div', { class: 'field' }, spot, plate), police,
      h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => { p.add.push({ model: c.model, label: c.label, spot: spot.value || null, plate: plate.value.toUpperCase() || null, police: police ? $('input', police).checked : false }); form.replaceChildren(); repaint(); } }, 'Add to the list'),
        h('button', { class: 'btn quiet', type: 'button', onclick: () => form.replaceChildren() }, 'Cancel'))));
  };
  q.addEventListener('input', showList); showList();
  wrap.append(q, results, form);
  if (p.add.length) wrap.append(h('div', { class: 'label' }, 'To be added'), h('ul', { class: 'rows' }, p.add.map((a, i) => h('li', {}, h('span', {}, a.label + (a.plate ? ' · ' + a.plate : '') + (a.police ? ' · police' : '')), h('button', { class: 'btn sm quiet', type: 'button', onclick: () => { p.add.splice(i, 1); repaint(); } }, 'Undo')))));
  const props = g.properties.filter(x => !x.owned && (state.exp || !x.experimental) && x.garages.length);
  if (props.length) wrap.append(h('div', { class: 'label' }, 'Garages you do not own'), h('ul', { class: 'rows' }, props.map(x => h('li', {}, h('span', {}, x.label, ' ', h('span', { class: 'sub' }, x.garages.length + ' garage' + (x.garages.length > 1 ? 's' : ''))),
    h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: p.give.has(x.id) ? true : null, onchange: ev => { ev.target.checked ? p.give.add(x.id) : p.give.delete(x.id); repaintCount(); } }), 'Give')))));
  if (PAGES.garageExtra) wrap.append(...[].concat(PAGES.garageExtra(g, { repaint, repaintCount: () => repaintCount() }) || []));
  const bar = h('div', { class: 'glass bar', id: 'gbar' });
  function repaintCount() { const n = pendCount(p); bar.hidden = !n; bar.replaceChildren(h('span', {}, n + ' change' + (n === 1 ? '' : 's') + ' ready'),
    h('div', { class: 'act' }, h('button', { class: 'btn quiet', type: 'button', onclick: () => { state.pend = emptyPend(); state.open = null; kitGarage().forEach(k => kit.stage.delete(k)); repaint(); } }, 'Discard'), h('button', { class: 'btn primary', type: 'button', onclick: saveGarage }, 'Save'))); }
  async function saveGarage() {
    try {
      const r = await post('/api/saves/' + enc(state.current) + '/apply', { edits: { garage: { ...buildChoice(p), ...(kit.edits().garage || {}) } } });
      state.pend = emptyPend(); state.open = null; kitGarage().forEach(k => kit.stage.delete(k)); kit.forget(); state.garage = await api('/api/saves/' + enc(state.current) + '/feature/garage'); state.overview = r.overview;
      render(); toast('Saved. Backup ' + r.backup + ' is in Backups.', 'ok');
    } catch (e) { toast(say(e), 'err'); }
  }
  repaintCount(); wrap.append(bar);
  return wrap;
}

function viewBackups(embed) {
  if (!state.current) return noSave();
  const host = h('p', { class: 'sub' }, 'Loading…');
  api('/api/saves/' + enc(state.current) + '/backups').then(r => {
    host.replaceWith(r.backups.length ? h('ul', { class: 'rows' }, r.backups.map(b => h('li', {}, h('div', { class: 'main' }, h('div', { class: 'title' }, new Date(b.time * 1000).toLocaleString()), h('div', { class: 'sub num' }, b.id + ' · ' + b.size + ' bytes')),
        h('button', { class: 'btn sm', type: 'button', onclick: async () => { try { const x = await post('/api/saves/' + enc(state.current) + '/restore', { id: b.id }); state.overview = x.overview; state.garage = null; toast('Restored. What you had before is in the list too.', 'ok'); render(); } catch (e) { toast(say(e), 'err'); } } }, 'Restore'))))
      : h('p', { class: 'note' }, 'No backups yet. The first one is made when you save a change.'));
  }).catch(e => host.replaceWith(h('p', { class: 'note' }, say(e))));
  return h('section', embed ? {} : { class: 'page' }, h(embed ? 'h2' : 'h1', {}, 'Backups'), h('p', { class: 'lede' }, 'Made before every change and every restore. FreeGarage never overwrites or deletes them.'), host);
}

function viewPrivacy(embed) {
  const c = state.info.consent, s = state.info.setup, label = { ps5: 'PS5', 'ps5-unlocked': 'Unlocked PS5', xbox: 'Xbox' };
  return h('section', embed ? {} : { class: 'page' }, h(embed ? 'h2' : 'h1', {}, 'Privacy'), h('p', { class: 'lede' }, 'Right now nothing leaves this computer. No telemetry, no updater, no server of ours.'),
    h('div', { class: 'label' }, 'Your setup'),
    h('ul', { class: 'rows' }, h('li', {}, h('span', { class: 'sub' }, 'Console'), h('span', {}, s ? label[s.platform] : 'Not chosen')),
      h('li', {}, h('span', { class: 'sub' }, 'GarlicSaves'), h('span', {}, c && c.mode === 'garlic' && c.agree ? 'Agreed' : 'Not used')),
      h('li', {}, h('span', { class: 'sub' }, 'Experimental changes'), h('span', {}, s && s.experimental ? 'Allowed' : 'Off'))),
    h('div', { class: 'top16' }, h('button', { class: 'btn', type: 'button', onclick: wizard }, 'Run setup again')),
    h('div', { class: 'label' }, 'The only outside address FreeGarage may ever use'),
    h('ul', { class: 'rows' }, state.info.allowedHosts.map(x => h('li', {}, h('code', { class: 'num' }, x), h('span', { class: 'tag' }, c && c.mode === 'garlic' && c.agree ? 'allowed' : 'blocked')))),
    h('p', { class: 'small top10' }, 'Only if you choose GarlicSaves and press Agree. Fetching a save from a console is a later step, so no connection is made in any mode today.'));
}
function viewSettings() { return h('section', { class: 'page' }, h('h1', {}, 'Settings'), h('div', { class: 'settings-block' }, viewBackups(true)), h('div', { class: 'settings-block' }, viewPictures()), h('div', { class: 'settings-block' }, viewPrivacy(true))); }
function render() { const v = $('#view'); v.replaceChildren((PAGES[state.view] || { home: viewHome, money: viewMoney, garage: viewGarage, settings: viewSettings }[state.view] || viewHome)()); }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) { $('#modal').hidden = true; $('#modal').replaceChildren(); } });
load().catch(e => { $('#view').replaceChildren(h('p', { class: 'note' }, 'FreeGarage could not start: ' + (e.message || e))); });
