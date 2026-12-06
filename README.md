# Keilschrift-Simulation

Mit der Maus einen Griffel über eine dreidimensionale Tontafel führen, Keile frei in den Ton drücken und die eigene Schrift unter Streiflicht betrachten. Die Vorlagen stammen aus der altbabylonischen Schreibschule von Nippur. Die erste Übung umfasst drei sumerische Wörter und sechs Zeichen zum Thema Haustiere.

**Projektstand:** Die Planung der ersten Fassung ist abgeschlossen. Der enthaltene Prototyp erprobt das Schreibgefühl, zehn feste Abdruckvarianten und den Vergleich mit einer historischen Vorlage. Die Produktentwicklung wird in den [GitHub-Issues](https://github.com/MarkusWoeckener/keilschrift-sim/issues) verfolgt. [Spezifikation der ersten Fassung](.scratch/erste-fassung/spec.md)

![Im Prototyp frei geschriebene dritte Übungszeile als Tonrelief](web/nachweis/UM-Z3-Relief.png)

## Prototyp lokal starten

1. Dieses Repository klonen oder über **Code → Download ZIP** herunterladen und entpacken.
2. Im Projektordner **web/haustiere.html** in Microsoft Edge öffnen. Die Übung beginnt mit *udu ku₅-ku₅-ra₂*. Die **Umzeichnung** ist vollständig enthalten.
3. Über der Tafel die Maus bewegen und für jeden Abdruck einmal klicken. **A** wählt waagerecht, **S** senkrecht, **D** den Winkelhaken, **F** schräg rechts abwärts und **E** schräg rechts aufwärts. Dieselbe Taste erneut drücken, um zur nächsten Größe zu wechseln.
4. Unter **Streiflicht** die Tafel drehen. Am selben lokalen Einstieg und im selben Browserprofil bleiben Tafel und Bearbeitungsverlauf erhalten. Zum Schreiben genügen die mitgelieferten Webdateien.

### Originalfotos lokal ergänzen

Die hochauflösenden Tafelfotos liegen bei CDLI. Für die persönliche oder wissenschaftliche Nutzung kann das folgende Skript die drei Originalaufnahmen herunterladen und die fünf im Prototyp verwendeten Ausschnitte anlegen. Dafür einmalig Python 3 mit Pillow und Internetzugang verwenden. In einem Terminal im Projektordner ausführen:

```powershell
py -m pip install Pillow
py tools/vorlagen_laden.py
```

Anschließend die Übung neu laden. Originalfotos und Umzeichnungen lassen sich dann auch offline vergleichen. Die Veränderungen am Bild sind Ausschnitte und Vergrößerungen. Die Größen der virtuellen Keile sind Annäherungen an die Fotos.

Object UM 29-16-294. Courtesy of the Penn Museum. [Übungstafel bei CDLI](https://cdli.earth/artifacts/228735)

Object UM 29-16-571. Courtesy of the Penn Museum. [Vergleichstafel bei CDLI](https://cdli.earth/artifacts/228774)

Object N5147. Courtesy of the Penn Museum. [Tafel für den ersten Stempelversuch](https://cdli.earth/artifacts/230128)

Für die Museumsaufnahmen gelten die Bedingungen des [Penn Museum](https://www.penn.museum/about-collections/rights-and-permissions) und der [Cuneiform Digital Library Initiative](https://cdli.earth/terms-of-use).

## Projektaufbau

- [Web-App](web/) mit lokal eingebundenem Three.js, vorberechneten Reliefstempeln, Schreibübung und Versuchsprotokollen.
- [Griffel und Ton](vergleich/) mit Simulationscode, Blender-Ausgangsszene und gerenderten Einzelabdrücken.
- [Keilgruppe N5147](gruppe/) mit Blender-Skripten, Messdaten und der Kombination der Grundformen.
- [Planungsabschluss](.scratch/wayfinder/map.md) und [Entwicklungstickets auf GitHub](https://github.com/MarkusWoeckener/keilschrift-sim/issues).

Three.js wird unter der [beiliegenden MIT-Lizenz](web/vendor/Three-LICENSE.txt) verwendet. Für den eigenen Projektcode ist bisher keine gesonderte Nutzungslizenz festgelegt.
