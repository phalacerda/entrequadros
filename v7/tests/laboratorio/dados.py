"""Dados 100% sintéticos para o laboratório de redesign. Nada aqui vem de contas reais."""
import copy
import json
import uuid
from pathlib import Path

HERE = Path(__file__).resolve().parent
BASE = json.loads((HERE.parent / 'base' / 'v6.json').read_text())
NS = uuid.UUID('6f1c0e2a-0000-4000-8000-00000000eeee')


def uid(name):
    return str(uuid.uuid5(NS, name))


def caderno():
    """Fixture v6 herdada + itens sintéticos extras para avaliar hierarquia, nomes longos e progresso."""
    s = copy.deepcopy(BASE)
    board = {b['name']: b['id'] for b in s['boards']}
    now = '2026-12-10T12:00:00.000Z'

    def task(b, title, date='', done=False, subs=(), pinned=False):
        return {'id': uid(b + title), 'boardId': board[b], 'type': 'task', 'title': title, 'rev': 1,
                'createdAt': now, 'updatedAt': now, 'pinned': pinned, 'date': date, 'links': [], 'done': done,
                'subtasks': [{'id': uid(title + t), 'title': t, 'done': d} for t, d in subs]}

    def goal(b, title, cur, tgt, unit, date=''):
        return {'id': uid(b + title), 'boardId': board[b], 'type': 'goal', 'title': title, 'rev': 1,
                'createdAt': now, 'updatedAt': now, 'pinned': False, 'date': date, 'subtasks': [], 'links': [],
                'current': cur, 'target': tgt, 'unit': unit}

    def note(b, title, body):
        return {'id': uid(b + title), 'boardId': board[b], 'type': 'note', 'title': title, 'rev': 1,
                'createdAt': now, 'updatedAt': now, 'pinned': False, 'date': '', 'subtasks': [], 'links': [], 'body': body}

    s['items'] += [
        task('Quarto', 'Trocar a lâmpada do abajur', '2026-12-14'),
        task('Quarto', 'Separar roupas para doação', '2026-12-16', subs=[('Inverno', True), ('Verão', False), ('Sapatos', False)]),
        task('Quarto', 'Lavar as cortinas', done=True),
        task('Amigos', 'Combinar o almoço de fim de ano com a turma da faculdade e confirmar o restaurante antes de sexta', '2026-12-18', pinned=True),
        task('Amigos', 'Devolver o livro emprestado'),
        goal('Amigos', 'Cartas escritas à mão', 3, 12, 'cartas'),
        task('Vida pessoal', 'Marcar consulta de rotina', '2026-12-13'),
        goal('Vida pessoal', 'Ler livros este ano', 9, 12, 'livros', '2026-12-31'),
        note('Vida pessoal', 'Lista de leituras', '- O jardim\n- Cartas a um jovem poeta\n'),
        task('Trabalho', 'Revisar a apresentação do trimestre', '2026-12-15', subs=[('Dados', True), ('Roteiro', True), ('Ensaiar', False)]),
        task('Trabalho', 'Responder o formulário de férias', '2026-12-12'),
        task('Trabalho', 'Organizar a pasta de referências', done=True),
        goal('Trabalho', 'Cursos concluídos', 1, 3, 'cursos'),
        task('Casa', 'Pagar a conta de luz', '2026-12-14'),
    ]
    s['routines'] += [
        {'id': uid('rot-agua'), 'boardId': board['Vida pessoal'], 'title': 'Regar as plantas', 'frequency': 'daily',
         'createdDay': '2026-11-01', 'changes': [{'day': '2026-11-01', 'state': 'active'}], 'rev': 1},
        {'id': uid('rot-semana'), 'boardId': board['Trabalho'], 'title': 'Planejar a semana', 'frequency': 'weekly',
         'createdDay': '2026-11-01', 'changes': [{'day': '2026-11-01', 'state': 'active'}], 'rev': 1},
    ]
    s['routineChecks'] += [
        {'id': uid('chk1'), 'routineId': uid('rot-semana'), 'cycle': '2026-12-14', 'day': '2026-12-14', 'rev': 1},
    ]
    return s


def pintura():
    pid = uid('pintura-a')
    events = []
    kinds = ['task', 'routine', 'task', 'goal', 'task', 'routine', 'task']
    for i, k in enumerate(kinds):
        d = '2026-12-%02d' % (6 + i)
        events.append({'id': uid('ev%d' % i), 'painting_id': pid, 'day': d, 'at': d + 'T15:00:00Z', 'kind': k,
                       'source_id': uid('src%d' % i), 'sub_id': None, 'cycle': None, 'board_id': None})
    events.reverse()
    return {'id': pid, 'title': 'Janela para a serra', 'palette': 'musgo', 'points': 7,
            'started_at': '2026-12-06T14:00:00Z', 'completed_at': None}, events
