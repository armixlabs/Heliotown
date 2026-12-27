'use strict';
/* Heliotown – Nahverkehr: planbare Buslinien, Fahrgäste und Stau.
   Gespeichert wird nur civic.lines (Haltestellen und Zahl der Busse). Route, Fahrgäste und Kosten werden abgeleitet. */
(function (SC) {
  const Bus = (SC.Transit = {});
  Bus.COLORS = ['#e8505b', '#2f8fe0', '#f2a516', '#36b37e', '#9b5de5', '#e4579b', '#17a2a2', '#8d6e53'];
  Bus.MAX_LINES = 8;
  Bus.MAX_STOPS = 12;
  Bus.MAX_BUSES = 8;
  Bus.PRICE = { stop: 60, bus: 350 };
  Bus.RADIUS = 5;
  Bus.SEATS = 180; // Fahrgäste, die ein Bus pro Tag befördert

  SC.pair('tool.bus', 'Buslinie', 'Bus line');
  SC.pair(
    'tool.bus.desc',
    'Haltestellen nacheinander auf Straßen setzen. Eine gute Linie verbindet Wohngebiete mit Arbeitsplätzen und nimmt Autos von der Straße.',
    'Place stops on roads one after another. A good line links homes with jobs and takes cars off the road.'
  );
  const tool = { id: 'bus', icon: '🚌', key: 'u', group: 'infra', cost: Bus.PRICE.stop };
  SC.TOOLS.splice(SC.TOOLS.findIndex((t) => t.id === 'wire') + 1, 0, tool);
  SC.registerTool(tool);

  const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  /* Kürzester Weg über Straßen; null, wenn die Verbindung unterbrochen ist. */
  Bus.path = function (s, from, to) {
    if (!SC.isRoad(s.kind[from]) || !SC.isRoad(s.kind[to])) return null;
    const W = s.W,
      prev = new Int32Array(s.N).fill(-2),
      q = [from];
    prev[from] = -1;
    for (let h = 0; h < q.length; h++) {
      const i = q[h];
      if (i === to) {
        const out = [];
        for (let j = i; j !== -1; j = prev[j]) out.push(j);
        return out.reverse();
      }
      const x = i % W,
        y = (i / W) | 0;
      for (const [dx, dy] of STEPS) {
        const xx = x + dx,
          yy = y + dy,
          j = yy * W + xx;
        if (xx >= 0 && yy >= 0 && xx < W && yy < s.H && prev[j] === -2 && SC.isRoad(s.kind[j])) {
          prev[j] = i;
          q.push(j);
        }
      }
    }
    return null;
  };
  Bus.route = function (s, stops) {
    let out = stops.slice(0, 1);
    for (let k = 1; k < stops.length; k++) {
      const leg = Bus.path(s, stops[k - 1], stops[k]);
      if (!leg) return null;
      out = out.concat(leg.slice(1));
    }
    return out;
  };

  const none = { lines: [], riders: 0, income: 0, cost: 0, share: 0, stops: new Map(), near: null };
  Bus.of = (s) => s.transit || none;

  /* Linien mit benachbarten Haltestellen bilden ein Netz: Wer umsteigen kann, erreicht auch die Jobs der anderen Linie.
     Jedes Feld zählt nur für eine Linie, damit parallele Linien keine Fahrgäste verdoppeln. */
  Bus.update = function (s) {
    const W = s.W,
      near = new Uint8Array(s.N),
      stops = new Map(),
      free = s.civic.laws.includes('tickets');
    const lines = s.civic.lines.map((l, k) => {
      const path = l.stops.length > 1 ? Bus.route(s, l.stops) : null;
      return { ref: l, color: Bus.COLORS[l.color % Bus.COLORS.length], path, ok: !!path, workers: 0, jobs: 0, net: k, riders: 0 };
    });
    const jobsAt = new Map();
    for (const b of s.buildings) {
      const bt = SC.BTYPES[b.t];
      if ((bt.jobs || bt.visits) && SC.Civic.working(s, b)) jobsAt.set(b.y * W + b.x, (bt.jobs || 0) + (bt.visits || 0) * 0.4);
    }
    const r = Bus.RADIUS;
    for (const l of lines) {
      for (const i of l.ref.stops) {
        if (!stops.has(i)) stops.set(i, l.color);
        if (!l.ok) continue;
        const cx = i % W,
          cy = (i / W) | 0;
        for (let y = Math.max(0, cy - r); y <= Math.min(s.H - 1, cy + r); y++)
          for (let x = Math.max(0, cx - r); x <= Math.min(W - 1, cx + r); x++) {
            const j = y * W + x;
            if (near[j] || Math.hypot(x - cx, y - cy) > r) continue;
            near[j] = 1;
            if (s.kind[j] === SC.KIND.ZONE) {
              const n = SC.Civic.capacity(s, s.zone[j], s.lvl[j]);
              if (s.zone[j] === 1) l.workers += n * 0.55;
              else l.jobs += n;
            } else if (jobsAt.has(j)) l.jobs += jobsAt.get(j);
          }
      }
    }
    const touch = (a, b) =>
      a.ref.stops.some((i) => b.ref.stops.some((j) => Math.max(Math.abs((i % W) - (j % W)), Math.abs(((i / W) | 0) - ((j / W) | 0))) <= 1));
    for (const a of lines)
      for (const b of lines)
        if (a.ok && b.ok && a.net !== b.net && touch(a, b)) {
          const old = b.net;
          for (const l of lines) if (l.net === old) l.net = a.net;
        }
    const res = { lines, riders: 0, income: 0, cost: 0, share: 0, stops, near };
    for (const l of lines) {
      res.cost += l.ref.buses * 24 + l.ref.stops.length * 2;
      if (!l.ok) continue;
      const net = lines.filter((o) => o.ok && o.net === l.net);
      const workers = net.reduce((a, o) => a + o.workers, 0),
        jobs = net.reduce((a, o) => a + o.jobs, 0);
      const part = (l.workers + l.jobs) / Math.max(1, workers + jobs);
      // Sehr lange Linien sind langsam und verlieren Fahrgäste.
      const quality = SC.clamp(1.15 - l.path.length / 130, 0.35, 1) * (free ? 1.3 : 1);
      l.wish = Math.round(0.6 * Math.min(workers, jobs) * part * quality);
      l.riders = Math.min(l.wish, l.ref.buses * Bus.SEATS);
      res.riders += l.riders;
    }
    res.cost = Math.round(res.cost * (1 + 0.15 * s.civic.difficulty));
    res.income = free ? 0 : Math.round(res.riders * 0.15);
    s.transit = res;
    return res;
  };
  Bus.relief = (s, i, share) => 1 - (Bus.of(s).near?.[i] ? Math.min(0.55, share * 1.1) : share * 0.35);

  /* Stauwert 0–100: Wie stark das Straßennetz über seiner Belastungsgrenze liegt. */
  Bus.congestion = function (s) {
    let over = 0,
      used = 0;
    for (let i = 0; i < s.N; i++)
      if (s.traffic[i] > 12) {
        used++;
        over += Math.max(0, s.traffic[i] - 55);
      }
    return used < 20 ? 0 : Math.min(100, Math.round(over / used));
  };

  Bus.valid = (s, l) =>
    l &&
    Array.isArray(l.stops) &&
    l.stops.length > 1 &&
    l.stops.length <= Bus.MAX_STOPS &&
    l.stops.every((i) => Number.isInteger(i) && i >= 0 && i < s.N) &&
    Number.isInteger(l.color) &&
    l.color >= 0 &&
    Number.isInteger(l.buses) &&
    l.buses > 0 &&
    l.buses <= Bus.MAX_BUSES;
  Bus.price = (stops) => stops.length * Bus.PRICE.stop + Bus.PRICE.bus;
  Bus.add = function (s, stops) {
    const lines = s.civic.lines;
    if (lines.length >= Bus.MAX_LINES || stops.length < 2 || !Bus.route(s, stops)) return false;
    const price = Bus.price(stops);
    if (price > s.money) return false;
    let color = 0;
    while (lines.some((l) => l.color === color)) color++;
    lines.push({ color, stops: stops.slice(), buses: 1 });
    s.money -= price;
    return true;
  };
  Bus.setBuses = function (s, k, n) {
    const l = s.civic.lines[k];
    if (!l || n < 1 || n > Bus.MAX_BUSES || (n > l.buses && s.money < Bus.PRICE.bus)) return false;
    if (n > l.buses) s.money -= Bus.PRICE.bus;
    l.buses = n;
    return true;
  };

  /* Buspositionen für beide Ansichten: Linien pendeln zwischen den Endstationen. */
  Bus.vehicles = function (s, time) {
    const out = [];
    for (const l of Bus.of(s).lines) {
      if (!l.ok || l.path.length < 2) continue;
      const L = l.path.length - 1;
      for (let n = 0; n < l.ref.buses; n++) {
        const u = (time * 1.5 + (n * 2 * L) / l.ref.buses) % (2 * L),
          back = u > L,
          d = back ? 2 * L - u : u;
        const k = Math.min(L - 1, Math.floor(d)),
          f = d - k,
          a = l.path[k],
          b = l.path[k + 1];
        const x0 = a % s.W,
          y0 = (a / s.W) | 0,
          dx = (b % s.W) - x0,
          dy = ((b / s.W) | 0) - y0,
          v = back ? [-dx, -dy] : [dx, dy];
        out.push({
          i: f < 0.5 ? a : b,
          x: x0 + 0.5 + dx * f - v[1] * 0.18,
          y: y0 + 0.5 + dy * f + v[0] * 0.18,
          v,
          color: l.color
        });
      }
    }
    return out;
  };
  /* Linienplan: project(x, y) liefert Bildschirmkoordinaten der jeweiligen Ansicht. */
  Bus.drawPlan = function (ctx, s, project, size, ui) {
    if (ui.tool?.id !== 'bus' && ui.overlay !== 'traffic') return;
    const stroke = (path, color, dash) => {
      ctx.beginPath();
      path.forEach((i, n) => {
        const [x, y] = project((i % s.W) + 0.5, ((i / s.W) | 0) + 0.5);
        if (n) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      });
      ctx.setLineDash(dash);
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.lineWidth = Math.max(4, size * 0.3);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(2.4, size * 0.18);
      ctx.stroke();
      ctx.setLineDash([]);
    };
    const dots = (stops, color) => {
      for (const i of stops) {
        const [x, y] = project((i % s.W) + 0.5, ((i / s.W) | 0) + 0.5);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(4, size * 0.24), 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.lineWidth = Math.max(2, size * 0.1);
        ctx.strokeStyle = color;
        ctx.stroke();
      }
    };
    ctx.globalAlpha = 1;
    for (const l of Bus.of(s).lines) {
      if (l.ok) stroke(l.path, l.color, []);
      dots(l.ref.stops, l.ok ? l.color : '#777');
    }
    if (ui.busDraft?.length) {
      const path = Bus.route(s, ui.busDraft);
      if (path) stroke(path, '#ffcf3f', [6, 6]);
      dots(ui.busDraft, '#ffb703');
    }
  };
})(window.SC);
