'use strict';
/* Heliotown – Benutzeroberfläche, Eingabe, Dialoge, Spielschleife */
(function (SC) {
  let R = SC.Render;
  const Sim = SC.Sim, Act = SC.Act, K = SC.KIND, T = SC.TER;
  const $ = id => document.getElementById(id);
  const esc = SC.esc;
  const t = (key, params) => SC.t(key, params);

  const G = SC.Game = {
    s: null, tool: SC.TOOL.query, speed: 1, overlay: null, hover: null, preview: null,
    drag: null, pan: null, dialogOpen: false, infoTile: null, mouse: { x: 0, y: 0 }, screen: null,
    night: 0, clock: 0, dayNight: true, tickerLoc: null, guideKey: '', guideShown: false
  };

  let panels, progress;
  function refresh(){
    Sim.recomputeAll(G.s); updateTopbar(); updatePreview(); mmTimer=1000;
  }
  const OVERLAYS = [
    [null, '🗺️', 'ov.none'], ['power', '⚡', 'ov.power'], ['roads', '🛣️', 'ov.roads'], ['pollution', '🏭', 'ov.pollution'],
    ['crime', '🚨', 'ov.crime'], ['landValue', '💎', 'ov.landValue'], ['traffic', '🚗', 'ov.traffic'], ['police', '🚓', 'ov.police'],
    ['fire', '🚒', 'ov.fire'], ['school', '🏫', 'ov.school'], ['hospital', '🏥', 'ov.hospital']
  ];
  const GRAD_HEAT = '<div class="grad" style="background:linear-gradient(90deg,#28dc28,#ffdc28,#ff2828)"></div>';
  function legend(key) {
    const green = '<span style="color:#3ce664">■</span> ', red = ' &nbsp; <span style="color:#f02828">■</span> ';
    switch (key) {
      case 'power': return green + t('lg.powered') + red + t('lg.unpowered');
      case 'roads': return green + t('lg.connected') + red + t('lg.noRoad');
      case 'pollution': case 'crime': return t('lg.low') + ' ' + GRAD_HEAT + ' ' + t('lg.high');
      case 'traffic': return t('lg.light') + ' ' + GRAD_HEAT + ' ' + t('lg.jam');
      case 'landValue': return t('lg.low') + ' <div class="grad" style="background:linear-gradient(90deg,#dc50c8,#78a0a0,#14e650)"></div> ' + t('lg.high');
      case 'police': case 'fire': case 'school': case 'hospital': return t('lg.' + key);
    }
    return '';
  }

  // ======================= Initialisierung =======================
  G.init = function () {
    SC.setLang(SC.Storage.getPref('lang', null) || SC.detectLang());
    SC.Render.init($('view'));
    SC.RenderIso.init($('view'));
    R = SC.Storage.getPref('view', '3d') === '2d' ? SC.Render : SC.RenderIso;
    SC.RenderIso.rot = SC.Storage.getPref('rot', 0) | 0;
    G.dayNight = SC.Storage.getPref('daynight', true) !== false;
    G.weatherOn = SC.Storage.getPref('weather', true) !== false;
    SC.Audio.enabled = SC.Storage.getPref('sound', true) !== false;
    // Ton darf der Browser erst nach einer Nutzeraktion abspielen
    const unlockAudio = () => SC.Audio.unlock();
    document.addEventListener('pointerdown', unlockAudio);
    document.addEventListener('keydown', unlockAudio);
    applyStaticTexts();
    buildToolbar();
    buildOverlays();
    window.addEventListener('resize',()=>$('topbar').classList.remove('compact'));
    panels=SC.panels({G,open:openDialog,close:closeDialog,jump:jumpTo,refresh,row,chart,renderer:()=>R});
    progress=SC.progress({G,open:openDialog,close:closeDialog,refresh,describe:SC.describeEffects,
      start:s=>{G.startGame(s);G.setSpeed(0);},
      confirmLeave:()=>{ if(G.s && !confirm(t('ng.confirm'))) return false; if(G.s) autosave(true); return true; }});
    bindTopbar();
    bindCanvas();
    bindKeys();
    $('minimap').addEventListener('pointerdown', minimapJump);
    $('minimap').addEventListener('pointermove', e => { if (e.buttons & 1) minimapJump(e); });
    SC.on('notify', onNotify);
    SC.on('newYear', () => autosave(true));
    const celebrate=()=>{ G.fireworks=performance.now()+4100; SC.Audio.play('chime'); };
    SC.on('milestone',celebrate);
    SC.on('celebrate',celebrate);
    // Bei hohem Spieltempo bleibt Gelegenheit, auf kurze Krisen zu reagieren.
    SC.on('emergency',s=>{ if(G.s===s && G.speed>1) G.setSpeed(1); });
    SC.on('unlock', () => SC.Audio.play('chime'));
    SC.on('fire', () => SC.Audio.play('alarm'));
    window.addEventListener('beforeunload', () => autosave(true));
    setInterval(() => autosave(true), 120000);
    $('fileInput').addEventListener('change', onImportFile);
    if (!SC.Storage.available()) setTimeout(() => toast(t('toast.noStorage'), 'warn', 8000), 500);
    showMainMenu();
    requestAnimationFrame(frame);
  };

  // ======================= Sprache =======================
  function applyStaticTexts() {
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
  }
  G.setLanguage = function (lang) {
    if (lang === SC.lang) return;
    SC.setLang(lang);
    SC.Storage.setPref('lang', SC.lang);
    applyStaticTexts();
    buildToolbar();
    buildOverlays();
    updateViewButtons();
    if (G.s) {
      updateTopbar();
      const lastMsg = G.s.log[G.s.log.length - 1];
      if (lastMsg) setTicker(lastMsg);
      if (G.infoTile) renderInfo();
      G.guideKey = '';
      updateGuide();
    }
    updatePause();
    updatePreview();
  };
  function langPicker(id) {
    return '<div class="langPick" id="' + id + '">' + SC.LANG_LIST.map(l =>
      '<button class="btn small' + (l === SC.lang ? ' primary' : '') + '" data-lang="' + l + '">' + esc(SC.LANGS[l]['lang.name']) + '</button>').join('') + '</div>';
  }
  function bindLangPicker(id, after) {
    $(id).querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => { G.setLanguage(b.dataset.lang); after(); }));
  }

  // ======================= Spielschleife =======================
  let last = 0, acc = 0, uiTimer = 0, mmTimer = 0, frameNo = 0, drawMs = 0, slowMode = false;
  function frame(time) {
    requestAnimationFrame(frame);
    const dt = Math.min(250, last ? time - last : 16);
    last = time;
    const s = G.s;
    if (!s) return;
    if (G.speed > 0 && !G.dialogOpen) {
      acc += dt;
      const per = SC.SPEEDS[G.speed];
      let n = 0;
      while (acc >= per && n < 12) { Sim.tick(s); acc -= per; n++; }
      if (n >= 12) acc = 0;
      if (n > 0 && G.drag) updatePreview();
      G.clock += dt;
    }
    G.sun=G.mode==='photo'?G.photoTime:G.dayNight?(G.clock%300000)/300000:.32;
    G.night=nightAt(G.sun*300000);
    weatherAt(s);
    if(G.weatherOn && s.effects.has('storm')) G.rain=1;
    if(G.weatherOn && s.effects.has('snow')) G.snow=1;
    if(G.mode==='photo') G.hover=null;
    if (s.changed) Sim.afterEdit(s);
    R.clampView(s);
    // Auf langsamen Rechnern nur jedes zweite Bild zeichnen (wird automatisch erkannt)
    frameNo++;
    if (!(slowMode && frameNo % 2)) {
      const t0 = performance.now();
      R.draw(s, time, G);
      drawMs = drawMs * 0.9 + (performance.now() - t0) * 0.1;
      if (drawMs > 14) slowMode = true; else if (drawMs < 9) slowMode = false;
    }
    uiTimer += dt;
    if (uiTimer > 200) {
      uiTimer = 0; updateTopbar(); if (G.infoTile) renderInfo();
      SC.Audio.ambience({ pop: s.stats.pop, night: G.night, rain: G.rain, snow: G.snow, zoom: R.view.ts * (R.is3D ? 1 : 1.3), paused: G.speed === 0 || G.dialogOpen });
    }
    mmTimer += dt;
    if (mmTimer > 600) { mmTimer = 0; SC.Render.drawMinimap(s, $('minimap'), G.overlay, R.viewportCorners(s)); }
  }

  // Tageszeit: ein Tag dauert 5 Minuten Echtzeit, davon gut ein Drittel Dämmerung und Nacht
  function nightAt(clock) {
    const p = (clock % 300000) / 300000;
    const ramp = (a, b) => { const u = SC.clamp((p - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
    return p < 0.75 ? ramp(0.52, 0.64) : 1 - ramp(0.88, 1);
  }

  // Wetter: alle 4 Minuten Spielzeit gibt es mit 35 % Wahrscheinlichkeit einen Schauer von gut einer Minute,
  // im Winter als Schnee. Ergebnis: G.rain bzw. G.snow (0..1)
  function weatherAt(s) {
    G.rain = G.snow = 0;
    if (!G.weatherOn) return;
    const cyc = 240000, idx = Math.floor(G.clock / cyc), p = (G.clock % cyc) / 1000;
    if (SC.hash(idx * 977 + (s.seed % 1000)) > 0.35) return;
    const k = SC.clamp(Math.min((p - 60) / 12, (150 - p) / 12), 0, 1);
    if (SC.seasonOf(s.month) === 0) G.snow = k; else G.rain = k;
  }

  G.startGame = function (s) {
    $('topbar').classList.remove('compact');
    if($('toolSearch').value) buildToolbar();
    $('toolbar').scrollTop=0;
    G.s=s; G.thunder=null; G.fireworks=0; $('toasts').replaceChildren();
    SC.Undo.clear();
    G.clock = 0; G.guideKey = ''; G.guideShown = false; G.tickerLoc = null;
    Sim.recomputeAll(s);
    if(!s.civic.frames.length) SC.Civic.record(s);
    R.setState(s);
    R.view.ts = R.DEFAULT_TS;
    // Kamera auf bebautes Gebiet oder Kartenmitte
    let sx = 0, sy = 0, n = 0;
    for (let i = 0; i < s.N; i++) if (s.kind[i] !== K.EMPTY) { sx += i % s.W; sy += (i / s.W) | 0; n++; }
    if (n) R.centerOn(sx / n, sy / n); else R.centerOn(s.W / 2, s.H / 2);
    ['topbar', 'toolbar', 'side', 'ticker','cityActions'].forEach(id => $(id).classList.remove('hidden'));
    closeDialog();
    G.setTool('query');
    G.setOverlay(null);
    G.setSpeed(1);
    G.infoTile = null; $('infoPanel').classList.add('hidden');
    const lastMsg = s.log[s.log.length - 1];
    if (lastMsg) setTicker(lastMsg); else $('ticker').textContent = '';
    updateTopbar();
    updateViewButtons();
    updatePause();
    mmTimer = 1000;
  };

  // ======================= Ansicht 2D / 3D =======================
  G.setViewMode = function (mode) {
    const next = mode === '2d' ? SC.Render : SC.RenderIso;
    if (next === R) return;
    const c = G.s ? R.getCenter() : null;
    const zoomRel = R.view.ts / R.DEFAULT_TS;
    R = next;
    SC.Storage.setPref('view', mode);
    if (G.s) {
      R.setState(G.s);
      R.view.ts = SC.clamp(R.DEFAULT_TS * zoomRel, R.MIN_TS, R.MAX_TS);
      R.centerOn(c[0], c[1]);
    }
    updateViewButtons();
    updatePreview();
    mmTimer = 1000;
  };
  G.rotateView = function (dir) {
    if (!R.is3D) return;
    R.rotate(dir);
    SC.Storage.setPref('rot', R.rot);
    updatePreview();
    mmTimer = 1000;
  };
  function updateViewButtons() {
    $('btnView').innerHTML = R.is3D ? '🗺️ <span class="t">' + esc(t('view.2d')) + '</span>' : '🧊 <span class="t">' + esc(t('view.3d')) + '</span>';
    $('btnView').title = R.is3D ? t('view.to2d') : t('view.to3d');
    $('btnRotL').classList.toggle('hidden', !R.is3D);
    $('btnRotR').classList.toggle('hidden', !R.is3D);
  }

  // ======================= Werkzeuge =======================
  function buildToolbar() {
    const tb = $('toolbar');
    tb.innerHTML = '<input id="toolSearch" type="search" placeholder="'+t('city.seek')+'" aria-label="'+t('city.seek')+'">';
    $('toolSearch').oninput=e=>{
      const q=e.target.value.toLowerCase();
      for(const b of tb.querySelectorAll('.tool')) b.hidden=!SC.TOOL[b.dataset.tool].name.toLowerCase().includes(q);
      for(const h of tb.querySelectorAll('.tgroup')) h.hidden=!!q;
    };
    $('toolSearch').onkeydown=e=>{if(e.key==='Escape'){e.target.value='';e.target.oninput(e);e.target.blur();}};
    let group = null;
    for (const tool of SC.TOOLS) {
      if (tool.group !== group) {
        group = tool.group;
        const h = document.createElement('div');
        h.className = 'tgroup'; h.textContent = tool.groupName;
        tb.appendChild(h);
      }
      const b = document.createElement('button');
      b.className = 'tool'; b.dataset.tool = tool.id;
      b.innerHTML = '<span class="ico">' + tool.icon + '</span><span class="lbl">' + esc(tool.name) + '</span>' +
        '<span class="cost">' + (tool.cost ? SC.fmtMoney(tool.cost) : '&nbsp;') + '</span>';
      b.addEventListener('mouseenter', () => showToolTip(tool, b));
      b.addEventListener('mouseleave', hideToolTip);
      b.addEventListener('click', () => G.setTool(tool.id));
      b.classList.toggle('on', G.tool && G.tool.id === tool.id);
      tb.appendChild(b);
    }
  }
  function showToolTip(tool, el) {
    const bt = tool.building ? SC.BTYPES[tool.building] : null;
    const r = (a, b) => '<div class="row"><span>' + a + '</span><span>' + b + '</span></div>';
    let html = '<h4>' + tool.icon + ' ' + esc(tool.name) + (tool.key ? ' <kbd>' + tool.key.toUpperCase() + '</kbd>' : '') + '</h4>';
    if (tool.cost) html += r(t('tt.cost'), SC.fmtMoney(tool.cost) + (tool.drag && !bt ? ' ' + t('tt.perTile') : ''));
    if (tool.id === 'road') html += r(t('tt.bridge'), SC.fmtMoney(SC.COST.bridge) + ' ' + t('tt.perTile'));
    if (bt) {
      html += r(t('i.upkeep'), t('i.perMonth', { v: SC.fmtMoney(SC.Civic.upkeep(G.s,bt),2) }));
      html += r(t('tt.size'), bt.size + '×' + bt.size);
      if (bt.power) html += r(t('i.output'), t('i.tiles', { n: bt.power }));
      if (bt.radius) html += r(t('i.range'), t('i.tiles', { n: bt.radius }));
      if (bt.minPop && G.s && G.s.stats.pop < bt.minPop && !G.s.flags['unlock_' + bt.key]) html += r('🔒', t('pv.lockedFrom', { n: bt.minPop }).replace('🔒 ', ''));
    }
    html += '<p>' + esc(tool.desc) + '</p>';
    const tip = $('tooltip'), rect = el.getBoundingClientRect();
    tip.innerHTML = html;
    tip.classList.remove('hidden');
    tip.style.left = (rect.right + 10) + 'px';
    tip.style.top = Math.max(56, Math.min(window.innerHeight - tip.offsetHeight - 10, rect.top - 6)) + 'px';
  }
  function hideToolTip() { $('tooltip').classList.add('hidden'); }

  G.setTool = function (id) {
    G.tool = SC.TOOL[id];hideToolTip();
    G.drag = null; G.busDraft = null;
    if (progress && G.s) progress.busBar();
    document.querySelectorAll('.tool').forEach(b => b.classList.toggle('on', b.dataset.tool === id));
    $('view').style.cursor = id === 'query' ? 'grab' : 'crosshair';
    updatePreview();
    $('cursorTip').classList.add('hidden');
  };

  function buildOverlays() {
    const box = $('overlays');
    box.innerHTML = '';
    for (const [key, icon, label] of OVERLAYS) {
      const b = document.createElement('button');
      const name = icon + ' ' + t(label);
      b.dataset.ov = key || '';
      b.textContent = name; b.title = name;
      b.addEventListener('click', () => G.setOverlay(key === G.overlay ? null : key));
      box.appendChild(b);
    }
    G.setOverlay(G.overlay);
  }
  G.setOverlay = function (key) {
    G.overlay = key;
    document.querySelectorAll('#overlays button').forEach(b => b.classList.toggle('on', (b.dataset.ov || null) === key));
    $('legend').innerHTML = key ? legend(key) : '';
    mmTimer = 1000;
  };
  function minimapJump(e) {
    if (!G.s) return;
    const r = e.currentTarget.getBoundingClientRect();
    R.centerOn((e.clientX - r.left) / r.width * G.s.W, (e.clientY - r.top) / r.height * G.s.H);
    mmTimer = 1000;
  }

  // ======================= Kopfleiste =======================
  function bindTopbar() {
    $('btnMenu').addEventListener('click', showMainMenu);
    $('btnBudget').addEventListener('click', showBudget);
    $('btnStats').addEventListener('click', showStats);
    $('btnSave').addEventListener('click', () => showSaveLoad('save'));
    $('btnHelp').addEventListener('click', showHelp);
    $('btnView').addEventListener('click', () => G.setViewMode(R.is3D ? '2d' : '3d'));
    $('btnUndo').addEventListener('click', undo);
    $('pauseBadge').addEventListener('click', () => G.setSpeed(G.lastSpeed || 1));
    $('btnRotL').addEventListener('click', () => G.rotateView(-1));
    $('btnRotR').addEventListener('click', () => G.rotateView(1));
    $('ticker').addEventListener('click', () => (G.tickerLoc ? jumpTo(G.tickerLoc) : showStats()));
    document.querySelectorAll('#speed button').forEach(b => b.addEventListener('click', () => G.setSpeed(+b.dataset.speed)));
  }
  G.setSpeed = function (n) {
    if (n > 0) G.lastSpeed = n;
    if(G.mode) return;
    G.speed = n;
    document.querySelectorAll('#speed button').forEach(b => b.classList.toggle('on', +b.dataset.speed === n));
    updatePause();
  };
  function updatePause() {
    const pb = $('pauseBadge');
    pb.textContent = t('pause.badge');
    pb.classList.toggle('hidden', !(G.s && G.speed === 0));
    document.body.classList.toggle('paused', !!(G.s && G.speed === 0));
  }
  function jumpTo(loc) {
    if (loc.ov) G.setOverlay(loc.ov);
    G.infoTile = { x: loc.x, y: loc.y };
    renderInfo();
    R.centerOn(loc.x + 0.5, loc.y + 0.5);
    if (R.view.ts < R.DEFAULT_TS * 0.8) R.zoomAt(R.cw / 2, R.ch / 2, R.DEFAULT_TS / R.view.ts);
    mmTimer = 1000;
  }
  function setSound(on) {
    SC.Audio.setEnabled(on);
    SC.Storage.setPref('sound', on);
  }
  function undo() {
    if (!G.s) return;
    const refund = SC.Undo.undo(G.s);
    if (refund === null) { toast(t('undo.none'), 'info', 1800); return; }
    Sim.afterEdit(G.s);
    updateTopbar(); updatePreview();
    mmTimer = 1000;
    toast(t('undo.done', { v: SC.fmtMoney(refund) }), 'info', 2200);
    SC.Audio.play('undo');
  }

  // Checkliste "Erste Schritte" für neue Städte
  function updateGuide() {
    const s = G.s, el = $('guide');
    if (!s || s.flags.guideDone) { el.classList.add('hidden'); return; }
    const st = s.stats, zones = st.zones || [0, 0, 0, 0];
    const steps = [
      ['guide.plant', s.buildings.some(b => SC.BTYPES[b.t].power)],
      ['guide.road', st.roads > 0],
      ['guide.zones', zones[1] > 0 && zones[2] > 0 && zones[3] > 0],
      ['guide.power', zones[1] + zones[2] + zones[3] > 0 && st.unpowered === 0 && s.power.capacity > 0],
      ['guide.pop', st.pop > 0]
    ];
    if (steps.every(x => x[1])) {
      s.flags.guideDone = true;
      el.classList.add('hidden');
      if (G.guideShown) toast(t('guide.done'), 'good', 5000);
      return;
    }
    G.guideShown = true;
    const key = SC.lang + steps.map(x => (x[1] ? 1 : 0)).join('');
    if (key === G.guideKey) return;
    G.guideKey = key;
    const next = steps.findIndex(x => !x[1]);
    el.innerHTML = '<button class="close" title="' + esc(t('btn.close')) + '">✕</button><h4>🧭 ' + t('guide.title') + '</h4>' +
      steps.map((x, n) => '<div class="gstep' + (x[1] ? ' done' : n === next ? ' next' : '') + '">' + (x[1] ? '✅' : n === next ? '👉' : '⬜') + ' ' + t(x[0]) + '</div>').join('');
    el.querySelector('.close').addEventListener('click', () => { s.flags.guideDone = true; el.classList.add('hidden'); });
    el.classList.remove('hidden');
  }

  function updateTopbar() {
    const s = G.s;
    if (!s) return;
    const st = s.stats;
    panels.update();
    progress.update();
    $('cityName').textContent = s.name;
    $('cityClass').textContent = SC.cityClass(st.pop);
    const season = SC.seasonOf(s.month);
    $('statDate').textContent = ['❄️', '🌸', '☀️', '🍂'][season] + ' ' + SC.dateStr(s);
    $('statDate').title = t('tb.date') + ' – ' + t('season')[season];
    const m = $('statMoney');
    const net = Sim.estimateBudget(s).net;
    m.innerHTML = '💶 ' + SC.fmtMoney(s.money) + ' <small class="' + (net < 0 ? 'negc' : 'pos') + '" title="' + esc(t('tb.net')) + '">' + (net >= 0 ? '+' : '') + SC.fmtMoney(net) + '</small>';
    m.classList.toggle('neg', s.money < 0);
    $('btnUndo').disabled = !SC.Undo.available(s);
    updateGuide();
    $('statPop').textContent = '👥 ' + SC.fmtNum(st.pop);
    const p = $('statPower');
    p.textContent = '⚡ ' + SC.fmtNum(s.power.used) + ' / ' + SC.fmtNum(s.power.capacity);
    p.classList.toggle('warn', s.power.used < s.power.demand);
    const top=$('topbar');
    if(!G.mode && top.clientWidth>0 && top.scrollWidth>top.clientWidth) top.classList.add('compact');
    for (const z of ['r', 'c', 'i']) {
      const v = s.demand[z];
      const el = document.querySelector('#rci .bar[data-z=' + z + '] i');
      const h = Math.abs(v) * 50;
      el.style.height = h + '%';
      el.style.top = v >= 0 ? (50 - h) + '%' : '50%';
      el.style.opacity = v >= 0 ? 1 : 0.5;
    }
    document.querySelectorAll('.tool').forEach(b => {
      const tool = SC.TOOL[b.dataset.tool];
      if (!tool.building) return;
      const bt = SC.BTYPES[tool.building];
      if (!bt.minPop) return;
      const locked = st.pop < bt.minPop && !s.flags['unlock_' + bt.key];
      b.classList.toggle('locked', locked);
      b.querySelector('.cost').textContent = locked ? t('tool.lockedShort', { n: bt.minPop }) : SC.fmtMoney(bt.cost);
    });
  }

  // ======================= Maus / Touch =======================
  function pos(e) {
    const r = $('view').getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function bindCanvas() {
    const c = $('view');
    const pointers = new Map();
    let pinch = null;
    c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('pointerdown', e => {
      if (!G.s) return;
      c.setPointerCapture(e.pointerId);
      const p = pos(e);
      pointers.set(e.pointerId, p);
      if (pointers.size === 2) {
        G.drag = null; G.pan = null; updatePreview();
        const [a, b] = [...pointers.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
        return;
      }
      if (e.button === 1 || e.button === 2) { G.pan = { x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false, right: e.button === 2 }; return; }
      if (e.button !== 0) return;
      const tile = R.screenToTile(p.x, p.y);
      const tool = G.tool;
      if (tool.id === 'query') { G.pan = { x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false, query: tile }; return; }
      if (tool.id === 'bus') { progress.busClick(tile); return; }
      if (tool.building && !tool.drag) { placeBuilding(tile, p); return; }
      G.drag = { sx: tile.x, sy: tile.y, ex: tile.x, ey: tile.y };
      updatePreview();
    });
    c.addEventListener('pointermove', e => {
      if (!G.s) return;
      const p = pos(e);
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
      if (pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        R.zoomAt(m.x, m.y, d / Math.max(1, pinch.d));
        R.view.x -= m.x - pinch.m.x; R.view.y -= m.y - pinch.m.y;
        pinch = { d, m };
        return;
      }
      G.mouse = { x: e.clientX, y: e.clientY };
      if (G.pan) {
        if (!G.pan.moved && Math.hypot(p.x - G.pan.sx, p.y - G.pan.sy) > 5) { G.pan.moved = true; c.style.cursor = 'grabbing'; }
        if (G.pan.moved) { R.view.x -= p.x - G.pan.x; R.view.y -= p.y - G.pan.y; }
        G.pan.x = p.x; G.pan.y = p.y;
        return;
      }
      const tile = R.screenToTile(p.x, p.y);
      const inside = tile.x >= 0 && tile.y >= 0 && tile.x < G.s.W && tile.y < G.s.H;
      G.hover = inside ? tile : null;
      if (G.drag) { G.drag.ex = SC.clamp(tile.x, 0, G.s.W - 1); G.drag.ey = SC.clamp(tile.y, 0, G.s.H - 1); }
      updatePreview();
    });
    const up = e => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
      if (G.pan) {
        if (!G.pan.moved && G.pan.query) showInfo(G.pan.query);
        else if (!G.pan.moved && G.pan.right) { if (G.tool.id !== 'query') G.setTool('query'); else closeInfo(); }
        G.pan = null;
        c.style.cursor = G.tool.id === 'query' ? 'grab' : 'crosshair';
        return;
      }
      if (G.drag) { applyDrag(); G.drag = null; updatePreview(); }
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); pinch = null; G.pan = null; G.drag = null; updatePreview(); });
    c.addEventListener('pointerleave', () => { if (!G.drag) { G.hover = null; updatePreview(); } });
    c.addEventListener('wheel', e => {
      e.preventDefault();
      if (!G.s) return;
      const p = pos(e);
      R.zoomAt(p.x, p.y, Math.pow(1.0018, -e.deltaY * (e.deltaMode === 1 ? 30 : 1)));
      updatePreview();
    }, { passive: false });
  }

  function lineTiles(sx, sy, ex, ey) {
    const out = [];
    const sxn = Math.sign(ex - sx), syn = Math.sign(ey - sy);
    if (Math.abs(ex - sx) >= Math.abs(ey - sy)) {
      for (let x = sx; ; x += sxn) { out.push([x, sy]); if (x === ex) break; }
      if (syn) for (let y = sy + syn; ; y += syn) { out.push([ex, y]); if (y === ey) break; }
    } else {
      for (let y = sy; ; y += syn) { out.push([sx, y]); if (y === ey) break; }
      if (sxn) for (let x = sx + sxn; ; x += sxn) { out.push([x, ey]); if (x === ex) break; }
    }
    return out;
  }
  function rectTiles(sx, sy, ex, ey) {
    const out = [];
    const xa = Math.min(sx, ex), xb = Math.max(sx, ex), ya = Math.min(sy, ey), yb = Math.max(sy, ey);
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) out.push([x, y]);
    return out;
  }
  function dragTiles() {
    const d = G.drag;
    return G.tool.drag === 'line' ? lineTiles(d.sx, d.sy, d.ex, d.ey) : rectTiles(d.sx, d.sy, d.ex, d.ey);
  }
  function buildingOrigin(tile, bt) {
    const off = Math.floor((bt.size - 1) / 2);
    return { x: tile.x - off, y: tile.y - off };
  }

  function updatePreview() {
    const s = G.s, tool = G.tool, tip = $('cursorTip');
    G.preview = null;
    if (!s || tool.id === 'query' || (!G.hover && !G.drag)) { tip.classList.add('hidden'); return; }
    let total = 0, invalid = false, text = '';
    if (G.drag) {
      const pv = Act.preview(s, tool, dragTiles());
      G.preview = { tiles: pv.tiles, ghost: tool.building || 0 };
      if(tool.building && pv.tiles.length===1){
        G.preview.radius=SC.BTYPES[tool.building].radius;
        G.preview.cx=pv.tiles[0].x+.5;G.preview.cy=pv.tiles[0].y+.5;
      }
      total = pv.total;
      invalid = pv.tiles.every(p => p.c < 0);
      const d = G.drag;
      const dims = tool.drag === 'rect' ? (Math.abs(d.ex - d.sx) + 1) + '×' + (Math.abs(d.ey - d.sy) + 1) : t('pv.tiles', { n: pv.tiles.length });
      text = tool.name + ' · ' + dims + ' · ' + SC.fmtMoney(total);
    } else if (tool.building) {
      const bt = SC.BTYPES[tool.building];
      const o = buildingOrigin(G.hover, bt);
      const c = Act.check(s, tool, o.x, o.y);
      G.preview = { tiles: [{ x: o.x, y: o.y, c }], size: bt.size, radius: bt.radius, cx: o.x + bt.size / 2, cy: o.y + bt.size / 2, ghost: bt.id };
      total = c; invalid = c < 0;
      text = bt.name + ' · ' + (c === -2 ? t('pv.lockedFrom', { n: bt.minPop }) : c === -4 ? t('pv.unique') : c === -5 ? t('pv.coast') : c < 0 ? t('pv.notHere') : SC.fmtMoney(c));
    } else {
      const c = Act.check(s, tool, G.hover.x, G.hover.y);
      G.preview = { tiles: [{ x: G.hover.x, y: G.hover.y, c }] };
      total = c; invalid = c < 0;
      text = tool.name + ' · ' + (c < 0 ? t('pv.notHere') : SC.fmtMoney(c));
    }
    const pv=G.preview;
    if(pv.radius && !invalid){
      let residents=0;
      for(let y=Math.max(0,Math.floor(pv.cy-pv.radius));y<Math.min(s.H,pv.cy+pv.radius);y++){
        for(let x=Math.max(0,Math.floor(pv.cx-pv.radius));x<Math.min(s.W,pv.cx+pv.radius);x++){
          const i=y*s.W+x;
          if(s.zone[i]===1 && Math.hypot(x+.5-pv.cx,y+.5-pv.cy)<=pv.radius) residents+=SC.Civic.capacity(s,1,s.lvl[i]);
        }
      }
      text+=' · '+t('city.reach',{n:residents});
    }
    if (total > s.money) { invalid = true; text += ' · ' + t('pv.tooExpensive'); }
    tip.textContent = text;
    tip.classList.toggle('bad', invalid);
    tip.classList.remove('hidden');
    tip.style.left = Math.max(0,Math.min(innerWidth-tip.offsetWidth-6,G.mouse.x+16))+'px';
    tip.style.top = Math.min(innerHeight-tip.offsetHeight-6,G.mouse.y+18)+'px';
  }

  function applyDrag() {
    const s = G.s, tool = G.tool;
    const snap = SC.Undo.begin(s);
    let spent = 0, noMoney = false, locked = false;
    for (const [x, y] of dragTiles()) {
      const r = Act.apply(s, tool, x, y);
      if (r > 0) spent += r;
      else if (r === -3) noMoney = true;
      else if (r === -2) locked = true;
    }
    SC.Undo.commit(s, snap);
    finishAction(spent, noMoney, locked, false);
  }
  function placeBuilding(tile) {
    const s = G.s, bt = SC.BTYPES[G.tool.building];
    const o = buildingOrigin(tile, bt);
    const snap = SC.Undo.begin(s);
    const r = Act.apply(s, G.tool, o.x, o.y);
    SC.Undo.commit(s, snap);
    if (r === -1) toast(t('toast.noSpace', { b: bt.name }), 'warn');
    if (r === -4) toast(t('toast.unique', { b: bt.name }), 'warn');
    if (r === -5) toast(t('toast.coast', { b: bt.name }), 'warn');
    if (r < 0 && r !== -3 && r !== -2) SC.Audio.play('error');
    finishAction(r > 0 ? r : 0, r === -3, r === -2, r > 0 ? bt : null);
  }
  function finishAction(spent, noMoney, locked, bt) {
    const s = G.s;
    if (spent > 0) floatText('−' + SC.fmtMoney(spent), true);
    const tool = G.tool;
    if (spent > 0) SC.Audio.play(tool.id === 'bulldoze' ? 'bulldoze' : tool.id === 'road' || tool.id === 'wire' ? 'road' : tool.zone ? 'zone' : 'build');
    else if (noMoney || locked) SC.Audio.play('error');
    if (noMoney) toast(t('toast.noMoney'), 'bad');
    if (locked) toast(t('toast.locked'), 'warn');
    if (bt && bt.power && !s.flags.firstPlant) {
      s.flags.firstPlant = true;
      toast(t('toast.firstPlant'), 'info', 7000);
    }
    Sim.afterEdit(s);
    updateTopbar();
    updatePreview();
    mmTimer = 1000;
  }

  // ======================= Tastatur =======================
  function bindKeys() {
    document.addEventListener('keydown', e => {
      const tag = e.target.tagName;
      if(e.key==='Escape' && G.dialogOpen && G.s){closeDialog();return;}
      if(e.key==='Escape' && G.mode==='photo'){panels.leave(false);return;}
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if(G.dialogOpen)return;
      if (!G.s) return;
      const k = e.key.toLowerCase();
      if(G.mode && k==='escape'){panels.leave(false);return;}
      if(G.mode && (k===' '||'0123p'.includes(k))) {e.preventDefault();return;}
      if (G.mode && (e.ctrlKey || e.metaKey) && (k === 's' || (G.mode === 'photo' && k === 'z'))) {
        e.preventDefault();
        return;
      }
      if(G.mode==='photo' && !['arrowup','arrowdown','arrowleft','arrowright','+','-','=','_','z','x','v'].includes(k)) return;
      if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); quickSave(); return; }
      if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); undo(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const step = e.shiftKey ? 200 : 60;
      switch (e.key) {
        case 'ArrowLeft': R.view.x -= step; e.preventDefault(); return;
        case 'ArrowRight': R.view.x += step; e.preventDefault(); return;
        case 'ArrowUp': R.view.y -= step; e.preventDefault(); return;
        case 'ArrowDown': R.view.y += step; e.preventDefault(); return;
        case '+': case '=': R.zoomAt(R.cw / 2, R.ch / 2, 1.25); return;
        case '-': case '_': R.zoomAt(R.cw / 2, R.ch / 2, 0.8); return;
        case ' ': e.preventDefault(); G.setSpeed(G.speed ? 0 : (G.lastSpeed || 1)); return;
        case '0': G.setSpeed(0); return;
        case '1': case '2': case '3': G.setSpeed(+e.key); return;
        case 'Escape':
          if (G.drag) { G.drag = null; updatePreview(); }
          else if (G.infoTile) closeInfo();
          else G.setTool('query');
          return;
      }
      if (k === 'm') { setSound(!SC.Audio.enabled); toast(t(SC.Audio.enabled ? 'toast.soundOn' : 'toast.soundOff'), 'info', 1800); return; }
      if (k === 'n') { G.dayNight = !G.dayNight; SC.Storage.setPref('daynight', G.dayNight); toast(t(G.dayNight ? 'toast.dayNightOn' : 'toast.dayNightOff'), 'info', 1800); return; }
      if (k === 'v') { G.setViewMode(R.is3D ? '2d' : '3d'); return; }
      if (e.key === ',' || k === 'z') { G.rotateView(-1); return; }
      if (e.key === '.' || k === 'x') { G.rotateView(1); return; }
      if (k === 'p') { G.setSpeed(G.speed ? 0 : (G.lastSpeed || 1)); return; }
      const tool = SC.TOOLS.find(tl => tl.key === k);
      if (tool) G.setTool(tool.id);
    });
  }

  // ======================= Info-Panel =======================
  function showInfo(tile) {
    const s = G.s;
    if (tile.x < 0 || tile.y < 0 || tile.x >= s.W || tile.y >= s.H) return;
    if(G.mode==='photo') return;
    G.infoTile = tile;
    renderInfo();
  }
  function closeInfo() { G.infoTile = null; $('infoPanel').classList.add('hidden'); }
  function meter(v, color) {
    v = SC.clamp(v, 0, 1);
    return '<span class="meter"><i style="width:' + Math.round(v * 100) + '%;background:' + color + '"></i></span>';
  }
  function row(a, b) { return '<div class="row"><span>' + a + '</span><span>' + b + '</span></div>'; }
  function renderInfo() {
    const s = G.s, tile = G.infoTile, i = tile.y * s.W + tile.x, k = s.kind[i], ter = s.terrain[i];
    let title = '', html = '';
    const yes = '✅ ', no = '❌ ';
    const env = () =>
      row(t('i.landValue'), s.landValue[i] + meter(s.landValue[i] / 100, '#3fbf5a')) +
      row(t('i.pollution'), Math.round(s.pollution[i] / 2.55) + '%' + meter(s.pollution[i] / 255, '#ff7043')) +
      row(t('i.crime'), s.crime[i] + '%' + meter(s.crime[i] / 100, '#e53935')) +
      row(t('i.policeCov'), Math.round(s.cov.police[i] * 100) + '%' + meter(s.cov.police[i], '#3a8ef0')) +
      row(t('i.fireCov'), Math.round(s.cov.fire[i] * 100) + '%' + meter(s.cov.fire[i], '#3a8ef0'));
    if (k === K.ZONE) {
      const z = s.zone[i], l = s.lvl[i];
      title = SC.ZONE_NAMES[z] + ' – ' + t('lvl.' + z)[l];
      html += row(z === 1 ? t('i.residents') : t('i.jobs'), SC.fmtNum(SC.Civic.capacity(s,z,l)));
      html += row(t('i.level'), l + ' / 3');
      html += row(t('i.power'), s.powered[i] ? yes + t('i.powered') : no + t('i.noPower'));
      html += row(t('i.roadAccess'), s.roadDist[i] <= 3 ? yes + t('i.yes') : no + t('i.noRoad'));
      html += env();
      if (z === 1) html += row(t('i.school'), Math.round(s.cov.school[i] * 100) + '%') + row(t('i.hospital'), Math.round(s.cov.hospital[i] * 100) + '%');
      const gi = Sim.growthInfo(s, i);
      html = '<div class="growth"><b>' + t('gr.title') + '</b>' +
        gi.items.map(it => '<div class="gi' + (it.good ? ' good' : '') + '">' + (it.good ? '✅ ' : '⚠️ ') + esc(t(it.k, it.p || undefined)) + '</div>').join('') + '</div>' + html;
    } else if (k === K.BUILDING) {
      const b = SC.buildingAt(s, i), bt = SC.BTYPES[b.t];
      title = bt.icon + ' ' + esc(bt.name);
      html += row(t('i.upkeep'), t('i.perMonth', { v: SC.fmtMoney(SC.Civic.upkeep(G.s,bt),2) }));
      if (bt.power) {
        html += row(t('i.output'), t('i.tiles', { n: bt.power }));
        html += row(t('i.grid'), SC.fmtNum(s.power.used) + ' / ' + SC.fmtNum(s.power.capacity));
        if (bt.pollution) html += row(t('i.env'), t('i.heavyPol'));
      } else if (!SC.freePower(bt)) {
        html += row(t('i.power'), SC.Civic.working(s,b) ? yes + t('i.powered') : no + t('i.noPower'));
      }
      if (bt.radius) html += row(t('i.range'), t('i.tiles', { n: bt.radius }));
      html += '<div class="note" style="margin-top:6px">' + esc(bt.desc) + '</div>';
    } else if (SC.isRoad(k)) {
      title = ter === T.WATER ? t('i.bridge') : t('i.road');
      if(s.street[i]) title=t('tool.'+['','avenue','express','cycle'][s.street[i]]);
      if (k === K.ROADWIRE) title += t('i.withWire');
      html += row(t('i.traffic'), Math.round(s.traffic[i] / 2.55) + '%' + meter(s.traffic[i] / 160, '#ffb703'));
      html += row(t('i.upkeep'), t('i.perMonth', { v: SC.fmtMoney((ter === T.WATER ? 0.6 : s.street[i] ? .20 : .08)*(1+.15*s.civic.difficulty), 2) }));
    } else if (k === K.WIRE) {
      title = t('i.wire');
      html += row(t('i.power'), s.powered[i] ? yes + t('i.live') : no + t('i.notConnected'));
    } else if (k === K.RUBBLE) {
      title = t('i.rubble');
      html += '<div class="note">' + t('i.rubbleHint') + '</div>';
    } else {
      title = ter === T.WATER ? t('i.water') : ter === T.TREES ? t('i.forest') : t('i.meadow');
      if (ter !== T.WATER) html += env();
    }
    if (s.fire[i]) html = '<div class="row" style="color:#ff8b84"><span>' + t('i.burning') + '</span><span></span></div>' + html;
    html += row(t('i.position'), tile.x + ', ' + tile.y);
    const p = $('infoPanel');
    p.innerHTML = '<button class="close" title="' + esc(t('btn.close')) + '">✕</button><h3>' + title + '</h3>' + html;
    p.querySelector('.close').addEventListener('click', closeInfo);
    p.classList.remove('hidden');
  }

  // ======================= Meldungen =======================
  function onNotify(entry) {
    setTicker(entry);
    const loc = entryLoc(entry);
    if(entry.k==='msg.unlock'){
      const active=$('toasts').querySelector('.unlocks:not(.out)');
      if(active){ active.textContent+=' · '+t(entry.p.b.slice(1));return; }
      toast(SC.msgText(entry),'good');$('toasts').lastChild.classList.add('unlocks');return;
    }
    if (entry.type === 'bad' || entry.type === 'good') toast(SC.msgText(entry) + (loc ? ' 📍' : ''), entry.type, loc ? 6000 : 0, loc ? () => jumpTo(loc) : null);
  }
  function entryLoc(entry) {
    return entry.p && entry.p.x != null ? { x: +entry.p.x, y: +entry.p.y, ov: entry.p.ov || null } : null;
  }
  function setTicker(entry) {
    const tk = $('ticker');
    G.tickerLoc = entryLoc(entry);
    tk.className = entry.type || '';
    tk.title = t(G.tickerLoc ? (G.tickerLoc.ov ? 'ticker.jumpOv' : 'ticker.jump') : 'ticker.title');
    tk.innerHTML = '<span class="d">' + esc(SC.msgDate(entry)) + '</span>' + (G.tickerLoc ? '📍 ' : '') +
      (entry.type === 'voice' ? '💬 <i>' + esc(t('voice.prefix')) + ':</i> ' : '') + esc(SC.msgText(entry));
  }
  function toast(msg, type, ms, onClick) {
    const el = document.createElement('div');
    el.className = 'toast ' + (type || '') + (onClick ? ' click' : '');
    el.textContent = msg;
    if (onClick) el.addEventListener('click', () => { onClick(); el.remove(); });
    $('toasts').appendChild(el);
    while ($('toasts').children.length > 2) $('toasts').firstChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 450); }, ms || 3800);
  }
  G.toast = toast;
  function floatText(text, neg) {
    const el = document.createElement('div');
    el.className = 'floatText' + (neg ? ' neg' : '');
    el.textContent = text;
    el.style.left = (G.mouse.x + 10) + 'px';
    el.style.top = (G.mouse.y - 10) + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1200);
  }

  // ======================= Dialoge =======================
  function openDialog(title, body, opts) {
    opts = opts || {};
    if (opts.menu && !G.s) opts.noClose = true;
    const d = $('dialog');
    d.innerHTML = (title ? '<div class="dhead"><h2>' + title + '</h2>' + (opts.noClose ? '' : '<button class="x" title="' + esc(t('btn.close')) + '">✕</button>') + '</div>' : '') +
      '<div class="dbody">' + body + '</div>';
    d.style.width = opts.width || '';
    $('modal').classList.remove('hidden');
    $('modal').classList.toggle('menuMode', !!opts.menu);
    G.dialogOpen = true;
    G.drag = null; G.preview = null;
    $('cursorTip').classList.add('hidden');
    const x = d.querySelector('.dhead .x');
    if (x) x.addEventListener('click', closeDialog);
    return d;
  }
  function closeDialog() {
    panels.stop(); $('modal').classList.add('hidden');
    $('dialog').innerHTML = '';
    G.dialogOpen = false;
  }
  $('modal') && $('modal').addEventListener('pointerdown', e => {
    if (e.target === $('modal') && G.s && !$('modal').classList.contains('menuMode')) closeDialog();
  });

  // ---------- Hauptmenü ----------
  function showMainMenu() {
    const saves = SC.Storage.list();
    const auto = saves.find(e => e.id === 'auto');
    let html = '<div class="menu"><div class="logo"><span class="s">☀️</span> Heliotown</div><small>v' + SC.RELEASE + '</small>' +
      '<p class="tag">' + t('app.tagline') + '</p>';
    if (G.s) html += '<button class="btn primary mbtn" data-a="resume">▶ ' + t('menu.resume') + '</button>';
    else if (auto) html += '<button class="btn primary mbtn" data-a="continue">▶ ' + t('menu.continue') + '<span class="cont">' +
      esc(auto.city) + ' · ' + esc(auto.date) + ' · ' + t('menu.residents', { n: auto.pop }) + '</span></button>';
    html += '<button class="btn mbtn' + (!G.s && !auto ? ' primary' : '') + '" data-a="new">🏗️ ' + t('menu.new') + '</button>' +
      '<button class="btn mbtn" data-a="scen">🏆 '+t('pg.scenarios')+'<span class="cont">'+t('pg.scenNote')+'</span></button>'+
      '<button class="btn mbtn" data-a="demo">🎡 '+t('city.demo')+'<span class="cont">'+t('city.demoNote')+'</span></button>'+
      '<button class="btn mbtn" data-a="load">📂 ' + t('menu.load') + '</button>' +
      '<button class="btn mbtn" data-a="import">📥 ' + t('menu.import') + '</button>' +
      (G.s ? '<button class="btn mbtn" data-a="settings">⚙️ ' + t('menu.settings') + '</button>' : '') +
      '<button class="btn mbtn" data-a="help">❓ ' + t('menu.help') + '</button>' +
      '<div class="langRow"><span class="note">🌐 ' + t('menu.language') + '</span>' + langPicker('menuLang') + '</div>' +
      '<p class="note" style="margin-top:14px">' + t('menu.offline') + '</p></div>';
    const d = openDialog('', html, { menu: true, width: '460px' });
    d.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => {
      const a = b.dataset.a;
      if (a === 'resume') closeDialog();
      else if (a === 'continue') loadSlot('auto');
      else if (a === 'new') showNewGame();
      else if (a === 'scen') progress.scenarioList(showMainMenu);
      else if(a==='demo'){
        if(G.s && !confirm(t('ng.confirm'))) return;
        if(G.s)autosave(true);
        G.startGame(SC.sampleCity());R.centerOn(31,30);G.setSpeed(0);
      }
      else if (a === 'load') showSaveLoad(G.s ? 'save' : 'load');
      else if (a === 'import') $('fileInput').click();
      else if (a === 'settings') showSettings();
      else if (a === 'help') showHelp();
    }));
    bindLangPicker('menuLang', showMainMenu);
  }

  // ---------- Neues Spiel ----------
  function showNewGame() {
    const names = t('ng.names');
    const seed = (Math.random() * 1e9) | 0;
    const money = n => SC.fmtMoney(n);
    const html =
      '<div class="newgame"><div class="form">' +
      '<label>' + t('ng.name') + '</label><input type="text" id="ngName" maxlength="40" value="' + esc(names[(Math.random() * names.length) | 0]) + '">' +
      '<label>' + t('ng.size') + '</label><select id="ngSize"><option value="64">' + t('ng.small') + ' (64×64)</option><option value="96" selected>' + t('ng.medium') + ' (96×96)</option><option value="128">' + t('ng.large') + ' (128×128)</option></select>' +
      '<label>' + t('ng.type') + '</label><select id="ngType">' + Object.keys(SC.MAP_TYPES).map(k => '<option value="' + k + '">' + t('map.' + k) + '</option>').join('') + '</select>' +
      '<label>' + t('ng.water') + '</label><select id="ngWater"><option value="0.3">' + t('ng.little') + '</option><option value="0.37" selected>' + t('ng.normal') + '</option><option value="0.44">' + t('ng.much') + '</option></select>' +
      '<label>' + t('ng.diff') + '</label><select id="ngDiff"><option value="50000">' + t('ng.easy') + ' (' + money(50000) + ')</option><option value="20000" selected>' + t('ng.normal') + ' (' + money(20000) + ')</option><option value="10000">' + t('ng.hard') + ' (' + money(10000) + ')</option></select>' +
      '<label>' + t('ng.disasters') + '</label><label><input type="checkbox" id="ngDis" checked> ' + t('ng.fires') + '</label>' +
      '<label>' + t('ng.seed') + '</label><div style="display:flex;gap:6px"><input type="number" id="ngSeed" value="' + seed + '"><button class="btn small" id="ngRnd" title="' + esc(t('ng.newMap')) + '">🎲</button></div>' +
      '</div><div><canvas class="preview" id="ngPrev" width="160" height="160"></canvas><div class="note" style="text-align:center;margin-top:4px">' + t('ng.preview') + '</div></div></div>' +
      '<div class="actions"><button class="btn" id="ngBack">' + t('btn.back') + '</button><button class="btn primary" id="ngGo">' + t('ng.go') + '</button></div>';
    const d = openDialog('🏗️ ' + t('ng.title'), html, { menu: true });
    const opts = () => ({
      name: $('ngName').value.trim() || t('app.defaultCity'), size: +$('ngSize').value, type: $('ngType').value, water: +$('ngWater').value,
      money: +$('ngDiff').value, disasters: $('ngDis').checked, seed: (+$('ngSeed').value) >>> 0
    });
    const prev = () => {
      const o = opts();
      const s = SC.createState({ W: o.size, H: o.size, seed: o.seed });
      SC.generateTerrain(s, { water: o.water, type: o.type });
      SC.Render.drawMinimap(s, $('ngPrev'), null, null);
    };
    prev();
    ['ngSize', 'ngType', 'ngWater', 'ngSeed'].forEach(id => $(id).addEventListener('change', prev));
    $('ngRnd').addEventListener('click', () => { $('ngSeed').value = (Math.random() * 1e9) | 0; prev(); });
    $('ngBack').addEventListener('click', showMainMenu);
    $('ngGo').addEventListener('click', () => {
      if (G.s && !confirm(t('ng.confirm'))) return;
      if (G.s) autosave(true);
      G.startGame(SC.newGame(opts()));
      toast(t('ng.tip'), 'info', 7000);
    });
    d.querySelector('#ngName').focus();
  }

  // ---------- Speichern / Laden ----------
  function quickSave() {
    if (!G.s) return;
    try { SC.Storage.save('auto', G.s, 'auto'); toast(t('toast.quickSaved'), 'good', 2000); }
    catch (e) { toast(t('toast.saveFail', { e: e.message }), 'bad'); }
  }
  let failedAutosave = null;
  function autosave(silent) {
    if (!G.s || !G.s.autosave) return;
    try {
      SC.Storage.save('auto', panels.original(), 'auto');
      failedAutosave = null;
      if (!silent) toast(t('toast.autosaved'), 'info', 1800);
    } catch (e) {
      // Das Fotoalbum kann den Browserspeicher füllen. Pro Stadt einmal warnen,
      // bis das automatische Speichern wieder erfolgreich war.
      if (failedAutosave !== panels.original()) toast(t('toast.autosaveFail'), 'bad', 9000);
      failedAutosave = panels.original();
    }
  }
  function loadSlot(id) {
    try {
      const s = SC.Storage.load(id);
      G.startGame(s);
      toast(t('toast.loaded', { name: s.name }), 'good', 2500);
    } catch (e) { toast(t('toast.loadFail', { e: e.message }), 'bad', 6000); }
  }
  const safeName = str => str.replace(/[^\wäöüÄÖÜß-]+/g, '_') || 'Heliotown';
  function fileName(s) {
    return safeName(s.name) + '_' + (s.year * 100 + s.month + 1) + '.heliotown.json';
  }
  function download(name, text) {
    const blob = new Blob([text], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }
  function onImportFile(e) {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const s = SC.deserialize(JSON.parse(rd.result));
        if (G.s && !confirm(t('confirm.import', { name: s.name }))) return;
        if (G.s) autosave(true);
        G.startGame(s);
        toast(t('toast.imported', { name: s.name }), 'good', 5000);
      } catch (err) { toast(t('toast.importFail', { e: err.message }), 'bad', 6000); }
    };
    rd.readAsText(f);
  }

  function showSaveLoad(mode) {
    const list = SC.Storage.list();
    let used = 0;
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('heliotown.')) used += (localStorage.getItem(k) || '').length; } } catch (e) { /* */ }
    const label = e => (e.id === 'auto' ? t('sl.autoLabel') : e.label);
    let html = '';
    if (G.s) html += '<div class="saveRow"><input type="text" id="slName" maxlength="40" value="' + esc(G.s.name) + ' – ' + esc(SC.dateStr(G.s)) + '">' +
      '<button class="btn primary" id="slSave">💾 ' + t('sl.save') + '</button></div>';
    html += '<div class="slots">';
    if (!list.length) html += '<p class="note">' + t('sl.none') + '</p>';
    for (const e of list) {
      const when = new Date(e.savedAt).toLocaleString(SC.locale(), { dateStyle: 'short', timeStyle: 'short' });
      html += '<div class="slot"><div class="meta"><b>' + (e.id === 'auto' ? '🔄 ' : '') + esc(label(e)) + '</b><small>' +
        esc(e.city) + ' · ' + esc(e.date) + ' · ' + SC.fmtNum(e.pop) + ' ' + t('sl.res') + ' · ' + SC.fmtMoney(e.money) + ' · ' + esc(e.size) + ' · ' + t('sl.savedAt', { t: when }) + '</small></div>' +
        '<button class="btn small primary" data-load="' + esc(e.id) + '">' + t('sl.load') + '</button>' +
        '<button class="btn small" data-exp="' + esc(e.id) + '" title="' + esc(t('sl.export')) + '">⬇</button>' +
        '<button class="btn small danger" data-del="' + esc(e.id) + '" title="' + esc(t('sl.delete')) + '">🗑</button></div>';
    }
    html += '</div><div class="actions" style="justify-content:space-between">' +
      '<span class="note">' + t('sl.used', { n: Math.round(used / 1024) }) + '</span><span style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button class="btn" id="slImport">📥 ' + t('sl.importFile') + '</button>' +
      (G.s ? '<button class="btn" id="slExport">⬇ ' + t('sl.exportCurrent') + '</button>' : '') +
      (!G.s ? '<button class="btn" id="slBack">' + t('btn.back') + '</button>' : '') + '</span></div>' +
      '<p class="note">' + t('sl.note') + '</p>';
    const d = openDialog(mode === 'save' ? '💾 ' + t('sl.titleSave') : '📂 ' + t('sl.titleLoad'), html, { menu: !G.s });
    if (G.s) {
      $('slSave').addEventListener('click', () => {
        const name = $('slName').value.trim() || G.s.name;
        const ex = list.find(e => e.label === name && e.id !== 'auto');
        if (ex && !confirm(t('confirm.overwrite', { name }))) return;
        try {
          SC.Storage.save(ex ? ex.id : 'save_' + Date.now(), G.s, name);
          toast(t('toast.savedAs', { name }), 'good', 2500);
          showSaveLoad(mode);
        } catch (e) { toast(t('toast.saveFull'), 'bad', 6000); }
      });
      $('slExport').addEventListener('click', () => download(fileName(G.s), JSON.stringify(SC.serialize(G.s))));
    }
    if ($('slBack')) $('slBack').addEventListener('click', showMainMenu);
    $('slImport').addEventListener('click', () => $('fileInput').click());
    d.querySelectorAll('[data-load]').forEach(b => b.addEventListener('click', () => {
      if (G.s && !confirm(t('confirm.load'))) return;
      if (G.s && b.dataset.load !== 'auto') autosave(true);
      loadSlot(b.dataset.load);
    }));
    d.querySelectorAll('[data-exp]').forEach(b => b.addEventListener('click', () => {
      const raw = SC.Storage.raw(b.dataset.exp);
      const e = list.find(x => x.id === b.dataset.exp);
      if (raw) download(safeName(e.city || '') + '_' + safeName(e.date || '') + '.heliotown.json', raw);
    }));
    d.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => {
      const e = list.find(x => x.id === b.dataset.del);
      if (!confirm(t('confirm.delete', { name: label(e) }))) return;
      SC.Storage.remove(b.dataset.del);
      showSaveLoad(mode);
    }));
  }

  // ---------- Haushalt ----------
  function showBudget() {
    const s = G.s;
    const c = s.civic;
    const slider = (key, name, value, min, max, step) =>
      '<label>' +
      name +
      '</label><input aria-label="' +
      name +
      '" type="range" data-rate="' +
      key +
      '" min="' +
      min +
      '" max="' +
      max +
      '" step="' +
      step +
      '" value="' +
      value +
      '"><b>' +
      value +
      '%</b>';
    const html =
      '<div class="form fiscal">' +
      c.rates.map((v, i) => slider(i, SC.ZONE_NAMES[i + 1], v, 0, 20, 1)).join('') +
      '<strong>' +
      t('city.funding') +
      '</strong><span></span><i></i>' +
      Object.entries(c.funding)
        .map(([k, v]) => slider(k, t('ov.' + k), v, 50, 150, 10))
        .join('') +
      '</div>' +
      '<p class="note">' +
      t('city.budget') +
      '</p><div class="actions"><button class="btn small" id="borrow">' +
      t('city.loan') +
      ' +' +
      SC.fmtMoney(5000) +
      '</button><button class="btn small" id="repay">' +
      t('city.repay') +
      ' ' +
      SC.fmtMoney(5000) +
      '</button></div>' +
      '<table class="tbl" id="bTable"></table>' +
      '<p class="note">' +
      t('bd.note') +
      '</p>' +
      '<div class="actions"><button class="btn primary" id="bOk">' +
      t('btn.ok') +
      '</button></div>';
    openDialog('💰 ' + t('bd.title'), html);
    const render = () => {
      Sim.computeDemand(s);
      const b = Sim.estimateBudget(s);
      $('borrow').disabled = c.debt >= 25000;
      $('repay').disabled = c.debt < 5000 || s.money < 5000;
      const r = (n, v, cls) =>
        '<tr' +
        (cls ? ' class="' + cls + '"' : '') +
        '><td>' +
        n +
        '</td><td class="num ' +
        (v < 0 ? 'negc' : v > 0 ? 'pos' : '') +
        '">' +
        SC.fmtMoney(v) +
        '</td></tr>';
      $('bTable').innerHTML =
        '<tr><td colspan="2" class="note">' +
        t('bd.forecastMonth') +
        '</td></tr>' +
        r('🏛️ ' + t('bd.taxIncome'), b.income) +
        r('🛣️ ' + t('bd.roads'), -b.roads) +
        r('⚡ ' + t('bd.plants'), -b.power) +
        r('🏥 ' + t('bd.services'), -b.services) +
        r(t('city.tourism'), b.tourism) +
        r(t('city.events'), b.events) +
        r('🗂️ ' + t('pg.admin'), -b.admin) +
        r('🚌 ' + t('bus.title'), b.transit) +
        (b.projects ? r('🏗️ ' + t('pg.projects'), -b.projects) : '') +
        r(t('city.laws'), -b.policy) +
        r(t('city.interest'), -b.interest) +
        r(t('bd.net'), b.net, 'sum') +
        r(t('bd.year'), b.net * 12) +
        r(t('city.debt'), -c.debt) +
        '<tr><td>' +
        t('bd.last') +
        '</td><td class="num ' +
        (s.budget.net < 0 ? 'negc' : 'pos') +
        '">' +
        SC.fmtMoney(s.budget.net || 0) +
        '</td></tr>' +
        '<tr class="sum"><td>💶 ' +
        t('bd.cash') +
        '</td><td class="num">' +
        SC.fmtMoney(s.money) +
        '</td></tr>';
    };
    render();
    $('dialog')
      .querySelectorAll('[data-rate]')
      .forEach(
        (input) =>
          (input.oninput = () => {
            const k = input.dataset.rate,
              v = +input.value;
            if (k in c.funding) c.funding[k] = v;
            else c.rates[+k] = v;
            s.tax = c.rates[0];
            input.nextElementSibling.textContent = v + '%';
            refresh();
            render();
          })
      );
    function credit(amount) {
      c.debt += amount;
      s.money += amount;
      refresh();
      render();
    }
    $('borrow').onclick = () => credit(5000);
    $('repay').onclick = () => credit(-5000);
    $('bOk').addEventListener('click', closeDialog);
  }

  // ---------- Statistik ----------
  function showStats() {
    const s = G.s, st = s.stats;
    const count = key => s.buildings.filter(b => SC.BTYPES[b.t].key === key).length;
    const html = '<div class="statgrid">' +
      row(t('st.pop'), SC.fmtNum(st.pop)) + row(t('st.size'), SC.cityClass(st.pop)) +
      row(t('st.jobsC'), SC.fmtNum(st.jobsC)) + row(t('st.jobsI'), SC.fmtNum(st.jobsI)) +
      row(t('st.zR'), SC.fmtNum(st.zones[1])) + row(t('st.zC'), SC.fmtNum(st.zones[2])) +
      row(t('st.zI'), SC.fmtNum(st.zones[3])) + row(t('st.roads'), SC.fmtNum(st.roads + st.bridges)) +
      row(t('st.power'), SC.fmtNum(s.power.demand) + ' / ' + SC.fmtNum(s.power.capacity)) + row(t('st.unpowered'), SC.fmtNum(st.unpowered)) +
      row(t('st.pf'), count('police') + ' / ' + count('fire')) + row(t('st.sh'), count('school') + ' / ' + count('hospital')) +
      '</div><div class="sidehead">' + t('st.chPop') + '</div><canvas class="chart" id="chPop"></canvas>' +
      '<div class="sidehead">' + t('st.chMoney') + '</div><canvas class="chart" id="chMoney"></canvas>' +
      '<div class="sidehead">' + t('st.news') + '</div><div class="log">' +
      s.log.slice().reverse().map(e => '<div class="' + e.type + '"><span class="note">' + esc(SC.msgDate(e)) + '</span> ' + (e.type === 'voice' ? '💬 ' : '') + esc(SC.msgText(e)) + '</div>').join('') + '</div>';
    openDialog('📈 ' + t('st.title') + ' – ' + esc(s.name), html, { width: '680px' });
    chart($('chPop'), s.history.map(h => h.pop), '#3fbf5a', v => SC.fmtNum(v));
    chart($('chMoney'), s.history.map(h => h.money), '#ffb703', v => SC.fmtMoney(v));
  }
  function chart(cv, data, color, fmt) {
    const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    const c = cv.getContext('2d');
    c.scale(dpr, dpr);
    c.font = '11px system-ui, sans-serif'; c.fillStyle = '#9aa7b8';
    if (data.length < 2) { c.fillText(t('ch.few'), 12, h / 2); return; }
    const pts = data.slice(-240);
    let mn = Math.min(0, ...pts), mx = Math.max(...pts);
    if (mx === mn) mx = mn + 1;
    const L = 70, Rr = 10, Tp = 10, B = 18;
    const X = i => L + (w - L - Rr) * i / (pts.length - 1), Y = v => Tp + (h - Tp - B) * (1 - (v - mn) / (mx - mn));
    c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 1;
    for (let k = 0; k <= 3; k++) {
      const v = mn + (mx - mn) * k / 3, y = Y(v);
      c.beginPath(); c.moveTo(L, y); c.lineTo(w - Rr, y); c.stroke();
      c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(fmt(v), L - 6, y);
    }
    if (mn < 0) { c.strokeStyle = 'rgba(255,90,79,0.5)'; c.beginPath(); c.moveTo(L, Y(0)); c.lineTo(w - Rr, Y(0)); c.stroke(); }
    c.beginPath();
    pts.forEach((v, i) => (i ? c.lineTo(X(i), Y(v)) : c.moveTo(X(i), Y(v))));
    c.strokeStyle = color; c.lineWidth = 2; c.stroke();
    c.lineTo(X(pts.length - 1), Y(mn)); c.lineTo(X(0), Y(mn)); c.closePath();
    c.fillStyle = color + '22'; c.fill();
    c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = '#9aa7b8';
    c.fillText(t('ch.last', { n: pts.length }), L, h - 4);
  }

  // ---------- Einstellungen ----------
  function showSettings() {
    const s = G.s;
    const html = '<div class="form">' +
      '<label>' + t('se.city') + '</label><input type="text" id="seName" maxlength="40" value="' + esc(s.name) + '">' +
      '<label>' + t('se.disasters') + '</label><label><input type="checkbox" id="seDis"' + (s.disasters ? ' checked' : '') + '> ' + t('se.fires') + '</label>' +
      '<label>' + t('se.autosave') + '</label><label><input type="checkbox" id="seAuto"' + (s.autosave ? ' checked' : '') + '> ' + t('se.autoDesc') + '</label>' +
      '<label>' + t('se.sound') + '</label><label><input type="checkbox" id="seSnd"' + (SC.Audio.enabled ? ' checked' : '') + '> ' + t('se.soundDesc') + '</label>' +
      '<label>' + t('se.weather') + '</label><label><input type="checkbox" id="seWx"' + (G.weatherOn ? ' checked' : '') + '> ' + t('se.weatherDesc') + '</label>' +
      '<label>' + t('se.daynight') + '</label><label><input type="checkbox" id="seDn"' + (G.dayNight ? ' checked' : '') + '> ' + t('se.daynightDesc') + '</label>' +
      '<label>' + t('se.language') + '</label>' + langPicker('seLang') +
      '</div><div class="actions"><button class="btn" id="seBack">' + t('btn.back') + '</button><button class="btn primary" id="seOk">' + t('se.apply') + '</button></div>';
    openDialog('⚙️ ' + t('se.title'), html, { menu: true });
    bindLangPicker('seLang', showSettings);
    $('seBack').addEventListener('click', showMainMenu);
    $('seOk').addEventListener('click', () => {
      s.name = $('seName').value.trim() || s.name;
      s.disasters = $('seDis').checked;
      if(!s.disasters) SC.Civic.cancelCrises(s);
      s.autosave = $('seAuto').checked;
      G.dayNight = $('seDn').checked;
      G.weatherOn = $('seWx').checked;
      SC.Storage.setPref('weather', G.weatherOn);
      setSound($('seSnd').checked);
      SC.Storage.setPref('daynight', G.dayNight);
      updateTopbar();
      closeDialog();
    });
  }

  // ---------- Hilfe ----------
  function showHelp() {
    const html = '<div class="help"><p>'+t('city.intro')+'</p>' + t('pg.help') + t('help.html') + '</div>' +
      '<div class="actions"><button class="btn primary" id="hOk">' + t('help.go') + '</button></div>';
    openDialog('❓ ' + t('help.title'), html, { menu: !G.s });
    $('hOk').addEventListener('click', () => (G.s ? closeDialog() : showMainMenu()));
  }
})(window.SC);
