"""Shrink the Azeroth theme's painted art for the web.

The originals are about 1 MB each and stay outside the repo. This crops them,
puts them on a transparent square and writes small PNGs to static/assets/wow/art/.
Needs Pillow.

    python3 scripts/build_wow_art.py ~/Downloads/wowping-2
"""

import sys
from pathlib import Path

from PIL import Image

OUT = Path(__file__).parents[1] / "static" / "assets" / "wow" / "art"

# folder: (prefix, size in pixels, share of the long side to keep)
KINDS = {"avatarer": ("av", 192, 0.86), "ryggsacken": ("it", 192, 1), "mynt": ("coin", 64, 1)}
# Avatar ids are stored in profiles.avatar, which only allows a-z.
RENAME = {
    "barbro-barbaren": "barbro",
    "drottningen-av-prod": "drottningen",
    "greve-kvack": "kvack",
    "sir-plat": "sirplat",
    "syster-aggro": "aggro",
    "zingo-den-gode": "paladoggen",
    "guldmynt": "g",
    "silvermynt": "s",
    "bronsmynt": "k",
}


def main():
    src = Path(sys.argv[1]).expanduser()
    OUT.mkdir(parents=True, exist_ok=True)
    total = 0
    for folder, (prefix, size, keep) in KINDS.items():
        for file in sorted((src / folder).glob("*.png")):
            img = Image.open(file).convert("RGBA")
            img = img.crop(img.getchannel("A").point(lambda a: 255 * (a > 24)).getbbox())
            # Wide or tall faces may lose a little at the edges, to look as big as the rest.
            side = max(min(img.size), round(max(img.size) * keep))
            box = Image.new("RGBA", (side, side))
            # Crop necks, never hats.
            box.paste(img, ((side - img.width) // 2, max(0, (side - img.height) // 2)))
            box = box.resize((size, size), Image.LANCZOS)
            path = OUT / f"{prefix}-{RENAME.get(file.stem, file.stem)}.png"
            box.quantize(256, Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(path, optimize=True)
            total += path.stat().st_size
    print(f"{len(list(OUT.glob('*.png')))} images, {total // 1024} kB -> {OUT}")


if __name__ == "__main__":
    main()
