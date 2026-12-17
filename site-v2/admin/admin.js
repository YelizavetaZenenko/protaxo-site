'use strict';
/* Адмінпанель «Помилки тахографів».
 * Читає й зберігає site-v2/data/errors.json у репозиторії через GitHub API.
 * Після збереження GitHub Actions сам генерує сторінки й публікує сайт.
 * Ключ доступу зберігається лише в цьому браузері (sessionStorage або, за бажанням, localStorage). */

const REPO = 'YelizavetaZenenko/protaxo-site';
const BRANCH = 'main';
const FILE = 'site-v2/data/errors.json';
const API = `https://api.github.com/repos/${REPO}/contents/${FILE}`;
const SITE = 'https://yelizavetazenenko.github.io/protaxo-site/';
const KEY = 'protaxo-admin-token';
const NEW_OPTION = '__new__';

const $ = s => document.querySelector(s);
let token = sessionStorage.getItem(KEY) || localStorage.getItem(KEY) || '';
let data = null;   // вміст errors.json
let sha = '';      // версія файлу на GitHub (для безпечного збереження)
let editing = null; // slug помилки, яку редагуємо, або null для нової

/* ---------- UTF-8 ⇄ base64 ---------- */
const fromB64 = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));
function toB64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/* ---------- Транслітерація для адреси сторінки (КМУ 2010, спрощено) ---------- */
const TR = { а:'a',б:'b',в:'v',г:'h',ґ:'g',д:'d',е:'e',є:'ie',ж:'zh',з:'z',и:'y',і:'i',ї:'i',й:'i',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'kh',ц:'ts',ч:'ch',ш:'sh',щ:'shch',ь:'',ю:'iu',я:'ia',ы:'y',э:'e',ё:'io',ъ:'' };
const slugify = s => s.toLowerCase().replace(/[’'`ʼ]/g, '').split('').map(ch => TR[ch] ?? ch).join('')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '');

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
  return res.json();
}

async function load() {
  const file = await gh(`${API}?ref=${BRANCH}`);
  sha = file.sha;
  data = JSON.parse(fromB64(file.content));
  data.manufacturers ||= []; data.categories ||= []; data.errors ||= [];
}

async function save(message) {
  const body = { message, content: toB64(JSON.stringify(data, null, 2) + '\n'), sha, branch: BRANCH };
  const res = await gh(API, { method: 'PUT', body: JSON.stringify(body) });
  sha = res.content.sha;
}

/* ---------- Вхід ---------- */
async function signIn() {
  const msg = $('#a-auth-msg');
  msg.textContent = 'Перевіряю ключ…';
  try {
    const repo = await gh(`https://api.github.com/repos/${REPO}`);
    if (repo.permissions && !repo.permissions.push) throw new Error('Ключ лише для читання. Увімкніть Contents: Read and write.');
    await load();
    try { const me = await gh('https://api.github.com/user'); $('#a-login').textContent = me.login; } catch { /* для fine-grained ключа ім'я може бути недоступне */ }
    msg.textContent = '';
    $('#a-auth').hidden = true;
    $('#a-app').hidden = false;
    $('#a-user').hidden = false;
    render();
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

/* ---------- Список ---------- */
function status(text, ok = true) { const s = $('#a-status'); s.textContent = text; s.classList.toggle('ok', ok); }

function render() {
  const q = $('#a-filter').value.trim().toLowerCase();
  const rows = data.errors.filter(e => !q || [e.code, e.title, e.manufacturer, e.category, e.models].join(' ').toLowerCase().includes(q));
  const tb = $('#a-rows');
  tb.replaceChildren();
  if (!rows.length) {
    const tr = tb.insertRow(); tr.className = 'a-empty';
    const td = tr.insertCell(); td.colSpan = 6; td.textContent = data.errors.length ? 'Нічого не знайдено' : 'Поки немає жодної помилки. Натисніть «Додати помилку».';
    return;
  }
  rows.forEach(e => {
    const tr = tb.insertRow();
    [e.code || '—', e.title, e.manufacturer, e.category, e.updated || ''].forEach(t => { tr.insertCell().textContent = t; });
    const td = tr.insertCell(); const box = document.createElement('div'); box.className = 'a-acts'; td.append(box);
    const view = Object.assign(document.createElement('a'), { className: 'btn btn-ghost-dark', textContent: 'Сторінка', href: `${SITE}errors/${e.slug}.html`, target: '_blank', rel: 'noreferrer' });
    const edit = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-ghost-dark', textContent: 'Редагувати' });
    const del = Object.assign(document.createElement('button'), { type: 'button', className: 'btn a-del', textContent: 'Видалити' });
    edit.addEventListener('click', () => openEditor(e.slug));
    del.addEventListener('click', () => remove(e.slug));
    box.append(view, edit, del);
  });
}
$('#a-filter').addEventListener('input', render);

/* ---------- Редактор ---------- */
const dlg = $('#a-dialog');
const lines = s => s.split('\n').map(x => x.trim()).filter(Boolean);

function fillSelect(sel, values, current) {
  sel.replaceChildren(new Option('Оберіть…', ''));
  values.forEach(v => sel.add(new Option(v, v)));
  if (current && !values.includes(current)) sel.add(new Option(current, current));
  sel.add(new Option('+ Додати новий…', NEW_OPTION));
  sel.value = current || '';
  sel.dataset.prev = sel.value;
}
function onNewOption(sel, list, label) {
  sel.addEventListener('change', () => {
    if (sel.value !== NEW_OPTION) { sel.dataset.prev = sel.value; return; }
    const name = (prompt(`Новий ${label}:`) || '').trim();
    if (name) {
      if (!list().includes(name)) list().push(name);
      fillSelect(sel, list(), name);
    } else sel.value = sel.dataset.prev || '';
  });
}
onNewOption($('#f-man'), () => data.manufacturers, 'виробник');
onNewOption($('#f-cat'), () => data.categories, 'категорія');

let slugTouched = false;
function autoSlug() {
  if (editing || slugTouched) return;
  $('#f-slug').value = slugify([$('#f-code').value, $('#f-title').value].filter(Boolean).join(' '));
}
$('#f-title').addEventListener('input', autoSlug);
$('#f-code').addEventListener('input', autoSlug);
$('#f-slug').addEventListener('input', () => { slugTouched = true; });

function openEditor(slug = null) {
  editing = slug;
  slugTouched = false;
  const e = slug ? data.errors.find(x => x.slug === slug) : {};
  $('#a-dialog-title').textContent = slug ? 'Редагування помилки' : 'Нова помилка';
  $('#f-title').value = e.title || '';
  $('#f-code').value = e.code || '';
  $('#f-models').value = e.models || '';
  fillSelect($('#f-man'), data.manufacturers, e.manufacturer);
  fillSelect($('#f-cat'), data.categories, e.category);
  $('#f-desc').value = e.description || '';
  $('#f-causes').value = (e.causes || []).join('\n');
  $('#f-solution').value = (e.solution || []).join('\n');
  $('#f-visit').checked = !!e.visit;
  $('#f-slug').value = e.slug || '';
  $('#f-slug').readOnly = !!slug;
  $('#f-slug-note').textContent = slug
    ? 'Адресу опублікованої сторінки не змінюємо, щоб не зламати посилання в Google.'
    : 'Створюється з назви автоматично. Після публікації її вже не змінити.';
  $('#a-form-msg').textContent = '';
  dlg.showModal();
  $('#f-title').focus();
}
$('#a-new').addEventListener('click', () => openEditor());
$('#a-cancel').addEventListener('click', () => dlg.close());
$('#a-cancel-x').addEventListener('click', () => dlg.close());

$('#a-form').addEventListener('submit', async ev => {
  ev.preventDefault();
  const msg = $('#a-form-msg');
  const item = {
    slug: $('#f-slug').value.trim(),
    code: $('#f-code').value.trim(),
    title: $('#f-title').value.trim(),
    manufacturer: $('#f-man').value,
    models: $('#f-models').value.trim(),
    category: $('#f-cat').value,
    description: $('#f-desc').value.trim(),
    causes: lines($('#f-causes').value),
    solution: lines($('#f-solution').value),
    visit: $('#f-visit').checked,
    updated: new Date().toISOString().slice(0, 10),
  };
  if (!item.title || !item.description || !item.manufacturer || item.manufacturer === NEW_OPTION || !item.category || item.category === NEW_OPTION) {
    msg.textContent = 'Заповніть назву, опис, виробника й категорію.'; return;
  }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(item.slug)) { msg.textContent = 'Адреса сторінки: лише латинські літери, цифри й дефіс.'; return; }
  if (!editing && data.errors.some(x => x.slug === item.slug)) { msg.textContent = 'Помилка з такою адресою вже є. Змініть адресу сторінки.'; return; }

  const backup = JSON.stringify(data);
  if (editing) data.errors[data.errors.findIndex(x => x.slug === editing)] = item;
  else data.errors.push(item);

  $('#a-save').disabled = true;
  msg.classList.add('ok'); msg.textContent = 'Зберігаю…';
  try {
    await save(`Помилки тахографів: ${editing ? 'оновлено' : 'додано'} «${item.title}»`);
    dlg.close();
    render();
    status(`Збережено «${item.title}». Сайт оновиться за 1–2 хвилини.`);
  } catch (e) {
    data = JSON.parse(backup);
    msg.classList.remove('ok');
    msg.textContent = e.status === 409 || e.status === 422
      ? 'Файл щойно змінився в іншій вкладці чи на GitHub. Закрийте вікно й оновіть сторінку, потім повторіть.'
      : e.message;
  } finally { $('#a-save').disabled = false; }
});

async function remove(slug) {
  const e = data.errors.find(x => x.slug === slug);
  if (!confirm(`Видалити «${e.title}»? Сторінка зникне з сайту після оновлення.`)) return;
  const backup = JSON.stringify(data);
  data.errors = data.errors.filter(x => x.slug !== slug);
  status('Видаляю…');
  try {
    await save(`Помилки тахографів: видалено «${e.title}»`);
    render();
    status(`Видалено «${e.title}». Сайт оновиться за 1–2 хвилини.`);
  } catch (err) {
    data = JSON.parse(backup);
    status(err.message, false);
  }
}

if (token) signIn();
