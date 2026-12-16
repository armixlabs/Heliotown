'use strict';
/* Heliotown – Übersetzungen (Deutsch / Englisch)
 *
 * SC.t('schluessel', { name: 'Wert' }) liefert den Text in der aktuellen Sprache.
 * Platzhalter in geschweiften Klammern werden ersetzt. Beginnt ein Parameterwert mit '@',
 * wird er selbst als Schlüssel übersetzt (z. B. { b: '@b.stadium' }).
 * Fehlt ein Text in der aktuellen Sprache, wird Deutsch verwendet, sonst der Schlüssel.
 */
(function (SC) {
  const de = {
    // Allgemein
    'app.tagline': 'Plane, baue und verwalte deine eigene Stadt.',
    'app.defaultCity': 'Heliotown',
    'btn.back': 'Zurück', 'btn.close': 'Schließen', 'btn.ok': 'OK',
    'lang.name': 'Deutsch',

    // Hauptmenü
    'menu.resume': 'Zurück zum Spiel', 'menu.continue': 'Weiterspielen', 'menu.new': 'Neues Spiel',
    'menu.load': 'Spiel laden / speichern', 'menu.import': 'Spielstand-Datei importieren',
    'menu.settings': 'Einstellungen', 'menu.help': 'Anleitung', 'menu.language': 'Sprache',
    'menu.offline': 'Läuft komplett offline. Spielstände werden lokal in diesem Browser gespeichert –<br>zum Umziehen auf einen anderen PC als Datei exportieren.',
    'menu.residents': '{n} Einwohner',

    // Neues Spiel
    'ng.title': 'Neues Spiel', 'ng.name': 'Stadtname', 'ng.size': 'Kartengröße',
    'ng.small': 'Klein', 'ng.medium': 'Mittel', 'ng.large': 'Groß',
    'ng.water': 'Wasser', 'ng.little': 'Wenig', 'ng.normal': 'Normal', 'ng.much': 'Viel',
    'ng.diff': 'Schwierigkeit', 'ng.easy': 'Leicht', 'ng.hard': 'Schwer',
    'ng.disasters': 'Katastrophen', 'ng.fires': 'Brände können ausbrechen',
    'ng.seed': 'Karten-Nr.', 'ng.newMap': 'Neue Karte', 'ng.preview': 'Vorschau', 'ng.go': 'Stadt gründen',
    'ng.confirm': 'Das aktuelle Spiel wird beendet. Nicht gespeicherter Fortschritt geht verloren (außer im Autosave). Fortfahren?',
    'ng.tip': 'Tipp: Baue zuerst ein Kraftwerk, dann Straßen und Zonen. Öffne ❓ für die Anleitung.',
    'ng.names': ['Sonnenstadt', 'Neu-Sonnfeld', 'Lichtenau', 'Sonnenberg', 'Helioshafen', 'Goldtal', 'Sommerau'],

    // Kopfleiste und Seitenleiste
    'tb.menu': 'Hauptmenü', 'tb.date': 'Datum', 'tb.money': 'Kassenstand', 'tb.pop': 'Einwohner',
    'tb.power': 'Strom: verbraucht / Kapazität (Felder)', 'tb.rci': 'Nachfrage: Wohnen / Gewerbe / Industrie',
    'rci.r': 'W', 'rci.c': 'G', 'rci.i': 'I',
    'tb.pause': 'Pause [Leertaste]', 'tb.slow': 'Langsam [1]', 'tb.normal': 'Normal [2]', 'tb.fast': 'Schnell [3]',
    'tb.rotL': 'Ansicht nach links drehen [Z]', 'tb.rotR': 'Ansicht nach rechts drehen [X]',
    'tb.budget': 'Haushalt', 'tb.stats': 'Statistik', 'tb.save': 'Speichern', 'tb.help': 'Hilfe',
    'view.2d': '2D-Ansicht', 'view.3d': '3D-Ansicht',
    'view.to2d': 'Zur Draufsicht wechseln [V]', 'view.to3d': 'Zur 3D-Ansicht wechseln [V]',
    'side.view': 'Ansicht', 'side.minimap': 'Klicken zum Hinspringen', 'ticker.title': 'Klicken für alle Nachrichten',

    // Werkzeuggruppen, Werkzeuge, Gebäude
    'grp.tools': 'Werkzeuge', 'grp.infra': 'Infrastruktur', 'grp.zones': 'Zonen',
    'grp.energy': 'Energie', 'grp.services': 'Dienste', 'grp.leisure': 'Freizeit',
    'tool.query': 'Info', 'tool.query.desc': 'Feld anklicken zeigt Details. Ziehen verschiebt die Karte.',
    'tool.bulldoze': 'Abreißen', 'tool.bulldoze.desc': 'Entfernt Gebäude, Straßen, Leitungen, Zonen und Bäume.',
    'tool.road': 'Straße', 'tool.road.desc': 'Erschließt Zonen (max. 3 Felder Abstand) und leitet Strom. Über Wasser entstehen Brücken.',
    'tool.wire': 'Stromleitung', 'tool.wire.desc': 'Überbrückt freies Gelände oder Wasser zwischen Kraftwerk und Stadt. Straßen, Zonen und Gebäude leiten Strom selbst weiter.',
    'tool.zoneR': 'Wohnzone', 'tool.zoneR.desc': 'Hier ziehen Einwohner hin. Braucht Strom und Straße.',
    'tool.zoneC': 'Gewerbezone', 'tool.zoneC.desc': 'Läden und Büros schaffen Arbeitsplätze.',
    'tool.zoneI': 'Industriezone', 'tool.zoneI.desc': 'Fabriken bieten viele Jobs, verschmutzen aber die Umgebung.',
    'b.coal': 'Kohlekraftwerk', 'b.coal.desc': 'Günstiger Strom für 900 Felder – verschmutzt aber stark die Luft.',
    'b.solar': 'Solarpark', 'b.solar.desc': 'Sauberer Sonnenstrom für 600 Felder – das Herz von Heliotown.',
    'b.wind': 'Windrad', 'b.wind.desc': 'Kleines, sauberes Windrad für 50 Felder.',
    'b.police': 'Polizeiwache', 'b.police.desc': 'Senkt die Kriminalität im Umkreis.',
    'b.fire': 'Feuerwache', 'b.fire.desc': 'Löscht Brände im Umkreis schnell.',
    'b.school': 'Schule', 'b.school.desc': 'Bildung macht Wohngebiete attraktiver.',
    'b.hospital': 'Krankenhaus', 'b.hospital.desc': 'Gesundheitsversorgung steigert die Lebensqualität.',
    'b.park': 'Park', 'b.park.desc': 'Erhöht den Bodenwert und senkt die Verschmutzung.',
    'b.stadium': 'Stadion', 'b.stadium.desc': 'Großer Bodenwert-Bonus und mehr Gewerbe. Ab 3.000 Einwohnern.',

    // Zonen, Monate, Stadtgrößen
    'zone.1': 'Wohngebiet', 'zone.2': 'Gewerbegebiet', 'zone.3': 'Industriegebiet',
    'lvl.1': ['Unbebaut', 'Einfamilienhäuser', 'Mehrfamilienhaus', 'Wohnturm'],
    'lvl.2': ['Unbebaut', 'Laden', 'Bürogebäude', 'Geschäftsturm'],
    'lvl.3': ['Unbebaut', 'Werkstatt', 'Fabrik', 'Industriekomplex'],
    'months': ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'],
    'class': ['Siedlung', 'Dorf', 'Kleinstadt', 'Stadt', 'Großstadt', 'Metropole'],
    'classA': ['eine Siedlung', 'ein Dorf', 'eine Kleinstadt', 'eine Stadt', 'eine Großstadt', 'eine Metropole'],

    // Ansichten (Overlays) und Legenden
    'ov.none': 'Normal', 'ov.power': 'Strom', 'ov.roads': 'Anbindung', 'ov.pollution': 'Verschmutzung',
    'ov.crime': 'Kriminalität', 'ov.landValue': 'Bodenwert', 'ov.traffic': 'Verkehr', 'ov.police': 'Polizei',
    'ov.fire': 'Feuerwehr', 'ov.school': 'Bildung', 'ov.hospital': 'Gesundheit',
    'lg.powered': 'versorgt', 'lg.unpowered': 'ohne Strom', 'lg.connected': 'erschlossen',
    'lg.noRoad': 'keine Straße in 3 Feldern', 'lg.low': 'niedrig', 'lg.high': 'hoch', 'lg.light': 'wenig', 'lg.jam': 'Stau',
    'lg.police': 'Abdeckung durch Polizeiwachen', 'lg.fire': 'Abdeckung durch Feuerwachen',
    'lg.school': 'Einzugsgebiet von Schulen', 'lg.hospital': 'Einzugsgebiet von Krankenhäusern',

    // Bau-Vorschau und Rückmeldungen
    'pv.tiles': '{n} Felder', 'pv.lockedFrom': '🔒 ab {n} Einwohnern', 'pv.notHere': 'hier nicht möglich',
    'pv.tooExpensive': 'zu teuer!', 'tool.lockedShort': '🔒 ab {n} EW',
    'toast.noSpace': 'Hier ist kein Platz für {b}.', 'toast.noMoney': 'Nicht genug Geld in der Stadtkasse!',
    'toast.locked': 'Noch nicht freigeschaltet.',
    'toast.firstPlant': 'Tipp: Verbinde das Kraftwerk mit Straße oder Stromleitung mit deiner Stadt – Straßen und Zonen leiten Strom weiter.',
    'toast.noStorage': 'Lokaler Speicher ist in diesem Browser nicht verfügbar – Spielstände bitte als Datei exportieren.',
    'toast.quickSaved': 'Spiel gespeichert (Autosave).', 'toast.saveFail': 'Speichern fehlgeschlagen: {e}',
    'toast.autosaved': 'Automatisch gespeichert.',
    'toast.autosaveFail': 'Autosave fehlgeschlagen – Speicher voll? Exportiere deine Stadt als Datei.',
    'toast.loaded': '„{name}“ geladen.', 'toast.loadFail': 'Laden fehlgeschlagen: {e}',
    'toast.imported': '„{name}“ importiert. Tipp: Über 💾 kannst du es im Browser speichern.',
    'toast.importFail': 'Import fehlgeschlagen: {e}', 'toast.savedAs': 'Gespeichert: {name}',
    'toast.saveFull': 'Speichern fehlgeschlagen (Speicher voll?). Lösche alte Stände oder exportiere als Datei.',
    'toast.milestone': '🎉 {cls}!',
    'confirm.import': 'Importierten Spielstand „{name}“ laden? Das aktuelle Spiel wird beendet.',
    'confirm.overwrite': 'Spielstand „{name}“ überschreiben?',
    'confirm.load': 'Spielstand laden? Nicht gespeicherter Fortschritt geht verloren.',
    'confirm.delete': 'Spielstand „{name}“ endgültig löschen? Das kann nicht rückgängig gemacht werden.',

    // Info-Panel
    'i.landValue': 'Bodenwert', 'i.pollution': 'Verschmutzung', 'i.crime': 'Kriminalität',
    'i.policeCov': 'Polizeischutz', 'i.fireCov': 'Brandschutz', 'i.residents': 'Einwohner', 'i.jobs': 'Arbeitsplätze',
    'i.level': 'Ausbaustufe', 'i.power': 'Strom', 'i.powered': 'versorgt', 'i.noPower': 'kein Strom',
    'i.roadAccess': 'Straßenanbindung', 'i.yes': 'ja', 'i.noRoad': 'keine Straße in 3 Feldern',
    'i.school': 'Schule', 'i.hospital': 'Krankenhaus', 'i.upkeep': 'Unterhalt', 'i.perMonth': '{v} / Monat',
    'i.output': 'Leistung', 'i.tiles': '{n} Felder', 'i.grid': 'Netz gesamt', 'i.env': 'Umwelt',
    'i.heavyPol': '⚠️ stark verschmutzend', 'i.range': 'Reichweite', 'i.bridge': '🌉 Brücke', 'i.road': '🛣️ Straße',
    'i.withWire': ' mit Stromleitung', 'i.traffic': 'Verkehr', 'i.wire': '⚡ Stromleitung', 'i.live': 'unter Spannung',
    'i.notConnected': 'nicht verbunden', 'i.rubble': '🧱 Trümmer',
    'i.rubbleHint': 'Mit dem Abriss-Werkzeug räumen oder direkt überbauen.',
    'i.water': '🌊 Wasser', 'i.forest': '🌲 Wald', 'i.meadow': '🌱 Wiese', 'i.burning': '🔥 Hier brennt es!',
    'i.position': 'Position',

    // Speichern und Laden
    'sl.titleSave': 'Speichern & Laden', 'sl.titleLoad': 'Spiel laden', 'sl.save': 'Speichern',
    'sl.none': 'Noch keine Spielstände vorhanden.', 'sl.res': 'EW', 'sl.savedAt': 'gespeichert {t}',
    'sl.load': 'Laden', 'sl.export': 'Als Datei exportieren', 'sl.delete': 'Löschen',
    'sl.used': 'Belegt: {n} KB (Browser-Limit ca. 5.000 KB)', 'sl.importFile': 'Datei importieren',
    'sl.exportCurrent': 'Aktuelles Spiel exportieren', 'sl.autoLabel': 'Automatisch gespeichert',
    'sl.note': 'Exportierte Dateien (.heliotown.json) kannst du auf einen anderen PC kopieren und dort importieren.',

    // Haushalt
    'bd.title': 'Haushalt', 'bd.tax': 'Steuersatz',
    'bd.note': 'Einnahmen und Ausgaben werden monatlich verbucht. Steuern über 7 % bremsen das Wachstum, niedrigere fördern es.',
    'bd.hint1': 'Sehr niedrige Steuern – die Stadt wächst schnell, aber die Kasse leidet.',
    'bd.hint2': 'Ausgewogene Steuern.', 'bd.hint3': 'Erhöhte Steuern – das Wachstum verlangsamt sich.',
    'bd.hint4': 'Sehr hohe Steuern – Bürger und Firmen ziehen weg!',
    'bd.forecastMonth': 'Prognose pro Monat', 'bd.taxIncome': 'Steuereinnahmen', 'bd.roads': 'Straßen & Leitungen',
    'bd.plants': 'Kraftwerke', 'bd.services': 'Öffentliche Dienste & Parks', 'bd.net': 'Saldo pro Monat',
    'bd.year': 'Prognose pro Jahr', 'bd.last': 'Letzter Monat', 'bd.cash': 'Kassenstand',

    // Statistik
    'st.title': 'Statistik', 'st.pop': 'Einwohner', 'st.size': 'Stadtgröße', 'st.jobsC': 'Jobs Gewerbe',
    'st.jobsI': 'Jobs Industrie', 'st.zR': 'Wohnzonen', 'st.zC': 'Gewerbezonen', 'st.zI': 'Industriezonen',
    'st.roads': 'Straßen', 'st.power': 'Strom', 'st.unpowered': 'Ohne Strom', 'st.pf': 'Polizei / Feuerwehr',
    'st.sh': 'Schulen / Kliniken', 'st.chPop': 'Einwohner', 'st.chMoney': 'Kassenstand', 'st.news': 'Nachrichten',
    'ch.few': 'Noch zu wenige Daten – lass die Zeit laufen.', 'ch.last': 'letzte {n} Monate',

    // Einstellungen
    'se.title': 'Einstellungen', 'se.city': 'Stadtname', 'se.disasters': 'Katastrophen',
    'se.fires': 'Brände können ausbrechen', 'se.autosave': 'Autosave', 'se.autoDesc': 'jedes Spieljahr und alle 2 Minuten',
    'se.language': 'Sprache', 'se.apply': 'Übernehmen',

    // Meldungen der Simulation
    'msg.welcome': 'Willkommen in {city}! Baue ein Kraftwerk, Straßen und Zonen.',
    'msg.fire': 'Feuer ausgebrochen bei ({x}, {y})!',
    'msg.class': '{city} ist jetzt {clsA}! ({n} Einwohner)',
    'msg.unlock': 'Neu freigeschaltet: {b}!',
    'adv.money': 'Die Stadtkasse ist leer! Erhöhe die Steuern oder senke die Ausgaben.',
    'adv.nopower': 'Deine Zonen haben keinen Strom. Baue ein Kraftwerk und verbinde es per Stromleitung.',
    'adv.powerlow': 'Stromknappheit! Der Bedarf übersteigt die Kraftwerksleistung.',
    'adv.powerconn': 'Einige Zonen sind nicht ans Stromnetz angeschlossen.',
    'adv.road': 'Manche Zonen sind zu weit von einer Straße entfernt (max. 3 Felder).',
    'adv.needR': 'Die Menschen wollen nach {city} ziehen – weise mehr Wohnzonen aus!',
    'adv.needC': 'Händler suchen Platz – weise mehr Gewerbezonen aus!',
    'adv.needI': 'Die Industrie möchte expandieren – weise mehr Industriezonen aus!',
    'adv.crime': 'Die Kriminalität steigt. Baue Polizeiwachen in dicht besiedelten Gebieten.',
    'adv.pollution': 'Bürger klagen über Luftverschmutzung. Trenne Wohnen und Industrie, baue Parks oder setze auf Solarstrom.',
    'adv.fire': 'Ohne Feuerwehr können sich Brände ungehindert ausbreiten.',
    'adv.school': 'Familien wünschen sich Schulen.',
    'adv.hospital': 'Die Bevölkerung braucht ein Krankenhaus.',

    // Fehler
    'err.invalid': 'Keine gültige Heliotown-Spielstanddatei.',
    'err.newer': 'Der Spielstand stammt aus einer neueren Heliotown-Version.',
    'err.notFound': 'Spielstand nicht gefunden.',

    // Anleitung
    'help.title': 'Anleitung', 'help.go': 'Los geht’s!',
    'help.html':
      '<h3>So startest du</h3><ol>' +
      '<li><b>Kraftwerk bauen</b> (Kohle, Solar oder Windrad).</li>' +
      '<li><b>Straßen ziehen</b> – Zonen brauchen eine Straße in höchstens 3 Feldern Abstand.</li>' +
      '<li><b>Zonen ausweisen</b>: Wohnen, Gewerbe und Industrie per Ziehen aufspannen.</li>' +
      '<li><b>Strom verlegen</b> – Straßen, Zonen und Gebäude leiten Strom an Nachbarfelder weiter. Lücken über freies Gelände oder Wasser überbrückst du mit Stromleitungen.</li>' +
      '<li>Zeit laufen lassen und die <b>Nachfrage-Balken</b> (W/G/I) oben im Blick behalten.</li></ol>' +
      '<h3>Tipps</h3><ul>' +
      '<li>Industrie verschmutzt – halte Abstand zu Wohngebieten. Parks und Wald verbessern die Luft.</li>' +
      '<li>Hoher Bodenwert (Wasser, Parks, Schulen) lässt Hochhäuser entstehen.</li>' +
      '<li>Polizei senkt Kriminalität, Feuerwehr löscht Brände schnell.</li>' +
      '<li>Ab 250 Einwohnern entstehen mittlere, ab 2.000 große Gebäude.</li>' +
      '<li>Die Ansichten rechts (Strom, Anbindung, Verschmutzung …) zeigen Probleme sofort.</li></ul>' +
      '<h3>Steuerung</h3><ul>' +
      '<li><b>Linke Maustaste</b>: bauen (ziehen für Straßen, Leitungen, Zonen, Abriss)</li>' +
      '<li><b>Rechte/mittlere Maustaste ziehen</b> oder Info-Werkzeug ziehen: Karte verschieben</li>' +
      '<li><b>Mausrad</b>: zoomen · <kbd>+</kbd>/<kbd>−</kbd> zoomen · <kbd>Pfeiltasten</kbd> verschieben</li>' +
      '<li><kbd>Leertaste</kbd> Pause · <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> Geschwindigkeit</li>' +
      '<li><kbd>V</kbd> 3D-/2D-Ansicht · <kbd>Z</kbd>/<kbd>X</kbd> (oder <kbd>,</kbd>/<kbd>.</kbd>) Ansicht drehen</li>' +
      '<li><kbd>Q</kbd> Info · <kbd>B</kbd> Abriss · <kbd>R</kbd> Straße · <kbd>L</kbd> Leitung · <kbd>W</kbd> Wohnen · <kbd>G</kbd> Gewerbe · <kbd>I</kbd> Industrie · <kbd>Esc</kbd> abbrechen</li>' +
      '<li><kbd>Strg</kbd>+<kbd>S</kbd> Schnellspeichern · <kbd>Strg</kbd>+<kbd>Z</kbd> letzte Bauaktion rückgängig</li>' +
      '<li><b>Rechtsklick</b>: Werkzeug ablegen · <kbd>N</kbd> Tag-Nacht-Wechsel an/aus · <kbd>M</kbd> Klänge an/aus</li></ul>' +
      '<h3>Wenn etwas nicht wächst</h3><p>Klicke mit dem Info-Werkzeug auf das Feld: Unter „Entwicklung“ steht, was fehlt. Hinweise mit 📍 in der Laufschrift führen per Klick direkt zur Problemstelle.</p>' +
      '<h3>Spielstände</h3><p>Alles wird lokal im Browser gespeichert (automatisch jedes Spieljahr). ' +
      'Um eine Stadt auf einen anderen PC mitzunehmen, exportiere sie unter 💾 als Datei und importiere sie dort.</p>' +
      '<h3>Sprache</h3><p>Die Sprache stellst du im Hauptmenü (☰) um.</p>',

    // Bedienhilfen
    'undo.btn': 'Rückgängig [Strg+Z]', 'undo.done': 'Rückgängig gemacht – {v} erstattet.', 'undo.none': 'Nichts rückgängig zu machen.',
    'tt.cost': 'Kosten', 'tt.perTile': 'pro Feld', 'tt.bridge': 'Brücke', 'tt.size': 'Größe',
    'tb.net': 'Saldo pro Monat (Prognose)', 'ticker.jump': 'Klicken, um zum Ort zu springen',
    'pause.badge': '⏸ Pausiert – klicken oder Leertaste zum Fortsetzen',
    'guide.title': 'Erste Schritte', 'guide.plant': 'Kraftwerk bauen', 'guide.road': 'Straße ziehen',
    'guide.zones': 'Wohn-, Gewerbe- und Industriezone ausweisen', 'guide.power': 'Alle Zonen mit Strom versorgen',
    'guide.pop': 'Zeit laufen lassen, bis die ersten Einwohner einziehen',
    'guide.done': 'Geschafft! Deine Stadt wächst. Behalte Nachfrage und Haushalt im Blick.',
    'se.daynight': 'Tag und Nacht', 'se.daynightDesc': 'Tageszeit wechselt, nachts leuchten Fenster und Laternen',
    'toast.dayNightOn': 'Tag-Nacht-Wechsel eingeschaltet.', 'toast.dayNightOff': 'Tag-Nacht-Wechsel ausgeschaltet.',

    // Wahrzeichen
    'grp.landmarks': 'Wahrzeichen',
    'b.cityhall': 'Rathaus', 'b.cityhall.desc': 'Schaltet mit Strom Verordnungen frei und hebt den Bodenwert im Umkreis. Nur einmal pro Stadt, ab 1.000 Einwohnern.',
    'b.lighthouse': 'Leuchtturm', 'b.lighthouse.desc': 'Wahrzeichen an der Küste, nachts mit kreisendem Licht. Muss direkt am Wasser stehen. Nur einmal pro Stadt, ab 2.500 Einwohnern.',
    'b.tvtower': 'Fernsehturm', 'b.tvtower.desc': 'Weithin sichtbares Wahrzeichen mit großem Bodenwert-Bonus. Nur einmal pro Stadt, ab 8.000 Einwohnern.',
    'pv.unique': 'gibt es schon – nur einmal pro Stadt', 'pv.coast': 'muss direkt am Wasser stehen',

    // Warum wächst das (nicht)?
    'gr.title': 'Entwicklung',
    'gr.noRoad': 'Keine Straße in 3 Feldern – ohne Anbindung entsteht hier nichts.',
    'gr.noPower': 'Kein Strom – verbinde die Zone mit dem Stromnetz.',
    'gr.max': 'Höchste Ausbaustufe erreicht.',
    'gr.lv': 'Bodenwert {have} ist zu niedrig. Ab {need} entsteht hier: {lvl}. Parks, Wasser, Schulen und weniger Verschmutzung heben ihn.',
    'gr.pop': 'Die Stadt ist noch zu klein. Ab {n} Einwohnern entsteht hier: {lvl}.',
    'gr.demandR': 'Kaum Nachfrage nach Wohnungen – es fehlen Arbeitsplätze.',
    'gr.demandC': 'Kaum Nachfrage nach Läden und Büros – es fehlen Kunden.',
    'gr.demandI': 'Kaum Nachfrage nach Industrie – es fehlen Arbeitskräfte.',
    'gr.pollution': 'Die Luft ist schlecht – Familien meiden diese Gegend.',
    'gr.crime': 'Hohe Kriminalität bremst die Entwicklung – eine Polizeiwache hilft.',
    'gr.tax': 'Steuersatz {n} % bremst das Wachstum.',
    'gr.ok': 'Alles bereit – hier wird bald gebaut.',

    // Bürgerstimmen
    'voice.prefix': 'Bürgerstimme',
    'voice.pollution': ['„Die Luft hier stinkt nach Fabrik. Wir überlegen wegzuziehen.“', '„Mein Kind hustet ständig. Kann die Stadt nichts gegen den Smog tun?“', '„Graue Wäsche auf der Leine – danke, Industrie.“'],
    'voice.crime': ['„Nachts traue ich mich hier nicht mehr allein auf die Straße.“', '„Schon wieder ein Einbruch in unserer Straße. Wo bleibt die Polizei?“', '„Mehr Streifen würden diesem Viertel guttun.“'],
    'voice.traffic': ['„Jeden Morgen derselbe Stau. Ich komme ständig zu spät.“', '„So viele Autos – man hört die eigenen Gedanken nicht mehr.“', '„Diese Kreuzung ist der reinste Parkplatz.“'],
    'voice.school': ['„Unsere Kinder fahren eine Stunde zur Schule. Wir brauchen eine hier!“', '„Eine Schule im Viertel wäre ein Traum.“', '„Ohne Schule ziehen bald alle Familien weg.“'],
    'voice.jobs': ['„Ich suche seit Monaten Arbeit. Hier gibt es einfach nichts.“', '„Mehr Läden und Fabriken, bitte – wir wollen arbeiten!“', '„Mein Sohn pendelt in die Nachbarstadt. Schade eigentlich.“'],
    'voice.housing': ['„Wir würden so gern nach {city} ziehen – aber es gibt keine Wohnungen.“', '„Die Mieten steigen und steigen. Baut mehr Wohnungen!“', '„Seit einem Jahr auf Wohnungssuche. Hoffnungslos.“'],
    'voice.taxHigh': ['„Bei diesen Steuern bleibt kaum etwas übrig.“', '„Die Firma meines Mannes zieht wegen der Steuern weg.“', '„Steuern rauf, Laune runter.“'],
    'voice.taxLow': ['„Niedrige Steuern – so lässt es sich leben!“', '„Endlich bleibt mal etwas vom Gehalt übrig.“', '„Gute Stadt, faire Steuern. Wir bleiben.“'],
    'voice.power': ['„Schon wieder Stromausfall! Mein Kühlschrank taut ab.“', '„Ohne Strom läuft im Büro gar nichts.“', '„Die Stadt braucht dringend ein neues Kraftwerk.“'],
    'voice.growth': ['„{city} wächst und wächst – herrlich!“', '„Jede Woche neue Nachbarn. Hier ist was los.“', '„Ich erkenne mein altes Viertel kaum wieder – im guten Sinn.“'],
    'voice.park': ['„Der Park um die Ecke ist das Schönste an unserem Viertel.“', '„Morgens Joggen im Grünen – herrlich.“', '„Danke für die Parks! Die Kinder lieben sie.“'],
    'voice.stadium': ['„Was für ein Spiel gestern im Stadion!“', '„Die ganze Stadt war im Stadion – Gänsehaut!“', '„Seit es das Stadion gibt, ist samstags richtig was los.“'],
    'voice.landmark': ['„Unser Wahrzeichen ist auf jeder Postkarte – wir sind stolz!“', '„Touristen fotografieren jetzt unsere Stadt. Wer hätte das gedacht?“', '„Abends über die Stadt schauen – schöner geht’s nicht.“'],
    'voice.clean': ['„Saubere Energie aus Sonne und Wind – so soll es sein.“', '„Keine Schornsteine, klare Luft. Danke!“', '„{city} zeigt, dass es ohne Kohle geht.“'],

    // Hinweise, Klänge, Wetter
    'ticker.jumpOv': 'Klicken, um zum Ort zu springen und die passende Ansicht einzublenden',
    'toast.unique': '{b} gibt es schon – nur einmal pro Stadt.', 'toast.coast': '{b} muss direkt am Wasser stehen.',
    'se.sound': 'Klänge', 'se.soundDesc': 'Baugeräusche und Stadtatmosphäre [M]',
    'se.weather': 'Wetter', 'se.weatherDesc': 'gelegentlich Regen, im Winter Schnee',
    'toast.soundOn': 'Klänge eingeschaltet.', 'toast.soundOff': 'Klänge ausgeschaltet.',
    'season': ['Winter', 'Frühling', 'Sommer', 'Herbst'],

    'noscript': 'Heliotown benötigt JavaScript.'
  };

  const en = {
    'app.tagline': 'Plan, build and manage your own city.',
    'app.defaultCity': 'Heliotown',
    'btn.back': 'Back', 'btn.close': 'Close', 'btn.ok': 'OK',
    'lang.name': 'English',

    'menu.resume': 'Back to game', 'menu.continue': 'Continue', 'menu.new': 'New game',
    'menu.load': 'Load / save game', 'menu.import': 'Import save file',
    'menu.settings': 'Settings', 'menu.help': 'How to play', 'menu.language': 'Language',
    'menu.offline': 'Runs completely offline. Games are saved locally in this browser –<br>export them as a file to move them to another PC.',
    'menu.residents': '{n} residents',

    'ng.title': 'New game', 'ng.name': 'City name', 'ng.size': 'Map size',
    'ng.small': 'Small', 'ng.medium': 'Medium', 'ng.large': 'Large',
    'ng.water': 'Water', 'ng.little': 'Little', 'ng.normal': 'Normal', 'ng.much': 'Lots',
    'ng.diff': 'Difficulty', 'ng.easy': 'Easy', 'ng.hard': 'Hard',
    'ng.disasters': 'Disasters', 'ng.fires': 'Fires can break out',
    'ng.seed': 'Map no.', 'ng.newMap': 'New map', 'ng.preview': 'Preview', 'ng.go': 'Found city',
    'ng.confirm': 'The current game will end. Unsaved progress will be lost (except for the autosave). Continue?',
    'ng.tip': 'Tip: Build a power plant first, then roads and zones. Open ❓ for instructions.',
    'ng.names': ['Brightwater', 'Sunridge', 'Goldfield', 'Lumen Bay', 'Helios Harbor', 'Summerdale', 'Dawnford'],

    'tb.menu': 'Main menu', 'tb.date': 'Date', 'tb.money': 'Treasury', 'tb.pop': 'Population',
    'tb.power': 'Power: used / capacity (tiles)', 'tb.rci': 'Demand: residential / commercial / industrial',
    'rci.r': 'R', 'rci.c': 'C', 'rci.i': 'I',
    'tb.pause': 'Pause [Space]', 'tb.slow': 'Slow [1]', 'tb.normal': 'Normal [2]', 'tb.fast': 'Fast [3]',
    'tb.rotL': 'Rotate view left [Z]', 'tb.rotR': 'Rotate view right [X]',
    'tb.budget': 'Budget', 'tb.stats': 'Statistics', 'tb.save': 'Save', 'tb.help': 'Help',
    'view.2d': '2D view', 'view.3d': '3D view',
    'view.to2d': 'Switch to top-down view [V]', 'view.to3d': 'Switch to 3D view [V]',
    'side.view': 'View', 'side.minimap': 'Click to jump there', 'ticker.title': 'Click for all messages',

    'grp.tools': 'Tools', 'grp.infra': 'Infrastructure', 'grp.zones': 'Zones',
    'grp.energy': 'Energy', 'grp.services': 'Services', 'grp.leisure': 'Leisure',
    'tool.query': 'Info', 'tool.query.desc': 'Click a tile to see details. Drag to move the map.',
    'tool.bulldoze': 'Bulldoze', 'tool.bulldoze.desc': 'Removes buildings, roads, power lines, zones and trees.',
    'tool.road': 'Road', 'tool.road.desc': 'Connects zones (up to 3 tiles away) and carries power. Bridges are built over water.',
    'tool.wire': 'Power line', 'tool.wire.desc': 'Bridges open land or water between power plant and city. Roads, zones and buildings carry power on their own.',
    'tool.zoneR': 'Residential', 'tool.zoneR.desc': 'People move in here. Needs power and a road.',
    'tool.zoneC': 'Commercial', 'tool.zoneC.desc': 'Shops and offices create jobs.',
    'tool.zoneI': 'Industrial', 'tool.zoneI.desc': 'Factories offer many jobs but pollute their surroundings.',
    'b.coal': 'Coal power plant', 'b.coal.desc': 'Cheap power for 900 tiles – but heavily pollutes the air.',
    'b.solar': 'Solar farm', 'b.solar.desc': 'Clean solar power for 600 tiles – the heart of Heliotown.',
    'b.wind': 'Wind turbine', 'b.wind.desc': 'Small, clean wind turbine for 50 tiles.',
    'b.police': 'Police station', 'b.police.desc': 'Reduces crime in the area.',
    'b.fire': 'Fire station', 'b.fire.desc': 'Puts out fires in the area quickly.',
    'b.school': 'School', 'b.school.desc': 'Education makes residential areas more attractive.',
    'b.hospital': 'Hospital', 'b.hospital.desc': 'Health care improves quality of life.',
    'b.park': 'Park', 'b.park.desc': 'Raises land value and reduces pollution.',
    'b.stadium': 'Stadium', 'b.stadium.desc': 'Large land value bonus and more commerce. From 3,000 residents.',

    'zone.1': 'Residential zone', 'zone.2': 'Commercial zone', 'zone.3': 'Industrial zone',
    'lvl.1': ['Vacant', 'Houses', 'Apartment building', 'Residential tower'],
    'lvl.2': ['Vacant', 'Shop', 'Office building', 'Office tower'],
    'lvl.3': ['Vacant', 'Workshop', 'Factory', 'Industrial complex'],
    'months': ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    'class': ['Settlement', 'Village', 'Small town', 'Town', 'City', 'Metropolis'],
    'classA': ['a settlement', 'a village', 'a small town', 'a town', 'a city', 'a metropolis'],

    'ov.none': 'Normal', 'ov.power': 'Power', 'ov.roads': 'Road access', 'ov.pollution': 'Pollution',
    'ov.crime': 'Crime', 'ov.landValue': 'Land value', 'ov.traffic': 'Traffic', 'ov.police': 'Police',
    'ov.fire': 'Fire', 'ov.school': 'Education', 'ov.hospital': 'Health',
    'lg.powered': 'powered', 'lg.unpowered': 'no power', 'lg.connected': 'connected',
    'lg.noRoad': 'no road within 3 tiles', 'lg.low': 'low', 'lg.high': 'high', 'lg.light': 'light', 'lg.jam': 'congested',
    'lg.police': 'Police station coverage', 'lg.fire': 'Fire station coverage',
    'lg.school': 'School catchment area', 'lg.hospital': 'Hospital catchment area',

    'pv.tiles': '{n} tiles', 'pv.lockedFrom': '🔒 from {n} residents', 'pv.notHere': 'not possible here',
    'pv.tooExpensive': 'too expensive!', 'tool.lockedShort': '🔒 from {n} pop.',
    'toast.noSpace': 'No room here for: {b}.', 'toast.noMoney': 'Not enough money in the treasury!',
    'toast.locked': 'Not unlocked yet.',
    'toast.firstPlant': 'Tip: Connect the power plant to your city with a road or power line – roads and zones pass power on.',
    'toast.noStorage': 'Local storage is not available in this browser – please export your games as files.',
    'toast.quickSaved': 'Game saved (autosave).', 'toast.saveFail': 'Saving failed: {e}',
    'toast.autosaved': 'Autosaved.',
    'toast.autosaveFail': 'Autosave failed – storage full? Export your city as a file.',
    'toast.loaded': '"{name}" loaded.', 'toast.loadFail': 'Loading failed: {e}',
    'toast.imported': '"{name}" imported. Tip: Use 💾 to save it in the browser.',
    'toast.importFail': 'Import failed: {e}', 'toast.savedAs': 'Saved: {name}',
    'toast.saveFull': 'Saving failed (storage full?). Delete old saves or export as a file.',
    'toast.milestone': '🎉 {cls}!',
    'confirm.import': 'Load imported save "{name}"? The current game will end.',
    'confirm.overwrite': 'Overwrite save "{name}"?',
    'confirm.load': 'Load this save? Unsaved progress will be lost.',
    'confirm.delete': 'Permanently delete save "{name}"? This cannot be undone.',

    'i.landValue': 'Land value', 'i.pollution': 'Pollution', 'i.crime': 'Crime',
    'i.policeCov': 'Police coverage', 'i.fireCov': 'Fire coverage', 'i.residents': 'Residents', 'i.jobs': 'Jobs',
    'i.level': 'Development level', 'i.power': 'Power', 'i.powered': 'powered', 'i.noPower': 'no power',
    'i.roadAccess': 'Road access', 'i.yes': 'yes', 'i.noRoad': 'no road within 3 tiles',
    'i.school': 'School', 'i.hospital': 'Hospital', 'i.upkeep': 'Upkeep', 'i.perMonth': '{v} / month',
    'i.output': 'Output', 'i.tiles': '{n} tiles', 'i.grid': 'Grid total', 'i.env': 'Environment',
    'i.heavyPol': '⚠️ heavily polluting', 'i.range': 'Range', 'i.bridge': '🌉 Bridge', 'i.road': '🛣️ Road',
    'i.withWire': ' with power line', 'i.traffic': 'Traffic', 'i.wire': '⚡ Power line', 'i.live': 'live',
    'i.notConnected': 'not connected', 'i.rubble': '🧱 Rubble',
    'i.rubbleHint': 'Clear it with the bulldozer or build over it directly.',
    'i.water': '🌊 Water', 'i.forest': '🌲 Forest', 'i.meadow': '🌱 Meadow', 'i.burning': '🔥 Fire here!',
    'i.position': 'Position',

    'sl.titleSave': 'Save & load', 'sl.titleLoad': 'Load game', 'sl.save': 'Save',
    'sl.none': 'No saved games yet.', 'sl.res': 'pop.', 'sl.savedAt': 'saved {t}',
    'sl.load': 'Load', 'sl.export': 'Export as file', 'sl.delete': 'Delete',
    'sl.used': 'Used: {n} KB (browser limit approx. 5,000 KB)', 'sl.importFile': 'Import file',
    'sl.exportCurrent': 'Export current game', 'sl.autoLabel': 'Autosave',
    'sl.note': 'You can copy exported files (.heliotown.json) to another PC and import them there.',

    'bd.title': 'Budget', 'bd.tax': 'Tax rate',
    'bd.note': 'Income and expenses are booked monthly. Taxes above 7% slow growth, lower taxes encourage it.',
    'bd.hint1': 'Very low taxes – the city grows fast, but the treasury suffers.',
    'bd.hint2': 'Balanced taxes.', 'bd.hint3': 'Raised taxes – growth slows down.',
    'bd.hint4': 'Very high taxes – residents and businesses are moving away!',
    'bd.forecastMonth': 'Forecast per month', 'bd.taxIncome': 'Tax income', 'bd.roads': 'Roads & power lines',
    'bd.plants': 'Power plants', 'bd.services': 'Public services & parks', 'bd.net': 'Balance per month',
    'bd.year': 'Forecast per year', 'bd.last': 'Last month', 'bd.cash': 'Treasury',

    'st.title': 'Statistics', 'st.pop': 'Population', 'st.size': 'City size', 'st.jobsC': 'Commercial jobs',
    'st.jobsI': 'Industrial jobs', 'st.zR': 'Residential zones', 'st.zC': 'Commercial zones', 'st.zI': 'Industrial zones',
    'st.roads': 'Roads', 'st.power': 'Power', 'st.unpowered': 'Unpowered', 'st.pf': 'Police / fire',
    'st.sh': 'Schools / hospitals', 'st.chPop': 'Population', 'st.chMoney': 'Treasury', 'st.news': 'News',
    'ch.few': 'Not enough data yet – let time run.', 'ch.last': 'last {n} months',

    'se.title': 'Settings', 'se.city': 'City name', 'se.disasters': 'Disasters',
    'se.fires': 'Fires can break out', 'se.autosave': 'Autosave', 'se.autoDesc': 'every game year and every 2 minutes',
    'se.language': 'Language', 'se.apply': 'Apply',

    'msg.welcome': 'Welcome to {city}! Build a power plant, roads and zones.',
    'msg.fire': 'Fire broke out at ({x}, {y})!',
    'msg.class': '{city} is now {clsA}! ({n} residents)',
    'msg.unlock': 'Newly unlocked: {b}!',
    'adv.money': 'The treasury is empty! Raise taxes or cut spending.',
    'adv.nopower': 'Your zones have no power. Build a power plant and connect it with power lines.',
    'adv.powerlow': 'Power shortage! Demand exceeds power plant capacity.',
    'adv.powerconn': 'Some zones are not connected to the power grid.',
    'adv.road': 'Some zones are too far from a road (max. 3 tiles).',
    'adv.needR': 'People want to move to {city} – zone more residential areas!',
    'adv.needC': 'Merchants are looking for space – zone more commercial areas!',
    'adv.needI': 'Industry wants to expand – zone more industrial areas!',
    'adv.crime': 'Crime is rising. Build police stations in densely populated areas.',
    'adv.pollution': 'Residents complain about air pollution. Separate homes from industry, build parks or switch to solar power.',
    'adv.fire': 'Without a fire department, fires can spread unchecked.',
    'adv.school': 'Families would like schools.',
    'adv.hospital': 'The population needs a hospital.',

    'err.invalid': 'Not a valid Heliotown save file.',
    'err.newer': 'This save comes from a newer version of Heliotown.',
    'err.notFound': 'Save not found.',

    'help.title': 'How to play', 'help.go': 'Let’s go!',
    'help.html':
      '<h3>Getting started</h3><ol>' +
      '<li><b>Build a power plant</b> (coal, solar or wind).</li>' +
      '<li><b>Lay roads</b> – zones need a road within 3 tiles.</li>' +
      '<li><b>Zone land</b>: drag to mark residential, commercial and industrial areas.</li>' +
      '<li><b>Connect power</b> – roads, zones and buildings pass power to neighbouring tiles. Use power lines to bridge open land or water.</li>' +
      '<li>Let time run and keep an eye on the <b>demand bars</b> (R/C/I) at the top.</li></ol>' +
      '<h3>Tips</h3><ul>' +
      '<li>Industry pollutes – keep it away from homes. Parks and forests clean the air.</li>' +
      '<li>High land value (water, parks, schools) lets high-rises grow.</li>' +
      '<li>Police reduce crime, fire stations put out fires quickly.</li>' +
      '<li>Medium buildings appear from 250 residents, large ones from 2,000.</li>' +
      '<li>The views on the right (power, road access, pollution …) reveal problems at a glance.</li></ul>' +
      '<h3>Controls</h3><ul>' +
      '<li><b>Left mouse button</b>: build (drag for roads, power lines, zones, bulldozing)</li>' +
      '<li><b>Drag with right/middle mouse button</b> or drag with the Info tool: move the map</li>' +
      '<li><b>Mouse wheel</b>: zoom · <kbd>+</kbd>/<kbd>−</kbd> zoom · <kbd>Arrow keys</kbd> move</li>' +
      '<li><kbd>Space</kbd> pause · <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> game speed</li>' +
      '<li><kbd>V</kbd> 3D/2D view · <kbd>Z</kbd>/<kbd>X</kbd> (or <kbd>,</kbd>/<kbd>.</kbd>) rotate view</li>' +
      '<li><kbd>Q</kbd> Info · <kbd>B</kbd> Bulldoze · <kbd>R</kbd> Road · <kbd>L</kbd> Power line · <kbd>W</kbd> Residential · <kbd>G</kbd> Commercial · <kbd>I</kbd> Industrial · <kbd>Esc</kbd> cancel</li>' +
      '<li><kbd>Ctrl</kbd>+<kbd>S</kbd> quick save · <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo last build action</li>' +
      '<li><b>Right click</b>: put the tool away · <kbd>N</kbd> day-night cycle on/off · <kbd>M</kbd> sound on/off</li></ul>' +
      '<h3>When something doesn\u2019t grow</h3><p>Click the tile with the Info tool: “Development” explains what is missing. Messages marked 📍 in the ticker take you straight to the problem when clicked.</p>' +
      '<h3>Saved games</h3><p>Everything is saved locally in your browser (automatically every game year). ' +
      'To take a city to another PC, export it as a file via 💾 and import it there.</p>' +
      '<h3>Language</h3><p>You can change the language in the main menu (☰).</p>',

    'undo.btn': 'Undo [Ctrl+Z]', 'undo.done': 'Undone – {v} refunded.', 'undo.none': 'Nothing to undo.',
    'tt.cost': 'Cost', 'tt.perTile': 'per tile', 'tt.bridge': 'Bridge', 'tt.size': 'Size',
    'tb.net': 'Balance per month (forecast)', 'ticker.jump': 'Click to jump to the location',
    'pause.badge': '⏸ Paused – click or press Space to resume',
    'guide.title': 'Getting started', 'guide.plant': 'Build a power plant', 'guide.road': 'Lay a road',
    'guide.zones': 'Zone residential, commercial and industrial land', 'guide.power': 'Supply all zones with power',
    'guide.pop': 'Let time run until the first residents move in',
    'guide.done': 'Well done! Your city is growing. Keep an eye on demand and budget.',
    'se.daynight': 'Day and night', 'se.daynightDesc': 'Time of day changes; windows and street lamps light up at night',
    'toast.dayNightOn': 'Day-night cycle switched on.', 'toast.dayNightOff': 'Day-night cycle switched off.',

    'grp.landmarks': 'Landmarks',
    'b.cityhall': 'City hall', 'b.cityhall.desc': 'Unlocks ordinances when powered and raises land value nearby. Only one per city, from 1,000 residents.',
    'b.lighthouse': 'Lighthouse', 'b.lighthouse.desc': 'Coastal landmark with a rotating light at night. Must stand right next to water. Only one per city, from 2,500 residents.',
    'b.tvtower': 'TV tower', 'b.tvtower.desc': 'Landmark visible from afar with a large land value bonus. Only one per city, from 8,000 residents.',
    'pv.unique': 'already built – only one per city', 'pv.coast': 'must stand right next to water',

    'gr.title': 'Development',
    'gr.noRoad': 'No road within 3 tiles – nothing gets built without access.',
    'gr.noPower': 'No power – connect the zone to the power grid.',
    'gr.max': 'Highest development level reached.',
    'gr.lv': 'Land value {have} is too low. From {need}, this becomes: {lvl}. Parks, water, schools and less pollution raise it.',
    'gr.pop': 'The city is still too small. From {n} residents, this becomes: {lvl}.',
    'gr.demandR': 'Little demand for housing – jobs are missing.',
    'gr.demandC': 'Little demand for shops and offices – customers are missing.',
    'gr.demandI': 'Little demand for industry – workers are missing.',
    'gr.pollution': 'The air is bad – families avoid this area.',
    'gr.crime': 'High crime slows development – a police station helps.',
    'gr.tax': 'A {n}% tax rate slows growth.',
    'gr.ok': 'All set – construction will start soon.',

    'voice.prefix': 'Citizen',
    'voice.pollution': ['"The air here smells like a factory. We are thinking of moving away."', '"My child coughs all the time. Can\'t the city do something about the smog?"', '"Grey laundry on the line – thanks, industry."'],
    'voice.crime': ['"I no longer dare to walk the streets alone at night."', '"Another break-in on our street. Where are the police?"', '"More patrols would do this neighbourhood good."'],
    'voice.traffic': ['"Same traffic jam every morning. I\'m always late."', '"So many cars – you can\'t hear yourself think."', '"This junction is basically a car park."'],
    'voice.school': ['"Our kids travel an hour to school. We need one here!"', '"A school in the neighbourhood would be a dream."', '"Without a school, families will soon move away."'],
    'voice.jobs': ['"I\'ve been looking for work for months. There\'s simply nothing here."', '"More shops and factories, please – we want to work!"', '"My son commutes to the next town. Such a shame."'],
    'voice.housing': ['"We\'d love to move to {city} – but there are no homes."', '"Rents keep going up. Build more housing!"', '"A year of house hunting. Hopeless."'],
    'voice.taxHigh': ['"With taxes like these, there\'s hardly anything left."', '"My husband\'s company is moving away because of the taxes."', '"Taxes up, mood down."'],
    'voice.taxLow': ['"Low taxes – this is the life!"', '"Finally some of my salary is left over."', '"Good city, fair taxes. We\'re staying."'],
    'voice.power': ['"Another power cut! My fridge is defrosting."', '"Nothing works at the office without power."', '"The city urgently needs a new power plant."'],
    'voice.growth': ['"{city} keeps on growing – wonderful!"', '"New neighbours every week. Something\'s happening here."', '"I hardly recognise my old neighbourhood – in a good way."'],
    'voice.park': ['"The park around the corner is the best thing about our neighbourhood."', '"Morning jogs in the green – lovely."', '"Thanks for the parks! The kids love them."'],
    'voice.stadium': ['"What a match at the stadium yesterday!"', '"The whole city was at the stadium – goosebumps!"', '"Since the stadium opened, Saturdays are buzzing."'],
    'voice.landmark': ['"Our landmark is on every postcard – we\'re proud!"', '"Tourists are photographing our city now. Who\'d have thought?"', '"Looking over the city in the evening – it doesn\'t get better."'],
    'voice.clean': ['"Clean energy from sun and wind – that\'s how it should be."', '"No chimneys, clear air. Thank you!"', '"{city} shows it can be done without coal."'],

    'ticker.jumpOv': 'Click to jump to the location and show the matching view',
    'toast.unique': '{b} already exists – only one per city.', 'toast.coast': '{b} must stand right next to water.',
    'se.sound': 'Sound', 'se.soundDesc': 'Building sounds and city ambience [M]',
    'se.weather': 'Weather', 'se.weatherDesc': 'occasional rain, snow in winter',
    'toast.soundOn': 'Sound switched on.', 'toast.soundOff': 'Sound switched off.',
    'season': ['Winter', 'Spring', 'Summer', 'Autumn'],

    'noscript': 'Heliotown requires JavaScript.'
  };

  SC.LANGS = { de, en };
  SC.LANG_LIST = ['de', 'en'];
  SC.LOCALES = { de: 'de-DE', en: 'en-US' };
  SC.lang = 'de';

  function lookup(d, key) {
    if (key in d) return d[key];
    const m = /^(.+)\.(\d+)$/.exec(key); // 'class.2' = drittes Element der Liste 'class'
    if (m && Array.isArray(d[m[1]])) return d[m[1]][+m[2]];
    return undefined;
  }
  SC.t = function (key, params) {
    let v = lookup(SC.LANGS[SC.lang] || de, key);
    if (v === undefined) v = lookup(de, key);
    if (v === undefined) return key;
    if (typeof v !== 'string' || !params) return v;
    return v.replace(/\{(\w+)\}/g, (m, p) => {
      if (!(p in params)) return m;
      const val = params[p];
      if (typeof val === 'number') return SC.fmtNum(val);
      return typeof val === 'string' && val[0] === '@' ? SC.t(val.slice(1)) : String(val);
    });
  };
  SC.locale = () => SC.LOCALES[SC.lang] || 'de-DE';
  SC.setLang = function (lang) {
    SC.lang = SC.LANGS[lang] ? lang : 'de';
    document.documentElement.lang = SC.lang;
  };
  SC.detectLang = function () {
    const nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'de';
    return /^de/i.test(nav) ? 'de' : 'en';
  };
})(window.SC);
