'use strict';
/* ProTaxo v2 — дані цін і документів, меню, активний пункт, фото, копіювання адреси, поява блоків.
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
    ['Зі смарт-тахографа', '450 грн'],
    ['З картки водія', '100 грн'],
    ['Зі смарт-картки водія', '200 грн'],
  ]},
  { id: 'repair', title: 'Встановлення та ремонт', rows: [
    ['Встановлення системи тахографа з нуля', 'від 4 000 грн'],
    ['Заміна тахографа на автомобілі', 'від 800 грн'],
    ['Заміна датчика руху', 'від 300 грн'],
    ['Заміна кабелю датчика руху', 'від 1 500 грн'],
    ['Заміна роз’єму або відновлення контактів', 'від 300 грн'],
    ['Ремонт електрообладнання', '800 грн/год'],
    ['Діагностика системи тахографа на автомобілі', '500 грн'],
    ['Перевірка тахографа на стенді', '400 грн'],
    ['Повторне пломбування датчика руху', '200 грн'],
  ]},
];

const PRICE_NOTE = 'Ціни без ПДВ. Запчастини й матеріали оплачуються окремо. ' +
  'Під час встановлення з нуля до вартості робіт додається ціна обладнання та калібрування.';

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
$('#price-list').innerHTML = PRICES.map(g => `
  <article class="price-group" id="${g.id}">
    <div class="pg-head"><h3>${esc(g.title)}</h3><span>${posLabel(g.rows.length)}</span></div>
    <dl class="price-rows">${g.rows.map(([n, p]) => `<div><dt>${esc(n)}</dt><dd>${esc(p)}</dd></div>`).join('')}</dl>
  </article>`).join('');
$('#price-note').textContent = PRICE_NOTE;

$('#doc-list').innerHTML = DOCS.map(([t, d]) => `<li><b>${esc(t)}</b><span>${esc(d)}</span></li>`).join('');

// Декоративний QR-подібний візерунок для макета наклейки (це не справжній код).
(() => {
  const svg = $('#qrsvg');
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

// Підсвітка пункту меню для секції, яку зараз видно.
const links = [...nav.querySelectorAll('a')];
const sections = links.map(a => $(a.hash));
let frame = 0;
function markCurrent() {
  frame = 0;
  const line = $('.site-header').offsetHeight + Math.min(innerHeight * 0.3, 220);
  let current = -1;
  sections.forEach((s, i) => { if (s.getBoundingClientRect().top <= line) current = i; });
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) current = links.length - 1;
  links.forEach((a, i) => i === current ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'));
}
const schedule = () => { if (!frame) frame = requestAnimationFrame(markCurrent); };
addEventListener('scroll', schedule, { passive: true });
addEventListener('resize', schedule);
markCurrent();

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

/* ========== Маршрут візиту: вантажівка їде за прокручуванням ========== */

(() => {
  const route = $('#route');
  if (!route || !matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
  const road = route.querySelector('.road');
  const truck = route.querySelector('.truck');
  const stops = [...route.querySelectorAll('.stop')];
  const markers = stops.map(s => s.querySelector('.marker'));
  const statusN = route.querySelector('.rs-n');
  const statusT = route.querySelector('.rs-t');
  const vertical = matchMedia('(max-width: 760px)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let ticking = false, last = -1;

  function update() {
    ticking = false;
    const rr = road.getBoundingClientRect();
    const vh = innerHeight;
    const isV = vertical.matches;

    // центри зупинок уздовж дороги
    const centers = markers.map(m => {
      const b = m.getBoundingClientRect();
      return isV ? b.top + b.height / 2 - rr.top : b.left + b.width / 2 - rr.left;
    });
    const first = centers[0], lastC = centers[centers.length - 1];

    let at;
    if (isV) {
      // телефон: вантажівка тримається на рівні середини екрана
      at = clamp(vh * 0.55 - rr.top, first, lastC);
    } else {
      // компʼютер: рух починається, коли дорога на 75% висоти екрана, і закінчується на 30%;
      // кожна ділянка між зупинками займає однакове прокручування
      const p = clamp((vh * 0.75 - (rr.top + rr.height / 2)) / (vh * 0.45), 0, 1);
      at = first + (lastC - first) * p;
    }

    const len = isV ? rr.height : rr.width;
    route.style.setProperty('--pf', (at / len).toFixed(4));
    if (isV) route.style.setProperty('--truck-y', (at - parseFloat(getComputedStyle(truck).height) / 2) + 'px');
    else route.style.setProperty('--truck-x', (at - parseFloat(getComputedStyle(truck).width) / 2) + 'px');

    // зупинка загоряється, коли вантажівка до неї доїхала
    const reached = Math.max(0, centers.filter(c => c <= at + 2).length - 1);
    if (reached !== last) {
      last = reached;
      stops.forEach((s, k) => s.classList.toggle('on', k <= reached));
      statusN.textContent = reached + 1;
      statusT.textContent = stops[reached].querySelector('h3').textContent;
    }
  }
  const schedule = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  route.classList.add('live');
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', () => { last = -1; schedule(); });
  update();
})();

/* ========== Поява блоків з кроком (лише без reduced-motion) ========== */

if ('IntersectionObserver' in window && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.tile, .extras li, .price-group, .doc-rows li, .card').forEach(el => {
    el.classList.add('reveal');
    el.style.setProperty('--d', [...el.parentElement.children].indexOf(el) * 60 + 'ms');
    io.observe(el);
  });
}
