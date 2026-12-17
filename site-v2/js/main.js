'use strict';
/* ProTaxo v2 — дані цін і документів, меню, фото, копіювання адреси, поява блоків.
 * Щоб змінити ціни, правте лише масив PRICES нижче. */

/* ======================= ДАНІ ======================= */

const PRICES = [
  { id: 'calibration', title: 'Калібрування', open: true, rows: [
    ['Аналоговий тахограф', '1 800 грн'],
    ['Цифровий тахограф', '2 400 грн'],
    ['Смарт-тахограф (Smart 1 / Smart 2)', '5 100 грн'],
  ]},
  { id: 'update', title: 'Оновлення', rows: [
    ['Оновлення програмного забезпечення смарт-тахографа', '4 200 грн'],
  ]},
  { id: 'reading', title: 'Зчитування даних', rows: [
    ['З цифрового та смарт-тахографа', '300 грн'],
    ['З картки водія G1, G2', '100 грн'],
  ]},
  // Без цін: вартість залежить від авто й несправності, тож узгоджуємо телефоном.
  { id: 'repair', title: 'Встановлення та ремонт',
    consult: 'Для обговорення встановлення тахографа або ремонту несправності телефонуйте для запису на візит або консультації.',
    rows: [
    'Встановлення системи тахографа з нуля',
    'Заміна тахографа на автомобілі',
    'Заміна датчика руху',
    'Заміна кабелю датчика руху',
    'Заміна роз’єму або відновлення контактів',
    'Ремонт електрообладнання',
    'Діагностика системи тахографа на автомобілі',
    'Перевірка тахографа на стенді',
    'Повторне пломбування датчика руху',
  ]},
];

const PRICE_NOTE = 'Усі ціни вказано з ПДВ. Запчастини й матеріали оплачуються окремо.';

const DOCS = [
  ['Договір', 'на обслуговування, з реквізитами обох сторін'],
  ['Рахунок на оплату', 'для безготівкового розрахунку'],
  ['Акт виконаних робіт', 'з переліком робіт і даними авто'],
  ['Податкова накладна', 'для платників ПДВ'],
  ['Протокол перевірки', 'з QR-кодом для перевірки онлайн'],
];


/* ===================== РЕНДЕР ===================== */

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
document.documentElement.classList.add('js');

const posLabel = n => n + (n === 1 ? ' позиція' : n < 5 ? ' позиції' : ' позицій');
const priceList = $('#price-list');
if (priceList) priceList.innerHTML = PRICES.map(g => `
  <article class="price-group" id="${g.id}">
    <div class="pg-head"><h3>${esc(g.title)}</h3><span>${posLabel(g.rows.length)}</span></div>
    ${g.consult ? `
    <ul class="consult-list">${g.rows.map(n => `<li>${esc(n)}</li>`).join('')}</ul>
    <p class="consult">${esc(g.consult)}</p>
    <a class="btn btn-signal" href="tel:+380962322363"><svg class="ico" aria-hidden="true"><use href="#i-call"/></svg>+38 096 232 23 63</a>` : `
    <dl class="price-rows">${g.rows.map(([n, p]) => `<div><dt>${esc(n)}</dt>${p ? `<dd>${esc(p)}</dd>` : ''}</div>`).join('')}</dl>`}
  </article>`).join('');
if ($('#price-note')) $('#price-note').textContent = PRICE_NOTE;
// перехід з головної на конкретну групу цін (prices.html#repair): блоки зʼявляються після рендеру
if (priceList && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();

if ($('#doc-list')) $('#doc-list').innerHTML = DOCS.map(([t, d]) => `<li><b>${esc(t)}</b><span>${esc(d)}</span></li>`).join('');

// Декоративний QR-подібний візерунок для макета наклейки (це не справжній код).
(() => {
  const svg = $('#qrsvg');
  if (!svg) return;
  const finder = (x, y) => `<rect x="${x}" y="${y}" width="7" height="7"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="#fff"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3"/>`;
  let r = 7, cells = '';
  for (let y = 0; y < 25; y++) for (let x = 0; x < 25; x++) {
    if ((x < 8 && y < 8) || (x > 16 && y < 8) || (x < 8 && y > 16)) continue;
    r = (r * 1103515245 + 12345) % 2147483648;
    if (r % 100 < 48) cells += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
  }
  svg.innerHTML = `<g fill="#111">${finder(0, 0)}${finder(18, 0)}${finder(0, 18)}${cells}</g>`;
})();

/* ===================== МЕНЮ ===================== */

const menuBtn = $('.menu-button');
const nav = $('#navigation');
function showMenu(open) {
  menuBtn.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('visible', open);
}
menuBtn.addEventListener('click', () => showMenu(!nav.classList.contains('visible')));
nav.addEventListener('click', e => { if (e.target.closest('a')) showMenu(false); });
document.addEventListener('click', e => { if (!menuBtn.contains(e.target) && !nav.contains(e.target)) showMenu(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('visible')) { showMenu(false); menuBtn.focus(); }
});

// Поточну сторінку в меню позначено в HTML (aria-current="page").

/* ===================== ФОТО ===================== */

const viewer = $('.viewer');
if (viewer && typeof viewer.showModal === 'function') {
  const big = viewer.querySelector('img');
  document.querySelectorAll('.open-photo').forEach(link => {
    link.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      const img = link.querySelector('img');
      big.src = img.src;
      big.alt = img.alt;
      viewer.querySelector('p').textContent = link.nextElementSibling?.textContent || '';
      viewer.showModal();
    });
  });
  $('.dismiss').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });
}

/* ================ КОПІЮВАННЯ АДРЕСИ ================ */

const copyBtn = $('.copy-address');
let copyTimer;
copyBtn?.addEventListener('click', async () => {
  const label = copyBtn.querySelector('span');
  try {
    await navigator.clipboard.writeText('вул. Дубнівська, 10, с. Крупа, Луцький район, Волинська область, 45604');
    label.textContent = 'Адресу скопійовано';
  } catch {
    label.textContent = 'Не вдалося скопіювати';
  }
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { label.textContent = 'Скопіювати адресу'; }, 3000);
});

/* ========== Помилки тахографів: пошук і фільтри ========== */
// Список уже є в HTML (згенерований tools/build_errors.py); тут лише ховаємо зайве.
(() => {
  const list = $('#e-list');
  const q = $('#e-q');
  if (!list || !q) return;
  const m = $('#e-m'), c = $('#e-c'), count = $('#e-count'), empty = $('#e-empty');
  const cards = [...list.children];
  const norm = s => s.toLowerCase().replace(/[’'`ʼ]/g, '').replace(/\s+/g, ' ').trim();
  const params = new URLSearchParams(location.search);
  q.value = params.get('q') || '';
  m.value = params.get('m') || '';
  c.value = params.get('c') || '';
  const plural = n => n % 10 === 1 && n % 100 !== 11 ? 'помилка' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'помилки' : 'помилок';

  function apply() {
    const words = norm(q.value).split(' ').filter(Boolean);
    let shown = 0;
    cards.forEach(li => {
      const hay = norm(li.dataset.search);
      const ok = (!m.value || li.dataset.man === m.value) && (!c.value || li.dataset.cat === c.value) &&
                 words.every(w => hay.includes(w));
      li.hidden = !ok;
      if (ok) shown++;
    });
    const filtered = words.length || m.value || c.value;
    count.textContent = filtered ? `Знайдено: ${shown} ${plural(shown)}` : `Помилок у довіднику: ${cards.length}`;
    empty.hidden = shown > 0;
    // фільтр у адресі, щоб посиланням можна було поділитися
    const p = new URLSearchParams();
    if (q.value.trim()) p.set('q', q.value.trim());
    if (m.value) p.set('m', m.value);
    if (c.value) p.set('c', c.value);
    history.replaceState(null, '', p.toString() ? '?' + p : location.pathname);
  }
  q.addEventListener('input', apply);
  m.addEventListener('change', apply);
  c.addEventListener('change', apply);
  q.form.addEventListener('submit', e => { e.preventDefault(); apply(); });
  q.form.addEventListener('reset', () => setTimeout(apply));
  apply();
})();

/* ========== Поява блоків з кроком (лише без reduced-motion) ========== */

if ('IntersectionObserver' in window && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.tile, .extras li, .price-group, .doc-rows li, .card, .qr-scene, .e-related .e-card').forEach(el => {
    el.classList.add('reveal');
    el.style.setProperty('--d', [...el.parentElement.children].indexOf(el) * 60 + 'ms');
    io.observe(el);
  });
}
