/* Communication Lab: today's session, the full guide and a progress log.
   Text comes from plan-data.js, which build_data.py makes from guide.md. Progress stays in this browser. */
(function () {
  const P = window.SPEAKING_PLAN;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const WEEKDAY = ['Sunday'].concat(DAYS);
  const iso = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const nice = s => { const d = new Date(s + 'T00:00:00'); return isNaN(d) ? s : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };

  // ── saved progress ──────────────────────────────────────────────────────
  const KEY = 'communication-lab-v1';
  const blank = () => ({ week: 1, start: '2026-12-28', ticks: {}, sessions: [], scores: [], mistakes: [], words: [], checks: {} });
  const clean = raw => {
    const b = blank();
    if (!raw || typeof raw !== 'object') return b;
    Object.keys(b).forEach(k => { if (raw[k] != null && Array.isArray(raw[k]) === Array.isArray(b[k]) && typeof raw[k] === typeof b[k]) b[k] = raw[k]; });
    b.week = Math.min(12, Math.max(1, Math.round(b.week) || 1));
    ['sessions', 'scores', 'mistakes', 'words'].forEach(k => { b[k] = b[k].filter(x => x && typeof x === 'object'); });
    return b;
  };
  let S = blank(), canSave = true;
  try { S = clean(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { canSave = false; }
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(S)); canSave = true; } catch (e) { canSave = false; }
    $('#save-warning').hidden = canSave;
  };

  // ── what to show ────────────────────────────────────────────────────────
  const today = WEEKDAY[new Date().getDay()];
  const view = { tab: 'today', day: today };
  const W = () => P.weeks[S.week - 1];
  const phase = n => n <= 4 ? 0 : n <= 8 ? 1 : 2;
  const think = n => n >= 9 ? 30 : 60;
  const tickKey = (day, i) => S.week + '|' + day + '|' + i;
  const doneIn = (week, day) => S.sessions.some(s => s.week === week && s.day === day);

  // ── small pieces ────────────────────────────────────────────────────────
  const list = (items, tag = 'ol') => `<${tag}>${items.map(x => `<li>${x}</li>`).join('')}</${tag}>`;
  const card = (label, html, cls = '') => `<div class="note ${cls}"><b>${label}</b>${html}</div>`;
  const patternCard = () => card('This week’s pattern', `<p>${esc(cap(W().pattern))}</p><p><span class="yes">Say</span> ${esc(W().say)}</p><p><span class="no">Not</span> ${esc(W().not)}</p>`);
  const pastCard = day => S.week === 3 && P.past[day] ? card('Six past forms for today', `<p>${esc(P.past[day])}</p>`) : '';
  const promptBtn = (n, label, extra = '') => `<button type="button" class="btn line" data-copy="${n}" ${extra}>${label}</button>`;
  const fourCard = () => card('Four questions', `<ul class="four">${P.four.map(r => `<li><b>${esc(r[0])}</b> ${esc(r[1])}</li>`).join('')}</ul>`);
  const recorder = id => window.MediaRecorder && navigator.mediaDevices
    ? `<div class="rec" data-rec="${id}"><button type="button" class="btn" data-rec-go>Record</button> <span class="rec-state" role="status"></span><div class="rec-out"></div></div>` : '';

  function promptText(n) {
    const w = W(), t = P.prompts[n];
    if (n === 0) return t.replace('[pattern]', w.pattern + '. For example: ' + w.say);
    if (n === 2) return t.replace("[today's situation]", w.topics.Saturday.topic.replace(/^Conversation: /, ''));
    return t;
  }
  const saturdayCheck = () => P.prompts[1] + '\nCount how many of my first 10 sentences are correct, and list the three mistakes I repeat most.';

  function talkBlock(day) {
    const w = W(), t = w.topics[day];
    return { title: 'Talk of the day', min: 7, html:
      `<div class="topic"><span>Topic</span><strong>${esc(t.topic)}</strong><em>Start with ${esc(t.start)}</em></div>
       <p>Think for ${think(w.n) === 60 ? '1 minute' : '30 seconds'}. Write four key words at most. Then stand up and speak.</p>
       <p><b>Length:</b> ${esc(w.length)}. <b>Takes:</b> ${w.takes}. Use this week’s pattern at least twice, and record the last take.${day === 'Tuesday' && w.n >= 9 ? ' <b>Record on video today,</b> with the phone at eye level.' : ''}</p>
       ${day === 'Friday' ? frameCard() : fourCard()}${recorder('talk')}` };
  }
  const frameCard = () => { const f = P.frames[phase(S.week)]; return card('Frame for Weeks ' + esc(f[0]), `<p><strong>${esc(f[1])}</strong></p>${phase(S.week) ? `<p>${esc(f[3])}</p>` : ''}`); };
  const checkBlock = () => ({ title: 'Check and fix', min: 3, html:
    `<p>${P.session['5. Check and fix']}</p><div class="row">${promptBtn(1, 'Copy the daily check prompt')}</div>${mistakeForm('today')}` });

  function drill(day) {
    const w = W(), d = P.days[day], steps = d.steps;
    if (day === 'Tuesday') return card('This week', `<p><strong>${esc(w.clear.focus)}</strong></p><p>${esc(w.clear.with)}</p>`) + list(steps.map(x => x.replace('Use the table below.', 'Use the words above.')));
    if (day === 'Wednesday') {
      const prev = P.weeks[w.n - 2];
      return card('Five phrases: ' + esc(w.phrasesFor.toLowerCase()), list(w.phrases.map(esc), 'ul')) + list(steps)
        + (prev ? `<details class="peek"><summary>Check last week’s phrases</summary>${list(prev.phrases.map(esc), 'ul')}</details>` : '')
        + (S.words.length ? card('Your missing words', `<p>${S.words.slice(-3).map(x => esc(x.word)).filter(Boolean).join(', ')}</p>`) : '');
    }
    if (day === 'Thursday') {
      const t = [[40, 30, 20], [90, 60, 45], [180, 120, 90]][phase(w.n)];
      return card('Wednesday’s topic, three times', `<p><strong>${esc(w.topics.Wednesday.topic)}</strong></p><div class="row">${t.map((s, i) => `<button type="button" class="btn line" data-timer="${s}" data-name="Take ${i + 1}">Take ${i + 1}: ${s < 100 ? s + ' s' : (s / 60) + ' min'}</button>`).join('')}</div>`) + list(steps);
    }
    if (day === 'Friday') return frameCard() + list(steps);
    return '';
  }

  function blocks(day) {
    const w = W(), warm = { title: 'Warm-up', min: 3, html: `<p>${P.session['1. Warm-up']}</p>` };
    if (day === 'Monday') return [warm, { title: 'Grammar', min: 17, html:
      patternCard() + pastCard(day) + list(P.days.Monday.steps)
      + `<details class="peek"><summary>Example: one sentence, five ways</summary>${list(P.change.map(r => `<b>${esc(r[0])}:</b> ${esc(r[1])}`), 'ul')}</details>
         <div class="row">${promptBtn(0, 'Copy the grammar drill prompt')}</div>` }, talkBlock(day), checkBlock()];
    if (day === 'Saturday') {
      const t = w.topics.Saturday, repeat = [4, 8, 12].includes(w.n), s = P.days.Saturday.steps;
      return [warm,
        { title: 'Conversation', min: 14, html: `<div class="topic"><span>Situation</span><strong>${esc(cap(t.topic.replace(/^Conversation: /, '')))}</strong><em>Start with ${esc(t.start)}</em></div><p>${s[0].replace(/^<strong>.*?<\/strong> /, '').replace('Use Saturday’s situation from the Daily topics tab. ', '')}</p><div class="row">${promptBtn(2, 'Copy the conversation prompt')}</div>` },
        { title: repeat ? 'Repeat the starting test' : 'Weekly test', min: 6, html: repeat
          ? `<p>Answer these three questions again, up to 2 minutes each. Compare them with your first recordings.</p>${list(P.startingTest.slice(0, 3).map(esc))}${w.n === 12 ? '<p>Your final talk, above, gives your talk length for this week.</p>' : ''}${recorder('test')}`
          : `<p>Think for ${think(w.n) === 60 ? '1 minute' : '30 seconds'}, then record one take without notes. <b>Length:</b> ${esc(w.length)}.</p><details class="peek"><summary>Show this week’s surprise question</summary><p><strong>${esc(w.surprise)}</strong></p></details>${recorder('test')}` },
        { title: 'Weekly review', min: 7, html: `<p>${s[2].replace(/^<strong>.*?<\/strong> /, '')}</p><div class="row"><button type="button" class="btn line" data-copy="sat">Copy the Saturday check prompt</button><button type="button" class="btn line" data-go="progress" data-to="score-form">Enter this week’s scores</button></div>${moveUp()}` }];
    }
    return [warm, { title: 'Grammar reps', min: 5, html: `<p>${P.session['2. Grammar reps']}</p>${patternCard()}${pastCard(day)}<div class="row">${promptBtn(0, 'Copy the grammar drill prompt')}</div>` },
      { title: P.days[day].skill, min: 12, html: drill(day) }, talkBlock(day), checkBlock()];
  }

  const moveUp = () => `<fieldset class="move"><legend>Ready to move up?</legend>
    <label><input type="checkbox" data-move> <span>I reached this week’s length on three days, without notes</span></label>
    <label><input type="checkbox" data-move> <span>I had no stop longer than 5 seconds on those days</span></label>
    <label><input type="checkbox" data-move> <span>At least half of my sentences were correct in today’s test</span></label>
    <div class="row"><button type="button" class="btn" data-up disabled>${S.week < 12 ? 'Move to Week ' + (S.week + 1) : 'Finish the 12 weeks'}</button><button type="button" class="btn line" data-stay>Stay on Week ${S.week}</button></div>
    <p class="hint" role="status" data-move-msg></p></fieldset>`;

  // ── Today ───────────────────────────────────────────────────────────────
  function drawToday() {
    const w = W(), day = view.day, el = $('#tab-today');
    const early = iso() < S.start && !S.sessions.length;
    const pills = DAYS.map(d => `<button type="button" class="day" data-day="${d}" aria-pressed="${d === day}"><b>${d.slice(0, 3)}${d === today ? ' <em>Today</em>' : ''}</b><span>${esc(P.days[d].skill)}</span>${doneIn(w.n, d) ? '<i aria-label="done">✓</i>' : ''}</button>`).join('');
    const head = `<div class="card">
      <div class="weekbar"><button type="button" class="btn line sq" data-week="-1" aria-label="Previous week" ${w.n === 1 ? 'disabled' : ''}>‹</button>
        <div><h2>Week ${w.n}: ${esc(w.title)}</h2><p>Talk length ${esc(w.length)} · Grammar: ${esc(w.grammar)}</p></div>
        <button type="button" class="btn line sq" data-week="1" aria-label="Next week" ${w.n === 12 ? 'disabled' : ''}>›</button></div>
      <div class="days">${pills}</div></div>`;
    const before = early ? `<div class="card soft"><h3>Start here</h3>
      <p>Week 1 starts on <b>${nice(S.start)}</b>. <label class="inline">Change the date <input type="date" id="start-date" value="${esc(S.start)}"></label></p>${P.before.replace(/<p>Do this once[^]*?<\/p>/, '<p>Do this once, before Week 1. It takes about 30 minutes.</p>')}${recorder('start')}</div>` : '';
    if (day === 'Sunday') {
      el.innerHTML = before + head + `<div class="card"><h3>Sunday: rest</h3><p>No speaking session today. Let your voice and mind recover, and come back on Monday.</p><p>If you like, listen to one recording from this week and one from your first week.</p></div>`;
    } else {
      const bs = blocks(day), vids = P.videos.filter(v => v.day === day && w.n >= v.weeks[0] && w.n <= v.weeks[1]);
      const all = bs.every((b, i) => S.ticks[tickKey(day, i)]);
      el.innerHTML = before + head + `<div class="dayhead"><div><h3>${day}: ${esc(P.days[day].skill.toLowerCase())}</h3><p>Fixes: ${esc(P.days[day].fixes.toLowerCase())}</p></div><span>${bs.reduce((a, b) => a + b.min, 0)} min</span></div>`
        + (vids.length ? `<p class="vid">Watch before your session: ${vids.map(v => `<a href="${esc(v.url)}" target="_blank" rel="noopener">${esc(v.title)}</a> (${esc(v.from)})`).join(' · ')}</p>` : '')
        + bs.map((b, i) => { const on = !!S.ticks[tickKey(day, i)]; return `<section class="block ${on ? 'is-done' : ''}"><header><h4>${i + 1}. ${esc(b.title)}</h4><span>${b.min} min</span><button type="button" class="btn line small" data-timer="${b.min * 60}" data-name="${esc(b.title)}">Start timer</button></header><div class="body">${b.html}</div><footer><label><input type="checkbox" data-tick="${i}" ${on ? 'checked' : ''}> <span>Done</span></label></footer></section>`; }).join('')
        + (all ? `<div class="card soft" role="status"><h3>Session finished</h3><p>${day}, Week ${w.n} is saved in your log. Want more? Give today’s talk once more this evening, without notes.</p></div>` : '');
    }
  }

  // ── guide tabs ──────────────────────────────────────────────────────────
  const folds = (arr, open) => arr.map(([k, h]) => `<details class="fold" ${open.includes(k) ? 'open' : ''}><summary><h3>${esc(k)}</h3></summary><div class="prose">${h}</div></details>`).join('');
  function drawGuide() {
    $('#tab-plan').innerHTML = `<div class="card"><h2>The full plan</h2>${P.planIntro}<p>Open a section to read it.</p></div>` + folds([P.plan[0], ['Before Week 1', P.before]].concat(P.plan.slice(1)), ['Week at a glance', '12-week plan']);
    $('#tab-examples').innerHTML = `<div class="card prose"><h2>Examples</h2>${P.examples}</div>`;
    $('#tab-grammar').innerHTML = `<div class="card"><h2>Grammar and phrases</h2>${P.grammarIntro}</div>` + folds(P.grammarTab, ['Weekly grammar patterns', 'Weekly ready phrases']);
    $('#tab-media').innerHTML = `<div class="card prose"><h2>Videos and AI tools</h2>${P.media}</div>`;
    drawTopics('');
    $$('.prompt').forEach(p => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn line small'; b.textContent = 'Copy'; b.dataset.copyNext = '1'; p.before(b); });
  }
  function drawTopics(q) {
    const el = $('#tab-topics'), f = q.trim().toLowerCase();
    if (!$('#topic-search')) el.innerHTML = `<div class="card"><h2>Daily topics</h2>${P.topicsIntro.replace(/ The surprise questions[^.]*\./, ' The surprise question for Saturday’s test opens in the Today tab when you are ready to record. In Weeks 4, 8 and 12, you repeat the starting test instead.')}<label class="search"><span>Search the topics</span><input type="search" id="topic-search" placeholder="For example: story, client, food"></label></div><div id="topic-list"></div>`;
    const html = P.weeks.map(w => {
      const rows = DAYS.filter(d => !f || (w.topics[d].topic + ' ' + w.topics[d].start + ' ' + d + ' week ' + w.n).toLowerCase().includes(f));
      const phase = !f && P.phases.find(p => p[0][0] === w.n);
      return rows.length ? `${phase ? `<h2 class="phase">${esc(phase[1])}</h2>` : ''}<div class="card prose"><h3>${esc(w.heading)}</h3><div class="tw"><table><thead><tr><th scope="col">Day</th><th scope="col">Topic</th><th scope="col">Start with</th></tr></thead><tbody>${rows.map(d => `<tr><td data-label="Day">${d}</td><td data-label="Topic">${esc(w.topics[d].topic)}</td><td data-label="Start with">${esc(w.topics[d].start)}</td></tr>`).join('')}</tbody></table></div></div>` : '';
    }).join('');
    $('#topic-list').innerHTML = html || `<div class="card"><p>No topic has “${esc(q)}”. Try a shorter word.</p></div>`;
  }

  // ── Progress ────────────────────────────────────────────────────────────
  const mistakeForm = id => `<form class="mini three" data-form="mistake" id="mistake-${id}"><b>Add to your mistake log</b>
    <label><span>What I said</span><input name="said" required autocomplete="off"></label><label><span>Correct sentence</span><input name="right" required autocomplete="off"></label><label><span>Pattern</span><select name="pattern"><option value="">Not sure</option>${P.weeks.slice(0, 11).map(w => `<option>Week ${w.n}: ${esc(w.grammar)}</option>`).join('')}</select></label>
    <button class="btn line">Save</button><span class="hint" role="status"></span></form>`;
  const del = (k, i) => `<button type="button" class="x" data-del="${k}" data-i="${i}" aria-label="Delete this row">×</button>`;
  const rowsTable = (heads, rows) => `<div class="tw"><table><thead><tr>${heads.map(h => `<th scope="col">${h}</th>`).join('')}<th><span class="sr">Delete</span></th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  function drawProgress() {
    const el = $('#tab-progress'), n = S.sessions.length;
    const grid = `<div class="tw"><table class="weeks"><thead><tr><th scope="col">Week</th>${DAYS.map(d => `<th scope="col">${d.slice(0, 3)}</th>`).join('')}</tr></thead><tbody>${P.weeks.map(w => `<tr class="${w.n === S.week ? 'now' : ''}"><th scope="row">${w.n}</th>${DAYS.map(d => `<td>${doneIn(w.n, d) ? '<b aria-label="done">✓</b>' : '<span aria-label="not done">·</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    const scores = S.scores.map((s, i) => `<tr><td data-label="Week">${esc(s.week)}</td><td data-label="Date">${esc(nice(s.date))}</td><td data-label="Talk length">${esc(s.length)}</td><td data-label="Correct sentences">${esc(s.correct)}</td><td data-label="Long stops">${esc(s.stops)}</td><td data-label="Fillers a minute">${esc(s.fillers || '–')}</td><td data-label="Confidence">${esc(s.conf)}</td><td data-label="Main mistake">${esc(s.main || '–')}</td><td>${del('scores', i)}</td></tr>`);
    const mistakes = S.mistakes.map((m, i) => `<tr><td data-label="Date">${esc(nice(m.date))}</td><td data-label="What I said">${esc(m.said)}</td><td data-label="Correct sentence">${esc(m.right)}</td><td data-label="Pattern">${esc(m.pattern || '–')}</td><td>${del('mistakes', i)}</td></tr>`).reverse();
    const words = S.words.map((m, i) => `<tr><td data-label="What I wanted to say">${esc(m.want)}</td><td data-label="English word">${esc(m.word)}</td><td data-label="My own sentence">${esc(m.use)}</td><td>${del('words', i)}</td></tr>`).reverse();
    const track = P.plan.find(x => x[0] === 'Track your progress')[1];
    el.innerHTML = `<div class="card"><h2>Progress log</h2><p>${n ? `${n} ${n === 1 ? 'session' : 'sessions'} finished, about ${(n / 2).toFixed(1).replace('.0', '')} ${n === 2 ? 'hour' : 'hours'} of practice.` : 'Finish your first session and it will show here.'} Your log stays in this browser only, so download a backup every week.</p><p>Fill in one score row every Saturday, one mistake a day, and any word you couldn’t find.</p>
        <div class="row"><button type="button" class="btn" data-backup>Download backup</button><button type="button" class="btn line" data-csv>Download scores and mistakes (CSV)</button><label class="btn line">Load a backup<input type="file" id="load-backup" accept="application/json,.json" class="sr"></label></div><p class="hint" role="status" id="backup-msg"></p></div>
      <div class="card prose"><h3>Sessions</h3>${grid}</div>
      <div class="card prose"><h3>Saturday scores</h3>
        <form class="score" data-form="score" id="score-form">
          <label><span>Week</span><select name="week"><option value="Start">Starting test</option>${P.weeks.map(w => `<option value="${w.n}" ${w.n === S.week ? 'selected' : ''}>Week ${w.n}</option>`).join('')}</select></label>
          <label><span>Talk length</span><input name="length" required placeholder="for example 45 s" autocomplete="off"></label>
          <label><span>Correct, out of 10</span><input name="correct" type="number" min="0" max="10" required></label>
          <label><span>Long stops</span><input name="stops" type="number" min="0" max="99" required></label>
          <label><span>Fillers a minute</span><input name="fillers" placeholder="from Week 5" type="number" min="0" max="99" step="0.5"></label>
          <label><span>Confidence, 1–5</span><input name="conf" type="number" min="1" max="5" required></label>
          <label><span>Main mistake</span><input name="main" placeholder="missing -s" autocomplete="off"></label>
          <button class="btn">Save scores</button><span class="hint" role="status"></span></form>
        ${scores.length ? rowsTable(['Week', 'Date', 'Talk length', 'Correct, out of 10', 'Long stops', 'Fillers a minute', 'Confidence', 'Main mistake'], scores) : ''}
        <details class="peek"><summary>Aims for Weeks 4, 8 and 12</summary>${track}</details></div>
      <div class="card prose"><h3>Mistake log</h3><p>The same few mistakes will come back, and those are the ones to train.</p>${mistakeForm('log')}${mistakes.length ? rowsTable(['Date', 'What I said', 'Correct sentence', 'Pattern'], mistakes) : '<p class="hint">Example: “I am working here since five years.” → “I have worked here for five years.” Pattern: Week 7, for and since.</p>'}</div>
      <div class="card prose"><h3>Missing words</h3><p>When you can’t find a word in a talk, write it here in any language. Look it up, then use it on Wednesday.</p>
        <form class="mini three" data-form="word"><label><span>What I wanted to say</span><input name="want" required autocomplete="off"></label><label><span>English word</span><input name="word" autocomplete="off"></label><label><span>My own sentence</span><input name="use" autocomplete="off"></label><button class="btn line">Save</button><span class="hint" role="status"></span></form>
        ${words.length ? rowsTable(['What I wanted to say', 'English word', 'My own sentence'], words) : '<p class="hint">Example: the place where a plane lands → runway → “The plane is on the runway.”</p>'}</div>`;
  }

  // ── timer ───────────────────────────────────────────────────────────────
  const T = { left: 0, end: 0, id: 0, name: '' };
  let audio;
  const clock = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  function beep() {
    try { [0, .35, .7].forEach(t => { const o = audio.createOscillator(), g = audio.createGain(); o.connect(g); g.connect(audio.destination); o.frequency.value = 880; g.gain.setValueAtTime(.2, audio.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + t + .25); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + .26); }); } catch (e) { /* no sound available */ }
  }
  function tick() {
    T.left = Math.max(0, Math.round((T.end - Date.now()) / 1000));
    $('#timer-time').textContent = clock(T.left);
    if (!T.left) { clearInterval(T.id); T.id = 0; beep(); $('#timer-name').textContent = T.name + ': time is up'; $('#timer-pause').hidden = true; }
  }
  const run = () => { T.end = Date.now() + T.left * 1000; clearInterval(T.id); T.id = setInterval(tick, 250); $('#timer-pause').textContent = 'Pause'; };
  function startTimer(sec, name) {
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) { /* silent timer */ }
    T.left = sec; T.name = name; $('#timer').hidden = false; $('#timer-pause').hidden = false; $('#timer-name').textContent = name; document.body.classList.add('has-timer'); run(); tick();
  }
  function stopTimer() { clearInterval(T.id); T.id = 0; $('#timer').hidden = true; document.body.classList.remove('has-timer'); }

  // ── recorder: audio stays in this page until it is downloaded ───────────
  let R = null;
  async function record(box) {
    const state = $('.rec-state', box), btn = $('[data-rec-go]', box);
    if (R) { R.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), parts = [], began = Date.now();
      R = new MediaRecorder(stream);
      R.ondataavailable = e => parts.push(e.data);
      const watch = setInterval(() => { state.textContent = 'Recording ' + clock(Math.floor((Date.now() - began) / 1000)); }, 500);
      R.onstop = () => {
        clearInterval(watch); stream.getTracks().forEach(t => t.stop());
        const type = R.mimeType || 'audio/webm', url = URL.createObjectURL(new Blob(parts, { type })), ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
        R = null; btn.textContent = 'Record again'; state.textContent = 'Length ' + clock(Math.round((Date.now() - began) / 1000));
        $('.rec-out', box).innerHTML = `<audio controls src="${url}"></audio> <a href="${url}" download="talk-week${S.week}-${iso()}.${ext}">Download</a><p class="hint">This recording disappears when you leave the page. Download it if you want to keep it.</p>`;
      };
      R.start(); btn.textContent = 'Stop'; state.textContent = 'Recording 0:00';
    } catch (e) { R = null; state.textContent = 'The microphone is not available. Allow it in your browser, or use your phone’s recorder.'; }
  }

  // ── helpers for clicks ──────────────────────────────────────────────────
  async function copy(text, btn) {
    const old = btn.dataset.label || btn.textContent; btn.dataset.label = old;
    let ok = true;
    try { await navigator.clipboard.writeText(text); } catch (e) {
      const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
      try { ok = document.execCommand('copy'); } catch (x) { ok = false; } t.remove(); btn.focus();
    }
    btn.textContent = ok ? 'Copied' : 'Could not copy'; setTimeout(() => { btn.textContent = old; }, 1600);
  }
  function download(name, text, type) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const csvCell = v => { let s = String(v == null ? '' : v); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const TABS = ['today', 'plan', 'examples', 'topics', 'grammar', 'media', 'progress'];
  function show(tab, to) {
    view.tab = TABS.includes(tab) ? tab : 'today';
    TABS.forEach(t => { $('#tab-' + t).hidden = t !== view.tab; const b = $(`[data-tab="${t}"]`); b.setAttribute('aria-selected', t === view.tab); b.tabIndex = t === view.tab ? 0 : -1; });
    if (view.tab === 'today') drawToday();
    if (view.tab === 'progress') drawProgress();
    $(`[data-tab="${view.tab}"]`).scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (location.hash !== '#' + view.tab) { try { history.replaceState(null, '', '#' + view.tab); } catch (e) { /* file preview */ } }
    const el = to && document.getElementById(to); if (el) { el.scrollIntoView({ block: 'center' }); const f = $('input,select', el); if (f) f.focus({ preventScroll: true }); }
  }
  const stopRecording = () => { if (R) R.stop(); };

  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.tab) { stopRecording(); show(d.tab); }
    else if (d.go) { stopRecording(); show(d.go, d.to); }
    else if (d.day) { stopRecording(); view.day = d.day; drawToday(); $(`[data-day="${d.day}"]`).focus(); }
    else if (d.week) { stopRecording(); S.week = Math.min(12, Math.max(1, S.week + +d.week)); save(); drawToday(); const n = $(`[data-week="${d.week}"]`); (n.disabled ? $(`[data-week="${-d.week}"]`) : n).focus(); }
    else if (d.timer) startTimer(+d.timer, d.name);
    else if (d.copy) copy(d.copy === 'sat' ? saturdayCheck() : promptText(+d.copy), b);
    else if (d.copyNext) copy(b.nextElementSibling.textContent, b);
    else if ('recGo' in d) record(b.closest('.rec'));
    else if ('up' in d) {
      if (S.week < 12) { S.week++; save(); view.day = 'Monday'; drawToday(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
      else $('[data-move-msg]').textContent = 'You have finished the 12 weeks. Open “After Week 12” in the Plan tab for the next step.';
    }
    else if ('stay' in d) $('[data-move-msg]').textContent = 'You stay on Week ' + S.week + '. Use the same topics again next week.';
    else if (d.del) { S[d.del].splice(+d.i, 1); save(); drawProgress(); }
    else if ('backup' in d) { download('communication-lab-' + iso() + '.json', JSON.stringify(S, null, 2), 'application/json'); $('#backup-msg').textContent = 'Backup downloaded.'; }
    else if ('csv' in d) {
      const rows = [['Type', 'Date', 'Week', 'Talk length', 'Correct out of 10', 'Long stops', 'Fillers a minute', 'Confidence', 'Main mistake', 'What I said', 'Correct sentence', 'Pattern']]
        .concat(S.scores.map(s => ['Score', s.date, s.week, s.length, s.correct, s.stops, s.fillers, s.conf, s.main, '', '', '']), S.mistakes.map(m => ['Mistake', m.date, '', '', '', '', '', '', '', m.said, m.right, m.pattern]));
      download('communication-lab-' + iso() + '.csv', '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\n'), 'text/csv'); $('#backup-msg').textContent = 'File downloaded.';
    }
  });

  document.addEventListener('change', e => {
    const t = e.target, d = t.dataset;
    if (d.tick != null) {
      const day = view.day, k = tickKey(day, d.tick);
      if (t.checked) S.ticks[k] = 1; else delete S.ticks[k];
      const all = blocks(day).every((_, i) => S.ticks[tickKey(day, i)]), at = S.sessions.findIndex(s => s.week === S.week && s.day === day);
      if (all && at < 0) S.sessions.push({ week: S.week, day, date: iso() });
      if (!all && at >= 0) S.sessions.splice(at, 1);
      save();
      if (R || $('.rec-out audio')) t.closest('.block').classList.toggle('is-done', t.checked); // keep a recording on the page
      else { const y = window.scrollY; drawToday(); window.scrollTo(0, y); const n = $(`[data-tick="${d.tick}"]`); if (n) n.focus({ preventScroll: true }); }
    } else if ('move' in d) $('[data-up]').disabled = !$$('[data-move]').every(x => x.checked);
    else if (d.check) { S.checks[d.check] = t.checked; save(); syncChecks(); }
    else if (t.id === 'start-date' && t.value) { S.start = t.value; save(); drawToday(); }
    else if (t.id === 'load-backup' && t.files[0]) {
      t.files[0].text().then(x => { const raw = JSON.parse(x); if (!raw || !Array.isArray(raw.sessions)) throw 0; S = clean(raw); save(); drawProgress(); $('#backup-msg').textContent = 'Backup loaded.'; })
        .catch(() => { $('#backup-msg').textContent = 'That file is not a backup from this page.'; });
    }
  });
  const syncChecks = () => $$('[data-check]').forEach(c => { c.checked = !!S.checks[c.dataset.check]; });

  document.addEventListener('submit', e => {
    const f = e.target, kind = f.dataset.form; if (!kind) return;
    e.preventDefault();
    const v = Object.fromEntries([...new FormData(f)].map(([k, x]) => [k, String(x).trim()]));
    if (kind === 'mistake') S.mistakes.push({ date: iso(), said: v.said, right: v.right, pattern: v.pattern });
    if (kind === 'word') S.words.push(v);
    if (kind === 'score') { S.scores = S.scores.filter(s => String(s.week) !== v.week); S.scores.push(Object.assign({ date: iso() }, v)); S.scores.sort((a, b) => (a.week === 'Start' ? 0 : +a.week) - (b.week === 'Start' ? 0 : +b.week)); }
    save();
    if (view.tab === 'progress') { const y = window.scrollY; drawProgress(); window.scrollTo(0, y); }
    else { f.reset(); $('.hint', f).textContent = 'Saved.'; }
  });
  document.addEventListener('input', e => { if (e.target.id === 'topic-search') drawTopics(e.target.value); });
  $('#timer-pause').addEventListener('click', () => { if (T.id) { clearInterval(T.id); T.id = 0; $('#timer-pause').textContent = 'Go on'; } else run(); });
  $('#timer-add').addEventListener('click', () => { T.left += 60; $('#timer-pause').hidden = false; $('#timer-name').textContent = T.name; if (T.id || T.left === 60) run(); $('#timer-time').textContent = clock(T.left); });
  $('#timer-stop').addEventListener('click', stopTimer);
  $('[role="tablist"]').addEventListener('keydown', e => {
    const i = TABS.indexOf(view.tab), to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 }[e.key];
    if (to == null) return; e.preventDefault(); const t = TABS[(to + TABS.length) % TABS.length]; show(t); $(`[data-tab="${t}"]`).focus();
  });
  window.addEventListener('hashchange', () => { const t = location.hash.slice(1); if (TABS.includes(t) && t !== view.tab) show(t); });

  drawGuide();
  show(location.hash.slice(1) || 'today');
  syncChecks();
  new MutationObserver(syncChecks).observe($('#tab-today'), { childList: true });
  $('#save-warning').hidden = canSave;
})();
