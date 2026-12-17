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

## Перед публікацією
1. Замінити `https://example.com/` у `robots.txt` і `sitemap.xml` на справжній домен.
2. У `index.html` зробити `og:image` абсолютною адресою (`https://домен/images/og-image.png`) і додати `og:url`, `<link rel="canonical">` та `"url"` у JSON-LD.
3. Звірити ціни й графік роботи.

## Хостинг
GitHub Pages або Cloudflare Pages: опублікувати вміст цієї папки як корінь сайту.
