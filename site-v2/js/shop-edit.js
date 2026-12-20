'use strict';
/* Редагування товарів просто на сторінках магазину.
 * Файл підвантажує shop.js лише тоді, коли в цьому браузері виконано вхід в адмінпанель.
 * Без ключа GitHub зберегти нічого не можна: права перевіряє сам GitHub. */
(() => {
  const REPO = 'YelizavetaZenenko/protaxo-site';
  const BRANCH = 'main';
  const API = `https://api.github.com/repos/${REPO}/contents/`;
  const FILE = 'site-v2/data/shop.json';
  const KEY = 'protaxo-admin-token';
  const AVAIL = { in_stock: ['В наявності', 'av-in'], order: ['Під замовлення', 'av-order'], out: ['Немає в наявності', 'av-out'] };
  const here = document.currentScript.src;
  const ADMIN = new URL('../admin/shop.html', here).href;
  const token = sessionStorage.getItem(KEY) || localStorage.getItem(KEY) || '';
  if (!token) return;

  const $ = (s, root = document) => root.querySelector(s);
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const money = v => v.toLocaleString('uk-UA').replace(/\u00a0/g, ' ') + ' грн';
  const slugOf = href => (new URL(href, location.href).pathname.match(/\/shop\/([a-z0-9-]+)\.html$/) || [])[1];
  document.head.append(el('link', { rel: 'stylesheet', href: new URL('../css/shop-edit.css', here).href + new URL(here).search }));

  /* ---------- GitHub ---------- */
  const decode = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));
  function encode(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  async function gh(path, opts = {}) {
    let res;
    try {
      res = await fetch(API + path, { ...opts, cache: 'no-store', headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' } });
    } catch { throw new Error('Немає зв’язку з GitHub. Перевірте інтернет і повторіть.'); }
    if (!res.ok) {
      const err = new Error(res.status === 401 ? 'Ключ недійсний або прострочений. Увійдіть в адмінпанель ще раз.'
        : res.status === 403 || res.status === 404 ? 'У ключа немає дозволу змінювати сайт (Contents: Read and write).'
          : res.status === 409 || res.status === 422 ? 'Дані щойно змінилися в іншому місці. Повторіть.' : `GitHub відповів помилкою ${res.status}.`);
      err.status = res.status;
      throw err;
    }
    return res.json();
  }
  async function load() {
    const f = await gh(`${FILE}?ref=${BRANCH}`);
    return { sha: f.sha, data: JSON.parse(decode(f.content)) };
  }
  /* Щоразу беремо найсвіжіший файл і міняємо в ньому лише один товар, щоб не затерти інші правки. */
  async function change(slug, message, fn) {
    for (let attempt = 0; ; attempt++) {
      const { sha, data } = await load();
      const i = data.products.findIndex(p => p.slug === slug);
      if (i < 0) throw new Error('Цього товару вже немає: його видалили раніше.');
      const result = fn(data.products, i);
      try {
        await gh(FILE, { method: 'PUT', body: JSON.stringify({ message, content: encode(JSON.stringify(data, null, 2) + '\n'), sha, branch: BRANCH }) });
        return result;
      } catch (e) {
        if (attempt || (e.status !== 409 && e.status !== 422)) throw e;
      }
    }
  }
  async function dropImage(path, name) {
    try {
      const f = await gh(`site-v2/${path}?ref=${BRANCH}`);
      await gh('site-v2/' + path, { method: 'DELETE', body: JSON.stringify({ message: `Магазин: прибрано фото «${name}»`, sha: f.sha, branch: BRANCH }) });
    } catch { /* зайве фото нікому не заважає */ }
  }

  /* ---------- повідомлення ---------- */
  const toast = el('p', { className: 'ed-toast', hidden: true });
  toast.setAttribute('role', 'status');
  document.body.append(toast);
  let timer;
  function say(text, bad = false) {
    toast.textContent = text;
    toast.classList.toggle('is-bad', bad);
    toast.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { toast.hidden = true; }, 9000);
  }

  /* ---------- оновлення того, що вже на екрані ---------- */
  function setPrice(node, p) {
    if (!node) return;
    node.textContent = p.price ? money(p.price) : 'Ціну уточнюйте';
    node.classList.toggle('p-ask', !p.price);
  }
  function setCommon(root, p) {
    const a = $('.p-avail', root), [label, cls] = AVAIL[p.availability] || AVAIL.in_stock;
    if (a) { a.textContent = label; a.className = 'p-avail ' + cls; }
    setPrice($('.p-price', root), p);
    const add = $('[data-add]', root);
    if (add) add.dataset.add = JSON.stringify({ slug: p.slug, name: p.name, price: p.price || null });
  }
  function showText(box, text) {
    const h = $('h2', box);
    box.replaceChildren(h);
    (text || '').split(/\n\s*\n/).forEach(block => {
      const lines = block.split('\n').map(s => s.trim()).filter(Boolean);
      if (!lines.length) return;
      if (lines.every(l => l.startsWith('•'))) box.append(el('ul', { className: 'e-points' }, ...lines.map(l => el('li', { textContent: l.slice(1).trim() }))));
      else box.append(el('p', { textContent: lines.join(' ') }));
    });
  }
  const pageSlug = $('.p-info') && slugOf(location.href);
  const cards = () => [...document.querySelectorAll('.p-card')];
  const cardSlug = li => slugOf($('.p-name a', li).href);
  const refresh = () => $('#p-list')?.dispatchEvent(new Event('shop:refresh'));

  function paint(p) {
    cards().filter(li => cardSlug(li) === p.slug).forEach(li => {
      const a = $('.p-name a', li);
      if (a.textContent !== p.name) { li.dataset.search += ' ' + p.name.toLowerCase(); a.textContent = p.name; }
      setCommon(li, p);
    });
    if (pageSlug === p.slug) {
      $('.p-info h1').textContent = p.name;
      setCommon($('.p-info'), p);
      if ($('.p-desc')) showText($('.p-desc'), p.description);
    }
  }
  function erase(slug) {
    cards().filter(li => cardSlug(li) === slug).forEach(li => li.remove());
    if (pageSlug === slug) {
      $('.p-info .ed-btns')?.remove();
      $('.p-info .p-actions')?.remove();
      $('.p-info h1').textContent = 'Товар видалено';
    }
  }

  /* ---------- вікно редагування ---------- */
  const field = (label, control, wide = true) => el('label', { className: 'e-field' + (wide ? ' ed-wide' : '') }, el('span', { textContent: label }), control);
  const fName = el('input', { required: true, maxLength: 140 });
  const fPrice = el('input', { type: 'number', min: 0, step: 1, inputMode: 'numeric', placeholder: 'Порожньо — «Ціну уточнюйте»' });
  const fAvail = el('select', {}, ...Object.entries(AVAIL).map(([v, [t]]) => new Option(t, v)));
  const fDesc = el('textarea', { rows: 10, required: true });
  const msg = el('p', { className: 'ed-msg' });
  msg.setAttribute('role', 'alert');
  const save = el('button', { className: 'btn btn-signal', type: 'submit', textContent: 'Зберегти' });
  const cancel = el('button', { className: 'btn btn-ghost-dark', type: 'button', textContent: 'Скасувати' });
  const more = el('a', { className: 'ed-more', textContent: 'Фото, характеристики, група' });
  const form = el('form', { className: 'ed-form' },
    el('h2', { id: 'ed-title', textContent: 'Змінити товар' }),
    field('Назва', fName), field('Ціна, грн', fPrice, false), field('Наявність', fAvail, false),
    field('Опис (порожній рядок — новий абзац, «• » на початку рядка — список)', fDesc),
    msg, el('div', { className: 'ed-foot ed-wide' }, save, cancel, more));
  const dlg = el('dialog', { className: 'ed-dialog' }, form);
  dlg.setAttribute('aria-labelledby', 'ed-title');
  document.body.append(dlg);
  let current = null, busy = false, start = '';
  const snapshot = () => JSON.stringify([fName.value, fPrice.value, fAvail.value, fDesc.value]);
  const close = () => { if (!busy && (snapshot() === start || confirm('Закрити без збереження?'))) dlg.close(); };
  cancel.addEventListener('click', close);
  dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });

  async function edit(slug, btn) {
    btn.disabled = true;
    try {
      const p = (await load()).data.products.find(x => x.slug === slug);
      if (!p) throw new Error('Цього товару вже немає: його видалили раніше.');
      current = slug;
      fName.value = p.name; fPrice.value = p.price || ''; fAvail.value = p.availability || 'in_stock'; fDesc.value = p.description || '';
      more.href = `${ADMIN}?edit=${slug}`;
      msg.textContent = '';
      start = snapshot();
      dlg.showModal();
    } catch (e) { say(e.message, true); } finally { btn.disabled = false; }
  }
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const price = parseInt(fPrice.value, 10);
    const next = { name: fName.value.trim(), price: price > 0 ? price : null, availability: fAvail.value, description: fDesc.value.trim(), updated: new Date().toISOString().slice(0, 10) };
    if (!next.name || !next.description) { msg.textContent = 'Назва й опис не можуть бути порожні.'; return; }
    busy = save.disabled = true;
    msg.textContent = 'Зберігаю…';
    try {
      const p = await change(current, `Магазин: оновлено «${next.name}»`, (list, i) => Object.assign(list[i], next));
      paint(p);
      refresh();
      dlg.close();
      say(`Збережено «${p.name}». Для всіх відвідувачів сайт оновиться за 1–2 хвилини.`);
    } catch (err) { msg.textContent = err.message; } finally { busy = save.disabled = false; }
  });

  async function remove(slug, name, btn) {
    if (!confirm(`Видалити «${name}»?\nТовар і його фото зникнуть із сайту.`)) return;
    btn.disabled = true;
    say('Видаляю…');
    try {
      const p = await change(slug, `Магазин: видалено «${name}»`, (list, i) => list.splice(i, 1)[0]);
      erase(slug);
      refresh();
      say(`Видалено «${p.name}». Для всіх відвідувачів сайт оновиться за 1–2 хвилини.`);
      for (const path of p.images || []) await dropImage(path, p.name);
    } catch (e) { btn.disabled = false; say(e.message, true); }
  }

  /* ---------- кнопки на сторінці ---------- */
  function buttons(slug, name) {
    const a = el('button', { type: 'button', className: 'ed-btn', textContent: 'Змінити' });
    const b = el('button', { type: 'button', className: 'ed-btn ed-del', textContent: 'Видалити' });
    a.setAttribute('aria-label', `Змінити «${name()}»`);
    b.setAttribute('aria-label', `Видалити «${name()}»`);
    a.addEventListener('click', () => edit(slug, a));
    b.addEventListener('click', () => remove(slug, name(), b));
    return el('div', { className: 'ed-btns' }, a, b);
  }
  const out = el('button', { type: 'button', className: 'ed-link', textContent: 'Вийти' });
  out.addEventListener('click', () => { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); location.reload(); });
  $('main, .p-page')?.prepend(el('div', { className: 'ed-strip' }, el('div', { className: 'wrap' },
    el('b', { textContent: 'Режим редагування' }), el('a', { className: 'ed-link', href: ADMIN + '?new=1', textContent: '+ Додати товар' }),
    el('a', { className: 'ed-link', href: ADMIN, textContent: 'Адмінпанель' }), out)));
  cards().forEach(li => $('.p-body', li).append(buttons(cardSlug(li), () => $('.p-name', li).textContent)));
  if (pageSlug) $('.p-info .p-actions').after(buttons(pageSlug, () => $('.p-info h1').textContent));

  /* Сайт після збереження перебудовується 1–2 хвилини, тож одразу показуємо актуальні дані. */
  if (cards().length || pageSlug) {
    load().then(({ data }) => {
      const all = new Map(data.products.map(p => [p.slug, p]));
      new Set([...cards().map(cardSlug), pageSlug].filter(Boolean)).forEach(s => (all.has(s) ? paint(all.get(s)) : erase(s)));
      refresh();
    }).catch(e => say(e.message, true));
  }
})();
