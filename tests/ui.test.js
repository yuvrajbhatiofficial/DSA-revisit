// node tests/ui.test.js app   (needs jsdom: npm i jsdom)
const fs = require('fs');
const { JSDOM } = require('jsdom');
const dir = process.argv[2] || 'app';
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const html = fs.readFileSync(dir + '/index.html', 'utf8').replace(/<script src="[^"]+"><\/script>/g, '');
const dom = new JSDOM(html, { url: 'https://example.test/', runScripts: 'outside-only', pretendToBeVisual: true });
const w = dom.window, d = w.document;
w.matchMedia = () => ({ matches: false, addListener() {}, addEventListener() {} });
let confirmAnswer = true; w.confirm = () => confirmAnswer;
let shared = null, downloaded = 0;
w.navigator.canShare = (o) => !!(o && o.files && o.files.length);
w.navigator.share = (o) => { shared = o; return Promise.resolve(); };
w.URL.createObjectURL = () => { downloaded++; return 'blob:x'; }; w.URL.revokeObjectURL = () => {};
w.eval(fs.readFileSync(dir + '/core.js', 'utf8'));
w.eval(fs.readFileSync(dir + '/app.js', 'utf8'));
const C = w.DRCore, A = w.DSARevisit;
const $ = (s) => d.querySelector(s), $$ = (s) => Array.from(d.querySelectorAll(s));
const click = (el) => { if (!el) throw new Error('missing element'); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
const setv = (el, v, evt) => { if (!el) throw new Error('missing field'); el.value = v; el.dispatchEvent(new w.Event(evt || 'input', { bubbles: true })); };
const byText = (sel, t) => $$(sel).find(e => e.textContent.trim().indexOf(t) === 0);
const tick = (ms) => new Promise(r => setTimeout(r, ms || 50));
const T = C.today();
const readFile = (f) => new Promise((res) => { const fr = new w.FileReader(); fr.onload = () => res(String(fr.result)); fr.readAsText(f); });

(async () => {
  ok(/Log the next problem you solve/.test($('#view').textContent), 'empty Today explains what to do');
  ok($$('#tabs button').length === 4, 'four tabs');

  // log a problem from a pasted link, in a few taps
  click($('[data-act="log"]'));
  ok($('#sheetTitle').textContent === 'Log a problem', 'log sheet opens');
  setv($('#f_title'), 'https://leetcode.com/problems/3sum/description/');
  ok($('#f_link').value.indexOf('leetcode.com/problems/3sum') > 0 && $('#f_title').value === '3sum', 'link pasted in name moves to link box, name filled');
  setv($('#f_title'), '3Sum');
  ok($('#f_platform').value === 'LeetCode', 'platform detected from link');
  click($('[data-chip="Two pointers"]')); click($('[data-chip="Sorting"]'));
  ok($$('#chipBox .chip.on').length === 2, 'two pattern chips on');
  click($('[data-diff="medium"]'));
  setv($('#f_notes'), 'Sort, fix one number, two pointers for the rest. Skip duplicates.');
  setv($('#f_mins'), '28');
  ok(/First revisit/.test($('#firstNote').textContent), 'shows when it comes back');
  click($('#sheetSave'));
  let p = A.data.problems[0];
  ok(A.data.problems.length === 1 && p.title === '3Sum', 'problem saved');
  ok(p.due === C.addDays(T, 3) && p.level === 0, 'first revisit in 3 days');
  ok(p.tags.join() === 'Two pointers,Sorting' && p.diff === 'medium' && p.mins === 28, 'tags, difficulty, minutes saved');
  ok(JSON.parse(w.localStorage.getItem('dsarevisit_data_v1')).problems.length === 1, 'stored in localStorage');
  ok(/All clear for today/.test($('#view').textContent), 'nothing due today yet');

  // a new pattern from the log sheet
  click($('#addBtn')); setv($('#f_title'), 'Subarray Sum Equals K');
  click($('[data-act="newTag"]')); setv($('#newTagIn'), 'prefix sum'); click($('[data-act="newTagOk"]'));
  ok($$('#chipBox .chip.on').map(e => e.textContent).join() === 'Prefix sum', 'typed tag matches the starter spelling');
  setv($('#f_solved'), C.addDays(T, -3), 'change');
  click($('#sheetSave'));
  ok(A.data.problems[1].due === T, 'backdated solve is due today');
  ok(/1\s*problem to revisit/.test($('#view').textContent), 'Today shows 1 to revisit');
  ok(/\(1\)/.test($('#sideNav').textContent), 'badge on Today in the side bar');

  // duplicate warning
  click($('#addBtn')); setv($('#f_title'), '3sum'); confirmAnswer = false; click($('#sheetSave'));
  ok(A.data.problems.length === 2 && $('#sheetWrap').className === 'open', 'duplicate asks first and can be cancelled');
  click($('#sheetClose')); confirmAnswer = true;
  click($('#addBtn')); setv($('#f_link'), 'javascript:alert(1)'); setv($('#f_title'), 'X'); click($('#sheetSave'));
  ok(A.data.problems.length === 2, 'bad link refused'); click($('#sheetClose'));

  // revisit flow
  click($('[data-rev]'));
  ok($('#sheetTitle').textContent === 'Revisit', 'revisit sheet opens');
  ok(!/Sum Equals K/.test($('.insight') ? $('.insight').textContent : '') && !$('.insight'), 'no notes, no insight box');
  ok(/Next: in a week|Next: on|Next: in 7 days/.test($('[data-res="cold"]').textContent) || /Next/.test($('[data-res="cold"]').textContent), 'cold button shows next date');
  ok(/tomorrow/.test($('[data-res="fail"]').textContent), 'fail button says tomorrow');
  setv($('#r_mins'), '14');
  click($('[data-res="hint"]'));
  p = A.data.problems[1];
  ok(p.history.length === 1 && p.history[0].r === 'hint' && p.history[0].m === 14 && p.due === C.addDays(T, 3), 'hint -> same 3 day gap, minutes kept');
  ok(/Undo/.test($('#toast').textContent), 'toast offers undo');
  click($('#toast .tAct'));
  ok(p.history.length === 0 && p.due === T, 'undo from toast restores');
  click($('[data-rev]')); click($('[data-res="cold"]'));
  ok(p.level === 1 && p.due === C.addDays(T, 7), 'cold -> 7 days');
  ok(/All clear/.test($('#view').textContent), 'queue empty after revisit');
  const s = C.streak(A.data, T); ok(s.todayDone && s.n >= 1, 'streak counts today');

  // revisit early from the problem page, notes hidden until asked
  click(byText('#tabs button', 'Problems'));
  ok($$('#list .cell').length === 2, 'problems list');
  click($('[data-open]'));
  ok(A.state.view === 'problem' && /Key insight/.test($('#view').textContent), 'problem page');
  click(byText('#view .btn', 'Revisit now'));
  ok($('[data-act="reveal"]') && !$('#sheetBody .insight'), 'insight hidden until asked');
  click($('[data-act="reveal"]')); ok(/two pointers/i.test($('#sheetBody .insight').textContent), 'insight revealed');
  ok(/isn't due until/.test($('#sheetBody').textContent), 'says it is early');
  click($('[data-res="fail"]'));
  p = A.data.problems[0];
  ok(p.level === -1 && p.due === C.addDays(T, 1), 'fail -> retry tomorrow');
  ok(/Retry/.test($('#view').textContent), 'problem page shows retry');
  click(byText('#view .cell', 'Undo last revisit'));
  ok(p.level === 0 && p.due === C.addDays(T, 3), 'undo from problem page');

  // edit
  click($('#editBtn')); ok($('#sheetTitle').textContent === 'Edit problem' && $('#f_title').value === '3Sum', 'edit sheet filled');
  setv($('#f_notes'), 'Sort first. Fix i, then l and r. Skip equal neighbours.'); click($('[data-chip="Sorting"]')); click($('#sheetSave'));
  ok(p.notes.indexOf('Fix i') > 0 && p.tags.join() === 'Two pointers', 'edit saved');

  // filters and search
  click($('#backBtn'));
  setv($('#q'), 'prefix'); ok($$('#list .cell').length === 1, 'search by pattern');
  setv($('#q'), '');
  click($('[data-seg="locked"]')); ok(/Nothing matches/.test($('#list').textContent), 'locked filter');
  click($('[data-seg="all"]'));
  setv($('#tagFilter'), 'Two pointers', 'change'); ok($$('#list .cell').length === 1, 'pattern filter');

  // patterns
  click(byText('#tabs button', 'Patterns'));
  ok(/Two pointers/.test($('#view').textContent) && /Not tried yet/.test($('#view').textContent), 'patterns view');
  click($('[data-pat="Prefix sum"]'));
  ok(A.state.view === 'problems' && A.state.tag === 'Prefix sum' && $$('#list .cell').length === 1, 'tap pattern -> filtered list');

  // settings: schedule
  click(byText('#tabs button', 'Settings'));
  click($('[data-act="schedule"]'));
  setv($('#s_gaps'), '7, 3'); click($('#sheetSave')); ok($('#sheetWrap').className === 'open', 'bad schedule refused');
  setv($('#s_gaps'), '1, 3, 7, 14, 30'); click($('[data-keep="60"]')); click($('#sheetSave'));
  ok(A.data.prefs.gaps.join() === '1,3,7,14,30' && A.data.prefs.keepGap === 60, 'schedule saved');
  ok(/1, 3, 7, 14, 30 days/.test($('#view').textContent), 'settings shows schedule');
  click($('[data-themepick="dark"]')); ok(d.documentElement.getAttribute('data-theme') === 'dark', 'dark theme'); click($('[data-themepick="auto"]'));

  // pattern list
  click($('[data-act="tags"]'));
  const before = A.data.prefs.tags.length;
  setv($('#t_new'), 'Segment tree'); click($('[data-act="tagAdd"]'));
  ok(A.data.prefs.tags[0] === 'Segment tree' && A.data.prefs.tags.length === before + 1, 'pattern added');
  click($('[data-tagdel="0"]')); ok(A.data.prefs.tags.length === before, 'pattern removed');
  click($('#sheetClose'));

  // backup, csv, calendar
  click($('[data-act="backup"]')); await tick();
  ok(shared && /dsa-revisit-backup-.*\.json/.test(shared.files[0].name), 'backup shared as json file');
  const backupText = await readFile(shared.files[0]);
  ok(JSON.parse(backupText).problems.length === 2 && A.data.prefs.lastBackup > 0, 'backup holds problems, time noted');
  click($('[data-act="csv"]')); await tick();
  const csv = await readFile(shared.files[0]);
  ok(/^title,link/.test(csv) && /3Sum/.test(csv), 'csv export');
  click($('[data-act="cal"]'));
  ok(/revisit day/.test($('#sheetBody').textContent) && $('[data-act="calDownload"]'), 'calendar sheet (not iPhone: download)');
  setv($('#c_hour'), '20', 'change'); ok(A.data.prefs.calHour === 20, 'alert hour saved');
  click($('[data-act="calDownload"]')); ok(downloaded > 0, 'calendar file downloaded');
  click($('#sheetClose'));

  // import: csv adds, json merges, nothing deleted
  const csvIn = 'title,patterns,solved_on,link\nJump Game,Greedy; DP,' + C.addDays(T, -5) + ',https://leetcode.com/problems/jump-game/\n3Sum,Two pointers,,\n';
  const f1 = new w.File([csvIn], 'mine.csv', { type: 'text/csv' });
  Object.defineProperty($('#importFile'), 'files', { value: [f1], configurable: true });
  $('#importFile').dispatchEvent(new w.Event('change')); await tick(80);
  ok(A.data.problems.length === 3 && /Added 1 problem. Skipped 1/.test($('#toast').textContent), 'csv import adds new, skips duplicate');
  const jump = A.data.problems.find(x => x.title === 'Jump Game');
  ok(jump && jump.due === C.addDays(T, -4) && jump.tags.join() === 'Greedy,DP', 'imported problem scheduled from its solve date');
  const f2 = new w.File([backupText], 'b.json', { type: 'application/json' });
  Object.defineProperty($('#importFile'), 'files', { value: [f2], configurable: true });
  $('#importFile').dispatchEvent(new w.Event('change')); await tick(80);
  ok(A.data.problems.length === 3, 'restoring an older backup adds no copies');
  const f3 = new w.File(['{"hello":1}'], 'x.json');
  Object.defineProperty($('#importFile'), 'files', { value: [f3], configurable: true });
  $('#importFile').dispatchEvent(new w.Event('change')); await tick(80);
  ok(/not a DSA Revisit backup/.test($('#toast').textContent), 'wrong json explained');

  // delete one
  click(byText('#tabs button', 'Problems')); A.state.tag = ''; click($('[data-seg="all"]'));
  click($$('[data-open]').find(e => /Jump Game/.test(e.textContent)));
  click(byText('#view .cell', 'Delete problem'));
  ok(A.data.problems.length === 2 && A.state.view === 'problems', 'delete');

  // erase and examples
  click(byText('#tabs button', 'Settings')); click($('[data-act="erase"]'));
  ok(A.data.problems.length === 0 && A.data.prefs.gaps.join() === '3,7,30', 'erase everything');
  click(byText('#tabs button', 'Today')); click($('[data-act="sample"]'));
  ok(A.data.problems.length === 9 && A.data.problems.every(x => x.sample), 'examples load');
  ok(C.queue(A.data, T).length >= 2 && /to revisit/.test($('#view').textContent), 'examples give a queue today');
  ok(A.data.problems.some(x => C.isLocked(x, A.data.prefs)), 'one example is locked in');
  click(byText('#tabs button', 'Patterns')); ok(/Needs work/.test($('#view').textContent), 'examples show a weak pattern');
  click(byText('#tabs button', 'Settings')); click($('[data-act="unsample"]'));
  ok(A.data.problems.length === 0, 'examples removed');
  click($('[data-act="help"]')); ok(/Couldn't solve/.test($('#sheetBody').textContent), 'help sheet');

  // reload keeps data
  const saved = w.localStorage.getItem('dsarevisit_data_v1');
  ok(C.cleanData(saved).prefs.theme === 'auto', 'stored data reloads cleanly');
  ok(!(w.__errs || []).length, 'no script errors');
  console.log(fails ? fails + ' of ' + n + ' FAILED' : 'all ' + n + ' UI checks pass');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('CRASH', e && e.stack); process.exit(1); });
