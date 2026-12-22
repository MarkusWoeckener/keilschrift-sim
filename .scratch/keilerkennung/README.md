# Versuch: Keile auf Tafeln besser erkennen

Drei Wege im Vergleich, 22.12.2026. Kein Teil der App. Zählweise überall wie in `../ton-aus-atf/foto-messen.py`: Mitte höchstens 0,35 Keillängen daneben, Richtung unter 25°, Länge 0,5- bis 2-fach.

## Ergebnis

**Weg 1, bessere Aufnahmen** (ein kleines Netz je Aufnahmeart, gleiche Tafeln, gleiche Schäden, nur an der Simulation gelernt):

| Aufnahme | simulierte Tafeln (5.930 Keile): gefunden / falsche Funde | echter 3D-Scan HS 1174 (99 Keile): gefunden / falsche Funde |
|---|---|---|
| ein Foto, Licht unbekannt | 65 % / 22 % | 43 / 28 % |
| vier Fotos, Licht von vier Seiten | 82 % / 12 % | 63 / 29 % |
| Tiefe aus dem 3D-Scan | 80 % / 9 % | 53 / 26 % |

HS 1174 bei Maßstab 0,5, Mittel über 12 (Tiefe: 3) Aufnahmen. Zufällig verschobene Funde treffen 18 bis 25. Die Fotos sind aus dem 3D-Modell berechnet, es sind keine echten Fotos. Eine einzige Tafel, eine Anlernrunde je Aufnahmeart: Der Vorsprung vor dem Einzelfoto ist deutlich, der Unterschied zwischen vier Fotos und Tiefe nicht belastbar.

**Weg 2, Varianten je Zeichen** (Haustier-Foto, 45 Handmaße, ATF bekannt, Startlage ohne Nachziehen):

| Zeichenform | alle 45 | nur mehrfach vorkommende Zeichen (31) |
|---|---|---|
| Schrift (CuneiformOB/NA) | 18 | 13 |
| anderes Vorkommen derselben Tafel | 26 | 21 |
| Schrift und anderes Vorkommen | 23 | 18 |
| Handmaß desselben Vorkommens (Obergrenze) | 27 | 19 |

Die Varianten stammen vom selben Schreiber und derselben Tafel, das ist der günstigste Fall. Auch mit der exakten Form bleiben Fehler, weil dann die Lage im Foto falsch gefunden wird.

**Weg 3, an der Simulation anlernen:** Das Netz hat nie eine echte Tafel gesehen und bekommt keinen ATF-Text. Am Haustier-Foto findet es je nach Maßstab 15 bis 21 der 45 Keile bei 27 bis 50 Funden (Zufall 8 bis 10). Beim vorab festgelegten Maßstab 0,316 sind es 18 von 45 bei 37 Funden. Ohne ATF waren es bisher 10 von 45 bei 60 Fehlfunden.

**Weg 2 und 3 zusammen:** 27 von 45 bei 44 Funden (Maßstab 0,316) oder 25 bei 44 (0,37). Nimmt man nur Funde, die das Netz bestätigt, 24 bei 36. Zum Vergleich: Claude nach Augenschein 30 von 45 bei 41 Funden.

## Ablauf

Python mit torch, numpy, scipy, opencv. Der Arbeitsordner steht in `KEIL_ARBEIT` (sonst `/tmp/w`).

1. `node tafeln.cjs $KEIL_ARBEIT/tr1 1 900 0`, ebenso tr2 bis tr4 mit Startwert 2 bis 4, dann `node tafeln.cjs $KEIL_ARBEIT/te 99 200 1`
2. `python lern.py foto 1800`, ebenso `licht4` und `tiefe` (je knapp 30 Minuten auf einem Prozessorkern)
3. `python messen-simulation.py foto` nennt die Schwelle für die weiteren Messungen (foto 0,30, licht4 0,35, tiefe 0,40)
4. `python scan.py <HS_1174>`, dann `python messen-scan.py foto 0.30 licht4 0.35 tiefe 0.40`
5. `python messen-foto.py foto.pt 0.30 zeilen.png`
6. `python foto-varianten.py zeilen.png $KEIL_ARBEIT/schrift.json schrift`, ebenso fremd, beide und eigen, dann `python messen-varianten.py`

## Daten

- HS 1174 mit 99 Keilannotationen: [Zenodo 6506560](https://doi.org/10.5281/zenodo.6506560), CC BY 4.0. Nicht im Repository.
- MaiCuBeDa (doi 10.11588/data/QSNIQ2), CC BY-SA 4.0, je Darstellungsart 3 GB. Nicht geladen: heidata.uni-heidelberg.de sperrt KI-Dienste in der robots.txt, der Download müsste von Hand geschehen.
- Das Haustier-Foto ist ein Museumsfoto und bleibt außerhalb des Repositorys.
