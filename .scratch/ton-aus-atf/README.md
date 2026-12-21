# Prototyp: Tafel aus ATF schreiben lassen

Die Seite liest einen ATF-Text und drückt ihn Keil für Keil mit den Tonmodellen der App (Höhenfeld oder MPM auf der Grafikkarte) in eine eigene, passend große Tafel. Kein Teil der App, Einbau ist nicht entschieden.

- `Prototyp.html` direkt öffnen oder mit `node bauen.mjs [Ziel]` als Einzeldatei bauen.
- `node ableiten.mjs` erzeugt `keile.js`: Lage, Richtung, Länge und Kopfbreite jedes Keils aus den Umrissen von CuneiformNA. Alle 466 Zeichen der Schrift sind zu mindestens 95 % ihrer Fläche durch Keile erklärt.
- `node plan-test.mjs` prüft Keildaten und Schreibpläne ohne Browser.

## Befund

- **Neuassyrisch:** Die Keile lassen sich vollautomatisch ableiten, weil die Schrift jeden Keilkopf als Dreieck mit Loch zeichnet.
- **Altbabylonisch:** `node ableiten.mjs ob` ist ein Versuch. In CuneiformOB sind Umrisse verschmolzen, dichte Zeichen (KA, NA, GA, LI) bekommen falsche Keile. Die Deckung merkt das nicht, sie zählt nur fehlende Fläche. Brauchbar sind bisher die sechs am Foto vermessenen Haustier-Zeichen.
- **Reihenfolge:** Angenommen ist waagerecht, schräg und Winkelhaken, senkrecht. Belegt ist nur für *udu*, dass die Senkrechten über den Waagerechten liegen.
- **Griffel:** Die App kennt fünf feste Drehungen. Hier dreht der Griffel frei, Winkel und Tiefe folgen aus Länge und Kopfbreite.
- **AŠ** (*ina*, *aš*, *rum*) fehlt in der Zeichenliste auf main, `plan.js` ergänzt es bis zur Korrektur von Hand.

`keile.js` ist aus CuneiformNA abgeleitet (Copyright 2008 Steve Tinney) und steht wie die Schrift unter der SIL Open Font License 1.1, siehe `web/schriften/OFL.txt`.
