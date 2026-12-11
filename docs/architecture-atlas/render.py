"""Render the dated architecture atlas as editable SVG and uploadable PNG pages."""

import json
import subprocess
import textwrap
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "rendered"
COLORS = {
    "green": ("#17654e", "#edf6ef"),
    "blue": ("#255b88", "#f0f5fa"),
    "violet": ("#70558a", "#f5f0f8"),
    "red": ("#9c4141", "#fcf2ef"),
    "orange": ("#946026", "#fcf5e9"),
    "grey": ("#58665e", "#f0f2ed"),
}


def lines(text, width, font=22):
    limit = int((width - 48) / (font * 0.55))
    return [line for paragraph in text.split("\n") for line in (textwrap.wrap(paragraph, limit, break_long_words=True, break_on_hyphens=False) or [""])]


def render(page):
    shapes = []

    def text(value, x, y, width, font=22, color="#263e34", weight=400):
        wrapped = lines(value, width, font)
        for i, line in enumerate(wrapped):
            shapes.append(f'<text x="{x}" y="{y + i * (font + 9)}" font-size="{font}" fill="{color}" font-weight="{weight}">{escape(line)}</text>')
        return len(wrapped) * (font + 9)

    def card(heading, value, x, y, width, height, color):
        stroke, fill = COLORS[color]
        shapes.append(f'<rect x="{x}" y="{y}" width="{width}" height="{height}" rx="16" fill="{fill}" stroke="{stroke}" stroke-width="2"/>')
        title_h = text(heading, x + 24, y + 38, width, 21, stroke, 700)
        text(value, x + 24, y + title_h + 62, width, 22)

    def section(value, y):
        text(value, 60, y, 2080, 25, "#17654e", 700)

    text("COMMON GROUND  /  DOMAIN ATLAS", 60, 55, 2080, 18, "#647669", 700)
    title_h = text(f'{page["n"]:02d}  {page["title"]}', 60, 123, 2080, 42, "#17654e", 700)
    intro_y = 123 + title_h + 8
    intro_h = text(page["intro"], 60, intro_y, 2080, 23)
    scope_y = intro_y + intro_h + 28
    scope_h = max(160, len(lines(page["scope"], 2040)) * 31 + 90)
    card("SCOPE & STATUS", page["scope"], 60, scope_y, 2040, scope_h, "grey")
    journey_y = scope_y + scope_h + 65
    section("A / USER JOURNEY", journey_y)
    step_y = journey_y + 35
    step_h = max(300, max(len(lines(s.split("\n", 1)[1], 465)) * 31 + len(lines(s.split("\n", 1)[0], 465, 21)) * 30 + 86 for s in page["steps"]))
    for i, step in enumerate(page["steps"]):
        heading, value = step.split("\n", 1)
        x = 60 + i * 525
        card(heading, value, x, step_y, 465, step_h, "green" if i == 3 else "blue")
        if i < 3:
            yy = step_y + step_h / 2
            shapes.append(f'<path d="M{x+477},{yy} h30 m-8,-7 l8,7 -8,7" fill="none" stroke="#86958b" stroke-width="3"/>')
    y = step_y + step_h + 70
    for row in range((len(page["cards"]) + 2) // 3):
        label = ["B / OWNERS, APIs & TOOLS", "C / RULES, RECOVERY & ACCEPTANCE", "D / DATED DEVELOPMENT UPDATE"][min(row, 2)]
        section(label, y)
        y += 35
        cards = page["cards"][row * 3:row * 3 + 3]
        h = max(310, max(len(lines(c[1], 640)) * 31 + len(lines(c[0], 640, 21)) * 30 + 88 for c in cards))
        for i, (heading, value, color) in enumerate(cards):
            card(heading, value, 60 + i * 700, y, 640, h, color)
        y += h + 70
    proof_h = len(lines(page["proof"], 2040)) * 31 + 92
    card("DEVELOPMENT HANDOFF", page["proof"], 60, y - 10, 2040, proof_h, "green")
    y += proof_h + 42
    footer = "SOURCE: Blueprint v31 + repository business rules, architecture, source analysis and OpenAPI. Snapshot: 11 Dec 2026.\nCURRENT = observed source; PLANNED = requirement; PROPOSED = candidate design. Full/native/hosted acceptance is not implied."
    footer_h = text(footer, 60, y, 2080, 18, "#647669")
    height = y + footer_h + 40
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="2160" height="{height}" viewBox="0 0 2160 {height}" font-family="Arial, Helvetica, sans-serif"><rect width="2160" height="{height}" fill="#fffdf7"/>' + "".join(shapes) + "</svg>"
    name = f'{page["n"]:02d}'
    path = OUT / f"{name}.svg"
    path.write_text(svg)
    subprocess.run(["rsvg-convert", "-w", "3240", "-o", str(OUT / f"{name}.png"), str(path)], check=True)
    return {"page": page["n"], "title": page["title"], "width": 2160, "height": height, "svg": f"rendered/{name}.svg", "png": f"rendered/{name}.png"}


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    pages = json.loads((ROOT / "atlas.json").read_text())
    results = [render(page) for page in pages]
    (OUT / "manifest.json").write_text(json.dumps(results, indent=2) + "\n")
    print(json.dumps(results, indent=2))
