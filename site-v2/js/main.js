'use strict';
/* ProTaxo v2 — меню, фото, копіювання адреси, поява блоків.
 * Ціни лежать у data/prices.json, у сторінку їх вставляє tools/build_site.py. */

const $ = s => document.querySelector(s);
document.documentElement.classList.add('js');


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

/* ========== Нижня панель на телефоні ========== */
// Ховаємо її, поки на екрані вже є такі самі великі кнопки.
(() => {
  const bar = $('.m-bar');
  const own = document.querySelectorAll('.hero .actions, .cta-band .actions, .contacts .actions');
  if (!bar || !own.length || !('IntersectionObserver' in window)) return;
  const seen = new Set();
  const io = new IntersectionObserver(es => {
    es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target));
    bar.classList.toggle('off', seen.size > 0);
  }, { threshold: .5 });
  own.forEach(a => io.observe(a));
})();

/* ========== Поява блоків з кроком (лише без reduced-motion) ========== */

if ('IntersectionObserver' in window && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.tile, .extras li, .price-group, .card, .qr-scene, .e-related .e-card').forEach(el => {
    el.classList.add('reveal');
    el.style.setProperty('--d', [...el.parentElement.children].indexOf(el) * 60 + 'ms');
    io.observe(el);
  });
}

/* рік у рядку про авторські права */
document.querySelectorAll("[data-year]").forEach(el => { el.textContent = Math.max(2026, new Date().getFullYear()); });
