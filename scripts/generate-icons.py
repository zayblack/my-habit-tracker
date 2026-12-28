#!/usr/bin/env python3
"""Generate the PWA / app icons for Solo Leveling Habit Tracker.

Requires Pillow (PIL). Run from anywhere:
    python3 scripts/generate-icons.py
Outputs PNG/ICO files into public/.
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"

SERIF_BOLD_CANDIDATES = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf",
]

BG_START = (10, 15, 26)      # #0a0f1a
BG_END = (17, 24, 39)        # #111827
CYAN = (0, 212, 255)
CYAN_BRIGHT = (0, 232, 255)
GOLD = (255, 215, 0)

# Star polygon in the 512x512 design space (same shape as the original SVG)
STAR_512 = [
    (256, 96), (292, 168), (368, 168), (310, 216), (324, 288),
    (256, 252), (188, 288), (202, 216), (144, 168), (220, 168),
]


def diagonal_gradient(size: int, c1: tuple[int, int, int], c2: tuple[int, int, int]) -> Image.Image:
    """Top-left to bottom-right gradient, computed small then upscaled smoothly."""
    n = 256
    grad = Image.new("RGB", (n, n))
    px = grad.load()
    for y in range(n):
        for x in range(n):
            t = (x + y) / (2 * (n - 1))
            px[x, y] = tuple(round(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))
    return grad.resize((size, size), Image.Resampling.BICUBIC).convert("RGBA")


def add_ring_and_star(
    img: Image.Image,
    size: int,
    *,
    ring_radius: float,
    ring_width: float,
    ring_alpha: int,
    star_factor: float,
    center: tuple[float, float] = (256, 256),
) -> Image.Image:
    scale = size / 512
    cx, cy = center

    # Ring
    overlay = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    r = ring_radius * scale
    draw.ellipse(
        [cx * scale - r, cy * scale - r, cx * scale + r, cy * scale + r],
        outline=(*CYAN, round(255 * ring_alpha)),
        width=max(1, round(ring_width * scale)),
    )

    # Star points, scaled around its visual centre and placed at `center`
    star_center_y = 224
    pts = []
    for x, y in STAR_512:
        sx = (x - 256) * star_factor + cx
        sy = (y - star_center_y) * star_factor + cy
        pts.append((sx * scale, sy * scale))

    # Soft glow
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(glow).polygon(pts, fill=(*CYAN, 180))
    glow = glow.filter(ImageFilter.GaussianBlur(radius=max(1, 14 * scale)))
    overlay = Image.alpha_composite(overlay, glow)
    overlay = Image.alpha_composite(overlay, glow)

    # Crisp star
    star_layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    star_draw = ImageDraw.Draw(star_layer)
    star_draw.polygon(pts, fill=(*CYAN_BRIGHT, 255))
    star_draw.line(pts + [pts[0]], fill=(150, 250, 255, 220), width=max(1, round(4 * scale)), joint="curve")
    overlay = Image.alpha_composite(overlay, star_layer)

    # Dark core with cyan outline
    draw = ImageDraw.Draw(overlay)
    core_r = 12 * scale * max(1.0, star_factor * 0.85)
    draw.ellipse(
        [cx * scale - core_r, cy * scale - core_r, cx * scale + core_r, cy * scale + core_r],
        fill=(10, 15, 26, 255),
        outline=(*CYAN, 255),
        width=max(1, round(2 * scale)),
    )

    return Image.alpha_composite(img, overlay)


def find_serif_font() -> str | None:
    for candidate in SERIF_BOLD_CANDIDATES:
        if Path(candidate).exists():
            return candidate
    return None


def add_hunter_text(img: Image.Image, size: int) -> Image.Image:
    """Draw the spaced 'HUNTER' wordmark under the star."""
    font_path = find_serif_font()
    if not font_path:
        return img

    scale = size / 512
    font = ImageFont.truetype(font_path, max(8, round(43 * scale)))
    spacing = max(1, round(10.5 * scale))
    text = "HUNTER"
    y = round(427 * scale)  # baseline in 512-space

    overlay = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    measure = ImageDraw.Draw(overlay)
    widths = [measure.textlength(ch, font=font) for ch in text]
    total = sum(widths) + spacing * (len(text) - 1)
    start_x = (size - total) / 2

    # Soft gold glow
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    glow_draw = ImageDraw.Draw(glow)
    x = start_x
    for ch, w in zip(text, widths):
        glow_draw.text((x, y), ch, font=font, fill=(*GOLD, 130), anchor="ls")
        x += w + spacing
    glow = glow.filter(ImageFilter.GaussianBlur(radius=max(1, 4 * scale)))
    overlay = Image.alpha_composite(overlay, glow)

    # Crisp text
    sharp = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    sharp_draw = ImageDraw.Draw(sharp)
    x = start_x
    for ch, w in zip(text, widths):
        sharp_draw.text((x, y), ch, font=font, fill=(*GOLD, 255), anchor="ls")
        x += w + spacing
    overlay = Image.alpha_composite(overlay, sharp)

    return Image.alpha_composite(img, overlay)


def rounded_mask(img: Image.Image, radius: int) -> Image.Image:
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, img.size[0] - 1, img.size[1] - 1], radius=radius, fill=255)
    out = img.copy()
    out.putalpha(mask)
    return out


def downscale(img: Image.Image, size: int) -> Image.Image:
    return img.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    PUBLIC.mkdir(parents=True, exist_ok=True)
    master_size = 1024

    # Standard ("any") icon: rounded corners, ring, star, HUNTER wordmark
    any_master = diagonal_gradient(master_size, BG_START, BG_END)
    any_master = add_ring_and_star(
        any_master, master_size,
        ring_radius=200, ring_width=8, ring_alpha=82, star_factor=1.0,
    )
    any_master = add_hunter_text(any_master, master_size)
    any_master = rounded_mask(any_master, radius=128)

    # Apple touch icon: opaque, full-bleed square (iOS applies its own mask)
    apple_master = diagonal_gradient(master_size, BG_START, BG_END)
    apple_master = add_ring_and_star(
        apple_master, master_size,
        ring_radius=200, ring_width=8, ring_alpha=82, star_factor=1.0,
    )
    apple_master = add_hunter_text(apple_master, master_size)

    # Maskable icon: full-bleed, no text, all content inside the 80% safe circle
    maskable_master = diagonal_gradient(master_size, BG_START, BG_END)
    maskable_master = add_ring_and_star(
        maskable_master, master_size,
        ring_radius=182, ring_width=9, ring_alpha=90, star_factor=1.3,
    )

    # Favicon: simplified, text-free, extra rounded for small sizes
    fav_master = diagonal_gradient(master_size, BG_START, BG_END)
    fav_master = add_ring_and_star(
        fav_master, master_size,
        ring_radius=182, ring_width=10, ring_alpha=96, star_factor=1.18,
    )
    fav_master = rounded_mask(fav_master, radius=200)

    outputs: list[tuple[str, Image.Image]] = [
        ("pwa-192x192.png", downscale(any_master, 192)),
        ("pwa-512x512.png", downscale(any_master, 512)),
        ("pwa-maskable-192x192.png", downscale(maskable_master, 192)),
        ("pwa-maskable-512x512.png", downscale(maskable_master, 512)),
        ("apple-touch-icon.png", downscale(apple_master, 180).convert("RGB")),
        ("favicon-32x32.png", downscale(fav_master, 32)),
    ]
    for name, image in outputs:
        image.save(PUBLIC / name, optimize=True)

    # Multi-resolution favicon.ico (16, 32, 48)
    downscale(fav_master, 256).save(
        PUBLIC / "favicon.ico",
        format="ICO",
        sizes=[(16, 16), (32, 32), (48, 48)],
    )

    for path in sorted(PUBLIC.glob("*")):
        if path.suffix in {".png", ".ico"}:
            print(f"wrote {path.relative_to(ROOT)} ({path.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
