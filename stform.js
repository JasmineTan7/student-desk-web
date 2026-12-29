/* Student page form (Version 183; the Version 182 drawer form became the student page's Details and Classes & Billing tabs).
   The page shell (layer, tabs, Back, Portfolio tab, menu) is sp.js; this file builds the fields and saves them.

   Connectors are NOT replaced. The page keeps the ids the existing saveStudent() reads (sName, sBill, sPhone, sHrs, sAct, sPay, sLast,
   sFrom, sCom, sLoc, sAddr, sGrp + .grpi, sSyl, sSit, sYr, sSit2, sYr2, sBoard, sSub, #sSubCols .sbB, sLevel, sNotes, sRate, sEff,
   .dayc/.dayt/.dayf/.spl, sAlBox, sTrial), so saving still goes through saveStudent (index.html) wrapped by invoice.js (trial date),
   with the same checks and messages, the same op('saveStudent') payload and the same alarmDefaults keys. The weekly slots and the
   subject rows the old save reads are kept in a hidden copy (#spShadow) drawn from the page's own lists (F.slots, the Subjects sheet).
   This file only adds:
     - per-slot duration      alarmDefaults._dh {studentId: {Mon: 2}}  (days that differ from Default hours; read by schedAt)
     - location type          alarmDefaults._lt {studentId: 'online'|'home'|'centre'|'other'} (only when it differs from the guess from the location name)
     - commute / class-end alarm switches   alarmCfg.c.on / alarmCfg.e.on = false (only when switched off; read by alarmPlans)
     - a rate change on Save (same Rates rows as "Apply new rate": op('addRate'), never a delete)
     - class type 1-to-1 / Group / Both (worked out from the data, applied on Save: nothing is dropped before Save, and Save asks first)
     - status Paused = archived with a resume date (_st); school and tier go to the portfolio row, as the portfolio's own form does
   Existing students are read with stV2() (no data is rewritten): sdMigrationCheck() lists every student and anything that could not be read. */
(function () {
  'use strict';
  var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var BOARDS = ['CIE', 'Edexcel', 'AQA', 'OCR', 'Oxford AQA', 'IB', 'School'];
  var LT = [['online', 'Online'], ['home', 'Student\u2019s Home'], ['centre', 'Tutor\u2019s Center'], ['other', 'Other']];
  var F = null;   // the form being edited: {id, slots:[{day,start,dur,f,segs}], groups:[], ...}

  function ad() { try { return JSON.parse((S.settings || {}).alarmDefaults || '{}') || {}; } catch (e) { return {}; } }
  function adSet(fn) { var o = ad(); fn(o); var js = JSON.stringify(o); if (js === ((S.settings || {}).alarmDefaults || '')) return; S.settings = S.settings || {}; S.settings.alarmDefaults = js; op('saveSettings', { alarmDefaults: js }); }
  function keyMap(k, id, v) { adSet(function (o) { o[k] = o[k] || {}; if (v === '' || v == null || (typeof v === 'object' && !Object.keys(v).length)) delete o[k][id]; else o[k][id] = v; if (!Object.keys(o[k]).length) delete o[k]; }); }
  window.dhMap = function () { return ad()._dh || {}; };   // per-day class hours
  function isTime(t) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t || '')); }
  function mins(t) { return +t.slice(0, 2) * 60 + +t.slice(3, 5); }
  function clock(m) { m = ((m % 1440) + 1440) % 1440; return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
  function q(s) { return esc(s).replace(/'/g, '&#39;'); }
  function guessLt(name) { var t = String(name || '').toLowerCase(); if (/online|zoom|google meet|teams/.test(t)) return 'online'; if (/\bhome\b|\bhouse\b/.test(t)) return 'home'; if (/cent(re|er)|tuition|tutor/.test(t)) return 'centre'; return 'other'; }
  function hrsTxt(h) { return String(Math.round(h * 100) / 100); }
  function step(v, n) { return Math.min(12, Math.max(0.25, Math.round((v + n) * 4) / 4)); }
  function natPhone(v) { var raw = String(v || '').trim(), d = raw.replace(/\D/g, ''); if (!d) return ''; if (raw.charAt(0) === '+' && d.indexOf('60') !== 0) return raw; if (d.indexOf('60') === 0 && raw.charAt(0) !== '0') d = d.slice(2); d = d.replace(/^0+/, ''); return d.length < 8 ? d : d.slice(0, 2) + '-' + d.slice(2, d.length - 4) + ' ' + d.slice(-4); }   // 012-345 6789 / +6012… → 12-345 6789
  function fullPhone(nat) { var v = String(nat || '').trim(); if (!v) return ''; if (v.charAt(0) === '+' && v.replace(/\D/g, '').indexOf('60') !== 0) return v; var n = natPhone(v); return n ? '0' + n : ''; }   // stored as 012-345 6789, the format Send bills reads

  /* ---------- existing record → new layout (read only: nothing is written back) ---------- */
  function stV2(st) {
    st = st || {}; var w = [], o = ad(), id = st.id || '', times = {}, sf = {};
    try { times = JSON.parse(st.times || '{}') || {}; } catch (e) { w.push('The class times could not be read (' + String(st.times).slice(0, 40) + ').'); }
    try { sf = JSON.parse(st.slotFor || '{}') || {}; } catch (e) { w.push('The subject of each class day could not be read.'); }
    var dh = (o._dh || {})[id] || {};
    var slots = schedDays(st).map(function (d) {
      var t = String(times[d] || ''), ok = isTime(t) || /^\d:\d\d$/.test(t), s = ok ? ('0' + t).slice(-5) : '';
      if (DAYS.indexOf(d) < 0) w.push('Unknown class day "' + d + '" (kept as it is).');
      if (!s) w.push(d + ': no start time' + (t ? ' (saved as "' + t + '")' : '') + '.');
      return { day: d, start: s || t, dur: +dh[d] > 0 ? +dh[d] : null, f: sf[d] || '' };
    });
    var rs = ratesOf(id), today = todayISO(), ci = -1;
    rs.forEach(function (r, i) { if (r.effectiveFrom <= today) ci = i; });
    if (ci < 0 && rs.length) ci = 0;   // every rate starts later: the first one counts as the current one
    if (id && ci < 0) w.push('No hourly rate on record.');
    var cfg = {}; try { cfg = JSON.parse(st.alarmCfg || '{}') || {}; } catch (e) { w.push('The alarm settings could not be read.'); }
    var cm = +st.commute || 0, lt = (o._lt || {})[id] || guessLt(st.location), s2 = syl2Of(st);
    return {
      id: id, name: st.name || '', status: id && stState(st) === 'archived' ? 'archived' : 'active',   // as the old form chose
      syllabus: st.syllabus || '', board: st.board || '', sitting: st.sitting || '', sitYear: String(st.sitYear || ''), sit2: s2.sitting || '', yr2: String(s2.sitYear || ''),
      level: st.level || '', subjects: subjects(st).map(function (n) { var b = ((o._sb || {})[id] || {})[n.toLowerCase()] || ''; return { name: n, board: b }; }),
      groups: groupsOf(st), trial: id ? (window.trialOf ? trialOf(id) : '') : '', start: id ? (sdMap()[id] || stFrom(st) || '') : '', last: stLast(st),
      hours: +st.defaultHours || 1, slots: slots, locType: lt, locName: st.location || '', address: st.address || '',
      commute: cm, alarms: { commute: !(cfg.c && cfg.c.on === false), start: window.stStartOn ? stStartOn(cfg.s) : !!(cfg.s && cfg.s.on), end: !(cfg.e && cfg.e.on === false) },
      billTo: st.billTo || '', phone: id && window.pf && pf.phoneFor ? pf.phoneFor(id) : '', cycle: id && isWeekly(st) ? 'Weekly' : 'Monthly',
      rate: ci < 0 ? null : +rs[ci].rate, rateFrom: ci < 0 ? '' : rs[ci].effectiveFrom,
      history: ci < 0 ? [] : rs.slice(0, ci).reverse().map(function (r) { return { rate: +r.rate, from: r.effectiveFrom }; }),   // newest first; [] when there is only the current rate
      scheduled: ci < 0 ? [] : rs.slice(ci + 1).map(function (r) { return { rate: +r.rate, from: r.effectiveFrom }; }),
      notes: st.notes || '', warnings: w
    };
  }
  window.sdStudentV2 = function (id) { return stV2((S.students || []).filter(function (x) { return x.id === id; })[0]); };
  /* the migration check: every existing student read into the new layout; nothing is saved */
  window.sdMigrationCheck = function () {
    var out = { total: 0, ok: 0, students: [] };
    (S.students || []).forEach(function (st) { var v = stV2(st); out.total++; if (!v.warnings.length) out.ok++; out.students.push({ id: st.id, name: st.name, slots: v.slots.length, rate: v.rate, history: v.history.length, warnings: v.warnings }); });
    return out;
  };
  /* ---------- subjects (exam board left, subject right) ---------- */
  function subRows(list) {
    var el = $('sSubCols'), def = ($('sBoard').value || '').trim();
    if (!list.length) list = [{ name: '', board: '' }];
    var bs = boardsKnown(list.map(function (x) { return x.board; }));
    el.innerHTML = list.map(function (x) {
      var k = x.name.trim().toLowerCase(), man = !!x.board && x.board.toLowerCase() !== def.toLowerCase();
      return '<div class="sfsub"><select class="sbB" data-k="' + q(k) + '" data-man="' + (man ? 1 : 0) + '" aria-label="Exam board for ' + q(x.name || 'this subject') + '" onchange="sf.sbCh(this)"><option value="">' + esc(rowB(def)) + '</option>' + bs.map(function (b) { return '<option value="' + q(b) + '"' + (man && b.toLowerCase() === x.board.toLowerCase() ? ' selected' : '') + '>' + esc(shortB(b)) + '</option>'; }).join('') + '</select>'
        + '<div class="sfsubn"><input type="color" value="' + (x.name ? subjColor(x.name) : '#0F4C5C') + '" aria-label="Colour for ' + q(x.name || 'this subject') + '" onchange="sf.col(this)"><input class="sbN" list="subList" value="' + q(x.name) + '" placeholder="Subject, e.g. Physics" aria-label="Subject" oninput="sf.subCh(this)"></div>'
        + '<span class="sbtag sub">' + (man ? 'Set by you' : 'Follows default') + '</span><button type="button" class="btn sfsq" onclick="sf.delSub(this)" aria-label="Remove ' + q(x.name || 'subject') + '">\u00d7</button></div>';
    }).join('');
  }
  function subList() { return [].slice.call(document.querySelectorAll('#sSubCols .sfsub')).map(function (r) { var s = r.querySelector('.sbB'); return { name: r.querySelector('.sbN').value.trim(), board: s.dataset.man === '1' ? s.value : '' }; }); }
  function subSync() { var seen = {}, n = subList().map(function (x) { return x.name; }).filter(function (x) { var k = x.toLowerCase(); if (!x || seen[k]) return false; seen[k] = 1; return true; }); $('sSub').value = n.join(', '); }

  /* ---------- group class links ---------- */
  function chips() {
    var el = $('sfChips'); if (!el) return;
    el.innerHTML = F.groups.map(function (g, i) { return '<span class="sfchip"><input type="hidden" class="grpi" value="' + q(g) + '">' + esc(g) + '<button type="button" onclick="sf.gdel(' + i + ')" aria-label="Unlink ' + q(g) + '">\u00d7</button></span>'; }).join('');
    sf.gq();
  }

  /* ---------- weekly slots: one row per class day; the ids the old save reads (.dayc .dayt .dayf .spl) are kept ---------- */
  function slotRead() {
    document.querySelectorAll('#sTimes .sfslot').forEach(function (r) {
      var i = +r.dataset.i, w = F.slots[i]; if (!w) return;
      w.start = r.querySelector('.dayt').value.trim();
      var f = r.querySelector('.dayf'); if (f) w.f = f.value;
      var sp = r.querySelector('.spl'); if (sp) w.segs = [].slice.call(sp.querySelectorAll('.segr')).map(function (x) { return { v: x.querySelector('.segv').value, h: +x.querySelector('.segh').value || 0 }; });
    });
  }
  function slotHtml(w, i, op, def) {
    var opts = op.length > 1, want = w.f, has = want === '__split' || op.some(function (o) { return o.v === want; }), dflt = (op.filter(function (o) { return /^g:/.test(o.v); })[0] || op[0] || {}).v;
    var split = opts && want === '__split', dur = split ? def : (w.dur || def), end = isTime(w.start) ? clock(mins(w.start) + Math.round(dur * 60)) : '';
    var forSel = opts ? '<select class="dayf" data-d="' + w.day + '" onchange="sf.draw()" aria-label="Subject or group for ' + w.day + '">' + op.map(function (o) { return '<option value="' + q(o.v) + '"' + ((has ? o.v === want : o.v === dflt) ? ' selected' : '') + '>' + esc(o.l) + '</option>'; }).join('') + '<option value="__split"' + (split ? ' selected' : '') + '>Split between subjects\u2026</option></select>' : '<div class="sfro">' + esc((op[0] || {}).l || 'Not set') + '</div>';
    var spl = '';
    if (split) { var segs = w.segs && w.segs.length > 1 ? w.segs : [{ v: op[0].v, h: Math.round(def / 2 * 100) / 100 }, { v: op[1].v, h: Math.round(def / 2 * 100) / 100 }];
      spl = '<div class="spl sffull" data-d="' + w.day + '"><div class="sub">Parts of the ' + w.day + ' class, in order from the start time</div>' + segs.map(function (x) { return segRow(op, x.v, x.h); }).join('') + '<div style="margin-top:6px;display:flex;gap:10px;align-items:center" class="segadd"><button type="button" class="btn sm" onclick="segAdd(\'' + w.day + '\')">+ Part</button><span class="sub segt"></span></div></div>'; }
    return '<div class="sfslot" data-i="' + i + '"><input type="checkbox" class="dayc" value="' + w.day + '" checked hidden>'
      + '<div><label>Day</label><select class="sfday" onchange="sf.day(' + i + ',this.value)" aria-label="Day">' + DAYS.concat(DAYS.indexOf(w.day) < 0 ? [w.day] : []).map(function (d) { return '<option' + (d === w.day ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('') + '</select></div>'
      + '<div class="sffor"><label>For</label>' + forSel + '</div>'
      + '<div class="sfo3"><label>Start</label><input type="time" class="dayt" data-d="' + w.day + '" value="' + q(w.start) + '" onchange="sf.st(' + i + ')" aria-label="Start time, ' + w.day + '"></div>'
      + '<div class="sfo5"><label>' + (split ? 'Duration (class hours)' : w.dur ? 'Duration' : 'Duration (default)') + '</label><div class="sfstep"><button type="button" class="btn sfsq" onclick="sf.dur(' + i + ',-0.25)" aria-label="Shorter"' + (split ? ' disabled' : '') + '>\u2212</button><span class="sfdur">' + hrsTxt(dur) + ' h</span><button type="button" class="btn sfsq" onclick="sf.dur(' + i + ',0.25)" aria-label="Longer"' + (split ? ' disabled' : '') + '>+</button></div></div>'
      + '<div class="sfo4"><label>End</label><input type="time" class="sfend" value="' + end + '" onchange="sf.end(' + i + ',this.value)" aria-label="End time, ' + w.day + '"' + (split ? ' disabled' : '') + '></div>'
      + '<button type="button" class="btn sfsq sfx" onclick="sf.delSlot(' + i + ')" aria-label="Remove the ' + w.day + ' slot">\u00d7</button>' + spl + '</div>';
  }
  function alarmPreview() {
    var D = window.alarmDefs ? alarmDefs() : {}, def = +($('sHrs') || {}).value || 1, cm = +$('sCom').value || 0;
    var at = function (off) { var o = F.slots.filter(function (w) { return isTime(w.start); }).map(function (w) { var dur = w.f === '__split' ? def : (w.dur || def), m = mins(w.start) + off(Math.round(dur * 60)), d = DAYS[(DAYS.indexOf(w.day) + Math.floor(m / 1440) + 7) % 7] || w.day; return d + ' ' + clock(m); }); return o.length ? 'Rings ' + o.join(' \u00b7 ') : 'Add a slot with a start time'; };
    var set = function (id, txt) { var b = $(id), on = b.getAttribute('aria-checked') === 'true'; $(id + 'P').textContent = on ? txt : 'Off'; };
    var ac = $('sfAc'); ac.disabled = !cm; if (!cm) { $('sfAcP').textContent = 'Choose a commute time first'; } else set('sfAc', at(function () { return -cm; }));
    set('sfAs', at(function () { return 0; })); set('sfAe', at(function (d) { return d; }));
    var n = []; if (D.commute && !D.commute.on) n.push('Commute alarms are off for everyone in Settings.'); if (D.end && !D.end.on) n.push('Class-end alarms are off for everyone in Settings.');
    if (D.start && D.start.on) n.push('Class start alarms are on for every class in Settings, so this student\u2019s classes ring either way.'); else n.push('A class with a commute before it always rings at the start.');
    $('sfAlH').textContent = n.join(' ');
  }

  /* ---------- page ---------- */
  function fld(lab, html, cls, forId) { return '<div class="' + (cls || 'f') + '">' + (lab ? '<label' + (forId ? ' for="' + forId + '"' : '') + '>' + lab + '</label>' : '') + html + '</div>'; }
  function segBtns(name, list, cur, fn) { return '<div class="sfseg" role="group" aria-label="' + esc(name) + '">' + list.map(function (x) { return '<button type="button" class="' + (x[0] === cur ? 'on' : '') + '" aria-pressed="' + (x[0] === cur) + '" onclick="' + fn + '(\'' + x[0] + '\',this)">' + esc(x[1]) + '</button>'; }).join('') + '</div>'; }
  function sw(id, on, label, prev, fn) { return '<button type="button" class="sfsw" id="' + id + '" role="switch" aria-checked="' + !!on + '" onclick="' + fn + '"><span class="sfswt"><b>' + label + '</b>' + (prev != null ? '<span class="sub" id="' + id + 'P">' + esc(prev) + '</span>' : '') + '</span><span class="sftr' + (on ? ' on' : '') + '"><i></i></span></button>'; }
  function acc(k, title, body, open) { return '<details class="sp-acc" data-acc="' + k + '"' + (open ? ' open' : '') + '><summary><span class="t">' + title + '</span><span class="s" id="spS-' + k + '"></span><span class="chev" aria-hidden="true"></span></summary><div class="sp-accb">' + body + '</div></details>'; }
  function yrOpts(cur, first) {
    var y = +todayISO().slice(2, 4), ys = []; for (var i = y - 1; i <= y + 5; i++) ys.push(('0' + i).slice(-2));
    if (cur && ys.indexOf(cur) < 0) ys.unshift(cur);
    return '<option value="">' + first + '</option>' + ys.map(function (v) { return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + (/^\d\d$/.test(v) ? '20' + v : esc(v)) + '</option>'; }).join('');
  }
  function boardsKnown(extra) {
    var o = {}; BOARDS.concat(extra || []).forEach(function (b) { if (b) o[b.toLowerCase()] = b; });
    (S.students || []).forEach(function (x) { if (x.board) o[String(x.board).toLowerCase()] = x.board; });
    var sb = ad()._sb || {}; Object.keys(sb).forEach(function (k) { Object.keys(sb[k]).forEach(function (n) { o[String(sb[k][n]).toLowerCase()] = sb[k][n]; }); });
    return Object.keys(o).map(function (k) { return o[k]; });
  }
  function shortB(b) { return b === 'CIE' ? 'CIE (Cambridge)' : b; }
  function rowB(def) { return def ? 'Default (' + (def === 'CIE' ? 'Cambridge' : def) + ')' : 'Default board'; }
  /* class type from the data: no groups = 1-to-1; groups and every part for a group (or one group and nothing tagged) = Group; otherwise Both */
  function modeOf(st, slots, groups) {
    if (!groups.length) return 'one';
    var parts = []; slots.forEach(function (w) { if (w.f === '__split') (w.segs || []).forEach(function (x) { parts.push(x.v); }); else if (w.f) parts.push(w.f); });
    if (parts.every(function (v) { return /^g:/.test(v); })) return 'group';
    if (groups.length === 1 && !parts.length) return 'group';
    return 'both';
  }
  function tagOf(w) { if (w.f === '__split') { var t = (w.segs || []).map(function (x) { return /^g:/.test(x.v) ? 'g' : 's'; }); return t.every(function (x) { return x === 'g'; }) ? 'g' : t.every(function (x) { return x === 's'; }) ? 's' : 'x'; } return /^g:/.test(w.f) ? 'g' : /^s:/.test(w.f) ? 's' : 'u'; }
  function keeps(mode, w) { var t = tagOf(w); return mode === 'both' || (mode === 'one' ? (t === 's' || t === 'u') : (t === 'g' || t === 'u')); }
  function optsFor(mode) {
    var o = []; if (mode !== 'group') subList().map(function (x) { return x.name; }).filter(Boolean).forEach(function (x) { o.push({ v: 's:' + x, l: x }); });
    if (mode !== 'one') F.groups.forEach(function (g) { o.push({ v: 'g:' + g, l: 'Group: ' + g }); });
    return o;
  }
  function labelOf(v) { return /^g:/.test(v) ? 'Group: ' + v.slice(2) : String(v || '').replace(/^s:/, ''); }
  function statusOf(st) { if (!st || !st.id) return 'active'; var k = stState(st); if (k === 'active' || k === 'upcoming') return 'active'; return stFrom(st) > todayISO() ? 'paused' : 'archived'; }
  function tierShown() { var b = ($('sBoard').value || '').toLowerCase(); return $('sSyl').value === 'IGCSE' && !/edexcel|pearson/.test(b); }

  window.studentForm = function (id, tab) {
    var st = id ? S.students.filter(function (x) { return x.id === id; })[0] : null;
    if (id && !st) return;
    if (!window.SP) return;
    var open = function () { build(id, st, tab); };
    if (SP.cur) { SP.replace(open); return; }   // another student page is open: it closes first (asks if it has unsaved edits)
    open();
  };
  function build(id, st, tab) {
    var v = stV2(st || { defaultHours: 1, active: true }), isNew = !id, cp = v.syllabus === 'Checkpoint';
    var sm = st && st.id ? slotMap(st) : {};   // the same repair the rest of the app reads (old untagged group days)
    var slots = v.slots.map(function (x) { var f = sm[x.day] != null ? sm[x.day] : x.f, sp = String(f).indexOf('split:') === 0; return Object.assign({}, x, { segs: sp ? segsOf(f) : null, f: sp ? '__split' : f }); });
    F = { id: id || '', v: v, slots: slots, groups: v.groups.slice(), phone0: v.phone, phoneDirty: false, status: statusOf(st), from0: '', tier: id && window.pf && pf.tierOf ? pf.tierOf(id) : '', school: id && window.pf && pf.schoolOf ? pf.schoolOf(id) : '' };
    F.tier0 = F.tier; F.school0 = F.school; F.mode = modeOf(st, slots, F.groups);
    if (isNew && !v.sitting) v.sitting = 'MJ';   // the old form's first choice
    var big = window.innerWidth >= 768, phone = natPhone(v.phone);
    var fromV = st && st.id && stFlag(st) && (sdMap()[st.id] || stFrom(st)) ? dmy(sdMap()[st.id] || stFrom(st)) : (st && stFrom(st) > todayISO() ? dmy(stFrom(st)) : '');
    var warn = v.warnings.length ? '<div class="sfwarn" role="note"><b>Check before saving:</b> ' + v.warnings.map(esc).join(' ') + '</div>' : '';

    /* ---- Details ---- */
    var d1 = '<div class="sp-card" style="order:1">' + fld('Name', '<input id="sName" value="' + q(v.name) + '" autocomplete="off" oninput="sf.title()">', 'f', 'sName')
      + fld('Class type', segBtns('Class type', [['one', '1-to-1'], ['group', 'Group'], ['both', 'Both']], F.mode, 'sf.mode') + '<input type="checkbox" id="sGrp" hidden' + (F.mode !== 'one' ? ' checked' : '') + '>')
      + '<div id="spResume" hidden></div></div>';
    var d2 = '<div class="sp-card" style="order:2"><div class="sp-grid">'
      + fld('Default exam board', '<input id="sBoard" list="boardList" value="' + q(v.board) + '" placeholder="e.g. CIE, Edexcel" oninput="sf.board()"><datalist id="boardList">' + boardsKnown().map(function (b) { return '<option value="' + q(b) + '">'; }).join('') + '</datalist>', 'f', 'sBoard')
      + fld('Syllabus', '<select id="sSyl" onchange="sf.syl()"><option value="">Not set</option>' + SYL.map(function (y) { return '<option value="' + y.k + '"' + (v.syllabus === y.k ? ' selected' : '') + '>' + y.k + '</option>'; }).join('') + '</select>', 'f', 'sSyl')
      + '<div class="f"><label id="spSubL">Subjects</label><button type="button" class="sp-pick" id="spSubBtn" aria-labelledby="spSubL spSubBtn" onclick="sf.subjects()"></button></div>'
      + fld('Location type', '<select id="sLocT" onchange="sf.loc()">' + LT.map(function (x) { return '<option value="' + x[0] + '"' + (v.locType === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>', 'f', 'sLocT')
      + '</div>'
      + '<div id="sSitBox" class="f' + (cp ? ' sfcp' : '') + '"><label id="sfSitL">' + (cp ? 'Year' : 'Exam sitting') + '</label><div class="sfrow2">' + segBtns('Exam sitting', [['FM', 'FM'], ['MJ', 'MJ'], ['ON', 'ON']], v.sitting, 'sf.sit') + '<input type="hidden" id="sSit" value="' + q(v.sitting) + '"><select id="sYr" aria-label="Exam year">' + yrOpts(v.sitYear, 'Year not set') + '</select></div></div>'
      + '<div id="sSyl2Box" class="f"' + (v.syllabus === 'AS' ? '' : ' hidden') + '><label>A2 sitting (added with AS)</label><div class="sfrow2"><select id="sSit2" aria-label="A2 sitting"><option value="">Sitting</option>' + ['FM', 'MJ', 'ON'].map(function (x) { return '<option' + (v.sit2 === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select><select id="sYr2" aria-label="A2 year">' + yrOpts(v.yr2, 'Year') + '</select></div></div>'
      + '<div id="spTierBox" class="f"><label>Tier</label>' + segBtns('Tier', [['C', 'Core'], ['E', 'Extended']], F.tier, 'sf.tier') + '</div>'
      + '</div>';
    var d3 = '<div class="sp-card sp-links-card" id="spGlinks" style="order:3"></div>';
    var d4 = '<div class="sp-card sp-accs" style="order:4">'
      + acc('guard', 'Guardian & contact', fld('Bill to (parent, guardian or payer)', '<input id="sBill" value="' + q(v.billTo) + '" placeholder="e.g. Mrs Tan"><div class="hint">Students with the same Bill to are combined into one message.</div>', 'f', 'sBill')
        + '<div class="f"><label for="sfPh">Phone (Bill to)</label><div class="sfph"><span aria-hidden="true">+60</span><input id="sfPh" type="tel" inputmode="tel" value="' + q(phone) + '" placeholder="12-345 6789" oninput="sf.ph()" onchange="sf.phFix()"></div><input type="hidden" id="sPhone" value="' + q(v.phone) + '"><div class="hint" id="sfPhH"></div></div>'
        + fld('School (optional)', '<input id="spSchool" value="' + q(F.school) + '" placeholder="e.g. SMK Contoh">', 'f', 'spSchool'), big)
      + acc('study', 'Study details', fld('Level or form (optional)', '<input id="sLevel" value="' + q(v.level) + '" placeholder="e.g. Form 2, Y6">', 'f', 'sLevel')
        + fld('Location name (required)', '<input id="sLoc" value="' + q(v.locName) + '" placeholder="e.g. Student home, Bangsar">', 'f', 'sLoc')
        + '<div class="f" id="sfAddrBox"' + (v.locType === 'online' ? ' hidden' : '') + '><label for="sAddr">Address (optional)</label><textarea id="sAddr" rows="2" placeholder="Street, area, postcode" oninput="sf.grow(this)">' + esc(v.address) + '</textarea></div>', big)
      + acc('notes', 'Notes', fld('Learning needs, parent preferences, special instructions', '<textarea id="sNotes" rows="3" oninput="sf.grow(this)">' + esc(v.notes) + '</textarea>', 'f', 'sNotes'), big)
      + '</div>';
    var details = warn + '<div class="cols"><div class="col">' + d1 + d4 + '</div><div class="col">' + d2 + d3 + '</div></div>';

    /* ---- Classes & Billing ---- */
    var b1 = '<div class="sp-card" id="spGrpCard" style="order:1"><div class="sp-head"><h3>Group classes</h3></div>'
      + '<label for="sfGq" class="sr-only">Link to a group class</label><input id="sfGq" autocomplete="off" placeholder="Search or type a new group name" oninput="sf.gq()" onkeydown="if(event.key===\'Enter\'){event.preventDefault();sf.gpick()}"><div id="sfGm" class="sfgm"></div><div id="sfChips" class="sfchips"></div>'
      + '<div class="hint">A student can be in several group classes; choose the class for each weekly slot.</div></div>';
    var b2 = '<div class="sp-card" style="order:2"><div class="sp-head"><h3 id="spSlotT">Weekly classes</h3><button type="button" class="sp-add" onclick="sf.slotOpen(-1)">+ Add</button></div><div id="spSlots" class="sp-list" tabindex="-1"></div><div class="hint">One class per day, 24-hour time.' + (isNew ? '' : ' Edits here apply from today.') + '</div>'
      + (isNew ? '' : '<div id="spTf"></div><button type="button" class="sp-row sp-go" onclick="tchg.open(\'' + q(id) + '\')"><span class="t">Change timing from a date</span><span class="chev" aria-hidden="true"></span></button>') + '</div>';
    var b3 = '<div class="sp-card" id="spGbCard" style="order:3"><div class="sp-head"><h3>Group billing</h3></div><div id="spGb"></div><div class="hint">Edit saves at once, for every student in that class.</div></div>';
    var b4 = '<div class="sp-card" style="order:4"><div class="sp-head"><h3>Billing</h3></div><div class="sp-grid">'
      + '<div class="f"><label>Payment cycle</label><div id="spCycSeg">' + segBtns('Payment cycle', [['Weekly', 'Weekly'], ['Monthly', 'Monthly']], v.cycle, 'sf.cyc') + '</div><div id="spCycRo" class="sfro" hidden>Monthly (group class)</div><input type="hidden" id="sPay" value="' + (v.cycle === 'Weekly' ? 'w' : 'm') + '"></div>'
      + (isNew
        ? fld('<span class="spRateL">Rate (RM / hour)</span>, required', '<div class="sfrm"><span aria-hidden="true">RM</span><input id="sRate" type="number" step="0.01" min="0" inputmode="decimal" placeholder="0.00" onchange="sf.rmFix(this)"></div>', 'f', 'sRate')
          + fld('Effective from (DD/MM/YY), required', '<input id="sEff" placeholder="DD/MM/YY" value="' + dmy(todayISO()) + '" inputmode="numeric" maxlength="8">', 'f', 'sEff')
        : fld('<span class="spRateL">Rate (RM / hour)</span>', '<div class="sfrm"><span aria-hidden="true">RM</span><input id="sCurRate" type="number" step="0.01" min="0" inputmode="decimal" value="' + (v.rate == null ? '' : v.rate.toFixed(2)) + '" placeholder="0.00" onchange="sf.rmFix(this)"></div>', 'f', 'sCurRate')
          + fld('Effective from (DD/MM/YY)', '<input id="sCurEff" placeholder="DD/MM/YY" inputmode="numeric" maxlength="8" value="' + (v.rateFrom ? dmy(v.rateFrom) : '') + '">', 'f', 'sCurEff'))
      + '<div class="f sp-flink"><button type="button" class="sp-link" id="spRhBtn" onclick="sf.rates()"></button></div>'
      + '</div><div class="hint" id="spEst"></div>'
      + (isNew ? '' : '<div class="sp-row"><span class="t" id="spOweL">Outstanding</span><b id="spOwe" class="mono"></b></div><button type="button" class="sp-row sp-go" onclick="SP.away(\'billing\')"><span class="t">Monthly bills and invoices</span><span class="chev" aria-hidden="true"></span></button>')
      + '</div>';
    var b5 = '<div class="sp-card sp-accs" style="order:5">' + acc('sched', 'Schedule options',
      fld('Default hours per lesson', '<div class="sfstep"><button type="button" class="btn sfsq" onclick="sf.hrs(-0.25)" aria-label="Less">\u2212</button><input id="sHrs" type="number" step="0.25" min="0.25" inputmode="decimal" value="' + esc(String(st ? st.defaultHours : 1)) + '" onchange="sf.draw()"><button type="button" class="btn sfsq" onclick="sf.hrs(0.25)" aria-label="More">+</button></div>', 'f', 'sHrs')
      + '<div class="f" id="spFromBox"><label id="sFromLb" for="sFrom">Starts on (DD/MM/YY, optional)</label><input id="sFrom" placeholder="DD/MM/YY" inputmode="numeric" maxlength="8" value="' + fromV + '"><div class="hint" id="sFromHint"></div></div>'
      + '<div class="f" id="sLastBox"><label for="sLast">Last class date (DD/MM/YY, optional)</label><input id="sLast" placeholder="DD/MM/YY" inputmode="numeric" maxlength="8" value="' + (v.last ? dmy(v.last) : '') + '"><div class="hint">For short-term students. After this day the student is archived by itself, and 6 months later removed from the lists (past lessons and bills are kept).</div></div>'
      + '<div class="f"><button type="button" class="sfsw" id="sfTr" role="switch" aria-checked="' + !!v.trial + '" onclick="sf.trial()"><span class="sfswt"><b>Trial class</b><span class="sub">The class on this day shows as the trial class on invoices.</span></span><span class="sftr' + (v.trial ? ' on' : '') + '"><i></i></span></button>'
      + '<div id="sfTrBox"' + (v.trial ? '' : ' hidden') + '><label for="sTrial">Trial date (DD/MM/YY, optional)</label><input id="sTrial" placeholder="DD/MM/YY" inputmode="numeric" maxlength="8" value="' + (v.trial ? dmy(v.trial) : '') + '"><div class="hint">Leave empty if the trial is the first class (the starting date).</div></div></div>', big) + '</div>';
    var cmSel = [0, 30, 60].indexOf(v.commute) >= 0 ? String(v.commute) : 'other';
    var b6 = '<div class="sp-card sp-accs" style="order:6">' + acc('com', 'Commute & alarms',
      fld('Commute before class', '<select id="sComSel" onchange="sf.com()"><option value="0"' + (cmSel === '0' ? ' selected' : '') + '>None</option><option value="30"' + (cmSel === '30' ? ' selected' : '') + '>30 minutes</option><option value="60"' + (cmSel === '60' ? ' selected' : '') + '>1 hour</option><option value="other"' + (cmSel === 'other' ? ' selected' : '') + '>Others</option></select><input type="hidden" id="sCom" value="' + v.commute + '"><div class="hint">Shown on the Planner in a paler Work colour before the class.</div>', 'f', 'sComSel')
      + '<div class="f" id="sfComBox"' + (cmSel === 'other' ? '' : ' hidden') + '><label for="sfComMin">Custom commute (minutes)</label><input id="sfComMin" inputmode="numeric" maxlength="3" value="' + (cmSel === 'other' ? v.commute : '') + '" oninput="sf.com()"></div>'
      + '<div class="sfal">' + sw('sfAc', v.alarms.commute, 'Commute alarm', '', 'sf.al(this)') + sw('sfAs', v.alarms.start, 'Class start alarm', '', 'sf.al(this)') + sw('sfAe', v.alarms.end, 'Class end alarm', '', 'sf.al(this)') + '<div class="hint" id="sfAlH"></div></div>'
      + '<details class="sfmore"><summary>Titles, scenes and songs</summary><div id="sAlBox"></div></details>', big) + '</div>';
    var billing = '<div class="cols"><div class="col">' + b1 + b2 + b6 + '</div><div class="col">' + b3 + b4 + b5 + '</div></div>';

    var shadow = '<div id="sTimes"></div><div id="sSubCols"></div><input type="hidden" id="sSub" value="' + q(v.subjects.map(function (x) { return x.name; }).join(', ')) + '"><datalist id="subList">' + allSubjects().map(function (n) { return '<option value="' + q(n) + '">'; }).join('') + '</datalist>'
      + '<select id="sAct"><option value="1"' + (F.status === 'active' ? ' selected' : '') + '>Active</option><option value="0"' + (F.status !== 'active' ? ' selected' : '') + '>Archived</option></select>';

    SP.open({ id: id || '', name: v.name, status: F.status, details: details, billing: billing, shadow: shadow, tab: tab,
      state: function () { return JSON.stringify([F.slots, F.groups, F.mode, F.status, F.tier, subList()]); } });
    if (window.stAlDraw) stAlDraw(st || {}, id);   // titles, scenes, songs; also sets window._stId for a new student
    var ons = $('stOns'); if (ons) { var l = ons.closest('label'); if (l) { l.hidden = true; if (l.nextElementSibling && l.nextElementSibling.classList.contains('hint')) l.nextElementSibling.hidden = true; } ons.checked = v.alarms.start; }   // the class start switch above drives it
    subRows(v.subjects); chips(); F.drawn = false; sf.draw(); stDateHint(); sylUi(); sf.ph(); sf.grow($('sNotes')); sf.grow($('sAddr'));
    placeFrom(); modeUi(); paint();
    SP.ready();
  }

  /* ---------- what the page shows (redrawn after each change) ---------- */
  function sylUi() {
    var y = $('sSyl').value, cp = y === 'Checkpoint', box = $('sSitBox');
    box.querySelector('.sfseg').hidden = cp; $('sfSitL').textContent = cp ? 'Year' : 'Exam sitting'; $('sSyl2Box').hidden = y !== 'AS';
    $('spTierBox').hidden = !tierShown();
  }
  function modeUi() {
    var m = F.mode, g = m !== 'one';
    $('sGrp').checked = g; $('spGrpCard').hidden = !g; $('spGbCard').hidden = !g || !F.groups.length;
    $('spSlotT').textContent = m === 'group' ? 'Class times' : 'Weekly classes';
    $('spCycSeg').hidden = m === 'group'; $('spCycRo').hidden = m !== 'group';
    [].forEach.call(document.querySelectorAll('#sp .spRateL'), function (e) { e.textContent = m === 'group' ? 'Extra 1-to-1 rate (RM / hour)' : m === 'both' ? '1-to-1 rate (RM / hour)' : 'Rate (RM / hour)'; });
    SP.badge(m === 'one' ? '1-to-1' : m === 'group' ? 'Group' : 'Hybrid');
  }
  function placeFrom() {   // a paused student's resume date sits under the status (Details); otherwise it is the start date in Schedule options
    var box = $('spFromBox'), res = $('spResume'), p = F.status === 'paused';
    if (p && box.parentNode !== res) res.appendChild(box); else if (!p && box.parentNode === res) { var lb = $('sLastBox'); lb.parentNode.insertBefore(box, lb); }
    res.hidden = !p; fromLabel();
  }
  function fromLabel() {   // Paused needs the day the student comes back (stDateHint words it for Archived, where it is optional)
    if (!F || F.status !== 'paused' || !$('sFromLb')) return;
    $('sFromLb').textContent = 'Resumes on (DD/MM/YY), required';
    $('sFromHint').textContent = 'The student becomes Active again on this day by itself. Past lessons and bills are kept.';
  }
  function hrsOfSlot(w, def) { return w.f === '__split' ? def : (w.dur || def); }
  function slotRows() {
    var def = +$('sHrs').value || 1, shown = F.slots.map(function (w, i) { return { w: w, i: i }; }).filter(function (x) { return keeps(F.mode, x.w); });
    shown.sort(function (a, b) { return DAYS.indexOf(a.w.day) - DAYS.indexOf(b.w.day); });
    var op = optsFor(F.mode), dflt = (op.filter(function (o) { return /^g:/.test(o.v); })[0] || op[0] || {}).v || '';
    $('spSlots').innerHTML = shown.length ? shown.map(function (x) {
      var w = x.w, h = hrsOfSlot(w, def), end = isTime(w.start) ? clock(mins(w.start) + Math.round(h * 60)) : '';
      var what = w.f === '__split' ? (w.segs || []).map(function (s) { return labelOf(s.v) + ' ' + hrsTxt(s.h) + 'h'; }).join(' + ') : labelOf(w.f || dflt) || 'Not set';
      var dot = w.f && /^s:/.test(w.f) ? '<span class="dot" style="background:' + subjColor(w.f.slice(2)) + '"></span>' : '';
      return '<div class="sp-row" role="button" tabindex="0" data-slotday="' + q(w.day) + '" onclick="sf.slotOpen(' + x.i + ')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();sf.slotOpen(' + x.i + ')}" aria-label="' + q(w.day + ' ' + (w.start || 'no time') + ', ' + hrsTxt(h) + ' hours, ' + what) + '"><b class="mono">' + esc(w.day) + '</b><span class="mono">' + (w.start ? esc(w.start) + (end ? '\u2013' + end : '') : '--:--') + '</span><span class="m">' + hrsTxt(h) + ' h</span><span class="t">' + dot + esc(what) + '</span><span class="chev" aria-hidden="true"></span></div>';
    }).join('') : '<div class="sp-empty">No weekly class yet.</div>';
    var hid = F.slots.length - shown.length;
    if (hid) $('spSlots').insertAdjacentHTML('beforeend', '<div class="hint">' + hid + ' slot' + (hid === 1 ? '' : 's') + ' for ' + (F.mode === 'one' ? 'a group class' : 'a subject') + ' kept while you choose; Save asks before removing ' + (hid === 1 ? 'it' : 'them') + '.</div>');
  }
  function subBtn() {
    var l = subList().filter(function (x) { return x.name; }), b = $('spSubBtn');
    b.innerHTML = l.length ? l.slice(0, 3).map(function (x) { return '<span class="dot" style="background:' + subjColor(x.name) + '"></span>'; }).join('') + '<span class="t">' + esc(l[0].name) + (l.length > 1 ? ' +' + (l.length - 1) : '') + '</span>' : '<span class="t ph">Add subjects</span>';
  }
  function gbHtml() {
    var t = todayISO();
    return F.groups.map(function (g) {
      var k = g.toLowerCase(), c = gbAll()[k] || {}, r = gbRate(k, t), n = S.students.filter(function (x) { return gKeysOf(x).indexOf(k) >= 0; }).length;
      return '<div class="sp-gb"><div class="sp-head"><b>' + esc(g) + '</b><span class="sub">' + (n ? 'shared by ' + n : 'new class') + '</span><button type="button" class="sp-add" onclick="gbForm(\'' + q(k).replace(/\\/g, '\\\\') + '\')">Edit</button></div>'
        + '<div>' + (r == null ? 'No class rate yet' : rm(r) + ' / hour, charged once a class') + '</div><div class="sub">' + (c.mode === 'split' ? 'Split equally between the students who attend' : 'Billed to ' + esc(gbPayer(k))) + '</div></div>';
    }).join('') || '<div class="sub">Link a group class first.</div>';
  }
  function glinks() {
    var el = $('spGlinks'); el.hidden = !F.groups.length || F.mode === 'one';
    el.innerHTML = F.groups.map(function (g) { var k = g.toLowerCase(), n = S.students.filter(function (x) { return gKeysOf(x).indexOf(k) >= 0; }).length; return '<button type="button" class="sp-row sp-go" onclick="SP.scope(\'grp:' + q(k).replace(/\\/g, '\\\\') + '\')"' + (F.id ? '' : ' disabled') + '><span class="t"><b>' + esc(g) + '</b> <span class="sub">' + (n ? n + ' student' + (n === 1 ? '' : 's') : 'new class') + '</span></span><span class="chev" aria-hidden="true"></span></button>'; }).join('');
  }
  function estimate() {
    var def = +$('sHrs').value || 1, rt = $('sCurRate') || $('sRate'), r = +rt.value || 0, h = 0;
    F.slots.filter(function (w) { return keeps(F.mode, w); }).forEach(function (w) { var t = tagOf(w); if (t === 'g') return; if (w.f === '__split') (w.segs || []).forEach(function (s) { if (!/^g:/.test(s.v)) h += +s.h || 0; }); else h += hrsOfSlot(w, def); });
    if (!h || !r) return '';
    var wk = h * r, weekly = $('sPay').value === 'w';
    return 'Est. ' + hrsTxt(h) + ' h a week \u2248 ' + rm(weekly ? wk : wk * 52 / 12) + (weekly ? ' a week' : ' a month') + (F.mode !== 'one' ? ' (1-to-1 classes only)' : '');
  }
  function nextClass() {
    var t = new Date(), best = null;
    F.slots.filter(function (w) { return keeps(F.mode, w) && isTime(w.start) && DAYS.indexOf(w.day) >= 0; }).forEach(function (w) {
      var dd = (DAYS.indexOf(w.day) - ((t.getDay() + 6) % 7) + 7) % 7, m = dd * 1440 + mins(w.start) - (t.getHours() * 60 + t.getMinutes()); if (m < 0) m += 7 * 1440;
      if (!best || m < best.m) best = { m: m, l: w.day + ' ' + w.start };
    });
    return best ? best.l : '\u2013';
  }
  function paint() {
    if (!F || !$('spSlots')) return;
    subBtn(); slotRows(); glinks(); fromLabel();
    if ($('spTf') && window.tchg) $('spTf').innerHTML = tchg.note(F.id); $('spGb').innerHTML = gbHtml(); modeUi(); sylUi();
    var rt = $('sCurRate') || $('sRate'), n = F.v.history.length + F.v.scheduled.length, owe = F.id && window.pf && pf.owedOf ? pf.owedOf(F.id) : null;
    $('spRhBtn').textContent = F.id ? 'Rate history (' + F.v.history.length + ')' + (F.v.scheduled.length ? ' \u00b7 ' + F.v.scheduled.length + ' upcoming' : '') : '';
    $('spRhBtn').hidden = !F.id; if (!n && F.id) $('spRhBtn').textContent = 'Rate history';
    $('spEst').textContent = estimate();
    if ($('spOwe')) { $('spOwe').textContent = owe == null ? '\u2013' : rm(owe); $('spOweL').textContent = F.groups.length && F.mode !== 'one' ? 'Outstanding, 1-to-1 bills' : 'Outstanding'; }
    var sy = $('sSyl').value, yr = $('sYr').value, cm = +$('sCom').value || 0, on = ['sfAc', 'sfAs', 'sfAe'].filter(function (x) { return $(x).getAttribute('aria-checked') === 'true' && !$(x).disabled; }).length;
    var set = function (k, t) { var e = $('spS-' + k); if (e) e.textContent = t; };
    set('guard', $('sBill').value.trim() || 'Not set'); set('study', $('sLevel').value.trim() || $('sLoc').value.trim() || 'Not set');
    set('notes', $('sNotes').value.trim() ? $('sNotes').value.trim().slice(0, 40) + ($('sNotes').value.trim().length > 40 ? '\u2026' : '') : 'None');
    set('sched', $('sFrom').value.trim() ? (F.status === 'paused' ? 'Paused' : 'From ' + $('sFrom').value.trim()) : hrsTxt(+$('sHrs').value || 1) + ' h lessons');
    set('com', (cm ? cm + ' min' : 'No commute') + ' \u00b7 ' + on + ' on');
    SP.summary([['Next class', nextClass()], ['Rate', +rt.value > 0 ? rm(+rt.value) + ' / h' : '\u2013'], [$('sPay').value === 'w' ? 'Est. a week' : 'Est. a month', (function () { var e = estimate().match(/\u2248 (RM ?[\d,.]+)/); return e ? e[1] : '\u2013'; })()], ['Outstanding', owe == null ? '\u2013' : rm(owe)]]);
    void sy; void yr;
  }
  var sumT = 0; function sumsSoon() { clearTimeout(sumT); sumT = setTimeout(paint, 120); }
  window.sfReset = function () { F = null; };
  window.spPaint = function () { if (F && SP.cur) paint(); };
  window.spRateRemoved = function (id) {   // an upcoming rate was removed in the Rate history sheet: refresh the rates only, keep the edits
    if (!F || F.id !== id || !SP.cur) return false;
    var st = S.students.filter(function (x) { return x.id === id; })[0], v2 = stV2(st), cr = $('sCurRate'), ce = $('sCurEff');
    if (cr && cr.value === (F.v.rate == null ? '' : F.v.rate.toFixed(2)) && ce.value === (F.v.rateFrom ? dmy(F.v.rateFrom) : '')) { cr.value = v2.rate == null ? '' : v2.rate.toFixed(2); ce.value = v2.rateFrom ? dmy(v2.rateFrom) : ''; }
    ['rate', 'rateFrom', 'history', 'scheduled'].forEach(function (k) { F.v[k] = v2[k]; });
    paint(); if ($('spRh')) sf.rates();
    return true;
  };

  /* ---------- sheets (the app's drawer: a bottom sheet on phones, a slide-over from the right on wider screens) ---------- */
  function partRow(op, v, h) { return '<div class="sp-part"><select class="spPv" aria-label="Part">' + op.map(function (o) { return '<option value="' + q(o.v) + '"' + (o.v === v ? ' selected' : '') + '>' + esc(o.l) + '</option>'; }).join('') + '</select><input class="spPh" type="number" step="0.25" min="0.25" inputmode="decimal" value="' + (h || '') + '" aria-label="Hours" oninput="sf.partTot()"><span class="sub">h</span><button type="button" class="btn sfsq" onclick="sf.partDel(this)" aria-label="Remove part">\u00d7</button></div>'; }
  var SL = null;   // the slot being edited in the sheet
  function slotSheet() {
    var w = SL.w, def = +$('sHrs').value || 1, op = optsFor(F.mode), split = SL.f === '__split', h = split ? def : (SL.dur || def);
    var used = F.slots.filter(function (x, i) { return i !== SL.i && keeps(F.mode, x); }).map(function (x) { return x.day; });
    var forSel = op.length ? '<select id="ssF" onchange="sf.slotFor(this.value)">' + op.map(function (o) { return '<option value="' + q(o.v) + '"' + (o.v === SL.f ? ' selected' : '') + '>' + esc(o.l) + '</option>'; }).join('') + (op.length > 1 ? '<option value="__split"' + (split ? ' selected' : '') + '>Split between subjects\u2026</option>' : '') + '</select>' : '<div class="sfro">' + (F.mode === 'one' ? 'Add a subject first' : 'Link a group class first') + '</div>';
    var parts = split ? '<div class="f" id="ssParts"><label>Parts, in order from the start time</label>' + (SL.segs && SL.segs.length > 1 ? SL.segs : [{ v: op[0].v, h: Math.round(def / 2 * 100) / 100 }, { v: op[1].v, h: Math.round(def / 2 * 100) / 100 }]).map(function (x) { return partRow(op, x.v, x.h); }).join('') + '<div class="sp-head"><button type="button" class="sp-add" onclick="sf.partAdd()">+ Part</button><span class="sub" id="ssTot"></span></div></div>' : '';
    var html = '<div id="ssBox"><div class="sp-grid">' + fld('Day', '<select id="ssDay">' + DAYS.concat(DAYS.indexOf(w.day) < 0 && w.day ? [w.day] : []).map(function (d) { return '<option' + (d === SL.day ? ' selected' : '') + (used.indexOf(d) >= 0 ? ' disabled' : '') + '>' + esc(d) + (used.indexOf(d) >= 0 ? ' (has a class)' : '') + '</option>'; }).join('') + '</select>', 'f', 'ssDay')
      + fld('Start (24-hour)', '<input type="time" id="ssSt" value="' + q(SL.start) + '" onchange="sf.slotEnd()">', 'f', 'ssSt') + '</div>'
      + fld(split ? 'Hours (the class hours, for a split class)' : 'Hours' + (SL.dur ? '' : ' (default)'), '<div class="sfstep"><button type="button" class="btn sfsq" onclick="sf.slotH(-0.25)" aria-label="Shorter"' + (split ? ' disabled' : '') + '>\u2212</button><span class="sfdur" id="ssH">' + hrsTxt(h) + ' h</span><button type="button" class="btn sfsq" onclick="sf.slotH(0.25)" aria-label="Longer"' + (split ? ' disabled' : '') + '>+</button><span class="sub" id="ssEnd"></span></div>')
      + fld('Teaches', forSel, 'f', 'ssF') + parts + '</div>';
    openDrawer('Class slot', html, (SL.i >= 0 ? '<button class="btn dng" onclick="sf.slotDel()">Remove</button>' : '') + '<span style="flex:1"></span><button class="btn pri" onclick="sf.slotDone()">Done</button>');
    sf.slotEnd(); sf.partTot();
  }
  function subSheet(list) {
    var def = ($('sBoard').value || '').trim(), bs = boardsKnown(list.map(function (x) { return x.board; }));
    var rows = list.map(function (x) {
      var man = !!x.board && x.board.toLowerCase() !== def.toLowerCase();
      return '<div class="sp-subr"><select class="spSb" aria-label="Exam board for ' + q(x.name || 'this subject') + '"><option value="">' + esc(rowB(def)) + '</option>' + bs.map(function (b) { return '<option value="' + q(b) + '"' + (man && b.toLowerCase() === x.board.toLowerCase() ? ' selected' : '') + '>' + esc(shortB(b)) + '</option>'; }).join('') + '</select>'
        + '<div class="sfsubn"><input type="color" value="' + (x.name ? subjColor(x.name) : '#0F4C5C') + '" aria-label="Colour for ' + q(x.name || 'this subject') + '" onchange="var n=this.parentNode.querySelector(\'.spSn\').value.trim();if(n)setSubjColor(n,this.value)"><input class="spSn" list="subList" value="' + q(x.name) + '" placeholder="Subject, e.g. Physics" aria-label="Subject" oninput="var c=this.parentNode.querySelector(\'input[type=color]\');if(this.value.trim())c.value=subjColor(this.value.trim())"></div>'
        + '<button type="button" class="btn sfsq" onclick="sf.subRowDel(this)" aria-label="Remove ' + q(x.name || 'subject') + '">\u00d7</button></div>';
    }).join('');
    openDrawer('Subjects', '<div id="spSubs"><div class="sp-subh"><span>Exam board</span><span>Subject</span></div>' + rows + '<div class="sp-head"><button type="button" class="sp-add" onclick="sf.subRowAdd()">+ Add subject</button></div><div class="hint">"Default" follows the default exam board, also when you change it later. The colour is the subject\u2019s colour everywhere.</div></div>',
      '<span style="flex:1"></span><button class="btn pri" onclick="sf.subDone()">Done</button>');
  }
  function sheetSubs() { return [].slice.call(document.querySelectorAll('#spSubs .sp-subr')).map(function (r) { return { name: r.querySelector('.spSn').value.trim(), board: r.querySelector('.spSb').value }; }); }

  window.sf = {
    title: function () { SP.title($('sName').value.trim() || 'New student'); },
    segPick: function (b) { [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); },
    status: function (v) {
      var was = F.status; if (v === was) return; F.status = v; $('sAct').value = v === 'active' ? '1' : '0';
      var fr = $('sFrom');
      if (was === 'active') F.from0 = fr.value;   // the start date comes back if Active is chosen again
      if (v === 'active') fr.value = F.from0 || (fr.value && parseDMY(fr.value) > todayISO() ? fr.value : F.from0);
      else if (v === 'archived') fr.value = '';
      else if (!(parseDMY(fr.value) > todayISO())) fr.value = '';
      stDateHint(); placeFrom(); SP.status(v); paint();
      if (v === 'paused') setTimeout(function () { SP.tab('details'); fr.focus(); }, 0);
    },
    mode: function (v, b) { sf.segPick(b); F.mode = v; F.drawn = false; sf.draw(); paint(); },
    sit: function (v, b) { sf.segPick(b); $('sSit').value = v; },
    syl: function () { sylUi(); },
    tier: function (v, b) { var on = F.tier !== v; [].forEach.call(b.parentNode.children, function (x) { var a = on && x === b; x.classList.toggle('on', a); x.setAttribute('aria-pressed', a); }); F.tier = on ? v : ''; },
    board: function () { var d = $('sBoard').value.trim(); document.querySelectorAll('#sSubCols .sbB').forEach(function (s) { s.options[0].textContent = rowB(d); }); sylUi(); },
    subjects: function () { var l = subList(); if (!l.length) l = [{ name: '', board: '' }]; subSheet(l); },
    subRowAdd: function () { var l = sheetSubs(); l.push({ name: '', board: '' }); subSheet(l); var ns = document.querySelectorAll('#spSubs .spSn'); ns[ns.length - 1].focus(); },
    subRowDel: function (b) { var rows = [].slice.call(document.querySelectorAll('#spSubs .sp-subr')), i = rows.indexOf(b.closest('.sp-subr')), l = sheetSubs(); l.splice(i, 1); if (!l.length) l = [{ name: '', board: '' }]; subSheet(l); },
    subDone: function () {
      var seen = {}, l = sheetSubs().filter(function (x) { var k = x.name.toLowerCase(); if (!x.name || seen[k]) return false; seen[k] = 1; return true; });
      slotRead(); subRows(l); subSync(); F.drawn = false; sf.draw(); closeDrawer(); paint();
    },
    gq: function () {
      var el = $('sfGm'); if (!el) return; var qv = $('sfGq').value.trim(), ql = qv.toLowerCase(), have = F.groups.map(function (g) { return g.toLowerCase(); });
      var m = groupNames().filter(function (g) { return have.indexOf(g.toLowerCase()) < 0 && (!ql || g.toLowerCase().indexOf(ql) >= 0); }).slice(0, 8);
      var exists = groupNames().concat(F.groups).some(function (g) { return g.toLowerCase() === ql; });
      el.innerHTML = m.map(function (g) { return '<button type="button" class="btn sm" onclick="sf.gadd(this.dataset.g)" data-g="' + q(g) + '">' + esc(g) + '</button>'; }).join('')
        + (qv && !exists ? '<button type="button" class="btn sm pri" onclick="sf.gadd(this.dataset.g)" data-g="' + q(qv) + '">+ Create new group class \u201c' + esc(qv) + '\u201d</button>' : '')
        + (!m.length && !qv ? '<span class="sub">' + (groupNames().length ? 'Every group class is linked.' : 'No group classes yet. Type a name to create one.') + '</span>' : '');
    },
    gpick: function () { var b = $('sfGm').querySelector('button'); if (b) sf.gadd(b.dataset.g); },
    gadd: function (g) { g = String(g || '').trim().slice(0, 80); if (!g) return; if (F.groups.map(function (x) { return x.toLowerCase(); }).indexOf(g.toLowerCase()) < 0) F.groups.push(g); $('sfGq').value = ''; chips(); F.drawn = false; sf.draw(); paint(); },
    gdel: function (i) { F.groups.splice(i, 1); chips(); F.drawn = false; sf.draw(); paint(); },
    trial: function () { var b = $('sfTr'), on = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', on); b.querySelector('.sftr').classList.toggle('on', on); $('sfTrBox').hidden = !on; },
    hrs: function (n) { var e = $('sHrs'); e.value = step(+e.value || 1, n); sf.draw(); paint(); },
    draw: function () {   // redraws the hidden slot rows the old save reads, from F.slots (values there are read first)
      if (!F || F.busy) return; F.busy = 1;
      try {
        var el = $('sTimes'); if (!el) return;
        if (F.drawn) slotRead();
        var op = optsFor('both'), def = +$('sHrs').value || 1;   // every option, so reading it back never changes a slot hidden by the class type
        el.innerHTML = F.slots.map(function (w, i) { return slotHtml(w, i, op, def); }).join('');
        F.drawn = true; alarmPreview();
      } finally { F.busy = 0; }
      if ($('spSlots')) slotRows();
    },
    slotOpen: function (i) {
      slotRead();
      var w = i >= 0 ? F.slots[i] : null, used = F.slots.filter(function (x) { return keeps(F.mode, x); }).map(function (x) { return x.day; });
      var op = optsFor(F.mode), dflt = (op.filter(function (o) { return /^g:/.test(o.v); })[0] || op[0] || {}).v || '';
      if (!w) w = { day: DAYS.filter(function (x) { return used.indexOf(x) < 0; })[0] || 'Mon', start: '', dur: null, f: dflt, segs: null };
      SL = { i: i, w: w, day: w.day, start: w.start, dur: w.dur, f: w.f === '__split' || op.some(function (o) { return o.v === w.f; }) ? w.f : dflt, segs: w.segs ? w.segs.slice() : null };
      slotSheet();
    },
    slotFor: function (v) { SL.start = $('ssSt').value.trim(); SL.day = $('ssDay').value; SL.segs = $('ssParts') ? readParts() : SL.segs; SL.f = v; slotSheet(); },
    slotH: function (n) { var def = +$('sHrs').value || 1, v = step(SL.dur || def, n); SL.dur = v === def ? null : v; $('ssH').textContent = hrsTxt(v) + ' h'; sf.slotEnd(); },
    slotEnd: function () { var t = $('ssSt') && $('ssSt').value.trim(), def = +$('sHrs').value || 1, h = SL.f === '__split' ? def : (SL.dur || def); if ($('ssEnd')) $('ssEnd').textContent = isTime(t) ? 'Ends ' + clock(mins(t) + Math.round(h * 60)) : ''; },
    partAdd: function () { var op = optsFor(F.mode), box = $('ssParts'), hd = box.querySelector('.sp-head'), t = document.createElement('div'); t.innerHTML = partRow(op, op[0].v, ''); box.insertBefore(t.firstChild, hd); sf.partTot(); },
    partDel: function (b) { if (document.querySelectorAll('#ssParts .sp-part').length <= 2) { toast('A split class needs at least two parts. Choose one subject instead to undo the split.', true); return; } b.closest('.sp-part').remove(); sf.partTot(); },
    partTot: function () { var e = $('ssTot'); if (!e) return; var t = readParts().reduce(function (a, x) { return a + x.h; }, 0), c = +$('sHrs').value || 1; e.textContent = 'Parts add up to ' + hrsTxt(t) + ' h of the ' + hrsTxt(c) + ' h class.'; e.style.color = Math.abs(t - c) < 0.001 ? '' : 'var(--red)'; },
    slotDone: function () {
      var day = $('ssDay').value, t = $('ssSt').value.trim(), f = $('ssF') ? $('ssF').value : '', def = +$('sHrs').value || 1, segs = $('ssParts') ? readParts() : null;
      if (/^\d{3,4}$/.test(t)) t = ('0' + t).slice(-4).replace(/(\d\d)(\d\d)/, '$1:$2');
      var clash = F.slots.some(function (x, i) { return i !== SL.i && keeps(F.mode, x) && x.day === day; });
      var rules = [[$('ssDay'), clash, 'There is already a ' + day + ' class. One class per day: pick another day.'], [$('ssSt'), t && !isTime(t), 'Enter the start time as HH:MM in 24-hour time, for example 16:30.']];
      if (segs) { var tot = segs.reduce(function (a, x) { return a + x.h; }, 0); rules.push([$('ssParts'), Math.abs(tot - def) > 0.001, 'The parts must add up to the class hours (' + hrsTxt(def) + ' h).']); }
      if (!formCheck(rules)) return;
      slotRead();
      var w = { day: day, start: t, dur: f === '__split' ? null : SL.dur, f: f, segs: f === '__split' ? segs : null };
      if (SL.i >= 0) F.slots[SL.i] = w; else F.slots.push(w);
      F.drawn = false; sf.draw(); closeDrawer(); paint();
    },
    slotDel: function () { slotRead(); F.slots.splice(SL.i, 1); F.drawn = false; sf.draw(); closeDrawer(); paint(); },
    rates: function () {
      var v = F.v, rows = '<div class="sp-row"><span class="t"><b>Current</b> <span class="sub">from ' + (v.rateFrom ? dmy(v.rateFrom) : '\u2013') + '</span></span><b class="mono">' + (v.rate == null ? 'No rate' : rm(v.rate)) + '</b></div>';
      var h = '<div id="spRh">' + rows + '<h4>Earlier rates</h4>' + (v.history.length ? v.history.map(function (x) { return '<div class="sp-row"><span class="t mono">from ' + dmy(x.from) + '</span><span class="mono">' + rm(x.rate) + '</span></div>'; }).join('') : '<div class="sfempty">No previous rate history</div>')
        + (v.scheduled.length ? '<h4>Upcoming</h4>' + v.scheduled.map(function (x) { return '<div class="sp-row"><span class="t mono">' + rm(x.rate) + ' from ' + dmy(x.from) + '</span><button type="button" class="btn sm dng" onclick="delRate(\'' + q(F.id) + '\',\'' + x.from + '\')">Remove</button></div>'; }).join('') : '')
        + '<div class="hint">Read only. To change the rate, enter the new rate and its start date on the page, then Save. Lessons always use the rate in force on their date.</div></div>';
      openDrawer('Rate history', h, '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Close</button>');
    },
    loc: function () { var t = $('sLocT').value; $('sfAddrBox').hidden = t === 'online'; if (t === 'online' && !$('sLoc').value.trim()) $('sLoc').value = 'Online'; paint(); },
    com: function () { var s = $('sComSel').value, o = s === 'other'; $('sfComBox').hidden = !o; $('sCom').value = o ? (parseInt($('sfComMin').value, 10) || 0) : +s; if (o && document.activeElement === $('sComSel')) $('sfComMin').focus(); alarmPreview(); },
    al: function (b) { if (b.disabled) return; var on = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', on); b.querySelector('.sftr').classList.toggle('on', on); if (b.id === 'sfAs' && $('stOns')) $('stOns').checked = on; alarmPreview(); },
    ph: function () { var n = natPhone($('sfPh').value), d = n.replace(/\D/g, ''); F.phoneDirty = F.phoneDirty || document.activeElement === $('sfPh'); $('sfPhH').textContent = /^\+/.test(n) ? 'Kept as typed (not a Malaysian number).' : d.length >= 8 ? 'WhatsApp ready: +60' + d : 'Saved as +60 followed by the number.'; },
    phFix: function () { var n = natPhone($('sfPh').value); if (n !== $('sfPh').value) $('sfPh').value = n; F.phoneDirty = true; sf.ph(); },
    cyc: function (v, b) { sf.segPick(b); $('sPay').value = v === 'Weekly' ? 'w' : 'm'; paint(); },
    rmFix: function (i) { var n = +i.value; if (n > 0) i.value = n.toFixed(2); },
    grow: function (t) { if (!t) return; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 320) + 'px'; },
    _soon: sumsSoon
  };
  function readParts() { return [].slice.call(document.querySelectorAll('#ssParts .sp-part')).map(function (r) { return { v: r.querySelector('.spPv').value, h: +r.querySelector('.spPh').value || 0 }; }); }

  /* ---------- the alarm switches go into alarmCfg (commute and class end: off only when switched off) ---------- */
  var ar0 = window.stAlRead;
  window.stAlRead = function () {
    var js = ar0 ? ar0() : '', o = {}; try { o = js ? JSON.parse(js) : {}; } catch (e) { o = {}; }
    if (F && $('sfAc')) {
      [['c', 'sfAc'], ['e', 'sfAe']].forEach(function (x) { var b = $(x[1]); if (!b) return; if (b.getAttribute('aria-checked') === 'true') { if (o[x[0]]) { delete o[x[0]].on; if (!Object.keys(o[x[0]]).length) delete o[x[0]]; } } else { o[x[0]] = Object.assign(o[x[0]] || {}, { on: false }); } });
    }
    return Object.keys(o).length ? JSON.stringify(o) : '';
  };

  /* ---------- Save: page checks, then the existing saveStudent (unchanged rules and connectors), then the new fields ---------- */
  var save0 = window.saveStudent;
  window.saveStudent = function (id) {
    if (!F || !window.SP || !SP.cur || !$('spSlots')) return save0.apply(this, arguments);
    slotRead(); subSync();
    if (F.mode !== 'one' && !F.groups.length && $('sfGq').value.trim()) sf.gadd($('sfGq').value);   // a typed group name counts as creating it
    var def = +$('sHrs').value || 1, seen = {}, rules = [], orig = F.slots.slice(), kept = orig.filter(function (w) { return keeps(F.mode, w); });
    var dropS = orig.filter(function (w) { return kept.indexOf(w) < 0; }), dropG = F.mode === 'one' ? F.groups.slice() : [];
    kept.forEach(function (w) {
      var row = document.querySelector('#spSlots [data-slotday="' + w.day + '"]') || $('spSlots');
      if (seen[w.day]) rules.push([row, true, 'There is already a ' + w.day + ' class. One class per day: change or remove one of them.']); seen[w.day] = 1;
      if (w.start && !isTime(w.start)) rules.push([row, true, 'Enter the ' + w.day + ' start time as HH:MM in 24-hour time, for example 16:30.']);
    });
    var cmo = $('sComSel').value === 'other', cmv = $('sfComMin').value.trim();
    rules.push(['sfComMin', cmo && !(/^\d{1,3}$/.test(cmv) && +cmv > 0 && +cmv <= 600), 'Enter the commute in minutes, from 1 to 600.']);
    rules.push(['sFrom', F.status === 'paused' && !$('sFrom').value.trim(), 'Enter the date the student comes back (DD/MM/YY), or choose Archived.']);
    var cr = $('sCurRate'), ce = $('sCurEff'), rv = cr ? cr.value.trim() : '', ev = ce ? ce.value.trim() : '', eIso = ev ? parseDMY(ev) : '', v = F.v;
    var rChanged = !!cr && (rv !== (v.rate == null ? '' : v.rate.toFixed(2)) || ev !== (v.rateFrom ? dmy(v.rateFrom) : '')) && !(rv === '' && ev === '');
    if (rChanged) { rules.push([cr, !(+rv > 0), 'Enter the new hourly rate.']); rules.push([ce, !eIso, 'Enter the start date as DD/MM/YY, for example 01/12/26.']); }
    if (rules.some(function (r) { return r[1]; }) && !formCheck(rules)) return;
    var trOn = $('sfTr').getAttribute('aria-checked') === 'true';
    if (!trOn) $('sTrial').value = ''; else if (!$('sTrial').value.trim()) { var sv = $('sFrom').value.trim(); $('sTrial').value = sv || dmy(v.start || todayISO()); }   // trial without a date = the first class
    $('sPhone').value = F.phoneDirty ? fullPhone($('sfPh').value) : F.phone0;   // an untouched number is saved exactly as before
    var go = function () {
      var st0 = id ? S.students.filter(function (x) { return x.id === id; })[0] : null;
      var oldT = st0 ? parseTm(st0) : {}, oldH = st0 ? st0.defaultHours : 1, dhOld = JSON.stringify((dhMap()[id || window._stId]) || {});
      F.slots = kept; F.drawn = false; sf.draw(); $('sGrp').checked = F.mode !== 'one';
      window._stSaved = null;
      save0.call(window, id);
      var nid = window._stSaved;
      if (!nid) { F.slots = orig; F.drawn = false; sf.draw(); paint(); return; }   // the existing checks stopped the save
      var dh = {}; F.slots.forEach(function (w) { if (w.f !== '__split' && w.dur && w.dur !== def) dh[w.day] = w.dur; });
      if (st0 && JSON.stringify(dh) !== dhOld) pushTmHist(nid, oldT, oldH, oldT, oldH, true, st0.days);   // keeps the old durations for past classes
      keyMap('_dh', nid, dh);
      var lt = $('sLocT').value; keyMap('_lt', nid, lt === guessLt($('sLoc').value) ? '' : lt);
      if (rChanged && +rv > 0 && eIso) { S.rates = S.rates.filter(function (r) { return !(r.studentId === nid && r.effectiveFrom === eIso); }); S.rates.push({ studentId: nid, effectiveFrom: eIso, rate: +rv }); op('addRate', { studentId: nid, effectiveFrom: eIso, rate: +rv }); }
      if (window.pf) { if (pf.setTierFor && F.tier !== F.tier0 && tierShown()) pf.setTierFor(nid, F.tier); var sc = $('spSchool').value.trim(); if (pf.setSchoolFor && sc !== F.school0) pf.setSchoolFor(nid, sc); }
      stash(); var f0 = F; SP.done(); if (F === f0) F = null; render();
    };
    var steps = [];
    if (dropS.length || dropG.length) steps.push(function (next) {
      var li = dropG.map(function (g) { return '<li>Group class \u201c' + esc(g) + '\u201d</li>'; }).concat(dropS.map(function (w) { return '<li>' + esc(w.day) + ' ' + esc(w.start || '') + ' class (' + esc(w.f === '__split' ? 'split' : labelOf(w.f) || 'not set') + ')</li>'; })).join('');
      confirmBox('Save as ' + (F.mode === 'one' ? '1-to-1' : F.mode === 'group' ? 'Group' : 'Both') + '?', '<div>Saving removes:</div><ul>' + li + '</ul><div class="sub">Past lessons and bills are kept.</div>', 'Save student').then(function (ok) { if (ok) next(); });
    });
    if (rChanged) steps.push(function (next) {
      var old = rateFor(id, eIso);
      confirmBox('Confirm rate change', '<div><b>' + esc($('sName').value.trim()) + '</b>: ' + (old == null ? 'new rate' : rm(old) + ' \u2192 ') + ' <b>' + rm(+rv) + '/hr</b></div><div style="margin:8px 0">Starts on <b class="mono">' + dmy(eIso) + '</b> (DD/MM/YY)</div><div class="sub">' + (v.rateFrom && eIso === v.rateFrom ? 'Same start date as the current rate: this corrects it. Nothing is added to the rate history.' : 'Lessons before ' + dmy(eIso) + ' keep their rate. ' + (v.rate != null && eIso > v.rateFrom ? rm(v.rate) + ' moves to the rate history.' : '')) + '</div>', 'Save student').then(function (ok) { if (ok) next(); });
    });
    (function run(i) { if (i >= steps.length) return go(); steps[i](function () { run(i + 1); }); })(0);
  };
})();
