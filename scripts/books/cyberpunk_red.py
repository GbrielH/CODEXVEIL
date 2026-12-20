"""Gera um pacote privado do exemplar de Cyberpunk RED.

Uso:
  <venv-com-pymupdf>/python -X utf8 -I scripts/books/cyberpunk_red.py \
    "<Cyberpunk-red.pdf>" "<cyberpunk-red.book.json>"

O PDF e o JSON gerado ficam fora do Git. Aqui só há a lógica de leitura: em que página está cada
tabela e como separar as colunas. Os textos, preços e números saem do PDF de quem possui o livro.

O pacote (`codexveil.cyberpunk-red.book`) traz o livro página a página e os índices usados pela
criação e pela ficha: papéis, equipamento, cyberware, programas, lesões, lifepath e tabelas.
"""
from __future__ import annotations

import json
import re
import sys
import unicodedata
from pathlib import Path

import pymupdf

STATS = ['INT', 'REF', 'DEX', 'TECH', 'COOL', 'WILL', 'LUCK', 'MOVE', 'BODY', 'EMP']
ROLES = ['rockerboy', 'solo', 'netrunner', 'tech', 'medtech', 'media', 'lawman', 'exec', 'fixer', 'nomad']
# Páginas do PDF (uma a mais que a impressa).
PAGE_SHIFT = 1
# (página, tabela) com os modelos de STATs de cada papel.
STAT_TABLES = {
    'rockerboy': (75, 0), 'solo': (75, 1), 'netrunner': (75, 2), 'tech': (76, 0), 'medtech': (76, 1),
    'media': (76, 2), 'lawman': (77, 0), 'exec': (77, 1), 'fixer': (77, 2), 'nomad': (78, 0),
}
# Páginas com o texto da habilidade de cada papel.
ABILITY_PAGES = {
    'rockerboy': (145, 146), 'solo': (147, 147), 'netrunner': (148, 148), 'tech': (148, 150),
    'medtech': (150, 152), 'media': (152, 154), 'exec': (154, 158), 'lawman': (159, 160),
    'fixer': (160, 162), 'nomad': (162, 166),
}
LIFEPATH_PAGES = {
    'geral': range(46, 55), 'rockerboy': (55,), 'solo': (56,), 'netrunner': (57, 58), 'tech': (59, 60),
    'medtech': (61, 62), 'media': (63,), 'exec': (64, 65), 'lawman': (66,), 'fixer': (67, 68), 'nomad': (69, 70),
}
# Nome da perícia no livro (sem acento) -> chave usada pelo sistema.
SKILLS = {
    'atletismo': 'athletics', 'briga': 'brawling', 'concentracao': 'concentration', 'conversacao': 'conversation',
    'educacao': 'education', 'evasao': 'evasion', 'primeiros socorros': 'first-aid',
    'percepcao humana': 'human-perception', 'linguagem': 'language', 'especialista local': 'local-expert',
    'percepcao': 'perception', 'persuasao': 'persuasion', 'furtividade': 'stealth', 'composicao': 'composition',
    'disparo automatico': 'autofire', 'tecnologia basica': 'basic-tech', 'armas de uma mao': 'handgun',
    'cybertecnologia': 'cybertech', 'esconder/revelar objetos': 'conceal', 'armas brancas': 'melee-weapon',
    'interrogatorio': 'interrogation', 'criptografia': 'cryptography',
    'tecnologia eletronica/ seguranca': 'electronics-security', 'deducao': 'deduction',
    'cuidados pessoais': 'personal-grooming', 'tecnologia de veiculos terrestres': 'land-vehicle-tech',
    'paramedico': 'paramedic', 'tocar instrumentos': 'play-instrument', 'resistir tortura/ drogas': 'resist',
    'armas de ombro': 'shoulder-arms', 'malandragem': 'streetwise', 'ciencias': 'science',
    'guarda-roupa & estilo': 'wardrobe', 'tacticas': 'tactics', 'pesquisa bibliotecaria': 'library-search',
    'tecnologia de armas': 'weaponstech', 'subornar': 'bribery', 'contabilidade': 'accounting',
    'afinidade com animais': 'animal-handling', 'criminologia': 'criminology', 'burocracia': 'bureaucracy',
    'negocios': 'business', 'dirigir veiculos terrestres': 'drive-land', 'falsificacao': 'forgery',
    'arrombamento': 'pick-lock', 'rastrear': 'tracking', 'leitura labial': 'lip-reading',
    'negociacao': 'trading', 'fotografia/filmagem': 'photography', 'sobrevivencia': 'wilderness-survival',
}
WEAPON_SKILLS = {
    'armas de uma mao': 'handgun', 'armas de ombro': 'shoulder-arms', 'arquearia': 'archery',
    'arma pesada': 'heavy-weapons', 'armas pesadas': 'heavy-weapons',
}
# Palavras partidas ou trocadas na digitação do exemplar.
TYPOS = [
    ('Mtocicleta', 'Motocicleta'), ('Antiperssoal', 'Antipessoal'), ('Misseis', 'Mísseis'),
    ('Muniçao', 'Munição'), ('bAioneta', 'Baioneta'), ('emP', 'EMP'),
    ('Cybeolho', 'Cyberolho'), ('Guangue', 'Gangue'), ('Que Tpos', 'Que Tipos'), ('FAmigável', 'Amigável'),
    ('Sdispositivo', 'Dispositivo'),
]
CYBERWARE_GROUPS = [
    ((112, 0), 'fashionware'), ((113, 0), 'neuralware'), ((113, 1), 'cyberoptics'), ((114, 0), 'cyberoptics'),
    ((114, 1), 'cyberaudio'), ((115, 0), 'internal'), ((115, 1), 'external'), ((116, 0), 'cyberlimbs'),
    ((117, 0), 'cyberlimbs'), ((117, 1), 'borgware'),
]
# Como o texto do pacote inicial chama itens que a tabela lista com outro nome.
CYBER_ALIASES = {
    'gravador de audio': 'audio gravador', 'chemskin': 'pigmentacao artificial', 'tech cabelo': 'techcabelo',
    'conjunto cyberaudio': 'conjunto de cyberaudio', 'sandevistan speedware': 'sandevistan',
    'ferramenta embutida': 'ferramentas embutidas', 'filtro nasal': 'filtros nasais',
    'aglutinador de toxinas': 'aglutinador de toxina', 'coldre embutido': 'coldre oculto',
}
GEAR_ALIASES = {
    'radio communicator': 'radio comunicador', 'guitarra eletrica': 'guitarra eletrica/outro instrumento',
    'corda': 'corda (60m/yd)', 'ferramentas tech': 'techtool',
    'equipamento de camping': 'tenda e equipamentos de camping',
}
PIECES = [
    'Parte inferior', 'Parte superior', 'Jaqueta', 'Calçados', 'Joalheria', 'Óculos espelhados', 'Óculos',
    'Lentes de contato', 'Chapéu',
]
HEADINGS: dict[str, str] = {}


def plain(value: str) -> str:
    value = unicodedata.normalize('NFKD', value).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'\s+', ' ', value).strip()


def slug(value: str) -> str:
    return re.sub(r'[^a-z0-9]+', '-', plain(value)).strip('-')[:80].strip('-') or 'entrada'


def clean(value: str | None) -> str:
    value = (value or '').replace('ﬁ', 'fi').replace('ﬂ', 'fl').replace('\xad', '')
    for wrong, right in TYPOS:
        value = value.replace(wrong, right)
    return re.sub(r'\s+', ' ', value).strip()


def name_of(value: str | None) -> str:
    value = re.sub(r'[ß∑]', ' ', value or '')
    return re.sub(r'\s*/\s*/?\s*', '/', clean(value)).strip(' .')


def money(value: str) -> int:
    """Primeiro preço em eurodólares do texto ("1,000eb (Muito Caro)" -> 1000)."""
    match = re.search(r'(\d[\d,.]*)\s*(?:eb|b\b)', value or '')
    return int(re.sub(r'\D', '', match.group(1))) if match else 0


class Book:
    def __init__(self, source: Path):
        self.document = pymupdf.open(source)
        self._tables: dict[int, list] = {}

    def tables(self, page: int) -> list:
        if page not in self._tables:
            self._tables[page] = [t.extract() for t in self.document[page - 1].find_tables().tables]
        return self._tables[page]

    def text(self, page: int) -> str:
        return self.document[page - 1].get_text()


def entry(kind: str, key: str, name: str, data: dict) -> dict:
    return {'kind': kind, 'key': slug(key), 'name': clean(name)[:200], 'data': data}


# --- Texto ---------------------------------------------------------------------------------------

def page_body(text: str) -> str:
    """Remove o número da página e junta as linhas quebradas do mesmo parágrafo."""
    out: list[str] = []
    for raw in text.split('\n'):
        line = clean(raw)
        if not line or (not out and re.fullmatch(r'\d{1,3}', line)):
            continue
        if out and not re.match(r'[▶•◀]', line) and (line[:1].islower() or out[-1].endswith((',', '-'))):
            hyphen = out[-1].endswith('-') and line[:1].islower()
            out[-1] = out[-1][:-1] + line if hyphen else f'{out[-1]} {line}'
        else:
            out.append(line)
    return '\n'.join(out)


def sections(book: Book) -> list[dict]:
    toc = book.document.get_toc()
    ads = next((i for i, item in enumerate(toc) if item[1].startswith('Advertisements')), len(toc))
    chapters = [(page, clean(title)) for level, title, page in toc if level == 1 and 'Barras' not in title and 'Adver' not in title]
    titles: dict[int, str] = {}
    for _, title, page in toc[:ads]:
        if title.strip() not in ('Sidebars', 'Sidebar', 'Barras Laterais'):
            titles.setdefault(page, clean(title))
    entries = []
    for index in range(len(book.document)):
        body = page_body(book.text(index + 1))
        if len(body) < 40:
            continue
        chapter = [title for page, title in chapters if page <= index + 1][-1]
        # O capítulo de condução do jogo (encontros, aventuras, inimigos) fica só com o mestre.
        kind = 'cp_gm' if chapter == 'Running Cyberpunk' else 'section'
        name = titles.get(index + 1, f'{chapter} (página {index})')
        entries.append(entry(kind, f'pagina-{index + 1:03d}', name, {
            'chapter': chapter, 'order': index, 'page': index, 'body': body,
        }))
    return entries


# --- Equipamento ---------------------------------------------------------------------------------

def gear(kind: str, name: str, cost: int, text: str, page: int, **extra) -> dict:
    return entry('cp_gear', f'{kind}-{name}', name,
                 {'type': kind, 'cost': cost, 'text': clean(text), 'page': page - PAGE_SHIFT, **extra})


RANGED_RE = re.compile(
    r'(?P<skill>Armas de uma Mão|Armas de Ombro|Arquearia|Armas? Pesadas?)\n(?P<damage>\d+d6)\n(?P<mag>\d+|N/A)\n'
    r'\((?P<ammo>[^)]+)\)\n(?P<rof>\d)\n(?P<hands>\d)\n(?P<conceal>SIM|NÃO)\n(?P<cost>[\d,.]+eb)\n\([^)]*\)\n'
    r'[^\n:]*(?:Especiais|Features): (?P<features>[^\n]*)\n?')
RANGES = [('smg', 'smg'), ('espingarda', 'shotgun'), ('rifle de assalto', 'assault'), ('rifle sniper', 'sniper'),
          ('arco', 'bow'), ('granadas', 'grenade'), ('misseis', 'rocket'), ('pistola', 'pistol')]


def ranged_weapons(book: Book, magazines: dict[str, list[int]]) -> list[dict]:
    text = re.sub(r' *\n *', '\n', book.text(172).replace('ﬁ', 'fi'))
    text = text[text.index('Ocultado?\nCusto\n') + len('Ocultado?\nCusto\n'):]
    out, start = [], 0
    for match in RANGED_RE.finditer(text):
        name = clean(text[start:match.start()])
        start = match.end()
        key = plain(name)
        auto = re.search(r'Automático \((\d)\)', match['features'])
        features = '' if match['features'] == 'None' else match['features']
        out.append(gear('weapon', name, money(match['cost']), features, 172, weapon={
            'mode': 'ranged', 'skill': WEAPON_SKILLS[plain(match['skill'])], 'damage': match['damage'],
            'magazine': 0 if match['mag'] == 'N/A' else int(match['mag']),
            'magazines': next((v for k, v in magazines.items() if k == key or ('lanc' in k and k.split()[-1] in key)), []),
            'ammo': clean(match['ammo']), 'rof': int(match['rof']), 'hands': int(match['hands']),
            'conceal': match['conceal'] == 'SIM', 'autofire': int(auto.group(1)) if auto else 0,
            'suppressive': 'Supressivo' in match['features'],
            'range': next((value for word, value in RANGES if word in key), ''),
        }))
    return out


def weapons(book: Book) -> list[dict]:
    magazines = {plain(clean(r[0])): [int(x) for x in r[1:4]] for r in book.tables(345)[0][1:]}
    out = []
    for row in book.tables(93)[0][1:]:
        out.append(gear('weapon', name_of(row[0]), money(row[6]), row[1], 93, weapon={
            'mode': 'melee', 'skill': 'melee-weapon', 'damage': clean(row[3]), 'magazine': 0, 'magazines': [],
            'ammo': '', 'rof': int(row[4]), 'hands': 1, 'conceal': clean(row[5]) == 'SIM', 'autofire': 0,
            'suppressive': False, 'range': '',
        }))
    out += ranged_weapons(book, magazines)
    by_name = {plain(item['name']): item['data']['weapon'] for item in out}
    launcher = next(v for k, v in by_name.items() if 'granadas' in k)
    # A descrição das exóticas começa dizendo em que tipo de arma comum elas se baseiam.
    bases = [
        ('pistola muito pesada', by_name['pistola muito pesada']), ('very heavy pistol', by_name['pistola muito pesada']),
        ('pistola pesada', by_name['pistola pesada']), ('espingarda', by_name['espingarda']),
        ('rifle de assalto', by_name['rifle de assalto']), ('rifle assalto', by_name['rifle de assalto']), ('lanca granadas', launcher),
        ('arma branca de duas maos muito pesada', by_name['arma branca muito pesada']),
        ('arma branca media', by_name['arma branca media']),
    ]
    for row in book.tables(96)[0][1:]:
        text = clean(row[1])
        start = re.sub(r'^(uma|um|an?) ', '', plain(text))
        base = next((weapon for prefix, weapon in bases if start.startswith(prefix)), None)
        weapon = {**base, 'magazines': []} if base else None
        if weapon:
            rate = re.search(r'(\d) (?:ROF|CDT)', text)
            weapon['rof'] = int(rate.group(1)) if rate else weapon['rof']
            weapon['hands'] = 2 if 'duas maos' in start else weapon['hands']
        out.append(gear('weapon', name_of(row[0]), money(row[2]), text, 96, exotic=True,
                        **({'weapon': weapon} if weapon else {})))
    return out


def blocks(book: Book, pages) -> dict[str, str]:
    """Blocos "▶Título / texto" das páginas, pelo título sem acento."""
    text = '\n'.join(re.sub(r'^\s*\d+\s*\n', '', book.text(page)) for page in pages)
    out = {}
    for block in text.split('▶')[1:]:
        title, _, body = block.partition('\n')
        title = clean(title.replace('◀', ''))
        HEADINGS[plain(title)] = title[:1].upper() + title[1:]
        out[plain(title)] = clean(body)[:4000]
    return out


def simple_gear(book: Book) -> list[dict]:
    out = []
    for row in book.tables(98)[0][1:]:
        sp, penalty, shield = re.match(r'\d+', clean(row[2])), re.match(r'-(\d)', clean(row[3])), 'Escudo' in row[0]
        out.append(gear('armor', name_of(row[0]), money(row[4]), row[1], 98, armor={
            'sp': 0 if shield else int(sp.group()), 'penalty': int(penalty.group(1)) if penalty else 0,
            'hp': int(sp.group()) if shield else 0,
        }))
    for page in (101, 102):
        for row in book.tables(page)[0][1:]:
            out.append(gear('gear', name_of(row[0]), money(row[2]), row[1], page))
    for row in book.tables(103)[0][1:]:
        lines = (row[0] or '').split('\n')
        style = clean(' '.join(lines[:2]) if lines[0].strip().endswith(' de') else lines[0])
        for piece, value in zip(PIECES, row[1:]):
            out.append(gear('fashion', f'{piece} ({style})', money(value), clean((row[0] or '').replace('\n', ', ')), 103, style=style))
    ammo_text = blocks(book, (346, 347, 348))
    for row in book.tables(346)[0][1:]:
        name = name_of(row[0])
        out.append(gear('ammo', name, money(row[1]), ammo_text.get(plain(name), ''), 346))
    for name, text in blocks(book, (344, 345)).items():
        if not text.startswith('Custo:'):
            continue
        slots = re.search(r'Requer (\d) slots', text)
        out.append(gear('attachment', HEADINGS[name], money(text), text, 344, slots=int(slots.group(1)) if slots else 1))
    for row in book.tables(209)[0][1:] + book.tables(209)[1][1:]:
        name = name_of(row[0])
        if not plain(name).startswith('cyberdeck para'):
            out.append(gear('hardware', name, money(row[2]), row[1], 209))
    for row in book.tables(377)[0][1:]:
        out.append(gear('service', name_of(row[0]), money(row[1]), row[1], 377))
    for row in book.tables(378)[0][1:]:
        out.append(gear('lifestyle', name_of(row[0]), money(row[2]), row[1], 378))
    for row in book.tables(379)[0][1:]:
        out.append(gear('housing', name_of(row[0]), money(row[1]), f'Aluguel: {clean(row[1])}. Compra: {clean(row[2])}.', 379))
    for page in (191, 192):
        for table in (t for t in book.tables(page) if len(t[0]) == 7):
            for row in table[1:]:
                details = f'{clean(row[1])} Assentos: {clean(row[3])}. Combate: {clean(row[4])}. Narrativa: {clean(row[5])}. Custo: {clean(row[6])}.'
                out.append(gear('vehicle', name_of(row[0]), money(row[6]), details, page, sdp=int(re.match(r'\d+', row[2]).group())))
    return out


# --- Cyberware, programas e lesões ---------------------------------------------------------------

def fitting(text: str) -> dict:
    """Onde a peça se encaixa: slots que oferece e ocupa, peça exigida e par."""
    flat = plain(text)
    gives = re.search(r'(?:tem|possui)\D{0,24}(\d) ?(?:op|slot)', flat)
    uses = re.search(r'(?:ocupa|leva) ?(\d) ?op', flat)
    needs = ' '.join(re.findall(r'requer [^.]*', flat))
    base = next((key for pattern, key in (
        (r'cyberbraco ou cyberperna', 'limb'), (r'cyberbraco', 'cyberbraco'), (r'cyberperna', 'cyberperna'),
        (r'cyberolho|cybereye', 'cyberolho'), (r'cyberaudio', 'conjunto-de-cyberaudio'),
        (r'soquete para chipware', 'soquete-para-chipware'), (r'link neural', 'link-neural'),
    ) if re.search(pattern, needs)), '')
    return {
        'gives': int(gives.group(1)) if gives else 0, 'uses': 0 if 'nao ocupa' in flat and not gives else int(uses.group(1)) if uses else 1,
        'base': base, 'paired': 'emparelhado' in needs, 'flesh': bool(re.search(r'(?:braco|perna) de carne', flat)),
    }


def cyberware(book: Book, catalog: list[dict]) -> list[dict]:
    melee = {plain(e['name']): e['data']['weapon'] for e in catalog if e['data'].get('weapon', {}).get('mode') == 'melee'}
    out = []
    for (page, index), group in CYBERWARE_GROUPS:
        for row in book.tables(page)[index][1:]:
            name = name_of(row[0])
            loss = re.match(r'\d+', clean(row[4]))
            dice = re.search(r'\((\d+d\d+(?:/2)?)', clean(row[4]))
            install = plain(row[1] or '')
            blade = re.search(r'(?<!qualquer )arma branca (?:muito pesada|pesada|media|leve)', plain(row[2]))
            weapon = {**melee[blade.group()], 'conceal': True} if blade else None
            costs = [int(re.sub(r'\D', '', c)) for c in re.findall(r'(\d[\d,.]*)\s*eb', clean(row[3]))] or [0]
            # Nas tabelas de óptica e áudio, a peça sem "Requer" também vai no olho ou no conjunto.
            fit = fitting(clean(row[2]))
            if group in ('cyberoptics', 'cyberaudio') and not fit['base'] and not fit['gives']:
                fit['base'] = 'cyberolho' if group == 'cyberoptics' else 'conjunto-de-cyberaudio'
            out.append(entry('cp_cyberware', name, name, {
                'group': group, 'install': {'clinic': 'clinica'}.get(install, install if install in ('loja', 'clinica', 'hospital') else ''),
                'cost': costs[0], 'costMax': max(costs), 'humanity': int(loss.group()) if loss else 0,
                'dice': dice.group(1) if dice else '', 'text': clean(row[2]), 'page': page - PAGE_SHIFT,
                **fit, **({'weapon': weapon} if weapon else {}),
            }))
    return out


PROGRAM_RE = re.compile(
    r'(?P<name>(?:[^\n]{1,16}\n){1,2}?)(?P<cls>Booster|Defensor|Anti\w+\n(?:Ataque|Black ICE))\n(?P<nums>(?:\d+\n){3,5})'
    r'(?P<effect>.+?)\n(?P<cost>[\d,.]+)eb\n\([^)]*\)\nÍcone: ?(?P<icon>[^\n]*)', re.S)


def programs(book: Book) -> list[dict]:
    out = []
    for page in (204, 205, 207, 208):
        text = '\n'.join(clean(line) for line in book.text(page).split('\n') if clean(line))
        for match in PROGRAM_RE.finditer(text):
            # A linha anterior ao nome pode ser o cabeçalho "Custo" ou o fim de uma frase.
            before = text[:match.start()].rstrip('\n').split('\n')[-1]
            lines = [line for line in match['name'].strip().split('\n') if line != 'Custo' and not line.endswith('.')]
            if len(lines) == 1 and 'Custo' not in match['name'] and len(before) <= 16 and re.fullmatch(r'[A-Z][\w ]+', before) and before != 'Custo':
                lines.insert(0, before)
            name, cls = ' '.join(lines), clean(match['cls'])
            numbers = [int(n) for n in match['nums'].split()]
            ice = 'ICE' in cls
            per, spd, atk, dfn, rez = numbers if ice else [0, 0, *numbers]
            out.append(entry('cp_program', name, name, {
                'class': cls, 'ice': ice, 'slots': 2 if ice else 1, 'per': per, 'spd': spd, 'atk': atk, 'def': dfn,
                'rez': rez, 'cost': money(match['cost'] + 'eb'), 'text': clean(match['effect']),
                'icon': clean(match['icon']), 'page': page - PAGE_SHIFT,
            }))
    return out


def injuries(book: Book) -> list[dict]:
    return [
        entry('cp_injury', f'{location}-{row[0]}', name_of(row[1]), {
            'location': location, 'roll': int(row[0]), 'text': clean(row[2]), 'quickFix': clean(row[3]),
            'treatment': clean(row[4]), 'page': page - PAGE_SHIFT,
        })
        for page, location in ((188, 'body'), (189, 'head')) for row in book.tables(page)[0][1:]
    ]


# --- Lifepath ------------------------------------------------------------------------------------

def lifepath(book: Book) -> list[dict]:
    """Tabelas "Roll | ...": números numa coluna à esquerda e as células na fonte condensada."""
    out, order = [], 0
    for scope, pages in LIFEPATH_PAGES.items():
        for page in pages:
            lines = []
            for block in book.document[page - 1].get_text('dict')['blocks']:
                for line in block.get('lines', []):
                    text = clean(''.join(span['text'] for span in line['spans']))
                    if text:
                        x0, y0, x1, y1 = line['bbox']
                        lines.append((x0, (y0 + y1) / 2, x1, text, line['spans'][0]['font']))
            rolls = sorted((line for line in lines if line[3] == 'Roll'), key=lambda line: (line[1], line[0]))
            for roll in rolls:
                below = [line[1] for line in rolls if line[1] > roll[1] + 40 and abs(line[0] - roll[0]) < 60]
                beside = [line[0] for line in rolls if line[0] > roll[0] + 40 and abs(line[1] - roll[1]) < 60]
                bottom, right = min(below, default=10_000), min(beside, default=10_000) - 8
                numbers = []
                for line in sorted(lines, key=lambda line: line[1]):
                    match = re.fullmatch(r'(\d+)(?:\s*[-–]\s*(\d+))?', line[3])
                    if not match or not roll[1] < line[1] < bottom or abs((line[0] + line[2]) / 2 - (roll[0] + roll[2]) / 2) > 14:
                        continue
                    low, high = int(match.group(1)), int(match.group(2) or match.group(1))
                    if low == (numbers[-1][2] + 1 if numbers else 1):
                        numbers.append((line[1], low, high))
                if not numbers or numbers[-1][2] not in (6, 10):
                    print(f'  aviso: lifepath p{page}: tabela sem 1d6/1d10', file=sys.stderr)
                    continue
                heading = [line for line in lines if roll[2] < line[0] < right and abs(line[1] - roll[1]) < 13 and 'Bold' in line[4] and 'Obli' not in line[4]]
                columns: list[list] = []
                for line in sorted(heading, key=lambda line: (line[0] + line[2]) / 2):
                    center = (line[0] + line[2]) / 2
                    if columns and center - columns[-1][0] < 30:
                        columns[-1][1].append(line)
                    else:
                        columns.append([center, [line]])
                labels = [clean(' '.join(line[3] for line in sorted(group, key=lambda line: line[1]))) for _, group in columns]
                step = (numbers[-1][0] - numbers[0][0]) / (len(numbers) - 1)
                cells = [[[] for _ in columns] for _ in numbers]
                for line in sorted(lines, key=lambda line: (line[1], line[0])):
                    if 'Cond' not in line[4] or not roll[2] - 8 < line[0] < right or line[3].startswith(('—', 'POR ')):
                        continue
                    row = min(range(len(numbers)), key=lambda i: abs(numbers[i][0] - line[1]))
                    if abs(numbers[row][0] - line[1]) <= max(step * 0.75, 12):
                        center = (line[0] + line[2]) / 2
                        column = min(range(len(columns)), key=lambda i: abs(columns[i][0] - center))
                        cells[row][column].append(line[3])
                middle = sum(column[0] for column in columns) / max(len(columns), 1)
                titles = [line for line in lines if '▶' in line[3] and line[1] < roll[1]]
                title = min(titles, key=lambda line: roll[1] - line[1] + abs((line[0] + line[2]) / 2 - middle))[3] if titles else ''
                title = re.sub(r'[▶◀]', '', title).strip()
                title = re.sub(r'\b([A-Z]) (?=(?:stá|trás|peracional|ipo|olo|rupo)\b)', r'\1', title)
                title = title or (labels[0] if labels else '')
                note = ' '.join(line[3] for line in lines if roll[1] - 45 < line[1] < roll[1] - 5 and 'Obli' in line[4] or 'coluna' in line[3] and abs(line[1] - roll[1]) < 45)
                # "Escolha um para cada coluna": cada coluna é uma rolagem própria.
                groups = [[i] for i in range(len(columns))] if 'coluna' in note else [list(range(len(columns)))]
                for group in groups:
                    options = [{'min': low, 'max': high, 'text': ' · '.join(clean(' '.join(cells[i][c])) for c in group if cells[i][c])[:700]}
                               for i, (_, low, high) in enumerate(numbers)]
                    if any(not option['text'] for option in options):
                        print(f'  aviso: lifepath p{page} "{title}" com opção vazia', file=sys.stderr)
                    used = any(item['name'] == title and item['data']['page'] == page - PAGE_SHIFT for item in out)
                    name = f'{title}: {labels[group[0]]}' if len(groups) > 1 or used else title
                    order += 1
                    out.append(entry('cp_lifepath', f'{scope}-{page}-{title}-{labels[group[0]] if labels else ""}', name, {
                        'scope': scope, 'order': order, 'die': numbers[-1][2], 'page': page - PAGE_SHIFT,
                        'columns': [labels[c] for c in group], 'options': options,
                    }))
    return out


# --- Papéis --------------------------------------------------------------------------------------

def skill_templates(book: Book, page: int, roles: list[str]) -> dict[str, list[dict]]:
    """Cinco colunas "Habilidade | Lvl": cada nível fica ao lado do texto que o descreve."""
    words = book.document[page - 1].get_text('words')
    labels = [w for w in words if w[4] == 'Habilidade']
    top = next(w[1] for w in sorted(labels, key=lambda w: w[1]) if sum(abs(o[1] - w[1]) < 4 for o in labels) == 5)
    starts = sorted(w[0] for w in labels if abs(w[1] - top) < 4)
    levels = sorted((w for w in words if w[4] == 'Lvl' and abs(w[1] - top) < 6), key=lambda w: w[0])
    result = {}
    for role, start, level in zip(roles, starts, levels):
        center = (level[0] + level[2]) / 2
        numbers = sorted(((w[1] + w[3]) / 2, int(w[4])) for w in words
                         if w[4].isdigit() and w[1] > top + 4 and abs((w[0] + w[2]) / 2 - center) < 9)[:20]
        texts: dict[int, list[str]] = {i: [] for i in range(len(numbers))}
        for w in sorted(words, key=lambda w: (round(w[1]), w[0])):
            middle = (w[1] + w[3]) / 2
            if w[1] > top + 4 and start - 12 <= w[0] < level[0] - 2 and middle <= numbers[-1][0] + 12:
                texts[min(texts, key=lambda i: abs(numbers[i][0] - middle))].append(w[4])
        skills = []
        for i, (_, value) in enumerate(numbers):
            label = clean(' '.join(texts[i]))
            base = re.sub(r'\s*\((?:x2|escolha 1|linguagem de rua|sua casa)\)', '', plain(label)).strip()
            if base not in SKILLS:
                raise SystemExit(f'Perícia não reconhecida em {role}: "{label}"')
            special = {'language': 'Linguagem de Rua', 'local-expert': 'Sua Casa'}.get(SKILLS[base], '')
            skills.append({'skill': SKILLS[base], 'level': value, 'specialty': special})
        result[role] = skills
    return result


def choices(text: str, catalog: dict[str, dict]) -> list[list[dict]]:
    """Lê "Item x3, Item ou Item" com as quebras de linha soltas, pelo nome dos itens do catálogo."""
    flat = re.sub(r'\(sp ?\d+\)|\(7 slots\)', '', plain(text))
    names = sorted(catalog, key=len, reverse=True)
    out: list[list[dict]] = []
    joined, style = False, ''
    while True:
        flat = flat.lstrip(' ,/:.')
        if not flat:
            return out
        if flat.startswith('ou '):
            joined, flat = True, flat[3:]
            continue
        found = next((n for n in names if flat.startswith(n) and not flat[len(n):len(n) + 1].isalpha()), None)
        if not found:
            raise SystemExit(f'Item do pacote inicial não reconhecido: "{flat[:60]}"')
        flat = flat[len(found):].lstrip(' ,/:')
        item = catalog[found]
        if 'style' in item:
            style = item['style']
            if 'piece' not in item:
                continue
        if 'piece' in item:
            name = f"{item['piece']} ({style})"
            item = {'name': name, 'kind': 'cp_gear', 'key': slug(f'fashion-{name}')}
        amount = re.match(r'x ?(\d+)', flat)
        flat = flat[amount.end():] if amount else flat
        option = {**item, 'quantity': int(amount.group(1)) if amount else 1}
        if joined:
            out[-1].append(option)
        else:
            out.append([option])
        joined = False


def package_catalogs(entries: list[dict]) -> tuple[dict, dict, dict]:
    def index(kind: str) -> dict:
        return {plain(e['name']): {'name': e['name'], 'kind': kind, 'key': e['key']} for e in entries if e['kind'] == kind}

    gears, cyber, program = index('cp_gear'), index('cp_cyberware'), index('cp_program')

    def ammo(name: str, target: str) -> dict:
        return {**gears[target], 'name': name}

    arms = dict(gears)
    for caliber in ('pistola muito pesada', 'pistola pesada', 'espingarda', 'rifle', 'balote'):
        basic = ammo(f'Munição básica ({caliber})', 'municao basica')
        arms[f'municao basica de {caliber}'] = arms[f'municao de {caliber} basica'] = basic
        arms[f'municao de {caliber} incendiaria'] = ammo(f'Munição incendiária ({caliber})', 'municao incendiaria')
    for spelling in ('grenada', 'granada'):
        arms[f'{spelling} flashbang'] = ammo('Granada flashbang', 'municao flashbang')
        arms[f'{spelling} gas lacrimogenio'] = ammo('Granada de gás lacrimogêneo', 'municao de gas lacrimogeneo')
        arms[f'{spelling} de fumaca'] = ammo('Granada de fumaça', 'municao de fumaca')
    arms['armadura corporal blindagem leve'] = {**gears['blindagem leve'], 'slot': 'body'}
    arms['armadura de cabeca blindagem leve'] = {**gears['blindagem leve'], 'slot': 'head'}

    items = {**gears, **{f'programa: {name}': item for name, item in program.items()}, **program}
    styles = {e['data']['style'] for e in entries if e['data'].get('style')}
    items.update({plain(style): {'style': style} for style in styles})
    items['elegante basico'] = items['elegante']
    items['jaqueta elegante basica'] = {**items['elegante'], 'piece': 'Jaqueta'}
    items['couro nomade'] = items['couro']
    items.update({plain(piece): {'piece': piece} for piece in PIECES})
    items.update({'lentes de contacto': {'piece': 'Lentes de contato'}, 'paleto': {'piece': 'Jaqueta'}})
    for catalog, aliases in ((items, GEAR_ALIASES), (cyber, CYBER_ALIASES)):
        catalog.update({alias: catalog[target] for alias, target in aliases.items() if target in catalog})
    return arms, items, cyber


def roles(book: Book, entries: list[dict]) -> list[dict]:
    late = ['media', 'lawman', 'exec', 'fixer', 'nomad']
    templates = {**skill_templates(book, 87, ROLES[:5]), **skill_templates(book, 88, late)}
    arms, items, cyber = package_catalogs(entries)
    losses = {e['key']: e['data']['humanity'] for e in entries if e['kind'] == 'cp_cyberware'}
    columns = {}
    for field, page in (('weapons', 99), ('gear', 104), ('cyberware', 118)):
        for group, table in zip((ROLES[:5], late), book.tables(page)):
            for index, role in enumerate(group):
                columns[role, field] = [row[index] or '' for row in table]
    out = []
    for order, role in enumerate(ROLES):
        page, index = STAT_TABLES[role]
        table = book.tables(page)[index]
        if [clean(c) for c in table[0][1:]] != STATS:
            raise SystemExit(f'{role}: colunas de STATs fora do esperado')
        chrome = choices(columns[role, 'cyberware'][1], cyber)
        loss = int(re.match(r'\d+', columns[role, 'cyberware'][2]).group())
        # Conferência: a perda impressa é a soma das peças da primeira opção de cada "ou".
        total = sum(losses[group[0]['key']] * group[0]['quantity'] for group in chrome)
        if total != loss:
            print(f'  aviso: {role} soma {total} de Humanidade; o livro diz {loss}', file=sys.stderr)
        first, last = ABILITY_PAGES[role]
        out.append(entry('cp_role', role, columns[role, 'gear'][0].split('\n')[0], {
            'order': order, 'page': page - PAGE_SHIFT, 'stats': [[int(c) for c in row[1:]] for row in table[1:11]],
            'skills': templates[role], 'weapons': choices(columns[role, 'weapons'][1], arms),
            'gear': choices(columns[role, 'gear'][1], items), 'cyberware': chrome, 'humanityLoss': loss,
            'ability': '\n\n'.join(page_body(book.text(p)) for p in range(first, last + 1))[:30000],
        }))
    return out


# --- Tabelas de regra ----------------------------------------------------------------------------

def rule_tables(book: Book) -> list[dict]:
    single, auto = book.tables(174)[:2]

    def table(key: str, name: str, rows: list, keys: list[str]) -> dict:
        return entry('cp_table', key, name, {
            'page': 173, 'columns': [int(re.search(r'a (\d+)', clean(c)).group(1)) for c in rows[0][1:]],
            'rows': [{'key': k, 'label': name_of(r[0]), 'values': [int(c) if clean(c).isdigit() else None for c in r[1:]]}
                     for k, r in zip(keys, rows[1:])],
        })

    return [
        table('range-dv', 'Alcance: tiro único', single, ['pistol', 'smg', 'shotgun', 'assault', 'sniper', 'bow', 'grenade', 'rocket']),
        table('autofire-dv', 'Alcance: disparo automático', auto, ['smg', 'assault']),
    ]


def main() -> None:
    source, destination = map(Path, sys.argv[1:3])
    book = Book(source)
    entries = weapons(book) + simple_gear(book)
    entries += cyberware(book, entries) + programs(book) + injuries(book)
    entries += roles(book, entries) + lifepath(book) + rule_tables(book) + sections(book)
    seen, unique = set(), []
    for item in entries:
        identity = (item['kind'], item['key'])
        if identity in seen:
            print(f'  aviso: repetido {identity}', file=sys.stderr)
            continue
        seen.add(identity)
        unique.append(item)
    pack = {
        'format': 'codexveil.cyberpunk-red.book', 'version': 1,
        'book': {'id': 'cyberpunk-red', 'name': 'Cyberpunk RED', 'category': 'core',
                 'edition': 'Livro básico', 'origin': 'Exemplar do usuário (PDF)'},
        'entries': unique,
    }
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(json.dumps(pack, ensure_ascii=False), encoding='utf-8')
    counts: dict[str, int] = {}
    for item in unique:
        counts[item['kind']] = counts.get(item['kind'], 0) + 1
    print(f'{len(book.document)} páginas; {counts}; {destination}')


if __name__ == '__main__':
    main()
