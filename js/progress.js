'use strict';
/* Oberfläche für Ziele und Nahverkehr: Anzeige am Rand, Dialoge, Linienplanung. */
(function (SC) {
  const M = SC.Missions,
    Bus = SC.Transit,
    t = SC.t,
    esc = SC.esc,
    money = SC.fmtMoney,
    $ = (id) => document.getElementById(id);
  const words = {
    'pg.title': ['Ziele & Stadtprofil', 'Goals & city profile'],
    'pg.scenarios': ['Szenarien', 'Scenarios'],
    'pg.help': [
      '<h3>Ziele und Nahverkehr</h3><ul><li><b>🏆 Szenarien</b> im Hauptmenü: sieben Aufgaben mit Zeitlimit und Medaillen.</li><li><b>🎯</b> Stadtaufträge bringen Geld und Sterne. Mit Sternen baust du dein Stadtprofil aus. Dort startest du auch Großprojekte und siehst deine Erfolge.</li><li><b>🚌</b> oder <kbd>U</kbd>: Haltestellen auf Straßen setzen und die Linie eröffnen. Ab 12 % Stau sinkt die Zufriedenheit, ab 15 % auch die Nachfrage nach Gewerbe und Industrie.</li></ul>',
      '<h3>Goals and transport</h3><ul><li><b>🏆 Scenarios</b> in the main menu: seven timed challenges with medals.</li><li><b>🎯</b> City tasks earn money and stars. Spend stars on your city profile. This is also where you start major projects and see your achievements.</li><li><b>🚌</b> or <kbd>U</kbd>: place stops on roads and open the line. Congestion above 12% lowers happiness, above 15% it also lowers commercial and industrial demand.</li></ul>'
    ],
    'pg.scenNote': ['Sieben Herausforderungen mit Medaillen', 'Seven challenges with medals'],
    'pg.admin': ['Stadtverwaltung', 'City administration'],
    'pg.handicap': ['Ausgangslage', 'Starting conditions'],
    'pg.play': ['Starten', 'Start'],
    'pg.time': ['{n} Jahre Zeit · 🥇 in {g} · 🥈 in {v}', '{n} years · 🥇 within {g} · 🥈 within {v}'],
    'pg.years': ['{n} J.', '{n} y'],
    'pg.left': ['noch {n} Mon.', '{n} mo. left'],
    'pg.gold': ['Gold', 'Gold'],
    'pg.silver': ['Silber', 'Silver'],
    'pg.bronze': ['Bronze', 'Bronze'],
    'pg.won': ['Szenario „{name}“ geschafft · {medal}', 'Scenario “{name}” completed · {medal}'],
    'pg.lost': ['Szenario „{name}“: Die Zeit ist abgelaufen.', 'Scenario “{name}”: time has run out.'],
    'pg.wonText': ['Alle Ziele nach {n} Monaten erreicht. Du kannst mit dieser Stadt frei weiterspielen.', 'All goals reached after {n} months. You can keep playing this city freely.'],
    'pg.lostText': ['Diese Ziele fehlten am Ende. Versuche es noch einmal oder spiele ohne Zeitlimit weiter.', 'These goals were not met in time. Try again or keep playing without a limit.'],
    'pg.retry': ['Noch einmal', 'Try again'],
    'pg.keep': ['Weiterspielen', 'Keep playing'],
    'pg.quests': ['Stadtaufträge', 'City tasks'],
    'pg.profile': ['Stadtprofil', 'City profile'],
    'pg.projects': ['Großprojekte', 'Major projects'],
    'pg.awards': ['Erfolge', 'Achievements'],
    'pg.questNote': ['Aufträge bringen Geld und Sterne ⭐ für dein Stadtprofil. Es laufen höchstens zwei gleichzeitig.', 'Tasks earn money and stars ⭐ for your city profile. Up to two run at a time.'],
    'pg.questNone': ['Der nächste Auftrag kommt ab 60 Einwohnern innerhalb weniger Monate.', 'The next task arrives within a few months once you have 60 residents.'],
    'pg.questNew': ['Neuer Stadtauftrag · {goal}', 'New city task · {goal}'],
    'pg.questDone': ['Auftrag erfüllt · {goal} · +{n} ⭐ +{money}', 'Task completed · {goal} · +{n} ⭐ +{money}'],
    'pg.questFail': ['Auftrag abgelaufen · {goal}', 'Task expired · {goal}'],
    'pg.drop': ['Ablehnen', 'Decline'],
    'pg.stars': ['{n} ⭐ verfügbar', '{n} ⭐ available'],
    'pg.profileNote': ['Jede Stufe wirkt dauerhaft. Die Sterne reichen selten für alles: Entscheide, wofür deine Stadt steht.', 'Every level is permanent. Stars rarely cover everything, so decide what your city stands for.'],
    'pg.perk': ['Stadtprofil · {name}', 'City profile · {name}'],
    'pg.projNote': ['Eine Baustelle zur Zeit. Die Rate wird monatlich fällig. Ist die Kasse leer, ruht der Bau.', 'One site at a time. Instalments are due monthly. Work pauses if funds run out.'],
    'pg.projStart': ['Baubeginn · {name}', 'Construction started · {name}'],
    'pg.projDone': ['Großprojekt vollendet · {name}', 'Major project finished · {name}'],
    'pg.projRate': ['{v} pro Monat · {n} Monate', '{v} per month · {n} months'],
    'pg.from': ['ab {n} Einwohnern', 'from {n} residents'],
    'pg.build': ['Beginnen', 'Begin'],
    'pg.done': ['Fertig', 'Done'],
    'pg.award': ['Erfolg freigeschaltet · {name}', 'Achievement unlocked · {name}'],
    'pg.toggle': ['Ziele ein- und ausklappen', 'Toggle goals'],
    'city.transit': ['Nahverkehr', 'Public transport'],
    'gr.jam': ['Der Verkehr stockt. Buslinien, Radwege und breitere Straßen bringen Kunden und Lieferungen schneller ans Ziel.', 'Traffic is jammed. Bus lines, cycle lanes and wider roads help customers and deliveries get through.'],
    'ng.type': ['Landschaft', 'Landscape'],
    'map.river': ['Flusstal', 'River valley'],
    'map.coast': ['Küste', 'Coast'],
    'map.islands': ['Inseln', 'Islands'],
    'map.lakes': ['Seenplatte', 'Lakeland'],
    'map.forest': ['Waldland', 'Woodland'],
    'map.plain': ['Ebene', 'Plains'],
    'bus.title': ['Nahverkehr', 'Public transport'],
    'bus.new': ['Neue Linie planen', 'Plan a new line'],
    'bus.line': ['Linie {n}', 'Line {n}'],
    'bus.stops': ['{n} Haltestellen', '{n} stops'],
    'bus.riders': ['{n} Fahrgäste', '{n} riders'],
    'bus.full': ['Busse voll, {n} Fahrgäste bleiben stehen', 'Buses full, {n} riders left behind'],
    'bus.broken': ['Strecke unterbrochen', 'Route interrupted'],
    'bus.buses': ['Busse', 'Buses'],
    'bus.show': ['Zeigen', 'Show'],
    'bus.delete': ['Linie einstellen', 'Close line'],
    'bus.sum': ['Fahrgäste {r} · {p} % der Pendler · Einnahmen {i} · Kosten {c} pro Monat', 'Riders {r} · {p}% of commuters · income {i} · cost {c} per month'],
    'bus.jam': ['Stau', 'Congestion'],
    'bus.note': ['Verbinde Wohngebiete mit Arbeitsplätzen. Haltestellen wirken im Umkreis von 5 Feldern. Linien mit benachbarten Haltestellen bilden ein Netz. Kurze Wege bringen mehr Fahrgäste. Jeder Bus fasst 180.', 'Link homes with jobs. Stops reach 5 tiles. Lines with neighbouring stops form a network. Short routes attract more riders. Each bus carries 180.'],
    'bus.hint': ['Klicke auf eine Straße, um die erste Haltestelle zu setzen.', 'Click a road to place the first stop.'],
    'bus.next': ['Nächste Haltestelle setzen', 'Place the next stop'],
    'bus.finish': ['Linie eröffnen', 'Open line'],
    'bus.back': ['Letzte entfernen', 'Remove last'],
    'bus.noRoad': ['Haltestellen brauchen eine Straße.', 'Stops need a road.'],
    'bus.noPath': ['Diese Haltestelle ist nicht über Straßen verbunden.', 'This stop is not connected by road.'],
    'bus.max': ['Mehr Linien oder Haltestellen sind nicht möglich.', 'No more lines or stops possible.'],
    'bus.plan': ['Buslinien lassen sich im Planungsmodus nicht anlegen.', 'Bus lines cannot be created in planning mode.'],
    'bus.opened': ['Linie eröffnet · {n} Fahrgäste', 'Line opened · {n} riders']
  };
  for (const [k, v] of Object.entries(words)) SC.pair(k, ...v);
  const MEDAL = { gold: '🥇', silver: '🥈', bronze: '🥉' };
  const btn = (act, name, off, cls) =>
    '<button class="btn small ' + (cls || '') + '" data-do="' + act + '"' + (off ? ' disabled' : '') + '>' + name + '</button>';
  const bar = (v) => '<span class="goalbar"><i style="width:' + Math.round(100 * v) + '%"></i></span>';

  SC.progress = function ({ G, open, close, refresh, describe, start, confirmLeave }) {
    let hudKey = '',
      folded = SC.Storage.getPref('goalsFolded', false) === true;
    const goalRow = (s, g) => {
      const ok = M.met(s, g);
      return (
        '<div class="goal' + (ok ? ' ok' : '') + '"><span>' + (ok ? '✅' : M.metrics[g.k].icon) + ' ' + esc(M.goalText(g)) + '</span><b>' +
        (g.k === 'built' ? '' : M.format(g, M.value(s, g))) + '</b>' + bar(M.progress(s, g)) + '</div>'
      );
    };

    // ---------- Anzeige am linken Rand ----------
    function update() {
      const s = G.s,
        c = s.civic,
        el = $('missions'),
        run = c.scenario && !c.scenario.result ? c.scenario : null;
      busBar();
      if (!run && !c.quests.length) {
        el.classList.add('hidden');
        hudKey = '';
        return;
      }
      let html = '<button class="hudhead" aria-expanded="' + !folded + '" title="' + esc(t('pg.toggle')) + '">';
      if (run) {
        const sc = M.scenarios[run.id];
        html += sc.icon + ' <b>' + esc(t('scn.' + run.id)) + '</b><small>' + t('pg.left', { n: sc.months - run.months }) + '</small></button>';
        if (!folded) html += sc.goals.map((g) => goalRow(s, g)).join('');
      } else html += '📋 <b>' + t('pg.quests') + '</b><small>⭐ ' + M.starsLeft(c) + '</small></button>';
      if (!folded)
        for (const q of c.quests)
          html += '<div class="quest">' + goalRow(s, q) + '<small>+' + q.stars + ' ⭐ · ' + money(q.money) + ' · ' + t('pg.left', { n: q.left }) + '</small></div>';
      el.classList.remove('hidden');
      if (html === hudKey) return;
      hudKey = html;
      el.innerHTML = html;
      el.querySelector('.hudhead').onclick = () => {
        folded = !folded;
        SC.Storage.setPref('goalsFolded', folded);
        update();
      };
      el.querySelectorAll('.quest').forEach((q) => (q.onclick = () => goals('quests')));
    }

    // ---------- Dialog „Ziele & Stadtprofil“ ----------
    function goals(tab = 'quests') {
      const s = G.s,
        c = s.civic;
      let html =
        '<div class="cityTabs">' +
        ['quests', 'profile', 'projects', 'awards'].map((k) => btn('tab:' + k, t('pg.' + k), false, k === tab ? 'primary' : '')).join('') +
        '</div>';
      if (tab === 'quests') {
        if (c.scenario) {
          const sc = M.scenarios[c.scenario.id];
          html += '<h3 class="cityHead">' + sc.icon + ' ' + esc(t('scn.' + c.scenario.id)) + ' ' + (MEDAL[c.scenario.result] || '') + '</h3>' + sc.goals.map((g) => goalRow(s, g)).join('');
        }
        html += '<h3 class="cityHead">' + t('pg.quests') + ' · ' + t('pg.stars', { n: M.starsLeft(c) }) + '</h3><p class="note">' + t('pg.questNote') + '</p>';
        html +=
          c.quests
            .map((q, i) => '<div class="ordinance"><span>' + goalRow(s, q) + '<small>+' + q.stars + ' ⭐ · ' + money(q.money) + ' · ' + t('pg.left', { n: q.left }) + '</small></span>' + btn('drop:' + i, t('pg.drop')) + '</div>')
            .join('') || '<p>' + t('pg.questNone') + '</p>';
      }
      if (tab === 'profile') {
        html += '<h3 class="cityHead">' + t('pg.stars', { n: M.starsLeft(c) }) + '</h3><p class="note">' + t('pg.profileNote') + '</p><div class="branches">';
        for (const [b, ids] of Object.entries(M.branches))
          html +=
            '<section><h4>' + t('branch.' + b) + '</h4>' +
            ids
              .map((id) => {
                const own = c.perks.includes(id);
                return '<button class="btn perk' + (own ? ' own' : '') + '" data-do="perk:' + id + '"' + (M.canBuyPerk(c, id) ? '' : ' disabled') + '><b>' + (own ? '✅ ' : '') + t('perk.' + id) + '</b><small>' + describe(M.perks[id].effects) + '</small>' + (own ? '' : '<em>' + M.perks[id].cost + ' ⭐</em>') + '</button>';
              })
              .join('') +
            '</section>';
        html += '</div>';
      }
      if (tab === 'projects') {
        html += '<p class="note">' + t('pg.projNote') + '</p>';
        const busy = c.projects.some((p) => p.left > 0);
        for (const [id, p] of Object.entries(M.projects)) {
          const run = c.projects.find((x) => x.id === id);
          html +=
            '<div class="ordinance"><span>' + p.icon + ' <b>' + t('proj.' + id) + '</b><small>' + describe(p.effects) + '</small><small>' +
            t('pg.projRate', { v: money(p.rate), n: p.months }) + ' · ' + t('pg.from', { n: p.minPop }) + '</small>' + (run ? bar(1 - run.left / p.months) : '') + '</span>' +
            (run ? '<b>' + (run.left ? t('pg.left', { n: run.left }) : '✅ ' + t('pg.done')) + '</b>' : btn('project:' + id, t('pg.build'), busy || s.stats.pop < p.minPop, 'primary')) + '</div>';
        }
      }
      if (tab === 'awards') {
        const have = M.earned();
        html += '<h3 class="cityHead">' + Object.keys(M.awards).filter((id) => have[id]).length + ' / ' + Object.keys(M.awards).length + '</h3><div class="awards">' +
          Object.entries(M.awards).map(([id, a]) => '<div class="' + (have[id] ? 'own' : '') + '"><i>' + (have[id] ? a.icon : '🔒') + '</i><span>' + t('aw.' + id) + (have[id] ? '<small>' + esc(have[id]) + '</small>' : '') + '</span></div>').join('') + '</div>';
      }
      const d = open('🎯 ' + t('pg.title'), html, { width: '720px' });
      d.querySelectorAll('[data-do]').forEach(
        (b) =>
          (b.onclick = () => {
            const [act, id] = b.dataset.do.split(':');
            if (act === 'tab') return goals(id);
            if (act === 'drop') M.dropQuest(s, +id);
            if (act === 'perk' && M.buyPerk(s, id)) SC.Audio.play('chime');
            if (act === 'project') M.startProject(s, id);
            refresh();
            goals(tab);
          })
      );
    }

    // ---------- Szenarien ----------
    function scenarioList(back) {
      const medals = M.medals();
      const yrs = (n) => t('pg.years', { n: (n / 12).toLocaleString(SC.locale()) });
      const d = open(
        '🏆 ' + t('pg.scenarios'),
        '<div class="scens">' +
          Object.entries(M.scenarios)
            .map(
              ([id, sc]) =>
                '<article><h4>' + sc.icon + ' ' + esc(t('scn.' + id)) + '<span>' + (MEDAL[medals[id]] || '') + '</span></h4><p>' + esc(t('scn.' + id + '.desc')) + '</p><ul>' +
                sc.goals.map((g) => '<li>' + M.metrics[g.k].icon + ' ' + esc(M.goalText(g)) + '</li>').join('') +
                '</ul>' + (sc.fx ? '<small>' + t('pg.handicap') + ' · ' + describe(sc.fx) + '</small>' : '') + '<small>' + t('pg.time', { n: String(sc.months / 12), g: yrs(sc.gold), v: yrs(sc.silver) }) + '</small>' + btn(id, '▶ ' + t('pg.play'), false, 'primary') + '</article>'
            )
            .join('') +
          '</div><div class="actions"><button class="btn" id="scBack">' + t('btn.back') + '</button></div>',
        { menu: true, width: '860px' }
      );
      $('scBack').onclick = back;
      d.querySelectorAll('[data-do]').forEach((b) => (b.onclick = () => play(b.dataset.do)));
    }
    function play(id) {
      if (!confirmLeave()) return;
      start(M.startScenario(id));
    }
    SC.on('scenario', (s) => {
      if (G.s !== s) return;
      const run = s.civic.scenario,
        sc = M.scenarios[run.id],
        won = run.result !== 'lost';
      const d = open(
        (MEDAL[run.result] || '⌛') + ' ' + esc(t('scn.' + run.id)),
        '<p>' + (won ? t('pg.wonText', { n: run.months }) : t('pg.lostText')) + '</p>' + sc.goals.filter((g) => won || !M.met(s, g)).map((g) => goalRow(s, g)).join('') +
          '<div class="actions">' + btn('retry', t('pg.retry')) + btn('list', t('pg.scenarios')) + btn('keep', t('pg.keep'), false, 'primary') + '</div>',
        { width: '480px' }
      );
      d.querySelector('[data-do=retry]').onclick = () => play(run.id);
      d.querySelector('[data-do=list]').onclick = () => scenarioList(close);
      d.querySelector('[data-do=keep]').onclick = close;
    });
    SC.on('quest', () => SC.Audio.play('chime'));

    // ---------- Buslinien ----------
    function busBar() {
      const el = $('busBar'),
        on = G.tool.id === 'bus' && !G.mode;
      el.classList.toggle('hidden', !on);
      if (!on) {
        G.busDraft = null;
        el.dataset.n = '';
        return;
      }
      const n = G.busDraft?.length || 0,
        key = SC.lang + n + '|' + (G.s.money >= Bus.price(G.busDraft || []));
      if (el.dataset.n === key) return;
      el.dataset.n = key;
      el.innerHTML =
        '<span>🚌 ' + (n ? t('bus.stops', { n }) + ' · ' + money(Bus.price(G.busDraft)) + ' · ' + t('bus.next') : t('bus.hint')) + '</span>' +
        btn('back', t('bus.back'), !n) + btn('finish', t('bus.finish'), n < 2 || G.s.money < Bus.price(G.busDraft), 'primary') + btn('list', t('bus.title'));
      el.querySelector('[data-do=back]').onclick = () => {
        G.busDraft.pop();
        busBar();
      };
      el.querySelector('[data-do=finish]').onclick = finish;
      el.querySelector('[data-do=list]').onclick = busList;
    }
    function busClick(tile) {
      const s = G.s;
      if (G.mode) return G.toast(t('bus.plan'), 'warn');
      // Knapp daneben zählt: nächstes Straßenfeld im Umkreis von einem Feld
      let at = -1,
        best = 9;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const x = tile.x + dx,
            y = tile.y + dy,
            i = y * s.W + x;
          if (x >= 0 && y >= 0 && x < s.W && y < s.H && SC.isRoad(s.kind[i]) && dx * dx + dy * dy < best) {
            best = dx * dx + dy * dy;
            at = i;
          }
        }
      const draft = (G.busDraft = G.busDraft || []);
      if (at < 0) return fail('bus.noRoad');
      if (draft.at(-1) === at) return draft.length > 1 ? finish() : undefined;
      if (draft.length >= Bus.MAX_STOPS || s.civic.lines.length >= Bus.MAX_LINES) return fail('bus.max');
      if (draft.length && !Bus.path(s, draft.at(-1), at)) return fail('bus.noPath');
      draft.push(at);
      SC.Audio.play('road');
      busBar();
    }
    function fail(key) {
      SC.Audio.play('error');
      G.toast(t(key), 'warn');
    }
    function finish() {
      const s = G.s;
      if (!Bus.add(s, G.busDraft || [])) return fail(s.money < Bus.price(G.busDraft || []) ? 'toast.noMoney' : 'bus.noPath');
      G.busDraft = null;
      refresh();
      SC.Audio.play('build');
      G.toast(t('bus.opened', { n: Bus.of(s).lines.at(-1).riders }), 'good');
      busBar();
    }
    function busList() {
      const s = G.s,
        b = Bus.of(s);
      const d = open(
        '🚌 ' + t('bus.title'),
        '<p>' + t('bus.sum', { r: b.riders, p: s.stats.transit || 0, i: money(b.income), c: money(b.cost) }) + ' · ' + t('bus.jam') + ' ' + (s.stats.congestion || 0) + ' %</p><p class="note">' + t('bus.note') + '</p>' +
          b.lines
            .map(
              (l, k) =>
                '<div class="ordinance"><i class="dot" style="background:' + l.color + '"></i><span>' + t('bus.line', { n: l.ref.color + 1 }) + ' · ' + t('bus.stops', { n: l.ref.stops.length }) + '<small>' +
                (l.ok ? t('bus.riders', { n: l.riders }) + (l.wish > l.riders ? ' · ⚠️ ' + t('bus.full', { n: l.wish - l.riders }) : '') : '⚠️ ' + t('bus.broken')) + '</small></span>' +
                btn('less:' + k, '−', l.ref.buses <= 1) + '<b>' + l.ref.buses + ' 🚌</b>' + btn('more:' + k, '+ ' + money(Bus.PRICE.bus), l.ref.buses >= Bus.MAX_BUSES || s.money < Bus.PRICE.bus) + btn('del:' + k, '🗑', false, 'danger') + '</div>'
            )
            .join('') +
          '<div class="actions">' + btn('new', '＋ ' + t('bus.new'), b.lines.length >= Bus.MAX_LINES, 'primary') + '</div>',
        { width: '640px' }
      );
      d.querySelectorAll('[data-do^=del]').forEach((x) => (x.title = t('bus.delete')));
      d.querySelectorAll('[data-do]').forEach(
        (x) =>
          (x.onclick = () => {
            const [act, k] = x.dataset.do.split(':');
            if (act === 'new') {
              close();
              G.setTool('bus');
              return busBar();
            }
            if (act === 'del') s.civic.lines.splice(+k, 1);
            else Bus.setBuses(s, +k, s.civic.lines[+k].buses + (act === 'more' ? 1 : -1));
            refresh();
            busList();
          })
      );
    }
    $('cityActions').querySelector('[data-a=goals]').onclick = () => goals();
    $('cityActions').querySelector('[data-a=bus]').onclick = busList;
    return { update, busClick, busBar, scenarioList, goals, busList };
  };
})(window.SC);
