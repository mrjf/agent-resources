"""Render the fictional office records. Run with uv run artwork/exhibits/render.py."""
# /// script
# requires-python = ">=3.11"
# dependencies = ["reportlab==4.4.9", "pypdfium2==5.13.0", "pillow==13.0.0"]
# ///
import json
from pathlib import Path

import pypdfium2 as pdfium
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import simpleSplit
from reportlab.pdfgen import canvas

HERE = Path(__file__).resolve().parent
DEST = HERE.parents[1] / "public" / "exhibits"
WIDTH, HEIGHT = 576, 456
INK, MUTED, PAPER = "#172b43", "#51657a", "#ffffff"
STYLES = {
    "ledger": ("Office register", "#246050", "#e9f3ee"),
    "memo": ("Office copy", "#5c426f", "#f1ebf4"),
    "chat": ("Thread excerpt", "#28588b", "#eaf2fb"),
    "console": ("Monitor export", "#276567", "#e6f3ef"),
    "screen": ("Screen capture", "#8b4e22", "#fcf1df"),
}


def render(record):
    path = DEST / (record["slug"] + ".pdf")
    c = canvas.Canvas(str(path), pagesize=(WIDTH, HEIGHT), invariant=1)
    c.setTitle(record["title"])
    c.setAuthor("AgentDay fictional office")
    layout = record["layout"]
    kind, accent, tint = STYLES[layout]
    left, right = 32, WIDTH - 32

    def rect(x, top, width, height, color):
        c.setFillColor(HexColor(color))
        c.rect(x, HEIGHT - top - height, width, height, fill=1, stroke=0)

    def draw(x, top, text, font="Helvetica", size=12, color=INK):
        c.setFillColor(HexColor(color))
        c.setFont(font, size)
        c.drawString(x, HEIGHT - top - size, text)

    def block(x, top, value, width, font="Helvetica", size=12, color=INK, leading=16):
        for line in simpleSplit(value, font, size, width):
            draw(x, top, line, font, size, color)
            top += leading
        return top

    rect(0, 0, WIDTH, HEIGHT, PAPER)
    rect(0, 0, WIDTH, 5, accent)
    draw(left, 22, "AgentDay", "Helvetica-Bold", 16)
    draw(left + 84, 25, record["office"].upper(), "Helvetica", 9, MUTED)
    badge = kind.upper()
    badge_width = c.stringWidth(badge, "Helvetica-Bold", 9) + 18
    rect(right - badge_width, 21, badge_width, 21, tint)
    draw(right - badge_width + 9, 26, badge, "Helvetica-Bold", 9, accent)
    rect(left, 55, right - left, 1, "#d8e1e7")
    top = block(left, 69, record["title"], right-left, "Helvetica-Bold", 23, INK, 29)
    top = block(left, top+6, record["caption"], right-left, size=11, color=MUTED, leading=15) + 17
    rows = record["rows"]
    if layout == "ledger":
        rect(left, top, right-left, 24, accent)
        draw(left+9, top+6, "ENTRY", "Helvetica-Bold", 9, PAPER)
        draw(left+158, top+6, "RECORD", "Helvetica-Bold", 9, PAPER)
        top += 24
        for i, row in enumerate(rows):
            n = max(len(simpleSplit(row["value"], "Helvetica", 12, right-left-172)),
                    len(simpleSplit(row["label"], "Helvetica-Bold", 11, 136)))
            height = max(35, 16 * n + 14)
            rect(left, top, right-left, height, tint if i % 2 == 0 else PAPER)
            block(left+9, top+7, row["label"], 136, "Helvetica-Bold", 11)
            block(left+158, top+7, row["value"], right-left-172)
            top += height
            rect(left, top-1, right-left, 0.6, "#d8e1e7")
    elif layout == "chat":
        for row in rows:
            rect(left, top+3, 3, 12, accent)
            draw(left+12, top, row["label"], "Helvetica-Bold", 10, accent)
            top = block(left+12, top+16, row["value"], right-left-20) + 12
    elif layout == "memo":
        for row in rows:
            draw(left, top, row["label"].upper(), "Helvetica-Bold", 9, accent)
            top = block(left, top+14, row["value"], right-left) + 9
            rect(left, top, right-left, 0.5, "#d8e1e7")
            top += 8
    elif layout == "console":
        rect(left, top, right-left, 24, "#2e4a52")
        draw(left+12, top+6, "EVENT LOG   /   READ-ONLY SNAPSHOT", "Courier-Bold", 9, "#e8f4ee")
        top += 24
        for row in rows:
            lines = simpleSplit(row["value"], "Courier", 11, right-left-26)
            height = 27 + len(lines) * 14
            rect(left, top, right-left, height, "#192f38")
            draw(left+13, top+6, row["label"], "Courier-Bold", 10, "#a7e3c5")
            block(left+13, top+20, row["value"], right-left-26, "Courier", 11, PAPER, 14)
            top += height
    else:
        rect(left, top, right-left, 25, "#344252")
        for i in range(3):
            c.setFillColor(HexColor(("#e9ba8c", "#b6c8a3", "#d9dfe4")[i]))
            c.circle(left+13+i*10, HEIGHT-top-12, 2.5, fill=1, stroke=0)
        draw(left+52, top+6, record["office"], "Helvetica", 10, PAPER)
        top += 25
        for row in rows:
            lines = simpleSplit(row["value"], "Helvetica", 12, right-left-32)
            height = 32 + len(lines) * 16
            rect(left, top, right-left, height, "#f5f6f8")
            draw(left+15, top+7, row["label"].upper(), "Helvetica-Bold", 9, accent)
            block(left+15, top+21, row["value"], right-left-32)
            top += height
            rect(left+15, top-1, right-left-30, 0.6, "#d8e1e7")
    footer = HEIGHT - 38
    if top > footer - 8:
        raise ValueError(f"{record['slug']} exceeds the writing area at {top}")
    rect(left, footer, right-left, 1, "#d8e1e7")
    draw(left, footer+10, "FICTIONAL OFFICE EXHIBIT", "Helvetica-Bold", 8, MUTED)
    c.drawRightString(right, HEIGHT-footer-18, "AGENTDAY  /  1 OF 1")
    c.showPage()
    c.save()
    with pdfium.PdfDocument(path) as doc:
        page = doc[0]
        page.render(scale=1.5).to_pil().convert("RGB").save(path.with_suffix(".png"), optimize=True)
        page.close()


if __name__ == "__main__":
    DEST.mkdir(parents=True, exist_ok=True)
    for exhibit in json.loads((HERE / "catalog.json").read_text()):
        render(exhibit)
