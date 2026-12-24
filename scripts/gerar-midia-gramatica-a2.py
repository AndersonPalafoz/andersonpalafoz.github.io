#!/usr/bin/env python3
"""Gera a mídia própria das 12 aulas de Gramática Prática A2.

Obra própria: roteiros originais de lib/gramatica-a2-conteudo.json,
voz sintética local (flite via ffmpeg, sem API nem voz de terceiro),
diagramas e fichas gerados aqui. Nada de mídia de terceiro.
Saída leve para Galaxy A14: MP3 mono 64 kbps, vídeo 640x360/12fps,
PNG de diagrama e PDF de ficha/gabarito.
Uso: python3 scripts/gerar-midia-gramatica-a2.py
A saída é um pacote LOCAL (public/midia + private-midia): não commitar os
binários nem publicar public/; subir com scripts/subir-midia-gramatica-a2.mjs
ou pela rota superadmin, para o bucket privado course-media. Se regenerar,
atualize lib/gramatica-a2-registro-midia.json (bytes+sha256) junto.
"""
import csv
import json
import os
import pathlib
import subprocess
import tempfile
import textwrap

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
CATALOG = json.loads((ROOT / "lib/gramatica-a2-conteudo.json").read_text(encoding="utf-8"))
OUT = ROOT / "public/midia/gramatica-a2"
NAVY = (11, 31, 58)
RED = (181, 18, 27)
WHITE = (255, 255, 255)
LIGHT = (244, 246, 250)
VOICES = {"Ana": "slt", "Carlos": "kal"}


def font(size, bold=False):
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold
        else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold
        else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def make_diagram(lesson, path):
    img = Image.new("RGB", (960, 540), LIGHT)
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, 0, 960, 110], fill=NAVY)
    draw.rectangle([0, 110, 960, 122], fill=RED)
    title = f"Aula {lesson['order']} - {lesson['topic']}"
    draw.text((36, 18), "\n".join(textwrap.wrap(title, width=52)[:2]), font=font(28, bold=True), fill=WHITE, spacing=4)
    y = 142
    for line in lesson["image"]["diagramLines"]:
        draw.rounded_rectangle([36, y, 924, y + 64], radius=14, fill=WHITE, outline=NAVY, width=2)
        draw.text((60, y + 16), line[:72], font=font(28, bold=True), fill=NAVY)
        y += 80
    draw.text((36, 500), "Anderson Palafoz - Professor de Ingles | diagrama original do curso",
              font=font(20), fill=NAVY)
    img.save(path, optimize=True)


def make_audio(lesson, path):
    with tempfile.TemporaryDirectory() as td:
        parts = []
        for i, (speaker, line) in enumerate(lesson["study"]["dialogue"]):
            part = os.path.join(td, f"{i}.wav")
            text = line.replace("'", "\\'")
            subprocess.run(
                ["ffmpeg", "-y", "-v", "error", "-f", "lavfi",
                 "-i", f"flite=text='{text}':voice={VOICES.get(speaker, 'slt')}",
                 "-af", "aresample=22050,apad=pad_dur=0.45", part],
                check=True,
            )
            parts.append(part)
        listing = os.path.join(td, "lista.txt")
        pathlib.Path(listing).write_text("".join(f"file '{p}'\n" for p in parts))
        subprocess.run(
            ["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", listing,
             "-af", "loudnorm=I=-16:TP=-1.5:LRA=11,aresample=22050",
             "-ac", "1", "-b:a", "64k", str(path)],
            check=True,
        )


def make_video(image_path, audio_path, path):
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-loop", "1", "-i", str(image_path),
         "-i", str(audio_path), "-vf", "scale=640:360", "-r", "12",
         "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p",
         "-c:a", "aac", "-b:a", "64k", "-shortest", str(path)],
        check=True,
    )


def pdf_escape(text):
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def make_pdf(title, lines, path):
    """PDF mínimo de uma ou mais páginas (Helvetica, WinAnsi)."""
    wrapped = []
    for line in lines:
        if line == "":
            wrapped.append("")
        else:
            wrapped.extend(textwrap.wrap(line, width=88) or [""])
    pages = [wrapped[i:i + 46] for i in range(0, max(len(wrapped), 1), 46)]
    objects = []
    def add(body):
        objects.append(body if isinstance(body, bytes) else body.encode("cp1252", "replace"))
        return len(objects)
    font_id = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")
    page_ids = []
    content_ids = []
    for page in pages:
        stream_lines = ["BT /F1 16 Tf 48 792 Td (%s) Tj ET" % pdf_escape(title)]
        y = 756
        for line in page:
            stream_lines.append("BT /F1 11 Tf 48 %d Td (%s) Tj ET" % (y, pdf_escape(line)))
            y -= 16
        stream = "\n".join(stream_lines).encode("cp1252", "replace")
        content_ids.append(add(b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream"))
    pages_id_placeholder = len(objects) + len(pages) + 1
    for content_id in content_ids:
        page_ids.append(add(
            "<< /Type /Page /Parent %d 0 R /MediaBox [0 0 612 842] "
            "/Resources << /Font << /F1 %d 0 R >> >> /Contents %d 0 R >>"
            % (pages_id_placeholder, font_id, content_id)))
    pages_id = add("<< /Type /Pages /Kids [%s] /Count %d >>"
                   % (" ".join("%d 0 R" % i for i in page_ids), len(page_ids)))
    catalog_id = add("<< /Type /Catalog /Pages %d 0 R >>" % pages_id)
    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for i, body in enumerate(objects, start=1):
        offsets.append(len(out))
        out += b"%d 0 obj\n" % i + body + b"\nendobj\n"
    xref = len(out)
    out += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objects) + 1)
    for offset in offsets:
        out += b"%010d 00000 n \n" % offset
    out += b"trailer\n<< /Size %d /Root %d 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (
        len(objects) + 1, catalog_id, xref)
    path.write_bytes(bytes(out))


def worksheet_lines(lesson):
    lines = [
        f"Gramatica Pratica A2 - Aula {lesson['order']}: {lesson['topic']}",
        "Anderson Palafoz - Professor de Ingles | Ficha do aluno (sem gabarito)",
        "",
        "Objetivos:",
        *[f"- {o}" for o in lesson["objectives"]],
        "",
        "Explicacao:",
        lesson["study"]["explanation"],
        "",
        "Exemplos:",
        *[f"- {e}" for e in lesson["study"]["examples"]],
        "",
        "Vocabulario:",
        *[f"{w} - {t}" for w, t in lesson["study"]["vocabulary"]],
        "",
        "Pratica de gramatica (escolha a alternativa certa):",
    ]
    for i, item in enumerate(lesson["grammarPractice"], start=1):
        lines.append(f"{i}. {item['prompt']}")
        lines.extend(f"   {'abcd'[j]}) {opt}" for j, opt in enumerate(item["options"]))
    lines += ["", "Speaking:", lesson["speaking"]["task"],
              "Comece assim: " + " / ".join(lesson["speaking"]["starters"]),
              "", "Writing:", lesson["writing"]["prompt"],
              f"({lesson['writing']['minWords']}-{lesson['writing']['maxWords']} palavras)",
              "", "Reflexao:", lesson["reflection"]]
    return lines


def answer_key_lines(lesson):
    lines = [
        f"GABARITO DO PROFESSOR - Aula {lesson['order']}: {lesson['topic']}",
        "Nao entregar ao aluno antes da correcao.",
        "",
        "Pratica de gramatica:",
    ]
    for i, item in enumerate(lesson["grammarPractice"], start=1):
        lines.append(f"{i}. {item['prompt']} -> {item['answer']}. {item['explanation']}")
    lines += ["", "Listening:"]
    for q in lesson["listening"]["questions"]:
        lines.append(f"{q['prompt']} -> {q['options'][q['correctIndex']]}. {q['explanation']}")
    lines += ["", "Transcricao do dialogo:"]
    lines.extend(f"{s}: {line}" for s, line in lesson["study"]["dialogue"])
    lines += ["", "Reading:"]
    for q in lesson["reading"]["questions"]:
        lines.append(f"{q['prompt']} -> {q['options'][q['answer']]}. {q['explanation']}")
    return lines


def main():
    for sub in ("audio", "video", "imagens", "materiais"):
        (OUT / sub).mkdir(parents=True, exist_ok=True)
    registry = []
    for lesson in CATALOG["lessons"]:
        base = f"aula-{lesson['order']:02d}"
        image = OUT / "imagens" / f"{base}.png"
        audio = OUT / "audio" / f"{base}.mp3"
        video = OUT / "video" / f"{base}.mp4"
        worksheet = OUT / "materiais" / f"{base}-ficha-aluno.pdf"
        answer_key = ROOT / "private-midia/gramatica-a2" / f"{base}-gabarito-professor.pdf"
        answer_key.parent.mkdir(parents=True, exist_ok=True)
        make_diagram(lesson, image)
        make_audio(lesson, audio)
        make_video(image, audio, video)
        make_pdf(f"Aula {lesson['order']} - Ficha do aluno", worksheet_lines(lesson), worksheet)
        make_pdf(f"Aula {lesson['order']} - Gabarito do professor", answer_key_lines(lesson), answer_key)
        for kind, path, why, task, alt in [
            ("audio", audio, "Ouvir o diálogo-modelo da aula antes de responder ao listening.",
             "Ouça e responda às perguntas de listening.", ""),
            ("video", video, "Ver o diagrama enquanto ouve o diálogo, ligando forma e som.",
             "Assista uma vez sem pausar; depois ouça de novo acompanhando a ficha.", lesson["image"]["alt"]),
            ("imagem", image, lesson["image"]["why"], lesson["image"]["task"], lesson["image"]["alt"]),
            ("ficha-aluno", worksheet, "Revisar e praticar fora da tela, sem gabarito.",
             "Complete a prática e a escrita da ficha.", f"Ficha imprimível da aula {lesson['order']}."),
            ("gabarito-professor", answer_key, "Correção comentada só do professor.",
             "Usar na correção; não entregar ao aluno.", f"Gabarito da aula {lesson['order']}."),
        ]:
            registry.append({
                "arquivo": str(path.relative_to(ROOT)),
                "aula": lesson["order"],
                "tipo": kind,
                "fonte": "obra própria gerada por scripts/gerar-midia-gramatica-a2.py",
                "autor": "Anderson Palafoz (roteiro original do curso)",
                "licenca": "obra própria; voz sintética local flite, sem voz de terceiro",
                "data": "2026-12-24",
                "nivel": "A2",
                "porque": why,
                "tarefa": task,
                "alt": alt,
                "credito": "Anderson Palafoz — Professor de Inglês",
                "bytes": path.stat().st_size,
            })
        print(base, "ok", audio.stat().st_size, video.stat().st_size)
    (OUT / "REGISTRO-MIDIA.json").write_text(
        json.dumps(registry, ensure_ascii=False, indent=2), encoding="utf-8")
    with open(OUT / "REGISTRO-MIDIA.csv", "w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=list(registry[0].keys()))
        writer.writeheader()
        writer.writerows(registry)
    print("registro", len(registry), "itens")


if __name__ == "__main__":
    main()
