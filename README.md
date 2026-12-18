# Keilschrift-Simulation

Mit der Maus einen Griffel über eine dreidimensionale Tontafel führen, Keile frei in den Ton drücken und die eigene Schrift unter Streiflicht betrachten. Die Vorlagen stammen aus der altbabylonischen Schreibschule von Nippur. Die erste Übung umfasst drei sumerische Wörter und sechs Zeichen zum Thema Haustiere.

Alle Vorlagen schreiben mit demselben Griffel: fünf Stellungen mit je einigen Eindrucktiefen, die Länge eines Keils folgt dem Griffelwinkel. Dazu kommen eine frei drehbare Tafel und eine unabhängig vergrößerbare Vorlage. Tafel und Bearbeitungsverlauf werden im Browser automatisch lokal gespeichert. [Spezifikation der ersten Fassung](.scratch/erste-fassung/spec.md)

![Drei frei geschriebene Wörter auf der Tafel im Streiflicht. Daneben die vergrößerbare Umzeichnung der vierten Zeile.](web/nachweis/Haustieruebung-Streiflicht.jpg)

## Als Einzeldatei auf jedem Computer

Die Schreib-App gibt es als **eine einzige HTML-Datei** (etwa 5 MB, davon 4 MB Keilschrift-Schriften), etwa als Anhang eines Release. Sie läuft offline durch Doppelklick in Edge oder Chrome unter Windows, macOS und Linux. Firefox und Safari sollten ebenfalls funktionieren, werden aber nicht regelmäßig geprüft. Ohne WebGPU rechnet die App automatisch mit dem Höhenfeld. Die Tafeln speichert der Browser, nicht die Datei: Auf einem anderen Computer oder in einem anderen Browser beginnt eine leere Tafel. Die Einzeldatei enthält keine Museumsfotos und schreibt deshalb mit den Umzeichnungen. Für Handy und Tablet ist die App nicht gedacht.

Die Datei entsteht mit `node tools/einzeldatei.mjs` als `dist/Keilschrift.html` (eigener Zielpfad und `--version 2.0.0` sind möglich). Das Skript bettet alle Skripte, das Stylesheet und die Umzeichnung ein und bricht ab, wenn noch ein Verweis auf eine Projektdatei übrig bleibt. `node web/pruefen.mjs --einzeldatei` baut sie in einen Testordner und prüft im Browser, dass sie keine weitere Datei lädt, beide Vorlagen mit Umzeichnung zeigt und eine Tafel nach dem Neuladen behält. Danach laufen auf ihr die ganze Bedienungsprüfung und die ATF-Prüfung mit den eingebetteten Schriften.

## Auf Windows einrichten und offline starten

1. Dieses Repository klonen oder über **Code → Download ZIP** herunterladen und in einen dauerhaften Ordner entpacken.
2. Die Originalfotos einmalig mit Internetverbindung einrichten (siehe unten). Sind die Fotos aus der Schreibprobe schon vorhanden, ist dieser Schritt erledigt.
3. **Keilschrift.html** im Projektordner mit Microsoft Edge öffnen. Ab jetzt funktioniert die vollständige Übung offline, auch nach einem Neustart. Die bisherige Datei **web/haustiere.html** führt im selben Ordner und Browserprofil zur selben gespeicherten Tafel.
4. Die Maus auf die Tafel bewegen und für jeden Abdruck einmal klicken. **A** wählt waagerecht, **S** senkrecht, **D** den Winkelhaken, **F** schräg rechts abwärts und **E** schräg rechts aufwärts. Dieselbe Taste erneut drücken, um zur nächsten Eindrucktiefe zu wechseln: Keile haben flach 0,2 mm, mittel 0,35 mm und tief 0,55 mm, der Winkelhaken flach 0,35 mm, mittel 0,5 mm und tief 0,65 mm. Beim Wechsel der Stellung bleibt deren zuletzt benutzte Tiefe erhalten.

Ohne Maus geht es ebenso: Mit **Tab** auf die Tafel wechseln, die Umrissvorschau mit den **Pfeiltasten** verschieben (mit **Umschalt** in größeren Schritten) und mit der **Leertaste** den Keil setzen.

Das **Mausrad** über der Tafel stellt beim Schreiben den **Griffelwinkel** ein, also wie steil der Griffel gegen die Tafel steht: eine Rastung ist 1°, nach vorn wird der Griffel steiler (kürzerer, tieferer Keil), nach hinten flacher (längerer Keil), im Bereich von 3° bis 60°. Ohne Einstellung gilt der Grundwinkel der Stellung, 11° für Keile und 43° für den Winkelhaken. Jede Stellung merkt sich ihren Winkel, auch über das Neuladen hinweg, und die Tastatur schreibt mit dem eingestellten Winkel. Die Anzeige unter den Stellungen nennt ihn, z. B. „A · mittel 0,35 mm (2 von 3) · 25°“, und Umrissvorschau und Griffel folgen sofort. **Umschalt + Mausrad** zoomt um den Punkt unter dem Mauszeiger, im Streiflicht zoomt das Mausrad auch ohne Umschalt. Touchpad-Schritte werden zu Rastungen gesammelt.

Der Abdruck wird live im Ton gerechnet: Ein neuer Keil verdrängt Ton und verformt benachbarte Abdrücke. Mit einer Grafikkarte, die WebGPU bietet, rechnet Edge eine Tonsimulation (Material-Point-Methode) und zeigt das Einsinken des Griffels. Ohne WebGPU rechnet das schnellere Höhenfeld mit Verdrängung. Die Zeile **Ton:** unter der Tafel nennt das Verfahren. Tafeln aus früheren Fassungen rechnet die App mit dem heutigen Griffel neu: Ihre damaligen Größen werden auf die nächstliegende Tiefe ihrer Stellung abgebildet, ihre Winkel bleiben. Sie können deshalb etwas anders aussehen als zuvor. Die Tafelstände liegen zusätzlich in der Browser-Datenbank (IndexedDB), damit das Laden großer Tafeln nicht alles neu rechnen muss. Im **Streiflicht** stellen **Ansicht zurücksetzen**, **0** oder **Pos1** Drehung, Neigung, Verschiebung und Zoom wieder her. **Als Bild speichern** lädt eine hochaufgelöste PNG-Draufsicht der ganzen Tafel im Streiflicht herunter. **Vorlage auf Tafel** legt die gewählte Umzeichnung halbtransparent über die Tafel. Deckkraft, Größe und Lage lassen sich einstellen und werden je Vorlage gemerkt.

**Dunkler Modus** oben auf jeder Seite schaltet die Oberfläche zwischen hell und dunkel um. Die Wahl gilt für alle Seiten des Projekts und bleibt erhalten. Ohne eigene Wahl folgt die Seite der Windows-Einstellung. Tontafel und 3D-Szene sehen in beiden Modi gleich aus.

Über der Tontafel wählt das Menü **Vorlage** zwischen **Haustiere · drei Wörter** und **Keilgruppe · N5147**. Jede Übung behält ihre Tafel samt Bearbeitungsverlauf. Bei der Keilgruppe stehen Originalfoto und Umzeichnung zur Wahl. Bei den Haustieren lassen sich Wörter, **Einzelzeichen** und **Weitere Belege** neben der Tafel aufrufen. Zum Prüfen der eigenen Abdrücke **Streiflicht** wählen und die Tafel mit der Maus drehen. **Rückgängig** stellt nach **Tafel leeren** die ganze Tafel wieder her.

### Eigene Vorlage aus einer ATF-Datei

Im Menü **Vorlage** öffnet **Eigene Vorlage · ATF-Datei** einen beliebigen Keilschrifttext im ATF-Format, wie ihn CDLI und Oracc anbieten. **ATF-Datei öffnen** lädt eine `.atf`- oder Textdatei, die Datei lässt sich auch auf die Vorlage ziehen. Drei Beispiele sind eingebaut. Die Vorlage zeigt die gewählte Zeile groß in Keilschrift, darunter Umschrift und Übersetzung (`#tr.de`, sonst `#tr.en`) und jedes Zeichen einzeln mit seinem Zeichennamen. Weggebrochene, beschädigte und unsichere Zeichen sind markiert. **Vorige Zeile**, **Nächste Zeile** oder **Bild↑** und **Bild↓** wechseln die Zeile. Ein Klick auf ein Zeichen zeigt nur dieses hervorgehoben und mit **Vorlage auf Tafel** auch auf der Tafel. Jeder Text (nach seiner `&P`-Nummer) hat seine eigene Tafel samt Verlauf. Text, Zeile, Schrift und Schriftgröße bleiben im Browser erhalten, unter **ATF-Text ansehen und ändern** lässt sich der Text direkt bearbeiten.

Die Schrift richtet sich nach der Sprache der Datei (`#atf: lang`): sumerische und altbabylonische Texte in CuneiformOB, neuassyrische und neubabylonische in CuneiformNA, Ur III in CuneiformComposite, alles Übrige in Noto Sans Cuneiform. Sind die Schriften Santakku, Assurbanipal, Esagil oder Ullikummi installiert oder über **Eigene Schrift laden** gewählt, nimmt die Vorlage diese. Sie sind wegen ihrer Lizenz nicht enthalten. Selbst geladene Schriften bleiben nur im Browser dieses Computers.

Die Zuordnung von Lesungen zu Zeichen stammt aus der [Oracc Sign List](https://github.com/oracc/osl) (CC0), `node tools/zeichenliste.mjs` erzeugt daraus `web/atf/zeichenliste.js` neu. Die ATF-Umsetzung ist eigener Code. Die eingebetteten Schriften stehen unverändert unter der SIL Open Font License, Herkunft und Prüfsummen nennt [web/schriften/LIESMICH.md](web/schriften/LIESMICH.md). Die Einzeldatei enthält sie gzip-komprimiert und ist dadurch etwa 5 MB groß.

### Originalfotos lokal ergänzen

Die hochauflösenden Tafelfotos liegen bei CDLI. Für die persönliche oder wissenschaftliche Nutzung lädt das Einrichtungsskript die drei Originalaufnahmen und erstellt daraus die drei verwendeten Ausschnitte. Im Projektordner in Windows PowerShell ausführen:

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\tools\Vorlagen.ps1
```

Als Alternative, etwa bei lokal gesperrten PowerShell-Skripten, steht weiterhin `py tools/vorlagen_laden.py` für Python 3 mit Pillow bereit. Anschließend die Übung öffnen oder neu laden. Ohne eingerichtete Fotos lässt sich bereits mit den Umzeichnungen schreiben. Die Übung zeigt dann bei beiden Vorlagen die Umzeichnung, deaktiviert **Originalfoto** und weist auf diese Einrichtung hin. Die Veränderungen am Bild sind Ausschnitte und Vergrößerungen.

Object UM 29-16-294. Courtesy of the Penn Museum. [Übungstafel bei CDLI](https://cdli.earth/artifacts/228735)

Object UM 29-16-571. Courtesy of the Penn Museum. [Vergleichstafel bei CDLI](https://cdli.earth/artifacts/228774)

Object N5147. Courtesy of the Penn Museum. [Tafel der Keilgruppe](https://cdli.earth/artifacts/230128)

Für die Museumsaufnahmen gelten die Bedingungen des [Penn Museum](https://www.penn.museum/about-collections/rights-and-permissions) und der [Cuneiform Digital Library Initiative](https://cdli.earth/terms-of-use).

## Projektaufbau

- [Web-App](web/) mit lokal eingebundenem Three.js, Griffel, Tonmodellen und Schreibübung.
- [Planungsabschluss](.scratch/wayfinder/map.md) und [Entwicklungstickets auf GitHub](https://github.com/MarkusWoeckener/keilschrift-sim/issues).

Three.js wird unter der [beiliegenden MIT-Lizenz](web/vendor/Three-LICENSE.txt) verwendet, die Keilschrift-Schriften unter der [SIL Open Font License](web/schriften/OFL.txt), die Zeichenliste stammt aus der Oracc Sign List (CC0). Für den eigenen Projektcode ist bisher keine gesonderte Nutzungslizenz festgelegt.

## Prüfung für die Entwicklung

`node web/ton-test.mjs` prüft ohne Browser die Live-Abdrücke: Verdrängung bei Nachbarkeilen, Wiederholbarkeit, Tafeln früherer Fassungen, wachsende Abdrücke mit jeder Tiefenstufe und Umrissvorschau gegen Abdruck bei flachstem Winkel, Grundwinkel und 60°. `node web/griffel-test.mjs` prüft ohne Browser die Stellungen und Tiefenfolgen, das Weiterschalten, die gemerkten Tiefen je Stellung samt früherer Größen-Kennungen und den Griffelwinkel (Schritte, Bereich, Merken, Wiederherstellen). `node web/atf-test.mjs` prüft ohne Browser das Lesen von ATF-Dateien, die Umsetzung in Keilschrift, die Schriftwahl je Sprache, den Tafelschlüssel je Text und den Lizenztext der Schriften. `node web/pruefen.mjs --atf` prüft die ATF-Vorlage im Browser: Beispiele, Schriften, eigene Tafel je Text, Zeilenwechsel, Umzeichnung auf der Tafel, Fehlermeldung und Neuladen. `node web/vorlagenbild-test.mjs` prüft ohne Browser die Wahl zwischen Originalfoto und Umzeichnung samt Rückfall bei fehlendem Foto. `node web/verdeckung-test.mjs` prüft ohne Browser, dass die gestrichelten Abschnitte der drei *udu*-Belege aus deren eigenen Überdeckungsangaben in `web/haustiere/belege.js` folgen. `node web/tafelspeicher-test.mjs` prüft ohne Browser Schreibverlauf, Schreibrecht und Speicherzustand je Tafel: Nach einem vorübergehenden Speicherfehler wird die Tafel bei der nächsten Übernahme gespeichert, ein inzwischen von einem anderen Tab geänderter Stand aber nicht überschrieben. Derselbe Test prüft den Tafelstand aus dem Verlauf: frühere Stempeltafeln mit dem heutigen Griffel, Rückgängig über Zwischenstände, gespeicherte Stände beim Laden, gesperrtes IndexedDB und den Rückfall von der Grafikkarte auf das Höhenfeld. `node web/pruefen.mjs --speicherfehler` prüft denselben Ablauf mit Vorlagenwechsel und Neuladen im Browser. `node web/tafelvorlage-test.mjs` prüft ohne Browser die gemerkten Einstellungen der Umzeichnung auf der Tafel. `node web/pruefen.mjs --erscheinungsbild` prüft auf allen Seiten den Schalter Hell/Dunkel, die gemerkte Wahl, die Systemeinstellung und die Kontraste nach WCAG AA. Mit dem Zusatz `--dunkel` laufen alle Browserprüfungen, auch `--release`, im dunklen Erscheinungsbild. `node web/pruefen.mjs --bedienung` prüft im Browser Leertaste und Pfeiltasten, Mausrad für den Griffelwinkel, Umschalt + Mausrad zum Zoomen, Ansicht zurücksetzen, Umzeichnung auf der Tafel und Bildexport. Alle Browserprüfungen außer `--ton` laufen ohne WebGPU, also mit dem Höhenfeld, damit sie Tafeln bitgenau vergleichen können. `node web/pruefen.mjs --ton` prüft die Tonsimulation auf der Grafikkarte: Keil und Winkelhaken gegen das Höhenfeld, Einsinken, schnelle Klicks, Rückgängig während der Rechnung, Laden ohne Neurechnen, Geräteverlust und den Rückfall ohne WebGPU. In Edge auf einer echten Grafikkarte gibt sie die Rechenzeit je Abdruck aus. Außerhalb von Windows startet `pruefen.mjs` Chromium direkt (`BROWSER=<Pfad>`, sonst `/opt/pw-browsers/chromium`). Die Windows-Endabnahme läuft mit `node web/pruefen.mjs --release` nach der Fotoeinrichtung. Dieser Prüfer benötigt Node.js mit globalem WebSocket (getestet mit Node 24), Python, Edge und den Windows-Testhelfer `private_desktop.py` aus Lokalstudio. Er öffnet Edge mit einem eigenen Profil auf einem separaten, nicht angezeigten Desktop, trennt die Testseite vom Netz und prüft auch den vollständigen Browserneustart sowie 200 % Browserzoom.
