#!/usr/bin/env python3
"""Generate the 5 Steam non-Steam-game artworks for TPP Genetta."""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SRC_LOGO = ROOT / "assets" / "brand" / "genetta-2048.png"
OUT_DIR = ROOT / "assets" / "steam"

FONT_BOLD = "/usr/local/share/fonts/noto/NotoSans-Bold.ttf"
FONT_REG = "/usr/local/share/fonts/noto/NotoSans-Regular.ttf"

BG = (0x10, 0x13, 0x1A, 255)
SURFACE = (0x1B, 0x20, 0x2B, 255)
TEXT = (0xF2, 0xF0, 0xF4, 255)
MUTED = (0xA8, 0xA4, 0xB0, 255)
ACCENT = (0xE1, 0x4C, 0x79, 255)
SECONDARY = (0x87, 0x2E, 0x48, 255)


def make_radial_glow(size: tuple[int, int], center: tuple[int, int], radius: int, color: tuple[int, int, int], max_alpha: int) -> Image.Image:
    w, h = size
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    cx, cy = center
    draw.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=(*color, max_alpha))
    return layer.filter(ImageFilter.GaussianBlur(radius=max(1, radius // 2)))


def load_font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def draw_tracked_text(
    draw: ImageDraw.ImageDraw,
    pos: tuple[float, float],
    text: str,
    font: ImageFont.FreeTypeFont,
    fill: tuple[int, int, int, int],
    tracking: float = 0.0,
    align: str = "left",
) -> float:
    widths = [draw.textlength(ch, font=font) for ch in text]
    total_w = sum(widths) + tracking * max(0, len(text) - 1)
    x, y = pos
    if align == "center":
        x -= total_w / 2.0
    elif align == "right":
        x -= total_w
    for ch, w in zip(text, widths):
        draw.text((x, y), ch, font=font, fill=fill)
        x += w + tracking
    return total_w


def build_vertical(logo: Image.Image) -> Image.Image:
    w, h = 600, 900
    canvas = Image.new("RGBA", (w, h), BG)

    # Subtle geometric lower zone (2x supersampled for smooth diagonal edge)
    lower = Image.new("RGBA", (w * 2, h * 2), (0, 0, 0, 0))
    ld = ImageDraw.Draw(lower)
    ld.polygon([(0, 1220), (w * 2, 1100), (w * 2, h * 2), (0, h * 2)], fill=(0x1B, 0x20, 0x2B, 175))
    ld.line([(0, 1220), (w * 2, 1100)], fill=(0x87, 0x2E, 0x48, 120), width=4)
    lower = lower.resize((w, h), Image.Resampling.LANCZOS)
    canvas = Image.alpha_composite(canvas, lower)

    # Radial glow behind mascot
    canvas = Image.alpha_composite(canvas, make_radial_glow((w, h), (w // 2, 335), 210, (0x87, 0x2E, 0x48), 115))
    canvas = Image.alpha_composite(canvas, make_radial_glow((w, h), (w // 2, 335), 140, (0xE1, 0x4C, 0x79), 55))

    # Mascot
    icon = logo.resize((360, 360), Image.Resampling.LANCZOS)
    canvas.alpha_composite(icon, ((w - 360) // 2, 155))

    # Text & accent bar
    draw = ImageDraw.Draw(canvas)
    title_font = load_font(FONT_BOLD, 56)
    sub_font = load_font(FONT_REG, 28)

    draw_tracked_text(draw, (w / 2, 622), "TPP", title_font, ACCENT, tracking=8, align="center")
    draw_tracked_text(draw, (w / 2, 692), "GENETTA", title_font, TEXT, tracking=6, align="center")

    # Small separator line
    draw.rectangle((w // 2 - 44, 774, w // 2 + 44, 778), fill=ACCENT)
    draw_tracked_text(draw, (w / 2, 796), "Media Hub", sub_font, MUTED, tracking=3, align="center")

    # Bottom accent bar
    draw.rectangle((0, h - 6, w, h), fill=ACCENT)
    return canvas


def build_horizontal(logo: Image.Image) -> Image.Image:
    w, h = 920, 430
    canvas = Image.new("RGBA", (w, h), BG)

    # Diagonal subtle surface split (2x supersampled for smooth edge)
    split = Image.new("RGBA", (w * 2, h * 2), (0, 0, 0, 0))
    sd = ImageDraw.Draw(split)
    sd.polygon([(800, 0), (w * 2, 0), (w * 2, h * 2), (660, h * 2)], fill=(0x1B, 0x20, 0x2B, 170))
    sd.line([(800, 0), (660, h * 2)], fill=(0x87, 0x2E, 0x48, 120), width=4)
    split = split.resize((w, h), Image.Resampling.LANCZOS)
    canvas = Image.alpha_composite(canvas, split)

    # Glow behind mascot
    canvas = Image.alpha_composite(canvas, make_radial_glow((w, h), (205, h // 2), 160, (0x87, 0x2E, 0x48), 115))
    canvas = Image.alpha_composite(canvas, make_radial_glow((w, h), (205, h // 2), 100, (0xE1, 0x4C, 0x79), 50))

    icon = logo.resize((260, 260), Image.Resampling.LANCZOS)
    canvas.alpha_composite(icon, (75, (h - 260) // 2))

    draw = ImageDraw.Draw(canvas)
    title_font = load_font(FONT_BOLD, 70)
    kicker_font = load_font(FONT_BOLD, 30)
    sub_font = load_font(FONT_REG, 26)

    right_x = w - 68
    draw_tracked_text(draw, (right_x, 118), "TPP", kicker_font, ACCENT, tracking=8, align="right")
    draw_tracked_text(draw, (right_x, 158), "GENETTA", title_font, TEXT, tracking=5, align="right")
    draw.rectangle((right_x - 104, 252, right_x, 256), fill=ACCENT)
    draw_tracked_text(draw, (right_x, 274), "Media Hub", sub_font, MUTED, tracking=3, align="right")

    # Left accent bar
    draw.rectangle((0, 0, 8, h), fill=ACCENT)
    return canvas


def build_hero(logo: Image.Image) -> Image.Image:
    w, h = 1920, 620
    canvas = Image.new("RGBA", (w, h), BG)

    # Subtle horizontal gradient from BG (#10131A) on left to SURFACE (#1B202B) on right
    grad = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grad)
    for x in range(w):
        t = x / (w - 1)
        r = int(BG[0] + (SURFACE[0] - BG[0]) * t)
        g = int(BG[1] + (SURFACE[1] - BG[1]) * t)
        b = int(BG[2] + (SURFACE[2] - BG[2]) * t)
        gd.line([(x, 0), (x, h)], fill=(r, g, b, 255))
    canvas = Image.alpha_composite(canvas, grad)

    # Atmospheric subtle diagonal accent lines (2x supersampled for smooth edges)
    lines = Image.new("RGBA", (w * 2, h * 2), (0, 0, 0, 0))
    ld = ImageDraw.Draw(lines)
    ld.polygon([(2240, 0), (w * 2, 0), (w * 2, h * 2), (1920, h * 2)], fill=(0x10, 0x13, 0x1A, 90))
    ld.line([(2240, 0), (1920, h * 2)], fill=(0x87, 0x2E, 0x48, 110), width=6)
    ld.line([(2320, 0), (2000, h * 2)], fill=(0xE1, 0x4C, 0x79, 55), width=2)
    lines = lines.resize((w, h), Image.Resampling.LANCZOS)
    canvas = Image.alpha_composite(canvas, lines)

    # Mascot positioned cleanly on the right third (leaves left open for Steam logo overlay)
    cx, cy = 1480, h // 2
    canvas = Image.alpha_composite(canvas, make_radial_glow((w, h), (cx, cy), 280, (0x87, 0x2E, 0x48), 110))
    canvas = Image.alpha_composite(canvas, make_radial_glow((w, h), (cx, cy), 175, (0xE1, 0x4C, 0x79), 50))

    icon = logo.resize((440, 440), Image.Resampling.LANCZOS)
    canvas.alpha_composite(icon, (cx - 220, cy - 220))

    # Bottom thin accent bar
    draw = ImageDraw.Draw(canvas)
    draw.rectangle((0, h - 5, w, h), fill=ACCENT)
    return canvas


def build_logo(logo: Image.Image) -> Image.Image:
    w, h = 1280, 720
    canvas = Image.new("RGBA", (w, h), (0, 0, 0, 0))

    icon_size = 240
    icon_x = 120
    icon_y = (h - icon_size) // 2

    # Soft shadow layer for legibility over any background
    shadow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    icon = logo.resize((icon_size, icon_size), Image.Resampling.LANCZOS)
    s_icon = Image.new("RGBA", (icon_size, icon_size), (0, 0, 0, 170))
    shadow.paste(s_icon, (icon_x, icon_y + 8), mask=icon.getchannel("A"))

    sd = ImageDraw.Draw(shadow)
    title_font = load_font(FONT_BOLD, 128)
    kicker_font = load_font(FONT_BOLD, 42)
    text_x = icon_x + icon_size + 52
    draw_tracked_text(sd, (text_x, icon_y + 20), "TPP", kicker_font, (0, 0, 0, 180), tracking=12)
    draw_tracked_text(sd, (text_x, icon_y + 54), "GENETTA", title_font, (0, 0, 0, 180), tracking=8)
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=12))

    canvas = Image.alpha_composite(canvas, shadow)
    canvas.alpha_composite(icon, (icon_x, icon_y))

    draw = ImageDraw.Draw(canvas)
    draw_tracked_text(draw, (text_x, icon_y + 12), "TPP", kicker_font, ACCENT, tracking=12)
    tw = draw_tracked_text(draw, (text_x, icon_y + 46), "GENETTA", title_font, TEXT, tracking=8)
    draw.rectangle((text_x, icon_y + 206, text_x + min(int(tw), 240), icon_y + 214), fill=ACCENT)
    return canvas


def build_icon(logo: Image.Image) -> Image.Image:
    return logo.resize((256, 256), Image.Resampling.LANCZOS)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    logo = Image.open(SRC_LOGO).convert("RGBA")

    outputs = {
        "grid-vertical-600x900.png": build_vertical(logo),
        "grid-horizontal-920x430.png": build_horizontal(logo),
        "hero-1920x620.png": build_hero(logo),
        "logo-1280x720.png": build_logo(logo),
        "icon-256x256.png": build_icon(logo),
    }

    for filename, img in outputs.items():
        path = OUT_DIR / filename
        img.save(path, format="PNG", optimize=True)
        print(f"{filename}: {img.size[0]}x{img.size[1]} {img.mode} ({path.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
