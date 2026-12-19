"""Збирає згенеровані частини site-v2: ціни, послуги, «Помилки тахографів», «Магазин» і sitemap.xml.

Запуск локально:  python tools/build_site.py
У GitHub Actions запускається автоматично перед публікацією.
Лише стандартна бібліотека Python.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_errors  # noqa: E402
import build_services  # noqa: E402
import build_shop  # noqa: E402


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass
    service_urls = build_services.build()  # першим: решта сторінок бере шапку з prices.html
    errors = build_errors.build()
    shop_urls = build_shop.build()
    (build_errors.ROOT / 'sitemap.xml').write_text(build_errors.sitemap(errors, service_urls + list(shop_urls or [])), encoding='utf-8', newline='\n')
    print('Згенеровано: sitemap.xml')


if __name__ == '__main__':
    main()
