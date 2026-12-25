# Ton an echten Scans eingestellt (Dezember 2026)

Der Ton der Schreib-App ist an 3D-Scans gemessener Abdrücke eingestellt. Dieser Ordner enthält die Messprogramme und das Ergebnis, aber keine Scandaten. Nichts davon wird mit der App ausgeliefert.

## Quellen

- **Frische Abdrücke:** 42 Schreibversuche, nach jedem Keil neu gescannt. Bullenkamp, Ahlborn, Linsel, Homburg, Wollny, Mara, [doi.org/10.5281/zenodo.20608307](https://doi.org/10.5281/zenodo.20608307), CC BY 4.0. Geschrieben wurde mit einem Holzgriffel in **Plastilin, nicht in Ton**.
- **Alte Tafel:** HS 1174, [doi.org/10.5281/zenodo.6506560](https://doi.org/10.5281/zenodo.6506560), CC BY 4.0. Sie dient nur dem Vergleich von Kanten und Abnutzung, weil hier kein Vorher-Zustand vorliegt.
- **Tafelmaße:** Offene Daten des Metropolitan Museum of Art (Collection API) und Robson, SCIAMVS 5, für die Schultafeln aus Kisch.

## Vorgehen

Vorher- und Nachher-Scan ergeben je Keil die Verformung. In den Abdruck wird ein Griffel aus drei Ebenen eingepasst. Derselbe Griffel drückt dann in der Simulation in denselben Vorher-Zustand. Von 122 gemessenen Keilen ließen sich 74 gut einpassen: 35 freie, 39 neben anderen. An 16 davon wurde eingestellt, die übrigen 58 sind die Gegenprobe.

## Ergebnis der Gegenprobe

Fehler: mittlere Abweichung außerhalb des Abdrucks, geteilt durch die Keiltiefe. Übereinstimmung: Korrelation der Verformung mit dem Scan. Angegeben ist jeweils der Median.

| Verfahren | frei: Fehler | frei: Übereinstimmung | Nachbarn: Fehler | Nachbarn: Übereinstimmung |
|---|---|---|---|---|
| Ganz ohne Verdrängung | 0,0410 | – | 0,0931 | – |
| Tonsimulation bisher | 0,0492 | 0,33 | 0,0752 | 0,50 |
| Tonsimulation neu | 0,0381 | 0,61 | 0,0600 | 0,74 |
| Höhenfeld bisher | 0,0443 | 0,52 | 0,0768 | 0,35 |
| Höhenfeld neu | 0,0372 | 0,71 | 0,0675 | 0,68 |

Die Tonsimulation wurde mit `sim.cpp` gemessen, einem Nachbau des Rechenkerns für die CPU. Das Höhenfeld lief mit dem Quelltext der App.

- **Gitter:** Das feste Gitter von 0,2 mm war für flache Keile zu grob. Es wächst jetzt mit der Tiefe.
- **Reibung:** Der Ton haftet am Griffel und wird mit in die Tiefe gezogen (Reibwert 1).
- **Bleibende Verdichtung:** Frischer Ton gibt unter Druck nach. Neben alten Abdrücken ist er schon fester.
- **Wülste:** Der Wulst freier Keile hat weiterhin etwa das 1,4- bis 1,5-Fache des echten Volumens.

## Alter und Abnutzung

Auf HS 1174 sind die Kanten der Keile etwa so rund wie frische Kanten, die um zusätzlich rund 0,08 mm geglättet sind. Der Grund ist so scharf wie frisch. Der Ton der App ist deshalb nicht an der alten Tafel eingestellt, sonst würde Abnutzung als Materialverhalten gelten. Hochgezogene Grate am Rand zeigen beide Scans nicht, die App erzeugt sie deshalb nicht.

## Tafelgrößen

| App | Maß in mm | Anhalt |
|---|---|---|
| Quittung | 36 × 38 | Ur-III-Quittungen im Met: Median 36 × 39 |
| Liste | 40 × 64 | Rationslisten im Met: 64 × 39, 67 × 41, 57 × 40 |
| Schultafel | 46 × 78 | Schultafeln aus Kisch, Typ III: etwa 70–84 × 41–49 |
| Brief | 52 × 92 | Altbabylonischer Privatbrief im Met, Objekt 321706: 92 × 52 |

## Grenzen

- Plastilin ist nicht Ton. Fließgrenze und Rückfederung echten feuchten Tons sind damit nicht bestimmt.
- Die Kantenrundung (Radius im Scan 0,445 mm, in der App 0,345 mm) liegt im Bereich der Scannerauflösung und wurde nicht nachgestellt.
- Feuchte und Trocknung sind nicht nachgebildet.

## Nachrechnen

Alle Programme laufen im selben Arbeitsordner außerhalb des Repositorys. Nötig sind Python mit NumPy, SciPy, OpenCV und Pillow, ein C++-Compiler mit OpenMP und Node.js. `cd.py` liest das Inhaltsverzeichnis des Zenodo-Archivs aus dessen Ende (`tail.bin`), damit nicht das ganze Archiv geladen werden muss.

1. `cd.py`, `hol.py <Serie>`: Inhaltsverzeichnis lesen, Scans einer Serie laden.
2. `ras.py <Serie>`, `frei.py`: Höhenkarten und Keile finden. `alt.py` vergleicht mit HS 1174.
3. `keile.py`, `fit.py`: Ausschnitte bilden, Griffel einpassen.
4. `g++ -O3 -fopenmp sim.cpp -o sim`, dann `wert.py "<Werte>"`: Tonsimulation gegen die Gegenprobe. `h` ist hier ein festes Gitter. `hoehenfeld.mjs` macht dasselbe mit dem Höhenfeld der App.
5. `bild.py`: Vergleichsbild. `met.py`, `met-auswertung.py`: Tafelmaße.
