'use strict';
/* Heliotown – Simulation: Strom, Wachstum, Umwelt, Haushalt, Ereignisse */
(function (SC) {
  const K = SC.KIND, T = SC.TER;
  const Sim = SC.Sim = {}, C = SC.Civic;
  const STRIDE = 7919; // Primzahl -> Felder in "zufälliger" Reihenfolge prüfen

  Sim.recomputeAll = function (s) {
    Sim.computePower(s);
    Sim.computeMaps(s);
    Sim.countStats(s);
    Sim.computeDemand(s);
    s.changed = false;
  };

  // Reichweiten und Umweltdaten auch in der Baupause sofort aktualisieren.
  Sim.afterEdit=Sim.recomputeAll;

  // ---------- Strom ----------
  Sim.computePower = function (s) {
    const { W, H, N, kind } = s;
    C.update(s);
    const pw = s.powered;
    pw.fill(0);
    const visited = new Uint8Array(N);
    const queue = new Int32Array(N);
    const byOrigin = new Map();
    for (const b of s.buildings) byOrigin.set(b.y * W + b.x, b);
    let totalCap = 0, totalUsed = 0, consumers = 0, head = 0, tail = 0;

    for (let i = 0; i < N; i++) {
      const k = kind[i];
      if (k === K.ZONE && !C.solar(s,i)) consumers++;
      else if (k === K.BUILDING) {
        const bt = SC.BTYPES[s.lvl[i]];
        if (bt && !SC.freePower(bt)) consumers++;
      }
    }

    for (const b of s.buildings) {
      const bt = SC.BTYPES[b.t];
      if (!bt.power) continue;
      const o = b.y * W + b.x;
      if (visited[o]) continue;
      head = 0; tail = 0;
      queue[tail++] = o; visited[o] = 1;
      let cap = 0;
      const plants = new Set();
      while (head < tail) {
        const i = queue[head++];
        if (kind[i] === K.BUILDING) {
          const oo = s.origin[i];
          if (!plants.has(oo)) {
            plants.add(oo);
            const bb = byOrigin.get(oo);
            if (bb && SC.BTYPES[bb.t].power) cap += SC.BTYPES[bb.t].power;
          }
        }
        const x = i % W, y = (i / W) | 0;
        if (x > 0) visit(i - 1);
        if (x < W - 1) visit(i + 1);
        if (y > 0) visit(i - W);
        if (y < H - 1) visit(i + W);
      }
      // Verteilung in BFS-Reihenfolge (nahe Felder zuerst)
      cap = Math.max(0, Math.round(cap * (1+(s.fx.energy||0))));
      let used = 0;
      for (let q = 0; q < tail; q++) {
        const i = queue[q], k = kind[i];
        if (k !== K.ZONE && k !== K.BUILDING) { pw[i] = 1; continue; }
        if (k === K.BUILDING) {
          const bt2 = SC.BTYPES[s.lvl[i]];
          if (bt2 && SC.freePower(bt2)) { pw[i] = 1; continue; }
        }
        if (C.solar(s,i)) { pw[i]=1; continue; }
        if (used < cap) { pw[i] = 1; used++; }
      }
      totalCap += cap; totalUsed += used;
    }
    if(s.fx.solar) for(let i=0;i<N;i++) if(C.solar(s,i)) pw[i]=1;
    s.power = { capacity: totalCap, used: totalUsed, demand: consumers };

    function visit(j) {
      if (!visited[j] && SC.isConductor(kind[j])) { visited[j] = 1; queue[tail++] = j; }
    }
  };

  // ---------- Straßenanbindung (Chebyshev-Abstand bis 4) ----------
  Sim.computeRoadDist = function (s) {
    const { W, H, N, kind } = s;
    const d = s.roadDist;
    d.fill(255);
    const q = new Int32Array(N);
    let head = 0, tail = 0;
    for (let i = 0; i < N; i++) if (SC.isRoad(kind[i])) { d[i] = 0; q[tail++] = i; }
    while (head < tail) {
      const i = q[head++], nd = d[i] + 1;
      if (nd > 4) continue;
      const x = i % W, y = (i / W) | 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const j = yy * W + xx;
          if (d[j] > nd) { d[j] = nd; q[tail++] = j; }
        }
    }
  };

  function blur(src, W, H, passes) {
    let a = src, b = new Float32Array(a.length);
    for (let p = 0; p < passes; p++) {
      for (let y = 0; y < H; y++) {
        const r = y * W;
        for (let x = 0; x < W; x++) {
          const l = x > 0 ? a[r + x - 1] : a[r + x], rr = x < W - 1 ? a[r + x + 1] : a[r + x];
          b[r + x] = (l + a[r + x] + rr) / 3;
        }
      }
      for (let y = 0; y < H; y++) {
        const r = y * W, up = y > 0 ? r - W : r, dn = y < H - 1 ? r + W : r;
        for (let x = 0; x < W; x++) a[r + x] = (b[up + x] + b[r + x] + b[dn + x]) / 3;
      }
    }
    return a;
  }

  // ---------- Umwelt- und Versorgungskarten ----------
  Sim.computeMaps = function (s) {
    const { W, H, N, kind, zone, lvl, terrain } = s;
    Sim.computeRoadDist(s);
    const bus = SC.Transit.update(s);

    // Verkehr
    const dens = new Float32Array(N);
    for (let i = 0; i < N; i++) if (kind[i] === K.ZONE) dens[i] = lvl[i] * (zone[i] === 2 ? 1.4 : zone[i] === 3 ? 1.1 : 1);
    blur(dens, W, H, 2);
    let commuters = 0;
    for (let i = 0; i < N; i++) if (kind[i] === K.ZONE && zone[i] === 1) commuters += C.capacity(s, 1, lvl[i]) * 0.55;
    bus.share = Math.min(1, bus.riders / Math.max(1, commuters));
    const fx=s.fx, traffic=Math.max(.2,1+(fx.traffic||0));
    for(let i=0;i<N;i++) s.traffic[i]=SC.isRoad(kind[i]) ? Math.min(255,dens[i]*70*traffic*(s.street[i]===2?.5:s.street[i]===3?.75:1)*SC.Transit.relief(s,i,bus.share)):0;
    for(const a of s.civic.active) if(a.id==='crash' && SC.isRoad(kind[a.tile])) s.traffic[a.tile]=255;

    s.jam = SC.Transit.congestion(s);

    // Versorgung (Abdeckung)
    for (const key in s.cov) s.cov[key].fill(0);
    for (const b of s.buildings) {
      const bt = SC.BTYPES[b.t];
      if (!bt.radius || !C.working(s,b)) continue;
      const key=SC.service(bt), m=s.cov[key];
      const strength=(s.civic.funding[key]??100)/100 + (key==='school' ? fx.education||0 : 0);
      const cx = b.x + bt.size / 2 - 0.5, cy = b.y + bt.size / 2 - 0.5, r = bt.radius;
      const ya = Math.max(0, Math.floor(cy - r)), yb = Math.min(H - 1, Math.ceil(cy + r));
      const xa = Math.max(0, Math.floor(cx - r)), xb = Math.min(W - 1, Math.ceil(cx + r));
      for (let y = ya; y <= yb; y++)
        for (let x = xa; x <= xb; x++) {
          const d = Math.hypot(x - cx, y - cy);
          if (d > r) continue;
          const v = bt.key === 'park' ? 1 - d / r : 1 - 0.7 * d / r;
          const i = y * W + x;
          m[i]=Math.max(m[i],SC.clamp(v*strength,0,1));
        }
    }

    // Verschmutzung
    const pol = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const k = kind[i];
      if (k === K.ZONE) { if (zone[i] === 3) pol[i] = lvl[i] * 50*(1+(fx.pollution||0)); else if (zone[i] === 2) pol[i] = lvl[i] * 6; }
      else if (k === K.BUILDING) {
        const bt = SC.BTYPES[lvl[i]];
        if (bt && bt.pollution) pol[i] = bt.pollution * 1.5;
        if (bt?.clean || bt?.key==='park') pol[i]=-(bt.clean||40);
      }
      else if (SC.isRoad(k)) pol[i] = s.traffic[i]*.45 - (s.street[i]===1 || fx.trees ? 22 : 0) + (fx.litter ? 55:0);
      else if (terrain[i] === T.TREES) pol[i] = -12;
    }
    blur(pol, W, H, 3);
    for (let i = 0; i < N; i++) s.pollution[i] = SC.clamp(pol[i] * 1.4, 0, 255);

    // Natur (Wasser/Wald in der Nähe)
    const nat = new Float32Array(N);
    for (let i = 0; i < N; i++) nat[i] = terrain[i] === T.WATER ? 1 : (terrain[i] === T.TREES && kind[i] === K.EMPTY) ? 0.5 : 0;
    blur(nat, W, H, 3);

    // Bodenwert ohne Kriminalität zuerst berechnen. Dadurch hängt die
    // Kriminalität nach dem Laden nicht vom letzten Kartenaufbau ab.
    const cv=s.cov;
    const base=i=>22+Math.min(1,nat[i]*1.6)*40+cv.park[i]*28+cv.leisure[i]*14+cv.school[i]*10+
      cv.hospital[i]*7+cv.police[i]*4-s.pollution[i]/255*60;
    const cs = new Float32Array(N);
    for (let i = 0; i < N; i++) if (kind[i] === K.ZONE) cs[i] = lvl[i] * (zone[i] === 1 ? 9 : zone[i] === 2 ? 13 : 7);
    blur(cs, W, H, 2);
    for (let i = 0; i < N; i++) {
      let c = cs[i] * 2.2 + (40 - SC.clamp(base(i),0,100)) * 0.25 - s.cov.police[i] * 85 + (cs[i] > 0.5 ? fx.crime || 0 : 0);
      if (kind[i] !== K.ZONE && cs[i] < 0.5) c = Math.min(c, 0);
      s.crime[i] = SC.clamp(c, 0, 100);
    }

    // Bodenwert
    for (let i = 0; i < N; i++) {
      const lv = base(i) - s.crime[i]*.2;
      s.landValue[i] = SC.clamp(lv, 0, 100);
    }
  };

  // ---------- Statistik & Nachfrage ----------
  Sim.countStats = function (s) {
    const { N, kind, zone, lvl } = s;
    let pop = 0,
      jobsC = 0,
      jobsI = 0,
      roads = 0,
      bridges = 0,
      wires = 0;
    const zones = [0, 0, 0, 0],
      free = [0, 0, 0, 0];
    let educated = 0,
      healthy = 0,
      leisure = 0,
      unsafe = 0,
      upgraded = 0;
    let unpowered = 0,
      noRoad = 0,
      resPol = 0,
      crimeSum = 0;
    for (let i = 0; i < N; i++) {
      const k = kind[i];
      if (k === K.ZONE) {
        const z = zone[i],
          l = lvl[i],
          cap = C.capacity(s, z, l);
        zones[z]++;
        if (l === 0) free[z]++;
        if (z === 1) {
          pop += cap;
          resPol += s.pollution[i] * cap;
          educated += s.cov.school[i] * cap;
          healthy += s.cov.hospital[i] * cap;
          leisure += Math.max(s.cov.park[i], s.cov.leisure[i]) * cap;
          if (!s.powered[i] || s.roadDist[i] > 3) unsafe += cap;
        } else if (z === 2) jobsC += cap;
        else jobsI += cap;
        if (!s.powered[i]) unpowered++;
        if (s.roadDist[i] > 3) noRoad++;
        crimeSum += s.crime[i] * cap;
      } else if (k === K.ROAD || k === K.ROADWIRE) {
        if (s.terrain[i] === T.WATER) bridges++;
        else roads++;
        if (s.street[i]) upgraded++;
        if (k === K.ROADWIRE) wires++;
      } else if (k === K.WIRE) wires++;
    }
    const st = s.stats;
    const fx = s.fx;
    let attractions = 0,
      beds = 0,
      special = 0;
    for (const b of s.buildings)
      if (C.working(s, b)) {
        const bt = SC.BTYPES[b.t];
        special += bt.jobs || 0;
        beds += bt.beds || 0;
        attractions += bt.visits || (bt.landmark ? 20 : 0);
      }
    st.upgraded = upgraded;
    st.riders = SC.Transit.of(s).riders;
    st.transit = Math.round(100 * SC.Transit.of(s).share);
    st.congestion = s.jam || 0;
    st.education = Math.round((100 * educated) / Math.max(1, pop));
    st.health = Math.round((100 * healthy) / Math.max(1, pop));
    st.leisure = Math.round((100 * leisure) / Math.max(1, pop));
    st.visitors = Math.min(Math.round(pop * 0.35), Math.round((attractions + (fx.visitors || 0)) * (1 + (fx.tour || 0))));
    st.guests = Math.min(beds, st.visitors);
    st.special = special + (fx.jobs || 0);
    st.pop = pop;
    st.jobsC = jobsC;
    st.jobsI = jobsI;
    st.jobs = jobsC + jobsI + st.special;
    st.roads = roads;
    st.bridges = bridges;
    st.wires = wires;
    st.zones = zones;
    st.free = free;
    st.unpowered = unpowered;
    st.noRoad = noRoad;
    st.avgPol = resPol / Math.max(1, pop);
    st.avgCrime = crimeSum / Math.max(1, pop + jobsC + jobsI);
    st.unemployment = pop ? Math.round(100 * Math.max(0, 1 - st.jobs / (0.55 * pop))) : 0;
    st.factors = {
      education: Math.round(st.education * 0.12),
      health: Math.round(st.health * 0.12),
      leisure: Math.round(st.leisure * 0.14),
      tax: (7 - s.civic.rates[0]) * 2,
      crime: -Math.round(st.avgCrime * 0.32),
      pollution: -Math.round(st.avgPol * 0.19),
      supply: -Math.round((45 * unsafe) / Math.max(1, pop)),
      jobs: -Math.round(st.unemployment * 0.2),
      traffic: -Math.min(12, Math.round(Math.max(0, st.congestion - 12) * 0.4)),
      transit: Math.min(6, Math.round(st.transit * 0.15)),
      council: fx.joy || 0
    };
    st.joy = pop ? SC.clamp(60 + Object.values(st.factors).reduce((a, b) => a + b, 0), 0, 100) : 0;
  };

  Sim.computeDemand = function (s) {
    const st = s.stats,
      P = st.pop,
      C = st.jobsC,
      I = st.jobsI,
      J = st.jobs;
    const workforce = P * 0.55;
    let r = (J - workforce + 100) / Math.max(100, workforce * 0.5 + J * 0.2);
    let i = (P * 0.3 - I + 40) / Math.max(60, P * 0.15);
    let c = (P * 0.22 + I * 0.1 - C + 20) / Math.max(40, P * 0.1);
    const [tr, tc, ti] = s.civic.rates;
    r += (7 - tr) * 0.07 + (P ? (st.joy - 60) * 0.003 : 0);
    i += (7 - ti) * 0.07 + (s.fx.i || 0);
    c += (7 - tc) * 0.07 + (s.fx.c || 0) + Math.min(0.2, st.visitors / 1500);
    // Im Stau kommen weder Kunden noch Lieferungen an
    const jam = Math.max(0, (st.congestion || 0) - 15) * 0.005;
    c -= jam;
    i -= jam;
    if (s.buildings.some((b) => SC.BTYPES[b.t].key === 'stadium' && SC.Civic.working(s, b))) {
      c += 0.15;
      r += 0.05;
    }
    s.demand = { r: SC.clamp(r, -1, 1), c: SC.clamp(c, -1, 1), i: SC.clamp(i, -1, 1) };
  };

  Sim.maxLevel = function (s) {
    const p = s.stats.pop;
    return p < 250 ? 1 : p < 2000 ? 2 : 3;
  };

  // ---------- Wachstum einer Zone ----------
  function evalZone(s, i, maxL) {
    if (s.fire[i]) return;
    const z = s.zone[i];
    let l = s.lvl[i];
    const powered = s.powered[i] === 1;
    if (s.roadDist[i] > 3) {
      if (l > 0 && Math.random() < 0.35) s.lvl[i] = l - 1;
      return;
    }
    const d = z === 1 ? s.demand.r : z === 2 ? s.demand.c : s.demand.i;
    const lv = s.landValue[i] / 100, pol = s.pollution[i] / 255, cr = s.crime[i] / 100;
    let score = d * 1.2;
    if (z === 1) score += (lv - 0.25) * 0.9 - pol * 1.3 - cr * 0.6 + s.cov.school[i] * 0.15 + s.cov.hospital[i] * 0.12;
    else if (z === 2) score += (lv - 0.28) * 0.7 - cr * 0.5 - pol * 0.3 + (s.roadDist[i] <= 1 ? 0.06 : 0);
    else score += 0.08 - cr * 0.3;
    if (!powered) score = l === 0 ? -1 : -0.7;

    let cap = maxL;
    if (z !== 3 && lv < 0.42) cap = Math.min(cap, 2);
    if (z !== 3 && lv < 0.2) cap = Math.min(cap, 1);

    if (powered && score > 0.05 && l < cap) {
      if (Math.random() < 0.2 + score * 0.45) { s.lvl[i] = l + 1; s.vari[i] = (Math.random() * 256) | 0; }
    } else if (l > cap && Math.random() < 0.15) {
      s.lvl[i] = l - 1;
    } else if (score < -0.25 && l > 0) {
      if (Math.random() < Math.min(0.4, -score * 0.3)) s.lvl[i] = l - 1;
    }
  }

  // ---------- Warum wächst eine Zone (nicht)? Für das Info-Panel ----------
  // Liefert { lvl, cap, items: [{ k, p, good }] } – k = Übersetzungsschlüssel
  Sim.growthInfo = function (s, i) {
    const z = s.zone[i], l = s.lvl[i], items = [];
    const add = (k, p, good) => items.push({ k, p: p || null, good: !!good });
    if (s.roadDist[i]>3) add('gr.noRoad');
    if (!s.powered[i]) add('gr.noPower');
    if(s.fire[i]) add('i.burning');
    const d = z === 1 ? s.demand.r : z === 2 ? s.demand.c : s.demand.i;
    const lv = s.landValue[i] / 100, pol = s.pollution[i] / 255, cr = s.crime[i] / 100;
    const maxL = Sim.maxLevel(s);
    let cap = maxL;
    if (z !== 3 && lv < 0.42) cap = Math.min(cap, 2);
    if (z !== 3 && lv < 0.2) cap = Math.min(cap, 1);
    if (l >= 3) add('gr.max', null, true);
    else if(l>0){
      const lvl='@lvl.'+z+'.'+(l+1), need=l===1?20:42;
      if(z!==3 && s.landValue[i]<need) add('gr.lv',{need,have:s.landValue[i],lvl});
      if(l>=maxL) add('gr.pop',{n:l===1?250:2000,lvl});
    }
    if (d < -0.05) add('gr.demand' + 'RCI'[z - 1]);
    if (z === 1 && pol > 0.2) add('gr.pollution');
    if (z !== 3 && cr > 0.3) add('gr.crime');
    if (z !== 1 && s.stats.congestion > 25) add('gr.jam');
    if (s.civic.rates[z-1]>=10) add('gr.tax',{n:s.civic.rates[z-1]});
    if (!items.length && l < cap) add('gr.ok', null, true);
    return { lvl: l, cap, items };
  };

  // ---------- Feuer ----------
  function flammable(s, i) {
    const k = s.kind[i];
    return (k === K.ZONE && s.lvl[i] > 0) || (k === K.BUILDING && SC.BTYPES[s.lvl[i]].key !== 'fire' && !SC.BTYPES[s.lvl[i]].power && !SC.BTYPES[s.lvl[i]].landmark) ||
      (k === K.EMPTY && s.terrain[i] === T.TREES);
  }
  Sim.ignite = function (s, i) {
    if (s.fire[i] || !flammable(s, i)) return false;
    s.fire[i] = 1;
    s.burning.push(i);
    return true;
  };
  function burnDown(s, i) {
    const k = s.kind[i];
    s.fire[i] = 0;
    if (k === K.ZONE) s.lvl[i] = 0;
    else if (k === K.BUILDING) { SC.Act.removeBuilding(s, i, K.RUBBLE); }
    else if (k === K.EMPTY) s.terrain[i] = T.GRASS;
  }
  Sim.updateFires = function (s) {
    if (!s.burning.length) return;
    const next = [];
    const W = s.W, H = s.H;
    for (const i of s.burning) {
      if (!s.fire[i]) continue;
      if (s.fire[i] < 250) s.fire[i]++;
      const cov = s.cov.fire[i];
      if (cov > 0.2 && s.fire[i] > 3 + (1 - cov) * 14) {
        s.fire[i] = 0;
        if (s.kind[i] === K.ZONE && s.lvl[i] > 0) s.lvl[i]--;
        continue;
      }
      if (Math.random() < 0.06) {
        const x = i % W, y = (i / W) | 0, dir = (Math.random() * 4) | 0;
        const nx = x + [1, -1, 0, 0][dir], ny = y + [0, 0, 1, -1][dir];
        if (nx >= 0 && ny >= 0 && nx < W && ny < H) {
          const j = ny * W + nx;
          if (!s.fire[j] && flammable(s, j)) { s.fire[j] = 1; next.push(j); }
        }
      }
      if (s.fire[i] > 22) { burnDown(s, i); s.changed = true; continue; }
      next.push(i);
    }
    s.burning = next;
    if (!next.length) SC.emit('firesOut');
  };

  // ---------- Haushalt ----------
  Sim.estimateBudget = function (s) {
    const st = s.stats;
    const { rates, laws, debt, difficulty } = s.civic,
      fx = s.fx;
    const income = Math.round(
      0.018 * (rates[0] * st.pop + 1.2 * (rates[1] * (st.jobsC + st.special) + rates[2] * st.jobsI)) * (1 + (fx.tax || 0))
    );
    const tourism = Math.round(st.visitors * 0.65 + st.guests * 0.75);
    const policy = laws.reduce((sum, id) => sum + C.policies[id].cost, 0);
    const interest = Math.ceil(debt * 0.005),
      events = (fx.income || 0) - (fx.expense || 0);
    let services = 0,
      power = 0;
    for (const b of s.buildings) {
      const bt = SC.BTYPES[b.t];
      if (bt.power) power += C.upkeep(s, bt);
      else services += C.upkeep(s, bt);
    }
    const mult = 1 + difficulty * 0.15;
    power = Math.round(power);
    services = Math.round(services);
    const roads = Math.round((st.roads * 0.08 + st.bridges * 0.6 + st.wires * 0.03 + st.upgraded * 0.12) * mult);
    const bus = SC.Transit.of(s), projects = SC.Missions.projectCost(s);
    // Verwaltung: große Städte brauchen überproportional viel Personal
    const admin = Math.round((Math.max(0, st.pop - 2000) * 0.05 + Math.max(0, st.pop - 10000) * 0.08) * mult);
    const expenses = services + power + roads + interest + policy + bus.cost + projects + admin;
    return {
      income,
      services,
      power,
      roads,
      interest,
      policy,
      tourism,
      events,
      transit: bus.income - bus.cost,
      projects,
      admin,
      expenses,
      net: income + tourism + events + bus.income - expenses
    };
  };

  // ---------- Takt ----------
  Sim.tick = function (s) {
    if (s.changed) Sim.afterEdit(s);
    const maxL = Sim.maxLevel(s);
    const chunk = Math.ceil(s.N / 30);
    for (let n = 0; n < chunk; n++) {
      const i = (s.scanPos * STRIDE) % s.N;
      s.scanPos = (s.scanPos + 1) % s.N;
      if (s.kind[i] === K.ZONE) evalZone(s, i, maxL);
    }
    Sim.updateFires(s);
    if (s.changed) Sim.afterEdit(s);
    s.day++;
    if (s.day > 30) { s.day = 1; Sim.monthly(s); }
    Sim.countStats(s);
    Sim.computeDemand(s);
  };

  Sim.monthly = function (s) {
    Sim.computePower(s);
    Sim.computeMaps(s);
    Sim.countStats(s);
    Sim.computeDemand(s);
    const prevPop = s.history.length ? s.history[s.history.length - 1].pop : 0;

    // Erst bei der Monatsabrechnung abschließen, damit eine Vorschau oder
    // ein rückgängig gemachter Damm den Zustand der Krise nicht verändert.
    if(s.effects.has('flood') && !s.kind.some((k,i)=>k && s.terrain[i]!==T.WATER && !s.cov.levee[i] && C.shore(s,i))){
      s.civic.active=s.civic.active.filter(a=>a.id!=='flood');
      if(s.civic.pending?.crisis==='flood') {
        s.civic.pending=s.civic.deferred?{id:s.civic.deferred}:null;
        s.civic.deferred='';
      }
      Sim.recomputeAll(s);
      C.story(s,'city.safe',{},'good');
    }
    // Haushalt
    const b = Sim.estimateBudget(s);
    s.money += b.net;
    s.budget = b;
    SC.Missions.payProjects(s, b.projects);

    // Brände entstehen
    if (s.disasters && s.stats.pop > 150) {
      for (let tries = 0; tries < 25; tries++) {
        const i = (Math.random() * s.N) | 0;
        if (s.kind[i] !== K.ZONE || s.lvl[i] === 0) continue;
        const chance = 0.12 * (1+(s.fx.fire||0)) * (1 - s.cov.fire[i]) * (s.zone[i] === 3 ? 1.8 : 1);
        if (Math.random() < chance && Sim.ignite(s, i)) {
          C.story(s, 'msg.fire', { x: String(i % s.W), y: String((i / s.W) | 0) }, 'bad');
          SC.emit('fire', i);
        }
        break;
      }
    }

    // Verlauf
    s.history.push({ y: s.year, m: s.month, pop: s.stats.pop, money: Math.round(s.money), jobs: s.stats.jobs, joy:s.stats.joy, net: b.net });
    if (s.history.length > 600) s.history.shift();

    milestones(s, prevPop);
    advisor(s);
    voices(s, prevPop);

    s.month++;
    if (s.month > 11) { s.month=0; s.year++; }
    C.month(s);
    Sim.recomputeAll(s);
    SC.Missions.month(s);
    if (!s.month) SC.emit('newYear', s);
    SC.emit('month', s);
  };

  function milestones(s, prevPop) {
    const pop = s.stats.pop;
    SC.CITY_CLASSES.forEach((p, idx) => {
      if (p > 0 && pop >= p && !s.flags['class_' + p]) {
        s.flags['class_' + p] = true;
        C.story(s, 'msg.class', { city: s.name, clsA: '@classA.' + idx, n: p }, 'good');
        SC.emit('milestone', idx);
      }
    });
    for (const bt of SC.BTYPES) {
      if (bt && bt.minPop && pop >= bt.minPop && !s.flags['unlock_' + bt.key]) {
        s.flags['unlock_' + bt.key] = true;
        SC.notify(s, 'msg.unlock', { b: '@b.' + bt.key }, 'good');
        SC.emit('unlock', bt);
      }
    }
  }

  function advise(s, key, months, type, params, loc) {
    const now = s.year * 12 + s.month;
    if (s.advisor[key] != null && now - s.advisor[key] < months) return;
    s.advisor[key] = now;
    if (loc && loc.i >= 0) params = Object.assign({}, params, { x: String(loc.i % s.W), y: String((loc.i / s.W) | 0), ov: loc.ov });
    SC.notify(s, 'adv.' + key, params, type || 'warn');
  }
  // Ort für Hinweise: erstes passendes Feld (pred) oder das mit dem höchsten Wert (score)
  function findTile(s, pred, score) {
    let best = -1, bv = -Infinity;
    const off = (Math.random() * s.N) | 0;
    for (let n = 0; n < s.N; n++) {
      const i = (n + off) % s.N;
      if (!pred(i)) continue;
      if (!score) return i;
      const v = score(i);
      if (v > bv) { bv = v; best = i; }
    }
    return best;
  }

  // ---------- Bürgerstimmen ----------
  // Etwa alle zwei Monate meldet sich ein Bürger zu einem aktuellen Thema (je drei Varianten in i18n.js)
  function voices(s, prevPop) {
    const st = s.stats;
    if (st.pop < 60 || Math.random() > 0.45) return;
    const zoneR = i => s.kind[i] === K.ZONE && s.zone[i] === 1 && s.lvl[i] > 0;
    const cand = [];
    const add = (topic, w, pred, score) => cand.push({ topic, w, pred, score });
    const has = key => s.buildings.some(b => SC.BTYPES[b.t].key === key);
    if (st.avgPol > 40) add('pollution', 3, zoneR, i => s.pollution[i]);
    if (st.avgCrime > 18) add('crime', 3, zoneR, i => s.crime[i]);
    if (st.pop > 800 && s.traffic.some(v=>v>120)) add('traffic', 1.5, i => SC.isRoad(s.kind[i]), i => s.traffic[i]);
    if (st.pop > 1500 && !has('school')) add('school', 2, zoneR);
    if (st.pop * 0.55 > st.jobs * 1.15 + 40) add('jobs', 3);
    if (s.demand.r > 0.6) add('housing', 2);
    if (s.civic.rates[0]>=10) add('taxHigh', 3);
    if (s.civic.rates[0]<=5) add('taxLow', 2);
    if (s.power.demand > s.power.capacity) add('power', 3);
    if (st.pop > prevPop + 30) add('growth', 1.5);
    if (s.buildings.some(b => SC.BTYPES[b.t].key === 'park')) add('park', 1.5, i => s.kind[i] === K.ZONE && s.zone[i] === 1 && s.cov.park[i] > 0.4);
    if (has('stadium')) add('stadium', 1);
    if (s.buildings.some(b => SC.BTYPES[b.t].landmark)) add('landmark', 1);
    if (s.buildings.some(b => SC.BTYPES[b.t].key === 'solar' || SC.BTYPES[b.t].key === 'wind') && !has('coal')) add('clean', 1.5);
    if (!cand.length) return;
    let r = Math.random() * cand.reduce((a, c) => a + c.w, 0), c = cand[0];
    for (const x of cand) { r -= x.w; if (r <= 0) { c = x; break; } }
    const params = { city: s.name };
    if (c.pred) {
      const i = findTile(s, c.pred, c.score);
      if (i < 0) return;
      params.x = String(i % s.W); params.y = String((i / s.W) | 0);
    }
    SC.notify(s, 'voice.' + c.topic + '.' + ((Math.random() * 3) | 0), params, 'voice');
  }

  function advisor(s) {
    const st = s.stats, totalZones = st.zones[1] + st.zones[2] + st.zones[3];
    const hasType = key => s.buildings.some(b => SC.BTYPES[b.t].key === key);
    if (s.money < 0) advise(s, 'money', 3, 'bad');
    const zoneUnpowered = i => s.kind[i] === K.ZONE && !s.powered[i];
    if (totalZones > 0 && s.power.capacity === 0) advise(s, 'nopower', 4, null, null, { i: findTile(s, zoneUnpowered), ov: 'power' });
    else if (s.power.demand > s.power.capacity) advise(s, 'powerlow', 4, 'bad', null, { i: findTile(s, zoneUnpowered), ov: 'power' });
    else if (st.unpowered > 0) advise(s, 'powerconn', 6, null, null, { i: findTile(s, zoneUnpowered), ov: 'power' });
    if (st.noRoad > 4) advise(s, 'road', 6, null, null, { i: findTile(s, i => s.kind[i] === K.ZONE && s.roadDist[i] > 3), ov: 'roads' });
    if (s.demand.r > 0.5 && st.free[1] < 4 && totalZones > 0) advise(s, 'needR', 6, 'info', { city: s.name });
    if (s.demand.c > 0.5 && st.free[2] < 3 && st.pop > 50) advise(s, 'needC', 6, 'info');
    if (s.demand.i > 0.5 && st.free[3] < 3 && st.pop > 50) advise(s, 'needI', 6, 'info');
    if (st.pop > 600 && st.avgCrime > 25) advise(s, 'crime', 8, null, null, { i: findTile(s, i => s.kind[i] === K.ZONE && s.lvl[i] > 0, i => s.crime[i]), ov: 'crime' });
    if (st.pop > 600 && st.avgPol > 60) advise(s, 'pollution', 8, null, null, { i: findTile(s, i => s.kind[i] === K.ZONE && s.zone[i] === 1 && s.lvl[i] > 0, i => s.pollution[i]), ov: 'pollution' });
    if (st.pop > 1200 && !hasType('fire')) advise(s, 'fire', 10);
    if (st.pop > 2500 && !hasType('school')) advise(s, 'school', 12, 'info');
    if (st.pop > 4000 && !hasType('hospital')) advise(s, 'hospital', 12, 'info');
  }
})(window.SC);
