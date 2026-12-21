# Prototyp: Tafel aus ATF schreiben lassen

Die Seite liest einen ATF-Text und drückt ihn Keil für Keil mit den Tonmodellen der App (Höhenfeld oder MPM auf der Grafikkarte) in eine eigene, passend große Tafel. Kein Teil der App, Einbau ist nicht entschieden.

- `Prototyp.html` direkt öffnen oder mit `node bauen.mjs [Ziel]` als Einzeldatei bauen.
- `node ableiten.mjs` erzeugt `keile.js`: Lage, Richtung, Länge und Kopfbreite jedes Keils aus den Umrissen von CuneiformNA (466 Zeichen) und CuneiformOB (982 Zeichen).
- `python3 foto-versuch.py zeilen.png` testet die Erkennung direkt im Tafelfoto (braucht numpy, scipy, Pillow).
- `python3 foto-atf.py zeilen.png ergebnis.json` legt die Zeichenformen aus dem ATF aufs Foto (braucht zusätzlich opencv), `python3 foto-messen.py ergebnis.json` misst das Ergebnis nach.
- `node plan-test.mjs` prüft Keildaten und Schreibpläne ohne Browser.

## Befund

- **Neuassyrisch:** Die Keile lassen sich vollautomatisch ableiten, weil die Schrift jeden Keilkopf als Dreieck mit Loch zeichnet.
- **Altbabylonisch:** Die Umrisse benachbarter Keile sind verschmolzen, aber jeder Kopf behält ein kleines dreieckiges Loch. Das Programm vergleicht jedes Loch mit Köpfen freistehender Keile derselben Schrift und folgt dann dem Schaft. Zweifelhafte Köpfe zählen nur, wenn sie sonst unerklärte Fläche erklären. 943 der 982 Zeichen sind zu mindestens 95 % ihrer Fläche erklärt (erste Fassung: 854). Einige häufige Zeichen (GA, DA, IŠ, KA, URU, TAR, geš'u) sind von Hand korrigiert, siehe `VON_HAND`. Alle Zeichen wurden einmal in der Übersicht und 72 häufige einzeln angesehen. Offen sind vor allem seltene Zeichen mit winzigen eingeschriebenen Keilen. Die Deckung misst nur fehlende, nicht falsche Keile.
- **Tafelfoto:** Ohne Vorwissen fand ein einfacher Schablonenabgleich nur 10 der 45 von Hand vermessenen Keile, bei 60 Fehlfunden. Risse, Verwitterung und Überdeckungen sehen aus wie Keile.
- **Tafelfoto mit ATF:** Der Text gibt die Zeichen vor, `keile.js` die Startlage (`foto-atf.py`, Vergleich mit der Handmessung in `foto-messen.py`). Zeilen, Lichtrichtung und Zeichenlage findet das Programm allein: Die Mitte aller 10 Zeichen liegt im richtigen Zeichenfeld. Von den 45 Keilen trifft es 22 (stufenloses Nachziehen: 19), rund die Hälfte der Funde ist falsch. Die bloße Startlage trifft schon 18, zufällig verschobene Zeichen 8. Die Ähnlichkeit mit dem Foto trennt richtige kaum von falschen Funden (AUC 0,50 bis 0,65), das Programm kann sich also nicht selbst kontrollieren. Formen, die Claude am Foto der zweiten Tafel ablas, halfen nicht (`parallel`, 14 Treffer). An der zweiten Tafel gibt es keine Handmessung, nach Augenschein sind dort gut die Hälfte der 47 Funde brauchbar. Hauptgrund: Der Schreiber setzt andere Keile als die Schrift, etwa 5 statt 6 bei *udu* und 7 statt 13 bei *ga*. Ein sauberer Test, ob Claude Keile nach Augenschein vermessen kann, steht aus, weil die Handmaße in dieser Sitzung schon sichtbar waren.
- **Reihenfolge:** Angenommen ist waagerecht, schräg und Winkelhaken, senkrecht. Belegt ist nur für *udu*, dass die Senkrechten über den Waagerechten liegen.
- **Griffel:** Die App kennt fünf feste Drehungen. Hier dreht der Griffel frei, Winkel und Tiefe folgen aus Länge und Kopfbreite.
- **AŠ** (*ina*, *aš*, *rum*) fehlt in der Zeichenliste auf main, `plan.js` ergänzt es bis zur Korrektur von Hand.

`keile.js` ist aus CuneiformNA (Copyright 2008 Steve Tinney) und CuneiformOB (Copyright 2009 Steve Tinney) abgeleitet und steht wie die Schriften unter der SIL Open Font License 1.1, siehe `web/schriften/OFL.txt`.
