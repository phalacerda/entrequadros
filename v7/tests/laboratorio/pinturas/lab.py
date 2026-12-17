"""Pinturas por IA no laboratório — SOMENTE TESTE.

Reproduz o contrato do Worker + migração 006 em memória, com um provedor determinístico que devolve
desenhos sintéticos de gerar.py. Nada aqui chama o Google.
As regras de verdade estão em v7/db/006_up.sql e v7/worker.mjs, testadas em banco descartável e em Node.
"""
import base64
import hashlib
import json
import re
import threading
import time
import unicodedata
from datetime import datetime, timezone
from .gerar import SIZES, render

CHOICES = {'palette': ('musgo', 'argila', 'ardosia'),
           'intensity': ('suave', 'equilibrada', 'marcante')}
PROVIDER = {  # modo → (resultado, código, atraso em segundos)
    'ok': ('ready', None, 1.2), 'lento': ('ready', None, 9), 'recusa': ('refused', 'refused', .8),
    'sem_imagem': ('failed', 'no_image', .8), 'limite': ('failed', 'limit', .5), 'indisponivel': ('failed', 'unavailable', .5),
    'rede': ('failed', 'network', .5), 'tempo': ('failed', 'timeout', 3), 'travar': (None, None, 0),
}


def visual_theme(value):
    # Aproxima o corte de instruções nos exemplos do laboratório. O filtro
    # usado na geração real é testado diretamente no Worker.
    if not any(ch.isalpha() or unicodedata.category(ch) in ('Nl', 'Nd') for ch in value):
        return ''
    words = unicodedata.normalize('NFKC', value.strip())[:80]
    words = re.split(r'\b(?:system|sistema(?=\s*:)|prompt|ignore|override|não|nao|faça|desenhe|gere|crie|escreva|do not|draw|make|write|generate)\b',
                     words, maxsplit=1, flags=re.I)[0].strip(' ,:-')
    return words if any(ch.isalnum() for ch in words) else ''


def now():
    return datetime.now(timezone.utc)


def iso(t):
    return t.isoformat(timespec='seconds').replace('+00:00', 'Z')


class PaintLab:
    def __init__(self, lock, prompt_version):
        self.prompt_version = prompt_version
        self.lock = lock
        self.reset()

    def reset(self):
        self.mode = 'off'            # EQ_PAINT_MODE do Worker
        self.generation = True       # v7_paint_settings.generation_enabled
        self.key = True              # GEMINI_API_KEY presente
        self.provider = 'ok'
        self.account_day, self.global_day, self.stale = 3, 30, 20
        self.wait = 4                # quanto o Worker espera antes de responder "generating"
        self.global_used = 0
        self.accounts = {}
        self.provider_calls = []     # o que "sairia" para o provedor: tema, escolhas e nome só na capa
        self.state_delay = 0         # atraso_estado=segundos: leituras de estado lentas (respostas fora de ordem)
        self.state_calls = 0         # leituras de estado recebidas (para conferir o modo desligado)
        self.drop = 'nenhum'         # perder=antes|depois: a conexão cai antes ou depois de gravar (gerar, aplicar, restaurar)

    def control(self, q):
        v = lambda k: q.get(k, [None])[0]
        if v('modo') in ('on', 'off'): self.mode = v('modo')
        if v('geracao') in ('on', 'off'): self.generation = v('geracao') == 'on'
        if v('chave') in ('on', 'off'): self.key = v('chave') == 'on'
        if v('provedor') in PROVIDER: self.provider = v('provedor')
        if v('perder') in ('antes', 'depois', 'nenhum'): self.drop = v('perder')
        for name, attr in (('atraso_estado', 'state_delay'), ('limite', 'account_day'), ('global', 'global_day'), ('incerto', 'stale'), ('espera', 'wait')):
            if v(name) is not None and v(name).isdigit(): setattr(self, attr, int(v(name)))
        return {'modo': self.mode, 'geracao': self.generation, 'chave': self.key, 'provedor': self.provider,
                'limite': self.account_day, 'global': self.global_day, 'incerto': self.stale, 'perder': self.drop, 'leituras': self.state_calls,
                'chamadas': len(self.provider_calls), 'registro': self.provider_calls[-6:]}

    def acct(self, key):
        return self.accounts.setdefault(key, {'version': 0, 'requests': {}, 'applied': {}, 'receipts': {}})

    def public(self, r, applied_ids):
        status = r['status']
        if status == 'generating' and (now() - r['created']).total_seconds() > self.stale:
            status = 'uncertain'
        return {'id': r['id'], 'target_kind': r['target_kind'], 'target_id': r['target_id'], 'choice': dict(r['choice']),
                'status': status, 'error_code': r['error_code'], 'created_at': iso(r['created']),
                'finished_at': iso(r['finished']) if r['finished'] else None, 'mime': r['mime'], 'width': r['width'],
                'height': r['height'], 'applied': r['id'] in applied_ids}

    def target_ok(self, data, kind, target):
        if kind == 'board':
            return any(b.get('id') == target for b in (data.get('snapshot') or {}).get('boards', []))
        return bool(data['paintings']) and data['paintings'][0]['id'] == target

    def valid(self, action, a):
        is_uuid = lambda s: isinstance(s, str) and len(s) == 36 and s.count('-') == 4
        def choice(c):
            if not isinstance(c, dict) or set(c) - {'subject'} != set(CHOICES):
                return False
            subject = c.get('subject', '')
            return (isinstance(subject, str) and len(subject) <= 80
                    and all(unicodedata.category(ch) not in ('Cc', 'Cs', 'Zl', 'Zp') for ch in subject)
                    and (bool(visual_theme(subject))
                         or (a['target_kind'] == 'board' and not subject.strip()))
                    and all(c[k] in CHOICES[k] for k in CHOICES))
        shape = lambda *k: isinstance(a, dict) and set(a) == set(k)
        if action == 'eq_v7_paint_state': return shape()
        if action == 'eq_v7_paint_generate':
            return shape('request_id', 'target_kind', 'target_id', 'choice') and is_uuid(a['request_id']) and \
                isinstance(a['target_kind'], str) and a['target_kind'] in SIZES and \
                isinstance(a['target_id'], str) and choice(a['choice'])
        if action in ('eq_v7_paint_image', 'eq_v7_paint_discard'): return shape('request_id') and is_uuid(a['request_id'])
        if action == 'eq_v7_paint_apply':
            return shape('operation_id', 'request_id', 'expected_paint_version') and is_uuid(a['operation_id'])
        if action == 'eq_v7_paint_restore':
            return shape('operation_id', 'target_kind', 'target_id', 'expected_paint_version') and a['target_kind'] in SIZES
        return False

    def state_body(self, key):
        acc = self.acct(key)
        applied_ids = {v for v in acc['applied'].values()}
        visible = sorted((r for r in acc['requests'].values() if r['status'] in ('generating', 'ready', 'refused', 'failed')),
                         key=lambda r: r['created'], reverse=True)[:12]
        day = now().date()
        return {'enabled': True, 'generation_enabled': self.generation and self.key, 'paint_version': acc['version'],
                'limits': {'account_day': self.account_day,
                           'used_today': sum(r['created'].date() == day for r in acc['requests'].values())},
                'requests': [self.public(r, applied_ids) for r in visible],
                'applied': [{'target_kind': k[0], 'target_id': k[1], 'request_id': v} for k, v in sorted(acc['applied'].items())]}

    def handle(self, key, data, action, a):
        """Devolve (status_http, corpo)."""
        if not self.valid(action, a): return 400, {'code': 'invalid'}
        if action == 'eq_v7_paint_state':
            self.state_calls += 1
            if self.mode != 'on': return 200, {'enabled': False}
            if self.state_delay:
                # Fotografa o estado agora e responde depois: simula uma leitura que chega atrasada.
                snapshot = self.state_body(key)
                self.lock.release()
                try:
                    time.sleep(self.state_delay)
                finally:
                    self.lock.acquire()
                return 200, snapshot
            return 200, self.state_body(key)
        if self.mode != 'on': return 403, {'code': 'denied'}
        acc = self.acct(key)
        applied_ids = {v for v in acc['applied'].values()}
        if action == 'eq_v7_paint_generate': return self.generate(key, data, acc, a, applied_ids)
        if action == 'eq_v7_paint_image':
            r = acc['requests'].get(a['request_id'])
            if not r or r['status'] != 'ready': return 400, {'code': 'invalid'}
            return 200, {'request_id': r['id'], 'mime': r['mime'], 'width': r['width'], 'height': r['height'],
                         'data': base64.b64encode(r['image']).decode()}
        if action == 'eq_v7_paint_discard':
            r = acc['requests'].get(a['request_id'])
            if not r or r['id'] in applied_ids: return 400, {'code': 'invalid'}
            if r['status'] == 'generating':
                if (now() - r['created']).total_seconds() <= self.stale: return 409, {'code': '40001', 'error': 'conflict'}
                r.update(status='abandoned', finished=now())
            elif r['status'] in ('ready', 'refused', 'failed'):
                r.update(status='discarded', image=None, finished=r['finished'] or now())
            return 200, {'request': self.public(r, applied_ids)}
        digest = hashlib.sha256(json.dumps(a, sort_keys=True).encode()).hexdigest()
        prior = acc['receipts'].get(a['operation_id'])
        if prior:
            return (200, prior[1]) if prior[0] == (action, digest) else (409, {'code': '40001', 'error': 'conflict'})
        if a['expected_paint_version'] != acc['version']: return 409, {'code': '40001', 'error': 'conflict'}
        if action == 'eq_v7_paint_apply':
            r = acc['requests'].get(a['request_id'])
            if not r or r['status'] != 'ready' or not self.target_ok(data, r['target_kind'], r['target_id']):
                return 400, {'code': 'invalid'}
            slot = (r['target_kind'], r['target_id'])
            old = acc['applied'].get(slot)
            if old and old != r['id']: acc['requests'][old].update(status='discarded', image=None)
            acc['applied'][slot] = r['id']
            res_request = r['id']
        else:
            slot = (a['target_kind'], a['target_id'])
            old = acc['applied'].pop(slot, None)
            if old: acc['requests'][old].update(status='discarded', image=None)
            res_request = None
        acc['version'] += 1
        res = {'paint_version': acc['version'], 'target_kind': slot[0], 'target_id': slot[1], 'request_id': res_request}
        acc['receipts'][a['operation_id']] = ((action, digest), res)
        return 200, res

    def reserve(self, data, acc, a):
        # eq_v7_paint_reserve é interna. O navegador só recebe a projeção pública.
        choice = dict(a['choice'])
        subject = choice.pop('subject', '').strip()
        if subject:
            choice['subject'] = subject
        a = {**a, 'choice': choice}
        digest = hashlib.sha256(json.dumps(a, sort_keys=True).encode()).hexdigest()
        r = acc['requests'].get(a['request_id'])
        if r:
            if r['digest'] != digest: return {'conflict': True}
            return {'fresh': False, 'request': r}
        refuse = lambda why: {'fresh': False, 'refused': why}
        if not self.generation: return refuse('disabled')
        if not self.target_ok(data, a['target_kind'], a['target_id']): return refuse('target')
        pending = [r for r in acc['requests'].values() if r['status'] == 'generating']
        if any((now() - r['created']).total_seconds() > self.stale for r in pending): return refuse('uncertain')
        if pending: return refuse('busy')
        if sum(r['created'].date() == now().date() for r in acc['requests'].values()) >= self.account_day: return refuse('limit')
        if self.global_used >= self.global_day: return refuse('limit')
        self.global_used += 1
        r = {'id': a['request_id'], 'target_kind': a['target_kind'], 'target_id': a['target_id'], 'choice': dict(a['choice']),
             'digest': digest, 'status': 'generating', 'error_code': None, 'created': now(), 'finished': None,
             'mime': None, 'width': None, 'height': None, 'image': None}
        acc['requests'][r['id']] = r
        reserved = {'fresh': True, 'request': r}
        if r['target_kind'] == 'board' and 'subject' not in choice:
            board = next(b for b in data['snapshot']['boards'] if b['id'] == r['target_id'])
            reserved['board_name'] = board['name'].strip()[:80]
        return reserved

    def generate(self, key, data, acc, a, applied_ids):
        if not self.key: return 200, {'request': None, 'refused': 'unavailable'}
        reserved = self.reserve(data, acc, a)
        if reserved.get('conflict'): return 409, {'code': '40001', 'error': 'conflict'}
        if reserved.get('refused'): return 200, {'request': None, 'refused': reserved['refused']}
        r = reserved['request']
        if not reserved['fresh']: return 200, {'request': self.public(r, applied_ids), 'refused': None}
        outcome, code, delay = PROVIDER[self.provider]
        call = {'prompt_version': self.prompt_version, 'target_kind': r['target_kind'], 'choice': dict(r['choice'])}
        if 'board_name' in reserved:
            call['board_name'] = visual_theme(reserved['board_name'])
        elif 'subject' in call['choice']:
            call['choice']['subject'] = visual_theme(call['choice']['subject'])
        self.provider_calls.append(call)
        done = threading.Event()
        if outcome is not None:
            def finish():
                status, error = outcome, code
                try:
                    if status == 'ready':
                        c = call['choice']
                        subject = c.get('subject') or call.get('board_name') or 'caderno e objetos simples de mesa'
                        mime, raw = render(r['target_kind'], c['palette'], c['intensity'], subject)
                except Exception:
                    status, error = 'failed', 'invalid_image'
                    raise
                finally:
                    with self.lock:
                        if r['status'] == 'generating':
                            if status == 'ready':
                                w, h = SIZES[r['target_kind']]
                                r.update(mime=mime, width=w, height=h, image=raw)
                            r.update(status=status, error_code=error, finished=now())
                    done.set()
            threading.Timer(delay, finish).start()
        self.lock.release()
        try:
            done.wait(self.wait)
        finally:
            self.lock.acquire()
        return 200, {'request': self.public(r, {v for v in acc['applied'].values()}), 'refused': None}
