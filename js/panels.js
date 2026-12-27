'use strict';
(function (SC) {
  const C = SC.Civic,
    t = SC.t,
    esc = SC.esc,
    money = SC.fmtMoney,
    $ = (id) => document.getElementById(id);
  const words = {
    safe: [
      'Alle bebauten Ufer sind geschützt. Hochwasserfolgen beendet.',
      'All developed shores are protected. Flood effects have ended.'
    ],
    council: ['Stadtrat', 'City council'],
    plan: ['Planungsmodus', 'Planning mode'],
    photo: ['Fotomodus', 'Photo mode'],
    timeline: ['Stadtchronik', 'City chronicle'],
    decision: ['Entscheidung offen', 'Decision pending'],
    laws: ['Verordnungen', 'Ordinances'],
    active: ['Laufende Beschlüsse', 'Active decisions'],
    events: ['Stadtleben', 'City life'],
    joy: ['Zufriedenheit', 'Happiness'],
    education: ['Bildung', 'Education'],
    health: ['Gesundheit', 'Health'],
    leisure: ['Erholung', 'Recreation'],
    tax: ['Steuern', 'Taxes'],
    crime: ['Kriminalität', 'Crime'],
    pollution: ['Umweltbelastung', 'Pollution'],
    supply: ['Versorgung', 'Utilities'],
    jobs: ['Arbeit', 'Employment'],
    councilFactor: ['Stadtpolitik & Ereignisse', 'Council & events'],
    visitors: ['Gäste', 'Visitors'],
    rooms: ['Übernachtungen', 'Overnight stays'],
    unemployment: ['Arbeitslosigkeit', 'Unemployment'],
    loan: ['Kredit', 'Loan'],
    repay: ['Tilgen', 'Repay'],
    interest: ['Zinsen', 'Interest'],
    tourism: ['Tourismus', 'Tourism'],
    funding: ['Dienstbudgets', 'Service budgets'],
    debt: ['Schulden · 0,5 % pro Monat', 'Debt · 0.5% per month'],
    months: ['{n} Mon.', '{n} mo.'],
    apply: ['Bauen', 'Build'],
    cancel: ['Verwerfen', 'Discard'],
    exit: ['Schließen', 'Close'],
    savePhoto: ['Aufnehmen', 'Capture'],
    light: ['Licht', 'Lighting'],
    day: ['Mittag', 'Noon'],
    sunset: ['Abendrot', 'Dusk'],
    night: ['Nacht', 'Night'],
    morning: ['Morgen', 'Dawn'],
    reach: ['{n} Einwohner in Reichweite', '{n} residents in range'],
    vote: ['Beschlossen · {name} · {n} Mon.', 'Approved · {name} · {n} mo.'],
    event: ['{name} · {n} Mon.', '{name} · {n} mo.'],
    agenda: ['Stadtrat · {name}', 'Council · {name}'],
    parties: ['Fest ausrichten', 'Host an event'],
    cooldown: ['Wieder möglich in {n} Monaten', 'Available again in {n} months'],
    hall: ['Verordnungen erfordern ein Rathaus mit Strom.', 'Ordinances require a powered city hall.'],
    note: ['Grundwert 60 · Zufriedenheit beeinflusst die Wohnnachfrage.', 'Base 60 · Happiness influences housing demand.'],
    map: ['Jahreskarten im Zeitraffer', 'Annual map time lapse'],
    album: ['Fotoalbum · letzte sechs Aufnahmen', 'Album · last six shots'],
    log: ['Ereignisse und Beschlüsse', 'Events and decisions'],
    none: ['Noch keine Einträge', 'No entries yet'],
    more: ['Weitere Meldungen in der Statistik', 'More messages in Statistics'],
    seek: ['Bauwerk suchen', 'Search buildings'],
    year: ['Jahr', 'Year'],
    camera: ['Foto im Album gespeichert', 'Photo added to album'],
    intro: [
      'Mit 📐 planst du mehrere Bauaktionen und bestätigst sie gemeinsam. 📷 nimmt deine Stadt auf. 📖 zeigt Fotos und Jahreskarten. Im Stadtrat (🏛) entscheidest du über Anträge und organisierst Feste. Ein Rathaus schaltet Verordnungen frei. Gebäude mit Strombedarf benötigen Strom für ihre Wirkung.',
      'Use 📐 to plan and confirm multiple builds, 📷 to capture your city and 📖 for photos and annual maps. Open the council (🏛) for proposals and festivals. City hall unlocks ordinances. Buildings that require power must be connected to operate.'
    ],
    budget: [
      'Schwer erhöht den Unterhalt um 15 %, Leicht senkt ihn um 15 %. Die Ausstattung der Dienste bestimmt ihre Wirkung.',
      'Hard raises upkeep by 15%, Easy lowers it by 15%. Funding determines service effectiveness.'
    ],
    rates: ['Getrennte Steuern', 'Separate tax rates'],
    tour: ['Besucher', 'Visitors'],
    traffic: ['Verkehr', 'Traffic'],
    density: ['Wohnraum', 'Housing'],
    energy: ['Leistung', 'Capacity'],
    trees: ['Straßenbäume', 'Street trees'],
    solar: ['Solardächer', 'Solar roofs'],
    income: ['Einnahmen', 'Income'],
    expense: ['Kosten', 'Expenses'],
    i: ['Industrienachfrage', 'Industrial demand'],
    c: ['Gewerbenachfrage', 'Commercial demand'],
    jobCount: ['Arbeitsplätze', 'Jobs'],
    view: ['Ort anzeigen', 'Show location'],
    monthly: ['pro Monat', 'per month'],
    base: ['Plan', 'Plan'],
    lights: ['Effekte & Wetter', 'Effects & weather'],
    hint: ['Kosten und Folgen gelten ab sofort.', 'Costs and effects apply immediately.'],
    disasters: ['Brände und Krisen zulassen', 'Enable fires and crises']
  };
  for (const [k, v] of Object.entries(words)) SC.pair('city.' + k, ...v);
  for (const key of ['ng.fires', 'se.fires']) SC.pair(key, ...words.disasters);
  const label = (k, p) => t('city.' + k, p);
  const btn = (act, name, disabled = false, cls = '') =>
    '<button class="btn small ' + cls + '" data-do="' + act + '" ' + (disabled ? 'disabled' : '') + '>' + name + '</button>';
  const head = (name) => '<h3 class="cityHead">' + name + '</h3>';
  const desc = (o) =>
    Object.entries(o)
      .map(([k, v]) => {
        if (k === 'solar' || k === 'trees') return label(k);
        const val = ['joy', 'jobs', 'expense', 'income', 'visitors', 'crime'].includes(k) ? v : Math.round(100 * v) + '%';
        return label(k === 'jobs' ? 'jobCount' : k) + ' ' + (v > 0 ? '+' : '') + val;
      })
      .join(' · ');
  SC.describeEffects = desc;
  function hall(s) {
    return s.buildings.some((b) => b.t === SC.BKEY.cityhall.id && C.working(s, b));
  }

  SC.panels = function ({ G, open, close, jump, refresh, row, chart, renderer }) {
    const partyPrices = { summer: 230, run: 340, concert: 550, cup: 780 };
    let timer,
      plan = null,
      previousSpeed = 0,
      wasFlat = false,
      previousOverlay = null;
    const bar = $('modeBar');
    function council(tab = 'overview') {
      const s = G.s,
        c = s.civic,
        st = s.stats,
        p = c.pending;
      let html =
        '<div class="cityTabs">' +
        ['overview', 'laws', 'events']
          .map((key, i) => btn(key, [label('joy'), label('laws'), label('events')][i], false, tab === key ? 'primary' : ''))
          .join('') +
        '</div>';
      if (tab === 'overview') {
        if (p) {
          html += '<div class="proposal"><strong>' + esc(t('case.' + p.id)) + '</strong>';
          if (p.crisis) html += '<p>' + t('event.' + p.crisis) + ' · ' + t('event.' + p.crisis + '.desc') + '</p>';
          for (const [i, opt] of C.cases[p.id].entries()) {
            const price = C.price(s, opt.cost);
            const detail = [money(-price), opt.months ? label('months', { n: opt.months }) : '', desc(opt.effects)]
              .filter(Boolean)
              .join(' · ');
            html += btn(
              'vote' + i,
              esc(t('case.' + p.id + '.' + i)) + '<small>' + detail + '</small>',
              price > 0 && price > s.money
            );
          }
          html += '</div>';
        }
        html +=
          head('☀ ' + label('joy') + ' · ' + st.joy + ' %') +
          '<p class="note">' +
          label('note') +
          '</p><div class="statgrid">' +
          Object.entries(st.factors)
            .map(([k, v]) => row(label(k === 'council' ? 'councilFactor' : k), (v > 0 ? '+' : '') + v))
            .join('') +
          '</div><canvas class="chart" id="joyChart"></canvas><div class="statgrid">' +
          row(label('unemployment'), st.unemployment + ' %') +
          row(label('jobCount'), SC.fmtNum(st.jobs)) +
          row(label('education'), st.education + ' %') +
          row(label('health'), st.health + ' %') +
          row(label('tour'), st.visitors) +
          row(label('rooms'), st.guests) +
          '</div>';
        if (c.actions.length)
          html +=
            head(label('active')) +
            c.actions
              .map(
                (a) =>
                  row(t('case.' + a.id + '.' + a.index), label('months', { n: a.left })) +
                  '<div class="note">' +
                  desc(C.cases[a.id][a.index].effects) +
                  '</div>'
              )
              .join('');
      }
      if (tab === 'laws') {
        html += head(label('laws') + ' · ' + money(SC.Sim.estimateBudget(s).policy) + ' ' + label('monthly'));
        if (!hall(s)) html += '<p class="warn">' + label('hall') + '</p>';
        html += Object.keys(C.policies)
          .map(
            (id) =>
              '<label class="ordinance"><input type="checkbox" data-law="' +
              id +
              '" ' +
              (c.laws.includes(id) ? 'checked' : !hall(s) ? 'disabled' : '') +
              '><span>' +
              t('law.' + id) +
              '<small>' +
              t('law.' + id + '.desc') +
              '</small></span><b>' +
              money(C.policies[id].cost) +
              '</b></label>'
          )
          .join('');
      }
      if (tab === 'events') {
        html +=
          head(label('events')) +
          (c.active
            .map(
              (a, i) =>
                '<div class="ordinance"><span>' +
                C.events[a.id].icon +
                ' ' +
                t('event.' + a.id) +
                ' · ' +
                label('months', { n: a.left }) +
                '<small>' +
                t('event.' + a.id + '.desc') +
                '</small></span>' +
                btn('jump' + i, label('view')) +
                '</div>'
            )
            .join('') || label('none'));
        const wait = 12 - (c.elapsed - c.lastParty);
        html += head(label('parties')) + (wait > 0 ? '<p>' + label('cooldown', { n: wait }) + '</p>' : '');
        for (const [id, base] of Object.entries(partyPrices)) {
          const cost = C.price(s, base);
          const stadium = id === 'cup' && !s.buildings.some((b) => b.t === SC.BKEY.stadium.id);
          html +=
            '<div class="ordinance"><span>' +
            C.events[id].icon +
            ' ' +
            t('event.' + id) +
            '<small>' +
            t('event.' + id + '.desc') +
            ' · ' +
            label('months', { n: C.events[id].months }) +
            '</small></span>' +
            btn(
              'party' + id,
              stadium ? '🔒 ' + t('b.stadium') : money(cost),
              stadium || wait > 0 || s.money < cost || !st.pop || s.effects.has(id)
            ) +
            '</div>';
        }
      }
      const d = open('🏛️ ' + label('council'), html, { width: '680px' });
      if ($('joyChart'))
        chart(
          $('joyChart'),
          s.history.map((h) => h.joy ?? 60),
          '#54d4ae',
          (v) => Math.round(v) + '%'
        );
      d.querySelectorAll('[data-law]').forEach(
        (b) =>
          (b.onchange = () => {
            if (b.checked && hall(s)) c.laws.push(b.dataset.law);
            else c.laws = c.laws.filter((id) => id !== b.dataset.law);
            C.story(s, 'city.law', { name: '@law.' + b.dataset.law, sign: b.checked ? '✓' : '−' });
            refresh();
            council(tab);
          })
      );
      d.querySelectorAll('[data-do]').forEach(
        (b) =>
          (b.onclick = () => {
            const id = b.dataset.do;
            if (id.startsWith('vote')) {
              C.choose(s, +id.slice(4));
              refresh();
              council();
            } else if (id.startsWith('jump')) {
              const i = c.active[+id.slice(4)].tile;
              close();
              jump({ x: i % s.W, y: Math.floor(i / s.W) });
            } else if (id.startsWith('party')) {
              const key = id.slice(5);
              const cost = C.price(s, partyPrices[key]);
              if (C.start(s, key)) {
                s.money -= cost;
                c.lastParty = c.elapsed;
              }
              refresh();
              council(tab);
            } else council(id);
          })
      );
    }
    function timeline() {
      const s = G.s,
        c = s.civic,
        frames = c.frames;
      const d = open(
        '📖 ' + label('timeline'),
        head(label('map')) +
          '<div class="movie"><canvas id="archiveMap" width="' +
          s.W +
          '" height="' +
          s.H +
          '"></canvas><div><b id="yearLabel"></b><input type="range" min="0" max="' +
          (frames.length - 1) +
          '" id="yearSlide" aria-label="' +
          label('year') +
          '">' +
          btn('play', '▶ / Ⅱ') +
          '</div></div>' +
          head(label('album')) +
          '<div class="album">' +
          (c.photos
            .map(
              (p) =>
                '<figure><img src="' +
                p.url +
                '"><figcaption>' +
                esc(t('months')[p.m]) +
                ' ' +
                esc(p.y) +
                '</figcaption></figure>'
            )
            .join('') || label('none')) +
          '</div>' +
          head(label('log')) +
          '<div class="log">' +
          (c.story
            .slice()
            .reverse()
            .map((e) => '<div><span class="note">' + esc(SC.msgDate(e)) + '</span> ' + esc(SC.msgText(e)) + '</div>')
            .join('') || label('none')) +
          '</div>'
      );
      const draw = (i) => {
        const f = frames[i],
          raw = atob(f.map),
          ctx = $('archiveMap').getContext('2d');
        const colors = [
          '#8bbe62',
          '#5094cf',
          '#2e7744',
          '#88cc81',
          '#63c95f',
          '#38a858',
          '#007d46',
          '#76bcef',
          '#3d9bff',
          '#2766d8',
          '#ffce65',
          '#ffab27',
          '#c76a1b',
          '#fbf7da',
          '#474e5b',
          '#947766'
        ];
        for (let j = 0; j < s.N; j++) {
          const v = raw.charCodeAt(j >> 1);
          ctx.fillStyle = colors[(j % 2 ? v : v >> 4) & 15];
          ctx.fillRect(j % s.W, Math.floor(j / s.W), 1, 1);
        }
        $('yearSlide').value = i;
        $('yearLabel').textContent = f.year + ' · 👥 ' + SC.fmtNum(f.pop);
      };
      draw(frames.length - 1);
      $('yearSlide').oninput = (e) => {
        stop();
        draw(+e.target.value);
      };
      const play = d.querySelector('[data-do="play"]');
      play.disabled = frames.length < 2;
      play.onclick = () => {
        if (timer) return stop();
        let i = 0;
        draw(i);
        timer = setInterval(() => {
          if (++i === frames.length) stop();
          else draw(i);
        }, 580);
      };
    }
    function stop() {
      clearInterval(timer);
      timer = null;
    }
    function enter(mode) {
      if (G.mode) return;
      previousOverlay = G.overlay;
      wasFlat = !renderer().is3D;
      previousSpeed = G.speed;
      G.setSpeed(0);
      G.setTool('query');
      G.setOverlay(null);
      G.infoTile = null;
      $('infoPanel').classList.add('hidden');
      G.mode = mode;
      document.body.dataset.mode = mode;
      $('toasts').replaceChildren();
      bar.classList.remove('hidden');
      if (mode === 'plan') {
        const s = G.s;
        plan = { s, stack: SC.Undo.stack, snap: SC.Undo.begin(s) };
        SC.Undo.stack = [];
        G.s = SC.deserialize(JSON.parse(JSON.stringify(SC.serialize(s))));
        renderer().setState(G.s);
        refresh();
        bar.innerHTML =
          '<b id="planCost"></b>' + btn('apply', label('apply'), false, 'primary') + btn('cancel', label('cancel'));
      } else {
        if (wasFlat) G.setViewMode('3d');
        G.photoTime = 0.32;
        bar.innerHTML =
          '<select aria-label="' +
          label('light') +
          '">' +
          [
            ['day', 0.32],
            ['sunset', 0.58],
            ['night', 0.8],
            ['morning', 0.96]
          ]
            .map(([k, v]) => '<option value="' + v + '">' + label(k) + '</option>')
            .join('') +
          '</select>' +
          btn('snap', '📷 ' + label('savePhoto'), false, 'primary') +
          btn('exit', label('exit'));
        bar.querySelector('select').onchange = (e) => {
          G.photoTime = +e.target.value;
          e.target.blur();
        };
      }
      bar.querySelectorAll('[data-do]').forEach(
        (b) =>
          (b.onclick = () => {
            if (b.dataset.do !== 'snap') return leave(b.dataset.do === 'apply');
            const cv = $('view'),
              thumb = document.createElement('canvas'),
              link = document.createElement('a');
            thumb.width = 300;
            thumb.height = Math.min(450, Math.round((300 * cv.height) / cv.width));
            thumb.getContext('2d').drawImage(cv, 0, 0, thumb.width, thumb.height);
            const s = G.s;
            s.civic.photos.push({ m: s.month, y: s.year, url: thumb.toDataURL('image/jpeg', 0.76) });
            if (s.civic.photos.length > 6) s.civic.photos.shift();
            link.href = cv.toDataURL('image/png');
            link.download = 'Heliotown-' + s.year + '-' + (s.month + 1) + '.png';
            link.click();
            G.toast(label('camera'), 'good');
          })
      );
    }
    function leave(apply) {
      if (plan) {
        const draft = G.s;
        G.s = plan.s;
        SC.Undo.stack = plan.stack;
        if (apply) {
          for (const k of ['kind', 'lvl', 'zone', 'terrain', 'vari', 'fire', 'street', 'buildings', 'money'])
            G.s[k] = draft[k];
          SC.allocDerived(G.s);
          if (!SC.Undo.commit(G.s, plan.snap)) G.s.money = plan.snap.money;
        }
        renderer().setState(G.s);
        plan = null;
      }
      if (G.mode === 'photo' && wasFlat) G.setViewMode('2d');
      G.setOverlay(previousOverlay);
      bar.classList.add('hidden');
      bar.innerHTML = '';
      G.mode = null;
      delete document.body.dataset.mode;
      G.setTool('query');
      G.setSpeed(previousSpeed);
      refresh();
    }
    function update() {
      const s = G.s,
        c = s.civic,
        news = $('cityNews'),
        a = c.active.at(-1);
      $('approval').textContent = s.stats.pop ? s.stats.joy + '%' : '–';
      $('btnCouncil').classList.toggle('urgent', !!c.pending);
      news.classList.toggle('hidden', !c.pending && !a);
      news.textContent = c.pending?.crisis
        ? C.events[c.pending.crisis].icon + ' ' + t('event.' + c.pending.crisis)
        : c.pending
          ? '🏛 ' + label('decision')
          : a
            ? C.events[a.id].icon + ' ' + t('event.' + a.id)
            : '';
      if (plan && $('planCost')) $('planCost').textContent = label('base') + ' · ' + money(plan.s.money - s.money);
    }
    $('cityActions')
      .querySelectorAll('[data-a=plan],[data-a=photo],[data-a=timeline]')
      .forEach((b) => (b.onclick = () => (b.dataset.a === 'timeline' ? timeline() : enter(b.dataset.a))));
    $('btnCouncil').onclick = () => council();
    $('cityNews').onclick = () => council(G.s.civic.pending ? 'overview' : 'events');
    return { update, stop, leave, original: () => plan?.s || G.s };
  };
  SC.pair('city.law', '{sign} {name}', '{sign} {name}');
})(window.SC);
