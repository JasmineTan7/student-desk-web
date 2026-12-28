/* Edexcel International GCSE (9-1): grade boundaries and grading.
   Data: Pearson "Notional Component Grade Boundaries, Edexcel International GCSE (9-1), June 2026" (notional raw-mark boundaries per paper).
   Each paper: [max mark, [grade 9, 8, 7, 6, 5, 4, 3, 2, 1]]. null = the grade is not offered on that paper
   (Mathematics A Foundation stops at 5, Higher at 3; Further Pure Mathematics and Mathematics B stop at 3). A mark below the lowest grade offered is U.
   Mathematics A papers carry 'F' or 'H'. Science (Double Award) is left out: it is graded 9-9 to 1-1, not 9-1.
   A whole-subject grade adds up the boundaries of the papers the student sits (one paper per paper number); Pearson publishes subject boundaries separately,
   so this is an estimate that matches the subject boundary only when the raw marks already carry the paper weights (as in Physics, Chemistry, Biology). */
(function () {
  'use strict';
  var D = {
    '4AA1': { n: "Arabic (First Language)", p: { '01':[75,[47,42,37,33,29,25,19,14,9]], '02':[50,[40,36,32,28,24,20,15,11,7]] } },
    '4AC1': { n: "Accounting", p: { '01':[100,[89,80,72,64,57,50,38,26,14]], '01R':[100,[85,73,62,55,48,41,30,20,10]], '02':[50,[44,40,37,33,29,26,19,13,7]], '02R':[50,[46,42,39,36,33,31,22,14,6]] } },
    '4BA0': { n: "Bangla", p: { '01':[100,[75,67,60,51,43,35,26,18,10]] } },
    '4BI1': { n: "Biology", p: { '1B':[110,[89,80,72,63,55,47,38,29,21]], '1BR':[110,[92,82,73,65,57,50,40,30,21]], '2B':[70,[53,46,40,33,26,20,17,14,11]], '2BR':[70,[54,49,44,39,34,30,24,18,13]] } },
    '4BN1': { n: "Bangladesh Studies", p: { '01':[75,[62,57,52,47,42,38,30,23,16]], '02':[75,[71,65,59,53,47,41,32,24,16]] } },
    '4BS1': { n: "Business", p: { '01':[80,[68,63,59,53,47,41,35,30,25]], '01R':[80,[68,64,61,55,49,43,36,29,22]], '02':[80,[65,60,56,50,45,40,34,28,23]], '02R':[80,[69,65,61,55,49,44,36,29,22]], '1C':[80,[68,63,59,53,47,41,35,30,25]], '1CR':[80,[68,64,61,55,49,43,36,29,22]], '2C':[80,[65,60,56,50,45,40,34,28,23]], '2CR':[80,[69,65,61,55,49,44,36,29,22]] } },
    '4CH1': { n: "Chemistry", p: { '1C':[110,[83,72,62,55,48,41,33,25,18]], '1CR':[110,[85,74,64,57,51,45,36,27,19]], '2C':[70,[58,49,41,35,30,25,20,15,11]], '2CR':[70,[65,56,47,42,37,32,25,18,12]] } },
    '4CM1': { n: "Commerce", p: { '01':[80,[63,59,56,52,48,45,40,35,30]], '01R':[80,[65,61,58,54,51,48,42,37,32]], '02':[80,[62,58,55,52,49,46,41,36,31]], '02R':[80,[62,58,55,51,48,45,40,36,32]] } },
    '4CN1': { n: "Chinese", p: { '01':[40,[37,35,33,31,29,28,22,17,12]], '01R':[40,[37,35,33,31,29,28,22,17,12]], '02':[80,[72,64,57,53,49,45,35,25,15]], '02R':[80,[72,64,57,53,49,45,35,25,15]], '03':[40,[37,34,31,29,27,26,19,13,7]] } },
    '4CP0': { n: "Computer Science", p: { '01':[80,[64,59,55,49,43,37,28,19,10]], '02':[80,[76,71,66,59,52,45,32,20,8]] } },
    '4EA1': { n: "English Language A", p: { '01':[90,[70,66,62,56,51,46,34,22,11]], '01R':[90,[73,68,64,59,54,49,36,23,11]], '02':[60,[43,39,36,31,27,23,17,11,6]], '02R':[60,[43,39,36,32,28,24,18,12,6]], '03':[60,[53,49,46,41,36,31,25,19,13]], '03T':[60,[53,49,46,41,36,31,25,19,13]], '1C':[90,[70,66,62,56,51,46,34,22,11]], '1CR':[90,[73,68,64,59,54,49,36,23,11]], '2C':[60,[43,39,36,31,27,23,17,11,6]], '2CR':[60,[43,39,36,32,28,24,18,12,6]] } },
    '4EB1': { n: "English Language B", p: { '01':[100,[70,65,60,57,54,51,39,27,16]], '01R':[100,[70,64,59,56,53,50,38,27,16]] } },
    '4EC1': { n: "Economics", p: { '01':[80,[63,57,52,48,44,40,33,26,20]], '01R':[80,[61,56,51,49,47,45,37,30,23]], '02':[80,[59,54,50,45,41,37,30,24,18]], '02R':[80,[60,55,50,45,40,36,31,26,22]], '1C':[80,[63,57,52,48,44,40,33,26,20]], '1CR':[80,[61,56,51,49,47,45,37,30,23]], '2C':[80,[59,54,50,45,41,37,30,24,18]], '2CR':[80,[60,55,50,45,40,36,31,26,22]] } },
    '4ET1': { n: "English Literature", p: { '01':[90,[72,67,62,55,48,41,31,22,13]], '01R':[90,[74,68,63,55,48,41,31,22,13]], '02':[60,[49,46,44,38,33,28,21,14,7]], '02R':[60,[49,47,45,39,33,27,20,13,6]], '03':[60,[53,49,46,41,36,31,23,16,9]], '03T':[60,[53,49,46,41,36,31,23,16,9]], '1C':[90,[72,67,62,55,48,41,31,22,13]], '1CR':[90,[74,68,63,55,48,41,31,22,13]], '2C':[60,[49,46,44,38,33,28,21,14,7]], '2CR':[60,[49,47,45,39,33,27,20,13,6]] } },
    '4FA1': { n: "Art & Design: Fine Art", p: { '01':[72,[61,56,51,45,39,34,26,19,12]], '02':[72,[61,56,51,45,39,34,26,19,12]] } },
    '4FR1': { n: "French", p: { '01':[40,[33,30,27,24,21,19,14,9,5]], '01R':[40,[34,29,25,22,19,17,13,9,6]], '02':[80,[65,58,52,48,44,40,29,19,9]], '02R':[80,[62,54,46,40,34,29,22,15,8]], '03':[40,[32,28,24,21,18,15,12,9,6]] } },
    '4GC1': { n: "Art & Design: Graphic Communication", p: { '01':[72,[61,56,51,45,39,34,26,19,12]], '02':[72,[61,56,51,45,39,34,26,19,12]] } },
    '4GE1': { n: "Geography", p: { '01':[70,[53,49,45,39,34,29,22,16,10]], '01R':[70,[50,45,41,36,32,28,21,14,8]], '02':[105,[85,77,69,61,53,45,36,27,19]], '02R':[105,[86,76,66,58,50,42,32,23,14]], '1C':[70,[53,49,45,39,34,29,22,16,10]], '1CR':[70,[50,45,41,36,32,28,21,14,8]], '2C':[105,[85,77,69,61,53,45,36,27,19]], '2CR':[105,[86,76,66,58,50,42,32,23,14]] } },
    '4GK1': { n: "Greek (First Language)", p: { '01':[75,[60,56,52,47,42,37,31,25,19]], '02':[50,[45,41,37,34,31,28,22,16,10]] } },
    '4GL1': { n: "Global Citizenship", p: { '01':[100,[83,76,69,62,55,49,37,25,13]], '1C':[100,[83,76,69,62,55,49,37,25,13]] } },
    '4GN1': { n: "German", p: { '01':[40,[37,34,32,26,21,16,13,10,7]], '01R':[40,[37,34,32,26,21,16,13,10,7]], '02':[80,[66,58,51,44,37,30,25,20,16]], '02R':[80,[65,57,50,43,36,29,24,19,15]], '03':[40,[36,30,25,21,18,15,12,10,8]] } },
    '4HB1': { n: "Human Biology", p: { '01':[90,[77,69,62,55,48,41,33,25,18]], '01R':[90,[81,74,67,60,53,46,37,28,20]], '02':[90,[79,74,69,62,55,48,38,28,18]], '02R':[90,[79,73,68,60,53,46,35,24,14]] } },
    '4HI1': { n: "History", p: { '01':[60,[51,47,43,38,34,30,22,15,8]], '01R':[60,[49,44,39,34,29,25,18,12,6]], '02':[60,[48,44,40,36,32,28,20,13,6]], '02R':[60,[45,40,36,32,28,24,18,12,6]], '1C':[60,[51,47,43,38,34,30,22,15,8]], '1CR':[60,[49,44,39,34,29,25,18,12,6]], '2C':[60,[48,44,40,36,32,28,20,13,6]], '2CR':[60,[45,40,36,32,28,24,18,12,6]] } },
    '4IS1': { n: "Islamic Studies", p: { '01':[90,[79,76,74,69,64,59,52,45,39]], '1C':[90,[79,76,74,69,64,59,52,45,39]] } },
    '4IT1': { n: "Information and Communication Technology", p: { '01':[100,[77,70,63,54,46,38,29,21,13]], '01R':[100,[79,76,73,66,59,52,40,28,16]], '02':[100,[76,69,62,54,47,40,30,20,11]], '1C':[100,[77,70,63,54,46,38,29,21,13]], '1CR':[100,[79,76,73,66,59,52,40,28,16]] } },
    '4MA1': { n: "Mathematics A", p: { '1F':[100,[null,null,null,null,73,62,44,27,10],'F'], '1FR':[100,[null,null,null,null,73,62,44,27,10],'F'], '1H':[100,[83,69,56,44,32,21,15,null,null],'H'], '1HR':[100,[85,72,59,46,34,22,16,null,null],'H'], '2F':[100,[null,null,null,null,75,63,46,29,12],'F'], '2FR':[100,[null,null,null,null,74,63,45,28,11],'F'], '2H':[100,[82,68,55,43,31,20,14,null,null],'H'], '2HR':[100,[86,73,60,47,35,23,17,null,null],'H'] } },
    '4MB1': { n: "Mathematics B", p: { '01':[100,[82,69,57,47,37,28,23,null,null]], '01R':[100,[88,74,61,51,41,32,27,null,null]], '02':[100,[82,70,58,47,37,27,22,null,null]], '02R':[100,[87,74,62,51,41,31,26,null,null]] } },
    '4PA1': { n: "Pakistan Studies", p: { '01':[75,[64,58,52,47,42,37,29,22,15]], '02':[75,[65,59,54,48,43,38,29,20,12]], '1C':[75,[64,58,52,47,42,37,29,22,15]], '2C':[75,[65,59,54,48,43,38,29,20,12]] } },
    '4PH1': { n: "Physics", p: { '1P':[110,[85,74,64,56,49,42,35,28,22]], '1PR':[110,[81,70,59,52,46,40,33,27,21]], '2P':[70,[53,47,41,37,33,30,25,20,16]], '2PR':[70,[53,46,40,35,31,27,22,18,14]] } },
    '4PM1': { n: "Further Pure Mathematics", p: { '01':[100,[90,83,76,61,46,31,23,null,null]], '01R':[100,[88,77,67,54,41,28,21,null,null]], '02':[100,[90,83,76,61,46,31,23,null,null]], '02R':[100,[87,77,67,54,41,28,21,null,null]] } },
    '4PY1': { n: "Art & Design: Photography", p: { '01':[72,[61,56,51,45,39,34,26,19,12]], '02':[72,[61,56,51,45,39,34,26,19,12]] } },
    '4RS1': { n: "Religious Studies", p: { '01':[100,[64,60,56,51,46,42,35,28,22]], '2A':[60,[46,42,38,34,31,28,23,18,13]], '2B':[60,[48,42,37,33,29,25,20,16,12]], '2C':[60,[46,43,40,37,34,32,26,20,14]], '2D':[60,[49,46,43,39,35,32,25,19,13]], '2E':[60,[48,44,40,36,33,30,24,18,12]], '2F':[60,[46,43,40,37,34,32,26,20,14]] } },
    '4SI1': { n: "Sinhala", p: { '01':[100,[89,82,75,68,61,54,47,40,33]] } },
    '4SP1': { n: "Spanish", p: { '01':[40,[36,31,26,23,20,17,14,11,8]], '01R':[40,[31,27,23,20,18,16,13,10,8]], '02':[80,[66,58,50,44,38,32,24,16,9]], '02R':[80,[65,56,48,42,36,31,23,16,9]], '03':[40,[36,30,25,21,18,15,12,10,8]], '03T':[40,[36,30,25,21,18,15,12,10,8]] } },
    '4SS0': { n: "Science (Single Award)", p: { '1B':[60,[57,51,46,40,35,30,24,18,13]], '1C':[60,[49,44,40,35,30,25,20,15,10]], '1P':[60,[55,49,44,39,35,31,25,20,15]] } },
    '4SW1': { n: "Swahili", p: { '01':[80,[68,64,60,53,47,41,33,26,19]], '02':[40,[33,30,28,23,19,15,12,10,8]] } },
    '4TA1': { n: "Tamil", p: { '01':[100,[82,79,76,73,70,68,55,42,30]] } },
    '4TD1': { n: "Art & Design: 3D Design", p: { '01':[72,[61,56,51,45,39,34,26,19,12]], '02':[72,[61,56,51,45,39,34,26,19,12]] } },
    '4TE1': { n: "Art & Design: Textile Design", p: { '01':[72,[61,56,51,45,39,34,26,19,12]], '02':[72,[61,56,51,45,39,34,26,19,12]] } }
  };
  var G = ['9', '8', '7', '6', '5', '4', '3', '2', '1'];
  var ALT = { '4EA1': { 3: 2 }, '4ET1': { 3: 2 } };   // English: Paper 3 (coursework) is taken instead of Paper 2
  var EACH = { '4SS0': 1 };                            // Science (Single Award): every paper is its own component (1B, 1C and 1P are all sat)
  var SITE = 'Pearson notional component grade boundaries, June 2026';

  function norm(s) { return ' ' + String(s || '').toLowerCase().replace(/edexcel|pearson|international gcse|igcse|\(9-1\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim() + ' '; }
  /* the boundary set for a subject name as the tutor types it ("Physics", "Maths", "Add Maths", "English Lit") */
  function code(subject) {
    var s = norm(subject), k;
    if (!s.trim()) return '';
    if (/^ 4[a-z]{2}\d /.test(s) && D[s.trim().toUpperCase()]) return s.trim().toUpperCase();
    if (/double/.test(s)) return '';
    var A = [[/further|pure|add(itional)? ?math/, '4PM1'], [/math/, /( b |math b)/.test(s) ? '4MB1' : '4MA1'], [/ lit/, '4ET1'], [/english|eng /, /( b |lang(uage)? b)/.test(s) ? '4EB1' : '4EA1'],
      [/human/, '4HB1'], [/bio/, '4BI1'], [/chem/, '4CH1'], [/phys/, '4PH1'], [/single|science/, '4SS0'], [/ ict |information/, '4IT1'], [/comput/, '4CP0'],
      [/account/, '4AC1'], [/business/, '4BS1'], [/econ/, '4EC1'], [/commerce/, '4CM1'], [/geog/, '4GE1'], [/histor/, '4HI1'], [/global/, '4GL1'], [/relig/, '4RS1'], [/islam/, '4IS1'],
      [/pakistan/, '4PA1'], [/bangladesh/, '4BN1'], [/bangla/, '4BA0'], [/arabic/, '4AA1'], [/greek/, '4GK1'], [/chinese|mandarin/, '4CN1'], [/french/, '4FR1'], [/german/, '4GN1'],
      [/spanish/, '4SP1'], [/swahili/, '4SW1'], [/tamil/, '4TA1'], [/sinhala/, '4SI1'], [/photo/, '4PY1'], [/graphic/, '4GC1'], [/textile/, '4TE1'], [/3d/, '4TD1'], [/fine art|^ art /, '4FA1']];
    for (k = 0; k < A.length; k++) if (A[k][0].test(s)) return A[k][1];
    for (k in D) if (norm(D[k].n) === s) return k;
    return '';
  }
  /* an Edexcel International GCSE student (or subject): board says Edexcel / Pearson and the syllabus is IGCSE */
  function is(st) { return !!st && /edexcel|pearson/i.test(st.board || '') && /^(igcse|international gcse)$/i.test(String(st.syllabus || '').trim()); }
  function num(key) { return parseInt(key, 10); }
  /* the papers of a subject, grouped by paper number: [{n, keys}] */
  function groups(c) {
    var S0 = D[c]; if (!S0) return [];
    var by = {}, out = [];
    Object.keys(S0.p).sort().forEach(function (k) { var n = EACH[c] ? k : num(k), to = ALT[c] && ALT[c][n] ? ALT[c][n] : n; (by[to] = by[to] || []).push(k); });
    Object.keys(by).forEach(function (n) { out.push({ n: EACH[c] ? n : +n, keys: by[n] }); });
    return out.sort(function (a, b) { return a.n < b.n ? -1 : 1; });
  }
  /* the paper of each group this student sits. opt = {tier: 'H'|'F' (Mathematics A), zone: 'R' (the R papers), pick: {paperNo: key}} */
  function pick(c, opt) {
    opt = opt || {};
    return groups(c).map(function (g) {
      var ks = g.keys, p = opt.pick && opt.pick[g.n];
      if (p && ks.indexOf(p) >= 0) return { n: g.n, key: p };
      if (D[c].p[ks[0]][2]) { var t = opt.tier === 'F' ? 'F' : 'H'; ks = ks.filter(function (k) { return D[c].p[k][2] === t; }); }
      var plain = ks.filter(function (k) { return !/[RT]$/.test(k) && !/^\d+C$|^0?\dC$/.test(k); });
      var base = plain[0] || ks[0], r = base + 'R';
      return { n: g.n, key: opt.zone === 'R' && ks.indexOf(r) >= 0 ? r : base };
    });
  }
  /* boundaries of one paper, or of several papers added together: {max, b: [9..1]} (null where a grade is not offered on every paper) */
  function bounds(c, keys) {
    var S0 = D[c]; if (!S0 || !keys || !keys.length) return null;
    var max = 0, b = G.map(function () { return 0; });
    for (var i = 0; i < keys.length; i++) {
      var q = S0.p[keys[i]]; if (!q) return null; max += q[0];
      q[1].forEach(function (v, k) { b[k] = b[k] === null || v === null ? null : b[k] + v; });
    }
    return { max: max, b: b };
  }
  /* the grade for a raw mark: the highest grade whose boundary the mark reaches. On the boundary = that grade. Below the lowest grade offered = U.
     Returns '' for no mark, a negative mark, or a mark above the maximum. */
  function grade(bd, raw) {
    if (!bd || raw === '' || raw == null || !isFinite(raw)) return '';
    raw = +raw; if (raw < 0 || raw > bd.max + 1e-9) return '';
    for (var k = 0; k < G.length; k++) if (bd.b[k] !== null && raw >= bd.b[k] - 1e-9) return G[k];
    return 'U';
  }
  /* a percentage (a test marked out of any total) on the same boundaries: the percentage of the maximum */
  function gradePct(bd, pct) { return bd && pct != null && isFinite(pct) ? grade(bd, Math.min(100, Math.max(0, +pct)) / 100 * bd.max) : ''; }
  /* each grade's boundary as a percentage of the maximum, for charts and the boundary chips: {'9': 77.2, ...} */
  function pcts(bd) { var o = {}; if (bd) G.forEach(function (g, k) { if (bd.b[k] !== null) o[g] = Math.round(bd.b[k] / bd.max * 1000) / 10; }); return o; }
  function name(c) { return D[c] ? D[c].n : ''; }
  window.EDX = { D: D, G: G, SRC: SITE, code: code, is: is, groups: groups, pick: pick, bounds: bounds, grade: grade, gradePct: gradePct, pcts: pcts, name: name };
})();
