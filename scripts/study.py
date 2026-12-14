"""Generate the study catalogue from reviewed questions and the source PDFs."""
import csv
import hashlib
import json
import os
from pathlib import Path
import re
import unicodedata

DIR = Path(__file__).resolve().parents[1] / "study"
SOURCES = json.loads((DIR / 'sources.json').read_text(encoding="utf-8"))


def fetch_document(key, download):
    src = SOURCES[key]
    folder = os.environ.get("AULA_PDF_DIR")
    data = (Path(folder) / src["path"]).read_bytes() if folder else download(src["url"])
    if hashlib.sha256(data).hexdigest() != src["sha256"]:
        raise ValueError(f"{key}: PDF distinto al revisado. Comprueba edición y anclas antes de actualizar la huella.")
    return data


def rows(name):
    with (DIR / name).open(encoding="utf-8") as f:
        yield from csv.reader((s for s in f if s.strip() and not s.startswith('#')), delimiter='|')


def clean(value):
    return ''.join(c for c in unicodedata.normalize("NFD", value.lower()) if c.isalnum())


def bind(q, key, page, anchor, label, docs):
    n = int(page)
    if not (1 <= n <= len(docs[key]['pages'])):
        raise ValueError(q['id'] + ': página fuera del documento')
    text = ' '.join(docs[key]['pages'][n-1].split())
    # Match the checked phrase despite line wraps and broken words in PDF text.
    offsets = [i for i, char in enumerate(text) for _ in clean(char)]
    start = clean(text).find(clean(anchor))
    if start < 0 or not clean(anchor):
        raise ValueError(f"{q['id']}: falta {anchor} en {key}, p. {n}")
    lo, hi = offsets[start], offsets[start + len(clean(anchor))-1] + 1
    left = max(0, text.rfind(" ", 0, max(0, lo - 155)) + 1)
    right = text.find(" ", hi + 200)
    excerpt = ('…' if left else '') + text[left:right if right >= 0 else None] + ('…' if right >= 0 else '')
    q.update(sources=[key] + [s for s in q['sources'] if s != key],
             pages=f"p. {n} · {label}", evidence=dict(page=n, quote=excerpt, match=text[lo:hi],
             verified=True, rule=label, note=''))


def update_bank(data, docs):
    data['date'] = '2026-12-14'
    for k, s in SOURCES.items():
        data['sources'][k] = dict(title=s['title'], url=s['url'], kind='official')
        if len(docs[k]['pages']) != s['pages']:
            raise ValueError('Número de páginas distinto en ' + k)
    by_id = {q['id']: q for q in data['questions']}
    edits = {
        'A2-158': 'Un mapa une estaciones que registran 1016 hPa reducidos al nivel del mar. ¿Qué representan esas isobaras?',
        'A2-164': 'Un sondeo registra 8 °C a nivel del suelo y 12 °C a 100 m. ¿Cómo interpretas el perfil en esa capa?',
        'A2-167': 'Un informe indica un punto de rocío de 7 °C. ¿Qué representa ese valor al enfriar el aire sin cambiar su contenido de vapor?',
        'RADIO-6-014': 'En castellano, ¿qué expresión acompaña al indicativo del UAS en el primer contacto con ATS?',
        'STS-1-017': 'En condiciones normales, ¿cómo se realizan el lanzamiento y la recuperación en STS-02?',
        'STS-5-002': '¿Qué velocidad máxima sobre el suelo admite el modo de baja velocidad de diseño de un C5 no cautivo?',
        'STS-8-018': 'En STS-02, ¿qué finalidad tiene mantener a la vista el despegue y la recuperación en condiciones normales?',
    }
    for key, question in edits.items():
        by_id[key]['q'] = question
    for key in ('STS-1-017','STS-8-018'):
        by_id[key]['exp'] = 'El piloto mantiene la aeronave a la vista en ambas fases. La excepción afecta a la recuperación tras una terminación de vuelo de emergencia.'
    by_id['STS-5-002']['exp'] = 'El modo de diseño del C5 no cautivo limita la velocidad a 5 m/s o menos. La operación STS-01 no cautiva exige menos de 5 m/s (UAS.STS-01.020, p. 531).'
    for qid, *parts in rows('anchors.psv'):
        bind(by_id[qid], *parts, docs)
    for code, topics, key, page, anchor, concept, question, ans, w1, w2, w3, exp in rows('cases.psv'):
        q = dict(id='CASO-'+code, topics=topics.split(','), concept=concept, q=question,
                 ans=ans, wrongs=[w1,w2,w3], exp=exp, sources=[key], origin='own', family='case')
        bind(q, key, page, anchor, concept, docs)
        data['questions'].append(q)
    topics = {t['id'] for t in data['topics']}
    ids, stems = set(), set()
    for q in data['questions']:
        answers = [q['ans'], *q['wrongs']]
        stem = ' '.join(q['q'].lower().split())
        if not stem or stem in stems or q['id'] in ids or not q['topics'] or not set(q['topics']) <= topics:
            raise ValueError('Pregunta duplicada o mal clasificada: '+q['id'])
        if len(answers) != 4 or len({a.strip().lower() for a in answers if a.strip()}) != 4:
            raise ValueError('Opciones incompletas o repetidas: '+q['id'])
        if not q['exp'] or not q['sources'] or not set(q['sources']) <= set(data['sources']):
            raise ValueError('Fuente o explicación incorrecta: '+q['id'])
        ids.add(q['id'])
        stems.add(stem)


def js(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')


def inject(html, docs):
    start = html.index('const DATA=') + len('const DATA=')
    end = html.index(';\n', start)
    data = json.loads(html[start:end])
    update_bank(data, docs)
    html = html[:start] + js(data) + html[end:]
    replacements = [
        ('theory:renderTheory,bank:', 'theory:()=>{renderTheory();libraryResults();},bank:'),
        ("setTimeout(()=>$('#docText')?.scrollIntoView({block:'start'}),0)", "setTimeout(()=>($('.study-focus')||$('#docText'))?.scrollIntoView({block:'center'}),0)"),
        ("function go(next){view=next;", "function go(next){if(next!=='reader'){readingTerm='';evidenceReturn='';}view=next;"),

        ('function findEvidence(q,key){', 'function findEvidence(q,key){if(q.evidence)return q.evidence;'),
        ('function renderTheory(){', (DIR/'library.js').read_text(encoding='utf-8')+'\n function renderTheory(){'),
        ('<h2>Material oficial completo</h2>', '<h2>Documentos de la ruta</h2>'),
        ('Fuente: AESA; copias consultadas el 7 de septiembre de 2026.', 'Documentos para estudiar. Comprueba siempre los cambios en la fuente antes de volar.'),
        ("return course==='radio'?Object.keys(MANUALS).filter(k=>k.startsWith('rtf')):[course==='a1'?'a1':course==='a2'?'a2':'sts'];",
         "return {a1:['a1','boe','ear','renew'],a2:['a2','practica','ear','boe','renew'],sts:['sts','practicasts','ear','boe','renew'],radio:['rtf1','rtf2','rtf3','rtf4','rtf5','rtf6','rtf7','amc','boe']}[course];"),
        ('<section class="card"><div class="split"><h2>Documentos de la ruta', '${libraryPanel()}<section class="card"><div class="split"><h2>Documentos de la ruta'),
        ('if(mode===\'wrong\')', "if(mode==='cases')qs=qs.filter(q=>q.family==='case');if(mode==='wrong')"),
        ("'exam','adaptive','wrong','new','due','star'", "'exam','adaptive','wrong','new','due','star','cases'"),
        ("exam:'Simulacro',adaptive:", "exam:'Simulacro',cases:'Casos con fuente',adaptive:"),
        ("['adaptive','Adaptativo']", "['adaptive','Adaptativo'],['cases','Casos con fuente']"),
        ("['own','Preguntas propias']", "['cases','Casos con fuente'],['own','Preguntas propias']"),
        ("(!bankOrigin||q.origin===bankOrigin)", "(!bankOrigin||(bankOrigin==='cases'?q.family==='case':q.origin===bankOrigin))"),
        ("function originLabel(q){", "function originLabel(q){if(q.family==='case')return 'Caso con fuente';"),
        ("Original en AESA ↗", "Fuente original ↗"),
        ("MATERIAL OFICIAL · AESA", "DOCUMENTO DE ESTUDIO"),
        ("PDF originales incluidos con atribución a AESA. Consulta: 7 de septiembre de 2026.", "Documentos de AESA, EASA y BOE. Revisión de fuentes del 14 de diciembre de 2026."),
        ("A1/A3 es el temario completo Ed.12 y contiene secciones con numeraciones de edición propias.", "A1/A3 figura como Ed.12 en el portal. El archivo descargado indica Ed.09 (julio de 2024). Las Easy Access Rules de EASA son una compilación de consulta en inglés. Prevalecen las disposiciones publicadas oficialmente."),
        ("<blockquote class=\"evidence-quote\">${esc(hit.quote)", "<blockquote class=\"evidence-quote\">${highlightQuote(hit)"),
        ("<article id=\"docText\" class=\"manual-page\">", "${documentMatch(pageText)}<article id=\"docText\" class=\"manual-page\">"),
        ("if(a==='evidencePage'){", "if(a==='evidencePage'){readingTerm=Q.get(b.dataset.question)?.evidence?.match||'';"),
        ('data-act="evidencePage" data-id=', 'data-act="evidencePage" data-question="${esc(q.id)}" data-id='),
        ("if(a==='readDoc'){", "if(a==='readDoc'){readingTerm='';evidenceReturn='';"),
        ("evidenceReturn&&state.active&&!state.active.ended?evidenceReturn:'theory'", "evidenceReturn||'theory'"),
        ("fromQuestion=evidenceReturn&&state.active&&!state.active.ended", "fromQuestion=evidenceReturn==='quiz'&&state.active&&!state.active.ended"),
        ("'← Volver al temario'", "(evidenceReturn&&evidenceReturn!=='theory'?'← Volver':'← Volver al temario')"),
        ("topic:t.title})),", "topic:t.title,anchor:t.id})).concat(caseDocuments()),"),
        ("onNavigate:doc=>{const id=", "onNavigate:doc=>{if(openCaseSource(doc?.id))return;const id="),
        ("window.UAS_ASSISTANT_BOOTSTRAP={", "window.AulaOpenCaseSource=openCaseSource; window.UAS_ASSISTANT_BOOTSTRAP={"),
        ("</head>", '<style>'+(DIR/'library.css').read_text(encoding='utf-8')+'</style></head>'),
    ]
    for before, after in replacements:
        if before not in html:
            raise ValueError('Plantilla inesperada: '+before)
        html = html.replace(before, after)
    return html
