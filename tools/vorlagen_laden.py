"""Recreate the reference crops locally from the CDLI scans."""
from io import BytesIO
import json
from pathlib import Path
from urllib.request import urlopen

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
SOURCES = json.loads(Path(__file__).with_name("vorlagen.json").read_text(encoding="utf-8"))


def main():
    for source, definition in SOURCES.items():
        missing = {ROOT / name: box for name, box in definition["crops"].items()
                   if not (ROOT / name).is_file()}
        if not missing:
            continue
        with urlopen(f"https://cdli.earth/dl/photo/{source}.jpg", timeout=60) as response:
            with Image.open(BytesIO(response.read())) as photo:
                if photo.size != tuple(definition["size"]):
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
