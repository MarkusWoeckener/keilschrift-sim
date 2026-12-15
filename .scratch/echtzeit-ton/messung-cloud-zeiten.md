# Cloud-Messung Rechenzeit je Abdruck (#35)

Erzeugt mit `node .scratch/echtzeit-ton/messen.mjs --zeiten --fein` am 15.12.2026, Median je Zeile (MPM: ein Lauf). Leere Tafel 561 × 401 Zellen zu 0,025 mm, Abdruck in der Tafelmitte. Node nutzt dieselbe JavaScript- und WASM-Maschine (V8) wie Edge. Die Stempelzeilen stammen aus einem zweiten Lauf mit vorher angelegtem Tafelzustand. Kein GPU-Wert: der Cloud-Rechner hat keine Grafikkarte.

Rechner: Intel(R) Xeon(R) Processor @ 2.30GHz · 4 Kerne · Node v22.23.5

| Kandidat | Haltung | Einstellung | ms je Abdruck | Umfang |
|---|---|---|---:|---|
| Stempel (heute) | A 11° | Stempel schon vorbereitet | 34 |  |
| Stempel gestreckt | A 11° | neuer Winkel (Stempel neu abtasten) | 263 |  |
| Stempel gestreckt | A 11° | Winkel schon abgetastet | 13 |  |
| Höhenfeld | A 11° | 1 Durchgang | 41 |  |
| Höhenfeld | A 11° | 12 Teilschritte | 414 |  |
| Stempel (heute) | D 43° | Stempel schon vorbereitet | 25 |  |
| Stempel gestreckt | D 43° | neuer Winkel (Stempel neu abtasten) | 396 |  |
| Stempel gestreckt | D 43° | Winkel schon abgetastet | 31 |  |
| Höhenfeld | D 43° | 1 Durchgang | 23 |  |
| Höhenfeld | D 43° | 12 Teilschritte | 115 |  |
| MPM WASM | A 11° | Gitter 0.28 mm, 1 Teilchen/Zelle, Tempo 2.1 | 465 | 5022 Teilchen, 257 Schritte |
| MPM WASM | D 43° | Gitter 0.28 mm, 1 Teilchen/Zelle, Tempo 2.1 | 192 | 2295 Teilchen, 257 Schritte |
| MPM WASM | A 11° | Gitter 0.2 mm, 1 Teilchen/Zelle, Tempo 2.1 | 1256 | 12900 Teilchen, 360 Schritte |
| MPM WASM | D 43° | Gitter 0.2 mm, 1 Teilchen/Zelle, Tempo 2.1 | 673 | 6336 Teilchen, 360 Schritte |
| MPM WASM | A 11° | Gitter 0.2 mm, 8 Teilchen/Zelle, Tempo 2.1 | 11837 | 103200 Teilchen, 360 Schritte |
| MPM WASM | D 43° | Gitter 0.2 mm, 8 Teilchen/Zelle, Tempo 2.1 | 4223 | 50688 Teilchen, 360 Schritte |
| MPM WASM | A 11° | Gitter 0.28 mm, 8 Teilchen/Zelle, Tempo 0.7 | 6344 | 40176 Teilchen, 603 Schritte |
| MPM WASM | D 43° | Gitter 0.28 mm, 8 Teilchen/Zelle, Tempo 0.7 | 2766 | 18360 Teilchen, 603 Schritte |
| MPM JS | A 11° | Gitter 0.28 mm, 1 Teilchen/Zelle, Tempo 2.1 | 3004 | 5022 Teilchen, 257 Schritte |
| MPM JS | D 43° | Gitter 0.28 mm, 1 Teilchen/Zelle, Tempo 2.1 | 1636 | 2295 Teilchen, 257 Schritte |
| MPM WASM | A 11° | Gitter 0.14 mm, 8 Teilchen/Zelle, Tempo 2.1 | 40184 | 295120 Teilchen, 512 Schritte |
| MPM WASM | D 43° | Gitter 0.14 mm, 8 Teilchen/Zelle, Tempo 2.1 | 20031 | 143344 Teilchen, 512 Schritte |
| MPM WASM | A 11° | Gitter 0.14 mm, 8 Teilchen/Zelle, Tempo 0.7, volle Ruhephase | 108373 | 295120 Teilchen, 1401 Schritte |
| MPM WASM | D 43° | Gitter 0.14 mm, 8 Teilchen/Zelle, Tempo 0.7, volle Ruhephase | 51990 | 143344 Teilchen, 1401 Schritte |
