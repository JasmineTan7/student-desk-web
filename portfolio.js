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
  function baseId(id) { return String(id).split('::')[0]; }
  function subjKeyOf(id) { return String(id).split('::')[1] || ''; }
  function isSubId(id) { return String(id).indexOf('::') > 0; }
  function isGrpId(id) { return String(id).indexOf('_g:') === 0; }
  function slotsOf(st) { return typeof slotMap === 'function' ? slotMap(st) : {}; }
  function slotVals2(sf) { var o = []; Object.keys(sf).forEach(function (d) { segsOf(sf[d]).forEach(function (x) { o.push(x.v); }); }); return o; }
  function hasSubSlots(st) { return slotVals2(slotsOf(st)).some(function (v) { return /^s:/.test(v); }); }
  function subjTabs(st) {   // subject folder tabs: the subjects of a student who is not only in group classes
    if (!st) return [];
    var subs = typeof subjects === 'function' ? subjects(st) : subjectsOf(st), sf = slotsOf(st), seen = {}, out;
    if (hasSubSlots(st)) { var used = {}; slotVals2(sf).forEach(function (v) { if (/^s:/.test(v)) used[v.slice(2).toLowerCase()] = 1; }); out = subs.filter(function (x) { return used[x.toLowerCase()]; }); }
    else out = gKeys(st).length ? [] : subs;
    return out.filter(function (x) { var k = x.toLowerCase(); if (seen[k]) return false; seen[k] = 1; return true; });
  }
  function lessonSubj(st, l) {   // which subject a lesson belongs to, from the time slot of its weekday; added classes go to the first subject
    var sf = slotsOf(st), d = l.date;
    var m = /^Replacement class for (\d\d)\/(\d\d)/.exec(l.note || ''); if (l.extra && m) d = String(l.date).slice(0, 4) + '-' + m[2] + '-' + m[1];
    var v = sf[dowOf(d)]; if (v && /^s:/.test(v)) return v.slice(2).toLowerCase(); if (v && /^g:/.test(v) && !l.extra) return '\u0000group';
    var t = subjTabs(st); return t.length ? t[0].toLowerCase() : '';
  }
  function lessonGrp(st, l) {   // which group class a lesson belongs to, from the time slot of its weekday
    var sf = slotsOf(st), d = l.date, m = /^Replacement class for (\d\d)\/(\d\d)/.exec(l.note || ''); if (l.extra && m) d = String(l.date).slice(0, 4) + '-' + m[2] + '-' + m[1];
    var v = sf[dowOf(d)]; if (v && /^g:/.test(v)) return v.slice(2).toLowerCase(); return l.extra ? (gKeys(st)[0] || '') : '';
  }
  function stuOf(id) {
    if (isSubId(id) && !isGrpId(id)) { var b = stuOf(baseId(id)), k = subjKeyOf(id); if (!b) return undefined; var nm = subjTabs(b).concat(typeof subjects === 'function' ? subjects(b) : []).filter(function (x) { return x.toLowerCase() === k; })[0] || k; return Object.assign({}, b, { id: id, subject: nm, board: window.boardOf ? boardOf(b, nm) : b.board }); }
    if (isGrpId(id)) return grpStu(String(id).slice(3));
    var raw = (S.students || []).filter(function (x) { return x.id === id; })[0], one = raw && subjectsOf(raw);
    if (raw && one.length === 1 && window.boardOf && boardOf(raw, one[0]) !== (raw.board || '')) return Object.assign({}, raw, { board: boardOf(raw, one[0]) });   // one subject with its own board
    return raw;
  }
  function grpMembers(k) { return activeStudents().filter(function (x) { return gKeys(x).indexOf(k) >= 0; }).sort(byName); }
  function grpStu(k) {   // a stand-in "student" for the whole class: the first member's board and level, the class name, the class subject
    var ms = grpMembers(k); if (!ms.length) return undefined;
    var nm = groupsOf(ms[0]).filter(function (g) { return g.toLowerCase() === k; })[0] || k, subs = [];
    ms.forEach(function (m) { subjectsOf(m).forEach(function (s) { if (subs.indexOf(s) < 0) subs.push(s); }); });
    var hit = subs.filter(function (s) { return nm.toLowerCase().indexOf(s.toLowerCase()) >= 0; });
    return Object.assign({}, ms[0], { id: '_g:' + k, name: nm, subject: (hit.length ? hit : subs).join(', ') });
  }
  function eh(s) { return esc(s == null ? '' : s); }
  function activeStudents() { return (S.students || []).filter(function (s) { return typeof stState !== 'function' || stState(s) !== 'removed'; }).sort(function (a, b) { return a.name.localeCompare(b.name); }); }
  /* every student taking an exam: its owner plus each student who ticked it in Select Exams */
  window.examTakers = function (e) {
    var out = e.studentId ? [e.studentId] : [];
    (S.portfolio || []).forEach(function (r) {
      var id = r.studentId; if (!id || id.indexOf('::') >= 0 || id.indexOf('_') === 0 || out.indexOf(id) >= 0) return;
      var o = {}; try { o = JSON.parse(r.data || '{}') || {}; } catch (x) { }
      if ((o.examSel || []).indexOf(e.id) >= 0) out.push(id);
    });
    return out;
  };
  function rowOf(id) { return (S.portfolio || []).filter(function (r) { return r.studentId === id; })[0]; }
  function defP() { return { examSel: [], layout: { hidden: [], order: [] }, tier: '', profile: { school: '', form: '', parent: '', phone: '', start: '', notes: '' }, goals: { initial: '', target: '', notes: '' }, tests: [], trk: { setup: 0, papers: [], tier: 'E', subj: 'Physics', years: [], items: {}, del: {}, th: {}, spec: null }, prog: {}, docs: [], sylBy: {} }; }
  function get(sid) {
    var r = rowOf(sid), o = {}; try { o = JSON.parse(r && r.data || '{}') || {}; } catch (e) { }
    var d = defP(); Object.keys(d).forEach(function (k) { if (o[k] == null) o[k] = d[k]; });
    ['profile', 'goals'].forEach(function (k) { Object.keys(d[k]).forEach(function (f) { if (o[k][f] == null) o[k][f] = ''; }); });
    Object.keys(d.trk).forEach(function (k) { if (o.trk[k] == null) o.trk[k] = d.trk[k]; });
    o.layout = o.layout || {}; o.layout.hidden = o.layout.hidden || []; o.layout.order = o.layout.order || [];
    if (isSubId(sid) && !isGrpId(sid)) { var B = get(baseId(sid)); o.tier = B.tier; o.profile = B.profile; o.trk.subj = stuOf(sid).subject; }
    if (o.tier) o.trk.tier = o.tier;   // the student's tier decides the boundaries and the tracker
    return o;
  }
  function save(sid, o) {
    if (o.tier) o.trk.tier = o.tier;
    var js = JSON.stringify(o); S.portfolio = S.portfolio || [];
    var r = rowOf(sid); if (r) { r.data = js; r.updated = new Date().toISOString(); } else S.portfolio.push({ studentId: sid, data: js, updated: new Date().toISOString() });
    try { window.pending = window.pending.filter(function (q) { return !(q.action === 'savePortfolio' && q.p && q.p.studentId === sid); }); } catch (e) { }
    op('savePortfolio', { studentId: sid, data: js }); stash();
  }
  function cfg() { var r = rowOf('_cfg'), o = {}; try { o = JSON.parse(r && r.data || '{}') || {}; } catch (e) { } var b = JSON.parse(JSON.stringify(DEF_B)); ['E', 'C'].forEach(function (t) { if (o.b && o.b[t]) Object.keys(o.b[t]).forEach(function (g) { if (b[t][g] != null && isFinite(o.b[t][g])) b[t][g] = +o.b[t][g]; }); }); return b; }
  function saveCfg(b) { var js = JSON.stringify({ b: b }); S.portfolio = S.portfolio || []; var r = rowOf('_cfg'); if (r) r.data = js; else S.portfolio.push({ studentId: '_cfg', data: js, updated: '' }); op('savePortfolio', { studentId: '_cfg', data: js }); stash(); }

  /* ---- grades (see the grade calculation document) ---- */
  function gradeOf(pct, tier, ex) {
    if (ex) return ex.bd ? EDX.gradePct(ex.bd, pct) : '';   // Edexcel International GCSE: 9 to 1 (U below the lowest grade); no boundaries for the subject: no grade
    var b = cfg()[tier === 'C' ? 'C' : 'E'], i = tier === 'C' ? SCALE.indexOf('C') : 0;
    for (; i < SCALE.length; i++) { var g = SCALE[i]; if (b[g] != null && pct >= b[g]) return g; }
    return 'U';
  }
  function testPct(t) { return t.mark === '' || t.mark == null || !(+t.total > 0) ? null : Math.round(+t.mark / +t.total * 100); }
  function gcol(g) { return g === 'U' ? 'var(--red)' : (g === 'A*' || g === 'A' || g === '9' || g === '8' ? 'var(--g)' : 'inherit'); }

  /* ---- Edexcel International GCSE (board Edexcel / Pearson, syllabus IGCSE): grades 9 to 1 from edx.js, and no Core / Extended tier.
     The board is the subject's own board (Students → edit → the subject's row), else the student's default board. ---- */
  function bdOf(st, subj) { return window.boardOf ? boardOf(st, subj) : (st && st.board) || ''; }
  function subjFor(sid, P) {
    var st = stuOf(sid); if (!st) return '';
    if (isSubId(sid) && !isGrpId(sid)) return st.subject;
    var ss = subjectsOf(st); return ss.length === 1 || !P ? ss[0] : (ss.filter(function (x) { return sylKey(x) === sylKey(P.trk.subj); })[0] || ss[0]);
  }
  var exMemo = { k: null, v: null };
  function edxOf(sid, P0) {
    if (!window.EDX || !sid) return null;
    var st = stuOf(sid); if (!st) return null;
    var r = rowOf(sid), k = [sid, r && r.data, (S.settings || {}).alarmDefaults, st.board, st.syllabus, st.subject].join('\u0001');
    if (exMemo.k === k) return exMemo.v;
    var P = P0 || get(sid), subj = subjFor(sid, P), v = null;
    if (EDX.is({ board: bdOf(st, subj), syllabus: st.syllabus })) {
      var c = EDX.code(subj), o = P.edx || {}, pk = c ? EDX.pick(c, o) : [];
      v = { code: c, subj: subj, opt: o, pick: pk, bd: c ? EDX.bounds(c, pk.map(function (x) { return x.key; })) : null };
    }
    exMemo = { k: k, v: v }; return v;
  }
  function exKey(ex, n) { var q = ex && ex.pick.filter(function (x) { return x.n === +n; })[0]; return q ? q.key : ''; }
  function exScale(ex) { return ex ? EDX.G : SCALE; }
  function exLine(ex) {   // "Physics (4PH1): Paper 1P + Paper 2P, June 2026 boundaries"
    if (!ex) return ''; if (!ex.code) return 'Edexcel International GCSE ' + ex.subj + ': no 9 to 1 boundaries for this subject in the June 2026 file, so no grade is shown.';
    return 'Edexcel International GCSE ' + EDX.name(ex.code) + ' (' + ex.code + '), 9 to 1: Paper ' + ex.pick.map(function (x) { return x.key; }).join(' + Paper ') + ', June 2026 notional boundaries added together (out of ' + ex.bd.max + ').';
  }
  function gbadge(g) { return g ? '<span class="badge" style="font-weight:600;color:' + gcol(g) + '">' + eh(g) + '</span>' : ''; }

  function sylTxt(st) { if (!st.syllabus) return ''; var o = {}; try { o = JSON.parse(st.syl2 || '{}') || {}; } catch (e) {} var a = st.syllabus + (typeof sitLabel === 'function' ? ' ' + sitLabel(st) : ''); return o.syllabus ? a + ' · ' + o.syllabus + ' ' + (o.sitting || '') + (o.sitYear || '') : a; }
  function examYears(st) { var y = []; if (/^\d\d$/.test(String(st.sitYear || ''))) y.push(2000 + +st.sitYear); try { var o = JSON.parse(st.syl2 || '{}') || {}; if (/^\d\d$/.test(String(o.sitYear || ''))) y.push(2000 + +o.sitYear); } catch (e) {} return y; }
  /* ---- paper tracker data ---- */
  function codesFor(t, sit) {
    var out = [];
    (t.papers || []).slice().sort().forEach(function (p) {
      if (sit === 'FM') out.push('P' + p + '2'); else for (var v = 1; v <= 4; v++) out.push('P' + p + v);
    });
    return out;
  }
  function thCodes(t, y, sit) {   // components listed in the grade threshold uploaded for that sitting
    var th = t.th && t.th[y + '|' + sit], o = {}, n = 0; if (!th) return null;
    (th.opts || []).forEach(function (op) { (op.codes || []).forEach(function (c) { c = String(c).replace(/^P/i, '').trim(); if (/^\d\d$/.test(c)) { o['P' + c] = 1; n++; } }); });
    return n ? o : null;
  }
  function rowsFor(t, y, sit) { var tc = thCodes(t, y, sit); return codesFor(t, sit).filter(function (c) { return !tc || tc[c]; }); }
  function item(t, y, sit, c) { return t.items[y + '|' + sit + '|' + c] || {}; }
  function filled(it) { return it && it.m !== '' && it.m != null && isFinite(it.m); }
  function paperNo(c) { return +c.charAt(1); }
  var ROUTE_DEF = { C: [[1], [3], [5, 6]], E: [[2], [4], [5, 6]] };
  function wkey(t, y) {   // which weight of a paper applies: IGCSE tier, or AS / A Level (by the exam year)
    var sp = t.spec; if (sp && sp.qual === 'AS & A Level') return sp.asYear && y && +y <= +sp.asYear && sp.routes && sp.routes.as ? 'as' : 'a';
    return t.tier === 'C' ? 'core' : 'extended';
  }
  function pm(t, n, y) { var q = t.spec && t.spec.papers && t.spec.papers[n], ex0 = edxOf(pid()), ek = ex0 && ex0.code ? exKey(ex0, n) : '';
    if (ek && !(q && +q.marks > 0)) return [EDX.D[ex0.code].p[ek][0], 0, 'Paper ' + ek];
    if (q && +q.marks > 0) { var w = q.w && q.w[wkey(t, y)]; return [+q.marks, w != null ? +w : (+q.weight || 0), q.name || '']; } var d = PM[n] || [100, 0]; return [d[0], d[1], PN[n] || '']; }   // [marks, weight %, name]: from the syllabus when read, else the IGCSE science defaults
  function pname(t, n) { return pm(t, n)[2] || ('Paper ' + n); }
  function routeOf(t, y) {
    var r = t.spec && t.spec.routes, ex0 = edxOf(pid());
    if (ex0 && ex0.code && !(r && r.all && r.all.length)) { var nn = ex0.pick.filter(function (x) { return typeof x.n === 'number'; }).map(function (x) { return [x.n]; }); if (nn.length) return nn; }
    if (r) { var x = t.spec.qual === 'AS & A Level' ? r[wkey(t, y)] : (r[t.tier === 'C' ? 'C' : 'E'] || r.all || r.E || r.C); if (x && x.length) return x; if (r.all && r.all.length) return r.all; }
    return ROUTE_DEF[t.tier === 'C' ? 'C' : 'E'];
  }
  function varOf(c) { return c.charAt(2); }
  function variantsFor(t, y, sit) { var o = {}, c = {}; rowsFor(t, y, sit).forEach(function (x) { o[varOf(x)] = 1; c[varOf(x)] = (c[varOf(x)] || 0) + 1; }); return Object.keys(o).sort().filter(function (v) { return c[v] > 1; }); }   // a variant with only one paper goes under Other Variants
  function otherCodes(t, y, sit) { var vs = variantsFor(t, y, sit); return rowsFor(t, y, sit).filter(function (c) { return vs.indexOf(varOf(c)) < 0; }).sort(); }
  function thresholdGrade(th, picks, raw, rmax, pct) {   // uses the grade threshold uploaded for that sitting
    var set = picks.map(function (p) { return p.n; }).sort().join(','), os = th.opts || [];
    var opt = os.filter(function (o) { return (o.papers || []).map(Number).sort().join(',') === set; })[0] || (os.length === 1 ? os[0] : null) || os.filter(function (o) { return Math.abs((+o.max || 0) - rmax) < 0.5; })[0];
    if (!opt || !opt.g) return null;
    var v = Math.abs((+opt.max || 0) - rmax) < 0.5 || !(+opt.max > 0) ? raw : pct / 100 * opt.max;   // raw marks, or the same result on the threshold's own scale
    var SC = opt.g['9'] != null && window.EDX ? EDX.G : SCALE;   // an Edexcel threshold lists 9 to 1
    for (var i = 0; i < SC.length; i++) { var g = SC[i]; if (opt.g[g] !== '' && opt.g[g] != null && isFinite(opt.g[g]) && v >= +opt.g[g]) return { grade: g, v: v, max: +opt.max || rmax }; }
    return { grade: 'U', v: v, max: +opt.max || rmax };
  }
  function variantResult(t, y, sit, v) {   // final grade of one variant: every paper the route needs must have a mark
    var route = routeOf(t, y), picks = [], have = codesFor(t, sit);
    for (var k = 0; k < route.length; k++) {
      var got = null;
      route[k].forEach(function (n) { var c = 'P' + n + v; if (got || have.indexOf(c) < 0 || t.del[y + '|' + sit + '|' + c]) return; var it = item(t, y, sit, c); if (filled(it)) got = { n: n, m: +it.m }; });
      if (!got) return null; picks.push(got);
    }
    var raw = 0, rmax = 0, pct = 0, sw = 0; picks.forEach(function (p) { var q = pm(t, p.n, y); raw += p.m; rmax += q[0]; pct += p.m / q[0] * q[1]; sw += q[1]; });
    pct = sw > 0 ? pct / sw * 100 : (rmax ? raw / rmax * 100 : 0);
    var th = t.th && t.th[y + '|' + sit], tg = th && th.opts && th.opts.length ? thresholdGrade(th, picks, raw, rmax, pct) : null;
    var ex = edxOf(pid());
    if (ex && !tg) {   // Edexcel: the raw marks of the papers sat, against the boundaries of those papers added together
      if (!ex.code) return { raw: raw, rmax: rmax, pct: pct, grade: '', byTh: false };
      var keys = picks.map(function (p) { return exKey(ex, p.n); }), eb = keys.every(Boolean) ? EDX.bounds(ex.code, keys) : null, er = 0;
      picks.forEach(function (p, i) { er += eb ? p.m * EDX.D[ex.code].p[keys[i]][0] / pm(t, p.n, y)[0] : 0; });   // same mark on the boundary file's maximum
      return { raw: raw, rmax: rmax, pct: pct, grade: eb ? EDX.grade(eb, Math.round(er * 100) / 100) : gradeOf(pct, t.tier, ex), byTh: false };
    }
    return { raw: raw, rmax: rmax, pct: pct, grade: tg ? tg.grade : gradeOf(pct, t.tier), byTh: !!tg };
  }
  function finalHtml(t, y, sit, v) {
    var r = variantResult(t, y, sit, v); if (!r) return '<span class="sub">–</span>';
    return gbadge(r.grade) + ' <span class="sub">' + (Math.round(r.pct * 10) / 10) + '%' + (r.byTh ? ' · threshold' : '') + '</span>';
  }
  function trendPoints(t, n) {
    var pts = [];
    (t.years || []).forEach(function (y) { SITS.forEach(function (s) { rowsFor(t, y, s[0]).forEach(function (c) { if (paperNo(c) !== n) return; var it = item(t, y, s[0], c); if (filled(it)) pts.push({ v: Math.round(+it.m / pm(t, n)[0] * 1000) / 10, d: it.d || '', q: it.q || 0, l: c + ' ' + SITN[s[0]] + ' ' + String(y).slice(2), full: c + ' ' + SITN[s[0]] + ' ' + y }); }); }); });
    pts.sort(function (a, b) { var A = a.d || '~', B = b.d || '~'; return A < B ? -1 : A > B ? 1 : a.q - b.q; });   // order the papers were DONE
    return pts;
  }
  function chart(pts, tier, color) {
    var W = 320, H = 150, L0 = 26, R0 = 8, T0 = 10, B0 = 30, w = W - L0 - R0, h = H - T0 - B0, n = pts.length;
    function X(i) { return L0 + (n < 2 ? w / 2 : i * w / (n - 1)); } function Y(v) { return T0 + (100 - v) / 100 * h; }
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;max-width:420px;height:auto" role="img" aria-label="Trend">';
    var b = tier && typeof tier === 'object' ? tier : cfg()[tier === 'C' ? 'C' : 'E'];   // a {grade: %} map (Edexcel) or the tier
    [0, 25, 50, 75, 100].forEach(function (g) { s += '<line x1="' + L0 + '" x2="' + (W - R0) + '" y1="' + Y(g) + '" y2="' + Y(g) + '" stroke="currentColor" stroke-opacity=".12"/><text x="' + (L0 - 4) + '" y="' + (Y(g) + 3) + '" font-size="8" text-anchor="end" fill="currentColor" fill-opacity=".6">' + g + '</text>'; });
    Object.keys(b).forEach(function (g) { s += '<line x1="' + L0 + '" x2="' + (W - R0) + '" y1="' + Y(b[g]) + '" y2="' + Y(b[g]) + '" stroke="currentColor" stroke-opacity=".18" stroke-dasharray="2 3"/><text x="' + (W - R0 - 1) + '" y="' + (Y(b[g]) - 2) + '" font-size="7" text-anchor="end" fill="currentColor" fill-opacity=".5">' + g + '</text>'; });
    if (n > 1) s += '<polyline fill="none" stroke="' + color + '" stroke-width="2" points="' + pts.map(function (p, i) { return X(i) + ',' + Y(p.v); }).join(' ') + '"/>';
    var step = Math.ceil(n / 8);
    pts.forEach(function (p, i) { s += '<circle cx="' + X(i) + '" cy="' + Y(p.v) + '" r="3.5" fill="' + color + '"><title>' + eh(p.full + ': ' + p.v + '%') + '</title></circle>'; if (i % step === 0) s += '<text x="' + X(i) + '" y="' + (H - 16) + '" font-size="7" text-anchor="middle" fill="currentColor" fill-opacity=".7">' + eh(p.l) + '</text><text x="' + X(i) + '" y="' + (Y(p.v) - 6) + '" font-size="8" text-anchor="middle" fill="currentColor">' + Math.round(p.v) + '</text>'; });
    return s + '</svg>';
  }

  /* ---- A Level planner: percentage uniform marks (PUM) and the raw marks needed in A2. Plain calculation, no AI. ---- */
  var PUMB = [['A*', 90], ['A', 80], ['B', 70], ['C', 60], ['D', 50], ['E', 40]];   // Cambridge guide to percentage uniform marks
  function pumGrade(p) { for (var i = 0; i < PUMB.length; i++) if (p >= PUMB[i][1] - 1e-9) return PUMB[i][0]; return 'U'; }
  function synthOpt(max) { var g = {}; PUMB.forEach(function (b) { g[b[0]] = b[1] / 100 * max; }); return { max: max, g: g, synth: true }; }
  function anchors(o) {   // [mark, PUM] points: 0 -> 0, each grade threshold -> the bottom of its PUM band, maximum -> 100
    var a = [[0, 0]]; PUMB.forEach(function (b) { var v = o.g && o.g[b[0]]; if (v !== '' && v != null && isFinite(v) && +v > 0) a.push([+v, b[1]]); });
    a.push([+o.max, 100]); a.sort(function (x, y) { return x[0] - y[0] || x[1] - y[1]; }); return a;
  }
  function pumOfMark(o, m) { var a = anchors(o); if (m <= 0) return 0; if (m >= a[a.length - 1][0]) return 100; for (var i = 1; i < a.length; i++) if (m <= a[i][0]) { var d = a[i][0] - a[i - 1][0]; return d ? a[i - 1][1] + (m - a[i - 1][0]) / d * (a[i][1] - a[i - 1][1]) : a[i][1]; } return 100; }
  function markOfPum(o, p) { var a = anchors(o); if (p <= 0) return 0; if (p >= 100) return +o.max; for (var i = 1; i < a.length; i++) if (p <= a[i][1]) { var d = a[i][1] - a[i - 1][1]; return d ? a[i - 1][0] + (p - a[i - 1][1]) / d * (a[i][0] - a[i - 1][0]) : a[i][0]; } return +o.max; }
  function plOpts(t, key, lvl) {   // the threshold options of one sitting for AS or for A Level
    var th = t.th && t.th[key], os = th && th.opts || []; if (!os.length) return [];
    var by = os.filter(function (o) { return o.lvl === lvl; }); if (by.length) return by;
    return os.filter(function (o) { var p = (o.papers || []).map(Number).filter(function (n) { return n < 6; }), hasA2 = p.indexOf(4) >= 0 || p.indexOf(5) >= 0; return p.length && (lvl === 'a' ? hasA2 : !hasA2); });
  }
  function plSittings(t) { return Object.keys(t.th || {}).filter(function (k) { return t.th[k] && (t.th[k].opts || []).length; }).sort(); }
  function plKeys(t, st) {   // thresholds default to the AS and A2 exam sittings of the student; 'No threshold' is kept as a choice
    var a = pl(t), sits = plSittings(t), o2 = {}; try { o2 = JSON.parse(st.syl2 || '{}') || {}; } catch (e) { }
    function keyOf(sit, yy) { return /^\d\d$/.test(yy || '') && sit ? (2000 + +yy) + '|' + sit : ''; }
    var d1 = keyOf(st.sitting, st.sitYear), d2 = keyOf(o2.sitting, o2.sitYear);
    return { ask: a.ask !== undefined ? a.ask : (sits.indexOf(d1) >= 0 ? d1 : ''), a2k: a.a2k !== undefined ? a.a2k : (sits.indexOf(d2) >= 0 ? d2 : '') };
  }
  function pl(t) { t.a2 = t.a2 || {}; var a = t.a2; a.r = a.r || {}; a.ov = a.ov || {}; return a; }
  function plCalc(st, P) {
    var t = P.trk, sp = t.spec, a = pl(t), W = sp.papers, tgt = P.goals.target, out = { err: '' };
    var as = [], a2 = [];
    Object.keys(W).map(Number).sort().forEach(function (n) { var q = W[n]; if (q.w && q.w.a != null) (q.w.as != null ? as : a2).push(n); });
    out.as = as; out.a2 = a2;
    if (!as.length || !a2.length) { out.err = 'The syllabus has not given AS and A Level weights yet. Press Read from syllabus (or enter them under Review).'; return out; }
    var ks = plKeys(t, st), oA = plOpts(t, ks.a2k, 'a')[+a.a2o || 0], oS = plOpts(t, ks.ask, 'as')[+a.aso || 0];
    var ovN = a.need !== '' && a.need != null && isFinite(a.need) && +a.need > 0 ? +a.need : null, ovM = a.wmax !== '' && a.wmax != null && isFinite(a.wmax) && +a.wmax > 0 ? +a.wmax : null;
    var A0 = oA || synthOpt(100), A = { max: ovM || +A0.max, g: JSON.parse(JSON.stringify(A0.g || {})) }, Wmax = A.max;
    if (ovN != null && tgt) A.g[tgt] = ovN;   // the marks you typed override the grade threshold for this calculation
    function f(n) { return (W[n].w.a / 100 * Wmax) / W[n].marks; }   // raw mark -> weighted mark of the A Level
    var asMaxW = 0, asRawMax = 0, a2MaxW = 0; as.forEach(function (n) { asMaxW += W[n].w.a / 100 * Wmax; asRawMax += W[n].marks; }); a2.forEach(function (n) { a2MaxW += W[n].w.a / 100 * Wmax; });
    var asW = null, asRaw = null, rawEntered = as.filter(function (n) { return a.r[n] !== '' && a.r[n] != null && isFinite(a.r[n]); }), pumIn = a.pum !== '' && a.pum != null && isFinite(a.pum);
    if (rawEntered.length === as.length) {
      asW = 0; asRaw = 0; as.forEach(function (n) { asW += +a.r[n] * f(n); asRaw += +a.r[n]; });
      var AS = oS || synthOpt(0), asSc = 0; as.forEach(function (n) { asSc += (W[n].w.as / 100) * (oS ? +oS.max : 100) * (+a.r[n] / W[n].marks); }); out.asPum = pumOfMark(oS || synthOpt(100), oS ? asSc : asSc);
    } else if (pumIn) {
      var rho = oS ? markOfPum(oS, +a.pum) / +oS.max : +a.pum / 100;
      asW = rho * asMaxW; asRaw = rho * asRawMax; out.asPum = +a.pum; out.fromPum = true;
    } else { out.err = 'Enter the raw marks of the AS papers, or the AS PUM.'; return out; }
    out.asW = asW; out.asRaw = asRaw; out.asRawMax = asRawMax; out.Wmax = Wmax; out.A = A; out.synth = !oA && ovN == null; out.over = ovN != null; out.a2MaxW = a2MaxW;
    var need = null; if (tgt && A.g[tgt] != null && A.g[tgt] !== '') need = +A.g[tgt]; else if (tgt) { var b = PUMB.filter(function (x) { return x[0] === tgt; })[0]; if (b) need = markOfPum(A, b[1]); }
    out.target = tgt || ''; out.need = need;
    var sug = {}, has = false;
    if (need != null) { var r = (need - asW) / a2MaxW; out.reach = r <= 1 + 1e-9; r = Math.max(0, Math.min(1, r)); a2.forEach(function (n) { sug[n] = Math.min(W[n].marks, Math.ceil(r * W[n].marks - 1e-9)); }); has = true; }
    out.sug = sug; out.rows = a2.map(function (n) { var man = a.ov[n] !== '' && a.ov[n] != null && isFinite(a.ov[n]); return { n: n, max: W[n].marks, name: W[n].name, f: f(n), v: man ? +a.ov[n] : (has ? sug[n] : null), man: man }; });
    if (out.rows.every(function (x) { return x.v != null; })) {
      var tot = asW; out.rows.forEach(function (x) { tot += x.v * f(x.n); }); out.total = tot; out.pum = pumOfMark(A, tot); out.grade = pumGrade(out.pum); out.a2Pum = 0;
      var a2w = 0; out.rows.forEach(function (x) { a2w += x.v * f(x.n); }); out.a2Pum = a2MaxW ? a2w / a2MaxW * 100 : 0;
    }
    return out;
  }
  function isAL(st) { return !!st && /^(AS|A2)$/.test(st.syllabus || ''); }
  /* ---- grade calculator for IGCSE, Checkpoint, school and other students (the same plain calculation) ---- */
  var PUMALL = [['A*', 90], ['A', 80], ['B', 70], ['C', 60], ['D', 50], ['E', 40], ['F', 30], ['G', 20]];
  function pumGradeG(p, tier) { var g = 'U'; for (var i = 0; i < PUMALL.length; i++) if (p >= PUMALL[i][1] - 1e-9) { g = PUMALL[i][0]; break; } if (tier === 'C' && g !== 'U' && PUMALL.map(function (x) { return x[0]; }).indexOf(g) < 3) g = 'C'; return g; }
  function genTargets(P) { return P.trk.tier === 'C' ? ['C', 'D', 'E', 'F', 'G'] : ['A*', 'A', 'B', 'C', 'D', 'E', 'F', 'G']; }
  function genCalc(st, P) {
    var t = P.trk, a = pl(t), sp = t.spec, tier = t.tier, tgt = P.goals.target, out = { rows: [], err: '' }, picks = [], mk = {}, wt = {}, nm = {}, useSpec = !!(sp && Object.keys(sp.papers || {}).length && sp.qual !== 'AS & A Level');
    if (useSpec) {
      routeOf(t).forEach(function (sl) { var c = sl.filter(function (n) { return sp.papers[n]; }), pk = c.filter(function (n) { return (t.papers || []).indexOf(n) >= 0; })[0] || c[0]; if (pk) picks.push(pk); });
      picks.forEach(function (n) { var q = pm(t, n); mk[n] = q[0]; wt[n] = q[1]; nm[n] = q[2]; });
    } else { picks = ['T']; mk.T = +a.tot > 0 ? +a.tot : 100; wt.T = 100; nm.T = 'Test or paper'; }
    var sits = plSittings(t), key = a.gk !== undefined ? a.gk : '', opts = (key && t.th[key] && t.th[key].opts || []).filter(function (o) { return !useSpec || !(o.papers || []).length || (o.papers || []).map(Number).filter(function (n) { return n < 7; }).sort().join() === picks.slice().sort().join(); });
    if (key && !opts.length) opts = t.th[key].opts || [];
    var opt = useSpec && opts.length ? opts[Math.min(+a.go || 0, opts.length - 1)] : null, sum = 0; picks.forEach(function (n) { sum += mk[n]; });
    var ovN = a.need !== '' && a.need != null && isFinite(a.need) && +a.need > 0 ? +a.need : null, ovM = a.wmax !== '' && a.wmax != null && isFinite(a.wmax) && +a.wmax > 0 ? +a.wmax : null;
    var Wmax = ovM || (opt ? +opt.max : useSpec ? 100 : sum), raw = Math.abs(Wmax - sum) < 0.5;
    function f(n) { return raw ? 1 : (wt[n] / 100 * Wmax) / mk[n]; }
    var A = opt ? { max: Wmax, g: JSON.parse(JSON.stringify(opt.g || {})) } : null; if (A && ovN != null && tgt) A.g[tgt] = ovN;
    var maxW = 0; picks.forEach(function (n) { maxW += f(n) * mk[n]; });
    var need = null;
    if (tgt) { if (ovN != null) need = ovN; else if (A && A.g[tgt] !== '' && A.g[tgt] != null) need = +A.g[tgt]; else { var b = cfg()[tier === 'C' ? 'C' : 'E'][tgt]; if (b != null) need = b / 100 * maxW; } }
    var sug = {}; if (need != null) { var r = Math.min(1, Math.max(0, need / maxW)); out.reach = need <= maxW + 1e-9; picks.forEach(function (n) { sug[n] = Math.min(mk[n], Math.ceil(r * mk[n] - 1e-9)); }); }
    out.rows = picks.map(function (n) { var man = a.ov[n] !== '' && a.ov[n] != null && isFinite(a.ov[n]); return { n: n, l: n === 'T' ? 'Test' : 'P' + n, max: mk[n], name: nm[n], f: f(n), v: man ? +a.ov[n] : (need != null ? sug[n] : null) }; });
    out.useSpec = useSpec; out.opt = A; out.Wmax = maxW; out.target = tgt || ''; out.need = need; out.sits = sits; out.key = key; out.nopts = opts.length; out.optIdx = opt ? Math.min(+a.go || 0, opts.length - 1) : 0; out.over = ovN != null;
    if (out.rows.every(function (x) { return x.v != null; })) { var tot = 0; out.rows.forEach(function (x) { tot += x.v * x.f; }); out.total = tot; out.pct = maxW ? tot / maxW * 100 : 0; if (A) { out.pum = pumOfMark(A, tot); out.grade = pumGradeG(out.pum, tier); } else out.grade = gradeOf(out.pct, tier); }
    return out;
  }
  function genHtml(sid, P, st) {
    var t = P.trk, a = pl(t), c = genCalc(st, P), sits = c.sits;
    if (a.gk === undefined) { var d = /^\d\d$/.test(st.sitYear || '') && st.sitting ? (2000 + +st.sitYear) + '|' + st.sitting : ''; if (sits.indexOf(d) >= 0) { a.gk = d; c = genCalc(st, P); } }
    var h = '<div class="sub" style="margin:4px 0 8px">Works out the raw marks needed for the expected grade, from the paper marks and weights of the syllabus and the grade threshold of the sitting. Without a threshold it uses the percentage boundaries from Grades and Test results.</div>';
    if (!c.useSpec) h += '<div class="hint">' + (window.rs && rs.find && rs.find(bdOf(st, t.subj), window.resLevel ? resLevel(st.syllabus) : st.syllabus, t.subj, examYears(st)[0]) ? 'A syllabus is uploaded for ' + eh(sylLabel(st, t.subj)) + '. ' + btn('Read from syllabus', 'pf.readSpec(false,\'\',true)') : 'No syllabus is linked, so this works on one test or paper. Upload the syllabus in Resources and read it in the Past Year Paper Tracker to use its papers and weights.') + '</div>';
    h += '<div class="row2">' + (sits.length && c.useSpec ? '<div><label>Sitting (thresholds)</label><select onchange="pf.plSet(\'gk\',this.value)"><option value="">No threshold</option>' + sits.map(function (k) { return '<option value="' + k + '"' + (k === c.key ? ' selected' : '') + '>' + k.replace('|', ' ') + '</option>'; }).join('') + '</select></div>' : '<div></div>')
      + '<div><label>Expected grade</label><select onchange="pf.plTarget(this.value)"><option value="">Choose</option>' + genTargets(P).map(function (g) { return '<option' + (P.goals.target === g ? ' selected' : '') + '>' + g + '</option>'; }).join('') + '</select></div></div>';
    if (!c.useSpec) h += '<div style="margin-top:8px"><label>Total marks of the test or paper</label><input type="number" style="width:120px" value="' + eh(a.tot == null || a.tot === '' ? 100 : a.tot) + '" onchange="pf.plSet(\'tot\',this.value)"></div>';
    h += '<div class="row2" style="margin-top:8px"><div><label>Total marks needed for ' + eh(P.goals.target || 'the grade') + ' <span class="sub">(optional)</span></label><input type="number" step="0.5" value="' + eh(a.need == null ? '' : a.need) + '" onchange="pf.plSet(\'need\',this.value)" placeholder="from the grade threshold"></div><div><label>out of <span class="sub">(optional)</span></label><input type="number" step="0.5" value="' + eh(a.wmax == null ? '' : a.wmax) + '" onchange="pf.plSet(\'wmax\',this.value)" placeholder="maximum"></div></div><div class="hint">When filled, these marks replace the grade threshold for this calculation.</div>';
    h += '<div style="margin-top:10px"><b>Raw marks</b> <span class="sub">' + (c.need != null ? (c.reach ? 'filled in for grade ' + eh(c.target) + ' (' + rd(c.need) + ' of ' + rd(c.Wmax) + '). Change a number to see the new result.' : 'Even full marks do not reach grade ' + eh(c.target) + '.') : 'Choose the expected grade to fill these in.') + '</span></div><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin-top:4px">'
      + c.rows.map(function (x) { return '<div><label>' + eh(x.l) + (x.n !== 'T' ? ' ' + eh(x.name) : '') + ' <span class="sub">/ ' + x.max + '</span></label><input type="number" step="1" min="0" max="' + x.max + '" style="width:90px" value="' + eh(x.v == null ? '' : x.v) + '" onchange="pf.plOv(\'' + x.n + '\',this.value)"></div>'; }).join('') + '<div>' + btn('Reset to the suggested marks', 'pf.plReset()') + '</div></div>';
    if (c.grade != null) h += '<div class="pfkpi" style="margin-top:10px">' + (c.pum != null ? '<div class="pft"><span>PUM</span><b>' + rd(c.pum) + '</b></div>' : '') + '<div class="pft"><span>Grade</span><b>' + gbadge(c.grade) + '</b></div><div class="pft"><span>Percentage</span><b>' + rd(c.pct) + '%</b></div></div><div style="margin-top:8px">' + btn(P.trk.plan ? 'Confirm and update the card' : 'Confirm these marks', 'pf.plConfirm()', 'pri') + '</div>';
    return '<div id="plBox">' + h + '</div>';
  }
  function rd(x) { return Math.round(x * 10) / 10; }
  function plHtml(sid, P, st) {
    if (!isAL(st)) return genHtml(sid, P, st);
    var t = P.trk, sp = t.spec; if (!sp || sp.qual !== 'AS & A Level') return '<div class="sub">The A Level marks and weights come from the syllabus. ' + (window.rs && rs.find && rs.find(bdOf(st, t.subj), window.resLevel ? resLevel(st.syllabus) : st.syllabus, t.subj, examYears(st)[0]) ? btn('Read from syllabus', 'pf.readSpec(false,\'\',true)') : 'Upload the ' + eh(sylLabel(st, t.subj)) + ' syllabus in Resources first.') + '</div>';
    var a = pl(t), sits = plSittings(t), c = plCalc(st, P);
    var ks = plKeys(t, st);
    function sel(id, cur, lv) { var ks = sits; return '<select onchange="pf.plSet(\'' + id + '\',this.value)">' + '<option value="">No threshold</option>' + ks.map(function (k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + k.replace('|', ' ') + '</option>'; }).join('') + '</select>'; }
    var h = '<div class="sub" style="margin:4px 0 8px">Marks are turned into percentage uniform marks (PUM) with the grade thresholds uploaded for the sitting. Without a threshold, 90 / 80 / 70 / 60 / 50 / 40 PUM give A* / A / B / C / D / E.</div>'
      + '<div class="row2"><div><label>AS sitting (thresholds)</label>' + sel('ask', ks.ask) + '</div><div><label>A2 sitting (thresholds)</label>' + sel('a2k', ks.a2k) + '</div></div>'
      + '<div class="row2" style="margin-top:8px"><div><label>Expected A Level grade</label><select onchange="pf.plTarget(this.value)"><option value="">Choose</option>' + ['A*', 'A', 'B', 'C', 'D', 'E'].map(function (g) { return '<option' + (P.goals.target === g ? ' selected' : '') + '>' + g + '</option>'; }).join('') + '</select></div><div></div></div>'
      + '<div class="row2" style="margin-top:8px"><div><label>Total marks needed for ' + eh(P.goals.target || 'the grade') + ' <span class="sub">(optional)</span></label><input type="number" step="0.5" value="' + eh(a.need == null ? '' : a.need) + '" onchange="pf.plSet(\'need\',this.value)" placeholder="from the grade threshold"></div><div><label>out of <span class="sub">(optional)</span></label><input type="number" step="0.5" value="' + eh(a.wmax == null ? '' : a.wmax) + '" onchange="pf.plSet(\'wmax\',this.value)" placeholder="maximum weighted mark"></div></div><div class="hint">When filled, these marks replace the grade threshold for this calculation.</div>';
    if (c.err && !c.as) return card2(h + '<div class="sub" style="margin-top:8px">' + eh(c.err) + '</div>');
    h += '<div style="margin-top:10px"><b>AS results</b> <span class="sub">raw marks, or just the PUM</span></div><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin-top:4px">' + (c.as || []).map(function (n) { return '<div><label>P' + n + ' <span class="sub">/ ' + sp.papers[n].marks + '</span></label><input type="number" step="0.5" style="width:80px" value="' + eh(a.r[n] == null ? '' : a.r[n]) + '" onchange="pf.plSet(\'r' + n + '\',this.value)"></div>'; }).join('') + '<div><label>or AS PUM</label><input type="number" step="0.5" style="width:90px" value="' + eh(a.pum == null ? '' : a.pum) + '" onchange="pf.plSet(\'pum\',this.value)"></div></div>';
    if (c.err) return card2(h + '<div class="sub" style="margin-top:8px">' + eh(c.err) + '</div>');
    h += '<div class="sub" style="margin-top:6px">AS' + (c.fromPum ? ' (worked back from the PUM)' : '') + ': total raw marks <b>' + rd(c.asRaw) + ' / ' + c.asRawMax + '</b> · PUM <b>' + rd(c.asPum) + '</b> · carried into the A Level as ' + rd(c.asW) + ' of ' + rd(c.Wmax - c.a2MaxW) + ' weighted marks.</div>';
    h += '<div style="margin-top:10px"><b>A2 raw marks</b> <span class="sub">' + (c.need != null ? (c.reach ? 'filled in for grade ' + eh(c.target) + ' (' + rd(c.need) + ' of ' + rd(c.Wmax) + ' weighted marks). Change a number to see the new PUM.' : 'Even full marks in A2 do not reach grade ' + eh(c.target) + '.') : 'Choose the expected grade to fill these in.') + '</span></div><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin-top:4px">'
      + c.rows.map(function (x) { return '<div><label>P' + x.n + ' ' + eh(x.name) + ' <span class="sub">/ ' + x.max + '</span></label><input type="number" step="1" min="0" max="' + x.max + '" style="width:90px" value="' + eh(x.v == null ? '' : x.v) + '" onchange="pf.plOv(' + x.n + ',this.value)"></div>'; }).join('') + '<div>' + btn('Reset to the suggested marks', 'pf.plReset()') + '</div></div>';
    if (c.pum != null) h += '<div class="pfkpi" style="margin-top:10px"><div class="pft"><span>A Level PUM</span><b>' + rd(c.pum) + '</b></div><div class="pft"><span>Grade</span><b>' + gbadge(c.grade) + '</b></div><div class="pft"><span>A2 papers PUM</span><b>' + rd(c.a2Pum) + '</b></div><div class="pft"><span>Weighted mark</span><b>' + rd(c.total) + ' / ' + rd(c.Wmax) + '</b></div></div>' + (c.synth ? '<div class="hint">No A Level threshold is available for this sitting, so the PUM is the percentage of the weighted marks.</div>' : (c.over ? '<div class="hint">Using the total marks you entered instead of the grade threshold.</div>' : '')) + '<div style="margin-top:8px">' + btn(P.trk.plan ? 'Confirm and update the cards' : 'Confirm these marks', 'pf.plConfirm()', 'pri') + '</div>';
    return card2(h);
    function card2(inner) { return '<div id="plBox">' + inner + '</div>'; }
  }
  /* ---- progress notes ---- */
  function isCie(b) { b = String(b || ''); return !b.trim() || /cie|cambridge/i.test(b); }
  function sylKey3(st, subj) { return [bdOf(st, subj), window.resLevel ? resLevel(st.syllabus) : st.syllabus, subj].map(sylKey).join('|'); }   // board | level | subject
  function outlineFor2(P, st, subj) {   // topics from the syllabus read for THIS student's board, level and subject; the built-in outline is the CIE IGCSE one
    var e = P.sylBy && P.sylBy[sylKey3(st, subj)], tp = e && e.topics, sp = P.trk.spec;
    if ((!tp || !tp.length) && isCie(bdOf(st, subj))) { e = P.sylBy && P.sylBy[sylKey(subj)]; tp = e && e.topics; }   // saved before Version 173 under the subject only; only a CIE read returned topics then
    if ((!tp || !tp.length) && sp && sp.topics && sylKey(P.trk.subj) === sylKey(subj) && (sp.board != null ? sylKey(sp.board) === sylKey(bdOf(st, subj)) : isCie(bdOf(st, subj)))) tp = sp.topics;
    if (tp && tp.length) {
      var as = st.syllabus === 'AS', a2 = st.syllabus === 'A2';
      var f = tp.filter(function (x) { var lv = x.levels || []; if (!lv.length) return true; if (as) return lv.indexOf('as') >= 0; if (a2) return lv.indexOf('as') < 0; return true; });
      if (!f.length) f = tp;
      return { blocks: f.map(function (x) { return [(x.no + ' ' + x.title).trim()].concat(x.subs && x.subs.length ? x.subs : [x.title]); }) };
    }
    if (st.syllabus === 'IGCSE' && isCie(bdOf(st, subj)) && outlineFor(subj)) return { blocks: outlineFor(subj) };
    return null;
  }
  function sylLabel(st, subj) { return [bdOf(st, subj), st.syllabus, subj].filter(Boolean).join(' '); }
  function subjectsOf(st) { var a = String(st.subject || '').split(/[,/&]|\band\b/i).map(function (x) { return x.trim(); }).filter(Boolean); return a.length ? a : ['General']; }
  function progOf(P, subj) { P.prog = P.prog || {}; return (P.prog[subj] = P.prog[subj] || { blocks: [] }); }
  function progCount(pg) { var a = 0, b = 0; pg.blocks.forEach(function (bl) { bl.s.forEach(function (s) { b += 2; a += (s.c ? 1 : 0) + (s.w ? 1 : 0); }); }); return [a, b]; }

  /* ---- sections ---- */
  var ICON = { 'Student Information': SDI.user, 'Attendance Summary': SDI.cal, 'Progress Notes': SDI.check, 'Billing Summary': SDI.card, 'Profile': SDI.user, 'Goals': SDI.target, 'Shareable report': SDI.share, 'Exam': SDI.note, 'Grades and Test results': SDI.chart, 'Past Year Paper Tracker': SDI.trophy, 'Progress Notes': SDI.check, 'Attendance Summary': SDI.cal, 'Billing Summary': SDI.card, 'Documents': SDI.folder };
  var TKEY = { 'Student Information': 'info', 'Attendance Summary': 'attendance', 'Progress Notes': 'progress', 'Exam': 'exams', 'Grades and Test results': 'grades', 'Past Year Paper Tracker': 'tracker', 'Billing Summary': 'billing', 'Documents': 'docs' };
  var KTITLE = {}; Object.keys(TKEY).forEach(function (t) { KTITLE[TKEY[t]] = t; });
  var DEF_ORDER = ['attendance', 'progress', 'exams', 'grades', 'tracker', 'billing', 'docs'];   // the order when everything is filled in
  var EYE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 8.5 4.2 9.5 6-.4.8-1.3 2.100-2.600 3.300M6.500 7.500C4.500 8.900 3.200 10.800 2.500 12c1 1.800 4.500 6 9.500 6 1.600 0 3-.4 4.200-1M9.900 9.900a3 3 0 0 0 4.200 4.200"/></svg>';
  var FLT = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18l-7 8v6l-4-2v-4z"/></svg>';
  function card(title, body, act, noNum, keyOv) {
    var col = ui.pf.col && ui.pf.col[title], k = String(title).replace(/'/g, ''), key = keyOv || TKEY[title] || '', side = key && key !== 'info';
    return '<div class="pfw" data-k="' + key + '"><details class="pfsec"' + (col ? '' : ' open') + ' ontoggle="ui.pf.col=ui.pf.col||{};ui.pf.col[\'' + k + '\']=!this.open"><summary><span class="pfpill">' + (noNum ? '' : '<i>@@N@@</i>') + '<span aria-hidden="true">' + (ICON[title] || '') + '</span> ' + title + '</span><span class="pfact" onclick="event.stopPropagation()">' + (act || '') + (side ? '<button class="btn pfhide" title="Hide this section" aria-label="Hide this section" onclick="pf.hide(\'' + key + '\')">' + EYE + '</button>' : '') + '</span><span class="pfchev"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></span></summary><div class="pfbody">' + body + '</div></details>'
      + (side ? '<div class="pfzr"><button class="pfmv" title="Move this section" aria-label="Move this section" onpointerdown="pf.dragSec(event,\'' + key + '\')">' + SDI.move + '</button></div>' : '<div class="pfzl"><button class="pfmv" title="Hidden sections" aria-label="Hidden sections" onclick="pf.hidden()">' + FLT + '</button></div>') + '</div>';
  }
  function btn(t, js, cls) { return '<button class="btn' + (cls ? ' ' + cls : '') + '" style="padding:4px 10px;font-size:13px" onclick="' + js + '">' + t + '</button>'; }
  function kv(k, v) { return v ? '<div style="margin:2px 0"><span class="sub">' + k + ':</span> ' + eh(v) + '</div>' : ''; }
  function upcomingExams(sid) { var t = todayISO(), b = baseId(sid), k = subjKeyOf(sid), sel = get(sid).examSel || []; return (window.examsAll ? examsAll() : []).filter(function (e) { var okS = !k || sel.indexOf(e.id) >= 0 || !e.subject || String(e.subject).toLowerCase().indexOf(k) >= 0 || k.indexOf(String(e.subject).toLowerCase()) >= 0; return (e.studentId === b || sel.indexOf(e.id) >= 0) && e.date >= t && okS; }).sort(function (a, b2) { return a.date < b2.date ? -1 : 1; }); }

  function secProfile(sid, P, st) {
    var p = P.profile, any = !!(p.school || p.form || p.parent || p.phone || p.start || p.notes);
    var h = kv('Student', st.name) + kv('Syllabus', sylTxt(st)) + kv('Subject(s)', st.subject) + kv('Level / form', st.level || p.form) + kv('School', p.school) + kv('Parent / guardian', p.parent) + kv('Contact', p.phone) + kv('Tuition started', p.start ? ddmy(p.start) : '') + kv('Notes', p.notes);
    return { f: any, h: card('Profile', h || '<div class="sub">Nothing added yet.</div>', btn('Edit', 'pf.editProfile()')) };
  }
  function secGoals(sid, P) {
    var g = P.goals, any = !!(g.initial || g.target || g.notes);
    var latest = P.tests.map(function (t) { return { t: t, p: testPct(t) }; }).filter(function (x) { return x.p != null; }).sort(function (a, b) { return a.t.date < b.t.date ? -1 : 1; }).pop();
    var h = '<div class="pftiles"><div class="pft"><span>Initial grade</span><b>' + (g.initial ? eh(g.initial) : '–') + '</b></div><div class="pft"><span>Latest test</span><b>' + (latest ? gbadge(gradeOf(latest.p, P.trk.tier, edxOf(sid, P))) || '–' : '–') + '</b></div><div class="pft"><span>Target grade</span><b>' + (g.target ? eh(g.target) : '–') + '</b></div></div>' + kv('Goals', g.notes);
    var rep = '<div style="display:flex;flex-direction:column;gap:8px"><div class="sub">Make a summary for the parent: choose what goes in, then copy it as a message or download a PDF.</div><div>' + btn('Shareable report', 'pf.report()', 'pri') + '</div></div>';
    return { f: any, h: '<div class="pfrow">' + card('Goals', h, btn('Edit', 'pf.editGoals()')) + card('Shareable report', rep, '', 1) + '</div>' };
  }
  function secExams(sid, P) {
    var t = todayISO(), up = upcomingExams(sid), near = up.some(function (e) { return diffDays(t, e.date) <= 60; });
    var rows = up.map(function (e) { var d = diffDays(t, e.date); return '<tr><td class="mono">' + ddmy(e.date) + (e.time ? ' ' + eh(e.time) : '') + '</td><td>' + eh([e.board, e.level, e.subject].filter(Boolean).join(' ')) + (e.paper ? ' <span class="sub">' + eh(e.paper) + '</span>' : '') + '</td><td class="num">' + (d === 0 ? 'Today' : d + ' day' + (d === 1 ? '' : 's')) + '</td></tr>'; }).join('');
    var h = up.length ? '<div class="tw"><table><thead><tr><th>Date</th><th>Exam</th><th class="num">Countdown</th></tr></thead><tbody>' + rows + '</tbody></table></div>' + (near ? '' : '<div class="sub" style="margin-top:6px">The next exam is more than 60 days away, so this section sits lower until it gets closer.</div>') : '<div class="sub">No upcoming exams for this student.</div>';
    return { f: near, h: card('Exam', h, btn('+ Exam', 'pf.addExam()') + btn('Select Exams', 'pf.selExams()')) };
  }
  function secGrades(sid, P) {
    var ex = edxOf(sid, P), tier = ex ? EDX.pcts(ex.bd) : P.trk.tier, ts = P.tests.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var rows = ts.map(function (x) { var p = testPct(x); return '<tr style="cursor:pointer" onclick="pf.editTest(\'' + x.id + '\')"><td class="mono">' + ddmy(x.date) + '</td><td>' + eh(x.name) + '</td><td class="num mono">' + eh(x.mark) + ' / ' + eh(x.total) + '</td><td class="num">' + (p == null ? '–' : p + '%') + '</td><td>' + (p == null ? '' : gbadge(gradeOf(p, P.trk.tier, ex))) + '</td></tr>'; }).join('');
    var pts = ts.map(function (x) { var p = testPct(x); return p == null ? null : { v: p, l: ddmy(x.date).slice(0, 5), full: x.name }; }).filter(Boolean);
    var bd = ex ? tier : cfg()[tier === 'C' ? 'C' : 'E'], h = '<div class="sub" style="margin-bottom:6px">' + (ex ? eh(exLine(ex)) + ' A test gets the grade its percentage reaches on those boundaries; below grade ' + (EDX.G.filter(function (g) { return bd[g] != null; }).pop() || '1') + ' it is U. ' : 'Grades use the ' + (tier === 'C' ? 'Core (C to G)' : 'Extended (A* to G)') + ' boundaries' + (P.tier ? '' : ' (tier not confirmed yet)') + '. ') + 'Test percentages are rounded to a whole number. '+ '</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">' + Object.keys(bd).sort(function (a, b) { return ex ? +b - +a : 0; }).map(function (g) { return '<span class="badge">' + g + ' from ' + bd[g] + '%</span>'; }).join('') + '</div>'
      + (ts.length ? '<div class="tw"><table><thead><tr><th>Date</th><th>Test</th><th class="num">Mark</th><th class="num">%</th><th>Grade</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="sub">No tests yet.</div>')
      + (pts.length > 1 ? '<div style="margin-top:8px">' + chart(pts, tier, '#0F4C5C') + '</div>' : '');
    return { f: ts.length > 0, h: card('Grades and Test results', h, btn('Boundaries', 'pf.bounds()') + btn('+ Test', 'pf.editTest()')) };
  }
  function secTracker(sid, P) {
    var t = P.trk, any = false, h = '';
    if (!t.setup) {
      h = '<div class="sub" style="margin-bottom:8px">Tick the papers this student sits. The app then makes a place to fill in the last five years plus this year.</div>' + btn('Set up tracker', 'pf.trkSetup()', 'pri');
      return { f: false, h: card('Past Year Paper Tracker', h) };
    }
    Object.keys(t.items).forEach(function (k) { if (filled(t.items[k])) any = true; });
    var y = ui.pf.y, sit = ui.pf.sit, nav = '';
    if (y && (t.years || []).indexOf(+y) < 0 && (t.years || []).indexOf(y) < 0) { y = ui.pf.y = ''; sit = ui.pf.sit = ''; }
    if (!y) {
      nav = '<div class="sub" style="margin-bottom:6px">Press a year, then a sitting, then fill in the papers.</div><div style="display:flex;gap:8px;flex-wrap:wrap">' + (t.years || []).map(function (yy) {
        var tot = 0, got = 0; SITS.forEach(function (s) { rowsFor(t, yy, s[0]).forEach(function (c) { tot++; if (filled(item(t, yy, s[0], c))) got++; }); });
        return '<button class="btn" style="min-width:96px;display:flex;flex-direction:column;gap:2px;align-items:center" onclick="pf.openYear(' + yy + ')"><b style="font-size:16px">' + yy + '</b><span class="sub">' + got + ' / ' + tot + '</span></button>';
      }).join('') + (Math.max.apply(null, t.years.concat([0])) < +todayISO().slice(0, 4) + 1 ? btn('+ ' + (Math.max.apply(null, t.years) + 1), 'pf.addYear()') : '') + '</div>';
    } else if (!sit) {
      nav = '<div style="margin-bottom:8px">' + btn('‹ All years', 'pf.openYear(0)') + ' <b style="margin-left:6px">' + y + '</b></div><div style="display:flex;gap:8px;flex-wrap:wrap">' + SITS.map(function (s) {
        var rs = rowsFor(t, y, s[0]), got = rs.filter(function (c) { return filled(item(t, y, s[0], c)); }).length, fin = variantsFor(t, y, s[0]).map(function (v) { var r = variantResult(t, y, s[0], v); return r ? 'V' + v + ' ' + r.grade : ''; }).filter(Boolean).join(' · ');
        return '<button class="btn" style="min-width:130px;display:flex;flex-direction:column;gap:2px;align-items:center" onclick="pf.openSit(\'' + s[0] + '\')"><b>' + s[1] + '</b><span class="sub">' + got + ' / ' + rs.length + (fin ? ' · ' + fin : '') + '</span></button>';
      }).join('') + '</div>';
    } else {
      var key = y + '|' + sit, th = t.th && t.th[key];
      var thH = th ? '<span class="sub">Grade threshold: <a class="rslink" href="#" onclick="pf.thOpen();return false">' + eh(th.file && th.file.name || 'entered by hand') + '</a></span> ' + btn('Edit', 'pf.thEdit()') + btn('Replace', 'pf.thPick()') + btn('Remove', 'pf.thDel()') : btn('Upload grade threshold', 'pf.thPick()');
      thH += sdTask.slot('th:' + pid() + '|' + key);   // "Reading the grade threshold…", retries, or failed with Try again
      function paperRow(c) {
        var n = paperNo(c), it = item(t, y, sit, c), mx = pm(t, n)[0], p = filled(it) ? Math.round(+it.m / mx * 1000) / 10 : null, k = key + '|' + c, ex = edxOf(pid()), ek = ex && ex.code ? exKey(ex, n) : '';
        var pg = p != null && ek ? EDX.grade(EDX.bounds(ex.code, [ek]), Math.round(+it.m * EDX.D[ex.code].p[ek][0] / mx * 100) / 100) : '';   // notional grade of this one paper
        return '<tr><td><b>' + c + '</b><div class="sub">' + eh(pname(t, n)) + '</div></td><td><input type="number" inputmode="decimal" min="0" max="' + mx + '" step="0.5" style="width:70px" value="' + eh(it.m == null ? '' : it.m) + '" placeholder="/' + mx + '" onchange="pf.setMark(\'' + k + '\',this)"></td><td><input type="date" style="width:140px" value="' + eh(it.d || '') + '" onchange="pf.setDone(\'' + k + '\',this.value)" title="Date the paper was done"></td><td class="num" id="pfp-' + c + '">' + (p == null ? '–' : p + '%' + (pg ? ' ' + gbadge(pg) : '')) + '</td></tr>';
      }
      var thead = '<div class="tw"><table><thead><tr><th>Paper</th><th>Mark</th><th>Date done</th><th class="num">Result</th></tr></thead><tbody>';
      var tabs2 = variantsFor(t, y, sit).map(function (v) {
        var cs = rowsFor(t, y, sit).filter(function (c) { return varOf(c) === v; }).sort();
        return '<div style="font-weight:600;margin:14px 0 4px">Variant ' + v + '</div>' + thead + cs.map(paperRow).join('') + '<tr><td></td><td></td><td style="text-align:right"><b>Final Grade</b></td><td class="num" id="pfv-' + v + '">' + finalHtml(t, y, sit, v) + '</td></tr></tbody></table></div>';
      }).join('');
      var oth = otherCodes(t, y, sit);
      if (oth.length) tabs2 += '<div style="font-weight:600;margin:14px 0 4px">Other Variants</div>' + thead + oth.map(paperRow).join('') + '</tbody></table></div>';
      nav = '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">' + btn('‹ ' + y, 'pf.openSit(\'\')') + '<b style="margin-left:6px">' + y + ' · ' + SITS.filter(function (s) { return s[0] === sit; })[0][1] + '</b><span style="margin-left:auto;display:flex;gap:6px;align-items:center;flex-wrap:wrap">' + thH + '</span></div>'
        + (tabs2 || '<div class="sub">No papers for this sitting.</div>')
        + '<div class="hint">' + (th ? 'The final grade follows the grade threshold uploaded for this sitting.' : edxOf(pid()) ? eh(exLine(edxOf(pid()))) + ' Each paper also shows its own notional grade.' : 'No grade threshold uploaded for this sitting, so the final grade uses the percentage boundaries from Grades and Test results.') + ' The final grade shows once every paper the syllabus needs has a mark (' + routeOf(t, y).map(function (sl) { return sl.join(' or '); }).join(', ') + ').</div>'
        + (th && thCodes(t, y, sit) ? '<div class="hint">The variants listed follow the components in the grade threshold.</div>' : '');
    }
    var charts = (t.papers || []).slice().sort().map(function (n) {
      var pts = trendPoints(t, n); if (!pts.length) return '';
      return '<div style="flex:1 1 300px"><div style="font-weight:600;margin-bottom:2px">Paper ' + n + ' <span class="sub">' + eh(pname(t, n)) + ' · in the order done</span></div>' + chart(pts, edxOf(pid()) ? EDX.pcts(EDX.bounds(edxOf(pid()).code, [exKey(edxOf(pid()), n)])) : t.tier, ['', '#E8622C', '#4F46C8', '#C2377D', '#2E9D5B', '#0E7C86', '#8A6D00'][n]) + '</div>';
    }).join('');
    var meta = sdTask.slot(specTaskKey(pid(), t.subj)) + '<div class="sub" style="margin-bottom:4px">' + eh(t.subj) + ' · ' + (edxOf(pid()) ? '9 to 1' : t.tier === 'C' ? 'Core' : 'Extended') + ' · Papers ' + t.papers.slice().sort().join(', ') + ' ' + btn('Change', 'pf.trkSetup()') + '</div><div class="sub" style="margin-bottom:8px">' + (t.spec ? 'Total marks and weights come from the syllabus' + (t.spec.src ? ' (' + eh(t.spec.src) + ')' : '') + '. ' + btn('Review', 'pf.specEdit()') : 'Using the default IGCSE science marks. Upload the syllabus in Resources and the app reads the right ones. ') + btn('Read from syllabus', 'pf.readSpec()') + '</div>';
    return { f: any, h: card('Past Year Paper Tracker', meta + nav + (charts ? '<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--bd)"><b>Trend by paper</b><div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:6px">' + charts + '</div></div>' : '')) };
  }
  function secProgress(sid, P, st) {
    var subs = subjectsOf(st), i = Math.min(ui.pf.sub || 0, subs.length - 1), subj = subs[i], pg = progOf(P, subj), c = progCount(pg), any = false;
    Object.keys(P.prog).forEach(function (k) { P.prog[k].blocks.forEach(function (b) { b.s.forEach(function (s) { if (s.c || s.w) any = true; }); }); });
    var h = '';
    if (subs.length > 1) h += '<div style="margin-bottom:8px"><select onchange="ui.pf.sub=this.selectedIndex;render()" aria-label="Subject">' + subs.map(function (x, k) { return '<option' + (k === i ? ' selected' : '') + '>' + eh(x) + '</option>'; }).join('') + '</select></div>';
    h += sdTask.slot(specTaskKey(sid, subj));   // "Extracting the … syllabus…", retries, or failed with Try again
    var rv = reviewDue(st, subj);
    if (rv) h += '<div class="card" style="margin-bottom:8px;border-color:#B45309"><b>Check for a newer specification</b><div class="sub">The ' + eh(sylLabel(st, subj)) + ' specification was first examined in ' + rv.from + ' and has no end year. Check the exam board\'s website for a newer one. If there is, upload it in Resources and read it again.</div><div style="margin-top:6px">' + btn('Checked for ' + todayISO().slice(0, 4), 'pf.reviewOk()') + '</div></div>';
    if (!pg.blocks.length) {
      h += '<div class="sub" style="margin-bottom:8px">No topics for ' + eh(subj) + ' yet.</div>' + (outlineFor2(P, st, subj) ? btn('Load the ' + eh(sylLabel(st, subj)) + ' syllabus outline', 'pf.loadOutline()', 'pri') + ' ' : (window.rs && rs.find && rs.find(st.board, window.resLevel ? resLevel(st.syllabus) : st.syllabus, subj, examYears(st)[0]) ? btn('Read the ' + eh(sylLabel(st, subj)) + ' syllabus for the topics', 'pf.readTopics()', 'pri') + ' ' : '<div class="hint">Upload the ' + eh(sylLabel(st, subj)) + ' syllabus in Resources and the topics are read from it.</div>')) + btn('+ Block', 'pf.addBlock()');
    } else {
      h += '<div class="sub" style="margin-bottom:8px" id="pgt">' + c[0] + ' of ' + c[1] + ' ticks done (' + (c[1] ? Math.round(c[0] / c[1] * 100) : 0) + '%)</div>';
      var pt = ptsGet(st, subj), ptT = (pt && pt.t) || {};
      var ptHtml = function (b, s) {
        var l = ptT[b.t + '|' + String(s.t).replace(/ \((P1|P2)\)$/, '')]; if (!l || !l.length) return '';
        var p2 = l.filter(function (q) { return q[2] === 'P2'; }).length, p1 = l.filter(function (q) { return q[2] === 'P1'; }).length;
        return '<details style="flex:1 1 100%;margin-top:2px"><summary class="sub" style="cursor:pointer;min-height:32px;display:flex;align-items:center">Points (' + l.length + (p1 ? ' · ' + p1 + ' Paper 1 only' : '') + (p2 ? ' · ' + p2 + ' Paper 2 only' : '') + ')</summary><ul style="margin:4px 0 6px;padding-left:20px;overflow-wrap:anywhere">' + l.map(function (q) { return '<li style="margin:2px 0">' + eh(ptLine(q)) + '</li>'; }).join('') + '</ul></details>';
      };
      h += pg.blocks.map(function (b) {
        var bc = b.s.reduce(function (a, s) { return a + (s.c ? 1 : 0) + (s.w ? 1 : 0); }, 0);
        return '<details style="border:1px solid var(--bd);border-radius:8px;margin-bottom:6px;padding:6px 10px"><summary style="cursor:pointer;display:flex;gap:8px;align-items:center"><b style="flex:1">' + eh(b.t) + '</b><span class="sub" id="pgb-' + b.id + '">' + bc + '/' + b.s.length * 2 + '</span></summary><div style="margin-top:6px">'
          + b.s.map(function (s) { return '<div style="display:flex;gap:12px;align-items:center;padding:4px 0;border-top:1px solid var(--bd);flex-wrap:wrap"><span style="flex:1 1 200px">' + eh(s.t) + '</span><label class="chk"><input type="checkbox"' + (s.c ? ' checked' : '') + ' onchange="pf.tick(\'' + b.id + '\',\'' + s.id + '\',\'c\',this.checked)"> Class</label><label class="chk"><input type="checkbox"' + (s.w ? ' checked' : '') + ' onchange="pf.tick(\'' + b.id + '\',\'' + s.id + '\',\'w\',this.checked)"> Worksheets</label><button class="btn" style="padding:1px 7px" onclick="pf.editSub(\'' + b.id + '\',\'' + s.id + '\')" aria-label="Edit">' + SDI.edit + '</button>' + ptHtml(b, s) + '</div>'; }).join('')
          + '<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">' + btn('+ Sub-block', 'pf.addSub(\'' + b.id + '\')') + btn('Rename block', 'pf.renameBlock(\'' + b.id + '\')') + btn('Delete block', 'pf.delBlock(\'' + b.id + '\')', 'dng') + '</div></div></details>';
      }).join('') + '<div style="margin-top:6px">' + btn('+ Block', 'pf.addBlock()') + '</div>';
    }
    return { f: any, h: card('Progress Notes', h), inner: h };
  }
  /* Parent / guardian follows "Bill to" unless it is typed over; one contact number is shared by every student with the same parent */
  function pkey(x) { return String(x || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function parentOf(st, P) { return (P.profile.parent || '').trim() || (st.billTo || '').trim(); }
  function siblings(sid) { var st = stuOf(sid), k = pkey(parentOf(st, get(sid))); if (!k) return []; return (S.students || []).filter(function (x) { return x.id !== sid && pkey(parentOf(x, get(x.id))) === k; }); }
  function phoneOf(sid, P) { if ((P.profile.phone || '').trim()) return P.profile.phone.trim(); var sb = siblings(sid).map(function (x) { return (get(x.id).profile.phone || '').trim(); }).filter(Boolean); return sb[0] || ''; }
  function lessonParts(st, sf, l, grpMode) {   // the parts of one lesson: [{v, frac, off}] from the weekday slot (a split class has several)
    var d = l.date, m = /^Replacement class for (\d\d)\/(\d\d)/.exec(l.note || ''); if (l.extra && m) d = String(l.date).slice(0, 4) + '-' + m[2] + '-' + m[1];
    var segs = segsOf(sf[dowOf(d)]);
    if (segs.length > 1) { var tot = segs.reduce(function (a, x) { return a + (+x.h || 0); }, 0) || 1, at = 0; return segs.map(function (x) { var f = (+x.h || 0) / tot, o = { v: x.v, frac: f, off: at }; at += f; return o; }); }
    if (segs.length === 1) return [{ v: segs[0].v, frac: 1, off: 0 }];
    if (!l.extra && !Object.keys(sf).some(function (d) { return sf[d]; }) && groupsOf(st).length === 1) return [{ v: 'g:' + groupsOf(st)[0], frac: 1, off: 0 }];   // one group class and no slots saved: every class is that group's
    if (grpMode) return l.extra ? [{ v: 'g:' + (gKeys(st)[0] || ''), frac: 1, off: 0 }] : [];
    var t = subjTabs(st); return t.length ? [{ v: 's:' + t[0], frac: 1, off: 0 }] : [];
  }
  function lessonsOf(sid) {
    var b = baseId(sid), k = subjKeyOf(sid), ls = (S.lessons || []).filter(function (l) { return l.studentId === b; });
    if (!k || isGrpId(sid)) return ls;
    var st = stuOf(b); if (!st) return ls;
    var grpMode = !!(ui.pf.gdg === sid && ui.pf.gk), want = grpMode ? 'g:' + ui.pf.gk : 's:' + k;
    if (!grpMode && !hasSubSlots(st)) return ls;
    var sf = slotsOf(st), out = [];
    ls.forEach(function (l) {
      var fr = 0, off = 0, first = true;
      lessonParts(st, sf, l, grpMode).forEach(function (p) { if (String(p.v).toLowerCase() === want) { if (first) { off = p.off; first = false; } fr += p.frac; } });
      if (!fr) return;
      if (fr >= 0.999) { out.push(l); return; }
      var c = Object.assign({}, l, { hours: Math.round((+l.hours || 0) * fr * 100) / 100 });
      if (l.time) { var mm = /^(\d{1,2}):(\d{2})$/.exec(l.time); if (mm) { var t0 = Math.round(+mm[1] * 60 + +mm[2] + off * (+l.hours || 0) * 60); c.time = ('0' + Math.floor(t0 / 60) % 24).slice(-2) + ':' + ('0' + t0 % 60).slice(-2); } }
      out.push(c);
    });
    return out;
  }
  var WDN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function fd(iso) { return WDN[new Date(iso + 'T12:00:00').getDay()] + ' ' + ddmy(iso); }
  function r2h(n) { return Math.round((+n || 0) * 100) / 100; }
  function monthsOf(sid, pred) { var o = {}; lessonsOf(sid).forEach(function (l) { if (pred(l)) o[String(l.date).slice(0, 7)] = 1; }); return Object.keys(o).sort().reverse(); }
  /* what happened in one month: conducted, cancelled, additional and replacement classes */
  function attDetail(sid, m) {
    var all = lessonsOf(sid), ls = all.filter(function (l) { return String(l.date).indexOf(m) === 0; }).sort(function (a, b) { return a.date + (a.time || '') < b.date + (b.time || '') ? -1 : 1; }), t = todayISO(), d = { conducted: [], cancelled: [], additional: [], replacement: [], raw: [] };
    ls.forEach(function (l) {
      var rep = /^Replacement class for/.test(l.note || '');
      if (l.status === 'Cancelled') {
        if (l.note === 'Replaced') return;
        var n = l.note || ''; var rg0 = lessonRange(l), rg = rg0 ? ', ' + rg0.replace('–', ' - ') : ''; d.cancelled.push(fd(l.date) + rg + (l.extra ? ' (extra class)' : '') + (n ? ' - ' + n : '')); d.raw.push({ d: fd(l.date) + rg + (l.extra ? ' (extra class)' : ''), r: n }); return;
      }
      if (l.extra) {
        var tm = l.time ? ', ' + l.time + ' - ' + endHM(l.time, l.hours) : '', up = '';
        if (rep) {
          var dd = String(l.note).slice(-5), orig = all.filter(function (o) { return o.status === 'Cancelled' && o.note === 'Replaced' && dm(o.date) === dd; }).sort(function (a, b) { return Math.abs(new Date(a.date) - new Date(l.date)) - Math.abs(new Date(b.date) - new Date(l.date)); })[0];
          d.replacement.push((orig ? fd(orig.date) : dd) + ' replaced on ' + fd(l.date) + tm + up);
        } else d.additional.push(fd(l.date) + tm + up);
        return;
      }
      if (l.status === 'Present') { var rc = lessonRange(l); d.conducted.push(fd(l.date) + (rc ? ', ' + rc.replace('–', ' - ') : '')); }
    });
    return d;
  }
  function secAttendance(sid) {
    var t = todayISO(), ls = lessonsOf(sid).filter(function (l) { return l.date <= t && (l.status === 'Present' || l.status === 'Cancelled'); });
    var ms = monthsOf(sid, function (l) { return l.date <= t || l.extra; }).slice(0, 12), byM = {};
    lessonsOf(sid).forEach(function (l) { if (l.status === 'Present') { var m = String(l.date).slice(0, 7); byM[m] = (byM[m] || 0) + (+l.hours || 0); } });
var cm = t.slice(0, 7), cd = attDetail(sid, cm), lists = '';
    function lg(title, arr) { return arr.length ? '<div style="margin-bottom:14px"><b>' + title + '</b>' + arr.map(function (x) { return '<div>' + x + '</div>'; }).join('') + '</div>' : ''; }
    lists = lg('Replacement class', cd.replacement.map(eh)) + lg('Additional class', cd.additional.map(eh)) + lg('Cancelled class', cd.raw.map(function (x) { return '<s>' + eh(x.d) + '</s>' + (x.r ? ' - ' + eh(x.r) : ''); }));
    if (lists) lists = '<div class="sub" style="margin-bottom:6px">' + monthLabel(cm) + '</div>' + lists;
    var h = lists + (ms.length ? '<div class="tw"><table><thead><tr><th>Month</th><th class="num">Hours</th></tr></thead><tbody>' + ms.map(function (m) { return '<tr style="cursor:pointer" onclick="pf.attMonth(\'' + m + '\')"><td>' + monthLabel(m) + ' <span class="sub">›</span></td><td class="num mono">' + r2h(byM[m]) + '</td></tr>'; }).join('') + '</tbody></table></div><div class="sub" style="margin-top:6px">Press a month to see its dates.</div>' : '<div class="sub">No classes yet.</div>');
    return { f: ls.length > 0, h: card('Attendance Summary', h, btn('Open Attendance', "(window.sdGo||go)('attendance')")) };
  }
  function attList(title, a) { return '<div class="sec"><h4>' + title + ' (' + a.length + ')</h4>' + (a.length ? a.map(function (x) { return '<div style="padding:2px 0">' + eh(x) + '</div>'; }).join('') : '<div class="sub">None</div>') + '</div>'; }
  var _attMonth = function (m) {
    var d = attDetail(pid(), m);
    openDrawer(monthLabel(m), attList('Classes conducted', d.conducted) + attList('Classes cancelled', d.cancelled) + attList('Additional classes', d.additional) + attList('Replacement classes', d.replacement), '<span style="flex:1"></span><button class="btn pri" onclick="closeDrawer()">Close</button>');
  };
  /* billing: lessons billed in a month, grouped by week for weekly-paying students */
  function billMonth(sid, m) {
    var st = stuOf(sid), wk = st && typeof isWeekly === 'function' && isWeekly(st), ls = lessonsOf(sid).map(function (l) { return st && window.indPart ? indPart(stuOf(baseId(sid)), l) : l; }).filter(function (l) { return l && billable(l) && String(l.date).indexOf(m) === 0; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }), bm = {}, rates = {}, h = 0, amt = 0;
    ls.forEach(function (l) { var k = wk ? weekStart(l.date, m) : m, r = rateFor(baseId(sid), l.date) || 0, a = r2h((+l.hours || 0) * r); (bm[k] = bm[k] || []).push({ date: l.date, hours: +l.hours || 0, rate: r, amt: a }); rates[r] = 1; h += +l.hours || 0; amt += (+l.hours || 0) * r; });
    var bs = Object.keys(bm).sort().map(function (k) { return { key: k, lines: bm[k], paid: isPaid(baseId(sid), k), amt: bm[k].reduce(function (a, x) { return a + x.hours * x.rate; }, 0) }; }), pn = bs.filter(function (b) { return b.paid; }).length;
    return { weekly: wk, hours: h, amt: amt, rates: Object.keys(rates).map(Number).sort(function (a, b) { return a - b; }), buckets: bs, status: !bs.length ? '' : pn === bs.length ? 'Paid' : pn === 0 ? 'Unpaid' : 'Partly paid', owed: bs.filter(function (b) { return !b.paid; }).reduce(function (a, b) { return a + b.amt; }, 0) };
  }
  function rateTxt(rs) { return rs.length ? rs.map(function (r) { return rm(r); }).join(' / ') : '–'; }
  function secBilling(sid) {
    if (ui.pf.gdg === sid && ui.pf.gk) {
      var gk = ui.pf.gk, b0 = baseId(sid), cf = gbAll()[gk] || {}, mons = {}; (S.lessons || []).forEach(function (l) { if (l.studentId === b0) mons[String(l.date).slice(0, 7)] = 1; });
      var rowsG = Object.keys(mons).sort().reverse().map(function (mo) {
        var its = groupItems(mo).filter(function (x) { return String(x.st.id).split('|')[0] === '_g:' + gk; }); if (!its.length) return null;
        var mine = its.filter(function (x) { return String(x.st.id).split('|')[1] === b0; })[0] || its[0];
        return { m: mo, x: mine, owe: !mine.paid && !mine.missing && owingNow(mine) ? mine.amount : 0 };
      }).filter(Boolean), owedG = rowsG.reduce(function (a, r) { return a + r.owe; }, 0), nP = rowsG.filter(function (r) { return !r.x.paid; }).length;
      var who = cf.mode === 'split' ? 'The class fee is split equally between the students who attended. Each month shows this student\'s share.' : 'The class fee is billed once to ' + eh((rowsG[0] && rowsG[0].x.st.billTo) || cf.payer || (grpMembers(gk)[0] && (grpMembers(gk)[0].billTo || grpMembers(gk)[0].name)) || 'one Bill to') + ', whatever the number of students.';
      var hG = '<div style="margin-bottom:8px"><div class="sub">Outstanding balance</div><div class="pfbig">' + rm(owedG) + '</div></div><div class="tw"><table><thead><tr><th>Month</th><th class="num">Hours</th><th class="num">Hourly rate</th><th class="num">Amount</th><th>Status</th></tr></thead><tbody>' + (rowsG.length ? rowsG.slice(0, 12).map(function (r) { var rt = Object.keys(r.x.byRate).map(Number).sort(function (a, b) { return a - b; }).map(function (v) { return rm(v); }).join(' / '); return '<tr><td>' + monthLabel(r.m) + '</td><td class="num mono">' + r2h(r.x.hours) + '</td><td class="num mono">' + (r.x.missing ? '<span class="badge b-a">no rate</span>' : rt) + '</td><td class="num mono">' + rm(r.x.amount) + '</td><td><span class="badge ' + (r.x.paid ? 'b-g' : 'b-a') + '">' + (r.x.paid ? 'Paid' : 'Unpaid') + '</span></td></tr>'; }).join('') : '<tr><td colspan="5" class="sub">No billed classes yet.</td></tr>') + '</tbody></table></div><div class="sub" style="margin-top:6px">' + (nP ? nP + ' month' + (nP === 1 ? '' : 's') + ' not fully paid. ' : '') + who + '</div>';
      return { f: true, h: card('Billing Summary', hG, btn('Group billing', 'gbForm(\'' + gk.replace(/'/g, "\\'") + '\')') + btn('Open Billings', "(window.sdGo||go)('billing')")) };
    }
    var ms = monthsOf(sid, function (l) { var s0 = stuOf(baseId(sid)); return billable(l) && !!(s0 && window.indPart ? indPart(s0, l) : l); }), info = ms.map(function (m) { return { m: m, b: billMonth(sid, m) }; }), owed = info.reduce(function (a, x) { return a + x.b.owed; }, 0), unpaid = info.filter(function (x) { return x.b.status !== 'Paid'; }).length;
    var h = info.length ? '<div style="margin-bottom:8px"><div class="sub">Outstanding balance</div><div class="pfbig">' + rm(owed) + '</div></div><div class="tw"><table><thead><tr><th>Month</th><th class="num">Hours</th><th class="num">Hourly rate</th><th class="num">Amount</th><th>Status</th></tr></thead><tbody>' + info.slice(0, 12).map(function (x) { return '<tr style="cursor:pointer" onclick="pf.billMonth(\'' + x.m + '\')"><td>' + monthLabel(x.m) + ' <span class="sub">›</span>' + (x.b.weekly ? ' <span class="sub">weekly</span>' : '') + '</td><td class="num mono">' + r2h(x.b.hours) + '</td><td class="num mono">' + rateTxt(x.b.rates) + '</td><td class="num mono">' + rm(x.b.amt) + '</td><td>' + (x.b.status === 'Paid' ? '<span class="badge b-p">Paid</span>' : '<span class="badge b-a">' + x.b.status + '</span>') + '</td></tr>'; }).join('') + '</tbody></table></div><div class="sub" style="margin-top:6px">' + unpaid + ' month' + (unpaid === 1 ? '' : 's') + ' not fully paid. Press a month to see every class billed.</div>' : '<div class="sub">No billable classes yet.</div>';
    return { f: info.length > 0, h: card('Billing Summary', h, btn('Open Billings', "(window.sdGo||go)('billing')")), inner: h || '<div class="sub">No billed classes yet.</div>' };
  }
  var _billMonth = function (m) {
    var b = billMonth(pid(), m), h = '';
    b.buckets.forEach(function (k) {
      h += '<div class="sec"><h4>' + (b.weekly ? 'Week of ' + ddmy(k.key) : monthLabel(m)) + ' ' + (k.paid ? '<span class="badge b-p">Paid</span>' : '<span class="badge b-a">Unpaid</span>') + '</h4><div class="tw"><table><thead><tr><th>Class date</th><th class="num">Hours</th><th class="num">Hourly rate</th><th class="num">Amount</th></tr></thead><tbody>'
        + k.lines.map(function (x) { return '<tr><td>' + fd(x.date) + '</td><td class="num mono">' + r2h(x.hours) + '</td><td class="num mono">' + rm(x.rate) + '</td><td class="num mono">' + rm(x.amt) + '</td></tr>'; }).join('') + '<tr><td colspan="3"><b>Total</b></td><td class="num mono"><b>' + rm(k.amt) + '</b></td></tr></tbody></table></div></div>';
    });
    h += '<div class="sec"><b>Month total: ' + rm(b.amt) + '</b></div>';
    openDrawer(monthLabel(m) + (b.weekly ? ' (billed weekly)' : ''), h, '<span style="flex:1"></span><button class="btn pri" onclick="closeDrawer()">Close</button>');
  };
  function secDocs(sid, P) {
    var h = P.docs.length ? P.docs.map(function (d) { return '<div style="display:flex;gap:8px;align-items:center;padding:4px 0;border-top:1px solid var(--bd)"><a href="' + eh(d.url) + '" target="_blank" rel="noopener" style="flex:1;word-break:break-all">' + eh(d.name || d.url) + '</a><button class="btn" style="padding:1px 7px" onclick="pf.delDoc(\'' + d.id + '\')" aria-label="Remove">' + SDI.close + '</button></div>'; }).join('') : '<div class="sub">No documents yet. Add a link to a file in Google Drive (reports, scripts, marked papers).</div>';
    return { f: P.docs.length > 0, h: card('Documents', h, btn('+ Link', 'pf.addDoc()')) };
  }


  var st = document.createElement('style');
  st.textContent = '.pfhero{display:flex;gap:16px;flex-wrap:wrap;align-items:center;background:var(--panel);border:1px solid var(--bd);border-radius:16px;padding:16px;margin-bottom:14px;box-shadow:0 1px 6px rgba(15,76,92,.06)}'
  + '.pfav{width:64px;height:64px;border-radius:50%;background:var(--sun,#F7E9A0);color:var(--teal);display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:600;flex:none}'
  + '.pfname{font-size:24px;font-weight:600;color:var(--teal)}.pfsyl{display:inline-block;background:var(--panel2);color:var(--teal);border-radius:8px;padding:1px 10px;font-size:12px;font-weight:600}'
  + '.pfcalc{background:none;border:0;cursor:pointer;color:var(--tx);opacity:.35;padding:4px;border-radius:8px}.pfcalc:hover,.pfcalc:focus-visible{opacity:.9;background:rgba(0,0,0,.05)}'
  + '.pffold{margin:18px 0}.pftabs{display:flex;gap:3px;padding:0 22px;flex-wrap:wrap;align-items:flex-end;position:relative;z-index:1;margin-bottom:-3px}'
  + '.pftab{border:3px solid #7A2F6B;border-bottom:0;border-radius:16px 16px 0 0;padding:7px 18px 6px;background:var(--c);color:#fff;font-weight:600;font-size:13px;cursor:pointer;font-family:inherit}'
  + '.pftab.on{background:var(--panel);color:var(--tx);padding-top:10px;border-bottom:3px solid var(--panel)}'
  + '.pfframe{background:#A64A94;border:3px solid #7A2F6B;border-radius:22px;padding:14px}'
  + '.pfsheet{background:var(--bg);border:2px solid #7A2F6B;border-radius:6px;padding:14px;background-image:repeating-linear-gradient(transparent 0 27px,rgba(122,47,107,.10) 27px 28px)}'
  + '.pfgname{font-size:20px;font-weight:600;color:var(--teal)}'
  + '.pfid{flex:1 1 200px}.pfinfo{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px 16px;margin:10px 0;font-size:14px}'
  + '.pfkpi{display:flex;gap:8px;flex-wrap:wrap;width:100%}.pft{flex:1 1 90px;background:var(--panel2);border-radius:12px;padding:8px 12px;min-width:90px}.pft span{display:block;font-size:12px;color:var(--mut)}.pft b{font-size:20px;color:var(--teal)}.pft small{font-size:12px;font-weight:400;color:var(--mut)}'
  + '.pftiles{display:flex;gap:8px;flex-wrap:wrap}'
  + '.pfsec{margin:0 0 14px}.pfw{container-type:inline-size}.pfact>*{white-space:nowrap}@container (max-width:560px){.pfw .pfsec>summary{flex-wrap:wrap;row-gap:6px}.pfw .pfsec>summary::after{content:"";order:1;flex-basis:100%;height:0}.pfw .pfsec>summary .pfact{order:2}.pfw .pfsec>summary .pfchev{order:3}}.pfsec>summary{list-style:none;display:flex;align-items:flex-end;flex-wrap:nowrap;gap:8px;cursor:pointer;margin-bottom:-14px;position:relative;z-index:1;padding-right:4px}.pfsec>summary::-webkit-details-marker{display:none}'
  + '.pfpill{background:var(--teal);color:#fff;border-radius:14px 14px 14px 4px;padding:7px 14px 7px 12px;font-weight:600;font-size:15px;display:inline-flex;flex:0 1 auto;gap:8px;align-items:center;box-shadow:0 2px 6px rgba(15,76,92,.25)}.pfpill i{font-style:normal;opacity:.85}'
  + '.pfact{margin-left:auto;display:flex;align-items:center;gap:6px;flex-wrap:nowrap;flex:none;align-self:flex-end;margin-bottom:-4px}.pfact .btn{height:32px!important;min-height:32px!important;padding:0 10px!important;font-size:13px!important;white-space:nowrap;background:var(--panel,#fff)}.pfact .pfhide{width:32px;min-width:32px!important;padding:0!important;justify-content:center}.pfchev{color:var(--mut);display:grid;place-items:center;width:28px;height:32px;flex:none;align-self:flex-end;margin-bottom:-4px;transition:transform .15s}.pfsec:not([open]) .pfchev{transform:rotate(-90deg)}'
  + '.pfbody{background:var(--panel);border:1px solid var(--bd);border-radius:16px;padding:26px 16px 14px;box-shadow:0 1px 6px rgba(15,76,92,.06)}.pfsec:not([open])>summary{margin-bottom:0}'
  + '.pfrow{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px}.pfrow .pfsec{margin:0 0 14px}'
  + '.pfnf{font-size:12px;color:var(--mut);background:var(--panel2);border-radius:999px;padding:2px 10px;margin-top:14px}'
  + '.pftop{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start;justify-content:space-between}.pfbtns{display:flex;gap:8px;flex-wrap:wrap}.pfgrow{display:flex;align-items:center;gap:14px}.pfgrow .pfnamesel{max-width:calc(100% - 140px);min-width:0}.pfgrow .btn{flex:none;white-space:nowrap}.pfnamesel option{font-size:14px;font-weight:400;color:#16323b}.pfnamesel{field-sizing:content;font-size:24px;font-weight:600;color:var(--teal);border:0;background:transparent;padding:0;max-width:100%;cursor:pointer;font-family:inherit}.pfsched{margin:8px 0 2px;font-size:14px}.pft small{display:block;font-size:12px}'
  + '.pfw{position:relative}.pfw>.pfsec{margin:0 0 14px}.pfzr,.pfzl{position:absolute;top:0;bottom:14px;width:34px;display:flex;justify-content:center;padding-top:30px}.pfzr{right:-36px}.pfzl{left:-36px}'
  + '.pfmv{width:26px;height:26px;border-radius:50%;border:1px solid var(--bd);background:transparent;color:var(--mut);display:flex;align-items:center;justify-content:center;font-size:14px;padding:0;cursor:pointer;opacity:0;transition:opacity .12s;touch-action:none}'
  + '.pfzr:hover .pfmv,.pfzl:hover .pfmv,.pfmv:focus{opacity:1;background:var(--panel)}.pfhide{padding:4px 8px!important;color:var(--mut)}'
  + '.pfminus{width:26px;height:26px;border-radius:50%;border:0;background:#C9CFD0;color:#fff;font-size:16px;line-height:1;cursor:pointer;padding:0}'
  + '.pfor{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--bd);border-radius:10px;margin-bottom:6px;background:var(--panel)}.pfor span{flex:1}'
  + '@media (hover:none){.pfzr,.pfzl{display:none}#pfroot .pfw{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}#pfroot input,#pfroot textarea{-webkit-user-select:text;user-select:text}}'
  + '.pfbig{font-size:32px;font-weight:600;color:var(--teal);line-height:1.1}'
  + '.pfbars{display:flex;gap:5px;align-items:flex-end;height:64px;flex:1 1 160px;min-width:140px}.pfbar{flex:0 1 34px;display:flex;flex-direction:column;justify-content:flex-end;height:100%;align-items:center;font-size:12px;color:var(--mut)}.pfbar i{display:block;width:100%;max-width:26px;background:#2E9D5B;border-radius:3px 3px 0 0}'
  + '#pfroot .btn.pri{background:var(--teal);border-color:var(--teal)}';
  document.head.appendChild(st);
  /* ---- group classes: one overview and a folder with a tab for each student ---- */
  function gKeys(st) { return (window.groupsOf ? groupsOf(st) : []).map(function (g) { return g.toLowerCase(); }); }
  function showsAlone(st) {   // a student in group classes also has an own portfolio only when some time slot is for a subject, not a group
    if (!gKeys(st).length) return true; return hasSubSlots(st);
  }
  function byName(a, b) { return String(a.name).toLowerCase() < String(b.name).toLowerCase() ? -1 : String(a.name).toLowerCase() > String(b.name).toLowerCase() ? 1 : 0; }
  function entriesOf(list) {   // single students and every group class, in alphabetical order
    var out = [], gs = {};
    list.forEach(function (x) {
      if (showsAlone(x)) out.push({ v: x.id, label: x.name });
      groupsOf(x).forEach(function (g) { var k = g.toLowerCase(); if (!gs[k]) { gs[k] = { v: 'grp:' + k, label: 'Group: ' + g }; out.push(gs[k]); } });
    });
    return out.sort(function (a, b) { return a.label.toLowerCase() < b.label.toLowerCase() ? -1 : 1; });
  }
  function entrySel(list, sid) {
    var cur = ui.pf.gk ? 'grp:' + ui.pf.gk : sid;
    return '<select class="pfnamesel" onchange="pf.pickEntry(this.value)" aria-label="Student or group">' + entriesOf(list).map(function (e) { return '<option value="' + eh(e.v) + '"' + (e.v === cur ? ' selected' : '') + '>' + eh(e.label) + '</option>'; }).join('') + '</select>';
  }
  var FCOL = ['#C7679A', '#E39B93', '#5FAFBB', '#8E7CC3', '#E2B04A', '#6FAE74'];
  function gcard(title, icon, inner) {
    var k = 'G:' + title, col = ui.pf.col && ui.pf.col[k];
    return '<div class="pfw"><details class="pfsec"' + (col ? '' : ' open') + ' ontoggle="ui.pf.col=ui.pf.col||{};ui.pf.col[\'' + k + '\']=!this.open"><summary><span class="pfpill"><span aria-hidden="true">' + icon + '</span> ' + title + '</span><span class="pfchev"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></span></summary><div class="pfbody">' + inner + '</div></details></div>';
  }
  function gLink(m) { if (m.sub) return '<a href="#" onclick="pf.sTab(\'' + m.sub.replace(/'/g, '') + '\');return false">' + eh(m.name) + '</a>'; return '<a href="#" onclick="pf.gTab(\'' + m.id + '\');return false">' + eh(m.name) + '</a>'; }
  function groupChart(ms) {
    var W = 640, H = 250, L0 = 32, R0 = 12, T0 = 12, B0 = 34, w = W - L0 - R0, h = H - T0 - B0, all = [], ser = [];
    ms.forEach(function (m, i) {
      var pts = get(m.id).tests.map(function (x) { return { d: x.date, v: testPct(x), n: x.name }; }).filter(function (q) { return q.v != null && q.d; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
      pts.forEach(function (q) { q.t = new Date(q.d + 'T12:00:00').getTime(); all.push(q.t); });
      ser.push({ m: m, c: FCOL[i % FCOL.length], pts: pts });
    });
    if (!all.length) return '<div class="sub">No test results yet for anyone in this group.</div>';
    var t0 = Math.min.apply(null, all), t1 = Math.max.apply(null, all);
    function X(t) { return L0 + (t1 === t0 ? w / 2 : (t - t0) / (t1 - t0) * w); } function Y(v) { return T0 + (100 - v) / 100 * h; }
    var sv = '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;max-width:760px;height:auto" role="img" aria-label="Test results of each student over time">';
    [0, 25, 50, 75, 100].forEach(function (g) { sv += '<line x1="' + L0 + '" x2="' + (W - R0) + '" y1="' + Y(g) + '" y2="' + Y(g) + '" stroke="currentColor" stroke-opacity=".12"/><text x="' + (L0 - 4) + '" y="' + (Y(g) + 3) + '" font-size="9" text-anchor="end" fill="currentColor" fill-opacity=".6">' + g + '</text>'; });
    var ticks = t1 === t0 ? [t0] : [0, 1, 2, 3, 4].map(function (i) { return t0 + (t1 - t0) * i / 4; });
    ticks.forEach(function (t) { var d = new Date(t), lb = ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + String(d.getFullYear()).slice(2); sv += '<text x="' + X(t) + '" y="' + (H - 14) + '" font-size="9" text-anchor="middle" fill="currentColor" fill-opacity=".7">' + lb + '</text>'; });
    ser.forEach(function (q) {
      if (q.pts.length > 1) sv += '<polyline fill="none" stroke="' + q.c + '" stroke-width="2.2" points="' + q.pts.map(function (p) { return X(p.t) + ',' + Y(p.v); }).join(' ') + '"/>';
      q.pts.forEach(function (p) { sv += '<circle cx="' + X(p.t) + '" cy="' + Y(p.v) + '" r="4" fill="' + q.c + '"><title>' + eh(q.m.name + ' · ' + p.n + ' · ' + p.v + '%') + '</title></circle>'; });
    });
    sv += '</svg>';
    return sv + '<div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:6px">' + ser.map(function (q) { return '<span class="sub" style="display:inline-flex;align-items:center;gap:5px"><i style="width:12px;height:12px;border-radius:50%;background:' + q.c + ';display:inline-block"></i>' + eh(q.m.name) + (q.pts.length ? '' : ' (no tests)') + '</span>'; }).join('') + '</div>';
  }
  var GSEC = [{ k: 'g_exams', t: 'Exam', i: SDI.note }, { k: 'g_progress', t: 'Progress Notes', i: SDI.check }, { k: 'g_att', t: 'Attendance Summary', i: SDI.cal }, { k: 'g_docs', t: 'Documents', i: SDI.folder }, { k: 'g_grades', t: 'Grade progress', i: SDI.trend }, { k: 'g_bill', t: 'Billing Summary', i: SDI.card }];
  GSEC.forEach(function (q) { KTITLE[q.k] = q.t; });
  function gAct(key, gid, sj) {   // the buttons in the top right of a section, like Add Exam and Select Exams
    if (key !== 'g_bill') return '';
    return (sj ? '' : btn('Group billing', 'gbForm(\'' + String(gid).slice(3).replace(/'/g, "\\'") + '\')')) + btn('Open Billings', "(window.sdGo||go)('billing')");
  }
  function groupSec(key, ms, gid, mode) {
    var t = todayISO(), sj = mode === 'subj', who = sj ? 'Subject' : 'Student';
    if (key === 'g_exams') {
      var ex = {}; ms.forEach(function (m) { upcomingExams(m.id).forEach(function (e) { (ex[e.id] = ex[e.id] || { e: e, n: [] }).n.push(m); }); });
      var exs = Object.keys(ex).map(function (k) { return ex[k]; }).sort(function (a, b) { return a.e.date < b.e.date ? -1 : 1; });
      return exs.length ? '<div class="tw"><table><thead><tr><th>Date</th><th>Exam</th><th>' + who + 's</th><th class="num">Countdown</th></tr></thead><tbody>' + exs.map(function (q) { var d = diffDays(t, q.e.date); return '<tr><td class="mono">' + ddmy(q.e.date) + (q.e.time ? ' ' + eh(q.e.time) : '') + '</td><td>' + eh([q.e.board, q.e.level, q.e.subject].filter(Boolean).join(' ')) + (q.e.paper ? ' <span class="sub">' + eh(q.e.paper) + '</span>' : '') + '</td><td>' + q.n.map(function (m) { return eh(m.name); }).join(', ') + '</td><td class="num">' + (d === 0 ? 'Today' : d + ' day' + (d === 1 ? '' : 's')) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="sub">No upcoming exams for this group.</div>';
    }
    if (key === 'g_bill') {
      if (sj) return secBilling(baseId(ms[0].id)).inner + '<div class="sub" style="margin-top:6px">All subjects together. Group class lessons are billed under the group class.</div>';
      var gk = String(gid).slice(3), mons = {}; ms.forEach(function (m) { lessonsOf(m.id).forEach(function (l) { mons[String(l.date).slice(0, 7)] = 1; }); });
      var rows = Object.keys(mons).sort().reverse().map(function (mo) {
        var its = groupItems(mo).filter(function (x) { return String(x.st.id).split('|')[0] === '_g:' + gk; }); if (!its.length) return '';
        var tot = its.reduce(function (a, x) { return a + x.amount; }, 0), paid = its.every(function (x) { return x.paid; });
        return '<tr><td>' + monthLabel(mo) + '</td><td class="num">' + its[0].count + '</td><td class="num mono">' + r2h(its[0].hours) + '</td><td>' + its.map(function (x) { return eh(x.st.billTo); }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(', ') + (its.length > 1 ? ' <span class="sub">split ' + its.length + ' ways</span>' : '') + '</td><td class="num mono">' + rm(tot) + '</td><td>' + (its[0].missing ? '<span class="badge b-a">no rate</span>' : paid ? '<span class="badge b-g">Paid</span>' : '<span class="badge b-a">Unpaid</span>') + '</td></tr>';
      }).join('');
      return (rows ? '<div class="tw"><table><thead><tr><th>Month</th><th class="num">Classes</th><th class="num">Hours</th><th>Bill to</th><th class="num">Fee</th><th>Status</th></tr></thead><tbody>' + rows + '</tbody></table></div><div class="sub" style="margin-top:6px">Billed once per class, whatever the number of students.</div>' : '<div class="sub">No billed classes yet.' + (function () { var n = 0; ms.forEach(function (m) { lessonsOf(m.id).forEach(function (l) { if (!l.extra && l.status === 'Present') n++; }); }); return n ? ' ' + n + ' attended lessons of these students are not linked to this class. In each student\'s time slots, choose this group class for the class day.' : ''; })() + '</div>') ; 
    }
    if (key === 'g_progress' && sj) {
      var pr = ms.map(function (m) { var P = get(m.id), kk = Object.keys(P.prog || {}).filter(function (x) { return x.toLowerCase() === m.name.toLowerCase(); })[0], pg = kk ? P.prog[kk] : null; if (!pg || !pg.blocks.length) return '<tr><td>' + gLink(m) + '</td><td class="sub" colspan="3">No topics yet</td></tr>'; var c = progCount(pg), pc = c[1] ? Math.round(c[0] / c[1] * 100) : 0; return '<tr><td>' + gLink(m) + '</td><td class="num">' + c[0] + ' of ' + c[1] + ' ticks</td><td style="min-width:120px"><div style="height:8px;border-radius:6px;background:rgba(0,0,0,.08);overflow:hidden"><div style="height:8px;width:' + pc + '%;background:#2E9D5B"></div></div></td><td class="num">' + pc + '%</td></tr>'; });
      return '<div class="tw"><table><thead><tr><th>Subject</th><th class="num">Done</th><th></th><th class="num">%</th></tr></thead><tbody>' + pr.join('') + '</tbody></table></div>';
    }
    if (key === 'g_progress') return '<div class="sub" style="margin-bottom:8px">Progress notes are kept for the whole class, not for each student.</div>' + secProgress(gid, get(gid), stuOf(gid)).inner;
    if (key === 'g_att') return '<div class="tw"><table><thead><tr><th>' + who + '</th><th class="num">Classes attended</th><th class="num">Hours</th><th class="num">Cancelled</th></tr></thead><tbody>' + ms.map(function (m) {
      var ls = lessonsOf(m.id).filter(function (l) { return l.date <= t; }), pres = ls.filter(function (l) { return l.status === 'Present'; }), hrs = pres.reduce(function (a, l) { return a + (+l.hours || 0); }, 0), canc = ls.filter(function (l) { return l.status === 'Cancelled' && l.note !== 'Replaced'; }).length;
      return '<tr><td>' + gLink(m) + '</td><td class="num">' + pres.length + '</td><td class="num mono">' + (Math.round(hrs * 100) / 100) + '</td><td class="num">' + canc + '</td></tr>'; }).join('') + '</tbody></table></div>';
    if (key === 'g_docs') {
      var dc = []; if (sj) get(baseId(ms[0].id)).docs.forEach(function (d) { dc.push('<div style="display:flex;gap:10px;padding:4px 0;border-top:1px solid var(--bd)"><span class="sub" style="min-width:110px">All subjects</span><a href="' + eh(d.url) + '" target="_blank" rel="noopener" style="word-break:break-all">' + eh(d.name || d.url) + '</a></div>'); });
      ms.forEach(function (m) { get(m.id).docs.forEach(function (d) { dc.push('<div style="display:flex;gap:10px;padding:4px 0;border-top:1px solid var(--bd)"><span class="sub" style="min-width:110px">' + eh(m.name) + '</span><a href="' + eh(d.url) + '" target="_blank" rel="noopener" style="word-break:break-all">' + eh(d.name || d.url) + '</a></div>'); }); });
      return dc.length ? dc.join('') : '<div class="sub">No documents yet. Add links inside a student tab.</div>';
    }
    return groupChart(ms);
  }
  function groupInfoHtml(ms, k) {
    var st = stuOf('_g:' + k), m0 = ms[0], sf = {}; try { sf = JSON.parse(m0.slotFor || '{}') || {}; } catch (e) { }
    var tm = typeof schedAt === 'function' ? schedAt(m0, todayISO()) : { t: {}, h: +m0.defaultHours || 1 };
    var days = Object.keys(sf).filter(function (d) { return segsOf(sf[d]).some(function (x) { return String(x.v).toLowerCase() === 'g:' + k; }); });
    var wk = days.map(function (d) { return d + (tm.t[d] ? ' ' + tm.t[d] + '–' + endHM(tm.t[d], tm.h) : ''); }).join(' · ');
    function kv2(a, v) { return v ? '<div><span class="sub">' + a + '</span><div>' + v + '</div></div>' : ''; }
    var info = kv2('Exam board', eh(st.board || '')) + kv2('Level', eh(sylTxt(st) || st.level || '')) + kv2('Subject', eh(st.subject)) + kv2('Students (' + ms.length + ')', ms.map(gLink).join(', ')) + kv2('Location', eh(st.location || ''));
    return (wk ? '<div class="pfsched" style="margin:8px 0"><span class="sub">Weekly class</span> <b>' + eh(wk) + '</b></div>' : '<div class="sub" style="margin:8px 0">Choose this class for a day in each student\'s time slots to show its weekly time here.</div>') + '<div class="pfinfo">' + info + '</div>';
  }
  function groupPage(sid, list) {
    var k = ui.pf.gk, ms = list.filter(function (x) { return gKeys(x).indexOf(k) >= 0; }).sort(byName), gid = '_g:' + k, GP = get(gid);
    var ov = ui.pf.gov !== false;
    ui.pf.gd = ov ? gid : '';
    var head = '<div class="pfhero" style="display:block"><div class="pfid"><div class="pfgrow">' + entrySel(list, sid) + btn('Group billing', 'gbForm(\'' + k.replace(/'/g, "\\'") + '\')') + '</div><div><span class="pfsyl">Group class</span> <span class="sub">' + ms.length + ' student' + (ms.length === 1 ? '' : 's') + '</span></div></div><div style="margin-top:8px;padding-top:6px;border-top:1px solid var(--bd)">' + groupInfoHtml(ms, k) + '</div></div>';
    var tabs = '<button class="pftab' + (ov ? ' on' : '') + '" style="--c:' + FCOL[0] + '" onclick="pf.gOverview()">Overview</button>' + ms.map(function (m, i) { return '<button class="pftab' + (!ov && m.id === sid ? ' on' : '') + '" style="--c:' + FCOL[(i + 1) % FCOL.length] + '" onclick="pf.gTab(\'' + m.id + '\')">' + eh(m.name) + '</button>'; }).join('');
    var inner;
    if (ov) {
      var shown = fullOrder(GP).filter(function (q) { return GP.layout.hidden.indexOf(q) < 0; }), n = 0, nh = GP.layout.hidden.length;
      inner = (nh ? '<div style="display:flex;gap:8px;justify-content:flex-end;margin-bottom:8px">' + btn('Hidden sections (' + nh + ')', 'pf.hidden()') + '</div>' : '')
        + (shown.length ? shown.map(function (key) { var q = GSEC.filter(function (x) { return x.k === key; })[0]; return card(q.t, groupSec(key, ms, gid), gAct(key, gid, false), false, key).replace(/@@N@@/g, function () { return pad(++n); }); }).join('') : '<div class="sub">All sections are hidden. Press Hidden sections to show them again.</div>');
    } else inner = ms.some(function (m) { return m.id === sid; }) ? personPage(sid, list, (stuOf(gid).subject || '').split(',')[0].trim()) : '<div class="sub">No students in this class.</div>';
    return head + '<div class="pffold"><div class="pftabs">' + tabs + '</div><div class="pfframe"><div class="pfsheet">' + inner + '</div></div></div>';
  }
  function subjPage(sid, list, fixed) {   // fixed = the subject of the group class this student tab sits in: no tabs, that subject only
    var st = stuOf(sid), tl = fixed ? [fixed] : subjTabs(st), keys = tl.map(function (x) { return x.toLowerCase(); });
    var ov = !fixed && keys.indexOf(ui.pf.ss) < 0, key = fixed ? fixed.toLowerCase() : ov ? '' : ui.pf.ss;
    if (ov) {
      var Pb0 = get(sid), ms = tl.map(function (x, i) { return { id: sid + '::' + keys[i], name: x, sub: keys[i] }; });
      ui.pf.gd = sid; ui.pf.gdg = ''; ui.pf.ovw = true;
      var shown = fullOrder(Pb0).filter(function (q) { return Pb0.layout.hidden.indexOf(q) < 0; }), n0 = 0, nh = Pb0.layout.hidden.length;
      var tabs0 = '<button class="pftab on" style="--c:' + FCOL[0] + '" onclick="pf.sOv()">Overview</button>' + tl.map(function (x, i) { return '<button class="pftab" style="--c:' + FCOL[(i + 1) % FCOL.length] + '" onclick="pf.sTab(\'' + keys[i].replace(/'/g, '') + '\')">' + eh(x) + '</button>'; }).join('');
      var inner0 = (nh ? '<div style="display:flex;gap:8px;justify-content:flex-end;margin-bottom:8px">' + btn('Hidden sections (' + nh + ')', 'pf.hidden()') + '</div>' : '')
        + (shown.length ? shown.map(function (k2) { var q = GSEC.filter(function (x) { return x.k === k2; })[0]; return card(q.t, groupSec(k2, ms, sid, 'subj'), gAct(k2, sid, true), false, k2).replace(/@@N@@/g, function () { return pad(++n0); }); }).join('') : '<div class="sub">All sections are hidden. Press Hidden sections to show them again.</div>');
      return hero(sid, Pb0, st, list) + '<div class="pffold"><div class="pftabs">' + tabs0 + '</div><div class="pfframe"><div class="pfsheet">' + inner0 + '</div></div></div>';
    }
    var gid = sid + '::' + key;
    ui.pf.gd = gid; ui.pf.gdg = fixed ? gid : ''; ui.pf.ovw = false;
    var Pb = get(sid), Ps = get(gid), stS = stuOf(gid), Pm = Object.assign({}, Pb, { trk: Ps.trk, goals: Ps.goals, tests: Ps.tests });
    var secs = ordered(gid, Ps, stS), n = 1;
    var tabs = '<button class="pftab" style="--c:' + FCOL[0] + '" onclick="pf.sOv()">Overview</button>' + tl.map(function (x, i) { return '<button class="pftab' + (keys[i] === key ? ' on' : '') + '" style="--c:' + FCOL[(i + 1) % FCOL.length] + '" onclick="pf.sTab(\'' + keys[i].replace(/'/g, '') + '\')">' + eh(x) + '</button>'; }).join('');
    var hint = hasSubSlots(st) ? '' : '<div class="hint" style="margin-bottom:8px">Choose a subject for each class day in the student\'s time slots to split attendance and billing by subject. Until then every lesson is counted in each subject.</div>';
    var stH = Object.assign({}, st, { subject: stS.subject });
    var secH = secs.map(function (q) { return (q.f ? q.h : q.h.replace('</span><span class="pfact"', '</span><span class="pfnf">Not filled yet</span><span class="pfact"')).replace(/@@N@@/g, function () { return pad(++n); }); }).join('');
    if (fixed) return hero(sid, Pm, stH, list) + secH;
    return hero(sid, Pm, stH, list) + '<div class="pffold"><div class="pftabs">' + tabs + '</div><div class="pfframe"><div class="pfsheet">' + hint + secH + '</div></div></div>';
  }
  function personPage(sid, list, grpSubject) { var st = stuOf(sid); ui.pf.gd = ''; ui.pf.gdg = ''; ui.pf.ovw = false; if (grpSubject) return subjPage(sid, list, grpSubject); return subjTabs(st).length > 1 ? subjPage(sid, list) : body(sid, list); }
  /* ---- the page ---- */
  function hero(sid, P, st, list) {
    var t = todayISO(), p = P.profile, g = P.goals || {};
    var past = lessonsOf(sid).filter(function (l) { return l.date <= t; }), total = past.filter(function (l) { return l.status === 'Present'; }).length, canc = past.filter(function (l) { return l.status === 'Cancelled' && l.note !== 'Replaced'; }).length;
    var latest = P.tests.map(function (x) { return { x: x, p: testPct(x) }; }).filter(function (q) { return q.p != null; }).sort(function (a, b) { return a.x.date < b.x.date ? -1 : 1; }).pop();
    var up = upcomingExams(sid)[0];
    var tm = typeof studentTimes === 'function' ? studentTimes(st) : {}, days = typeof schedDays === 'function' ? schedDays(st) : [];
    var sched = days.map(function (d) { return d + (tm[d] ? ' ' + tm[d] : ''); }).join(' · ');
    function kv2(k, v) { return v ? '<div><span class="sub">' + k + '</span><div>' + eh(v) + '</div></div>' : ''; }
    var tierCell = '<div><span class="sub">Tier</span><div>' + (P.tier ? (P.tier === 'C' ? 'Core' : 'Extended') : '<div style="display:flex;gap:14px;flex-wrap:wrap"><label class="chk"><input type="checkbox" onchange="pf.setTier(\'C\')"> Core</label><label class="chk"><input type="checkbox" onchange="pf.setTier(\'E\')"> Extended</label></div>') + '</div></div>';
    var ex = edxOf(sid, P), info = kv2('Exam board', st.board || '–') + (isAL(st) ? '' : ex ? kv2('Grades', '9 to 1 (Edexcel International GCSE)') : tierCell) + kv2('School', p.school) + kv2('Parent / guardian', parentOf(st, P)) + kv2('Contact', phoneOf(sid, P)) + kv2('Tuition started', p.start ? ddmy(p.start) : '') + kv2('Notes', p.notes) + kv2('Goals', g.notes);
    var grpKey = ui.pf.gk, nameSel = grpKey ? '<div class="pfgname">' + eh(st.name) + '</div>' : entrySel(list, sid);
    var inner = '<div class="pftop"><div class="pfid">' + nameSel + '<div>' + (st.syllabus || st.board ? '<span class="pfsyl">' + eh([st.board, sylTxt(st)].filter(Boolean).join(' ')) + '</span> ' : '') + '<span class="sub">' + eh([st.subject, st.level || p.form].filter(Boolean).join(' · ')) + '</span></div></div><div class="pfbtns">' + btn('Download', 'pf.pdf()', 'pri') + btn('Student Report', 'pf.report()', 'pri') + btn('Resources', 'pf.res(\'' + eh(String(sid).replace(/\\/g, '\\\\').replace(/\'/g, '\\\'')) + '\')') + '</div></div>'
      + (true ? '<div class="pfsched" style="display:flex;align-items:center;gap:8px">' + (sched ? '<span class="sub">Weekly class</span> <b>' + eh(sched) + '</b>' : '') + ('<button class="pfcalc" style="margin-left:auto" title="AS to A2 calculator" aria-label="AS to A2 calculator" onclick="pf.planOpen()"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><rect x="8" y="6" width="8" height="3"/><path d="M8.5 13h.01M12 13h.01M15.5 13h.01M8.5 16.5h.01M12 16.5h.01M15.5 16.5h.01"/></svg></button>') + '</div>' : '')
      + (info ? '<div class="pfinfo">' + info + '</div>' : '<div class="sub" style="margin:6px 0">Press Edit to add the school, parent, contact number and notes.</div>')
      + '<div class="pfkpi">' + (P.trk.plan && P.trk.plan.mode === 'gen' ? '<div class="pft"><span>Initial grade</span><b>' + (g.initial ? eh(g.initial) : '–') + '</b></div><div class="pft"><span>Target grade - ' + eh(P.trk.plan.target) + '</span>' + P.trk.plan.rows.map(function (x) { return '<div style="font-size:14px;font-weight:600">' + eh(x.l) + ' ' + x.v + '/' + x.max + '</div>'; }).join('') + '<small>' + (P.trk.plan.pum != null ? 'PUM ' + rd(P.trk.plan.pum) + ' · ' : '') + eh(P.trk.plan.grade) + '</small></div>' : P.trk.plan ? '<div class="pft"><span>AS Level</span><b>' + rd(P.trk.plan.as.raw) + ' / ' + P.trk.plan.as.rawMax + '</b><small>PUM ' + rd(P.trk.plan.as.pum) + '</small></div><div class="pft"><span>A2 Target - ' + eh(P.trk.plan.target) + '</span>' + P.trk.plan.rows.map(function (x) { return '<div style="font-size:14px;font-weight:600">P' + x.n + ' ' + x.v + '/' + x.max + '</div>'; }).join('') + '<small>PUM ' + rd(P.trk.plan.pum) + ' · ' + eh(P.trk.plan.grade) + '</small></div>' : '<div class="pft"><span>Initial grade</span><b>' + (g.initial ? eh(g.initial) : '–') + '</b></div><div class="pft"><span>Target grade</span><b>' + (g.target ? eh(g.target) : '–') + '</b></div>') + '<div class="pft"><span>Next exam</span><b>' + (up ? diffDays(t, up.date) + ' d' : '–') + '</b>' + (up ? '<small>' + ddmy(up.date) + '</small>' : '') + '</div><div class="pft"><span>Latest test</span><b>' + (latest ? gbadge(gradeOf(latest.p, P.trk.tier)) + ' <small>' + latest.p + '%</small>' : '–') + '</b></div><div class="pft"><span>Total classes</span><b>' + total + '</b></div><div class="pft"><span>Cancelled classes</span><b>' + canc + '</b></div></div>';
    return card('Student Information', inner, btn('Edit', 'pf.editProfile()')).replace('@@N@@', '01');
  }
  function fullOrder(P) { var base = (isGrpId(ui.pf.gd || '') || ui.pf.ovw) ? GSEC.map(function (q) { return q.k; }) : DEF_ORDER, o = (P.layout.order || []).filter(function (k, i, a) { return base.indexOf(k) >= 0 && a.indexOf(k) === i; }); base.forEach(function (k) { if (o.indexOf(k) < 0) o.push(k); }); return o; }
  function ordered(sid, P, st, all) {   // filled sections first (your order), sections not filled in yet at the very bottom
    var m = { exams: secExams(sid, P), grades: secGrades(sid, P), tracker: secTracker(sid, P), progress: secProgress(sid, P, st), attendance: secAttendance(sid), billing: secBilling(sid), docs: secDocs(sid, P) };
    var secs = fullOrder(P).map(function (k) { m[k].k = k; return m[k]; });
    if (!all) secs = secs.filter(function (q) { return P.layout.hidden.indexOf(q.k) < 0; });
    return secs.filter(function (q) { return q.f; }).concat(secs.filter(function (q) { return !q.f; }));
  }
  function body(sid, list) {
    var st = stuOf(sid); if (!st) return '';
    var P = get(sid);
    var secs = ordered(sid, P, st), n = 1;
    return hero(sid, P, st, list) + secs.map(function (s) { return (s.f ? s.h : s.h.replace('</span><span class="pfact"', '</span><span class="pfnf">Not filled yet</span><span class="pfact"')).replace(/@@N@@/g, function () { return pad(++n); }); }).join('');
  }
  function tabs() {
    var a = ui.stTab === 'pf', ic = 'width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
    var people = '<svg ' + ic + '><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/></svg>';
    var folio = '<svg ' + ic + '><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/></svg>';
    return '<div style="display:flex;justify-content:flex-end;margin-bottom:12px"><div class="stsw' + (a ? ' pf' : '') + '" role="switch" aria-checked="' + a + '" aria-label="Students or Portfolio" tabindex="0" onclick="ui.stTab=\'' + (a ? 'list' : 'pf') + '\';render()" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();this.click()}"><i class="stk"></i><span class="' + (a ? '' : 'on') + '" title="Students">' + people + '</span><span class="' + (a ? 'on' : '') + '" title="Portfolio">' + folio + '</span></div></div>';
  }
  var prevStudents = PAGES.students;
  PAGES.students = function () {
    if (ui.stTab === 'pf') ui.stTab = 'list';   // Version 183: the portfolio is a tab of the student page (sp.js); no Students/Portfolio switch
    if (ui.stTab !== 'pf') return prevStudents();
    var list = activeStudents().filter(function (s) { return typeof isActive !== 'function' || isActive(s) || s.id === ui.pf.sid; });
    if (!ui.pf.sid || !stuOf(ui.pf.sid)) ui.pf.sid = list.length ? list[0].id : '';
    if (!ui.pf.sid) return tabs() + '<div class="card empty">Add a student first.</div>';
    var gk = ui.pf.gk || '', cur = stuOf(ui.pf.sid);
    if (gk && gKeys(cur).indexOf(gk) < 0) gk = '';   // the chosen student is not in that group any more
    if (!gk && cur && !showsAlone(cur)) gk = gKeys(cur)[0];
    ui.pf.gk = gk; if (!gk) ui.pf.gd = '';
    return tabs() + '<div id="pfroot">' + (gk ? groupPage(ui.pf.sid, list) : personPage(ui.pf.sid, list)) + '</div>';
  };

  /* ---- actions ---- */
  var P_ = window.pf = {};
  /* Resources for this portfolio's student (or subject / group class): each subject with its own board, the student's level */
  P_.resScope = function (id) {
    var st = stuOf(id); if (!st) return null;
    var lvl = window.resLevel ? resLevel(st.syllabus) : st.syllabus;
    return { sid: id, name: st.name, pairs: subjectsOf(st).filter(function (x) { return x !== 'General'; }).map(function (sj) { return { board: bdOf(st, sj), level: lvl || '', subject: sj }; }) };
  };
  P_.res = function (id) { var sc = P_.resScope(id); if (sc && window.rs) rs.openStudent(sc); };
  P_.setPhone = function (sid, ph) {   // the same number as Student Information; brothers and sisters share it
    ph = String(ph || '').trim(); var P = get(sid);
    if ((P.profile.phone || '').trim() !== ph) { P.profile.phone = ph; save(sid, P); }
    if (ph) siblings(sid).forEach(function (x) { var Q = get(x.id); if ((Q.profile.phone || '').trim() !== ph) { Q.profile.phone = ph; save(x.id, Q); } });
  };
  /* ---- Version 183: the student page's Portfolio tab ---- */
  P_.scopes = function (sid) {   // what the "Showing" menu lists: the student's own portfolio (all subjects or one), and each group class
    var st = stuOf(sid); if (!st) return [];
    var o = [], alone = showsAlone(st), tl = subjTabs(st);
    if (alone) { if (tl.length > 1) { o.push({ v: 'ov', l: 'All subjects' }); tl.forEach(function (x) { o.push({ v: 'sub:' + x.toLowerCase().replace(/'/g, ''), l: x }); }); } else o.push({ v: 'me', l: tl[0] || st.subject || st.name }); }
    groupsOf(st).forEach(function (g) { var k = g.toLowerCase(); if (!alone) o.push({ v: 'gst:' + k, l: st.name + ' in ' + g }); o.push({ v: 'grp:' + k, l: 'Group class: ' + g }); });
    return o;
  };
  P_.pane = function (sid, scope) {
    var st = stuOf(sid); if (!st) return { scope: '', html: '' };
    ui.pf.sid = sid; var list = listNow(); if (!list.some(function (x) { return x.id === sid; })) list = list.concat([st]);
    var sc = P_.scopes(sid); if (!sc.some(function (x) { return x.v === scope; })) scope = sc.length ? sc[0].v : 'me';
    var h;
    if (/^(grp|gst):/.test(scope)) { ui.pf.gk = scope.slice(4); ui.pf.gov = scope.indexOf('grp:') === 0; h = groupPage(sid, list); }
    else { ui.pf.gk = ''; ui.pf.gd = ''; ui.pf.ss = scope === 'ov' ? '~' : scope.indexOf('sub:') === 0 ? scope.slice(4) : undefined; h = personPage(sid, list); }
    return { scope: scope, html: '<div id="pfroot">' + h + '</div>' };
  };
  P_.resetNav = function () { resetNav(); };
  P_.owedOf = function (sid) { try { return monthsOf(sid, function (l) { var s0 = stuOf(baseId(sid)); return billable(l) && !!(s0 && window.indPart ? indPart(s0, l) : l); }).reduce(function (a, m) { return a + billMonth(sid, m).owed; }, 0); } catch (e) { return null; } };
  P_.tierOf = function (sid) { try { return get(sid).tier || ''; } catch (e) { return ''; } };
  P_.setTierFor = function (sid, v) { var P = get(sid); if ((P.tier || '') === v) return; P.tier = v; P.trk.tier = v; save(sid, P); };
  P_.schoolOf = function (sid) { try { return get(sid).profile.school || ''; } catch (e) { return ''; } };
  P_.setSchoolFor = function (sid, v) { var P = get(sid); if ((P.profile.school || '') === v) return; P.profile.school = v; save(sid, P); };
  P_.edxOn = function (sid) { try { return !!edxOf(sid, get(sid)); } catch (e) { return false; } };
  P_.phoneFor = function (sid) { try { return phoneOf(sid, get(sid)); } catch (e) { return ''; } };
  function listNow() { return activeStudents().filter(function (s) { return typeof isActive !== 'function' || isActive(s) || s.id === ui.pf.sid; }); }
  function resetNav() { ui.pf.y = ''; ui.pf.sit = ''; ui.pf.sub = 0; }
  P_.pickEntry = function (v) {
    if (String(v).indexOf('grp:') === 0) { var k = v.slice(4), ms = listNow().filter(function (x) { return gKeys(x).indexOf(k) >= 0; }).sort(byName); if (ms.length) { ui.pf.sid = ms[0].id; ui.pf.gk = k; } } else { ui.pf.sid = v; ui.pf.gk = ''; }
    ui.pf.gov = true; resetNav(); render();
  };
  P_.plSet = function (k, v) { mut(function (P) { var a = pl(P.trk); if (/^r\d$/.test(k)) a.r[k.slice(1)] = v; else a[k] = v; if (k !== 'pum' || v !== '') { } a.ov = {}; if (/^r\d$/.test(k) && v !== '') a.pum = ''; if (k === 'pum' && v !== '') a.r = {}; }); plRefresh(); };
  P_.plTarget = function (v) { mut(function (P) { P.goals.target = v; pl(P.trk).ov = {}; }); plRefresh(); };
  P_.plOv = function (n, v) { mut(function (P) { pl(P.trk).ov[n] = v; }); plRefresh(); };
  P_.plReset = function () { mut(function (P) { pl(P.trk).ov = {}; }); plRefresh(); };

  function plRefresh() { render(); if (ui.plOpen && $('plBox')) $('dbody').innerHTML = plHtml(pid(), get(pid()), stuOf(pid())); }
  P_.planOpen = function () {
    ui.plOpen = true;
    openDrawer(isAL(stuOf(pid())) ? 'AS to A2 calculator' : 'Grade calculator', plHtml(pid(), get(pid()), stuOf(pid())), '<span style="flex:1"></span><button class="btn" onclick="ui.plOpen=false;closeDrawer()">Close</button>');
  };
  P_.plConfirm = function () {
    var sid = pid(), P = get(sid), st = stuOf(sid);
    if (!isAL(st)) {
      var g = genCalc(st, P); if (g.grade == null || !g.target) { toast('Choose the expected grade first.', true); return; }
      var gp = { mode: 'gen', target: g.target, grade: g.grade, pum: g.pum == null ? null : g.pum, pct: g.pct, total: g.total, max: g.Wmax, rows: g.rows.map(function (x) { return { n: x.n, l: x.l, v: x.v, max: x.max }; }), at: todayISO() };
      mut(function (Q) { Q.trk.plan = gp; Q.goals.target = g.target; }); ui.plOpen = false; closeDrawer(); toast('Saved. The Target grade card now shows the marks needed.'); render(); return;
    }
    var c = plCalc(st, P);
    if (c.pum == null || !c.target) { toast('Choose the expected grade and fill in the AS result first.', true); return; }
    var plan = { target: c.target, grade: c.grade, pum: c.pum, total: c.total, max: c.A.max, need: c.need, as: { raw: c.asRaw, rawMax: c.asRawMax, pum: c.asPum }, asW: c.asW, opt: { max: c.A.max, g: c.A.g }, rows: c.rows.map(function (x) { return { n: x.n, v: x.v, max: x.max, name: x.name, f: x.f }; }), at: todayISO() };
    mut(function (Q) { Q.trk.plan = plan; Q.goals.target = c.target; }); ui.plOpen = false; closeDrawer(); toast('Saved. The first two cards at the top now show the AS result and the A2 target.'); render();
  };
  P_.gTab = function (id) { ui.pf.sid = id; ui.pf.gov = false; ui.pf.gd = ''; resetNav(); render(); };
  P_.gOverview = function () { ui.pf.gov = true; render(); };
  P_.sTab = function (k) { ui.pf.ss = k; resetNav(); render(); };
  P_.sOv = function () { ui.pf.ss = '~'; resetNav(); render(); };
  P_.gSec = function (k) { ui.pf.gov = true; ui.pf.gsec = k; resetNav(); render(); };
  function field(id, label, val, type, extra) { return '<div><label>' + label + '</label><input id="' + id + '" type="' + (type || 'text') + '" value="' + eh(val) + '" ' + (extra || '') + '></div>'; }
  function V(id) { return ($(id).value || '').trim(); }
  function pid() { return ui.pf.gd || ui.pf.sid; }
  function mut(fn) { var sid = pid(), P = get(sid); fn(P); save(sid, P); }
  P_.attMonth = _attMonth; P_.billMonth = _billMonth;
  P_.editProfile = function () {
    var p = get(ui.pf.sid).profile;
    var gg0 = get(ui.pf.sid), gg = get(pid()).goals, ex = edxOf(pid());
    openDrawer('Student Information', '<div class="row2"><div><label>Initial grade (at the start of tuition)</label><input id="pfI" list="pfG" value="' + eh(gg.initial) + '" placeholder="e.g. ' + (ex ? '4' : 'D') + '"></div><div><label>Target grade</label><input id="pfTg" list="pfG" value="' + eh(gg.target) + '" placeholder="e.g. ' + (ex ? '7' : 'A') + '"></div></div><datalist id="pfG">' + exScale(ex).concat(['U']).map(function (x) { return '<option value="' + x + '">'; }).join('') + '</datalist>' + (ex ? '<input type="hidden" id="pfTr" value="' + eh(gg0.tier || '') + '">' : '<div><label>Tier</label><select id="pfTr"><option value="">Not set</option><option value="C"' + (gg0.tier === 'C' ? ' selected' : '') + '>Core (C to G)</option><option value="E"' + (gg0.tier === 'E' ? ' selected' : '') + '>Extended (A* to G)</option></select></div>') + '<div><label>Goals</label><textarea id="pfGn" style="min-height:60px">' + eh(gg.notes) + '</textarea></div>' + field('pfS', 'School', p.school) + field('pfF', 'Form / year', p.form) + field('pfP', 'Parent / guardian', parentOf(stuOf(ui.pf.sid), gg0)) + field('pfT', 'Contact number (shared with students who have the same parent)', phoneOf(ui.pf.sid, gg0), 'tel') + field('pfD', 'Tuition started', p.start, 'date') + '<div><label>Notes (strengths, things to watch)</label><textarea id="pfN" style="min-height:90px">' + eh(p.notes) + '</textarea></div>',
      '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="pf.saveProfile()">Save</button>');
  };
  P_.setTier = function (v) { var s0 = ui.pf.sid, P = get(s0); P.tier = v; P.trk.tier = v; save(s0, P); render(); };
  P_.saveProfile = function () { var sid0 = ui.pf.sid, bt = (stuOf(sid0).billTo || '').trim(), par = V('pfP'), ph = V('pfT'); var P0 = get(sid0); P0.profile = { school: V('pfS'), form: V('pfF'), parent: par === bt ? '' : par, phone: V('pfT'), start: V('pfD'), notes: V('pfN') }; P0.tier = $('pfTr').value; if (P0.tier) P0.trk.tier = P0.tier; var G0 = { initial: V('pfI'), target: V('pfTg'), notes: V('pfGn') }; if (pid() === sid0) P0.goals = G0; save(sid0, P0); if (pid() !== sid0) mut(function (P) { P.goals = G0; });
    if (ph) siblings(sid0).forEach(function (x) { var Q = get(x.id); if ((Q.profile.phone || '').trim() !== ph) { Q.profile.phone = ph; save(x.id, Q); } });   // same parent, same number
    closeDrawer(); render(); };
  P_.editGoals = function () {
    var g = get(pid()).goals, dl = '<datalist id="pfG">' + exScale(edxOf(pid())).concat(['U']).map(function (x) { return '<option value="' + x + '">'; }).join('') + '</datalist>';
    openDrawer('Goals', '<div class="row2"><div><label>Initial grade (at the start of tuition)</label><input id="pfI" list="pfG" value="' + eh(g.initial) + '" placeholder="e.g. D"></div><div><label>Target grade</label><input id="pfTg" list="pfG" value="' + eh(g.target) + '" placeholder="e.g. A"></div></div>' + dl + '<div><label>Goals and notes</label><textarea id="pfGn" style="min-height:90px">' + eh(g.notes) + '</textarea></div>',
      '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="pf.saveGoals()">Save</button>');
  };
  P_.saveGoals = function () { mut(function (P) { P.goals = { initial: V('pfI'), target: V('pfTg'), notes: V('pfGn') }; }); closeDrawer(); render(); };
  P_.editTest = function (id) {
    var t = id ? get(pid()).tests.filter(function (x) { return x.id === id; })[0] : { name: '', date: todayISO(), mark: '', total: '' };
    openDrawer(id ? 'Edit test' : 'Add Test', field('pfTn', 'Test name', t.name) + '<div class="row2">' + field('pfTd', 'Date', t.date, 'date') + '<div></div></div><div class="row2">' + field('pfTm', 'Mark', t.mark, 'number', 'step="0.5" min="0" inputmode="decimal"') + field('pfTt', 'Out of', t.total, 'number', 'step="0.5" min="1" inputmode="decimal"') + '</div>',
      (id ? '<button class="btn dng" onclick="pf.delTest(\'' + id + '\')">Delete</button>' : '') + '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="pf.saveTest(\'' + (id || '') + '\')">Save</button>');
  };
  P_.saveTest = function (id) {
    var o = { id: id || uid(), name: V('pfTn'), date: V('pfTd'), mark: V('pfTm'), total: V('pfTt') };
    if (!formCheck([['pfTn', !o.name, 'Add the test name.'], ['pfTd', !o.date, 'Add the test date.'], ['pfTm', o.mark !== '' && (!(+o.total > 0) || +o.mark < 0 || +o.mark > +o.total), 'The mark must be between 0 and the total.']])) return;
    mut(function (P) { var i = P.tests.findIndex(function (x) { return x.id === o.id; }); if (i < 0) P.tests.push(o); else P.tests[i] = o; }); closeDrawer(); render();
  };
  P_.delTest = function (id) { confirmBox('Delete this test?', '<div class="sub">This cannot be undone.</div>', 'Delete').then(function (ok) { if (!ok) return; mut(function (P) { P.tests = P.tests.filter(function (x) { return x.id !== id; }); }); closeDrawer(); render(); }); };
  P_.bounds = function () {
    var ex = edxOf(pid());
    if (ex) {   // Edexcel International GCSE: the published 9 to 1 boundaries, read only; choose the paper version the student sits
      if (!ex.code) { openDrawer('Grade boundaries (9 to 1)', '<div class="hint">' + eh(exLine(ex)) + ' Check the subject name (for example Physics, Mathematics A, English Language A).</div>', '<span style="flex:1"></span><button class="btn pri" onclick="closeDrawer()">Close</button>'); return; }
      var gs = EDX.groups(ex.code), D0 = EDX.D[ex.code].p, keys = ex.pick.map(function (x) { return x.key; }), tot = ex.bd;
      var sel = gs.map(function (g) { return '<div><label for="pfEx' + g.n + '">Paper ' + g.n + '</label><select id="pfEx' + g.n + '" class="pfExSel" data-n="' + g.n + '">' + g.keys.map(function (k) { return '<option value="' + k + '"' + (k === exKey(ex, g.n) || (typeof g.n !== 'number' && keys.indexOf(k) >= 0) ? ' selected' : '') + '>' + k + ' (/' + D0[k][0] + (D0[k][2] ? ', ' + (D0[k][2] === 'H' ? 'Higher' : 'Foundation') : '') + ')</option>'; }).join('') + '</select></div>'; }).join('');
      var th = '<tr><th>Grade</th>' + keys.map(function (k) { return '<th class="num">' + k + '</th>'; }).join('') + '<th class="num">Total /' + tot.max + '</th><th class="num">%</th></tr>';
      var rows = EDX.G.map(function (g, i) { return '<tr><td><b>' + g + '</b></td>' + keys.map(function (k) { var v = D0[k][1][i]; return '<td class="num mono">' + (v == null ? '–' : v) + '</td>'; }).join('') + '<td class="num mono">' + (tot.b[i] == null ? '–' : tot.b[i]) + '</td><td class="num">' + (tot.b[i] == null ? '–' : Math.round(tot.b[i] / tot.max * 1000) / 10) + '</td></tr>'; }).join('')
        + '<tr><td><b>U</b></td>' + keys.map(function () { return '<td class="num mono">0</td>'; }).join('') + '<td class="num mono">0</td><td class="num">0</td></tr>';
      openDrawer('Grade boundaries (9 to 1)', '<div class="hint">' + eh(EDX.SRC) + '. ' + eh(EDX.name(ex.code)) + ' (' + ex.code + '). A mark on a boundary gets that grade; below the lowest grade listed it is U. A dash means the grade is not offered on that paper. The total adds the papers\' notional boundaries; Pearson publishes the official subject boundaries separately.</div>'
        + '<div class="row2">' + sel + '</div><div class="tw" style="margin-top:10px"><table style="min-width:0;width:100%"><thead>' + th + '</thead><tbody>' + rows + '</tbody></table></div>',
        '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Close</button><button class="btn pri" onclick="pf.saveExPick()">Save papers</button>');
      return;
    }
    var b = cfg(), h = '<div class="hint">These are placeholder percentages, not Cambridge\'s official boundaries. Change them to the figures you want to use. A student exactly on a boundary gets that grade.</div>';
    [['E', 'Extended (A* to G)'], ['C', 'Core (C to G, never above C)']].forEach(function (x) { h += '<div class="sec"><h4>' + x[1] + '</h4><div style="display:flex;gap:8px;flex-wrap:wrap">' + Object.keys(b[x[0]]).map(function (g) { return '<div style="width:70px"><label>' + g + '</label><input type="number" id="pfB' + x[0] + g.replace('*', 's') + '" value="' + b[x[0]][g] + '" min="0" max="100"></div>'; }).join('') + '</div></div>'; });
    openDrawer('Grade boundaries (minimum %)', h, '<button class="btn" onclick="pf.resetBounds()">Reset</button><span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="pf.saveBounds()">Save</button>');
  };
  P_.saveExPick = function () { var pk = {}; document.querySelectorAll('.pfExSel').forEach(function (e) { pk[e.dataset.n] = e.value; }); mut(function (P) { P.edx = Object.assign({}, P.edx || {}, { pick: pk }); }); exMemo.k = null; closeDrawer(); render(); P_.bounds(); };
  P_.saveBounds = function () { var b = cfg(); ['E', 'C'].forEach(function (t) { Object.keys(b[t]).forEach(function (g) { var v = +$('pfB' + t + g.replace('*', 's')).value; if (isFinite(v)) b[t][g] = v; }); }); saveCfg(b); closeDrawer(); render(); };
  P_.resetBounds = function () { saveCfg(DEF_B); closeDrawer(); render(); };

  /* tracker */
  P_.trkSetup = function () {
    var t = get(pid()).trk, ex = edxOf(pid());
    openDrawer(t.setup ? 'Change papers' : 'Set up the paper tracker',
      '<div><label>Subject</label><input id="pfSub" list="pfSubL" value="' + eh(t.subj) + '"><datalist id="pfSubL">' + subjectsOf(stuOf(pid())).concat(['Physics', 'Chemistry', 'Biology']).map(function (x) { return '<option value="' + eh(x) + '">'; }).join('') + '</datalist></div>'
      + (ex ? '<div class="hint">Grades 9 to 1 (Edexcel International GCSE, no tiers).</div>' : '<div class="hint">Tier: ' + (t.tier === 'C' ? 'Core' : 'Extended') + (get(pid()).tier ? '' : ' (not confirmed yet)') + '. It follows the tier set in Student information.</div>')
      + '<div><label>Papers this student sits</label><div class="days">' + (ex && ex.code ? ex.pick.filter(function (x) { return typeof x.n === 'number'; }).map(function (x) { return x.n; }) : [1, 2, 3, 4, 5, 6]).map(function (n) { return '<label class="chk day"><input type="checkbox" class="pfPp" value="' + n + '"' + (t.papers.indexOf(n) >= 0 || (ex && !t.setup) ? ' checked' : '') + '> Paper ' + n + (ex && ex.code ? ' (' + exKey(ex, n) + ')' : '') + '</label>'; }).join('') + '</div></div>'
      + (ex ? '' : '<div class="hint">Feb/March sittings get the “2” papers only (for example P22, P42, P62). May/June and Oct/Nov get every version of each ticked paper (for example P21 to P24). ' + (t.setup ? 'Marks already entered are kept.' : '') + '</div>'),
      '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="pf.trkSave()">' + (t.setup ? 'Save' : 'Create') + '</button>');
  };
  P_.trkSave = function () {
    var ps = Array.prototype.slice.call(document.querySelectorAll('.pfPp')).filter(function (c) { return c.checked; }).map(function (c) { return +c.value; });
    if (!ps.length) { var pp = document.querySelector('.pfPp'); formErr(pp ? (pp.closest('div') || pp) : 'pfSub', 'Tick at least one paper.'); return; }
    mut(function (P) { var t = P.trk; t.papers = ps; t.subj = $('pfSub').value.trim() || t.subj; if (!t.setup) { var cy = +todayISO().slice(0, 4); t.years = []; for (var y = cy - 5; y <= cy; y++) t.years.push(y); } t.setup = 1; });
    ui.pf.y = ''; ui.pf.sit = ''; closeDrawer(); render();
    if (!get(pid()).trk.spec) P_.readSpec(true);   // marks and weights from the uploaded syllabus, when there is one
  };
  P_.addYear = function () { mut(function (P) { P.trk.years.push(Math.max.apply(null, P.trk.years) + 1); }); render(); };
  P_.openYear = function (y) { ui.pf.y = y || ''; ui.pf.sit = ''; render(); };
  P_.openSit = function (s) { ui.pf.sit = s || ''; render(); };
  var seq = Date.now();
  P_.setMark = function (k, el) {
    var c = k.split('|')[2], n = paperNo(c), v = el.value.trim();
    var t0 = get(pid()).trk, mx = pm(t0, n)[0];
    if (v !== '' && (!isFinite(v) || +v < 0 || +v > mx)) { toast('The mark must be between 0 and ' + mx + '.', true); el.value = ''; v = ''; }
    mut(function (P) { var it = P.trk.items[k] = P.trk.items[k] || {}; it.m = v === '' ? '' : +v; if (!it.q) it.q = ++seq; if (v === '' && !it.d) delete P.trk.items[k]; });
    var t = get(pid()).trk, p = v === '' ? null : Math.round(+v / mx * 1000) / 10, cell = $('pfp-' + c);
    if (cell) cell.innerHTML = p == null ? '–' : p + '%';
    var fv = $('pfv-' + c.charAt(2)); if (fv) fv.innerHTML = finalHtml(t, ui.pf.y, ui.pf.sit, c.charAt(2));
  };
  P_.setDone = function (k, v) { mut(function (P) { var it = P.trk.items[k] = P.trk.items[k] || {}; it.d = v; if (!it.q) it.q = ++seq; }); };
  P_.delRow = function (k) { confirmBox('Remove ' + k.split('|')[2] + '?', '<div class="sub">This paper is taken off the list for this sitting. Any mark entered is kept and can be restored.</div>', 'Remove').then(function (ok) { if (!ok) return; mut(function (P) { P.trk.del[k] = 1; }); render(); }); };
  P_.restore = function (ys) { mut(function (P) { Object.keys(P.trk.del).forEach(function (k) { if (k.indexOf(ys + '|') === 0) delete P.trk.del[k]; }); }); render(); };

  /* progress notes */
  function curSub() { var st = stuOf(pid()), s = subjectsOf(st); return s[Math.min(ui.pf.sub || 0, s.length - 1)]; }
  function ask(title, label, val, cb) { window._pfCb = cb; openDrawer(title, '<div><label>' + label + '</label><input id="pfAsk" value="' + eh(val || '') + '" onkeydown="if(event.key===\'Enter\')pf.askOk()"></div>', '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="pf.askOk()">Save</button>'); setTimeout(function () { var e = $('pfAsk'); if (e) e.focus(); }, 80); }
  P_.askOk = function () { var v = V('pfAsk'); if (!v) { toast('Type a name.', true); return; } var cb = window._pfCb; closeDrawer(); if (cb) cb(v); render(); };
  P_.loadOutline = function () { var sid = pid(), sj = curSub(), ol = outlineFor2(get(sid), stuOf(sid), sj); if (!ol) return; mut(function (P) { var pg = progOf(P, sj); pg.blocks = ol.blocks.map(function (b) { return { id: uid(), t: b[0], s: b.slice(1).map(function (x) { return { id: uid(), t: x, c: 0, w: 0 }; }) }; }); }); render(); };
  P_.readTopics = async function () { var sj = curSub(), sp = await P_.readSpec(false, sj); if (sp) P_.loadOutline(); };
  P_.tick = function (bid, sid2, f, on) {
    var sj = curSub(), tot;
    mut(function (P) { var pg = progOf(P, sj), b = pg.blocks.filter(function (x) { return x.id === bid; })[0], s = b && b.s.filter(function (x) { return x.id === sid2; })[0]; if (s) s[f] = on ? 1 : 0; });
    var pg = progOf(get(pid()), sj), b = pg.blocks.filter(function (x) { return x.id === bid; })[0], c = progCount(pg);
    var e = $('pgb-' + bid); if (e && b) e.textContent = b.s.reduce(function (a, s) { return a + (s.c ? 1 : 0) + (s.w ? 1 : 0); }, 0) + '/' + b.s.length * 2;
    var t = $('pgt'); if (t) t.textContent = c[0] + ' of ' + c[1] + ' ticks done (' + (c[1] ? Math.round(c[0] / c[1] * 100) : 0) + '%)';
  };
  P_.addBlock = function () { var sj = curSub(); ask('Add block', 'Block name (for example 7 Waves)', '', function (v) { mut(function (P) { progOf(P, sj).blocks.push({ id: uid(), t: v, s: [] }); }); }); };
  P_.renameBlock = function (bid) { var sj = curSub(); ask('Rename block', 'Block name', progOf(get(pid()), sj).blocks.filter(function (b) { return b.id === bid; })[0].t, function (v) { mut(function (P) { progOf(P, sj).blocks.filter(function (b) { return b.id === bid; })[0].t = v; }); }); };
  P_.delBlock = function (bid) { var sj = curSub(); confirmBox('Delete this block?', '<div class="sub">The block and its sub-blocks are removed.</div>', 'Delete').then(function (ok) { if (!ok) return; mut(function (P) { var pg = progOf(P, sj); pg.blocks = pg.blocks.filter(function (b) { return b.id !== bid; }); }); render(); }); };
  P_.addSub = function (bid) { var sj = curSub(); ask('Add sub-block', 'Sub-block name', '', function (v) { mut(function (P) { progOf(P, sj).blocks.filter(function (b) { return b.id === bid; })[0].s.push({ id: uid(), t: v, c: 0, w: 0 }); }); }); };
  P_.editSub = function (bid, sid2) {
    var sj = curSub(), b = progOf(get(pid()), sj).blocks.filter(function (x) { return x.id === bid; })[0], s = b.s.filter(function (x) { return x.id === sid2; })[0]; window._pfCb = function (v) { mut(function (P) { progOf(P, sj).blocks.filter(function (x) { return x.id === bid; })[0].s.filter(function (x) { return x.id === sid2; })[0].t = v; }); };
    openDrawer('Edit sub-block', '<div><label>Sub-block name</label><input id="pfAsk" value="' + eh(s.t) + '"></div>', '<button class="btn dng" onclick="pf.delSub(\'' + bid + '\',\'' + sid2 + '\')">Delete</button><span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="pf.askOk()">Save</button>');
  };
  P_.delSub = function (bid, sid2) { var sj = curSub(); closeDrawer(); mut(function (P) { var b = progOf(P, sj).blocks.filter(function (x) { return x.id === bid; })[0]; b.s = b.s.filter(function (x) { return x.id !== sid2; }); }); render(); };

  /* documents (links to files kept in Google Drive) */
  P_.addDoc = function () { openDrawer('Add document link', field('pfDn', 'Name', '') + field('pfDu', 'Link (Google Drive or any web address)', '', 'url', 'placeholder="https://"'), '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="pf.saveDoc()">+ Link</button>'); };
  P_.saveDoc = function () { var u = V('pfDu'); if (!/^https?:\/\//i.test(u)) { formErr('pfDu', u ? 'The link must start with http:// or https://' : 'Paste the link.'); return; } mut(function (P) { P.docs.push({ id: uid(), name: V('pfDn') || u, url: u }); }); closeDrawer(); render(); };
  P_.delDoc = function (id) { mut(function (P) { P.docs = P.docs.filter(function (d) { return d.id !== id; }); }); render(); };

  /* ---- shareable report (text for WhatsApp, or PDF). Billing and documents are off by default. ---- */
  var RO = [['prof', 'Profile', 1], ['goals', 'Goals and grades', 1], ['trk', 'Past year papers', 1], ['prog', 'Syllabus progress', 1], ['ex', 'Upcoming exams', 1], ['att', 'Attendance', 1], ['bill', 'Billing (private, off unless you tick it)', 0]];
  P_.report = function () {
    openDrawer('Shareable report', '<div class="hint">Choose what the parent will see.</div>' + RO.map(function (r) { return '<label class="chk" style="margin:6px 0"><input type="checkbox" class="pfRo" value="' + r[0] + '"' + (r[2] ? ' checked' : '') + '> ' + r[1] + '</label>'; }).join(''),
      '<button class="btn" onclick="pf.repCopy()">Copy as message</button><button class="btn" onclick="pf.repWa()">WhatsApp</button><span style="flex:1"></span><button class="btn pri" onclick="pf.repPdf()">Download PDF</button>');
  };
  function rid() { var g = ui.pf.gd || ''; return (g && isSubId(g) && !isGrpId(g)) ? g : ui.pf.sid; }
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
      var l2 = []; (t.years || []).forEach(function (y) { SITS.forEach(function (s) { variantsFor(t, y, s[0]).forEach(function (v) { var r = variantResult(t, y, s[0], v); if (r) l2.push(y + ' ' + s[0] + ' variant ' + v + ': ' + (Math.round(r.pct * 10) / 10) + '% (grade ' + r.grade + ')'); }); }); });
            (t.papers || []).slice().sort().forEach(function (n) { var pts = trendPoints(t, n); if (pts.length) l2.push('Paper ' + n + ' in the order done: ' + pts.map(function (p) { return Math.round(p.v) + '%'; }).join(' → ')); });
      if (l2.length) sec.push({ h: 'Past year papers', l: l2 });
    }
    var gP = ui.pf.gdg === sid && ui.pf.gk ? get('_g:' + ui.pf.gk) : null;
    if (o.prog && gP) {   // a group class: the progress notes are the class's, taken from the group Overview
      var l4 = [], kk = Object.keys(gP.prog || {}).filter(function (x) { return x.toLowerCase() === String(st.subject || '').toLowerCase(); })[0], pg4 = kk ? gP.prog[kk] : null;
      if (pg4 && pg4.blocks.length) { var c4 = progCount(pg4); l4.push(st.subject + ': ' + (c4[1] ? Math.round(c4[0] / c4[1] * 100) : 0) + '% of class and worksheet ticks done'); pg4.blocks.forEach(function (b) { var n = b.s.reduce(function (a, s) { return a + (s.c ? 1 : 0) + (s.w ? 1 : 0); }, 0); l4.push(b.t + ': ' + n + '/' + b.s.length * 2); b.s.forEach(function (x) { if (x.c || x.w) l4.push('  - ' + x.t + (x.c ? ' (class done' + (x.w ? ', worksheets done)' : ')') : ' (worksheets done)')); }); }); }
      if (l4.length) sec.push({ h: 'Progress notes', l: l4 });
    } else if (o.prog) { var l3 = []; subjectsOf(st).forEach(function (sj) { var pg = P.prog[sj]; if (pg && pg.blocks.length) { var c = progCount(pg); l3.push(sj + ': ' + (c[1] ? Math.round(c[0] / c[1] * 100) : 0) + '% of class and worksheet ticks done'); pg.blocks.forEach(function (b) { var n = b.s.reduce(function (a, s) { return a + (s.c ? 1 : 0) + (s.w ? 1 : 0); }, 0); if (n) l3.push('  ' + b.t + ': ' + n + '/' + b.s.length * 2); }); } }); if (l3.length) sec.push({ h: 'Syllabus progress', l: l3 }); }
    if (o.ex) { var up = upcomingExams(sid); if (up.length) sec.push({ h: 'Upcoming exams', l: up.map(function (e) { return ddmy(e.date) + (e.time ? ' ' + e.time : '') + ' ' + [e.board, e.level, e.subject].filter(Boolean).join(' ') + (e.paper ? ' (' + e.paper + ')' : '') + ' · ' + diffDays(today, e.date) + ' days'; }) }); }
    if (o.att) { var ls = lessonsOf(sid).filter(function (x) { return x.date <= today && x.status === 'Present'; }), hrs = ls.reduce(function (a, x) { return a + (+x.hours || 0); }, 0); if (ls.length) sec.push({ h: 'Attendance', l: [ls.length + ' classes attended, ' + (Math.round(hrs * 100) / 100) + ' hours'] }); }
    if (o.bill && gP) {
      var gm = {}; (S.lessons || []).forEach(function (x) { if (x.studentId === baseId(sid)) gm[String(x.date).slice(0, 7)] = 1; });
      var lb = Object.keys(gm).sort().reverse().slice(0, 6).map(function (mo) { var its = groupItems(mo).filter(function (x) { return String(x.st.id).split('|')[0] === '_g:' + ui.pf.gk; }); if (!its.length) return ''; var mine = its.filter(function (x) { return String(x.st.id).split('|')[1] === baseId(sid); })[0] || its[0]; return monthLabel(mo) + ': ' + rm(mine.amount) + (mine.paid ? ' (paid)' : ' (unpaid)'); }).filter(Boolean);
      if (lb.length) sec.push({ h: 'Billing', l: lb });
    } else if (o.bill) { var by = {}; lessonsOf(sid).filter(billable).forEach(function (x) { var m = String(x.date).slice(0, 7); by[m] = (by[m] || 0) + (+x.hours || 0) * (rateFor(baseId(sid), x.date) || 0); }); var lb2 = Object.keys(by).sort().reverse().slice(0, 6).map(function (m) { return monthLabel(m) + ': ' + rm(by[m]) + (isPaid(baseId(sid), m) ? ' (paid)' : ' (unpaid)'); }); if (lb2.length) sec.push({ h: 'Billing', l: lb2 }); }
    return { name: st.name, sec: sec };
  }
  function repText(d) { return ['*Progress report: ' + d.name + '*', ddmy(todayISO())].concat(d.sec.reduce(function (a, s) { return a.concat([''], ['*' + s.h + '*'], s.l); }, [])).join('\n'); }
  P_.repCopy = function () {
    var tx = repText(reportData(rid(), picks()));
    function done() { toast('Report copied. Paste it into your message.'); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(tx).then(done, function () { fb(); }); else fb();
    function fb() { var a = document.createElement('textarea'); a.value = tx; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Could not copy.', true); } a.remove(); }
  };
  P_.repWa = function () { window.open('https://wa.me/?text=' + encodeURIComponent(repText(reportData(rid(), picks()))), '_blank'); };
  P_.repPdf = async function () {
    try {
      var d = reportData(rid(), picks()), R = new L.Report({ title: 'Progress report', subtitle: d.name, right: 'Generated ' + dmy(todayISO()), footer: 'Student Desk' });
      d.sec.forEach(function (s, i) { if (i) R.newPage(false); else R.space(6); R.heading(s.h, { size: 12 }); s.l.forEach(function (x) { R.para(x, { size: 10 }); }); });
      await L.saveBlob(L.safeName('Progress report ' + d.name + ' ' + todayISO()) + '.pdf', R.finish().blob()); toast('Report ready');
    } catch (x) { toast(x.message || String(x), true); }
  };



  /* ---- Exam section: add a new exam, or select exams already entered in the Exams tab ---- */
  P_.addExam = function () { ui.ex = ui.ex || {}; ui.ex.sid = baseId(pid()); if (window.examForm) examForm(''); };
  P_.selExams = function () {
    var sid = pid(), P = get(sid), t = todayISO(), sel = P.examSel || [];
    var list = (window.examsAll ? examsAll() : []).filter(function (e) { return e.studentId !== sid && e.date >= t; });
    var b = list.length ? '<div class="hint">Tick the exams from the Exams tab to show in this portfolio, then press Confirm. Exams already entered for this student are always shown.</div>' + list.map(function (e) {
      var s2 = e.studentId ? stuOf(e.studentId) : null;
      return '<label class="chk" style="display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-top:1px solid var(--bd)"><input type="checkbox" class="pfEx" value="' + e.id + '"' + (sel.indexOf(e.id) >= 0 ? ' checked' : '') + '><span><b>' + ddmy(e.date) + (e.time ? ' ' + eh(e.time) : '') + '</b> ' + eh([e.board, e.level, e.subject].filter(Boolean).join(' ')) + (e.paper ? ' <span class="sub">' + eh(e.paper) + '</span>' : '') + (s2 ? '<div class="sub">' + eh(s2.name) + '</div>' : '') + '</span></label>';
    }).join('') : '<div class="sub">There are no other upcoming exams in the Exams tab. Add them there, or use + Exam.</div>';
    openDrawer('Select Exams', b, '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button>' + (list.length ? '<button class="btn pri" onclick="pf.selOk()">Confirm</button>' : ''));
  };
  P_.selOk = function () { var ids = Array.prototype.slice.call(document.querySelectorAll('.pfEx')).filter(function (c) { return c.checked; }).map(function (c) { return c.value; }); mut(function (P) { P.examSel = ids; }); closeDrawer(); render(); };

  /* ---- marks and weights for each paper: read from the syllabus uploaded in Resources ---- */
  function topicsFrom(j) { return (j.topics || []).map(function (x) { return { no: String(x.no == null ? '' : x.no), title: String(x.title || '').slice(0, 80), levels: x.levels || [], subs: (x.subtopics || []).map(function (u) { return u && typeof u === 'object' ? (String(u.title || '').slice(0, 90) + (/^P[12]$/.test(u.paper) ? ' (' + u.paper + ')' : '')) : String(u).slice(0, 90); }).filter(Boolean).slice(0, 40) }; }).filter(function (x) { return x.title; }); }
  function specFrom(j, src, asYear) {
    var sp = { papers: {}, routes: {}, src: src || '', warnings: [], topics: [] };
    var rec = Array.isArray(j.levels) || (j.papers || []).some(function (p) { return p.no != null; });
    if (!rec) {   // the older, simpler answer
      (j.papers || []).forEach(function (p) { var n = +p.n; if (n > 0 && +p.marks > 0) sp.papers[n] = { name: String(p.name || '').slice(0, 60), marks: +p.marks, weight: +p.weight || 0 }; });
      ['C', 'E', 'all'].forEach(function (k) { var r = j.routes && j.routes[k]; if (Array.isArray(r) && r.length) sp.routes[k] = r.map(function (sl) { return [].concat(sl).map(Number).filter(function (x) { return x > 0; }); }).filter(function (sl) { return sl.length; }); });
      sp.topics = topicsFrom(j);   // other boards (Edexcel and others): topics come back here once the Apps Script asks for them
      return Object.keys(sp.papers).length ? sp : null;
    }
    var ids = (j.levels || []).map(function (l) { return l.id; });
    sp.years = j.years || null;
    sp.qual = ids.indexOf('untiered') >= 0 ? 'International GCSE' : ids.indexOf('as') >= 0 || /as\s*&|a level/i.test(j.qualification || '') && ids.indexOf('core') < 0 ? 'AS & A Level' : 'IGCSE';
    (j.papers || []).forEach(function (p) {
      var n = +p.no, w = {}, first = 0; if (!(n > 0 && +p.marks > 0)) return;
      Object.keys(p.weightPct || {}).forEach(function (k) { var v = +p.weightPct[k]; if (isFinite(v)) { w[k] = v; if (!first) first = v; } });
      sp.papers[n] = { name: String(p.name || '').slice(0, 60), marks: +p.marks, weight: first, w: w };
    });
    var rts = j.routes || [];
    if (sp.qual === 'AS & A Level') {
      var as = rts.filter(function (r) { return r.level === 'as'; })[0], a = rts.filter(function (r) { return r.level === 'a' && !r.carryForward; })[0] || rts.filter(function (r) { return r.level === 'a'; })[0];
      if (as && as.papers) sp.routes.as = as.papers.map(function (n) { return [+n]; });
      if (a && a.papers) sp.routes.a = a.papers.map(function (n) { return [+n]; });
      if (asYear && sp.routes.as) sp.asYear = +asYear;
    } else {
      [['core', 'C'], ['extended', 'E'], ['untiered', 'all']].forEach(function (lv) {   // untiered (Edexcel 9 to 1): one route with every paper
        var slots = []; rts.filter(function (r) { return r.level === lv[0]; }).forEach(function (r) { (r.papers || []).forEach(function (n, i) { slots[i] = slots[i] || []; if (slots[i].indexOf(+n) < 0) slots[i].push(+n); }); });
        if (slots.length) sp.routes[lv[1]] = slots;
      });
    }
    sp.topics = topicsFrom(j);
    sp.warnings = (j.warnings || []).map(String).slice(0, 12);
    return Object.keys(sp.papers).length ? sp : null;
  }
  function sylKey(x) { return String(x || '').toLowerCase().trim(); }
  /* Edexcel specification points with their paper marker: kept once per syllabus in their own row (_pts:board|level|subject), too big for a student's portfolio */
  function ptsKey(st, subj) { return ('_pts:' + sylKey3(st, subj)).slice(0, 80); }
  function ptsGet(st, subj) { var r = rowOf(ptsKey(st, subj)); if (!r) return null; try { return JSON.parse(r.data || '{}') || null; } catch (e) { return null; } }
  function ptsPut(key, o) {
    var js = JSON.stringify(o); S.portfolio = S.portfolio || [];
    var r = rowOf(key); if (r) { r.data = js; r.updated = new Date().toISOString(); } else S.portfolio.push({ studentId: key, data: js, updated: new Date().toISOString() });
    op('savePortfolio', { studentId: key, data: js }); stash();
  }
  function ptsFrom(j, st, subj, src) {   // {from, src, t: {"<topic>|<sub-topic>": [[no, text, paper]]}}; texts are shortened until the row fits a sheet cell
    var t = {}, n = 0;
    (j.topics || []).forEach(function (x) { var bt = (String(x.no == null ? '' : x.no) + ' ' + String(x.title || '').slice(0, 80)).trim(); (x.subtopics || []).forEach(function (u) { if (!u || typeof u !== 'object' || !(u.points || []).length) return; t[bt + '|' + String(u.title || '').slice(0, 90)] = u.points.map(function (q) { n++; return [String(q.no || ''), String(q.text || ''), /^P[12]$/.test(q.paper) ? q.paper : '']; }); }); });
    if (!n) return null;
    var old = ptsGet(st, subj) || {}, o = { from: +((j.years || {}).from) || 0, src: src || '', seen: old.from === +((j.years || {}).from) ? old.seen : 0, t: t }, cut = 240, js;
    while ((js = JSON.stringify(o)).length > 47000 && cut > 40) { cut -= 40; Object.keys(t).forEach(function (k) { t[k].forEach(function (q) { if (q[1].length > cut) q[1] = q[1].slice(0, cut - 1) + '…'; }); }); }
    return js.length > 47000 ? false : o;
  }
  function ptLine(q) { return (q[0] + ' ' + q[1]).trim() + (q[2] ? ' (' + q[2] + ')' : ''); }
  function reviewDue(st, subj) {   // Edexcel gives no end year: remind once in the fifth year after the first examination, then once a year
    if (isCie(bdOf(st, subj))) return null; var o = ptsGet(st, subj), y = +todayISO().slice(0, 4);
    return o && o.from && y >= o.from + 5 && o.seen !== y ? o : null;
  }
  P_.reviewOk = function () { var st = stuOf(pid()), sj = curSub(), o = ptsGet(st, sj); if (!o) return; o.seen = +todayISO().slice(0, 4); ptsPut(ptsKey(st, sj), o); render(); };
  P_.readSpec = async function (auto, subjIn, fromCalc) {
    var sid = pid(), st = stuOf(sid), t = get(sid).trk, subj = subjIn || t.subj, lvl = window.resLevel ? resLevel(st.syllabus) : st.syllabus;
    var f = window.rs && rs.find ? rs.find(bdOf(st, subj), lvl, subj, examYears(st)[0]) : null;
    if (!f) { if (!auto || subjIn) toast('Upload the ' + [bdOf(st, subj), lvl, subj].filter(Boolean).join(' ') + ' syllabus in Resources first.', true); return null; }
    var tkey = specTaskKey(sid, subj), sp0 = null;
    try {
      var j = await sdTask.exec(tkey, { title: 'Extracting syllabus', where: 'Progress Notes · ' + (st.name || ''), action: 'Extracting the ' + sylLabel(st, subj) + ' syllabus…', open: function () { goPf(sid); } },
        function () { return (/edexcel|pearson/i.test(bdOf(st, subj)) ? edxRead(tkey, f, st, subj) : post('readDoc', { id: f.id, kind: 'syllabus', subject: subj, board: bdOf(st, subj) || '', level: st.syllabus || '' }, 240000)).then(function (j) { sp0 = specFrom(j.result || {}, f.name, st.syllabus === 'AS' ? examYears(st)[0] : 0); if (!sp0) throw new Error('The syllabus did not list paper marks I could read. You can type them in under Review.'); return j; }); },
        function () { goPf(sid); P_.readSpec(auto, subjIn, fromCalc); });
      var sp = sp0, here = pid() === sid;
      var mut = function (fn) { var P = get(sid); fn(P); save(sid, P); };   // for this student, even if another one is open now
      var own = !subjIn || sylKey(subj) === sylKey(t.subj), noTp = !(sp.topics && sp.topics.length);
      sp.board = bdOf(st, subj) || '';
      var pts = ptsFrom(j.result || {}, st, subj, f.name);
      if (pts) ptsPut(ptsKey(st, subj), pts); else if (pts === false) sp.warnings.push('The specification points are too long to keep; the topics and sub-topics are saved without them.');
      if (noTp) sp.warnings.push('No topics were read from this syllabus, so Progress Notes cannot list them. Update the Apps Script (readDoc) so it asks for topics, then read the syllabus again.');
      mut(function (P) { P.sylBy = P.sylBy || {}; P.sylBy[sylKey3(st, subj)] = { qual: sp.qual || '', topics: sp.topics || [], src: sp.src, board: bdOf(st, subj) || '' }; if (own) P.trk.spec = sp; });
      if (!here) { toast('The ' + sylLabel(st, subj) + ' syllabus for ' + (st.name || 'the student') + ' has been read.'); if (ui.page === 'students') render(); return sp; }
      if (noTp && !(own && !subjIn && !fromCalc)) { render(); if (fromCalc && ui.plOpen && $('plBox')) $('dbody').innerHTML = plHtml(sid, get(sid), stuOf(sid)); toast('Syllabus read: marks and weights are linked, but no topics came back, so Progress Notes cannot list them. Update the Apps Script (readDoc) and read it again.', true); return sp; }
      render(); if (fromCalc) { if (ui.plOpen && $('plBox')) $('dbody').innerHTML = plHtml(sid, get(sid), stuOf(sid)); toast('Syllabus read: the calculator and Progress Notes now use its marks, weights and topics.'); } else if (own && !subjIn) P_.specEdit(true); else toast('Syllabus read: marks, weights and topics are now linked to the calculator and Progress Notes.');
      return sp;
    } catch (x) { if (x && x.message === 'cancelled') return null; var m = String(x.message || x); if (/Unknown action/.test(m)) m = 'Your Google Apps Script is not the latest version. Paste in the newest Code.gs and redeploy it (Deploy > Manage deployments > Edit > New version), then try again.'; if (!x.sdFailed) toast(auto && !subjIn ? 'Could not read the syllabus yet: ' + m : m, true); return null; }   // a failed read stays in Progress Notes and Pending events with Try again
  };
  /* Edexcel specifications are read in steps: the outline (papers, weights, topics), then the points of one topic at a time.
     One call for everything took minutes and the 240 s wait ran out on every try. Steps already read are kept (EDXRUN), so an automatic
     retry or Try again carries on from the step that failed. Each step is logged in the console and the error names the step. */
  var EDXRUN = {};
  function edxRead(tkey, f, st, subj) {
    var run = EDXRUN[tkey]; if (!run || run.file !== f.id) run = EDXRUN[tkey] = { file: f.id, outline: null, pts: {}, log: [] };
    var base = { id: f.id, kind: 'syllabus', subject: subj, board: bdOf(st, subj) || '', level: st.syllabus || '' };
    function step(i, n, label, payload) {
      sdTask.note(tkey, 'Extracting the ' + sylLabel(st, subj) + ' syllabus: step ' + i + (n === '?' ? '' : ' of ' + n) + ' (' + label + ')…');
      var t0 = Date.now();
      return post('readDoc', Object.assign({}, base, payload), 180000).then(function (j) {
        var lg = (j.result || {})._log || {}; run.log.push({ step: i + '/' + n, label: label, ok: true, ms: Date.now() - t0, server: lg });
        if (window.console) console.info('[syllabus] step ' + i + '/' + n + ' ' + label + ' read in ' + Math.round((Date.now() - t0) / 1000) + ' s', lg);
        return j.result || {};
      }, function (e) {
        var why = e && e.net ? (navigator.onLine === false ? 'No internet connection' : 'It took too long or the connection dropped (' + Math.round((Date.now() - t0) / 1000) + ' s)') : String((e && e.message) || e);
        run.log.push({ step: i + '/' + n, label: label, ok: false, ms: Date.now() - t0, err: why });
        if (window.console) console.warn('[syllabus] step ' + i + '/' + n + ' ' + label + ' failed: ' + why, run.log);
        throw new Error('Step ' + i + (n === '?' ? '' : ' of ' + n) + ' (' + label + '): ' + why);
      });
    }
    var hasPts = function (o) { return (o.topics || []).some(function (x) { return (x.subtopics || []).some(function (u) { return u && (u.points || []).length; }); }); };
    return (run.outline ? Promise.resolve(run.outline) : step(1, '?', 'papers, weights and topics', { part: 'outline' }).then(function (o) { run.outline = o; return o; })).then(function (o) {
      var tps = (o.topics || []).map(function (x) { return String(x.no == null ? '' : x.no); }).filter(Boolean), n = tps.length + 1;
      if (hasPts(o) || !tps.length) return { result: o };   // an older Apps Script read everything in one go (or no topics to read)
      var chain = Promise.resolve();
      tps.forEach(function (no, k) { chain = chain.then(function () { if (run.pts[no]) return; return step(k + 2, n, 'points of topic ' + no, { part: 'points', topics: [no] }).then(function (r) { run.pts[no] = r; }); }); });
      return chain.then(function () {
        var out = JSON.parse(JSON.stringify(o)); out.warnings = (out.warnings || []).slice();
        out.topics.forEach(function (x) {
          var r = run.pts[String(x.no)] || {}, m = (r.topics || []).filter(function (y) { return String(y.no) === String(x.no); })[0] || (r.topics || [])[0];
          if (m && (m.subtopics || []).length) x.subtopics = m.subtopics; else out.warnings.push('Topic ' + x.no + ': no specification points came back.');
          (r.warnings || []).forEach(function (w) { out.warnings.push('Topic ' + x.no + ': ' + w); });
        });
        out._log = run.log; delete EDXRUN[tkey];
        return { result: out };
      });
    });
  }
  function specTaskKey(sid, subj) { return 'spec:' + sid + '|' + sylKey(subj); }
  function goPf(sid) { if (pid() !== sid) { ui.pf.gd = null; ui.pf.sid = sid; } ui.stTab = 'pf'; if (ui.page !== 'students') go('students'); else render(); }
  function routeTxt(r) { return (r || []).map(function (sl) { return sl.join('|'); }).join(', '); }
  function routeParse(v) { return String(v || '').split(',').map(function (x) { return x.split('|').map(function (n) { return +n.trim(); }).filter(function (n) { return n > 0; }); }).filter(function (sl) { return sl.length; }); }
  P_.specEdit = function (justRead) {
    var t = get(pid()).trk, sp = t.spec || { papers: {}, routes: {}, src: '' }, nums = Object.keys(sp.papers).map(Number).sort();
    if (!nums.length) { (t.papers || []).forEach(function (n) { var d = PM[n]; sp.papers[n] = { name: PN[n] || '', marks: d ? d[0] : 100, weight: d ? d[1] : 0 }; }); nums = Object.keys(sp.papers).map(Number).sort(); }
    var al = sp.qual === 'AS & A Level', wc = al ? [['as', 'AS weight %'], ['a', 'A Level weight %']] : sp.qual === 'IGCSE' ? [['core', 'Core weight %'], ['extended', 'Extended weight %']] : [['', 'Weight %']];
    var warn = (sp.warnings || []).length ? '<div class="card" style="margin-bottom:8px;border-color:var(--red)"><b>Please check</b>' + sp.warnings.map(function (w) { return '<div class="sub">• ' + eh(w) + '</div>'; }).join('') + '</div>' : '';
    var h = warn + '<div class="hint">' + (justRead === true ? 'Read from the syllabus. Please check these against it, then press Save.' : 'Total marks and weight of each paper. Change anything the syllabus says differently.') + '</div><div class="tw"><table><thead><tr><th>Paper</th><th>Name</th><th>Total marks</th>' + wc.map(function (c) { return '<th>' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>' + nums.map(function (n) { var q = sp.papers[n]; return '<tr><td><b>' + n + '</b></td><td><input id="spN' + n + '" value="' + eh(q.name) + '"></td><td><input type="number" id="spM' + n + '" style="width:80px" value="' + q.marks + '"></td>' + wc.map(function (c) { var v = c[0] ? (q.w && q.w[c[0]] != null ? q.w[c[0]] : '') : q.weight; return '<td><input type="number" step="0.5" id="spW' + c[0] + n + '" style="width:80px" value="' + v + '"></td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>'
      + '<div class="hint">Papers a candidate takes. Separate the papers with commas, and put | between papers where only one of them is taken (for example 2, 4, 5|6).</div>'
      + (al ? [['as', 'AS Level'], ['a', 'A Level']] : sp.qual === 'International GCSE' ? [] : [['C', 'Core'], ['E', 'Extended']]).map(function (k) { return '<div><label>' + k[1] + ' route</label><input id="spR' + k[0] + '" value="' + eh(routeTxt(sp.routes[k[0]] || ROUTE_DEF[k[0]])) + '"></div>'; }).join('')
      + (sp.routes.all ? '<div><label>Route (no tiers)</label><input id="spRall" value="' + eh(routeTxt(sp.routes.all)) + '"></div>' : '')
      + (sp.topics && sp.topics.length ? '<div class="sub" style="margin-top:8px">' + sp.topics.length + ' topics were read from the syllabus.' + (al && sp.asYear ? ' AS exam year: ' + sp.asYear + '.' : '') + '</div>' : '');
    window._spNums = nums; window._spWc = wc.map(function (c) { return c[0]; });
    openDrawer('Paper marks and weights', h, '<button class="btn" onclick="pf.specClear()">Use defaults</button><span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="pf.specSave()">Save</button>');
  };
  P_.specSave = function () {
    var old = get(pid()).trk.spec || {}, sp = { papers: {}, routes: {}, src: old.src || 'entered by hand', qual: old.qual, asYear: old.asYear, board: old.board, years: old.years, topics: old.topics || [], warnings: [] }, al = old.qual === 'AS & A Level';
    window._spNums.forEach(function (n) {
      var m = +$('spM' + n).value, w = {}, first = null; if (!(m > 0)) return;
      window._spWc.forEach(function (k) { var e = $('spW' + k + n), v = e && e.value !== '' ? +e.value : null; if (v != null && v >= 0) { if (k) w[k] = v; if (first == null) first = v; } });
      sp.papers[n] = { name: V('spN' + n), marks: m, weight: first || 0, w: w };
    });
    (al ? ['as', 'a', 'all'] : ['C', 'E', 'all']).forEach(function (k) { var e = $('spR' + k); if (e) { var r = routeParse(e.value); if (r.length) sp.routes[k] = r; } });
    if (!Object.keys(sp.papers).length) { toast('Add at least one paper with its total marks.', true); return; }
    mut(function (P) { P.trk.spec = sp; }); closeDrawer(); render();
  };
  P_.specClear = function () { mut(function (P) { P.trk.spec = null; }); closeDrawer(); render(); };

  /* ---- grade threshold for one sitting (uploaded; read for the grade boundaries) ---- */
  function thKey() { return ui.pf.y + '|' + ui.pf.sit; }
  P_.thPick = function () {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/pdf,image/*'; inp.style.display = 'none';
    inp.onchange = function () { var f = inp.files && inp.files[0]; inp.remove(); if (f) P_.thUpload(f); };
    document.body.appendChild(inp); inp.click();
  };
  P_.thUpload = async function (file) {
    var sid = pid(), st = stuOf(sid), key = thKey(), t = get(sid).trk, old = t.th && t.th[key] && t.th[key].file;
    try {
      toast('Uploading the grade threshold…'); var rec = await rs.upload(file, 'grade threshold ' + key.replace('|', ' ')), opts = [];
      mut(function (P) { P.trk.th = P.trk.th || {}; P.trk.th[key] = { file: rec, opts: [] }; });   // keep the file at once; the numbers follow when it has been read
      if (old) rs.discard(old);
      render(); P_.thRead(sid, key, rec);
    } catch (x) { toast(x.message || String(x), true); }
  };
  P_.thRead = async function (sid, key, rec) {
    var st = stuOf(sid), t = get(sid).trk, opts = [], tk = 'th:' + sid + '|' + key;
    try {
        var j = await sdTask.exec(tk, { title: 'Reading grade threshold', where: 'Past Year Paper Tracker · ' + (st.name || ''), action: 'Reading the grade threshold…', open: function () { goPf(sid); } },
          function () { return post('readDoc', { id: rec.id, kind: 'threshold', subject: t.subj, board: bdOf(st, t.subj) || '', level: st.syllabus || '' }, 240000); },
          function () { P_.thRead(sid, key, rec); });
        opts = ((j.result || {}).options || []).map(function (o) { var g = {}; SCALE.forEach(function (k) { var v = o.grades && o.grades[k]; g[k] = v === '' || v == null || !isFinite(v) ? '' : +v; }); return { name: String(o.name || '').slice(0, 40), lvl: /^as$/i.test(o.level || '') ? 'as' : /^a$/i.test(o.level || '') ? 'a' : '', codes: [].concat(o.codes || []).map(function (c) { return String(c).replace(/^P/i, '').trim(); }).filter(function (c) { return /^\d\d$/.test(c); }), papers: [].concat(o.papers || []).map(Number).filter(function (n) { return n > 0; }), max: +o.max || 0, g: g }; });
    } catch (x) { if (x && x.message === 'cancelled') return; if (!x.sdFailed) { var m2 = String(x.message || x); if (/Unknown action/.test(m2)) m2 = 'your Google Apps Script is not the latest version: paste in the newest Code.gs and redeploy'; toast('Saved, but I could not read it automatically (' + m2 + '). Type the thresholds in.', true); } return; }   // a failed read stays in the tracker and Pending events with Try again; the file is already saved
    var P = get(sid), th = P.trk.th && P.trk.th[key]; if (!th || !th.file || th.file.id !== rec.id) return;   // replaced or removed while it was read
    th.opts = opts; save(sid, P);
    if (pid() === sid && thKey() === key) { render(); P_.thEdit(true); } else { toast('The grade threshold for ' + (st.name || 'the student') + ' has been read.'); if (ui.page === 'students') render(); }
  };
  P_.thOpen = function () { var th = get(pid()).trk.th[thKey()]; if (th && th.file) rs.openFile(th.file); };
  P_.thDel = function () { confirmBox('Remove the grade threshold?', '<div class="sub">The uploaded file is deleted and this sitting goes back to the percentage boundaries.</div>', 'Remove').then(function (ok) { if (!ok) return; var th = get(ui.pf.sid).trk.th[thKey()]; if (th && th.file) rs.discard(th.file); mut(function (P) { delete P.trk.th[thKey()]; }); render(); }); };
  function thRows(os) {
    return os.map(function (o, i) { return '<div class="card" style="margin-bottom:8px"><div class="row2"><div><label>Option</label><input id="thN' + i + '" value="' + eh(o.name) + '" placeholder="e.g. Option AX"></div><div><label>Level</label><select id="thL' + i + '"><option value="">–</option><option value="as"' + (o.lvl === 'as' ? ' selected' : '') + '>AS Level</option><option value="a"' + (o.lvl === 'a' ? ' selected' : '') + '>A Level</option></select></div><div><label>Papers</label><input id="thP' + i + '" value="' + eh((o.papers || []).join(', ')) + '" placeholder="e.g. 2, 4, 5"></div></div><div class="row2"><div><label>Maximum mark</label><input id="thX' + i + '" type="number" value="' + (o.max || '') + '"></div><div><label>Components (variants listed)</label><input id="thC' + i + '" value="' + eh((o.codes || []).join(', ')) + '" placeholder="e.g. 12, 22, 42"></div></div><label>Lowest mark for each grade</label><div style="display:flex;gap:6px;flex-wrap:wrap">' + SCALE.map(function (g) { return '<div style="width:62px"><span class="sub">' + g + '</span><input type="number" id="thG' + i + '_' + g.replace('*', 's') + '" value="' + (o.g && o.g[g] != null ? o.g[g] : '') + '"></div>'; }).join('') + '</div><div style="margin-top:6px"><button class="btn" style="padding:2px 8px" onclick="pf.thRm(' + i + ')">Remove option</button></div></div>'; }).join('');
  }
  var thTmp = [];
  function thCollect() { return thTmp.map(function (o, i) { if (!$('thN' + i)) return o; var g = {}; SCALE.forEach(function (k) { var v = $('thG' + i + '_' + k.replace('*', 's')).value; g[k] = v === '' ? '' : +v; }); return { name: V('thN' + i), lvl: $('thL' + i) ? $('thL' + i).value : '', papers: V('thP' + i).split(',').map(function (x) { return +x.trim(); }).filter(function (n) { return n > 0; }), max: +$('thX' + i).value || 0, codes: V('thC' + i).split(/[ ,]+/).map(function (c) { return c.replace(/^P/i, '').trim(); }).filter(function (c) { return /^\d\d$/.test(c); }), g: g }; }); }
  P_.thEdit = function (justRead) {
    var th = get(pid()).trk.th[thKey()]; if (!th) return; thTmp = JSON.parse(JSON.stringify(th.opts || []));
    drawTh(justRead === true ? 'Read from the file. Please check it against the document, then press Save.' : '');
  };
  function drawTh(msg) {
    var b = '<div class="hint">' + (msg || 'The grade each option needs on its own mark scale. The final grade of each variant follows the option that matches its papers. The components decide which variants appear in the tracker for this sitting (leave empty to show all).') + '</div>' + (thTmp.length ? thRows(thTmp) : '<div class="sub">Nothing was read. Add the option from the document.</div>') + '<button class="btn" onclick="pf.thAdd()">+ Option</button>';
    if ($('thN0') || $('thEd')) { $('dbody').innerHTML = '<div id="thEd">' + b + '</div>'; } else openDrawer('Grade threshold · ' + ui.pf.y + ' ' + ui.pf.sit, '<div id="thEd">' + b + '</div>', '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="pf.thSave()">Save</button>');
  }
  P_.thAdd = function () { thTmp = thCollect(); var g = {}; SCALE.forEach(function (k) { g[k] = ''; }); thTmp.push({ name: '', lvl: '', papers: [], codes: [], max: 0, g: g }); drawTh(); };
  P_.thRm = function (i) { thTmp = thCollect(); thTmp.splice(i, 1); drawTh(); };
  P_.thSave = function () { var os = thCollect().filter(function (o) { return o.max > 0; }); mut(function (P) { P.trk.th[thKey()].opts = os; }); closeDrawer(); render(); };

  /* ---- hide, show again, rearrange ---- */
  function hidden(P) { return P.layout.hidden; }
  P_.hide = function (k) { mut(function (P) { if (P.layout.hidden.indexOf(k) < 0) P.layout.hidden.push(k); }); render(); };
  P_.unhide = function (k) { mut(function (P) { P.layout.hidden = P.layout.hidden.filter(function (x) { return x !== k; }); }); P_.hidden(true); render(); };
  P_.hidden = function (keep) {
    var h = hidden(get(pid())), body = h.length ? h.map(function (k) { return '<div style="display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--bd)"><button class="pfminus" onclick="pf.unhide(\'' + k + '\')" aria-label="Show ' + eh(KTITLE[k]) + ' again" title="Show again">−</button><span>' + eh(KTITLE[k]) + '</span></div>'; }).join('') : '<div class="sub">No hidden sections.</div>';
    body = '<div class="hint">Hidden sections are left out of this page but stay in the PDF. Press − to show one again.</div>' + body;
    if (keep === true && $('dbody')) $('dbody').innerHTML = body; else openDrawer('Hidden sections', body, '<span style="flex:1"></span><button class="btn pri" onclick="closeDrawer()">Done</button>');
  };
  function commitVisible(vis) {   // put the shown sections in this order; hidden ones keep their places
    mut(function (P) { var full = fullOrder(P), slots = []; full.forEach(function (k, i) { if (P.layout.hidden.indexOf(k) < 0) slots.push(i); }); vis.forEach(function (k, n) { full[slots[n]] = k; }); P.layout.order = full; });
  }
  function dragRows(ev, rows, i, gap, done) {
    ev.preventDefault(); var h = ev.currentTarget, rects = rows.map(function (r) { return r.getBoundingClientRect(); }), y0 = ev.clientY, hh = rects[i].height + gap, to = i;
    try { h.setPointerCapture(ev.pointerId); } catch (e) { }
    rows[i].style.position = 'relative'; rows[i].style.zIndex = 20; rows[i].style.transition = 'none'; rows[i].style.opacity = '.92';
    function mv(e) {
      var dy = e.clientY - y0, c = rects[i].top + rects[i].height / 2 + dy; rows[i].style.transform = 'translateY(' + dy + 'px)';
      to = rows.filter(function (r, k) { return k !== i && rects[k].top + rects[k].height / 2 < c; }).length;
      rows.forEach(function (r, k) { if (k !== i) r.style.transform = i < k && k <= to ? 'translateY(' + (-hh) + 'px)' : i > k && k >= to ? 'translateY(' + hh + 'px)' : ''; });
    }
    function up() { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); done(to); }
    h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
  }
  function shownKeys() { if (isGrpId(ui.pf.gd || '') || ui.pf.ovw) { var G = get(ui.pf.gd); return fullOrder(G).filter(function (k) { return G.layout.hidden.indexOf(k) < 0; }); } var sid = pid(), P = get(sid); return ordered(sid, P, stuOf(sid)).map(function (q) { return q.k; }); }
  P_.dragSec = function (ev, key) {   // web: drag the section by the circle on its right
    var rows = Array.prototype.slice.call(document.querySelectorAll('#pfroot > .pfw[data-k], #pfroot .pfsheet > .pfw[data-k]')).filter(function (r) { return r.dataset.k !== 'info'; }), keys = rows.map(function (r) { return r.dataset.k; }), i = keys.indexOf(key);
    if (i < 0) return;
    dragRows(ev, rows, i, 14, function (to) { if (to === i) { render(); return; } var k2 = keys.slice(); k2.splice(i, 1); k2.splice(to, 0, key); commitVisible(k2); render(); });
  };
  var tmp = [];
  function drawOrder() {
    var b = '<div class="hint">Drag the ' + SDI.move + ' handle to move a section up or down, then press Confirm. Hidden sections are not listed.</div><div id="pfol">' + tmp.map(function (k, i) { return '<div class="pfor"><span>' + pad(i + ((isGrpId(ui.pf.gd || '') || ui.pf.ovw) ? 1 : 2)) + ' ' + eh(KTITLE[k]) + '</span><button class="pfmv" style="opacity:1" onpointerdown="pf.dragOrd(event,' + i + ')" aria-label="Move" title="Move">' + SDI.move + '</button></div>'; }).join('') + '</div>';
    if ($('pfol')) $('dbody').innerHTML = b; else openDrawer('Arrange sections', b, '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="pf.orderOk()">Confirm</button>');
  }
  P_.order = function () { tmp = shownKeys(); if (tmp.length > 1) drawOrder(); };
  P_.dragOrd = function (ev, i) { var rows = Array.prototype.slice.call(document.querySelectorAll('#pfol .pfor')); dragRows(ev, rows, i, 0, function (to) { var k = tmp.splice(i, 1)[0]; tmp.splice(to, 0, k); drawOrder(); }); };
  P_.orderOk = function () { commitVisible(tmp); closeDrawer(); render(); };
  /* android: long press on a section. Student Information opens the hidden list, any other section opens the arrange list */
  (function () {
    var t = null, x0 = 0, y0 = 0, fired = 0;
    function stop() { if (t) { clearTimeout(t); t = null; } }
    document.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' || ui.stTab !== 'pf') return;
      var root = e.target.closest && e.target.closest('#pfroot'); if (!root || e.target.closest('input,select,textarea,button,a,label,.pfzl,.pfzr')) return;
      var w = e.target.closest('.pfw'); if (!w) return; x0 = e.clientX; y0 = e.clientY; stop();
      t = setTimeout(function () { t = null; fired = Date.now(); try { navigator.vibrate && navigator.vibrate(25); } catch (x) { } if (w.dataset.k === 'info') P_.hidden(); else P_.order(); }, 600);
    }, true);
    ['pointerup', 'pointercancel', 'scroll'].forEach(function (n) { document.addEventListener(n, stop, true); });
    document.addEventListener('pointermove', function (e) { if (t && (Math.abs(e.clientX - x0) > 8 || Math.abs(e.clientY - y0) > 8)) stop(); }, true);
    document.addEventListener('click', function (e) { if (Date.now() - fired < 700 && e.target.closest && e.target.closest('#pfroot')) { e.preventDefault(); e.stopPropagation(); } }, true);
    document.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('#pfroot') && Date.now() - fired < 1500) e.preventDefault(); }, true);
  })();
  /* ---- full portfolio as a PDF: every section starts on a new page ---- */
  function pdfChart(R, pts, tier, color, title) {
    var M = R.M, W = L.A4W - 2 * M, H = 150, gx = M + 26, gw = W - 34, gy, n = pts.length;
    R.ensure(H + 40); R.para(title, { size: 10, bold: true, color: '#12343B' });
    var top = R.y + 6, pg = R.page; gy = top;
    function X(i) { return gx + (n < 2 ? gw / 2 : i * gw / (n - 1)); } function Y(v) { return top + (100 - v) / 100 * H; }
    [0, 25, 50, 75, 100].forEach(function (g) { pg.line(gx, Y(g), gx + gw, Y(g), { color: '#D5DCDC', w: 0.4 }); pg.text(gx - 4, Y(g) + 3, String(g), { size: 7, color: '#5F7276', align: 'right' }); });
    var b = tier && typeof tier === 'object' ? tier : cfg()[tier === 'C' ? 'C' : 'E']; Object.keys(b).forEach(function (g) { pg.text(gx + gw - 1, Y(b[g]) - 2, g, { size: 6, color: '#9AA9AB', align: 'right' }); });
    for (var i = 1; i < n; i++) pg.line(X(i - 1), Y(pts[i - 1].v), X(i), Y(pts[i].v), { color: color, w: 1.4 });
    pts.forEach(function (p, i) { pg.rect(X(i) - 2, Y(p.v) - 2, 4, 4, { fill: color }); pg.text(X(i), Y(p.v) - 5, String(Math.round(p.v)), { size: 7, color: '#12343B', align: 'center' }); if (n <= 12 || i % Math.ceil(n / 12) === 0) pg.text(X(i), top + H + 11, p.l, { size: 6, color: '#5F7276', align: 'center' }); });
    R.y = top + H + 22;
  }
  function pdfSection(R, key, sid, P, st) {
    var t = P.trk, today = todayISO();
    function tbl(cols, rows) { if (rows.length) R.table(cols, rows); }
    if (key === 'goals') {
      R.heading('Goals', { size: 14 });
      R.table([{ key: 'a', label: 'Initial grade', w: 1 }, { key: 'b', label: 'Target grade', w: 1 }, { key: 'c', label: 'Latest test', w: 1 }], [{ a: P.goals.initial || '-', b: P.goals.target || '-', c: (function () { var q = P.tests.map(function (x) { return testPct(x); }); var l = P.tests.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).filter(function (x) { return testPct(x) != null; }).pop(); return l ? (gradeOf(testPct(l), t.tier, edxOf(sid, P)) || '-') + ' (' + testPct(l) + '%)' : '-'; })() }]);
      if (P.goals.notes) { R.space(6); R.para(P.goals.notes, { size: 10 }); }
    } else if (key === 'exams') {
      R.heading('Exam', { size: 14 }); var up = upcomingExams(sid);
      if (up.length) tbl([{ key: 'd', label: 'Date', w: 1.3 }, { key: 'e', label: 'Exam', w: 3 }, { key: 'v', label: 'Venue', w: 1.6 }, { key: 'c', label: 'Countdown', w: 1.2, align: 'right' }], up.map(function (e) { return { d: ddmy(e.date) + (e.time ? ' ' + e.time : ''), e: [e.board, e.level, e.subject].filter(Boolean).join(' ') + (e.paper ? ' (' + e.paper + ')' : ''), v: e.venue || '', c: diffDays(today, e.date) + ' days' }; })); else R.para('No upcoming exams.');
    } else if (key === 'grades') {
      R.heading('Grades and Test results', { size: 14 }); var ts = P.tests.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
      var exR = edxOf(sid, P); R.para((exR ? exLine(exR) : (t.tier === 'C' ? 'Core (C to G)' : 'Extended (A* to G)') + ' boundaries.') + ' Test percentages are rounded.', { size: 9 });
      if (ts.length) { tbl([{ key: 'd', label: 'Date', w: 1.2 }, { key: 'n', label: 'Test', w: 3 }, { key: 'm', label: 'Mark', w: 1.2, align: 'right' }, { key: 'p', label: '%', w: 0.8, align: 'right' }, { key: 'g', label: 'Grade', w: 0.8 }], ts.map(function (x) { var p = testPct(x); return { d: ddmy(x.date), n: x.name, m: x.mark + ' / ' + x.total, p: p == null ? '-' : p + '%', g: p == null ? '' : gradeOf(p, t.tier, exR) }; }));
        var pts = ts.map(function (x) { var p = testPct(x); return p == null ? null : { v: p, l: ddmy(x.date).slice(0, 5) }; }).filter(Boolean); if (pts.length > 1) { R.space(10); pdfChart(R, pts, exR ? EDX.pcts(exR.bd) : t.tier, '#4F46C8', 'Test results trend (%)'); } } else R.para('No tests yet.');
    } else if (key === 'tracker') {
      R.heading('Past Year Paper Tracker', { size: 14 });
      if (!t.setup) { R.para('The tracker has not been set up yet.'); return; }
      var exT = edxOf(sid, P); R.para(t.subj + ' · ' + (exT ? '9 to 1' : t.tier === 'C' ? 'Core' : 'Extended') + ' · Papers ' + t.papers.slice().sort().join(', '), { size: 9 });
      var cl = ['', '#B8481B', '#4A4FB0', '#A62D68', '#237A49', '#0E7C86', '#8A5A00'];
      t.papers.slice().sort().forEach(function (n) { var pts = trendPoints(t, n); if (pts.length) { R.space(6); pdfChart(R, pts, exT && exT.code ? EDX.pcts(EDX.bounds(exT.code, [exKey(exT, n)])) : t.tier, cl[n], 'Paper ' + n + ' (' + pname(t, n) + '), in the order done (%)'); } });
      var rows = []; (t.years || []).forEach(function (y) { SITS.forEach(function (sv) {
        var th = t.th && t.th[y + '|' + sv[0]];
        variantsFor(t, y, sv[0]).forEach(function (v) {
          var rs = rowsFor(t, y, sv[0]).filter(function (c) { return varOf(c) === v && filled(item(t, y, sv[0], c)); }).sort(), r = variantResult(t, y, sv[0], v); if (!rs.length) return;
          rows.push({ __type: 'group', label: y + ' ' + sv[1] + ' · Variant ' + v + (th ? ' · grade threshold: ' + (th.file && th.file.name || 'entered by hand') : ''), right: r ? 'Final grade ' + r.grade + ' (' + (Math.round(r.pct * 10) / 10) + '%)' : '' });
          rs.forEach(function (c) { var it = item(t, y, sv[0], c), n = paperNo(c), p = Math.round(+it.m / pm(t, n)[0] * 1000) / 10; rows.push({ c: c + ' (Paper ' + n + ')', m: it.m + ' / ' + pm(t, n)[0], p: p + '%', d: it.d ? ddmy(it.d) : '' }); });
          if (r) rows.push({ c: '', m: '', p: '', d: 'Final Grade: ' + r.grade });
        });
        var oc = otherCodes(t, y, sv[0]).filter(function (c) { return filled(item(t, y, sv[0], c)); });
        if (oc.length) { rows.push({ __type: 'group', label: y + ' ' + sv[1] + ' · Other Variants' }); oc.forEach(function (c) { var it = item(t, y, sv[0], c), n = paperNo(c), p = Math.round(+it.m / pm(t, n)[0] * 1000) / 10; rows.push({ c: c + ' (Paper ' + n + ')', m: it.m + ' / ' + pm(t, n)[0], p: p + '%', d: it.d ? ddmy(it.d) : '' }); }); }
      }); });
      if (rows.length) { R.space(8); R.table([{ key: 'c', label: 'Paper', w: 2 }, { key: 'm', label: 'Mark', w: 1.2, align: 'right' }, { key: 'p', label: 'Result', w: 0.9, align: 'right' }, { key: 'd', label: 'Date done', w: 1.8 }], rows); }
    } else if (key === 'progress') {
      R.heading('Progress Notes', { size: 14 });
      subjectsOf(st).forEach(function (sj) { var pg = P.prog[sj]; if (!pg || !pg.blocks.length) return; var c = progCount(pg); R.space(4); R.para(sj + ': ' + c[0] + ' of ' + c[1] + ' ticks done (' + (c[1] ? Math.round(c[0] / c[1] * 100) : 0) + '%)', { bold: true, size: 10 });
        var rows = []; pg.blocks.forEach(function (b) { rows.push({ __type: 'group', label: b.t }); b.s.forEach(function (x) { rows.push({ t: x.t, c: x.c ? 'Done' : '-', w: x.w ? 'Done' : '-' }); }); });
        R.table([{ key: 't', label: 'Topic', w: 4 }, { key: 'c', label: 'Class', w: 1 }, { key: 'w', label: 'Worksheets', w: 1.2 }], rows); R.space(6); });
      if (!Object.keys(P.prog).some(function (k) { return P.prog[k].blocks.length; })) R.para('No topics added yet.');
    } else if (key === 'attendance') {
      R.heading('Attendance Summary', { size: 14 }); var tt = today, byM = {};
      lessonsOf(sid).forEach(function (l) { if (l.status === 'Present') { var m = String(l.date).slice(0, 7); byM[m] = (byM[m] || 0) + (+l.hours || 0); } });
      var ms = monthsOf(sid, function (l) { return l.date <= tt || l.extra; }), rows = [];
      ms.forEach(function (m) { var d = attDetail(sid, m); rows.push({ __type: 'group', label: monthLabel(m), right: r2h(byM[m]) + ' hours' });
        [['Conducted', d.conducted], ['Cancelled', d.cancelled], ['Additional', d.additional], ['Replacement', d.replacement]].forEach(function (g) { rows.push({ k: g[0] + ' (' + g[1].length + ')', v: g[1].join('\n') || '-' }); }); });
      if (rows.length) R.table([{ key: 'k', label: 'Type', w: 1.4 }, { key: 'v', label: 'Dates', w: 5 }], rows); else R.para('No classes yet.');
    } else if (key === 'billing') {
      R.heading('Billing Summary', { size: 14 }); var ms2 = monthsOf(sid, billable), rows = [], owed = 0;
      ms2.forEach(function (m) { var b = billMonth(sid, m); owed += b.owed; rows.push({ __type: 'group', label: monthLabel(m) + (b.weekly ? ' (billed weekly)' : ''), right: rm(b.amt) + ' · ' + b.status });
        b.buckets.forEach(function (k) { if (b.weekly) rows.push({ d: 'Week of ' + ddmy(k.key) + ' · ' + (k.paid ? 'Paid' : 'Unpaid'), h: '', r: '', a: rm(k.amt) }); k.lines.forEach(function (x) { rows.push({ d: fd(x.date), h: String(r2h(x.hours)), r: rm(x.rate), a: rm(x.amt) }); }); }); });
      if (rows.length) { R.para('Outstanding balance: ' + rm(owed), { bold: true, size: 11 }); R.table([{ key: 'd', label: 'Class date', w: 3 }, { key: 'h', label: 'Hours', w: 1, align: 'right' }, { key: 'r', label: 'Hourly rate', w: 1.4, align: 'right' }, { key: 'a', label: 'Amount', w: 1.4, align: 'right' }], rows); } else R.para('No billable classes yet.');
    } else if (key === 'docs') {
      R.heading('Documents', { size: 14 }); if (P.docs.length) R.table([{ key: 'n', label: 'Name', w: 2 }, { key: 'u', label: 'Link', w: 4 }], P.docs.map(function (d) { return { n: d.name, u: d.url }; })); else R.para('No documents added.');
    }
  }
  P_.pdf = async function () {
    var sid = ui.pf.sid, st = stuOf(sid); if (!st) return;
    try {
      toast('Building the PDF…'); var P = get(sid), p = P.profile;
      var R = new L.Report({ title: 'Student Portfolio', subtitle: st.name, right: 'Generated ' + dmy(todayISO()), footer: 'Student Desk · ' + st.name });
      R.heading('Student Information', { size: 14 });
      var rows = [['Student', st.name], ['Syllabus', sylTxt(st)], ['Subject(s)', st.subject], ['Exam board', st.board], ['Weekly class', (typeof schedDays === 'function' ? schedDays(st) : []).map(function (d) { return d + ((typeof studentTimes === 'function' ? studentTimes(st) : {})[d] ? ' ' + studentTimes(st)[d] : ''); }).join(', ')], ['Level / form', st.level || p.form], ['Initial grade', P.goals.initial], ['Target grade', P.goals.target], ['Goals', P.goals.notes], ['School', p.school], ['Parent / guardian', p.parent], ['Contact', p.phone], ['Tuition started', p.start ? ddmy(p.start) : ''], ['Notes', p.notes]].filter(function (x) { return x[1]; }).map(function (x) { return { k: x[0], v: x[1] }; });
      R.table([{ key: 'k', label: 'Item', w: 1.6 }, { key: 'v', label: 'Details', w: 5 }], rows);
      ordered(sid, P, st, true).forEach(function (q) { R.newPage(false); pdfSection(R, q.k, sid, P, st); });
      await L.saveBlob(L.safeName('Portfolio ' + st.name + ' ' + todayISO()) + '.pdf', R.finish().blob()); toast('Portfolio PDF ready');
    } catch (x) { toast(x.message || String(x), true); }
  };
})();
