'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function context() {
  const env = {
    window: { addEventListener() {} },
    document: { documentElement: {} },
    localStorage: {
      getItem() {
        return null;
      }
    },
    atob,
    btoa,
    console
  };
  vm.createContext(env);
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  for (const [, file] of html.matchAll(/<script src="(js\/[^"]+)"/g)) {
    if (file === 'js/ui.js') continue;
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), env, { filename: file });
  }
  vm.runInContext('Math.random=window.SC.mulberry32(2026)', env);
  return env;
}
const env = context();
const { SC } = env.window;
const { Sim, Act, Civic: C, TOOL, Undo } = SC;
const copy = (s) => SC.deserialize(JSON.parse(JSON.stringify(SC.serialize(s))));
const fresh = () => SC.createState({ W: 64, H: 64, money: 1e6, seed: 11 });
test('Building IDs, localized tools, construction and removal', () => {
  assert.equal(SC.BKEY.tvtower.id, 12);
  assert.equal(SC.BTYPES.length, 45);
  assert.deepEqual(Object.keys(SC.LANGS.de).sort(), Object.keys(SC.LANGS.en).sort());
  for (const locale of ['de', 'en']) {
    SC.setLang(locale);
    for (const t of SC.TOOLS) for (const k of ['name', 'desc', 'groupName']) assert.doesNotMatch(t[k], /^(b|tool|grp)\./);
  }
  const s = fresh();
  s.terrain[3 * 64 + 2] = 1;
  for (const b of SC.BTYPES.slice(1)) {
    const tool = TOOL['b_' + b.key];
    if (b.minPop) assert.equal(Act.check(s, tool, 3, 3), -2);
    s.flags['unlock_' + b.key] = true;
    if (b.coastal) assert.equal(Act.check(s, tool, 9, 9), -5);
    assert.equal(Act.apply(s, tool, 3, 3), b.cost);
    if (b.unique) assert.equal(Act.check(s, tool, 10, 10), -4);
    Sim.recomputeAll(s);
    assert.equal(SC.buildingAt(s, 3 * 64 + 3).t, b.id);
    assert.equal(Act.apply(s, TOOL.bulldoze, 3, 3), 40);
    assert.equal(s.buildings.length, 0);
  }
});
test('v1 migration, legacy names and save round trip', () => {
  const s = fresh();
  Act.apply(s, TOOL.b_wind, 5, 5);
  const old = SC.serialize(s);
  old.v = 1;
  old.tax = 9;
  old.app = 'SunCity';
  delete old.civic;
  delete old.maps.street;
  const migrated = SC.deserialize(old);
  assert.deepEqual([...migrated.civic.rates], [9, 9, 9]);
  assert(!migrated.street.some(Boolean));
  assert.equal(migrated.buildings[0].t, 3);
  assert.throws(() => SC.deserialize({ ...old, v: 100 }));
  const demo = SC.sampleCity();
  demo.civic.laws.push('tickets', 'air');
  demo.civic.debt = 5000;
  demo.civic.rates[1] = 12;
  demo.civic.funding.school = 140;
  Sim.recomputeAll(demo);
  const restored = copy(demo);
  Sim.recomputeAll(restored);
  for (const [k, v] of Object.entries(SC.serialize(demo)))
    assert.equal(JSON.stringify(v), JSON.stringify(SC.serialize(restored)[k]), k);
  assert.equal(Sim.estimateBudget(restored).interest, 25);
  assert.equal(Sim.estimateBudget(restored).policy, 80);
  assert.equal(restored.stats.pop, demo.stats.pop);
});
test('Street upgrades, undo, growth barriers and service funding', () => {
  const s = fresh();
  Act.apply(s, TOOL.road, 10, 10);
  Act.apply(s, TOOL.b_wind, 11, 10);
  Act.apply(s, TOOL.zoneR, 10, 11);
  s.lvl[714] = 2;
  Sim.recomputeAll(s);
  const items = Sim.growthInfo(s, 714).items.map((it) => it.k);
  assert(items.includes('gr.lv') && items.includes('gr.pop'));
  const traffic = s.traffic[650],
    cost = s.money;
  const snap = Undo.begin(s);
  Act.apply(s, TOOL.express, 10, 10);
  Undo.commit(s, snap);
  Sim.afterEdit(s);
  assert(s.traffic[650] < traffic);
  assert.equal(Undo.undo(s), 38);
  assert.equal(s.money, cost);
  assert.equal(s.street[650], 0);
  Act.apply(s, TOOL.b_school, 11, 11);
  Sim.afterEdit(s);
  const education = s.stats.education;
  s.civic.funding.school = 50;
  Sim.recomputeAll(s);
  assert(s.stats.education > 0 && s.stats.education < education);
  Act.apply(s, TOOL.bulldoze, 11, 10);
  Sim.recomputeAll(s);
  assert.equal(s.stats.education, 0);
});
test('Decisions, fees, emergency priority, expiry and opt-out', () => {
  for (const [id, opts] of Object.entries(C.cases)) {
    for (const [index, opt] of opts.entries()) {
      const s = SC.sampleCity();
      s.civic.pending = { id };
      if (opt.cost > 0) {
        s.money = 0;
        assert.equal(C.choose(s, index), false);
      }
      s.money = 10000;
      const price = C.price(s, opt.cost);
      assert(C.choose(s, index));
      assert.equal(s.money, 10000 - price);
      assert(!C.choose(s, index));
      assert.equal(s.civic.actions.length, Number(opt.months > 0));
    }
  }
  for (const [id, event] of Object.entries(C.events)) {
    const s = SC.sampleCity();
    s.civic.active = [];
    C.update(s);
    assert(C.start(s, id), id);
    assert(!C.start(s, id));
    if (event.crisis) {
      const loaded = copy(s);
      Sim.recomputeAll(loaded);
      assert.equal(loaded.civic.pending.crisis, id);
      assert(C.choose(loaded, 0));
      assert.equal(loaded.civic.pending.id, 'wood');
      assert(!loaded.effects.has(id));
      s.disasters = false;
      C.cancelCrises(s);
      assert(!C.start(s, id));
      assert.equal(s.civic.pending.id, 'wood');
    }
  }
  const s = SC.sampleCity();
  C.choose(s, 0);
  s.disasters = false;
  for (let i = 0; i < 24; i++) Sim.monthly(s);
  assert.equal(s.civic.actions.length, 0);
});
test('Long runs, independent city data, all seasons, limited archive', () => {
  const s = SC.sampleCity(),
    seen = new Set();
  for (let i = 0; i < 360 * 8; i++) {
    Sim.tick(s);
    if (s.civic.pending) C.choose(s, 1);
    assert(Number.isFinite(s.money));
    assert(s.stats.joy >= 0 && s.stats.joy <= 100);
  }
  assert.equal(s.civic.frames.length, 9);
  for (let seed = 0; seed < 25; seed++) {
    const city = fresh();
    city.seed = seed;
    city.stats.pop = 400;
    city.kind[0] = 4;
    city.zone[0] = 1;
    city.lvl[0] = 1;
    city.kind[1] = 1;
    city.terrain[2] = 1;
    for (let i = 1; i < 500; i++) {
      city.month = i % 12;
      C.month(city);
      for (const a of city.civic.active) seen.add(a.id);
    }
    assert.equal(city.civic.frames.length, 36);
  }
  for (const id of ['heat', 'snow', 'dry', 'jubilee', 'market', 'summer', 'blackout']) assert(seen.has(id), id);
});
test('Canvas drawing smoke test for every building, every rotation, every zone and festivals', () => {
  const noop = () => {},
    gradient = () => ({ addColorStop: noop });
  const ctx = new Proxy(
    { globalAlpha: 1, createLinearGradient: gradient, createRadialGradient: gradient },
    {
      get(target, key) {
        return (
          target[key] ??
          ((...args) => {
            for (const n of args) if (typeof n === 'number' && !Number.isFinite(n)) throw Error(key + ' ' + n);
          })
        );
      }
    }
  );
  const canvas = () => ({ clientWidth: 1700, clientHeight: 1000, getContext: () => ctx });
  env.document.createElement = canvas;
  const s = fresh();
  s.month = 6;
  for (const [j, b] of SC.BTYPES.slice(1).entries()) Act.placeBuilding(s, b, 16 + (j % 8) * 4, 16 + Math.floor(j / 8) * 4);
  for (let x = 14; x < 46; x++)
    for (let y = 40; y < 49; y++) {
      const i = y * 64 + x;
      s.kind[i] = 4;
      s.zone[i] = 1 + Math.floor((y - 40) / 3);
      s.lvl[i] = 1 + ((y - 40) % 3);
      s.vari[i] = x;
    }
  for (let i = 0; i < 64; i++) {
    s.kind[39 * 64 + i] = 1;
    s.street[39 * 64 + i] = i % 4;
  }
  Sim.recomputeAll(s);
  for (const id of Object.keys(C.events)) C.start(s, id);
  const ui = { speed: 1, night: 0, sun: 0.3, clock: 205, weatherOn: true, fireworks: 4500, rain: 0.91 };
  SC.Audio.enabled = false;
  for (const r of [SC.Render, SC.RenderIso]) {
    r.init(canvas());
    r.setState(s);
    r.view.ts = 20;
    r.centerOn(31, 32);
    for (let n = 0; n < 4; n++) {
      ui.night = n / 3;
      s.month = n * 3;
      ui.sun = n / 4;
      r.draw(s, 1100 + n * 1200, ui);
      r.rotate(1);
    }
  }
});

test('Barriers protect coastlines at the monthly settlement and can be undone first', () => {
  const s = fresh();
  s.terrain[64] = 1;
  s.terrain[128] = 1;
  Act.apply(s, TOOL.road, 1, 1);
  Sim.recomputeAll(s);
  assert(C.start(s, 'flood'));
  const snap = Undo.begin(s);
  Act.apply(s, TOOL.b_levee, 1, 2);
  Undo.commit(s, snap);
  Sim.afterEdit(s);
  assert(s.cov.levee[65] > 0);
  assert(s.effects.has('flood'));
  Undo.undo(s);
  Sim.afterEdit(s);
  assert.equal(s.cov.levee[65], 0);
  Act.apply(s, TOOL.b_levee, 1, 2);
  Sim.monthly(s);
  assert(!s.effects.has('flood'));
  assert.equal(s.civic.pending, null);
  assert(!C.start(s, 'flood'));
});
test('Taxes, service charges, generation, spending and visitor limits', () => {
  const s = SC.sampleCity();
  const base = Sim.estimateBudget(s);
  const oldDemand = s.power.demand;
  s.civic.rates[2] = 15;
  s.civic.laws = ['roofs', 'tour'];
  Sim.recomputeAll(s);
  const budget = Sim.estimateBudget(s);
  assert(budget.income > base.income);
  assert(budget.tourism > base.tourism);
  assert(s.power.demand < oldDemand);
  assert(s.stats.guests <= 120);
  s.civic.difficulty = 1;
  assert(Sim.estimateBudget(s).services > budget.services);
  const balance = s.money;
  Sim.monthly(s);
  assert.equal(s.money, balance + s.budget.net);
  assert(!s.civic.story.some((e) => e.k === 'msg.class'));
});

test('Draft isolation, group undo and photo export with a simulated canvas', () => {
  const {
    document,
    window: { SC: game }
  } = context();
  const original = game.createState({ W: 64, H: 64, money: 20000 });
  const G = {
    s: original,
    speed: 2,
    overlay: 'traffic',
    setTool() {},
    toast() {},
    setSpeed(v) {
      this.speed = v;
    },
    setOverlay(v) {
      this.overlay = v;
    }
  };
  const plan = { dataset: { a: 'plan' } },
    photo = { dataset: { a: 'photo' } },
    snap = { dataset: { do: 'snap' } };
  const link = {
    click() {
      this.clicked = true;
    }
  };
  const cv = {
    width: 1200,
    height: 800,
    toDataURL: (type) => 'data:' + type + ';base64,AAAA',
    getContext: () => ({ drawImage() {} })
  };
  const controls = {
    view: cv,
    cityActions: { querySelectorAll: () => [plan, photo] },
    modeBar: { classList: { add() {}, remove() {} }, querySelector: () => ({}), querySelectorAll: () => [snap] },
    infoPanel: { classList: { add() {} } },
    toasts: { replaceChildren() {} },
    btnCouncil: {},
    cityNews: {}
  };
  document.getElementById = (id) => controls[id];
  document.createElement = (tag) => (tag === 'a' ? link : { ...cv });
  document.body = { dataset: {} };
  const panels = game.panels({
    G,
    refresh: () => game.Sim.recomputeAll(G.s),
    renderer: () => ({ is3D: true, setState() {} })
  });
  for (const commit of [false, true]) {
    plan.onclick();
    assert.equal(G.speed, 0);
    assert.equal(panels.original(), original);
    assert.notEqual(G.s, original);
    assert.equal(game.Act.apply(G.s, game.TOOL.road, 0, 0), 10);
    assert.equal(game.Act.apply(G.s, game.TOOL.cycle, 0, 0), 15);
    assert.equal(original.money, 20000);
    panels.leave(commit);
    assert.equal(G.speed, 2);
    assert.equal(G.overlay, 'traffic');
    assert.equal(G.s, original);
    assert.equal(G.s.money, commit ? 19975 : 20000);
    assert.equal(G.s.street[0], commit ? 3 : 0);
    assert.equal(game.Undo.available(G.s), commit);
  }
  assert.equal(game.Undo.undo(G.s), 25);
  assert.equal(original.money, 20000);
  assert.equal(original.kind[0], 0);
  assert.equal(original.street[0], 0);
  photo.onclick();
  for (let m = 0; m < 8; m++) {
    original.month = m;
    snap.onclick();
  }
  panels.leave(false);
  assert.equal(link.clicked, true);
  assert.match(link.href, /^data:image\/png;/);
  assert.equal(link.download, 'Heliotown-2025-8.png');
  const album = copy(G.s).civic.photos;
  assert.equal(album.length, 6);
  assert.equal(album[0].m, 2);
  assert.equal(G.speed, 2);
});
const plain = (v) => JSON.parse(JSON.stringify(v));
function commuterTown() {
  const s = fresh();
  s.terrain.fill(0);
  for (let x = 5; x <= 45; x++) Act.apply(s, TOOL.road, x, 20);
  for (let k = 0; k < 10; k++)
    for (const [tool, x] of [['zoneR', 5 + k], ['zoneI', 36 + k]])
      for (const y of [18, 19, 21, 22]) {
        Act.apply(s, TOOL[tool], x, y);
        s.lvl[y * s.W + x] = 3;
      }
  Act.apply(s, TOOL.b_coal, 24, 21);
  Sim.recomputeAll(s);
  return s;
}
test('Bus lines carry commuters, relieve traffic, break with the road and survive saving', () => {
  const s = commuterTown(),
    B = SC.Transit,
    before = s.stats.congestion,
    stops = [20 * s.W + 9, 20 * s.W + 40];
  assert.equal(B.add(s, [stops[0]]), false);
  const money = s.money;
  assert(B.add(s, stops));
  assert.equal(s.money, money - B.price(stops));
  B.setBuses(s, 0, 8);
  Sim.recomputeAll(s);
  assert(s.stats.riders > 0);
  assert(s.stats.riders <= 8 * B.SEATS);
  assert(s.stats.congestion <= before);
  assert.equal(copy(s).civic.lines.length, 1);
  const net = Sim.estimateBudget(s).transit;
  s.civic.laws.push('tickets');
  Sim.recomputeAll(s);
  assert(Sim.estimateBudget(s).transit < net);
  Act.apply(s, TOOL.bulldoze, 20, 20);
  Sim.recomputeAll(s);
  assert.equal(B.of(s).lines[0].ok, false);
  assert.equal(s.stats.riders, 0);
});
test('City tasks, profile and major projects', () => {
  const s = commuterTown(),
    c = s.civic,
    M = SC.Missions;
  c.elapsed = 5;
  M.month(s);
  assert.equal(c.quests.length, 1);
  assert(!M.met(s, c.quests[0]));
  c.quests = [{ k: 'pop', n: 1, left: 3, stars: 2, money: 500, from: 0 }];
  const money = s.money;
  M.month(s);
  assert.deepEqual([c.stars, c.questsDone, s.money], [2, 1, money + 500]);
  assert.equal(M.buyPerk(s, 'filters'), false);
  assert(M.buyPerk(s, 'lungs'));
  assert.equal(M.starsLeft(c), 0);
  assert.equal(M.buyPerk(s, 'lungs'), false);
  c.quests = [{ k: 'pop', n: 1e7, left: 1, stars: 2, money: 500, from: 0 }];
  M.month(s);
  assert(!c.quests.some((q) => q.n === 1e7));
  assert.equal(c.stars, 2);
  s.stats.pop = 3000;
  assert(M.startProject(s, 'oldtown'));
  assert.equal(M.startProject(s, 'storage'), false);
  s.money = 100;
  assert.equal(M.projectCost(s), 0);
  s.money = 1e6;
  for (let k = 0; k < 24; k++) M.payProjects(s, M.projectCost(s));
  assert.equal(c.projects[0].left, 0);
  assert.equal(M.projectCost(s), 0);
  assert(M.effects(c).some((e) => e.visitors === 120));
  const loaded = copy(s);
  assert.deepEqual(plain(loaded.civic.perks), ['lungs']);
  assert.deepEqual(plain(loaded.civic.projects), [{ id: 'oldtown', left: 0 }]);
});
test('Scenarios start unsolved, end with a medal or time out', () => {
  const M = SC.Missions;
  for (const id of Object.keys(M.scenarios)) {
    const sc = M.scenarios[id],
      s = M.startScenario(id);
    assert(!sc.goals.every((g) => M.met(s, g)), id);
    assert(sc.gold < sc.silver && sc.silver < sc.months, id);
    assert.equal(copy(s).civic.scenario.id, id);
    s.civic.scenario.months = sc.months - 1;
    M.month(s);
    assert.equal(s.civic.scenario.result, 'lost', id);
  }
  const s = M.startScenario('pioneer');
  s.stats.pop = 6000;
  s.stats.joy = 80;
  M.month(s);
  assert.equal(s.civic.scenario.result, 'gold');
  assert.equal(s.civic.scenario.months, 1);
});
test('Damaged goal data in a save is discarded', () => {
  const data = plain(SC.serialize(fresh()));
  Object.assign(data.civic, {
    scenario: { id: 'constructor', months: 1 },
    quests: [null, { k: 'toString', n: 1 }, { k: 'built', key: 'nope', n: 1, left: 1, stars: 1, money: 1 }],
    perks: ['lungs', 'lungs', '__proto__'],
    projects: [{ id: 'subway', left: -4 }, 7],
    stars: -3,
    lines: [null, { stops: 'x' }, { stops: [1, 99999999], buses: 2, color: 0 }]
  });
  const c = SC.deserialize(data).civic;
  assert.equal(c.scenario, null);
  assert.deepEqual([c.quests.length, c.perks.length, c.projects.length, c.stars, c.lines.length], [0, 1, 0, 0, 0]);
});
test('Every landscape type is buildable and distinct', () => {
  const share = {};
  for (const type of Object.keys(SC.MAP_TYPES)) {
    const s = SC.newGame({ size: 64, seed: 5, type });
    share[type] = s.terrain.filter((v) => v === 1).length / s.N;
    assert(share[type] < 0.7, type);
  }
  assert(share.islands > share.river && share.plain < share.river);
});
test('Council proposals need their conditions and chains only follow decisions', () => {
  const cases = Object.entries(C.cases),
    next = cases.flatMap(([, options]) => options.map((o) => o.next?.id).filter(Boolean));
  assert(cases.length >= 20);
  for (const id of next) assert(C.rules[id].chain, id);
  for (const [id, rule] of Object.entries(C.rules)) if (rule.chain) assert(next.includes(id), id);
  const s = commuterTown(),
    c = s.civic;
  s.money = 1e6;
  c.pending = { id: 'startup', left: 3 };
  assert(C.choose(s, 0));
  assert.equal(c.queue[0].id, 'startup2');
  assert.equal(copy(s).civic.queue.length, 1);
});
