'use strict';
/* Heliotown – Ziele: Szenarien, Stadtaufträge, Stadtprofil, Großprojekte und Erfolge.
   Der Fortschritt einer Stadt liegt in civic. Medaillen und Erfolge gelten für alle Städte im Browser (Einstellungen). */
(function (SC) {
  const M = (SC.Missions = {}),
    pair = SC.pair,
    C = SC.Civic,
    K = SC.KIND;

  // ---------- Messwerte ----------
  const count = (s, f) => s.buildings.filter((b) => f(SC.BTYPES[b.t])).length;
  const metrics = (M.metrics = {});
  function metric(id, icon, unit, get, de, en) {
    metrics[id] = { icon, unit, get };
    pair('goal.' + id, de, en);
  }
  metric('pop', '👥', '', (s) => s.stats.pop, 'Einwohner', 'Residents');
  metric('joy', '☀️', '%', (s) => s.stats.joy || 0, 'Zufriedenheit', 'Happiness');
  metric('money', '💶', '€', (s) => Math.round(s.money), 'Kassenstand', 'Funds');
  metric('debt', '🏦', '€', (s) => s.civic.debt, 'Schulden', 'Debt');
  metric('education', '🎓', '%', (s) => s.stats.education || 0, 'Bildung', 'Education');
  metric('health', '🩺', '%', (s) => s.stats.health || 0, 'Gesundheit', 'Health');
  metric('leisure', '🌳', '%', (s) => s.stats.leisure || 0, 'Erholung', 'Recreation');
  metric('visitors', '🧳', '', (s) => s.stats.visitors || 0, 'Gäste', 'Visitors');
  metric('riders', '🚌', '', (s) => s.stats.riders || 0, 'Fahrgäste', 'Bus riders');
  metric('congestion', '🚗', '%', (s) => s.stats.congestion || 0, 'Stau', 'Congestion');
  metric('smog', '🏭', '%', (s) => Math.round((s.stats.avgPol || 0) / 2.55), 'Luftbelastung', 'Air pollution');
  metric('crime', '🚨', '%', (s) => Math.round(s.stats.avgCrime || 0), 'Kriminalität', 'Crime');
  metric('coal', '⚫', '', (s) => count(s, (b) => b.key === 'coal'), 'Kohlekraftwerke', 'Coal plants');
  metric('unpowered', '🔌', '', (s) => s.stats.unpowered || 0, 'Zonen ohne Strom', 'Zones without power');
  metric('upgraded', '🌳', '', (s) => s.stats.upgraded || 0, 'Ausgebaute Straßenfelder', 'Upgraded road tiles');
  metric('built', '🏗️', '', () => 0, 'Bauen: {b}', 'Build: {b}');

  M.value = (s, g) => (g.k === 'built' ? count(s, (b) => b.key === g.key) : metrics[g.k].get(s));
  M.met = (s, g) => (g.le ? M.value(s, g) <= g.n : M.value(s, g) >= g.n);
  M.progress = function (s, g) {
    const v = M.value(s, g);
    if (M.met(s, g)) return 1;
    if (g.le) return SC.clamp(g.n ? g.n / v : 1 - v / (g.from || v || 1), 0, 0.99);
    return SC.clamp((v - (g.from || 0)) / Math.max(1, g.n - (g.from || 0)), 0, 0.99);
  };
  M.format = (g, v) => (metrics[g.k].unit === '€' ? SC.fmtMoney(v) : SC.fmtNum(v) + (metrics[g.k].unit ? ' %' : ''));
  M.goalText = (g) =>
    g.k === 'built'
      ? SC.t('goal.built', { b: '@b.' + g.key })
      : SC.t('goal.' + g.k) + (g.le ? ' ≤ ' : ' ≥ ') + M.format(g, g.n);

  // ---------- Szenarien ----------
  const scenarios = (M.scenarios = {});
  function scenario(id, icon, opts, de, en, dd, ed) {
    scenarios[id] = Object.assign({ icon }, opts);
    pair('scn.' + id, de, en);
    pair('scn.' + id + '.desc', dd, ed);
  }
  /* Stadtraster: Blöcke mit 5×5 Feldern zwischen Straßen, Gebäude zuerst, Zonen in die Lücken. */
  function town(s, { x, y, cols, rows, zone, lvl, builds }) {
    const W = cols * 6,
      H = rows * 6;
    for (let yy = y - 1; yy <= y + H + 1; yy++)
      for (let xx = x - 1; xx <= x + W + 1; xx++) s.terrain[yy * s.W + xx] = SC.TER.GRASS;
    for (let yy = 0; yy <= H; yy++) for (let xx = 0; xx <= W; xx++) if (xx % 6 === 0 || yy % 6 === 0) s.kind[(y + yy) * s.W + x + xx] = K.ROAD;
    for (const [key, bx, by] of builds) {
      const bt = SC.BKEY[key];
      s.flags['unlock_' + key] = true;
      if (Act().checkBuilding(s, bt, x + bx, y + by) < 0) throw Error('scenario ' + key + ' ' + bx + ',' + by);
      Act().placeBuilding(s, bt, x + bx, y + by);
    }
    for (let yy = 0; yy <= H; yy++)
      for (let xx = 0; xx <= W; xx++) {
        const i = (y + yy) * s.W + x + xx;
        if (s.kind[i]) continue;
        // Nur Felder am Blockrand bebauen, die Mitte bleibt als Grünfläche oder Bauplatz frei
        if (xx % 6 === 3 && yy % 6 === 3) continue;
        s.kind[i] = K.ZONE;
        s.zone[i] = zone(Math.floor(xx / 6), Math.floor(yy / 6));
        s.vari[i] = Math.floor(SC.hash(i) * 256);
        s.lvl[i] = lvl(s.zone[i], SC.hash(i + 3));
      }
  }
  const Act = () => SC.Act;

  scenario(
    'pioneer', '🌱',
    { months: 96, gold: 24, silver: 54, map: { size: 64, seed: 4, money: 20000, type: 'river' },
      goals: [{ k: 'pop', n: 5000 }, { k: 'joy', n: 70 }] },
    'Gründerzeit', 'Founding years',
    'Leeres Land am Fluss. Baue eine kleine Stadt auf, in der die Menschen gern leben.',
    'Empty land by the river. Build a small town where people love to live.'
  );
  scenario(
    'smog', '🏭',
    { months: 120, gold: 60, silver: 90, map: { size: 64, seed: 21, money: 14000, type: 'plain' },
      goals: [{ k: 'smog', n: 6, le: true }, { k: 'joy', n: 75 }, { k: 'pop', n: 5000 }],
      fx: { pollution: 1.2, joy: -6, expense: 400 },
      setup(s) {
        town(s, { x: 14, y: 14, cols: 6, rows: 5,
          zone: (c, r) => (c === 1 || c === 4 ? 3 : r === 2 ? 2 : 1), lvl: (z, h) => (z === 3 ? 3 : h < 0.35 ? 2 : 1),
          builds: [['coal', 7, 13], ['coal', 25, 13], ['police', 13, 13], ['fire', 19, 13]] });
      } },
    'Smogtal', 'Smog valley',
    'Fabriken stehen mitten zwischen den Häusern. Bringe Industrie, Luft und Menschen in Einklang.',
    'Factories sit right between the homes. Balance industry, clean air and people.'
  );
  scenario(
    'debt', '💸',
    { months: 120, gold: 60, silver: 90, map: { size: 64, seed: 9, money: 2500, type: 'forest' },
      goals: [{ k: 'debt', n: 0, le: true, from: 25000 }, { k: 'money', n: 25000 }, { k: 'joy', n: 60 }],
      fx: { tax: -0.25, expense: 700, joy: -8 },
      setup(s) {
        town(s, { x: 14, y: 14, cols: 5, rows: 4,
          zone: (c, r) => (c === 0 ? 3 : r === 2 ? 2 : 1), lvl: (z, h) => (h < 0.55 ? 2 : 1),
          builds: [['coal', 1, 1], ['stadium', 7, 7], ['stadium', 19, 7], ['zoo', 13, 19], ['funfair', 19, 19],
            ['university', 7, 19], ['police', 13, 7], ['police', 25, 13], ['fire', 7, 13], ['school', 25, 7],
            ['hospital', 13, 13], ['library', 19, 13], ['theatre', 25, 19]] });
        s.civic.debt = 25000;
        s.civic.rates = [5, 5, 5];
        s.tax = 5;
        s.civic.funding = { school: 150, hospital: 150, fire: 150, police: 150 };
      } },
    'Schuldenberg', 'Mountain of debt',
    'Dein Vorgänger baute Stadien auf Pump. Saniere den Haushalt, ohne die Stadt zu vergraulen.',
    'Your predecessor built stadiums on credit. Fix the budget without driving residents away.'
  );
  scenario(
    'islands', '🏝️',
    { months: 144, gold: 60, silver: 96, map: { size: 96, seed: 12, money: 35000, type: 'islands' },
      goals: [{ k: 'pop', n: 15000 }, { k: 'visitors', n: 500 }] },
    'Inselreich', 'Island realm',
    'Wenig Bauland, viel Küste. Verbinde die Inseln und mache sie zum Reiseziel.',
    'Little land, plenty of coast. Link the islands and turn them into a destination.'
  );
  scenario(
    'rush', '🚦',
    { months: 72, gold: 18, silver: 36, map: { size: 64, seed: 33, money: 16000, type: 'plain' },
      goals: [{ k: 'riders', n: 5000 }, { k: 'congestion', n: 8, le: true }, { k: 'joy', n: 75 }],
      fx: { traffic: 0.25, expense: 900 },
      setup(s) {
        town(s, { x: 8, y: 14, cols: 8, rows: 5,
          zone: (c) => (c < 4 ? 1 : c < 6 ? 2 : 3), lvl: (z, h) => (z === 1 ? (h < 0.4 ? 3 : 2) : h < 0.6 ? 3 : 2),
          builds: [['solar', 43, 1], ['solar', 43, 7], ['solar', 43, 13], ['police', 19, 13], ['police', 31, 13], ['fire', 13, 13],
            ['fire', 37, 13], ['school', 7, 7], ['hospital', 13, 19], ['park', 9, 9], ['park', 15, 9], ['park', 21, 9], ['park', 3, 21]] });
      } },
    'Stoßzeit', 'Rush hour',
    'Alle wohnen im Westen und arbeiten im Osten. Plane Buslinien, bevor die Stadt im Stau erstickt.',
    'Everyone lives in the west and works in the east. Plan bus lines before gridlock takes over.'
  );
  scenario(
    'sun', '🌞',
    { months: 96, gold: 42, silver: 66, map: { size: 64, seed: 17, money: 3000, type: 'lakes' },
      goals: [{ k: 'coal', n: 0, le: true, from: 2 }, { k: 'unpowered', n: 0, le: true }, { k: 'pop', n: 14000 }, { k: 'joy', n: 75 }],
      fx: { energy: -0.15, expense: 700 },
      setup(s) {
        town(s, { x: 14, y: 14, cols: 6, rows: 6,
          zone: (c, r) => (c === 5 ? 3 : r === 2 || r === 3 ? (c > 2 ? 2 : 1) : 1), lvl: (z, h) => (h < 0.5 ? 2 : 1),
          builds: [['coal', 31, 1], ['coal', 31, 31], ['police', 13, 13], ['fire', 19, 19], ['school', 7, 7]] });
      } },
    'Sonnenwende', 'Solar turn',
    'Zwei Kohlekraftwerke versorgen die Stadt. Steige auf saubere Energie um, ohne dass die Lichter ausgehen.',
    'Two coal plants power the city. Switch to clean energy without letting the lights go out.'
  );
  scenario(
    'storm', '⛈️',
    { months: 120, gold: 36, silver: 72, map: { size: 64, seed: 28, money: 25000, type: 'coast' },
      goals: [{ k: 'pop', n: 12000 }, { k: 'joy', n: 75 }] },
    'Sturmküste', 'Storm coast',
    'Alle drei Monate droht eine neue Krise. Halte Reserven bereit und baue trotzdem weiter.',
    'A new crisis looms every three months. Keep reserves and keep building.'
  );

  M.startScenario = function (id) {
    const sc = scenarios[id],
      s = SC.newGame(Object.assign({ name: SC.t('scn.' + id), disasters: id !== 'pioneer' }, sc.map));
    if (sc.setup) {
      sc.setup(s);
      SC.allocDerived(s);
      s.flags.guideDone = true;
      s.flags.prebuilt = true;
    }
    s.civic.scenario = { id, months: 0, result: null };
    s.log = [];
    SC.notify(s, 'scn.' + id + '.desc');
    SC.Sim.recomputeAll(s);
    for (const n of SC.CITY_CLASSES) if (n <= s.stats.pop) s.flags['class_' + n] = true;
    for (const b of SC.BTYPES) if (b?.minPop <= s.stats.pop) s.flags['unlock_' + b.key] = true;
    return s;
  };
  M.medals = () => SC.Storage.getPref('medals', {}) || {};
  function checkScenario(s) {
    const run = s.civic.scenario;
    if (!run || run.result) return;
    const sc = scenarios[run.id];
    run.months++;
    const won = sc.goals.every((g) => M.met(s, g));
    if (!won && run.months < sc.months) return;
    run.result = won ? (run.months <= sc.gold ? 'gold' : run.months <= sc.silver ? 'silver' : 'bronze') : 'lost';
    if (won) {
      const rank = { bronze: 1, silver: 2, gold: 3 },
        all = M.medals();
      if ((rank[all[run.id]] || 0) < rank[run.result]) SC.Storage.setPref('medals', Object.assign({}, all, { [run.id]: run.result }));
      C.story(s, 'pg.won', { name: '@scn.' + run.id, medal: '@pg.' + run.result }, 'good');
      SC.emit('celebrate');
    } else C.story(s, 'pg.lost', { name: '@scn.' + run.id }, 'warn');
    SC.emit('scenario', s);
  }

  // ---------- Stadtaufträge ----------
  const round = (n, step) => Math.ceil(n / step) * step;
  M.questPool = function (s) {
    const st = s.stats,
      pool = [];
    const add = (k, n, left, stars, extra) => pool.push(Object.assign({ k, n, left, stars, from: M.value(s, Object.assign({ k }, extra)) }, extra));
    add('pop', round(st.pop * 1.25 + 120, 50), 24, st.pop > 5000 ? 2 : 1);
    if (st.joy < 82) add('joy', st.joy + 8, 18, 1);
    if (st.pop > 300) {
      if (st.education < 70) add('education', st.education + 20, 18, 1);
      if (st.health < 70) add('health', st.health + 20, 18, 1);
      if (st.leisure < 60) add('leisure', st.leisure + 20, 18, 1);
      add('upgraded', round((st.upgraded || 0) + 20, 5), 12, 1);
    }
    const smog = metrics.smog.get(s),
      crime = metrics.crime.get(s);
    if (smog > 10) add('smog', Math.floor(smog * 0.7), 24, 2, { le: true });
    if (crime > 12) add('crime', Math.floor(crime * 0.7), 18, 1, { le: true });
    if (st.congestion > 18) add('congestion', Math.floor(st.congestion * 0.75), 18, 2, { le: true });
    if (st.pop > 1200) {
      add('riders', round((st.riders || 0) + Math.max(150, st.pop * 0.05), 50), 18, 2);
      if (st.pop > 1500 && st.visitors < st.pop * 0.25) add('visitors', round(st.visitors * 1.4 + 30, 10), 24, 2);
    }
    // Ein noch fehlendes Bauwerk, das die Stadt freigeschaltet hat und sich in absehbarer Zeit leisten kann
    const missing = SC.BTYPES.filter(
      (b) => b && b.radius && !b.power && b.cost >= 300 && b.cost < Math.max(3000, s.money * 1.5) &&
        (!b.minPop || st.pop >= b.minPop) && !b.coastal && !s.buildings.some((x) => x.t === b.id)
    );
    if (missing.length) {
      const b = missing[Math.floor(SC.hash(s.seed + s.civic.elapsed * 17) * missing.length)];
      add('built', 1, 24, b.cost > 5000 ? 2 : 1, { key: b.key });
    }
    return pool.filter((g) => !M.met(s, g));
  };
  function checkQuests(s) {
    const c = s.civic;
    for (const q of c.quests.slice()) {
      q.left--;
      const done = M.met(s, q);
      if (!done && q.left > 0) continue;
      c.quests.splice(c.quests.indexOf(q), 1);
      c.questNext = c.elapsed + 2;
      const p = { goal: M.goalText(q), n: q.stars, money: SC.fmtMoney(q.money) };
      if (done) {
        c.stars += q.stars;
        c.questsDone++;
        s.money += q.money;
        C.story(s, 'pg.questDone', p, 'good');
        SC.emit('quest', s);
      } else C.story(s, 'pg.questFail', p, 'warn');
    }
    if (c.quests.length < 2 && c.elapsed >= c.questNext && s.stats.pop >= 60) {
      const pool = M.questPool(s).filter((g) => !c.quests.some((q) => q.k === g.k) && c.lastQuest !== g.k);
      if (!pool.length) return;
      const q = pool[Math.floor(SC.hash(s.seed + c.elapsed * 53) * pool.length)];
      q.money = Math.round((q.stars * (300 + s.stats.pop * 0.08)) / 50) * 50;
      c.quests.push(q);
      c.questNext = c.elapsed + 4;
      SC.notify(s, 'pg.questNew', { goal: M.goalText(q) }, 'info');
    }
  }
  M.dropQuest = function (s, k) {
    s.civic.quests.splice(k, 1);
    s.civic.questNext = s.civic.elapsed + 3;
  };

  // ---------- Stadtprofil ----------
  const perks = (M.perks = {});
  M.branches = { green: [], trade: [], culture: [] };
  pair('branch.green', '🌿 Grüne Stadt', '🌿 Green city');
  pair('branch.trade', '💼 Wirtschaftsstandort', '💼 Business hub');
  pair('branch.culture', '🎭 Kulturmetropole', '🎭 Capital of culture');
  function perk(id, branch, cost, effects, de, en) {
    perks[id] = { branch, cost, effects, need: M.branches[branch].at(-1) || null };
    M.branches[branch].push(id);
    pair('perk.' + id, de, en);
  }
  perk('lungs', 'green', 2, { trees: 1, joy: 2 }, 'Grüne Lungen', 'Green lungs');
  perk('filters', 'green', 4, { pollution: -0.3 }, 'Saubere Betriebe', 'Clean factories');
  perk('suncity', 'green', 7, { energy: 0.2, solar: 1, joy: 4 }, 'Sonnenstadt', 'Sun city');
  perk('founders', 'trade', 2, { c: 0.1, jobs: 120 }, 'Gründerzentrum', 'Start-up centre');
  perk('logistics', 'trade', 4, { i: 0.12, traffic: -0.12 }, 'Logistikdrehkreuz', 'Logistics hub');
  perk('finance', 'trade', 7, { tax: 0.15 }, 'Finanzplatz', 'Financial centre');
  perk('festival', 'culture', 2, { visitors: 80, joy: 2 }, 'Festivalstadt', 'Festival town');
  perk('learning', 'culture', 4, { education: 0.2, joy: 2 }, 'Bildungsoffensive', 'Learning city');
  perk('world', 'culture', 7, { tour: 0.6, joy: 4 }, 'Weltstadt', 'World city');
  M.starsLeft = (c) => c.stars - c.perks.reduce((a, id) => a + perks[id].cost, 0);
  M.canBuyPerk = (c, id) => !c.perks.includes(id) && (!perks[id].need || c.perks.includes(perks[id].need)) && M.starsLeft(c) >= perks[id].cost;
  M.buyPerk = function (s, id) {
    if (!perks[id] || !M.canBuyPerk(s.civic, id)) return false;
    s.civic.perks.push(id);
    C.story(s, 'pg.perk', { name: '@perk.' + id }, 'good');
    SC.Sim.recomputeAll(s);
    return true;
  };

  // ---------- Großprojekte ----------
  const projects = (M.projects = {});
  function project(id, icon, rate, months, minPop, effects, de, en) {
    projects[id] = { icon, rate, months, minPop, effects };
    pair('proj.' + id, de, en);
  }
  project('oldtown', '🏘️', 1500, 24, 3000, { joy: 5, visitors: 120 }, 'Altstadt sanieren', 'Restore the old town');
  project('storage', '🔋', 2200, 24, 5000, { energy: 0.4, pollution: -0.15 }, 'Großspeicher und Fernwärme', 'Grid storage and district heating');
  project('subway', '🚇', 3500, 30, 8000, { traffic: -0.35, joy: 4 }, 'U-Bahn', 'Underground railway');
  project('expo', '🎇', 4500, 36, 12000, { visitors: 450, jobs: 600, c: 0.15 }, 'Weltausstellung', 'World’s fair');
  project('space', '🚀', 8000, 48, 20000, { jobs: 900, tax: 0.15, joy: 6 }, 'Raumfahrtzentrum', 'Space centre');
  // Eine Rate wird nur fällig, wenn die Kasse sie hergibt. Sonst ruht die Baustelle in diesem Monat.
  M.projectCost = function (s) {
    let sum = 0;
    for (const p of s.civic.projects) if (p.left > 0 && s.money >= sum + projects[p.id].rate) sum += projects[p.id].rate;
    return sum;
  };
  M.startProject = function (s, id) {
    const c = s.civic;
    if (!projects[id] || s.stats.pop < projects[id].minPop || c.projects.some((p) => p.id === id || p.left > 0)) return false;
    c.projects.push({ id, left: projects[id].months });
    C.story(s, 'pg.projStart', { name: '@proj.' + id });
    return true;
  };
  M.payProjects = function (s, paid) {
    if (!paid) return;
    for (const p of s.civic.projects)
      if (p.left > 0 && --p.left === 0) {
        C.story(s, 'pg.projDone', { name: '@proj.' + p.id }, 'good');
        SC.emit('celebrate');
      }
  };
  // Die Ausgangslage eines Szenarios wirkt, bis es entschieden ist.
  M.effects = (c) => (c.scenario && !c.scenario.result && scenarios[c.scenario.id].fx ? [scenarios[c.scenario.id].fx] : []).concat(c.perks.map((id) => perks[id].effects), c.projects.filter((p) => p.left === 0).map((p) => projects[p.id].effects));

  // ---------- Erfolge ----------
  const awards = (M.awards = {});
  function award(id, icon, test, de, en) {
    awards[id] = { icon, test };
    pair('aw.' + id, de, en);
  }
  const big = (s) => s.stats.pop >= 5000;
  award('k1', '🏘️', (s) => s.stats.pop >= 1000, '1.000 Einwohner', '1,000 residents');
  award('k10', '🏙️', (s) => s.stats.pop >= 10000, '10.000 Einwohner', '10,000 residents');
  award('k40', '🌆', (s) => s.stats.pop >= 40000, '40.000 Einwohner', '40,000 residents');
  award('happy', '😊', (s) => s.stats.pop >= 2000 && s.stats.joy >= 90, '90 % Zufriedenheit ab 2.000 Einwohnern', '90% happiness with 2,000 residents');
  award('rich', '💰', (s) => s.money >= 250000, '250.000 € in der Kasse', '€250,000 in the bank');
  award('air', '🍃', (s) => big(s) && metrics.smog.get(s) <= 3, 'Saubere Luft ab 5.000 Einwohnern', 'Clean air with 5,000 residents');
  award('green', '🌞', (s) => big(s) && !metrics.coal.get(s) && !s.stats.unpowered, '5.000 Einwohner ganz ohne Kohle', '5,000 residents without coal');
  award('school', '🎓', (s) => big(s) && s.stats.education >= 80, '80 % Bildung ab 5.000 Einwohnern', '80% education with 5,000 residents');
  award('bus', '🚌', (s) => s.stats.riders >= 1000, '1.000 Fahrgäste', '1,000 bus riders');
  award('net', '🗺️', (s) => SC.Transit.of(s).lines.filter((l) => l.ok).length >= 4, 'Vier Buslinien in Betrieb', 'Four bus lines running');
  award('guests', '🧳', (s) => s.stats.visitors >= 600, '600 Gäste im Monat', '600 visitors a month');
  award('icons', '🏰', (s) => count(s, (b) => b.landmark) >= 4, 'Vier Wahrzeichen in einer Stadt', 'Four landmarks in one city');
  award('quests', '📋', (s) => s.civic.questsDone >= 10, '10 Stadtaufträge in einer Stadt', '10 city tasks in one city');
  award('crisis', '🛟', (s) => s.civic.crisesSolved >= 5, 'Fünf Krisen aktiv bewältigt', 'Handled five crises');
  award('profile', '⭐', (s) => Object.values(M.branches).some((b) => b.every((id) => s.civic.perks.includes(id))), 'Ein Stadtprofil vollendet', 'Completed a city profile');
  award('project', '🚇', (s) => s.civic.projects.some((p) => p.left === 0), 'Ein Großprojekt vollendet', 'Finished a major project');
  award('gold', '🥇', () => Object.values(M.medals()).includes('gold'), 'Goldmedaille in einem Szenario', 'Gold medal in a scenario');
  award('all', '🏆', () => Object.keys(scenarios).every((id) => M.medals()[id]), 'Alle Szenarien geschafft', 'All scenarios completed');
  // Was eine vorgebaute Szenariostadt schon mitbringt, zählt nicht als eigene Leistung.
  const GROWN = ['k1', 'k10', 'k40', 'happy', 'air', 'green', 'school'];
  M.earned = () => SC.Storage.getPref('awards', {}) || {};
  function checkAwards(s) {
    if (s.flags.demo) return;
    const have = M.earned(),
      now = Object.keys(awards).filter((id) => !have[id] && !(s.flags.prebuilt && GROWN.includes(id)) && awards[id].test(s));
    if (!now.length) return;
    for (const id of now) have[id] = s.name;
    SC.Storage.setPref('awards', have);
    if (!SC.Storage.available()) {
      // Ohne Browserspeicher je Stadt nur einmal melden
      if (now.every((id) => s.flags['aw_' + id])) return;
      for (const id of now) s.flags['aw_' + id] = true;
    }
    for (const id of now) SC.notify(s, 'pg.award', { name: '@aw.' + id }, 'good');
  }

  M.month = function (s) {
    checkScenario(s);
    checkQuests(s);
    checkAwards(s);
  };

  M.restore = function (c) {
    const int = (n) => Number.isInteger(n) && n >= 0;
    const sc = c.scenario;
    c.scenario = sc && Object.hasOwn(scenarios, sc.id) && int(sc.months) ?
      { id: sc.id, months: sc.months, result: ['gold', 'silver', 'bronze', 'lost'].includes(sc.result) ? sc.result : null } : null;
    c.quests = c.quests
      .filter((q) => q && Object.hasOwn(metrics, q.k) && Number.isFinite(q.n) && int(q.left) && int(q.stars) && int(q.money) && (q.k !== 'built' || Object.hasOwn(SC.BKEY, q.key)))
      .slice(0, 2);
    for (const k of ['stars', 'questNext', 'questsDone', 'crisesSolved']) if (!int(c[k])) c[k] = 0;
    c.perks = [...new Set(c.perks.filter((id) => Object.hasOwn(perks, id)))];
    c.projects = c.projects.filter((p) => p && Object.hasOwn(projects, p.id) && int(p.left));
  };
})(window.SC);

/* Weitere Anträge für den Stadtrat. when: Voraussetzung, chain: Folge eines früheren Beschlusses. */
(function (SC) {
  const P = SC.Civic.proposal,
    has = (s, key) => s.buildings.some((b) => b.t === SC.BKEY[key].id);
  P('casino', 'Ein Investor will am Stadtrand ein Casino eröffnen.', 'An investor wants to open a casino on the outskirts.', [
    ['Casino genehmigen', 'Approve the casino', -1500, 24, { visitors: 120, tax: 0.05, crime: 6 }, { id: 'casino2', after: 12 }],
    ['Nur Kleinkunst erlauben', 'Allow a small theatre only', 300, 18, { visitors: 40, joy: 3 }],
    ['Ablehnen', 'Reject', 0, 6, { joy: 1 }]
  ], { when: (s) => s.stats.pop > 1500 });
  P('casino2', 'Rund um das Casino häufen sich Beschwerden und Spielschulden.', 'Complaints and gambling debts pile up around the casino.', [
    ['Beratung und Streifen bezahlen', 'Fund counselling and patrols', 700, 12, { crime: -8, joy: 3 }],
    ['Casino abfinden und schließen', 'Buy out and close the casino', 1600, 12, { crime: -12, joy: 5, visitors: -60 }],
    ['Nichts unternehmen', 'Do nothing', 0, 18, { crime: 6, joy: -5 }]
  ], { chain: true });
  P('data', 'Ein Rechenzentrum braucht Platz, Kühlung und sehr viel Strom.', 'A data centre needs land, cooling and a lot of power.', [
    ['Mit Abwärme fürs Wohnviertel', 'Require waste-heat reuse', 900, 36, { energy: -0.08, tax: 0.08, joy: 2 }],
    ['Ohne Auflagen genehmigen', 'Approve without conditions', 0, 36, { energy: -0.2, tax: 0.12 }],
    ['Absagen', 'Decline', 0, 0, {}]
  ], { when: (s) => s.stats.pop > 2500 });
  P('startup', 'Drei Studierende bitten um Startkapital für ihre Firma.', 'Three students ask for seed money for their company.', [
    ['Großzügig fördern', 'Fund generously', 800, 12, { jobs: 40, joy: 1 }, { id: 'startup2', after: 14 }],
    ['Leerstehendes Büro überlassen', 'Lend an empty office', 100, 12, { jobs: 15 }, { id: 'startup3', after: 16 }],
    ['Kein Geld für Experimente', 'No money for experiments', 0, 0, {}]
  ], { when: (s) => s.stats.pop > 600 });
  P('startup2', 'Die geförderte Firma ist ein Erfolg und will expandieren.', 'The company you funded is a success and wants to expand.', [
    ['Firmencampus erschließen', 'Develop a campus', 1200, 48, { jobs: 420, c: 0.12, traffic: 0.06 }],
    ['Anteile verkaufen', 'Sell the city’s shares', -4200, 0, {}],
    ['Gewinne in Schulen stecken', 'Put profits into schools', 0, 36, { education: 0.18, joy: 3 }]
  ], { chain: true });
  P('startup3', 'Die junge Firma im Rathausbüro steht vor dem Aus.', 'The young company in the city office is about to fold.', [
    ['Noch einmal helfen', 'Help once more', 450, 24, { jobs: 160, c: 0.05 }],
    ['Team in der Verwaltung einstellen', 'Hire the team for the city', 0, 24, { expense: 25, joy: 2, tax: 0.03 }],
    ['Verabschieden', 'Say goodbye', 0, 3, { joy: -2 }]
  ], { chain: true });
  P('boars', 'Wildschweine graben nachts die Vorgärten um.', 'Wild boars are digging up front gardens at night.', [
    ['Zäune und Futterstellen im Wald', 'Fences and forest feeding sites', 260, 12, { joy: 3 }],
    ['Als Maskottchen vermarkten', 'Market them as mascots', 60, 12, { visitors: 45, joy: -2 }, { id: 'boars2', after: 8 }],
    ['Abwarten', 'Wait and see', 0, 8, { joy: -4 }]
  ], { when: (s) => s.terrain.some((v) => v === 2) });
  P('boars2', 'Das Wildschwein-Maskottchen ist ein Star. Ein Verlag fragt nach den Rechten.', 'The boar mascot is a star. A publisher asks for the rights.', [
    ['Rechte verkaufen', 'Sell the rights', -1800, 0, {}],
    ['Eigenes Festival gründen', 'Start our own festival', 500, 24, { visitors: 110, joy: 5 }],
    ['Kostenlos für Schulen freigeben', 'Free for schools', 0, 18, { education: 0.06, joy: 4 }]
  ], { chain: true });
  P('statue', 'Ein Bildhauer möchte dir ein goldenes Denkmal setzen.', 'A sculptor wants to erect a golden monument to you.', [
    ['Natürlich in Gold', 'Gold, naturally', 1400, 24, { visitors: 50, joy: -5 }],
    ['Lieber ein Brunnen für alle', 'A fountain for everyone instead', 500, 24, { joy: 5 }],
    ['Bescheiden ablehnen', 'Modestly decline', 0, 12, { joy: 2 }]
  ], { when: (s) => s.stats.pop > 1000 });
  P('film', 'Ein Filmteam will die Hauptstraße für eine Verfolgungsjagd sperren.', 'A film crew wants to close the main street for a car chase.', [
    ['Drehen lassen', 'Let them film', -900, 3, { traffic: 0.3, joy: -2 }, { id: 'film2', after: 11 }],
    ['Nur nachts und am Stadtrand', 'Only at night, on the outskirts', -300, 2, { traffic: 0.08 }],
    ['Keine Drehgenehmigung', 'No permit', 0, 0, {}]
  ], { when: (s) => s.stats.pop > 1500 });
  P('film2', 'Der Film läuft im Kino. Fans suchen in deiner Stadt nach den Drehorten.', 'The film is out. Fans come looking for the locations.', [
    ['Filmtour anlegen', 'Create a film trail', 450, 24, { visitors: 170, tour: 0.1 }],
    ['Requisiten versteigern', 'Auction off the props', -1300, 3, { visitors: 50 }],
    ['Ruhe bewahren', 'Keep it quiet', 0, 6, { joy: 2 }]
  ], { chain: true });
  P('rent', 'Die Mieten steigen. Ein Bündnis fordert eine Obergrenze.', 'Rents are rising. An alliance demands a cap.', [
    ['Mietobergrenze einführen', 'Introduce a rent cap', 0, 24, { joy: 7, density: -0.06 }],
    ['Städtische Wohnungen bauen', 'Build council housing', 1500, 36, { density: 0.14, joy: 4 }],
    ['Dem Markt überlassen', 'Leave it to the market', 0, 18, { joy: -5, tax: 0.05 }]
  ], { when: (s) => s.demand.r > 0.35 && s.stats.pop > 1000 });
  P('smoke', 'Ärzte schlagen Alarm wegen der Luft in den Wohnvierteln.', 'Doctors raise the alarm over air quality in the neighbourhoods.', [
    ['Filterpflicht für Betriebe', 'Mandatory filters for industry', 0, 24, { pollution: -0.35, i: -0.1 }],
    ['Filter bezuschussen', 'Subsidise filters', 1300, 30, { pollution: -0.4, joy: 3 }],
    ['Studie in Auftrag geben', 'Commission a study', 80, 6, { joy: -4 }]
  ], { when: (s) => s.stats.avgPol > 22 });
  P('nightbus', 'Fahrgäste wünschen sich Busse bis spät in die Nacht.', 'Riders want buses to run late into the night.', [
    ['Nachtlinien einführen', 'Introduce night services', 350, 18, { traffic: -0.1, joy: 4, expense: 45 }],
    ['Ruftaxis testen', 'Trial on-demand taxis', 120, 12, { joy: 2, expense: 15 }],
    ['Fahrplan beibehalten', 'Keep the timetable', 0, 6, { joy: -2 }]
  ], { when: (s) => s.stats.riders > 150 });
  P('jam', 'Handwerker und Lieferdienste stehen täglich im Stau.', 'Tradespeople and couriers are stuck in traffic every day.', [
    ['Innenstadtmaut erheben', 'Introduce a congestion charge', 0, 24, { traffic: -0.25, income: 120, joy: -6 }],
    ['Ampeln vernetzen', 'Install smart traffic lights', 1400, 36, { traffic: -0.18 }],
    ['Mehr Parkplätze bauen', 'Build more car parks', 500, 24, { traffic: 0.12, c: 0.05 }]
  ], { when: (s) => s.stats.congestion > 20 });
  P('night', 'Clubs im Zentrum wollen länger öffnen. Die Nachbarn wollen schlafen.', 'Clubs want longer hours. The neighbours want sleep.', [
    ['Lange Nächte erlauben', 'Allow long nights', 0, 18, { visitors: 90, c: 0.05, crime: 4, joy: -2 }],
    ['Schallschutz fördern', 'Fund soundproofing', 650, 24, { visitors: 60, joy: 3 }],
    ['Sperrstunde um elf', 'Curfew at eleven', 0, 18, { joy: 1, c: -0.05 }]
  ], { when: (s) => s.stats.pop > 2500 });
  P('dino', 'Bagger stoßen im Schulhof auf einen Saurierknochen.', 'Diggers hit a dinosaur bone in the schoolyard.', [
    ['Grabung und Ausstellung', 'Dig and exhibition', 950, 30, { visitors: 130, education: 0.06, joy: 2 }],
    ['An ein Museum verkaufen', 'Sell to a museum', -2200, 0, {}],
    ['Zuschütten und weiterbauen', 'Fill it in, keep building', 0, 6, { joy: -5 }]
  ], { when: (s) => has(s, 'school') });
})(window.SC);
