"""Збирає згенеровані частини site-v2: «Помилки тахографів», «Магазин» і sitemap.xml.

Запуск локально:  python tools/build_site.py
У GitHub Actions запускається автоматично перед публікацією.
Лише стандартна бібліотека Python.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_errors  # noqa: E402
import build_shop  # noqa: E402


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass
    errors = build_errors.build()
    shop_urls = build_shop.build()
    (build_errors.ROOT / 'sitemap.xml').write_text(build_errors.sitemap(errors, shop_urls), encoding='utf-8', newline='\n')
    print('Згенеровано: sitemap.xml')


if __name__ == '__main__':
    main()
