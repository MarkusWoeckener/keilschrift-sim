# Cloud-Messung Abweichung vom freigegebenen Stempel (#35)

Erzeugt mit `node .scratch/echtzeit-ton/messen.mjs --genauigkeit --fein`. Ein Abdruck auf leerer Tafel, gleicher Winkel wie der Stempel (A 11°, D 43°). RMS über alle Zellen, in denen Kandidat oder Stempel von 0 abweichen. MPM läuft hier als WASM; JS und WebGPU rechnen dieselben Gleichungen (WebGPU in 32 Bit, im Cloud-Browser höchstens 0,003 mm Unterschied zur WASM-Fassung).

| Kandidat | Haltung | RMS mm | tiefste Stelle mm (Kandidat / Stempel) | höchster Wulst mm | Wulstvolumen mm³ |
|---|---|---:|---|---|---|
| Höhenfeld | A | 0.0166 | -0.782 / -0.794 | 0.208 / 0.167 | 0.266 / 0.471 |
| MPM 0.28 mm, 1 T/Z, Tempo 2.1 | A | 0.0168 | -0.740 / -0.794 | 0.078 / 0.167 | 0.304 / 0.471 |
| MPM 0.2 mm, 1 T/Z, Tempo 2.1 | A | 0.0140 | -0.778 / -0.794 | 0.111 / 0.167 | 0.365 / 0.471 |
| MPM 0.2 mm, 8 T/Z, Tempo 2.1 | A | 0.0142 | -0.772 / -0.794 | 0.124 / 0.167 | 0.413 / 0.471 |
| MPM 0.14 mm, 8 T/Z, Tempo 2.1 | A | 0.0115 | -0.783 / -0.794 | 0.147 / 0.167 | 0.453 / 0.471 |
| MPM 0.14 mm, 8 T/Z, Tempo 0.7, volle Ruhe | A | 0.0097 | -0.780 / -0.794 | 0.127 / 0.167 | 0.398 / 0.471 |
| Höhenfeld | D | 0.0050 | -0.598 / -0.622 | 0.078 / 0.057 | 0.037 / 0.076 |
| MPM 0.28 mm, 1 T/Z, Tempo 2.1 | D | 0.0062 | -0.543 / -0.622 | 0.026 / 0.057 | 0.040 / 0.076 |
| MPM 0.2 mm, 1 T/Z, Tempo 2.1 | D | 0.0041 | -0.575 / -0.622 | 0.031 / 0.057 | 0.052 / 0.076 |
| MPM 0.2 mm, 8 T/Z, Tempo 2.1 | D | 0.0039 | -0.573 / -0.622 | 0.042 / 0.057 | 0.069 / 0.076 |
| MPM 0.14 mm, 8 T/Z, Tempo 2.1 | D | 0.0018 | -0.599 / -0.622 | 0.059 / 0.057 | 0.076 / 0.076 |
| MPM 0.14 mm, 8 T/Z, Tempo 0.7, volle Ruhe | D | 0.0015 | -0.604 / -0.622 | 0.067 / 0.057 | 0.068 / 0.076 |
