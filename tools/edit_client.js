'use strict';
/* Панель редактора. Додається до сторінок лише сервером tools/edit.py, на опублікований сайт не потрапляє. */
(() => {
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

  const text = el('span', { textContent: 'Редагування на цьому комп’ютері' });
  text.setAttribute('role', 'status');
  const pub = el('button', { type: 'button', textContent: 'Опублікувати на сайт', disabled: true });
  document.body.prepend(el('div', { className: 'lc' }, pub, text));

  /* ---------- публікація ---------- */
  let busy = false;
  async function check() {
    if (busy) return;
    try {
      const s = await (await fetch('/__status')).json();
      if (busy) return;
      pub.disabled = !s.changed;
      text.textContent = s.changed ? 'Є зміни, яких ще немає на сайті' : 'Усі зміни вже опубліковано';
    } catch { pub.disabled = true; text.textContent = 'Редактор зупинено. Запустіть «Редагувати магазин» ще раз.'; }
  }
  pub.addEventListener('click', async () => {
    if (!confirm('Опублікувати всі зміни на сайті?')) return;
    busy = pub.disabled = true;
    text.textContent = 'Публікую…';
    try {
      const r = await (await fetch('/__publish', { method: 'POST' })).json();
      text.textContent = r.message;
      pub.disabled = r.ok;
      setTimeout(() => { busy = false; }, 15000);
    } catch { text.textContent = 'Не вдалося опублікувати: редактор зупинено.'; busy = false; }
  });
  check();
  setInterval(check, 4000);
})();
