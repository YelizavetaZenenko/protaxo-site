# Форма запису (прибрана з сайту 17.12.2026, щоб повернути пізніше)

Щоб повернути: вставити HTML у секцію #contacts у `index.html` (поруч з `.contact-info`), CSS у `css/style.css`, JS у кінець `js/main.js`. Кнопки «Записатися» вели на `#book`.

## HTML
```html
      <form id="book" class="book" novalidate>
        <h3>Заявка на запис</h3>
        <p class="form-sub">Лишіть контакти, і ми передзвонимо, щоб узгодити час.</p>
        <label>Ваше ім'я
          <input name="name" autocomplete="name" required>
        </label>
        <label>Телефон
          <input name="phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="+380" required>
        </label>
        <div class="row">
          <label>Номер авто
            <input name="plate" placeholder="AC6400ET" autocapitalize="characters">
          </label>
          <label>Тахограф
            <select name="type">
              <option>Цифровий</option>
              <option>Аналоговий</option>
              <option>Smart 1</option>
              <option>Smart 2</option>
              <option>Не знаю</option>
            </select>
          </label>
        </div>
        <label><span>Коментар <span class="opt">(необов'язково)</span></span>
          <textarea name="comment" rows="3" placeholder="Що потрібно зробити, зручний день, виїзд"></textarea>
        </label>
        <!-- пастка для ботів: людина це поле не бачить -->
        <label class="hp" aria-hidden="true">Не заповнюйте<input name="website" tabindex="-1" autocomplete="off"></label>
        <button class="button" type="submit">Надіслати заявку</button>
        <p class="form-status" role="status" aria-live="polite"></p>
      </form>
```

## CSS
```css
.book {
  display: grid; gap: 16px; align-content: start;
  padding: clamp(22px, 3vw, 36px); border-radius: 18px;
  background: var(--ink); color: #fff;
}
.book h3 { font-size: clamp(1.3rem, 1.8vw, 1.6rem); }
.form-sub { color: #c6d9dc; margin-top: -6px; font-size: .98rem; }
.book label { display: grid; gap: 6px; font-size: .92rem; color: #c6d9dc; }
.book .opt { color: #8fa9ad; }
.book input, .book select, .book textarea {
  width: 100%; min-height: 50px; padding: 0 14px;
  font: 16px var(--font); color: #fff;
  background: #0a3446; border: 1.5px solid #1e4f63; border-radius: 10px;
}
.book textarea { padding: 12px 14px; resize: vertical; min-height: 90px; }
.book select { appearance: none; padding-right: 40px;
  background: #0a3446 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2362dd98' stroke-width='2.4' stroke-linecap='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") no-repeat right 12px center / 20px; }
.book input::placeholder, .book textarea::placeholder { color: #7f9ba1; }
.book input:focus-visible, .book select:focus-visible, .book textarea:focus-visible { outline-color: var(--glow); border-color: var(--glow); }
.book [aria-invalid="true"] { border-color: #ff8a7a; }
.book .row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 14px; }
.book .button { width: 100%; background: var(--glow); border-color: var(--glow); color: var(--ink); }
.book .button:hover { background: #8be8b4; border-color: #8be8b4; }
.book .button:disabled { opacity: .6; cursor: wait; }
.hp { position: absolute !important; left: -9999px; width: 1px; height: 1px; overflow: hidden; }
.form-status { min-height: 1.5em; font-size: .98rem; color: var(--glow); }
.form-status.error { color: #ffb4a8; }
.book .row-mobile { /* @media (max-width: 420px) { .book .row { grid-template-columns: 1fr; } } */ }
```

## JS
```js
/* ================= ВІДПРАВКА ЗАЯВКИ =================
 * Єдине місце, яке треба змінити, щоб заявки кудись надходили.
 *
 * Варіант 1, Formspree: створіть форму на formspree.io і вставте її адресу:
 *   BOOKING_ENDPOINT = 'https://formspree.io/f/XXXXXXX'
 * Варіант 2, Telegram-бот або ендпоінт ProTaxo: свій сервер, що приймає JSON POST.
 *   Токен бота НЕ можна класти в цей файл, він публічний. Потрібен проміжний
 *   сервер (наприклад, Cloudflare Worker), який сам пише в Telegram.
 *
 * Поки адреса порожня, форма працює як макет і нічого не надсилає.
 */
const BOOKING_ENDPOINT = '';

async function sendBooking(data) {
  if (!BOOKING_ENDPOINT) {
    await new Promise(r => setTimeout(r, 400));
    return { ok: true, demo: true };
  }
  const res = await fetch(BOOKING_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify(data),
  });
  return { ok: res.ok };
}

/* ===================== ФОРМА ===================== */

const form = $('#book');
const status = form.querySelector('.form-status');

function setStatus(text, isError = false) {
  status.textContent = text;
  status.classList.toggle('error', isError);
}

form.addEventListener('input', e => e.target.removeAttribute('aria-invalid'));

form.addEventListener('submit', async e => {
  e.preventDefault();
  const fd = new FormData(form);
  if (fd.get('website')) return; // бот заповнив приховане поле

  const name = fd.get('name').trim();
  const phone = fd.get('phone').trim();
  const digits = phone.replace(/\D/g, '');
  const errors = [];
  if (!name) errors.push(['name', 'вкажіть ім’я']);
  if (digits.length < 10 || digits.length > 13) errors.push(['phone', 'перевірте номер телефону']);
  if (errors.length) {
    errors.forEach(([n]) => form.elements[n].setAttribute('aria-invalid', 'true'));
    form.elements[errors[0][0]].focus();
    setStatus('Будь ласка, ' + errors.map(x => x[1]).join(' і ') + '.', true);
    return;
  }

  const data = {
    name,
    phone,
    plate: fd.get('plate').trim().toUpperCase(),
    tachograph: fd.get('type'),
    comment: fd.get('comment').trim(),
    sentAt: new Date().toISOString(),
  };

  const btn = form.querySelector('button[type=submit]');
  btn.disabled = true;
  setStatus('Надсилаємо…');
  try {
    const res = await sendBooking(data);
    if (!res.ok) throw new Error('send failed');
    form.reset();
    setStatus(res.demo
      ? 'Це макет: заявка поки нікуди не надсилається. Зателефонуйте нам: +380 96 232 23 63.'
      : 'Дякуємо! Ми передзвонимо, щоб узгодити час візиту.');
  } catch {
    setStatus('Не вдалося надіслати. Зателефонуйте нам: +380 96 232 23 63.', true);
  } finally {
    btn.disabled = false;
  }
});
```
