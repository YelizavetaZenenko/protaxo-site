"""Редагування магазину на своєму комп'ютері, без ключа GitHub.

Запуск: подвійний клік на «Редагувати магазин.bat» або  python tools/edit.py
Відкриває сайт на http://localhost:8123 із кнопками «Змінити», «Видалити» та «Опублікувати».
Сервер відповідає лише цьому комп'ютеру. На опублікованому сайті цих можливостей немає.
"""
import base64
import hashlib
import http.server
import json
import re
import subprocess
import sys
import threading
import urllib.parse
import webbrowser
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
SITE = REPO / 'site-v2'
TOOLS = REPO / 'tools'
PORT = next((int(a) for a in sys.argv[1:] if a.isdigit()), 8123)
HOSTS = {f'localhost:{PORT}', f'127.0.0.1:{PORT}'}
SAVED = ['site-v2/data/shop.json', 'site-v2/images/shop']  # лише це змінює й публікує редактор
LOCK = threading.RLock()
HIDDEN = getattr(subprocess, 'CREATE_NO_WINDOW', 0)  # у фоні git і збірка не мають блимати вікнами

HEAD = ('<script>sessionStorage.setItem("protaxo-admin-token","local")</script>'
        '<link rel="stylesheet" href="/__local.css"><script src="/__local.js" defer></script>')

REPLACE = [
    ('https://api.github.com', '/__api'),
    ('Для всіх відвідувачів сайт оновиться за 1–2 хвилини.', 'Щоб зміни побачили всі, натисніть «Опублікувати на сайт».'),
    ('Сайт оновиться за 1–2 хвилини.', 'Щоб зміни побачили всі, натисніть «Опублікувати на сайт».'),
]


def git(*args):
    return subprocess.run(['git', *args], cwd=REPO, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=180, creationflags=HIDDEN)


def rebuild():
    r = subprocess.run([sys.executable, '-X', 'utf8', str(REPO / 'tools' / 'build_site.py')], cwd=REPO, capture_output=True, text=True, encoding='utf-8', errors='replace', creationflags=HIDDEN)
    if r.returncode:
        raise RuntimeError((r.stderr or r.stdout).strip())


def changed():
    if git('status', '--porcelain', '--', *SAVED).stdout.strip():
        return True
    return git('rev-list', '--count', '@{u}..HEAD').stdout.strip() not in ('', '0')


def publish():
    if git('branch', '--show-current').stdout.strip() != 'main':
        return False, 'Не опубліковано: у проєкті відкрито не гілку main.'
    git('add', '-A', '--', *SAVED)
    if git('diff', '--cached', '--quiet', '--', *SAVED).returncode:
        r = git('commit', '-m', 'Магазин: правки товарів', '--', *SAVED)
        if r.returncode:
            return False, 'Не вдалося зберегти зміни: ' + (r.stderr or r.stdout).strip()[:300]
    r = git('pull', '--rebase', '--autostash', 'origin', 'main')
    if r.returncode:
        git('rebase', '--abort')
        return False, 'На GitHub є інші зміни, які не вдалося об’єднати. Ваші правки збережено на комп’ютері.'
    r = git('push', 'origin', 'main')
    if r.returncode:
        return False, 'Не вдалося надіслати на GitHub. Перевірте інтернет і натисніть ще раз.'
    return True, 'Опубліковано. Сайт оновиться за 1–2 хвилини.'


def sha(b):
    return hashlib.sha1(b).hexdigest()


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a):
        super().__init__(*a, directory=str(SITE))

    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def send(self, body, kind='application/json', code=200):
        if not isinstance(body, (bytes, str)):
            body = json.dumps(body, ensure_ascii=False)
        body = body.encode('utf-8') if isinstance(body, str) else body
        self.send_response(code)
        self.send_header('Content-Type', kind + '; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def allowed(self, write=False):
        """Чужі сайти, відкриті в браузері, не повинні мати змоги щось змінити."""
        ok = self.headers.get('Host') in HOSTS
        if write:
            ok = ok and self.headers.get('Origin') in {'http://' + h for h in HOSTS}
        if not ok:
            self.send({}, code=403)
        return ok

    def target(self):
        """Файл, до якого звертається редактор, або None, якщо змінювати його не можна."""
        m = re.match(r'/__api/repos/[^/]+/[^/]+/contents/(.+)$', urllib.parse.unquote(self.path.split('?')[0]))
        if not m:
            return None
        f = (REPO / m[1]).resolve()
        imgs = SITE / 'images' / 'shop'
        good = f == SITE / 'data' / 'shop.json' or (imgs in f.parents and f.suffix in ('.webp', '.jpg', '.jpeg', '.png'))
        return f if good else None

    def do_GET(self):
        if not self.allowed():
            return
        path = urllib.parse.unquote(self.path.split('?')[0])
        with LOCK:
            if path == '/__local.js':
                return self.send((TOOLS / 'edit_client.js').read_bytes(), 'text/javascript')
            if path == '/__local.css':
                return self.send((TOOLS / 'edit_client.css').read_bytes(), 'text/css')
            if path == '/__status':
                return self.send({'changed': changed()})
            if path == '/__api/user':
                return self.send({'login': 'Цей комп’ютер'})
            if path.startswith('/__api/'):
                f = self.target()
                if f:
                    if not f.is_file():
                        return self.send({}, code=404)
                    b = f.read_bytes()
                    return self.send({'sha': sha(b), 'content': base64.b64encode(b).decode()})
                return self.send({'permissions': {'push': True}} if '/contents/' not in path else {}, code=404 if '/contents/' in path else 200)
            f = (SITE / path.lstrip('/')).resolve()
            if f.is_dir():
                if not path.endswith('/'):
                    return super().do_GET()
                f = f / 'index.html'
            if SITE in f.parents and f.is_file() and f.suffix in ('.html', '.js'):
                text = f.read_text(encoding='utf-8')
                if f.suffix == '.html':
                    return self.send(text.replace('</head>', HEAD + '</head>', 1), 'text/html')
                for a, b in REPLACE:
                    text = text.replace(a, b)
                return self.send(text, 'text/javascript')
            super().do_GET()

    def read_json(self):
        return json.loads(self.rfile.read(int(self.headers.get('Content-Length') or 0)) or b'{}')

    def do_POST(self):
        if not self.allowed(write=True):
            return
        if self.path != '/__publish':
            return self.send({}, code=404)
        with LOCK:
            try:
                ok, message = publish()
                rebuild()
            except (OSError, RuntimeError, subprocess.SubprocessError) as e:
                ok, message = False, f'Помилка: {e}'
        self.send({'ok': ok, 'message': message})

    def do_PUT(self):
        if not self.allowed(write=True):
            return
        req = self.read_json()
        with LOCK:
            f = self.target()
            if not f:
                return self.send({}, code=403)
            old = f.read_bytes() if f.is_file() else None
            if old is not None and req.get('sha') != sha(old):
                return self.send({}, code=409)
            new = base64.b64decode(req['content'])
            try:
                if f.suffix == '.json':
                    json.loads(new)
                f.parent.mkdir(parents=True, exist_ok=True)
                f.write_bytes(new)
                if f.suffix == '.json':
                    rebuild()
            except (ValueError, OSError, RuntimeError) as e:
                print('Не збережено:', e)
                if old is not None:
                    f.write_bytes(old)
                return self.send({}, code=500)
            self.send({'content': {'sha': sha(new)}})

    def do_DELETE(self):
        if not self.allowed(write=True):
            return
        self.read_json()
        with LOCK:
            f = self.target()
            if not f or f.suffix == '.json':
                return self.send({}, code=403)
            f.unlink(missing_ok=True)
            self.send({})


class Server(http.server.ThreadingHTTPServer):
    allow_reuse_address = False  # щоб не запустити два редактори одночасно


def main():
    if sys.stdout:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    url = f'http://localhost:{PORT}/shop.html'
    try:
        server = Server(('127.0.0.1', PORT), Handler)
    except OSError:
        print('Редактор уже запущено, відкриваю його в браузері.')
        if '--no-browser' not in sys.argv:
            webbrowser.open(url)
        return
    print('Готую сторінки…')
    rebuild()
    print(f'Редактор магазину: {url}\nНе закривайте це вікно, поки редагуєте. Щоб завершити, просто закрийте його.')
    if '--no-browser' not in sys.argv:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
