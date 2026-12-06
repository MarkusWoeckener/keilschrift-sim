# Tafel samt Undo und Redo lokal wiederherstellen

Status: ready-for-agent  
Blocked by: 01

Alle Schreibschritte einschließlich „Tafel leeren“ als reversiblen, automatisch gespeicherten Verlauf behandeln. [Spezifikation](../spec.md)

## Abnahmekriterien

- [ ] Zwei überlappende Keile setzen. Ein Undo stellt das volle Relief des ersten allein wieder her. Redo stellt die gemeinsame Vertiefung wieder her. Das Relief vor und nach der jeweiligen Wiederherstellung punktweise oder per Prüfsumme vergleichen.
- [ ] Eine beschriebene Tafel leeren. Sie ist leer. Ein einziges Undo stellt alle Keile an ihren ursprünglichen Positionen wieder her, ein einziges Redo leert sie erneut.
- [ ] Nach mehreren Schritten, darunter „Tafel leeren“, im Verlauf einen Schritt zurückgehen. Die App ohne manuelles Speichern schließen und am selben lokalen Einstieg im selben Browserprofil neu öffnen. Tafelzustand, nächster Undo-Schritt und nächster Redo-Schritt stimmen mit dem Zustand vor dem Schließen überein.
- [ ] Nach Undo einen anderen Keil setzen. Der neue Keil bleibt nach Neustart erhalten und der verworfene Redo-Zweig ist nicht mehr anwählbar. Bei ausgeschöpftem Verlauf ist die jeweilige Aktion als nicht verfügbar erkennbar.
