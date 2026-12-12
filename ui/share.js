'use strict';
/* Share page: turn a car into a code or file, and put a car someone shared into your garage. */
(() => {
  const copy = async text => { try { await navigator.clipboard.writeText(text); toast('Copied.', 'ok'); } catch { toast('Copy failed. Select the text and copy it yourself.', 'err'); } };
  const download = (name, text) => { const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name }); document.body.append(a); a.click(); a.remove(); };
  const slug = s => String(s || 'car').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'car';

  const sendOut = () => kit.section({ id: 'export', title: 'Share a car', sub: 'Make a code or a file of one of your cars; send it to anyone', load: 'garage', open: true, risk: 'experimental',
    render: g => {
      if (g && g.failed) return kit.problem(g.problem);
      const cars = (g.vehicles || []).filter(v => v.key);
      if (!cars.length) return h('p', { class: 'sub' }, 'No car with a share code in this save.');
      const out = h('div', {});
      const make = async (v, file) => {
        try {
          const r = await post('/api/saves/' + enc(state.current) + '/share/export', { key: v.key, file });
          if (file) return download(slug(v.name || v.label) + '.sgvehicle.json', r.file);
          const box = h('textarea', { class: 'full code', readonly: true, rows: '5', 'aria-label': 'Share code' }, r.code);
          out.replaceChildren(h('p', { class: 'sub' }, (v.name || v.label || 'Car') + ' · ', h('span', { class: 'num' }, r.length + ' characters')), box,
            h('button', { class: 'btn', type: 'button', onclick: () => copy(r.code) }, 'Copy the code'));
        } catch (e) { toast(say(e), 'err'); }
      };
      return [h('ul', { class: 'rows' }, cars.map(v => h('li', {}, h('div', { class: 'main' }, h('div', { class: 'title' }, v.name || v.label || v.model), h('div', { class: 'sub' }, v.plate ? 'plate ' + v.plate : '')),
        h('div', { class: 'act' }, h('button', { class: 'btn sm', type: 'button', onclick: () => make(v, false) }, 'Code'), h('button', { class: 'btn sm', type: 'button', onclick: () => make(v, true) }, 'File'))))), out];
    } });

  const bringIn = () => kit.section({ id: 'import', title: 'Add a shared car', sub: 'Paste a code, or open a .sgvehicle.json file', load: null, risk: 'experimental',
    gate: 'A shared car goes into a free parking spot as a new car. It was tested on a console with two cars only. FreeGarage checks the code against its catalogue first, backs up before it writes, and reads the save back.',
    render: () => {
      const area = h('textarea', { class: 'full code', rows: '4', placeholder: 'SGV2…', 'aria-label': 'Share code' });
      const file = h('input', { type: 'file', accept: '.json,.txt', 'aria-label': 'Open a file' });
      const res = h('div', {});
      let last = null;
      const stage = () => { const on = [...res.querySelectorAll('input[type=checkbox]')].filter(x => x.checked).map(x => ({ code: last[Number(x.dataset.i)].code })); on.length ? kit.set('garage.shared', on) : kit.clear('garage.shared'); };
      const check = async body => {
        try {
          const r = await post('/api/saves/' + enc(state.current) + '/share/preview', body); last = r.cars; kit.clear('garage.shared');
          res.replaceChildren(h('ul', { class: 'rows' }, r.cars.map((c, i) => h('li', {}, h('div', { class: 'main' }, h('div', { class: 'title' }, c.label || 'Car'), h('div', { class: 'sub' }, c.refused ? 'cannot be added: ' + c.refused + (c.detail ? ' (' + c.detail + ')' : '') : (c.summary && c.summary.text) || (c.plate ? 'plate ' + c.plate : 'ready'))),
            c.refused ? null : h('label', { class: 'switch' }, h('input', { type: 'checkbox', 'data-i': String(i), onchange: stage }), 'Add')))));
        } catch (e) { res.replaceChildren(h('p', { class: 'note' }, say(e))); }
      };
      file.addEventListener('change', async () => { const f = file.files[0]; if (f) check({ file: await f.text() }); });
      return [area, h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: () => area.value.trim() && check({ code: area.value.trim() }) }, 'Check the code'), file), res];
    } });

  PAGES.share = () => kit.page('Share', 'Send a car to a friend, or add one a friend sent you.', sendOut(), bringIn());
})();
