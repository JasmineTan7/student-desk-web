/* Page layout: Settings keeps only App version, This device and AI API keys.
   Billing gets an Edit bill message button (bank details + billing messages). The Planner gets "+ Add to planner" and a gear (Alarm / Message Templates). */
(function () {
  'use strict';
  var allSettings = PAGES.settings;
  var KEYS = [['appver', /^App version/], ['head', /^Settings$/], ['bank', /^Bank details/], ['device', /^This device/], ['alarms', /^Alarms on this device/], ['alerts', /^Alerts on this device/], ['planner', /^Planner alerts/],
    ['ai', /^Free AI|^AI API keys/], ['colours', /^Subject colours/], ['classend', /^Class-end alarm/], ['hol', /^Personal Holiday message/], ['defaults', /^Default alarm settings/], ['sound', /^Alarm sound/]];
  function cards() {
    var box = document.createElement('div'), out = {}, rest = [];
    box.innerHTML = allSettings();
    [].slice.call(box.children).forEach(function (c) {
      var t = (c.textContent || '').replace(/\s+/g, ' ').trim(), hit = KEYS.filter(function (k) { return k[1].test(t); })[0];
      if (hit && !out[hit[0]]) out[hit[0]] = c.outerHTML; else rest.push(c.outerHTML);
    });
    out.rest = rest.join('');
    return out;
  }
  function bare(h) { return String(h || '').replace(/style="max-width:640px;?/g, 'style="').replace(/margin-top:12px;?/g, ''); }

  /* ---- Settings ---- */
  PAGES.settings = function () {
    var c = cards();
    /* everyday settings first; disconnecting this device goes last, away from the alarm buttons */
    return (c.appver || '') + (c.head || '<div class="head"><h1>Settings</h1></div>') + (c.alarms || '') + (c.ai || '').replace('Free AI (optional)', 'AI API keys') + (c.rest || '') + (c.device || '');
  };

  /* ---- a drawer that is drawn again after the page redraws, so switches inside it show their new state ---- */
  var keep = null;
  var closeD = window.closeDrawer;
  window.closeDrawer = function () { keep = null; return closeD.apply(this, arguments); };
  var render0 = window.render;
  window.render = function () {
    var r = render0.apply(this, arguments);
    if (keep && document.getElementById('drawer').classList.contains('show')) { var b = document.getElementById('dbody'), y = b ? b.scrollTop : 0, f = keep; f(); var b2 = document.getElementById('dbody'); if (b2) b2.scrollTop = y; }
    return r;
  };
  function drawer(title, html, foot, again) { openDrawer(title, html, foot); keep = again; }

  /* ---- Billing: Template button ---- */
  var mst = document.createElement('style');
  mst.textContent = '.mlist{background:var(--panel,#fff);border:1px solid var(--bd);border-radius:16px;overflow:hidden;margin-bottom:12px}'
    + '.mrow{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:56px;padding:14px 16px;background:none;border:0;border-bottom:1px solid var(--bd);border-radius:0;font:inherit;color:inherit;text-align:left;cursor:pointer}'
    + '.mlist>.mrow:last-child,.mlist>.mitem:last-child>.mrow:last-child{border-bottom:0}.mitem>.mrow{border-bottom:1px solid var(--bd)}.mitem:last-child>.mrow:not(.open){border-bottom:0}'
    + '.mrow svg{flex:none;color:var(--mut);transition:transform .15s}.mrow.open svg{transform:rotate(90deg)}'
    + '.mbody{padding:12px 16px 16px;border-bottom:1px solid var(--bd)}.mitem:last-child>.mbody{border-bottom:0}.mnest{margin:0;border:0;border-radius:0;border-top:1px solid var(--bd)}.mnest .mrow{padding-left:28px}';
  document.head.appendChild(mst);
  var CHEV = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  /* the Billing template drawer: Bank Details and Billing Message (one message box for each kind of bill; the line repeated for each student sits inside it) */
  var TP = { open: '', sub: '', d: {} };
  var SUBS = [['m1', 'Monthly: one student', 'billTemplate', 'billLine'], ['mn', 'Monthly: multiple students', 'billTemplateMulti', 'billLineMulti'], ['w1', 'Weekly: one student', 'billTemplateWeek', 'billLineWeek']];
  function tpDef(id) { return id === 'mn' ? [BILL_TPL_M, BILL_LINE_M] : [BILL_TPL, BILL_LINE]; }
  function tpNow(id) {   // the wording in use now: [template, line]
    var k = SUBS.filter(function (x) { return x[0] === id; })[0], d = tpDef(id);
    if (id === 'w1') { var m = tpNow('m1'); return [tplOf(k[2], m[0]), tplOf(k[3], m[1])]; }
    return [tplOf(k[2], d[0]), tplOf(k[3], d[1])];
  }
  function tpJoin(t, l) { return t.indexOf('{breakdown}') >= 0 ? t.replace('{breakdown}', '{each student}\n' + l + '\n{/each}') : t; }
  function tpSplit(text, l0) {
    var m = /\{each student\}\n?([\s\S]*?)\n?\{\/each\}/.exec(text);
    return m ? [text.replace(m[0], '{breakdown}'), m[1]] : [text, l0];
  }
  function tpKeep() {   // remember what is typed before another row is opened
    var b = document.getElementById('tpBank'), t = document.getElementById('tpTxt');
    if (b) TP.d.bank = b.value;
    if (t && TP.sub) TP.d[TP.sub] = t.value;
  }
  function tpDraw() {
    var mono = 'font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px';
    var row = function (label, open, fn) { return '<button class="mrow' + (open ? ' open' : '') + '" onclick="' + fn + '"><span>' + label + '</span>' + CHEV + '</button>'; };
    var h = '<div class="mlist"><div class="mitem">' + row('Bank Details', TP.open === 'bank', "tpTog('bank')")
      + (TP.open === 'bank' ? '<div class="mbody"><textarea id="tpBank" style="min-height:140px" placeholder="Bank name&#10;Account name&#10;Account number">' + esc(TP.d.bank != null ? TP.d.bank : (S.settings.bankDetails || '')) + '</textarea></div>' : '') + '</div>'
      + '<div class="mitem">' + row('Billing Message', TP.open === 'msg', "tpTog('msg')");
    if (TP.open === 'msg') {
      h += '<div class="mlist mnest">' + SUBS.map(function (x) {
        var n = tpNow(x[0]), o = TP.sub === x[0];
        return '<div class="mitem">' + row(x[1], o, "tpSub('" + x[0] + "')") + (o ? '<div class="mbody"><textarea id="tpTxt" spellcheck="false" style="min-height:340px;' + mono + '">' + esc(TP.d[x[0]] != null ? TP.d[x[0]] : tpJoin(n[0], n[1])) + '</textarea></div>' : '') + '</div>';
      }).join('') + '</div>';
    }
    h += '</div></div>';
    drawer('Billing template', h, '<button class="btn" onclick="tpReset()">Reset</button><span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="tpSave()">Save</button>', tpDraw);
  }
  window.tpTog = function (k) { tpKeep(); TP.open = TP.open === k ? '' : k; if (TP.open !== 'msg') TP.sub = ''; tpDraw(); };
  window.tpSub = function (k) { tpKeep(); TP.sub = TP.sub === k ? '' : k; tpDraw(); };
  window.tpReset = function () {
    if (TP.open === 'bank') { TP.d.bank = ''; } else if (TP.sub) { var d = tpDef(TP.sub); TP.d[TP.sub] = tpJoin(d[0], d[1]); } else { toast('Open a row first, then press Reset.'); return; }
    tpDraw(); toast('Original wording restored. Press Save to keep it.');
  };
  window.tpSave = function () {
    tpKeep();
    var p = {}, cur = {};
    SUBS.forEach(function (x) { var n = tpNow(x[0]); cur[x[0]] = TP.d[x[0]] != null ? tpSplit(TP.d[x[0]], n[1]) : n; });
    if (TP.d.bank != null) p.bankDetails = TP.d.bank;
    SUBS.forEach(function (x) {
      var def = x[0] === 'w1' ? cur.m1 : tpDef(x[0]), c = cur[x[0]];
      p[x[2]] = c[0].trim() === def[0].trim() ? '' : c[0];
      p[x[3]] = c[1].trim() === def[1].trim() ? '' : c[1];
    });
    S.settings = Object.assign(S.settings || {}, p); op('saveSettings', p); stash();
    TP.d = {}; closeDrawer(); toast('Billing template saved'); render();
  };
  window.billTpl = function () { TP.d = {}; TP.open = ''; TP.sub = ''; tpDraw(); };
  var billing0 = PAGES.billing;
  PAGES.billing = function () {
    var h = billing0(), m = /<div class="head"><h1>Billing<\/h1>[\s\S]*?<\/div><\/div>/.exec(h);
    if (!m) return h;
    var head = m[0], mon = /<input type="month"[^>]*>/.exec(head), pay = /<button class="btn dark" onclick="paySummary\(\)">[\s\S]*?<\/button>/.exec(head), lab = /<label class="chk">[\s\S]*?<\/label>/.exec(head);
    if (!mon || !pay || !lab) return h;
    var nh = '<div class="head"><h1>Billing</h1>' + mon[0]
      + '<div class="billb"><button class="btn" onclick="billTpl()">Edit bill message</button>' + pay[0].replace('btn dark', 'btn').replace('Payment Summary', 'Payment summary') + '</div>'
      + '<div class="billc">' + lab[0] + '</div></div>';
    return h.replace(head, nh);
  };

  /* ---- Planner: + Add to planner, gear ---- */
  var GEAR = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  var GEARBTN = '<button class="btn" onclick="plSet()" aria-label="Planner settings" title="Event colours, alarm and message templates" style="padding:0 12px">' + GEAR + '</button>';
  var planner0 = PAGES.planner;
  PAGES.planner = function () {
    var h = planner0();
    h = h.replace(/<button class="btn" onclick="classForm\([^)]*\)">Add class<\/button>/, '').replace(/<button class="btn" onclick="msgHol\(\)">From message[^<]*<\/button>/, '');
    h = h.replace(/(<button class="btn" onclick="availTimes\(\)">Available timings<\/button>)(<button class="btn pri" onclick="planForm\(null,[^)]*\)">)\+ New item<\/button>/, '<span class="plb">$1$2+ Add to planner</button></span>');
    h = h.replace('<div class="head">', '<div class="head plh">').replace('<div class="seg">', GEARBTN + '<div class="seg">');
    return h.replace('Tap “New item” to add something.', 'Tap “+ Add to planner” to add something.');
  };
  var EVC = [['work', 'Work'], ['commute', 'Commute'], ['personal', 'Personal'], ['wake', 'Wake-up'], ['phol', 'Personal holiday'], ['shol', 'Student holiday'], ['extra', 'Replacement / extra']];
  function evColours() {
    return '<div class="card" style="display:grid;gap:10px"><strong>Event colours</strong><div class="sub">How each kind of event is coloured in the planner.</div><div style="display:flex;flex-wrap:wrap;gap:8px">'
      + EVC.map(function (x) { return '<span class="chip c-' + x[0] + '" style="font-size:13px;padding:5px 12px;border-radius:999px;cursor:default">' + x[1] + '</span>'; }).join('') + '</div></div>';
  }
  var PLS = [['col', 'Event Colours'], ['alarm', 'Alarm'], ['msg', 'Message Templates']];
  window.plSet = function (tab) {
    tab = tab || 'menu'; window._plsTab = tab;
    var c = cards(), body, title = 'Planner settings';
    if (tab === 'menu') {
      body = '<div class="mlist">' + PLS.map(function (x) { return '<button class="mrow" onclick="plSet(\'' + x[0] + '\')"><span>' + x[1] + '</span>' + CHEV + '</button>'; }).join('') + '</div>';
    } else {
      var alarm = bare(c.alerts) + bare(c.planner) + bare(c.classend) + bare(c.defaults) + bare(c.sound);
      title = PLS.filter(function (x) { return x[0] === tab; })[0][1];
      body = '<div style="margin-bottom:12px"><button class="btn sm" onclick="plSet(\'menu\')">‹ Planner settings</button></div>' + (tab === 'col' ? evColours() : tab === 'alarm' ? alarm : bare(c.hol));
    }
    drawer(title, body, '<span style="flex:1"></span><button class="btn pri" onclick="closeDrawer()">Close</button>', function () { window.plSet(window._plsTab); });
    var bd = document.getElementById('dbody'); if (bd) bd.scrollTop = 0;
  };

  /* + Schedule: the Type list also offers "Class", which opens the replacement / extra class form */
  var planForm0 = window.planForm, pcat0 = window.pcat;
  window.planForm = function (id) {
    var r = planForm0.apply(this, arguments);
    if (!id) addFromMsg();
    var sel = document.getElementById('pC');
    if (!id && sel && !sel.querySelector('option[value="__class"]')) { var o = document.createElement('option'); o.value = '__class'; o.textContent = 'Class: extra or replacement'; sel.insertBefore(o, sel.firstChild); sel.value = (arguments[2] && arguments[2].category) || 'work'; }   // keep a preset type (e.g. Student Holiday from a message)
    return r;
  };
  /* "From message" sits at the bottom of the manual entries of + Schedule */
  function addFromMsg() {
    var bd = document.getElementById('dbody'); if (!bd || bd.querySelector('#plFromMsg')) return;
    var n = typeof mqCount === 'function' ? mqCount() : 0;
    var d = document.createElement('div'); d.id = 'plFromMsg'; d.style.cssText = 'margin-top:16px;padding-top:14px;border-top:1px solid var(--bd);display:grid;gap:8px';
    d.innerHTML = '<div class="sub">Or add holidays and class dates from a message</div><button class="btn" style="width:100%" onclick="closeDrawer();setTimeout(msgHol,60)">From message' + (n ? ' (' + n + ')' : '') + '</button>';
    bd.appendChild(d);
  }
  window.pcat = function () {
    var sel = document.getElementById('pC');
    if (sel && sel.value === '__class') { var d = (document.getElementById('pD') || {}).value || ''; closeDrawer(); setTimeout(function () { window.classForm(d); }, 60); return; }
    return pcat0.apply(this, arguments);
  };

  document.addEventListener('click', function (e) { [].forEach.call(document.querySelectorAll('details.rptm[open]'), function (d) { if (!d.contains(e.target)) d.open = false; }); });

  /* ---- Subjects and Syllabus legend (colours can be changed here) on the Students page, under the Students / Portfolio tabs ---- */
  function legend() {
    var subs = allSubjects();
    return '<div class="card" style="margin-bottom:14px"><div class="legend2" style="display:grid;gap:12px"><div class="grp" style="overflow-x:auto;touch-action:pan-x;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;padding-bottom:2px"><span class="lt">Subjects</span>'
      + (subs.length ? subs.map(function (n) { return '<label class="it" style="cursor:pointer;position:relative" title="Click to change the colour"><i class="bul" style="--bc:' + subjColor(n) + '"></i>' + esc(n) + '<input type="color" value="' + subjColor(n) + '" onchange="setSubjColor(\'' + esc(n).replace(/'/g, "\\'") + '\',this.value);render()" style="position:absolute;opacity:0;width:0;height:0;pointer-events:none"></label>'; }).join('') : '<span class="sub">Add a subject to each student to see colours here.</span>')
      + '</div><div class="grp" style="overflow-x:auto;touch-action:pan-x;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;padding-bottom:2px"><span class="lt">Syllabus</span>' + SYL.map(function (y) { return '<span class="pill" style="--pc:' + y.c + '">' + y.k + '</span>'; }).join('') + '</div></div></div>';
  }
  var students0 = PAGES.students;
  PAGES.students = function () {
    var h = students0();
    if (ui.stTab === 'pf') return h;
    var tg = /^<div style="display:flex;justify-content:flex-end;margin-bottom:12px">(<div class="stsw[\s\S]*?<\/div>)<\/div>/.exec(h);
    if (tg) h = h.slice(tg[0].length);
    var i = h.indexOf('<div class="head"');
    var top = '<div class="head"><h1>Students</h1>' + (tg ? tg[1] : '') + '</div>';
    var gb = typeof gbCard === 'function' ? gbCard().replace('style="margin-bottom:14px"', 'style="margin-top:14px"').replace('<strong>Group classes</strong>', '<strong>Group class rates</strong>') : '';   // group class rates live with the students, not on Billing
    if (i < 0) return top + h + legend() + gb;
    var rest = h.slice(i).replace('<h1>Students</h1>', '').replace(/^<div class="head">/, '<div class="head stbar">');
    return top + h.slice(0, i) + legend() + rest + gb;
  };

  /* ---- replacement / extra class: clicking it in the planner edits it (date, times, note) instead of opening Attendance ---- */
  function t2m(t) { var a = String(t || '').split(':'); return (+a[0] || 0) * 60 + (+a[1] || 0); }
  function m2t(m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
  window.extraEdit = function (lid) {
    var l = (S.lessons || []).filter(function (x) { return x.id === lid; })[0]; if (!l) return;
    var st = (S.students || []).filter(function (x) { return x.id === l.studentId; })[0] || {}, t0 = l.time || '', e0 = '';
    if (t0) { var m = t2m(t0) + Math.round((+l.hours || 1) * 60); e0 = m >= 1440 ? '00:00' : m2t(m); }
    var cx = l.status === 'Cancelled';
    openDrawer('Edit class', '<div class="sub"><b>' + esc(st.name || '') + '</b> · ' + (/^Replacement/.test(l.note || '') ? 'Replacement class' : 'Extra class') + (cx ? ' · <span style="color:var(--red)">cancelled</span>' : '') + '</div>'
      + '<div style="margin-top:10px"><label>Class date</label><input type="date" id="xeD" value="' + esc(l.date) + '"></div>'
      + '<div class="row2"><div><label>Start time</label><input type="time" id="xeT" value="' + esc(t0) + '"></div><div><label>End time</label><input type="time" id="xeE" value="' + esc(e0) + '"></div></div>'
      + '<div><label>Note</label><textarea id="xeN" style="min-height:70px" maxlength="200">' + esc(l.note || '') + '</textarea></div>'
      + '<div class="tb" style="margin-top:10px"><button class="btn" onclick="extraOpts(\'' + lid + '\')">Alarm options</button><button class="btn" onclick="closeDrawer();ui.day=\'' + esc(l.date) + '\';go(\'attendance\')">Open attendance</button>'
      + (cx ? '<button class="btn" onclick="extraStatus(\'' + lid + '\',\'Scheduled\')">Restore class</button>' : '<button class="btn dng" onclick="extraStatus(\'' + lid + '\',\'Cancelled\')">Class cancelled</button>') + '</div>',
      '<button class="btn dng" onclick="extraDel(\'' + lid + '\')">Delete</button><span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="extraSave(\'' + lid + '\')">Save</button>');
  };
  window.extraSave = function (lid) {
    var l = (S.lessons || []).filter(function (x) { return x.id === lid; })[0]; if (!l) return;
    var d = $('xeD').value, t = $('xeT').value, e = $('xeE').value;
    if (!formCheck([['xeD', !/^\d{4}-\d{2}-\d{2}$/.test(d), 'Enter the class date.'], ['xeT', !t && !!e, 'Add the start time too.'], ['xeE', !!t && !e, 'Add the end time too.']])) return;
    if (t || e) { var eM = t2m(e) === 0 && t2m(t) > 0 ? 1440 : t2m(e); if (eM <= t2m(t)) { formErr('xeE', 'The end time must be after the start time.'); return; } l.hours = Math.round((eM - t2m(t)) / 60 * 100) / 100; }
    l.date = d; l.time = t; l.note = ($('xeN').value || '').trim().slice(0, 200);
    op('saveLesson', l); stash(); closeDrawer(); toast('Class updated'); render();
  };
  window.extraStatus = function (lid, status) {
    var l = (S.lessons || []).filter(function (x) { return x.id === lid; })[0]; if (!l) return;
    l.status = status; op('saveLesson', l); stash(); closeDrawer(); toast(status === 'Cancelled' ? 'Class cancelled.' : 'Class restored.'); render();
  };
  window.extraDel = function (lid) {
    confirmBox('Delete this class?', '<div class="sub">It is removed from the planner and Attendance.</div>', 'Delete').then(function (ok) { if (!ok) return; var l = (S.lessons || []).filter(function (x) { return x.id === lid; })[0]; if (!l) return; S.lessons = S.lessons.filter(function (x) { return x.id !== lid; }); op('deleteLesson', { id: lid }); stash(); closeDrawer(); render(); toast('Class deleted'); });
  };
  window.extraOpts = function (lid) { var l = (S.lessons || []).filter(function (x) { return x.id === lid; })[0]; closeDrawer(); setTimeout(function () { if (l) window.evAlarm('x:' + lid, l.studentId); }, 60); };
})();
