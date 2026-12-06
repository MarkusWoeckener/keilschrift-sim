# In die Tontafel schreiben und das Relief prüfen

Status: ready-for-agent  
Blocked by: —

Eine rohe Tontafel in Three.js darstellen. Den vorhandenen vorberechneten waagerechten Stempel aus der Blender-Erprobung für den ersten durchgängigen Schreibweg übernehmen. [Spezifikation](../spec.md)

## Abnahmekriterien

- [ ] In der Draufsicht folgt der Griffel der Maus. Bewegen ohne Klick lässt den Ton unberührt. Ein Klick setzt an dieser Stelle genau einen waagerechten Keil, auch bei vergrößerter Tafel.
- [ ] Zwei dicht benachbarte Abdrücke sind unter Streiflicht getrennt erkennbar. Für zwei überlappende Abdrücke entspricht die gemeinsame Vertiefung an jedem überdeckten Punkt der tieferen der beiden Einzelvertiefungen. Vertauschen der Setzreihenfolge ergibt dieselbe Vertiefung.
- [ ] Die Prüfansicht lässt sich frei drehen. Drehen und Zoomen setzen keine weiteren Keile. Nach dem Zurückschalten erscheinen dieselben Abdrücke an denselben Tafelpositionen und ein weiterer Klick setzt den nächsten Keil.
