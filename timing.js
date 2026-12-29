/* timing.js (Version 184): "Change class timing" from a date. Student page → Classes & Billing → Weekly classes →
   "Change timing from a date". The rules are in tmcore.js (TMC.validate / TMC.apply); storage and resolution in index.html
   (tfMap, tfSet, tfApply, schedAt). One scheduled change per student: saving again replaces it, "Cancel change" removes it.
   A change dated today is applied at once; a later one is applied by tfApplyDue() (fixStudents) when its day comes. */
(function () {
  'use strict';
  function $(i) { return document.getElementById(i); }
  function q(s) { return esc(s).replace(/'/g, '&#39;'); }
  var DOW7 = TMC.DOW7, SID = '';
  function stu(id) { return (S.students || []).filter(function (x) { return x.id === id; })[0]; }
  function endOf(t, h) { var m = (+t.slice(0, 2) * 60 + +t.slice(3, 5) + Math.round(h * 60)) % 1440; return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
  function sum(tm) {   // "Tue 16:00–17:30 · Thu 20:00–21:00"
    var ds = TMC.daysOf(tm.days); if (!ds.length) return 'No weekly class';
    return ds.slice().sort(function (a, b) { return DOW7.indexOf(a) - DOW7.indexOf(b); }).map(function (d) { var t = (tm.t || {})[d]; return d + ' ' + (t ? t + '\u2013' + endOf(t, TMC.hoursOn(tm, d)) : '(no time)'); }).join(' \u00b7 ');
  }
  function longDay(iso) { return DOW[new Date(iso + 'T12:00:00').getDay()] + ' ' + dmy(iso); }
  function opts(s) {   // what a slot can teach: the student's subjects and group classes
    var o = String(s.subject || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) { return { v: 's:' + x, l: x }; });
    (window.groupsOf ? groupsOf(s) : []).forEach(function (g) { o.push({ v: 'g:' + g, l: 'Group: ' + g }); });
    return o;
  }
  function nextOn(day, from) { var d = from; for (var i = 0; i < 7 && TMC.dowOf(d) !== day; i++) d = TMC.addDay(d, 1); return d; }
  /* other students' classes on the first date of each weekday from the change on; group classmates in the same group are not a clash */
  function others(sid, from, rows) {
    var out = [];
    rows.filter(function (r) { return r.on; }).forEach(function (r) {
      var date = nextOn(r.day, from), mine = /^g:/.test(r.f || '') ? r.f.slice(2).toLowerCase() : '';
      (S.students || []).forEach(function (o) {
        if (o.id === sid || !isActiveOn(o, date) || schedDays(o, date).indexOf(r.day) < 0) return;
        var sa = schedAt(o, date), t = sa.t[r.day]; if (!t) return;
        var of = String((window.slotMap ? slotMap(o) : {})[r.day] || '').toLowerCase();
        if (mine && of.indexOf('g:' + mine) >= 0) return;   // the same group class
        var s = +t.slice(0, 2) * 60 + +t.slice(3, 5);
        out.push({ name: o.name, day: r.day, start: t, end: s + Math.round(sa.h * 60) });
      });
    });
    return out;
  }
  function readRows() {
    return DOW7.map(function (d) {
      var c = $('tcC-' + d), t = ($('tcT-' + d).value || '').trim();
      if (/^\d{3,4}$/.test(t)) t = ('0' + t).slice(-4).replace(/(\d\d)(\d\d)/, '$1:$2');
      return { day: d, on: c.checked, start: t, hours: +$('tcH-' + d).value, f: $('tcF-' + d) ? $('tcF-' + d).value : '' };
    });
  }

  window.tchg = {
    open: function (sid) {
      var s = stu(sid); if (!s) return;
      if (window.SP && SP.cur && SP.cur.id === sid && SP.isDirty && SP.isDirty()) { toast('Save or discard the other changes on this page first.', true); return; }
      SID = sid;
      var p = tfMap()[sid], base = p || schedAt(s, todayISO()), cur = tmRow(s), op = opts(s), sm = window.slotMap ? slotMap(s) : {};
      var rows = DOW7.map(function (d) {
        var on = TMC.daysOf(base.days).indexOf(d) >= 0, t = (base.t || {})[d] || '', h = TMC.hoursOn(base, d, s.defaultHours), f = ((base.sf || {})[d]) || sm[d] || '';
        var fo = op.slice(); if (f && !op.some(function (o) { return o.v === f; })) fo.unshift({ v: f, l: /^split:/.test(f) ? 'Split class (as now)' : String(f).replace(/^[sg]:/, '') });
        var sel = fo.length ? '<select id="tcF-' + d + '" aria-label="' + d + ' teaches">' + fo.map(function (o) { return '<option value="' + q(o.v) + '"' + (o.v === f ? ' selected' : '') + '>' + esc(o.l) + '</option>'; }).join('') + '</select>' : '';
        return '<div class="tc-row' + (on ? ' on' : '') + '" data-day="' + d + '"><label class="chk"><input type="checkbox" id="tcC-' + d + '"' + (on ? ' checked' : '') + ' onchange="this.closest(\'.tc-row\').classList.toggle(\'on\',this.checked)"> <b>' + d + '</b></label>'
          + '<div class="tc-f"><input type="time" id="tcT-' + d + '" value="' + q(t) + '" aria-label="' + d + ' start time (24-hour)"><input type="number" id="tcH-' + d + '" step="0.25" min="0.25" max="12" inputmode="decimal" value="' + h + '" aria-label="' + d + ' hours"><span class="sub">h</span>' + sel + '</div></div>';
      }).join('');
      var html = '<div id="tcBox">'
        + (p ? '<div class="sfwarn" role="note"><b>Already scheduled:</b> from ' + esc(longDay(p.from)) + ', ' + esc(sum(p)) + '. Saving replaces it.</div>' : '')
        + '<div class="f"><label>Now</label><div class="sub">' + esc(sum(cur)) + '</div></div>'
        + '<div class="f"><label for="tcFrom">Effective from (DD/MM/YY), required</label><input id="tcFrom" placeholder="DD/MM/YY" inputmode="numeric" maxlength="8" value="' + (p ? dmy(p.from) : '') + '">'
        + '<div class="hint">Classes before this date keep the current timing, also in attendance and invoices. Today = change now. Dates are Malaysia time.</div></div>'
        + '<div class="f"><label id="tcDaysL">New weekly classes (24-hour time, hours, what the class is)</label><div id="tcDays" tabindex="-1" role="group" aria-labelledby="tcDaysL">' + rows + '</div></div></div>';
      openDrawer('Change class timing', html, (p ? '<button class="btn dng" onclick="tchg.cancel()">Cancel change</button>' : '') + '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Close</button><button class="btn pri" onclick="tchg.save()">Save</button>');
    },
    save: function () {
      var s = stu(SID); if (!s) return;
      var raw = $('tcFrom').value.trim(), from = raw ? (parseDMY(raw) || 'invalid') : '', rows = readRows(), today = todayISO(), p = tfMap()[SID];
      var inForce = TMC.isISO(from) ? TMC.at(tmRow(s), (tmAll()._tm || {})[SID] || [], null, from) : null;   // ignores the change being replaced
      var errs = TMC.validate({ from: from, rows: rows }, { today: today, inForce: inForce, others: TMC.isISO(from) ? others(SID, from, rows) : [] });
      if (errs.length) {
        formCheck(errs.map(function (e) { var k = e.f.split(':'); return [k[0] === 'from' ? 'tcFrom' : k[0] === 'days' ? 'tcDays' : (k[0] === 'start' ? 'tcT-' : 'tcH-') + k[1], true, e.m]; }));
        return;
      }
      formCheck([]);   // clears earlier marks and the banner
      var nt = TMC.build(rows), pend = { from: from, days: nt.days, t: nt.t, h: nt.h, dh: nt.dh, sf: nt.sf, at: today }, now = from <= today;
      var body = '<div><b>' + esc(s.name) + '</b>, from <b class="mono">' + esc(longDay(from)) + '</b>' + (now ? ' (today)' : '') + ':</div><div class="mono" style="margin:6px 0">' + esc(sum(nt)) + '</div>'
        + '<div class="sub">Until then: ' + esc(sum(inForce)) + '. Past classes, attendance and invoices keep their timing.</div>'
        + (p ? '<div class="sub" style="margin-top:6px">Replaces the change scheduled from ' + esc(longDay(p.from)) + '.</div>' : '');
      confirmBox(p ? 'Replace the scheduled change?' : now ? 'Change the timing from today?' : 'Schedule the timing change?', body, p ? 'Replace' : now ? 'Change timing' : 'Schedule').then(function (ok) {
        if (!ok) return;
        tfSet(SID, pend);
        if (now) tfApply(SID);
        stash(); closeDrawer();
        toast(now ? 'Class timing changed from today.' : 'New timing from ' + dmy(from) + ' scheduled.');
        refresh(SID);
      });
    },
    cancel: function (sid) {
      sid = sid || SID; var p = tfMap()[sid], s = stu(sid); if (!p || !s) return;
      confirmBox('Cancel the scheduled change?', '<div>' + esc(s.name) + ' keeps ' + esc(sum(tmRow(s))) + '.</div><div class="sub" style="margin-top:6px">Removes the change from ' + esc(longDay(p.from)) + ': ' + esc(sum(p)) + '.</div>', 'Cancel change').then(function (ok) {
        if (!ok) return;
        tfSet(sid, null); stash(); if ($('tcBox')) closeDrawer(); toast('Scheduled timing change cancelled.'); refresh(sid);
      });
    },
    /* the notice on the student page while a change is waiting */
    note: function (sid) {
      var p = sid && tfMap()[sid]; if (!p) return '';
      return '<div class="tc-note" role="status"><div><b>New timing from ' + esc(longDay(p.from)) + '</b></div><div class="mono">' + esc(sum(p)) + '</div><div class="sub">Until then the classes above stay as they are.</div>'
        + '<div class="tc-acts"><button type="button" class="sp-add" onclick="tchg.open(\'' + q(sid) + '\')">Edit</button><button type="button" class="sp-add dng" onclick="tchg.cancel(\'' + q(sid) + '\')">Cancel change</button></div></div>';
    }
  };
  function refresh(sid) {
    if (window.SP && SP.cur && SP.cur.id === sid) { var tab = SP.cur.tab; SP.done(); studentForm(sid, tab === 'pf' ? 'portfolio' : tab); }
    render();
  }
  /* Students list: a small tag next to the name */
  window.tfPill = function (s) { var p = tfMap()[s.id]; return p ? ' <span class="tc-pill" title="New class timing from ' + dmy(p.from) + '">New timing ' + dmy(p.from).slice(0, 5) + '</span>' : ''; };
})();
