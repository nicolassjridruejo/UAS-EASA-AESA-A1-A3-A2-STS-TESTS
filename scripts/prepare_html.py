#!/usr/bin/env python3
from pathlib import Path
import base64
import hashlib
import urllib.request
import json
from pypdf import PdfReader
from io import BytesIO

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
OUTPUT = ROOT / "app/src/main/assets/index.html"
PDFS = {
    "a1": "https://www.seguridadaerea.gob.es/sites/default/files/_Formacion.temario.completo.Ed12.pdf",
    "a2": "https://www.seguridadaerea.gob.es/sites/default/files/FOR-UAS-P01-DT04_Ed.05_Formacion.Subcategoria.A2.pdf",
    "sts": "https://www.seguridadaerea.gob.es/sites/default/files/Temario.examen.conocimientos.teoricos.Syllabus.pdf",
    "rtf1": "https://www.seguridadaerea.gob.es/sites/default/files/for-uas-p01-dt10_ed_02_curso_de_radiofonista_rtf_uas_aesa_cap_1.pdf",
    "rtf2": "https://www.seguridadaerea.gob.es/sites/default/files/for-uas-p01-dt11_ed_02_curso_de_radiofonista_rtf_uas_aesa_cap_2.pdf",
    "rtf3": "https://www.seguridadaerea.gob.es/sites/default/files/for-uas-p01-dt12_ed_02_curso_de_radiofonista_rtf_uas_aesa_cap_3.pdf",
    "rtf4": "https://www.seguridadaerea.gob.es/sites/default/files/for-uas-p01-dt13_ed_02_curso_de_radiofonista_rtf_uas_aesa_cap_4.pdf",
    "rtf5": "https://www.seguridadaerea.gob.es/sites/default/files/for-uas-p01-dt14_ed_02_curso_de_radiofonista_rtf_uas_aesa_cap_5.pdf",
    "rtf6": "https://www.seguridadaerea.gob.es/sites/default/files/for-uas-p01-dt15_ed_02_curso_de_radiofonista_rtf_uas_aesa_cap_6.pdf",
    "rtf7": "https://www.seguridadaerea.gob.es/sites/default/files/for-uas-p01-dt22_ed_01_curso_de_radiofonista_rtf_uas_aesa_cap_7.pdf",
}
RENDERS = {
    "quad": "renders/multirotor.webp",
    "vtol": "renders/vtol.webp",
    "radio": "renders/radio.webp",
}

def download(url):
    req = urllib.request.Request(url, headers={"User-Agent":"Mozilla/5.0 Aula-UAS-GitHub-Builder/1.0","Accept":"application/pdf,*/*;q=0.8"})
    with urllib.request.urlopen(req, timeout=120) as response:
        data = response.read()
    if not data.startswith(b"%PDF"):
        raise RuntimeError(f"La descarga no parece un PDF: {url}")
    return data

def assemble():
    def read(name):
        return (SRC / name).read_text(encoding="utf-8")
    data = json.loads(read("courses.json"))
    data["questions"] = [q for p in sorted((SRC / "questions").glob("*.json"))
                         for q in json.loads(p.read_text(encoding="utf-8"))]
    data["evidence"] = json.loads(read("evidence.json"))
    html = read("layout.html")
    for marker, content in {
        "DATA": "const DATA=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + ";",
        "ENGINE": read("engine.js"),
        "APP": read("app.js").replace("/* FLIGHT_DECK */", read("deck.js")),
        "STYLE": read("deck.css"),
    }.items():
        token = f"@@{marker}@@"
        assert html.count(token) == 1, token
        html = html.replace(token, content)
    return html

def main():
    html = assemble()
    if 'const ARTWORK={quad:"/renders/multirotor.webp",vtol:"/renders/vtol.webp",radio:"/renders/radio.webp"};' not in html:
        raise RuntimeError("El HTML fuente no contiene las rutas de los tres renders")
    for render_id, asset_path in RENDERS.items():
        render = ROOT / "app/src/main/assets" / asset_path
        if not render.exists() or render.stat().st_size < 10_000:
            raise RuntimeError(f"Falta el render {render_id}: {asset_path}")
    for marker in (
        'window.UAS_ASSISTANT_BOOTSTRAP=',
        '<script src="/assistant/uas-assistant.js"></script>',
        '<script src="/assistant/uas-assistant-adapter.js"></script>',
        'Ver fuente, ubicación y pasaje',
        'Vista ordenada del texto extraído',
        'Volver a la pregunta',
    ):
        if marker not in html:
            raise RuntimeError(f"El HTML fuente no contiene la integración requerida: {marker}")
    for asset_path in (
        "assistant/uas-assistant.js",
        "assistant/uas-assistant-adapter.js",
        "assistant/uas-assistant.css",
        "assistant/dragonfly-v02-visual.js",
        "assistant/assets/idle.webp",
        "assistant/assets/scan.webp",
        "assistant/assets/explain.webp",
        "assistant/assets/celebrate.webp",
    ):
        asset = ROOT / "app/src/main/assets" / asset_path
        if not asset.exists() or asset.stat().st_size < 1_000:
            raise RuntimeError(f"Falta un recurso del asistente: {asset_path}")
    embeds = []
    manuals = {}
    for pdf_id, url in PDFS.items():
        print(f"Descargando {pdf_id}...")
        pdf = download(url)
        encoded_pdf = base64.b64encode(pdf).decode("ascii")
        embeds.append(f'<script type="application/octet-stream" id="pdf-{pdf_id}">{encoded_pdf}</script>')
        reader = PdfReader(BytesIO(pdf))
        pages = []
        for page in reader.pages:
            text = (page.extract_text() or "").replace("\x00", "").strip()
            pages.append(text)
        manuals[pdf_id] = {"title": None, "pages": pages, "sha256": hashlib.sha256(pdf).hexdigest()}
    marker = 'const MANUALS='
    start = html.index(marker) + len(marker)
    end = html.index(';\n', start)
    original = json.loads(html[start:end])
    for key, item in manuals.items():
        item["title"] = original[key]["title"]
    html = html[:start] + json.dumps(manuals, ensure_ascii=False, separators=(",", ":")) + html[end:]
    if "</body>" not in html:
        raise RuntimeError("HTML fuente no contiene </body>")
    visual_tag = '<script src="/assistant/dragonfly-v02-visual.js"></script>'
    html = html.replace("</body>", "\n".join(embeds) + "\n" + visual_tag + "\n</body>", 1)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(html, encoding="utf-8")
    # Standalone offline edition: resolve the same assets without Android's virtual origin.
    def uri(path):
        return "data:image/webp;base64," + base64.b64encode((OUTPUT.parent / path).read_bytes()).decode()
    for path in RENDERS.values():
        html = html.replace('"/' + path + '"', '"' + uri(path) + '"')
    folder = OUTPUT.parent / "assistant"
    html = html.replace('<link rel="stylesheet" href="/assistant/uas-assistant.css">',
                        "<style>" + (folder / "uas-assistant.css").read_text() + "</style>")
    for script in ("uas-assistant.js", "uas-assistant-adapter.js", "dragonfly-v02-visual.js"):
        js = (folder / script).read_text()
        if script == "uas-assistant.js":
            sprites = {f.name: uri("assistant/assets/" + f.name) for f in (folder / "assets").glob("*.webp")}
            js = js.replace('new URL(`assets/${meta.file}`, this.assetBase).href', '(' + json.dumps(sprites) + ')[meta.file]')
        html = html.replace(f'<script src="/assistant/{script}"></script>', "<script>" + js + "</script>")
    (ROOT / "Aula-UAS.html").write_text(html, encoding="utf-8")
    print(f"Generado: {OUTPUT} ({OUTPUT.stat().st_size / 1024 / 1024:.1f} MiB)")

if __name__ == "__main__":
    main()

