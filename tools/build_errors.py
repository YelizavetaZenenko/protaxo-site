"""Генерує розділ «Помилки тахографів» для site-v2 з файлу data/errors.json.

Створює:
  site-v2/errors.html            — список з пошуком і фільтрами
  site-v2/errors/<slug>.html     — окрема сторінка кожної помилки (для Google)

Шапку й футер бере з site-v2/prices.html, тож дизайн і меню збігаються з рештою сайту.
Запускається з tools/build_site.py (локально й у GitHub Actions).
Лише стандартна бібліотека Python.
"""
import html
import json
import re
import shutil
import sys
import textwrap
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / 'site-v2'
BASE = 'https://yelizavetazenenko.github.io/protaxo-site/'
STATIC_PAGES = ['', 'prices.html', 'qr.html', 'smart2.html', 'errors.html', 'shop.html', 'contacts.html']
SLUG_RE = re.compile(r'^[a-z0-9]+(?:-[a-z0-9]+)*$')

esc = lambda s: html.escape(str(s or ''), quote=True)


def load():
    data = json.loads((ROOT / 'data' / 'errors.json').read_text(encoding='utf-8'))
    seen = set()
    for e in data['errors']:
        slug = e.get('slug', '')
        if not SLUG_RE.match(slug):
            sys.exit(f'Помилка в errors.json: неправильний slug «{slug}» (лише латиниця, цифри й дефіс)')
        if slug in seen:
            sys.exit(f'Помилка в errors.json: slug «{slug}» повторюється')
        seen.add(slug)
        if not e.get('title'):
            sys.exit(f'Помилка в errors.json: у «{slug}» немає назви')
    return data


def shell():
    """Частини сторінки до <main> і після </main> з prices.html."""
    src = (ROOT / 'prices.html').read_text(encoding='utf-8')
    a = src.index('<main id="main">')
    b = src.index('</main>') + len('</main>')
    head, tail = src[:a], src[b:]
    head = head.replace(' aria-current="page"', '')
    head = re.sub(r'\n?<script type="application/ld\+json">.*?</script>', '', head, flags=re.S)
    return head, tail


def page(head, tail, *, title, desc, url, body, prefix='', jsonld=None, current='errors.html',
         og_image=None, bar_extra='', after_main='', scripts=''):
    h = head
    h = re.sub(r'<title>.*?</title>', f'<title>{esc(title)}</title>', h, count=1)
    h = re.sub(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{esc(desc)}">', h, count=1)
    h = re.sub(r'<link rel="canonical" href="[^"]*">', f'<link rel="canonical" href="{url}">', h, count=1)
    h = re.sub(r'<meta property="og:url" content="[^"]*">', f'<meta property="og:url" content="{url}">', h, count=1)
    h = re.sub(r'<meta property="og:title" content="[^"]*">', f'<meta property="og:title" content="{esc(title)}">', h, count=1)
    h = re.sub(r'<meta property="og:description" content="[^"]*">', f'<meta property="og:description" content="{esc(desc)}">', h, count=1)
    h = h.replace(f'<a href="{current}">', f'<a href="{current}" aria-current="page">', 1)
    if og_image:
        h = re.sub(r'<meta property="og:image" content="[^"]*">', f'<meta property="og:image" content="{og_image}">', h, count=1)
    if bar_extra:
        h = h.replace('    <a class="btn btn-signal bar-call"', bar_extra + '\n    <a class="btn btn-signal bar-call"', 1)
    if jsonld:
        h = h.replace('</head>', '<script type="application/ld+json">\n' + json.dumps(jsonld, ensure_ascii=False, indent=1) + '\n</script>\n</head>', 1)
    t = tail
    if scripts:
        t = t.replace('<script src="js/main.js', scripts + '\n<script src="js/main.js', 1)
    out = h + '<main id="main">\n\n' + body.strip() + '\n\n</main>\n' + after_main + t
    if prefix:  # сторінки в підпапці: відносні шляхи на рівень вище
        out = re.sub(r'(\s(?:href|src)=")(?!https?:|//|#|mailto:|tel:|viber:|data:|/)([^"]+)"', rf'\1{prefix}\2"', out)
    return out


def card(e):
    code = f'<span class="e-code">{esc(e["code"])}</span>' if e.get('code') else '<span class="e-code e-code-none">подія</span>'
    search = ' '.join([e.get('code', ''), e['title'], e.get('models', ''), e.get('description', '')]).lower()
    return (f'<li class="e-card" data-man="{esc(e["manufacturer"])}" data-cat="{esc(e["category"])}" data-search="{esc(search)}">'
            f'<a href="errors/{e["slug"]}.html">{code}'
            f'<span class="e-title">{esc(e["title"])}</span>'
            f'<span class="e-meta"><span>{esc(e["manufacturer"])}</span><span>{esc(e["category"])}</span></span>'
            f'</a></li>')


def options(values, label):
    return f'<option value="">{label}</option>' + ''.join(f'<option value="{esc(v)}">{esc(v)}</option>' for v in values)


CTA = '''<section class="cta-band">
  <div class="wrap">
    <p><b>Не знайшли свою помилку?</b><span>Зателефонуйте — підкажемо й запишемо на діагностику</span></p>
    <div class="actions">
      <a class="btn btn-signal" href="tel:+380962322363"><svg class="ico" aria-hidden="true"><use href="#i-call"/></svg>Зателефонувати</a>
      <a class="btn btn-ghost" href="https://www.google.com/maps/dir/?api=1&amp;destination=ProTaxo%2C%20%D0%B2%D1%83%D0%BB%D0%B8%D1%86%D1%8F%20%D0%94%D1%83%D0%B1%D0%BD%D1%96%D0%B2%D1%81%D1%8C%D0%BA%D0%B0%2C%2010%2C%20%D0%9A%D1%80%D1%83%D0%BF%D0%B0%2C%20%D0%92%D0%BE%D0%BB%D0%B8%D0%BD%D1%81%D1%8C%D0%BA%D0%B0%20%D0%BE%D0%B1%D0%BB%D0%B0%D1%81%D1%82%D1%8C%2C%2045604&amp;travelmode=driving" target="_blank" rel="noreferrer"><svg class="ico" aria-hidden="true"><use href="#i-pin"/></svg>Як доїхати</a>
    </div>
  </div>
</section>'''


def list_page(data, head, tail):
    errs = sorted(data['errors'], key=lambda e: (e['manufacturer'], e.get('code') or 'я', e['title']))
    used_m = [m for m in data['manufacturers'] if any(e['manufacturer'] == m for e in errs)]
    used_c = [c for c in data['categories'] if any(e['category'] == c for e in errs)]
    body = f'''<section id="errors" class="section paper">
  <div class="wrap">
    <div class="sec-head">
      <h1>Помилки тахографів</h1>
      <p>Що означає помилка чи подія на тахографі, чому вона виникає і що робити. Шукайте за кодом або назвою, фільтруйте за виробником і категорією.</p>
    </div>

    <form class="e-tools" role="search" action="errors.html" method="get">
      <label class="e-field e-q"><span>Код або назва</span>
        <input type="search" name="q" id="e-q" placeholder="Наприклад: живлення" autocomplete="off">
      </label>
      <label class="e-field"><span>Виробник</span>
        <select name="m" id="e-m">{options(used_m, 'Усі')}</select>
      </label>
      <label class="e-field"><span>Категорія</span>
        <select name="c" id="e-c">{options(used_c, 'Усі')}</select>
      </label>
      <button class="btn btn-ghost-dark e-reset" type="reset">Скинути</button>
    </form>
    <p class="e-count" id="e-count" aria-live="polite">Помилок у довіднику: {len(errs)}</p>

    <ul class="e-list" id="e-list">
      {''.join(card(e) for e in errs)}
    </ul>
    <p class="e-empty" id="e-empty" hidden>Нічого не знайдено. Спробуйте інший код чи назву або зателефонуйте нам: <a href="tel:+380962322363">+380 96 232 23 63</a>.</p>
  </div>
</section>

{CTA}'''
    return page(head, tail, title='Помилки тахографів: коди, причини, що робити — ProTaxo',
                desc='Довідник помилок і подій цифрових тахографів VDO, Stoneridge та інших: що означає код, можливі причини й що робити. ProTaxo, Луцький район.',
                url=BASE + 'errors.html', body=body)


def ul(items):
    return '<ul class="e-points">' + ''.join(f'<li>{esc(i)}</li>' for i in items if str(i).strip()) + '</ul>'


def error_page(e, data, head, tail):
    name = (f'{e["code"]} — ' if e.get('code') else '') + e['title']
    paras = ''.join(f'<p>{esc(p)}</p>' for p in re.split(r'\n\s*\n', e.get('description', '')) if p.strip())
    related = [r for r in data['errors'] if r['slug'] != e['slug'] and (r['category'] == e['category'] or r['manufacturer'] == e['manufacturer'])][:4]
    rel_html = ''
    if related:
        rel_html = '<aside class="e-related"><h2>Схожі помилки</h2><ul class="e-list">' + ''.join(card(r) for r in related) + '</ul></aside>'
    visit = ('<p class="e-visit"><b>Потрібна діагностика в сервісі.</b> Телефонуйте, запишемо на зручний час або приїдемо на виїзд.</p>'
             if e.get('visit') else '')
    models = f'<div><dt>Моделі</dt><dd>{esc(e["models"])}</dd></div>' if e.get('models') else ''
    code = f'<div><dt>Код</dt><dd class="mono">{esc(e["code"])}</dd></div>' if e.get('code') else ''
    body = f'''<section class="section paper e-page">
  <div class="wrap">
    <nav class="crumbs" aria-label="Навігаційний ланцюжок"><a href="errors.html">Помилки тахографів</a><span aria-hidden="true">/</span><span>{esc(e.get("code") or e["title"])}</span></nav>
    <div class="sec-head">
      <h1>{esc(name)}</h1>
    </div>
    <div class="e-grid">
      <article class="e-article">
        <h2>Що це означає</h2>
        {paras}
        {'<h2>Можливі причини</h2>' + ul(e['causes']) if e.get('causes') else ''}
        {'<h2>Що робити</h2>' + ul(e['solution']) if e.get('solution') else ''}
        {visit}
      </article>
      <aside class="e-facts">
        <dl>
          {code}
          <div><dt>Виробник</dt><dd>{esc(e["manufacturer"])}</dd></div>
          {models}
          <div><dt>Категорія</dt><dd>{esc(e["category"])}</dd></div>
          <div><dt>Оновлено</dt><dd>{esc(e.get("updated", ""))}</dd></div>
        </dl>
        <a class="btn btn-signal" href="tel:+380962322363"><svg class="ico" aria-hidden="true"><use href="#i-call"/></svg>+380 96 232 23 63</a>
        <a class="e-back" href="errors.html">← Усі помилки</a>
      </aside>
    </div>
    {rel_html}
  </div>
</section>

{CTA}'''
    url = BASE + f'errors/{e["slug"]}.html'
    desc = textwrap.shorten(e.get('description') or e['title'], 158, placeholder='…')
    jsonld = {
        '@context': 'https://schema.org',
        '@graph': [
            {'@type': 'TechArticle', 'headline': name, 'description': desc, 'url': url,
             'dateModified': e.get('updated') or str(date.today()), 'inLanguage': 'uk',
             'publisher': {'@type': 'Organization', 'name': 'ProTaxo', 'url': BASE}},
            {'@type': 'BreadcrumbList', 'itemListElement': [
                {'@type': 'ListItem', 'position': 1, 'name': 'Помилки тахографів', 'item': BASE + 'errors.html'},
                {'@type': 'ListItem', 'position': 2, 'name': name, 'item': url}]},
        ]}
    man = '' if e['manufacturer'].startswith('Усі') else f' {e["manufacturer"]}'
    return page(head, tail, title=f'{name} — помилка тахографа{man} | ProTaxo',
                desc=desc, url=url, body=body, prefix='../', jsonld=jsonld)


def sitemap(data, extra=()):
    urls = [(BASE + p, None) for p in STATIC_PAGES]
    urls += [(BASE + f'errors/{e["slug"]}.html', e.get('updated')) for e in data['errors']]
    urls += list(extra)
    rows = ''.join(f'  <url><loc>{u}</loc>' + (f'<lastmod>{m}</lastmod>' if m else '') + '</url>\n' for u, m in urls)
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + rows + '</urlset>\n'


def build():
    """Генерує сторінки помилок; повертає дані для sitemap."""
    data = load()
    head, tail = shell()
    (ROOT / 'errors.html').write_text(list_page(data, head, tail), encoding='utf-8', newline='\n')
    out = ROOT / 'errors'
    shutil.rmtree(out, ignore_errors=True)
    out.mkdir()
    for e in data['errors']:
        (out / f'{e["slug"]}.html').write_text(error_page(e, data, head, tail), encoding='utf-8', newline='\n')
    print(f'Згенеровано: errors.html, {len(data["errors"])} сторінок помилок')
    return data


if __name__ == '__main__':
    import build_site  # повна збірка: помилки + магазин + sitemap
    build_site.main()
