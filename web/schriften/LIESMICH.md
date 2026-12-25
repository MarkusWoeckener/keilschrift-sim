# Keilschrift-Schriften

Diese Schriften zeigen ATF-Vorlagen als Keilschriftzeichen. Alle stehen unter der **SIL Open Font License 1.1** ([OFL.txt](OFL.txt)) und liegen hier **unverändert** so, wie ihre Urheber sie veröffentlicht haben. Die Einzeldatei bettet dieselben Bytes gzip-komprimiert ein und entpackt sie im Browser wieder.

| Datei | Schrift | Copyright | Reservierter Schriftname | Bezug |
|---|---|---|---|---|
| `CuneiformComposite.ttf` | CuneiformComposite 1.001 | Copyright (c) 2004–2007 Steve Tinney und Michael Everson | CuneiformComposite | Oracc (oracc.museum.upenn.edu) |
| `CuneiformOB.ttf` | CuneiformOB 1.001 (altbabylonisch) | Copyright (c) 2009 Steve Tinney | CuneiformOB | Oracc |
| `CuneiformNA.ttf` | CuneiformNA 001.002 (neuassyrisch) | Copyright (c) 2008 Steve Tinney | CuneiformNA | Oracc |
| `noto-sans-cuneiform-cuneiform-400-normal.woff2` | Noto Sans Cuneiform 2.001 | Copyright 2022 The Noto Project Authors (https://github.com/notofonts/cuneiform) | keiner | npm-Paket `@fontsource/noto-sans-cuneiform` 5.3.1 |

Copyright und Lizenzhinweis stehen zusätzlich in den Namenstabellen der Schriftdateien. Die App zeigt Herkunft und Lizenztext unter **Quellen und Lizenzen** in der ATF-Vorlage.

## Abgeleitete Keildaten

`web/atf/keildaten.js` nennt zu 466 Zeichen aus CuneiformNA und 982 Zeichen aus CuneiformOB Lage, Länge und Kopfbreite jedes Keils, für **Keile prüfen** bei ATF-Vorlagen. `node tools/keildaten.mjs` erzeugt die Datei aus den Umrissen der Schriften. Sie ist ein abgeleitetes Werk und steht wie die Schriften unter der SIL Open Font License 1.1. Bei 32 seltenen Zeichen aus CuneiformOB erklären die Keile weniger als 95 % der Zeichenfläche, dort weist die App darauf hin.

## Nicht enthalten

Die Schriften **Santakku**, **Santakku M**, **Assurbanipal**, **Esagil** und **Ullikummi** von Sylvie Vanséveren sind frei für wissenschaftliche Nutzung, ihre Weitergabe in einer App ist aber nicht ausdrücklich erlaubt. Sie liegen deshalb nicht im Repository und nicht in der Einzeldatei. Die App nutzt sie, wenn sie auf dem Computer installiert sind oder über **Eigene Schrift laden** gewählt wurden. Selbst geladene Schriften bleiben nur im Browser dieses Computers.

## Prüfsummen (SHA-256)

```
73165645732beb72f89d9c6a154124b671752585d29de804ebd8af81a7f9ff4c  CuneiformComposite.ttf
f5b4ff9956be25ea8d687f28b679c55b1a852a02bc58e59d5a98f38b58e9edd1  CuneiformNA.ttf
3b721bdfc9b701f6fe16aef78478c4a0439a9226f0420dc7d37fc2fa1fdf9d4c  CuneiformOB.ttf
3eafa9f48a3a128b76b2d39e74ee408800ef856e0392cdae5e425e7a4959bb4e  noto-sans-cuneiform-cuneiform-400-normal.woff2
```
