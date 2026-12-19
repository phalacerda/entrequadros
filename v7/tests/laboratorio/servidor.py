"""Laboratório local de redesign — SOMENTE TESTE, somente loopback, dados sintéticos.

Serve v7/web sem alterá-lo e simula, no mesmo origin, o Auth (Google simulado por PKCE)
e a porta /api/caderno do Worker com um estado em memória. O config.js é substituído
apenas nas respostas deste servidor; o arquivo do app e o pacote de release não mudam.
As regras reais de pinceladas vivem no banco (db/003_up.sql); aqui há só uma aproximação
suficiente para exibir estados de interface. Não use para validar regras de crédito.

Uso (na raiz do repositório):
  python3 v7/tests/laboratorio/servidor.py --port 8420
Controles do laboratório (fora do app):
  /__lab/falha?modo=network|expirar|lento|nenhum   /__lab/reset
  /__lab/pintura?modo=on|off&geracao=on|off&chave=on|off&provedor=ok|lento|recusa|sem_imagem|limite|indisponivel|rede|tempo|travar
                &limite=N&global=N&incerto=segundos&espera=segundos&perder=antes|depois|nenhum&atraso_estado=segundos   (pinturas por IA, provedor de fixtures)
"""
import argparse
import base64
import copy
import hashlib
import json
import mimetypes
import secrets
import sys
import threading
import time
import uuid
from datetime import datetime, timezone, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlsplit, unquote

sys.path.insert(0, str(Path(__file__).resolve().parent))
import dados  # noqa: E402
from pinturas.lab import PaintLab  # noqa: E402

PAINT_PROMPT_VERSION = 'eq-pintura-v2'
WEB = Path(__file__).resolve().parents[2] / 'web'
ROUTES = {'/', '/entrar', '/auth/callback', '/quadros', '/foco', '/conta', '/quadrinho', '/diario', '/galeria'}
KEY = 'sb_publishable_laboratorio_sintetico'
ACCOUNTS = {
    'a': ('Caderno sintético A', 'caderno-a@example.invalid'),
    'vazia': ('Conta nova (vazia)', 'conta-nova@example.invalid'),
}


def b64(raw):
    return base64.urlsafe_b64encode(raw).decode().rstrip('=')


def today():
    return (datetime.now(timezone.utc) - timedelta(hours=3)).date().isoformat()


class State:
    def __init__(self, origin):
        self.origin = origin
        self.lock = threading.RLock()
        self.reset()

    def reset(self):
        self.codes, self.grants, self.at, self.rt = {}, {}, {}, {}
        self.mode = 'nenhum'
        painting, events = dados.pintura()
        self.users = {k: {'id': str(uuid.uuid5(dados.NS, 'user-' + k)), 'email': v[1], 'aud': 'authenticated',
                          'role': 'authenticated', 'is_anonymous': False,
                          'user_metadata': {'full_name': v[0]}} for k, v in ACCOUNTS.items()}
        self.data = {
            'a': {'version': 7, 'snapshot': dados.caderno(), 'art_version': 3, 'paintings': [painting], 'events': events},
            'vazia': {'version': 0, 'snapshot': None, 'art_version': 0, 'paintings': [], 'events': []},
        }
        for acct in self.data.values():
            acct['snapshot_floor'] = 0
        self.receipts = {}
        if hasattr(self, 'paint'):
            self.paint.reset()
        else:
            self.paint = PaintLab(self.lock, PAINT_PROMPT_VERSION)

    def session(self, key):
        now = int(time.time())
        sid = str(uuid.uuid4())
        claims = {'iss': self.origin + '/auth/v1', 'sub': self.users[key]['id'], 'aud': 'authenticated',
                  'role': 'authenticated', 'exp': now + 3600, 'iat': now, 'session_id': sid, 'is_anonymous': False}
        at = b64(b'{"alg":"none"}') + '.' + b64(json.dumps(claims).encode()) + '.' + secrets.token_urlsafe(16)
        rt = secrets.token_urlsafe(32)
        self.at[at] = key
        self.rt[rt] = key
        return {'access_token': at, 'refresh_token': rt, 'token_type': 'bearer', 'expires_in': 3600,
                'expires_at': now + 3600, 'user': self.users[key]}


def index(s):
    if s is None:
        return None
    items = []
    for i in s['items']:
        if i['type'] == 'goal':
            items.append({'id': i['id'], 'type': 'goal', 'boardId': i['boardId'], 'title': i['title'],
                          'current': i['current'], 'target': i['target']})
        elif i['type'] == 'task':
            items.append({'id': i['id'], 'type': 'task', 'boardId': i['boardId'], 'title': i['title'],
                          'date': i.get('date') or '', 'done': bool(i.get('done')),
                          'subtasks': [{'id': t['id'], 'title': t['title'], 'done': bool(t.get('done'))} for t in i['subtasks']]})
    return {'boards': [{'id': b['id'], 'name': b['name']} for b in s['boards']], 'items': items,
            'routines': [{k: r[k] for k in ('id', 'boardId', 'title', 'frequency', 'createdDay')} |
                         {'changes': [{'day': c['day'], 'state': c['state']} for c in r['changes']]} for r in s['routines']],
            'routineChecks': [{'routineId': c['routineId'], 'cycle': c['cycle']} for c in s['routineChecks']]}


def award(acct, commands):
    """Aproximação de laboratório: até 2 por dia, uma por família, máximo de 16 pinceladas."""
    if not acct['paintings'] or acct['paintings'][0]['points'] >= 16:
        return []
    day = today()
    used = [e for e in acct['events'] if e['day'] == day]
    out = []
    fam = {'task': 'task', 'subtask': 'task', 'goal': 'goal', 'routine': 'routine'}
    for c in sorted(commands, key=lambda c: ['task', 'subtask', 'routine', 'goal'].index(c['kind'])):
        p = acct['paintings'][0]
        if len(used) >= 2 or p['points'] >= 16:
            break
        f = fam[c['kind']]
        if any(e['kind'] == f for e in used):
            continue
        board = next((i['boardId'] for i in acct['snapshot']['items'] if i['id'] == c['id']), None) or \
            next((r['boardId'] for r in acct['snapshot']['routines'] if r['id'] == c['id']), None)
        e = {'id': str(uuid.uuid4()), 'painting_id': p['id'], 'day': day,
             'at': datetime.now(timezone.utc).isoformat(timespec='seconds').replace('+00:00', 'Z'), 'kind': f,
             'source_id': c['id'], 'sub_id': c.get('sub_id'), 'cycle': c.get('cycle'), 'board_id': board}
        p['points'] += 1
        if p['points'] == 16:
            p['completed_at'] = e['at']
        acct['events'].insert(0, e)
        used.append(e)
        out.append(e)
    return out


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send(self, status, body=b'', ctype='text/plain; charset=utf-8', headers=()):
        self.send_response(status)
        self.send_header('Content-Type', ctype)
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        for k, v in headers:
            self.send_header(k, v)
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def obj(self, status, data):
        self.send(status, json.dumps(data, ensure_ascii=False).encode(), 'application/json; charset=utf-8')

    def err(self, status, code):
        self.obj(status, {'code': code, 'error': code, 'message': code})

    @property
    def st(self):
        return self.server.state

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        u = urlsplit(self.path)
        p = unquote(u.path)
        q = parse_qs(u.query)
        with self.st.lock:
            if p.startswith('/__lab/'):
                return self.lab(p, q)
            if p == '/auth/v1/authorize':
                return self.chooser(q)
            if p == '/auth/v1/user':
                key = self.token_key(self.headers.get('Authorization', '').removeprefix('Bearer '))
                return self.obj(200, self.st.users[key]) if key else self.err(401, 'bad_jwt')
        if p == '/config.js':
            body = ('export const config=Object.freeze(%s);' % json.dumps(
                {'supabaseUrl': self.st.origin, 'publishableKey': KEY})).encode()
            return self.send(200, body, 'text/javascript; charset=utf-8')
        f = (WEB / p.lstrip('/')).resolve()
        if f.is_relative_to(WEB) and f.is_file():
            return self.send(200, f.read_bytes(), (mimetypes.guess_type(f.name)[0] or 'application/octet-stream') +
                             ('; charset=utf-8' if f.suffix in ('.js', '.css', '.html', '.svg') else ''))
        path = p.rstrip('/') or '/'
        status = 200 if path in ROUTES else 404
        self.send(status, (WEB / ('index.html' if status == 200 else '404.html')).read_bytes(), 'text/html; charset=utf-8')

    def token_key(self, token):
        if self.st.mode == 'expirar':
            return None
        return self.st.at.get(token)

    def lab(self, p, q):
        if p == '/__lab/reset':
            self.st.reset()
        elif p == '/__lab/falha':
            self.st.mode = q.get('modo', ['nenhum'])[0]
        elif p == '/__lab/pintura':
            return self.obj(200, self.st.paint.control(q))
        return self.obj(200, {'modo': self.st.mode})

    def chooser(self, q):
        v = lambda k: q.get(k, [''])[0]
        if v('redirect_to') != self.st.origin + '/auth/callback' or v('code_challenge_method').lower() != 's256':
            return self.err(400, 'invalid_request')
        nonce = secrets.token_urlsafe(16)
        self.st.grants[nonce] = {'challenge': v('code_challenge'), 'cb': v('redirect_to')}
        opts = ''.join('<button name="conta" value="%s">%s</button>' % (k, n) for k, (n, _) in ACCOUNTS.items())
        html = ('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">'
                '<title>Google simulado · laboratório</title><style>body{font:16px system-ui;max-width:28rem;margin:3rem auto;padding:1rem}'
                'button{display:block;width:100%%;margin:.5rem 0;padding:.8rem;font:inherit}</style>'
                '<h1>Google simulado</h1><p>Laboratório local, dados sintéticos. Nenhuma conta real.</p>'
                '<form method="post" action="/__lab/escolher"><input type="hidden" name="pedido" value="%s">%s'
                '<button name="conta" value="cancelar">Cancelar</button></form>') % (nonce, opts)
        self.send(200, html.encode(), 'text/html; charset=utf-8')

    def body(self):
        raw = self.rfile.read(int(self.headers.get('Content-Length', '0') or 0))
        if 'x-www-form-urlencoded' in self.headers.get('Content-Type', ''):
            return {k: v[0] for k, v in parse_qs(raw.decode()).items()}
        return json.loads(raw or b'{}')

    def do_POST(self):
        u = urlsplit(self.path)
        try:
            body = self.body()
        except ValueError:
            return self.send(400)
        with self.st.lock:
            return self.post(u.path, parse_qs(u.query), body)

    def post(self, p, q, body):
        st = self.st
        if p == '/__lab/escolher':
            g = st.grants.pop(body.get('pedido'), None)
            if not g:
                return self.err(400, 'invalid_grant')
            if body.get('conta') == 'cancelar':
                res = {'error': 'access_denied'}
            else:
                code = secrets.token_urlsafe(24)
                st.codes[code] = (body.get('conta'), g['challenge'])
                res = {'code': code}
            return self.send(302, headers=[('Location', g['cb'] + '?' + urlencode(res))])
        if p == '/auth/v1/token':
            grant = q.get('grant_type', [''])[0]
            if grant == 'pkce':
                pair = st.codes.pop(body.get('auth_code'), None)
                ver = body.get('code_verifier', '')
                if not pair or b64(hashlib.sha256(ver.encode()).digest()) != pair[1]:
                    return self.err(400, 'invalid_grant')
                return self.obj(200, st.session(pair[0]))
            if grant == 'refresh_token':
                key = st.rt.pop(body.get('refresh_token'), None)
                if not key or st.mode == 'expirar':
                    return self.err(400, 'refresh_token_not_found')
                return self.obj(200, st.session(key))
            return self.err(400, 'unsupported_grant_type')
        if p == '/auth/v1/logout':
            return self.send(204)
        if p != '/api/caderno':
            return self.send(404)
        key = self.token_key(self.headers.get('X-EQ-Session', ''))
        if not key:
            return self.err(401, 'expired')
        if st.mode == 'network':
            return self.err(503, 'network')
        if st.mode == 'lento':
            st.lock.release()
            try:
                time.sleep(4)
            finally:
                st.lock.acquire()
        return self.action(st.data[key], key, body.get('action'), body.get('args') or {})

    def action(self, acct, key, action, a):
        st = self.st
        if isinstance(action, str) and action.startswith('eq_v7_paint_'):
            writes = action in ('eq_v7_paint_generate', 'eq_v7_paint_apply', 'eq_v7_paint_restore')
            if writes and st.paint.drop == 'antes':
                return self.err(503, 'network')
            status, body = st.paint.handle(key, acct, action, a)
            if writes and st.paint.drop == 'depois':
                return self.err(503, 'network')
            return self.obj(status, body)
        if action == 'eq_head':
            return self.obj(200, {'version': acct['version']})
        if action == 'eq_read':
            return self.obj(200, {'version': acct['version'], 'snapshot': acct['snapshot']})
        if action == 'eq_v7_state':
            if a.get('index'):
                return self.obj(200, {'version': acct['version'], 'snapshot': index(acct['snapshot'])})
            base = {'art_version': acct['art_version'], 'today': today()}
            if a.get('clock'):
                return self.obj(200, base)
            evs = acct['events']
            if a.get('before'):
                pos = next((n for n, e in enumerate(evs) if e['id'] == a['before']), None)
                if pos is None:
                    return self.err(400, '22023')
                evs = evs[pos + 1:]
            page = evs[:32]
            return self.obj(200, base | {'today_count': min(2, sum(e['day'] == today() for e in acct['events'])),
                                         'next_before': page[-1]['id'] if len(evs) > 32 else None,
                                         'paintings': acct['paintings'], 'events': page})
        op = a.get('operation_id')
        receipt = (key, op)
        if op is not None and not isinstance(op, str):
            return self.err(400, 'invalid')
        if op and receipt in st.receipts:
            old_action, old_args, result = st.receipts[receipt]
            if action != old_action or a != old_args:
                return self.err(409, '40001')
            return self.obj(200, result)
        if action in ('eq_v7_reset', 'eq_v7_onboard'):
            try:
                uuid.UUID(str(op))
            except ValueError:
                return self.err(400, 'invalid')
            res = {'operation_id': op}
            if action == 'eq_v7_reset':
                if set(a) != {'operation_id', 'expected_version', 'expected_art_version'} or any(
                        type(a[k]) is not int or a[k] < 0 for k in ('expected_version', 'expected_art_version')):
                    return self.err(400, 'invalid')
                if a['expected_version'] != acct['version'] or a['expected_art_version'] != acct['art_version']:
                    return self.err(409, '40001')
                acct.update(snapshot_floor=max(acct['version'], acct['snapshot_floor']), version=0,
                            snapshot=None, paintings=[], events=[])
                st.receipts = {k: v for k, v in st.receipts.items() if k[0] != key}
                paint = st.paint.accounts.get(key)
                if paint:
                    paint.update(version=paint['version'] + 1, receipts={}, applied={})
                    for r in paint['requests'].values():
                        if r['status'] == 'generating':
                            r['status'] = 'abandoned'
                        elif r['status'] in ('ready', 'refused', 'failed'):
                            r['status'] = 'discarded'
                        r.update(image=None, finished=r['finished'] or datetime.now(timezone.utc))
            else:
                snap, pic = a.get('new_snapshot'), a.get('painting')
                if (set(a) != {'operation_id', 'new_snapshot', 'painting'} or not isinstance(pic, dict)
                        or set(pic) != {'title', 'palette'} or pic['palette'] not in ('musgo', 'argila', 'ardosia')
                        or not isinstance(pic['title'], str) or not 1 <= len(pic['title'].strip()) <= 120
                        or not isinstance(snap, dict) or snap.get('format') != 'entrequadros' or snap.get('version') != 4
                        or not all(isinstance(snap.get(k), list) for k in ('boards', 'items', 'routines', 'routineChecks'))
                        or not 1 <= len(snap['boards']) <= 128 or len(snap['items']) > 5000):
                    return self.err(400, 'invalid')
                if acct['version']:
                    return self.err(409, '40001')
                pics = acct['paintings']
                if not pics or pics[0]['points'] == 16:
                    pics.insert(0, dict(pic, id=str(uuid.uuid4()), title=pic['title'].strip(), points=0,
                                        started_at=datetime.now(timezone.utc).isoformat(), completed_at=None))
                res['painting_id'] = pics[0]['id']
                acct.update(snapshot=snap, version=acct['snapshot_floor'] + 1)
            acct['art_version'] += 1
            res.update(version=acct['version'], art_version=acct['art_version'])
            st.receipts[receipt] = (action, a, res)
            return self.obj(200, res)
        if action in ('eq_v7_commit', 'eq_v7_restore', 'eq_write'):
            if not acct['version'] and acct['snapshot_floor']:
                return self.err(409, '40001')
            if a.get('expected_version') != acct['version']:
                return self.err(409, '40001')
            acct['snapshot'] = copy.deepcopy(a['new_snapshot'])
            acct['version'] += 1
            if action == 'eq_write':
                return self.obj(200, {'version': acct['version']})
            credited = award(acct, a.get('commands', [])) if action == 'eq_v7_commit' else []
            if acct['paintings']:
                acct['art_version'] += 1
            res = {'version': acct['version'], 'art_version': acct['art_version'],
                   'operation_id': a['operation_id'], 'credited': credited}
            st.receipts[receipt] = (action, a, res)
            return self.obj(200, res)
        if action == 'eq_v7_art':
            if a.get('expected_art_version') != acct['art_version']:
                return self.err(409, '40001')
            now = datetime.now(timezone.utc).isoformat(timespec='seconds').replace('+00:00', 'Z')
            if a['kind'] == 'start':
                p = {'id': str(uuid.uuid4()), 'title': a['title'].strip(), 'palette': a['palette'], 'points': 0,
                     'started_at': now, 'completed_at': None}
                acct['paintings'].insert(0, p)
            else:
                p = acct['paintings'][0]
                p['title'] = a['title'].strip()
            acct['art_version'] += 1
            return self.obj(200, {'art_version': acct['art_version'], 'painting_id': p['id']})
        if action == 'eq_v7_export':
            payload = {'owner': st.users[key]['id'], 'art_version': acct['art_version'], 'paintings': acct['paintings'],
                       'events': acct['events'], 'marks': [], 'receipts': []}
            return self.obj(200, {'format': 'entrequadros-pinturas', 'version': 1, 'payload': payload,
                                  'signature': hashlib.sha256(json.dumps(payload).encode()).hexdigest()})
        if action == 'eq_v7_import':
            # Somente cópias sintéticas deste laboratório. A assinatura real é testada no PostgreSQL.
            backup = a.get('backup')
            payload = backup.get('payload') if isinstance(backup, dict) else None
            if (not isinstance(payload, dict) or payload.get('owner') != st.users[key]['id']
                    or backup.get('signature') != hashlib.sha256(json.dumps(payload).encode()).hexdigest()
                    or not isinstance(payload.get('paintings'), list) or not isinstance(payload.get('events'), list)
                    or type(payload.get('art_version')) is not int or not isinstance(op, str)):
                return self.err(400, 'invalid')
            if a.get('expected_art_version') != acct['art_version'] or acct['paintings'] or acct['events']:
                return self.err(409, '40001')
            acct.update(paintings=copy.deepcopy(payload['paintings']), events=copy.deepcopy(payload['events']),
                        art_version=max(acct['art_version'] + 1, payload['art_version']))
            res = {'art_version': acct['art_version']}
            st.receipts[receipt] = (action, a, res)
            return self.obj(200, res)
        return self.err(400, 'invalid')


def gallery_fixture():
    """Instância exclusiva da Galeria. Controle e recibo só pelo pipe do processo pai."""
    from collections import Counter
    from select import select
    armed = False
    counts, denied = Counter(), Counter()
    reads = {'eq_head', 'eq_read', 'eq_v7_state', 'eq_v7_paint_state'}
    kinds = {'eq_v7_paint_image': 'imagem', 'eq_v7_paint_generate': 'geração',
             'eq_v7_paint_apply': 'aplicação', 'eq_v7_paint_discard': 'descarte',
             'eq_v7_paint_restore': 'restauração'}

    class Receipt(Handler):
        def parse_request(self):
            ok = super().parse_request()
            if ok and armed:
                path = urlsplit(self.path).path
                # O catálogo usa arquivos do app e uma consulta de usuário. O único
                # controle HTTP usado aqui é a consulta sem parâmetros ao provedor.
                static = path in ('/galeria', '/auth/v1/user', '/assets/emblema.svg', '/favicon.ico') or (
                    '/' not in path[1:] and path.endswith(('.css', '.js')))
                if not ((self.command == 'GET' and (static or self.path == '/__lab/pintura')) or
                        (self.command == 'POST' and self.path == '/api/caderno')):
                    with self.st.lock:
                        denied['outra requisição'] += 1
            return ok

        def body(self):
            payload = None
            try:
                payload = super().body()
                return payload
            finally:
                # Antes da validação da operação ou sessão; não retenha dados ou identificadores.
                if armed and self.path == '/api/caderno':
                    action = payload.get('action') if isinstance(payload, dict) else None
                    action = action if isinstance(action, str) else None
                    with self.st.lock:
                        if action in reads:
                            counts['leituras'] += 1
                        else:
                            denied[kinds.get(action, 'outra operação')] += 1

    class Drain(ThreadingHTTPServer):
        daemon_threads = False  # server_close aguarda os handlers; navegador já terminou.
    with Drain(('127.0.0.1', 0), Receipt) as srv:
        origin = 'http://127.0.0.1:%d' % srv.server_port
        srv.state = State(origin)
        print(origin, flush=True)
        while True:
            ready = select([srv, sys.stdin], [], [])[0]
            if srv in ready:
                srv.handle_request()
            if sys.stdin in ready:
                if not sys.stdin.readline():  # EOF somente após fechar o navegador exclusivo
                    break
                armed = True
                print('observando', flush=True)
        while select([srv], [], [], 0)[0]:
            srv.handle_request()  # conexões já na fila, ainda não aceitas
    print(json.dumps({'leituras': counts['leituras'], 'indevidas': dict(denied)}), flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--port', type=int, default=8420)
    ap.add_argument('--prova-galeria', action='store_true', help='instância isolada, controlada por stdin')
    args = ap.parse_args()
    if args.prova_galeria:
        return gallery_fixture()
    srv = ThreadingHTTPServer(('127.0.0.1', args.port), Handler)
    srv.state = State('http://127.0.0.1:%d' % args.port)
    print('Laboratório sintético em http://127.0.0.1:%d (somente teste)' % args.port, flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
