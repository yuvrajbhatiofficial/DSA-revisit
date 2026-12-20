// node tests/core.test.js app/core.js
const C = require(require('path').resolve(process.argv[2] || 'app/core.js'));
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' (' + JSON.stringify(a) + ')');
const prefs = C.defaultPrefs();

// dates
eq(C.addDays('2026-12-30', 3), '2027-01-02', 'addDays over new year');
eq(C.addDays('2028-02-27', 2), '2028-02-29', 'leap day');
eq(C.addDays('2026-03-01', -1), '2026-02-28', 'back over month');
eq(C.daysBetween('2026-12-20', '2027-01-19'), 30, 'daysBetween');
ok(C.validIso('2026-02-28') && !C.validIso('2026-02-30') && !C.validIso('20-1-1'), 'validIso');
eq(C.fmtDate('2026-12-26', '2026-12-20'), 'Sat 26 Dec', 'fmtDate same year');
eq(C.fmtDate('2027-01-02', '2026-12-20'), 'Sat 2 Jan 2027', 'fmtDate next year');
eq(C.relDay('2026-12-21', '2026-12-20'), 'Tomorrow', 'relDay');
eq(C.parseGaps('3, 7, 30'), [3, 7, 30], 'parseGaps');
eq(C.parseGaps('1 3 7 14 30 60'), [1, 3, 7, 14, 30, 60], 'parseGaps six');
ok(C.parseGaps('7,3') === null && C.parseGaps('0,3') === null && C.parseGaps('') === null && C.parseGaps('400') === null, 'parseGaps rejects bad');

// the schedule: 3, 7, 30
const p = C.newProblem({ title: 'Two Sum', tags: ['Hashing'], solvedOn: '2026-12-20' }, prefs, 1);
eq([p.level, p.due], [0, '2026-12-23'], 'logged -> due in 3 days');
eq(C.nextState(p, 'cold', '2026-12-23', prefs), { level: 1, due: '2026-12-30' }, 'cold -> 7 days');
C.review(p, 'cold', '2026-12-23', prefs);
C.review(p, 'cold', '2026-12-30', prefs);
eq([p.level, p.due], [2, '2027-01-29'], 'second cold -> 30 days');
C.review(p, 'cold', '2027-01-29', prefs);
eq([p.level, p.due], [3, ''], 'third cold -> locked in');
ok(C.isLocked(p, prefs) && C.statusOf(p, prefs, '2027-05-01') === 'locked', 'locked status');
eq(C.nextState(p, 'hint', '2027-03-01', prefs), { level: 2, due: '2027-03-31' }, 'hint on locked -> back to 30 day step');
eq(C.nextState(p, 'fail', '2027-03-01', prefs), { level: -1, due: '2027-03-02' }, 'fail on locked -> tomorrow');
C.undo(p);
eq([p.level, p.due, p.history.length], [2, '2027-01-29', 2], 'undo restores level and date');

const q = C.newProblem({ title: 'LRU Cache', solvedOn: '2026-12-20' }, prefs, 2);
C.review(q, 'hint', '2026-12-23', prefs);
eq([q.level, q.due], [0, '2026-12-26'], 'hint -> same 3 day gap again');
C.review(q, 'fail', '2026-12-26', prefs);
eq([q.level, q.due], [-1, '2026-12-27'], 'fail -> retry tomorrow');
C.review(q, 'hint', '2026-12-27', prefs);
eq([q.level, q.due], [-1, '2026-12-28'], 'hint during retry -> tomorrow again');
C.review(q, 'cold', '2026-12-28', prefs);
eq([q.level, q.due], [0, '2026-12-31'], 'cold after retry -> cycle restarts at 3 days');
C.review(q, 'cold', '2026-12-31', prefs);
eq([q.level, q.due], [1, '2027-01-07'], 'then 7 days');
// late revisit counts from the day you actually did it
const r = C.newProblem({ title: 'Trapping Rain Water', solvedOn: '2026-12-01' }, prefs, 3);
C.review(r, 'cold', '2026-12-10', prefs);
eq(r.due, '2026-12-17', 'late revisit schedules from the revisit day');
// keep checking after locked in
const kp = Object.assign(C.defaultPrefs(), { keepGap: 60 });
const k = C.newProblem({ title: 'K', solvedOn: '2026-12-01' }, kp, 4);
['2026-12-04', '2026-12-11', '2027-01-10'].forEach(d => C.review(k, 'cold', d, kp));
eq([k.level, k.due], [3, '2027-03-11'], 'keep checking every 60 days');
C.review(k, 'cold', '2027-03-11', kp);
eq([k.level, k.due], [3, '2027-05-10'], 'stays locked, next check 60 days on');
// custom gaps
const cp = Object.assign(C.defaultPrefs(), { gaps: [1, 3, 7, 14, 30] });
const c5 = C.newProblem({ title: 'C', solvedOn: '2026-12-01' }, cp, 5);
eq(c5.due, '2026-12-02', 'custom first gap 1 day');
ok(C.stepText(c5, cp) === 'Revisit 1 of 5', 'step text');
// after shrinking gaps, a high level is clamped
const data = C.emptyData();
data.problems.push(C.newProblem({ title: 'Shrink', solvedOn: '2026-12-01' }, cp, 6));
data.problems[0].level = 4;
data.prefs.gaps = [3, 7];
C.fitToGaps(data);
eq(data.problems[0].level, 2, 'fitToGaps clamps level');

// queue, streak, stats
const d = C.emptyData();
const a1 = C.newProblem({ title: 'A', tags: ['Two pointers'], solvedOn: '2026-12-15' }, d.prefs, 10);
const a2 = C.newProblem({ title: 'B', tags: ['Two pointers', 'Sorting'], solvedOn: '2026-12-17' }, d.prefs, 11);
const a3 = C.newProblem({ title: 'C', tags: ['DP'], solvedOn: '2026-12-19' }, d.prefs, 12);
d.problems.push(a1, a2, a3);
eq(C.queue(d, '2026-12-20').map(x => x.title), ['A', 'B'], 'queue: overdue first, then today');
eq(C.nextDue(d, '2026-12-20'), '2026-12-22', 'next due');
eq(C.upcoming(d, '2026-12-20', 3).map(x => x.n), [0, 1, 0], 'upcoming counts');
C.review(a1, 'fail', '2026-12-20', d.prefs);
C.review(a2, 'hint', '2026-12-20', d.prefs);
let s = C.streak(d, '2026-12-20');
eq([s.n, s.todayDone], [2, true], 'streak 19th and 20th');
a3.solvedOn = '2026-12-18'; a3.history.push({ d: '2026-12-19', r: 'cold', pl: 0, pd: '' });
s = C.streak(d, '2026-12-20');
eq([s.n, s.best], [4, 4], 'streak 17..20');
s = C.streak(d, '2026-12-21');
eq([s.n, s.todayDone], [4, false], 'streak kept until the day ends');
eq(C.streak(d, '2026-12-22').n, 0, 'streak broken after a missed day');
a1.history.push({ d: '2026-12-21', r: 'fail', pl: -1, pd: '' });
const ps = C.patternStats(d, '2026-12-21');
eq(ps[0].tag, 'Two pointers', 'weakest pattern first');
ok(ps[0].weak && ps[0].fail === 2, 'two misses marks it weak');
ok(C.untouched(d).indexOf('Sliding window') >= 0 && C.untouched(d).indexOf('DP') < 0, 'untouched patterns');
const tt = C.totals(d, '2026-12-21');
ok(tt.reviews === 4 && tt.fail === 2 && tt.retry === 1, 'totals');

// links and titles
eq(C.titleFromLink('https://leetcode.com/problems/two-sum/description/'), 'Two Sum', 'title from LeetCode link');
eq(C.titleFromLink('leetcode.com/problems/lru-cache/'), 'LRU Cache', 'title without https');
eq(C.titleFromLink('https://www.geeksforgeeks.org/problems/kadanes-algorithm-1587115620/1'), "Kadanes Algorithm", 'GfG id stripped');
eq(C.titleFromLink('https://codeforces.com/problemset/problem/1352/C'), 'CF 1352C', 'Codeforces');
eq(C.titleFromLink('https://www.codechef.com/problems/FLOW001'), 'FLOW001', 'CodeChef code');
eq(C.detectPlatform('https://www.hackerrank.com/challenges/x'), 'HackerRank', 'platform');
eq(C.cleanLink('javascript:alert(1)'), '', 'blocks script links');
ok(C.linkKey('https://leetcode.com/problems/two-sum/description/') === C.linkKey('leetcode.com/problems/two-sum'), 'linkKey matches variants');
ok(C.findDuplicate(d, 'a', '') === a1, 'duplicate by title');

// CSV round trip
const csv = C.toCSV(d);
ok(/^title,link,platform/.test(csv), 'csv header');
const d2 = C.emptyData();
const imp = C.fromCSV(csv, d2, Date.UTC(2026, 11, 21, 6));
eq(imp.problems.map(x => [x.title, x.level, x.due]), d.problems.slice().sort((x, y) => x.solvedOn < y.solvedOn ? -1 : 1).map(x => [x.title, x.level, x.due]), 'csv keeps step and next date');
eq(imp.problems[1].tags, ['Two pointers', 'Sorting'], 'csv tags');
const dirty = 'Name;Topics;Date;URL\n"=HYPERLINK(1)";DP | Greedy;05/12/2026;leetcode.com/problems/jump-game/\n;x;;\nA;;;\n';
const imp2 = C.fromCSV(dirty, d, Date.UTC(2026, 11, 21, 6));
eq([imp2.problems.length, imp2.skipped, imp2.dupes], [1, 1, 1], 'semicolon csv, blank skipped, duplicate skipped');
eq([imp2.problems[0].solvedOn, imp2.problems[0].due, imp2.problems[0].platform, imp2.problems[0].tags], ['2026-12-05', '2026-12-08', 'LeetCode', ['DP', 'Greedy']], 'dd/mm date, platform from link');
ok(C.toCSV({ problems: imp2.problems, prefs: d.prefs }).indexOf("'=HYPERLINK") > 0, 'formula cells are made safe on export');
let threw = false; try { C.fromCSV('foo,bar\n1,2', d); } catch (e) { threw = true; }
ok(threw, 'csv without title column explains');

// backup clean + merge
const back = JSON.parse(JSON.stringify(d));
back.problems.push({ title: '', level: 0 }, { title: 'Bad level', level: 99, due: 'nope', history: [{ d: 'x', r: 'cold' }, { d: '2026-12-20', r: 'cold', pl: 0, pd: '2026-12-20' }] });
back.prefs.gaps = [5, 4];
const cl = C.cleanData(JSON.stringify(back));
eq(cl.prefs.gaps, [3, 7, 30], 'bad gaps fall back to default');
eq(cl.problems.length, 4, 'blank-title problem dropped');
const bad = cl.problems[3];
eq([bad.level, bad.due, bad.history.length], [3, '', 1], 'bad level clamped, bad history dropped');
threw = false; try { C.cleanData('{"x":1}'); } catch (e) { threw = true; }
ok(threw, 'rejects non-backup json');
const mine = C.cleanData(JSON.stringify(d));
const theirs = C.cleanData(JSON.stringify(d));
theirs.problems[0].notes = 'newer'; theirs.problems[0].updated += 1000;
theirs.problems.push(C.newProblem({ title: 'New one' }, prefs, 99));
const m = C.merge(mine, theirs);
eq([m.added, m.updated, mine.problems.length, mine.problems[0].notes], [1, 1, 4, 'newer'], 'merge adds new, keeps newer copy');

// calendar file
const ics = C.ics(d, '2026-12-21', 60, Date.UTC(2026, 11, 21));
ok(/BEGIN:VCALENDAR/.test(ics) && /DTSTART;VALUE=DATE:20261221/.test(ics) && /TRIGGER:PT9H/.test(ics), 'ics has today and 9 AM alert');
ok(ics.split('\r\n').every(l => Buffer.byteLength(l) <= 75), 'ics lines folded');
ok((ics.match(/BEGIN:VEVENT/g) || []).length === C.icsDays(d, '2026-12-21', 60).length, 'one event per day');

console.log(fails ? fails + ' of ' + n + ' FAILED' : 'all ' + n + ' core checks pass');
process.exit(fails ? 1 : 0);
