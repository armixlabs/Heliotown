'use strict';
// Heliotown 1.1–1.3. IDs der Erweiterung nur am Ende ergänzen.
(function (SC) {
  function pair(key, de, en) {
    SC.LANGS.de[key] = de;
    SC.LANGS.en[key] = en;
  }
  SC.pair = pair;
  pair('grp.culture', 'Kultur & Freizeit', 'Arts & leisure');
  pair('grp.green', 'Grünflächen', 'Green spaces');
  pair('grp.campus', 'Bildung & Gesundheit', 'Education & health');
  pair('grp.commerce', 'Wirtschaft', 'Business');
  pair('grp.visits', 'Besucher', 'Visitors');
  pair('grp.upgrades', 'Straßenausbau', 'Road upgrades');
  const upgrades = [
    [
      'avenue',
      '🌳',
      22,
      'Allee',
      'Avenue',
      'Straße begrünen. Filtert Abgase und macht die Umgebung attraktiver.',
      'Plant trees along a road to absorb pollution and improve the neighbourhood.'
    ],
    [
      'express',
      '🛣️',
      38,
      'Vier Spuren',
      'Four lanes',
      'Straße verbreitern. Halbiert die örtliche Auslastung.',
      'Widen a road to halve its local congestion.'
    ],
    [
      'cycle',
      '🚲',
      15,
      'Radweg',
      'Cycle lane',
      'Radspur ergänzen. 25 % weniger Autoverkehr vor Ort.',
      'Add a bike lane to reduce local traffic by 25%.'
    ],
    [
      'normal',
      '↩️',
      5,
      'Rückbau',
      'Narrow road',
      'Zum einfachen Straßenquerschnitt zurückkehren.',
      'Restore the original street.'
    ]
  ];
  for (const [id, icon, cost, de, en, dd, ed] of upgrades) {
    const tool = {
      id,
      icon,
      cost,
      drag: 'line',
      group: 'upgrades',
      upgrade: (upgrades.findIndex((a) => a[0] === id) + 1) % 4
    };
    pair('tool.' + id, de, en);
    pair('tool.' + id + '.desc', dd, ed);
    SC.TOOLS.push(tool);
    SC.registerTool(tool);
  }

  // Schlüssel, Typ, Größe, Kauf, Betrieb, Freigabe, Radius, deutsch, englisch, Zusatzwirkung.
  const buildings = [
    ['play', '🛝', 1, 110, 2, 250, 6, 'Spielplatz', 'Playground'],
    ['grove', '🌲', 2, 340, 5, 0, 9, 'Stadtwald', 'Urban forest', { clean: 55 }],
    ['garden', '🌺', 2, 1050, 12, 750, 11, 'Botanischer Garten', 'Botanical garden', { visits: 20 }],
    ['lake', '🦆', 2, 820, 9, 500, 9, 'Badesee', 'Swimming lake', { visits: 12 }],
    ['grandpark', '⛲', 3, 2450, 24, 1500, 16, 'Stadtpark', 'City park', { visits: 30, clean: 28 }],
    ['square', '🎪', 2, 550, 6, 0, 8, 'Festplatz', 'Festival square', { visits: 10 }],
    ['pool', '🏊', 2, 920, 17, 500, 10, 'Freibad', 'Lido', { visits: 22 }],
    ['cinema', '🎬', 2, 1550, 22, 800, 11, 'Kino', 'Cinema', { visits: 36 }],
    ['theatre', '🎭', 2, 2900, 33, 1800, 14, 'Theater', 'Theatre', { visits: 57 }],
    ['wheel', '🎡', 2, 4300, 41, 2500, 15, 'Riesenrad', 'Ferris wheel', { visits: 78 }],
    ['zoo', '🦒', 3, 8500, 75, 5000, 18, 'Zoo', 'Zoo', { visits: 135 }],
    ['funfair', '🎢', 3, 12500, 115, 10000, 21, 'Freizeitpark', 'Theme park', { visits: 220 }],
    ['kindergarten', '🧸', 1, 350, 10, 250, 7, 'Kindergarten', 'Preschool'],
    ['library', '📚', 2, 1050, 26, 750, 13, 'Bibliothek', 'Library'],
    ['highschool', '🎓', 2, 1650, 38, 2000, 19, 'Gymnasium', 'High school'],
    ['university', '🏫', 3, 9800, 98, 10000, 28, 'Universität', 'University', { jobs: 180 }],
    ['clinic', '🩺', 1, 420, 12, 250, 8, 'Arztpraxis', 'Clinic'],
    ['rescue', '🚑', 2, 920, 22, 1000, 13, 'Rettungsstation', 'Ambulance base'],
    ['research', '🧬', 3, 7400, 80, 6000, 20, 'Forschungszentrum', 'Research centre', { jobs: 120 }],
    ['fair', '🏢', 3, 8800, 80, 15000, 12, 'Messezentrum', 'Expo centre', { jobs: 180, visits: 136 }],
    ['exchange', '📊', 2, 11700, 95, 12000, 12, 'Börse', 'Stock exchange', { jobs: 370, unique: true }],
    ['tech', '💻', 3, 6800, 68, 5000, 11, 'Technologiepark', 'Tech park', { jobs: 250 }],
    ['mall', '🛍️', 3, 4800, 52, 3500, 10, 'Einkaufszentrum', 'Shopping mall', { jobs: 140, visits: 76 }],
    ['hotel', '🛎️', 2, 3200, 32, 1500, 8, 'Hotel', 'Hotel', { beds: 120, jobs: 45 }],
    ['museum', '🏺', 2, 3800, 38, 2000, 14, 'Museum', 'Museum', { visits: 85 }],
    ['lookout', '🔭', 1, 1400, 12, 1000, 9, 'Aussichtsturm', 'Lookout tower', { visits: 26 }],
    ['marina', '⛵', 2, 3700, 39, 2500, 13, 'Yachthafen', 'Marina', { visits: 90, coastal: true }],
    ['castle', '🏰', 3, 14500, 90, 8000, 22, 'Schloss', 'Castle', { visits: 220, landmark: true, unique: true }],
    ['court', '⚖️', 2, 2700, 40, 3000, 20, 'Gericht', 'Courthouse'],
    ['villa', '🏡', 2, 4600, 26, 5000, 14, 'Bürgermeistervilla', 'Mayor’s mansion', { unique: true, landmark: true }],
    ['congress', '🤝', 3, 18500, 120, 40000, 23, 'Kongresszentrum', 'Convention centre', { jobs: 300, visits: 260 }],
    ['levee', '🌊', 1, 220, 4, 0, 6, 'Schutzdamm', 'Flood barrier', { coastal: true }]
  ];
  const groups = {
    green: 'play grove garden lake grandpark levee',
    culture: 'square pool cinema theatre wheel zoo funfair',
    campus: 'kindergarten library highschool university clinic rescue research',
    commerce: 'fair exchange tech mall',
    visits: 'hotel museum lookout marina castle',
    landmarks: 'court villa congress'
  };
  const labels = {
    park: ['Erholung und höherer Bodenwert', 'Recreation and higher land value'],
    leisure: ['Kultur und höherer Bodenwert', 'Culture and higher land value'],
    school: ['Verbessert die Bildung', 'Improves education'],
    hospital: ['Verbessert die Gesundheit', 'Improves health'],
    police: ['Senkt die Kriminalität', 'Reduces crime']
  };
  for (const [key, icon, size, cost, upkeep, minPop, radius, de, en, extra] of buildings) {
    const group = Object.keys(groups).find((g) => groups[g].split(' ').includes(key));
    const service =
      group === 'green'
        ? 'park'
        : key === 'court'
          ? 'police'
          : group === 'campus'
            ? ['clinic', 'rescue', 'research'].includes(key)
              ? 'hospital'
              : 'school'
            : 'leisure';
    const b = { key, icon, size, cost, upkeep, minPop, radius, group, service, ...extra };
    const desc = labels[service].slice();
    for (const [field, d, e] of [
      ['jobs', 'Jobs', 'jobs'],
      ['visits', 'Besucher/Monat', 'visitors/month'],
      ['beds', 'Betten', 'beds'],
      ['clean', 'Luftfilter', 'air filtering']
    ]) {
      if (b[field]) {
        desc[0] += ' · ' + b[field] + ' ' + d;
        desc[1] += ' · ' + b[field] + ' ' + e;
      }
    }
    if (b.coastal) {
      desc[0] += ' · Am Wasser';
      desc[1] += ' · Waterfront only';
    }
    if (b.unique) {
      desc[0] += ' · Einmalig';
      desc[1] += ' · Unique';
    }
    if (key === 'square') {
      desc[0] += ' · Bevorzugter Ort für Feste';
      desc[1] += ' · Preferred festival site';
    }
    if (key === 'levee') {
      b.service = 'levee';
      desc[0] = 'Schützt bebaute Ufer im Umkreis vor Hochwasser. Direkt am Wasser bauen.';
      desc[1] = 'Protects developed shorelines in range from flooding. Build next to water.';
    }
    pair('b.' + key, de, en);
    pair('b.' + key + '.desc', ...desc);
    SC.registerBuilding(b, SC.BTYPES.length);
    SC.BTYPES.push(b);
    SC.addTool(b);
    SC.registerTool(SC.TOOLS.at(-1));
  }
  SC.service = (b) => b.service || (b.key === 'stadium' || b.landmark ? 'leisure' : b.key);
  SC.freePower = (b) => b.power || b.key === 'park' || b.service === 'park' || b.service === 'levee';
  const order = [
    'tools',
    'infra',
    'zones',
    'energy',
    'services',
    'leisure',
    'green',
    'culture',
    'campus',
    'commerce',
    'visits',
    'landmarks',
    'upgrades'
  ];
  SC.TOOLS.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
})(window.SC);

(function (SC) {
  SC.pair('city.demo', 'Beispielstadt erkunden', 'Explore sample city');
  SC.pair('city.demoNote', 'Lichterhafen · ohne Autosave', 'Lichterhafen · autosave off');
  SC.sampleCity = function () {
    const s = SC.newGame({ size: 64, name: 'Lichterhafen', money: 150000, seed: 51 });
    s.autosave = false;
    s.flags.guideDone = true;
    s.flags.demo = true;
    s.month = 5;
    for (let y = 10; y <= 53; y++)
      for (let x = 10; x <= 53; x++) {
        const i = y * s.W + x;
        if (x >= 39 && x <= 43) s.terrain[i] = SC.TER.WATER;
        else if (s.terrain[i] === SC.TER.WATER) s.terrain[i] = SC.TER.GRASS;
      }
    const build = (id, x, y) => {
      if (SC.TOOL[id].building) s.flags['unlock_' + SC.BTYPES[SC.TOOL[id].building].key] = true;
      const result = SC.Act.apply(s, SC.TOOL[id], x, y);
      if (result < 0) throw Error(id + ' ' + x + ',' + y);
    };
    for (let x = 14; x <= 49; x++) for (const y of [21, 27, 33, 39]) build('road', x, y);
    for (let y = 19; y <= 41; y++) for (const x of [18, 25, 32, 38, 47]) build('road', x, y);
    for (let x = 19; x < 38; x++) {
      build('avenue', x, 33);
      build('cycle', x, 27);
    }
    for (const [key, x, y] of [
      ['coal', 15, 22],
      ['solar', 44, 22],
      ['police', 23, 28],
      ['school', 26, 28],
      ['clinic', 27, 30],
      ['hospital', 35, 22],
      ['fire', 20, 31],
      ['grandpark', 29, 28],
      ['wheel', 33, 28],
      ['play', 31, 31],
      ['square', 33, 31],
      ['pool', 36, 31],
      ['grove', 26, 31],
      ['park', 22, 28],
      ['park', 28, 25],
      ['park', 23, 36],
      ['park', 35, 35],
      ['park', 20, 25],
      ['park', 30, 36],
      ['park', 34, 25],
      ['cityhall', 29, 31],
      ['lighthouse', 44, 32],
      ['marina', 44, 28],
      ['castle', 44, 34],
      ['museum', 36, 28],
      ['stadium', 48, 28],
      ['hotel', 33, 22],
      ['tvtower', 26, 22],
      ['zoo', 48, 34],
      ['cinema', 28, 37]
    ])
      build('b_' + key, x, y);
    for (let y = 18; y <= 42; y++)
      for (let x = 14; x <= 49; x++) {
        const i = y * 64 + x;
        if (s.kind[i] || s.terrain[i] === 1 || (x > 38 && x < 47) || (x > 25 && x < 38 && y > 27 && y < 33)) continue;
        const zone =
          x < 19 ? 'zoneI' : (x >= 26 && x < 32 && y <= 26) || (x >= 30 && x < 38 && y > 33) || x >= 47 ? 'zoneC' : 'zoneR';
        build(zone, x, y);
        s.vari[i] = Math.floor(SC.hash(i) * 256);
        s.lvl[i] = x < 19 ? 2 : y < 21 || y > 39 ? 1 : SC.hash(i + 7) < 0.36 ? 3 : 2;
      }
    s.money = 36500;
    SC.Sim.recomputeAll(s);
    for (const n of SC.CITY_CLASSES) if (n <= s.stats.pop) s.flags['class_' + n] = true;
    for (const b of SC.BTYPES) if (b?.minPop <= s.stats.pop) s.flags['unlock_' + b.key] = true;
    SC.Civic.record(s);
    SC.Civic.start(s, 'summer');
    s.civic.pending = { id: 'wood' };
    s.civic.serial = 1;
    SC.Sim.recomputeAll(s);
    return s;
  };
})(window.SC);
