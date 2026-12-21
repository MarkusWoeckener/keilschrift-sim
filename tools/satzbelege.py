"""Belegt die Wörter des Satzbaukastens an Oracc-Texten und schreibt web/atf/satzbelege.js.

Aufruf: py tools/satzbelege.py ORDNER
ORDNER enthält die Textsammlungen von https://oracc.museum.upenn.edu/json/ als ZIP:
  epsd2-admin-ur3, epsd2-royal (sumerisch), rimanum, obta, obabat-atletters, urap (altbabylonisch),
  obmc (altbabylonische Musterverträge der Schreiberschulen, sumerisch, für die Vertragsformeln).
Gespeichert werden nur die Zahl der Zeilen mit dem Wort und eine Fundstelle (CDLI-Nummer und Zeile), kein Text.
Braucht node für die Liste der gesuchten Wörter (web/satzbau-test.mjs --schluessel).
"""
import collections
import json
import multiprocessing
import pathlib
import re
import subprocess
import sys
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
SAMMLUNGEN = {'sux': ['epsd2-admin-ur3', 'epsd2-royal'], 'akk': ['rimanum', 'obta', 'obabat-atletters', 'urap', 'obmc']}
ASCII = str.maketrans({'š': 'sz', 'Š': 'SZ', 'ṣ': 's,', 'Ṣ': 'S,', 'ṭ': 't,', 'Ṭ': 'T,', 'ŋ': 'j', 'Ŋ': 'J', 'ḫ': 'h', 'Ḫ': 'H',
                       'ʾ': "'", **{chr(0x2080 + i): str(i) for i in range(10)}})


def worte(wort):
    """ASCII-ATF. uri₅{ki}ma und uri₅{ki}-ma gelten als gleich."""
    return re.sub(r'\}(?=[a-zA-Z])', '}-', wort.translate(ASCII))


def zeilen(knoten, ziel):
    if knoten.get('node') == 'd' and knoten.get('type') == 'line-start':
        ziel.append((knoten.get('label', ''), []))
    elif knoten.get('node') == 'l' and ziel:
        f = knoten.get('f', {})
        ziel[-1][1].append((worte(f.get('form', '')), worte(knoten.get('frag') or f.get('form', ''))))
    for kind in knoten.get('cdl', []):
        zeilen(kind, ziel)


def suche(auftrag):
    datei, namen, schluessel = auftrag
    index = collections.defaultdict(list)
    for key in schluessel:
        teile = worte(key).split(' ')
        index[teile[0]].append((key, teile))
    zahl, stelle = collections.Counter(), {}
    with zipfile.ZipFile(datei) as z:
        for name in namen:
            try:
                text = json.loads(z.read(name))
            except ValueError:
                continue
            ziel = []
            zeilen(text, ziel)
            nummer = name.rsplit('/', 1)[-1][:-5]
            for label, woerter in ziel:
                formen = [w[0] for w in woerter]
                # Wer ein Wort zweimal in einer Zeile hat, zählt einmal.
                gefunden = {}
                for i, form in enumerate(formen):
                    for key, teile in index.get(form, ()):
                        if formen[i:i + len(teile)] == teile:
                            heil = [w[1] for w in woerter[i:i + len(teile)]] == teile
                            gefunden[key] = gefunden.get(key, False) or heil
                for key, heil in gefunden.items():
                    zahl[key] += 1
                    # Beste Fundstelle: unbeschädigt, möglichst kurze Zeile, dann kleinste Nummer.
                    # Zusammengesetzte Texte (Q…) nur, wenn keine Tafel (P…) da ist.
                    guete = (not heil, nummer[0] != 'P', len(formen), nummer, label)
                    if key not in stelle or guete < stelle[key]:
                        stelle[key] = guete
    return zahl, stelle


def main():
    ordner = pathlib.Path(sys.argv[1])
    schluessel = json.loads(subprocess.run(['node', str(ROOT / 'web' / 'satzbau-test.mjs'), '--schluessel'],
                                           check=True, capture_output=True, encoding='utf-8').stdout)
    ergebnis = {}
    with multiprocessing.Pool() as pool:
        for sprache, sammlungen in SAMMLUNGEN.items():
            auftraege = []
            for s in sammlungen:
                datei = ordner / (s + '.zip')
                with zipfile.ZipFile(datei) as z:
                    namen = [n for n in z.namelist() if '/corpusjson/' in n and n.endswith('.json')]
                auftraege += [(datei, namen[i:i + 400], schluessel[sprache]) for i in range(0, len(namen), 400)]
            zahl, stelle = collections.Counter(), {}
            for z, s in pool.imap_unordered(suche, auftraege):
                zahl.update(z)
                for key, guete in s.items():
                    if key not in stelle or guete < stelle[key]:
                        stelle[key] = guete
            ergebnis[sprache] = {k: [zahl[k], stelle[k][3] + ' ' + stelle[k][4]] for k in sorted(zahl)}
            fehlt = [k for k in schluessel[sprache] if k not in zahl]
            print(sprache, len(zahl), 'belegt, ohne Beleg:', ', '.join(fehlt))
    kopf = ("'use strict';\n// Erzeugt mit tools/satzbelege.py aus Oracc-Textsammlungen (" +
            '; '.join(', '.join(s) for s in SAMMLUNGEN.values()) + ").\n"
            "// Schreibung → [Zahl der Zeilen, Fundstelle (CDLI- oder Oracc-Nummer und Zeile)]. Enthält keine Texte.\nconst SatzBelege=")
    (ROOT / 'web' / 'atf' / 'satzbelege.js').write_text(
        kopf + json.dumps(ergebnis, ensure_ascii=False, indent=0).replace('[\n', '[').replace(',\n"P', ',"P').replace(',\n"Q', ',"Q').replace('"\n]', '"]') + ';\n',
        encoding='utf-8', newline='\n')


if __name__ == '__main__':
    main()
