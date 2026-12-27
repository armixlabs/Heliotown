'use strict';
/* Stadtpolitik. Zeitangaben in Spielmonaten, Effekte werden aus dem Spielstand abgeleitet. */
(function (SC) {
  const C = (SC.Civic = {}),
    pair = SC.pair;
  const policies = (C.policies = {});
  function policy(id, cost, de, en, dd, ed, effects) {
    policies[id] = { cost, effects };
    pair('law.' + id, de, en);
    pair('law.' + id + '.desc', dd, ed);
  }
  policy(
    'tickets',
    55,
    'Gratisnahverkehr',
    'Free public transport',
    'Städtische Kleinbusse, 18 % weniger Verkehr',
    'City shuttles, 18% less traffic',
    { traffic: -0.18, joy: 3 }
  );
  policy(
    'air',
    25,
    'Umweltzone',
    'Low-emission zone',
    '25 % weniger Industrieabgase, geringere Industrienachfrage',
    '25% fewer industrial emissions, lower industrial demand',
    { pollution: -0.25, i: -0.12 }
  );
  policy(
    'roofs',
    38,
    'Solarförderung',
    'Solar grants',
    'Jedes vierte bebaute Wohnfeld entlastet das Stromnetz',
    'One in four developed residential lots supplies its own power',
    { solar: 1 }
  );
  policy('trees', 40, 'Baumoffensive', 'Plant street trees', 'Sauberere Straßen und mehr Grün', 'Cleaner, greener streets', {
    trees: 1,
    joy: 3
  });
  policy(
    'tour',
    75,
    'Tourismuswerbung',
    'Tourism campaign',
    '50 % mehr Gäste, 12 % mehr Verkehr',
    '50% more visitors, 12% more traffic',
    { tour: 0.5, traffic: 0.12 }
  );
  policy(
    'density',
    18,
    'Verdichtung',
    'Densification',
    '15 % mehr Wohnraum, weniger Grün',
    '15% more housing, less green space',
    { density: 0.15, joy: -4 }
  );
  policy(
    'quiet',
    16,
    'LKW-Nachtfahrverbot',
    'Night truck ban',
    'Ruhigere Nächte, längere Lieferzeiten',
    'Quieter nights, slower deliveries',
    { joy: 4, i: -0.07 }
  );

  const events = (C.events = {});
  function event(id, icon, de, en, effect, months, dd, ed, crisis = false) {
    events[id] = { icon, effect, months, crisis };
    pair('event.' + id, de, en);
    pair('event.' + id + '.desc', dd, ed);
  }
  event(
    'market',
    '🎄',
    'Weihnachtsmarkt',
    'Christmas market',
    { joy: 5, visitors: 85 },
    1,
    'Lichterketten, Punsch und 85 Gäste',
    'Fairy lights, punch and 85 visitors'
  );
  event(
    'summer',
    '🎏',
    'Sommerfest',
    'Summer festival',
    { joy: 6, visitors: 75 },
    2,
    'Musik im Freien und 75 Gäste',
    'Outdoor music and 75 visitors'
  );
  event(
    'concert',
    '🎸',
    'Open-Air-Konzert',
    'Open-air concert',
    { traffic: 0.18, visitors: 180, joy: 5 },
    1,
    '180 Fans reisen an. Die Straßen füllen sich.',
    '180 fans arrive. Expect heavier traffic.'
  );
  event(
    'cup',
    '⚽',
    'Fußballturnier',
    'Football cup',
    { traffic: 0.24, visitors: 240, joy: 7 },
    2,
    '240 Gäste und dichter Verkehr',
    '240 visitors and busy streets'
  );
  event(
    'run',
    '🏃',
    'Stadtmarathon',
    'City marathon',
    { traffic: 0.18, visitors: 65, joy: 4 },
    1,
    'Läufer, Straßensperren und 65 Gäste',
    'Runners, road closures and 65 visitors'
  );
  event(
    'office',
    '🏢',
    'Firmenzentrale eröffnet',
    'New headquarters',
    { jobs: 220, c: 0.15 },
    12,
    '220 Projektjobs und mehr Gewerbenachfrage',
    '220 project jobs and increased commercial demand'
  );
  event(
    'boom',
    '🧳',
    'Touristenboom',
    'Tourism boom',
    { tour: 0.65, visitors: 100, traffic: 0.15 },
    4,
    'Mehr Gäste und Verkehr',
    'More visitors and traffic'
  );
  event(
    'dig',
    '🏺',
    'Historischer Fund',
    'Archaeological find',
    { visitors: 85, joy: 3 },
    5,
    'Die Ausgrabung zieht 85 Gäste an.',
    'The dig attracts 85 visitors.'
  );
  event(
    'visit',
    '🤝',
    'Staatsbesuch',
    'State visit',
    { income: 150, joy: 3 },
    2,
    '150 € Zuschuss pro Monat',
    '€150 grant each month'
  );
  event(
    'jubilee',
    '🎆',
    'Stadtjubiläum',
    'City anniversary',
    { visitors: 150, joy: 8 },
    1,
    'Festumzug und Feuerwerk',
    'Street parade and fireworks'
  );
  event(
    'flood',
    '🌊',
    'Hochwasser',
    'Flood',
    { joy: -7, traffic: 0.3, expense: 110 },
    3,
    'Überflutete Ufer, Umleitungen und Reparaturkosten',
    'Flooded banks, detours and repairs',
    true
  );
  event(
    'heat',
    '🌡️',
    'Hitzewelle',
    'Heatwave',
    { energy: -0.22, joy: -5 },
    3,
    '22 % der Leistung gehen für Kühlung drauf.',
    'Cooling takes 22% of generation.',
    true
  );
  event(
    'snow',
    '🌨️',
    'Schneesturm',
    'Blizzard',
    { traffic: 0.55, expense: 80 },
    2,
    'Langsamer Verkehr und Räumkosten',
    'Slow traffic and ploughing costs',
    true
  );
  event(
    'storm',
    '⛈️',
    'Gewitter',
    'Thunderstorm',
    { energy: -0.3, joy: -4 },
    1,
    'Netzausfälle kosten 30 % der Leistung.',
    'Grid faults cut power capacity by 30%.',
    true
  );
  event(
    'dry',
    '☀️',
    'Dürre',
    'Drought',
    { joy: -6, fire: 1 },
    3,
    'Doppelte Brandgefahr, trockene Wälder',
    'Double fire risk, dry forests',
    true
  );
  event(
    'quake',
    '🏚️',
    'Erdbeben',
    'Earthquake',
    { joy: -8, expense: 120 },
    3,
    'Gebäudeschäden und Wiederaufbau',
    'Damaged buildings and reconstruction',
    true
  );
  event(
    'slump',
    '📉',
    'Wirtschaftskrise',
    'Recession',
    { tax: -0.23, i: -0.16, c: -0.15 },
    6,
    'Weniger Nachfrage und 23 % weniger Steuereinnahmen',
    'Lower demand and 23% less tax revenue',
    true
  );
  event(
    'strike',
    '🗑️',
    'Müllstreik',
    'Waste strike',
    { joy: -9, litter: 1 },
    3,
    'Abfall häuft sich an den Straßen.',
    'Rubbish piles up along streets.',
    true
  );
  event(
    'blackout',
    '🔌',
    'Stromausfall',
    'Blackout',
    { energy: -0.55 },
    2,
    '55 % weniger verfügbare Leistung',
    '55% less available capacity',
    true
  );
  event(
    'crash',
    '🚧',
    'Verkehrsunfall',
    'Traffic accident',
    { traffic: 0.12, joy: -2 },
    2,
    'Straße gesperrt, dichterer Verkehr',
    'Road closed, heavier traffic',
    true
  );

  const cases = (C.cases = {});
  // when(s): Voraussetzung für den Antrag. chain: Folgeantrag, den nur ein früherer Beschluss auslöst.
  // Eine Option kann als sechsten Wert { id, after } einen Folgeantrag nach einigen Monaten vormerken.
  const rules = (C.rules = {});
  function proposal(id, de, en, options, rule = {}) {
    pair('case.' + id, de, en);
    rules[id] = rule;
    cases[id] = options.map(([d, e, cost, months, effects, next], i) => {
      pair('case.' + id + '.' + i, d, e);
      return { cost, months, effects, next };
    });
  }
  C.proposal = proposal;
  // Große Städte zahlen mehr: ab 3.000 Einwohnern wachsen einmalige Kosten mit, höchstens auf das Achtfache.
  C.scale = (s) => SC.clamp((s.stats.pop || 0) / 3000, 1, 8);
  C.price = (s, cost) => (cost > 0 ? Math.round((cost * C.scale(s)) / 10) * 10 : cost);
  proposal(
    'factory',
    'Ein Autohersteller sucht einen Standort. Welche Auflagen gelten?',
    'A car maker wants to build here. What are the terms?',
    [
      ['Ansiedlung genehmigen', 'Approve the plant', 0, 36, { jobs: 1200, pollution: 0.55, traffic: 0.22, joy: -6 }],
      ['Saubere Fertigung fördern', 'Fund clean production', 2400, 36, { jobs: 900, pollution: 0.08, traffic: 0.1 }],
      ['Fläche freihalten', 'Keep the site open', 0, 12, { joy: 3 }]
    ]
  );
  proposal(
    'wood',
    'Wohnungen oder Grünflächen? Die Bürgerinitiative wartet auf eine Antwort.',
    'Housing or green space? Residents want an answer.',
    [
      ['Waldschutz finanzieren', 'Fund forest protection', 420, 24, { trees: 1, joy: 6 }],
      ['Wohnbau verdichten', 'Build more housing', 0, 24, { density: 0.18, joy: -3 }],
      ['Dachausbau fördern', 'Fund loft conversions', 670, 24, { density: 0.1, joy: 2 }]
    ]
  );
  proposal('arts', 'Die Kulturszene plant einen Festspielsommer.', 'Artists are planning a festival season.', [
    ['Große Bühne buchen', 'Book the main stage', 850, 6, { visitors: 160, joy: 5, traffic: 0.12 }],
    ['Vereine unterstützen', 'Support local clubs', 160, 6, { visitors: 35, joy: 3 }],
    ['Geld zurücklegen', 'Keep reserves', 0, 0, {}]
  ]);
  proposal('energy', 'Das E-Werk möchte die Versorgung erneuern.', 'The utility wants to upgrade the grid.', [
    ['Solardächer finanzieren', 'Subsidise solar roofs', 1250, 36, { solar: 1, joy: 3 }],
    ['Reserveleistung mieten', 'Rent backup capacity', 0, 12, { energy: 0.3, expense: 60 }],
    ['Projekt vertagen', 'Defer', 0, 0, {}]
  ]);
  proposal('schools', 'Die Schulen beantragen zusätzliche Mittel.', 'Schools have requested extra funds.', [
    ['Kleinere Klassen', 'Smaller classes', 520, 18, { education: 0.22, joy: 4 }],
    ['Ausbildung mit Betrieben', 'Apprenticeships', 0, 18, { jobs: 75, education: 0.08, expense: 14 }],
    ['Allgemein kürzen', 'Cut spending', -350, 12, { education: -0.15, joy: -5 }]
  ]);
  proposal('expo', 'Eine internationale Messe sucht einen Gastgeber.', 'An international exhibition needs a host.', [
    ['Großveranstaltung ausrichten', 'Host the exhibition', 1650, 8, { visitors: 260, c: 0.12, traffic: 0.25 }],
    ['Mit regionalen Ausstellern planen', 'Invite local exhibitors', 380, 8, { visitors: 60, c: 0.04 }],
    ['Absagen', 'Decline', 0, 0, {}]
  ]);
  proposal('repair', 'Die Stadt berät über die Soforthilfe.', 'Council is considering emergency aid.', [
    ['Krise sofort beenden', 'End the crisis now', 540, 0, {}],
    ['Notdienst einsetzen', 'Send relief teams', 140, 3, { joy: 5 }],
    ['Reguläre Hilfe abwarten', 'Wait for regular services', 0, 0, {}]
  ]);

  C.create = (money) => ({
    difficulty: money === 10000 ? 1 : money === 50000 ? -1 : 0,
    rates: [7, 7, 7],
    funding: { school: 100, hospital: 100, fire: 100, police: 100 },
    debt: 0,
    deferred: '',
    laws: [],
    actions: [],
    active: [],
    pending: null,
    next: 4,
    elapsed: 0,
    serial: 0,
    story: [],
    frames: [],
    photos: [],
    lastParty: -12,
    lines: [],
    scenario: null,
    quests: [],
    questNext: 3,
    questsDone: 0,
    crisesSolved: 0,
    stars: 0,
    perks: [],
    projects: [],
    queue: [],
    recent: []
  });
  C.restore = (data, s) => {
    const c = C.create();
    if (!data) {
      c.rates.fill(s.tax);
      return c;
    }
    for (const k of Object.keys(c))
      if (data[k] != null && (Array.isArray(c[k]) ? Array.isArray(data[k]) : typeof data[k] === typeof c[k])) c[k] = data[k];
    const safeInt = (n, lo, hi, val) => (Number.isInteger(n) && n >= lo && n <= hi ? n : val);
    c.rates = [0, 1, 2].map((i) => safeInt(c.rates[i], 0, 20, 7));
    c.funding = Object.fromEntries(
      ['school', 'hospital', 'fire', 'police'].map((k) => [k, safeInt(c.funding[k], 50, 150, 100)])
    );
    c.debt = safeInt(c.debt, 0, 25000, 0);
    c.difficulty = safeInt(c.difficulty, -1, 1, 0);
    c.serial = safeInt(c.serial, 0, 1e9, 0);
    c.frames = c.frames
      .filter((f) => {
        try {
          return typeof f?.map === 'string' && atob(f.map).length === Math.ceil(s.N / 2);
        } catch {
          return false;
        }
      })
      .slice(-36);
    c.story = c.story.filter((e) => e && typeof e.k === 'string').slice(-100);
    c.laws = [...new Set(c.laws.filter((id) => Object.hasOwn(policies, id)))];
    c.active = c.active.filter(
      (a) =>
        a &&
        Object.hasOwn(events, a.id) &&
        Number.isInteger(a.left) &&
        a.left > 0 &&
        Number.isInteger(a.tile) &&
        a.tile >= 0 &&
        a.tile < s.N
    );
    c.actions = c.actions.filter(
      (a) =>
        a &&
        Object.hasOwn(cases, a.id) &&
        Number.isInteger(a.index) &&
        cases[a.id][a.index]?.effects &&
        Number.isInteger(a.left) &&
        a.left > 0
    );
    if (!Object.hasOwn(cases, c.deferred)) c.deferred = '';
    if (!Object.hasOwn(cases, c.pending?.id)) c.pending = null;
    if (c.pending?.crisis && !c.active.some((a) => a.id === c.pending.crisis)) c.pending = null;
    c.lines = c.lines.filter((l) => SC.Transit.valid(s, l)).slice(0, SC.Transit.MAX_LINES);
    c.queue = c.queue.filter((q) => q && Object.hasOwn(cases, q.id) && Number.isInteger(q.at));
    c.recent = c.recent.filter((id) => Object.hasOwn(cases, id)).slice(-12);
    SC.Missions.restore(c);
    c.photos = c.photos.filter((p) => p && /^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(p.url)).slice(-6);
    return c;
  };
  C.update = (s) => {
    const c = s.civic,
      fx = (s.fx = {});
    const add = (o) => {
      for (const k in o) fx[k] = (fx[k] || 0) + o[k];
    };
    c.laws.forEach((id) => add(policies[id].effects));
    c.actions.forEach((a) => add(cases[a.id][a.index].effects));
    c.active.forEach((a) => add(events[a.id].effect));
    SC.Missions.effects(c).forEach(add);
    s.effects = new Set(c.active.map((a) => a.id));
  };
  C.upkeep = (s, bt) => (bt.upkeep * (1 + 0.15 * s.civic.difficulty) * (s.civic.funding[SC.service(bt)] ?? 100)) / 100;
  C.working = (s, b) => SC.freePower(SC.BTYPES[b.t]) || s.powered[b.y * s.W + b.x];
  C.capacity = (s, z, l) => Math.round(SC.CAPACITY[z][l] * (z === 1 ? 1 + (s.fx.density || 0) : 1));
  C.solar = (s, i) => s.fx.solar && s.zone[i] === 1 && s.lvl[i] > 0 && s.vari[i] % 4 === 0;
  C.story = (s, k, p, type = 'info') => {
    SC.notify(s, k, p, type);
    const list = s.civic.story;
    list.push(s.log.at(-1));
    if (list.length > 100) list.shift();
  };
  C.record = (s) => {
    const c = s.civic,
      f = c.frames;
    // 4 Bit je Feld reichen für die animierte Jahreskarte.
    let str = '';
    const code = (j) =>
      s.kind[j] === 4
        ? 3 + (s.zone[j] - 1) * 3 + s.lvl[j]
        : s.kind[j] === 5
          ? 13
          : SC.isRoad(s.kind[j])
            ? 14
            : s.kind[j]
              ? 15
              : s.terrain[j];
    for (let i = 0; i < s.N; i += 2) {
      str += String.fromCharCode(code(i) * 16 + code(i + 1));
    }
    f.push({ year: s.year, pop: s.stats.pop, map: btoa(str) });
    if (f.length > 36) f.splice(1, 1);
  };
  C.start = (s, id) => {
    const e = events[id],
      c = s.civic;
    if (!e || (e.crisis && !s.disasters) || s.effects.has(id)) return false;
    const find = (key) => s.buildings.find((b) => SC.BTYPES[b.t].key === key);
    const host = (['cup', 'concert'].includes(id) && find('stadium')) || find('square') || find('cityhall');
    let tile = host ? host.y * s.W + host.x : -1;
    const tiles = [];
    for (let i = 0; i < s.N; i++) {
      if (
        id === 'crash' || id === 'run' || id === 'jubilee'
          ? SC.isRoad(s.kind[i])
          : id === 'flood'
            ? s.terrain[i] !== 1 && !s.cov.levee[i] && C.shore(s, i) && s.kind[i]
            : id === 'quake'
              ? s.kind[i] === 4 && s.lvl[i]
              : s.zone[i] === 1 && s.lvl[i]
      )
        tiles.push(i);
    }
    if (!tiles.length && ['crash', 'flood', 'quake'].includes(id)) return false;
    if (tile < 0 || ['crash', 'flood', 'quake', 'run', 'jubilee'].includes(id))
      tile = tiles[Math.floor(SC.hash(s.seed + c.elapsed) * tiles.length)] ?? Math.floor(s.N / 2);
    if (id === 'quake') s.lvl[tile] = Math.max(0, s.lvl[tile] - 1);
    if (id === 'dry') {
      const tree = s.terrain.findIndex((v, i) => v === 2 && !s.kind[i] && s.roadDist[i] <= 3 && s.cov.fire[i] < 0.2);
      if (tree >= 0 && SC.hash(s.seed + c.elapsed * 47) < 0.32 && SC.Sim.ignite(s, tree)) {
        tile = tree;
        SC.emit('fire', tile);
        C.story(s, 'msg.fire', { x: String(tile % s.W), y: String(Math.floor(tile / s.W)) }, 'bad');
      }
    }
    c.active.push({ id, tile, left: e.months });
    C.update(s);
    C.story(
      s,
      'city.event',
      { name: '@event.' + id, n: e.months, x: String(tile % s.W), y: String(Math.floor(tile / s.W)) },
      e.crisis ? 'bad' : 'good'
    );
    if (e.crisis) {
      if (c.pending && !c.pending.crisis) c.deferred = c.pending.id;
      c.pending = { id: 'repair', crisis: id };
      SC.emit('emergency', s);
    }
    if (id === 'jubilee') SC.emit('celebrate');
    return true;
  };
  C.shore = (s, i) =>
    (i % s.W > 0 && s.terrain[i - 1] === 1) ||
    (i % s.W < s.W - 1 && s.terrain[i + 1] === 1) ||
    s.terrain[i - s.W] === 1 ||
    s.terrain[i + s.W] === 1;
  C.month = (s) => {
    const c = s.civic;
    c.elapsed++;
    c.actions = c.actions.filter((a) => --a.left > 0);
    c.active = c.active.filter((a) => --a.left > 0);
    C.update(s);
    if (c.pending?.crisis && !s.effects.has(c.pending.crisis)) c.pending = null;
    if (!c.pending && c.deferred) {
      c.pending = { id: c.deferred };
      c.deferred = '';
    }
    if (s.month === 0) C.record(s);
    if (s.stats.pop < 150) return;
    if (c.elapsed % 60 === 0) C.start(s, 'jubilee');
    if (s.month === 11) C.start(s, 'market');
    else if (s.month === 6 && !s.effects.has('summer')) C.start(s, 'summer');
    else if (c.elapsed % (c.scenario?.id === 'storm' && !c.scenario.result ? 3 : 5) === (c.scenario?.id === 'storm' && !c.scenario.result ? 0 : 3) && c.elapsed % 60 !== 0) {
      const crisis = (c.scenario?.id === 'storm' && !c.scenario.result && s.disasters) || s.disasters && SC.hash(s.seed + c.elapsed * 7) < 0.43 + 0.13 * c.difficulty;
      const season = SC.seasonOf(s.month);
      const ids = Object.keys(events).filter(
        (id) =>
          events[id].crisis === crisis &&
          !['summer', 'market', 'jubilee'].includes(id) &&
          (id !== 'snow' || season === 0) &&
          (!['heat', 'dry'].includes(id) || season === 2) &&
          (id !== 'cup' || s.buildings.some((b) => b.t === SC.BKEY.stadium.id))
      );
      if (!C.start(s, ids[Math.floor(SC.hash(s.seed + c.elapsed * 13) * ids.length)])) C.start(s, 'visit');
    }
    const due = c.queue.findIndex((q) => q.at <= c.elapsed);
    if (!c.pending && (due >= 0 || c.elapsed >= c.next)) {
      let id = due >= 0 ? c.queue.splice(due, 1)[0].id : '';
      if (!id) {
        // Nur passende Themen; was zuletzt dran war, kommt erst wieder, wenn alles andere behandelt ist.
        const fit = Object.keys(cases).filter((k) => k !== 'repair' && !rules[k].chain && (!rules[k].when || rules[k].when(s)));
        let list = fit.filter((k) => !c.recent.includes(k));
        if (!list.length) list = fit.filter((k) => k !== c.recent.at(-1));
        id = list[Math.floor(SC.hash(s.seed + c.elapsed * 31) * list.length)];
        c.recent = c.recent.concat(id).slice(-12);
      }
      c.serial++;
      c.pending = { id };
      C.story(s, 'city.agenda', { name: '@case.' + c.pending.id });
    }
  };
  C.choose = (s, index) => {
    const c = s.civic,
      p = c.pending,
      opt = p && cases[p.id][index];
    if (!opt) return false;
    const price = C.price(s, opt.cost);
    if (price > 0 && price > s.money) return false;
    s.money -= price;
    if (p.crisis && index < 2) c.crisesSolved++;
    if (opt.next) c.queue.push({ id: opt.next.id, at: c.elapsed + opt.next.after });
    if (p.crisis && index === 0) c.active = c.active.filter((a) => a.id !== p.crisis);
    if (opt.months) c.actions.push({ id: p.id, index, left: opt.months });
    C.story(s, 'city.vote', { name: '@case.' + p.id + '.' + index, n: opt.months });
    if (!p.crisis) c.next = c.elapsed + 6;
    c.pending = c.deferred ? { id: c.deferred } : null;
    c.deferred = '';
    SC.Sim.recomputeAll(s);
    return true;
  };
  C.cancelCrises = (s) => {
    s.civic.active = s.civic.active.filter((a) => !events[a.id].crisis);
    const c = s.civic;
    if (c.pending?.crisis) {
      c.pending = c.deferred ? { id: c.deferred } : null;
      c.deferred = '';
    }
    SC.Sim.recomputeAll(s);
  };
})(window.SC);
