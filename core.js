/*
 * DSA Revisit core: dates, the revisit schedule, streaks, pattern stats, CSV, backups and calendar files.
 * No screen code here, so it can be tested on its own. Nothing is sent anywhere.
 */
(function (root) {
  'use strict';
  var C = {};
  C.VERSION = '1.0.0';
  C.DEFAULT_GAPS = [3, 7, 30];
  C.RETRY_GAP = 1; // after "Couldn't solve", it comes back the next day
  C.MAX_STEPS = 8;

  C.STARTER_TAGS = [
    'Arrays', 'Hashing', 'Two pointers', 'Sliding window', 'Prefix sum', 'Binary search', 'Sorting',
    'Stack', 'Monotonic stack', 'Queue / deque', 'Linked list', 'Fast & slow pointers', 'Recursion',
    'Backtracking', 'Trees', 'BST', 'Heap', 'Intervals', 'Greedy', 'BFS', 'DFS', 'Graphs',
    'Topological sort', 'Union find', 'Shortest path', 'DP', 'DP on grids', 'Knapsack', 'Tries',
    'Bit manipulation', 'Math', 'Strings', 'Matrix', 'Design'
  ];
  C.PLATFORMS = ['LeetCode', 'GeeksforGeeks', 'Codeforces', 'CodeChef', 'HackerRank', 'HackerEarth', 'InterviewBit', 'AtCoder', 'Coding Ninjas', 'Book or course', 'Other'];
  C.DIFFS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
  C.RESULTS = { cold: 'Solved cold', hint: 'Needed a hint', fail: "Couldn't solve" };

  // ------------------------------------------------------------------ small helpers
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function str(v) { return v === null || v === undefined ? '' : String(v); }
  function trim(v, max) { var s = str(v).replace(/\u0000/g, '').trim(); return max ? s.slice(0, max) : s; }
  C.num = function (v) { var n = parseFloat(String(v === undefined || v === null ? '' : v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; };
  C.uid = function () { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); };
  C.plural = function (n, w, many) { return n + ' ' + (n === 1 ? w : (many || w + 's')); };

  // ------------------------------------------------------------------ dates (local calendar days as YYYY-MM-DD)
  C.isoOf = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  C.today = function (now) { return C.isoOf(now === undefined ? new Date() : new Date(now)); };
  C.validIso = function (s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(str(s))) return false;
    var p = s.split('-').map(Number), d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2] && p[0] > 1999 && p[0] < 2200;
  };
  C.addDays = function (iso, n) {
    var p = iso.split('-').map(Number), d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  };
  // whole days from a to b (b later = positive)
  C.daysBetween = function (a, b) {
    var pa = a.split('-').map(Number), pb = b.split('-').map(Number);
    return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000);
  };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  C.dowOf = function (iso) { var p = iso.split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay(); };
  C.fmtDate = function (iso, today) {
    if (!C.validIso(iso)) return '';
    var p = iso.split('-').map(Number);
    var s = DOW[C.dowOf(iso)] + ' ' + p[2] + ' ' + MON[p[1] - 1];
    if (!today || today.slice(0, 4) !== iso.slice(0, 4)) s += ' ' + p[0];
    return s;
  };
  C.relDay = function (iso, today) {
    if (!iso) return '';
    var n = C.daysBetween(today, iso);
    if (n === 0) return 'Today';
    if (n === 1) return 'Tomorrow';
    if (n === -1) return 'Yesterday';
    if (n > 1 && n < 7) return 'In ' + n + ' days';
    if (n < 0 && n > -7) return -n + ' days ago';
    return C.fmtDate(iso, today);
  };
  C.gapLabel = function (n) {
    if (n === 1) return 'tomorrow';
    if (n % 7 === 0 && n <= 28 && n > 7) return 'in ' + n / 7 + ' weeks';
    if (n === 7) return 'in a week';
    if (n === 30) return 'in a month';
    return 'in ' + n + ' days';
  };

  // ------------------------------------------------------------------ settings
  // "3, 7, 30" -> [3, 7, 30]. Each gap 1 to 365 days, each longer than the one before, 1 to 8 steps.
  C.parseGaps = function (text) {
    var parts = str(text).split(/[^0-9]+/).filter(function (s) { return s !== ''; }).map(Number);
    if (!parts.length || parts.length > C.MAX_STEPS) return null;
    for (var i = 0; i < parts.length; i++) {
      if (!(parts[i] >= 1 && parts[i] <= 365)) return null;
      if (i && parts[i] <= parts[i - 1]) return null;
    }
    return parts;
  };
  C.defaultPrefs = function () { return { gaps: C.DEFAULT_GAPS.slice(), keepGap: 0, theme: 'auto', tags: C.STARTER_TAGS.slice(), hideNotes: true, calHour: 9 }; };

  // ------------------------------------------------------------------ the schedule
  // level -1: retry after a miss. 0..n-1: waiting for revisit number level+1. n: locked in.
  C.levelOf = function (p, prefs) { var n = prefs.gaps.length, L = typeof p.level === 'number' ? p.level : 0; return L < -1 ? -1 : L > n ? n : L; };
  C.isLocked = function (p, prefs) { return C.levelOf(p, prefs) >= prefs.gaps.length; };
  C.nextState = function (p, result, day, prefs) {
    var g = prefs.gaps, n = g.length, L = C.levelOf(p, prefs), keep = +prefs.keepGap || 0, L2, due;
    if (result === 'cold') {
      L2 = L < 0 ? 0 : L + 1;
      if (L2 >= n) { L2 = n; due = keep ? C.addDays(day, keep) : ''; }
      else due = C.addDays(day, g[L2]);
    } else if (result === 'hint') {
      if (L < 0) { L2 = -1; due = C.addDays(day, C.RETRY_GAP); }
      else if (L >= n) { L2 = n - 1; due = C.addDays(day, g[n - 1]); }
      else { L2 = L; due = C.addDays(day, g[L]); }
    } else if (result === 'fail') {
      L2 = -1; due = C.addDays(day, C.RETRY_GAP);
    } else throw new Error('Unknown result: ' + result);
    return { level: L2, due: due };
  };
  C.newProblem = function (f, prefs, nowMs) {
    var solved = C.validIso(f.solvedOn) ? f.solvedOn : C.today(nowMs);
    var t = nowMs || Date.now();
    var p = {
      id: f.id || C.uid(), title: trim(f.title, 200), link: C.cleanLink(f.link), platform: trim(f.platform, 40),
      diff: C.DIFFS[f.diff] ? f.diff : '', tags: C.cleanTags(f.tags), notes: trim(f.notes, 4000),
      mins: Math.max(0, Math.min(999, Math.round(C.num(f.mins)))) || 0,
      solvedOn: solved, level: 0, due: C.addDays(solved, prefs.gaps[0]), history: [], created: t, updated: t
    };
    return p;
  };
  // Records one revisit. Keeps the old level and date so it can be undone.
  C.review = function (p, result, day, prefs, mins, nowMs) {
    var s = C.nextState(p, result, day, prefs);
    var h = { d: day, r: result, pl: C.levelOf(p, prefs), pd: p.due || '' };
    var m = Math.round(C.num(mins)); if (m > 0) h.m = Math.min(999, m);
    p.history.push(h);
    p.level = s.level; p.due = s.due; p.updated = nowMs || Date.now();
    return s;
  };
  C.undo = function (p, nowMs) {
    var h = p.history.pop();
    if (!h) return false;
    p.level = h.pl; p.due = h.pd; p.updated = nowMs || Date.now();
    return h;
  };
  // Start the cycle again from today, as if just solved
  C.restart = function (p, day, prefs, nowMs) { p.level = 0; p.due = C.addDays(day, prefs.gaps[0]); p.updated = nowMs || Date.now(); };
  // After the gaps change, keep each problem's next date but make the level fit
  C.fitToGaps = function (data) {
    var n = data.prefs.gaps.length, keep = +data.prefs.keepGap || 0, t = C.today();
    data.problems.forEach(function (p) {
      if (p.level > n) p.level = n;
      if (p.level >= n && !p.due && keep) p.due = C.addDays(t, keep);
      if (p.level < n && !p.due) p.due = t;
    });
  };
  C.statusOf = function (p, prefs, today) {
    if (!p.due) return 'locked';
    var n = C.daysBetween(today, p.due);
    if (n < 0) return 'late';
    if (n === 0) return 'today';
    return 'later';
  };
  C.stepText = function (p, prefs) {
    var L = C.levelOf(p, prefs), n = prefs.gaps.length;
    if (L < 0) return 'Retry';
    if (L >= n) return p.due ? 'Locked in, keep checking' : 'Locked in';
    return 'Revisit ' + (L + 1) + ' of ' + n;
  };

  // ------------------------------------------------------------------ lists
  C.queue = function (data, today) {
    return data.problems.filter(function (p) { return p.due && p.due <= today; }).sort(function (a, b) {
      return a.due < b.due ? -1 : a.due > b.due ? 1 : a.created - b.created;
    });
  };
  C.upcoming = function (data, today, days) {
    var out = [];
    for (var i = 1; i <= days; i++) out.push({ d: C.addDays(today, i), n: 0 });
    data.problems.forEach(function (p) {
      if (!p.due) return;
      var k = C.daysBetween(today, p.due);
      if (k >= 1 && k <= days) out[k - 1].n++;
    });
    return out;
  };
  C.nextDue = function (data, today) {
    var best = '';
    data.problems.forEach(function (p) { if (p.due && p.due > today && (!best || p.due < best)) best = p.due; });
    return best;
  };
  C.search = function (list, q) {
    q = str(q).trim().toLowerCase();
    if (!q) return list;
    var words = q.split(/\s+/);
    return list.filter(function (p) {
      var hay = [p.title, p.platform, p.notes, C.DIFFS[p.diff] || '', p.link].concat(p.tags).join(' ').toLowerCase();
      return words.every(function (w) { return hay.indexOf(w) >= 0; });
    });
  };
  C.findDuplicate = function (data, title, link, exceptId) {
    var t = trim(title).toLowerCase(), l = C.linkKey(link), hit = null;
    data.problems.forEach(function (p) {
      if (hit || p.id === exceptId) return;
      if ((l && C.linkKey(p.link) === l) || (t && p.title.toLowerCase() === t)) hit = p;
    });
    return hit;
  };

  // ------------------------------------------------------------------ streaks and stats
  C.activityDays = function (data) {
    var set = {};
    data.problems.forEach(function (p) {
      if (p.solvedOn) set[p.solvedOn] = (set[p.solvedOn] || 0) + 1;
      p.history.forEach(function (h) { set[h.d] = (set[h.d] || 0) + 1; });
    });
    return set;
  };
  // Days in a row with at least one problem logged or revisited. Today still counts as "kept" until it ends.
  C.streak = function (data, today) {
    var set = C.activityDays(data), todayDone = !!set[today], d = todayDone ? today : C.addDays(today, -1), n = 0;
    while (set[d]) { n++; d = C.addDays(d, -1); }
    var best = 0, keys = Object.keys(set).sort(), run = 0, prev = '';
    keys.forEach(function (k) { run = prev && C.daysBetween(prev, k) === 1 ? run + 1 : 1; if (run > best) best = run; prev = k; });
    return { n: n, todayDone: todayDone, best: best };
  };
  C.totals = function (data, today) {
    var t = { problems: data.problems.length, locked: 0, retry: 0, due: 0, late: 0, reviews: 0, cold: 0, hint: 0, fail: 0, week: 0 };
    var weekAgo = C.addDays(today, -6);
    data.problems.forEach(function (p) {
      var L = C.levelOf(p, data.prefs);
      if (L >= data.prefs.gaps.length) t.locked++;
      if (L < 0) t.retry++;
      if (p.due && p.due <= today) { t.due++; if (p.due < today) t.late++; }
      p.history.forEach(function (h) { t.reviews++; t[h.r]++; if (h.d >= weekAgo && h.d <= today) t.week++; });
    });
    t.coldRate = t.reviews ? t.cold / t.reviews : null;
    return t;
  };
  // One row per pattern tag. Weak = cold rate under 60% across 2 or more revisits, or 2+ misses.
  C.patternStats = function (data, today) {
    var map = {};
    function row(tag) { return map[tag] || (map[tag] = { tag: tag, problems: 0, reviews: 0, cold: 0, hint: 0, fail: 0, due: 0, locked: 0, mins: 0, minsN: 0 }); }
    data.problems.forEach(function (p) {
      var tags = p.tags.length ? p.tags : ['No pattern'];
      tags.forEach(function (tag) {
        var r = row(tag);
        r.problems++;
        if (p.due && p.due <= today) r.due++;
        if (C.isLocked(p, data.prefs)) r.locked++;
        if (p.mins) { r.mins += p.mins; r.minsN++; }
        p.history.forEach(function (h) { r.reviews++; r[h.r]++; });
      });
    });
    return Object.keys(map).map(function (k) {
      var r = map[k];
      r.coldRate = r.reviews ? r.cold / r.reviews : null;
      r.avgMins = r.minsN ? Math.round(r.mins / r.minsN) : 0;
      r.weak = (r.reviews >= 2 && r.coldRate < 0.6) || r.fail >= 2;
      // lower is weaker: no data sits in the middle
      r.score = r.coldRate === null ? 0.65 : r.coldRate - Math.min(r.fail, 5) * 0.03;
      return r;
    }).sort(function (a, b) { return a.score - b.score || b.problems - a.problems || a.tag.localeCompare(b.tag); });
  };
  C.untouched = function (data) {
    var used = {};
    data.problems.forEach(function (p) { p.tags.forEach(function (t) { used[t.toLowerCase()] = 1; }); });
    return data.prefs.tags.filter(function (t) { return !used[t.toLowerCase()]; });
  };

  // ------------------------------------------------------------------ links
  C.cleanLink = function (v) {
    var s = trim(v, 600);
    if (!s) return '';
    if (!/^[a-z][a-z0-9+.\-]*:/i.test(s) && /^[\w\-]+(\.[\w\-]+)+(\/|$)/.test(s)) s = 'https://' + s;
    return /^https?:\/\/[^\s]+$/i.test(s) ? s : '';
  };
  C.linkKey = function (v) {
    var s = C.cleanLink(v).toLowerCase();
    return s.replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/(description|editorial|solutions|submissions)\/?$/, '').replace(/\/+$/, '');
  };
  C.hostOf = function (v) { var m = /^https?:\/\/([^\/?#]+)/i.exec(C.cleanLink(v)); return m ? m[1].toLowerCase().replace(/^www\./, '') : ''; };
  C.detectPlatform = function (link) {
    var h = C.hostOf(link);
    if (!h) return '';
    var list = [['leetcode', 'LeetCode'], ['geeksforgeeks', 'GeeksforGeeks'], ['codeforces', 'Codeforces'], ['codechef', 'CodeChef'],
      ['hackerrank', 'HackerRank'], ['hackerearth', 'HackerEarth'], ['interviewbit', 'InterviewBit'], ['atcoder', 'AtCoder'], ['naukri.com', 'Coding Ninjas'], ['codingninjas', 'Coding Ninjas']];
    for (var i = 0; i < list.length; i++) if (h.indexOf(list[i][0]) >= 0) return list[i][1];
    return 'Other';
  };
  function titleCase(slug) {
    return slug.split(/[-_]+/).filter(Boolean).map(function (w) {
      if (/^(ii|iii|iv|bst|dp|lru|lfu|gcd|lca|k)$/i.test(w)) return w.toUpperCase();
      if (/^(of|in|a|an|the|and|or|to|with|from|by|on|at|for)$/i.test(w)) return w.toLowerCase();
      return w.charAt(0).toUpperCase() + w.slice(1);
    }).join(' ').replace(/^./, function (c) { return c.toUpperCase(); });
  }
  // A readable name from the link's own path, e.g. leetcode.com/problems/two-sum/ -> "Two Sum"
  C.titleFromLink = function (link) {
    var s = C.cleanLink(link);
    if (!s) return '';
    var path = s.replace(/^https?:\/\/[^\/]+/i, '').replace(/[?#].*$/, ''), m;
    if ((m = /\/(?:contest|problemset\/problem)\/(\d+)\/(?:problem\/)?([A-Z]\d?)/i.exec(path))) return 'CF ' + m[1] + m[2].toUpperCase();
    if ((m = /\/(?:problems|challenges|problem)\/([^\/]+)/i.exec(path))) {
      var slug = decodeSafe(m[1]).replace(/-?\d{6,}$/, '');
      if (/^[A-Z0-9_]+$/.test(slug) && slug.length <= 12) return slug; // CodeChef codes
      return titleCase(slug);
    }
    var parts = path.split('/').filter(Boolean);
    if (parts.length) { var last = decodeSafe(parts[parts.length - 1]).replace(/\.[a-z]+$/i, '').replace(/-?\d{6,}$/, ''); if (/[a-z]/i.test(last) && last.length > 2) return titleCase(last); }
    return '';
  };
  function decodeSafe(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }

  // ------------------------------------------------------------------ tags
  C.cleanTag = function (t) { return trim(t, 40).replace(/\s+/g, ' '); };
  C.cleanTags = function (list) {
    if (typeof list === 'string') list = list.split(/[;|,]/);
    var out = [], seen = {};
    (list || []).forEach(function (t) {
      var c = C.cleanTag(t), k = c.toLowerCase();
      if (c && !seen[k] && out.length < 12) { seen[k] = 1; out.push(c); }
    });
    return out;
  };
  // Matches a typed tag to the saved spelling, if there is one
  C.canonTags = function (tags, known) {
    var map = {};
    known.forEach(function (k) { map[k.toLowerCase()] = k; });
    return C.cleanTags(tags).map(function (t) { return map[t.toLowerCase()] || t; });
  };
  C.allTags = function (data) {
    var out = data.prefs.tags.slice(), seen = {};
    out.forEach(function (t) { seen[t.toLowerCase()] = 1; });
    data.problems.forEach(function (p) { p.tags.forEach(function (t) { if (!seen[t.toLowerCase()]) { seen[t.toLowerCase()] = 1; out.push(t); } }); });
    return out;
  };

  // ------------------------------------------------------------------ data in and out
  C.emptyData = function () { return { app: 'dsa-revisit', v: 1, problems: [], prefs: C.defaultPrefs() }; };
  C.cleanPrefs = function (p) {
    var d = C.defaultPrefs(); p = p && typeof p === 'object' ? p : {};
    var gaps = Array.isArray(p.gaps) ? C.parseGaps(p.gaps.join(',')) : null;
    if (gaps) d.gaps = gaps;
    var k = Math.round(C.num(p.keepGap)); d.keepGap = k >= 1 && k <= 365 ? k : 0;
    if (p.theme === 'light' || p.theme === 'dark') d.theme = p.theme;
    if (Array.isArray(p.tags)) d.tags = cleanTagList(p.tags);
    if (p.hideNotes === false) d.hideNotes = false;
    var h = Math.round(C.num(p.calHour)); if (p.calHour !== undefined && h >= 0 && h <= 23) d.calHour = h;
    if (+p.lastBackup > 0) d.lastBackup = +p.lastBackup;
    return d;
  };
  function cleanTagList(list) {
    var out = [], seen = {};
    list.forEach(function (t) { var c = C.cleanTag(t), k = c.toLowerCase(); if (c && !seen[k] && out.length < 200) { seen[k] = 1; out.push(c); } });
    return out;
  }
  C.cleanProblem = function (o, prefs) {
    if (!o || typeof o !== 'object') return null;
    var title = trim(o.title, 200);
    if (!title) return null;
    var solved = C.validIso(o.solvedOn) ? o.solvedOn : C.today();
    var n = prefs.gaps.length, L = Math.round(C.num(o.level));
    if (L < -1) L = -1; if (L > n) L = n;
    var hist = Array.isArray(o.history) ? o.history.filter(function (h) { return h && C.validIso(h.d) && C.RESULTS[h.r]; }).slice(-500).map(function (h) {
      var x = { d: h.d, r: h.r, pl: Math.max(-1, Math.min(n, Math.round(C.num(h.pl)))), pd: C.validIso(h.pd) ? h.pd : '' };
      var m = Math.round(C.num(h.m)); if (m > 0) x.m = Math.min(999, m);
      return x;
    }) : [];
    var keep = +prefs.keepGap || 0, due;
    if (C.validIso(o.due)) due = o.due;
    else if (L >= n) due = keep ? C.addDays(C.today(), keep) : '';
    else due = L === 0 ? C.addDays(solved, prefs.gaps[0]) : C.today();
    var created = +o.created > 0 ? +o.created : Date.now();
    return {
      id: trim(o.id, 60) || C.uid(), title: title, link: C.cleanLink(o.link), platform: trim(o.platform, 40),
      diff: C.DIFFS[o.diff] ? o.diff : '', tags: C.cleanTags(o.tags), notes: trim(o.notes, 4000),
      mins: Math.max(0, Math.min(999, Math.round(C.num(o.mins)))) || 0,
      solvedOn: solved, level: L, due: due, history: hist, created: created, updated: +o.updated > 0 ? +o.updated : created,
      sample: o.sample === true ? true : undefined
    };
  };
  C.cleanData = function (raw) {
    var o = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!o || typeof o !== 'object' || !Array.isArray(o.problems)) throw new Error('This is not a DSA Revisit backup.');
    var d = C.emptyData();
    d.prefs = C.cleanPrefs(o.prefs);
    var ids = {};
    o.problems.forEach(function (p) {
      var c = C.cleanProblem(p, d.prefs);
      if (!c) return;
      if (ids[c.id]) c.id = C.uid();
      ids[c.id] = 1; d.problems.push(c);
    });
    return d;
  };
  // Adds problems from a backup. A problem that is in both keeps whichever copy changed last.
  C.merge = function (data, incoming) {
    var byId = {}, added = 0, updated = 0;
    data.problems.forEach(function (p, i) { byId[p.id] = i; });
    incoming.problems.forEach(function (p) {
      if (byId[p.id] !== undefined) {
        var i = byId[p.id];
        if (p.updated > data.problems[i].updated) { data.problems[i] = p; updated++; }
      } else if (!C.findDuplicate(data, p.title, p.link)) { data.problems.push(p); byId[p.id] = data.problems.length - 1; added++; }
    });
    var known = {};
    data.prefs.tags.forEach(function (t) { known[t.toLowerCase()] = 1; });
    incoming.prefs.tags.forEach(function (t) { if (!known[t.toLowerCase()]) { known[t.toLowerCase()] = 1; data.prefs.tags.push(t); } });
    return { added: added, updated: updated, skipped: incoming.problems.length - added - updated };
  };

  // ------------------------------------------------------------------ CSV
  C.parseCSV = function (text) {
    text = str(text).replace(/^\ufeff/, '');
    var first = text.split(/\r?\n/)[0] || '';
    var counts = { ',': (first.match(/,/g) || []).length, ';': (first.match(/;/g) || []).length, '\t': (first.match(/\t/g) || []).length };
    var delim = counts['\t'] > counts[','] && counts['\t'] >= counts[';'] ? '\t' : counts[';'] > counts[','] ? ';' : ',';
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (q) {
        if (ch === '"') { if (text.charAt(i + 1) === '"') { cell += '"'; i++; } else q = false; }
        else cell += ch;
      } else if (ch === '"' && cell === '') q = true;
      else if (ch === delim) { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text.charAt(i + 1) === '\n') i++;
        row.push(cell); cell = '';
        if (row.length > 1 || row[0] !== '') rows.push(row);
        row = [];
      } else cell += ch;
    }
    row.push(cell);
    if (row.length > 1 || row[0] !== '') rows.push(row);
    return rows;
  };
  function csvCell(v) {
    var s = str(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stops spreadsheet formulas running
    return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  C.CSV_HEAD = ['title', 'link', 'platform', 'difficulty', 'patterns', 'key_insight', 'minutes', 'solved_on', 'step', 'next_revisit', 'revisits', 'solved_cold', 'needed_hint', 'could_not_solve', 'last_result'];
  C.toCSV = function (data) {
    var lines = [C.CSV_HEAD.join(',')];
    data.problems.slice().sort(function (a, b) { return a.solvedOn < b.solvedOn ? -1 : a.solvedOn > b.solvedOn ? 1 : a.created - b.created; }).forEach(function (p) {
      var c = { cold: 0, hint: 0, fail: 0 };
      p.history.forEach(function (h) { c[h.r]++; });
      var last = p.history[p.history.length - 1];
      lines.push([p.title, p.link, p.platform, C.DIFFS[p.diff] || '', p.tags.join('; '), p.notes, p.mins || '', p.solvedOn,
        C.levelOf(p, data.prefs), p.due, p.history.length, c.cold, c.hint, c.fail, last ? C.RESULTS[last.r] : ''].map(csvCell).join(','));
    });
    return lines.join('\r\n') + '\r\n';
  };
  var ALIASES = {
    title: ['title', 'name', 'problem', 'question', 'problem name'],
    link: ['link', 'url', 'problem link', 'problem url'],
    platform: ['platform', 'site', 'source', 'website'],
    diff: ['difficulty', 'diff'],
    tags: ['patterns', 'pattern', 'tags', 'tag', 'topic', 'topics'],
    notes: ['key_insight', 'key insight', 'insight', 'notes', 'note', 'approach'],
    mins: ['minutes', 'mins', 'time', 'time taken', 'time_taken'],
    solvedOn: ['solved_on', 'solved on', 'date', 'solved', 'date solved'],
    level: ['step', 'level'],
    due: ['next_revisit', 'next revisit', 'next_due', 'due', 'next']
  };
  // dd/mm/yyyy (India and most of the world), yyyy-mm-dd or yyyy/mm/dd
  C.parseDate = function (s) {
    s = trim(s); var m;
    if (C.validIso(s)) return s;
    if ((m = /^(\d{4})[\/.](\d{1,2})[\/.](\d{1,2})$/.exec(s))) { var a = m[1] + '-' + pad(+m[2]) + '-' + pad(+m[3]); return C.validIso(a) ? a : ''; }
    if ((m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(s))) { var b = m[3] + '-' + pad(+m[2]) + '-' + pad(+m[1]); return C.validIso(b) ? b : ''; }
    return '';
  };
  C.fromCSV = function (text, data, nowMs) {
    var rows = C.parseCSV(text), res = { problems: [], skipped: 0, dupes: 0 };
    if (!rows.length) return res;
    var head = rows[0].map(function (h) { return trim(h).toLowerCase(); }), col = {};
    Object.keys(ALIASES).forEach(function (k) {
      for (var i = 0; i < head.length; i++) if (ALIASES[k].indexOf(head[i]) >= 0 && col[k] === undefined) col[k] = i;
    });
    if (col.title === undefined) throw new Error('The first row needs a "title" column. See the blank template.');
    var today = C.today(nowMs), seen = { problems: data.problems.slice(), prefs: data.prefs };
    rows.slice(1).forEach(function (r) {
      function g(k) { return col[k] === undefined ? '' : trim(r[col[k]]).replace(/^'(?=[=+\-@])/, ''); }
      var title = g('title');
      if (!title) { res.skipped++; return; }
      if (C.findDuplicate(seen, title, g('link'))) { res.dupes++; return; }
      var diff = g('diff').toLowerCase();
      var solved = C.parseDate(g('solvedOn')) || today;
      var link = g('link');
      var p = C.newProblem({
        title: title, link: link, platform: g('platform') || C.detectPlatform(link), diff: C.DIFFS[diff] ? diff : '',
        tags: C.canonTags(g('tags'), C.allTags(data)), notes: g('notes'), mins: g('mins'), solvedOn: solved
      }, data.prefs, nowMs);
      var n = data.prefs.gaps.length, lv = g('level');
      if (lv !== '' && /^-?\d+$/.test(lv)) p.level = Math.max(-1, Math.min(n, +lv));
      var due = C.parseDate(g('due'));
      if (due) p.due = due;
      else if (p.level >= n) p.due = +data.prefs.keepGap ? C.addDays(today, +data.prefs.keepGap) : '';
      else if (p.level !== 0) p.due = today;
      res.problems.push(p);
      seen.problems.push(p);
    });
    return res;
  };

  // ------------------------------------------------------------------ calendar (.ics)
  function icsText(s) { return str(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
  function utf8Len(ch) { var c = ch.charCodeAt(0); return c < 0x80 ? 1 : c < 0x800 ? 2 : (c >= 0xd800 && c <= 0xdbff) ? 4 : (c >= 0xdc00 && c <= 0xdfff) ? 0 : 3; }
  function fold(line) {
    var out = '', n = 0, chars = line.split('');
    for (var i = 0; i < chars.length; i++) {
      var ch = chars[i], len = utf8Len(ch);
      if (n + len > 75) { out += '\r\n '; n = 1; }
      out += ch; n += len;
    }
    return out;
  }
  function stamp(now) {
    var t = now ? new Date(now) : new Date();
    return t.getUTCFullYear() + pad(t.getUTCMonth() + 1) + pad(t.getUTCDate()) + 'T' + pad(t.getUTCHours()) + pad(t.getUTCMinutes()) + pad(t.getUTCSeconds()) + 'Z';
  }
  // One all-day event per day that has revisits, for the next `days` days, with an alert at calHour.
  // Same UID per day, so adding a newer file updates the old events in most calendars.
  C.icsDays = function (data, today, days) {
    var by = {};
    data.problems.forEach(function (p) {
      if (!p.due) return;
      var d = p.due < today ? today : p.due;
      if (C.daysBetween(today, d) > days) return;
      (by[d] = by[d] || []).push(p);
    });
    return Object.keys(by).sort().map(function (d) { return { d: d, list: by[d] }; });
  };
  C.ics = function (data, today, days, nowMs) {
    var hour = data.prefs.calHour === undefined ? 9 : +data.prefs.calHour;
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DSA Revisit//' + C.VERSION + '//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    C.icsDays(data, today, days).forEach(function (g) {
      var titles = g.list.map(function (p) { return '- ' + p.title + (p.tags.length ? ' (' + p.tags.slice(0, 2).join(', ') + ')' : ''); });
      L.push('BEGIN:VEVENT');
      L.push('UID:dsa-revisit-' + g.d.replace(/-/g, '') + '@dsa-revisit');
      L.push('DTSTAMP:' + stamp(nowMs));
      L.push('DTSTART;VALUE=DATE:' + g.d.replace(/-/g, ''));
      L.push('DTEND;VALUE=DATE:' + C.addDays(g.d, 1).replace(/-/g, ''));
      L.push('SUMMARY:' + icsText('DSA revisits: ' + C.plural(g.list.length, 'problem')));
      L.push('DESCRIPTION:' + icsText(titles.join('\n') + '\n\nOpen DSA Revisit and try each one cold.'));
      L.push('TRANSP:TRANSPARENT');
      L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText(C.plural(g.list.length, 'DSA revisit') + ' today'), 'TRIGGER:PT' + hour + 'H', 'END:VALARM');
      L.push('END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = C;
  else root.DRCore = C;
}(this));
