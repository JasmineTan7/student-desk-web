/* Add / Edit Student page (Version 182), from the "student-form-handover" mockup.
   Five cards: Student and academics · Class, schedule and location · Commute and alarms · Billing and rates · Notes.
   Phone: one column, cards fold (only the first is open). iPad: two columns. Desktop: section list on the left, cards in two-column grids.

   Connectors are NOT replaced. The page keeps the ids the existing saveStudent() reads (sName, sBill, sPhone, sHrs, sAct, sPay, sLast,
   sFrom, sCom, sLoc, sAddr, sGrp + .grpi, sSyl, sSit, sYr, sSit2, sYr2, sBoard, sSub, #sSubCols .sbB, sLevel, sNotes, sRate, sEff,
   .dayc/.dayt/.dayf/.spl, sAlBox, sTrial), so saving still goes through saveStudent (index.html) wrapped by invoice.js (trial date),
   with the same checks and messages, the same op('saveStudent') payload and the same alarmDefaults keys. This file only adds:
     - per-slot duration      alarmDefaults._dh {studentId: {Mon: 2}}  (days that differ from Default hours; read by schedAt)
     - location type          alarmDefaults._lt {studentId: 'online'|'home'|'centre'|'other'} (only when it differs from the guess from the location name)
     - commute / class-end alarm switches   alarmCfg.c.on / alarmCfg.e.on = false (only when switched off; read by alarmPlans)
     - a rate change on Save (same Rates rows as "Apply new rate": op('addRate'), never a delete)
   Existing students are read with stV2() (no data is rewritten): sdMigrationCheck() lists every student and anything that could not be read. */
(function () {
  'use strict';
  var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var BOARDS = ['CIE', 'Edexcel', 'AQA', 'OCR', 'Oxford AQA', 'IB', 'School'];
  var LT = [['online', 'Online'], ['home', 'Student\u2019s Home'], ['centre', 'Tutor\u2019s Center'], ['other', 'Other']];
  var css = '.drawer.sfwide{width:min(1180px,100%)}.drawer.sfwide #dbody{container-type:inline-size;background:var(--bg)}'
    + '#sfForm{display:flex;flex-direction:column;gap:12px}#sfForm .sfmain,#sfForm .sfcol{display:contents}#sfForm .sfnav{display:none}'
    + '.sfwarn{order:0;background:#FFF6DB;border:1px solid #E9D48A;color:#5C4300;border-radius:12px;padding:10px 14px;font-size:14px}'
    + '.sfcard{background:var(--panel);border:1px solid var(--bd);border-radius:14px;min-width:0}#sf-A{order:1}#sf-B{order:2}#sf-C{order:3}#sf-D{order:4}#sf-E{order:5}'
    + '.sfcard>summary{list-style:none;display:flex;align-items:center;gap:12px;padding:14px 16px;min-height:56px;cursor:pointer;border-radius:14px}.sfcard>summary::-webkit-details-marker{display:none}'
    + '.sfh{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.sfh b{font-weight:600;font-size:16px}.sfsum{font-size:13px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}'
    + '.sfmk{flex:none;width:30px;height:30px;border:1px solid var(--bd);border-radius:8px;display:grid;place-items:center;color:var(--mut)}.sfmk::before{content:"+"}.sfcard[open]>summary .sfmk::before{content:"\u2212"}'
    + '.sfg{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;padding:0 16px 18px}.sffull{grid-column:1/-1;min-width:0}.sfg>*{min-width:0}'
    + '#sfForm input:not([type=checkbox]):not([type=color]),#sfForm select,#sfForm textarea{min-height:44px;border-radius:10px;font-variant-numeric:tabular-nums}#sfForm textarea{resize:vertical;line-height:1.45}'
    + '.sfseg{display:flex;gap:4px;padding:4px;background:var(--panel2);border-radius:12px;min-width:0}.sfseg button{flex:1;min-width:0;min-height:40px;border:0;border-radius:9px;background:transparent;color:var(--tx);cursor:pointer;padding:0 8px}.sfseg button.on{background:var(--teal);color:#fff;font-weight:600}'
    + '.sfrow2{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:8px;align-items:center}.sfcp .sfrow2{grid-template-columns:minmax(0,1fr)}'
    + '.sfsubh,.sfsub{display:grid;grid-template-columns:minmax(0,9fr) minmax(0,11fr) 44px;gap:4px 8px}.sfsubh{font-size:13px;color:var(--mut);margin-bottom:6px}.sfsubh span{min-width:0}.sfsub{margin-bottom:10px;align-items:center}'
    + '.sfsub .sbtag{grid-column:1/3;grid-row:2;margin:0;font-size:12px}.sfsubn{display:flex;gap:6px;align-items:center;min-width:0}.sfsubn input[type=color]{width:44px;height:44px;min-width:44px;padding:3px;flex:none;border-radius:10px}'
    + '.sfsq{width:44px;min-width:44px;min-height:44px;justify-content:center;padding:0;flex:none;font-size:18px}.sfstep{display:flex;gap:8px;align-items:center}.sfstep input{text-align:center;max-width:110px}.sfdur{min-width:60px;text-align:center;font-variant-numeric:tabular-nums}'
    + '.sfslot{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:12px;border:1px solid var(--bd);border-radius:12px;background:var(--bg);margin-bottom:8px;position:relative}.sfslot>div{min-width:0}.sfslot .sffor{grid-column:1/-1}.sfslot .sfx{position:absolute;top:8px;right:8px}.sfslot>div:nth-of-type(1){padding-right:52px}.sfslot .sffor{order:2}.sfo3{order:3}.sfo4{order:4}.sfo5{order:5;grid-column:1/-1}.sfslot .spl{order:6}'
    + '.sfslot input.dayt,.sfslot input.sfend{width:100%!important;text-align:center}.sfslot .spl{grid-column:1/-1;margin:2px 0 0;padding:8px 10px;border:1px solid var(--bd);border-radius:10px;background:var(--panel)}.sfro{min-height:44px;display:flex;align-items:center;color:var(--mut)}'
    + '.sfsw{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:56px;border:0;background:none;padding:6px 0;text-align:left;cursor:pointer;color:inherit;font:inherit}.sfswt{display:flex;flex-direction:column;min-width:0;gap:2px}.sfswt b{font-weight:600}.sfsw .sub{font-size:13px;font-variant-numeric:tabular-nums}.sfsw:disabled{cursor:default}.sfsw:disabled .sftr{opacity:.45}'
    + '.sftr{flex:none;width:52px;height:30px;border-radius:15px;background:#8A9799;padding:3px;display:flex;transition:background-color .15s}.sftr.on{background:var(--g);justify-content:flex-end}.sftr i{width:24px;height:24px;border-radius:12px;background:#fff}.sfal .sfsw+.sfsw{border-top:1px solid var(--bd)}'
    + '.sfph,.sfrm{display:flex;align-items:stretch}.sfph>span,.sfrm>span{display:flex;align-items:center;padding:0 12px;border:1px solid var(--bd);border-right:0;border-radius:10px 0 0 10px;background:var(--panel2);color:var(--mut);font-variant-numeric:tabular-nums}#sfForm .sfph input,#sfForm .sfrm input{border-radius:0 10px 10px 0}'
    + '.sfempty{padding:14px;border:1px dashed var(--bd);border-radius:10px;color:var(--mut);text-align:center;font-size:14px;margin-bottom:8px}.sfrh{min-width:0}.sfsched{margin-top:10px;display:grid;gap:6px}.sfschr{display:flex;gap:10px;align-items:center;justify-content:space-between}'
    + '.sfchips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.sfchip{display:inline-flex;align-items:center;gap:2px;padding:2px 2px 2px 12px;border-radius:999px;background:var(--panel2);border:1px solid var(--bd);max-width:100%;overflow-wrap:anywhere}.sfchip button{width:40px;height:40px;flex:none;border:0;border-radius:50%;background:none;cursor:pointer;color:var(--mut);font-size:18px}'
    + '.sfgm{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.sfgm .btn{min-height:40px;max-width:100%;overflow-wrap:anywhere;text-align:left}'
    + '.sfmore{border-top:1px solid var(--bd);padding-top:6px}.sfmore>summary{cursor:pointer;min-height:44px;display:flex;align-items:center;color:var(--teal);font-weight:600}'
    + '.drawer #sfForm .btn{min-height:44px!important}.drawer #sfForm .btn.sm{min-height:40px!important}.drawer #sfForm .sfsq{height:44px;min-width:44px!important}'
    + '.sfmsg{flex:1;min-width:0;font-size:13px;color:var(--mut)}.drawer.sfwide #dfoot{flex-wrap:wrap}'
    + '@container (min-width:700px){#sfForm{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:16px}#sfForm .sfcol{display:flex;flex-direction:column;gap:16px;min-width:0}.sfwarn{grid-column:1/-1}}'
    + '@container (min-width:1000px){#sfForm{grid-template-columns:200px minmax(0,1fr);gap:24px}#sfForm .sfnav{display:flex;flex-direction:column;gap:4px;position:sticky;top:0}.sfnav button{text-align:left;min-height:44px;border:0;background:none;border-radius:10px;padding:0 12px;color:var(--tx);cursor:pointer;font:inherit}.sfnav button:hover{background:var(--panel2)}'
    + '#sfForm .sfmain{display:flex;flex-direction:column;gap:16px;min-width:0}#sfForm .sfcol{display:contents}.sfg{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 24px;padding:0 24px 24px}'
    + '.sfslot{grid-template-columns:minmax(0,.9fr) minmax(0,1.5fr) minmax(0,.9fr) minmax(0,1.3fr) minmax(0,.9fr) 44px;align-items:end}.sfslot .sffor{grid-column:auto}.sfslot .sfx{position:static}.sfslot>*{order:0!important}.sfo5{grid-column:auto}.sfslot .spl{order:9!important}.sfslot>div:nth-of-type(1){padding-right:0}}'
    + '@media (prefers-reduced-motion:reduce){.sftr{transition:none}}';
  var tag = document.createElement('style'); tag.id = 'sfCss'; tag.textContent = css; document.head.appendChild(tag);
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

  /* ---------- page ---------- */
  function sec(k, title, sum, body, open) {
    return '<details class="sfcard" id="sf-' + k + '" data-k="' + k + '"' + (open ? ' open' : '') + '><summary><span class="sfh"><b>' + title + '</b><span class="sfsum" id="sfs-' + k + '">' + esc(sum) + '</span></span><span class="sfmk" aria-hidden="true"></span></summary><div class="sfg">' + body + '</div></details>';
  }
  function fld(lab, html, cls, forId) { return '<div class="' + (cls || '') + '">' + (lab ? '<label' + (forId ? ' for="' + forId + '"' : '') + '>' + lab + '</label>' : '') + html + '</div>'; }
  function segBtns(name, list, cur, fn) { return '<div class="sfseg" role="group" aria-label="' + esc(name) + '">' + list.map(function (x) { return '<button type="button" class="' + (x[0] === cur ? 'on' : '') + '" aria-pressed="' + (x[0] === cur) + '" onclick="' + fn + '(\'' + x[0] + '\',this)">' + esc(x[1]) + '</button>'; }).join('') + '</div>'; }
  function sw(id, on, label, prev, fn) { return '<button type="button" class="sfsw" id="' + id + '" role="switch" aria-checked="' + !!on + '" onclick="' + fn + '"><span class="sfswt"><b>' + label + '</b>' + (prev != null ? '<span class="sub" id="' + id + 'P">' + esc(prev) + '</span>' : '') + '</span><span class="sftr' + (on ? ' on' : '') + '"><i></i></span></button>'; }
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
  function rowB(def) { return def ? (def === 'CIE' ? 'Cambridge' : def) : 'Default board'; }   // the row's first choice: follow the default board (the tag under it says so)

  window.studentForm = function (id) {
    var st = id ? S.students.filter(function (x) { return x.id === id; })[0] : null;
    if (id && !st) return;
    var v = stV2(st || { defaultHours: 1, active: true }), isNew = !id, cp = v.syllabus === 'Checkpoint';
    F = { id: id || '', v: v, slots: v.slots.map(function (x) { return Object.assign({}, x, { segs: String(x.f).indexOf('split:') === 0 ? segsOf(x.f) : null, f: String(x.f).indexOf('split:') === 0 ? '__split' : x.f }); }), groups: v.groups.slice(), group: v.groups.length > 0, phone0: v.phone, phoneDirty: false };
    if (isNew && !v.sitting) v.sitting = 'MJ';   // the old form's first choice
    var phone = natPhone(v.phone);
    var warn = v.warnings.length ? '<div class="sfwarn" role="note"><b>Check before saving:</b> ' + v.warnings.map(esc).join(' ') + '</div>' : '';

    var A = fld('Student name', '<input id="sName" value="' + q(v.name) + '" autocomplete="off" oninput="sf.title()">', 'sffull', 'sName')
      + fld('Status', segBtns('Status', [['active', 'Active'], ['archived', 'Archived']], v.status, 'sf.status') + '<select id="sAct" hidden><option value="1"' + (v.status === 'active' ? ' selected' : '') + '>Active</option><option value="0"' + (v.status === 'archived' ? ' selected' : '') + '>Archived</option></select>')
      + fld('Default syllabus', '<select id="sSyl" onchange="sf.syl()"><option value="">Not set</option>' + SYL.map(function (y) { return '<option value="' + y.k + '"' + (v.syllabus === y.k ? ' selected' : '') + '>' + y.k + '</option>'; }).join('') + '</select>', '', 'sSyl')
      + fld('Default exam board (optional)', '<input id="sBoard" list="boardList" value="' + q(v.board) + '" placeholder="e.g. CIE, Edexcel" oninput="sf.board()"><datalist id="boardList">' + boardsKnown().map(function (b) { return '<option value="' + q(b) + '">'; }).join('') + '</datalist><div class="hint">Every subject uses this board unless you pick another on its row.</div>', '', 'sBoard')
      + '<div id="sSitBox"' + (cp ? ' class="sfcp"' : '') + '><label id="sfSitL">' + (cp ? 'Year' : 'Exam sitting') + '</label><div class="sfrow2">' + segBtns('Exam sitting', [['FM', 'FM'], ['MJ', 'MJ'], ['ON', 'ON']], v.sitting, 'sf.sit') + '<input type="hidden" id="sSit" value="' + q(v.sitting) + '"><select id="sYr" aria-label="Exam year">' + yrOpts(v.sitYear, 'Year not set') + '</select></div></div>'
      + '<div id="sSyl2Box" class="sffull"' + (v.syllabus === 'AS' ? '' : ' hidden') + '><label>A2 sitting (added with AS)</label><div class="sfrow2"><select id="sSit2" aria-label="A2 sitting"><option value="">Sitting</option>' + ['FM', 'MJ', 'ON'].map(function (x) { return '<option' + (v.sit2 === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select><select id="sYr2" aria-label="A2 year">' + yrOpts(v.yr2, 'Year') + '</select></div></div>'
      + '<div class="sffull"><div class="sfsubh"><span>Exam board</span><span>Subject</span></div><div id="sSubCols"></div><input type="hidden" id="sSub" value="' + q(v.subjects.map(function (x) { return x.name; }).join(', ')) + '"><datalist id="subList">' + allSubjects().map(function (n) { return '<option value="' + q(n) + '">'; }).join('') + '</datalist><button type="button" class="btn" onclick="sf.addSub()">+ Add subject</button><div class="hint">' + (cp ? 'For Checkpoint, the year is enough. ' : '') + 'A row tagged "Follows default" follows the default exam board, also when you change it later. The colour is the subject\u2019s colour everywhere.</div></div>'
      + fld('Level or form (optional)', '<input id="sLevel" value="' + q(v.level) + '" placeholder="e.g. Form 2, Y6">', '', 'sLevel');

    var B = fld('Class type', segBtns('Class type', [['one', '1-to-1'], ['group', 'Group class']], F.group ? 'group' : 'one', 'sf.ctype') + '<input type="checkbox" id="sGrp" hidden' + (F.group ? ' checked' : '') + '>', 'sffull')
      + '<div id="sfGrpBox" class="sffull"' + (F.group ? '' : ' hidden') + '><label for="sfGq">Link to group class</label><input id="sfGq" autocomplete="off" placeholder="Search or type a new group name" oninput="sf.gq()" onkeydown="if(event.key===\'Enter\'){event.preventDefault();sf.gpick()}"><div id="sfGm" class="sfgm"></div><div id="sfChips" class="sfchips"></div><div class="hint">A student can be in several group classes; pick the class for each weekly slot below.</div></div>'
      + '<div class="sffull"><button type="button" class="sfsw" id="sfTr" role="switch" aria-checked="' + !!v.trial + '" onclick="sf.trial()"><span class="sfswt"><b>Trial class</b><span class="sub">The class on this day shows as the trial class on invoices.</span></span><span class="sftr' + (v.trial ? ' on' : '') + '"><i></i></span></button>'
      + '<div id="sfTrBox"' + (v.trial ? '' : ' hidden') + '><label for="sTrial">Trial date (DD/MM/YY, optional)</label><input id="sTrial" placeholder="DD/MM/YY" inputmode="numeric" maxlength="8" value="' + (v.trial ? dmy(v.trial) : '') + '"><div class="hint">Leave empty if the trial is the first class (the starting date).</div></div></div>'
      + '<div><label id="sFromLb" for="sFrom">Starts on (DD/MM/YY, optional)</label><input id="sFrom" placeholder="DD/MM/YY" inputmode="numeric" maxlength="8" value="' + (st && st.id && stFlag(st) && (sdMap()[st.id] || stFrom(st)) ? dmy(sdMap()[st.id] || stFrom(st)) : (st && stFrom(st) > todayISO() ? dmy(stFrom(st)) : '')) + '"><div class="hint" id="sFromHint"></div></div>'
      + '<div id="sLastBox"><label for="sLast">Last class date (DD/MM/YY, optional)</label><input id="sLast" placeholder="DD/MM/YY" inputmode="numeric" maxlength="8" value="' + (v.last ? dmy(v.last) : '') + '"><div class="hint">For short-term students. After this day the student is archived by itself, and 6 months later removed from the lists (past lessons and bills are kept).</div></div>'
      + fld('Default hours per lesson', '<div class="sfstep"><button type="button" class="btn sfsq" onclick="sf.hrs(-0.25)" aria-label="Less">\u2212</button><input id="sHrs" type="number" step="0.25" min="0.25" inputmode="decimal" value="' + esc(String(st ? st.defaultHours : 1)) + '" onchange="sf.draw()"><button type="button" class="btn sfsq" onclick="sf.hrs(0.25)" aria-label="More">+</button></div>', '', 'sHrs')
      + '<div class="sffull"><label>Weekly class slots (24-hour time)</label><div id="sTimes"></div><button type="button" class="btn" onclick="sf.addSlot()">+ Add class slot</button><div class="hint">Each slot is one class a week: it shows on that day\u2019s attendance list and blocks the Planner. One class per day.</div></div>'
      + fld('Class location type', '<select id="sLocT" onchange="sf.loc()">' + LT.map(function (x) { return '<option value="' + x[0] + '"' + (v.locType === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>', '', 'sLocT')
      + fld('Location name (required)', '<input id="sLoc" value="' + q(v.locName) + '" placeholder="e.g. Student home, Bangsar">', '', 'sLoc')
      + '<div class="sffull" id="sfAddrBox"' + (v.locType === 'online' ? ' hidden' : '') + '><label for="sAddr">Address (optional)</label><textarea id="sAddr" rows="3" placeholder="Street, area, postcode">' + esc(v.address) + '</textarea></div>';

    var cmSel = [0, 30, 60].indexOf(v.commute) >= 0 ? String(v.commute) : 'other';
    var C = fld('Commute before class', '<select id="sComSel" onchange="sf.com()"><option value="0"' + (cmSel === '0' ? ' selected' : '') + '>None</option><option value="30"' + (cmSel === '30' ? ' selected' : '') + '>30 minutes</option><option value="60"' + (cmSel === '60' ? ' selected' : '') + '>1 hour</option><option value="other"' + (cmSel === 'other' ? ' selected' : '') + '>Others</option></select><input type="hidden" id="sCom" value="' + v.commute + '"><div class="hint">Shown on the Planner in a paler Work colour before the class.</div>', '', 'sComSel')
      + '<div id="sfComBox"' + (cmSel === 'other' ? '' : ' hidden') + '><label for="sfComMin">Custom commute (minutes)</label><input id="sfComMin" inputmode="numeric" maxlength="3" value="' + (cmSel === 'other' ? v.commute : '') + '" oninput="sf.com()"></div>'
      + '<div class="sffull sfal">' + sw('sfAc', v.alarms.commute, 'Commute alarm', '', 'sf.al(this)') + sw('sfAs', v.alarms.start, 'Class start alarm', '', 'sf.al(this)') + sw('sfAe', v.alarms.end, 'Class end alarm', '', 'sf.al(this)') + '<div class="hint" id="sfAlH"></div></div>'
      + '<details class="sffull sfmore"><summary>Alarm titles, scenes and songs</summary><div id="sAlBox"></div></details>';

    var D = fld('Bill to (parent, guardian or payer)', '<input id="sBill" value="' + q(v.billTo) + '" placeholder="e.g. Mrs Tan"><div class="hint">Students with the same Bill to are combined into one message.</div>', '', 'sBill')
      + '<div><label for="sfPh">Phone number (Bill to)</label><div class="sfph"><span aria-hidden="true">+60</span><input id="sfPh" type="tel" inputmode="tel" value="' + q(phone) + '" placeholder="12-345 6789" oninput="sf.ph()" onchange="sf.phFix()"></div><input type="hidden" id="sPhone" value="' + q(v.phone) + '"><div class="hint" id="sfPhH"></div></div>'
      + fld('Payment cycle', segBtns('Payment cycle', [['Weekly', 'Weekly'], ['Monthly', 'Monthly']], v.cycle, 'sf.cyc') + '<input type="hidden" id="sPay" value="' + (v.cycle === 'Weekly' ? 'w' : 'm') + '"><div class="hint">Weekly sends a bill every week.</div>', 'sffull')
      + (isNew
        ? fld('Hourly rate (RM, required)', '<div class="sfrm"><span aria-hidden="true">RM</span><input id="sRate" type="number" step="0.01" min="0" inputmode="decimal" placeholder="0.00" onchange="sf.rmFix(this)"></div>', '', 'sRate')
          + fld('Effective date (DD/MM/YY, required)', '<input id="sEff" placeholder="DD/MM/YY" value="' + dmy(todayISO()) + '" inputmode="numeric" maxlength="8"><div class="hint">On or before the first lesson you plan to log.</div>', '', 'sEff')
        : fld('Current hourly rate (RM)', '<div class="sfrm"><span aria-hidden="true">RM</span><input id="sCurRate" type="number" step="0.01" min="0" inputmode="decimal" value="' + (v.rate == null ? '' : v.rate.toFixed(2)) + '" placeholder="0.00" onchange="sf.rmFix(this)"></div>', '', 'sCurRate')
          + fld('Effective date (DD/MM/YY)', '<input id="sCurEff" placeholder="DD/MM/YY" inputmode="numeric" maxlength="8" value="' + (v.rateFrom ? dmy(v.rateFrom) : '') + '"><div class="hint">A new rate with a later date starts then; lessons before it keep the old rate.</div>', '', 'sCurEff'))
      + '<div class="sffull"><label>Rate history (read only)</label>' + (v.history.length
        ? '<div class="tw"><table class="sfrh"><thead><tr><th>Starting date</th><th class="num">Rate per hour</th></tr></thead><tbody>' + v.history.map(function (h) { return '<tr><td class="mono">' + dmy(h.from) + '</td><td class="num mono">' + rm(h.rate) + '</td></tr>'; }).join('') + '</tbody></table></div>'
        : '<div class="sfempty">No previous rate history</div>')
      + (v.scheduled.length ? '<div class="sfsched"><b>Upcoming</b>' + v.scheduled.map(function (h) { return '<div class="sfschr"><span class="mono">' + rm(h.rate) + ' from ' + dmy(h.from) + '</span><button type="button" class="btn sm dng" onclick="delRate(\'' + q(id) + '\',\'' + h.from + '\')">Remove</button></div>'; }).join('') + '</div>' : '')
      + '<div class="hint">Saving a new rate with a later date moves the current one here. Lessons always use the rate in force on their date.</div></div>';

    var E = fld('Learning needs, parent preferences, special instructions', '<textarea id="sNotes" rows="3" oninput="sf.grow(this)">' + esc(v.notes) + '</textarea>', 'sffull', 'sNotes');

    var phoneOnly = window.innerWidth < 700, nav = [['A', 'Student and academics'], ['B', 'Class and schedule'], ['C', 'Commute and alarms'], ['D', 'Billing and rates'], ['E', 'Notes']];
    var h = '<div id="sfForm" class="sfwrap"><nav class="sfnav" aria-label="Sections">' + nav.map(function (x) { return '<button type="button" onclick="sf.go(\'' + x[0] + '\')">' + x[1] + '</button>'; }).join('') + '</nav>'
      + '<div class="sfmain">' + warn
      + '<div class="sfcol">' + sec('A', 'Student and academics', '', A, true) + sec('C', 'Commute and alarms', '', C, !phoneOnly) + sec('E', 'Notes', '', E, !phoneOnly) + '</div>'
      + '<div class="sfcol">' + sec('B', 'Class, schedule and location', '', B, !phoneOnly) + sec('D', 'Billing and rate history', '', D, !phoneOnly) + '</div>'
      + '</div></div>';
    var f0 = F; openDrawer(id ? v.name : 'New student', h,
      (id ? '<button class="btn dng" onclick="delStudent(\'' + q(id) + '\')">Delete</button>' : '') + '<span class="sfmsg" id="sfMsg" aria-live="polite"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="saveStudent(\'' + q(id || '') + '\')">Save student</button>');
    F = f0; $('drawer').classList.add('sfwide');
    if (window.stAlDraw) stAlDraw(st || {}, id);   // titles, scenes, songs; also sets window._stId for a new student
    var ons = $('stOns'); if (ons) { var l = ons.closest('label'); if (l) { l.hidden = true; if (l.nextElementSibling && l.nextElementSibling.classList.contains('hint')) l.nextElementSibling.hidden = true; } ons.checked = v.alarms.start; }   // the class start switch above drives it
    subRows(v.subjects); chips(); F.drawn = false; window.sf.draw(); stDateHint(); sylUi(); sf.ph(); sf.grow($('sNotes')); sums();
    if (!$('dbody')._sfL) { $('dbody')._sfL = 1; $('dbody').addEventListener('input', sumsSoon); $('dbody').addEventListener('change', sumsSoon); }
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
  function sylUi() {
    var y = $('sSyl').value, cp = y === 'Checkpoint', box = $('sSitBox');
    box.querySelector('.sfseg').hidden = cp; $('sfSitL').textContent = cp ? 'Year' : 'Exam sitting'; $('sSyl2Box').hidden = y !== 'AS';
  }
  function sums() {
    if (!F || !$('sfForm')) return;
    var subs = subList().map(function (x) { return x.name; }).filter(Boolean), sy = $('sSyl').value, yr = $('sYr').value, cm = +$('sCom').value || 0, rt = $('sCurRate') || $('sRate');
    var t = { A: [sy, sy === 'Checkpoint' ? (yr ? '20' + yr : '') : (($('sSit').value || '') + (yr ? ' 20' + yr : '')).trim(), subs.join(', ')].filter(Boolean).join(' \u00b7 ') || 'Name, syllabus, subjects',
      B: F.slots.length ? F.slots.map(function (w) { return w.day + ' ' + (w.start || '--:--'); }).join(', ') : 'No weekly class yet',
      C: cm ? cm + ' min commute' : 'No commute', D: (+rt.value > 0 ? 'RM ' + (+rt.value).toFixed(2) + ' per hour \u00b7 ' : '') + ($('sPay').value === 'w' ? 'Weekly' : 'Monthly'),
      E: $('sNotes').value ? $('sNotes').value.slice(0, 48) + ($('sNotes').value.length > 48 ? '\u2026' : '') : 'Nothing noted yet' };
    Object.keys(t).forEach(function (k) { var e = $('sfs-' + k); if (e) e.textContent = t[k]; });
  }
  var sumT = 0; function sumsSoon() { clearTimeout(sumT); sumT = setTimeout(sums, 120); }

  window.sf = {
    title: function () { $('dt').textContent = $('sName').value.trim() || 'New student'; },
    go: function (k) { var d = $('sf-' + k); if (d) { d.open = true; d.scrollIntoView({ block: 'start', behavior: 'smooth' }); } },
    segPick: function (b) { [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); },
    status: function (v, b) { sf.segPick(b); $('sAct').value = v === 'active' ? '1' : '0'; stDateHint(); },
    sit: function (v, b) { sf.segPick(b); $('sSit').value = v; sums(); },
    syl: function () { sylUi(); sums(); },
    board: function () { var d = $('sBoard').value.trim(); document.querySelectorAll('#sSubCols .sbB').forEach(function (s) { s.options[0].textContent = rowB(d); }); },
    sbCh: function (s) { var d = $('sBoard').value.trim().toLowerCase(), man = !!s.value && s.value.toLowerCase() !== d; s.dataset.man = man ? '1' : '0'; if (!man) s.value = ''; s.parentNode.querySelector('.sbtag').textContent = man ? 'Set by you' : 'Follows default'; },
    subCh: function (i) { var r = i.closest('.sfsub'), s = r.querySelector('.sbB'); s.dataset.k = i.value.trim().toLowerCase(); var c = r.querySelector('input[type=color]'); if (i.value.trim()) c.value = subjColor(i.value.trim()); subSync(); sf.draw(); },
    col: function (c) { var n = c.parentNode.querySelector('.sbN').value.trim(); if (n) setSubjColor(n, c.value); },
    addSub: function () { var l = subList(); l.push({ name: '', board: '' }); subRows(l); var ns = document.querySelectorAll('#sSubCols .sbN'); ns[ns.length - 1].focus(); },
    delSub: function (b) { var rows = [].slice.call(document.querySelectorAll('#sSubCols .sfsub')), i = rows.indexOf(b.closest('.sfsub')), l = subList(); l.splice(i, 1); subRows(l); subSync(); sf.draw(); },
    ctype: function (v, b) { sf.segPick(b); F.group = v === 'group'; $('sGrp').checked = F.group; $('sfGrpBox').hidden = !F.group; sf.draw(); },
    gq: function () {
      var el = $('sfGm'); if (!el) return; var qv = $('sfGq').value.trim(), ql = qv.toLowerCase(), have = F.groups.map(function (g) { return g.toLowerCase(); });
      var m = groupNames().filter(function (g) { return have.indexOf(g.toLowerCase()) < 0 && (!ql || g.toLowerCase().indexOf(ql) >= 0); }).slice(0, 8);
      var exists = groupNames().concat(F.groups).some(function (g) { return g.toLowerCase() === ql; });
      el.innerHTML = m.map(function (g) { return '<button type="button" class="btn sm" onclick="sf.gadd(this.dataset.g)" data-g="' + q(g) + '">' + esc(g) + '</button>'; }).join('')
        + (qv && !exists ? '<button type="button" class="btn sm pri" onclick="sf.gadd(this.dataset.g)" data-g="' + q(qv) + '">+ Create new group class \u201c' + esc(qv) + '\u201d</button>' : '')
        + (!m.length && !qv ? '<span class="sub">' + (groupNames().length ? 'Every group class is linked.' : 'No group classes yet. Type a name to create one.') + '</span>' : '');
    },
    gpick: function () { var b = $('sfGm').querySelector('button'); if (b) sf.gadd(b.dataset.g); },
    gadd: function (g) { g = String(g || '').trim().slice(0, 80); if (!g) return; if (F.groups.map(function (x) { return x.toLowerCase(); }).indexOf(g.toLowerCase()) < 0) F.groups.push(g); $('sfGq').value = ''; chips(); sf.draw(); },
    gdel: function (i) { F.groups.splice(i, 1); chips(); sf.draw(); },
    trial: function () { var b = $('sfTr'), on = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', on); b.querySelector('.sftr').classList.toggle('on', on); $('sfTrBox').hidden = !on; },
    hrs: function (n) { var e = $('sHrs'); e.value = step(+e.value || 1, n); sf.draw(); },
    draw: function () {   // redraws the slot rows from F.slots (values on screen are read first)
      if (!F || F.busy) return; F.busy = 1;
      try {
        var el = $('sTimes'), ae = document.activeElement;
        if (F.drawn) slotRead();
        if (ae && el.contains(ae)) ae.blur();   // its change handler runs now (and cannot redraw), not halfway through the redraw
        var op = slotOpts(), def = +$('sHrs').value || 1;
        el.innerHTML = F.slots.length ? F.slots.map(function (w, i) { return slotHtml(w, i, op, def); }).join('') : '<div class="sfempty">No weekly class yet.</div>';
        el.querySelectorAll('.spl').forEach(function (w) { segTot(w.querySelector('.segh')); });
        F.drawn = true; alarmPreview(); sums();
      } finally { F.busy = 0; }
    },
    day: function (i, d) { slotRead(); F.slots[i].day = d; F.drawn = false; sf.draw(); },
    st: function (i) { slotRead(); var w = F.slots[i], t = w.start.replace(/\D/g, ''); if (t.length >= 3 && !isTime(w.start)) { var y = ('0000' + t).slice(-4), r = y.slice(0, 2) + ':' + y.slice(2); if (isTime(r)) w.start = r; } F.drawn = false; sf.draw(); },
    dur: function (i, n) { slotRead(); var w = F.slots[i], def = +$('sHrs').value || 1, v = step(w.dur || def, n); w.dur = v === def ? null : v; F.drawn = false; sf.draw(); },
    end: function (i, t) { slotRead(); var w = F.slots[i], def = +$('sHrs').value || 1; t = String(t || '').trim(); if (/^\d{3,4}$/.test(t)) t = ('0' + t).slice(-4).replace(/(\d\d)(\d\d)/, '$1:$2'); if (isTime(t) && isTime(w.start)) { var len = (mins(t) - mins(w.start) + 1440) % 1440; if (len) { var hv = Math.round(len / 15) / 4; w.dur = hv === def ? null : hv; } } F.drawn = false; sf.draw(); },
    addSlot: function () { slotRead(); var used = F.slots.map(function (w) { return w.day; }), d = DAYS.filter(function (x) { return used.indexOf(x) < 0; })[0] || 'Mon'; F.slots.push({ day: d, start: '', dur: null, f: '' }); F.drawn = false; sf.draw(); var ts = document.querySelectorAll('#sTimes .dayt'); if (ts.length) ts[ts.length - 1].focus(); },
    delSlot: function (i) { slotRead(); F.slots.splice(i, 1); F.drawn = false; sf.draw(); },
    loc: function () { var t = $('sLocT').value; $('sfAddrBox').hidden = t === 'online'; if (t === 'online' && !$('sLoc').value.trim()) $('sLoc').value = 'Online'; },
    com: function () { var s = $('sComSel').value, o = s === 'other'; $('sfComBox').hidden = !o; $('sCom').value = o ? (parseInt($('sfComMin').value, 10) || 0) : +s; if (o && document.activeElement === $('sComSel')) $('sfComMin').focus(); alarmPreview(); sums(); },
    al: function (b) { if (b.disabled) return; var on = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', on); b.querySelector('.sftr').classList.toggle('on', on); if (b.id === 'sfAs' && $('stOns')) $('stOns').checked = on; alarmPreview(); },
    ph: function () { var n = natPhone($('sfPh').value), d = n.replace(/\D/g, ''); F.phoneDirty = F.phoneDirty || document.activeElement === $('sfPh'); $('sfPhH').textContent = /^\+/.test(n) ? 'Kept as typed (not a Malaysian number).' : d.length >= 8 ? 'WhatsApp ready: +60' + d : 'Saved as +60 followed by the number.'; },
    phFix: function () { var n = natPhone($('sfPh').value); if (n !== $('sfPh').value) $('sfPh').value = n; F.phoneDirty = true; sf.ph(); },
    cyc: function (v, b) { sf.segPick(b); $('sPay').value = v === 'Weekly' ? 'w' : 'm'; sums(); },
    rmFix: function (i) { var n = +i.value; if (n > 0) i.value = n.toFixed(2); },
    grow: function (t) { if (!t) return; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 320) + 'px'; }
  };

  /* ---------- the alarm switches go into alarmCfg (commute and class end: off only when switched off) ---------- */
  var ar0 = window.stAlRead;
  window.stAlRead = function () {
    var js = ar0 ? ar0() : '', o = {}; try { o = js ? JSON.parse(js) : {}; } catch (e) { o = {}; }
    if ($('sfForm')) {
      [['c', 'sfAc'], ['e', 'sfAe']].forEach(function (x) { var b = $(x[1]); if (!b) return; if (b.getAttribute('aria-checked') === 'true') { if (o[x[0]]) { delete o[x[0]].on; if (!Object.keys(o[x[0]]).length) delete o[x[0]]; } } else { o[x[0]] = Object.assign(o[x[0]] || {}, { on: false }); } });
    }
    return Object.keys(o).length ? JSON.stringify(o) : '';
  };

  /* ---------- Save: new-field checks, then the existing saveStudent (unchanged rules and connectors), then the new fields ---------- */
  var save0 = window.saveStudent;
  window.saveStudent = function (id) {
    if (!$('sfForm') || !F) return save0.apply(this, arguments);
    document.querySelectorAll('#sfForm details.sfcard').forEach(function (d) { d.open = true; });   // so every red field can be seen
    slotRead(); subSync();
    if ($('sfGq') && F.group && !F.groups.length && $('sfGq').value.trim()) sf.gadd($('sfGq').value);   // a typed group name counts as creating it
    var def = +$('sHrs').value || 1, seen = {}, rules = [];
    document.querySelectorAll('#sTimes .sfslot').forEach(function (r) {
      var w = F.slots[+r.dataset.i], t = r.querySelector('.dayt');
      if (seen[w.day]) rules.push([r.querySelector('.sfday'), true, 'There is already a ' + w.day + ' class. One class per day: pick another day or remove this slot.']); seen[w.day] = 1;
      if (w.start && !isTime(w.start)) rules.push([t, true, 'Enter the ' + w.day + ' start time as HH:MM in 24-hour time, for example 16:30.']);
    });
    var cmo = $('sComSel').value === 'other', cmv = $('sfComMin').value.trim();
    rules.push(['sfComMin', cmo && !(/^\d{1,3}$/.test(cmv) && +cmv > 0 && +cmv <= 600), 'Enter the commute in minutes, from 1 to 600.']);
    var cr = $('sCurRate'), ce = $('sCurEff'), rv = cr ? cr.value.trim() : '', ev = ce ? ce.value.trim() : '', eIso = ev ? parseDMY(ev) : '', v = F.v;
    var rChanged = !!cr && (rv !== (v.rate == null ? '' : v.rate.toFixed(2)) || ev !== (v.rateFrom ? dmy(v.rateFrom) : '')) && !(rv === '' && ev === '');
    if (rChanged) { rules.push([cr, !(+rv > 0), 'Enter the new hourly rate.']); rules.push([ce, !eIso, 'Enter the start date as DD/MM/YY, for example 01/12/26.']); }
    if (rules.some(function (r) { return r[1]; }) && !formCheck(rules)) return;
    var trOn = $('sfTr').getAttribute('aria-checked') === 'true';
    if (!trOn) $('sTrial').value = ''; else if (!$('sTrial').value.trim()) { var sv = $('sFrom').value.trim(); $('sTrial').value = sv || dmy(v.start || todayISO()); }   // trial without a date = the first class
    $('sPhone').value = F.phoneDirty ? fullPhone($('sfPh').value) : F.phone0;   // an untouched number is saved exactly as before
    var go = function () {
      var nid = id || window._stId, st0 = id ? S.students.filter(function (x) { return x.id === id; })[0] : null;
      var oldT = st0 ? parseTm(st0) : {}, oldH = st0 ? st0.defaultHours : 1, dhOld = JSON.stringify((dhMap()[nid]) || {});
      save0.call(window, id);
      if ($('drawer').classList.contains('show')) return;   // the existing checks stopped the save
      var dh = {}; F.slots.forEach(function (w) { if (w.f !== '__split' && w.dur && w.dur !== def) dh[w.day] = w.dur; });
      if (st0 && JSON.stringify(dh) !== dhOld) pushTmHist(nid, oldT, oldH, oldT, oldH, true);   // keeps the old durations for past classes
      keyMap('_dh', nid, dh);
      var lt = $('sLocT').value; keyMap('_lt', nid, lt === guessLt($('sLoc').value) ? '' : lt);
      if (rChanged && +rv > 0 && eIso) { S.rates = S.rates.filter(function (r) { return !(r.studentId === nid && r.effectiveFrom === eIso); }); S.rates.push({ studentId: nid, effectiveFrom: eIso, rate: +rv }); op('addRate', { studentId: nid, effectiveFrom: eIso, rate: +rv }); }
      stash(); render();
    };
    if (!rChanged) { go(); return; }
    var old = rateFor(id, eIso);
    confirmBox('Confirm rate change', '<div><b>' + esc($('sName').value.trim()) + '</b>: ' + (old == null ? 'new rate' : rm(old) + ' \u2192 ') + ' <b>' + rm(+rv) + '/hr</b></div><div style="margin:8px 0">Starts on <b class="mono">' + dmy(eIso) + '</b> (DD/MM/YY)</div><div class="sub">' + (v.rateFrom && eIso === v.rateFrom ? 'Same start date as the current rate: this corrects it. Nothing is added to the rate history.' : 'Lessons before ' + dmy(eIso) + ' keep their rate. ' + (v.rate != null && eIso > v.rateFrom ? rm(v.rate) + ' moves to the rate history.' : '')) + '</div>', 'Save student').then(function (ok) { if (ok) go(); });
  };

  /* the wide page is only for this form */
  var od = window.openDrawer; window.openDrawer = function () { $('drawer').classList.remove('sfwide'); F = null; return od.apply(this, arguments); };
})();
