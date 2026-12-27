# Heliotown 1.4.0 – Technische Dokumentation

Dieses Dokument beschreibt den Aufbau des Codes für alle, die Heliotown weiterentwickeln wollen. Die [Spielanleitung](SPIELANLEITUNG.md) beschreibt die Bedienung und enthält alle Baukosten. Die [Versionsgeschichte](../CHANGELOG.md) fasst die Änderungen zusammen.

## Grundprinzipien

- **Keine Abhängigkeiten, kein Build.** Reines JavaScript, HTML und CSS.
- **Läuft von `file://`.** Deshalb klassische `<script>`-Tags statt ES-Module (Browser blockieren Module bei `file://`) und kein `fetch` lokaler Dateien.
- **Ein globaler Namensraum `SC`.** Jede Datei ist eine selbstausführende Funktion, die ihre Teile an `window.SC` hängt. Die Ladereihenfolge in `index.html` ist wichtig: `data.js` → `i18n.js` → `city.js` → `state.js` → `transit.js` → `council.js` → `missions.js` → `sim.js` → `render.js` → `render3d.js` → `audio.js` → `panels.js` → `progress.js` → `ui.js`.
- **Übersetzungen.** Die Erweiterungen registrieren ihre Sprachpaare mit `SC.pair` in den Wörterbüchern aus `i18n.js`.
- **Alles prozedural gezeichnet.** Gebäude, Bäume, Autos und Rauch entstehen zur Laufzeit auf einem `<canvas>`.

## Module

| Datei | Inhalt |
|---|---|
| `data.js` | Konstanten (`SC.TER`, `SC.KIND`, `SC.COST`, `SC.CAPACITY`), Gebäudetypen `SC.BTYPES`, Werkzeuge `SC.TOOLS`, Zufallsgenerator, Formatierung, Ereignisbus (`SC.on`, `SC.emit`, `SC.notify`) |
| `i18n.js` | Übersetzungen Deutsch/Englisch (`SC.LANGS`), Übersetzungsfunktion `SC.t`, Sprachwahl (`SC.setLang`, `SC.detectLang`), Zahlenformat (`SC.locale`) |
| `city.js` | Neue Gebäude, Straßenwerkzeuge, Beispielstadt |
| `council.js` | `SC.Civic` für Politik, Ereignisse, Entscheidungen, Spielstandmigration und Jahreskarten |
| `transit.js` | `SC.Transit`: Buslinien, Routen, Fahrgäste, Staumaß und Linienplan |
| `missions.js` | `SC.Missions`: Messwerte, Szenarien, Stadtaufträge, Stadtprofil, Großprojekte und Erfolge, dazu weitere Anträge für den Stadtrat |
| `progress.js` | Anzeige am linken Rand, Zieldialog, Szenarioauswahl und Linienplanung |
| `panels.js` | Stadtrat, Chronik, Fotomodus und Planung auf einer Kopie des Spielstands |
| `state.js` | Spielstand anlegen (`SC.createState`, `SC.newGame`), Kartengenerator, Bauaktionen (`SC.Act`), Serialisierung, `localStorage`-Verwaltung (`SC.Storage`) |
| `sim.js` | Simulation (`SC.Sim`): Stromnetz, Straßenanbindung, Umweltkarten, Statistik, Nachfrage, Zonenwachstum, Brände, Haushalt, Berater |
| `render.js` | 2D-Draufsicht (`SC.Render`) und Minikarte |
| `render3d.js` | Isometrische 3D-Ansicht (`SC.RenderIso`) |
| `audio.js` | Klänge (`SC.Audio`): kurze Effekte mit `play(name)` und Stadtatmosphäre mit `ambience({...})`, alles live mit der Web-Audio-API erzeugt |
| `ui.js` | Spielschleife, Maus/Touch/Tastatur, Werkzeugleiste, Menüs, Dialoge (`SC.Game`) |

## Datenmodell

Die Karte ist ein Raster aus `W × H` Feldern. Jede Eigenschaft liegt in einem eigenen typisierten Array der Länge `N = W·H`; der Index eines Feldes ist `i = y·W + x`.

**Gespeicherte Karten** (Teil des Spielstands):

| Array | Typ | Bedeutung |
|---|---|---|
| `terrain` | `Uint8` | 0 Wiese, 1 Wasser, 2 Wald |
| `kind` | `Uint8` | 0 leer, 1 Straße, 2 Leitung, 3 Straße mit Leitung, 4 Zone, 5 Gebäude, 6 Trümmer |
| `zone` | `Uint8` | 1 Wohnen, 2 Gewerbe, 3 Industrie (bei `kind = 4`) |
| `lvl` | `Uint8` | Ausbaustufe 0–3 bei Zonen; **Gebäudetyp-ID** bei `kind = 5` |
| `vari` | `Uint8` | Zufallswert für optische Varianten |
| `street` | `Uint8` | 0 normal, 1 Allee, 2 vierspurig, 3 Radweg |
| `fire` | `Uint8` | 0 = kein Brand, sonst Brenndauer in Tagen |

Dazu kommt die Liste `buildings` mit Einträgen `{ t, x, y }` (Typ-ID und linke obere Ecke) für mehrfeldrige Gebäude wie Kraftwerke.

**Abgeleitete Karten** (werden nach dem Laden neu berechnet, `SC.allocDerived`): `origin` (Ursprungsfeld eines Gebäudes), `powered`, `roadDist`, `pollution`, `crime`, `landValue`, `traffic` sowie die Versorgungsabdeckung `cov.police | fire | school | hospital | park | leisure | levee` (je 0–1).

## Simulation

**Zeit.** Ein Takt (`Sim.tick`) ist ein Spieltag; 30 Tage ergeben einen Monat. Die Geschwindigkeitsstufen entsprechen 200, 70 und 18 ms pro Tag (`SC.SPEEDS`).

**Pro Tag** wird ein Dreißigstel aller Felder auf Wachstum geprüft. Damit das nicht zeilenweise sichtbar ist, läuft der Durchlauf mit einer Primzahl-Schrittweite (7919) über die Karte. Außerdem werden Brände fortgeschrieben, Statistik und Nachfrage neu gezählt.

**Pro Monat** (`Sim.monthly`) werden alle Karten neu berechnet, der Haushalt verbucht, eventuell ein Brand ausgelöst, Verlauf, Meilensteine und Berater-Hinweise aktualisiert.

**Stromnetz.** `Sim.computePower` fasst zuerst die aktiven Effekte in `s.fx` zusammen. Pro verbundenem Netz verteilt eine Breitensuche die verfügbare Leistung. Jedes Zonenfeld und jedes Gebäudefeld mit Strombedarf verbraucht eine Einheit. Solardächer versorgen das eigene Feld. Für stromabhängige Einrichtungen prüft `SC.Civic.working` das Ursprungsfeld. Die Wirkung von Diensten hängt zusätzlich vom jeweiligen Budget ab.

**Straßenanbindung.** Breitensuche mit 8 Nachbarn von allen Straßenfeldern aus. Zonen brauchen eine Straße in höchstens 3 Feldern Abstand.

**Umweltkarten.** Quellwerte werden mit mehreren Durchläufen eines 3×3-Box-Filters verteilt:

- *Verschmutzung:* Industrie (50 je Stufe), Gewerbe (6 je Stufe), Kohlekraftwerk, Verkehr; Wald und Parks senken sie.
- *Kriminalität:* Bebauungsdichte, niedriger Bodenwert; Polizeiabdeckung senkt sie stark.
- *Bodenwert:* Nähe zu Wasser und Wald, Parks, Stadion, Schulen, Krankenhäuser, Polizei; Verschmutzung und Kriminalität senken ihn.

**Nachfrage** (Werte −1 bis +1). Mit Einwohnern `P`, Gewerbe-Jobs `C`, Industrie-Jobs `I`, `J = C + I + zusätzliche Arbeitsplätze` und Erwerbsbevölkerung `0,55·P`:

```
Wohnen     = (J − 0,55·P + 100) / max(100, 0,275·P + 0,2·J)
Industrie  = (0,30·P − I + 40)  / max(60, 0,15·P)
Gewerbe    = (0,22·P + 0,1·I − C + 20) / max(40, 0,1·P)
```

Jede Zone hat ihren eigenen Steuersatz. Pro Prozentpunkt über 7 sinkt die Nachfrage um 0,07. Die Zufriedenheit verändert die Wohnnachfrage um 0,003 pro Punkt Abweichung vom Grundwert 60. Besucher erhöhen die Gewerbenachfrage um bis zu 0,2. Stadion, Verordnungen und Ereignisse liefern weitere Effekte.

**Wachstum einer Zone** (`evalZone`). Ohne Straße oder Strom schrumpft sie. Sonst ergibt sich eine Bewertung aus Nachfrage, Bodenwert, Verschmutzung, Kriminalität und (bei Wohnen) Schulen und Krankenhäusern. Ist sie positiv, steigt die Ausbaustufe mit einer Wahrscheinlichkeit; stark negativ sinkt sie. Die höchste Stufe hängt von der Einwohnerzahl ab (unter 250 → Stufe 1, unter 2.000 → Stufe 2, sonst 3) und bei Wohnen und Gewerbe zusätzlich vom Bodenwert.

Einwohner bzw. Arbeitsplätze je Stufe (`SC.CAPACITY`):

| Zone | Stufe 1 | Stufe 2 | Stufe 3 |
|---|---|---|---|
| Wohnen (Einwohner) | 12 | 40 | 110 |
| Gewerbe (Jobs) | 8 | 25 | 70 |
| Industrie (Jobs) | 12 | 35 | 80 |

**Brände.** Monatlich kann ein bebautes Zonenfeld Feuer fangen (seltener mit Feuerwehrabdeckung, häufiger bei Industrie). Feuer breitet sich mit 6 % pro Tag auf brennbare Nachbarn aus, wird bei Feuerwehrabdeckung nach einigen Tagen gelöscht und brennt sonst nach 22 Tagen nieder. Kraftwerke und Feuerwachen brennen nicht. In den Einstellungen abschaltbar.

**Haushalt.** `Sim.estimateBudget` berechnet den Saldo für Vorschau und Monatswechsel aus getrennten Steuern, Tourismus, Ereignissen, Gebäude- und Infrastrukturkosten, Verordnungen und Kreditzinsen. Schulden kosten monatlich 0,5 %. Der Schwierigkeitsgrad multipliziert Unterhaltskosten mit 0,85, 1 oder 1,15.

**Nahverkehr.** `SC.Transit.update` läuft zu Beginn von `Sim.computeMaps` und leitet aus `civic.lines` alles Weitere ab (`s.transit`). `Bus.path` sucht den kürzesten Straßenweg. Benachbarte Haltestellen verbinden Linien zu einem Netz. Die Fahrgäste folgen aus erreichbaren Einwohnern und Jobs, begrenzt durch die Busse. Der Anteil der Pendler im Bus senkt den Verkehr in der Nähe der Haltestellen. `Bus.congestion` fasst die Straßenlast zu einem Wert von 0 bis 100 zusammen (`s.jam`, `stats.congestion`).

**Ziele.** Alle Ziele haben die Form `{ k, n, le, key }`: Messwert aus `SC.Missions.metrics`, Zielwert, „höchstens“ statt „mindestens“ und bei `built` der Gebäudeschlüssel. `Missions.month` prüft nach der Monatsabrechnung zuerst das Szenario, dann Aufträge und Erfolge. `Missions.effects` liefert die Wirkung von Stadtprofil, fertigen Großprojekten und der Ausgangslage eines laufenden Szenarios an `SC.Civic.update`.

**Verwaltung.** `estimateBudget` rechnet je Einwohner über 2.000 monatlich 0,05 € und über 10.000 weitere 0,08 €, multipliziert mit dem Schwierigkeitsgrad.

**Stadtrat.** `SC.Civic.month` aktualisiert Fristen und Anträge. Krisen haben Vorrang. Die Folgen wirken zeitlich begrenzt über `s.fx`. Ein Beispiel ist Hochwasser. Die Simulation prüft am Monatswechsel, ob die Schutzdämme alle bebauten Ufer abdecken. Die Chronik speichert kompakte Jahreskarten und bis zu sechs Fotovorschauen.

### Monatswechsel und Entscheidungen

1. `Sim.monthly` prüft den Hochwasserschutz und verbucht den Saldo für den abgelaufenen Monat. Die Vorschau im Haushalt verwendet dieselbe Berechnung wie die Abrechnung.
2. Nach der Prüfung auf Brände speichert die Simulation bis zu 600 Monatswerte mit Einwohnern, Kassenstand, Jobs, Zufriedenheit und Saldo. Sie aktualisiert die Meilensteine und Beraterhinweise.
3. Der Kalender wechselt zum neuen Monat. `SC.Civic.month` verkürzt Laufzeiten, reaktiviert aufgeschobene Anträge und löst neue Ereignisse aus. Im Januar entsteht eine Jahreskarte. Anschließend berechnet `Sim.recomputeAll` den neuen Zustand und die Oberfläche kann die Stadt automatisch speichern.
4. Eine Entscheidung in `SC.Civic.choose` verrechnet die einmaligen Kosten sofort. Laufende Beschlüsse stehen in `civic.actions`, Ereignisse in `civic.active` und Verordnungen in `civic.laws`. `SC.Civic.update` fasst ihre Auswirkungen bei jeder Neuberechnung zusammen.

Bei bewohnten Städten bildet `Sim.countStats` die Zufriedenheit aus dem Grundwert 60 und den Beiträgen in `stats.factors`. Der Wert liegt zwischen 0 und 100. Die Anzeige im Stadtrat und die Nachfrageberechnung greifen auf denselben Wert zu. Bei unbewohnten Städten entfällt der Einfluss auf die Nachfrage.

## Darstellung

Beide Renderer haben dieselbe Schnittstelle, die `ui.js` über die Variable `R` nutzt: `init`, `draw`, `screenToTile`, `screenToMapF`, `centerOn`, `getCenter`, `zoomAt`, `clampView`, `viewportCorners`, `setState`, `rotate`, `view { x, y, ts }`.

**2D-Draufsicht** (`render.js`). Erst der Boden, dann Objekte zeilenweise von oben nach unten, damit höhere Gebäude korrekt verdeckt werden. Gebäude erhalten durch eine versetzte Dachfläche und eine Frontwand einen leichten Tiefeneindruck.

**3D-Ansicht** (`render3d.js`). Isometrische Projektion im Verhältnis 2:1:

```
Bildschirm-x = (wx − wy) · ts − view.x
Bildschirm-y = (wx + wy) · ts/2 − wz · 1,15·ts − view.y
```

`wx, wy` sind gedrehte Kartenkoordinaten, `wz` die Höhe in Feldbreiten. Die Drehung (`rot` 0–3) wird über `rotF`/`unrotF` auf Karten- und Weltkoordinaten abgebildet, für Richtungen über `rotDelta`. Gezeichnet wird in drei Durchgängen: Boden (ohne Reihenfolge), optional Overlay, dann Objekte diagonal von hinten nach vorn (aufsteigende Summe `rx + ry`). Himmel, Boden und Overlay landen in einem Zwischenspeicher (`groundCanvas`), der nur erneuert wird, wenn sich Ansicht, Stadt oder Tageszeit ändern; das Wasser animiert dadurch in etwa drei Schritten pro Sekunde. Mehrfeldrige Gebäude werden auf ihrem vordersten Feld gezeichnet. Bei sehr hohen Nachbargebäuden kann es dadurch an den Kanten selten zu kleinen Überdeckungsfehlern kommen.

Grundformen sind Quader (`box`, `roofBox` mit Attika), Satteldachhäuser (`gable`), Pyramiden, Zylinder (`cyl` für Tanks und Schornsteine), Einzelfenster (`windows`) und Glasfassaden mit Fensterbändern (`bands`). Drei Detailstufen hängen an der Zoomstufe: unter 8 Pixel halber Kachelbreite einfache Quader, ab 10 (`D1`) Dachränder, Bäume und Parkplätze, ab 18 (`D2`) Einzelfenster, Zebrastreifen und Dachaufbauten.

**Gelände.** `gfx(s)` berechnet je Spielstand einmalig (WeakMap) weiche Grüntöne aus Rauschen, den Abstand jedes Wasserfelds zum Ufer (hellere Flachwasserzonen) und die Verteilung von Nadel- und Laubwald. Sandstreifen und Brandung entstehen an Kanten zwischen Land und Wasser.

**Farben und Nacht.** Alle Flächen holen ihre Farbe über `col(farbe, helligkeit)`. Die Funktion dunkelt je nach Nachtstufe `NL` (0–8) ab und tönt bläulich; Ergebnisse liegen in einem Cache je Stufe. Lichter (erleuchtete Fenster, Laternen) werden mit `quadRaw` ungetönt gezeichnet. Lichtscheine sammelt `glow()` und `drawGlows()` zeichnet sie am Ende additiv. Die Tageszeit kommt aus `ui.night` (0 = Tag, 1 = Nacht); `ui.js` berechnet sie aus der Spielzeit (ein Tag = 5 Minuten Echtzeit). Bei aktivem Overlay ist immer Tag.

**Bauanimation.** Der Renderer vergleicht pro Bild `lvl` und `kind` mit dem letzten Stand. Neue oder gewachsene Gebäude bekommen einen Zeitstempel und werden je nach Größe und Stufe 650 oder 2.100 ms lang über den Höhenfaktor `ZK` von klein auf volle Höhe gezeichnet.

**Vorschau.** Für Gebäude-Werkzeuge zeichnet der Renderer das echte Gebäude halbtransparent an der Mausposition (`preview.ghost`).

**Leistung.** `ui.js` misst die Zeichendauer und zeichnet nur jedes zweite Bild, wenn sie im Mittel über 14 ms liegt.

**Jahreszeiten.** `SC.seasonOf(monat)` liefert 0 Winter (Dez–Feb), 1 Frühling, 2 Sommer, 3 Herbst. Der Renderer wählt danach die Grünpalette (`grassOf`), färbt Laubbäume (Herbstlaub, Blüten, kahl mit Schnee) und deckt im Winter alle Dächer über 0,2 Höhe mit Schnee ein (`roofCol`). Autos und Container bleiben dadurch farbig.

**Wetter.** Der normale Wechsel zwischen trockenen Phasen, Regen und Schnee wird von Ereignissen wie Gewitter und Schneesturm beeinflusst. Die Einstellung `G.weatherOn` steuert die Darstellung. Die Simulation der Krisen wird separat über die Katastrophen-Einstellung gesteuert.

**Bewegte Objekte.** `agents(s, g)` hält je Spielstand Autos, Boote, Feuerwehrfahrzeuge und Wolken. Autos fahren von Kachel zu Kachel: An jedem Feld wählen sie die nächste Richtung unter den Straßennachbarn (geradeaus dreifach gewichtet, Wenden nur in Sackgassen) und fahren rechts. Ihre Zahl richtet sich nach dem Verkehr (`s.traffic`) und ist auf 450 bzw. 0,6 je Straßenfeld begrenzt. Boote fahren nur auf Wasser mit mindestens zwei Feldern Uferabstand. Bei einem Brand mit Feuerwehr in Reichweite sucht `truckPath` per Breitensuche den Weg über Straßen von der nächsten Wache; das Fahrzeug fährt mit 3,2 Feldern pro Sekunde und bleibt nach dem Löschen noch kurz stehen. Alle Fahrzeuge werden je Kachel einsortiert und in der Objekt-Schleife gezeichnet, damit Gebäude sie richtig verdecken.

**Wahrzeichen.** Rathaus, Leuchtturm, Fernsehturm, Schloss und Bürgermeistervilla haben in `SC.BTYPES` die Flags `landmark` und `unique`, der Leuchtturm zusätzlich `coastal`. `Act.checkBuilding` liefert −4, wenn es das Gebäude schon gibt, und −5, wenn ein Küstengebäude kein Wasser berührt. Ihre Wirkung landet wie beim Stadion in `cov.leisure` (Bodenwert). Sie brennen nicht.

**Minikarte.** Ein Pixel pro Feld, per `ImageData` erzeugt und skaliert gezeichnet; der sichtbare Bereich wird als Vieleck eingezeichnet, damit er auch in der gedrehten 3D-Ansicht stimmt.

## Rückmeldungen an den Spieler

**Entwicklung im Info-Panel.** `Sim.growthInfo(s, i)` wertet für ein Zonenfeld dieselben Größen aus wie das Wachstum (`evalZone`): Straße, Strom, Nachfrage, Bodenwert-Grenzen (20 für Stufe 2, 42 für Stufe 3), Einwohner-Grenzen (250 bzw. 2.000), Verschmutzung, Kriminalität und Steuersatz. Es liefert eine Liste von Übersetzungsschlüsseln (`gr.*`), die `ui.js` anzeigt.

**Hinweise mit Ort.** Berater-Meldungen speichern in ihren Parametern `x`, `y` und `ov` (die passende Ansicht). Ein Klick auf Laufschrift oder Meldung zentriert die Karte dort, öffnet das Info-Panel und blendet die Ansicht ein. `findTile` in `sim.js` sucht dafür ein passendes Feld (zufällig gestartet, damit nicht immer dieselbe Ecke kommt).

**Bürgerstimmen.** `voices()` in `sim.js` wählt etwa alle zwei Monate ein aktuelles Thema (Verschmutzung, Kriminalität, Verkehr, Jobs, Steuern, Strom, Parks, Wahrzeichen …), gewichtet nach Dringlichkeit, und meldet eine von drei Varianten (`voice.<thema>.<n>`) als Meldung vom Typ `voice`, wenn möglich mit Ort.

## Rückgängig

`SC.Undo` (`state.js`) merkt sich je Bauaktion nur die tatsächlich geänderten Felder, die Änderungen an der Gebäudeliste und den bezahlten Betrag: `Undo.begin(s)` vor der Aktion, `Undo.commit(s, snap)` danach. `Undo.undo(s)` stellt genau diese Felder wieder her und erstattet das Geld; Wachstum, das seither woanders passiert ist, bleibt erhalten. Der Stapel fasst 15 Aktionen und wird beim Laden oder Starten eines Spiels geleert.

### Planungsmodus und Fotos

Beim Öffnen des Planungsmodus erzeugt `panels.js` über die Speicherfunktionen eine unabhängige Kopie des Spielstands mit eigenem Undo-Stapel. Die Simulation pausiert. Das automatische Speichern greift über `panels.original()` auf die bestätigte Stadt zu. Beim Bestätigen übernimmt das Spiel Karten, Gebäude und Kassenstand, berechnet abgeleitete Felder neu und bündelt den Plan zu einer Undo-Aktion. Beim Verwerfen bleibt die ursprüngliche Stadt erhalten.

Der Fotomodus verwendet die isometrische Ansicht mit festem Sonnenstand. Das PNG entsteht aus dem Haupt-Canvas. Die Stadt speichert nur JPEG-Vorschauen mit 300 Pixeln Breite. Die Chronik kodiert zwei Kartenfelder pro Byte. Sie behält die erste Karte und bis zu 35 weitere Jahreskarten, 100 Chronikeinträge und sechs Fotos.

## Mehrsprachigkeit

Die Wörterbücher `de` und `en` aus `js/i18n.js` werden von `city.js`, `transit.js`, `council.js`, `missions.js`, `panels.js` und `progress.js` ergänzt.

- **`SC.t(key, params)`** liefert den Text in der aktuellen Sprache (`SC.lang`). Fehlt er dort, wird Deutsch verwendet, sonst der Schlüssel selbst.
- **Platzhalter** wie `{city}` werden durch `params` ersetzt. Zahlen werden dabei im Format der Sprache ausgegeben (`2.000` bzw. `2,000`). Ein Wert mit vorangestelltem `@` wird selbst übersetzt, z. B. `{ b: '@b.stadium' }`.
- **Listen** (Monate, Stadtgrößen, Ausbaustufen) sind Arrays; `SC.t('class.2')` liefert das dritte Element von `class`.
- **Gebäude und Werkzeuge** haben keine festen Namen mehr: `name`, `desc` und `groupName` sind Getter, die `b.<key>` bzw. `tool.<id>` übersetzen. Ebenso sind `SC.MONTHS` und `SC.ZONE_NAMES` Getter.
- **Feste Texte in `index.html`** tragen `data-i18n="schluessel"` (Textinhalt) oder `data-i18n-title="schluessel"` (Tooltip). `applyStaticTexts()` in `ui.js` setzt sie beim Start und beim Sprachwechsel.
- **Sprachwechsel** (`SC.Game.setLanguage`) baut Werkzeugleiste, Ansichten-Knöpfe, Kopfleiste, Laufschrift und Info-Panel neu auf. Die Wahl liegt in `heliotown.v1.pref.lang`. Ohne gespeicherte Wahl entscheidet die Browsersprache (Deutsch für `de*`, sonst Englisch).
- **Geld** wird je Sprache formatiert: `20.000 €` bzw. `€20,000`.

**Meldungen** speichert `SC.notify(s, key, params, type)` als `{ k, p, m, y, type }`: Schlüssel, Parameter, Monat und Jahr. So erscheinen auch ältere Meldungen nach einem Sprachwechsel übersetzt. `SC.msgText(e)` und `SC.msgDate(e)` erzeugen den Text. Spielstände aus der Zeit vor der Mehrsprachigkeit enthalten fertigen Text (`{ d, msg, type }`); er wird unverändert angezeigt.

**Neue Sprache hinzufügen:** In `i18n.js` ein weiteres Objekt mit allen Schlüsseln anlegen (am einfachsten `en` kopieren und übersetzen), in `SC.LANGS`, `SC.LANG_LIST` und `SC.LOCALES` eintragen und den Eintrag `lang.name` setzen. Die Sprachauswahl im Menü erscheint dann automatisch. Auch die Sprachpaare der Erweiterungsmodule ergänzen. Optional `SC.detectLang` erweitern und das Währungsformat in `SC.fmtMoney` (`data.js`) anpassen.

## Speicherformat

Die Spielversion steht in `SC.RELEASE` und erscheint im Hauptmenü. Die separate Zahl `SC.VERSION` kennzeichnet das Speicherformat. Für Spielversion 1.4.0 ist das Format 2.

`SC.serialize` erzeugt ein JSON-Objekt:

```json
{
  "app": "Heliotown",
  "v": 2,
  "civic": { "rates": [7, 7, 7], "laws": [], "debt": 0 },
  "name": "Sonnenberg", "W": 96, "H": 96, "seed": 657589908,
  "money": 20000, "tax": 7, "day": 1, "month": 0, "year": 2025,
  "buildings": [{ "t": 1, "x": 40, "y": 30 }],
  "history": [], "log": [], "flags": {}, "advisor": {},
  "maps": { "terrain": "<Base64>", "kind": "...", "zone": "...", "lvl": "...", "vari": "...", "fire": "...", "street": "..." }
}
```

Jede Karte in `maps` ist **lauflängenkodiert** (Paare aus Anzahl 1–255 und Wert) und dann **Base64**-kodiert. Das Beispiel ist gekürzt. In `civic` stehen auch Buslinien (`lines`), Szenario, Aufträge, Sterne, Stadtprofil, Großprojekte, vorgemerkte Folgeanträge (`queue`), Budgets, laufende Beschlüsse, Anträge, Ereignisse, Chronik und Fotoalbum. Spielstände der Version 1 übernehmen `tax` für alle drei Steuersätze und starten mit normalen Straßen. Das Präfix für den Browserspeicher bleibt gleich.

**Speicherorte im `localStorage`** (Präfix `heliotown.v1.`):

| Schlüssel | Inhalt |
|---|---|
| `heliotown.v1.index` | Liste der Spielstände (Name, Stadt, Einwohner, Datum, Größe) |
| `heliotown.v1.slot.<id>` | Spielstand als JSON; `auto` ist der Autosave |
| `heliotown.v1.pref.view` / `pref.rot` / `pref.lang` | gewählte Ansicht, Drehung und Sprache |
| `heliotown.v1.pref.medals` / `pref.awards` | beste Medaille je Szenario und freigeschaltete Erfolge |

Exportierte Dateien (`*.heliotown.json`) enthalten genau dasselbe JSON. Beim Laden prüft `SC.deserialize` das Feld `app` und lehnt Spielstände einer neueren Version (`v`) ab.

**Früherer Name „SunCity“.** Spielstände aus der Zeit vor der Umbenennung tragen `"app": "SunCity"` und werden weiterhin akzeptiert. Beim Laden von `state.js` kopiert `migrateLegacy()` einmalig alle Einträge mit dem alten Präfix `suncity.v1.` auf `heliotown.v1.` und entfernt die alten Einträge erst, wenn alles kopiert ist. Gibt es bereits Einträge mit dem neuen Präfix, passiert nichts.

## Erweitern

**Neues Gebäude.** Den Eintrag in `city.js` hinten anfügen, damit die Typ-IDs alter Spielstände erhalten bleiben. Texte in beiden Sprachen angeben und beide Renderer ergänzen. Neue Versorgungsarten benötigen passende Karten in `SC.allocDerived` und `Sim.computeMaps`.

**Neues Szenario.** `scenario(...)` in `missions.js` mit Karte, Zielen, Fristen und optional `setup` und `fx` aufrufen. Die Ziele dürfen am Start nicht erfüllt sein, das prüft ein Test.

**Neuer Antrag.** `SC.Civic.proposal(id, de, en, optionen, { when, chain })`. `when` ist die Voraussetzung. Ein sechster Wert `{ id, after }` an einer Option merkt einen Folgeantrag vor, der selbst `chain: true` trägt.

**Neue Kennzahl oder Ansicht:** Karte in `Sim.computeMaps` berechnen, in `overlayColor` beider Renderer einfärben in `OVERLAYS` und `legend()` (`ui.js`) eintragen und die Texte `ov.<key>` (und ggf. `lg.<key>`) in beiden Sprachen ergänzen.

**Spielstand-Format ändern:** `SC.VERSION` erhöhen und in `SC.deserialize` ältere Versionen umwandeln, damit vorhandene Spielstände ladbar bleiben.

## Testen

Mit `node --test tests/heliotown.test.js` laufen die Tests ohne zusätzliche Pakete. Sie prüfen unter anderem Buslinien, Szenarien, Aufträge, beschädigte Zieldaten, Landschaften, Bauaktionen, Finanzierung, Stadtrat, Ereignisse, Migration und mehrjährige Simulationen. Der Canvas-Test prüft Zeichenaufrufe und Koordinaten. Das Aussehen und die Bedienung müssen zusätzlich im Browser geprüft werden.

Für Tests im Browser genügt ein beliebiger lokaler Webserver im Projektordner, zum Beispiel `python3 -m http.server`.
