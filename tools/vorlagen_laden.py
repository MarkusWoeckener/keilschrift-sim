"""Recreate the reference crops locally from the CDLI scans."""
from io import BytesIO
from pathlib import Path
from urllib.request import urlopen

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
SOURCES = {
    "P228735": ((3216, 6288), {
        "web/haustiere/zeilen.png": (1025, 1105, 2095, 1715),
    }),
    "P228774": ((4598, 9443), {
        "web/haustiere/parallel.png": (880, 3330, 1760, 3840),
    }),
    "P230128": ((2767, 4202), {
        "referenzen/N5147-Rueckseite.png": (806, 2870, 1975, 4140),
        "referenzen/N5147-Keilgruppe.png": (1085, 3402, 1490, 3880),
        "gruppe/Original.png": (1117, 3485, 1450, 3712),
    }),
}


def main():
    for source, (size, crops) in SOURCES.items():
        missing = {ROOT / name: box for name, box in crops.items()
                   if not (ROOT / name).is_file()}
        if not missing:
            continue
        with urlopen(f"https://cdli.earth/dl/photo/{source}.jpg", timeout=60) as response:
            with Image.open(BytesIO(response.read())) as photo:
                if photo.size != size:
                    raise ValueError(f"{source}: Bildmaße haben sich geändert. Bitte Ausschnitte prüfen.")
                for destination, box in missing.items():
                    destination.parent.mkdir(parents=True, exist_ok=True)
                    temporary = destination.with_suffix(".png.tmp")
                    photo.crop(box).convert("RGB").save(temporary, format="PNG")
                    temporary.replace(destination)
                    print(destination.relative_to(ROOT))
    print("Die fünf Fotoausschnitte sind lokal vorhanden.")


if __name__ == "__main__":
    main()
