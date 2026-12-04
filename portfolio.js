/* Student portfolio: a sub-tab under Students.
   Sections: Profile, Goals (+ shareable report), Exams, Grades and test results, Past year paper tracker,
   Progress notes, Attendance summary, Billing summary, Documents.
   Saved in the Portfolio sheet: one row per student (JSON). Grade rules follow edovika-physics-grade-calculation.md
   (IGCSE Physics; Biology and Chemistry use the same calculation). */
(function () {
  'use strict';
  var L = window.SDLib;
  ui.pf = ui.pf || { sid: '', y: '', sit: '', sub: 0 };
  var SCALE = ['A*', 'A', 'B', 'C', 'D', 'E', 'F', 'G'];
  var DEF_B = { E: { 'A*': 80, A: 70, B: 60, C: 50, D: 40, E: 30, F: 20, G: 10 }, C: { C: 60, D: 50, E: 40, F: 30, G: 20 } };   // placeholders, editable
  var PM = { 1: [40, 30], 2: [40, 30], 3: [80, 50], 4: [80, 50], 5: [40, 20], 6: [40, 20] };   // paper: [marks, weight %]
  var PN = { 1: 'Multiple Choice (Core)', 2: 'Multiple Choice (Extended)', 3: 'Theory (Core)', 4: 'Theory (Extended)', 5: 'Practical Test', 6: 'Alternative to Practical' };
  var SITS = [['FM', 'Feb/Mar (FM)'], ['MJ', 'May/Jun (MJ)'], ['ON', 'Oct/Nov (ON)']];
  var SITN = { FM: 'FM', MJ: 'MJ', ON: 'ON' };

  /* ---- starting outlines (CIE IGCSE 0625 / 0620 / 0610). Each student's list can be edited. ---- */
  var OUT = {
    physics: [['1 General physics', 'Length and time', 'Motion', 'Mass and weight', 'Density', 'Forces', 'Momentum', 'Energy, work and power', 'Pressure'], ['2 Thermal physics', 'Kinetic particle model of matter', 'Thermal properties and temperature', 'Transfer of thermal energy'], ['3 Waves', 'General properties of waves', 'Light', 'Electromagnetic spectrum', 'Sound'], ['4 Electricity and magnetism', 'Simple phenomena of magnetism', 'Electrical quantities', 'Electric circuits', 'Electrical safety', 'Electromagnetic effects'], ['5 Nuclear physics', 'The nuclear model of the atom', 'Radioactivity'], ['6 Space physics', 'Earth and the Solar System', 'Stars and the Universe']],
    chemistry: [['1 States of matter', 'Solids, liquids and gases', 'Diffusion'], ['2 Atoms, elements and compounds', 'Elements, compounds and mixtures', 'Atomic structure and the Periodic Table', 'Isotopes', 'Ions and ionic bonds', 'Simple molecules and covalent bonds', 'Giant covalent structures', 'Metallic bonding'], ['3 Stoichiometry', 'Formulae', 'Relative masses and the mole'], ['4 Electrochemistry', 'Electrolysis', 'Hydrogen-oxygen fuel cells'], ['5 Chemical energetics', 'Exothermic and endothermic reactions'], ['6 Chemical reactions', 'Physical and chemical changes', 'Rate of reaction', 'Reversible reactions and equilibrium', 'Redox'], ['7 Acids, bases and salts', 'Properties of acids and bases', 'Preparation of salts', 'Oxides'], ['8 The Periodic Table', 'Arrangement of elements', 'Group I', 'Group VII', 'Transition elements', 'Noble gases'], ['9 Metals', 'Properties of metals', 'Reactivity series', 'Corrosion', 'Alloys', 'Extraction of metals'], ['10 Chemistry of the environment', 'Water', 'Fertilisers', 'Air quality and climate'], ['11 Organic chemistry', 'Formulae and naming', 'Fuels', 'Alkanes', 'Alkenes', 'Alcohols', 'Polymers'], ['12 Experimental techniques and analysis', 'Experimental design', 'Acid-base titrations', 'Chromatography', 'Separation and purification', 'Identification of ions and gases']],
    biology: [['1 Characteristics and classification', 'Characteristics of living organisms', 'Classification'], ['2 Organisation of the organism', 'Cell structure', 'Size of specimens'], ['3 Movement into and out of cells', 'Diffusion', 'Osmosis', 'Active transport'], ['4 Biological molecules', 'Carbohydrates, fats and proteins', 'Food tests', 'Water'], ['5 Enzymes', 'Enzyme action', 'Factors affecting enzymes'], ['6 Plant nutrition', 'Photosynthesis', 'Leaf structure', 'Mineral requirements'], ['7 Human nutrition', 'Diet', 'Alimentary canal', 'Digestion', 'Absorption'], ['8 Transport in plants', 'Water uptake', 'Transport of water', 'Translocation'], ['9 Transport in animals', 'Circulatory systems', 'Heart', 'Blood vessels', 'Blood'], ['10 Diseases and immunity', 'Pathogens', 'Immunity'], ['11 Gas exchange in humans', 'Gas exchange'], ['12 Respiration', 'Aerobic and anaerobic respiration'], ['13 Excretion in humans', 'Excretion', 'Kidneys'], ['14 Coordination and response', 'Nervous control', 'Sense organs', 'Hormones', 'Homeostasis', 'Tropic responses'], ['15 Drugs', 'Medicinal and misused drugs'], ['16 Reproduction', 'Asexual reproduction', 'Sexual reproduction in plants', 'Sexual reproduction in humans'], ['17 Inheritance', 'Chromosomes, genes and proteins', 'Monohybrid inheritance'], ['18 Variation and selection', 'Variation', 'Natural selection'], ['19 Organisms and their environment', 'Energy flow', 'Food chains and webs', 'Nutrient cycles', 'Population size'], ['20 Human influences on ecosystems', 'Food supply', 'Habitat destruction', 'Pollution', 'Conservation'], ['21 Biotechnology and genetic modification', 'Biotechnology', 'Genetic modification']]
  };
  function outlineFor(subj) { var k = String(subj || '').toLowerCase(); return k.indexOf('phys') >= 0 ? OUT.physics : k.indexOf('chem') >= 0 ? OUT.chemistry : k.indexOf('bio') >= 0 ? OUT.biology : null; }

  /* ---- small helpers ---- */
  function pad(n) { return ('0' + n).slice(-2); }
  function ddmy(iso) { return iso ? iso.slice(8) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : ''; }
  function diffDays(a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000); }
  function stuOf(id) { return (S.students || []).filter(function (x) { return x.id === id; })[0]; }
  function eh(s) { return esc(s == null ? '' : s); }
  function activeStudents() { return (S.students || []).filter(function (s) { return typeof stState !== 'function' || stState(s) !== 'removed'; }).sort(function (a, b) { return a.name.localeCompare(b.name); }); }
  function rowOf(id) { return (S.portfolio || []).filter(function (r) { return r.studentId === id; })[0]; }
  function defP() { return { profile: { school: '', form: '', parent: '', phone: '', start: '', notes: '' }, goals: { initial: '', target: '', notes: '' }, tests: [], trk: { setup: 0, papers: [], tier: 'E', subj: 'Physics', years: [], items: {}, del: {} }, prog: {}, docs: [] }; }
  function get(sid) {
    var r = rowOf(sid), o = {}; try { o = JSON.parse(r && r.data || '{}') || {}; } catch (e) { }
    var d = defP(); Object.keys(d).forEach(function (k) { if (o[k] == null) o[k] = d[k]; });
    ['profile', 'goals'].forEach(function (k) { Object.keys(d[k]).forEach(function (f) { if (o[k][f] == null) o[k][f] = ''; }); });
    Object.keys(d.trk).forEach(function (k) { if (o.trk[k] == null) o.trk[k] = d.trk[k]; });
    return o;
  }
  function save(sid, o) {
    var js = JSON.stringify(o); S.portfolio = S.portfolio || [];
    var r = rowOf(sid); if (r) { r.data = js; r.updated = new Date().toISOString(); } else S.portfolio.push({ studentId: sid, data: js, updated: new Date().toISOString() });
    try { window.pending = window.pending.filter(function (q) { return !(q.action === 'savePortfolio' && q.p && q.p.studentId === sid); }); } catch (e) { }
    op('savePortfolio', { studentId: sid, data: js }); stash();
  }
  function cfg() { var r = rowOf('_cfg'), o = {}; try { o = JSON.parse(r && r.data || '{}') || {}; } catch (e) { } var b = JSON.parse(JSON.stringify(DEF_B)); ['E', 'C'].forEach(function (t) { if (o.b && o.b[t]) Object.keys(o.b[t]).forEach(function (g) { if (b[t][g] != null && isFinite(o.b[t][g])) b[t][g] = +o.b[t][g]; }); }); return b; }
  function saveCfg(b) { var js = JSON.stringify({ b: b }); S.portfolio = S.portfolio || []; var r = rowOf('_cfg'); if (r) r.data = js; else S.portfolio.push({ studentId: '_cfg', data: js, updated: '' }); op('savePortfolio', { studentId: '_cfg', data: js }); stash(); }

  /* ---- grades (see the grade calculation document) ---- */
  function gradeOf(pct, tier) {
    var b = cfg()[tier === 'C' ? 'C' : 'E'], i = tier === 'C' ? SCALE.indexOf('C') : 0;
    for (; i < SCALE.length; i++) { var g = SCALE[i]; if (b[g] != null && pct >= b[g]) return g; }
    return 'U';
  }
  function testPct(t) { return t.mark === '' || t.mark == null || !(+t.total > 0) ? null : Math.round(+t.mark / +t.total * 100); }
  function gcol(g) { return g === 'U' ? 'var(--red)' : (g === 'A*' || g === 'A' ? '#1F8F55' : 'inherit'); }
  function gbadge(g) { return g ? '<span class="badge" style="font-weight:600;color:' + gcol(g) + '">' + eh(g) + '</span>' : ''; }

  /* ---- paper tracker data ---- */
  function codesFor(t, sit) {
    var out = [];
    (t.papers || []).slice().sort().forEach(function (p) {
      if (sit === 'FM') out.push('P' + p + '2'); else for (var v = 1; v <= 4; v++) out.push('P' + p + v);
    });
    return out;
  }
  function rowsFor(t, y, sit) { return codesFor(t, sit).filter(function (c) { return !t.del[y + '|' + sit + '|' + c]; }); }
  function item(t, y, sit, c) { return t.items[y + '|' + sit + '|' + c] || {}; }
  function filled(it) { return it && it.m !== '' && it.m != null && isFinite(it.m); }
  function paperNo(c) { return +c.charAt(1); }
  function sitResult(t, y, sit) {   // whole-qualification grade for one sitting, only when the route is complete
    var route = t.tier === 'C' ? [1, 3] : [2, 4], pick = {}, rows = rowsFor(t, y, sit);
    rows.forEach(function (c) { var n = paperNo(c), it = item(t, y, sit, c); if (filled(it) && !pick[n]) pick[n] = it; });
    var pr = pick[5] ? 5 : (pick[6] ? 6 : 0); if (!pr) return null;
    var need = route.concat([pr]), pct = 0;
    for (var i = 0; i < need.length; i++) { var n = need[i]; if (!pick[n]) return null; pct += (+pick[n].m / PM[n][0]) * PM[n][1]; }
    return { pct: pct, grade: gradeOf(pct, t.tier) };
  }
  function trendPoints(t, n) {
    var pts = [];
    (t.years || []).forEach(function (y) { SITS.forEach(function (s) { rowsFor(t, y, s[0]).forEach(function (c) { if (paperNo(c) !== n) return; var it = item(t, y, s[0], c); if (filled(it)) pts.push({ v: Math.round(+it.m / PM[n][0] * 1000) / 10, d: it.d || '', q: it.q || 0, l: c + ' ' + SITN[s[0]] + ' ' + String(y).slice(2), full: c + ' ' + SITN[s[0]] + ' ' + y }); }); }); });
    pts.sort(function (a, b) { var A = a.d || '~', B = b.d || '~'; return A < B ? -1 : A > B ? 1 : a.q - b.q; });   // order the papers were DONE
    return pts;
  }
  function chart(pts, tier, color) {
    var W = 320, H = 150, L0 = 26, R0 = 8, T0 = 10, B0 = 30, w = W - L0 - R0, h = H - T0 - B0, n = pts.length;
    function X(i) { return L0 + (n < 2 ? w / 2 : i * w / (n - 1)); } function Y(v) { return T0 + (100 - v) / 100 * h; }
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;max-width:420px;height:auto" role="img" aria-label="Trend">';
    var b = cfg()[tier === 'C' ? 'C' : 'E'];
    [0, 25, 50, 75, 100].forEach(function (g) { s += '<line x1="' + L0 + '" x2="' + (W - R0) + '" y1="' + Y(g) + '" y2="' + Y(g) + '" stroke="currentColor" stroke-opacity=".12"/><text x="' + (L0 - 4) + '" y="' + (Y(g) + 3) + '" font-size="8" text-anchor="end" fill="currentColor" fill-opacity=".6">' + g + '</text>'; });
    Object.keys(b).forEach(function (g) { s += '<line x1="' + L0 + '" x2="' + (W - R0) + '" y1="' + Y(b[g]) + '" y2="' + Y(b[g]) + '" stroke="currentColor" stroke-opacity=".18" stroke-dasharray="2 3"/><text x="' + (W - R0 - 1) + '" y="' + (Y(b[g]) - 2) + '" font-size="7" text-anchor="end" fill="currentColor" fill-opacity=".5">' + g + '</text>'; });
    if (n > 1) s += '<polyline fill="none" stroke="' + color + '" stroke-width="2" points="' + pts.map(function (p, i) { return X(i) + ',' + Y(p.v); }).join(' ') + '"/>';
    var step = Math.ceil(n / 8);
    pts.forEach(function (p, i) { s += '<circle cx="' + X(i) + '" cy="' + Y(p.v) + '" r="3.5" fill="' + color + '"><title>' + eh(p.full + ': ' + p.v + '%') + '</title></circle>'; if (i % step === 0) s += '<text x="' + X(i) + '" y="' + (H - 16) + '" font-size="7" text-anchor="middle" fill="currentColor" fill-opacity=".7">' + eh(p.l) + '</text><text x="' + X(i) + '" y="' + (Y(p.v) - 6) + '" font-size="8" text-anchor="middle" fill="currentColor">' + Math.round(p.v) + '</text>'; });
    return s + '</svg>';
  }

  /* ---- progress notes ---- */
  function subjectsOf(st) { var a = String(st.subject || '').split(/[,/&]|\band\b/i).map(function (x) { return x.trim(); }).filter(Boolean); return a.length ? a : ['General']; }
  function progOf(P, subj) { P.prog = P.prog || {}; return (P.prog[subj] = P.prog[subj] || { blocks: [] }); }
  function progCount(pg) { var a = 0, b = 0; pg.blocks.forEach(function (bl) { bl.s.forEach(function (s) { b += 2; a += (s.c ? 1 : 0) + (s.w ? 1 : 0); }); }); return [a, b]; }

  /* ---- sections ---- */
  var ICON = { 'Profile': '👤', 'Goals': '🎯', 'Shareable report': '📤', 'Exams': '📝', 'Grades and test results': '📊', 'Past year paper tracker': '🏆', 'Progress notes': '✅', 'Attendance summary': '📅', 'Billing summary': '💳', 'Documents': '📁' };
  function card(title, body, act, noNum) {
    var col = ui.pf.col && ui.pf.col[title], k = String(title).replace(/'/g, '');
    return '<details class="pfsec"' + (col ? '' : ' open') + ' ontoggle="ui.pf.col=ui.pf.col||{};ui.pf.col[\'' + k + '\']=!this.open"><summary><span class="pfpill">' + (noNum ? '' : '<i>@@N@@</i>') + '<span aria-hidden="true">' + (ICON[title] || '') + '</span> ' + title + '</span><span class="pfact" onclick="event.stopPropagation()">' + (act || '') + '</span><span class="pfchev">⌄</span></summary><div class="pfbody">' + body + '</div></details>';
  }
  function btn(t, js, cls) { return '<button class="btn' + (cls ? ' ' + cls : '') + '" style="padding:4px 10px;font-size:13px" onclick="' + js + '">' + t + '</button>'; }
  function kv(k, v) { return v ? '<div style="margin:2px 0"><span class="sub">' + k + ':</span> ' + eh(v) + '</div>' : ''; }
  function upcomingExams(sid) { var t = todayISO(); return (window.examsAll ? examsAll() : []).filter(function (e) { return e.studentId === sid && e.date >= t; }); }

  function secProfile(sid, P, st) {
    var p = P.profile, any = !!(p.school || p.form || p.parent || p.phone || p.start || p.notes);
    var h = kv('Student', st.name) + kv('Syllabus', st.syllabus ? (typeof sitLabel === 'function' ? st.syllabus + ' ' + sitLabel(st) : st.syllabus) : '') + kv('Subject(s)', st.subject) + kv('Level / form', st.level || p.form) + kv('School', p.school) + kv('Parent / guardian', p.parent) + kv('Contact', p.phone) + kv('Tuition started', p.start ? ddmy(p.start) : '') + kv('Notes', p.notes);
    return { f: any, h: card('Profile', h || '<div class="sub">Nothing added yet.</div>', btn('Edit', 'pf.editProfile()')) };
  }
  function secGoals(sid, P) {
    var g = P.goals, any = !!(g.initial || g.target || g.notes);
    var latest = P.tests.map(function (t) { return { t: t, p: testPct(t) }; }).filter(function (x) { return x.p != null; }).sort(function (a, b) { return a.t.date < b.t.date ? -1 : 1; }).pop();
    var h = '<div class="pftiles"><div class="pft"><span>Initial grade</span><b>' + (g.initial ? eh(g.initial) : '–') + '</b></div><div class="pft"><span>Latest test</span><b>' + (latest ? gbadge(gradeOf(latest.p, P.trk.tier)) : '–') + '</b></div><div class="pft"><span>Target grade</span><b>' + (g.target ? eh(g.target) : '–') + '</b></div></div>' + kv('Goals', g.notes);
    var rep = '<div style="display:flex;flex-direction:column;gap:8px"><div class="sub">Make a summary for the parent: choose what goes in, then copy it as a message or download a PDF.</div><div>' + btn('Shareable report', 'pf.report()', 'pri') + '</div></div>';
    return { f: any, h: '<div class="pfrow">' + card('Goals', h, btn('Edit', 'pf.editGoals()')) + card('Shareable report', rep, '', 1) + '</div>' };
  }
  function secExams(sid, P) {
    var t = todayISO(), up = upcomingExams(sid), near = up.some(function (e) { return diffDays(t, e.date) <= 60; });
    var rows = up.map(function (e) { var d = diffDays(t, e.date); return '<tr><td class="mono">' + ddmy(e.date) + (e.time ? ' ' + eh(e.time) : '') + '</td><td>' + eh([e.board, e.level, e.subject].filter(Boolean).join(' ')) + (e.paper ? ' <span class="sub">' + eh(e.paper) + '</span>' : '') + '</td><td class="num">' + (d === 0 ? 'Today' : d + ' day' + (d === 1 ? '' : 's')) + '</td></tr>'; }).join('');
    var h = up.length ? '<div class="tw"><table><thead><tr><th>Date</th><th>Exam</th><th class="num">Countdown</th></tr></thead><tbody>' + rows + '</tbody></table></div>' + (near ? '' : '<div class="sub" style="margin-top:6px">The next exam is more than 60 days away, so this section sits lower until it gets closer.</div>') : '<div class="sub">No upcoming exams for this student.</div>';
    return { f: near, h: card('Exams', h, btn('Add exam', "window.examForm&&examForm('')") + btn('Open Exams tab', "go('exams')")) };
  }
  function secGrades(sid, P) {
    var tier = P.trk.tier, ts = P.tests.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var rows = ts.map(function (x) { var p = testPct(x); return '<tr style="cursor:pointer" onclick="pf.editTest(\'' + x.id + '\')"><td class="mono">' + ddmy(x.date) + '</td><td>' + eh(x.name) + '</td><td class="num mono">' + eh(x.mark) + ' / ' + eh(x.total) + '</td><td class="num">' + (p == null ? '–' : p + '%') + '</td><td>' + (p == null ? '' : gbadge(gradeOf(p, tier))) + '</td></tr>'; }).join('');
    var pts = ts.map(function (x) { var p = testPct(x); return p == null ? null : { v: p, l: ddmy(x.date).slice(0, 5), full: x.name }; }).filter(Boolean);
    var h = '<div class="sub" style="margin-bottom:6px">Grades use the ' + (tier === 'C' ? 'Core (C to G)' : 'Extended (A* to G)') + ' boundaries. Test percentages are rounded to a whole number. ' + btn('Boundaries', 'pf.bounds()') + '</div>'
      + (ts.length ? '<div class="tw"><table><thead><tr><th>Date</th><th>Test</th><th class="num">Mark</th><th class="num">%</th><th>Grade</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="sub">No tests yet.</div>')
      + (pts.length > 1 ? '<div style="margin-top:8px">' + chart(pts, tier, '#4F46C8') + '</div>' : '');
    return { f: ts.length > 0, h: card('Grades and test results', h, btn('Add test', 'pf.editTest()')) };
  }
  function secTracker(sid, P) {
    var t = P.trk, any = false, h = '';
    if (!t.setup) {
      h = '<div class="sub" style="margin-bottom:8px">Tick the papers this student sits. The app then makes a place to fill in the last five years plus this year.</div>' + btn('Set up tracker', 'pf.trkSetup()', 'pri');
      return { f: false, h: card('Past year paper tracker', h) };
    }
    Object.keys(t.items).forEach(function (k) { if (filled(t.items[k])) any = true; });
    var y = ui.pf.y, sit = ui.pf.sit, nav = '';
    if (y && (t.years || []).indexOf(+y) < 0 && (t.years || []).indexOf(y) < 0) { y = ui.pf.y = ''; sit = ui.pf.sit = ''; }
    if (!y) {
      nav = '<div class="sub" style="margin-bottom:6px">Press a year, then a sitting, then fill in the papers.</div><div style="display:flex;gap:8px;flex-wrap:wrap">' + (t.years || []).map(function (yy) {
        var tot = 0, got = 0; SITS.forEach(function (s) { rowsFor(t, yy, s[0]).forEach(function (c) { tot++; if (filled(item(t, yy, s[0], c))) got++; }); });
        return '<button class="btn" style="min-width:96px;display:flex;flex-direction:column;gap:2px;align-items:center" onclick="pf.openYear(' + yy + ')"><b style="font-size:16px">' + yy + '</b><span class="sub">' + got + ' / ' + tot + '</span></button>';
      }).join('') + (Math.max.apply(null, t.years.concat([0])) < +todayISO().slice(0, 4) + 1 ? btn('+ Add ' + (Math.max.apply(null, t.years) + 1), 'pf.addYear()') : '') + '</div>';
    } else if (!sit) {
      nav = '<div style="margin-bottom:8px">' + btn('‹ All years', 'pf.openYear(0)') + ' <b style="margin-left:6px">' + y + '</b></div><div style="display:flex;gap:8px;flex-wrap:wrap">' + SITS.map(function (s) {
        var rs = rowsFor(t, y, s[0]), got = rs.filter(function (c) { return filled(item(t, y, s[0], c)); }).length, r = sitResult(t, y, s[0]);
        return '<button class="btn" style="min-width:130px;display:flex;flex-direction:column;gap:2px;align-items:center" onclick="pf.openSit(\'' + s[0] + '\')"><b>' + s[1] + '</b><span class="sub">' + got + ' / ' + rs.length + (r ? ' · ' + r.grade : '') + '</span></button>';
      }).join('') + '</div>';
    } else {
      var rs = rowsFor(t, y, sit), removed = codesFor(t, sit).filter(function (c) { return t.del[y + '|' + sit + '|' + c]; });
      var trs = rs.map(function (c) {
        var n = paperNo(c), it = item(t, y, sit, c), p = filled(it) ? Math.round(+it.m / PM[n][0] * 100) : null, k = y + '|' + sit + '|' + c;
        return '<tr><td><b>' + c + '</b><div class="sub">Paper ' + n + '</div></td><td><input type="number" inputmode="decimal" min="0" max="' + PM[n][0] + '" step="0.5" style="width:70px" value="' + eh(it.m == null ? '' : it.m) + '" placeholder="/' + PM[n][0] + '" onchange="pf.setMark(\'' + k + '\',this)"></td><td><input type="date" style="width:140px" value="' + eh(it.d || '') + '" onchange="pf.setDone(\'' + k + '\',this.value)" title="Date the paper was done"></td><td class="num" id="pfp-' + c + '">' + (p == null ? '–' : p + '% ' + gbadge(gradeOf(p, t.tier))) + '</td><td>' + (/4$/.test(c) ? '<button class="btn" style="padding:2px 8px" onclick="pf.delRow(\'' + k + '\')" aria-label="Remove ' + c + '">✕</button>' : '') + '</td></tr>';
      }).join('');
      var r = sitResult(t, y, sit);
      nav = '<div style="margin-bottom:8px">' + btn('‹ ' + y, 'pf.openSit(\'\')') + ' <b style="margin-left:6px">' + y + ' · ' + SITS.filter(function (s) { return s[0] === sit; })[0][1] + '</b></div>'
        + '<div class="tw"><table><thead><tr><th>Paper</th><th>Mark</th><th>Date done</th><th class="num">Result</th><th></th></tr></thead><tbody>' + trs + '</tbody></table></div>'
        + '<div id="pfsr" style="margin-top:8px">' + sitLine(t, y, sit) + '</div>'
        + (removed.length ? '<div class="sub" style="margin-top:6px">Removed: ' + removed.join(', ') + ' ' + btn('Restore', 'pf.restore(\'' + y + '|' + sit + '\')') + '</div>' : '')
        + '<div class="hint">Not every year has the papers ending in 4, so those can be removed with ✕.</div>';
    }
    var charts = (t.papers || []).slice().sort().map(function (n) {
      var pts = trendPoints(t, n); if (!pts.length) return '';
      return '<div style="flex:1 1 300px"><div style="font-weight:600;margin-bottom:2px">Paper ' + n + ' <span class="sub">' + PN[n] + ' · in the order done</span></div>' + chart(pts, t.tier, ['', '#E8622C', '#4F46C8', '#C2377D', '#2E9D5B', '#0E7C86', '#8A6D00'][n]) + '</div>';
    }).join('');
    var meta = '<div class="sub" style="margin-bottom:8px">' + eh(t.subj) + ' · ' + (t.tier === 'C' ? 'Core' : 'Extended') + ' · Papers ' + t.papers.slice().sort().join(', ') + ' ' + btn('Change', 'pf.trkSetup()') + '</div>';
    return { f: any, h: card('Past year paper tracker', meta + nav + (charts ? '<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--bd)"><b>Trend by paper</b><div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:6px">' + charts + '</div></div>' : '')) };
  }
  function sitLine(t, y, sit) {
    var r = sitResult(t, y, sit); if (r) return 'Whole-qualification result for this sitting: <b>' + (Math.round(r.pct * 10) / 10) + '%</b> ' + gbadge(r.grade) + (t.tier === 'C' ? ' <span class="sub">(Core: C at most)</span>' : '');
    return '<span class="sub">The overall grade shows when the ' + (t.tier === 'C' ? '1, 3' : '2, 4') + ' and a practical (5 or 6) mark are all in.</span>';
  }
  function secProgress(sid, P, st) {
    var subs = subjectsOf(st), i = Math.min(ui.pf.sub || 0, subs.length - 1), subj = subs[i], pg = progOf(P, subj), c = progCount(pg), any = false;
    Object.keys(P.prog).forEach(function (k) { P.prog[k].blocks.forEach(function (b) { b.s.forEach(function (s) { if (s.c || s.w) any = true; }); }); });
    var h = '';
    if (subs.length > 1) h += '<div style="margin-bottom:8px"><select onchange="ui.pf.sub=this.selectedIndex;render()" aria-label="Subject">' + subs.map(function (x, k) { return '<option' + (k === i ? ' selected' : '') + '>' + eh(x) + '</option>'; }).join('') + '</select></div>';
    if (!pg.blocks.length) {
      h += '<div class="sub" style="margin-bottom:8px">No topics for ' + eh(subj) + ' yet.</div>' + (outlineFor(subj) ? btn('Load the ' + eh(subj) + ' syllabus outline', 'pf.loadOutline()', 'pri') + ' ' : '') + btn('+ Add block', 'pf.addBlock()');
    } else {
      h += '<div class="sub" style="margin-bottom:8px" id="pgt">' + c[0] + ' of ' + c[1] + ' ticks done (' + (c[1] ? Math.round(c[0] / c[1] * 100) : 0) + '%)</div>';
      h += pg.blocks.map(function (b) {
        var bc = b.s.reduce(function (a, s) { return a + (s.c ? 1 : 0) + (s.w ? 1 : 0); }, 0);
        return '<details style="border:1px solid var(--bd);border-radius:8px;margin-bottom:6px;padding:6px 10px"><summary style="cursor:pointer;display:flex;gap:8px;align-items:center"><b style="flex:1">' + eh(b.t) + '</b><span class="sub" id="pgb-' + b.id + '">' + bc + '/' + b.s.length * 2 + '</span></summary><div style="margin-top:6px">'
          + b.s.map(function (s) { return '<div style="display:flex;gap:12px;align-items:center;padding:4px 0;border-top:1px solid var(--bd);flex-wrap:wrap"><span style="flex:1 1 200px">' + eh(s.t) + '</span><label class="chk"><input type="checkbox"' + (s.c ? ' checked' : '') + ' onchange="pf.tick(\'' + b.id + '\',\'' + s.id + '\',\'c\',this.checked)"> Class</label><label class="chk"><input type="checkbox"' + (s.w ? ' checked' : '') + ' onchange="pf.tick(\'' + b.id + '\',\'' + s.id + '\',\'w\',this.checked)"> Worksheets</label><button class="btn" style="padding:1px 7px" onclick="pf.editSub(\'' + b.id + '\',\'' + s.id + '\')" aria-label="Edit">✎</button></div>'; }).join('')
          + '<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">' + btn('+ Sub-block', 'pf.addSub(\'' + b.id + '\')') + btn('Rename block', 'pf.renameBlock(\'' + b.id + '\')') + btn('Delete block', 'pf.delBlock(\'' + b.id + '\')', 'dng') + '</div></div></details>';
      }).join('') + '<div style="margin-top:6px">' + btn('+ Add block', 'pf.addBlock()') + '</div>';
    }
    return { f: any, h: card('Progress notes', h) };
  }
  function lessonsOf(sid) { return (S.lessons || []).filter(function (l) { return l.studentId === sid; }); }
  function secAttendance(sid) {
    var t = todayISO(), ls = lessonsOf(sid).filter(function (l) { return l.date <= t && (l.status === 'Present' || l.status === 'Cancelled'); });
    var pr = ls.filter(function (l) { return l.status === 'Present'; }), cx = ls.length - pr.length, hrs = pr.reduce(function (a, l) { return a + (+l.hours || 0); }, 0);
    var byM = {}; pr.forEach(function (l) { var m = String(l.date).slice(0, 7); byM[m] = (byM[m] || 0) + (+l.hours || 0); });
    var ms = Object.keys(byM).sort().slice(-6).reverse();
    var up = lessonsOf(sid).filter(function (l) { return l.date > t && l.status === 'Scheduled'; }).length;
    var pct = ls.length ? Math.round(pr.length / ls.length * 100) : 0, mx = Math.max.apply(null, [1].concat(ms.map(function (m) { return byM[m]; })));
    var bars = ms.slice().reverse().map(function (m) { return '<div class="pfbar" title="' + monthLabel(m) + ': ' + (Math.round(byM[m] * 100) / 100) + ' h"><i style="height:' + Math.max(4, Math.round(byM[m] / mx * 100)) + '%"></i><span>' + MONTHS[+m.slice(5) - 1].slice(0, 3) + '</span></div>'; }).join('');
    var h = '<div style="display:flex;gap:18px;flex-wrap:wrap;align-items:flex-end"><div><div class="pfbig">' + pct + '%</div><div class="sub">Present (' + pr.length + ' / ' + ls.length + ' classes)</div></div>' + (bars ? '<div class="pfbars">' + bars + '</div>' : '') + '</div>'
      + '<div class="pftiles" style="margin-top:10px"><div class="pft"><span>Hours</span><b>' + (Math.round(hrs * 100) / 100) + '</b></div><div class="pft"><span>Cancelled</span><b>' + cx + '</b></div><div class="pft"><span>Extra / replacement ahead</span><b>' + up + '</b></div></div>'
      + (ms.length ? '<div class="tw" style="margin-top:8px"><table><thead><tr><th>Month</th><th class="num">Hours</th></tr></thead><tbody>' + ms.map(function (m) { return '<tr><td>' + monthLabel(m) + '</td><td class="num mono">' + (Math.round(byM[m] * 100) / 100) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '');
    return { f: ls.length > 0, h: card('Attendance summary', h, btn('Open Attendance', "go('attendance')")) };
  }
  function secBilling(sid) {
    var ls = lessonsOf(sid).filter(function (l) { return billable(l); }), byM = {};
    ls.forEach(function (l) { var m = String(l.date).slice(0, 7), r = rateFor(sid, l.date); byM[m] = byM[m] || { h: 0, a: 0 }; byM[m].h += +l.hours || 0; byM[m].a += (+l.hours || 0) * (r || 0); });
    var ms = Object.keys(byM).sort().reverse().slice(0, 6), unpaid = Object.keys(byM).filter(function (m) { return !isPaid(sid, m); }).length;
    var owed = Object.keys(byM).filter(function (m) { return !isPaid(sid, m); }).reduce(function (a, m) { return a + byM[m].a; }, 0);
    var h = ms.length ? '<div style="margin-bottom:8px"><div class="sub">Outstanding balance</div><div class="pfbig">' + rm(owed) + '</div></div><div class="tw"><table><thead><tr><th>Month</th><th class="num">Hours</th><th class="num">Amount</th><th>Status</th></tr></thead><tbody>' + ms.map(function (m) { return '<tr><td>' + monthLabel(m) + '</td><td class="num mono">' + (Math.round(byM[m].h * 100) / 100) + '</td><td class="num mono">' + rm(byM[m].a) + '</td><td>' + (isPaid(sid, m) ? '<span class="badge b-p">Paid</span>' : '<span class="badge b-a">Unpaid</span>') + '</td></tr>'; }).join('') + '</tbody></table></div><div class="sub" style="margin-top:6px">' + unpaid + ' month' + (unpaid === 1 ? '' : 's') + ' not yet marked paid.</div>' : '<div class="sub">No billable classes yet.</div>';
    return { f: ls.length > 0, h: card('Billing summary', h, btn('Open Accounts', "go('accounts')")) };
  }
  function secDocs(sid, P) {
    var h = P.docs.length ? P.docs.map(function (d) { return '<div style="display:flex;gap:8px;align-items:center;padding:4px 0;border-top:1px solid var(--bd)"><a href="' + eh(d.url) + '" target="_blank" rel="noopener" style="flex:1;word-break:break-all">' + eh(d.name || d.url) + '</a><button class="btn" style="padding:1px 7px" onclick="pf.delDoc(\'' + d.id + '\')" aria-label="Remove">✕</button></div>'; }).join('') : '<div class="sub">No documents yet. Add a link to a file in Google Drive (reports, scripts, marked papers).</div>';
    return { f: P.docs.length > 0, h: card('Documents', h, btn('Add link', 'pf.addDoc()')) };
  }


  var st = document.createElement('style');
  st.textContent = '.pfhero{display:flex;gap:16px;flex-wrap:wrap;align-items:center;background:var(--panel);border:1px solid var(--bd);border-radius:16px;padding:16px;margin-bottom:14px;box-shadow:0 1px 6px rgba(15,76,92,.06)}'
  + '.pfav{width:64px;height:64px;border-radius:50%;background:var(--sun,#F7E9A0);color:var(--teal);display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700;flex:none}'
  + '.pfname{font-size:24px;font-weight:700;color:var(--teal)}.pfsyl{display:inline-block;background:#E9E6FB;color:#4F46C8;border-radius:8px;padding:1px 10px;font-size:12px;font-weight:600}'
  + '.pfid{flex:1 1 200px}.pfinfo{flex:1 1 200px;border-left:1px solid var(--bd);padding-left:16px;font-size:13px;line-height:1.7}'
  + '.pfkpi{display:flex;gap:8px;flex-wrap:wrap;width:100%}.pft{flex:1 1 90px;background:var(--panel2);border-radius:12px;padding:8px 12px;min-width:90px}.pft span{display:block;font-size:11.5px;color:var(--mut)}.pft b{font-size:20px;color:var(--teal)}.pft small{font-size:12px;font-weight:400;color:var(--mut)}'
  + '.pftiles{display:flex;gap:8px;flex-wrap:wrap}'
  + '.pfsec{margin:0 0 14px}.pfsec>summary{list-style:none;display:flex;align-items:center;gap:8px;cursor:pointer;margin-bottom:-14px;position:relative;z-index:1;padding-right:4px}.pfsec>summary::-webkit-details-marker{display:none}'
  + '.pfpill{background:var(--teal);color:#fff;border-radius:14px 14px 14px 4px;padding:7px 18px 7px 12px;font-weight:700;font-size:15px;display:inline-flex;gap:8px;align-items:center;box-shadow:0 2px 6px rgba(15,76,92,.25)}.pfpill i{font-style:normal;opacity:.85}'
  + '.pfact{margin-left:auto;display:flex;gap:6px;flex-wrap:wrap;margin-top:14px}.pfchev{color:var(--mut);font-size:20px;margin-top:14px;transition:transform .15s}.pfsec:not([open]) .pfchev{transform:rotate(-90deg)}'
  + '.pfbody{background:var(--panel);border:1px solid var(--bd);border-radius:16px;padding:26px 16px 14px;box-shadow:0 1px 6px rgba(15,76,92,.06)}.pfsec:not([open])>summary{margin-bottom:0}'
  + '.pfrow{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px}.pfrow .pfsec{margin:0 0 14px}'
  + '.pfbig{font-size:30px;font-weight:700;color:var(--teal);line-height:1.1}'
  + '.pfbars{display:flex;gap:5px;align-items:flex-end;height:64px;flex:1 1 160px;min-width:140px}.pfbar{flex:0 1 34px;display:flex;flex-direction:column;justify-content:flex-end;height:100%;align-items:center;font-size:9px;color:var(--mut)}.pfbar i{display:block;width:100%;max-width:26px;background:#2E9D5B;border-radius:3px 3px 0 0}'
  + '#pfroot .btn.pri{background:var(--teal);border-color:var(--teal)}';
  document.head.appendChild(st);
  /* ---- the page ---- */
  function hero(sid, P, st) {
    var t = todayISO(), ls = lessonsOf(sid).filter(function (l) { return l.date <= t && (l.status === 'Present' || l.status === 'Cancelled'); }), pr = ls.filter(function (l) { return l.status === 'Present'; }).length;
    var latest = P.tests.map(function (x) { return { x: x, p: testPct(x) }; }).filter(function (q) { return q.p != null; }).sort(function (a, b) { return a.x.date < b.x.date ? -1 : 1; }).pop();
    var tot = 0, got = 0; Object.keys(P.prog).forEach(function (k) { var c = progCount(P.prog[k]); got += c[0]; tot += c[1]; });
    var up = upcomingExams(sid)[0], ini = st.name.split(/\s+/).map(function (w) { return w.charAt(0); }).slice(0, 2).join('').toUpperCase(), p = P.profile;
    var info = [p.phone && '📞 ' + eh(p.phone), p.school && '🏫 ' + eh(p.school), p.parent && '👪 ' + eh(p.parent), p.start && '🗓 Since ' + ddmy(p.start)].filter(Boolean).join('</div><div>');
    return '<div class="pfhero"><div class="pfid"><div class="pfname">' + eh(st.name) + '</div><div>' + (st.syllabus ? '<span class="pfsyl">' + eh(st.syllabus) + '</span> ' : '') + '<span class="sub">' + eh([st.subject, st.level || p.form].filter(Boolean).join(' · ')) + '</span></div></div>' + (info ? '<div class="pfinfo"><div>' + info + '</div></div>' : '')
      + '<div class="pfkpi"><div class="pft"><span>Latest test</span><b>' + (latest ? gbadge(gradeOf(latest.p, P.trk.tier)) + ' <small>' + latest.p + '%</small>' : '–') + '</b></div><div class="pft"><span>Target</span><b>' + (P.goals.target ? eh(P.goals.target) : '–') + '</b></div><div class="pft"><span>Attendance</span><b>' + (ls.length ? Math.round(pr / ls.length * 100) + '%' : '–') + '</b></div><div class="pft"><span>Syllabus</span><b>' + (tot ? Math.round(got / tot * 100) + '%' : '–') + '</b></div><div class="pft"><span>Next exam</span><b>' + (up ? diffDays(t, up.date) + ' d' : '–') + '</b></div></div></div>';
  }
  function body(sid) {
    var st = stuOf(sid); if (!st) return '';
    var P = get(sid);
    var secs = [secProfile(sid, P, st), secGoals(sid, P), secExams(sid, P), secGrades(sid, P), secTracker(sid, P), secProgress(sid, P, st), secAttendance(sid), secBilling(sid), secDocs(sid, P)];
    var n = 0;
    return hero(sid, P, st) + secs.filter(function (s) { return s.f; }).concat(secs.filter(function (s) { return !s.f; })).map(function (s) { return s.h.replace(/@@N@@/g, function () { return pad(++n); }); }).join('');
  }
  function tabs() { var a = ui.stTab === 'pf'; return '<div style="display:flex;gap:8px;margin-bottom:12px"><button class="btn' + (a ? '' : ' pri') + '" onclick="ui.stTab=\'list\';render()">Students</button><button class="btn' + (a ? ' pri' : '') + '" onclick="ui.stTab=\'pf\';render()">Portfolio</button></div>'; }
  var prevStudents = PAGES.students;
  PAGES.students = function () {
    if (ui.stTab !== 'pf') return tabs() + prevStudents();
    var list = activeStudents().filter(function (s) { return typeof isActive !== 'function' || isActive(s) || s.id === ui.pf.sid; });
    if (!ui.pf.sid || !stuOf(ui.pf.sid)) ui.pf.sid = list.length ? list[0].id : '';
    return tabs() + '<div class="head"><h1>Student portfolio</h1><span>' + (list.length ? '<select onchange="ui.pf.sid=this.value;ui.pf.y=\'\';ui.pf.sit=\'\';ui.pf.sub=0;render()" aria-label="Student">' + list.map(function (s) { return '<option value="' + s.id + '"' + (s.id === ui.pf.sid ? ' selected' : '') + '>' + eh(s.name) + '</option>'; }).join('') + '</select>' : '') + '</span></div>'
      + (ui.pf.sid ? '<div id="pfroot">' + body(ui.pf.sid) + '</div>' : '<div class="card empty">Add a student first.</div>');
  };

  /* ---- actions ---- */
  function field(id, label, val, type, extra) { return '<div><label>' + label + '</label><input id="' + id + '" type="' + (type || 'text') + '" value="' + eh(val) + '" ' + (extra || '') + '></div>'; }
  function V(id) { return ($(id).value || '').trim(); }
  function mut(fn) { var sid = ui.pf.sid, P = get(sid); fn(P); save(sid, P); }
  var P_ = window.pf = {};
  P_.editProfile = function () {
    var p = get(ui.pf.sid).profile;
    openDrawer('Profile', field('pfS', 'School', p.school) + field('pfF', 'Form / year', p.form) + field('pfP', 'Parent / guardian', p.parent) + field('pfT', 'Contact number', p.phone, 'tel') + field('pfD', 'Tuition started', p.start, 'date') + '<div><label>Notes (strengths, things to watch)</label><textarea id="pfN" style="min-height:90px">' + eh(p.notes) + '</textarea></div>',
      '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="pf.saveProfile()">Save</button>');
  };
  P_.saveProfile = function () { mut(function (P) { P.profile = { school: V('pfS'), form: V('pfF'), parent: V('pfP'), phone: V('pfT'), start: V('pfD'), notes: V('pfN') }; }); closeDrawer(); render(); };
  P_.editGoals = function () {
    var g = get(ui.pf.sid).goals, dl = '<datalist id="pfG">' + SCALE.concat(['U']).map(function (x) { return '<option value="' + x + '">'; }).join('') + '</datalist>';
    openDrawer('Goals', '<div class="row2"><div><label>Initial grade (at the start of tuition)</label><input id="pfI" list="pfG" value="' + eh(g.initial) + '" placeholder="e.g. D"></div><div><label>Target grade</label><input id="pfTg" list="pfG" value="' + eh(g.target) + '" placeholder="e.g. A"></div></div>' + dl + '<div><label>Goals and notes</label><textarea id="pfGn" style="min-height:90px">' + eh(g.notes) + '</textarea></div>',
      '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="pf.saveGoals()">Save</button>');
  };
  P_.saveGoals = function () { mut(function (P) { P.goals = { initial: V('pfI'), target: V('pfTg'), notes: V('pfGn') }; }); closeDrawer(); render(); };
  P_.editTest = function (id) {
    var t = id ? get(ui.pf.sid).tests.filter(function (x) { return x.id === id; })[0] : { name: '', date: todayISO(), mark: '', total: '' };
    openDrawer(id ? 'Edit test' : 'Add test', field('pfTn', 'Test name', t.name) + '<div class="row2">' + field('pfTd', 'Date', t.date, 'date') + '<div></div></div><div class="row2">' + field('pfTm', 'Mark', t.mark, 'number', 'step="0.5" min="0" inputmode="decimal"') + field('pfTt', 'Out of', t.total, 'number', 'step="0.5" min="1" inputmode="decimal"') + '</div>',
      (id ? '<button class="btn dng" onclick="pf.delTest(\'' + id + '\')">Delete</button>' : '') + '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="pf.saveTest(\'' + (id || '') + '\')">Save</button>');
  };
  P_.saveTest = function (id) {
    var o = { id: id || uid(), name: V('pfTn'), date: V('pfTd'), mark: V('pfTm'), total: V('pfTt') };
    if (!o.name || !o.date) { toast('Add the test name and date.', true); return; }
    if (o.mark !== '' && (!(+o.total > 0) || +o.mark < 0 || +o.mark > +o.total)) { toast('The mark must be between 0 and the total.', true); return; }
    mut(function (P) { var i = P.tests.findIndex(function (x) { return x.id === o.id; }); if (i < 0) P.tests.push(o); else P.tests[i] = o; }); closeDrawer(); render();
  };
  P_.delTest = function (id) { confirmBox('Delete this test?', '<div class="sub">This cannot be undone.</div>', 'Delete').then(function (ok) { if (!ok) return; mut(function (P) { P.tests = P.tests.filter(function (x) { return x.id !== id; }); }); closeDrawer(); render(); }); };
  P_.bounds = function () {
    var b = cfg(), h = '<div class="hint">These are placeholder percentages, not Cambridge\'s official boundaries. Change them to the figures you want to use. A student exactly on a boundary gets that grade.</div>';
    [['E', 'Extended (A* to G)'], ['C', 'Core (C to G, never above C)']].forEach(function (x) { h += '<div class="sec"><h4>' + x[1] + '</h4><div style="display:flex;gap:8px;flex-wrap:wrap">' + Object.keys(b[x[0]]).map(function (g) { return '<div style="width:70px"><label>' + g + '</label><input type="number" id="pfB' + x[0] + g.replace('*', 's') + '" value="' + b[x[0]][g] + '" min="0" max="100"></div>'; }).join('') + '</div></div>'; });
    openDrawer('Grade boundaries (minimum %)', h, '<button class="btn" onclick="pf.resetBounds()">Reset</button><span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="pf.saveBounds()">Save</button>');
  };
  P_.saveBounds = function () { var b = cfg(); ['E', 'C'].forEach(function (t) { Object.keys(b[t]).forEach(function (g) { var v = +$('pfB' + t + g.replace('*', 's')).value; if (isFinite(v)) b[t][g] = v; }); }); saveCfg(b); closeDrawer(); render(); };
  P_.resetBounds = function () { saveCfg(DEF_B); closeDrawer(); render(); };

  /* tracker */
  P_.trkSetup = function () {
    var t = get(ui.pf.sid).trk;
    openDrawer(t.setup ? 'Change papers' : 'Set up the paper tracker',
      '<div><label>Subject</label><select id="pfSub">' + ['Physics', 'Biology', 'Chemistry'].map(function (x) { return '<option' + (t.subj === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div>'
      + '<div><label>Tier</label><select id="pfTier"><option value="E"' + (t.tier === 'C' ? '' : ' selected') + '>Extended (A* to G): papers 2, 4 and 5 or 6</option><option value="C"' + (t.tier === 'C' ? ' selected' : '') + '>Core (C to G): papers 1, 3 and 5 or 6</option></select></div>'
      + '<div><label>Papers this student sits</label><div class="days">' + [1, 2, 3, 4, 5, 6].map(function (n) { return '<label class="chk day"><input type="checkbox" class="pfPp" value="' + n + '"' + (t.papers.indexOf(n) >= 0 ? ' checked' : '') + '> Paper ' + n + '</label>'; }).join('') + '</div></div>'
      + '<div class="hint">Feb/March sittings get the “2” papers only (for example P22, P42, P62). May/June and Oct/Nov get every version of each ticked paper (for example P21 to P24). ' + (t.setup ? 'Marks already entered are kept.' : '') + '</div>',
      '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="pf.trkSave()">' + (t.setup ? 'Save' : 'Create') + '</button>');
  };
  P_.trkSave = function () {
    var ps = Array.prototype.slice.call(document.querySelectorAll('.pfPp')).filter(function (c) { return c.checked; }).map(function (c) { return +c.value; });
    if (!ps.length) { toast('Tick at least one paper.', true); return; }
    mut(function (P) { var t = P.trk; t.papers = ps; t.subj = $('pfSub').value; t.tier = $('pfTier').value; if (!t.setup) { var cy = +todayISO().slice(0, 4); t.years = []; for (var y = cy - 5; y <= cy; y++) t.years.push(y); } t.setup = 1; });
    ui.pf.y = ''; ui.pf.sit = ''; closeDrawer(); render();
  };
  P_.addYear = function () { mut(function (P) { P.trk.years.push(Math.max.apply(null, P.trk.years) + 1); }); render(); };
  P_.openYear = function (y) { ui.pf.y = y || ''; ui.pf.sit = ''; render(); };
  P_.openSit = function (s) { ui.pf.sit = s || ''; render(); };
  var seq = Date.now();
  P_.setMark = function (k, el) {
    var c = k.split('|')[2], n = paperNo(c), v = el.value.trim();
    if (v !== '' && (!isFinite(v) || +v < 0 || +v > PM[n][0])) { toast('The mark must be between 0 and ' + PM[n][0] + '.', true); el.value = ''; v = ''; }
    mut(function (P) { var it = P.trk.items[k] = P.trk.items[k] || {}; it.m = v === '' ? '' : +v; if (!it.q) it.q = ++seq; if (v === '' && !it.d) delete P.trk.items[k]; });
    var t = get(ui.pf.sid).trk, p = v === '' ? null : Math.round(+v / PM[n][0] * 100), cell = $('pfp-' + c);
    if (cell) cell.innerHTML = p == null ? '–' : p + '% ' + gbadge(gradeOf(p, t.tier));
    var sr = $('pfsr'); if (sr) sr.innerHTML = sitLine(t, ui.pf.y, ui.pf.sit);
  };
  P_.setDone = function (k, v) { mut(function (P) { var it = P.trk.items[k] = P.trk.items[k] || {}; it.d = v; if (!it.q) it.q = ++seq; }); };
  P_.delRow = function (k) { confirmBox('Remove ' + k.split('|')[2] + '?', '<div class="sub">This paper is taken off the list for this sitting. Any mark entered is kept and can be restored.</div>', 'Remove').then(function (ok) { if (!ok) return; mut(function (P) { P.trk.del[k] = 1; }); render(); }); };
  P_.restore = function (ys) { mut(function (P) { Object.keys(P.trk.del).forEach(function (k) { if (k.indexOf(ys + '|') === 0) delete P.trk.del[k]; }); }); render(); };

  /* progress notes */
  function curSub() { var st = stuOf(ui.pf.sid), s = subjectsOf(st); return s[Math.min(ui.pf.sub || 0, s.length - 1)]; }
  function ask(title, label, val, cb) { window._pfCb = cb; openDrawer(title, '<div><label>' + label + '</label><input id="pfAsk" value="' + eh(val || '') + '" onkeydown="if(event.key===\'Enter\')pf.askOk()"></div>', '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="pf.askOk()">Save</button>'); setTimeout(function () { var e = $('pfAsk'); if (e) e.focus(); }, 80); }
  P_.askOk = function () { var v = V('pfAsk'); if (!v) { toast('Type a name.', true); return; } var cb = window._pfCb; closeDrawer(); if (cb) cb(v); render(); };
  P_.loadOutline = function () { var sj = curSub(), o = outlineFor(sj); mut(function (P) { var pg = progOf(P, sj); pg.blocks = o.map(function (b) { return { id: uid(), t: b[0], s: b.slice(1).map(function (x) { return { id: uid(), t: x, c: 0, w: 0 }; }) }; }); }); render(); };
  P_.tick = function (bid, sid2, f, on) {
    var sj = curSub(), tot;
    mut(function (P) { var pg = progOf(P, sj), b = pg.blocks.filter(function (x) { return x.id === bid; })[0], s = b && b.s.filter(function (x) { return x.id === sid2; })[0]; if (s) s[f] = on ? 1 : 0; });
    var pg = progOf(get(ui.pf.sid), sj), b = pg.blocks.filter(function (x) { return x.id === bid; })[0], c = progCount(pg);
    var e = $('pgb-' + bid); if (e && b) e.textContent = b.s.reduce(function (a, s) { return a + (s.c ? 1 : 0) + (s.w ? 1 : 0); }, 0) + '/' + b.s.length * 2;
    var t = $('pgt'); if (t) t.textContent = c[0] + ' of ' + c[1] + ' ticks done (' + (c[1] ? Math.round(c[0] / c[1] * 100) : 0) + '%)';
  };
  P_.addBlock = function () { var sj = curSub(); ask('Add block', 'Block name (for example 7 Waves)', '', function (v) { mut(function (P) { progOf(P, sj).blocks.push({ id: uid(), t: v, s: [] }); }); }); };
  P_.renameBlock = function (bid) { var sj = curSub(); ask('Rename block', 'Block name', progOf(get(ui.pf.sid), sj).blocks.filter(function (b) { return b.id === bid; })[0].t, function (v) { mut(function (P) { progOf(P, sj).blocks.filter(function (b) { return b.id === bid; })[0].t = v; }); }); };
  P_.delBlock = function (bid) { var sj = curSub(); confirmBox('Delete this block?', '<div class="sub">The block and its sub-blocks are removed.</div>', 'Delete').then(function (ok) { if (!ok) return; mut(function (P) { var pg = progOf(P, sj); pg.blocks = pg.blocks.filter(function (b) { return b.id !== bid; }); }); render(); }); };
  P_.addSub = function (bid) { var sj = curSub(); ask('Add sub-block', 'Sub-block name', '', function (v) { mut(function (P) { progOf(P, sj).blocks.filter(function (b) { return b.id === bid; })[0].s.push({ id: uid(), t: v, c: 0, w: 0 }); }); }); };
  P_.editSub = function (bid, sid2) {
    var sj = curSub(), b = progOf(get(ui.pf.sid), sj).blocks.filter(function (x) { return x.id === bid; })[0], s = b.s.filter(function (x) { return x.id === sid2; })[0]; window._pfCb = function (v) { mut(function (P) { progOf(P, sj).blocks.filter(function (x) { return x.id === bid; })[0].s.filter(function (x) { return x.id === sid2; })[0].t = v; }); };
    openDrawer('Edit sub-block', '<div><label>Sub-block name</label><input id="pfAsk" value="' + eh(s.t) + '"></div>', '<button class="btn dng" onclick="pf.delSub(\'' + bid + '\',\'' + sid2 + '\')">Delete</button><span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="pf.askOk()">Save</button>');
  };
  P_.delSub = function (bid, sid2) { var sj = curSub(); closeDrawer(); mut(function (P) { var b = progOf(P, sj).blocks.filter(function (x) { return x.id === bid; })[0]; b.s = b.s.filter(function (x) { return x.id !== sid2; }); }); render(); };

  /* documents (links to files kept in Google Drive) */
  P_.addDoc = function () { openDrawer('Add document link', field('pfDn', 'Name', '') + field('pfDu', 'Link (Google Drive or any web address)', '', 'url', 'placeholder="https://"'), '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="pf.saveDoc()">Add</button>'); };
  P_.saveDoc = function () { var u = V('pfDu'); if (!/^https?:\/\//i.test(u)) { toast('The link must start with http:// or https://', true); return; } mut(function (P) { P.docs.push({ id: uid(), name: V('pfDn') || u, url: u }); }); closeDrawer(); render(); };
  P_.delDoc = function (id) { mut(function (P) { P.docs = P.docs.filter(function (d) { return d.id !== id; }); }); render(); };

  /* ---- shareable report (text for WhatsApp, or PDF). Billing and documents are off by default. ---- */
  var RO = [['prof', 'Profile', 1], ['goals', 'Goals and grades', 1], ['trk', 'Past year papers', 1], ['prog', 'Syllabus progress', 1], ['ex', 'Upcoming exams', 1], ['att', 'Attendance', 1], ['bill', 'Billing (private, off unless you tick it)', 0]];
  P_.report = function () {
    openDrawer('Shareable report', '<div class="hint">Choose what the parent will see.</div>' + RO.map(function (r) { return '<label class="chk" style="margin:6px 0"><input type="checkbox" class="pfRo" value="' + r[0] + '"' + (r[2] ? ' checked' : '') + '> ' + r[1] + '</label>'; }).join(''),
      '<button class="btn" onclick="pf.repCopy()">Copy as message</button><button class="btn" onclick="pf.repWa()">WhatsApp</button><span style="flex:1"></span><button class="btn pri" onclick="pf.repPdf()">Download PDF</button>');
  };
  function picks() { var o = {}; Array.prototype.slice.call(document.querySelectorAll('.pfRo')).forEach(function (c) { o[c.value] = c.checked; }); return o; }
  function reportData(sid, o) {
    var st = stuOf(sid), P = get(sid), t = P.trk, sec = [], today = todayISO();
    if (o.prof) sec.push({ h: 'Student', l: [st.name + (st.syllabus ? ' · ' + st.syllabus : '') + (st.subject ? ' · ' + st.subject : '')].concat(P.profile.school ? ['School: ' + P.profile.school] : [], P.profile.start ? ['Tuition started: ' + ddmy(P.profile.start)] : []) });
    if (o.goals) {
      var l = []; if (P.goals.initial) l.push('Initial grade: ' + P.goals.initial); if (P.goals.target) l.push('Target grade: ' + P.goals.target); if (P.goals.notes) l.push(P.goals.notes);
      P.tests.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (x) { var p = testPct(x); if (p != null) l.push(ddmy(x.date) + ' ' + x.name + ': ' + x.mark + '/' + x.total + ' (' + p + '%, grade ' + gradeOf(p, t.tier) + ')'); });
      if (l.length) sec.push({ h: 'Goals and test results', l: l });
    }
    if (o.trk && t.setup) {
      var l2 = []; (t.years || []).forEach(function (y) { SITS.forEach(function (s) { var r = sitResult(t, y, s[0]); if (r) l2.push(y + ' ' + s[0] + ': ' + (Math.round(r.pct * 10) / 10) + '% (grade ' + r.grade + ')'); }); });
      (t.papers || []).slice().sort().forEach(function (n) { var pts = trendPoints(t, n); if (pts.length) l2.push('Paper ' + n + ' in the order done: ' + pts.map(function (p) { return Math.round(p.v) + '%'; }).join(' → ')); });
      if (l2.length) sec.push({ h: 'Past year papers', l: l2 });
    }
    if (o.prog) { var l3 = []; subjectsOf(st).forEach(function (sj) { var pg = P.prog[sj]; if (pg && pg.blocks.length) { var c = progCount(pg); l3.push(sj + ': ' + (c[1] ? Math.round(c[0] / c[1] * 100) : 0) + '% of class and worksheet ticks done'); pg.blocks.forEach(function (b) { var n = b.s.reduce(function (a, s) { return a + (s.c ? 1 : 0) + (s.w ? 1 : 0); }, 0); if (n) l3.push('  ' + b.t + ': ' + n + '/' + b.s.length * 2); }); } }); if (l3.length) sec.push({ h: 'Syllabus progress', l: l3 }); }
    if (o.ex) { var up = upcomingExams(sid); if (up.length) sec.push({ h: 'Upcoming exams', l: up.map(function (e) { return ddmy(e.date) + (e.time ? ' ' + e.time : '') + ' ' + [e.board, e.level, e.subject].filter(Boolean).join(' ') + (e.paper ? ' (' + e.paper + ')' : '') + ' · ' + diffDays(today, e.date) + ' days'; }) }); }
    if (o.att) { var ls = lessonsOf(sid).filter(function (x) { return x.date <= today && x.status === 'Present'; }), hrs = ls.reduce(function (a, x) { return a + (+x.hours || 0); }, 0); sec.push({ h: 'Attendance', l: [ls.length + ' classes attended, ' + (Math.round(hrs * 100) / 100) + ' hours'] }); }
    if (o.bill) { var by = {}; lessonsOf(sid).filter(billable).forEach(function (x) { var m = String(x.date).slice(0, 7); by[m] = (by[m] || 0) + (+x.hours || 0) * (rateFor(sid, x.date) || 0); }); sec.push({ h: 'Billing', l: Object.keys(by).sort().reverse().slice(0, 6).map(function (m) { return monthLabel(m) + ': ' + rm(by[m]) + (isPaid(sid, m) ? ' (paid)' : ' (unpaid)'); }) }); }
    return { name: st.name, sec: sec };
  }
  function repText(d) { return ['*Progress report: ' + d.name + '*', ddmy(todayISO())].concat(d.sec.reduce(function (a, s) { return a.concat([''], ['*' + s.h + '*'], s.l); }, [])).join('\n'); }
  P_.repCopy = function () {
    var tx = repText(reportData(ui.pf.sid, picks()));
    function done() { toast('Report copied. Paste it into your message.'); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(tx).then(done, function () { fb(); }); else fb();
    function fb() { var a = document.createElement('textarea'); a.value = tx; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Could not copy.', true); } a.remove(); }
  };
  P_.repWa = function () { window.open('https://wa.me/?text=' + encodeURIComponent(repText(reportData(ui.pf.sid, picks()))), '_blank'); };
  P_.repPdf = async function () {
    try {
      var d = reportData(ui.pf.sid, picks()), R = new L.Report({ title: 'Progress report', subtitle: d.name, right: 'Generated ' + dmy(todayISO()), footer: 'Student Desk' });
      d.sec.forEach(function (s) { R.space(6); R.heading(s.h, { size: 12 }); s.l.forEach(function (x) { R.para(x, { size: 10 }); }); });
      await L.saveBlob(L.safeName('Progress report ' + d.name + ' ' + todayISO()) + '.pdf', R.finish().blob()); toast('Report ready');
    } catch (x) { toast(x.message || String(x), true); }
  };
})();
