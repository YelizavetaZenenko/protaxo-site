'use strict';
/* Магазин: пошук і фільтр каталогу, галерея товару, кошик.
 * Кошик зберігається лише в цьому браузері (localStorage). Замовлення надсилається
 * повідомленням у WhatsApp або копіюється для Viber / Telegram — сервера немає. */
(() => {
  const $ = s => document.querySelector(s);
  const PHONE_WA = '380962322363';
  const KEY = 'protaxo-cart';
  const money = v => v.toLocaleString('uk-UA').replace(/\u00a0/g, ' ') + ' грн';

  /* ---------- каталог: пошук і фільтр ---------- */
  const list = $('#p-list'), q = $('#p-q');
  if (list && q) {
    const c = $('#p-c') || { value: '' }, chips = [...document.querySelectorAll('#p-chips button')], count = $('#p-count'), none = $('#p-none');
    const more = $('#p-more'), STEP = 48;
    let cards = [...list.children];
    let limit = STEP, tag = '';
    const norm = s => s.toLowerCase().replace(/[’'`ʼ]/g, '').replace(/\s+/g, ' ').trim();
    let texts = cards.map(li => norm(li.dataset.search));
    const params = new URLSearchParams(location.search);
    q.value = params.get('q') || '';
    c.value = params.get('c') || '';
    if (chips.some(b => b.dataset.tag === params.get('t'))) tag = params.get('t');
    const apply = () => {
      const words = norm(q.value).split(' ').filter(Boolean);
      let shown = 0;
      cards.forEach((li, i) => {
        const ok = (!c.value || li.dataset.cat === c.value) && (!tag || li.dataset.tags.split('|').includes(tag)) && words.every(w => texts[i].includes(w));
        if (ok) shown++;
        li.hidden = !ok || shown > limit;
      });
      if (more) {
        more.hidden = shown <= limit;
        more.textContent = `Показати ще ${Math.min(STEP, shown - limit)}`;
      }
      count.textContent = words.length || c.value || tag ? `Знайдено товарів: ${shown}` : `Товарів: ${cards.length}`;
      none.hidden = shown > 0;
      chips.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tag === tag)));
      const p = new URLSearchParams();
      if (q.value.trim()) p.set('q', q.value.trim());
      if (c.value) p.set('c', c.value);
      if (tag) p.set('t', tag);
      history.replaceState(null, '', p.toString() ? '?' + p : location.pathname);
    };
    list.addEventListener('shop:refresh', () => { // після правок у режимі редагування
      cards = [...list.children];
      texts = cards.map(li => norm(li.dataset.search));
      apply();
    });
    const restart = () => { limit = STEP; apply(); };
    q.addEventListener('input', restart);
    c.addEventListener?.('change', restart);
    chips.forEach(b => b.addEventListener('click', () => { tag = b.dataset.tag; restart(); }));
    more?.addEventListener('click', () => {
      const from = limit;
      limit += STEP;
      apply();
      cards.filter(li => !li.hidden)[from]?.querySelector('.p-name a').focus({ preventScroll: true });
    });
    q.form.addEventListener('submit', e => { e.preventDefault(); restart(); });
    q.form.addEventListener('reset', () => { tag = ''; setTimeout(restart); });
    apply();
  }

  /* ---------- режим редагування: лише після входу в адмінпанель ---------- */
  const me = document.currentScript?.src;
  try {
    if (me && (sessionStorage.getItem('protaxo-admin-token') || localStorage.getItem('protaxo-admin-token'))) {
      document.head.append(Object.assign(document.createElement('script'), { src: me.replace('shop.js', 'shop-edit.js') }));
    }
  } catch { /* сховище вимкнено */ }

  /* ---------- випадаючий каталог груп ---------- */
  const cat = $('.g-cat');
  if (cat) {
    // список уміщується на екрані під кнопкою, а щойно сторінку гортають — згортається
    const menu = cat.querySelector('ul');
    let openedAt = 0;
    cat.addEventListener('toggle', () => {
      if (!cat.open) return;
      openedAt = window.scrollY;
      const room = window.innerHeight - cat.querySelector('summary').getBoundingClientRect().bottom - 20;
      menu.style.maxHeight = Math.max(room, 180) + 'px';
    });
    window.addEventListener('scroll', () => { if (cat.open && Math.abs(window.scrollY - openedAt) > 30) cat.open = false; }, { passive: true });
    document.addEventListener('click', e => { if (!cat.contains(e.target)) cat.open = false; });
    cat.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !cat.open) return;
      cat.open = false;
      cat.querySelector('summary').focus();
    });
    cat.addEventListener('focusout', e => { if (e.relatedTarget && !cat.contains(e.relatedTarget)) cat.open = false; });
  }

  /* ---------- галерея товару ---------- */
  const main = $('#p-main');
  document.querySelectorAll('.p-thumb').forEach(b => b.addEventListener('click', () => {
    main.src = b.dataset.src;
    document.querySelectorAll('.p-thumb').forEach(x => x.removeAttribute('aria-current'));
    b.setAttribute('aria-current', 'true');
  }));

  /* ---------- кошик ---------- */
  const dlg = $('#cart');
  if (!dlg) return;
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem(KEY)) || []; } catch { cart = []; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch { /* приватний режим */ } };

  function render() {
    const n = cart.reduce((s, i) => s + i.qty, 0);
    const badge = $('#cart-n');
    badge.textContent = n;
    badge.hidden = n === 0;
    $('#cart-open').setAttribute('aria-label', n ? `Кошик, товарів: ${n}` : 'Кошик');
    $('#cart-empty').hidden = n > 0;
    $('#cart-foot').hidden = n === 0;
    const ul = $('#cart-list');
    ul.replaceChildren();
    cart.forEach((it, idx) => {
      const li = document.createElement('li');
      li.className = 'cart-item';
      const name = document.createElement('span');
      name.className = 'ci-name';
      name.textContent = it.name;
      const qty = document.createElement('span');
      qty.className = 'ci-qty';
      const minus = Object.assign(document.createElement('button'), { type: 'button', textContent: '−', ariaLabel: `Менше: ${it.name}` });
      const val = Object.assign(document.createElement('output'), { textContent: it.qty });
      const plus = Object.assign(document.createElement('button'), { type: 'button', textContent: '+', ariaLabel: `Більше: ${it.name}` });
      minus.addEventListener('click', () => { it.qty--; if (it.qty < 1) cart.splice(idx, 1); save(); render(); });
      plus.addEventListener('click', () => { it.qty = Math.min(it.qty + 1, 99); save(); render(); });
      qty.append(minus, val, plus);
      const sum = document.createElement('span');
      sum.className = 'ci-sum';
      sum.textContent = it.price ? money(it.price * it.qty) : 'ціну уточнимо';
      const del = Object.assign(document.createElement('button'), { type: 'button', className: 'ci-del', ariaLabel: `Прибрати: ${it.name}` });
      del.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#i-close"/></svg>';
      del.addEventListener('click', () => { cart.splice(idx, 1); save(); render(); });
      li.append(name, qty, sum, del);
      ul.append(li);
    });
    const total = cart.reduce((s, i) => s + (i.price || 0) * i.qty, 0);
    const unknown = cart.some(i => !i.price);
    $('#cart-total').textContent = (total ? money(total) : '') + (unknown ? (total ? ' + ' : '') + 'ціну уточнимо' : '');
  }

  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-add]');
    if (!btn) return;
    const item = JSON.parse(btn.dataset.add);
    const found = cart.find(i => i.slug === item.slug);
    if (found) { found.qty = Math.min(found.qty + 1, 99); found.price = item.price; found.name = item.name; }
    else cart.push({ ...item, qty: 1 });
    save();
    render();
    const old = btn.lastChild.textContent;
    btn.lastChild.textContent = 'Додано';
    btn.classList.add('is-added');
    setTimeout(() => { btn.lastChild.textContent = old; btn.classList.remove('is-added'); }, 1400);
  });

  $('#cart-open').addEventListener('click', () => { $('#cart-msg').textContent = ''; dlg.showModal(); });
  dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

  function orderText() {
    const f = $('#cart-form');
    const lines = ['Замовлення з сайту ProTaxo:', ''];
    cart.forEach((i, n) => lines.push(`${n + 1}. ${i.name} — ${i.qty} шт.` + (i.price ? ` × ${money(i.price)}` : ' (ціну уточнити)')));
    const total = cart.reduce((s, i) => s + (i.price || 0) * i.qty, 0);
    if (total) lines.push('', `Разом: ${money(total)}` + (cart.some(i => !i.price) ? ' + позиції без ціни' : ''));
    const name = f.name.value.trim(), phone = f.phone.value.trim(), note = f.note.value.trim();
    if (name || phone || note) lines.push('');
    if (name) lines.push(`Ім'я: ${name}`);
    if (phone) lines.push(`Телефон: ${phone}`);
    if (note) lines.push(`Коментар: ${note}`);
    return lines.join('\n');
  }

  $('#cart-form').addEventListener('submit', e => {
    e.preventDefault();
    window.open(`https://wa.me/${PHONE_WA}?text=${encodeURIComponent(orderText())}`, '_blank', 'noopener');
    $('#cart-msg').textContent = 'Відкриваємо WhatsApp. Натисніть «Надіслати» в чаті.';
  });

  $('#cart-copy').addEventListener('click', async () => {
    const msg = $('#cart-msg');
    try {
      await navigator.clipboard.writeText(orderText());
      msg.replaceChildren('Скопійовано. Відкрийте ',
        Object.assign(document.createElement('a'), { href: 'viber://chat?number=%2B380962322363', textContent: 'Viber' }), ' або ',
        Object.assign(document.createElement('a'), { href: 'https://t.me/+380962322363', textContent: 'Telegram', target: '_blank', rel: 'noopener' }),
        ' і вставте повідомлення в чат.');
    } catch {
      msg.textContent = 'Не вдалося скопіювати. Зателефонуйте нам: +380 96 232 23 63.';
    }
  });

  window.addEventListener('storage', ev => { if (ev.key === KEY) { try { cart = JSON.parse(ev.newValue) || []; } catch { cart = []; } render(); } });
  render();
})();
