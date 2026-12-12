/* Exams tab + widgets (exam list / calendar / countdown, planner day / week).
   Exams are saved in the Exams sheet and removed 14 days after their date. */
(function () {
  'use strict';
  var LEVELS = ['A2', 'AS', 'IGCSE', 'School'];   // alphabetical
  var BOARDS = ['AQA', 'CIE', 'Edexcel', 'IB', 'OCR', 'Oxford AQA', 'School'];
  var KEEP_DAYS = 14;
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], WDF = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  ui.ex = ui.ex || { lvl: '', sid: '', q: '', qOpen: false, view: 'list', cal: '' };
  CRUMB.exams = 'Exams';

  function pad(n) { return ('0' + n).slice(-2); }
  function isoOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function dOf(iso) { return new Date(iso + 'T12:00:00'); }
  function addDays(iso, n) { var d = dOf(iso); d.setDate(d.getDate() + n); return isoOf(d); }
  function diffDays(a, b) { return Math.round((dOf(b) - dOf(a)) / 86400000); }
  function ddmy(iso) { return iso.slice(8) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4); }
  function stuOf(id) { return (S.students || []).filter(function (x) { return x.id === id; })[0]; }
  function takers(e) { var l = window.examTakers ? examTakers(e) : [e.studentId]; return l.map(stuName).filter(Boolean).join(', '); }
  function stuName(id) { if (!id) return ''; var s = stuOf(id); return s ? s.name : '(deleted student)'; }
  function examName(e) { return [e.board, e.level, e.subject].filter(Boolean).join(' '); }
  function session(t) { if (!t) return ''; var h = +String(t).slice(0, 2); return h < 12 ? 'AM' : h < 18 ? 'PM' : 'EV'; }
  function joinDot(a) { return a.filter(Boolean).join(' · '); }
  function lvlColor(l) { var y = (window.SYL || []).filter(function (x) { return x.k === l; })[0]; return y ? y.c : '#6B7B7E'; }
  function endHM(t, h) { if (!t) return ''; var a = t.split(':'), m = (+a[0]) * 60 + (+a[1]) + Math.round((+h || 0) * 60); return pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60); }

  /* ---- data ---- */
  window.examsAll = function () {
    var cut = addDays(todayISO(), -KEEP_DAYS);
    return (S.exams || []).filter(function (e) { return e.date && String(e.date) >= cut; })
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.time || '') < String(b.time || '') ? -1 : 1; });
  };
  function filtered(opts) {
    var f = ui.ex, q = (f.q || '').trim().toLowerCase();
    return examsAll().filter(function (e) {
      if (f.lvl && e.level !== f.lvl) return false;
      if (f.sid && (window.examTakers ? examTakers(e) : [e.studentId]).indexOf(f.sid) < 0) return false;
      if (q && (e.subject + ' ' + e.paper + ' ' + takers(e) + ' ' + e.level + ' ' + (e.board || '') + ' ' + (e.venue || '') + ' ' + (e.note || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function whenLabel(e) {
    var n = diffDays(todayISO(), e.date);
    if (n === 0) return 'Today';
    if (n === 1) return 'Tomorrow';
    if (n > 1) return 'in ' + n + ' days';
    return Math.abs(n) + (n === -1 ? ' day ago' : ' days ago');
  }
  function startMs(e) { return new Date(e.date + 'T' + (e.time || '09:00') + ':00').getTime(); }

  /* ---- page ---- */
  function filterBar() {
    var f = ui.ex;
    return fIcon('', !!(f.lvl || f.sid), 'Filter exams').replace('</span>', '<button type="button" onclick="exFilter()" aria-label="Filter exams" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;border:0;background:none"></button></span>');
  }
  /* one filter icon: level and student are chosen together */
  window.exFilter = function () {
    var f = ui.ex;
    var lv = '<select id="exfL"><option value="">All levels</option>' + LEVELS.map(function (l) { return '<option' + (f.lvl === l ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select>';
    var st = '<select id="exfS"><option value="">All students</option>' + (S.students || []).slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (s) { return '<option value="' + s.id + '"' + (f.sid === s.id ? ' selected' : '') + '>' + esc(s.name) + '</option>'; }).join('') + '</select>';
    openDrawer('Filter exams', '<label>Level</label>' + lv + '<label style="margin-top:12px">Students</label>' + st,
      '<button class="btn" onclick="exFilterGo(1)">Clear</button><span style="flex:1"></span><button class="btn pri" onclick="exFilterGo()">Apply</button>');
  };
  window.exFilterGo = function (clear) {
    ui.ex.lvl = clear ? '' : ($('exfL') || {}).value || ''; ui.ex.sid = clear ? '' : ($('exfS') || {}).value || ''; ui.ex.day = ''; closeDrawer(); render();
  };
  /* "+" (phone): a short press adds an exam, a long press adds the exams widget to the dashboard */
  var plusT = null, plusLong = false;
  window.exPlusD = function () { plusLong = false; clearTimeout(plusT); plusT = setTimeout(function () { plusLong = true; if (navigator.vibrate) try { navigator.vibrate(30); } catch (e) {} wgPicker('exams'); }, 550); };
  window.exPlusC = function () { clearTimeout(plusT); };
  window.exPlusK = function () { clearTimeout(plusT); if (plusLong) { plusLong = false; return; } examForm(); };
  var SEARCH_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';

  PAGES.exams = function () {
    var f = ui.ex, v = f.view;
    var head = '<div class="head exh"><h1>Exams</h1><div class="seg">'
      + [['list', 'List'], ['cal', 'Calendar'], ['count', 'Countdown']].map(function (x) { return '<button class="' + (v === x[0] ? 'on' : '') + '" onclick="exSet(\'view\',\'' + x[0] + '\')">' + x[1] + '</button>'; }).join('')
      + '</div><button class="btn only-d" aria-label="Search" title="Search" onclick="exSearch()">' + SEARCH_SVG + '</button>' + filterBar()
      + '<button class="btn only-d" onclick="wgPicker(\'exams\')">+ Add widget</button><button class="btn pri only-d" onclick="examForm()">+ Add exam</button>'
      + '<button class="btn pri only-m explus" aria-label="Add exam (hold to add as a dashboard widget)" title="Tap: add exam. Hold: add as dashboard widget" onpointerdown="exPlusD()" onpointerup="exPlusC()" onpointerleave="exPlusC()" onpointercancel="exPlusC()" oncontextmenu="return false" onclick="exPlusK()">+</button></div>';
    var phone = window.matchMedia && matchMedia('(max-width:720px)').matches;   // on a phone the search box is always shown
    var search = (f.qOpen || phone) ? '<div class="exq" style="margin:8px 0"><input id="exQ" type="search" placeholder="Search subject, paper, student, level…" value="' + esc(f.q) + '" oninput="exQ(this.value)" style="width:100%">' + (phone ? SEARCH_SVG : '') + '</div>' : '';
    var body = v === 'cal' ? calView() : v === 'count' ? countView() : listView();
    return head + search + '<div id="exBody">' + body + '</div><div class="hint" style="margin-top:10px">Exams are removed automatically 2 weeks after their date.</div>';
  };

  function row(e, opts) {
    opts = opts || {};
    var n = diffDays(todayISO(), e.date), past = n < 0;
    var t = e.time ? e.time + (e.hours ? '–' + endHM(e.time, e.hours) : '') : 'time not set';
    return '<div class="trow" style="cursor:pointer;' + (past ? 'opacity:.6' : '') + '" onclick="examForm(\'' + e.id + '\')">'
      + '<div style="min-width:78px"><b>' + WD[dOf(e.date).getDay()] + ' ' + e.date.slice(8) + '/' + e.date.slice(5, 7) + '</b><div class="sub">' + t + '</div></div>'
      + '<div style="flex:1;min-width:0"><div style="font-weight:600;word-break:break-word">' + esc(e.subject) + (e.paper ? ' · ' + esc(e.paper) : '') + '</div><div class="sub">' + esc(joinDot([e.board, takers(e), e.venue, e.note])) + '</div></div>'
      + '<div style="text-align:right"><span class="badge" style="background:' + lvlColor(e.level) + ';color:#fff">' + esc(e.level) + '</span><div class="sub">' + whenLabel(e) + '</div></div></div>';
  }
  function listView() {
    var l = filtered();
    if (!l.length) return '<div class="card" style="margin-top:10px"><div class="sub">' + ((S.exams || []).length ? 'No exams match the filters or search.' : 'No exams yet. Tap “+ Add exam”.') + '</div></div>';
    var out = '', last = '';
    l.forEach(function (e) {
      var m = e.date.slice(0, 7);
      if (m !== last) { last = m; out += '<div style="margin:14px 0 4px;font-weight:600;color:var(--tx)">' + MONTHS[+m.slice(5) - 1] + ' ' + m.slice(0, 4) + '</div>'; }
      out += row(e);
    });
    return '<div class="card" style="margin-top:10px;padding-top:4px">' + out + '</div>';
  }

  /* month grid shared by the page and the widget */
  function monthGrid(ym, list, onDay) {
    var first = dOf(ym + '-01'), lead = (first.getDay() + 6) % 7, days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), by = {};
    list.forEach(function (e) { (by[e.date] = by[e.date] || []).push(e); });
    var h = '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px;text-align:center">' + ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(function (x) { return '<div class="sub">' + x + '</div>'; }).join('');
    for (var i = 0; i < lead; i++) h += '<div></div>';
    for (var d = 1; d <= days; d++) {
      var iso = ym + '-' + pad(d), n = (by[iso] || []).length, today = iso === todayISO();
      h += '<div ' + (onDay && n ? 'style="cursor:pointer;' : 'style="') + 'padding:6px 0;border-radius:8px;' + (n ? 'background:#B8481B;color:#fff;font-weight:600;' : '') + (today && !n ? 'outline:2px solid #0F4C5C;' : '') + '"' + (onDay && n ? ' onclick="' + onDay + '(\'' + iso + '\')"' : '') + '>' + d + (n > 1 ? '<sup style="font-size:12px">' + n + '</sup>' : '') + '</div>';
    }
    return h + '</div>';
  }
  function calView() {
    var f = ui.ex, ym = f.cal || todayISO().slice(0, 7), l = filtered(), sel = f.day;
    var prev = isoOf(new Date(+ym.slice(0, 4), +ym.slice(5) - 2, 1)).slice(0, 7), next = isoOf(new Date(+ym.slice(0, 4), +ym.slice(5), 1)).slice(0, 7);
    var inMonth = l.filter(function (e) { return e.date.slice(0, 7) === ym; });
    return '<div class="card" style="margin-top:10px;max-width:520px"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px"><button class="btn sm" onclick="exSet(\'cal\',\'' + prev + '\')">‹</button><b>' + MONTHS[+ym.slice(5) - 1] + ' ' + ym.slice(0, 4) + '</b><button class="btn sm" onclick="exSet(\'cal\',\'' + next + '\')">›</button></div>'
      + monthGrid(ym, l, 'exDay') + '</div>'
      + '<div class="card" style="margin-top:10px;padding-top:4px">' + (inMonth.length ? inMonth.filter(function (e) { return !sel || e.date === sel; }).map(function (e) { return row(e); }).join('') + (sel ? '<div style="padding:8px 0"><button class="btn sm" onclick="exDay(\'\')">Show the whole month</button></div>' : '') : '<div class="sub" style="padding:10px 0">No exams in this month.</div>') + '</div>';
  }
  window.exDay = function (iso) { ui.ex.day = iso; render(); };

  /* countdown: big live timer to the next exam, then days left for the others */
  function parts(ms) {
    if (ms < 0) ms = 0; var s = Math.floor(ms / 1000);
    return { d: Math.floor(s / 86400), h: Math.floor(s % 86400 / 3600), m: Math.floor(s % 3600 / 60), s: s % 60 };
  }
  function cdBox(p, big) {
    var c = function (v, l) { return '<div style="text-align:center;min-width:' + (big ? 70 : 46) + 'px"><div style="font-size:' + (big ? 40 : 24) + 'px;font-weight:600;line-height:1.1" data-cd="' + l + '">' + (l === 'd' ? v : pad(v)) + '</div><div class="sub">' + { d: 'days', h: 'hours', m: 'mins', s: 'secs' }[l] + '</div></div>'; };
    return '<div style="display:flex;gap:' + (big ? 14 : 8) + 'px;justify-content:center;flex-wrap:wrap">' + c(p.d, 'd') + c(p.h, 'h') + c(p.m, 'm') + c(p.s, 's') + '</div>';
  }
  function daysLeftN(e) { return Math.max(0, diffDays(todayISO(), e.date)); }
  function daysLeft(e) { return daysLeftN(e) === 0 ? 'Today' : daysLeftN(e); }
  function upcoming(list) { var now = Date.now(); return list.filter(function (e) { return startMs(e) + (e.hours ? e.hours * 3600000 : 3600000) > now; }); }
  function countView() {
    var l = upcoming(filtered());
    if (!l.length) return '<div class="card" style="margin-top:10px"><div class="sub">No upcoming exams' + (ui.ex.lvl || ui.ex.sid || ui.ex.q ? ' for these filters' : '') + '.</div></div>';
    var n = l[0];
    return '<div class="card" style="margin-top:10px;text-align:center;padding:22px 14px"><div class="sub">Next exam</div><div style="font-size:20px;font-weight:600;margin:4px 0">' + esc(n.subject) + (n.paper ? ' · ' + esc(n.paper) : '') + '</div>'
      + '<div class="sub" style="margin-bottom:14px">' + esc(joinDot([n.board, takers(n), n.level, ddmy(n.date) + (n.time ? ' ' + n.time : '')])) + '</div><div id="exCd" data-at="' + startMs(n) + '">' + cdBox(parts(startMs(n) - Date.now()), true) + '</div></div>'
      + (l.length > 1 ? '<div class="card" style="margin-top:10px;padding-top:4px">' + l.slice(1).map(function (e) { return row(e); }).join('') + '</div>' : '');
  }
  function tick() {
    document.querySelectorAll('[data-at]').forEach(function (box) {
      var p = parts(+box.dataset.at - Date.now());
      ['d', 'h', 'm', 's'].forEach(function (k) { var el = box.querySelector('[data-cd="' + k + '"]'); if (el) el.textContent = k === 'd' ? p.d : pad(p[k]); });
    });
  }
  setInterval(tick, 1000);

  window.exSet = function (k, v) { ui.ex[k] = v; if (k !== 'day') ui.ex.day = ''; render(); };
  window.exSearch = function () { ui.ex.qOpen = !ui.ex.qOpen; if (!ui.ex.qOpen) ui.ex.q = ''; render(); if (ui.ex.qOpen) setTimeout(function () { var q = $('exQ'); if (q) q.focus(); }, 50); };
  window.exQ = function (v) { ui.ex.q = v; var b = $('exBody'); if (b) { var vw = ui.ex.view; b.innerHTML = vw === 'cal' ? calView() : vw === 'count' ? countView() : listView(); } };

  /* ---- add / edit ---- */
  window.examForm = function (id) {
    var e = id ? (S.exams || []).filter(function (x) { return x.id === id; })[0] : null; e = e || {};
    var sts = (S.students || []).filter(function (s) { return typeof stState !== 'function' || stState(s) === 'active' || s.id === e.studentId; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    var sel = e.studentId || ui.ex.sid || '';
    var html = '<div class="row2"><div><label>Student (optional)</label><select id="xS" onchange="examAuto()"><option value="">No student</option>' + sts.map(function (s) { return '<option value="' + s.id + '"' + (s.id === sel ? ' selected' : '') + '>' + esc(s.name) + '</option>'; }).join('') + '</select></div>'
      + '<div><label>Exam board</label><input id="xB" list="xBl" value="' + esc(e.board || '') + '" placeholder="e.g. CIE"><datalist id="xBl">' + BOARDS.map(function (b) { return '<option value="' + b + '">'; }).join('') + '</datalist></div></div>'
      + '<div class="row2"><div><label>Level</label><select id="xL">' + LEVELS.map(function (l) { return '<option' + ((e.level || 'IGCSE') === l ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select></div>'
      + '<div><label>Subject</label><input id="xJ" list="xJl" value="' + esc(e.subject || '') + '" placeholder="e.g. Mathematics"><datalist id="xJl"></datalist></div></div>'
      + '<div class="row2"><div><label>Paper</label><input id="xP" value="' + esc(e.paper || '') + '" placeholder="e.g. Paper 21"></div><div><label>Venue</label><input id="xV" value="' + esc(e.venue || '') + '"></div></div>'
      + '<div class="row2"><div><label>Date</label><input id="xD" type="date" value="' + esc(e.date || ui.ex.day || '') + '"></div><div><label>Start time (optional)</label><input id="xT" type="time" value="' + esc(e.time || '') + '"></div></div>'
      + '<div class="row2"><div><label>Length in hours (optional)</label><input id="xH" type="number" step="0.25" min="0" value="' + esc(e.hours || '') + '" placeholder="e.g. 1.5"></div><div></div></div>'
      + '<label>Note</label><textarea id="xN" maxlength="300" style="min-height:60px">' + esc(e.note || '') + '</textarea>';
    openDrawer(id ? 'Edit exam' : 'Add exam', html, (id ? '<button class="btn dng" onclick="examDel(\'' + id + '\')">Delete</button>' : '') + '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="examSave(\'' + (id || '') + '\')">Save</button>');
    examAuto(true);
  };
  window.examAuto = function (keep) {
    var s = stuOf($('xS').value), dl = $('xJl'); if (!dl) return;
    var subs = s && typeof subjects === 'function' ? subjects(s) : [];
    dl.innerHTML = subs.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('');
    if (s && !keep && LEVELS.indexOf(s.syllabus) >= 0) $('xL').value = s.syllabus;
    if (s && !keep && !$('xB').value && /igcse|as|a2/i.test(s.syllabus || '')) $('xB').value = 'CIE';
    if (s && !keep && !$('xJ').value && subs.length === 1) $('xJ').value = subs[0];
  };
  window.examSave = function (id) {
    var o = { id: id || uid(), studentId: $('xS').value, level: $('xL').value, subject: $('xJ').value.trim(), paper: $('xP').value.trim(), date: $('xD').value, time: $('xT').value, hours: +$('xH').value || '', venue: $('xV').value.trim(), note: $('xN').value.trim(), board: $('xB').value.trim() };
    if (!o.subject) { toast('Enter the subject.', true); return; }
    if (!o.date) { toast('Choose the date.', true); return; }
    S.exams = S.exams || [];
    var i = S.exams.findIndex(function (x) { return x.id === o.id; }); if (i < 0) S.exams.push(o); else S.exams[i] = o;
    op('saveExam', o); stash(); closeDrawer(); toast('Exam saved'); render();
  };
  window.examDel = function (id) {
    confirmBox('Delete this exam?', '<div class="sub">It is removed from the list and the widgets.</div>', 'Delete').then(function (ok) {
      if (!ok) return; S.exams = (S.exams || []).filter(function (x) { return x.id !== id; }); op('deleteExam', { id: id }); stash(); closeDrawer(); render();
    });
  };

  /* ================= widgets ================= */
  var WG = {
    exlist: { name: 'Exams: list', sub: 'The next exams', page: 'exams' },
    excal: { name: 'Exams: calendar', sub: 'A month with the exam days marked', page: 'exams' },
    excount: { name: 'Exams: countdown', sub: 'Time left to the next exam', page: 'exams' },
    pday: { name: 'Planner: daily list', sub: 'Today’s events', page: 'planner' },
    pweek: { name: 'Planner: weekly list', sub: 'This week, day by day', page: 'planner' }
  };
  function wgGet() { try { return (JSON.parse(localStorage.getItem('sd_wg') || '[]') || []).filter(function (k) { return WG[k]; }); } catch (e) { return []; } }
  function wgSet(a) { try { localStorage.setItem('sd_wg', JSON.stringify(a)); } catch (e) {} }
  window.wgToggle = function (k) { var a = wgGet(), i = a.indexOf(k); if (i < 0) a.push(k); else a.splice(i, 1); wgSet(a); wgPicker(); if (ui.page === 'dashboard') render(); };
  window.wgPicker = function (from) {
    var a = wgGet(), ex = from === 'exams';
    var keys = Object.keys(WG).filter(function (k) { return !ex || WG[k].page === 'exams'; });
    var html = '<div class="hint">Widgets show on your Dashboard' + (window.AndroidAlarm ? ' and can also be put on the Android home screen: touch and hold an empty spot on the home screen, choose Widgets, then Student Desk.' : '. On the Android app they can also go on the phone’s home screen.') + '</div>'
      + keys.map(function (k) { var on = a.indexOf(k) >= 0; return '<div class="trow"><div style="flex:1"><b>' + WG[k].name + '</b><div class="sub">' + WG[k].sub + '</div></div><button class="btn sm' + (on ? ' pri' : '') + '" onclick="wgToggle(\'' + k + '\')">' + (on ? 'Added' : '+') + '</button></div>'; }).join('');
    openDrawer('Widgets', html, '<span style="flex:1"></span><button class="btn pri" onclick="closeDrawer()">Done</button>');
  };
  /* settings for each widget: background, opacity, colours, text size, size, and (planner lists) which parts of a line to show */
  var DEF = { title: '', bg: 1, op: 100, col: 'auto', fs: 1, w: 0, h: 0, end: 1, sub: 1, syl: 1 };
  function wgCfg(k) { var o = {}; try { o = (JSON.parse(localStorage.getItem('sd_wgs') || '{}') || {})[k] || {}; } catch (e) {} var r = {}; Object.keys(DEF).forEach(function (x) { r[x] = o[x] === undefined ? DEF[x] : o[x]; }); if (k === 'excount' && o.bg === undefined) r.bg = 0; return r; }
  function wgCfgSet(k, part) { var all = {}; try { all = JSON.parse(localStorage.getItem('sd_wgs') || '{}') || {}; } catch (e) {} all[k] = Object.assign({}, all[k] || {}, part); try { localStorage.setItem('sd_wgs', JSON.stringify(all)); } catch (e) {} }
  function wgStyle(c) {
    var base = c.col === 'dark' ? '23,23,23' : '255,255,255', a = (c.op / 100).toFixed(2), st = '';
    st += c.bg ? 'background:rgba(' + base + ',' + a + ');' : 'background:transparent;box-shadow:none;border-color:transparent;';
    if (c.col === 'dark') st += 'color:#f3f3f3;'; else if (c.col === 'light') st += 'color:#12343B;';
    st += 'font-size:' + [12, 14, 17][c.fs] + 'px;';
    st += c.w ? 'width:' + c.w + 'px;' : 'min-width:250px;flex:1 1 290px;max-width:420px;';
    if (c.h) st += 'height:' + c.h + 'px;';
    return st + 'resize:both;overflow:auto;';
  }
  function wgCard(k, body, goto) {
    var c = wgCfg(k);
    return '<div class="card wgc" data-wk="' + k + '" style="' + wgStyle(c) + '"><div style="display:flex;align-items:center;gap:6px;margin-bottom:8px"><b style="flex:1;cursor:pointer" onclick="go(\'' + goto + '\')">' + esc(c.title || WG[k].name) + '</b><button class="btn sm" aria-label="Settings" title="Settings" onclick="wgSettings(\'' + k + '\')">' + SDI.gear + '</button><button class="btn sm" aria-label="Remove widget" title="Remove" onclick="wgToggle(\'' + k + '\')">×</button></div>' + body + '</div>';
  }
  /* a card dragged to a new size by its corner keeps that size */
  function saveSizes() {
    document.querySelectorAll('.wgc[data-touched]').forEach(function (el) {
      var w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight), moved = Math.abs(w - +el.dataset.w0) > 4 || Math.abs(h - +el.dataset.h0) > 4;
      delete el.dataset.touched; if (moved) wgCfgSet(el.dataset.wk, { w: w, h: h });
    });
  }
  document.addEventListener('pointerdown', function (e) {
    var el = e.target.closest && e.target.closest('.wgc'); if (!el) return;
    var r = el.getBoundingClientRect();
    if (e.clientX > r.right - 24 && e.clientY > r.bottom - 24) { el.dataset.touched = '1'; el.dataset.w0 = el.offsetWidth; el.dataset.h0 = el.offsetHeight; }
  });
  document.addEventListener('pointerup', function () { setTimeout(saveSizes, 80); });
  window.wgSettings = function (k) {
    var c = wgCfg(k), planner = WG[k].page === 'planner', opt = function (v, cur, t) { return '<option value="' + v + '"' + (String(cur) === String(v) ? ' selected' : '') + '>' + t + '</option>'; };
    var html = '<label>Title</label><input id="wT" value="' + esc(c.title) + '" placeholder="' + esc(WG[k].name) + '" oninput="wgApply(\'' + k + '\')"><div class="row2"><div><label>Background</label><select id="wB" onchange="wgApply(\'' + k + '\')">' + opt(1, c.bg, 'On') + opt(0, c.bg, 'Off') + '</select></div>'
      + '<div><label>Colours</label><select id="wC" onchange="wgApply(\'' + k + '\')">' + opt('auto', c.col, 'Match the app') + opt('light', c.col, 'Light') + opt('dark', c.col, 'Dark') + '</select></div></div>'
      + '<label>Opacity: <span id="wOv">' + c.op + '%</span></label><input id="wO" type="range" min="0" max="100" step="5" value="' + c.op + '" oninput="wgApply(\'' + k + '\')">'
      + '<div class="row2"><div><label>Text size</label><select id="wF" onchange="wgApply(\'' + k + '\')">' + opt(0, c.fs, 'Small') + opt(1, c.fs, 'Medium') + opt(2, c.fs, 'Large') + '</select></div>'
      + '<div><label>Size</label><select id="wZ" onchange="wgApply(\'' + k + '\')">' + opt('0|0', (c.w || 0) + '|' + (c.h || 0), 'Automatic') + opt('260|0', (c.w || 0) + '|' + (c.h || 0), 'Narrow') + opt('420|0', (c.w || 0) + '|' + (c.h || 0), 'Wide') + opt('620|0', (c.w || 0) + '|' + (c.h || 0), 'Extra wide') + '</select></div></div>'
      + '<div class="hint">You can also drag the bottom-right corner of a widget to resize it.</div>'
      + (planner ? '<div style="margin-top:8px"><b>Show in each line</b></div><label style="display:flex;gap:8px;align-items:center;justify-content:flex-start;margin-top:6px"><input type="checkbox" style="width:auto;min-height:0;flex:none;margin:0" id="wE"' + (c.end ? ' checked' : '') + ' onchange="wgApply(\'' + k + '\')">Ending time</label>'
        + '<label style="display:flex;gap:8px;align-items:center;justify-content:flex-start;margin-top:6px"><input type="checkbox" style="width:auto;min-height:0;flex:none;margin:0" id="wS"' + (c.sub ? ' checked' : '') + ' onchange="wgApply(\'' + k + '\')">Subject</label>'
        + '<label style="display:flex;gap:8px;align-items:center;justify-content:flex-start;margin-top:6px"><input type="checkbox" style="width:auto;min-height:0;flex:none;margin:0" id="wY"' + (c.syl ? ' checked' : '') + ' onchange="wgApply(\'' + k + '\')">Syllabus</label>' : '');
    openDrawer(WG[k].name + ': settings', html, '<button class="btn" onclick="wgReset(\'' + k + '\')">Reset</button><span style="flex:1"></span><button class="btn pri" onclick="closeDrawer()">Done</button>');
  };
  window.wgApply = function (k) {
    var z = ($('wZ').value || '0|0').split('|');
    var part = { title: $('wT').value.trim().slice(0, 60), bg: +$('wB').value, col: $('wC').value, op: +$('wO').value, fs: +$('wF').value, w: +z[0], h: +z[1] };
    if ($('wE')) { part.end = $('wE').checked ? 1 : 0; part.sub = $('wS').checked ? 1 : 0; part.syl = $('wY').checked ? 1 : 0; }
    $('wOv').textContent = part.op + '%'; wgCfgSet(k, part); wgPush(); if (ui.page === 'dashboard') render();
  };
  window.wgReset = function (k) { var all = {}; try { all = JSON.parse(localStorage.getItem('sd_wgs') || '{}') || {}; } catch (e) {} delete all[k]; try { localStorage.setItem('sd_wgs', JSON.stringify(all)); } catch (e) {} closeDrawer(); wgPush(); if (ui.page === 'dashboard') render(); };
  function compactRow(e) {
    return '<div style="display:flex;gap:8px;padding:4px 0;cursor:pointer" onclick="go(\'exams\')"><b style="min-width:66px">' + WD[dOf(e.date).getDay()] + ' ' + e.date.slice(8) + '/' + e.date.slice(5, 7) + '</b><span style="flex:1;min-width:0;word-break:break-word">' + esc(e.subject) + (e.paper ? ' · ' + esc(e.paper) : '') + '<span class="sub"> · ' + esc(takers(e)) + ' · ' + esc(e.level) + '</span></span><span class="sub">' + whenLabel(e) + '</span></div>';
  }
  function dayItems(iso) {
    try {
      var f = ui.pc; ui.pc = '';
      var l = dayEvents(iso).filter(function (p) { return p.category !== 'commute' && p.category !== 'wake' && p.category !== 'shol' && !p.cancelled && !p.holiday; });
      ui.pc = f; return l;
    } catch (e) { return []; }
  }
  /* a planner line follows the timetable template:  {Starting time to Ending time} {Subject} {Student name} (Syllabus) */
  function lineInfo(p) {
    var st = stuOf(p.sid || p.studentId), o = { t: p.time || '', e: p.endTime || '', n: (p.title || '').slice(0, 80) };
    if (st) { o.c = 1; o.w = st.name; o.s = st.subject || ''; o.y = st.syllabus || ''; if (p.kind === 'extra') o.k = /replacement/i.test(p.title || '') ? 'R' : 'E'; }
    return o;
  }
  /* a group class is one line with the class name, not one line for each student */
  function dayInfos(iso) {
    var out = [], seen = {};
    dayItems(iso).forEach(function (p) {
      var st = p.kind === 'class' ? stuOf(p.sid || p.studentId) : null, g = '';
      if (st && window.slotParts && window.groupsOf && groupsOf(st).length) { var pt = slotParts(st, { date: iso }); if (pt.length === 1 && /^g:/.test(pt[0].v)) g = pt[0].v.slice(2); }
      if (!g) { out.push(lineInfo(p)); return; }
      var k = g.toLowerCase() + '|' + p.time; if (seen[k]) return; seen[k] = 1;
      out.push({ t: p.time || '', e: p.endTime || '', n: g, c: 2, g: g, y: st.syllabus || '' });
    });
    return out;
  }
  function lineText(o, c) {
    var time = o.t ? (o.e && c.end ? o.t + ' to ' + o.e : o.t) : '';
    var txt = o.c === 2 ? [o.g, c.syl ? o.y : ''].filter(Boolean).join(' ') : o.c ? [o.k ? '(' + o.k + ')' : '', c.sub ? o.s : '', o.w, c.syl && o.y ? '(' + o.y + ')' : ''].filter(Boolean).join(' ') : o.n;
    return (time ? time + '  ' : '') + txt;
  }
  function dayHead(iso) { return WDF[dOf(iso).getDay()] + ' ' + (+iso.slice(8)) + '/' + (+iso.slice(5, 7)); }
  function evLine(o, c) { return '<div style="padding:2px 0;word-break:break-word">' + esc(lineText(o, c)) + '</div>'; }
  function wgBody(k) {
    var l = upcoming(examsAll());
    if (k === 'exlist') {   // {Date} {AM/PM/EV} {Exam board} {Level} {Subject}, with an empty line after each date
      if (!l.length) return '<div class="sub">No upcoming exams.</div>';
      var out0 = '';
      l.slice(0, 25).forEach(function (e, i, a) {
        out0 += '<div style="padding:1px 0;cursor:pointer;word-break:break-word" onclick="go(\'exams\')">' + esc([ddmy(e.date), session(e.time), examName(e)].filter(Boolean).join(' ')) + '</div>';
        if (i === a.length - 1 || a[i + 1].date !== e.date) out0 += '<div style="height:1em"></div>';
      });
      return out0;
    }
    if (k === 'excal') { var ym = todayISO().slice(0, 7); return '<div style="max-width:300px"><div class="sub" style="margin-bottom:4px">' + MONTHS[+ym.slice(5) - 1] + ' ' + ym.slice(0, 4) + '</div>' + monthGrid(ym, examsAll(), '') + '</div>'; }
    if (k === 'excount') {   // a white circle with the days and a blue ring that fills as the exam gets closer
      if (!l.length) return '<div class="sub">No upcoming exams.</div>';
      var n = l[0], dl = daysLeftN(n), fr = Math.min(1, Math.max(0.02, dl / 30)), R = 52, C = 2 * Math.PI * R;
      return '<div style="text-align:center;cursor:pointer" onclick="go(\'exams\')"><svg viewBox="0 0 120 120" width="150" height="150"><circle cx="60" cy="60" r="' + R + '" fill="#fff" stroke="#c8c8c8" stroke-width="1.2"/>'
        + '<circle cx="60" cy="60" r="' + R + '" fill="none" stroke="#1B9AD6" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + (C * fr).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 60 60)"/>'
        + (dl === 0 ? '<text x="60" y="68" text-anchor="middle" font-size="24" font-weight="700" fill="#111">Today</text>'
          : '<text x="60" y="68" text-anchor="middle" font-size="' + (String(dl).length >= 3 ? 34 : 44) + '" fill="#111">' + dl + '</text><text x="60" y="88" text-anchor="middle" font-size="12" fill="#111">' + (dl === 1 ? 'Day' : 'Days') + '</text>')
        + '</svg><div style="font-weight:600;margin-top:2px;word-break:break-word">' + esc(examName(n)) + '</div></div>';
    }
    if (k === 'pday') { var t = todayISO(), it = dayInfos(t), c0 = wgCfg(k); return '<div style="font-weight:600;margin-bottom:2px">' + dayHead(t) + '</div>' + (it.length ? it.map(function (p) { return evLine(p, c0); }).join('') : '<div class="sub">Nothing planned today.</div>'); }
    if (k === 'pweek') {
      var t0 = todayISO(), dow = (dOf(t0).getDay() + 6) % 7, ws = addDays(t0, -dow + 7 * (window._wgWk ? 1 : 0)), out = '<div class="sub" style="display:flex;align-items:center;gap:6px;margin-bottom:4px"><b style="color:var(--teal)">' + (window._wgWk ? 'Next week' : 'This week') + '</b><button class="btn sm" style="padding:0 8px;font-size:16px;line-height:1.2" aria-label="' + (window._wgWk ? 'Back to this week' : 'Next week') + '" onclick="wgWeek()">' + (window._wgWk ? '‹' : '›') + '</button></div>';
      var c1 = wgCfg(k); for (var i = 0; i < 7; i++) { var iso = addDays(ws, i), it2 = dayInfos(iso); out += '<div><b' + (iso === t0 ? ' style="color:#B8481B"' : '') + '>' + dayHead(iso) + '</b>' + (it2.length ? it2.map(function (p) { return evLine(p, c1); }).join('') : '<div class="sub">Free</div>') + '</div><div style="height:1em"></div>'; }
      return out;
    }
    return '';
  }
  window.wgWeek = function () { window._wgWk = window._wgWk ? 0 : 1; render(); };
  function wgHtml() {
    var a = wgGet();
    var head = '<div style="display:flex;align-items:center;gap:8px;margin:18px 0 8px"><h2 style="margin:0;font-size:16px;flex:1">Widgets</h2><button class="btn sm" onclick="wgPicker()">+ Add widget</button></div>';
    if (!a.length) return head + '<div class="sub">Add exam and planner widgets here.</div>';
    return head + '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start">' + a.map(function (k) { return wgCard(k, wgBody(k), WG[k].page); }).join('') + '</div>';
  }
  var dashPrev = PAGES.dashboard;
  PAGES.dashboard = function () { return dashPrev() + '<div class="wgrow" style="clear:both;position:relative">' + wgHtml() + '</div>'; };

  /* the Dashboard blocks can be moved around, so keep the widgets below the lowest block */
  function fixWg() {
    var d = document.querySelector('.dash'), w = document.querySelector('.wgrow'); if (!d || !w) return;
    w.style.marginTop = '0';
    var maxB = 0; d.querySelectorAll('[data-d], .head').forEach(function (el) { var r = el.getBoundingClientRect(); if (r.height && r.bottom > maxB) maxB = r.bottom; });
    var dB = d.getBoundingClientRect().bottom;
    if (maxB > dB) w.style.marginTop = Math.ceil(maxB - dB + 16) + 'px';
  }
  var render0 = window.render;
  window.render = function () { var r = render0.apply(this, arguments); setTimeout(fixWg, 0); setTimeout(fixWg, 400); try { if (window.wgPush) window.wgPush(); } catch (e) {} return r; };
  window.addEventListener('resize', function () { setTimeout(fixWg, 100); });

  /* ---- sidebar tab ---- */
  (function addNav() {
    var pl = document.querySelector('.nav[data-p="planner"]'); if (!pl || document.querySelector('.nav[data-p="exams"]')) return;
    var b = document.createElement('button'); b.className = 'nav'; b.dataset.p = 'exams';
    b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/></svg><span>Exams</span>';
    b.onclick = function () { go('exams'); };
    pl.parentNode.insertBefore(b, pl.nextSibling);
  })();

  /* ---- Android home-screen widgets: send the data they show ---- */
  var lastW = '';
  var pushT = 0;
  window.wgPush = function () {   // runs right after any change, online or not (a short wait lets a burst of taps count once)
    if (!window.AndroidAlarm || !AndroidAlarm.setWidgetData) return;
    clearTimeout(pushT); pushT = setTimeout(doPush, 250);
  };
  function doPush() {
    try {
      var t0 = todayISO(), days = {}, i;
      for (i = 0; i < 35; i++) { var iso = addDays(t0, i - ((dOf(t0).getDay() + 6) % 7)); days[iso] = dayInfos(iso); }
      var ex = examsAll().map(function (e) { return { i: e.id, d: e.date, t: e.time || '', s: e.subject, b: e.board || '', p: e.paper || '', w: takers(e), l: e.level, h: +e.hours || 0 }; });
      var td = window.todoWidget ? window.todoWidget() : [];
      var js = JSON.stringify({ at: t0, ex: ex, days: days, td: td });
      if (js === lastW) return; lastW = js; AndroidAlarm.setWidgetData(js);
    } catch (e) {}
  }
  var ns0 = window.nativeSync;
  window.nativeSync = function () { try { if (ns0) ns0(); } catch (e) {} window.wgPush(); };
  setInterval(function () { if (window.S && S.students) window.wgPush(); }, 600000);
})();
