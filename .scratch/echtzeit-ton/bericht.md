# Echtzeit-Ton: Machbarkeit von Griffelabdrücken mit Tonverdrängung (#35)

> Hinweis (#43): Die Vergleichsseite, die Kerne und das Messskript dieser Studie wurden mit der Vereinfachung auf einen Griffel entfernt. Bericht und Messdaten bleiben als Nachweis; die Dateien liegen in der Git-Historie (Commit vor #43).

Stand 15.12.2026. Ziel aus [#35](https://github.com/MarkusWoeckener/keilschrift-sim/issues/35): Griffelwinkel per Mausrad, Abdruck live im Ton, mit Verdrängung und Wechselwirkung mit vorhandenen Abdrücken. Blockiert [#34](https://github.com/MarkusWoeckener/keilschrift-sim/issues/34).

## Kurzfassung

- **Live geht, auch als echte Simulation.** Auf Markus' Rechner (Edge 160, NVIDIA Blackwell, 12 Kerne) rechnet **MPM über WebGPU** einen Keil mit Gitter 0,2 mm und 8 Teilchen je Zelle in **138 ms**, einen Winkelhaken in **73 ms**. Das liegt unter dem Ziel von 200 ms. Mit dem feineren Gitter von ton.cpp (0,14 mm) dauert ein Keil **484 ms** und ein Winkelhaken 227 ms, das reicht für sichtbares Einsinken in unter 1 s. Ein Lauf genau wie ton.cpp braucht 1,5 s; ton.cpp selbst braucht in der Cloud 140 s.
- **Das Höhenfeldmodell mit Verdrängung** braucht auf Markus' Rechner **7,8 ms je Keil** und 3,9 ms je Winkelhaken, in reinem JavaScript ohne `.wasm` und ohne Grafikkarte. Vom freigegebenen Stempel weicht es im Mittel um 0,017 mm ab, MPM bei 0,2 mm um 0,014 mm und bei 0,14 mm um 0,012 mm. Beide verformen benachbarte Abdrücke ähnlich stark.
- **Die CPU-Fassungen von MPM** (WASM, JS) sind 10- bis 50-mal langsamer als WebGPU und kommen für Echtzeit nur grob infrage.
- **Empfehlung für #34:** MPM über WebGPU, Gitter 0,2 mm, 8 Teilchen je Zelle, als Abdruckmodell. Das ist die physikalische Simulation, die Markus will, und sie passt ins Zeitziel. Das Höhenfeld ist der Rückfall ohne WebGPU und der schnelle Vorschaumodus. Die Stempel bleiben der Bezug. Eine `.wasm` im Repo ist auch dafür nicht nötig (WGSL ist Text). Siehe „Empfehlung und Schnitt von #34“.

## Was gebaut wurde

| Datei | Inhalt |
|---|---|
| [Vergleich.html](Vergleich.html) | Vergleichsseite, per Doppelklick in Edge (file://, ohne Server, ohne Netz) |
| [seite.js](seite.js) | Bedienung, Schreibverlauf, Zwischenstände, Messreihe |
| [kerne/griffel.js](kerne/griffel.js) | gemeinsame Griffelform aller Kandidaten (wie `ton.cpp`) |
| [kerne/stempelmodell.js](kerne/stempelmodell.js) | Bezug: freigegebene Stempel wie `stamp()` in der App, wahlweise nach dem Winkel gestreckt |
| [kerne/hoehenfeld.js](kerne/hoehenfeld.js) | Kandidat Höhenfeld mit Verdrängung |
| [kerne/mpm.js](kerne/mpm.js) | Kandidat MPM im Ausschnitt: Szene aufbauen, Zeitschleife in JS, WASM-Anbindung, Rückgabe auf die Tafel |
| [quellen/mpm.c](quellen/mpm.c), [quellen/bauen.sh](quellen/bauen.sh) | dieselbe Zeitschleife in C ohne libc, mit clang nach WebAssembly übersetzt |
| [kerne/mpm-wasm-daten.js](kerne/mpm-wasm-daten.js) | erzeugte `.wasm` (10 KB) als Base64, damit file:// sie ohne `fetch` laden kann |
| [kerne/mpm-webgpu.js](kerne/mpm-webgpu.js) | dieselbe Zeitschleife als WebGPU-Compute-Shader (WGSL) |
| [messen.mjs](messen.mjs) | Messungen und Kalibrierung ohne Browser (`--zeiten`, `--genauigkeit`, `--kalibrieren`) |
| [messung-cloud-zeiten.md](messung-cloud-zeiten.md), [messung-cloud-genauigkeit.md](messung-cloud-genauigkeit.md) | Rohtabellen der Cloud-Messung |

Nichts unter `web/` wurde geändert. Die Seite bindet `web/vendor/three.js`, `web/stempel.js`, `web/relief.js`, `web/schreiben.css`, `web/erscheinungsbild.js` und `gruppe/winkelhaken.js` nur ein.

### Vergleichsseite bedienen

`.scratch/echtzeit-ton/Vergleich.html` im Explorer doppelklicken (Edge). Rechts den Kandidaten wählen, links schreiben:

- **A, S, D** wählen waagerecht, senkrecht, Winkelhaken. **Mausrad** über der Tafel stellt den Winkel ein (1° je Rastung, nach vorn steiler, 6° bis 60°). **Umschalt + Mausrad** zoomt. **Klick** oder **Leertaste** setzt den Abdruck, Ziehen verschiebt die Ansicht. **Strg+Z/Strg+Y** oder die Knöpfe nehmen zurück und wiederholen. **Streiflicht** dreht die Tafel per Ziehen.
- **Beispiel laden** setzt sechs Abdrücke: zwei überlappende Waagerechte, einen Senkrechten quer darüber, einen Winkelhaken daneben, einen steilen (20°) und einen flachen (7°) Keil. Beim Umschalten des Kandidaten baut die Seite dieselbe Tafel mit dem neuen Verfahren neu auf.
- Unter dem Kandidaten steht die **Rechenzeit des letzten Abdrucks**. Die Tabelle darunter sammelt alle Abdrücke.
- **Messreihe starten** misst jeden Kandidaten auf einer leeren Tafel mehrmals, auch WebGPU. **Ergebnis kopieren** oder **Als Datei speichern** liefert eine JSON-Datei mit Browser, Grafikkarte und Zeiten.

## Messumgebung

- **Cloud:** Intel Xeon @ 2,30 GHz, 4 vCPU, Linux. Node 22.23.5 (V8, dieselbe JS/WASM-Maschine wie Edge). Headless-Chromium 158 (Chrome for Testing) mit SwiftShader für die Seitentests. **SwiftShader ist eine CPU-Emulation**: WebGPU läuft dort korrekt, aber die Zeiten sagen nichts über eine echte Grafikkarte.
- **Markus' Rechner:** Windows, Edge 160, 12 logische Kerne, Grafikkarte „nvidia · blackwell“ (Angabe von WebGPU), Bildschirm 2048 × 1152 bei 125 %. Messreihe der Vergleichsseite vom 15.12.2026, Rohdaten in [messung-markus-edge.json](messung-markus-edge.json).
- Tafel wie in der App: 561 × 401 Zellen zu 0,025 mm (14 × 10 mm). Keil (A) 11°, 0,85 mm tief. Winkelhaken (D) 43°, 0,65 mm tief. Werte aus `vergleich/versuch.json` und `gruppe/Messung.json`.

## 1. Verfahren

| Verfahren | Treue | Laufzeit je Abdruck (Cloud, 1 Kern) | Verdrängung | Nachbarabdrücke | Einbau offline ohne Build | Aufwand für #34 | Im Browser? |
|---|---|---|---|---|---|---|---|
| **Stempel heute** (`web/stempel.js`) | Bezug: entspricht `ton.cpp` (RMS 0,003 mm, siehe Punkt 6) | unter 35 ms, in der App kleiner Bruchteil davon | nur im Stempel selbst | keine (Maximum/Minimum) | ja, vorhanden | – | ja, Bezugskandidat |
| **Stempel gestreckt** (Ersatzmodell) | geometrisch: Länge ∝ 1/tan(Winkel), Kopfform bleibt die von 11° | 13–31 ms, neuer Winkel einmalig 260–400 ms zum Abtasten | nein | keine | ja | klein | ja |
| **Vorberechnete Winkelstufen** (Rückfall in #34) | wie Stempel je Stufe | wie Stempel | nur im Stempel | keine | ja, aber rund 300 KB je Stufe | 2–4 Tage plus Rechenzeit | nicht gebaut, siehe Punkt 7 |
| **Höhenfeld mit Verdrängung** (2,5D) | RMS 0,017 mm (Keil), 0,005 mm (Haken) | **41 ms (A), 23 ms (D)**, Einsinken in 12 Teilschritten 115–414 ms | ja, volumenbezogen | ja | ja, reines JS | mittel | **ja** |
| **MPM im Ausschnitt, JS** | wie MPM WASM | 1,6–3,0 s (0,28 mm, 1 Teilchen/Zelle) | ja, physikalisch | ja | ja, reines JS | groß | ja (Rechenwerk „JavaScript“) |
| **MPM im Ausschnitt, WASM** | RMS 0,010–0,017 mm je nach Gitter | 0,19–0,47 s (0,28 mm grob), 0,7–1,3 s (0,2 mm grob), 20–40 s (0,14 mm), 52–108 s (wie ton.cpp) | ja | ja | ja, mit `.wasm` als Base64 | groß | ja (Rechenwerk „WASM“) |
| **MPM auf der Grafikkarte, WebGPU** | wie WASM (32 Bit, max. 0,003 mm Unterschied) | **Markus' Rechner:** 32 ms (0,28 mm grob), 42 ms (0,2 mm grob), **138 ms (0,2 mm, 8 Teilchen/Zelle)**, 484 ms (0,14 mm), 1,5 s (wie ton.cpp) | ja | ja | ja, WGSL als Text, kein Build | groß | ja (Rechenwerk „WebGPU“) |
| Partikelverfahren SPH/PBD | für plastischen Ton schwach: Fließgrenze und scharfe Kanten schwer, viele Teilchen nötig | ähnlich MPM oder langsamer | ja | ja | ja | groß | nein (siehe unten) |
| Voxel/Euler-Gitter mit Volumenanteilen | gut für Verdrängung, Oberfläche in 3D aufwendig; Kanten bei 0,025 mm bräuchten ~10⁸ Zellen | ohne GPU nicht echtzeitfähig | ja | ja | ja | sehr groß | nein |

Nicht in den Browser gebracht und warum:

- **SPH/PBD-Partikel:** Für Fluide und Sand verbreitet, für elastisch-plastischen Ton mit Fließgrenze aber weniger etabliert als MPM. MPM ist hier schon vorhanden, kalibriert und im Projekt bekannt. Ein dritter Partikelansatz brächte keinen neuen Erkenntnisgewinn.
- **Voxel mit Volumenanteilen:** Bei der Auflösung der Tafel (0,025 mm) wäre das Volumen sehr groß. Die Höhenfeld-Variante deckt denselben Zweck für eine Tafel ohne Überhänge ab.
- **Vorberechnete Winkelstufen:** Brauchen Offline-Läufe mit `ton.cpp` und Blender und neue Stempeldateien je Stufe. Das „gestreckte“ Ersatzmodell und das Höhenfeld zeigen, wie sich der Winkel auswirkt. Punkt 7 nennt die Stufen, falls Markus doch diesen Weg will.

## 2. Bessere Umsetzung als `ton.cpp`

**Gemessen:** `ton.cpp` mit den Werten aus `versuch.json` (Gitter 0,14 mm, 11°, 0,85 mm, Tempo 0,7, Spurteilchen, kein Höhenfeldmodus) braucht in der Cloud **140 s für einen Abdruck** (Intel Xeon 2,3 GHz, 4 vCPU, g++ 13.3 `-O3 -march=native -fopenmp`, `OMP_NUM_THREADS=4`). Das Ergebnis ist identisch mit `vergleich/arbeit/endzustand.txt`. Dabei rechnet `ton.cpp` 500 000 Teilchen in einem festen Block von 11,2 × 6,4 × 2,4 mm über 1401 Zeitschritte.

Was die Studie besser macht, ohne die Gleichungen zu ändern ([kerne/mpm.js](kerne/mpm.js), [quellen/mpm.c](quellen/mpm.c)):

1. **Nur ein Kasten um den Griffel:** Griffelumriss plus 1,4 mm Rand statt des festen Blocks. Beim Keil sind es noch 295 000 Teilchen (0,14 mm), beim Winkelhaken 143 000.
2. **Aufsetzen auf die beschriebene Tafel:** Teilchen füllen den Ton bis zur aktuellen Höhe, die Oberfläche startet mit dem aktuellen Relief. Zurück auf die Tafel geht nur die Änderung, am Kastenrand weich ausgeblendet (wie in `export_stempel.py`). So bleiben feine Details älterer Abdrücke erhalten, auch wenn das MPM-Gitter gröber ist.
3. **Gedrehter Griffel:** Die drei Griffelflächen werden in Tafelkoordinaten gedreht, damit sind alle Haltungen und Winkel möglich.
4. **Weniger Zeitschritte:** Tempo 2,1 statt 0,7 (dreimal schneller eindrücken, immer noch weit unter der Wellengeschwindigkeit des Materials) und ein Drittel der Ruhephase. Das kostet bei 0,14 mm kaum Genauigkeit (RMS 0,0115 statt 0,0097 mm) und spart zwei Drittel der Zeit.
5. **Gröberes Gitter und weniger Teilchen:** 0,2 oder 0,28 mm und 1 statt 8 Teilchen je Zelle. Das ist der größte Hebel (Faktor 50 bis 200) bei RMS 0,014 bis 0,017 mm.
6. **Parallelisierung auf der Grafikkarte:** Teilchen → Gitter mit atomarer Festkomma-Addition, je Zeitschritt vier Dispatches. So machen es MLS-MPM-Umsetzungen in WebGPU, etwa [WebGPU-Ocean](https://tympanus.net/codrops/2025/02/26/webgpu-fluid-simulations-high-performance-real-time-rendering/). Gao u. a. zeigen für CUDA, dass sortierte Teilchen und Gitterblöcke noch einmal deutlich mehr bringen ([GPU optimization of material point methods](https://people.csail.mit.edu/kuiwu/GPU_MPM/GPU_MPM.pdf)).

Nicht umgesetzt, aber für eine spätere Fassung naheliegend: MLS-MPM nach [Hu u. a. 2018](https://www.math.ucla.edu/~cffjiang/research/mlsmpm/hu2018mlsmpm.pdf) (spart die getrennte Gradientenrechnung), eine Hyperelastizität mit Deformationsgradient statt der Ratenform und eine Fließregel mit Verfestigung für Ton.

Mehrere CPU-Kerne im Browser gehen hier nicht: WASM-Threads brauchen `SharedArrayBuffer`, und das gibt es nur auf „cross-origin isolated“ Seiten mit COOP/COEP-Kopfzeilen. Eine Datei per Doppelklick hat keine Kopfzeilen ([web.dev](https://web.dev/articles/cross-origin-isolation-guide)). Die CPU-MPM läuft deshalb in einem einzelnen Worker. Der Worker kommt aus einer Blob-URL, weil Edge Worker aus `file://`-Dateien ablehnt.

## 3. Echtzeit

Festgelegt: **unter 200 ms vom Klick bis zum fertigen Abdruck** oder **sichtbares Einsinken über etwa 1 s**. Ein Abdruck entsteht einmal je Klick, er muss also nicht in ein einzelnes Bild (16,7 ms bei 60 Hz) passen.

Laufzeit je Abdruck in ms, Median, Keil A 11° / Winkelhaken D 43°:

| Verfahren | Cloud (Xeon 2,3 GHz, 1 Kern, Node 22) | Markus (Edge 160, 12 Kerne, NVIDIA Blackwell) | Ziel |
|---|---:|---:|---|
| Stempel heute | 34 / 25 | 1,5 / 1,6 | – |
| Stempel gestreckt, neuer Winkel | 263 / 396 | 27 / 33 | < 200 ms erfüllt |
| **Höhenfeld** | 41 / 23 | **7,8 / 3,9** | < 200 ms erfüllt, mit großer Reserve |
| MPM WebGPU 0,28 mm, 1 Teilchen/Zelle | (nur emuliert) | 32 / 23 | erfüllt, aber grob |
| MPM WebGPU 0,2 mm, 1 Teilchen/Zelle | – | 42 / 31 | erfüllt, aber grob |
| **MPM WebGPU 0,2 mm, 8 Teilchen/Zelle** | – | **138 / 73** | **< 200 ms erfüllt** |
| MPM WebGPU 0,28 mm, 8 Teilchen/Zelle, Tempo 0,7 | – | 101 / 66 | erfüllt |
| MPM WebGPU 0,14 mm, 8 Teilchen/Zelle | – | 484 / 227 | Einsinken unter 1 s erfüllt |
| MPM WebGPU wie ton.cpp (0,14 mm, Tempo 0,7, volle Ruhe) | – | 1505 / – | knapp über 1 s |
| MPM WASM 0,28 mm, 1 Teilchen/Zelle | 465 / 192 | 369 / 154 | Einsinken erfüllt |
| MPM WASM 0,2 mm, 1 Teilchen/Zelle | 1256 / 673 | 1161 / 572 | knapp |
| MPM WASM 0,2 mm, 8 Teilchen/Zelle | 11 837 / 4223 | 7678 / 3714 | nein |
| MPM JS 0,28 mm, 1 Teilchen/Zelle | 3004 / 1636 | 3099 / – | nein |

Die GPU-Zeiten sind Wandzeit einschließlich Hochladen, aller Dispatches und Zurücklesen der Oberfläche, aber ohne Zwischenbilder. Mit Zwischenbildern für das Einsinken kommt je Bild das Zurücklesen und Neuzeichnen der Tafel dazu. Der Keil ist teurer als der Winkelhaken, weil sein Kasten 2- bis 2,5-mal so viele Teilchen enthält.

## 4. Verdrängung und Nachbarabdrücke

Beide Simulationskandidaten setzen auf der beschriebenen Tafel auf. Ein neuer Keil schneidet alte Wulste ab und drückt Ton in benachbarte Mulden. Gemessen mit zwei parallelen Waagerechten (11°), wie stark sich die Mulde des ersten Keils durch den zweiten ändert:

| Abstand der Keile | Stempel heute | Höhenfeld | MPM 0,2 mm, 1 Teilchen/Zelle |
|---|---|---|---|
| 0,75 mm | 0 | bis 0,22 mm, 0,089 mm³ | bis 0,21 mm, 0,078 mm³ |
| 1,25 mm | 0 | bis 0,31 mm, 0,109 mm³ | bis 0,24 mm, 0,159 mm³ |
| 1,75 mm | 0 | bis 0,11 mm, 0,019 mm³ | bis 0,16 mm, 0,092 mm³ |

Das Höhenfeld trifft die Größenordnung der MPM-Rechnung. Bei größerem Abstand reicht der Einfluss in MPM weiter, weil der Ton dort auch unter der Oberfläche fließt.

**Folgen für Rückgängig, Wiederholen und das Laden:**

- Mit Verdrängung hängt die Tafel von der **Reihenfolge** der Abdrücke ab. Der Neuaufbau aus allen Aktionen (wie heute) bleibt richtig, kostet aber je Abdruck die volle Rechenzeit. Beim Höhenfeld sind das bei 60 Keilen etwa 2,5 s in der Cloud, auf einem Desktop eher 1 bis 1,5 s. Bei MPM über WebGPU (0,2 mm) sind es 60 × 138 ms ≈ 8 s, ohne gespeicherte Stände also zu lang.
- Vorschlag: **Zwischenstände.** Die Vergleichsseite merkt sich nach jedem Abdruck die Tafel (Float32, 0,9 MB). Rückgängig zeigt den gespeicherten Stand, ohne zu rechnen. In der App genügen Zwischenstände etwa alle 10 Abdrücke als Int16 (0,45 MB); dazwischen wird aus dem nächsten Stand nachgerechnet.
- **Laden:** Den letzten Tafelstand zusätzlich speichern, z. B. als Int16 in IndexedDB (localStorage wäre mit 0,6 MB Base64 je Tafel knapp). Der Verlauf bleibt die Wahrheit. Der gespeicherte Stand trägt eine Modellkennung (z. B. `hoehenfeld-v1`). Passt sie nicht, wird aus dem Verlauf neu gerechnet.
- **Format:** Aktion `[key, cx, cy, winkel]`. Alte Einträge `[key, cx, cy]` gelten als Grundwinkel. Markus entscheidet in #34, ob alte Tafeln weiter mit Stempeln oder neu mit Verdrängung aufgebaut werden. Der Vorschlag ist ein Modell je Tafel, gespeichert im Verlauf.
- **Determinismus:** Das Höhenfeld nutzt nur Grundrechenarten, `Math.exp` und Wurzel und ist in derselben Edge-Fassung wiederholbar. Über Browser hinweg kann `Math.exp` im letzten Bit abweichen; die Wirkung dürfte weit unter 0,0001 mm liegen (der Speichereinheit von `stempel.unit`), gemessen ist das nicht. WebGPU ist wegen der Reihenfolge der atomaren Additionen nicht bitgenau wiederholbar (Abweichungen im Bereich 10⁻⁶ mm). Mit gespeicherten Ständen ist das unkritisch.

## 5. Einbau in die App ohne Server und Build

| Weg | Vorteile | Nachteile |
|---|---|---|
| **Reines JavaScript** (Höhenfeld, MPM-JS) | wie heute: Skriptdatei einbinden, nichts zu bauen, lesbar | MPM in JS rund 7-mal langsamer als WASM |
| **Vorkompilierte `.wasm` als Base64 in einer `.js`-Datei** (wie hier, 13 KB) | lädt auch per file://, schnell auf der CPU, Quelltext `mpm.c` liegt daneben | Binärdatei im Repo; wer `mpm.c` ändert, braucht clang und `bauen.sh`. Die Datei muss zur Quelle passen (prüfbar per Test) |
| **WASM zur Laufzeit übersetzen** | – | ohne Server unmöglich |
| **WebGPU (WGSL als Text in JS)** | kein Build, Quelltext lesbar, schnellstes Rechenwerk | braucht eine Grafikkarte mit WebGPU in Edge; Rückfall auf CPU nötig; Treiberunterschiede |
| **Worker** | Seite bleibt bedienbar | per file:// nur aus Blob-URL (wie hier), nicht aus einer Datei |

Die Empfehlung (MPM über WebGPU mit Höhenfeld als Rückfall) braucht **keine** `.wasm`: WGSL und JavaScript sind Text. Markus muss darüber erst entscheiden, wenn eine CPU-MPM-Stufe kommen soll.

## 6. Genauigkeit

Ein Abdruck auf leerer Tafel, verglichen mit dem freigegebenen Stempel (RMS über alle von 0 abweichenden Zellen). Rohdaten: [messung-cloud-genauigkeit.md](messung-cloud-genauigkeit.md).

| Kandidat | Keil A 11°: RMS | tiefste Stelle (Stempel −0,794) | höchster Wulst (Stempel 0,167) | Winkelhaken D 43°: RMS |
|---|---:|---:|---:|---:|
| ton.cpp in der Cloud, Spurteilchen wie das Original | 0,0026 mm | −0,800 | 0,167 | – |
| Höhenfeld | 0,0166 mm | −0,782 | 0,208 | 0,0050 mm |
| MPM 0,28 mm, 1 Teilchen/Zelle, Tempo 2,1 | 0,0168 mm | −0,740 | 0,078 | 0,0062 mm |
| MPM 0,2 mm, 1 Teilchen/Zelle, Tempo 2,1 | 0,0140 mm | −0,778 | 0,111 | 0,0041 mm |
| MPM 0,2 mm, 8 Teilchen/Zelle, Tempo 2,1 | 0,0142 mm | −0,772 | 0,124 | 0,0039 mm |
| MPM 0,14 mm, 8 Teilchen/Zelle, Tempo 2,1 | 0,0115 mm | −0,783 | 0,147 | 0,0018 mm |
| MPM 0,14 mm, wie ton.cpp (Tempo 0,7, volle Ruhe) | 0,0097 mm | −0,780 | 0,127 | 0,0015 mm |

- Die freigegebenen Stempel entsprechen `ton.cpp` bis auf 0,003 mm. Die Abweichungen der Kandidaten sind also Abweichungen von der MPM-Rechnung.
- Die MPM-Fassung der Studie läuft im Höhenfeldmodus von `ton.cpp`, im kleineren Kasten und mit gedrehtem Griffel. Bei 0,14 mm bleibt sie 0,01 mm vom Original entfernt. Gröbere Gitter machen Wulste flacher und Mulden runder.
- Das Höhenfeld ist an beiden Stempeln kalibriert (`messen.mjs --kalibrieren`). Es trifft Tiefe und Lage der Wulste, legt aber etwa 40 % weniger Wulstvolumen an als der Stempel (0,27 statt 0,47 mm³), dafür etwas höher. Am Kopf des Keils entsteht wie im Stempel kein Wulst. Die Wulsthöhe zeigt der Seitenvergleich im Streiflicht.
- Gegen die Fotomessungen in `gruppe/Messung.json` (Länge 4,325 mm, Breite 1,55 mm beim Keil): Die Umrisse aller Kandidaten folgen aus derselben Griffelform wie der Stempel, Länge = Tiefe/tan(Winkel), Kopfbreite = 2 × Tiefe/cos(Winkel). Bei 11° sind das 4,37 × 1,73 mm geometrisch. Der sichtbare Umriss des Stempels (4,325 × 1,55 mm) ist kleiner, weil die Ränder zurückfedern. Das Höhenfeld liegt dazwischen. Ein eigener Abgleich mit `web/tafel-test.mjs` gehört in #34.

## 7. Rückfall für #34 (falls nicht live)

Wie stark sich der Abdruck je Grad ändert (Höhenfeld, RMS zwischen Winkel w und w+1, und Fehler einer Überblendung von w und w+2 gegen das echte w+1):

| Haltung | Winkel | Länge | RMS je 1° | Überblendung über 2° |
|---|---:|---:|---:|---:|
| Keil | 6° | 8,1 mm | 0,032 mm | 0,010 mm |
| Keil | 8° | 6,0 mm | 0,023 mm | 0,007 mm |
| Keil | 11° | 4,4 mm | 0,017 mm | 0,004 mm |
| Keil | 15° | 3,2 mm | 0,013 mm | 0,003 mm |
| Keil | 20° | 2,3 mm | 0,010 mm | 0,002 mm |
| Keil | 30° | 1,5 mm | 0,008 mm | 0,002 mm |
| Winkelhaken | 30° | 1,1 mm | 0,005 mm | 0,001 mm |
| Winkelhaken | 43° | 0,7 mm | 0,006 mm | 0,002 mm |
| Winkelhaken | 60° | 0,4 mm | 0,010 mm | 0,002 mm |

Falls vorberechnete Stufen: **Keil 6° bis 30° in 2°-Schritten (13 Stempel), Winkelhaken 30° bis 60° in 5°-Schritten (7 Stempel), mit Überblendung zwischen Nachbarstempeln**, damit das Mausrad in 1°-Schritten arbeiten kann. Das sind rund 20 Stempel zu je etwa 300 KB, also 6 MB, gerechnet mit `ton.cpp` (je 2 bis 3 min mit 4 Kernen, ohne Blender-Nachbearbeitung). Billiger ist das „gestreckte“ Ersatzmodell der Vergleichsseite: keine neuen Dateien und jeder Winkel möglich, aber ohne Verdrängung und mit der Kopfform von 11°.

## Empfehlung und Schnitt von #34

**MPM über WebGPU als Abdruckmodell (Gitter 0,2 mm, 8 Teilchen je Zelle, Tempo 2,1), mit dem Höhenfeld als Rückfall.** Gründe:

- Das ist die echte Tonsimulation mit Verdrängung und Nachbarwirkung, die Markus will, und sie bleibt auf seinem Rechner mit 138 ms je Keil unter dem Zeitziel.
- Die Genauigkeit ist besser als beim Höhenfeld (RMS 0,014 statt 0,017 mm; Wulste flacher, Volumen näher am Stempel). Für einen „fein“-Modus mit sichtbarem Einsinken stehen 0,14 mm (484 ms, RMS 0,012 mm) bereit.
- Kein Build und keine `.wasm`: Der Shader ist Text in einer `.js`-Datei.
- Zielplattform ist laut Projekt nur Edge unter Windows, auf Markus' Rechner läuft WebGPU. Für einen Rechner ohne WebGPU (oder bei Geräteverlust) rechnet das Höhenfeld in unter 10 ms weiter. Die Tafel merkt sich, mit welchem Modell jeder Abdruck entstand.

Risiken: Grafiktreiber-Updates und andere Grafikkarten können Zeiten und, in sehr kleinem Maß, Ergebnisse ändern (atomare Additionen sind nicht bitgenau wiederholbar). Deshalb werden Tafelstände gespeichert, und Laden rechnet nicht bei jedem Start alles neu. Der Neuaufbau einer großen Tafel dauert mit MPM Sekunden; er wird nur nötig, wenn kein gespeicherter Stand passt.

Wer die einfachere Lösung will: Das **Höhenfeld allein** reicht für #34 auch (7,8 ms, reines JS, bitgenau wiederholbar), auf Kosten der Physik.

Vorschlag für #34 (geschätzt 7 bis 10 Arbeitstage):

1. **#34a Winkel per Mausrad (1–1,5 Tage):** Mausrad = Winkel, Umschalt + Mausrad = Zoom, Anzeige „A · groß · 25°“, Aktion `[key, cx, cy, winkel]`, alte Einträge gelten als Grundwinkel. Griffelvorschau und Umriss aus der Griffelform (`kerne/griffel.js`). Abdruck zunächst mit dem gestreckten Stempel, damit das Ticket allein prüfbar ist.
2. **#34b Höhenfeld-Kern in der App (2 Tage):** `kerne/hoehenfeld.js` nach `web/` übernehmen und `stamp()` ersetzen. Zwischenstände für Rückgängig, gespeicherter Tafelstand mit Modellkennung (IndexedDB) zum Laden, Entscheidung, wie alte Tafeln aufgebaut werden. Tests in `tafelspeicher-test.mjs` und ein Genauigkeitstest gegen die Stempel. Danach ist die App schon live mit Verdrängung.
3. **#34c MPM über WebGPU in der App (2–3 Tage):** `kerne/mpm.js` und `kerne/mpm-webgpu.js` übernehmen, Abdruck asynchron mit Einsinken, Höhenfeld als Rückfall bei fehlendem WebGPU oder Geräteverlust, Modellkennung je Abdruck, Browserprüfung in `pruefen.mjs` (Cloud mit SwiftShader für die Richtigkeit, Zeiten nur in Edge).
4. **#34d Größen und Schräghaltungen (1 Tag):** Die Größenvarianten der Haustierübung skalieren heute den Stempel. Live ergeben sie sich aus Tiefe und Winkel (Länge = Tiefe/tan, Breite = 2 × Tiefe/cos). Je Variante Tiefe und Grundwinkel aus Ziellänge und -breite bestimmen.
5. **Abnahme in Edge (1 Tag):** Mausrad und Touchpad, Streiflicht, Laden einer großen Tafel, Zeiten je Abdruck.

## GPU-Messung

Erledigt am 15.12.2026 auf Markus' Rechner, siehe [messung-markus-edge.json](messung-markus-edge.json) und Punkt 3. Wiederholen: `Vergleich.html` in Edge öffnen, **Messreihe starten**, **Als Datei speichern**.

## Quellen

- R. W. Sumner, J. F. O'Brien, J. K. Hodgins: [Animating Sand, Mud, and Snow](https://diglib.eg.org/items/a18f4810-e22f-4f61-971f-e33e29d70ee0), Computer Graphics Forum 18(1), 1999. Höhenfeld mit Verdrängung und Erosion.
- Y. Hu u. a.: [A Moving Least Squares Material Point Method with Displacement Discontinuity and Two-Way Rigid Body Coupling](https://www.math.ucla.edu/~cffjiang/research/mlsmpm/hu2018mlsmpm.pdf), SIGGRAPH 2018 ([DOI](https://dx.doi.org/10.1145/3197517.3201293)). MLS-MPM.
- M. Gao u. a.: [GPU Optimization of Material Point Methods](https://people.csail.mit.edu/kuiwu/GPU_MPM/GPU_MPM.pdf), SIGGRAPH Asia 2018.
- [Principles towards Real-Time Simulation of Material Point Method on Modern GPUs](https://arxiv.org/pdf/2111.00699), 2021.
- WebGPU-Ocean (matsuoka-601): [Bericht bei Codrops](https://tympanus.net/codrops/2025/02/26/webgpu-fluid-simulations-high-performance-real-time-rendering/), [Three.js-Forum](https://discourse.threejs.org/t/mls-mpm-simulation-with-webgpu-and-threejs/77686). MLS-MPM in WebGPU mit atomarer Festkomma-Addition.
- [A guide to enable cross-origin isolation](https://web.dev/articles/cross-origin-isolation-guide) (web.dev). `SharedArrayBuffer` und damit WASM-Threads nur mit COOP/COEP.
- Im Repo: `vergleich/ton.cpp`, `vergleich/versuch.json`, `vergleich/blender_vergleich.py`, `web/export_stempel.py`, `gruppe/aufbau.py`, `gruppe/Messung.json`.
