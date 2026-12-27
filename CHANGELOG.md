# Versionsgeschichte

## 1.4.0 · 27. Dezember 2026

Heliotown bekommt Ziele. Bisher wuchs eine Stadt in den ersten Spieljahren und blieb danach stehen, während sich das Geld stapelte. Jetzt gibt es Aufgaben, Entscheidungen mit Folgen und lohnende Ausgaben für jede Stadtgröße.

### Neu

- **Sieben Szenarien** mit eigener Ausgangslage, Zeitlimit und Medaillen: Gründerzeit, Smogtal, Schuldenberg, Inselreich, Stoßzeit, Sonnenwende und Sturmküste.
- **Stadtaufträge** passen sich der Stadt an und bringen Geld und Sterne.
- **Stadtprofil** mit drei Richtungen zu je drei Stufen: Grüne Stadt, Wirtschaftsstandort oder Kulturmetropole.
- **Fünf Großprojekte** mit Monatsraten, von der sanierten Altstadt bis zum Raumfahrtzentrum.
- **18 Erfolge**, die für alle Städte im selben Browser gelten.
- **Buslinien**: Haltestellen setzen, Busse kaufen und Fahrgäste zählen. Linien mit benachbarten Haltestellen bilden ein Netz.
- **17 weitere Anträge** im Stadtrat. Viele erscheinen nur, wenn sie zur Stadt passen. Einige Beschlüsse melden sich Monate später zurück.
- **Sechs Landschaften** für neue Karten: Flusstal, Küste, Inseln, Seenplatte, Waldland und Ebene.

### Geändert

- **Stau hat Folgen.** Ab 12 % sinkt die Zufriedenheit, ab 15 % die Nachfrage nach Gewerbe und Industrie. Buslinien, Radwege und breitere Straßen helfen.
- Ab 2.000 Einwohnern kostet die **Stadtverwaltung** Geld, ab 10.000 deutlich mehr.
- Einmalige Kosten im Stadtrat und für Feste steigen ab 3.000 Einwohnern mit der Stadtgröße.
- Neue Anträge folgen nach sechs statt neun Monaten und in wechselnder Reihenfolge.

### Kompatibilität

Das Speicherformat bleibt bei 2. Städte aus 1.3.0 lassen sich weiterspielen. Große Städte nehmen wegen Stau und Verwaltung weniger ein als zuvor.

[Vergleich mit 1.3.0](https://github.com/armixlabs/Heliotown/compare/v1.3.0...v1.4.0)

## 1.3.0 · 16. Dezember 2026

Diese Veröffentlichung vereint die drei Ausbaustufen 1.1 bis 1.3. Alle Änderungen stehen gemeinsam im [Spielpaket für 1.3.0](https://github.com/armixlabs/Heliotown/releases/tag/v1.3.0) zur Verfügung.

### 1.1 · Schönere Stadt

- Neue Gebäudevarianten, Licht und Schatten, Baustellen mit Kränen und zusätzliche Wettereffekte in der isometrischen Ansicht.
- Baukatalog mit Suche, Vorschau der erreichbaren Einwohner und gemeinsamer Bestätigung mehrerer Bauaktionen im Planungsmodus.
- Die Stromanzeige berücksichtigt getrennte Netze. Das Info-Werkzeug zeigt mehrere Wachstumshemmnisse gleichzeitig.

### 1.2 · Lebendige Stadt

- 32 neue Gebäude und Anlagen erweitern den [Baukatalog](docs/SPIELANLEITUNG.md#baukatalog) auf 44 Einträge. Neue Ziele für große Städte sind etwa Freizeitpark, Börse und Kongresszentrum.
- Alleen, Radwege und vierspurige Straßen sowie weitere Fahrzeuge und Details entlang der Straßen.
- Vier buchbare Veranstaltungen, saisonale Feste und Feuerwerk zu besonderen Anlässen.
- Fotomodus mit PNG-Export, Fotoalbum und Zeitraffer aus Jahreskarten.
- Die Beispielstadt Lichterhafen startet mit 8.406 Einwohnern, pausierter Spielzeit und ausgeschaltetem Autosave.

### 1.3 · Bürgermeister

- Der Stadtrat zeigt die Zufriedenheit und ihre Einflussfaktoren. Sechs reguläre Vorlagen und die Soforthilfe bieten jeweils drei Entscheidungen. Mit einem Rathaus am Stromnetz stehen sieben Verordnungen zur Verfügung.
- Getrennte Steuern, einstellbare Dienstbudgets, Kredite, Besucher und Übernachtungen verändern den monatlichen Haushalt.
- Insgesamt 20 Ereignisse, darunter zehn Krisen. Bei einer neuen Krise sinkt eine höhere Spielgeschwindigkeit auf Stufe 1. Schutzdämme können die Hochwasserfolgen vorzeitig beenden.
- Brände und Krisen lassen sich zusammen deaktivieren. Die Einstellung für sichtbare Wettereffekte bleibt davon unabhängig.

### Spielstände und Kompatibilität

Vor dem Wechsel wichtige Städte über **Speichern → Aktuelles Spiel exportieren** sichern. Heliotown 1.3.0 importiert bestehende Heliotown- und SunCity-Dateien. Der bisherige Steuersatz gilt zunächst für alle drei Zonenarten. Die Jahreskarten beginnen bei älteren Städten mit dem ersten Laden in dieser Version.

Neue Speicherungen verwenden Format 2 und lassen sich in der alten Version nicht mehr öffnen. Fotoalbum und Chronik erhöhen den Platzbedarf. Wenn der Browser die automatische Speicherung ablehnt, zeigt das Spiel eine Warnung.

[Spielanleitung](docs/SPIELANLEITUNG.md) · [Technische Änderungen](docs/TECHNIK.md) · [Vergleich mit dem vorherigen Stand](https://github.com/armixlabs/Heliotown/compare/dcdc869fe748aaa06ef6da484cf058944a75c194...v1.3.0)
