'use strict';
/* FreeGarage UI: plain JavaScript, no framework, no network except this computer's own API. */
const $ = (s, r = document) => r.querySelector(s);
const NS = 'http://www.w3.org/2000/svg';
const state = { info: null, current: null, overview: null, view: 'home', edits: new Map() };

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
function icon(path) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '1.8'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  const p = document.createElementNS(NS, 'path'); p.setAttribute('d', path); s.append(p); return s;
}
const ICONS = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10',
  money: 'M3 7h18v10H3zM12 9.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM6 12h.01M18 12h.01',
  backups: 'M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8M3 3v5h5M12 7v5l3 2',
  features: 'M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v6H4zM13 14h7v6h-7z',
  privacy: 'M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6zM9 12l2 2 4-4',
};
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const ERR = {
  not_a_decrypted_save: 'That file is not a decrypted GTA VI save, so it was not opened.',
  backup_failed: 'The backup could not be made, so nothing was changed.',
  verify_failed: 'The saved file did not check out, so the previous one was put back.',
  no_change: 'Nothing would change.', agree_needed: 'Press Agree to use GarlicSaves.', bad_name: 'That file name is not allowed.',
  too_big: 'That file is too big to be a save.', not_found: 'That item was not found.',
};
const say = e => ERR[e.code] || ('Something went wrong (' + (e.code || 'error') + ').');

async function api(path, opts = {}) {
  const r = await fetch(path, opts);
  let body = null; try { body = await r.json(); } catch { /* not JSON */ }
  if (!r.ok) { const e = new Error(body && body.error || 'error'); e.code = body && body.error; throw e; }
  return body;
}
function toast(msg, kind) {
  const t = h('div', { class: 'toast ' + (kind || '') }, msg); $('#toasts').append(t);
  setTimeout(() => t.remove(), 3500);
}

const NAV = [['home', 'Home'], ['money', 'Money'], ['features', 'Features'], ['backups', 'Backups'], ['privacy', 'Privacy']];
function renderNav() {
  const ul = $('#nav'); ul.replaceChildren();
  for (const [id, label] of NAV) {
    const b = h('button', { type: 'button', 'aria-current': state.view === id ? 'page' : null, onclick: () => go(id) }, icon(ICONS[id]), label);
    ul.append(h('li', {}, b));
  }
}
function go(v) { state.view = v; renderNav(); render(); $('#view').focus({ preventScroll: true }); }

async function load() {
  state.info = await api('/api/state');
  $('#version').textContent = 'v' + state.info.version;
  if (!state.current && state.info.saves.length) await openSave(state.info.saves[0], true);
  renderNav(); render();
  if (!state.info.consent) askConsent();
}
async function openSave(name, quiet) {
  state.current = name; state.edits.clear();
  state.overview = await api('/api/saves/' + encodeURIComponent(name) + '/overview');
  if (!quiet) { renderNav(); render(); }
}
async function useFile(file) {
  if (!file) return;
  const name = file.name.replace(/[^A-Za-z0-9._-]/g, '_').replace(/^[._-]+/, '') || 'save';
  try {
    await api('/api/saves?name=' + encodeURIComponent(name), { method: 'POST', body: await file.arrayBuffer() });
    state.info = await api('/api/state'); await openSave(name); toast('Opened ' + name, 'ok'); go('money');
  } catch (e) { toast(say(e), 'err'); }
}
async function demo() {
  try {
    const r = await api('/api/demo', { method: 'POST' });
    state.info = await api('/api/state'); await openSave(r.name); toast('Demo save ready. It is made up, not from the game.', 'ok'); go('money');
  } catch (e) { toast(say(e), 'err'); }
}

function viewHome() {
  const input = h('input', { type: 'file', hidden: true, onchange: ev => useFile(ev.target.files[0]) });
  const drop = h('div', { class: 'drop', tabindex: '0', role: 'button',
    onclick: () => input.click(), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } },
    ondragover: e => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'),
    ondrop: e => { e.preventDefault(); drop.classList.remove('over'); useFile(e.dataTransfer.files[0]); } },
    h('div', {}, h('b', {}, 'Drop a decrypted save here'), h('div', { class: 'muted small' }, 'or press to choose a file. It is copied into FreeGarage\'s own folder.')), input);
  return h('section', { class: 'page' },
    h('div', { class: 'eyebrow' }, 'Local save editor'),
    h('h1', {}, 'Your save, edited on your own computer.'),
    h('p', { class: 'lede' }, 'No account, no server of ours, no tracking. A copy of the original is kept before every change.'),
    h('div', { class: 'glass card' }, h('h2', {}, state.current ? 'Open save: ' + state.current : 'Open a save'),
      h('p', { class: 'muted' }, 'Decrypted GTA VI story saves only for now. Getting a save off a PS5 is the next step.'), drop,
      h('div', { class: 'row', style: null }, h('button', { class: 'btn primary', type: 'button', onclick: demo }, 'Try the demo save'),
        state.current ? h('button', { class: 'btn', type: 'button', onclick: () => go('money') }, 'Edit money') : null)),
    state.info.saves.length > 1 ? h('div', { class: 'glass card' }, h('h2', {}, 'Your saves'),
      h('ul', { class: 'list' }, state.info.saves.map(n => h('li', {}, h('span', {}, n),
        h('button', { class: 'btn', type: 'button', onclick: async () => { await openSave(n); go('money'); } }, 'Open'))))) : null);
}

function viewMoney() {
  if (!state.overview) return noSave();
  const people = ['Lucia', 'Jason'];
  const dirty = () => state.edits.size;
  const bar = h('div', { class: 'glass bar', hidden: true });
  const refreshBar = () => {
    bar.hidden = !dirty(); bar.replaceChildren(h('span', {}, dirty() + ' change' + (dirty() > 1 ? 's' : '') + ' ready. A backup is made first.'),
      h('div', { class: 'row' }, h('button', { class: 'btn quiet', type: 'button', onclick: () => { state.edits.clear(); render(); } }, 'Discard'),
        h('button', { class: 'btn primary', type: 'button', onclick: save }, 'Save changes')));
  };
  async function save() {
    const list = [...state.edits.values()].map(x => ({ inv: x.inv, idx: x.idx, value: x.value, newValue: x.newValue }));
    try {
      const r = await api('/api/saves/' + encodeURIComponent(state.current) + '/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ edits: { money: list } }) });
      state.overview = r.overview; state.edits.clear(); render(); toast('Saved. Backup ' + r.backup + ' is in Backups.', 'ok');
    } catch (e) { toast(say(e), 'err'); }
  }
  const cards = people.map(who => {
    const rows = state.overview.money.filter(x => x.who === who && (x.kind === 'cash' || x.kind === 'bank'));
    return h('div', { class: 'glass card' }, h('h2', {}, who), h('p', { class: 'muted small' }, 'Wallet and checking account'),
      rows.map(item => {
        const key = item.inv + ':' + item.idx, pending = state.edits.get(key);
        const input = h('input', { type: 'number', min: '0', max: item.max || null, step: '100', value: pending ? pending.newValue : item.value, 'aria-label': who + ' ' + item.kind,
          oninput: ev => { const n = Math.max(0, Math.min(item.max || Infinity, Math.floor(Number(ev.target.value) || 0)));
            if (n === item.value) state.edits.delete(key); else state.edits.set(key, { inv: item.inv, idx: item.idx, value: item.value, newValue: n }); refreshBar(); } });
        return h('div', { class: 'money-row' },
          h('div', {}, h('div', { class: 'muted small' }, item.kind === 'cash' ? 'Cash in wallet' : 'Checking account'),
            h('div', { class: 'big' + (pending ? ' dirty' : '') }, money.format(item.value)),
            item.max ? h('div', { class: 'muted small' }, 'The game holds up to ' + money.format(item.max) + ' here.') : null),
          h('div', { class: 'field' }, input, item.max ? h('button', { class: 'btn', type: 'button', onclick: () => { input.value = item.max; input.dispatchEvent(new Event('input')); } }, 'Max') : null));
      }));
  });
  refreshBar();
  return h('section', { class: 'page' }, h('div', { class: 'eyebrow' }, state.current), h('h1', {}, 'Money'),
    h('p', { class: 'lede' }, 'Set cash and bank for each character. Amounts above the game\'s own limit are cut back to it.'),
    h('div', { class: 'grid2' }, cards), bar);
}

function noSave() {
  return h('section', { class: 'page' }, h('h1', {}, 'No save open'), h('p', { class: 'lede' }, 'Open a decrypted save or try the demo first.'),
    h('button', { class: 'btn primary', type: 'button', onclick: () => go('home') }, 'Go to Home'));
}

function viewBackups() {
  const host = h('div', { class: 'glass card' }, h('h2', {}, 'Backups'), h('p', { class: 'muted' }, 'Loading…'));
  if (!state.current) return noSave();
  api('/api/saves/' + encodeURIComponent(state.current) + '/backups').then(r => {
    host.replaceChildren(h('h2', {}, 'Backups of ' + state.current), h('p', { class: 'muted' }, 'Made before every change and every restore. They are never overwritten or deleted by FreeGarage.'),
      r.backups.length ? h('ul', { class: 'list' }, r.backups.map(b => h('li', {},
        h('div', {}, h('div', {}, new Date(b.time * 1000).toLocaleString()), h('div', { class: 'muted small mono' }, b.id + ' · ' + b.size + ' bytes')),
        h('button', { class: 'btn', type: 'button', onclick: async () => {
          try { const x = await api('/api/saves/' + encodeURIComponent(state.current) + '/restore', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: b.id }) });
            state.overview = x.overview; toast('Restored. The version you had before is in the list too.', 'ok'); render(); } catch (e) { toast(say(e), 'err'); } } }, 'Restore'))))
        : h('p', { class: 'note' }, 'No backups yet. The first one is made when you save a change.'));
  }).catch(e => host.replaceChildren(h('p', {}, say(e))));
  return h('section', { class: 'page' }, h('div', { class: 'eyebrow' }, state.current), h('h1', {}, 'Undo anything'), h('p', { class: 'lede' }, 'Every change can be taken back.'), host);
}

function viewFeatures() {
  if (!state.current) return noSave();
  const host = h('div', { class: 'glass card' }, h('p', { class: 'muted' }, 'Reading your save…'));
  api('/api/saves/' + encodeURIComponent(state.current) + '/features').then(r => {
    const ready = r.features.filter(f => f.status === 'ready').length;
    host.replaceChildren(h('h2', {}, ready + ' of ' + r.features.length + ' parts can read this save'),
      h('p', { class: 'note' }, h('b', {}, 'Heads up. '), r.note),
      h('ul', { class: 'list' }, r.features.map(f => h('li', {},
        h('div', {}, h('div', {}, f.title), h('div', { class: 'muted small' }, f.status === 'ready' ? 'Readable. This demo is only a money skeleton, so a real save is needed to judge it.' : 'This save does not have what this part needs (' + f.problem + ').')),
        h('div', { class: 'row' }, h('span', { class: 'tag warn' }, f.risk || 'experimental'), h('span', { class: 'tag' }, f.status === 'ready' ? 'ready' : 'needs a full save'))))));
  }).catch(e => host.replaceChildren(h('p', {}, say(e))));
  return h('section', { class: 'page' }, h('div', { class: 'eyebrow' }, state.current), h('h1', {}, 'Everything else'),
    h('p', { class: 'lede' }, 'Garage, wardrobe, looks and more. Each part says if it fits your save and how risky it is.'), host);
}

function viewPrivacy() {
  const c = state.info.consent;
  const mode = !c ? 'Not chosen yet' : c.mode === 'garlic' ? 'GarlicSaves, agreed' : c.mode === 'own' ? 'My own unlocked PS5' : 'Decide later';
  return h('section', { class: 'page' }, h('div', { class: 'eyebrow' }, 'Privacy'), h('h1', {}, 'What leaves this computer'),
    h('p', { class: 'lede' }, 'Right now: nothing. FreeGarage has no telemetry, no updater and no server of ours.'),
    h('div', { class: 'glass card' }, h('h2', {}, 'PS5 save access'), h('p', { class: 'muted' }, 'Current choice: ' + mode),
      h('p', { class: 'note' }, h('b', {}, 'Not built yet. '), 'Fetching a save from the console is a later step. Until then only decrypted save files you open yourself are used, and no network connection is made at all.'),
      h('button', { class: 'btn', type: 'button', onclick: askConsent }, 'Change my choice')),
    h('div', { class: 'glass card' }, h('h2', {}, 'The only outside address FreeGarage may ever use'),
      h('ul', { class: 'list' }, state.info.allowedHosts.map(x => h('li', {}, h('code', {}, x), h('span', { class: 'tag' }, c && c.mode === 'garlic' && c.agree ? 'allowed' : 'blocked')))),
      h('p', { class: 'muted small' }, 'Only if you choose GarlicSaves and press Agree. Your encrypted save and PSN account ID would go there so it can be decrypted. Nothing else is ever contacted.')));
}

function viewSoon() { return noSave(); }
function render() {
  const v = $('#view'); v.replaceChildren();
  v.append(({ home: viewHome, money: viewMoney, features: viewFeatures, backups: viewBackups, privacy: viewPrivacy }[state.view] || viewHome)());
}

function askConsent() {
  const m = $('#modal'); m.hidden = false; m.replaceChildren();
  const close = () => { m.hidden = true; m.replaceChildren(); };
  const choose = async (mode, agree) => { try { await api('/api/consent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode, agree }) }); state.info = await api('/api/state'); close(); render(); } catch (e) { toast(say(e), 'err'); } };
  m.append(h('div', { class: 'glass sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'cz' },
    h('div', { class: 'eyebrow' }, 'First run'), h('h2', { id: 'cz' }, 'How will you get your PS5 save?'),
    h('p', { class: 'muted' }, 'A PS5 save is encrypted for your console. Something has to decrypt it. Pick how, or decide later. You can change this any time.'),
    h('div', { class: 'choice' }, h('h3', {}, 'Use GarlicSaves (an outside server)'),
      h('p', {}, 'Your encrypted save and your PSN account ID are sent to garlicsaves.com so it can decrypt and re-sign the save. FreeGarage contacts that one address and nothing else.'),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => choose('garlic', true) }, 'Agree'),
        h('button', { class: 'btn quiet', type: 'button', onclick: close }, 'Cancel'))),
    h('div', { class: 'choice' }, h('h3', {}, 'Use my own unlocked PS5'),
      h('p', {}, 'Your own jailbroken console does the decrypting. Everything stays on your home network.'),
      h('button', { class: 'btn', type: 'button', onclick: () => choose('own', false) }, 'Use my console')),
    h('div', { class: 'row spread' }, h('span', { class: 'muted small' }, 'Not built yet in this version: no connection is made either way.'),
      h('button', { class: 'btn quiet', type: 'button', onclick: () => choose('later', false) }, 'Decide later'))));
  const first = $('.btn', m); if (first) first.focus();
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) { $('#modal').hidden = true; $('#modal').replaceChildren(); } });
load().catch(e => { $('#view').replaceChildren(h('p', { class: 'note' }, 'FreeGarage could not start: ' + (e.message || e))); });
