# Erste Fassung · Frei Keilschrift schreiben

**Planung abgeschlossen am 6. Dezember 2026.** Markus kann auf seinem Windows-PC eine sumerische Schreibübung aus Nippur Wort für Wort oder aus dem Gedächtnis in eine virtuelle Tontafel drücken. Er entscheidet selbst über Positionen, Abstände und Zeilenumbrüche. Die historische Vorlage ist beim Schreiben ein zuschaltbares Nachschlagewerk.

## Schreibtafel und Ton

Die Web-App läuft lokal auf Windows mit Three.js. In der Draufsicht folgt der Griffel der Maus. Ein Klick setzt genau einen Abdruck. Eine zuschaltbare, kontrastreiche Umrissvorschau zeigt vor dem Klick Position, Richtung und Größe. Die Prüfansicht zeigt dieselbe Tafel frei drehbar unter Streiflicht. Die Rückkehr zur Draufsicht erlaubt das Weiterschreiben an derselben Tafel. Tafel und Vorlage haben voneinander unabhängige Vergrößerungen.

Grundlage sind in Blender beurteilte und vorberechnete simulierte Reliefstempel aus demselben Schilfgriffel. Die drei Grundformen sind waagerechter Keil, senkrechter Keil und Winkelhaken. Für das Übungsrepertoire werden die vorberechneten Formen gedreht und skaliert. Jeder Abdruck hat eine feste Form und Tiefe. Wo Vertiefungen einander überdecken, bleibt je Oberflächenpunkt die tiefere Stelle. Damit hängt die Vertiefung zweier gleichermaßen platzierter Keile nicht von ihrer Reihenfolge ab.

## Haltung und Größe

Die sechs Zeichen der Übung ergeben zehn feste Varianten. Die erste Betätigung einer anderen Haltung ruft deren zuletzt benutzte Variante auf. Jeder weitere einzelne Tastendruck auf die aktive Haltung wählt die nächste Variante, nach der letzten wieder die erste. Aktive Haltung und Größe sind lesbar benannt. Die Zielmaße stammen aus dem Foto und beschreiben relative Formen. Sie stehen mit den zugehörigen Zeichen in der [Auswertung der Abdrücke](../../web/haustiere/Auswertung.html).

| Taste | Richtung oder Form | Varianten in Schaltreihenfolge |
| --- | --- | --- |
| A | waagerecht nach rechts | kurz, mittel, lang |
| S | senkrecht nach unten | kurz, lang |
| D | Winkelhaken | kompakt |
| F | schräg nach rechts unten | kurz, mittel, lang |
| E | schräg nach rechts oben | eine Größe (mittel) |

## Vorlage und historische Grundlage

Beim Öffnen der Vorlage stehen die drei Wörter der altbabylonischen Nippurer Schultafel **UM 29-16-294** an erster Stelle. Die sechs Einzelzeichen sind von dort direkt erreichbar. Das Öffnen, Ausblenden oder Wechseln der Vorlage verändert die Schreibtafel nicht.

| Zeile auf der Vorderseite | Wort in Umschrift | Bedeutung in der Vorlage |
| --- | --- | --- |
| 2 | udu ad₄ | Lahmes Schaf |
| 3 | udu ku₅-ku₅-ra₂ | Schaf mit verkürzten Gliedmaßen |
| 4 | udu ri-ri-ga | Verendetes Schaf |

Jedes Wort und jedes der sechs Zeichen **udu, ad₄, ku₅, ra₂, ri, ga** lässt sich als Originalfoto oder kontrastreiche Umzeichnung betrachten. Beide Darstellungen sind vergrößerbar. In der Umzeichnung kann Markus einzelne Keile gezielt hervorheben und die Hervorhebung wieder ausschalten.

Die Einzelzeichenansicht öffnet den am besten lesbaren Beleg mit seiner Umzeichnung. „Weitere Belege“ erschließt die Wiederholungen. Für **udu** ist Zeile 2 der Hauptbeleg, für **ku₅** das erste Vorkommen in Zeile 3 und für **ri** das erste in Zeile 4. Die drei übrigen Zeichen kommen im gewählten Ausschnitt je einmal vor. Bei unsicheren Konturen gilt zuerst der Vergleich innerhalb derselben Tafel, danach der altbabylonische Nippurer Parallelbeleg **UM 29-16-571**, Vorderseite I 17–19. Ergänzte Konturen erscheinen gestrichelt. Die Quelle ist am Bild nachvollziehbar. [Fotobefund, Umzeichnungen und Quellen](../../web/haustiere/Auswertung.html)

## Lokales Speichern und Korrigieren

Die App speichert die aktuelle Tafel automatisch auf dem PC. Beim nächsten Start sind die Abdrücke sowie der Undo- und Redo-Verlauf wieder verfügbar, einschließlich der Stelle, an der Markus den Verlauf zuletzt verlassen hat. Ein Undo nimmt einen gesetzten Keil zurück. „Tafel leeren“ ist ebenfalls genau ein Schritt und lässt sich mit einem Undo vollständig rückgängig machen. Ein neuer Abdruck nach Undo beginnt an dieser Stelle einen neuen Verlauf. Die Vorlage steuert weder Tafelwechsel noch Lernfortschritt.

## Lesbarkeit

Die zum Schreiben und Nachschlagen benötigten Bedienelemente sind groß, kontrastreich und mit Text beschriftet. Auswahl und Tastaturfokus sind sichtbar. Auch bei vergrößerter Anzeige bleiben Tafel, Vorlagensteuerung und Bearbeitung erreichbar. Die Hervorhebung lässt die Unterscheidung von beobachteten und ergänzten Kanten erkennen.

## Nachweis aus der Planung

N5147 diente zur Beurteilung der drei Grundformen und der [benachbarten und überlappenden Keile](../../web/nachweis/Messung.json). Für die Haustierübung liegt eine [Nachschrift von Zeile 3](../../web/nachweis/UM-Z3-Relief.png) vor. Markus hat die Schreibprobe selbst getestet und positiv beurteilt. Die zwei ku₅ sind unterscheidbar. Ihre Schäfte gehen auf dem Original stärker ineinander über. Die historische Eindringtiefe lässt sich aus dem einzelnen Foto nicht bestimmen. Der [technische Test am Prototyp](../../web/nachweis/UM-Schreibtest.log) belegt 15 gesetzte Keile in der Nachschrift und zehn unterscheidbare Stempel im Variantenvergleich.

## Später

Die Erprobung zusätzlicher Tonverdrängung, eine automatische Platzierungs- oder Ausrichtungshilfe, weitere Zeichenbestände, Übungen und Sprachen sowie eine online teilbare Fassung sind mögliche spätere Arbeiten. Für die erste Fassung genügen feste Varianten und vorberechnete Stempel. Stufenlose Steuerung von Druck oder Winkel und eine laufende Tonsimulation sind dafür nicht erforderlich.

## Entwicklungstickets

Vorhandene Stempel, Webfunktionen, Bildausschnitte und Prüffälle dienen als Ausgangspunkt. Die Entwicklung prüft sie am normalen Einstieg der ersten Fassung und übernimmt geeignete Teile. Der aktuelle Bearbeitungsstand und die Abhängigkeiten stehen in den [GitHub-Issues](https://github.com/MarkusWoeckener/keilschrift-sim/issues). Die folgenden Dateien dokumentieren den Planungsstand.

1. [In die Tontafel schreiben und das Relief prüfen](issues/01-schreibtafel.md)
2. [Haltungen, Größen und Umrissvorschau bedienen](issues/02-griffel.md)
3. [Tafel samt Undo und Redo lokal wiederherstellen](issues/03-verlauf.md)
4. [Die drei Übungswörter neben der Tafel nachschlagen](issues/04-woerter.md)
5. [Einzelzeichen, Keile und weitere Belege vergleichen](issues/05-zeichen.md)
6. [Die erste Fassung lokal bereitstellen und als Ganzes abnehmen](issues/06-auslieferung.md)
