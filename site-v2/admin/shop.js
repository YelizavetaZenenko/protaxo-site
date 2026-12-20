'use strict';
/* Адмінпанель «Магазин».
 * Читає й зберігає site-v2/data/shop.json, фото кладе в site-v2/images/shop/ через GitHub API.
 * Після збереження GitHub Actions сам генерує сторінки й публікує сайт.
 * Ключ доступу той самий, що й у розділі «Помилки», і зберігається лише в цьому браузері. */

const REPO = 'YelizavetaZenenko/protaxo-site';
const BRANCH = 'main';
const API = `https://api.github.com/repos/${REPO}/contents/`;
const FILE = 'site-v2/data/shop.json';
const IMG_DIR = 'images/shop/';
const SITE = 'https://yelizavetazenenko.github.io/protaxo-site/';
const KEY = 'protaxo-admin-token';
const NEW_OPTION = '__new__';
const MAX_SIDE = 1400;
const AVAIL = { in_stock: 'В наявності', order: 'Під замовлення', out: 'Немає в наявності' };

const $ = s => document.querySelector(s);
let token = sessionStorage.getItem(KEY) || localStorage.getItem(KEY) || '';
let data = null;
let sha = '';
let editing = null;
let imgs = []; // [{ path } | { blob, ext, url }]

/* ---------- base64 ---------- */
const fromB64 = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));
function bytesToB64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
const toB64 = str => bytesToB64(new TextEncoder().encode(str));

/* ---------- транслітерація для адреси сторінки ---------- */
const TR = { а:'a',б:'b',в:'v',г:'h',ґ:'g',д:'d',е:'e',є:'ie',ж:'zh',з:'z',и:'y',і:'i',ї:'i',й:'i',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'kh',ц:'ts',ч:'ch',ш:'sh',щ:'shch',ь:'',ю:'iu',я:'ia',ы:'y',э:'e',ё:'io',ъ:'' };
const slugify = s => s.toLowerCase().replace(/[’'`ʼ]/g, '').split('').map(ch => TR[ch] ?? ch).join('')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '');
const money = v => v.toLocaleString('uk-UA').replace(/\u00a0/g, ' ') + ' грн';

/* ---------- GitHub API ---------- */
async function gh(url, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28', ...(opts.headers || {}) },
    cache: 'no-store',
  });
  if (!res.ok) {
    const err = new Error(res.status === 401 ? 'Ключ недійсний або прострочений.' :
      res.status === 403 || res.status === 404 ? 'У ключа немає доступу до репозиторію protaxo-site (потрібен дозвіл Contents: Read and write).' :
      res.status === 409 || res.status === 422 ? 'Файл щойно змінився в іншому місці.' : `GitHub відповів помилкою ${res.status}.`);
    err.status = res.status;
    throw err;
  }
  return res.status === 204 ? null : res.json();
}

async function load() {
  const file = await gh(`${API}${FILE}?ref=${BRANCH}`);
  sha = file.sha;
  data = JSON.parse(fromB64(file.content));
  data.categories ||= []; data.products ||= [];
}
async function saveData(message) {
  const res = await gh(API + FILE, { method: 'PUT', body: JSON.stringify({ message, content: toB64(JSON.stringify(data, null, 2) + '\n'), sha, branch: BRANCH }) });
  sha = res.content.sha;
}
async function uploadImage(path, blob, name) {
  const b64 = bytesToB64(new Uint8Array(await blob.arrayBuffer()));
  await gh(API + 'site-v2/' + path, { method: 'PUT', body: JSON.stringify({ message: `Магазин: фото для «${name}»`, content: b64, branch: BRANCH }) });
}
async function deleteFile(path, name) {
  try {
    const f = await gh(`${API}site-v2/${path}?ref=${BRANCH}`);
    await gh(API + 'site-v2/' + path, { method: 'DELETE', body: JSON.stringify({ message: `Магазин: прибрано фото «${name}»`, sha: f.sha, branch: BRANCH }) });
  } catch { /* фото вже немає — не страшно */ }
}

/* ---------- фото: зменшення перед завантаженням ---------- */
async function prepare(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const ctx = c.getContext('2d');
  let blob = await new Promise(r => { ctx.drawImage(bmp, 0, 0, c.width, c.height); c.toBlob(r, 'image/webp', 0.85); });
  if (blob && blob.type === 'image/webp') return { blob, ext: 'webp' };
  ctx.globalCompositeOperation = 'destination-over'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.86));
  return { blob, ext: 'jpg' };
}

/* ---------- вхід ---------- */
async function signIn() {
  const msg = $('#a-auth-msg');
  msg.textContent = 'Перевіряю ключ…';
  try {
    const repo = await gh(`https://api.github.com/repos/${REPO}`);
    if (repo.permissions && !repo.permissions.push) throw new Error('Ключ лише для читання. Увімкніть Contents: Read and write.');
    await load();
    try { const me = await gh('https://api.github.com/user'); $('#a-login').textContent = me.login; } catch { /* немає доступу до профілю — не страшно */ }
    msg.textContent = '';
    $('#a-auth').hidden = true; $('#a-app').hidden = false; $('#a-user').hidden = false;
    render();
    // перехід із кнопок на сторінках магазину
    const params = new URLSearchParams(location.search), slug = params.get('edit');
    if (slug && data.products.some(p => p.slug === slug)) openEditor(slug);
    else if (params.has('new')) openEditor();
    history.replaceState(null, '', location.pathname);
  } catch (e) {
    msg.textContent = e.message;
    if (e.status === 401) forget();
  }
}
function forget() { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); token = ''; }
$('#a-login-form').addEventListener('submit', e => {
  e.preventDefault();
  forget();
  token = $('#a-token').value.trim();
  ($('#a-remember').checked ? localStorage : sessionStorage).setItem(KEY, token);
  $('#a-token').value = '';
  signIn();
});
$('#a-logout').addEventListener('click', () => { forget(); location.reload(); });

/* ---------- список ---------- */
function status(text, ok = true) { const s = $('#a-status'); s.textContent = text; s.classList.toggle('ok', ok); }
const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);

function render() {
  const q = $('#a-filter').value.trim().toLowerCase();
  const rows = data.products.filter(p => !q || [p.name, p.sku, p.category, p.brand].join(' ').toLowerCase().includes(q));
  const tb = $('#a-rows');
  tb.replaceChildren();
  if (!rows.length) {
    const tr = tb.insertRow(); tr.className = 'a-empty';
    const td = tr.insertCell(); td.colSpan = 6;
    td.textContent = data.products.length ? 'Нічого не знайдено' : 'Поки немає жодного товару. Натисніть «Додати товар».';
    return;
  }
  rows.forEach(p => {
    const tr = tb.insertRow();
    const ph = tr.insertCell();
    if (p.images?.[0]) ph.append(el('img', { className: 'a-thumb', loading: 'lazy', src: '../' + p.images[0], alt: '' }));
    else ph.textContent = '—';
    [p.name, p.category, p.price ? money(p.price) : 'уточнюйте', AVAIL[p.availability] || ''].forEach(t => { tr.insertCell().textContent = t; });
    const box = el('div', { className: 'a-acts' }); tr.insertCell().append(box);
    const view = el('a', { className: 'btn btn-ghost-dark', textContent: 'Сторінка', href: `${SITE}shop/${p.slug}.html`, target: '_blank', rel: 'noreferrer' });
    const edit = el('button', { type: 'button', className: 'btn btn-ghost-dark', textContent: 'Редагувати' });
    const del = el('button', { type: 'button', className: 'btn a-del', textContent: 'Видалити' });
    edit.addEventListener('click', () => openEditor(p.slug));
    del.addEventListener('click', () => remove(p.slug));
    box.append(view, edit, del);
  });
}
$('#a-filter').addEventListener('input', render);

/* ---------- редактор ---------- */
const dlg = $('#a-dialog');

function fillSelect(sel, values, current) {
  sel.replaceChildren(new Option('Оберіть…', ''));
  values.forEach(v => sel.add(new Option(v, v)));
  if (current && !values.includes(current)) sel.add(new Option(current, current));
  sel.add(new Option('+ Додати нову…', NEW_OPTION));
  sel.value = current || '';
  sel.dataset.prev = sel.value;
}
$('#f-cat').addEventListener('change', () => {
  const sel = $('#f-cat');
  if (sel.value !== NEW_OPTION) { sel.dataset.prev = sel.value; return; }
  const name = (prompt('Нова категорія:') || '').trim();
  if (name) { if (!data.categories.includes(name)) data.categories.push(name); fillSelect(sel, data.categories, name); }
  else sel.value = sel.dataset.prev || '';
});

function renderImgs() {
  const box = $('#f-imgs');
  box.replaceChildren();
  imgs.forEach((im, i) => {
    const card = el('div', { className: 'a-img' + (im.blob ? ' is-new' : '') });
    if (i === 0) card.append(el('span', { className: 'a-main-tag', textContent: 'головне' }));
    card.append(el('img', { src: im.url || '../' + im.path, alt: '' }));
    const acts = el('div', { className: 'a-img-acts' });
    const left = el('button', { type: 'button', textContent: '←', title: 'Перемістити ліворуч' });
    const right = el('button', { type: 'button', textContent: '→', title: 'Перемістити праворуч' });
    const del = el('button', { type: 'button', textContent: '×', title: 'Прибрати фото' });
    left.disabled = i === 0; right.disabled = i === imgs.length - 1;
    left.addEventListener('click', () => { [imgs[i - 1], imgs[i]] = [imgs[i], imgs[i - 1]]; renderImgs(); });
    right.addEventListener('click', () => { [imgs[i + 1], imgs[i]] = [imgs[i], imgs[i + 1]]; renderImgs(); });
    del.addEventListener('click', () => { if (im.url) URL.revokeObjectURL(im.url); imgs.splice(i, 1); renderImgs(); });
    acts.append(left, right, del);
    card.append(acts);
    box.append(card);
  });
  if (imgs.length < 8) {
    const drop = el('label', { className: 'a-drop' });
    const input = el('input', { type: 'file', accept: 'image/*', multiple: true });
    input.addEventListener('change', async () => {
      const msg = $('#a-form-msg');
      for (const f of [...input.files].slice(0, 8 - imgs.length)) {
        try { const r = await prepare(f); imgs.push({ ...r, url: URL.createObjectURL(r.blob) }); }
        catch { msg.classList.remove('ok'); msg.textContent = `Не вдалося відкрити «${f.name}». Спробуйте JPG або PNG.`; }
      }
      renderImgs();
    });
    drop.append(input, document.createTextNode('+ Додати фото'));
    box.append(drop);
  }
}

let slugTouched = false;
$('#f-name').addEventListener('input', () => { if (!editing && !slugTouched) $('#f-slug').value = slugify($('#f-name').value); });
$('#f-slug').addEventListener('input', () => { slugTouched = true; });

function openEditor(slug = null) {
  editing = slug;
  slugTouched = false;
  const p = slug ? data.products.find(x => x.slug === slug) : {};
  $('#a-dialog-title').textContent = slug ? 'Редагування товару' : 'Новий товар';
  $('#f-name').value = p.name || '';
  fillSelect($('#f-cat'), data.categories, p.category);
  $('#f-avail').value = p.availability || 'in_stock';
  $('#f-price').value = p.price || '';
  $('#f-sku').value = p.sku || '';
  $('#f-brand').value = p.brand || '';
  $('#f-desc').value = p.description || '';
  $('#f-specs').value = (p.specs || []).join('\n');
  $('#f-slug').value = p.slug || '';
  $('#f-slug').readOnly = !!slug;
  $('#f-slug-note').textContent = slug
    ? 'Адресу опублікованої сторінки не змінюємо, щоб не зламати посилання в Google.'
    : 'Створюється з назви автоматично. Після публікації її вже не змінити.';
  imgs = (p.images || []).map(path => ({ path }));
  renderImgs();
  $('#a-form-msg').textContent = '';
  dlg.showModal();
  $('#f-name').focus();
}
function closeEditor() { imgs.forEach(i => i.url && URL.revokeObjectURL(i.url)); dlg.close(); }
$('#a-new').addEventListener('click', () => openEditor());
$('#a-cancel').addEventListener('click', closeEditor);
$('#a-cancel-x').addEventListener('click', closeEditor);

$('#a-form').addEventListener('submit', async ev => {
  ev.preventDefault();
  const msg = $('#a-form-msg');
  msg.classList.remove('ok');
  const price = parseInt($('#f-price').value, 10);
  const item = {
    slug: $('#f-slug').value.trim(),
    name: $('#f-name').value.trim(),
    category: $('#f-cat').value,
    price: price > 0 ? price : null,
    availability: $('#f-avail').value,
    sku: $('#f-sku').value.trim(),
    brand: $('#f-brand').value.trim(),
    description: $('#f-desc').value.trim(),
    specs: $('#f-specs').value.split('\n').map(s => s.trim()).filter(Boolean),
    images: [],
    updated: new Date().toISOString().slice(0, 10),
  };
  if (!item.name || !item.description || !item.category || item.category === NEW_OPTION) { msg.textContent = 'Заповніть назву, опис і категорію.'; return; }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(item.slug)) { msg.textContent = 'Адреса сторінки: лише латинські літери, цифри й дефіс.'; return; }
  if (!editing && data.products.some(x => x.slug === item.slug)) { msg.textContent = 'Товар з такою адресою вже є. Змініть адресу сторінки.'; return; }

  const save = $('#a-save');
  save.disabled = true;
  msg.classList.add('ok');
  const backup = JSON.stringify(data);
  try {
    // 1. нові фото
    let n = 0;
    for (const im of imgs) {
      if (im.path) { item.images.push(im.path); continue; }
      n++;
      msg.textContent = `Завантажую фото ${n}…`;
      const path = `${IMG_DIR}${item.slug}-${Date.now().toString(36)}${n}.${im.ext}`;
      await uploadImage(path, im.blob, item.name);
      im.path = path;
      item.images.push(path);
    }
    // 2. дані товару
    msg.textContent = 'Зберігаю…';
    const old = editing ? data.products.find(x => x.slug === editing) : null;
    if (old) data.products[data.products.indexOf(old)] = item;
    else data.products.push(item);
    await saveData(`Магазин: ${editing ? 'оновлено' : 'додано'} «${item.name}»`);
    // 3. фото, які прибрали
    for (const path of (old?.images || []).filter(p => !item.images.includes(p))) await deleteFile(path, item.name);
    closeEditor();
    render();
    status(`Збережено «${item.name}». Сайт оновиться за 1–2 хвилини.`);
  } catch (e) {
    data = JSON.parse(backup);
    msg.classList.remove('ok');
    msg.textContent = e.status === 409 || e.status === 422
      ? 'Дані щойно змінилися в іншій вкладці чи на GitHub. Закрийте вікно, оновіть сторінку й повторіть.'
      : e.message;
  } finally { save.disabled = false; }
});

async function remove(slug) {
  const p = data.products.find(x => x.slug === slug);
  if (!confirm(`Видалити «${p.name}»? Сторінка товару зникне з сайту після оновлення.`)) return;
  const backup = JSON.stringify(data);
  data.products = data.products.filter(x => x.slug !== slug);
  status('Видаляю…');
  try {
    await saveData(`Магазин: видалено «${p.name}»`);
    for (const path of p.images || []) await deleteFile(path, p.name);
    render();
    status(`Видалено «${p.name}». Сайт оновиться за 1–2 хвилини.`);
  } catch (err) {
    data = JSON.parse(backup);
    status(err.message, false);
  }
}

if (token) signIn();
