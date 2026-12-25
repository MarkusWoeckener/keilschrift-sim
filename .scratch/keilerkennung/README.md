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

## Zweite Runde: echte Tafeln im Training

Aus MaiCuBeDa (51 Tafelseiten, 6.206 eingezeichnete Keile, davon 4.651 in rekonstruierbaren Bildteilen) setzt `tafelseiten.py` die Seiten wieder zusammen. `echtdaten.py` rechnet aus der Darstellung eine Oberfläche zurück (an HS 1174 mit dem echten 3D-Modell verglichen: Korrelation 0,84) und beleuchtet sie wie die Simulation. 29 Seiten zum Lernen, 5 für die Schwelle, 10 Seiten (1.314 Keile, eigene Tafeln) nur zum Messen. Beide Netze setzen auf der ersten Runde auf und lernen 2.200 Schritte weiter, einmal nur mit Simulation (`foto_sim`), einmal zur Hälfte mit echten Tafeln (`*_real`).

| Aufnahme und Training | 10 unbekannte Tafelseiten: gefunden / falsche Funde | HS 1174, echter 3D-Scan: von 99 / Funde |
|---|---|---|
| ein Foto, erste Runde | 49 % / 48 % | 43 / 59 |
| ein Foto, länger simuliert | 53 % / 48 % | 48 / 68 |
| ein Foto, mit echten Tafeln | 63 % / 39 % | 62 / 86 |
| vier Fotos, erste Runde | 58 % / 47 % | 63 / 88 |
| vier Fotos, mit echten Tafeln | 71 % / 31 % | 74 / 93 |
| Tiefe, erste Runde | 55 % / 47 % | 58 / 86 |
| Tiefe, mit echten Tafeln | 69 % / 29 % | 71 / 87 |

Die Fotos sind berechnet, der Maßstab je Tafelseite ist vorgegeben.

**Am echten Haustier-Foto hilft das nicht** (Maßstab 0,316): erste Runde 18 von 45 bei 37 Funden, länger simuliert 20 bei 35, mit echten Tafeln 23 bei 54. Unter den 40 sichersten Funden sind es 21, 22 und 18. Vermutung: andere Schrift und anderes Licht als bei den Ur-III-Tafeln, geprüft ist das nicht.

**Mit bekanntem Text** (`messen-varianten.py foto_sim`) stimmen bei Maßstab 0,316 mit der Schriftform 30 von 45 (45 Funde), mit Schrift und Varianten 31 (44 Funde), davon 30 unter den 36 bestätigten. Bei Maßstab 0,37 sind es 25 und 28. Das ist etwa so gut wie Claude nach Augenschein (30 bei 41). Es bleibt ein einziges Foto.

## Dritte Runde: drei weitere echte Tafelfotos

Drei gemeinfreie Fotos des Metropolitan Museum (Ur III, 11.217.12, .19 und .21), 239 Keile nach Augenschein vermessen, siehe `met/README.md`. Die Fotos kamen weder beim Lernen noch bei der Wahl der Schwelle vor. `messen-met.py`, ohne bekannten Text, Maßstab aus der mittleren Keillänge:

| Netz | gefunden | falsche Funde | gleich viele Funde wie Keile | je Tafel (von 65 / 99 / 75) |
|---|---|---|---|---|
| erste Runde | 63 % | 37 % | 64 % | 44 / 55 / 52 |
| länger simuliert | 66 % | 40 % | 63 % | 50 / 54 / 53 |
| mit echten Tafeln | **81 %** | **26 %** | **76 %** | 51 / 74 / 68 |

Zufällig verschobene Funde treffen gut ein Zehntel bis ein Sechstel. Bei 20 % kleinerem oder 25 % größerem Maßstab bleibt die Reihenfolge gleich (mit echten Tafeln 79 und 77 %). Echte Tafeln im Training helfen also auf echten Fotos aus derselben Zeit wie die Trainingstafeln. Beim Haustier-Foto war das nicht so.

**Vierte Tafel mit hoch aufgelöstem Foto** (60.172, Vorderseite, Tafel rund 1.400 Pixel breit, 100 Keile, dazu 15 verwittert): erste Runde 31 von 100 bei 81 Funden, länger simuliert 30 bei 83, mit echten Tafeln 51 bei 77, Zufall 8 bis 11. Die Reihenfolge der Netze bleibt, das Ergebnis ist aber deutlich schlechter als auf den drei Schwarz-Weiß-Fotos. An der Auflösung liegt es nicht, die Netze rechnen alle Fotos auf dieselbe Keilgröße herunter. Kehrt man hell und dunkel um, stimmen 64 statt 55 (Ausschnitt um die Tafel, 88 und 84 Funde). Die Vermutung, es liege an der Lichtrichtung, hat sich in der vierten Runde nicht bestätigt. Dazu kommt die fleckige Oberfläche. Über alle vier Tafeln: 72 % gefunden, 28 % falsch mit echten Tafeln, 55 % und 45 % länger simuliert.

Grenzen: vier Tafeln, alle Ur III, Verwaltungstexte. Die Vermessung ist nicht von einer Fachperson geprüft. 47 Keile an verwitterten Stellen zählen nicht mit. Die ersten drei Fotos sind nur rund 800 Pixel breit, mehr gibt das Museum nicht heraus.

## Vierte Runde: vielfältigeres Licht im Training

Anlass war 60.172. Beim Nachsehen zeigte sich: Das Licht kam im Training schon immer aus zufälligen Richtungen, und `foto_real` ist auf sechs beleuchteten Testseiten aus acht Richtungen ähnlich gut (62 bis 71 % gefunden). Neu sind deshalb mehrere Lampen, weiche Schatten, ausgebrannte Lichter (`licht`) und zusätzlich fleckige Oberfläche (`flecken`). `kontrolle` lernt gleich lange mit der alten Beleuchtung. Alle drei setzen auf `foto_real` auf, 1.500 Schritte, Schwelle 0,25 von den Prüfseiten.

Zur Kontrolle ist eine fünfte Tafel vermessen (86.11.248a, Rückseite, 105 Keile, dazu 9 verwittert), bevor ein Ergebnis darauf zu sehen war.

| Netz | 11.217.12 (65) | 11.217.19 (99) | 11.217.21 (75) | 60.172 (100) | 86.11.248a (105) | zusammen gefunden / falsch |
|---|---|---|---|---|---|---|
| länger simuliert | 50 | 54 | 53 | 30 | 67 | 57 % / 45 % |
| `foto_real` (bisher) | 51 | 74 | 68 | 51 | 71 | 71 % / 28 % |
| `kontrolle` | 49 | 75 | 64 | 59 | 73 | 72 % / 29 % |
| `licht` | 49 | 72 | 58 | 49 | 74 | 68 % / 29 % |
| `flecken` | 50 | 72 | 62 | 48 | 74 | 69 % / 29 % |

**Vielfältigeres Licht hilft nicht.** Auch auf den Testseiten ist kein Gewinn zu sehen (62 bis 66 % gefunden, 36 bis 39 % falsch). Die Unterschiede zwischen den vier Netzen mit echten Tafeln sind klein, bei einem Durchlauf je Netz kann das Zufall sein. Dass `kontrolle` auf 60.172 mehr findet, ist deshalb kein Beleg. Warum 60.172 schwer ist, bleibt offen. Am Farbfoto allein liegt es nicht, 86.11.248a ist auch eines. Empfehlung: `foto_real` behalten.

## Ablauf

Python mit torch, numpy, scipy, opencv. Der Arbeitsordner steht in `KEIL_ARBEIT` (sonst `/tmp/w`).

1. `node tafeln.cjs $KEIL_ARBEIT/tr1 1 900 0`, ebenso tr2 bis tr4 mit Startwert 2 bis 4, dann `node tafeln.cjs $KEIL_ARBEIT/te 99 200 1`
2. `python lern.py foto 1800`, ebenso `licht4` und `tiefe` (je knapp 30 Minuten auf einem Prozessorkern)
3. `python messen-simulation.py foto` nennt die Schwelle für die weiteren Messungen (foto 0,30, licht4 0,35, tiefe 0,40)
4. `python scan.py <HS_1174>`, dann `python messen-scan.py foto 0.30 licht4 0.35 tiefe 0.40`
5. `python messen-foto.py foto.pt 0.30 zeilen.png`
6. `python foto-varianten.py zeilen.png $KEIL_ARBEIT/schrift.json schrift`, ebenso fremd, beide und eigen, dann `python messen-varianten.py`
7. Zweite Runde: `python tafelseiten.py MaiCuBeDa_Annotations_Mixed.zip`, `python lern-echt.py foto real 2200` (ebenso `foto sim`, `licht4 real`, `tiefe real`, je rund 40 Minuten, überschreibt vorhandene Netze gleichen Namens), `python messen-echt.py foto,foto_sim,foto_real 4 zeilen.png`, `python messen-varianten.py foto_sim`
8. Dritte Runde: `python messen-met.py <Fotoordner>`, dann `python bild-met.py <Fotoordner> <Zielordner>` (Ergebnisbilder) und `python pruefblatt.py <Fotoordner> <Zielordner>` (Prüfblätter als PDF, braucht matplotlib)
9. Vierte Runde: `python lern-licht.py kontrolle 1500` (ebenso `licht`, `flecken`, je rund 25 Minuten), `python messen-licht.py foto_licht`, `python messen-met.py <Fotoordner> foto_licht:0.25`

## Daten

- HS 1174 mit 99 Keilannotationen: [Zenodo 6506560](https://doi.org/10.5281/zenodo.6506560), CC BY 4.0. Nicht im Repository.
- MaiCuBeDa (doi 10.11588/data/QSNIQ2), CC BY-SA 4.0, je Darstellungsart 3 GB. heidata.uni-heidelberg.de sperrt KI-Dienste in der robots.txt, Markus hat die Datei `MaiCuBeDa_Annotations_Mixed.zip` selbst geladen und bereitgestellt. Nicht im Repository. Wer Netze oder Bilder daraus weitergibt, nennt die Quelle.
- Das Haustier-Foto ist ein Museumsfoto und bleibt außerhalb des Repositorys.
