"""Генерує розділ «Магазин» для site-v2 з файлу data/shop.json.

Створює:
  site-v2/shop.html           — групи товарів і пошук
  site-v2/shop/<група>.html   — товари однієї групи з пошуком і швидкими фільтрами
  site-v2/shop/usi-tovary.html — усі товари, сюди веде пошук із головної магазину
  site-v2/shop/<slug>.html    — окрема сторінка кожного товару (для Google)

Запускається з tools/build_site.py разом із розділом помилок.
"""
import json
import re
import shutil
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_errors import ROOT, BASE, SLUG_RE, esc, shell, page  # noqa: E402

PHONE_TEL = 'tel:+380962322363'
CUR = ' aria-current="true"'
AVAIL = {
    'in_stock': ('В наявності', 'av-in', 'https://schema.org/InStock'),
    'order': ('Під замовлення', 'av-order', 'https://schema.org/PreOrder'),
    'out': ('Немає в наявності', 'av-out', 'https://schema.org/OutOfStock'),
}


ALL_SLUG = 'usi-tovary'
TRANSLIT = dict(zip('абвгґдеєжзиіїйклмнопрстуфхцчшщьюя',
                    'a b v h g d e ie zh z y i i i k l m n o p r s t u f kh ts ch sh shch  iu ia'.split(' ')))


def cat_slug(name):
    return re.sub(r'[^a-z0-9]+', '-', ''.join(TRANSLIT.get(c, '' if c in "’'" else c) for c in name.lower())).strip('-')


def tags(p):
    """Мітки для швидких фільтрів усередині групи."""
    name, cat = p['name'], p.get('category', '')
    if 'тахографи' in cat.lower() and not cat.startswith('Комплекти'):
        if re.search(r'Smart|v4\.1', name):
            return ['Smart 2']
        return ['Цифрові' if 'ифров' in name or 'VDO' in name else 'Аналогові']
    if cat.startswith('Датчики'):
        for pat, tag in ((r'KITAS[ -]?4', 'KITAS 4'), (r'KITAS[ -]?2|2171', 'KITAS 2+'), (r'\bCB\b', 'CB'), (r'індук', 'Індукційні')):
            if re.search(pat, name, re.I):
                return [tag]
        return ['Інші']
    fits = next((x.partition(':')[2] for x in p.get('specs') or [] if x.startswith('Підходить до тахографа')), '')
    if fits:
        return [x.strip() for x in fits.split(',') if x.strip()]
    return ['Інші'] if cat.startswith('Запчастини') else []


def load():
    data = json.loads((ROOT / 'data' / 'shop.json').read_text(encoding='utf-8'))
    data.setdefault('categories', [])
    data.setdefault('products', [])
    seen = set()
    for p in data['products']:
        slug = p.get('slug', '')
        if not SLUG_RE.match(slug):
            sys.exit(f'Помилка в shop.json: неправильний slug «{slug}» (лише латиниця, цифри й дефіс)')
        if slug in seen:
            sys.exit(f'Помилка в shop.json: slug «{slug}» повторюється')
        seen.add(slug)
        if not p.get('name'):
            sys.exit(f'Помилка в shop.json: у «{slug}» немає назви')
        if p.get('availability') not in AVAIL:
            p['availability'] = 'in_stock'
        price = p.get('price')
        p['price'] = int(price) if isinstance(price, (int, float)) and price > 0 else None
        imgs = []
        for i in p.get('images') or []:
            if (ROOT / i).is_file():
                imgs.append(i)
            else:
                print(f'Увага: у товару «{slug}» немає файлу {i}, фото пропущено')
        p['images'] = imgs
    data['groups'] = []
    for c in data['categories'] + sorted({p.get('category', '') for p in data['products']} - set(data['categories'])):
        items = [p for p in data['products'] if p.get('category') == c]
        if c and items:
            slug = cat_slug(c)
            while slug in seen or slug == ALL_SLUG:
                slug += '-hrupa'
            seen.add(slug)
            data['groups'].append({'name': c, 'slug': slug, 'items': items})
    return data


def money(v):
    return f'{v:,}'.replace(',', ' ') + ' грн'


def price_html(p, cls='p-price'):
    return f'<p class="{cls}">{money(p["price"])}</p>' if p['price'] else f'<p class="{cls} p-ask">Ціну уточнюйте</p>'


PLACEHOLDER = ('<svg class="p-ph" viewBox="0 0 120 120" aria-hidden="true"><rect x="22" y="38" width="76" height="56" rx="2"/>'
               '<path d="M22 52h76M48 38v14M72 38v14"/><circle cx="60" cy="74" r="9"/></svg>')


def img_html(p, prefix='', cls='', eager=False):
    if not p['images']:
        return PLACEHOLDER
    load = '' if eager else ' loading="lazy" decoding="async"'
    return f'<img{cls} src="{prefix}{esc(p["images"][0])}" alt="{esc(p["name"])}" width="600" height="600"{load}>'


def add_button(p, label='У кошик'):
    if p['availability'] == 'out':
        return f'<a class="btn btn-ghost-dark p-add" href="{PHONE_TEL}">Уточнити</a>'
    item = json.dumps({'slug': p['slug'], 'name': p['name'], 'price': p['price']}, ensure_ascii=False)
    return f'<button class="btn btn-signal p-add" type="button" data-add="{esc(item)}"><svg class="ico" aria-hidden="true"><use href="#i-cart"/></svg>{label}</button>'


def card(p, h='h2'):
    a_label, a_cls, _ = AVAIL[p['availability']]
    fits = [x for x in p.get('specs') or [] if x.startswith('Підходить')]
    search = ' '.join([p['name'], p.get('sku', ''), p.get('brand', ''), p.get('category', ''), *fits]).lower()
    url = f'shop/{p["slug"]}.html'
    return (f'<li class="p-card" data-cat="{esc(p.get("category"))}" data-tags="{esc("|".join(tags(p)))}" data-search="{esc(search)}">'
            f'<a class="p-img" href="{url}" tabindex="-1" aria-hidden="true">{img_html(p)}</a>'
            f'<div class="p-body"><span class="p-avail {a_cls}">{a_label}</span>'
            f'<{h} class="p-name"><a href="{url}">{esc(p["name"])}</a></{h}>'
            f'{price_html(p)}{add_button(p)}</div></li>')


CART_BTN = ('<button class="cart-btn" type="button" id="cart-open" aria-haspopup="dialog" aria-label="Кошик">'
            '<svg class="ico" aria-hidden="true"><use href="#i-cart"/></svg><span class="cart-n" id="cart-n" hidden>0</span></button>')

CART = '''<dialog class="cart" id="cart" aria-labelledby="cart-title">
  <div class="cart-head">
    <h2 id="cart-title">Кошик</h2>
    <button class="cart-x" type="button" data-close aria-label="Закрити"><svg class="ico" aria-hidden="true"><use href="#i-close"/></svg></button>
  </div>
  <p class="cart-empty" id="cart-empty">Кошик порожній. Додайте товари з каталогу.</p>
  <ul class="cart-list" id="cart-list"></ul>
  <div class="cart-foot" id="cart-foot">
    <p class="cart-total"><span>Разом</span><b id="cart-total"></b></p>
    <p class="cart-note">Наявність і остаточну ціну підтвердимо, коли зв'яжемося з вами.</p>
    <form class="cart-form" id="cart-form">
      <label class="e-field"><span>Ваше ім'я</span><input name="name" autocomplete="name" maxlength="80"></label>
      <label class="e-field"><span>Телефон для зв'язку</span><input name="phone" type="tel" autocomplete="tel" maxlength="20"></label>
      <label class="e-field cart-wide"><span>Коментар: доставка, авто, побажання</span><textarea name="note" rows="2" maxlength="500"></textarea></label>
      <div class="cart-send cart-wide">
        <button class="btn btn-signal" type="submit">Надіслати замовлення у WhatsApp</button>
        <button class="btn btn-ghost-dark" type="button" id="cart-copy"><svg class="ico" aria-hidden="true"><use href="#i-copy"/></svg>Скопіювати для Viber чи Telegram</button>
        <a class="btn btn-ghost-dark" href="tel:+380962322363"><svg class="ico" aria-hidden="true"><use href="#i-call"/></svg>Замовити телефоном</a>
      </div>
      <p class="cart-msg cart-wide" id="cart-msg" role="status"></p>
    </form>
  </div>
</dialog>
'''

CTA = '''<section class="cta-band">
  <div class="wrap">
    <p><b>Не знайшли потрібний товар?</b><span>Зателефонуйте — підберемо або замовимо</span></p>
    <div class="actions">
      <a class="btn btn-signal" href="tel:+380962322363"><svg class="ico" aria-hidden="true"><use href="#i-call"/></svg>Зателефонувати</a>
      <a class="btn btn-ghost" href="https://www.google.com/maps/dir/?api=1&amp;destination=ProTaxo%2C%20%D0%B2%D1%83%D0%BB%D0%B8%D1%86%D1%8F%20%D0%94%D1%83%D0%B1%D0%BD%D1%96%D0%B2%D1%81%D1%8C%D0%BA%D0%B0%2C%2010%2C%20%D0%9A%D1%80%D1%83%D0%BF%D0%B0%2C%20%D0%92%D0%BE%D0%BB%D0%B8%D0%BD%D1%81%D1%8C%D0%BA%D0%B0%20%D0%BE%D0%B1%D0%BB%D0%B0%D1%81%D1%82%D1%8C%2C%2045604&amp;travelmode=driving" target="_blank" rel="noreferrer"><svg class="ico" aria-hidden="true"><use href="#i-pin"/></svg>Як доїхати</a>
    </div>
  </div>
</section>'''


def shop_common(tail):
    m = re.search(r'main\.js\?v=(\d+)', tail)
    v = m.group(1) if m else '1'
    return dict(current='shop.html', bar_extra='    ' + CART_BTN, after_main=CART,
                scripts=f'<script src="js/shop.js?v={v}" defer></script>')


def plural(n):
    if n % 10 == 1 and n % 100 != 11:
        return f'{n} товар'
    return f'{n} товари' if n % 10 in (2, 3, 4) and n % 100 not in (12, 13, 14) else f'{n} товарів'


CUR_PAGE = ' aria-current="page"'
VAT = '<p class="p-vat">Ціни вказано з&nbsp;ПДВ. Наявність і строк доставки підтверджуємо телефоном.</p>'


def groups_page(data, head, tail):
    """Головна магазину: пошук і плитки груп."""
    n = len(data['products'])
    if n:
        tiles = ''
        for g in data['groups']:
            want = (data.get('covers') or {}).get(g['name'])
            cover = next((p for p in g['items'] if p['slug'] == want and p['images']), None) or next((p for p in g['items'] if p['images']), g['items'][0])
            tiles += (f'<li><a class="g-card" href="shop/{g["slug"]}.html"><span class="g-img">{img_html(cover, eager=True).replace(esc(cover["name"]), "")}</span>'
                      f'<span class="g-text"><b>{esc(g["name"]).replace("/", "/&#8288;")}</b><span>{plural(len(g["items"]))}</span></span></a></li>')
        links = ''.join(f'<a href="shop/{x["slug"]}.html">{esc(x["title"])}</a>' for x in data.get('pages') or [])
        tools = f'''<form class="e-tools g-tools" role="search" action="shop/{ALL_SLUG}.html" method="get">
      <label class="e-field e-q"><span>Пошук у всьому магазині</span>
        <input type="search" name="q" placeholder="Назва, модель або артикул" autocomplete="off">
      </label>
      <button class="btn btn-signal" type="submit">Знайти</button>
    </form>
    <ul class="g-list">{tiles}</ul>
    <p class="p-pages"><a href="shop/{ALL_SLUG}.html">Усі товари ({n})</a>{links}</p>'''
    else:
        tools = '<p class="e-empty">Каталог наповнюється. Про наявність товарів питайте телефоном: <a href="tel:+380962322363">+380 96 232 23 63</a>.</p>'
    body = f'''<section id="shop" class="section paper">
  <div class="wrap">
    <div class="sec-head">
      <h1>Магазин</h1>
      <p>Обладнання, запчастини й витратні матеріали для тахографів. Оберіть групу або скористайтеся пошуком. Додайте товари в кошик і надішліть замовлення — ми зв'яжемося, підтвердимо наявність, ціну й спосіб отримання.</p>
    </div>
    {tools}
  </div>
</section>

{CTA}'''
    return page(head, tail, title='Магазин: товари для тахографів — ProTaxo',
                desc='Тахографи, датчики руху, кабелі, папір і аксесуари. Замовлення телефоном або в месенджері. ProTaxo, Луцький район.',
                url=BASE + 'shop.html', body=body, **shop_common(tail))


def catalog(data, slug=''):
    """Кнопка «Каталог»: список груп, що випадає."""
    rows = [(g['slug'], g['name'], len(g['items'])) for g in data['groups']]
    rows.append((ALL_SLUG, 'Усі товари', sum(n for _, _, n in rows)))
    return ('<details class="g-cat"><summary><svg class="ico" aria-hidden="true"><use href="#i-menu"/></svg>Каталог</summary><ul>'
            + ''.join(f'<li><a href="shop/{u}.html"{CUR_PAGE if u == slug else ""}>{esc(t)} <span>{n}</span></a></li>' for u, t, n in rows)
            + '</ul></details>')


def list_page(title, slug, items, data, head, tail, by_cat=False):
    """Сторінка групи або всіх товарів: пошук, швидкі фільтри, картки."""
    url = BASE + f'shop/{slug}.html'
    extra = chips = ''
    if by_cat:
        opts = '<option value="">Усі групи</option>' + ''.join(f'<option value="{esc(g["name"])}">{esc(g["name"])}</option>' for g in data['groups'])
        extra = f'<label class="e-field"><span>Група</span><select name="c" id="p-c">{opts}</select></label>'
    else:
        count = {}
        for p in items:
            for t in tags(p):
                count[t] = count.get(t, 0) + 1
        if len(count) > 1:
            order = sorted(count, key=lambda t: (t == 'Інші', t == 'Універсальні', -count[t]))
            chips = ('<div class="p-chips" id="p-chips" role="group" aria-label="Швидкий фільтр"><button type="button" data-tag="" aria-pressed="true">Усі</button>'
                     + ''.join(f'<button type="button" data-tag="{esc(t)}" aria-pressed="false">{esc(t)} <span>{count[t]}</span></button>' for t in order) + '</div>')
    body = f'''<section class="section paper p-page">
  <div class="wrap">
    <nav class="crumbs" aria-label="Навігаційний ланцюжок"><a href="shop.html">Магазин</a><span aria-hidden="true">/</span><span>{esc(title)}</span></nav>
    <div class="sec-head g-head">
      <h1>{esc(title)}</h1>
    </div>
    {catalog(data, slug)}
    <form class="e-tools p-tools{"" if by_cat else " p-tools-2"}" role="search" method="get">
      <label class="e-field e-q"><span>{"Пошук товару" if by_cat else "Пошук у цій групі"}</span>
        <input type="search" name="q" id="p-q" placeholder="Назва, модель або артикул" autocomplete="off">
      </label>
      {extra}
      <button class="btn btn-ghost-dark e-reset" type="reset">Скинути</button>
    </form>
    {chips}
    {VAT}
    <p class="e-count" id="p-count" aria-live="polite">Товарів: {len(items)}</p>
    <ul class="p-list" id="p-list">
      {''.join(card(p) for p in items)}
    </ul>
    <p class="p-more"><button class="btn btn-ghost-dark" type="button" id="p-more" hidden>Показати ще</button></p>
    <p class="e-empty" id="p-none" hidden>Нічого не знайдено. Зателефонуйте — підкажемо: <a href="tel:+380962322363">+380 96 232 23 63</a>.</p>
  </div>
</section>

{CTA}'''
    jsonld = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': 1, 'name': 'Магазин', 'item': BASE + 'shop.html'},
        {'@type': 'ListItem', 'position': 2, 'name': title, 'item': url}]}
    return page(head, tail, title=f'{title}: купити, ціни — ProTaxo', desc=f'{title}: {plural(len(items))} у магазині ProTaxo, с. Крупа (Луцьк). Замовлення телефоном або в месенджері. +380 96 232 23 63.',
                url=url, body=body, prefix='../', jsonld=jsonld, **shop_common(tail))


def paras_html(text):
    """Абзаци розділені порожнім рядком; блок із рядків «• …» стає списком."""
    out = ''
    for block in re.split(r'\n\s*\n', text or ''):
        lines = [x.strip() for x in block.split('\n') if x.strip()]
        if lines and all(x.startswith('•') for x in lines):
            out += '<ul class="e-points">' + ''.join(f'<li>{esc(x[1:].strip())}</li>' for x in lines) + '</ul>'
        elif lines:
            out += f'<p>{esc(" ".join(lines))}</p>'
    return out


def specs_html(lines):
    rows, items = [], []
    for ln in lines:
        k, sep, v = ln.partition(':')
        if sep and k.strip() and v.strip():
            rows.append(f'<div><dt>{esc(k.strip())}</dt><dd>{esc(v.strip())}</dd></div>')
        elif ln.strip():
            items.append(f'<li>{esc(ln.strip())}</li>')
    out = ''
    if rows:
        out += '<dl class="p-specs">' + ''.join(rows) + '</dl>'
    if items:
        out += '<ul class="e-points">' + ''.join(items) + '</ul>'
    return out


def condition(p):
    state = ' '.join(x for x in p.get('specs') or [] if x.startswith('Стан')).lower()
    return 'UsedCondition' if 'вжив' in state else 'RefurbishedCondition' if 'реставр' in state else 'NewCondition'


def section_page(x, head, tail):
    """Окремий розділ магазину без товарів: заголовок і текст."""
    url = BASE + f'shop/{x["slug"]}.html'
    body = f'''<section class="section paper">
  <div class="wrap">
    <nav class="crumbs" aria-label="Навігаційний ланцюжок"><a href="shop.html">Магазин</a><span aria-hidden="true">/</span><span>{esc(x["title"])}</span></nav>
    <div class="sec-head">
      <h1>{esc(x["title"])}</h1>
    </div>
    <p class="e-empty">{esc(x["text"])} <a href="tel:+380962322363">+380 96 232 23 63</a>.</p>
  </div>
</section>

{CTA}'''
    return page(head, tail, title=f'{x["title"]} — ProTaxo', desc=f'{x["title"]}: {x["text"]} +380 96 232 23 63.', url=url, body=body,
                prefix='../', **shop_common(tail))


def product_page(p, data, head, tail):
    a_label, a_cls, a_schema = AVAIL[p['availability']]
    url = BASE + f'shop/{p["slug"]}.html'
    paras = paras_html(p.get('description', ''))
    if p['images']:
        main = f'<img class="p-main" id="p-main" src="{esc(p["images"][0])}" alt="{esc(p["name"])}" width="600" height="600">'
        thumbs = ''
        if len(p['images']) > 1:
            thumbs = '<div class="p-thumbs">' + ''.join(
                f'<button type="button" class="p-thumb" data-src="../{esc(i)}" aria-label="Фото {n + 1}"{CUR if n == 0 else ""}>'
                f'<img src="{esc(i)}" alt="" width="80" height="80" loading="lazy"></button>'
                for n, i in enumerate(p['images'])) + '</div>'
        gallery = f'<div class="p-gallery"><div class="p-stage">{main}</div>{thumbs}</div>'
    else:
        gallery = f'<div class="p-gallery"><div class="p-stage">{PLACEHOLDER}</div></div>'
    sku = f'<p class="p-sku">Артикул: <span class="mono">{esc(p["sku"])}</span></p>' if p.get('sku') else ''
    specs = specs_html(p.get('specs') or [])
    group = next((g for g in data['groups'] if g['name'] == p.get('category')), None)
    mine = set(tags(p))
    related = sorted((r for r in (group['items'] if group else []) if r['slug'] != p['slug']), key=lambda r: not mine & set(tags(r)))[:4]
    group_link = f'<a href="shop/{group["slug"]}.html">{esc(group["name"])}</a>' if group else ''
    rel = ('<aside class="e-related"><h2>Схожі товари</h2><ul class="p-list">' + ''.join(card(r, 'h3') for r in related) + '</ul>'
           f'<p class="p-pages"><a href="shop/{group["slug"]}.html">Уся група: {esc(group["name"])}</a></p></aside>') if related else ''
    body = f'''<section class="section paper p-page">
  <div class="wrap">
    <nav class="crumbs" aria-label="Навігаційний ланцюжок"><a href="shop.html">Магазин</a><span aria-hidden="true">/</span>{group_link}</nav>
    {catalog(data, group["slug"] if group else "")}
    <div class="p-top">
      {gallery}
      <div class="p-info">
        <span class="p-avail {a_cls}">{a_label}</span>
        <h1>{esc(p["name"])}</h1>
        {sku}
        {price_html(p, 'p-price p-price-lg')}
        <div class="p-actions">
          {add_button(p, 'Додати в кошик')}
          <a class="btn btn-ghost-dark" href="tel:+380962322363"><svg class="ico" aria-hidden="true"><use href="#i-call"/></svg>Запитати</a>
        </div>
        {('<h2>Характеристики</h2>' + specs) if specs else ''}
      </div>
    </div>
    {('<article class="e-article p-desc"><h2>Опис</h2>' + paras + '</article>') if paras else ''}
    {rel}
  </div>
</section>

{CTA}'''
    desc = re.sub(r'\s+', ' ', (p.get('description') or p['name']).replace('•', ''))[:155].strip()
    images = [BASE + i for i in p['images']]
    product = {'@type': 'Product', 'name': p['name'], 'description': desc, 'url': url,
               'brand': {'@type': 'Brand', 'name': p['brand']} if p.get('brand') else None,
               'sku': p.get('sku') or None, 'image': images or None, 'category': p.get('category') or None}
    if p['price']:
        product['offers'] = {'@type': 'Offer', 'price': str(p['price']), 'priceCurrency': 'UAH', 'availability': a_schema,
                             'itemCondition': 'https://schema.org/' + condition(p),
                             'url': url, 'seller': {'@type': 'Organization', 'name': 'ProTaxo'}}
    product = {k: v for k, v in product.items() if v}
    jsonld = {'@context': 'https://schema.org', '@graph': [product, {'@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': 1, 'name': 'Магазин', 'item': BASE + 'shop.html'},
        *([{'@type': 'ListItem', 'position': 2, 'name': group['name'], 'item': BASE + f'shop/{group["slug"]}.html'}] if group else []),
        {'@type': 'ListItem', 'position': 3 if group else 2, 'name': p['name'], 'item': url}]}]}
    title = f'{p["name"]}' + (f' — {money(p["price"])}' if p['price'] else '') + ' | ProTaxo'
    return page(head, tail, title=title, desc=desc, url=url, body=body, prefix='../', jsonld=jsonld,
                og_image=images[0] if images else None, **shop_common(tail))


def build():
    data = load()
    head, tail = shell()
    (ROOT / 'shop.html').write_text(groups_page(data, head, tail), encoding='utf-8', newline='\n')
    out = ROOT / 'shop'
    shutil.rmtree(out, ignore_errors=True)
    out.mkdir()
    urls = []
    if data['products']:
        lists = [(g['name'], g['slug'], g['items'], False) for g in data['groups']] + [('Усі товари', ALL_SLUG, data['products'], True)]
        for title, slug, items, by_cat in lists:
            (out / f'{slug}.html').write_text(list_page(title, slug, items, data, head, tail, by_cat), encoding='utf-8', newline='\n')
            urls.append((BASE + f'shop/{slug}.html', str(date.today())))
    for p in data['products']:
        (out / f'{p["slug"]}.html').write_text(product_page(p, data, head, tail), encoding='utf-8', newline='\n')
    for x in data.get('pages') or []:
        (out / f'{x["slug"]}.html').write_text(section_page(x, head, tail), encoding='utf-8', newline='\n')
    print(f'Згенеровано: shop.html, {len(data["products"])} сторінок товарів')
    return urls + [(BASE + f'shop/{p["slug"]}.html', p.get('updated') or str(date.today())) for p in data['products']]
