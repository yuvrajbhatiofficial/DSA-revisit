/*
 * DSA Revisit screens. Uses DRCore from core.js.
 * Everything is kept in this browser's storage. Nothing is sent anywhere.
 */
(function () {
  'use strict';
  var Core = window.DRCore;
  var KEY = 'dsarevisit_data_v1';

  // ---------------------------------------------------------------- basics
  var html = document.documentElement;
  var view = document.getElementById('view');
  var scroller = document.getElementById('scroll');
  var bar = document.getElementById('bar');
  var data = load();
  var state = { view: 'today', id: '', from: '', seg: 'all', q: '', tag: '', edit: null, editKind: '', reveal: false, addingTag: false };
  var isIOS = /iP(hone|ad|od)/.test(navigator.platform || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function opt(v, label, sel) { return '<option value="' + esc(v) + '"' + (String(v) === String(sel) ? ' selected' : '') + '>' + esc(label === undefined ? v : label) + '</option>'; }
  function today() { return Core.today(); }
  function date(iso) { return Core.fmtDate(iso, today()); }
  function plural(n, w, many) { return Core.plural(n, w, many); }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function find(id) { for (var i = 0; i < data.problems.length; i++) if (data.problems[i].id === id) return data.problems[i]; return null; }
  function closest(el, sel) {
    while (el && el !== document) { if (el.matches && el.matches(sel)) return el; el = el.parentNode; }
    return null;
  }
  var undoFn = null;
  function toast(msg, actLabel, fn) {
    var t = document.getElementById('toast');
    t.innerHTML = esc(msg) + (actLabel ? '<button type="button" class="tAct" data-act="toastAct">' + esc(actLabel) + '</button>' : '');
    undoFn = fn || null;
    t.style.display = 'block';
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { t.style.display = 'none'; undoFn = null; }, actLabel ? 6000 : 3200);
  }

  var I = {
    today: '<svg class="ic" viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4.5v4.2h-4.2"/><path d="M9.5 12.5l2 2 3.5-4"/></svg>',
    list: '<svg class="ic" viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg>',
    chart: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/></svg>',
    gear: '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2L5.5 5.5"/></svg>',
    chev: '<svg class="ic sm chev" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
    search: '<svg class="ic sm" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20 20"/></svg>',
    link: '<svg class="ic sm" viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
    flame: '<svg class="ic sm" viewBox="0 0 24 24"><path d="M12 21c-3.9 0-6.5-2.6-6.5-6 0-3.7 3-5.6 3.5-9 2 1.3 3 3.1 3 5 1-.8 1.6-2 1.7-3.4C16.5 9.4 18.5 12 18.5 15c0 3.4-2.6 6-6.5 6z"/></svg>',
    check: '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16.5 9.5"/></svg>',
    bulb: '<svg class="ic" viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>',
    cross: '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>',
    cal: '<svg class="ic sm" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>'
  };
  var RES_ICON = { cold: I.check, hint: I.bulb, fail: I.cross };

  // ---------------------------------------------------------------- storage
  function load() {
    var raw = '';
    try { raw = localStorage.getItem(KEY) || ''; } catch (e) { raw = ''; }
    if (!raw) return Core.emptyData();
    try { return Core.cleanData(raw); }
    catch (e) {
      try { localStorage.setItem(KEY + '_unreadable_' + Date.now(), raw); } catch (e2) { /* full */ }
      return Core.emptyData();
    }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
    catch (e) { toast('Storage is full. Export a backup from Settings.'); return false; }
  }
  function askPersist() {
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* not supported */ }
  }

  // ---------------------------------------------------------------- theme and layout
  var darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function applyTheme() {
    var t = data.prefs.theme, dark = t === 'dark' || (t === 'auto' && darkQuery && darkQuery.matches);
    html.setAttribute('data-theme', dark ? 'dark' : 'light');
    var m = document.getElementById('themeColor');
    if (m) m.setAttribute('content', dark ? '#000000' : '#f2f2f7');
  }
  if (darkQuery) {
    if (darkQuery.addEventListener) darkQuery.addEventListener('change', applyTheme);
    else if (darkQuery.addListener) darkQuery.addListener(applyTheme);
  }
  function applyLayout() {
    html.style.setProperty('--appH', window.innerHeight + 'px');
    var l = window.innerWidth >= 900 ? 'desk' : 'phone';
    if (html.getAttribute('data-l') !== l) html.setAttribute('data-l', l);
  }
  window.addEventListener('resize', function () { clearTimeout(applyLayout.t); applyLayout.t = setTimeout(applyLayout, 120); });

  // ---------------------------------------------------------------- navigation
  var TABS = [['today', 'Today', I.today], ['problems', 'Problems', I.list], ['patterns', 'Patterns', I.chart], ['settings', 'Settings', I.gear]];
  function navHtml(cls) {
    var top = state.view === 'problem' ? (state.from || 'problems') : state.view;
    return TABS.map(function (t) {
      var badge = t[0] === 'today' ? Core.queue(data, today()).length : 0;
      return '<button type="button" class="' + cls + (top === t[0] ? ' on' : '') + '" data-go="' + t[0] + '">' + t[2] + '<span>' + t[1] + (badge && cls ? ' (' + badge + ')' : '') + '</span></button>';
    }).join('');
  }
  function go(v, id, from) {
    state.view = v; state.id = id || ''; state.from = from || '';
    render();
    scroller.scrollTop = 0;
  }
  function title() {
    if (state.view === 'problem') { var p = find(state.id); return p ? p.title : 'Problem'; }
    for (var i = 0; i < TABS.length; i++) if (TABS[i][0] === state.view) return TABS[i][1];
    return 'Today';
  }
  function render() {
    if (state.view === 'problem' && !find(state.id)) state.view = state.from || 'problems';
    document.getElementById('tabs').innerHTML = navHtml('');
    document.getElementById('sideNav').innerHTML = navHtml('sItem');
    var detail = state.view === 'problem';
    document.getElementById('backBtn').classList.toggle('hide', !detail);
    document.getElementById('barLeftPad').classList.toggle('hide', detail);
    document.getElementById('backLabel').textContent = state.from === 'today' ? 'Today' : state.from === 'patterns' ? 'Patterns' : 'Problems';
    document.getElementById('addBtn').classList.toggle('hide', detail || state.view === 'settings');
    document.getElementById('editBtn').classList.toggle('hide', !detail);
    document.getElementById('barTitle').textContent = title();
    if (state.view === 'problem') return renderProblem();
    if (state.view === 'problems') return renderProblems();
    if (state.view === 'patterns') return renderPatterns();
    if (state.view === 'settings') return renderSettings();
    return renderToday();
  }
  scroller.addEventListener('scroll', function () { bar.classList.toggle('scrolled', scroller.scrollTop > 30); });

  // ---------------------------------------------------------------- shared bits
  function diffTag(p) { return p.diff ? '<span class="tag ' + p.diff + '">' + Core.DIFFS[p.diff] + '</span>' : ''; }
  function statusTag(p) {
    var t = today(), st = Core.statusOf(p, data.prefs, t), L = Core.levelOf(p, data.prefs);
    if (st === 'locked') return '<span class="tag locked">Locked in</span>';
    if (st === 'late') return '<span class="tag late">' + plural(-Core.daysBetween(t, p.due), 'day') + ' late</span>';
    if (st === 'today') return '<span class="tag today">' + (L < 0 ? 'Retry today' : 'Due today') + '</span>';
    return '<span class="tag' + (L < 0 ? ' retry' : '') + '">' + esc(Core.relDay(p.due, t)) + '</span>';
  }
  function stepsBar(p) {
    var n = data.prefs.gaps.length, L = Core.levelOf(p, data.prefs), h = '<div class="steps' + (L < 0 ? ' retry' : '') + '" aria-hidden="true">';
    for (var i = 0; i < n; i++) h += '<span class="' + (i < L ? 'done' : (i === L || (L < 0 && i === 0)) ? 'now' : '') + '"></span>';
    return h + '</div>';
  }
  function probCell(p, from) {
    var sub = [p.platform].concat(p.tags.slice(0, 3)).filter(Boolean).join(' · ');
    return '<button type="button" class="cell tap" data-open="' + esc(p.id) + '" data-from="' + from + '"><div class="grow"><div class="t trunc">' + esc(p.title) + '</div>' +
      '<div class="t2 trunc">' + esc(sub || 'No pattern yet') + '</div></div><div class="right">' + statusTag(p) + '</div>' + I.chev + '</button>';
  }
  function dueCell(p) {
    var sub = p.tags.slice(0, 3).join(' · ') || p.platform || Core.stepText(p, data.prefs);
    return '<button type="button" class="cell tap" data-rev="' + esc(p.id) + '"><div class="grow"><div class="t trunc">' + esc(p.title) + '</div>' +
      '<div class="t2 trunc">' + esc(sub) + '</div></div><div class="right">' + statusTag(p) + '<div class="tiny" style="margin-top:3px">' + esc(Core.stepText(p, data.prefs)) + '</div></div>' + I.chev + '</button>';
  }
  // "today", "tomorrow", "in 3 days" or "on Sat 26 Dec"
  function when(iso) {
    var n = Core.daysBetween(today(), iso);
    if (n === 0) return 'today';
    if (n === 1) return 'tomorrow';
    if (n > 1 && n < 7) return 'in ' + n + ' days';
    return 'on ' + date(iso);
  }
  function pct(x) { return x === null || x === undefined ? '–' : Math.round(x * 100) + '%'; }

  // ---------------------------------------------------------------- Today
  function renderToday() {
    var t = today(), q = Core.queue(data, t), s = Core.streak(data, t), tot = Core.totals(data, t);
    var h = '<h1 class="large">Today</h1><p class="sub">' + esc(date(t)) + '</p>';
    if (!data.problems.length) {
      h += '<div class="hero"><div style="font-size:20px;font-weight:700">Log the next problem you solve</div>' +
        '<p class="help" style="margin:8px 0 0">It comes back in <b>' + esc(data.prefs.gaps.join(', ')) + ' days</b>. Each time, you try it cold, without looking. That\'s how the pattern sticks before interviews.</p>' +
        '<div class="btns" style="margin-bottom:0"><button type="button" class="btn primary" data-act="log">Log a problem</button><button type="button" class="btn" data-act="sample">Try with examples</button></div></div>';
      view.innerHTML = h;
      return;
    }
    if (q.length) {
      h += '<div class="hero"><div class="big">' + q.length + '</div><div class="cap">' + (q.length === 1 ? 'problem to revisit' : 'problems to revisit') +
        '. Try each one cold, before you look at your notes.</div></div>';
    } else {
      var nx = Core.nextDue(data, t), cnt = nx ? data.problems.filter(function (p) { return p.due === nx; }).length : 0;
      h += '<div class="hero"><div style="font-size:22px;font-weight:700">All clear for today</div><div class="cap">' +
        (nx ? 'Next: ' + plural(cnt, 'problem') + ' ' + esc(when(nx)) + (Core.daysBetween(t, nx) > 1 && Core.daysBetween(t, nx) < 7 ? ', ' + esc(date(nx)) : '') + '.' : 'Every problem is locked in. Log a new one to keep going.') +
        '</div></div>';
    }
    h += '<div class="tiles">' +
      '<div class="tile"><div class="lb">Streak</div><div class="v">' + (s.n ? '<span class="flame">' + I.flame + s.n + '</span>' : '0') + '</div><div class="d">' + (s.n ? (s.todayDone ? 'Kept today' : 'Revisit one to keep it') : 'Log or revisit to start') + '</div></div>' +
      '<div class="tile"><div class="lb">Solved cold</div><div class="v">' + pct(tot.coldRate) + '</div><div class="d">' + plural(tot.reviews, 'revisit') + ' so far</div></div>' +
      '<div class="tile"><div class="lb">Locked in</div><div class="v">' + tot.locked + '</div><div class="d">of ' + plural(tot.problems, 'problem') + '</div></div>' +
      '</div>';
    if (q.length) h += '<h2 class="sec">To revisit</h2><div class="group">' + q.map(dueCell).join('') + '</div><p class="foot">Tap one, solve it on paper or in your editor, then say how it went.</p>';
    // next 7 days
    var up = Core.upcoming(data, t, 7), max = 1;
    up.forEach(function (u) { if (u.n > max) max = u.n; });
    h += '<h2 class="sec">Next 7 days</h2><div class="group"><div class="bars">' + up.map(function (u) {
      return '<div><b>' + (u.n || '') + '</b><i class="' + (u.n ? '' : 'zero') + '" style="height:' + Math.max(4, Math.round(u.n / max * 52)) + 'px"></i></div>';
    }).join('') + '</div><div class="barLbl">' + up.map(function (u) { return '<span>' + esc(date(u.d).slice(0, 3)) + '</span>'; }).join('') + '</div></div>';
    h += '<div class="btns"><button type="button" class="btn primary" data-act="log">Log a problem</button></div>';
    if (data.problems.length >= 10 && (!data.prefs.lastBackup || Date.now() - data.prefs.lastBackup > 14 * 864e5)) {
      h += '<p class="foot">Your problems live only on this phone. <a href="#" data-act="backup">Back up now</a> and save the file to Files or iCloud Drive.</p>';
    }
    view.innerHTML = h;
  }

  // ---------------------------------------------------------------- Problems
  function filtered() {
    var t = today(), seg = state.seg, n = data.prefs.gaps.length;
    var list = data.problems.filter(function (p) {
      var L = Core.levelOf(p, data.prefs);
      if (seg === 'learning' && (L < 0 || L >= n)) return false;
      if (seg === 'retry' && L >= 0) return false;
      if (seg === 'locked' && L < n) return false;
      if (state.tag && p.tags.map(function (x) { return x.toLowerCase(); }).indexOf(state.tag.toLowerCase()) < 0) return false;
      return true;
    });
    list = Core.search(list, state.q);
    return list.sort(function (a, b) {
      var ad = a.due || '9999', bd = b.due || '9999';
      if (ad !== bd) return ad < bd ? -1 : 1;
      return b.created - a.created;
    });
  }
  function listHtml() {
    var list = filtered();
    if (!data.problems.length) return '<p class="empty">Nothing logged yet.</p>';
    return list.length ? list.map(function (p) { return probCell(p, 'problems'); }).join('') : '<p class="empty">Nothing matches.</p>';
  }
  function renderProblems() {
    var h = '<h1 class="large">Problems</h1><p class="sub">' + plural(data.problems.length, 'problem') + ' logged, sorted by next revisit.</p>';
    h += '<div class="search">' + I.search + '<input type="search" id="q" placeholder="Search titles, patterns, notes" value="' + esc(state.q) + '" autocomplete="off" autocapitalize="off"></div>';
    h += '<div class="seg" role="tablist">' + [['all', 'All'], ['learning', 'Learning'], ['retry', 'Retry'], ['locked', 'Locked in']].map(function (s) {
      return '<button type="button" data-seg="' + s[0] + '" class="' + (state.seg === s[0] ? 'on' : '') + '">' + s[1] + '</button>';
    }).join('') + '</div>';
    h += '<select id="tagFilter" aria-label="Pattern" style="margin-bottom:12px">' + opt('', 'All patterns', state.tag) + Core.allTags(data).map(function (t) { return opt(t, t, state.tag); }).join('') + '</select>';
    h += '<div class="group" id="list">' + listHtml() + '</div>';
    view.innerHTML = h;
  }

  // ---------------------------------------------------------------- one problem
  function renderProblem() {
    var p = find(state.id), t = today(), L = Core.levelOf(p, data.prefs);
    var h = '<h1 class="large">' + esc(p.title) + '</h1>';
    h += '<div class="chips view" style="margin:8px 4px 4px">' + diffTag(p) + (p.platform ? '<span class="tag">' + esc(p.platform) + '</span>' : '') + p.tags.map(function (x) { return '<span class="tag">' + esc(x) + '</span>'; }).join('') + '</div>';
    h += '<div class="group pad">' + stepsBar(p) + '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>' + esc(Core.stepText(p, data.prefs)) + '</b>' + statusTag(p) + '</div>' +
      '<div class="t2" style="margin-top:4px">' + (p.due ? 'Next revisit: ' + esc(date(p.due)) : 'No more revisits. You can still revisit it any time.') + '</div></div>';
    h += '<div class="btns"><button type="button" class="btn primary" data-rev="' + esc(p.id) + '">Revisit now</button>' +
      (p.link ? '<a class="btn" href="' + esc(p.link) + '" target="_blank" rel="noopener noreferrer">' + I.link + 'Open problem</a>' : '') + '</div>';
    h += '<h3>Key insight</h3>' + (p.notes ? '<div class="insight">' + esc(p.notes) + '</div>' : '<div class="group"><p class="empty">No notes yet. Tap Edit to add the trick in a line or two.</p></div>');
    h += '<h3>Details</h3><div class="group">' +
      '<div class="cell"><span class="grow">Solved first</span><span class="val">' + esc(date(p.solvedOn)) + '</span></div>' +
      (p.mins ? '<div class="cell"><span class="grow">Time taken</span><span class="val">' + p.mins + ' min</span></div>' : '') +
      (p.link ? '<div class="cell"><span class="grow">Link</span><span class="val trunc" style="max-width:60%">' + esc(Core.hostOf(p.link)) + '</span></div>' : '') +
      '</div>';
    h += '<h3>Revisits</h3><div class="group">' + (p.history.length ? p.history.slice().reverse().map(function (x) {
      return '<div class="cell"><span class="dot ' + x.r + '"></span><span class="grow">' + Core.RESULTS[x.r] + '</span><span class="val">' + (x.m ? x.m + ' min · ' : '') + esc(date(x.d)) + '</span></div>';
    }).join('') : '<p class="empty">None yet. The first one is ' + esc(p.due ? date(p.due) : 'whenever you like') + '.</p>') + '</div>';
    h += '<div class="group">' +
      (p.history.length ? '<button type="button" class="cell tap" data-act="undo" style="color:var(--blue)">Undo last revisit</button>' : '') +
      (L !== 0 || p.history.length ? '<button type="button" class="cell tap" data-act="restart" style="color:var(--blue)">Start the cycle again from today</button>' : '') +
      '<button type="button" class="cell tap danger" data-act="del">Delete problem</button></div>';
    view.innerHTML = h;
  }

  // ---------------------------------------------------------------- Patterns
  function renderPatterns() {
    var t = today(), stats = Core.patternStats(data, t), tot = Core.totals(data, t);
    var h = '<h1 class="large">Patterns</h1><p class="sub">How your revisits go, pattern by pattern. Weakest first.</p>';
    if (!data.problems.length) { view.innerHTML = h + '<div class="group"><p class="empty">Log a few problems with their patterns and this fills in.</p></div>'; return; }
    h += '<div class="tiles">' +
      '<div class="tile"><div class="lb">This week</div><div class="v">' + tot.week + '</div><div class="d">' + (tot.week === 1 ? 'revisit' : 'revisits') + '</div></div>' +
      '<div class="tile"><div class="lb">Solved cold</div><div class="v">' + pct(tot.coldRate) + '</div><div class="d">' + tot.cold + ' of ' + tot.reviews + '</div></div>' +
      '<div class="tile"><div class="lb">Retry list</div><div class="v">' + tot.retry + '</div><div class="d">missed last time</div></div></div>';
    var weak = stats.filter(function (r) { return r.weak; });
    if (weak.length) h += '<h2 class="sec">Needs work</h2><div class="group">' + weak.map(patCell).join('') + '</div><p class="foot">Under 60% solved cold, or missed twice. Pick one of these when you have spare time.</p>';
    h += '<h2 class="sec">All patterns</h2><div class="group">' + stats.map(patCell).join('') + '</div>';
    if (!tot.reviews) h += '<p class="foot">The solved-cold numbers start after your first revisits.</p>';
    var un = Core.untouched(data);
    if (un.length) h += '<h2 class="sec">Not tried yet</h2><div class="chips view">' + un.map(function (x) { return '<span class="chip">' + esc(x) + '</span>'; }).join('') + '</div>';
    view.innerHTML = h;
  }
  function patCell(r) {
    var bits = [plural(r.problems, 'problem'), plural(r.reviews, 'revisit')];
    if (r.due) bits.push(r.due + ' due');
    if (r.avgMins) bits.push('about ' + r.avgMins + ' min');
    return '<button type="button" class="cell tap" data-pat="' + esc(r.tag === 'No pattern' ? '' : r.tag) + '"><div class="grow"><div class="t trunc">' + esc(r.tag) + '</div><div class="t2 trunc">' + esc(bits.join(' · ')) + '</div>' +
      (r.coldRate !== null ? '<div class="meter' + (r.weak ? ' weak' : '') + '"><i style="width:' + Math.round(r.coldRate * 100) + '%"></i></div>' : '') +
      '</div><span class="val num">' + pct(r.coldRate) + '</span>' + I.chev + '</button>';
  }

  // ---------------------------------------------------------------- Settings
  function renderSettings() {
    var p = data.prefs, hasSample = data.problems.some(function (x) { return x.sample; });
    var h = '<h1 class="large">Settings</h1><p class="sub">Everything stays on this device.</p>';
    h += '<h3>Appearance</h3><div class="group pad"><div class="seg" style="margin:0">' + [['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']].map(function (t) {
      return '<button type="button" data-themepick="' + t[0] + '" class="' + (p.theme === t[0] ? 'on' : '') + '">' + t[1] + '</button>';
    }).join('') + '</div></div>';
    h += '<h3>Revisits</h3><div class="group">' +
      '<button type="button" class="cell tap" data-act="schedule"><span class="grow">Schedule</span><span class="val">' + esc(p.gaps.join(', ')) + ' days</span>' + I.chev + '</button>' +
      '<button type="button" class="cell tap" data-act="schedule"><span class="grow">After the last revisit</span><span class="val">' + (p.keepGap ? 'Every ' + p.keepGap + ' days' : 'Stop') + '</span>' + I.chev + '</button>' +
      '<button type="button" class="cell tap" data-act="tags"><span class="grow">Pattern list</span><span class="val">' + p.tags.length + '</span>' + I.chev + '</button>' +
      '<button type="button" class="cell tap" data-act="help"><span class="grow">How revisits work</span>' + I.chev + '</button></div>';
    h += '<h3>Reminders</h3><div class="group"><button type="button" class="cell tap" data-act="cal">' + I.cal + '<span class="grow">Add revisit days to Calendar</span>' + I.chev + '</button></div>' +
      '<p class="foot">Web apps on iPhone can\'t send notifications, so the app shows what\'s due when you open it. The calendar file adds an alert for each revisit day.</p>';
    h += '<h3>Your data</h3><div class="group">' +
      '<button type="button" class="cell tap" data-act="backup"><span class="grow">Back up everything</span><span class="val">' + (p.lastBackup ? esc(Core.relDay(Core.today(p.lastBackup), today())) : 'Never') + '</span></button>' +
      '<button type="button" class="cell tap" data-act="csv"><span class="grow">Export as spreadsheet (CSV)</span></button>' +
      '<button type="button" class="cell tap" data-act="import"><span class="grow">Import a backup or CSV</span></button>' +
      (hasSample ? '<button type="button" class="cell tap" data-act="unsample"><span class="grow">Remove the examples</span></button>' : '') +
      (!data.problems.length ? '<button type="button" class="cell tap" data-act="sample"><span class="grow">Load examples to try it</span></button>' : '') +
      '<button type="button" class="cell tap danger" data-act="erase">Erase everything</button></div>' +
      '<p class="foot">A backup is one file with every problem and revisit. Save it to Files or iCloud Drive. Importing adds to what\'s here and never deletes anything.</p>';
    h += '<p class="tiny" style="text-align:center;margin:18px 0 4px">DSA Revisit ' + esc(Core.VERSION) + '. Works offline. No account, no tracking.</p>';
    view.innerHTML = h;
  }

  // ---------------------------------------------------------------- sheets
  var sheetWrap = document.getElementById('sheetWrap'), sheetBody = document.getElementById('sheetBody');
  function openSheet(titleText, bodyHtml, saveLabel, kind) {
    document.getElementById('sheetTitle').textContent = titleText;
    var sv = document.getElementById('sheetSave');
    sv.textContent = saveLabel || 'Save';
    sv.classList.toggle('hide', saveLabel === false);
    sheetBody.innerHTML = bodyHtml;
    sheetBody.scrollTop = 0;
    sheetWrap.className = 'open';
    if (kind) state.editKind = kind;
  }
  function closeSheet() { sheetWrap.className = ''; state.edit = null; state.editKind = ''; state.addingTag = false; sheetBody.innerHTML = ''; }
  function field(label, id, value, type, extra) {
    return '<label class="l" for="' + id + '">' + label + '</label><input type="' + (type || 'text') + '" id="' + id + '" value="' + esc(value) + '"' + (extra || '') + '>';
  }
  function v(id) { var e = document.getElementById(id); return e ? e.value : ''; }

  // ---- log / edit a problem
  function tagOrder() {
    var count = {};
    data.problems.forEach(function (p) { p.tags.forEach(function (t) { var k = t.toLowerCase(); count[k] = (count[k] || 0) + 1; }); });
    var all = Core.allTags(data);
    return all.map(function (t, i) { return { t: t, i: i, c: count[t.toLowerCase()] || 0 }; }).sort(function (a, b) { return b.c - a.c || a.i - b.i; }).map(function (x) { return x.t; });
  }
  function chipsHtml() {
    var e = state.edit, on = {};
    e.tags.forEach(function (t) { on[t.toLowerCase()] = 1; });
    var list = tagOrder();
    e.tags.forEach(function (t) { if (list.map(function (x) { return x.toLowerCase(); }).indexOf(t.toLowerCase()) < 0) list.unshift(t); });
    var h = list.map(function (t) { return '<button type="button" class="chip' + (on[t.toLowerCase()] ? ' on' : '') + '" data-chip="' + esc(t) + '">' + esc(t) + '</button>'; }).join('');
    h += state.addingTag ? '' : '<button type="button" class="chip add" data-act="newTag">+ New pattern</button>';
    if (state.addingTag) h += '<div class="addTag" style="width:100%"><input type="text" id="newTagIn" placeholder="Pattern name" maxlength="40" autocapitalize="sentences"><button type="button" class="btn sm" data-act="newTagOk">Add</button></div>';
    return h;
  }
  function firstNote() {
    var e = state.edit;
    if (!e.isNew) return '';
    var solved = Core.validIso(e.solvedOn) ? e.solvedOn : today(), g = data.prefs.gaps;
    return 'First revisit: ' + date(Core.addDays(solved, g[0])) + (g.length > 1 ? ', then ' + g.slice(1).join(' and ') + ' days after each one you solve cold.' : '.');
  }
  function logForm(p) {
    var e = p ? copy(p) : { title: '', link: '', platform: '', diff: '', tags: [], notes: '', mins: '', solvedOn: today() };
    e.isNew = !p; state.edit = e; state.editKind = 'log'; state.addingTag = false;
    var h = field('Problem', 'f_title', e.title, 'text', ' placeholder="e.g. Container With Most Water, or paste the link" autocomplete="off" maxlength="200"') +
      field('Link', 'f_link', e.link, 'url', ' placeholder="Optional" autocomplete="off" autocapitalize="off" inputmode="url"') +
      '<label class="l">Patterns</label><div class="chips" id="chipBox">' + chipsHtml() + '</div>' +
      '<label class="l">Difficulty</label><div class="seg" id="diffSeg" style="margin:0">' + ['easy', 'medium', 'hard'].map(function (d) {
        return '<button type="button" data-diff="' + d + '" class="' + (e.diff === d ? 'on' : '') + '">' + Core.DIFFS[d] + '</button>';
      }).join('') + '</div>' +
      '<label class="l" for="f_notes">Key insight</label><textarea id="f_notes" placeholder="The trick in a line or two. e.g. Sort first, then move two pointers inward." maxlength="4000">' + esc(e.notes) + '</textarea>' +
      '<div class="two"><div>' + field('Time taken (min)', 'f_mins', e.mins || '', 'number', ' inputmode="numeric" min="0" max="999" placeholder="Optional"') + '</div>' +
      '<div>' + field('Solved on', 'f_solved', e.solvedOn, 'date', ' max="' + today() + '"') + '</div></div>' +
      '<label class="l" for="f_platform">Platform</label><select id="f_platform">' + opt('', 'Not set', e.platform) + Core.PLATFORMS.map(function (x) { return opt(x, x, e.platform); }).join('') +
      (e.platform && Core.PLATFORMS.indexOf(e.platform) < 0 ? opt(e.platform, e.platform, e.platform) : '') + '</select>' +
      '<p class="foot" id="firstNote" style="margin:14px 2px 0">' + esc(firstNote()) + '</p>';
    openSheet(p ? 'Edit problem' : 'Log a problem', h, p ? 'Save' : 'Log it');
  }
  function readLog() {
    var e = state.edit;
    if (!e) return;
    e.title = v('f_title'); e.link = v('f_link'); e.notes = v('f_notes'); e.mins = v('f_mins'); e.solvedOn = v('f_solved'); e.platform = v('f_platform');
  }
  function onLinkTyped(fromTitle) {
    var e = state.edit;
    if (fromTitle) {
      // a link pasted into the name box moves to the link box
      var t = e.title.trim();
      if (!/^(https?:\/\/|www\.)\S+$/i.test(t) && !/^[\w\-]+\.(com|org|net|in|io|dev|jp)\/\S*$/i.test(t)) return;
      e.link = t; e.title = '';
      document.getElementById('f_link').value = t;
    }
    var link = Core.cleanLink(e.link);
    if (!link) return;
    if (!e.title.trim()) { e.title = Core.titleFromLink(link); document.getElementById('f_title').value = e.title; }
    if (!e.platform) { e.platform = Core.detectPlatform(link); var sel = document.getElementById('f_platform'); if (sel) sel.value = e.platform; }
  }
  function saveLog() {
    readLog();
    var e = state.edit;
    e.title = e.title.trim();
    if (!e.title) { var l = Core.cleanLink(e.link); if (l) e.title = Core.titleFromLink(l); }
    if (!e.title) { toast('Give the problem a name.'); document.getElementById('f_title').focus(); return; }
    if (e.link.trim() && !Core.cleanLink(e.link)) { toast('That link doesn\'t look right. It should start with https://'); return; }
    if (e.solvedOn && (!Core.validIso(e.solvedOn) || e.solvedOn > today())) { toast('Pick a date that isn\'t in the future.'); return; }
    var dup = Core.findDuplicate(data, e.title, e.link, e.id);
    if (dup && e.isNew && !window.confirm('"' + dup.title + '" is already in your list, logged ' + date(dup.solvedOn) + '. Log it again as a separate problem?')) return;
    var tags = Core.canonTags(e.tags, Core.allTags(data));
    if (e.isNew) {
      var p = Core.newProblem({ title: e.title, link: e.link, platform: e.platform, diff: e.diff, tags: tags, notes: e.notes, mins: e.mins, solvedOn: e.solvedOn || today() }, data.prefs);
      data.problems.push(p);
      save(); closeSheet();
      toast('Logged. First revisit ' + when(p.due) + '.');
      render();
    } else {
      var o = find(e.id);
      if (!o) { closeSheet(); return; }
      var solvedChanged = e.solvedOn && e.solvedOn !== o.solvedOn;
      o.title = e.title.slice(0, 200); o.link = Core.cleanLink(e.link); o.platform = e.platform; o.diff = Core.DIFFS[e.diff] ? e.diff : '';
      o.tags = Core.cleanTags(tags); o.notes = String(e.notes).trim().slice(0, 4000); o.mins = Math.max(0, Math.min(999, Math.round(Core.num(e.mins)))) || 0;
      if (solvedChanged) {
        o.solvedOn = e.solvedOn;
        if (!o.history.length && Core.levelOf(o, data.prefs) === 0) o.due = Core.addDays(o.solvedOn, data.prefs.gaps[0]);
      }
      o.updated = Date.now();
      save(); closeSheet(); render(); toast('Saved.');
    }
  }

  // ---- revisit
  function reviewForm(p) {
    state.edit = { id: p.id }; state.editKind = 'review'; state.reveal = false;
    reviewRender();
  }
  function reviewRender() {
    var p = find(state.edit.id), t = today();
    var h = '<div style="font-size:22px;font-weight:700;line-height:1.2;margin:4px 2px 6px">' + esc(p.title) + '</div>' +
      '<div class="chips view" style="margin:0 0 8px">' + diffTag(p) + p.tags.map(function (x) { return '<span class="tag">' + esc(x) + '</span>'; }).join('') + '</div>' +
      stepsBar(p) + '<p class="tiny" style="margin:0 2px 12px">' + esc(Core.stepText(p, data.prefs)) + (p.history.length ? '. Last time: ' + esc(Core.RESULTS[p.history[p.history.length - 1].r].toLowerCase()) : '') + '</p>';
    if (p.link) h += '<a class="btn wide" href="' + esc(p.link) + '" target="_blank" rel="noopener noreferrer">' + I.link + 'Open problem</a>';
    h += '<p class="help" style="margin:14px 2px">Solve it from scratch, without your old code. Then pick how it went.</p>';
    if (p.notes) {
      h += (state.reveal || !data.prefs.hideNotes) ? '<div class="insight">' + esc(p.notes) + '</div>' : '<button type="button" class="reveal" data-act="reveal">Show my key insight</button>';
    }
    h += '<div class="res">' + ['cold', 'hint', 'fail'].map(function (r) {
      var s = Core.nextState(p, r, t, data.prefs);
      var next = s.due ? 'Next: ' + when(s.due) + (Core.daysBetween(t, s.due) > 1 && Core.daysBetween(t, s.due) < 7 ? ', ' + date(s.due) : '') : 'Locked in. No more revisits.';
      return '<button type="button" class="' + r + '" data-res="' + r + '">' + RES_ICON[r] + '<span>' + Core.RESULTS[r] + '<small>' + esc(next) + '</small></span></button>';
    }).join('') + '</div>';
    h += '<div style="max-width:200px">' + field('Minutes this time (optional)', 'r_mins', '', 'number', ' inputmode="numeric" min="0" max="999"') + '</div>';
    if (p.due && p.due > t) h += '<p class="foot" style="margin:12px 2px">This one isn\'t due until ' + esc(date(p.due)) + '. Revisiting early is fine; the next date counts from today.</p>';
    openSheet('Revisit', h, false, 'review');
  }
  function markReview(result) {
    var p = find(state.edit.id), t = today(), mins = v('r_mins');
    var s = Core.review(p, result, t, data.prefs, mins);
    save();
    closeSheet();
    render();
    var msg = s.due ? 'Next revisit ' + when(s.due) + '.' : 'Locked in. Nice work.';
    if (result === 'fail') msg = 'No problem. It comes back tomorrow.';
    var left = Core.queue(data, t).length;
    if (left && state.view === 'today') msg += ' ' + left + ' left today.';
    toast(msg, 'Undo', function () { var q = find(p.id); if (q && q.history.length) { Core.undo(q); save(); render(); toast('Undone.'); } });
  }

  // ---- schedule
  function scheduleForm() {
    var p = data.prefs;
    state.edit = { keepGap: p.keepGap, hideNotes: p.hideNotes }; state.editKind = 'schedule';
    var h = field('Days between revisits', 's_gaps', p.gaps.join(', '), 'text', ' inputmode="numeric" placeholder="3, 7, 30"') +
      '<p class="foot" style="margin:6px 2px 0">Each number is the wait before the next revisit, counted from the day you last solved it cold. Up to 8 steps, each longer than the last. Popular choices: <b>3, 7, 30</b> or <b>1, 3, 7, 14, 30</b>.</p>' +
      '<label class="l">After the last revisit</label><div class="seg" id="keepSeg" style="margin:0">' + [[0, 'Stop'], [60, 'Every 60 days'], [90, 'Every 90 days']].map(function (k) {
        return '<button type="button" data-keep="' + k[0] + '" class="' + (+p.keepGap === k[0] ? 'on' : '') + '">' + k[1] + '</button>';
      }).join('') + '</div>' +
      '<label class="swRow"><span>Hide my key insight until I ask</span><input type="checkbox" class="sw" id="s_hide"' + (p.hideNotes ? ' checked' : '') + '></label>' +
      '<p class="foot" style="margin:14px 2px 0">Changes apply from each problem\'s next revisit. Dates already set stay as they are.</p>';
    openSheet('Schedule', h, 'Save', 'schedule');
  }
  function saveSchedule() {
    var gaps = Core.parseGaps(v('s_gaps'));
    if (!gaps) { toast('Use whole days, each longer than the one before, like 3, 7, 30.'); return; }
    data.prefs.gaps = gaps;
    data.prefs.keepGap = +state.edit.keepGap || 0;
    data.prefs.hideNotes = !!document.getElementById('s_hide').checked;
    Core.fitToGaps(data);
    save(); closeSheet(); render(); toast('Schedule saved.');
  }

  // ---- pattern list
  function tagsForm() {
    state.editKind = 'tags';
    var used = {};
    data.problems.forEach(function (p) { p.tags.forEach(function (t) { used[t.toLowerCase()] = (used[t.toLowerCase()] || 0) + 1; }); });
    var h = '<p class="help" style="margin:2px 2px 10px">These show up as quick picks when you log a problem. Removing one here doesn\'t touch problems that already use it.</p>' +
      '<div class="addTag" style="margin-bottom:12px"><input type="text" id="t_new" placeholder="Add a pattern" maxlength="40"><button type="button" class="btn sm" data-act="tagAdd">Add</button></div>' +
      '<div class="group">' + data.prefs.tags.map(function (t, i) {
        var n = used[t.toLowerCase()] || 0;
        return '<div class="cell"><span class="grow">' + esc(t) + '</span>' + (n ? '<span class="val">' + n + '</span>' : '') + '<button type="button" class="xbtn" data-tagdel="' + i + '" aria-label="Remove ' + esc(t) + '">Remove</button></div>';
      }).join('') + '</div><button type="button" class="btn wide" data-act="tagReset">Put back the starter list</button>';
    openSheet('Pattern list', h, false, 'tags');
  }

  // ---- help
  function helpSheet() {
    var g = data.prefs.gaps;
    var h = '<div class="help"><p><b>Log it the day you solve it.</b> Name, pattern and the key trick. Ten seconds.</p>' +
      '<p><b>It comes back in ' + esc(g.join(', ')) + ' days.</b> Each gap starts from the day you last solved it cold.</p>' +
      '<p><b>Try it cold.</b> No old code, no notes. Then pick how it went:</p>' +
      '<p><span class="dot cold" style="display:inline-block"></span> <b>Solved cold</b>: moves to the next, longer gap. After the last one it\'s locked in.<br>' +
      '<span class="dot hint" style="display:inline-block"></span> <b>Needed a hint</b>: same gap again.<br>' +
      '<span class="dot fail" style="display:inline-block"></span> <b>Couldn\'t solve</b>: back tomorrow, then the cycle starts over.</p>' +
      '<p><b>Patterns</b> shows which kinds of problems you solve cold and which keep slipping, so you know what to practise next.</p>' +
      '<p>Made a wrong tap? Undo it from the message at the bottom, or from the problem\'s page.</p></div>';
    openSheet('How revisits work', h, false, 'help');
  }

  // ---- calendar
  function calSheet() {
    var t = today(), days = Core.icsDays(data, t, 60);
    if (!days.length) { toast('No revisits in the next 60 days.'); return; }
    state.cal = { ics: Core.ics(data, t, 60), name: 'dsa-revisits.ics' };
    var h = '<div class="group pad"><b>' + plural(days.length, 'revisit day') + ' in the next 60 days</b><div class="t2" style="margin-top:4px">One all-day event per day, named like "DSA revisits: 3 problems", with an alert at ' +
      '<select id="c_hour" style="width:auto;min-height:32px;padding:4px 28px 4px 10px;display:inline-block">' + [6, 7, 8, 9, 10, 12, 18, 20, 21].map(function (x) { return opt(x, (x % 12 || 12) + (x < 12 ? ' AM' : ' PM'), data.prefs.calHour); }).join('') + '</select>.</div></div>';
    if (isIOS) {
      h += '<button type="button" class="btn primary wide" data-act="calOpen">' + I.cal + 'Open in Calendar</button>';
      if (canShareFile(new Blob([''], { type: 'text/calendar' }), 'x.ics')) h += '<div style="height:8px"></div><button type="button" class="btn wide" data-act="calShare">Share calendar file</button>';
      h += '<p class="foot" style="margin:12px 2px">Calendar opens with an <b>Add All</b> button. If it doesn\'t, tap Share calendar file, pick <b>Save to Files</b>, then open the file in Files.</p>';
    } else {
      h += '<button type="button" class="btn primary wide" data-act="calDownload">' + I.cal + 'Download calendar file</button>' +
        '<p class="foot" style="margin:12px 2px">Open the downloaded file to add it to Google Calendar, Outlook or your computer\'s calendar.</p>';
    }
    h += '<p class="foot" style="margin:4px 2px">Dates move when you revisit, so add a fresh file every week or two. Most calendars update the same days instead of doubling them.</p>';
    openSheet('Add to Calendar', h, false, 'cal');
  }
  function calRefresh() { state.cal = { ics: Core.ics(data, today(), 60), name: 'dsa-revisits.ics' }; }
  function calOpen() {
    if (!state.cal) return;
    var url = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(state.cal.ics), w = null;
    try { w = window.open(url, '_blank'); } catch (e) { w = null; }
    if (!w) { try { window.location.href = url; } catch (e2) { toast('Could not open Calendar. Use Share calendar file instead.'); } }
  }

  // ---------------------------------------------------------------- files
  function canShareFile(blob, name) {
    try {
      var f = new File([blob], name, { type: blob.type });
      return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [f] }));
    } catch (e) { return false; }
  }
  function download(blob, name) {
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.parentNode.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }
  function shareOrDownload(text, name, type, done) {
    var blob = new Blob([text], { type: type });
    if (canShareFile(blob, name)) {
      navigator.share({ files: [new File([blob], name, { type: type })], title: name }).then(function () { if (done) done(); }, function (err) {
        if (err && err.name !== 'AbortError') { download(blob, name); if (done) done(); }
      });
    } else { download(blob, name); if (done) done(); }
  }
  function backup() {
    var body = JSON.stringify({ app: 'dsa-revisit', v: 1, exported: new Date().toISOString(), problems: data.problems, prefs: data.prefs }, null, 1);
    shareOrDownload(body, 'dsa-revisit-backup-' + today() + '.json', 'application/json', function () {
      data.prefs.lastBackup = Date.now(); save(); if (state.view === 'settings') render(); toast('Backup made. Keep the file somewhere safe.');
    });
  }
  function exportCsv() { shareOrDownload(Core.toCSV(data), 'dsa-revisit-' + today() + '.csv', 'text/csv'); }
  function importFile(f) {
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) { toast('That file is too big to be a backup.'); return; }
    var r = new FileReader();
    r.onload = function () {
      var text = String(r.result || '');
      try {
        if (/^\s*\{/.test(text)) {
          var inc = Core.cleanData(text), m = Core.merge(data, inc);
          save(); render();
          toast('Added ' + plural(m.added, 'problem') + (m.updated ? ', updated ' + m.updated : '') + (m.skipped ? '. ' + m.skipped + ' already here.' : '.'));
        } else {
          var res = Core.fromCSV(text, data);
          res.problems.forEach(function (p) { data.problems.push(p); });
          save(); render();
          toast('Added ' + plural(res.problems.length, 'problem') + (res.dupes ? '. Skipped ' + res.dupes + ' already here' : '') + (res.skipped ? '. ' + res.skipped + ' rows had no title' : '') + '.');
        }
      } catch (e) { toast(e && e.message && e.message.length < 140 ? e.message : 'Could not read that file.'); }
    };
    r.onerror = function () { toast('Could not read that file.'); };
    r.readAsText(f);
  }

  // ---------------------------------------------------------------- examples
  function loadSamples() {
    var t = today();
    var S = [
      ['Two Sum', 'https://leetcode.com/problems/two-sum/', 'easy', ['Hashing', 'Arrays'], 'Store each number\'s index in a map. For each x, check if target - x is already there.', 12, -40, [[-37, 'cold'], [-30, 'cold'], [0, 'cold']]],
      ['Container With Most Water', 'https://leetcode.com/problems/container-with-most-water/', 'medium', ['Two pointers'], 'Start at both ends. Always move the shorter wall inward, since the taller one can\'t help.', 25, -11, [[-8, 'hint'], [-5, 'cold']]],
      ['Longest Substring Without Repeating Characters', 'https://leetcode.com/problems/longest-substring-without-repeating-characters/', 'medium', ['Sliding window', 'Hashing'], 'Window [l, r]. Keep last index of each char. On a repeat, jump l past it.', 30, -10, [[-7, 'fail'], [-6, 'hint'], [-5, 'cold']]],
      ['Coin Change', 'https://leetcode.com/problems/coin-change/', 'medium', ['DP'], 'dp[a] = min coins for amount a. dp[a] = 1 + min(dp[a - c]). Start with infinity, dp[0] = 0.', 35, -3, []],
      ['Number of Islands', 'https://leetcode.com/problems/number-of-islands/', 'medium', ['DFS', 'Graphs', 'Matrix'], 'Scan the grid. On each 1, count it and flood fill it to 0 so it isn\'t counted again.', 18, -9, [[-6, 'cold']]],
      ['Merge Intervals', 'https://leetcode.com/problems/merge-intervals/', 'medium', ['Intervals', 'Sorting'], 'Sort by start. If the next start is within the last end, stretch the end. Else start a new one.', 20, -4, [[-1, 'fail']]],
      ['Valid Parentheses', 'https://leetcode.com/problems/valid-parentheses/', 'easy', ['Stack'], 'Push openers. On a closer, the top must be its pair. Stack empty at the end.', 8, -2, []],
      ['Kth Largest Element in an Array', 'https://leetcode.com/problems/kth-largest-element-in-an-array/', 'medium', ['Heap', 'Sorting'], 'Min-heap of size k. Push each number, pop when size > k. Top is the answer.', 22, -1, []],
      ['Daily Temperatures', 'https://leetcode.com/problems/daily-temperatures/', 'medium', ['Monotonic stack'], 'Stack of indexes with falling temps. A warmer day pops them and fills their answer.', 28, -14, [[-11, 'hint'], [-8, 'hint']]]
    ];
    var now = Date.now();
    S.forEach(function (s, i) {
      var p = Core.newProblem({ title: s[0], link: s[1], platform: 'LeetCode', diff: s[2], tags: s[3], notes: s[4], mins: s[5], solvedOn: Core.addDays(t, s[6]) }, data.prefs, now - (S.length - i) * 1000);
      s[7].forEach(function (r) { Core.review(p, r[1], Core.addDays(t, r[0]), data.prefs, 0, now); });
      p.sample = true;
      data.problems.push(p);
    });
    save(); render(); toast('Examples added. Remove them any time in Settings.');
  }

  // ---------------------------------------------------------------- events
  document.addEventListener('click', function (ev) {
    var el;
    if ((el = closest(ev.target, '[data-go]'))) { state.q = ''; if (el.getAttribute('data-go') !== 'problems') state.tag = ''; go(el.getAttribute('data-go')); return; }
    if ((el = closest(ev.target, '[data-open]'))) { go('problem', el.getAttribute('data-open'), el.getAttribute('data-from') || 'problems'); return; }
    if ((el = closest(ev.target, '[data-rev]'))) { var rp = find(el.getAttribute('data-rev')); if (rp) reviewForm(rp); return; }
    if ((el = closest(ev.target, '[data-res]'))) { markReview(el.getAttribute('data-res')); return; }
    if ((el = closest(ev.target, '[data-seg]'))) { state.seg = el.getAttribute('data-seg'); render(); return; }
    if ((el = closest(ev.target, '[data-pat]'))) { state.tag = el.getAttribute('data-pat'); state.seg = 'all'; state.q = ''; go('problems'); return; }
    if ((el = closest(ev.target, '[data-themepick]'))) { data.prefs.theme = el.getAttribute('data-themepick'); save(); applyTheme(); render(); return; }
    if ((el = closest(ev.target, '[data-chip]'))) {
      readLog();
      var tg = el.getAttribute('data-chip'), tags = state.edit.tags, idx = -1;
      tags.forEach(function (x, i) { if (x.toLowerCase() === tg.toLowerCase()) idx = i; });
      if (idx >= 0) tags.splice(idx, 1); else if (tags.length < 12) tags.push(tg); else toast('12 patterns is the most for one problem.');
      document.getElementById('chipBox').innerHTML = chipsHtml();
      return;
    }
    if ((el = closest(ev.target, '[data-diff]'))) {
      var dv = el.getAttribute('data-diff');
      state.edit.diff = state.edit.diff === dv ? '' : dv;
      Array.prototype.forEach.call(document.querySelectorAll('#diffSeg button'), function (b) { b.classList.toggle('on', b.getAttribute('data-diff') === state.edit.diff); });
      return;
    }
    if ((el = closest(ev.target, '[data-keep]'))) {
      state.edit.keepGap = +el.getAttribute('data-keep');
      Array.prototype.forEach.call(document.querySelectorAll('#keepSeg button'), function (b) { b.classList.toggle('on', +b.getAttribute('data-keep') === state.edit.keepGap); });
      return;
    }
    if ((el = closest(ev.target, '[data-tagdel]'))) { data.prefs.tags.splice(+el.getAttribute('data-tagdel'), 1); save(); tagsForm(); return; }
    if (!(el = closest(ev.target, '[data-act]'))) return;
    var act = el.getAttribute('data-act'), p = find(state.id);
    if (el.tagName === 'A') ev.preventDefault();
    switch (act) {
      case 'toastAct': { var fn = undoFn; undoFn = null; document.getElementById('toast').style.display = 'none'; if (fn) fn(); break; }
      case 'log': logForm(null); break;
      case 'sample': loadSamples(); break;
      case 'reveal': state.reveal = true; reviewRender(); break;
      case 'newTag': readLog(); state.addingTag = true; document.getElementById('chipBox').innerHTML = chipsHtml(); var ni = document.getElementById('newTagIn'); if (ni) ni.focus(); break;
      case 'newTagOk': {
        var nt = Core.cleanTag(v('newTagIn'));
        state.addingTag = false;
        if (nt) {
          var known = Core.canonTags([nt], Core.allTags(data))[0];
          if (data.prefs.tags.map(function (x) { return x.toLowerCase(); }).indexOf(known.toLowerCase()) < 0) data.prefs.tags.push(known);
          if (state.edit.tags.map(function (x) { return x.toLowerCase(); }).indexOf(known.toLowerCase()) < 0 && state.edit.tags.length < 12) state.edit.tags.push(known);
          save();
        }
        document.getElementById('chipBox').innerHTML = chipsHtml();
        break;
      }
      case 'undo':
        if (p && p.history.length) { var last = p.history[p.history.length - 1]; Core.undo(p); save(); render(); toast('Undid "' + Core.RESULTS[last.r] + '" from ' + date(last.d) + '.'); }
        break;
      case 'restart':
        if (p && window.confirm('Start "' + p.title + '" from the first gap again? It comes back ' + Core.gapLabel(data.prefs.gaps[0]) + '. Past revisits stay in its history.')) {
          Core.restart(p, today(), data.prefs); save(); render(); toast('Starts again. Next revisit ' + date(p.due) + '.');
        }
        break;
      case 'del':
        if (p && window.confirm('Delete "' + p.title + '" and its revisit history? This can\'t be undone.')) {
          data.problems = data.problems.filter(function (x) { return x.id !== p.id; }); save(); go(state.from || 'problems'); toast('Deleted.');
        }
        break;
      case 'schedule': scheduleForm(); break;
      case 'tags': tagsForm(); break;
      case 'tagAdd': {
        var a = Core.cleanTag(v('t_new'));
        if (a && data.prefs.tags.map(function (x) { return x.toLowerCase(); }).indexOf(a.toLowerCase()) < 0) { data.prefs.tags.unshift(a); save(); }
        tagsForm();
        break;
      }
      case 'tagReset':
        Core.STARTER_TAGS.forEach(function (s) { if (data.prefs.tags.map(function (x) { return x.toLowerCase(); }).indexOf(s.toLowerCase()) < 0) data.prefs.tags.push(s); });
        save(); tagsForm(); toast('Starter patterns are back.');
        break;
      case 'help': helpSheet(); break;
      case 'cal': calSheet(); break;
      case 'calOpen': calOpen(); break;
      case 'calShare': if (state.cal) shareOrDownload(state.cal.ics, state.cal.name, 'text/calendar'); break;
      case 'calDownload': if (state.cal) download(new Blob([state.cal.ics], { type: 'text/calendar' }), state.cal.name); break;
      case 'backup': backup(); break;
      case 'csv': exportCsv(); break;
      case 'import': document.getElementById('importFile').click(); break;
      case 'unsample': {
        var before = data.problems.length;
        data.problems = data.problems.filter(function (x) { return !x.sample; });
        save(); render(); toast('Removed ' + plural(before - data.problems.length, 'example') + '.');
        break;
      }
      case 'erase':
        if (window.confirm('Erase all ' + plural(data.problems.length, 'problem') + ' and settings from this device? Make a backup first if you might want them back.')) {
          data = Core.emptyData(); save(); applyTheme(); go('today'); toast('Everything is erased.');
        }
        break;
    }
  });
  document.getElementById('backBtn').addEventListener('click', function () { go(state.from || 'problems'); });
  document.getElementById('addBtn').addEventListener('click', function () { logForm(null); });
  document.getElementById('editBtn').addEventListener('click', function () { var p = find(state.id); if (p) logForm(p); });
  document.getElementById('sheetClose').addEventListener('click', closeSheet);
  document.getElementById('shade').addEventListener('click', closeSheet);
  document.getElementById('sheetSave').addEventListener('click', function () {
    if (state.editKind === 'log') saveLog();
    else if (state.editKind === 'schedule') saveSchedule();
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && sheetWrap.className === 'open') closeSheet();
    if (ev.key === 'Enter' && ev.target && ev.target.id === 'newTagIn') { ev.preventDefault(); var b = document.querySelector('[data-act="newTagOk"]'); if (b) b.click(); }
    if (ev.key === 'Enter' && ev.target && ev.target.id === 't_new') { ev.preventDefault(); var b2 = document.querySelector('[data-act="tagAdd"]'); if (b2) b2.click(); }
  });
  document.getElementById('importFile').addEventListener('change', function () { var f = this.files && this.files[0]; this.value = ''; importFile(f); });
  view.addEventListener('input', function (ev) {
    if (ev.target.id === 'q') { state.q = ev.target.value; var box = document.getElementById('list'); if (box) box.innerHTML = listHtml(); }
  });
  view.addEventListener('change', function (ev) {
    if (ev.target.id === 'tagFilter') { state.tag = ev.target.value; var box = document.getElementById('list'); if (box) box.innerHTML = listHtml(); }
  });
  sheetBody.addEventListener('input', function (ev) {
    if (state.editKind !== 'log') return;
    readLog();
    if (ev.target.id === 'f_link') onLinkTyped(false);
    if (ev.target.id === 'f_title') onLinkTyped(true);
  });
  sheetBody.addEventListener('change', function (ev) {
    if (state.editKind === 'log') {
      readLog();
      if (ev.target.id === 'f_solved') { var n = document.getElementById('firstNote'); if (n) n.textContent = firstNote(); }
    }
    if (state.editKind === 'cal' && ev.target.id === 'c_hour') { data.prefs.calHour = +ev.target.value; save(); calRefresh(); }
  });
  // a new day while the app sat open in the background
  var lastDay = today();
  function dayCheck() { if (today() !== lastDay) { lastDay = today(); if (sheetWrap.className !== 'open') render(); } }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) dayCheck(); });
  window.addEventListener('focus', dayCheck);
  window.addEventListener('pageshow', dayCheck);

  // ---------------------------------------------------------------- start
  applyTheme(); applyLayout(); render(); askPersist();
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* offline mode not available */ }); });
  }
  window.DSARevisit = { state: state, get data() { return data; } }; // for tests
}());
