'use strict';
/* ProTaxo v2 — дані цін і документів, меню, фото, копіювання адреси, поява блоків.
 * Щоб змінити ціни, правте лише масив PRICES нижче. */

/* ======================= ДАНІ ======================= */

const PRICES = [
  { id: 'calibration', title: 'Калібрування', open: true, rows: [
    ['Аналоговий тахограф', '2 000 грн'],
    ['Цифровий тахограф', '2 400 грн'],
    ['Смарт-тахограф (Smart 1 / Smart 2)', '5 100 грн'],
    ['Повторна видача протоколу калібрування', '200 грн'],
  ]},
  { id: 'update', title: 'Оновлення', rows: [
    ['Оновлення програмного забезпечення смарт-тахографа', '4 200 грн'],
  ]},
  { id: 'reading', title: 'Зчитування даних', rows: [
    ['З цифрового тахографа', '300 грн'],
    ['Зі смарт-тахографа', '300 грн'],
    ['З картки водія G1, G2', ''],   // без ціни: уточнюйте телефоном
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

const PRICE_NOTE = 'Ціни без ПДВ. Запчастини й матеріали оплачуються окремо.';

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

/* ========== Поява блоків з кроком (лише без reduced-motion) ========== */

if ('IntersectionObserver' in window && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.tile, .extras li, .price-group, .doc-rows li, .card, .qr-scene').forEach(el => {
    el.classList.add('reveal');
    el.style.setProperty('--d', [...el.parentElement.children].indexOf(el) * 60 + 'ms');
    io.observe(el);
  });
}
