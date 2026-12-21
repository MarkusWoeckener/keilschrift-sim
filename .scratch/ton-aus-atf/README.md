# Prototyp: Tafel aus ATF schreiben lassen

Die Seite liest einen ATF-Text und drückt ihn Keil für Keil mit den Tonmodellen der App (Höhenfeld oder MPM auf der Grafikkarte) in eine eigene, passend große Tafel. Kein Teil der App, Einbau ist nicht entschieden.

- `Prototyp.html` direkt öffnen oder mit `node bauen.mjs [Ziel]` als Einzeldatei bauen.
- `node ableiten.mjs` erzeugt `keile.js`: Lage, Richtung, Länge und Kopfbreite jedes Keils aus den Umrissen von CuneiformNA (466 Zeichen) und CuneiformOB (982 Zeichen).
- `python3 foto-versuch.py zeilen.png` testet die Erkennung direkt im Tafelfoto (braucht numpy, scipy, Pillow).
- `node plan-test.mjs` prüft Keildaten und Schreibpläne ohne Browser.

## Befund

- **Neuassyrisch:** Die Keile lassen sich vollautomatisch ableiten, weil die Schrift jeden Keilkopf als Dreieck mit Loch zeichnet.
- **Altbabylonisch:** Die Umrisse benachbarter Keile sind verschmolzen, aber jeder Kopf behält ein kleines dreieckiges Loch. Das Programm vergleicht jedes Loch mit Köpfen freistehender Keile derselben Schrift und folgt dann dem Schaft. Zweifelhafte Köpfe zählen nur, wenn sie sonst unerklärte Fläche erklären. 943 der 982 Zeichen sind zu mindestens 95 % ihrer Fläche erklärt (erste Fassung: 854). Einige häufige Zeichen (GA, DA, IŠ, KA, URU, TAR, geš'u) sind von Hand korrigiert, siehe `VON_HAND`. Alle Zeichen wurden einmal in der Übersicht und 72 häufige einzeln angesehen. Offen sind vor allem seltene Zeichen mit winzigen eingeschriebenen Keilen. Die Deckung misst nur fehlende, nicht falsche Keile.
- **Tafelfoto:** Ohne Vorwissen fand ein einfacher Schablonenabgleich nur 10 der 45 von Hand vermessenen Keile, bei 60 Fehlfunden. Risse, Verwitterung und Überdeckungen sehen aus wie Keile. Aussichtsreicher wäre: ATF nennt das Zeichen, die abgeleitete Zeichenform liefert die Startlage, das Programm passt sie ans Foto an, ein Mensch bestätigt. Das ist nicht gebaut.
- **Reihenfolge:** Angenommen ist waagerecht, schräg und Winkelhaken, senkrecht. Belegt ist nur für *udu*, dass die Senkrechten über den Waagerechten liegen.
- **Griffel:** Die App kennt fünf feste Drehungen. Hier dreht der Griffel frei, Winkel und Tiefe folgen aus Länge und Kopfbreite.
- **AŠ** (*ina*, *aš*, *rum*) fehlt in der Zeichenliste auf main, `plan.js` ergänzt es bis zur Korrektur von Hand.

`keile.js` ist aus CuneiformNA (Copyright 2008 Steve Tinney) und CuneiformOB (Copyright 2009 Steve Tinney) abgeleitet und steht wie die Schriften unter der SIL Open Font License 1.1, siehe `web/schriften/OFL.txt`.
