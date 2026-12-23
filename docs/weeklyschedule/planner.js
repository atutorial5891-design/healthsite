/* Day planner on the landing page: pick or search a day, muscle, exercise or stretch.
   Data comes from plan-data.js, which build_data.py generates from the training guides. */
(function () {
  const root = document.getElementById('weekly-plan');
  const P = window.WEEKLY_PLAN;
  if (!root || !P) return;

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const DAYS = P.days.map(d => d.day);
  const todayName = () => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date().getDay()];
  const tomorrowName = () => DAYS[(DAYS.indexOf(todayName()) + 1) % 7];
  const parts = d => d.gym.concat(d.home, d.walk, d.mind ? d.mind.items : []);
  const state = { days: [todayName()], view: 'all', hit: null, showing: true };

  // ── search ──────────────────────────────────────────────────────────────
  // Words people type → words used in the guides. Matching is by word start, so "calves" and "calf" need a pair.
  const SAME = {
    abs: ['abs', 'abdominals', 'core'], ab: ['abs', 'abdominals', 'core'], belly: ['abs', 'abdominals', 'core'], stomach: ['abs', 'abdominals'],
    calves: ['calf', 'calves'], calf: ['calf', 'calves'], shoulders: ['shoulder', 'delts'], shoulder: ['shoulder', 'delts'],
    delts: ['delts', 'shoulder'], tricep: ['triceps'], bicep: ['biceps'], thigh: ['quads', 'hamstrings', 'inner thighs'], thighs: ['quads', 'hamstrings', 'inner thighs'],
    leg: ['leg', 'quads', 'glutes', 'hamstrings', 'calf', 'shins', 'inner thighs'], legs: ['leg', 'quads', 'glutes', 'hamstrings', 'calf', 'shins', 'inner thighs'],
    back: ['back', 'lats', 'traps', 'erector'], lowerback: ['lower back', 'erector', 'ql'], upperback: ['middle back', 'middle and lower traps', 'lower traps'], feet: ['foot', 'feet', 'toe'], foot: ['foot', 'feet', 'toe'], toes: ['toe'],
    knee: ['knee', 'quads'], knees: ['knee', 'quads'], hips: ['hip'], eye: ['eyes'], ear: ['ears'], groin: ['inner thighs', 'hip adduction'], butt: ['glutes'], glute: ['glutes'],
    hand: ['finger', 'thumb', 'wrist', 'hand'], hands: ['finger', 'thumb', 'wrist', 'hand'], grip: ['grip', 'finger', 'thumb'],
    fingers: ['finger'], wrists: ['wrist'], forearms: ['forearm', 'wrist', 'finger'], forearm: ['forearm', 'wrist', 'finger'], traps: ['trap'], trap: ['trap'],
    lat: ['lats'], lats: ['lats'], stretching: ['stretch'], stretches: ['stretch'], quad: ['quads'], hamstring: ['hamstrings'], shin: ['shins'], splint: ['shins'], splints: ['shins'], ankles: ['ankle'], arches: ['arch'], sole: ['sole of', 'arch'], soles: ['sole of', 'arch'], plantar: ['sole of', 'arch'], heel: ['achilles', 'sole of'], heels: ['achilles', 'sole of'], popliteus: ['back of the knee', 'knee support'], peroneal: ['outer ankle', 'outer and inner ankle'], peroneals: ['outer ankle', 'outer and inner ankle'],
    itband: ['iliotibial'], vmo: ['knee support'], kneecap: ['knee support', 'front of the knee'], piriformis: ['deep hip rotators'], hallux: ['big toe'],
    db: ['dumbbell'], pushup: ['push-up'], pullup: ['pull-up'], squat: ['squat', 'leg press'], squats: ['squat', 'leg press'],
    cardio: ['walk', 'stairs'], treadmill: ['walk'], walking: ['walk'], stair: ['stairs'], staircase: ['stairs'], climb: ['stairs'], climbing: ['stairs'], steps: ['stairs', 'step-up'],
    fat: ['walk', 'stairs'], loss: ['walk', 'stairs'], lose: ['walk', 'stairs'], weight: ['walk', 'stairs'],
    arm: ['biceps', 'brachialis', 'brachioradialis', 'triceps'], arms: ['biceps', 'brachialis', 'brachioradialis', 'triceps'],
    pec: ['pec-deck', 'chest'], pecs: ['chest'], adductor: ['inner thighs'], adductors: ['inner thighs'], abductor: ['side glutes'], abductors: ['side glutes'],
    obliques: ['obliques', 'ql', 'side of the trunk'], oblique: ['obliques', 'ql', 'side of the trunk'], waist: ['obliques', 'ql', 'side of the trunk'],
    pranayam: ['pranayama'], meditate: ['meditation', 'nidra'], meditating: ['meditation', 'nidra'], meditation: ['meditation', 'nidra'], meditations: ['meditation', 'nidra'], dhyana: ['meditation'], dhyan: ['meditation'],
    vipassana: ['anapana'], nadi: ['anulom'], shodhana: ['anulom'], nadishodhana: ['anulom'], anuloma: ['anulom'], viloma: ['vilom'], sleep: ['nidra', 'bhramari'],
    posture: ['middle back', 'lower traps', 'middle and lower traps', 'deep neck flexors'], mobility: ['stretch'], spine: ['erector', 'lower back']
  };
  // Words about the mind: every pranayama and meditation practice
  'mindful mindfulness mind mental stress stressed anxiety anxious calm calming relax relaxing peace yoga'.split(' ').forEach(w => { SAME[w] = ['pranayama', 'meditation', 'nidra']; });
  SAME.morning = ['pranayama', 'breath meditation'];
  SAME.evening = ['pranayama', 'nidra'];
  SAME.lowerbody = SAME.legs.concat('foot', 'hip');
  SAME.upperbody = SAME.back.concat(SAME.arm, 'chest', 'delts', 'shoulder');
  const singular = w => w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? [w.slice(0, -1)].concat(w.endsWith('es') && w.length > 4 ? w.slice(0, -2) : []) : [];
  const forms = w => SAME[w] || [w, ...singular(w)];
  const norm = s => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9/-]+/g, ' ').trim();
  const has = (text, word) => word === 'knee' ? /(^|[ -])knees?([ /-]|$)/.test(text)       // not "kneeling"
    : (' ' + text).includes(' ' + word) || (' ' + text.replace(/-/g, ' ')).includes(' ' + word);

  // Edit distance with swapped letters counted once, for typing slips ("tuesady", "puldown")
  function dist(a, b) {
    const d = [...Array(a.length + 1)].map((_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  function nearest(w, list) {
    const max = w.length >= 7 ? 2 : w.length >= 4 ? 1 : 0;
    let best = null, n = max + 1;
    list.forEach(x => { if (Math.abs(x.length - w.length) <= max) { const k = dist(w, x); if (k < n) { n = k; best = x; } } });
    return best;
  }

  // One entry per exercise and routine, with every day it falls on
  const index = [];
  const seen = {};
  P.days.forEach(d => parts(d).forEach(([k]) => {
    P.blocks[k].items.forEach((it, i) => {
      const name = k === 'lateral raise' ? 'Shoulder strength' : P.blocks[k].title;       // the same exercise as on Saturday
      const id = name.replace(/, Session.*/, '') + '|' + it.name + '|' + it.dose;
      if (!seen[id]) {
        const b = P.blocks[k];
        seen[id] = { n: index.length, it, block: name, name: norm(it.name), strong: norm(it.name + ' ' + it.muscles + ' ' + (b.kind === 'main' || b.kind === 'walk' ? '' : b.title) + (b.kind === 'stretch' ? ' stretch' : '')), weak: norm(it.how + ' ' + (it.alt || []).join(' ') + ' ' + (it.alts || []).map(a => a[1]).join(' ')), at: [] };
        index.push(seen[id]);
      }
      seen[id].at.push([d.day, k, i]);
    });
  }));

  // Warm-up moves are not in the exercise tables, so they get their own small index
  const warmIndex = [], warmSeen = {};
  P.days.forEach(d => d.gym.forEach(([k]) => P.blocks[k].warm.forEach(([t, x]) => {
    if (!warmSeen[t + x]) {
      const bare = x.replace(/\(.*?\)/g, '');
      const main = t ? t + ' ' + bare : bare.split(', ').filter((p, i) => !i || /^then/.test(p)).join(' ');
      warmIndex.push(warmSeen[t + x] = { name: t || cap(bare.split(',')[0].trim()), text: x, find: norm(main.replace(/per \w+/g, '')), general: /^(General warm-up|Warm-up sets?)/.test(t) || /^(One set of|Easy cycling)/.test(x), at: [] });
    }
    warmSeen[t + x].at.push([d.day, k, 'w']);
  })));
  const VOCAB = [...new Set(index.flatMap(e => e.strong.split(' ')).concat(Object.keys(SAME), warmIndex.flatMap(e => e.general ? [] : e.find.split(' '))))].filter(w => w.length > 3);

  function dayOf(w) {
    if (w === 'today' || w === 'tonight') return [todayName()];
    if (w === 'tomorrow') return [tomorrowName()];
    if (/^weekends?$/.test(w)) return ['Saturday', 'Sunday'];
    if (w === 'tues' || w === 'thurs' || w === 'weds') return [DAYS.find(d => d.toLowerCase().startsWith(w.slice(0, 3)))];
    const one = w.length > 6 ? w.replace(/s$/, '') : w, low = DAYS.map(d => d.toLowerCase());
    if (one.length >= 3) {
      const i = low.findIndex(d => d.startsWith(one));
      if (i >= 0) return [DAYS[i]];
    }
    if (one.length < 5) return [];
    const near = nearest(one, low.concat('tomorrow'));
    return !near || near[0] !== one[0] ? [] : near === 'tomorrow' ? [tomorrowName()] : [DAYS[low.indexOf(near)]];
  }
  const FILLER = new Set('plan plans workout workouts exercise exercises day days for and the my on show list a of training gym at home what whats is are should i do to in every each all which when how me give with week weekly schedule routine routines session sessions guide guides order it or need today tonight tomorrow please'.split(' '));

  function parse(raw) {
    const q = norm(raw).replace(/\b(lower|upper) (back|body)\b/g, '$1$2').replace(/\bwarm[ -]?ups?\b/g, 'warmup').replace(/\blegs? a\b/, 'wednesday').replace(/\blegs? b\b/, 'saturday').replace(/\b(overhead|military) press\b|\bohp\b/, 'shoulder press').replace(/\beasy weeks?\b/, 'deload').replace(/\b(pranayama?|breathing) (and )?meditations?\b|\bmeditations? (and )?(pranayama?|breathing)\b|\bmental health\b/, 'mindful').replace(/\bit bands?\b/, 'itband').replace(/\bsix[ -]?packs?\b/, 'abs').replace(/\brdl\b/, 'romanian deadlift').replace(/\btke\b/, 'terminal knee extension'), all = q.split(' ').filter(Boolean);
    const days = [], words = [];
    // "monday to friday", "mon-fri": every day in between
    const span = q.match(/([a-z]+)(?:-| to | till | through )([a-z]+)/), ends = span ? [dayOf(span[1])[0], dayOf(span[2])[0]].map(d => DAYS.indexOf(d)) : [-1];
    if (ends.every(i => i >= 0) && ends[0] < ends[1]) { days.push(...DAYS.slice(ends[0], ends[1] + 1)); all.splice(0, all.length, ...q.replace(span[0], '').split(' ').filter(Boolean)); }
    all.forEach(w => {
      const d = all.length === 1 && w.length === 2 ? DAYS.filter(x => x.toLowerCase().startsWith(w)) : dayOf(w);
      if (d.length) days.push(...d); else if (!FILLER.has(w)) words.push(w);
    });
    // "leg day", "chest days", "rest day": the days with that name
    if (!days.length && words.length && (all.includes('day') || all.includes('days') || words.join() === 'rest')) {
      const named = P.days.filter(d => words.every(w => [w, ...singular(w)].some(x => has(norm(d.title), x)))).map(d => d.day);
      if (named.length) return { days: named, words: [], work: all.includes('workout') };
    }
    return { days: DAYS.filter(d => days.includes(d)), words, work: /\bworkouts?\b/.test(q) };
  }

  function find(words, days) {
    const on = l => !days.length ? l : l.map(e => ({ ...e, at: e.at.filter(a => days.includes(a[0])) })).filter(e => e.at.length);
    const ok = (e, field, ws) => ws.every(w => forms(w).some(x => has(e[field], norm(x))));
    const strong = ws => {
      // Two or more words that all sit in an exercise name mean that exercise, not everything related
      let h = ws.filter(w => !/^stretch/.test(w)).length > 1 ? index.filter(e => ws.every(w => (w === 'db' ? ['dumbbell'] : [w, ...singular(w)]).some(x => has(e.name, x)))) : [];
      if (!h.length) h = index.filter(e => ok(e, 'strong', ws));
      return h.sort((a, b) => ok(b, 'name', ws) - ok(a, 'name', ws));
    };
    // "warm up legs": a move in the warm-up, or the whole warm-up of that session
    const inBlock = (k, w) => [w, ...singular(w)].some(x => has(norm(P.blocks[k].title), x));
    const warmHits = ws => ws.includes('warmup') ? warmIndex.map(e => ws.every(w => w === 'warmup' || has(e.find, w)) ? e : { ...e, at: e.at.filter(a => ws.every(w => w === 'warmup' || inBlock(a[1], w))) }).filter(e => e.at.length)
      : warmIndex.filter(e => !e.general && ws.every(w => [w, ...singular(w), ...(/^knees?$/.test(w) ? ['wall sit'] : [])].some(x => has(e.find, x))));
    let hits = strong(words), warm = warmHits(words), answer = null, fixed = '';
    if (!hits.length && !warm.length) {
      // "leg press swap": the exercise itself, because its swaps are shown inside it
      const rest = words.filter(w => !/^(swaps?|alternatives?|substitutes?|instead)$/.test(w));
      if (rest.length > 1 && rest.length < words.length) hits = index.filter(e => rest.every(w => [w, ...singular(w)].some(x => has(e.name, x))));
    }
    if (!hits.length && !warm.length) {
      answer = P.answers.find(a => a.all ? a.all.every(l => words.some(w => l.includes(w))) : words.some(w => a.words.includes(w)));
      if (!answer) hits = index.filter(e => words.every(w => forms(w).some(x => has(e.strong + ' ' + e.weak, norm(x)))));
    }
    if (!hits.length && !warm.length && !answer) {
      const ws = words.map(w => index.some(e => ok(e, 'strong', [w])) ? w : nearest(w, VOCAB) || w);
      if (ws.join() !== words.join()) { hits = strong(ws); warm = warmHits(ws); if (hits.length || warm.length) fixed = ws.join(' '); }
    }
    return { hits: on(hits), warm: on(warm), answer, fixed, elsewhere: days.length > 0 && hits.length + warm.length > 0 };
  }

  const tipList = g => `<ul>${P.tips[g].map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
  // The tips groups that match some typed words; all of them when no word is given
  function tipGroups(words) {
    const g = Object.keys(P.tips);
    const hit = f => g.filter(t => words.every(w => forms(w).concat(w, singular(w)).some(x => has(norm(f(t)), norm(x)))));
    if (!words.length) return g;
    const byName = hit(t => t);
    return byName.length ? byName : hit(t => t + ' ' + P.tips[t].join(' '));
  }
  const tipCards = l => `<div class="wp-tipgrid">${l.map(t => `<div class="wp-tip"><h4>${esc(t)}</h4>${tipList(t)}</div>`).join('')}</div>`;

  // ── rendering ───────────────────────────────────────────────────────────
  root.innerHTML = `
    <div class="wp-head"><h2>Weekly training plan</h2>
      <p>Master plan, updated ${esc(P.updated)} · <a href="#plan-tips" class="wp-totips">Tips</a> · <a href="docs/weeklyschedule/training-guide.html">Full schedule</a></p></div>
    <div class="wp-search" role="search">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
      <input id="wp-q" type="search" autocomplete="off" aria-label="Search the weekly plan" placeholder="Search a day, exercise or tips">
    </div>
    <div class="wp-days" role="group" aria-label="Choose a day"></div>
    <p class="wp-sr" role="status"></p>
    <div class="wp-out"></div>
    <details class="wp-tips"><summary>Tips for each workout</summary>${tipCards(Object.keys(P.tips))}</details>
    <p class="wp-foot">For chest pressure, unusual breathlessness or fainting, stop at once and call an ambulance. <a href="docs/weeklyschedule/training-guide.html#when-to-cut-back">Other warning signs</a></p>`;
  const $q = root.querySelector('#wp-q'), $days = root.querySelector('.wp-days'), $out = root.querySelector('.wp-out'), $say = root.querySelector('.wp-sr');
  let sayTimer;
  const say = t => { clearTimeout(sayTimer); sayTimer = setTimeout(() => { $say.textContent = t; }, 500); };

  const viewOf = k => ({ stretch: 'stretch', walk: 'walk', mind: 'mind' })[P.blocks[k].kind] || 'work';
  const shown = list => list.filter(([k]) => state.view === 'all' || state.view === viewOf(k));
  const total = list => list.reduce((s, [, m]) => s + m, 0);

  function drawDays() {
    $days.innerHTML = P.days.map(d => `<button type="button" class="wp-day" data-day="${d.day}" aria-pressed="${state.showing && state.days.includes(d.day)}">
      <b>${d.day.slice(0, 3)}${d.day === todayName() ? '<em>Today</em>' : ''}</b><span>${esc(d.day === 'Sunday' ? 'Rest' : d.title)}</span></button>`).join('');
  }

  function video(it, kind) {
    if (it.video) return `<a href="${esc(it.video)}" target="_blank" rel="noopener">Watch demo video</a>`;
    return `<a href="https://www.youtube.com/results?search_query=${encodeURIComponent(it.name + (kind === 'stretch' ? '' : ' exercise') + ' how to')}" target="_blank" rel="noopener">Find a video on YouTube</a>`;
  }

  const links = it => it.videos.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">Video: ${esc(t[0].toLowerCase() === t[0] || /^(English|Hindi)/.test(t) ? t : t[0].toLowerCase() + t.slice(1))}</a>`).concat(`<a href="${esc(it.lib)}">More videos in the library</a>`).join('<br>');

  function row(k, it, i) {
    const b = P.blocks[k], hit = state.hit && state.hit[0] === k && state.hit[1] === i;
    const alt = it.alt ? `<p><b>Instead:</b> ${esc(it.alt[0])}${it.alt[1] ? ' (' + esc(it.alt[1]) + ')' : ''}</p>` : '';
    const swaps = (it.alts || []).map(([w, t]) => `<p><b>Instead, ${esc(w[0].toLowerCase() + w.slice(1))}:</b> ${esc(t)}.</p>`).join('');
    const tip = it.tip ? `<p><b>Tip:</b> ${esc(cap(it.tip))}</p>` : '';
    const face = !it.dose;
    return `<details class="wp-ex${hit ? ' is-hit' : ''}"${hit || face ? ' open' : ''}><summary><span class="wp-n">${i + 1}</span>
      <span class="wp-name">${esc(it.name)}${it.muscles ? `<small>${esc(it.muscles)}</small>` : ''}</span>
      <span class="wp-dose">${esc(it.dose)}</span><span class="wp-rest">${it.rest ? esc(/^\d/.test(it.rest) ? 'Rest ' + it.rest : it.rest.replace(/^None; /, 'No rest; ')) : ''}</span></summary>
      <div class="wp-more">${it.how ? `<p>${esc(cap(it.how))}.</p>` : ''}${tip}${alt}${swaps}${face || b.kind === 'walk' ? '' : `<p>${it.videos ? links(it) : video(it, b.kind)}</p>`}</div></details>`;
  }

  // Which days a routine is on, so a repeat reads as part of the plan
  const daysOf = k => P.days.filter(d => parts(d).some(x => x[0] === k)).map(d => d.day);
  const join = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1];
  const TIMES = ['', 'Once', 'Twice', 'Three times', 'Four times', 'Five times', 'Six times', 'Every day'];
  const family = k => k === 'lateral raise' ? 'shoulder strength' : k.includes('|') ? k.split('|')[0] : P.blocks[k].kind === 'main' ? k.split(/ (?:a|b) with|, session/)[0] : k;
  const WHEN = { 'lateral raise': 'Twice a week: Tuesday and Saturday. On Saturday, you press first.', 'shoulder strength': 'Once a week, on Saturday. On Tuesday, you do only the lateral raise.' };
  function when(k) {
    if (WHEN[k]) return WHEN[k];
    const on = daysOf(k), kin = Object.keys(P.blocks).filter(x => x !== k && family(x) === family(k));
    if (kin.length) {
      const names = P.blocks[k].items.map(i => i.name), shared = P.blocks[kin[0]].items.some(i => names.includes(i.name));
      return `${join(on)} only. ${join(kin.flatMap(daysOf))} has ${shared ? 'a slightly different set' : 'different exercises'}.`;
    }
    return on.length === 1 ? `Once a week, on ${on[0]}.` : `${TIMES[on.length]} a week: ${join(on)}.`;
  }

  function block([k, mins]) {
    const b = P.blocks[k];
    const warm = b.warm.length ? `<details class="wp-note${state.hit && state.hit[0] === k && state.hit[1] === 'w' ? ' is-hit" open' : '"'}><summary>Warm-up first</summary><ol>${b.warm.map(([t, x]) => `<li>${t ? `<b>${esc(t)}:</b> ` : ''}${esc(cap(x))}</li>`).join('')}</ol></details>` : '';
    const order = b.order.length ? `<div class="wp-note"><b>Order:</b><ol>${b.order.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>` : '';
    const suggest = b.suggest.length ? `<div class="wp-note wp-suggest"><b>Suggestions</b><ul>${b.suggest.map(([t, x]) => `<li><b>${esc(t)}:</b> ${esc(cap(x))}</li>`).join('')}</ul></div>` : '';
    const form = b.form.length ? `<details class="wp-note"><summary>Form for every exercise</summary><ul>${b.form.map(([t, x]) => `<li><b>${esc(t)}:</b> ${esc(cap(x))}</li>`).join('')}</ul></details>` : '';
    const tip = b.tip ? `<div class="wp-note"><b>First two weeks:</b> ${esc(b.tip)}</div>` : '';
    const heart = b.heart.length ? `<div class="wp-note"><b>Heart rate:</b> ${esc(b.heart[0])}. ${esc(b.heart[1])}.</div>` : '';
    const tips = b.tips ? `<details class="wp-note"><summary>Tips</summary>${tipList(b.tips)}</details>` : '';
    return `<section class="wp-block${b.kind === 'stretch' ? ' is-stretch' : b.kind === 'walk' ? ' is-walk' : b.kind === 'mind' ? ' is-mind' : ''}"><div class="wp-bh"><h4>${esc(b.title)}<small>${{ stretch: 'Stretch', walk: 'Cardio', mind: 'Mind' }[b.kind] || 'Workout'}</small></h4>
      <span>${mins} min</span><a href="${esc(b.url)}" title="${esc(b.guide)}">Open guide</a><p class="wp-when">${esc(when(k))}</p></div>${tip}${heart}${warm}${form}${order}${b.items.map((it, i) => row(k, it, i)).join('')}${suggest}${tips}</section>`;
  }

  function place(label, list) {
    const s = shown(list);
    return s.length ? `<div class="wp-place">${label}<span>${total(s)} min</span></div>${s.map(block).join('')}` : '';
  }

  function drawDay() {
    state.showing = true;
    const views = [['all', 'Everything'], ['work', 'Workout'], ['stretch', 'Stretches'], ['walk', 'Walking'], ['mind', 'Meditation']];
    $out.innerHTML = P.days.filter(d => state.days.includes(d.day)).map((d, n) => {
      const g = total(d.gym), h = total(d.home), w = total(d.walk), body = place('At the gym, in this order', d.gym) + place('At home', d.home) + place('Walking and stairs, after the weights or at another time', d.walk)
        + (d.mind ? place(`Pranayama and meditation, ${esc(d.mind.time)}`, d.mind.items) : state.view === 'mind' ? `<p class="wp-empty">Nothing on ${d.day}. Pranayama and meditation are on ${join(P.days.filter(x => x.mind).map(x => `${x.day} (${esc(x.mind.time)})`))}.</p>` : '');
      return `<div class="wp-bar"><div><h3>${d.day}: ${esc(d.title)}</h3><p>${g ? `${g} min at the gym, ` : 'No gym, '}${h} min at home, ${w} min of walking${d.walk.length > 1 ? ' and stairs' : ''}. Tap an exercise for how to do it.</p>${d.mind ? `<p><a href="#plan-meditation" class="wp-tomind" data-of="${d.day}">Pranayama and meditation, ${esc(d.mind.time)}</a></p>` : ''}</div>
      ${n ? '' : `<div class="wp-view" role="group" aria-label="Show">${views.map(([v, t]) => `<button type="button" data-view="${v}" aria-pressed="${state.view === v}">${t}</button>`).join('')}</div>`}</div>${d.note && state.view !== 'mind' ? `<p class="wp-daynote"><b>${esc(d.note[0])}:</b> ${esc(cap(d.note[1]))}</p>` : ''}${body}`;
    }).join('');
    say('Showing ' + state.days.join(' and '));
  }

  function drawResults(r, raw, days) {
    state.showing = false;
    const n = r.hits.length + r.warm.length;
    if (r.answer && !n) {
      $out.innerHTML = `<div class="wp-answer"><h3>${esc(r.answer.title)}</h3><p>${esc(cap(r.answer.text))}</p>${r.answer.list ? `<ul>${r.answer.list.map(([t, x]) => `<li><b>${esc(t)}:</b> ${esc(x)}</li>`).join('')}</ul>` : ''}<p><a href="${esc(r.answer.url)}">Open in the weekly schedule</a></p></div>`;
      say(r.answer.title);
      return;
    }
    if (!n) {
      $out.innerHTML = r.elsewhere
        ? `<p class="wp-empty">Nothing for that on ${esc(days.join(' or '))}. Search without the day to see when you do it.</p>`
        : `<p class="wp-empty">Nothing in the weekly plan matches “${esc(raw)}”. Try a day (Monday), a muscle (calves) or an exercise (row), or look in the <a href="library/">Exercise Library</a>.</p>`;
      say('No matches');
      return;
    }
    const go = at => `<div>${at.map(([d, k, i]) => `<button type="button" class="wp-go" data-go="${esc(d)}" data-k="${esc(k)}" data-i="${i}">${d}</button>`).join('')}</div>`;
    const group = (t, l) => l.length ? `<h3>${t} (${l.length})</h3>` + l.map(e => `<div class="wp-hit"><div><b>${esc(e.it.name)}</b>${e.it.dose ? ' · ' + esc(e.it.dose) : ''}<small>${esc(e.block === e.it.name ? (viewOf(e.at[0][1]) === 'mind' ? 'Meditation' : 'Cardio') : e.block.replace(/, Session.*/, ''))}${e.it.muscles ? ' · ' + esc(e.it.muscles) : ''}</small></div>${go(e.at)}</div>`).join('') : '';
    const warm = r.warm.length ? `<h3>In the warm-up (${r.warm.length})</h3>` + r.warm.map(e => `<div class="wp-hit"><div><b>${esc(e.name)}</b><small>${esc(cap(e.text))}</small></div>${go(e.at)}</div>`).join('') : '';
    const is = v => e => viewOf(e.at[0][1]) === v;
    $out.innerHTML = `<div class="wp-res">${r.fixed ? `<p>Showing results for “${esc(r.fixed.replace(/(lower|upper)(back|body)/g, '$1 $2'))}”.</p>` : ''}${group('Workout', r.hits.filter(is('work')))}${group('Stretches', r.hits.filter(is('stretch')))}${group('Walking and stairs', r.hits.filter(is('walk')))}${group('Pranayama and meditation', r.hits.filter(is('mind')).sort((a, b) => a.n - b.n))}${warm}</div>`;
    say(n + (n === 1 ? ' match' : ' matches'));
  }

  function drawTips(words, raw) {
    const l = tipGroups(words);
    if (!l.length) return drawResults({ hits: [], warm: [] }, raw, []);
    state.showing = false;
    $out.innerHTML = `<div class="wp-res"><h3>Tips</h3>${tipCards(l)}</div>`;
    say(l.length + (l.length === 1 ? ' tips group' : ' tips groups'));
  }

  function draw() {
    const raw = $q.value.trim();
    if (norm(raw)) {
      const { days, words, work } = parse(raw);
      const isTip = w => /^(tips?|tricks?|advice)$/.test(w);
      if (words.some(isTip)) { drawTips(words.filter(w => !isTip(w)), raw); return drawDays(); }
      const onlyStretch = words.length && words.every(w => /^stretch(es|ing)?$/.test(w));
      if ((days.length && (!words.length || onlyStretch)) || (!words.length && !days.length)) {
        state.days = days.length ? days : [todayName()];
        state.view = onlyStretch ? 'stretch' : work ? 'work' : 'all'; state.hit = null; drawDay();
      } else drawResults(find(words, days), raw, days);
    } else drawDay();
    drawDays();
  }

  function showTips() {
    const t = root.querySelector('.wp-tips');
    t.open = true;
    t.scrollIntoView({ block: 'start' });
  }

  function open(day, hit) {
    $q.value = ''; state.days = [day]; state.view = 'all'; state.hit = hit || null; draw();
    const el = $out.querySelector('.is-hit');
    if (el) {
      const s = el.querySelector('summary');
      if (s) s.focus({ preventScroll: true });      // keyboard users carry on from the exercise they opened
      el.scrollIntoView({ block: 'center' });
    }
  }

  // Pranayama and meditation of one day, on its own
  function openMind(day) {
    open(day); state.view = 'mind'; drawDay();
  }

  $q.addEventListener('input', () => { state.view = 'all'; state.hit = null; draw(); });
  // A page left open overnight moves on to the new day
  let lastToday = todayName();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || todayName() === lastToday) return;
    const follow = !$q.value && state.days.join() === lastToday;
    lastToday = todayName();
    if (follow) open(lastToday); else drawDays();
  });
  root.addEventListener('click', e => {
    if (e.target.closest('.wp-totips')) { e.preventDefault(); showTips(); return; }
    const m = e.target.closest('.wp-tomind');
    if (m) { e.preventDefault(); openMind(m.dataset.of); root.querySelector('[data-view="mind"]').focus(); return; }
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.day) { open(b.dataset.day); root.querySelector(`[data-day="${b.dataset.day}"]`).focus(); }
    else if (b.dataset.view) { state.view = b.dataset.view; state.hit = null; drawDay(); root.querySelector(`[data-view="${state.view}"]`).focus(); }
    else if (b.dataset.go) open(b.dataset.go, [b.dataset.k, b.dataset.i === 'w' ? 'w' : +b.dataset.i]);
  });

  // Links such as index.html#plan-friday open that day; any plan link also switches back to the Exercise tab.
  function fromHash() {
    const m = location.hash.match(/^#(?:weekly-plan|plan-([a-z]+))$/i);
    if (!m) return;
    const tab = document.querySelector('#tab-bar [onclick*="exercise"]');
    if (tab && window.showTab) window.showTab('exercise', tab);
    if (/^meditation$/i.test(m[1] || '')) {       // the next day that has it, starting today
      const i = DAYS.indexOf(todayName());
      openMind([...DAYS.slice(i), ...DAYS.slice(0, i)].find(d => P.days[DAYS.indexOf(d)].mind));
    }
    const day = m[1] && dayOf(m[1].toLowerCase())[0];
    if (day) open(day);
    root.scrollIntoView();
    if (m[1] && m[1].toLowerCase() === 'tips') showTips();
  }
  window.addEventListener('hashchange', fromHash);
  // The same plan link clicked again: the address doesn't change, so there is no hashchange
  document.addEventListener('click', e => {
    const l = e.target.closest('a[href^="#plan-"], a[href="#weekly-plan"]');
    if (l && !e.defaultPrevented && l.getAttribute('href') === location.hash) fromHash();
  });
  draw();
  fromHash();
})();
