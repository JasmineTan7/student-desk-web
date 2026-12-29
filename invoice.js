/* Issue invoice (Billing): pick a period (start to end date) and a Bill to, see the invoice, download it as Excel (.xlsx) or PDF.
   One row per class the Bill to pays for: a 1-to-1 student, or a group class (with its students and the day each joined).
   Details: classes conducted, classes cancelled (with the replacement class, if any), extra classes, and the trial class.
   The trial class date is kept per student in the alarmDefaults setting (_tr: {studentId: 'yyyy-mm-dd'}), so the Google Sheet script needs no change. */
(function () {
  'use strict';
  var DOW7 = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  /* ---------- trial class date (per student) ---------- */
  function adObj() { try { return JSON.parse((S.settings || {}).alarmDefaults || '{}') || {}; } catch (e) { return {}; } }
  function trMap() { return adObj()._tr || {}; }
  window.trialOf = function (sid) { return trMap()[sid] || ''; };
  function setTrial(id, iso) {
    var o = adObj(); o._tr = o._tr || {};
    if ((o._tr[id] || '') === (iso || '')) return;
    if (iso) o._tr[id] = iso; else delete o._tr[id];
    if (!Object.keys(o._tr).length) delete o._tr;
    var js = JSON.stringify(o); S.settings = S.settings || {}; S.settings.alarmDefaults = js; op('saveSettings', { alarmDefaults: js });
  }
  /* student form: a "Trial class" date box under the start date */
  var sf0 = window.studentForm;
  window.studentForm = function (id) {
    var r = sf0.apply(this, arguments);
    var from = document.getElementById('sFrom'), box = from && from.parentNode;
    if (box && !document.getElementById('sTrial')) {
      var tr = id ? window.trialOf(id) : '', d = document.createElement('div');
      d.innerHTML = '<label for="sTrial">Trial class (DD/MM/YY, optional)</label><input id="sTrial" placeholder="DD/MM/YY" inputmode="numeric" maxlength="8" value="' + (tr ? dmy(tr) : '') + '"><div class="hint">The class on this day shows as the trial class on invoices.</div>';
      box.parentNode.insertBefore(d, box.nextSibling);
    }
    return r;
  };
  var ss0 = window.saveStudent;
  window.saveStudent = function (id) {
    var el = document.getElementById('sTrial'), v = el ? el.value.trim() : '', iso = '';
    if (v) { iso = parseDMY(v); if (!iso) { toast('Enter the trial class date as DD/MM/YY, for example 16/12/26.', true); return; } }
    if (!id && !window._stId) window._stId = uid();   // so the new student's id is known here too
    var nid = id || window._stId;
    window._stSaved = null;
    var r = ss0.apply(this, arguments);
    if (window._stSaved && el) { setTrial(nid, iso); stash(); }   // saved (saveStudent sets _stSaved only when it went through)
    return r;
  };

  /* ---------- formats ---------- */
  function d2(iso) { return +String(iso).slice(8, 10) + '/' + +String(iso).slice(5, 7); }   // 4/12
  function mins(t) { var m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : -1; }
  function t12(m) { m = ((Math.round(m) % 1440) + 1440) % 1440; var h = Math.floor(m / 60), mm = m % 60; return (h % 12 || 12) + ':' + ('0' + mm).slice(-2) + ' ' + (h < 12 ? 'AM' : 'PM'); }
  function span(t, hrs) { var s = mins(t); return s < 0 ? '' : t12(s) + ' - ' + t12(s + Math.round((+hrs || 1) * 60)); }
  function hrsTxt(h) { h = Math.round(h * 100) / 100; return String(h); }
  function sylSub(st) { var y = { AS: 'A Levels', A2: 'A Levels' }[st.syllabus] || st.syllabus || ''; return [y, subjects(st).join(', ')].filter(Boolean).join(' '); }
  function datesIn(f, t) { var out = [], d = f; while (d <= t && out.length < 800) { out.push(d); d = addD(d, 1); } return out; }
  function payerOf(st) { return String(st.billTo || st.name || '').trim(); }

  /* ---------- who can be billed ---------- */
  function groupKeys() { var o = {}; S.students.forEach(function (st) { gKeysOf(st).forEach(function (k) { o[k] = 1; }); }); return Object.keys(o).sort(); }
  function groupPayers(gk) {
    var c = gbAll()[gk] || {};
    if (c.mode === 'split') { var o = {}; S.students.forEach(function (st) { if (gKeysOf(st).indexOf(gk) >= 0) o[payerOf(st)] = 1; }); return Object.keys(o); }
    return [String(gbPayer(gk)).trim()];
  }
  function billers() {
    var o = {};
    S.students.forEach(function (st) { if (stState(st) !== 'removed') o[payerOf(st)] = 1; });
    groupKeys().forEach(function (k) { groupPayers(k).forEach(function (p) { o[p] = 1; }); });
    return Object.keys(o).filter(function (x) { return x && x !== '–'; }).sort(function (a, b) { return a.localeCompare(b); });
  }

  /* ---------- money: hours x hourly rate, one class at a time; the rates used, each with the first and last day it applied ---------- */
  function money() {
    var amt = 0, n = 0, miss = false, rs = {};
    return {
      add: function (rate, iso, h) {
        n++; if (rate == null) { miss = true; return; }
        amt += Math.round(h * rate * 100) / 100;
        var k = String(rate), o = rs[k] = rs[k] || { r: +rate, f: iso, l: iso }; if (iso < o.f) o.f = iso; if (iso > o.l) o.l = iso;
      },
      out: function () { return { amount: Math.round(amt * 100) / 100, count: n, missing: miss, rates: Object.keys(rs).map(function (k) { return rs[k]; }).sort(function (a, b) { return a.f < b.f ? -1 : 1; }) }; }
    };
  }
  function num(v) { return String(Math.round(v * 100) / 100); }   // 320, 80, 82.5
  function rm(v) { return 'RM' + (Math.round(v * 100) / 100).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function rateLines(r) {
    var ls = r.rates.length > 1 ? r.rates.map(function (x) { return num(x.r) + ' (' + d2(x.f) + (x.l !== x.f ? '–' + d2(x.l) : '') + ')'; }) : r.rates.map(function (x) { return num(x.r); });
    if (r.missing) ls.push('No rate set');
    return ls;
  }
  function classesTxt(n) { return n + (n === 1 ? ' class' : ' classes'); }

  /* ---------- the invoice ---------- */
  function isGroupDay(st, iso) { return gKeysOf(st).length > 0 && grpFrac(st, { date: iso, extra: '' }) >= 0.999; }
  function repOrigOf(l) { var m = /^Replacement class for (\d{2})\/(\d{2})/.exec(l.note || ''); return m ? m[1] + '/' + m[2] : ''; }   // DD/MM of the class it replaces
  function regTime(st, iso) { var sa = schedAt(st, iso); return { t: sa.t[dowOf(iso)] || '', h: sa.h }; }

  function studentRow(st, f, t) {
    var today = todayISO(), tr = window.trialOf(st.id), lesAll = S.lessons.filter(function (l) { return l.studentId === st.id; });
    var inP = lesAll.filter(function (l) { return l.date >= f && l.date <= t; });
    var hours = 0, conducted = [], cancelled = [], extras = [], trial = [], usedRep = {}, M = money();
    function bill(iso, h) { M.add(rateFor(st.id, iso), iso, h); }
    var reps = lesAll.filter(function (l) { return l.extra && /^Replacement/.test(l.note || '') && l.status !== 'Cancelled'; });
    function repFor(iso) {   // the replacement class of a regular class on this day
      var dd = dm(iso), best = null;
      reps.forEach(function (x) { if (repOrigOf(x) === dd && !usedRep[x.id] && (!best || Math.abs(new Date(x.date) - new Date(iso)) < Math.abs(new Date(best.date) - new Date(iso)))) best = x; });
      if (best) usedRep[best.id] = 1; return best;
    }
    function repTxt(x) { var w = span(x.time, x.hours); return d2(x.date) + (w ? ' at ' + w.replace(' - ', ' to ') : ''); }
    /* regular (weekly) classes, day by day */
    var reg = {}; inP.forEach(function (l) { if (!l.extra) reg[l.date] = l; });
    var schedDates = datesIn(f, t).filter(function (iso) {
      if (!isActiveOn(st, iso) || beforeStart(st, iso) || schedDays(st, iso).indexOf(dowOf(iso)) < 0 || !regTime(st, iso).t) return false;
      return !isGroupDay(st, iso);
    });
    var regDates = {}; schedDates.forEach(function (d) { regDates[d] = 1; }); Object.keys(reg).forEach(function (d) { if (!isGroupDay(st, d)) regDates[d] = 1; });
    Object.keys(regDates).sort().forEach(function (iso) {
      var l = reg[iso];
      if (l && billable(l)) {
        var part = indPart(st, l); if (!part) return; hours += +part.hours || 0; bill(iso, +part.hours || 0);
        if (iso === tr) trial.push(d2(iso)); else conducted.push(d2(iso));
        return;
      }
      if (!l && iso > today) return;   // not happened yet
      if (beforeStart(st, iso)) return;   // before the student started: never a cancelled class
      if (l && l.status === 'Scheduled') return;
      var note = l ? String(l.note || '') : '';
      if (note === 'Replaced') { var x = repFor(iso); cancelled.push(d2(iso) + ' class was replaced' + (x ? ' on ' + repTxt(x) : '')); return; }
      cancelled.push({ s: d2(iso), why: note && note !== 'Cancelled' ? note : '' });
    });
    /* extra classes in the period (replacement classes are counted here and named under the class they replace) */
    inP.filter(function (l) { return l.extra && billable(l); }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (l) {
      hours += +l.hours || 0; bill(l.date, +l.hours || 0);
      if (l.date === tr) { trial.push(d2(l.date)); return; }
      if (/^Replacement/.test(l.note || '')) {
        if (usedRep[l.id]) return;
        var o = repOrigOf(l); cancelled.push((o ? +o.slice(0, 2) + '/' + +o.slice(3) + ' class was replaced on ' : 'Replacement class on ') + repTxt(l));
        return;
      }
      var w = span(l.time, l.hours); extras.push(d2(l.date) + (w ? ', ' + w : ''));
    });
    var weekly = DOW7.filter(function (d) { return schedDays(st).indexOf(d) >= 0; }).map(function (d) {
      var sa = schedAt(st, t), tm = sa.t[d]; if (!tm) return '';
      var probe = t; for (var i = 0; i < 7 && dowOf(probe) !== d; i++) probe = addD(probe, -1);
      if (isGroupDay(st, probe)) return '';
      return FULLDAY[d] + ', ' + span(tm, sa.h);
    }).filter(Boolean);
    if (!conducted.length && !cancelled.length && !extras.length && !trial.length) return null;
    var sec = [];
    if (trial.length && !conducted.length && !cancelled.length && !extras.length) sec.push({ t: 'Trial class', i: trial });
    else {
      sec.push({ t: 'Class conducted on', i: conducted.length ? [conducted.join(', ')] : [] });
      sec.push({ t: 'Class cancelled', i: cancelled });
      sec.push({ t: 'Extra class', i: extras });
      if (trial.length) sec.push({ t: 'Trial class', i: trial });
    }
    return Object.assign({ name: st.name, members: null, weekly: weekly, hours: Math.round(hours * 100) / 100, syl: sylSub(st), sec: sec }, M.out());
  }

  function groupRow(gk, f, t, who) {
    var today = todayISO(), mem = S.students.filter(function (st) { return gKeysOf(st).indexOf(gk) >= 0; });
    var byD = {}, cancNote = {}, came = {};
    mem.forEach(function (st) {
      S.lessons.forEach(function (l) {
        if (l.studentId !== st.id || l.extra || l.date < f || l.date > t) return;
        var fr = grpFrac(st, l, gk); if (fr <= 0) return;
        if (billable(l)) { var h = Math.round(+l.hours * fr * 100) / 100; came[st.id] = 1; if (!byD[l.date] || h > byD[l.date]) byD[l.date] = h; }
        else if (l.status === 'Cancelled' && !beforeStart(st, l.date)) cancNote[l.date] = String(l.note || '');
      });
    });
    /* days the group was due to meet: a member active that day whose slot that weekday is this group */
    var due = {};
    datesIn(f, t).forEach(function (iso) {
      mem.forEach(function (st) {
        if (!isActiveOn(st, iso) || beforeStart(st, iso) || schedDays(st, iso).indexOf(dowOf(iso)) < 0 || !regTime(st, iso).t) return;
        if (grpFrac(st, { date: iso, extra: '' }, gk) > 0) due[iso] = 1;
      });
    });
    var conducted = Object.keys(byD).sort(), hours = conducted.reduce(function (a, d) { return a + byD[d]; }, 0), cancelled = [];
    Object.keys(due).concat(Object.keys(cancNote)).filter(function (d, i, a) { return a.indexOf(d) === i; }).sort().forEach(function (iso) {
      if (byD[iso]) return;
      if (iso > today && !cancNote.hasOwnProperty(iso)) return;
      var n = cancNote[iso] || '';
      cancelled.push({ s: d2(iso), why: n && n !== 'Cancelled' && n !== 'Replaced' ? n : '' });
    });
    if (!conducted.length && !cancelled.length) return null;
    /* students and the day each joined the class */
    var members = mem.map(function (st) {
      var first = stFrom(st);   // the start date on the student form; without one, the first lesson in this class
      if (!first) S.lessons.forEach(function (l) { if (l.studentId === st.id && !l.extra && grpFrac(st, l, gk) > 0 && (!first || l.date < first)) first = l.date; });
      if (!first) first = (ratesOf(st.id)[0] || {}).effectiveFrom || '';
      return { st: st, j: first };
    }).filter(function (m) { return (!m.j || m.j <= t) && datesIn(f, t).some(function (d) { return isActiveOn(m.st, d); }); })
      .sort(function (a, b) { return (a.j || '') < (b.j || '') ? -1 : (a.j || '') > (b.j || '') ? 1 : a.st.name.localeCompare(b.st.name); })
      .map(function (m) { return m.st.name + (m.j ? ' (joined ' + d2(m.j) + ')' : ''); });
    var wk = {};
    mem.forEach(function (st) {
      schedDays(st).forEach(function (d) {
        var sa = schedAt(st, t), tm = sa.t[d]; if (!tm) return;
        var probe = t; for (var i = 0; i < 7 && dowOf(probe) !== d; i++) probe = addD(probe, -1);
        var fr = grpFrac(st, { date: probe, extra: '' }, gk); if (fr <= 0) return;
        var k = DOW7.indexOf(d) + '|' + FULLDAY[d] + ', ' + span(tm, sa.h * fr); wk[k] = 1;
      });
    });
    var weekly = Object.keys(wk).sort().map(function (k) { return k.split('|')[1]; });
    var c = gbAll()[gk] || {}, att = mem.filter(function (st) { return came[st.id]; }), share = 1;
    if (c.mode === 'split' && att.length) share = att.filter(function (st) { return payerOf(st) === who; }).length / att.length;   // split equally between the students who came
    var M = money(); conducted.forEach(function (d) { M.add(gbRate(gk, d), d, byD[d]); });
    var mo = M.out(); mo.amount = Math.round(mo.amount * share * 100) / 100;
    return Object.assign({ name: gbName(gk), members: members, weekly: weekly, hours: Math.round(hours * 100) / 100, syl: mem.length ? sylSub(mem[0]) : '', share: share < 1 ? share : 0,
      sec: [{ t: 'Class conducted on', i: conducted.length ? [conducted.map(d2).join(', ')] : [] }, { t: 'Class cancelled', i: cancelled }, { t: 'Extra class', i: [] }] }, mo);
  }

  function build(f, t, who) {
    var rows = [];
    S.students.filter(function (st) { return payerOf(st) === who; }).sort(function (a, b) { return a.name.localeCompare(b.name); })
      .forEach(function (st) { var r = studentRow(st, f, t); if (r) rows.push(r); });
    groupKeys().forEach(function (gk) { if (groupPayers(gk).indexOf(who) >= 0) { var r = groupRow(gk, f, t, who); if (r) rows.push(r); } });
    var total = Math.round(rows.reduce(function (a, r) { return a + r.amount; }, 0) * 100) / 100, n = rows.reduce(function (a, r) { return a + r.count; }, 0), hrs = Math.round(rows.reduce(function (a, r) { return a + r.hours; }, 0) * 100) / 100;
    return { from: f, to: t, who: who, rows: rows, total: total, classes: n, hours: hrs, missing: rows.some(function (r) { return r.missing; }) };
  }
  window.invoiceData = build;

  /* ---------- the lines of each cell (same for the screen, Excel and PDF) ---------- */
  function nameLines(r) { return r.members ? [{ s: r.name }, { s: 'Students' }].concat(r.members.map(function (m) { return { s: m }; })) : [{ s: r.name }]; }
  /* "Saturday," on one line and "10:30 AM - 12:30 PM" on the next */
  function weekLines(r) { var out = []; r.weekly.forEach(function (w) { var i = w.indexOf(', '); if (i < 0) out.push({ s: w }); else { out.push({ s: w.slice(0, i + 1) }); out.push({ s: w.slice(i + 2) }); } }); return out; }
  /* why: true adds the reason of each cancelled class, e.g. "9/12 (student is sick)". Screen and Excel show reasons; the PDF does not. */
  function detailLines(r, why) {
    var out = [];
    r.sec.forEach(function (s) {
      out.push({ s: s.t + (s.t === 'Trial class' ? '' : ':'), b: 1 });
      if (s.i.length) s.i.forEach(function (x) { out.push({ s: typeof x === 'string' ? x : x.s + (why && x.why ? ' (' + x.why + ')' : '') }); }); else out.push({ s: 'None', it: 1 });
    });
    return out;
  }
  function dmyLong(iso) { return iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4); }

  /* ---------- screen ---------- */
  function cellHTML(ls) { return ls.map(function (x) { var t = x.s ? esc(x.s) : '&nbsp;'; return '<div>' + (x.b ? '<b>' + t + '</b>' : x.it ? '<i>' + t + '</i>' : t) + '</div>'; }).join(''); }
  function preview(inv) {
    if (!inv.rows.length) return '<div class="empty" style="margin-top:12px">No classes for ' + esc(inv.who) + ' between ' + dmyLong(inv.from) + ' and ' + dmyLong(inv.to) + '.</div>';
    return '<div class="invh"><div><b>Invoice Period</b><span>:</span>' + dmyLong(inv.from) + ' to ' + dmyLong(inv.to) + '</div><div><b>Bill To</b><span>:</span>' + esc(inv.who) + '</div></div>'
      + (inv.missing ? '<div class="hint" style="color:var(--red)">Some classes have no hourly rate, so they count as RM0. Add the rate on the student (or the group class) first.</div>' : '')
      + inv.rows.map(function (r) {   // one card per class on screen; the Excel and PDF files keep the table
        return '<div class="card invc"><div class="invn">' + cellHTML(nameLines(r)) + '</div><dl>'
          + '<dt>Weekly Class (Day / Time)</dt><dd>' + (cellHTML(weekLines(r)) || '–') + '</dd>'
          + '<dt>Billable Hours</dt><dd>' + hrsTxt(r.hours) + '</dd><dt>Hourly Rate (RM)</dt><dd>' + (cellHTML(rateLines(r).map(function (x) { return { s: x }; })) || '–') + (r.share ? '<div class="sub">Your share of a split group class</div>' : '') + '</dd>'
          + '<dt>Syllabus &amp; Subject</dt><dd>' + (esc(r.syl) || '–') + '</dd></dl>'
          + '<div class="invd">' + cellHTML(detailLines(r, true)) + '</div>'
          + '<div class="invtot"><b>Total</b><b>' + num(r.amount) + '</b><span>' + classesTxt(r.count) + '</span></div></div>';
      }).join('')
      + '<div class="card invc invsum"><div><span>Total Amount</span><b>' + rm(inv.total) + '</b></div><div><span>Total Classes</span><b>' + inv.classes + '</b></div><div><span>Total Billable Hours</span><b>' + hrsTxt(inv.hours) + '</b></div></div>';
  }
  var css = document.createElement('style');
  css.textContent = '.invh{display:grid;gap:4px;margin:14px 0 10px;font-size:14px}.invh div{display:grid;grid-template-columns:110px 14px 1fr}'
    + '.ivr>div{min-width:0}.ivr input{width:100%;min-width:0;box-sizing:border-box}'
    + '@media (max-width:430px){#view .billb{flex-wrap:wrap}#view .billb>.btn{flex:1 1 calc(50% - 5px)!important;min-width:0}}'   // four Billing buttons: two rows of two on narrow phones
    + '.invc{margin-top:10px;padding:12px 14px;font-size:14px;line-height:1.45}.invc div{min-height:1.45em}.invn{padding-bottom:8px;border-bottom:1px solid var(--bd)}'
    + '.invtot{display:grid;grid-template-columns:auto auto 1fr;gap:12px;margin-top:8px;padding:6px 0;border-top:1px solid var(--tx);border-bottom:3px double var(--tx)}.invtot span{text-align:right}'
    + '.invsum div{display:flex;justify-content:space-between;gap:12px;font-size:15px}'
    + '.invc dl{display:grid;grid-template-columns:minmax(0,11em) 1fr;gap:4px 12px;margin:8px 0;padding-bottom:8px;border-bottom:1px solid var(--bd)}.invc dt{color:var(--mut)}.invc dd{margin:0}';
  document.head.appendChild(css);

  var IV = { f: '', t: '', who: '' };
  function monthEnd(m) { return new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).toISOString().slice(0, 10); }
  window.invoiceForm = function () {
    var bs = billers();
    if (!IV.f) { IV.f = (ui.month || todayISO().slice(0, 7)) + '-01'; IV.t = monthEnd(ui.month || todayISO().slice(0, 7)); }
    if (bs.indexOf(IV.who) < 0) IV.who = bs[0] || '';
    var h = '<div class="row2 ivr"><div><label for="ivF">Start date</label><input type="date" id="ivF" value="' + IV.f + '" onchange="invoiceRefresh()"></div><div><label for="ivT">End date</label><input type="date" id="ivT" value="' + IV.t + '" onchange="invoiceRefresh()"></div></div>'
      + '<label for="ivW">Bill to</label><select id="ivW" onchange="invoiceRefresh()">' + bs.map(function (b) { return '<option' + (b === IV.who ? ' selected' : '') + '>' + esc(b) + '</option>'; }).join('') + '</select>'
      + '<div id="ivP"></div>';
    openDrawer('Issue invoice', h, '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Close</button><button class="btn" onclick="invoiceSave(\'pdf\')">Download PDF</button><button class="btn pri" onclick="invoiceSave(\'xlsx\')">Download Excel</button>');
    window.invoiceRefresh();
  };
  function current() {
    var f = $('ivF').value, t = $('ivT').value, w = $('ivW').value;
    IV.f = f; IV.t = t; IV.who = w;
    if (!f || !t) return { err: 'Choose a start date and an end date.' };
    if (t < f) return { err: 'The end date must be on or after the start date.' };
    if (!w) return { err: 'Choose who the invoice is for.' };
    return build(f, t, w);
  }
  window.invoiceRefresh = function () { var inv = current(), p = $('ivP'); if (p) p.innerHTML = inv.err ? '<div class="hint" style="color:var(--red);margin-top:10px">' + esc(inv.err) + '</div>' : preview(inv); };
  window.invoiceSave = function (kind) {
    var inv = current(); if (inv.err) { toast(inv.err, true); return; }
    if (!inv.rows.length) { toast('There are no classes to invoice for this Bill to and period.', true); return; }
    var name = SDLib.safeName('Invoice ' + inv.who + ' ' + inv.from + ' to ' + inv.to) + (kind === 'pdf' ? '.pdf' : '.xlsx');
    var blob = kind === 'pdf' ? pdf(inv) : xlsx(inv);
    SDLib.saveBlob(name, blob).then(function (ok) { if (ok !== false) toast('Invoice saved: ' + name); });
  };

  /* ---------- Excel (.xlsx): a plain workbook written by hand, zipped with SDLib.zip ---------- */
  function x(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function xlsx(inv) {
    /* cell styles are made as needed: st({b, i, h: 'left'|'center'|'right', v: 'top'|'center', wrap, tot (single line above, double below), rm (RM money format)}) */
    var xfs = [], xfKey = {}, fonts = ['<font><sz val="11"/><name val="Calibri"/></font>', '<font><b/><sz val="11"/><name val="Calibri"/></font>', '<font><i/><sz val="11"/><name val="Calibri"/></font>'];
    function st(o) {
      o = o || {}; var k = JSON.stringify(o); if (xfKey[k] != null) return xfKey[k];
      var font = o.b ? 1 : o.i ? 2 : 0, al = '<alignment horizontal="' + (o.h || 'left') + '" vertical="' + (o.v || 'top') + '"' + (o.wrap ? ' wrapText="1"' : '') + '/>';
      xfs.push('<xf numFmtId="' + (o.rm ? 164 : 0) + '" fontId="' + font + '" fillId="0" borderId="' + (o.tot ? 1 : 0) + '" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"' + (o.rm ? ' applyNumberFormat="1"' : '') + '>' + al + '</xf>');
      return (xfKey[k] = xfs.length - 1);
    }
    st({});   // style 0: plain
    var rows = [], heights = {}, merges = [], R = 0;
    function put(r, c, v, o, isNum) { (rows[r] = rows[r] || [])[c] = { v: v, s: st(o), n: isNum }; }
    /* "Invoice Period" / "Bill To": label in A, colon in B, value in C (lined up with Weekly Class) */
    put(0, 0, 'Invoice Period', { b: 1 }); put(0, 1, ':', { b: 1 }); put(0, 2, dmyLong(inv.from) + ' to ' + dmyLong(inv.to), {});
    put(1, 0, 'Bill To', { b: 1 }); put(1, 1, ':', { b: 1 }); put(1, 2, inv.who, {});
    R = 3;
    /* columns: A+B class name (merged), C weekly class, D billable hours, E hourly rate, F syllabus & subject, G details */
    var H = { b: 1, h: 'center', v: 'center', wrap: 1 };
    ['Class Name\n(1-to-1 / Group)', '', 'Weekly Class\n(Day / Time)', 'Billable Hours', 'Hourly Rate\n(RM)', 'Syllabus &\nSubject', 'Details'].forEach(function (h, c) { put(R, c, h, H); });
    merges.push('A' + (R + 1) + ':B' + (R + 1)); heights[R] = 32; R++;
    inv.rows.forEach(function (r) {
      var cols = [
        { c: 0, ls: nameLines(r), o: { h: 'center' } },
        { c: 2, ls: weekLines(r), o: {} },
        { c: 3, ls: [{ s: r.hours, num: 1 }], o: { h: 'right' } },
        { c: 4, ls: rateLines(r).map(function (x) { return { s: /^\d+(\.\d+)?$/.test(x) ? +x : x, num: /^\d+(\.\d+)?$/.test(x) }; }), o: { h: 'right' } },
        { c: 5, ls: [{ s: r.syl }], o: {} },
        { c: 6, ls: detailLines(r, true), o: {} }];
      var n = Math.max.apply(null, cols.map(function (x) { return x.ls.length; })), start = R;
      for (var i = 0; i < n; i++) {
        cols.forEach(function (x) { var ln = x.ls[i]; if (!ln) return; put(start + i, x.c, ln.s, Object.assign({ b: ln.b, i: ln.it }, x.o), !!ln.num); });
        if (nameLines(r)[i]) merges.push('A' + (start + i + 1) + ':B' + (start + i + 1));
      }
      R = start + n;
      /* Total: a line above, a double line below, from Billable Hours to Details */
      put(R, 3, 'Total', { b: 1, h: 'center', tot: 1 }); put(R, 4, r.amount, { h: 'right', tot: 1 }, true); put(R, 5, '', { tot: 1 }); put(R, 6, classesTxt(r.count), { tot: 1 });
      R++;
    });
    R++;
    put(R, 5, 'Total Amount', {}); put(R, 6, inv.total, { b: 1, rm: 1 }, true); R++;
    put(R, 5, 'Total Classes', {}); put(R, 6, inv.classes, { b: 1 }, true); R++;
    put(R, 5, 'Total Billable Hours', {}); put(R, 6, inv.hours, { b: 1 }, true);
    var col = function (c) { return String.fromCharCode(65 + c); };
    var sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"/></sheetViews>'
      + '<cols><col min="1" max="1" width="14" customWidth="1"/><col min="2" max="2" width="6" customWidth="1"/><col min="3" max="3" width="22" customWidth="1"/><col min="4" max="4" width="14" customWidth="1"/><col min="5" max="5" width="12" customWidth="1"/><col min="6" max="6" width="17" customWidth="1"/><col min="7" max="7" width="30" customWidth="1"/></cols><sheetData>'
      + rows.map(function (row, r) {
        if (!row) return '';
        return '<row r="' + (r + 1) + '"' + (heights[r] ? ' ht="' + heights[r] + '" customHeight="1"' : '') + '>' + row.map(function (c, k) {
          if (!c) return '';
          var ref = col(k) + (r + 1);
          if (c.v === '' || c.v == null) return '<c r="' + ref + '" s="' + c.s + '"/>';
          if (c.n) return '<c r="' + ref + '" s="' + c.s + '"><v>' + c.v + '</v></c>';
          return '<c r="' + ref + '" s="' + c.s + '" t="inlineStr"><is><t xml:space="preserve">' + x(c.v) + '</t></is></c>';
        }).join('') + '</row>';
      }).join('') + '</sheetData><mergeCells count="' + merges.length + '">' + merges.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells>'
      + '<printOptions gridLines="1"/><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>';
    var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
      + '<numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;RM&quot;#,##0.00"/></numFmts>'
      + '<fonts count="3">' + fonts.join('') + '</fonts>'
      + '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
      + '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top style="thin"><color auto="1"/></top><bottom style="double"><color auto="1"/></bottom><diagonal/></border></borders>'
      + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
      + '<cellXfs count="' + xfs.length + '">' + xfs.join('') + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    var enc = new TextEncoder(), files = [
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Invoice" sheetId="1" r:id="rId1"/></sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
      ['xl/worksheets/sheet1.xml', sheet], ['xl/styles.xml', styles]
    ].map(function (p) { return { name: p[0], data: enc.encode(p[1]) }; });
    return new Blob([SDLib.zip(files)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  /* ---------- PDF (same table, with SDLib.Report) ---------- */
  function pdf(inv) {
    var Rp = new SDLib.Report({ title: 'Invoice', subtitle: 'Invoice Period: ' + dmyLong(inv.from) + ' to ' + dmyLong(inv.to) + '    Bill To: ' + inv.who, footer: 'Invoice · ' + inv.who });
    var txt = function (ls) { return ls.map(function (l) { return l.s === '' ? ' ' : String(l.s); }).join('\n'); }, rows = [];
    inv.rows.forEach(function (r) {
      rows.push({ a: txt(nameLines(r)), b: txt(weekLines(r)), c: hrsTxt(r.hours), r: rateLines(r).join('\n'), d: r.syl, e: txt(detailLines(r, false)) });   // no reasons for cancelled classes in the PDF
      rows.push({ a: '', b: '', c: 'Total', r: num(r.amount), d: '', e: classesTxt(r.count), __type: 'total' });
    });
    Rp.table([{ key: 'a', label: 'Class Name (1-to-1 / Group)', w: 2.8 }, { key: 'b', label: 'Weekly Class (Day / Time)', w: 2.8 }, { key: 'c', label: 'Billable Hours', w: 1.4, align: 'right' }, { key: 'r', label: 'Hourly Rate (RM)', w: 1.5, align: 'right' }, { key: 'd', label: 'Syllabus & Subject', w: 2.2 }, { key: 'e', label: 'Details', w: 4.4 }], rows, { size: 8.5 });
    Rp.space(6);
    Rp.table([{ key: 'k', label: 'Summary', w: 3 }, { key: 'v', label: '', w: 2, align: 'right' }], [{ k: 'Total Amount', v: rm(inv.total), __type: 'total' }, { k: 'Total Classes', v: String(inv.classes), __type: 'total' }, { k: 'Total Billable Hours', v: hrsTxt(inv.hours), __type: 'total' }], { size: 10 });
    return Rp.finish().blob();
  }

  /* ---------- Billing: "Issue invoice" button next to Send bills ---------- */
  var b0 = PAGES.billing;
  PAGES.billing = function () {
    var h = b0(), btn = '<button class="btn" onclick="invoiceForm()">Issue invoice</button>', sb = '<button class="btn pri" onclick="sendBills()">Send bills</button>';
    if (h.indexOf(sb) >= 0) return h.replace(sb, sb + btn);   // right after Send bills
    if (h.indexOf('class="billb"') >= 0) return h.replace('<div class="billb">', '<div class="billb">' + btn);
    return h.replace('<div class="tb">', '<div class="tb">' + btn);
  };
})();
