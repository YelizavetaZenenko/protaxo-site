# ProTaxo — сайт-візитка тахосервісу

Статичний односторінковий сайт: HTML, CSS, JS без фреймворків і без збірки.

## Структура
```
index.html        — сторінка
css/style.css     — стилі
js/main.js        — ціни й документи (масиви PRICES, DOCS), меню, перегляд фото
images/           — логотип, фото майстерні, вантажівка, og-image для соцмереж
robots.txt, sitemap.xml
```

## Як подивитися локально
Відкрийте `index.html` у браузері або запустіть у цій папці:
```
python -m http.server 8000
```
і перейдіть на http://localhost:8000

## Як змінити ціни
`js/main.js`, масив `PRICES` на початку файлу. Примітка під цінами: `PRICE_NOTE`.

## Форма запису
Поки прибрана з сайту. Збережена чернетка (HTML, CSS, JS): `info/booking-form-draft.md`.

## Адреса сайту
Зараз: https://yelizavetazenenko.github.io/protaxo-site/ (GitHub Pages).
Коли буде власний домен, замінити цю адресу в `index.html` (canonical, og:url, og:image, JSON-LD), `robots.txt` і `sitemap.xml`.

## Хостинг
GitHub Pages: після кожного push у `main` зі змінами в `site/` workflow `.github/workflows/pages.yml` публікує папку `site/`.
