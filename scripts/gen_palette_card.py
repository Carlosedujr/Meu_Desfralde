"""Generate a palette reference card PNG showing the colors extracted from the user's image
and how they were applied to the Meu Desfralde project."""
from PIL import Image, ImageDraw, ImageFont
import os

OUT = "/home/z/my-project/download/paleta_meu_desfralde.png"

# Palette extracted from the user's image + project mapping
swatches = [
    ("#FBF3E9", "Fundo (creme suave)", "Lightened from #F9DBBD"),
    ("#464F53", "Texto principal (slate)", "From image palette"),
    ("#DDE1E6", "Bordas (cinza claro)", "From image palette"),
    ("#F08916", "Marca/CTA (laranja vivo)", "From image palette"),
    ("#F8BD40", "X — Com xixi (amarelo sol)", "From image palette"),
    ("#52B788", "S — Seca (verde menta)", "Clinical meaning — no green in image"),
    ("#83A3C0", "Secundário (azul-céu)", "From image palette"),
    ("#856F85", "Terciário (roxo suave)", "From image palette"),
    ("#D2740C", "Hover (laranja escuro)", "Darker shade of #F08916"),
    ("#B17A0C", "Texto sobre amarelo", "Darker shade of #F8BD40"),
]

# Layout
swatch_w, swatch_h = 280, 90
padding = 24
cols = 2
rows = (len(swatches) + cols - 1) // cols
title_h = 90
footer_h = 40
W = padding * 2 + cols * swatch_w + (cols - 1) * 16
H = title_h + padding + rows * (swatch_h + 12) + footer_h + padding

# Find a usable font
font_paths = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
]
font_title = None
font_label = None
font_sub = None
for p in font_paths:
    if os.path.exists(p):
        font_title = ImageFont.truetype(p, 28)
        font_label = ImageFont.truetype(p, 16)
        font_sub = ImageFont.truetype(p, 13)
        break
if font_title is None:
    font_title = ImageFont.load_default()
    font_label = ImageFont.load_default()
    font_sub = ImageFont.load_default()

img = Image.new("RGB", (W, H), "#FBF3E9")
draw = ImageDraw.Draw(img)

# Title
draw.text((padding, 28), "Meu Desfralde — Paleta", fill="#464F53", font=font_title)
draw.text((padding, 62), "Extraída da imagem enviada e aplicada ao projeto", fill="#6B7780", font=font_sub)

# Swatches
for i, (hex_color, label, sub) in enumerate(swatches):
    col = i % cols
    row = i // cols
    x = padding + col * (swatch_w + 16)
    y = title_h + padding + row * (swatch_h + 12)
    # Color block on left
    draw.rounded_rectangle((x, y, x + 64, y + swatch_h), radius=12, fill=hex_color,
                           outline="#DDE1E6", width=1)
    # Text on right
    draw.text((x + 80, y + 14), label, fill="#464F53", font=font_label)
    draw.text((x + 80, y + 40), hex_color, fill=hex_color if hex_color != "#FBF3E9" else "#B17A0C", font=font_label)
    draw.text((x + 80, y + 64), sub, fill="#6B7780", font=font_sub)

# Footer
draw.text((padding, H - footer_h - padding + 12),
          "S/X/F preservam o significado clínico do protocolo de AVDs (TO)",
          fill="#6B7780", font=font_sub)

img.save(OUT, "PNG", optimize=True)
print(f"Wrote {OUT} ({W}x{H})")
