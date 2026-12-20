"""Ціни та сторінки послуг для site-v2.

  data/prices.json    -> блок цін у prices.html (між мітками prices:start / prices:end)
  data/services.json  -> services/<slug>.html, окрема сторінка кожної послуги (для Google)

Запускається з tools/build_site.py. Ціни мають бути в самому HTML, а не малюватися скриптом:
так їх надійно бачать пошуковики.
"""
import json
import re
import shutil
import sys

from build_errors import ROOT, BASE, SLUG_RE, esc, page, shell, ul

CALL = ('<a class="btn btn-signal" href="tel:+380962322363"><svg class="ico" aria-hidden="true">'
        '<use href="#i-call"/></svg>+380 96 232 23 63</a>')


def read(name):
    return json.loads((ROOT / 'data' / name).read_text(encoding='utf-8'))


def nb(s):
    """Нерозривні пробіли в цінах: «2 400 грн» не ламається між рядками."""
    return re.sub(r'(?<=\d) (?=\d{3}\b|грн)', '\u00a0', esc(s))


def rows_html(rows):
    return ''.join(f'<div><dt>{esc(n)}</dt><dd>{nb(p)}</dd></div>' for n, p in rows)


def count(n):
    return f'{n} ' + ('позиція' if n == 1 else 'позиції' if n < 5 else 'позицій')


def price_group(g, service):
    if g.get('consult'):
        inner = ('<ul class="consult-list">' + ''.join(f'<li>{esc(r)}</li>' for r in g['rows']) + '</ul>\n'
                 f'    <p class="consult">{esc(g["consult"])}</p>\n    {CALL}')
    else:
        inner = f'<dl class="price-rows">{rows_html(g["rows"])}</dl>'
    links = ''.join(f'<a href="services/{s["slug"]}.html">{esc(s["name"])}</a>' for s in service)
    return f'''  <article class="price-group" id="{g["id"]}">
    <div class="pg-head"><h2>{esc(g["title"])}</h2><span>{count(len(g["rows"]))}</span></div>
    {inner}
    <p class="pg-more">Докладніше: {links}</p>
  </article>'''


def fill_prices(prices, services):
    path = ROOT / 'prices.html'
    src = path.read_text(encoding='utf-8')
    body = '\n'.join(price_group(g, [s for s in services if s['prices'] == g['id']]) for g in prices['groups'])
    body = f'<!-- prices:start -->\n{body}\n<!-- prices:end -->'
    new, n = re.subn(r'<!-- prices:start -->.*?<!-- prices:end -->', lambda m: body, src, flags=re.S)
    if n != 1:
        sys.exit('У prices.html немає міток prices:start / prices:end')
    if new != src:
        path.write_text(new, encoding='utf-8', newline='\n')


def service_page(s, services, group, head, tail):
    url = f'{BASE}services/{s["slug"]}.html'
    sections = ''.join(f'<h2>{esc(x["h"])}</h2>{ul(x["items"])}' for x in s['sections'])
    faq = ''.join(f'<h3>{esc(q)}</h3><p>{nb(a)}</p>' for q, a in s['faq'])
    priced = not group.get('consult')
    facts = rows_html(group['rows']) if priced else '<div><dt>Ціна</dt><dd>Після консультації, залежить від авто</dd></div>'
    others = ''.join(
        f'<li class="e-card"><a href="services/{o["slug"]}.html"><span class="e-title">{esc(o["name"])}</span>'
        f'<span class="e-meta"><span>{esc(o["card"])}</span></span></a></li>'
        for o in services if o is not s)
    body = f'''<section class="section paper e-page">
  <div class="wrap">
    <nav class="crumbs" aria-label="Навігаційний ланцюжок"><a href="index.html">Головна</a><span aria-hidden="true">/</span><span>{esc(s["name"])}</span></nav>
    <div class="sec-head">
      <h1>{esc(s["name"])} біля Луцька</h1>
    </div>
    <div class="e-grid s-grid">
      <article class="e-article">
        <p>{nb(s["intro"])}</p>
        {sections}
        <h2>Часті запитання</h2>
        <div class="s-faq">{faq}</div>
        <h2>Де ми працюємо</h2>
        <p>Майстерня: с. Крупа, вул. Дубнівська, 10, Луцький район. Працюємо Пн–Пт 08:00–19:00. Виїжджаємо й до клієнта: зателефонуйте, і майстер підкаже, які роботи можна виконати на місці. <a href="contacts.html">Карта й маршрут</a>.</p>
      </article>
      <aside class="e-facts">
        <dl>
          {facts}
          <div><dt>Оплата</dt><dd>Готівка, картка, безготівка з&nbsp;ПДВ</dd></div>
        </dl>
        {CALL}
        <a class="e-back" href="prices.html">Усі ціни</a>
        <a class="e-back" href="errors.html">Помилки тахографів</a>
      </aside>
    </div>
    <aside class="e-related"><h2>Інші послуги</h2><ul class="e-list">{others}</ul></aside>
  </div>
</section>'''
    service = {'@type': 'Service', 'name': s['name'], 'description': s['desc'], 'url': url,
               'provider': {'@type': 'AutoRepair', '@id': BASE + '#business', 'name': 'ProTaxo', 'url': BASE,
                            'telephone': '+380962322363',
                            'address': {'@type': 'PostalAddress', 'streetAddress': 'вул. Дубнівська, 10',
                                        'addressLocality': 'с. Крупа', 'addressRegion': 'Волинська область',
                                        'postalCode': '45604', 'addressCountry': 'UA'}}}
    if priced:
        service['offers'] = [{'@type': 'Offer', 'name': n, 'price': re.sub(r'\D', '', p), 'priceCurrency': 'UAH'}
                             for n, p in group['rows']]
    jsonld = {'@context': 'https://schema.org', '@graph': [service, {'@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': 1, 'name': 'Головна', 'item': BASE},
        {'@type': 'ListItem', 'position': 2, 'name': s['name'], 'item': url}]}]}
    return page(head, tail, title=s['title'], desc=s['desc'], url=url, body=body, prefix='../',
                jsonld=jsonld, current='index.html#services')


def build():
    """Оновлює ціни, генерує сторінки послуг; повертає їхні адреси для sitemap."""
    prices, services = read('prices.json'), read('services.json')['services']
    groups = {g['id']: g for g in prices['groups']}
    for s in services:
        if not SLUG_RE.match(s['slug']) or s['prices'] not in groups:
            sys.exit(f'Помилка в services.json: перевірте slug і prices у «{s["slug"]}»')
    fill_prices(prices, services)
    head, tail = shell()
    out = ROOT / 'services'
    shutil.rmtree(out, ignore_errors=True)
    out.mkdir()
    for s in services:
        (out / f'{s["slug"]}.html').write_text(
            service_page(s, services, groups[s['prices']], head, tail), encoding='utf-8', newline='\n')
    print(f'Згенеровано: ціни, {len(services)} сторінок послуг')
    return [(f'{BASE}services/{s["slug"]}.html', None) for s in services]
