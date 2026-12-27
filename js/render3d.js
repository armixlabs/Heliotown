'use strict';
/* Heliotown – Isometrische 3D-Ansicht (drehbar in 90°-Schritten, mit Tag-Nacht-Wechsel) */
(function (SC) {
  const K = SC.KIND, T = SC.TER;
  const R = SC.RenderIso = {};
  let canvas, ctx, dpr = 1, skyDay = null, skyNight = null;
  let groundCanvas = null, groundCtx = null, groundKey = '';   // Zwischenspeicher für Himmel und Boden
  const view = R.view = { x: 0, y: 0, ts: 32 }; // ts = halbe Kachelbreite in Pixeln
  R.rot = 0;
  R.MIN_TS = 4; R.MAX_TS = 80; R.DEFAULT_TS = 30;
  R.is3D = true;

  // TW2/TH2: halbe Kachelbreite/-höhe, ZS: Pixel je Höheneinheit, ZK: Höhenfaktor (Bauanimation)
  // NIGHT: 0 = Tag … 1 = Nacht, NL: Nachtstufe 0..8 für den Farb-Cache
  let TW2 = 32, TH2 = 16, ZS = 36, ZK = 1, S = null, NIGHT = 0, NL = 0, D1 = true, D2 = true;
  // SEASON: 0 Winter, 1 Frühling, 2 Sommer, 3 Herbst; WET: Straßen nass (Regen)
  let SEASON = 2, WET = false, SUN=0;

  R.init = function (c) {
    canvas = c;
    ctx = c.getContext('2d');
    R.resize();
    window.addEventListener('resize', R.resize);
  };
  R.resize = function () {
    dpr = window.devicePixelRatio || 1;
    R.cw = canvas.clientWidth; R.ch = canvas.clientHeight;
    skyDay = skyNight = null;
  };
  function setScale() { TW2 = view.ts; TH2 = view.ts / 2; ZS = view.ts * 1.15; D1 = TW2 >= 10; D2 = TW2 >= 18; }

  // ---------- Drehung ----------
  function dims(s) { return R.rot % 2 ? [s.H, s.W] : [s.W, s.H]; }
  function rotF(s, fx, fy) {
    switch (R.rot) {
      case 0: return [fx, fy];
      case 1: return [s.H - fy, fx];
      case 2: return [s.W - fx, s.H - fy];
      default: return [fy, s.W - fx];
    }
  }
  function unrotF(s, rx, ry) {
    switch (R.rot) {
      case 0: return [rx, ry];
      case 1: return [ry, s.H - rx];
      case 2: return [s.W - rx, s.H - ry];
      default: return [s.W - ry, rx];
    }
  }
  function rotDelta(dx, dy) {
    switch (R.rot) {
      case 0: return [dx, dy];
      case 1: return [-dy, dx];
      case 2: return [-dx, -dy];
      default: return [dy, -dx];
    }
  }
  // Kartenrechteck -> gedrehtes Weltrechteck [rx, ry, w, d]
  function mapRect(s, x, y, w, h) {
    const a = rotF(s, x, y), b = rotF(s, x + w, y + h);
    return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])];
  }

  // ---------- Projektion ----------
  const PX = (wx, wy) => (wx - wy) * TW2 - view.x;
  const PY = (wx, wy, wz) => (wx + wy) * TH2 - wz * ZS * ZK - view.y;

  R.screenToMapF = function (s, sx, sy) {
    setScale();
    const a = (sx + view.x) / TW2, b = (sy + view.y) / TH2;
    return unrotF(s, (a + b) / 2, (b - a) / 2);
  };
  R.screenToTile = function (sx, sy) {
    const m = R.screenToMapF(S, sx, sy);
    return { x: Math.floor(m[0]), y: Math.floor(m[1]) };
  };
  R.mapToScreen = function (mx, my) {
    setScale();
    const [wx, wy] = rotF(S, mx, my);
    return { x: (wx - wy) * TW2 - view.x, y: (wx + wy) * TH2 - view.y };
  };
  R.centerOn = function (mx, my) {
    if (!S) return;
    setScale();
    const [wx, wy] = rotF(S, mx, my);
    view.x = (wx - wy) * TW2 - R.cw / 2;
    view.y = (wx + wy) * TH2 - R.ch / 2;
  };
  R.getCenter = function () { return S ? R.screenToMapF(S, R.cw / 2, R.ch / 2) : [0, 0]; };
  R.zoomAt = function (sx, sy, f) {
    if (!S) return;
    const m = R.screenToMapF(S, sx, sy);
    view.ts = SC.clamp(view.ts * f, R.MIN_TS, R.MAX_TS);
    setScale();
    const [wx, wy] = rotF(S, m[0], m[1]);
    view.x = (wx - wy) * TW2 - sx;
    view.y = (wx + wy) * TH2 - sy;
  };
  R.clampView = function (s) {
    S = s;
    const c = R.screenToMapF(s, R.cw / 2, R.ch / 2);
    const cx = SC.clamp(c[0], 0, s.W), cy = SC.clamp(c[1], 0, s.H);
    if (cx !== c[0] || cy !== c[1]) R.centerOn(cx, cy);
  };
  R.setState = function (s) { S = s; groundKey=""; };
  R.rotate = function (dir) {
    if (!S) return;
    const c = R.getCenter();
    R.rot = (R.rot + dir + 4) % 4;
    R.centerOn(c[0], c[1]);
  };
  R.debugAgents = s => agentsOf.get(s); // nur für Tests
  R.viewportCorners = function (s) {
    return [[0, 0], [R.cw, 0], [R.cw, R.ch], [0, R.ch]].map(p => R.screenToMapF(s, p[0], p[1]));
  };

  // ---------- Farben (mit Helligkeit und Nacht-Tönung) ----------
  const parsed = new Map(), tintLevels = [];
  for (let k = 0; k <= 8; k++) tintLevels.push(new Map());
  function rgbOf(c) {
    let v = parsed.get(c);
    if (v) return v;
    if (c[0] === '#') { const n = parseInt(c.slice(1), 16); v = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
    else { const m = c.match(/[\d.]+/g); v = [+m[0], +m[1], +m[2]]; }
    parsed.set(c, v);
    return v;
  }
  function col(c, f) {
    const k = f || 1, lvl = tintLevels[NL];
    let byF = lvl.get(c);
    if (!byF) { byF = new Map(); lvl.set(c, byF); }
    let o = byF.get(k);
    if (o) return o;
    if (byF.size > 64) byF.clear(); // Schutz vor unbegrenztem Wachstum bei vielen Helligkeitswerten
    const v = rgbOf(c), n = NL / 8 * 0.82;
    const r = Math.min(255, v[0] * k) * (1 - 0.72 * n), g = Math.min(255, v[1] * k) * (1 - 0.63 * n), b = Math.min(255, v[2] * k) * (1 - 0.42 * n) + 16 * n;
    o = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
    byF.set(k, o);
    return o;
  }
  const GRASS = ['#69a644', '#6dab47', '#72b04a', '#76b44d', '#7bb850', '#80bc54', '#86bf58', '#8cc25c'];
  const WATER = ['#3079c2', '#57a8e2', '#4596da', '#3a88d0', '#3079c2'];
  const GRASS_W = ['#dfe6ec', '#e3e9ef', '#e6ecf1', '#e9eef3', '#ecf0f4', '#eef2f6', '#f0f4f7', '#f2f5f8'];
  const GRASS_S = ['#6cae45', '#71b348', '#76b84c', '#7bbc4f', '#80c053', '#86c457', '#8bc75b', '#91ca5f'];
  const GRASS_A = ['#8b9a48', '#91a04b', '#97a54e', '#9caa52', '#a2ae56', '#a8b25a', '#acb55e', '#b1b962'];
  const grassOf = tone => (SEASON === 0 ? GRASS_W : SEASON === 1 ? GRASS_S : SEASON === 3 ? GRASS_A : GRASS)[tone];
  const SNOW = '#eef2f6';
  // Dachfarbe: im Winter verschneit (nur echte Dächer, nicht Autos oder Container)
  const roofCol = (c, z) => (SEASON === 0 && z > 0.2 ? SNOW : c);
  const AUTUMN = ['#d9822b', '#c0392b', '#e5a823', '#b5651d', '#9c8a2b'];
  const BLOSSOM = ['#f2a7c3', '#f7e3ec', '#eeb5cf'];
  const SAND = '#dccf9a';
  const TREE = ['#2f7d38', '#3b8e3f', '#2b7033', '#469a43'];
  const PINE = ['#1f5b33', '#256a39', '#1b5230'];
  const R_ROOFS = ['#b9533c', '#94563a', '#a63d3d', '#646a78', '#b06d36', '#7a4f8a', '#4f6f7f'];
  const R_WALLS = ['#efe2c8', '#e6d2ae', '#dcd6cc', '#f4ebdb', '#e8cfc0', '#d9dfe2'];
  const GLASS = ['#5d8fc4', '#4aa0b0', '#7d86c4', '#3f74aa', '#6ea3c9', '#56899a'];
  const C_WALL = ['#d7dde4', '#e2dccf', '#cdd8d6', '#d8d2dc'];
  const I_WALL = ['#a8a196', '#9c9fa3', '#b3a080', '#8f9aa0'];
  const CARS = ['#e74c3c', '#f1c40f', '#ecf0f1', '#3498db', '#2c3e50', '#e67e22', '#9b59b6', '#95a5a6'];
  const BOXES = ['#c0392b', '#2980b9', '#27ae60', '#e67e22', '#8e44ad'];
  const LIT = '#ffe9a0', LIT2 = '#ffd27a';

  // ---------- Gelände-Cache (pro Spielstand) ----------
  const gfxCache = new WeakMap();
  function smooth(x, y, cell, seed) {
    const gx = x / cell, gy = y / cell, ix = Math.floor(gx), iy = Math.floor(gy);
    let fx = gx - ix, fy = gy - iy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const h = (a, b) => SC.hash((a * 73856093) ^ (b * 19349663) ^ seed);
    const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function gfx(s) {
    let g = gfxCache.get(s);
    if (g) return g;
    const { W, H, N } = s;
    g = { tone: new Uint8Array(N), wdist: new Uint8Array(N), pine: new Uint8Array(N), prev: Uint8Array.from(s.lvl), prevKind: Uint8Array.from(s.kind), prevTer: Uint8Array.from(s.terrain), prevStreet:s.street.slice(), born: new Float64Array(N), rev: 0 };
    const q = [];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const v = smooth(x, y, 7, 11) * 0.65 + smooth(x, y, 3, 29) * 0.3 + (SC.hash(i) - 0.5) * 0.14;
        g.tone[i] = SC.clamp((v * 8) | 0, 0, 7);
        g.pine[i] = smooth(x, y, 9, 57) + (SC.hash(i * 5) - 0.5) * 0.3 > 0.56 ? 1 : 0;
        if (s.terrain[i] === T.WATER) {
          let shore = false;
          for (let dy = -1; dy <= 1 && !shore; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const xx = x + dx, yy = y + dy;
              if (xx >= 0 && yy >= 0 && xx < W && yy < H && s.terrain[yy * W + xx] !== T.WATER) { shore = true; break; }
            }
          if (shore) { g.wdist[i] = 1; q.push(i); }
        }
      }
    for (let h = 0; h < q.length; h++) {
      const i = q[h], d = g.wdist[i];
      if (d >= 4) continue;
      const x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of DIRS) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const j = yy * W + xx;
        if (s.terrain[j] === T.WATER && !g.wdist[j]) { g.wdist[j] = d + 1; q.push(j); }
      }
    }
    gfxCache.set(s, g);
    return g;
  }

  // ---------- Grundformen ----------
  function quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, c, f) {
    ctx.fillStyle = col(c, f);
    ctx.beginPath();
    ctx.moveTo(PX(ax, ay), PY(ax, ay, az));
    ctx.lineTo(PX(bx, by), PY(bx, by, bz));
    ctx.lineTo(PX(cx, cy), PY(cx, cy, cz));
    ctx.lineTo(PX(dx, dy), PY(dx, dy, dz));
    ctx.closePath();
    ctx.fill();
  }
  // wie quad, aber mit fertiger Farbe (Lichter, Transparenz) – ohne Nacht-Tönung
  function quadRaw(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, style) {
    ctx.fillStyle = style;
    ctx.beginPath();
    ctx.moveTo(PX(ax, ay), PY(ax, ay, az));
    ctx.lineTo(PX(bx, by), PY(bx, by, bz));
    ctx.lineTo(PX(cx, cy), PY(cx, cy, cz));
    ctx.lineTo(PX(dx, dy), PY(dx, dy, dz));
    ctx.closePath();
    ctx.fill();
  }
  function flat(wx, wy, w, d, z, c, f) { quad(wx, wy, z, wx + w, wy, z, wx + w, wy + d, z, wx, wy + d, z, c, f); }
  function flatRaw(wx, wy, w, d, z, style) { quadRaw(wx, wy, z, wx + w, wy, z, wx + w, wy + d, z, wx, wy + d, z, style); }
  function tri(ax, ay, az, bx, by, bz, cx, cy, cz, c, f) {
    ctx.fillStyle = col(c, f);
    ctx.beginPath();
    ctx.moveTo(PX(ax, ay), PY(ax, ay, az)); ctx.lineTo(PX(bx, by), PY(bx, by, bz)); ctx.lineTo(PX(cx, cy), PY(cx, cy, cz));
    ctx.closePath(); ctx.fill();
  }
  function line(ax, ay, az, bx, by, bz, c, w) {
    ctx.strokeStyle = col(c); ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(PX(ax, ay), PY(ax, ay, az)); ctx.lineTo(PX(bx, by), PY(bx, by, bz)); ctx.stroke();
  }
  function shadow(wx, wy, w, d, h) {
    const a = 0.2 * (1 - NIGHT * 0.9) * ctx.globalAlpha;
    if (a < 0.03) return;
    const l = Math.min(h*ZK*(.35+Math.abs(SUN)*.87),2.25);
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = a;
    quadRaw(wx + w * 0.3, wy, 0.01, wx + w + l, wy - l * (.25+SUN*.72), 0.01, wx + w + l, wy + d - l * (.25+SUN*.72), 0.01, wx + w * 0.3, wy + d, 0.01, '#000');
    ctx.globalAlpha = ga;
  }
  // Quader: Dach sowie linke (+y) und rechte (+x) Wand, mit Schatten und dunkler Sockelkante
  function box(wx, wy, w, d, z0, h, top, wall, noShadow) {
    const z1 = z0 + h;
    if (!noShadow && z0 === 0) shadow(wx, wy, w, d, h);
    quad(wx + w, wy, z0, wx + w, wy + d, z0, wx + w, wy + d, z1, wx + w, wy, z1, wall, 0.7);
    quad(wx, wy + d, z0, wx + w, wy + d, z0, wx + w, wy + d, z1, wx, wy + d, z1, wall, 0.92);
    if (D2 && z0 === 0 && h > 0.15) {
      const b = Math.min(0.07, h * 0.2);
      quadRaw(wx + w, wy, 0, wx + w, wy + d, 0, wx + w, wy + d, b, wx + w, wy, b, 'rgba(0,0,0,0.16)');
      quadRaw(wx, wy + d, 0, wx + w, wy + d, 0, wx + w, wy + d, b, wx, wy + d, b, 'rgba(0,0,0,0.13)');
    }
    quad(wx, wy, z1, wx + w, wy, z1, wx + w, wy + d, z1, wx, wy + d, z1, roofCol(top, z1), 1.05);
  }
  // Flachdach mit Attika (umlaufender Rand)
  function roofBox(wx, wy, w, d, z0, h, top, wall, noShadow) {
    box(wx, wy, w, d, z0, h, wall, wall, noShadow);
    if (D1) { const e = Math.min(0.05, w * 0.12); flat(wx + e, wy + e, w - 2 * e, d - 2 * e, z0 + h + 0.001, roofCol(top, z0 + h), 0.98); }
    else flat(wx, wy, w, d, z0 + h + 0.001, roofCol(top, z0 + h));
  }
  // Einzelfenster auf beiden sichtbaren Wänden
  function windows(wx, wy, w, d, z0, h, glass, floorH, seed) {
    if (TW2 < 12) return;
    if (!D2) { bandsLite(wx, wy, w, d, z0, h, glass, floorH, seed); return; }
    const rows = Math.max(1, Math.floor(h / floorH));
    const dens = 4.4;
    const colsL = Math.max(1, Math.round(w * dens)), colsR = Math.max(1, Math.round(d * dens));
    const fh = h / rows, pLit = NIGHT > 0.3 ? 0.5 : 0;
    for (let r = 0; r < rows; r++) {
      const za = z0 + fh * r + fh * 0.3, zb = z0 + fh * r + fh * 0.74;
      for (let c = 0; c < colsL; c++) {
        const u0 = wx + w * (c + 0.22) / colsL, u1 = wx + w * (c + 0.78) / colsL;
        if (pLit && SC.hash(seed + r * 31 + c) < pLit) quadRaw(u0, wy + d, za, u1, wy + d, za, u1, wy + d, zb, u0, wy + d, zb, LIT);
        else quad(u0, wy + d, za, u1, wy + d, za, u1, wy + d, zb, u0, wy + d, zb, glass, 0.95);
      }
      for (let c = 0; c < colsR; c++) {
        const v0 = wy + d * (c + 0.22) / colsR, v1 = wy + d * (c + 0.78) / colsR;
        if (pLit && SC.hash(seed + r * 17 + c + 99) < pLit) quadRaw(wx + w, v0, za, wx + w, v1, za, wx + w, v1, zb, wx + w, v0, zb, LIT2);
        else quad(wx + w, v0, za, wx + w, v1, za, wx + w, v1, zb, wx + w, v0, zb, glass, 0.68);
      }
    }
  }
  // Vereinfachte Fenster für kleine Zoomstufen: ein Band je Geschoss und Wand
  function bandsLite(wx, wy, w, d, z0, h, glass, floorH, seed) {
    const rows = Math.max(1, Math.floor(h / floorH)), fh = h / rows, e = 0.05, lit = NIGHT > 0.3;
    for (let r = 0; r < rows; r++) {
      const za = z0 + fh * r + fh * 0.3, zb = z0 + fh * r + fh * 0.74;
      if (lit && SC.hash(seed + r * 31) < 0.45) quadRaw(wx + e, wy + d, za, wx + w - e, wy + d, za, wx + w - e, wy + d, zb, wx + e, wy + d, zb, LIT);
      else quad(wx + e, wy + d, za, wx + w - e, wy + d, za, wx + w - e, wy + d, zb, wx + e, wy + d, zb, glass, 0.95);
      if (lit && SC.hash(seed + r * 17 + 99) < 0.45) quadRaw(wx + w, wy + e, za, wx + w, wy + d - e, za, wx + w, wy + d - e, zb, wx + w, wy + e, zb, LIT2);
      else quad(wx + w, wy + e, za, wx + w, wy + d - e, za, wx + w, wy + d - e, zb, wx + w, wy + e, zb, glass, 0.68);
    }
  }
  // Glasfassade: durchgehende Fensterbänder je Geschoss, Spiegelung am Tag, einzelne erleuchtete Büros bei Nacht
  function bands(wx, wy, w, d, z0, h, glass, floorH, seed) {
    if (TW2 < 9) return;
    const rows = Math.max(1, Math.floor(h / floorH)), fh = h / rows, e = 0.03;
    for (let r = 0; r < rows; r++) {
      const za = z0 + fh * r + fh * 0.22, zb = z0 + fh * r + fh * 0.82;
      quad(wx + e, wy + d, za, wx + w - e, wy + d, za, wx + w - e, wy + d, zb, wx + e, wy + d, zb, glass, 1.0);
      quad(wx + w, wy + e, za, wx + w, wy + d - e, za, wx + w, wy + d - e, zb, wx + w, wy + e, zb, glass, 0.7);
      if (NIGHT > 0.3 && D1) {
        for (let k = 0; k < 2; k++) {
          const a = SC.hash(seed + r * 13 + k * 7);
          if (a < 0.6) { const u = wx + e + (w - 2 * e - 0.14) * SC.hash(seed + r * 5 + k); quadRaw(u, wy + d, za, u + 0.14, wy + d, za, u + 0.14, wy + d, zb, u, wy + d, zb, LIT); }
          if (a > 0.45) { const v = wy + e + (d - 2 * e - 0.14) * SC.hash(seed + r * 3 + k + 50); quadRaw(wx + w, v, za, wx + w, v + 0.14, za, wx + w, v + 0.14, zb, wx + w, v, zb, LIT2); }
        }
      }
    }
    if (D1 && NIGHT < 0.5) {
      ctx.globalAlpha *= 0.14 * (1 - NIGHT * 2);
      quadRaw(wx + w * 0.1, wy + d, z0 + h, wx + w * 0.42, wy + d, z0 + h, wx + w * 0.86, wy + d, z0, wx + w * 0.54, wy + d, z0, '#fff');
      ctx.globalAlpha /= 0.14 * (1 - NIGHT * 2);
    }
  }
  // Haus mit Satteldach; alongX: First verläuft entlang x
  function gable(wx, wy, w, d, h, rh, roof, wall, alongX) {
    shadow(wx, wy, w, d, h + rh);
    roof = roofCol(roof, h);
    const zr = h + rh;
    quad(wx + w, wy, 0, wx + w, wy + d, 0, wx + w, wy + d, h, wx + w, wy, h, wall, 0.7);
    quad(wx, wy + d, 0, wx + w, wy + d, 0, wx + w, wy + d, h, wx, wy + d, h, wall, 0.92);
    if (alongX) {
      const my = wy + d / 2;
      tri(wx + w, wy, h, wx + w, wy + d, h, wx + w, my, zr, wall, 0.7);
      quad(wx, wy, h, wx + w, wy, h, wx + w, my, zr, wx, my, zr, roof, 1.1);
      quad(wx, wy + d, h, wx + w, wy + d, h, wx + w, my, zr, wx, my, zr, roof, 0.86);
    } else {
      const mx = wx + w / 2;
      tri(wx, wy + d, h, wx + w, wy + d, h, mx, wy + d, zr, wall, 0.92);
      quad(wx, wy, h, wx, wy + d, h, mx, wy + d, zr, mx, wy, zr, roof, 1.1);
      quad(wx + w, wy, h, wx + w, wy + d, h, mx, wy + d, zr, mx, wy, zr, roof, 0.78);
    }
    if (TW2 >= 14) {
      // Tür und Fenster an der linken Wand
      quad(wx + w * 0.42, wy + d, 0, wx + w * 0.58, wy + d, 0, wx + w * 0.58, wy + d, h * 0.62, wx + w * 0.42, wy + d, h * 0.62, '#6b4b32');
      const lit = NIGHT > 0.3 && SC.hash((wx * 31 + wy * 17) | 0) < 0.7;
      const wq = (u0, u1) => (lit ? quadRaw(u0, wy + d, h * 0.35, u1, wy + d, h * 0.35, u1, wy + d, h * 0.75, u0, wy + d, h * 0.75, LIT)
        : quad(u0, wy + d, h * 0.35, u1, wy + d, h * 0.35, u1, wy + d, h * 0.75, u0, wy + d, h * 0.75, '#6d88a6'));
      wq(wx + w * 0.12, wx + w * 0.3); wq(wx + w * 0.7, wx + w * 0.88);
      const lit2 = NIGHT > 0.3 && SC.hash((wx * 13 + wy * 41) | 0) < 0.6;
      if (lit2) quadRaw(wx + w, wy + d * 0.3, h * 0.35, wx + w, wy + d * 0.7, h * 0.35, wx + w, wy + d * 0.7, h * 0.75, wx + w, wy + d * 0.3, h * 0.75, LIT2);
      else quad(wx + w, wy + d * 0.3, h * 0.35, wx + w, wy + d * 0.7, h * 0.35, wx + w, wy + d * 0.7, h * 0.75, wx + w, wy + d * 0.3, h * 0.75, '#6d88a6', 0.75);
    }
  }
  function pyramid(wx, wy, w, d, z, h, color) {
    color = roofCol(color, z);
    const ax = wx + w / 2, ay = wy + d / 2, az = z + h;
    tri(wx, wy, z, wx, wy + d, z, ax, ay, az, color, 1.08);
    tri(wx, wy + d, z, wx + w, wy + d, z, ax, ay, az, color, 0.95);
    tri(wx + w, wy, z, wx + w, wy + d, z, ax, ay, az, color, 0.7);
  }
  // Zylinder (Tank, Silo, Schornstein)
  function cyl(cx, cy, r, z0, h, top, wall) {
    const x = PX(cx, cy), yb = PY(cx, cy, z0), yt = PY(cx, cy, z0 + h), rx = r * TW2 * 1.414, ry = r * TH2 * 1.414;
    ctx.fillStyle = col(wall, 0.95);
    ctx.beginPath(); ctx.ellipse(x, yb, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(x - rx, yt, rx * 2, yb - yt);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(x, yt, rx, yb - yt);
    ctx.beginPath(); ctx.ellipse(x, yb, rx, ry, 0, 0, Math.PI / 2); ctx.lineTo(x, yb); ctx.fill();
    ctx.fillStyle = col(top, 1.05);
    ctx.beginPath(); ctx.ellipse(x, yt, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  }
  function circleAt(wx, wy, wz, r, c, f) {
    ctx.fillStyle = col(c, f);
    ctx.beginPath(); ctx.arc(PX(wx, wy), PY(wx, wy, wz), r, 0, Math.PI * 2); ctx.fill();
  }
  function ellipseAt(wx, wy, wz, r, c, f) {
    ctx.fillStyle = col(c, f);
    ctx.beginPath(); ctx.ellipse(PX(wx, wy), PY(wx, wy, wz), r * TW2 * 1.414, r * TH2 * 1.414, 0, 0, Math.PI * 2); ctx.fill();
  }
  function smallTree(wx, wy, size, kind, seed) {
    const r = TW2 * size, h = size * 1.5;
    if (D1 && NIGHT < 0.8) {
      ctx.fillStyle = 'rgba(0,0,0,' + (0.18 * (1 - NIGHT)).toFixed(3) + ')';
      ctx.beginPath(); ctx.ellipse(PX(wx + 0.1, wy), PY(wx + 0.1, wy, 0), r * 0.9, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    }
    const x = PX(wx, wy), yb = PY(wx, wy, 0);
    if (kind) {
      const c = PINE[seed % 3], top = PY(wx, wy, h * 1.9);
      ctx.fillStyle = col('#5b3e24'); ctx.fillRect(x - r * 0.1, PY(wx, wy, h * 0.4), r * 0.2, yb - PY(wx, wy, h * 0.4));
      for (let k = 0; k < 3; k++) {
        const y0 = yb - (yb - top) * (0.18 + k * 0.24), y1 = yb - (yb - top) * (0.58 + k * 0.21), hw = r * (0.95 - k * 0.24);
        ctx.fillStyle = col(c, 0.85 + k * 0.12);
        ctx.beginPath(); ctx.moveTo(x - hw, y0); ctx.lineTo(x + hw, y0); ctx.lineTo(x, y1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x + hw, y0); ctx.lineTo(x, y1); ctx.closePath(); ctx.fill();
        if (SEASON === 0) {
          // Schnee auf den Zweigen
          const ys = y1 + (y0 - y1) * 0.42;
          ctx.fillStyle = col(SNOW);
          ctx.beginPath(); ctx.moveTo(x - hw * 0.58, ys); ctx.lineTo(x + hw * 0.3, ys); ctx.lineTo(x, y1); ctx.closePath(); ctx.fill();
        }
      }
    } else {
      const cy = PY(wx, wy, h);
      ctx.strokeStyle = col('#5b3e24'); ctx.lineWidth = Math.max(1, r * 0.22);
      ctx.beginPath(); ctx.moveTo(x, yb); ctx.lineTo(x, cy); ctx.stroke();
      if (SEASON === 0) {
        // kahler Laubbaum mit etwas Schnee
        ctx.lineWidth = Math.max(0.8, r * 0.1);
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = -Math.PI / 2 + (k - 1.5) * 0.55, l = r * (0.75 + 0.25 * ((seed + k) % 2));
          ctx.moveTo(x, cy + r * 0.25); ctx.lineTo(x + Math.cos(a) * l, cy + r * 0.25 + Math.sin(a) * l);
        }
        ctx.stroke();
        if (D1) { ctx.fillStyle = col(SNOW); ctx.beginPath(); ctx.ellipse(x, cy - r * 0.35, r * 0.45, r * 0.16, 0, 0, Math.PI * 2); ctx.fill(); }
        return;
      }
      const c = SEASON === 3 ? AUTUMN[seed % 5] : SEASON === 1 && seed % 3 === 0 ? BLOSSOM[seed % 3] : TREE[seed % 4];
      ctx.fillStyle = col(c, 0.78); ctx.beginPath(); ctx.arc(x + r * 0.16, cy + r * 0.12, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col(c); ctx.beginPath(); ctx.arc(x - r * 0.1, cy - r * 0.15, r * 0.84, 0, Math.PI * 2); ctx.fill();
      if (D1) { ctx.fillStyle = col(c, 1.22); ctx.beginPath(); ctx.arc(x - r * 0.3, cy - r * 0.38, r * 0.42, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  function smoke(wx, wy, wz, t, seed, big) {
    if (!D1) return;
    const x = PX(wx, wy), y = PY(wx, wy, wz), u = TW2 / 16, g = Math.round(215 - 120 * NIGHT);
    for (let k = 0; k < 5; k++) {
      const ph = (t * 0.00028 + seed * 0.013 + k / 5) % 1;
      const r = u * (big ? 2.4 : 1.5) * (0.6 + ph * 2.6);
      ctx.fillStyle = 'rgba(' + g + ',' + g + ',' + g + ',' + (0.5 * (1 - ph)).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(x + ph * u * 14 + Math.sin(ph * 6 + k) * u, y - ph * u * (big ? 30 : 20), r, 0, Math.PI * 2); ctx.fill();
    }
  }
  function bolt(cx, cy, sz) {
    ctx.fillStyle = '#ffd400'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + sz * 0.15, cy - sz * 0.6); ctx.lineTo(cx - sz * 0.35, cy + sz * 0.1);
    ctx.lineTo(cx - sz * 0.02, cy + sz * 0.1); ctx.lineTo(cx - sz * 0.15, cy + sz * 0.6);
    ctx.lineTo(cx + sz * 0.35, cy - sz * 0.1); ctx.lineTo(cx + sz * 0.02, cy - sz * 0.1);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // Lichtschein bei Nacht (wird am Ende additiv gezeichnet)
  const glows = [];
  let glowSprite = null;
  function glow(wx, wy, wz, r, a, flatten) {
    if (NIGHT < 0.25) return;
    glows.push(PX(wx, wy), PY(wx, wy, wz), r * TW2, r * TW2 * (flatten || 1), a);
  }
  function drawGlows() {
    if (!glows.length) return;
    if (!glowSprite) {
      glowSprite = document.createElement('canvas'); glowSprite.width = glowSprite.height = 64;
      const g = glowSprite.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,238,180,0.95)'); gr.addColorStop(0.3, 'rgba(255,214,130,0.4)'); gr.addColorStop(1, 'rgba(255,200,100,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    }
    ctx.globalCompositeOperation = 'lighter';
    const k = Math.min(1, (NIGHT - 0.25) / 0.4);
    for (let i = 0; i < glows.length; i += 5) {
      ctx.globalAlpha = glows[i + 4] * k;
      ctx.drawImage(glowSprite, glows[i] - glows[i + 2], glows[i + 1] - glows[i + 3], glows[i + 2] * 2, glows[i + 3] * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    glows.length = 0;
  }

  // ---------- Boden ----------
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function roadAt(s, x, y) { return x >= 0 && y >= 0 && x < s.W && y < s.H && SC.isRoad(s.kind[y * s.W + x]); }
  function condAt(s, x, y) { return x >= 0 && y >= 0 && x < s.W && y < s.H && SC.isConductor(s.kind[y * s.W + x]); }
  function terAt(s, x, y) { return x >= 0 && y >= 0 && x < s.W && y < s.H ? s.terrain[y * s.W + x] : -1; }
  // Seiten in gedrehten lokalen Koordinaten: 0:-x 1:+x 2:-y 3:+y
  function sideOf(dx, dy) { const [a, b] = rotDelta(dx, dy); return a < 0 ? 0 : a > 0 ? 1 : b < 0 ? 2 : 3; }
  function strip(rx, ry, side, wd, z, c, f, raw) {
    const fn = raw ? flatRaw : flat;
    if (side === 0) fn(rx, ry, wd, 1, z, c, f);
    else if (side === 1) fn(rx + 1 - wd, ry, wd, 1, z, c, f);
    else if (side === 2) fn(rx, ry, 1, wd, z, c, f);
    else fn(rx, ry + 1 - wd, 1, wd, z, c, f);
  }
  function roadConn(s, x, y) {
    const conn = [false, false, false, false];
    for (const [dx, dy] of DIRS) if (roadAt(s, x + dx, y + dy)) conn[sideOf(dx, dy)] = true;
    return conn;
  }

  function drawRoad(s, x, y, rx, ry) {
    const water = s.terrain[y * s.W + x] === T.WATER;
    const conn = roadConn(s, x, y), n = conn[0] + conn[1] + conn[2] + conn[3];
    const z = water ? 0.18 : 0.004, m = s.street[y*s.W+x]===2?.06:.14, A = SEASON===0?'#697585':WET ? '#383c42' : '#4b4f55';
    if (water) {
      box(rx + 0.42, ry + 0.42, 0.16, 0.16, -0.25, 0.43, '#8a8a85', '#8a8a85', true);
      quad(rx + 1, ry, z - 0.05, rx + 1, ry + 1, z - 0.05, rx + 1, ry + 1, z, rx + 1, ry, z, '#8f897e', 0.7);
      quad(rx, ry + 1, z - 0.05, rx + 1, ry + 1, z - 0.05, rx + 1, ry + 1, z, rx, ry + 1, z, '#8f897e', 0.9);
    }
    if (TW2 < 7) { flat(rx, ry, 1, 1, z, A); return; }
    flat(rx, ry, 1, 1, z, water ? '#c2bcb0' : SEASON === 0 ? '#d9dee2' : WET ? '#9a9c98' : '#b7b9b4');           // Gehsteig / Brückenrand
    const z1 = z + 0.001;
    flat(rx + m, ry + m, 1 - 2 * m, 1 - 2 * m, z1, A);
    if (conn[0]) flat(rx, ry + m, m, 1 - 2 * m, z1, A);
    if (conn[1]) flat(rx + 1 - m, ry + m, m, 1 - 2 * m, z1, A);
    if (conn[2]) flat(rx + m, ry, 1 - 2 * m, m, z1, A);
    if (conn[3]) flat(rx + m, ry + 1 - m, 1 - 2 * m, m, z1, A);
    if (water && D1) {
      const rh = 0.1;
      if (!conn[1]) quad(rx + 1, ry, z, rx + 1, ry + 1, z, rx + 1, ry + 1, z + rh, rx + 1, ry, z + rh, '#c9c3b8');
      if (!conn[3]) quad(rx, ry + 1, z, rx + 1, ry + 1, z, rx + 1, ry + 1, z + rh, rx, ry + 1, z + rh, '#ddd7cc');
    }
    if (WET && D1) flatRaw(rx + 0.3 + SC.hash(x * 7 + y) * 0.3, ry + 0.3 + SC.hash(x + y * 5) * 0.3, 0.16, 0.1, z1 + 0.0005, 'rgba(170,195,225,0.25)'); // Pfütze
    if (TW2 < 12) return;
    const z2 = z + 0.002, lw = 0.03, Y = '#e9d27a', Wt = '#e6e6e2';
    const alongX = (conn[0] || conn[1]) && !(conn[2] || conn[3]), alongY = (conn[2] || conn[3]) && !(conn[0] || conn[1]);
    if (alongX) { flat(rx + 0.08, ry + 0.5 - lw / 2, 0.3, lw, z2, Y); flat(rx + 0.62, ry + 0.5 - lw / 2, 0.3, lw, z2, Y); }
    else if (alongY) { flat(rx + 0.5 - lw / 2, ry + 0.08, lw, 0.3, z2, Y); flat(rx + 0.5 - lw / 2, ry + 0.62, lw, 0.3, z2, Y); }
    else if (n >= 3 && D2) {
      // Zebrastreifen auf jedem Arm der Kreuzung
      for (let k = 0; k < 4; k++) {
        const o = m + 0.05 + k * 0.165;
        if (conn[0]) flat(rx + 0.02, ry + o, 0.1, 0.08, z2, Wt);
        if (conn[1]) flat(rx + 0.88, ry + o, 0.1, 0.08, z2, Wt);
        if (conn[2]) flat(rx + o, ry + 0.02, 0.08, 0.1, z2, Wt);
        if (conn[3]) flat(rx + o, ry + 0.88, 0.08, 0.1, z2, Wt);
      }
    }
  }

  function drawGround(s, g, i, x, y, rx, ry, t) {
    const ter = s.terrain[i], k = s.kind[i];
    if (ter === T.WATER) {
      const wd = g.wdist[i];
      flat(rx, ry, 1, 1, 0, WATER[wd], SC.hash(i) > 0.5 ? 1 : 0.98);
      if (TW2 >= 9) {
        const ph = Math.sin(t * 0.0012 + x * 0.9 + y * 0.7);
        if (ph > 0.35) flat(rx + 0.2 + ph * 0.1, ry + 0.3 + SC.hash(i * 3) * 0.3, 0.42, 0.05, 0.002, '#8cc4ee');
        // Gebrochene Reflexe gegenüberliegender Uferkanten.
        if(wd>0 && wd<=3){
          const [mx,my]=unrotF(s,rx+.5-wd,ry+.5-wd);
          if(mx>=0&&my>=0&&mx<s.W&&my<s.H){
            const j=Math.floor(my)*s.W+Math.floor(mx);
            if((s.kind[j]===K.BUILDING||s.kind[j]===K.ZONE)&&s.lvl[j]){
              for(let d=0;d<6;d++){
                const v=d*.135, u=.03+.08*Math.sin(i+d+t*.002);
                flatRaw(rx+v+u,ry+v,.21,.13,.004,NIGHT>.35&&s.powered[j]&&d%2?'rgba(255,215,132,.48)':'rgba(34,63,93,.31)');
              }
            }
          }
        }
        if (wd === 1) {
          // Brandung am Ufer
          const a = (0.35 + 0.2 * Math.sin(t * 0.002 + i)) * (1 - NIGHT * 0.6);
          for (const [dx, dy] of DIRS) {
            const tn = terAt(s, x + dx, y + dy);
            if (tn !== T.WATER && tn !== -1) strip(rx, ry, sideOf(dx, dy), 0.09, 0.003, 'rgba(255,255,255,' + a.toFixed(3) + ')', 1, true);
          }
        }
      }
    } else {
      let c = grassOf(g.tone[i]), f = 1;
      if (k === K.ZONE && s.lvl[i] > 0 && s.zone[i] !== 1) c = s.zone[i] === 2 ? '#bcbfc1' : '#a8a296';
      else if (k === K.BUILDING) {
        const bt = SC.BTYPES[s.lvl[i]];
        c = bt && (SC.service(bt)==='park' || bt.key === 'wind' || bt.key === 'lighthouse') ? (SEASON === 0 ? SNOW : '#86c45a') : bt && bt.key === 'solar' ? (SEASON === 0 ? SNOW : '#7fb657') : bt && bt.key === 'coal' ? '#8f8c84' : '#c0bfb7';
      } else if (k === K.RUBBLE) c = '#8a7660';
      else if (k === K.EMPTY && ter === T.TREES) f = 0.93;
      flat(rx, ry, 1, 1, 0, c, f);
      if (k === K.EMPTY && TW2 >= 7) {
        // Sandstrand an Wasserkanten
        for (const [dx, dy] of DIRS) if (terAt(s, x + dx, y + dy) === T.WATER) strip(rx, ry, sideOf(dx, dy), 0.3, 0.001, SAND, SC.hash(i * 7) > 0.5 ? 1 : 0.96);
      }
    }
    if (SC.isRoad(k)) drawRoad(s, x, y, rx, ry);
    else if (k === K.ZONE) {
      const z = s.zone[i];
      if (s.lvl[i] === 0) {
        ctx.globalAlpha *= 0.3;
        flat(rx, ry, 1, 1, 0.001, SC.ZONE_COLORS[z]);
        ctx.globalAlpha /= 0.3;
        if (TW2 >= 8) {
          const m = 0.12, b = 0.05, c = SC.ZONE_COLORS[z];
          flat(rx + m, ry + m, 1 - 2 * m, b, 0.002, c); flat(rx + m, ry + 1 - m - b, 1 - 2 * m, b, 0.002, c);
          flat(rx + m, ry + m, b, 1 - 2 * m, 0.002, c); flat(rx + 1 - m - b, ry + m, b, 1 - 2 * m, 0.002, c);
        }
      }
    } else if (k === K.RUBBLE && D1) {
      for (let q = 0; q < 4; q++) box(rx + 0.15 + SC.hash(i * 5 + q) * 0.6, ry + 0.15 + SC.hash(i * 7 + q) * 0.6, 0.12, 0.1, 0, 0.06, '#7a7066', '#6b6157', true);
    }
  }

  // ---------- Objekte ----------
  function drawTrees(g, i, rx, ry) {
    if (TW2 < 6) { flat(rx + 0.1, ry + 0.1, 0.8, 0.8, 0.01, g.pine[i] ? PINE[0] : TREE[0]); return; }
    const n = 2 + ((SC.hash(i) * 3) | 0);
    const pts = [];
    for (let k = 0; k < n; k++) pts.push([0.18 + 0.64 * SC.hash(i * 7 + k), 0.18 + 0.64 * ((SC.hash(i * 13 + k * 3) + k / n) % 1), k]);
    pts.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]));
    for (const [u, v, k] of pts) {
      const pine = g.pine[i] ? SC.hash(i * 11 + k) < 0.85 : SC.hash(i * 11 + k) < 0.12;
      smallTree(rx + u, ry + v, 0.2 + 0.1 * SC.hash(i * 3 + k), pine ? 1 : 0, ((SC.hash(i * 17 + k) * 12) | 0));
    }
  }

  function drawWire(s, x, y, rx, ry) {
    const H = 0.8, cx = rx + 0.5, cy = ry + 0.5;
    line(cx, cy, 0, cx, cy, H, '#6d4c2f', Math.max(1, TW2 / 14));
    ctx.strokeStyle = col('#1e1e1e'); ctx.lineWidth = Math.max(0.7, TW2 / 30);
    ctx.beginPath();
    for (const [dx, dy] of DIRS) {
      if (!condAt(s, x + dx, y + dy)) continue;
      const [a, b] = rotDelta(dx, dy);
      ctx.moveTo(PX(cx, cy), PY(cx, cy, H));
      ctx.quadraticCurveTo(PX(cx + a * 0.25, cy + b * 0.25), PY(cx + a * 0.25, cy + b * 0.25, H - 0.1), PX(cx + a * 0.5, cy + b * 0.5), PY(cx + a * 0.5, cy + b * 0.5, H - 0.06));
    }
    ctx.stroke();
    flat(cx - 0.18, cy - 0.03, 0.36, 0.06, H, '#5a3d24');
  }

  function streetLife(s, i, x, y, z, t) {
    const type = s.street[i],
      dirs = roadConn(s, i % s.W, Math.floor(i / s.W));
    const across = dirs[0] || dirs[1];
    if (D1 && (type === 1 || (s.fx.trees && i % 3 === 0)) && s.terrain[i] !== T.WATER) {
      smallTree(x + 0.09, y + 0.09, 0.15, 0, i);
      smallTree(x + 0.91, y + 0.91, 0.13, 0, i + 3);
    }
    function lane(a, l, w, c) {
      if (across) flat(x, y + a, l, w, z, c);
      else flat(x + a, y, w, l, z, c);
    }
    if (type === 2) for (const a of [0.28, 0.71]) lane(a, 0.65, 0.025, '#edf4ed');
    if (type === 3) {
      lane(0.11, 1, 0.135, '#45ac8b');
      const p = (t * 0.0004 + i * 0.23) % 1;
      if (D2 && i % 3 === 0) {
        const a = x + (across ? p : 0.17),
          b = y + (across ? 0.17 : p);
        visitor(a, b, t, i);
        for (const k of [-0.055, 0.055]) circleAt(a + (across ? k : 0), b + (across ? 0 : k), 0.04, TW2 * 0.034, '#2c3542');
      }
    }
    if (SEASON === 0 && D1) {
      for (const a of [0.16, 0.34, 0.62, 0.8]) lane(a, 1, 0.043, '#939ea7');
    }
    if (s.fx.litter && i % 2)
      for (let k = 0; k < 3; k++) circleAt(x + 0.08 + k * 0.1, y + 0.91, 0.05, TW2 * 0.06, k === 0 ? '#88998a' : '#414453');
    if (s.effects.has('run') || s.effects.has('jubilee')) {
      for (let k = 0; k < 3; k++) {
        const p = (t * 0.00044 + k * 0.31) % 1;
        visitor(x + (across ? p : 0.34), y + (across ? 0.34 : p), t, k);
      }
    }
    if (D2 && s.civic.laws.includes('tickets') && i % 13 === 0) {
      box(x + 0.16, y + 0.04, 0.35, 0.13, 0, 0.24, '#1ea88c', '#6eb6b7');
      visitor(x + 0.52, y + 0.12, t, 7);
      visitor(x + 0.63, y + 0.12, t, 2);
    }
    if (D2 && dirs.filter(Boolean).length > 2) {
      line(x + 0.09, y + 0.91, z, x + 0.09, y + 0.91, z + 0.36, '#384049', 1.8);
      circleAt(x + 0.09, y + 0.91, z + 0.38, TW2 * 0.047, Math.floor(t / 3700 + i) % 2 ? '#ff5743' : '#65ef97', 1.7);
    }
  }
  function gathering(s, a, t) {
    const [u, v] = rotF(s, (a.tile % s.W) + 0.5, Math.floor(a.tile / s.W) + 0.5);
    const x = u - 0.5,
      y = v - 0.5;
    if (a.id === 'crash') {
      for (let k = 0; k < 4; k++)
        box(x + 0.18 + k * 0.18, y + 0.42, 0.18, 0.09, 0.04, 0.16, k % 2 ? '#ffffff' : '#e45739', k % 2 ? '#fff5df' : '#cc4e37');
      glow(u, v, 0.3, 0.65, 0.92);
    }
    if (a.id === 'concert' || a.id === 'cup') {
      const h = 1.1;
      for (let j = 0; j < 4; j++) {
        const left = u + j * 0.51;
        const cy = v + 0.45;
        box(left, cy, 0.08, 0.08, h, 0.62, '#ffffff', '#444854', true);
        line(left, cy, h + 0.62, left + 0.31, cy, h + 0.62, '#e7e2cc', 1);
        quad(left, cy, h + 0.42, left + 0.31, cy, h + 0.42, left + 0.31, cy, h + 0.62, left, cy, h + 0.62, CARS[j]);
        if (a.id === 'concert') {
          const beam = left + Math.sin(t * 0.002 + j) * 1.3;
          quadRaw(
            left,
            cy,
            h + 0.6,
            left + 0.05,
            cy,
            h + 0.6,
            beam + 0.39,
            cy,
            3.8,
            beam,
            cy,
            3.8,
            j % 2 ? '#75f5ee66' : '#f5809966'
          );
        }
        glow(left, cy, h + 0.54, 0.47, 0.74);
      }
    }
    if (a.id === 'dig') {
      flat(x, y, 1, 1, 0.04, '#b78253');
      for (let j = 0; j < 3; j++) cyl(x + 0.2 + j * 0.28, y + 0.65, 0.095, 0.03, 0.35 + j * 0.21, '#eee1c4', '#d8c49c');
    }
    if (['summer', 'market', 'jubilee'].includes(a.id)) {
      const snow = a.id === 'market';
      for (let j = 0; j < 3; j++) {
        const px = x - 0.38 + j * 0.64,
          py = y + 0.95;
        gable(px, py, 0.55, 0.44, 0.28, 0.21, snow ? '#bd4132' : CARS[(j + 2) % 8], '#ae7046', true);
        flatRaw(px + 0.05, py + 0.44, 0.43, 0.12, 0.19, '#ffcc5e');
        glow(px + 0.23, py + 0.45, 0.2, 0.39, 0.82);
        if (snow)
          for (let k = 0; k < 5; k++) circleAt(px + 0.1 * k, py + 0.46, 0.3, 0.027 * TW2, k % 2 ? '#ffc547' : '#ff6953', 1.8);
      }
      if (snow) {
        for (let k = 0; k < 3; k++)
          pyramid(u - 0.5 + 0.1 * k, v - 0.5 + 0.1 * k, 1 - 0.2 * k, 1 - 0.2 * k, 0.16 + k * 0.38, 0.87, '#247651');
        for (let j = 0; j < 15; j++)
          circleAt(
            u + 0.35 * Math.sin(j * 4),
            v + 0.29 * Math.cos(j * 4),
            0.33 + j * 0.078,
            0.044 * TW2,
            j % 2 ? '#ffd864' : '#fd553e',
            2
          );
        glow(u, v, 1.73, 0.62, 1);
        circleAt(u, v, 1.74, TW2 * 0.11, '#ffd265', 2);
      }
      for (let j = 0; j < 16; j++) visitor(x - 0.35 + SC.hash(j) * 1.8, y + 1.5 + SC.hash(4 * j) * 0.4, t, j);
    }
    if (SC.Game?.mode === 'photo') return;
    const px = PX(u, v),
      py = PY(u, v, 1.98) + Math.sin(t * 0.003) * 3;
    ctx.fillStyle = 'rgba(15,28,43,.85)';
    ctx.beginPath();
    ctx.arc(px, py, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '16px system-ui';
    ctx.fillText(SC.Civic.events[a.id].icon, px, py);
  }
  function ambience(s, t, ui) {
    const w = R.cw,
      h = R.ch;
    ctx.save();
    const dusk = 1 - Math.abs(NIGHT - 0.5) * 2;
    if (dusk > 0.02) {
      const wash = ctx.createLinearGradient(0, 0, w * 0.5, h);
      wash.addColorStop(0, 'rgba(255,135,81,' + 0.4 * dusk + ')');
      wash.addColorStop(1, 'rgba(250,114,97,' + 0.07 * dusk + ')');
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, w, h);
    }
    if (ui.weatherOn && ui.sun > 0.9) {
      ctx.fillStyle = 'rgba(238,246,255,' + 0.19 * Math.sin(Math.PI * (ui.sun - 0.9) * 10) + ')';
      for (let j = 0; j < 13; j++) {
        ctx.beginPath();
        ctx.ellipse(
          ((SC.hash(j) * w * 1.6 + t * 0.019) % (w * 1.6)) - 0.3 * w,
          SC.hash(j + 24) * h,
          w * 0.26,
          42,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }
    if (ui.weatherOn && (SEASON === 1 || SEASON === 3) && D1 && NIGHT < 0.7) {
      for (let k = 0; k < 38; k++) {
        const x = (w * SC.hash(k) + t * 0.017 + 18 * Math.sin(t * 0.001 + k)) % w,
          y = (SC.hash(k * 3) * h + t * 0.029) % h;
        ctx.fillStyle = SEASON === 1 ? '#ffe4eeab' : '#c96131b0';
        ctx.beginPath();
        ctx.ellipse(x, y, 2.7, 1.2, k + t * 0.002, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (ui.weatherOn && ui.rain > 0.7 && (s.effects.has('storm') || Math.floor(ui.clock / 14000) % 3 === 1)) {
      const n = Math.floor(ui.clock / 7800),
        u = ui.clock % 7800;
      if (u < 200 && ui.speed && !ui.dialogOpen) {
        if (ui.thunder !== n) {
          SC.Audio.play('thunder');
          ui.thunder = n;
        }
        ctx.fillStyle = 'rgba(223,241,255,' + 0.22 * (1 - u / 200) + ')';
        ctx.fillRect(0, 0, w, h);
        ctx.beginPath();
        const x = SC.hash(n) * w;
        ctx.moveTo(x, 0);
        for (let k = 1; k < 11; k++) ctx.lineTo(x + SC.hash(n + k) * 42, k * h * 0.038);
        ctx.strokeStyle = '#e7f7ff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    if (s.effects.has('heat') || s.effects.has('dry')) {
      ctx.fillStyle = 'rgba(236,156,56,.115)';
      ctx.fillRect(0, 0, w, h);
    }
    if (s.stats.pop > 400 && NIGHT < 0.35 && !WET) {
      const p = ((ui.clock + 17000) % 95000) / 95000;
      const x = w * p * 2.7 - 40,
        y = h * 0.23 + 8 * Math.sin(t * 0.001);
      if (p < 0.41) {
        ctx.fillStyle = '#aa6947';
        ctx.fillRect(x - 4, y + 17, 8, 7);
        for (let j = -1; j <= 1; j++) {
          ctx.beginPath();
          ctx.ellipse(x + j * 5, y, 8, 14, 0, 0, Math.PI * 2);
          ctx.fillStyle = j ? '#df6448' : '#ffcf60';
          ctx.fill();
        }
      } else {
        const u = (p - 0.41) * 1.7;
        ctx.translate(w * (1 - u), h * (0.15 + 0.35 * u));
        ctx.rotate(-0.25);
        ctx.fillStyle = '#f0f3ff';
        ctx.fillRect(-18, -2, 36, 4);
        ctx.fillRect(-5, -14, 6, 28);
        ctx.fillStyle = '#cd4b39';
        ctx.fillRect(11, -7, 4, 14);
      }
    }
    ctx.restore();
    if (ui.fireworks > t) {
      ctx.save();
      for (let k = 0; k < 8; k++) {
        const p = (4100 + t - ui.fireworks - k * 405) / 940;
        if (p < 0 || p > 1) continue;
        const x = w * (0.22 + 0.56 * SC.hash(32 + k)),
          y = h * (0.2 + 0.22 * SC.hash(14 + k));
        ctx.globalAlpha = 1 - p * p;
        ctx.strokeStyle = ['#ffd85d', '#80f3fa', '#ff698b', '#faffed'][k % 4];
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let j = 0; j < 30; j++) {
          const a = (j * Math.PI) / 15,
            r = (0.62 + 0.38 * SC.hash(j)) * 85 * Math.sqrt(p);
          ctx.moveTo(x + r * Math.cos(a), y + r * Math.sin(a) + 38 * p * p);
          ctx.lineTo(x + r * 0.86 * Math.cos(a), y + r * 0.86 * Math.sin(a) + 33 * p * p);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawRoadObjects(s, i, x, y, rx, ry, t) {
    const water = s.terrain[i] === T.WATER, z = water ? 0.19 : 0.012;
    const ns = roadAt(s, x, y - 1) || roadAt(s, x, y + 1), ew = roadAt(s, x - 1, y) || roadAt(s, x + 1, y);
    if(D1)streetLife(s,i,rx,ry,z,t);
    const stop=SC.Transit.of(s).stops.get(i);
    if(stop&&TW2>=9){
      // Haltestelle: Wartehäuschen am Gehsteig und Schild in der Linienfarbe
      box(rx+.04,ry+.04,.3,.12,z,.03,'#9aa3ad','#b9c2cb',true);
      box(rx+.04,ry+.04,.3,.03,z+.03,.2,'#8fc4d8','#b9e2ef',true);
      box(rx+.03,ry+.03,.33,.15,z+.23,.03,stop,stop,true);
      line(rx+.42,ry+.09,z,rx+.42,ry+.09,z+.42,'#59626c',Math.max(1,TW2/28));
      circleAt(rx+.42,ry+.09,z+.44,Math.max(2,TW2/9),stop);
      if(NIGHT>.3) glow(rx+.2,ry+.1,z+.2,.5,.6);
    }
    // Laternen an geraden Stücken
    if (TW2 >= 11 && ns !== ew && (x * 7 + y * 13) % 3 === 0) {
      const lx = rx + 0.07, ly = ry + 0.07, H = 0.62;
      line(lx, ly, z, lx, ly, z + H, '#70757b', Math.max(1, TW2 / 26));
      if (NIGHT > 0.25) {
        ctx.fillStyle = LIT; ctx.beginPath(); ctx.arc(PX(lx, ly), PY(lx, ly, z + H), Math.max(1.4, TW2 / 16), 0, Math.PI * 2); ctx.fill();
        glow(lx, ly, z + H, 0.55, 0.9);
        glow(rx + 0.3, ry + 0.3, z, 1.1, 0.5, 0.5);
      } else circleAt(lx, ly, z + H, Math.max(1.2, TW2 / 18), '#e4e4dc');
    }
    // Fußgänger auf dem Gehsteig neben bebauten Zonen (tagsüber, nicht bei Regen)
    if (D2 && !water && NIGHT < 0.7 && !WET) {
      let busy = 0;
      for (const [dx, dy] of DIRS) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < s.W && yy < s.H) { const j = yy * s.W + xx; if (s.kind[j] === K.ZONE && s.lvl[j] > 0 && s.zone[j] !== 3) busy += s.lvl[j]; }
      }
      const n = busy >= 4 ? 2 : busy >= 1 ? 1 : 0;
      for (let k = 0; k < n; k++) {
        const h = SC.hash(i * 31 + k), dir = k % 2 ? 1 : -1;
        let ph = (t * 0.00005 * (0.7 + h) + h) % 1;
        if (dir < 0) ph = 1 - ph;
        const side = (i + k) % 4, e = 0.06;
        const u = side === 0 ? rx + e : side === 1 ? rx + 1 - e : rx + ph, v = side === 2 ? ry + e : side === 3 ? ry + 1 - e : ry + ph;
        const px = PX(u, v), py = PY(u, v, z), hh = ZS * 0.13;
        ctx.strokeStyle = col(['#c0392b', '#2c3e50', '#27ae60', '#8e44ad', '#e67e22', '#34495e'][(h * 6) | 0]);
        ctx.lineWidth = Math.max(1.2, TW2 / 22);
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - hh); ctx.stroke();
        ctx.fillStyle = col('#e8c19a'); ctx.beginPath(); ctx.arc(px, py - hh - TW2 / 40, Math.max(1, TW2 / 30), 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  // ---------- Bewegte Objekte: Autos, Boote, Feuerwehr, Wolken ----------
  // Je Spielstand ein eigener Satz; Autos fahren über das Straßennetz und biegen an Kreuzungen ab.
  const agentsOf = new WeakMap();
  function agents(s, g) {
    let a = agentsOf.get(s);
    if (!a) {
      a = { cars: [], boats: [], trucks: new Map(), clouds: [], last: 0, roads: [], water: [], rev: -1, target: 0, retarget: 0 };
      const rnd = SC.mulberry32((s.seed || 1) + 7);
      for (let k = 0; k < 8; k++) a.clouds.push({ x: rnd() * s.W, y: rnd() * s.H, r: 2.5 + rnd() * 3.5, seed: k });
      agentsOf.set(s, a);
    }
    if (a.rev !== g.rev) {
      a.rev = g.rev; a.roads = []; a.water = [];
      for (let i = 0; i < s.N; i++) {
        if (SC.isRoad(s.kind[i])) a.roads.push(i);
        else if (s.terrain[i] === T.WATER && g.wdist[i] >= 3) a.water.push(i);
      }
    }
    return a;
  }
  const opp = d => d ^ 1; // DIRS: 0 +x, 1 −x, 2 +y, 3 −y
  function roadDirs(s, i) {
    const x = i % s.W, y = (i / s.W) | 0, out = [];
    for (let d = 0; d < 4; d++) if (roadAt(s, x + DIRS[d][0], y + DIRS[d][1])) out.push(d);
    return out;
  }
  function nextDir(s, i, din) {
    const ds = roadDirs(s, i);
    if (!ds.length) return -1;
    const opts = ds.filter(d => d !== opp(din));
    if (!opts.length) return opp(din);
    let total = 0;
    const w = opts.map(d => { const v = d === din ? 3 : 1; total += v; return v; });
    let r = Math.random() * total;
    for (let k = 0; k < opts.length; k++) { r -= w[k]; if (r <= 0) return opts[k]; }
    return opts[0];
  }
  function spawnCar(s, a) {
    for (let tries = 0; tries < 8; tries++) {
      const i = a.roads[(Math.random() * a.roads.length) | 0];
      if (Math.random() > s.traffic[i] / 160 + 0.15) continue;
      const ds = roadDirs(s, i);
      if (!ds.length) continue;
      const d = ds[(Math.random() * ds.length) | 0];
      const fleet=['taxi','van','patrol','waste','ambulance'];
      const type=SEASON===0 && a.cars.length%9===0?'plough':s.civic.laws.includes('tickets')&&a.cars.length%6===0?'bus':fleet[a.cars.length%30]||'car';
      a.cars.push({ type,i, din: d, dout: d, p: Math.random(), sp: 0.7 + Math.random() * 0.5, c: CARS[(Math.random() * CARS.length) | 0] });
      return;
    }
  }
  function stepAgents(s, g, a, t, ui) {
    const real = a.last ? Math.min(100, t - a.last) / 1000 : 0;
    a.last = t;
    const run = ui.speed > 0 && !ui.dialogOpen;
    const dt = run ? real * [0, 1, 1.5, 2][ui.speed] : 0;
    a.busTime=(a.busTime||0)+dt;
    // Wolken ziehen auch in der Pause langsam weiter
    for (const c of a.clouds) {
      c.x += real * 0.35; c.y += real * 0.12;
      if (c.x > s.W + 6) c.x -= s.W + 12;
      if (c.y > s.H + 6) c.y -= s.H + 12;
    }
    // Zahl der Autos nach Verkehr
    if (t > a.retarget) {
      a.retarget = t + 2000;
      let sum = 0;
      for (const i of a.roads) sum += s.traffic[i];
      a.target = s.stats.pop > 0 ? Math.min(450, Math.round(sum / 55 + a.roads.length / 30), Math.round(a.roads.length * 0.6)) : 0;
    }
    if (a.cars.length < a.target && a.roads.length) for (let k = 0; k < 20 && a.cars.length < a.target; k++) spawnCar(s, a);
    const W = s.W;
    for (let n = a.cars.length - 1; n >= 0; n--) {
      const c = a.cars[n];
      const blocked=s.civic.active.some(a=>a.id==='crash'&&a.tile===c.i);
      c.p += blocked?0:dt*c.sp*(s.effects.has('snow')?.48:1);
      let dead = !SC.isRoad(s.kind[c.i]);
      while (!dead && c.p >= 1) {
        c.p -= 1;
        const x = c.i % W + DIRS[c.dout][0], y = ((c.i / W) | 0) + DIRS[c.dout][1];
        if (!roadAt(s, x, y) || (a.cars.length > a.target * 1.15 && Math.random() < 0.3)) { dead = true; break; }
        c.i = y * W + x; c.din = c.dout;
        c.dout = nextDir(s, c.i, c.din);
        if (c.dout < 0) dead = true;
      }
      if (dead) a.cars.splice(n, 1);
    }
    // Boote auf größeren Gewässern
    const boatTarget = Math.min(10, Math.floor(a.water.length / 160));
    if (a.boats.length < boatTarget && a.water.length) {
      const i = a.water[(Math.random() * a.water.length) | 0];
      a.boats.push({ x: i % W + 0.5, y: ((i / W) | 0) + 0.5, d: (Math.random() * 4) | 0, cargo:a.boats.length%3===2,sp: 0.25 + Math.random() * 0.2, sail: Math.random() < 0.5, c: BOXES[(Math.random() * 5) | 0] });
    }
    if (a.boats.length > boatTarget) a.boats.length = boatTarget;
    const deep = (x, y) => { const xx = Math.floor(x), yy = Math.floor(y); return xx >= 0 && yy >= 0 && xx < W && yy < s.H && s.terrain[yy * W + xx] === T.WATER && g.wdist[yy * W + xx] >= 2; };
    for (const b of a.boats) {
      const [dx, dy] = DIRS[b.d];
      if (!deep(b.x + dx * 0.8, b.y + dy * 0.8) || Math.random() < dt * 0.05) {
        const opts = [0, 1, 2, 3].filter(d => d !== opp(b.d) && deep(b.x + DIRS[d][0] * 0.8, b.y + DIRS[d][1] * 0.8));
        b.d = opts.length ? opts[(Math.random() * opts.length) | 0] : opp(b.d);
      } else { b.x += dx * b.sp * dt; b.y += dy * b.sp * dt; }
    }
    // Feuerwehr: je Brand ein Einsatzfahrzeug von der nächsten Wache, wenn eine in Reichweite ist
    // Fahrzeug fährt auch nach dem Löschen noch ans Ziel und bleibt dann kurz stehen
    for (const [fi, tr] of a.trucks) {
      if (s.fire[fi]) continue;
      if (!tr.done) tr.done = t;
      const arrived = !tr.path || (t - tr.t0) / 1000 * 3.2 >= tr.path.length - 1;
      if (arrived && t - Math.max(tr.done, tr.t0 + (tr.path ? tr.path.length : 0) / 3.2 * 1000) > 4000) a.trucks.delete(fi);
    }
    for (const fi of s.burning) {
      if (!s.fire[fi] || a.trucks.has(fi) || s.cov.fire[fi] < 0.15) continue;
      a.trucks.set(fi, { path: truckPath(s, fi), t0: t });
    }
  }
  // Kürzester Weg über Straßen von der nächstgelegenen Feuerwache zum Brand (Breitensuche)
  function truckPath(s, fi) {
    const W = s.W, fx = fi % W, fy = (fi / W) | 0;
    let best = null, bd = Infinity;
    for (const b of s.buildings) {
      if (SC.BTYPES[b.t].key !== 'fire') continue;
      const d = Math.hypot(b.x + 1 - fx, b.y + 1 - fy);
      if (d < bd) { bd = d; best = b; }
    }
    if (!best) return null;
    const prev = new Int32Array(s.N).fill(-2), q = [];
    for (let y = best.y - 1; y <= best.y + 2; y++)
      for (let x = best.x - 1; x <= best.x + 2; x++)
        if (roadAt(s, x, y) && prev[y * W + x] === -2) { prev[y * W + x] = -1; q.push(y * W + x); }
    for (let h = 0; h < q.length; h++) {
      const i = q[h], x = i % W, y = (i / W) | 0;
      if (Math.max(Math.abs(x - fx), Math.abs(y - fy)) <= 2) {
        const path = [];
        for (let j = i; j !== -1; j = prev[j]) path.push(j);
        return path.reverse();
      }
      for (const [dx, dy] of DIRS) {
        const xx = x + dx, yy = y + dy;
        if (roadAt(s, xx, yy) && prev[yy * W + xx] === -2) { prev[yy * W + xx] = i; q.push(yy * W + xx); }
      }
    }
    return null;
  }
  // Position eines Fahrzeugs (Kartenkoordinaten) auf seiner Kachel, Rechtsverkehr
  function carPos(s, c) {
    const x = c.i % s.W + 0.5, y = ((c.i / s.W) | 0) + 0.5;
    const di = DIRS[c.din], dout = DIRS[c.dout], p = c.p;
    const v = p < 0.5 ? di : dout, along = p - 0.5;
    const u = SC.clamp((p - 0.32) / 0.36, 0, 1), k = u * u * (3 - 2 * u);
    const ox = -di[1] * (1 - k) + -dout[1] * k, oy = di[0] * (1 - k) + dout[0] * k;
    return [x + v[0] * along + ox * 0.18, y + v[1] * along + oy * 0.18, v];
  }
  function drawVehicle(s, mx, my, v, z, color, kind, t, seed) {
    const [wx, wy] = rotF(s, mx, my);
    const [a] = rotDelta(v[0], v[1]);
    const special={taxi:'#ffbd20',plough:'#ea7e21',van:'#d6e5ec',waste:'#46a762',patrol:'#2363a3',ambulance:'#fcf8df',bus:'#46b7bc'};
    if(kind==='linebus') kind='bus'; else color=special[kind]||color;
    const L=kind==='bus'?.53:kind==='car'?.24:.34,Wd=kind==='car'?.12:.15;
    const lx = a !== 0 ? L : Wd, ly = a !== 0 ? Wd : L;
    box(wx - lx / 2, wy - ly / 2, lx, ly, z, kind === 'truck' ? 0.11 : 0.07, color, color, true);
    if(kind==='plough'||kind==='van'||kind==='waste'||kind==='bus'){
      box(wx-lx*.46,wy-ly*.46,lx*.92,ly*.92,z+.06,.115,color,kind==='bus'?'#41566a':color,true);
      if(kind==='plough'){
        const [u,d]=rotDelta(...v);
        box(wx+u*.19-(u?.025:.12),wy+d*.19-(d?.025:.12),u?.05:.24,d?.05:.24,z,.095,'#ffb83c','#ee6826',true);
      }
    }else if(kind==='taxi')box(wx-.04,wy-.04,.08,.08,z+.07,.05,'#fff8c4','#d4a638',true);
    else if (['truck','patrol','ambulance'].includes(kind)) {
      const on = ((t / 180) | 0) % 2;
      circleAt(wx, wy, z + 0.14, Math.max(1.4, TW2 / 14), on ? '#2f7dff' : '#ff3b30');
      glow(wx, wy, z + 0.14, 0.5, 0.9);
      if (TW2 >= 10) { ctx.fillStyle = on ? 'rgba(60,140,255,0.55)' : 'rgba(255,60,50,0.55)'; ctx.beginPath(); ctx.arc(PX(wx, wy), PY(wx, wy, z + 0.14), TW2 * 0.3, 0, Math.PI * 2); ctx.fill(); }
    } else if (D2) box(wx - lx * 0.28, wy - ly * 0.28, lx * 0.56, ly * 0.56, z + 0.07, 0.05, '#2b3a4a', '#3d5066', true);
    if (NIGHT > 0.3) glow(wx + v[0] * 0.15, wy + v[1] * 0.15, z + 0.05, 0.22, 0.5);
  }
  function drawBoat(s, b, t) {
    const [wx, wy] = rotF(s, b.x, b.y);
    const v = DIRS[b.d], [a, bb] = rotDelta(v[0], v[1]);
    const lx = a !== 0 ? 0.36 : 0.14, ly = a !== 0 ? 0.14 : 0.36;
    // Kielwasser
    ctx.globalAlpha *= 0.5;
    flatRaw(wx - lx / 2 - a * 0.3, wy - ly / 2 - bb * 0.3, lx, ly, 0.004, 'rgba(255,255,255,0.6)');
    ctx.globalAlpha /= 0.5;
    box(wx - lx / 2, wy - ly / 2, lx, ly, 0.005, 0.06, '#f4f4f0', b.c, true);
    if(b.cargo){
      box(wx-(a?.42:.12),wy-(bb?.42:.12),a?.84:.24,bb?.84:.24,0,.1,'#758394','#ad563c');
      for(let j=-1;j<2;j++)box(wx+a*j*.23-.09,wy+bb*j*.23-.09,.18,.18,.1,.11,BOXES[j+2],BOXES[j+2],true);
    }else if (b.sail) {
      ctx.fillStyle = col('#ffffff', 1.02);
      ctx.beginPath(); ctx.moveTo(PX(wx, wy), PY(wx, wy, 0.07)); ctx.lineTo(PX(wx, wy), PY(wx, wy, 0.55)); ctx.lineTo(PX(wx - a * 0.16 + bb * 0.0, wy - bb * 0.16), PY(wx - a * 0.16, wy - bb * 0.16, 0.08)); ctx.closePath(); ctx.fill();
    } else box(wx - lx * 0.2, wy - ly * 0.2, lx * 0.4, ly * 0.4, 0.065, 0.07, '#dfe4ea', '#9fb3c8', true);
    if (NIGHT > 0.3) glow(wx, wy, 0.15, 0.25, 0.7);
  }

  const ZH = [0, 0.45, 0.85, 2.3];
  function acUnits(wx, wy, w, d, z, seed) {
    if (!D2) return;
    for (let k = 0; k < 2; k++) {
      const u = wx + w * (0.15 + 0.5 * SC.hash(seed + k * 9)), v = wy + d * (0.15 + 0.5 * SC.hash(seed + k * 5 + 3));
      box(u, v, 0.1, 0.08, z, 0.05, '#c9cdd1', '#a9afb5', true);
    }
  }
  function parkedCars(wx, wy, n, alongX, seed) {
    if (!D1) return;
    for (let k = 0; k < n; k++) {
      if (SC.hash(seed + k * 7) < 0.25) continue;
      const c = CARS[(SC.hash(seed + k) * CARS.length) | 0];
      if (alongX) box(wx + k * 0.17, wy, 0.1, 0.17, 0.005, 0.06, c, c, true);
      else box(wx, wy + k * 0.17, 0.17, 0.1, 0.005, 0.06, c, c, true);
    }
  }

  // Wohnhöfe, Altbauzeilen und Staffelgeschosse. Parzellen bleiben einzeln editierbar.
  function complex(s, i, rx, ry) {
    if (!D1 || s.lvl[i] !== 2 || s.zone[i] !== 1) return false;
    const x = (i % s.W) & ~1,
      y = Math.floor(i / s.W) & ~1,
      o = y * s.W + x;
    if (SC.hash(o + s.seed) > 0.38) return false;
    for (const j of [o, o + 1, o + s.W, o + s.W + 1]) if (s.zone[j] !== 1 || s.lvl[j] !== 2 || s.fire[j]) return false;
    const [u, v] = mapRect(s, x, y, 2, 2);
    if (u + 1 !== rx || v + 1 !== ry) return true;
    const wall = R_WALLS[o % 6];
    flat(u + 0.1, v + 0.1, 1.8, 1.8, 0.002, '#b3c388');
    for (const [a, b, w, d] of [
      [0.06, 0.06, 1.88, 0.41],
      [0.06, 0.47, 0.42, 1.4],
      [1.52, 0.47, 0.42, 1.4],
      [0.48, 1.5, 0.38, 0.37],
      [1.14, 1.5, 0.38, 0.37]
    ]) {
      const h = 0.68 + (a > 1 ? 0.25 : 0);
      roofBox(u + a, v + b, w, d, 0, h, '#97554a', wall);
      windows(u + a, v + b, w, d, 0, h, '#547189', 0.16, o);
    }
    smallTree(u + 0.93, v + 0.94, 0.23, 0, o);
    flat(u + 0.89, v + 1.15, 0.22, 0.85, 0.005, '#e1cfad');
    return true;
  }
  function district(s, i, x, y, t) {
    const l = s.lvl[i],
      z = s.zone[i],
      v = s.vari[i],
      style = v % 7;
    if (style >= 5) return false;
    const wall = R_WALLS[(v >> 3) % 6],
      glass = GLASS[(v >> 2) % 6],
      roof = R_ROOFS[(v >> 4) % 7];
    if (z === 1 && l === 1) {
      if (style > 2) return false;
      if (style === 0) {
        // Villa mit Terrasse und Hecke
        roofBox(x + 0.08, y + 0.07, 0.75, 0.46, 0, 0.26, '#d7e2e1', '#f5eede');
        bands(x + 0.08, y + 0.07, 0.75, 0.46, 0, 0.26, glass, 0.17, i);
        box(x + 0.12, y + 0.09, 0.38, 0.36, 0.26, 0.18, '#b67858', '#f7edd8');
        flat(x + 0.42, y + 0.6, 0.41, 0.25, 0.01, '#f9f4e3');
        flat(x + 0.46, y + 0.63, 0.33, 0.18, 0.012, '#48bfe3');
        box(x + 0.91, y + 0.05, 0.06, 0.9, 0, 0.09, '#418b47', '#367838');
        smallTree(x + 0.17, y + 0.75, 0.17, 0, i);
      } else if (style === 1) {
        for (let k = 0; k < 3; k++)
          gable(x + 0.05 + 0.3 * k, y + 0.22, 0.3, 0.56, 0.27, 0.15, '#af503d', R_WALLS[(k + v) % 6], false);
        if (D2) for (let k = 0; k < 3; k++) flat(x + 0.17 + 0.3 * k, y + 0.78, 0.07, 0.22, 0.01, '#ceb68e');
      } else {
        gable(x + 0.18, y + 0.14, 0.51, 0.51, 0.29, 0.26, roof, '#edc485', true);
        gable(x + 0.05, y + 0.48, 0.31, 0.32, 0.16, 0.11, roof, '#efe6cb', false);
        smallTree(x + 0.79, y + 0.7, 0.19, 1, i);
      }
    } else if (z === 1 && style < 2) {
      const h = l === 2 ? 0.55 : 0.98;
      // Backstein, Giebel und kleine Gauben
      for (let j = 0; j < 2; j++) {
        const a = x + 0.06 + j * 0.44,
          H = h + 0.08 * j;
        gable(a, y + 0.12, 0.435, 0.69, H, 0.22, j ? '#8f4439' : '#bd6041', j ? wall : '#e4ae87', false);
        windows(a, y + 0.12, 0.435, 0.69, 0, H, '#586378', 0.16, i + j);
        if (D2) box(a + 0.28, y + 0.35, 0.05, 0.07, H + 0.08, 0.16, '#864e3b', '#864e3b');
      }
    } else if (z === 1) {
      const h = l === 2 ? 0.66 : 1.55 + 0.24 * (v % 4),
        steps = style === 2 ? 3 : 2;
      for (let k = 0; k < steps; k++) {
        const w = 0.85 - k * (style === 2 ? 0.14 : 0.06),
          d = 0.78 - k * (style === 4 ? 0.22 : 0.1);
        const a = x + 0.06 + k * 0.06,
          b = y + 0.08 + k * 0.04,
          Z = (h * k) / steps,
          H = h / steps;
        roofBox(a, b, w, d, Z, H, style === 3 ? '#97b65c' : '#d7e2dc', wall);
        windows(a, b, w, d, Z, H, glass, 0.17, i + k);
        if (D1)
          for (let j = 0; j < 3; j++)
            box(
              a + (w * j) / 3,
              b + d - 0.03,
              w / 3 - 0.01,
              0.095,
              Z + H - 0.075,
              0.06,
              style === 4 ? '#639348' : '#fff4db',
              '#c0c6b7',
              true
            );
        if (style === 3) box(a, b, 0.12, d, Z, H, '#577e48', '#629858', true);
      }
      smallTree(x + 0.18, y + 0.9, 0.115, 0, v);
    } else if (z === 2) {
      const H = l === 1 ? 0.34 : l === 2 ? 0.95 : 1.85 + (v % 5) * 0.31;
      if (style === 0) {
        // Glasgeschosse mit hellen Gesimsen, von unten nach oben.
        const floors = Math.ceil(H / 0.24),
          dh = H / floors;
        for (let k = 0; k < floors; k++) {
          cyl(x + 0.5, y + 0.5, 0.39, dh * k, dh - 0.034, glass, glass);
          cyl(x + 0.5, y + 0.5, 0.398, (k + 1) * dh - 0.034, 0.034, '#d9e3ed', '#c2cede');
          if (D2 && NIGHT > 0.28 && SC.hash(i + k) > 0.32)
            quadRaw(
              x + 0.66,
              y + 0.86,
              dh * k + 0.03,
              x + 0.79,
              y + 0.76,
              dh * k + 0.03,
              x + 0.79,
              y + 0.76,
              dh * (k + 1) - 0.05,
              x + 0.66,
              y + 0.86,
              dh * (k + 1) - 0.05,
              LIT
            );
        }
        cyl(x + 0.5, y + 0.5, 0.26, H, 0.09, '#e4f6fa', '#95a9ab');
      } else {
        const wings = style === 1 ? 2 : 1;
        for (let j = 0; j < wings; j++) {
          const a = x + 0.08 + j * 0.44,
            w = 0.84 / wings - 0.01,
            d = 0.63 - j * 0.1,
            h = H * (j ? 0.71 : 1);
          roofBox(a, y + 0.08, w, d, 0, h, style === 3 ? '#77a86d' : '#ceccbf', style === 4 ? '#b97460' : '#bde0ed');
          if (style === 4) windows(a, y + 0.08, w, d, 0, h, glass, 0.18, i);
          else bands(a, y + 0.08, w, d, 0, h, glass, 0.19, i);
          if (style === 2)
            for (let k = 0; k < 4; k++) box(a + k * 0.2, y + 0.68, 0.034, 0.06, 0, h + 0.1, '#eee8df', '#f3e8cd', true);
          if (style === 3) smallTree(x + 0.88, y + 0.84, 0.13, 0, v);
        }
        if (D1) {
          flatRaw(x + 0.12, y + 0.71, 0.72, 0.15, 0.17, NIGHT > 0.25 ? '#ff8b67' : '#e67649');
          for (let j = 0; j < 3; j++) cyl(x + 0.21 + 0.26 * j, y + 0.89, 0.062, 0, 0.08, '#f2dfb6', '#c1a06f');
          if (NIGHT > 0.25) glow(x + 0.5, y + 0.8, 0.22, 0.62, 0.75);
        }
      }
    } else {
      const H = 0.2 + l * 0.12;
      if (style === 0 || style === 1) {
        gable(x + 0.04, y + 0.05, 0.46, 0.88, H, 0.1, '#7d8c91', '#aa967d', false);
        for (let j = 0; j < 3; j++)
          cyl(x + 0.72, y + 0.19 + j * 0.31, 0.14, 0, H * (style ? 1.9 : 1.18), '#d0d5d4', style ? '#9ca8b5' : '#bfa977');
      } else if (style === 2) {
        for (let j = 0; j < 3; j++) gable(x + 0.06 + j * 0.285, y + 0.08, 0.28, 0.74, H, 0.13, '#687b89', I_WALL[j], false);
        cyl(x + 0.84, y + 0.82, 0.06, 0, H + 0.6, '#644442', '#c97c59');
        if (s.powered[i]) smoke(x + 0.84, y + 0.82, H + 0.6, t, i, false);
      } else {
        roofBox(x + 0.05, y + 0.06, 0.9, 0.51, 0, H, '#c4c9c4', style === 3 ? '#638199' : '#ad734f');
        for (let k = 0; k < 4; k++) {
          box(x + 0.09 + 0.21 * k, y + 0.57, 0.16, 0.05, 0, 0.17, '#e8e2d8', '#59646c', true);
          if (style === 4 || k % 2 === 0)
            box(x + 0.09 + 0.21 * k, y + 0.64, 0.16, 0.29, 0, 0.13, BOXES[(v + k) % 5], BOXES[(v + k) % 5], true);
        }
        if (style === 3) for (let k = 0; k < 3; k++) flat(x + 0.12 + k * 0.26, y + 0.15, 0.23, 0.3, H + 0.03, '#315577');
      }
    }
    return true;
  }
  function crane(x, y, h, t) {
    const a = x + 0.94,
      b = y + 0.08,
      z = h + 0.48,
      dx = Math.sin(t * 0.001) * 0.42;
    box(a, b, 0.055, 0.055, 0, z, '#ffb223', '#f5a421', true);
    line(a - 0.64, b + dx, z, a + 0.26, b - dx * 0.4, z, '#ffbd30', Math.max(1.75, TW2 * 0.077));
    line(a, b, z + 0.17, a - 0.62, b + dx, z + 0.06, '#705c4f', 1);
    line(a, b, z + 0.17, a + 0.26, b - dx * 0.4, z + 0.06, '#705c4f', 1);
    line(a - 0.5, b + dx, z, a - 0.5, b + dx, z - 0.31, '#454952', 1);
    box(a - 0.56, b + dx - 0.06, 0.12, 0.12, z - 0.41, 0.1, '#b39870', '#cd7944');
  }
  function wheel(x, y, r, t) {
    const z = r + 0.19;
    ctx.beginPath();
    ctx.ellipse(PX(x, y), PY(x, y, z), r * TW2 * 1.38, r * ZS * ZK, 0, 0, 2 * Math.PI);
    ctx.strokeStyle = NIGHT > 0.2 ? '#ffcd70' : col('#a52d3a');
    ctx.lineWidth = Math.max(2, TW2 * 0.096);
    ctx.stroke();
    for (const side of [-1, 1]) line(x + side * r * 0.55, y - side * r * 0.55, 0, x, y, z, '#f9eee2', Math.max(1, TW2 * 0.065));
    const point = (a) => [x + Math.cos(a) * r * 0.69, y - Math.cos(a) * r * 0.69, z + Math.sin(a) * r];
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8 + t * 0.00027,
        p = point(a);
      line(...p, ...point(a + Math.PI / 8), '#ce4332', Math.max(1, TW2 * 0.035));
      if (k % 2) continue;
      line(x, y, z, ...p, '#ebebdf', 1);
      box(p[0] - 0.094, p[1] - 0.094, 0.188, 0.188, p[2] - 0.12, 0.17, '#f6dfb4', CARS[(k / 2) % 8], true);
      if (NIGHT > 0.2) circleAt(...p, TW2 * 0.065, k % 4 ? '#4ed1ef' : '#ffc35b', 2.4);
      if (NIGHT > 0.2) glow(...p, 0.29, 0.95);
    }
    circleAt(x, y, z, TW2 * 0.11, '#eb6436');
  }
  function visitor(x, y, t, k) {
    if (!D2) return;
    const h = 0.12 + 0.018 * Math.sin(k + t * 0.009);
    line(x, y, 0, x, y, h, CARS[k % 8], Math.max(1, TW2 * 0.045));
    circleAt(x, y, h + 0.018, TW2 * 0.032, '#edb68d');
  }
  function civicBuilding(b, x, y, t) {
    const n = b.size,
      cx = x + n / 2,
      cy = y + n / 2,
      key = b.key,
      id = b.id;
    const trees = (count) => {
      for (let k = 0; k < count; k++) {
        const u = x + (0.1 + 0.8 * SC.hash(id * 3 + k)) * n,
          v = y + (0.1 + 0.8 * SC.hash(id * 7 + k)) * n;
        smallTree(u, v, 0.12 + SC.hash(k) * 0.13, k % 3 === 0 ? 1 : 0, k + id);
      }
    };
    const grass = () => flat(x, y, n, n, 0.002, SEASON === 0 ? SNOW : '#88b75b');
    const pond = (r) => {
      ellipseAt(cx, cy, 0.014, r + 0.08, '#e8d49f');
      ellipseAt(cx, cy, 0.019, r, '#44acc7');
      for (let j = 0; j < 4; j++) ellipseAt(cx + Math.sin(t * 0.001 + j) * r * 0.6, cy + (j * r) / 6, 0.021, 0.053, '#e5f5ee');
    };
    switch (key) {
      case 'levee':
        box(x + 0.05, y + 0.04, 0.9, 0.91, 0, 0.19, '#929d9e', '#798187');
        for (let j = 0; j < 3; j++) box(x + 0.09, y + 0.09 + j * 0.29, 0.83, 0.21, 0.19, 0.09, '#e1cb97', '#bfa67e');
        break;
      case 'grove':
        grass();
        trees(16);
        break;
      case 'play':
        grass();
        ellipseAt(cx, cy, 0.006, 0.42, '#e5be80');
        box(x + 0.18, y + 0.23, 0.27, 0.24, 0, 0.33, '#f65734', '#e4ae42');
        pyramid(x + 0.16, y + 0.21, 0.31, 0.28, 0.33, 0.19, '#dc4937');
        quad(x + 0.43, y + 0.24, 0.32, x + 0.43, y + 0.44, 0.32, x + 0.88, y + 0.44, 0.02, x + 0.88, y + 0.24, 0.02, '#3c9ddd');
        visitor(cx + 0.3, cy + 0.18, t, 2);
        visitor(cx - 0.12 * Math.sin(t * 0.003), cy + 0.28, t, 5);
        break;
      case 'lake':
      case 'grandpark':
      case 'garden':
        grass();
        flat(x, cy - 0.1, n, 0.2, 0.004, '#dcccab');
        flat(cx - 0.09, y, 0.18, n, 0.005, '#dcccab');
        trees(n * 3);
        if (key === 'garden') {
          cyl(cx, cy, 0.47, 0, 0.22, '#95d4cb', '#519798');
          cyl(cx, cy, 0.35, 0.22, 0.15, '#b3e8ed', '#83bbc7');
          pyramid(cx - 0.26, cy - 0.26, 0.52, 0.52, 0.37, 0.31, '#85c9db');
          for (let k = 0; k < 13; k++)
            ellipseAt(cx + 0.74 * Math.cos(k), cy + 0.74 * Math.sin(k), 0.02, 0.105, ['#ed7070', '#ffe586', '#be7cd4'][k % 3]);
        } else pond(key === 'lake' ? 0.75 : 0.62);
        if (key === 'grandpark') {
          for (let k = 0; k < 6; k++)
            line(cx, cy, 0.4 + 0.11 * Math.sin(t * 0.006), cx + 0.32 * Math.sin(k), cy + 0.32 * Math.cos(k), 0.04, '#c6f4fc', 2);
          for (let k = 0; k < 4; k++) box(x + 0.3 + k * 0.68, y + 2.25, 0.36, 0.12, 0, 0.1, '#bb7c4c', '#92623a');
        }
        for (let k = 0; k < 5; k++) visitor(x + 0.25 + (n - 0.45) * ((t * 0.00006 + k * 0.19) % 1), y + n - 0.21, t, k);
        // Hund an der Leine
        if (D2) {
          const u = x + 0.25 + (n - 0.45) * ((t * 0.00006) % 1);
          line(u, y + n - 0.21, 0.08, u + 0.13, y + n - 0.18, 0.04, '#605345', 1);
          box(u + 0.12, y + n - 0.21, 0.09, 0.04, 0, 0.06, '#bd7940', '#85562c');
        }
        break;
      case 'pool':
        flat(x + 0.08, y + 0.06, 1.84, 1.88, 0.005, '#ffecd3');
        flat(x + 0.17, y + 0.16, 1.3, 1.63, 0.01, '#4abbe6');
        for (let j = 0; j < 4; j++) {
          flat(x + 0.19 + j * 0.32, y + 0.18, 0.02, 1.59, 0.02, '#d9faff');
          circleAt(x + 0.32 + j * 0.32, cy + 0.63 * Math.sin(t * 0.001 + j), 0.04, 0.054 * TW2, '#f6d5aa');
          box(x + 1.62, y + 0.19 + 0.42 * j, 0.18, 0.32, 0, 0.06, '#fb8254', '#aea9a8');
        }
        break;
      case 'wheel':
      case 'funfair':
        flat(x + 0.08, y + 0.08, n - 0.16, n - 0.16, 0.01, '#dfcab2');
        if (n === 3) {
          for (let k = 0; k < 20; k++) {
            const p = (a) => [cx + Math.cos(a) * 1.25, cy + Math.sin(a) * 1.25, 0.5 + 0.31 * Math.sin(a * 3)];
            const a = (k * Math.PI) / 10,
              q = p(a);
            line(q[0], q[1], 0, ...q, '#52716e', 2);
            line(...q, ...p(a + Math.PI / 10), '#df4041', 3);
          }
          for (let j = 0; j < 3; j++) {
            const a = t * 0.0015 - j * 0.17;
            box(
              cx + Math.cos(a) * 1.25 - 0.09,
              cy + Math.sin(a) * 1.25 - 0.09,
              0.18,
              0.18,
              0.5 + 0.31 * Math.sin(a * 3),
              0.12,
              '#fcda68',
              '#236bbc'
            );
          }
        }
        wheel(cx, cy, 0.94, t);
        break;
      case 'zoo':
        grass();
        trees(6);
        for (let j = 0; j < 2; j++)
          for (let k = 0; k < 2; k++) {
            const a = x + 0.18 + j * 1.35,
              d = y + 0.19 + k * 1.36;
            box(a, d, 1.24, 1.24, 0, 0.13, '#b29b6b', '#75634d');
            flat(a + 0.06, d + 0.06, 1.1, 1.1, 0.14, '#9cc06a');
            const u = a + 0.44 + 0.19 * Math.sin(t * 0.001 + k),
              h = j ? 0.55 : 0.26;
            box(u, d + 0.6, 0.37, 0.18, 0.17, 0.22, '#d5984c', '#c17b37');
            box(u + 0.31, d + 0.6, 0.1, 0.12, 0.25, h, '#eaba63', '#cd8944');
            box(u + 0.28, d + 0.57, 0.24, 0.14, h + 0.25, 0.13, '#e9ad43', '#eab963');
          }
        break;
      case 'square':
        flat(x, y, n, n, 0.006, '#e0cba9');
        ellipseAt(cx, cy, 0.018, 0.65, '#fbedd5');
        for (let j = 0; j < 4; j++) gable(x + 0.1 + j * 0.46, y + 0.1, 0.42, 0.46, 0.21, 0.17, CARS[j], '#c38b5d', true);
        for (let j = 0; j < 9; j++) visitor(cx + 0.62 * Math.sin(j + t * 0.0003), cy + 0.56 * Math.cos(j + t * 0.0003), t, j);
        break;
      case 'lookout':
        for (let j = 0; j < 4; j++)
          line(x + 0.18 + 0.63 * (j % 2), y + 0.18 + 0.63 * (j >> 1), 0, cx, cy, 1.36, '#9c6746', TW2 * 0.084);
        cyl(cx, cy, 0.34, 1.23, 0.19, '#dda35c', '#885c3a');
        cyl(cx, cy, 0.08, 1.4, 0.54, '#b88d55', '#935033');
        break;
      case 'marina':
        flat(x, y, n, n, 0.002, '#65b4db');
        for (let j = 0; j < 3; j++) {
          const a = x + 0.29 + j * 0.65;
          flat(a, y, 0.14, 1.85, 0.012, '#b3835b');
          for (let k = 0; k < 2; k++) {
            const d = y + 0.48 + k * 0.82;
            box(a + 0.22, d, 0.19, 0.52, 0.018, 0.09, '#faf6e7', '#2f628e');
            line(a + 0.31, d + 0.24, 0.1, a + 0.31, d + 0.24, 0.67, '#e1dac6', 1);
            tri(a + 0.31, d + 0.24, 0.67, a + 0.31, d + 0.24, 0.19, a + 0.31, d + 0.51, 0.19, '#fff9e0');
          }
        }
        break;
      case 'castle':
        grass();
        box(x + 0.35, y + 0.35, 2.3, 2.3, 0, 0.59, '#c4b8aa', '#bda88d');
        gable(x + 0.6, y + 0.68, 1.8, 1.55, 1.26, 0.66, '#54718a', '#f6ddb0', true);
        windows(x + 0.6, y + 0.68, 1.8, 1.55, 0, 1.26, '#534539', 0.27, id);
        for (let k = 0; k < 4; k++) {
          const u = x + 0.45 + 2.1 * (k % 2),
            v = y + 0.45 + 2.1 * (k >> 1);
          cyl(u, v, 0.29, 0, 1.35, '#b9aa89', '#e6ceaa');
          pyramid(u - 0.31, v - 0.31, 0.62, 0.62, 1.35, 0.86, '#49647e');
        }
        break;
      default: {
        const classic = ['museum', 'theatre', 'court', 'university', 'library', 'villa'].includes(key);
        const H =
          { hotel: 2.1, exchange: 2.65, research: 1.72, tech: 1.36, cinema: 0.78, clinic: 0.44, kindergarten: 0.37 }[key] ||
          0.66 + (id % 4) * 0.13;
        const w = n * 0.8,
          d = n * 0.61,
          u = x + n * 0.1,
          v = y + n * 0.1;
        const wall = classic ? ['#ecce9e', '#cb8c70', '#f4e5cf'][id % 3] : C_WALL[id % 4];
        if (classic) {
          gable(u, v, w, d, H, 0.37, roofCol('#a55143', H), wall, true);
          windows(u, v, w, d, 0, H, '#516579', 0.23, id);
          for (let k = 0; k < 6; k++) cyl(u + 0.11 + ((w - 0.22) * k) / 5, v + d + 0.07, 0.047, 0, H * 0.68, '#f7e9c6', '#f7e3cb');
          box(u - 0.04, v + d, w + 0.08, 0.17, H * 0.68, 0.09, '#d4c8ad', '#e6dbbd', true);
          if (key === 'university' || key === 'court') cyl(cx, cy, 0.4, H + 0.22, 0.42, '#75a795', '#5c8e86');
        } else {
          roofBox(u, v, w, d, 0, H, '#bdc9ce', wall);
          bands(u, v, w, d, 0, H, GLASS[id % 6], 0.2, id);
          const accent = key === 'rescue' || key === 'clinic' ? '#d64434' : CARS[id % 8];
          box(u, v + d, w, n * 0.105, 0, H * 0.38, accent, accent, true);
          if (key === 'research' || key === 'tech') cyl(cx, cy, 0.37, H, 0.23, '#deeffa', '#76a2bd');
          if (key === 'rescue') parkedCars(u, y + 1.72, 4, true, id);
          if (key === 'fair' || key === 'congress')
            for (let k = 0; k < 3; k++) gable(u + k * 0.8, v, 0.8, d, H, 0.43, '#6095bd', wall, false);
        }
        if (D1) {
          ctx.font = Math.round(TW2 * 0.45) + 'px system-ui';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(b.icon, PX(cx, cy), PY(cx, cy, H + (classic ? 0.48 : 0.24)));
          smallTree(x + 0.12, y + n - 0.19, 0.17, 0, id);
          for (let k = 0; k < 4; k++) visitor(x + n * (0.25 + 0.15 * k), y + n - 0.16, t, k);
        }
        if (NIGHT > 0.2) glow(cx, y + n * 0.79, H * 0.24, 0.88, 0.68);
      }
    }
  }

  function drawZone(s, i, rx, ry, t) {
    const z = s.zone[i], l = s.lvl[i], v = s.vari[i], lv = s.landValue[i];
    if (TW2 < 8) {
      const wc = z === 1 ? R_WALLS[(v >> 3) % R_WALLS.length] : z === 2 ? GLASS[v % GLASS.length] : I_WALL[v % I_WALL.length];
      const rc = z === 1 ? (l === 1 ? R_ROOFS[v % R_ROOFS.length] : '#9a9d9f') : z === 2 ? '#c3ccd4' : '#8f959a';
      const hh = z === 3 ? 0.35 + l * 0.08 : l === 3 ? ZH[3] + (v % 4) * 0.3 : ZH[l];
      box(rx + 0.14, ry + 0.14, 0.72, 0.72, 0, hh, rc, wc, true);
      return;
    }
    if(district(s,i,rx,ry,t)) return;
    if (z === 1) {
      const roof = R_ROOFS[v % R_ROOFS.length], wall = R_WALLS[(v >> 3) % R_WALLS.length];
      if (l === 1) {
        if (D1) { flat(rx + 0.44, ry + 0.5, 0.1, 0.5, 0.003, '#c9c4b6'); }
        if (v & 4) {
          // ein größeres Haus mit Garten, bei hohem Bodenwert mit Pool
          if (v & 2) smallTree(rx + 0.8, ry + 0.2, 0.15, 0, v);
          gable(rx + 0.1, ry + 0.12, 0.55, 0.42, 0.24, 0.17, roof, wall, true);
          if (D2) box(rx + 0.5, ry + 0.2, 0.06, 0.06, 0.3, 0.14, '#7d5a4a', '#8a6454', true);
          if (lv > 55 && D1) { flat(rx + 0.62, ry + 0.64, 0.28, 0.24, 0.004, '#e8e4d8'); flat(rx + 0.65, ry + 0.67, 0.22, 0.18, 0.006, '#5cc3ea'); }
          else smallTree(rx + 0.76, ry + 0.76, 0.14, v & 1, v + 3);
          if (D1) smallTree(rx + 0.2, ry + 0.8, 0.12, 0, v + 1);
        } else {
          if (v & 2) smallTree(rx + 0.8, ry + 0.2, 0.16, v & 1, v);
          gable(rx + 0.07, ry + 0.08, 0.36, 0.34, 0.22, 0.15, roof, wall, !(v & 8));
          gable(rx + 0.56, ry + 0.54, 0.36, 0.36, 0.22, 0.15, R_ROOFS[(v + 2) % R_ROOFS.length], R_WALLS[(v >> 5) % R_WALLS.length], !!(v & 16));
          if (!(v & 2)) smallTree(rx + 0.22, ry + 0.78, 0.15, 0, v + 2);
        }
      } else if (l === 2) {
        const h = 0.58 + (v % 3) * 0.1;
        if (v % 3 === 1) {
          // L-förmiger Wohnblock mit Innenhof
          roofBox(rx + 0.1, ry + 0.1, 0.34, 0.8, 0, h, '#9a9d9f', wall);
          windows(rx + 0.1, ry + 0.1, 0.34, 0.8, 0, h, '#5d7894', 0.18, i);
          roofBox(rx + 0.44, ry + 0.1, 0.46, 0.34, 0, h, '#9a9d9f', wall);
          windows(rx + 0.44, ry + 0.1, 0.46, 0.34, 0, h, '#5d7894', 0.18, i + 7);
          smallTree(rx + 0.7, ry + 0.72, 0.15, 0, v);
        } else {
          roofBox(rx + 0.12, ry + 0.14, 0.76, 0.6, 0, h, v & 8 ? roof : '#9a9d9f', wall);
          windows(rx + 0.12, ry + 0.14, 0.76, 0.6, 0, h, '#5d7894', 0.18, i);
          if (D2) for (let r = 1; r * 0.18 < h; r++) quad(rx + 0.12, ry + 0.745, r * 0.18 - 0.02, rx + 0.88, ry + 0.745, r * 0.18 - 0.02, rx + 0.88, ry + 0.745, r * 0.18 + 0.015, rx + 0.12, ry + 0.745, r * 0.18 + 0.015, '#f4f2ec');
          acUnits(rx + 0.12, ry + 0.14, 0.76, 0.6, h + 0.002, i);
          if (D1) { smallTree(rx + 0.2, ry + 0.88, 0.1, 0, v); smallTree(rx + 0.75, ry + 0.88, 0.1, 0, v + 1); }
        }
      } else {
        const h = 1.7 + (v % 4) * 0.28;
        box(rx + 0.1, ry + 0.1, 0.8, 0.8, 0, 0.22, '#b8bbb6', '#c9c5ba');
        if (D1) smallTree(rx + 0.2, ry + 0.8, 0.09, 0, v);
        roofBox(rx + 0.2, ry + 0.2, 0.6, 0.6, 0.22, h, '#8f9399', wall, true);
        windows(rx + 0.2, ry + 0.2, 0.6, 0.6, 0.22, h, '#5d7894', 0.16, i);
        if (D2) for (let r = 1; r * 0.32 < h; r++) quad(rx + 0.2, ry + 0.805, 0.22 + r * 0.32 - 0.02, rx + 0.8, ry + 0.805, 0.22 + r * 0.32 - 0.02, rx + 0.8, ry + 0.805, 0.22 + r * 0.32 + 0.012, rx + 0.2, ry + 0.805, 0.22 + r * 0.32 + 0.012, '#f2efe8');
        if (v & 1) { flat(rx + 0.28, ry + 0.28, 0.44, 0.44, 0.224 + h, roofCol('#6fae4c', 1)); if (D1) circleAt(rx + 0.5, ry + 0.5, 0.3 + h, TW2 * 0.07, TREE[1]); }
        else { box(rx + 0.34, ry + 0.34, 0.3, 0.3, 0.22 + h, 0.12, roof, roof, true); if (D2) cyl(rx + 0.68, ry + 0.32, 0.06, 0.22 + h, 0.14, '#b9bec4', '#a9aeb4'); }
      }
    } else if (z === 2) {
      const glass = GLASS[v % GLASS.length], wall = C_WALL[v % C_WALL.length];
      if (l === 1) {
        // Laden mit Markise und Parkplatz davor
        const aw = ['#e74c3c', '#27ae60', '#2980b9', '#f39c12', '#8e44ad'][v % 5];
        roofBox(rx + 0.08, ry + 0.08, 0.84, 0.5, 0, 0.3, '#a9aeb3', wall);
        if (D1) {
          quad(rx + 0.12, ry + 0.581, 0.04, rx + 0.88, ry + 0.581, 0.04, rx + 0.88, ry + 0.581, 0.17, rx + 0.12, ry + 0.581, 0.17, NIGHT > 0.3 ? '#ffe9a0' : glass, 1.05);
          if (NIGHT > 0.3) quadRaw(rx + 0.12, ry + 0.581, 0.04, rx + 0.88, ry + 0.581, 0.04, rx + 0.88, ry + 0.581, 0.17, rx + 0.12, ry + 0.581, 0.17, LIT);
          quad(rx + 0.08, ry + 0.58, 0.22, rx + 0.92, ry + 0.58, 0.22, rx + 0.92, ry + 0.7, 0.17, rx + 0.08, ry + 0.7, 0.17, aw);
          quad(rx + 0.08, ry + 0.581, 0.24, rx + 0.92, ry + 0.581, 0.24, rx + 0.92, ry + 0.581, 0.3, rx + 0.08, ry + 0.581, 0.3, aw, 0.8);
          if (D2) for (let k = 0; k < 5; k++) flat(rx + 0.12 + k * 0.17, ry + 0.76, 0.012, 0.2, 0.004, '#f2f2ee');
          parkedCars(rx + 0.155, ry + 0.78, 4, true, i);
        }
        acUnits(rx + 0.08, ry + 0.08, 0.84, 0.5, 0.302, i);
      } else if (l === 2) {
        const h = 0.9 + (v % 3) * 0.16;
        if (v & 4) {
          roofBox(rx + 0.08, ry + 0.5, 0.84, 0.4, 0, 0.3, '#a9aeb3', wall);
          windows(rx + 0.08, ry + 0.5, 0.84, 0.4, 0, 0.3, glass, 0.15, i + 3);
          roofBox(rx + 0.14, ry + 0.1, 0.72, 0.5, 0, h, '#aab1b8', wall, true);
          bands(rx + 0.14, ry + 0.1, 0.72, 0.5, 0.3, h - 0.3, glass, 0.17, i);
          shadow(rx + 0.14, ry + 0.1, 0.72, 0.5, h);
        } else {
          roofBox(rx + 0.1, ry + 0.1, 0.8, 0.8, 0, h, '#aab1b8', wall);
          bands(rx + 0.1, ry + 0.1, 0.8, 0.8, 0, h, glass, 0.17, i);
        }
        acUnits(rx + 0.2, ry + 0.15, 0.6, 0.4, h + 0.002, i);
      } else {
        // Wolkenkratzer: Sockel, Schaft, Rücksprung, Krone
        const h = 2.3 + (v % 5) * 0.36, hs = h * 0.72, ht = h - hs;
        roofBox(rx + 0.06, ry + 0.06, 0.88, 0.88, 0, 0.3, '#b9c0c6', wall);
        if (D1) windows(rx + 0.06, ry + 0.06, 0.88, 0.88, 0, 0.3, glass, 0.15, i + 5);
        box(rx + 0.18, ry + 0.18, 0.64, 0.64, 0.3, hs, '#c3ccd4', wall, true);
        bands(rx + 0.18, ry + 0.18, 0.64, 0.64, 0.3, hs, glass, 0.15, i);
        shadow(rx + 0.18, ry + 0.18, 0.64, 0.64, h);
        box(rx + 0.26, ry + 0.26, 0.48, 0.48, 0.3 + hs, ht, '#cfd7de', wall, true);
        bands(rx + 0.26, ry + 0.26, 0.48, 0.48, 0.3 + hs, ht, glass, 0.15, i + 11);
        const zt = 0.3 + h;
        if (v % 3 === 0) pyramid(rx + 0.26, ry + 0.26, 0.48, 0.48, zt, 0.5, '#d9dee6');
        else if (v % 3 === 1) {
          box(rx + 0.36, ry + 0.36, 0.28, 0.28, zt, 0.14, '#bfc7cf', '#9aa4ae', true);
          line(rx + 0.5, ry + 0.5, zt + 0.14, rx + 0.5, ry + 0.5, zt + 0.7, '#d8d8d8', Math.max(1, TW2 / 24));
          if (((t / 600) | 0) % 2) { ctx.fillStyle = '#ff3b30'; ctx.beginPath(); ctx.arc(PX(rx + 0.5, ry + 0.5), PY(rx + 0.5, ry + 0.5, zt + 0.7), Math.max(1.5, TW2 / 18), 0, Math.PI * 2); ctx.fill(); }
        } else {
          ellipseAt(rx + 0.5, ry + 0.5, zt + 0.003, 0.13, '#8d959d');
          if (D2) { ctx.fillStyle = col('#f2f2f2'); ctx.font = 'bold ' + Math.round(TW2 * 0.22) + 'px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('H', PX(rx + 0.5, ry + 0.5), PY(rx + 0.5, ry + 0.5, zt)); }
        }
      }
    } else {
      const wall = I_WALL[v % I_WALL.length], powered = s.powered[i];
      if (l === 1) {
        // Lagerhalle mit flachem Satteldach, Toren und Containern
        gable(rx + 0.08, ry + 0.1, 0.84, 0.52, 0.24, 0.07, '#8f959a', wall, true);
        if (D1) {
          for (let k = 0; k < 2; k++) quad(rx + 0.2 + k * 0.38, ry + 0.621, 0, rx + 0.42 + k * 0.38, ry + 0.621, 0, rx + 0.42 + k * 0.38, ry + 0.621, 0.17, rx + 0.2 + k * 0.38, ry + 0.621, 0.17, '#5f666d');
          box(rx + 0.12, ry + 0.76, 0.26, 0.11, 0, 0.1, BOXES[v % 5], BOXES[v % 5], true);
          if (v & 2) box(rx + 0.44, ry + 0.76, 0.26, 0.11, 0, 0.1, BOXES[(v + 2) % 5], BOXES[(v + 2) % 5], true);
        }
      } else if (l === 2) {
        // Fabrik mit Sheddach und Schornstein
        const hx = rx + 0.06, hy = ry + 0.22, hw = 0.66, hd = 0.66, h = 0.36, n = 3, tw = hw / n, th = 0.13;
        box(hx, hy, hw, hd, 0, h, wall, wall);
        if (D1) windows(hx, hy, hw, hd, 0, h, '#56636e', 0.36, i);
        for (let k = 0; k < n; k++) {
          const x0 = hx + k * tw, x1 = x0 + tw;
          quad(x0, hy, h, x0, hy + hd, h, x1, hy + hd, h + th, x1, hy, h + th, '#8c9298', 1.05);
          tri(x0, hy + hd, h, x1, hy + hd, h, x1, hy + hd, h + th, wall, 0.92);
          if (NIGHT > 0.3 && SC.hash(i + k * 7) < 0.4) quadRaw(x1, hy, h, x1, hy + hd, h, x1, hy + hd, h + th, x1, hy, h + th, '#d9b96a');
          else quad(x1, hy, h, x1, hy + hd, h, x1, hy + hd, h + th, x1, hy, h + th, '#9fc0d6', 0.8);
        }
        cyl(rx + 0.84, ry + 0.3, 0.05, 0, 0.95, '#444', '#a04535');
        if (powered) smoke(rx + 0.84, ry + 0.3, 0.95, t, v, false);
        if (D1) box(rx + 0.76, ry + 0.62, 0.16, 0.26, 0, 0.1, BOXES[v % 5], BOXES[v % 5], true);
      } else {
        // Industriekomplex: Halle, Tanks, Rohrbrücke, Schornsteine
        cyl(rx + 0.2, ry + 0.18, 0.1, 0, 0.5, '#e4e6e8', '#d5d8db');
        cyl(rx + 0.45, ry + 0.18, 0.1, 0, 0.5, '#e4e6e8', '#d5d8db');
        cyl(rx + 0.7, ry + 0.14, 0.045, 0, 1.3, '#444', '#a04535');
        cyl(rx + 0.86, ry + 0.14, 0.045, 0, 1.05, '#444', '#a04535');
        if (D2) { flat(rx + 0.655, ry + 0.095, 0.09, 0.09, 0.9, '#eee'); box(rx + 0.2, ry + 0.16, 0.25, 0.04, 0.4, 0.03, '#8d949a', '#8d949a', true); }
        roofBox(rx + 0.05, ry + 0.36, 0.9, 0.56, 0, 0.5, '#8f959a', wall);
        windows(rx + 0.05, ry + 0.36, 0.9, 0.56, 0.2, 0.3, '#56636e', 0.3, i);
        if (D1) { box(rx + 0.2, ry + 0.48, 0.3, 0.3, 0.5, 0.1, '#a2a8ad', '#8b9197', true); acUnits(rx + 0.55, ry + 0.45, 0.35, 0.4, 0.502, i); }
        if (powered) { smoke(rx + 0.7, ry + 0.14, 1.3, t, v, true); smoke(rx + 0.86, ry + 0.14, 1.05, t, v + 40, false); }
      }
    }
  }

  function emblem(cx, cy, z, letter, bg) {
    if (TW2 < 7) return;
    ellipseAt(cx, cy, z + 0.003, 0.2, bg, 0.75);
    ctx.fillStyle = '#fff'; ctx.font = 'bold ' + Math.round(TW2 * 0.42) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(letter, PX(cx, cy), PY(cx, cy, z) + 1);
  }

  function drawService(s, b, rx, ry, t) {
    const bt = SC.BTYPES[b.t], v = s.vari[b.y * s.W + b.x] || 0;
    if(bt.service) return civicBuilding(bt,rx,ry,t);
    switch (bt.key) {
      case 'coal': {
        // Kohlehalde, Förderband, Kesselhaus, zwei runde Schornsteine
        ellipseAt(rx + 0.65, ry + 2.35, 0.004, 0.42, '#26262a');
        tri(rx + 0.25, ry + 2.5, 0, rx + 1.05, ry + 2.5, 0, rx + 0.65, ry + 2.25, 0.32, '#2e2e33', 1);
        tri(rx + 1.05, ry + 2.5, 0, rx + 0.9, ry + 2.05, 0, rx + 0.65, ry + 2.25, 0.32, '#2e2e33', 0.7);
        roofBox(rx + 0.2, ry + 0.3, 1.5, 1.35, 0, 0.85, '#8d8c86', '#96948c');
        windows(rx + 0.2, ry + 0.3, 1.5, 1.35, 0, 0.85, '#3f4246', 0.42, b.x);
        box(rx + 0.5, ry + 0.55, 0.7, 0.7, 0.85, 0.35, '#7f7e79', '#8a8880', true);
        if (D1) quad(rx + 0.7, ry + 2.2, 0.25, rx + 0.86, ry + 2.2, 0.25, rx + 0.86, ry + 1.65, 0.7, rx + 0.7, ry + 1.65, 0.7, '#6a6f75');
        cyl(rx + 2.2, ry + 0.45, 0.14, 0, 2.7, '#3c3c3c', '#c9c5bc');
        cyl(rx + 2.2, ry + 1.3, 0.14, 0, 2.4, '#3c3c3c', '#c9c5bc');
        if (D1) {
          cyl(rx + 2.2, ry + 0.45, 0.143, 2.1, 0.3, '#3c3c3c', '#c0392b');
          cyl(rx + 2.2, ry + 1.3, 0.143, 1.8, 0.3, '#3c3c3c', '#c0392b');
        }
        if (NIGHT > 0.3) { glow(rx + 2.2, ry + 0.45, 2.7, 0.5, 0.7); glow(rx + 2.2, ry + 1.3, 2.4, 0.5, 0.7); }
        smoke(rx + 2.2, ry + 0.45, 2.7, t, v, true);
        smoke(rx + 2.2, ry + 1.3, 2.4, t, v + 33, true);
        break;
      }
      case 'solar': {
        for (let r = 0; r < 6; r++) {
          const y0 = ry + 0.12 + r * 0.47;
          for (let c = 0; c < 3; c++) {
            const x0 = rx + 0.08 + c * 0.97;
            if (D1) { quad(x0 + 0.84, y0 + 0.3, 0, x0 + 0.86, y0 + 0.3, 0, x0 + 0.86, y0 + 0.3, 0.2, x0 + 0.84, y0 + 0.3, 0.2, '#7d848b'); quad(x0, y0 + 0.3, 0, x0 + 0.02, y0 + 0.3, 0, x0 + 0.02, y0 + 0.3, 0.2, x0, y0 + 0.3, 0.2, '#7d848b'); }
            quad(x0, y0, 0.06, x0 + 0.86, y0, 0.06, x0 + 0.86, y0 + 0.32, 0.2, x0, y0 + 0.32, 0.2, '#1e3a6e');
            if (D1) {
              for (let q = 1; q < 4; q++) {
                const xx = x0 + 0.86 * q / 4;
                quad(xx, y0, 0.061, xx + 0.012, y0, 0.061, xx + 0.012, y0 + 0.32, 0.201, xx, y0 + 0.32, 0.201, '#5d88cf');
              }
              quad(x0, y0 + 0.24, 0.17, x0 + 0.86, y0 + 0.24, 0.17, x0 + 0.86, y0 + 0.32, 0.2, x0, y0 + 0.32, 0.2, '#8fb3ea');
            }
          }
        }
        box(rx + 2.55, ry + 2.55, 0.35, 0.35, 0, 0.3, '#ddd', '#cfd2d6');
        break;
      }
      case 'wind': {
        const cx = rx + 0.5, cy = ry + 0.5, H = 2.5;
        if (NIGHT < 0.8) { ctx.globalAlpha *= 0.2; flatRaw(cx, cy - 0.05, 0.9, 0.1, 0.01, '#000'); ctx.globalAlpha /= 0.2; }
        // konischer Turm
        const xb = PX(cx, cy), yb = PY(cx, cy, 0), yt = PY(cx, cy, H), wb = Math.max(1.5, TW2 / 9), wt = Math.max(1, TW2 / 18);
        ctx.fillStyle = col('#f4f4f4');
        ctx.beginPath(); ctx.moveTo(xb - wb, yb); ctx.lineTo(xb + wb, yb); ctx.lineTo(xb + wt, yt); ctx.lineTo(xb - wt, yt); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.beginPath(); ctx.moveTo(xb, yb); ctx.lineTo(xb + wb, yb); ctx.lineTo(xb + wt, yt); ctx.lineTo(xb, yt); ctx.closePath(); ctx.fill();
        const len = ZS * 0.9, ang = t * 0.003 + v;
        ctx.fillStyle = col('#ffffff');
        for (let k = 0; k < 3; k++) {
          const a = ang + k * Math.PI * 2 / 3, ex = xb + Math.cos(a) * len * 0.75, ey = yt + Math.sin(a) * len;
          const nx = -Math.sin(a) * wt * 1.3, ny = Math.cos(a) * wt * 1.3;
          ctx.beginPath(); ctx.moveTo(xb + nx, yt + ny); ctx.lineTo(ex, ey); ctx.lineTo(xb - nx, yt - ny); ctx.closePath(); ctx.fill();
        }
        circleAt(cx, cy, H, Math.max(1.5, TW2 / 10), '#dcdcdc');
        if (NIGHT > 0.3 && ((t / 800) | 0) % 2) { ctx.fillStyle = '#ff3b30'; ctx.beginPath(); ctx.arc(xb, yt - wt * 2, Math.max(1.2, TW2 / 22), 0, Math.PI * 2); ctx.fill(); }
        break;
      }
      case 'police': {
        roofBox(rx + 0.15, ry + 0.15, 1.7, 1.15, 0, 0.5, '#3a64b8', '#e8e8ef');
        windows(rx + 0.15, ry + 0.15, 1.7, 1.15, 0, 0.5, '#6d88a6', 0.24, b.x * 7);
        box(rx + 0.7, ry + 1.3, 0.6, 0.12, 0, 0.3, '#2f55a0', '#dfe2ea', true);
        if (D1) {
          for (let k = 0; k < 2; k++) { box(rx + 0.25 + k * 1.2, ry + 1.6, 0.26, 0.13, 0.005, 0.07, '#f2f2f2', '#f2f2f2', true); box(rx + 0.33 + k * 1.2, ry + 1.63, 0.1, 0.07, 0.075, 0.03, '#2f6fdd', '#2f6fdd', true); }
          line(rx + 1.85, ry + 1.85, 0, rx + 1.85, ry + 1.85, 1.0, '#d8d8d8', 1);
          ctx.fillStyle = col('#2e5cc0'); ctx.fillRect(PX(rx + 1.85, ry + 1.85), PY(rx + 1.85, ry + 1.85, 1.0), TW2 * 0.32, TW2 * 0.18);
        }
        emblem(rx + 1, ry + 0.72, 0.5, 'P', '#1f3f7a');
        if (NIGHT > 0.3) glow(rx + 1, ry + 1.45, 0.3, 0.7, 0.6);
        break;
      }
      case 'fire': {
        roofBox(rx + 0.15, ry + 0.2, 1.7, 1.3, 0, 0.46, '#b8352a', '#ece4d8');
        if (D1) for (let q = 0; q < 3; q++) {
          quad(rx + 0.25 + q * 0.55, ry + 1.501, 0, rx + 0.65 + q * 0.55, ry + 1.501, 0, rx + 0.65 + q * 0.55, ry + 1.501, 0.33, rx + 0.25 + q * 0.55, ry + 1.501, 0.33, '#8e1f16');
          if (D2) quad(rx + 0.29 + q * 0.55, ry + 1.502, 0.2, rx + 0.61 + q * 0.55, ry + 1.502, 0.2, rx + 0.61 + q * 0.55, ry + 1.502, 0.28, rx + 0.29 + q * 0.55, ry + 1.502, 0.28, NIGHT > 0.3 ? '#ffe9a0' : '#c9d6e2');
        }
        windows(rx + 1.3, ry + 0.2, 0.55, 1.3, 0, 0.46, '#6d88a6', 0.24, b.x * 5);
        // Schlauchturm
        box(rx + 0.2, ry + 0.25, 0.3, 0.3, 0.46, 0.75, '#a02d24', '#e6ddd0', true);
        if (D1) box(rx + 0.6, ry + 1.62, 0.34, 0.16, 0.005, 0.12, '#d63a2c', '#d63a2c', true);
        emblem(rx + 1.1, ry + 0.9, 0.46, 'F', '#7c1c14');
        break;
      }
      case 'school': {
        roofBox(rx + 0.12, ry + 0.12, 1.76, 0.7, 0, 0.5, '#c97a35', '#f0dfbd');
        windows(rx + 0.12, ry + 0.12, 1.76, 0.7, 0, 0.5, '#6d88a6', 0.24, b.x * 3);
        roofBox(rx + 0.12, ry + 0.82, 0.6, 0.7, 0, 0.42, '#c97a35', '#f0dfbd', true);
        windows(rx + 0.12, ry + 0.82, 0.6, 0.7, 0, 0.42, '#6d88a6', 0.21, b.x * 9);
        // Sportplatz
        flat(rx + 0.85, ry + 0.95, 1.0, 0.9, 0.004, '#c8663c');
        flat(rx + 0.92, ry + 1.02, 0.86, 0.76, 0.005, '#5fae52');
        if (D1) { flat(rx + 1.345, ry + 1.02, 0.012, 0.76, 0.006, '#f2f2f2'); smallTree(rx + 0.3, ry + 1.75, 0.13, 0, v); }
        line(rx + 1.9, ry + 0.9, 0, rx + 1.9, ry + 0.9, 1.0, '#d8d8d8', 1);
        ctx.fillStyle = col('#2e86de'); ctx.fillRect(PX(rx + 1.9, ry + 0.9), PY(rx + 1.9, ry + 0.9, 1.0), TW2 * 0.32, TW2 * 0.18);
        emblem(rx + 1, ry + 0.47, 0.5, 'S', '#8a4f1c');
        break;
      }
      case 'hospital': {
        roofBox(rx + 0.12, ry + 0.9, 1.76, 0.75, 0, 0.5, '#d9dde2', '#eef0f3');
        windows(rx + 0.12, ry + 0.9, 1.76, 0.75, 0, 0.5, '#7fa3c4', 0.2, b.x * 11);
        const h = 1.15;
        roofBox(rx + 0.3, ry + 0.15, 1.4, 0.85, 0, h, '#e3e6ea', '#f4f5f7', true);
        windows(rx + 0.3, ry + 0.15, 1.4, 0.85, 0.5, h - 0.5, '#7fa3c4', 0.19, b.x * 13);
        shadow(rx + 0.3, ry + 0.15, 1.4, 0.85, h);
        // Hubschrauberlandeplatz und rotes Kreuz
        ellipseAt(rx + 0.72, ry + 0.57, h + 0.004, 0.2, '#7d868f');
        if (TW2 >= 9) { ctx.fillStyle = col('#f5f5f5'); ctx.font = 'bold ' + Math.round(TW2 * 0.34) + 'px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('H', PX(rx + 0.72, ry + 0.57), PY(rx + 0.72, ry + 0.57, h)); }
        flat(rx + 1.27, ry + 0.37, 0.14, 0.42, h + 0.004, '#e02424');
        flat(rx + 1.13, ry + 0.51, 0.42, 0.14, h + 0.004, '#e02424');
        if (D1) { box(rx + 0.85, ry + 1.65, 0.3, 0.14, 0, 0.2, '#e02424', '#f2f2f2', true); box(rx + 1.5, ry + 1.75, 0.26, 0.13, 0.005, 0.09, '#f5f5f5', '#f5f5f5', true); }
        if (NIGHT > 0.3) glow(rx + 1, ry + 1.7, 0.2, 0.7, 0.6);
        break;
      }
      case 'park': {
        flat(rx, ry + 0.45, 1, 0.1, 0.004, '#d8c79a');
        flat(rx + 0.45, ry, 0.1, 1, 0.004, '#d8c79a');
        if (v & 1) {
          ellipseAt(rx + 0.5, ry + 0.5, 0.005, 0.2, '#d8d3c4');
          ellipseAt(rx + 0.5, ry + 0.5, 0.006, 0.16, '#4aa3df');
          if (D1) { ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(PX(rx + 0.5, ry + 0.5), PY(rx + 0.5, ry + 0.5, 0.12), Math.max(1, TW2 * 0.05), 0, Math.PI * 2); ctx.fill(); }
        } else {
          ellipseAt(rx + 0.5, ry + 0.5, 0.005, 0.15, '#e8b3c8');
          ellipseAt(rx + 0.5, ry + 0.5, 0.006, 0.08, '#f4d35e');
        }
        if (D2) { box(rx + 0.6, ry + 0.38, 0.14, 0.04, 0, 0.04, '#8b6b4a', '#7a5c3e', true); box(rx + 0.26, ry + 0.58, 0.14, 0.04, 0, 0.04, '#8b6b4a', '#7a5c3e', true); }
        smallTree(rx + 0.2, ry + 0.2, 0.15, 0, v);
        smallTree(rx + 0.8, ry + 0.2, 0.13, v & 2 ? 1 : 0, v + 1);
        smallTree(rx + 0.2, ry + 0.8, 0.13, 0, v + 2);
        smallTree(rx + 0.8, ry + 0.8, 0.15, v & 4 ? 1 : 0, v + 3);
        if (NIGHT > 0.3) glow(rx + 0.5, ry + 0.5, 0.2, 0.5, 0.45);
        break;
      }
      case 'cityhall': {
        flat(rx + 0.05, ry + 0.05, 1.9, 1.9, 0.004, '#d8d2c2');
        box(rx + 0.15, ry + 0.25, 1.7, 1.25, 0, 0.08, '#cfc7b3', '#bdb4a0');
        roofBox(rx + 0.2, ry + 0.3, 1.6, 1.1, 0.08, 0.6, '#8f7f6a', '#ece4d0', true);
        shadow(rx + 0.2, ry + 0.3, 1.6, 1.1, 1.4);
        windows(rx + 0.2, ry + 0.3, 1.6, 1.1, 0.08, 0.6, '#5d7894', 0.3, b.x * 3);
        // Säulenvorbau mit Giebel an der Vorderseite
        if (D1) {
          const fy = ry + 1.4, z0 = 0.08, z1 = 0.6;
          box(rx + 0.55, fy, 0.9, 0.14, z0, 0.04, '#e9e1cd', '#d6ceba', true);
          for (let k = 0; k < 6; k++) box(rx + 0.58 + k * 0.155, fy + 0.04, 0.05, 0.05, z0 + 0.04, z1 - z0 - 0.04, '#f2ecdc', '#f6f0e2', true);
          box(rx + 0.55, fy, 0.9, 0.14, z1, 0.06, '#e9e1cd', '#e0d8c4', true);
          tri(rx + 0.55, fy + 0.14, z1 + 0.06, rx + 1.45, fy + 0.14, z1 + 0.06, rx + 1.0, fy + 0.14, z1 + 0.3, '#efe7d3', 0.95);
          for (let k = 0; k < 3; k++) box(rx + 0.6, fy + 0.14 + k * 0.05, 0.8, 0.05, 0, 0.06 - k * 0.02, '#d5cdb9', '#c9c1ad', true);
        }
        // Turm mit Uhr und Kuppel
        box(rx + 0.8, ry + 0.6, 0.4, 0.4, 0.68, 0.7, '#8f7f6a', '#e6ddc8', true);
        if (D1) { ellipseAt(rx + 1.0, ry + 1.0, 1.15, 0.07, '#fdfbf4'); line(rx + 1.0, ry + 1.0, 1.15, rx + 1.0, ry + 1.0, 1.21, '#333', 1); }
        cyl(rx + 1.0, ry + 0.8, 0.16, 1.38, 0.1, '#5f8f77', '#e6ddc8');
        ellipseAt(rx + 1.0, ry + 0.8, 1.52, 0.15, '#5f8f77', 1.05);
        line(rx + 1.0, ry + 0.8, 1.55, rx + 1.0, ry + 0.8, 1.95, '#cfcfcf', 1);
        ctx.fillStyle = col('#d63a2c'); ctx.fillRect(PX(rx + 1.0, ry + 0.8), PY(rx + 1.0, ry + 0.8, 1.95), TW2 * 0.24, TW2 * 0.13);
        smallTree(rx + 0.15, ry + 1.85, 0.13, 0, v); smallTree(rx + 1.85, ry + 1.85, 0.13, 0, v + 1);
        if (NIGHT > 0.3) { glow(rx + 1.0, ry + 1.5, 0.4, 1.0, 0.6); glow(rx + 1.0, ry + 1.0, 1.15, 0.35, 0.9); }
        break;
      }
      case 'lighthouse': {
        const cx = rx + 0.5, cy = ry + 0.5;
        box(rx + 0.18, ry + 0.18, 0.64, 0.64, 0, 0.18, '#a39d92', '#bfb8ab');
        for (let k = 0; k < 5; k++) cyl(cx, cy, 0.16 - k * 0.012, 0.18 + k * 0.34, 0.34, k % 2 ? '#c0392b' : '#f4f4f0', k % 2 ? '#c0392b' : '#f4f4f0');
        const zt = 0.18 + 5 * 0.34;
        cyl(cx, cy, 0.17, zt, 0.04, '#333', '#3b3b3b');
        cyl(cx, cy, 0.1, zt + 0.04, 0.2, NIGHT > 0.3 ? '#fff3b0' : '#b9d9ee', NIGHT > 0.3 ? '#ffe48a' : '#9ec4dc');
        cyl(cx, cy, 0.11, zt + 0.24, 0.06, '#c0392b', '#a83226');
        if (NIGHT > 0.25) {
          // kreisender Lichtstrahl
          const ang = t * 0.0012, x0 = PX(cx, cy), y0 = PY(cx, cy, zt + 0.14), L = TW2 * 9;
          ctx.globalCompositeOperation = 'lighter';
          for (const off of [0, Math.PI]) {
            const a1 = ang + off, gr = ctx.createLinearGradient(x0, y0, x0 + Math.cos(a1) * L, y0 + Math.sin(a1) * L * 0.5);
            gr.addColorStop(0, 'rgba(255,240,170,' + (0.45 * NIGHT).toFixed(2) + ')'); gr.addColorStop(1, 'rgba(255,240,170,0)');
            ctx.fillStyle = gr;
            ctx.beginPath(); ctx.moveTo(x0, y0);
            ctx.lineTo(x0 + Math.cos(a1 - 0.09) * L, y0 + Math.sin(a1 - 0.09) * L * 0.5);
            ctx.lineTo(x0 + Math.cos(a1 + 0.09) * L, y0 + Math.sin(a1 + 0.09) * L * 0.5);
            ctx.closePath(); ctx.fill();
          }
          ctx.globalCompositeOperation = 'source-over';
          glow(cx, cy, zt + 0.14, 0.9, 1);
        }
        break;
      }
      case 'tvtower': {
        flat(rx + 0.1, ry + 0.1, 1.8, 1.8, 0.004, '#cfcfc8');
        roofBox(rx + 0.25, ry + 0.25, 1.5, 1.5, 0, 0.3, '#9aa1a8', '#c9cdd1');
        windows(rx + 0.25, ry + 0.25, 1.5, 1.5, 0, 0.3, '#6d88a6', 0.15, b.x * 7);
        const cx = rx + 1.0, cy = ry + 1.0;
        cyl(cx, cy, 0.12, 0.3, 2.9, '#d9dad6', '#e3e4e0');
        // Kugel mit Aussichtsplattform
        const zs = 3.35, xs = PX(cx, cy), ys = PY(cx, cy, zs), rs = TW2 * 0.42;
        ctx.fillStyle = col('#b8bec4'); ctx.beginPath(); ctx.arc(xs, ys, rs, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = col('#dfe4e8'); ctx.beginPath(); ctx.arc(xs - rs * 0.25, ys - rs * 0.28, rs * 0.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = NIGHT > 0.3 ? LIT : col('#3f5f7f');
        ctx.fillRect(xs - rs, ys - rs * 0.12, rs * 2, rs * 0.24);
        cyl(cx, cy, 0.07, zs + 0.28, 0.5, '#d9dad6', '#e3e4e0');
        for (let k = 0; k < 4; k++) line(cx, cy, zs + 0.78 + k * 0.2, cx, cy, zs + 0.98 + k * 0.2, k % 2 ? '#f4f4f4' : '#d63a2c', Math.max(1, TW2 / 22));
        if (((t / 700) | 0) % 2 || NIGHT < 0.3) { ctx.fillStyle = '#ff3b30'; ctx.beginPath(); ctx.arc(PX(cx, cy), PY(cx, cy, zs + 1.6), Math.max(1.5, TW2 / 16), 0, Math.PI * 2); ctx.fill(); }
        if (NIGHT > 0.3) { glow(cx, cy, zs, 1.2, 0.8); glow(cx, cy, zs + 1.6, 0.4, 1); }
        break;
      }
      case 'stadium': {
        const cx = rx + 1.5, cy = ry + 1.5, N = 36, ro = 1.4, ri = 1.0, H = 0.6;
        const ring = (r, z) => { const p = []; for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.85, z]); } return p; };
        const pathOf = (pts, c, f) => {
          ctx.fillStyle = col(c, f); ctx.beginPath();
          pts.forEach((p, k) => (k ? ctx.lineTo(PX(p[0], p[1]), PY(p[0], p[1], p[2])) : ctx.moveTo(PX(p[0], p[1]), PY(p[0], p[1], p[2]))));
          ctx.closePath(); ctx.fill();
        };
        shadow(rx + 0.2, ry + 0.3, 2.6, 2.4, H);
        const wall = [];
        for (let k = 0; k <= N / 2; k++) { const a = -Math.PI / 4 + k / N * Math.PI * 2; wall.push([cx + Math.cos(a) * ro, cy + Math.sin(a) * ro * 0.85, H]); }
        for (let k = N / 2; k >= 0; k--) { const a = -Math.PI / 4 + k / N * Math.PI * 2; wall.push([cx + Math.cos(a) * ro, cy + Math.sin(a) * ro * 0.85, 0]); }
        pathOf(wall, '#8d96a0');
        pathOf(ring(ro, H), '#c2c9d1');
        pathOf(ring(ro - 0.1, H * 0.85), '#3f6fb5');
        pathOf(ring(ri + 0.14, H * 0.6), '#c9504f');
        pathOf(ring(ri, 0.08), '#4caf50', NIGHT > 0.3 ? 1.5 : 1);
        if (TW2 >= 8) {
          for (let k = 0; k < 6; k++) flat(cx - 0.6 + k * 0.2, cy - 0.38, 0.1, 0.76, 0.085, '#5cbf60', NIGHT > 0.3 ? 1.5 : 1);
          flat(cx - 0.01, cy - 0.38, 0.02, 0.76, 0.09, '#fff');
        }
        // Flutlichtmasten
        for (const [mx, my] of [[0.25, 0.4], [2.75, 0.4], [0.25, 2.6], [2.75, 2.6]]) {
          line(rx + mx, ry + my, 0, rx + mx, ry + my, 1.5, '#9aa2aa', Math.max(1, TW2 / 20));
          box(rx + mx - 0.08, ry + my - 0.04, 0.16, 0.08, 1.5, 0.1, '#e8e8e8', '#cfd3d7', true);
          if (NIGHT > 0.25) { glow(rx + mx, ry + my, 1.55, 0.9, 1); }
        }
        if (NIGHT > 0.25) glow(cx, cy, 0.1, 2.2, 0.55, 0.5);
        break;
      }
    }
  }

  function drawFire(i, rx, ry, t, h) {
    const f = (t * 0.01 + i) % (Math.PI * 2);
    h = h || 0.3;
    // Rauchsäule über dem Dach
    if (D1) for (let k = 0; k < 6; k++) {
      const ph = (t * 0.0004 + k / 6 + (i % 7) * 0.1) % 1, r = TW2 * (0.3 + ph * 0.9);
      ctx.fillStyle = 'rgba(45,40,40,' + (0.5 * (1 - ph)).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(PX(rx + 0.5, ry + 0.5) + ph * TW2 * 1.2, PY(rx + 0.5, ry + 0.5, h + 0.2) - ph * ZS * 2.2, r, 0, Math.PI * 2); ctx.fill();
    }
    // bei hohen Gebäuden schlagen die Flammen oben aus den Fenstern
    if (h > 0.6) for (let k = 0; k < 2; k++) {
      const z = h * (0.55 + k * 0.3), x = PX(rx + 0.55 + k * 0.1, ry + 0.8), y = PY(rx + 0.55 + k * 0.1, ry + 0.8, z), g = 1 + 0.15 * Math.sin(f * 1.7 + k);
      ctx.fillStyle = '#e74c3c'; ctx.beginPath(); ctx.arc(x, y, TW2 * 0.46 * g, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f39c12'; ctx.beginPath(); ctx.arc(x, y - TH2 * 0.3, TW2 * 0.3 * g, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(x, y - TH2 * 0.45, TW2 * 0.15 * g, 0, Math.PI * 2); ctx.fill();
      glow(rx + 0.6, ry + 0.8, z, 1.0, 0.9);
    }
    const x = PX(rx + 0.5, ry + 0.5), y = PY(rx + 0.5, ry + 0.5, 0.25);
    ctx.fillStyle = 'rgba(50,40,40,0.4)'; ctx.beginPath(); ctx.arc(x + TW2 * 0.2, y - ZS * 0.9, TW2 * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e74c3c'; ctx.beginPath(); ctx.arc(x, y, TW2 * (0.55 + 0.08 * Math.sin(f)), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f39c12'; ctx.beginPath(); ctx.arc(x - TW2 * 0.05, y - TH2 * 0.3, TW2 * (0.38 + 0.06 * Math.cos(f * 1.3)), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(x + TW2 * 0.05, y - TH2 * 0.5, TW2 * (0.2 + 0.05 * Math.sin(f * 2)), 0, Math.PI * 2); ctx.fill();
    glow(rx + 0.5, ry + 0.5, 0.3, 1.6, 1);
  }

  // ---------- Overlays ----------
  function heat(v, a) {
    v = SC.clamp(v, 0, 1);
    const r = v < 0.5 ? Math.round(510 * v) : 255, g = v < 0.5 ? 220 : Math.round(220 - (v - 0.5) * 440);
    return 'rgba(' + r + ',' + g + ',40,' + a + ')';
  }
  function overlayColor(s, mode, i) {
    const k = s.kind[i];
    switch (mode) {
      case 'power': return (k !== K.EMPTY && k !== K.RUBBLE) ? (s.powered[i] ? 'rgba(60,230,100,0.6)' : 'rgba(240,40,40,0.65)') : null;
      case 'pollution': return s.pollution[i] > 4 ? heat(s.pollution[i] / 200, 0.6) : null;
      case 'crime': return s.crime[i] > 2 ? heat(s.crime[i] / 70, 0.6) : null;
      case 'landValue': {
        if (s.terrain[i] === T.WATER) return null;
        const v = s.landValue[i] / 100;
        return 'rgba(' + Math.round(220 - v * 200) + ',' + Math.round(80 + v * 150) + ',' + Math.round(200 - v * 120) + ',0.6)';
      }
      case 'traffic': return SC.isRoad(k) ? heat(s.traffic[i] / 160, 0.8) : null;
      case 'police': case 'fire': case 'school': case 'hospital': {
        const v = s.cov[mode][i];
        return v > 0 ? 'rgba(40,140,255,' + (0.15 + v * 0.55).toFixed(2) + ')' : null;
      }
      case 'roads': return k === K.ZONE ? (s.roadDist[i] <= 3 ? 'rgba(60,230,100,0.55)' : 'rgba(240,40,40,0.65)') : null;
    }
    return null;
  }

  function drawClouds(s, a, shadowsOnly) {
    if (NIGHT > 0.75) return;
    for (const c of a.clouds) {
      for (let k = 0; k < 3; k++) {
        const ox = (SC.hash(c.seed * 7 + k) - 0.5) * c.r, oy = (SC.hash(c.seed * 11 + k) - 0.5) * c.r * 0.6, r = c.r * (0.55 + 0.3 * SC.hash(c.seed + k * 3));
        const [wx, wy] = rotF(s, c.x + ox, c.y + oy);
        if (shadowsOnly) {
          ctx.fillStyle = 'rgba(15,25,45,' + (0.09 * (1 - NIGHT)).toFixed(3) + ')';
          ctx.beginPath(); ctx.ellipse(PX(wx, wy), PY(wx, wy, 0), r * TW2 * 1.414, r * TH2 * 1.414, 0, 0, Math.PI * 2); ctx.fill();
        } else {
          // Wolken selbst nur aus großer Entfernung sichtbar
          ctx.fillStyle = 'rgba(255,255,255,' + (0.45 * (1 - NIGHT)).toFixed(3) + ')';
          ctx.beginPath(); ctx.ellipse(PX(wx - 2, wy - 2), PY(wx - 2, wy - 2, 0) - TW2 * 18, r * TW2 * 1.2, r * TH2 * 1.1, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }
  function drawWeather(t, rain, snow) {
    if (rain > 0.01) {
      // trübes Licht, dann Regenschlieren in zwei Ebenen (nah: länger und heller)
      ctx.fillStyle = 'rgba(35,45,65,' + (0.32 * rain).toFixed(3) + ')';
      ctx.fillRect(0, 0, R.cw, R.ch);
      for (const [layer, len, a, wdt, dens] of [[0, 12, 0.35, 1, 1600], [1, 22, 0.6, 1.4, 5200]]) {
        ctx.strokeStyle = 'rgba(205,220,240,' + (a * rain).toFixed(3) + ')';
        ctx.lineWidth = wdt;
        ctx.beginPath();
        const n = Math.round(R.cw * R.ch / dens * rain);
        for (let k = 0; k < n; k++) {
          const q = k * 2 + layer, sp = (layer ? 1.5 : 1.0) * (0.9 + SC.hash(q * 3) * 0.3);
          const y = (SC.hash(q * 7) * (R.ch + 60) + t * 1.0 * sp) % (R.ch + 60) - 30, x = (SC.hash(q * 13) * R.cw - y * 0.25 + R.cw * 2) % R.cw;
          ctx.moveTo(x, y); ctx.lineTo(x - len * 0.25, y + len);
        }
        ctx.stroke();
      }
    }
    if (snow > 0.01) {
      ctx.fillStyle = 'rgba(60,70,90,' + (0.12 * snow).toFixed(3) + ')';
      ctx.fillRect(0, 0, R.cw, R.ch);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.85 * snow).toFixed(3) + ')';
      const n = Math.round(R.cw * R.ch / 3200 * snow);
      for (let k = 0; k < n; k++) {
        const sp = 0.5 + SC.hash(k * 3) * 0.5, y = (SC.hash(k * 7) * R.ch + t * 0.05 * sp) % (R.ch + 20) - 10;
        const x = (SC.hash(k * 13) * R.cw + Math.sin(t * 0.001 + k) * 12 + R.cw) % R.cw, r = 1 + SC.hash(k * 5) * 1.6;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawSky(grey) {
    if (!skyDay) {
      skyDay = ctx.createLinearGradient(0, 0, 0, R.ch);
      skyDay.addColorStop(0, '#5d9bd6'); skyDay.addColorStop(0.55, '#a9cdea'); skyDay.addColorStop(1, '#f2d7b0');
      skyNight = ctx.createLinearGradient(0, 0, 0, R.ch);
      skyNight.addColorStop(0, '#070b1e'); skyNight.addColorStop(0.6, '#141d42'); skyNight.addColorStop(1, '#2b2f5e');
    }
    ctx.fillStyle = skyDay;
    ctx.fillRect(0, 0, R.cw, R.ch);
    if (NIGHT > 0.01) {
      ctx.globalAlpha = Math.min(1, NIGHT * 1.15);
      ctx.fillStyle = skyNight;
      ctx.fillRect(0, 0, R.cw, R.ch);
      if (NIGHT > 0.5) {
        ctx.fillStyle = '#fff';
        for (let k = 0; k < 60; k++) {
          ctx.globalAlpha = (NIGHT - 0.5) * 2 * (0.3 + 0.7 * SC.hash(k * 7));
          ctx.fillRect(SC.hash(k * 3 + 1) * R.cw, SC.hash(k * 5 + 2) * R.ch, 1.5, 1.5);
        }
      }
      ctx.globalAlpha = 1;
    }
    if (grey > 0.01) { ctx.fillStyle = 'rgba(120,128,140,' + (0.6 * grey).toFixed(3) + ')'; ctx.fillRect(0, 0, R.cw, R.ch); }
  }

  // ---------- Hauptzeichnung ----------
  R.draw = function (s, t, ui) {
    S = s;
    setScale();
    NIGHT = ui.overlay ? 0 : SC.clamp(ui.night || 0, 0, 1);
    NL = Math.round(NIGHT * 8);
    SEASON = SC.seasonOf(s.month);
    SUN=Math.sin(((ui.sun??.32)-.3)*Math.PI*1.5);
    const rain = ui.overlay ? 0 : ui.rain || 0, snow = ui.overlay ? 0 : ui.snow || 0;
    WET = rain > 0.3;
    ZK = 1;
    glows.length = 0;
    const g = gfx(s);
    const ag = agents(s, g);
    stepAgents(s, g, ag, t, ui);
    // Neu gebaute oder gewachsene Gebäude merken -> sie "wachsen" kurz aus dem Boden
    for (let i = 0; i < s.N; i++) {
      if (s.lvl[i] !== g.prev[i] || s.kind[i] !== g.prevKind[i]) {
        if ((s.kind[i] === K.ZONE && s.lvl[i] > g.prev[i]) || (s.kind[i] === K.BUILDING && g.prevKind[i] !== K.BUILDING)) g.born[i] = t;
        g.prev[i] = s.lvl[i]; g.prevKind[i] = s.kind[i];
        g.rev++;
      }
      if(s.street[i]!==g.prevStreet[i]) {g.prevStreet[i]=s.street[i];g.rev++;}
      if (s.terrain[i] !== g.prevTer[i]) { g.prevTer[i] = s.terrain[i]; g.rev++; }
    }
    const grow = i => {
      const b = g.born[i];
      if (!b) return 1;
      const u = (t - b) / (s.kind[i]===K.BUILDING||s.lvl[i]>1 ? 2100 : 650);
      if (u >= 1) { g.born[i] = 0; return 1; }
      return Math.max(0.04, u*(2-u));
    };

    const [RW, RH] = dims(s);
    // Sichtbarer Bereich in gedrehten Kachelkoordinaten
    const maxH = 5.8 * ZS;
    const cs = [[0, -TH2], [R.cw, -TH2], [0, R.ch + maxH], [R.cw, R.ch + maxH]].map(([sx, sy]) => {
      const a = (sx + view.x) / TW2, b = (sy + view.y) / TH2;
      return [(a + b) / 2, (b - a) / 2];
    });
    const rx0 = Math.max(0, Math.floor(Math.min(...cs.map(c => c[0]))) - 1), rx1 = Math.min(RW - 1, Math.ceil(Math.max(...cs.map(c => c[0]))));
    const ry0 = Math.max(0, Math.floor(Math.min(...cs.map(c => c[1]))) - 1), ry1 = Math.min(RH - 1, Math.ceil(Math.max(...cs.map(c => c[1]))));
    const visible = (rx, ry, extraBottom) => {
      const x = (rx - ry) * TW2 - view.x, y = (rx + ry) * TH2 - view.y;
      return x > -TW2 * 2 && x < R.cw + TW2 * 2 && y > -TH2 * 3 && y < R.ch + TH2 + extraBottom;
    };

    // Himmel, Boden und Overlay ändern sich selten: in einen Zwischenspeicher zeichnen und nur bei Bedarf erneuern
    // (Wasser-Animation in ~3 Schritten pro Sekunde)
    const grey = Math.max(rain, snow * 0.7);
    const key = [view.x, view.y, view.ts, R.rot, NL, g.rev, (t / 350) | 0, R.cw, R.ch, dpr, ui.overlay || '', ui.overlay ? s.month : 0, s.W, SEASON, WET, Math.round(grey * 10)].join('|');
    const pw = Math.round(R.cw * dpr), ph = Math.round(R.ch * dpr);
    if (!groundCanvas) { groundCanvas = document.createElement('canvas'); groundCtx = groundCanvas.getContext('2d'); }
    if (groundCanvas.width !== pw || groundCanvas.height !== ph) { groundCanvas.width = pw; groundCanvas.height = ph; groundKey = ''; }
    const mainCtx = ctx;
    if (key !== groundKey) {
    groundKey = key;
    ctx = groundCtx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    drawSky(grey);

    // Erdkante am vorderen Kartenrand
    quad(RW, 0, 0, RW, RH, 0, RW, RH, -0.9, RW, 0, -0.9, '#6b4f36');
    quad(0, RH, 0, RW, RH, 0, RW, RH, -0.9, 0, RH, -0.9, '#8a6847');

    // Pass 1: Boden
    for (let ry = ry0; ry <= ry1; ry++)
      for (let rx = rx0; rx <= rx1; rx++) {
        if (!visible(rx, ry, 0)) continue;
        const [mx, my] = unrotF(s, rx + 0.5, ry + 0.5);
        const x = Math.floor(mx), y = Math.floor(my);
        drawGround(s, g, y * s.W + x, x, y, rx, ry, t);
      }

    // Overlay
    if (ui.overlay) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(0, 0, R.cw, R.ch);
      for (let ry = ry0; ry <= ry1; ry++)
        for (let rx = rx0; rx <= rx1; rx++) {
          if (!visible(rx, ry, 0)) continue;
          const [mx, my] = unrotF(s, rx + 0.5, ry + 0.5);
          const c = overlayColor(s, ui.overlay, Math.floor(my) * s.W + Math.floor(mx));
          if (c) flatRaw(rx, ry, 1, 1, 0.01, c);
        }
    }
    ctx = mainCtx;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(groundCanvas, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Gebäudeliste: vordere Ecke -> Gebäude
    const front = new Map();
    for (const b of s.buildings) {
      const bt = SC.BTYPES[b.t];
      const [bx, by, bw, bd] = mapRect(s, b.x, b.y, bt.size, bt.size);
      front.set((by + bd - 1) * RW + (bx + bw - 1), { b, rx: bx, ry: by });
    }

    // Fahrzeuge und Boote nach Kachel einsortieren (für die richtige Überdeckung)
    const onTile = new Map();
    const put = (i, o) => { const l = onTile.get(i); if (l) l.push(o); else onTile.set(i, [o]); };
    for (const c of ag.cars) put(c.i, c);
    for (const b of SC.Transit.vehicles(s, ag.busTime)) put(b.i, Object.assign(b, { bus: true }));
    for (const b of ag.boats) put(Math.floor(b.y) * s.W + Math.floor(b.x), b);
    for (const [fi, tr] of ag.trucks) {
      if (!tr.path || !tr.path.length) continue;
      const d = Math.min(tr.path.length - 1, (t - tr.t0) / 1000 * 3.2), k = Math.floor(d), f = d - k;
      const i0 = tr.path[k], i1 = tr.path[Math.min(k + 1, tr.path.length - 1)];
      const x0 = i0 % s.W, y0 = (i0 / s.W) | 0, x1 = i1 % s.W, y1 = (i1 / s.W) | 0;
      const v = [Math.sign(x1 - x0), Math.sign(y1 - y0)];
      if (!v[0] && !v[1]) v[0] = 1;
      put(i0, { truck: true, x: x0 + 0.5 + (x1 - x0) * f - v[1] * 0.18, y: y0 + 0.5 + (y1 - y0) * f + v[0] * 0.18, v, seed: fi });
    }
    const drawMovers = (i, water) => {
      const l = onTile.get(i);
      if (!l || TW2 < 9) return;
      const z = water ? 0.19 : 0.012;
      for (const o of l) {
        if (o.bus) drawVehicle(s, o.x, o.y, o.v, z, o.color, 'linebus', t);
        else if (o.truck) drawVehicle(s, o.x, o.y, o.v, z, '#d63a2c', 'truck', t, o.seed);
        else if (o.din != null) { const [mx, my, v] = carPos(s, o); drawVehicle(s, mx, my, v, z, o.c, o.type, t); }
        else drawBoat(s, o, t);
      }
    };

    // Pass 2: Objekte diagonal von hinten nach vorn
    const objAlpha = ui.overlay ? 0.35 : 1;
    const blink = ((t / 450) | 0) % 2 === 0;
    for (let d = rx0 + ry0; d <= rx1 + ry1; d++) {
      const ra = Math.max(rx0, d - ry1), rb = Math.min(rx1, d - ry0);
      for (let rx = ra; rx <= rb; rx++) {
        const ry = d - rx;
        if (!visible(rx, ry, maxH)) continue;
        const [mx, my] = unrotF(s, rx + 0.5, ry + 0.5);
        const x = Math.floor(mx), y = Math.floor(my), i = y * s.W + x, k = s.kind[i];
        ctx.globalAlpha = objAlpha;
        if (k === K.EMPTY && s.terrain[i] === T.TREES) drawTrees(g, i, rx, ry);
        else if (k === K.ZONE && s.lvl[i] > 0) {
          const illuminated=NIGHT;
          if(!s.powered[i]) NIGHT=0;
          ZK=grow(i);
          const growing=ZK<.96 && s.lvl[i]>1;
          if(!complex(s,i,rx,ry)) drawZone(s,i,rx,ry,t);
          if(D1 && SC.Civic.solar(s,i)) flat(rx+.23,ry+.26,.46,.32,ZH[s.lvl[i]]+.05,'#244774');
          NIGHT=illuminated;
          ZK=1;
          if(growing && D1 && i%4===0)crane(rx,ry,ZH[s.lvl[i]],t);
        }
        else if (k === K.WIRE && TW2 >= 5) drawWire(s, x, y, rx, ry);
        else if (SC.isRoad(k)) {
          drawRoadObjects(s, i, x, y, rx, ry, t);
          drawMovers(i, s.terrain[i] === T.WATER);
          if (k === K.ROADWIRE && TW2 >= 5) drawWire(s, x, y, rx, ry);
        } else if (k === K.EMPTY && s.terrain[i] === T.WATER) {
          drawMovers(i, true);
        } else if (k === K.BUILDING) {
          const f = front.get(ry * RW + rx);
          if (f) {
            ZK = grow(f.b.y * s.W + f.b.x);
            const ambientNight=NIGHT;
            if(!SC.Civic.working(s,f.b)) NIGHT=0;
            drawService(s, f.b, f.rx, f.ry, t);
            NIGHT=ambientNight;
            const buildingSite=ZK<.96;
            ZK = 1;
            const bt = SC.BTYPES[f.b.t];
            if(buildingSite && D1 && bt.size>1) crane(rx,ry,1.8,t);
            if (!SC.freePower(bt) && !s.powered[i] && blink) {
              const sz = bt.size;
              bolt(PX(f.rx + sz / 2, f.ry + sz / 2), PY(f.rx + sz / 2, f.ry + sz / 2, 1.6), Math.max(10, TW2 * 0.7));
            }
          }
        }
        ctx.globalAlpha = 1;
        if(s.effects.has('flood') && !s.cov.levee[i] && s.terrain[i]!==T.WATER && SC.Civic.shore(s,i)) flatRaw(rx,ry,1,1,.04,'rgba(49,153,214,.69)');
        if (s.fire[i]) drawFire(i, rx, ry, t, k === K.ZONE ? ZH[s.lvl[i]] + (s.lvl[i] === 3 ? (s.vari[i] % 4) * 0.28 : 0) : 0.5);
        else if (blink && k === K.ZONE && !s.powered[i] && TW2 >= 8 && (s.lvl[i] > 0 || (x + y) % 3 === 0))
          bolt(PX(rx + 0.5, ry + 0.5), PY(rx + 0.5, ry + 0.5, ZH[s.lvl[i]] + 0.35), Math.max(7, TW2 * 0.5));
      }
    }
    ctx.globalAlpha = 1;
    if (!ui.overlay) {
      drawClouds(s, ag, true);
      drawWeather(t, rain, snow);
      if (TW2 < 9) drawClouds(s, ag, false);
    }
    if(!ui.overlay)for(const a of s.civic.active)gathering(s,a,t);
    drawGlows();
    if(!ui.overlay)ambience(s,t,ui);
    SC.Transit.drawPlan(ctx,s,(mx,my)=>{const [wx,wy]=rotF(s,mx,my);return [PX(wx,wy),PY(wx,wy,.03)];},TW2,ui);

    // Vorschau
    const pv = ui.preview;
    const outline = (x, y, sz, fill, stroke) => {
      const [wx, wy, w, d] = mapRect(s, x, y, sz, sz);
      flatRaw(wx, wy, w, d, 0.02, fill);
      ctx.strokeStyle = stroke; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(PX(wx, wy), PY(wx, wy, 0.02)); ctx.lineTo(PX(wx + w, wy), PY(wx + w, wy, 0.02));
      ctx.lineTo(PX(wx + w, wy + d), PY(wx + w, wy + d, 0.02)); ctx.lineTo(PX(wx, wy + d), PY(wx, wy + d, 0.02));
      ctx.closePath(); ctx.stroke();
    };
    if (pv) {
      if (pv.radius) {
        const [wx, wy] = rotF(s, pv.cx, pv.cy);
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.setLineDash([6, 4]); ctx.lineWidth = 1.5;
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.beginPath();
        ctx.ellipse(PX(wx, wy), PY(wx, wy, 0), pv.radius * TW2 * Math.SQRT2, pv.radius * TH2 * Math.SQRT2, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      }
      for (const p of pv.tiles) {
        const bad = p.c < 0;
        outline(p.x, p.y, pv.size || 1, bad ? 'rgba(255,40,40,0.4)' : (p.c === 0 && !pv.size ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.3)'), bad ? '#ff4d4d' : '#ffffff');
        // halbtransparente Gebäude-Vorschau
        if (pv.ghost && !bad && pv.tiles.length <= 40) {
          const [wx, wy] = mapRect(s, p.x, p.y, pv.size || 1, pv.size || 1);
          const nSave = NIGHT, nlSave = NL;
          NIGHT = 0; NL = 0;
          ctx.globalAlpha = 0.6;
          drawService(s, { t: pv.ghost, x: p.x, y: p.y }, wx, wy, t);
          ctx.globalAlpha = 1;
          NIGHT = nSave; NL = nlSave;
          glows.length = 0;
        }
      }
    }
    if (ui.hover && !pv) outline(ui.hover.x, ui.hover.y, 1, 'rgba(255,255,255,0.15)', 'rgba(255,255,255,0.9)');
  };
})(window.SC);
