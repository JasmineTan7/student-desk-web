/* Planner v2: weekly classes as Work blocks + commute, clash pop-up, Personal Holiday drafts, Student Holiday auto "No class" (no alarm).
   Loaded after the main script (defer), so it replaces a few planner functions. */
(function () {
  'use strict';
  var CATS = { work: 'Work', personal: 'Personal', wake: 'Wake-up', phol: 'Personal Holiday', shol: 'Student Holiday' };
  var HOL_TPL = 'Good {greeting} {name}, I will be on personal leave {when}, so the following class(es) will not take place:\n\n{classes}\n\nI am sorry for the inconvenience. Please let me know if you would like to arrange a replacement class.\n\nThank you.';
  var END_RINGS = 4, END_SNOOZE = 300000;   // first ring + 3 snoozes of 5 minutes
  window.HOL_TPL = HOL_TPL;

  /* ---- alarm settings: a default per category, optionally replaced on one event ---- */
  var ALARM_DEF = { commute: { on: true, name: '{student}, {classtime}hrs', theme: 'commute' }, start: { on: false, name: 'Class starts: {title}', theme: 'std' }, end: { on: true, name: 'Class ends!!', theme: 'classend' }, work: { on: true, name: '{title}' }, personal: { on: true, name: '{title}' }, wake: { on: true, name: 'Wake up!', theme: 'lakeside' }, hpack: { on: true, name: 'Pack your luggage', theme: 'luggage' }, htrip: { on: true, name: 'Travel day', theme: 'travel' } };
  var TH_NAMES = { std: 'Standard alarm', lakeside: 'Lakeside Sunrise', luggage: 'Pack your luggage', travel: 'Travel day', commute: 'Commute', classend: 'Class end' };
  var TH_ALL = ['lakeside', 'luggage', 'travel', 'commute', 'classend'];
  var TH_BY_CAT = { wake: TH_ALL, personal: TH_ALL, commute: TH_ALL, work: TH_ALL, start: TH_ALL, end: TH_ALL, hpack: TH_ALL, htrip: TH_ALL };
  var TH_SNZ = { lakeside: 9, luggage: 10, travel: 10, commute: 10, classend: 10 };
  window.TH_ALL = TH_ALL; window.TH_NAMES = TH_NAMES; window.TH_BY_CAT = TH_BY_CAT; window.TH_SNZ = TH_SNZ;
  var ALARM_LBL = { commute: 'Commute (time to leave)', start: 'Class start', end: 'Class end', work: 'Work events', personal: 'Personal events', wake: 'Wake-up', hpack: 'Personal holiday: packing (evening before)', htrip: 'Personal holiday: travel day (first day)' };
  function alDefs() { var o = {}; try { o = JSON.parse((S.settings || {}).alarmDefaults || '{}') || {}; } catch (e) {} var r = {}; Object.keys(ALARM_DEF).forEach(function (k) { r[k] = Object.assign({}, ALARM_DEF[k], o[k] || {}); }); return r; }
  function fmtName(t, p) { return String(t).split('{title}').join(p.title || '').split('{time}').join(p.time || '').split('{student}').join(p.student || '').split('{classtime}').join(p.classtime || ''); }
  window.alarmDefs = alDefs; window.ALARM_LBL = ALARM_LBL; window.ALARM_DEF = ALARM_DEF;
  function thOpts() { var o = {}; try { o = JSON.parse((S.settings || {}).alarmDefaults || '{}') || {}; } catch (e) {} return o; }
  window.thWeatherOn = function () { return !!thOpts()._weather; };
  window.thSnz = function (t) { var v = thOpts()._snz; return ((v && +v[t]) || TH_SNZ[t] || 10); };
  window.thRes = function (p) { var d = alDefs()[p.category] || {}, t = (!p.theme || p.theme === 'd') ? (d.theme || 'std') : p.theme; return (TH_BY_CAT[p.category] || []).indexOf(t) >= 0 ? t : 'std'; };
  window.thPhotos = function () { try { return JSON.parse(localStorage.getItem('sd_tphotos') || '{}'); } catch (e) { return {}; } };
  function alOn(p) { var d = alDefs()[p.category]; return p.alarm === 'd' ? !!(d && d.on) : !!p.alarm; }
  function t2m(t) { var a = String(t || '0:0').split(':'); return (+a[0] || 0) * 60 + (+a[1] || 0); }
  function m2t(m) { if (m >= 1440) return '00:00'; m = Math.max(0, Math.round(m));   // reaching midnight shows 00:00
    return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
  function isHol(c) { return c === 'phol' || c === 'shol'; }
  function endDateOf(p) { return p.endDate && p.endDate >= p.date ? p.endDate : p.date; }
  function datesOf(p) { var out = [], d = p.date, e = endDateOf(p), n = 0; while (d <= e && n++ < 400) { out.push(d); d = addD(d, 1); } return out; }
  function toMidnight(st, en) { return t2m(en) === 0 && t2m(st) > 0; }   // 23:00 to 00:00 means until midnight, the start of the next day
  function endTimeOf(p) { return p.endTime && toMidnight(p.time, p.endTime) ? '24:00' : p.endTime && t2m(p.endTime) > t2m(p.time) ? p.endTime : (t2m(p.time) + 60 >= 1440 ? '24:00' : m2t(t2m(p.time) + 60)); }
  function ids(p) { return String(p.studentIds || '').split(',').filter(Boolean); }
  /* a group class on a Student Holiday is stored as _g:<group name lower case, URL-encoded> beside the student ids */
  function gOf(i) { return /^_g:/.test(i) ? decodeURIComponent(i.slice(3)) : ''; }
  function gTitle(i) { var k = gOf(i); if (!k) return (stu(i) || {}).name || ''; return (typeof gbName === 'function' ? gbName(k) : k) + ' (group)'; }
  function inGroupOn(s, k, iso) { try { return slotParts(s, { date: iso }).some(function (x) { return /^g:/.test(x.v) && x.v.slice(2).toLowerCase() === k; }); } catch (e) { return false; } }
  function grpHoliday(p, sid, iso) { var s = stu(sid); return !!s && ids(p).some(function (i) { var k = gOf(i); return k && inGroupOn(s, k, iso); }); }
  function stu(id) { return (S.students || []).find(function (x) { return x.id === id; }); }
  function fullDay(iso) { return FULLDAY[dowOf(iso)].slice(0, 3) + ' ' + dmy(iso); }
  var HOLN = ['Personal Holiday', 'Student Holiday', 'Replaced'];
  /* events cancelled one by one (work events that are not weekly classes) are kept in the alarmDefaults setting as _cx: {eventId: 1} */
  function cxMap() { try { return (JSON.parse((S.settings || {}).alarmDefaults || '{}') || {})._cx || {}; } catch (e) { return {}; } }
  /* a holiday covers whole days, or only a time window: from "time" on its first day until "endTime" on its last day */
  function holTimed(p) { return !!((p.time && p.time !== '00:00') || p.endTime); }
  function holWin(p, iso) { return [iso === p.date && p.time ? t2m(p.time) : 0, iso === endDateOf(p) && p.endTime ? t2m(p.endTime) : 1440]; }
  function holText(p, iso) { var w = holWin(p, iso); if (w[0] === 0 && w[1] === 1440) return 'All day'; return (w[0] ? m2t(w[0]) : '00:00') + '–' + (w[1] < 1440 ? m2t(w[1]) : '24:00'); }
  function ovl(a0, a1, b0, b1) { return a0 < b1 && b0 < a1; }
  function hitWin(w, sm, em) { return sm < 0 ? (w[0] === 0 && w[1] === 1440) : ovl(sm, em, w[0], w[1]); }
  function pholHit(iso, sm, em) { return (S.plans || []).some(function (p) { return p.category === 'phol' && p.date <= iso && endDateOf(p) >= iso && hitWin(holWin(p, iso), sm, em); }); }
  /* the NEW event wins: when you confirm a clash, the items it clashed with (listed under _hd[eventId]) are hidden and do not ring until that event is deleted or edited */
  var _hdC = { s: null, o: {} };
  function hdSet() {
    var s = (S.settings || {}).alarmDefaults || ''; if (s === _hdC.s) return _hdC.o; _hdC.s = s; var m = {};
    try { var h = (JSON.parse(s || '{}') || {})._hd || {}; Object.keys(h).forEach(function (w) { h[w].forEach(function (k) { m[k] = 1; }); }); } catch (e) { }
    return (_hdC.o = m);
  }
  function hdWrite(id, keys) {
    var o = {}; try { o = JSON.parse((S.settings || {}).alarmDefaults || '{}') || {}; } catch (e) { }
    var h = o._hd || {}, live = {}; (S.plans || []).forEach(function (p) { live[p.id] = 1; });
    if (keys && keys.length) h[id] = keys; else delete h[id];
    Object.keys(h).forEach(function (k) { if (!live[k]) delete h[k]; });
    if (Object.keys(h).length) o._hd = h; else delete o._hd;
    var js = JSON.stringify(o); if (js === ((S.settings || {}).alarmDefaults || '')) return;
    S.settings = S.settings || {}; S.settings.alarmDefaults = js; op('saveSettings', { alarmDefaults: js });
  }

  window.studentTimes = function (s) { try { return JSON.parse(s.times || '{}') || {}; } catch (e) { return {}; } };
  window.classLabel = function (s) {
    var tag = [s.syllabus, typeof sitLabel === 'function' ? sitLabel(s) : ''].filter(Boolean).join(' ');
    var subj = (typeof subjects === 'function' ? subjects(s) : []).join(', ');
    return s.name + (tag ? ' (' + tag + ')' : '') + (subj ? ' - ' + subj : '');
  };

  /* ---- student holidays ---- */
  function onStudentHoliday(sid, iso, sm, em) {
    return (S.plans || []).some(function (p) { return p.category === 'shol' && p.date <= iso && endDateOf(p) >= iso && (ids(p).indexOf(sid) >= 0 || grpHoliday(p, sid, iso)) && hitWin(holWin(p, iso), sm, em); });
  }

  /* ---- generated Work + commute blocks for one date ---- */
  window.classesOn = function (iso, raw) {
    var dw = dowOf(iso), out = [], ls = null;
    (S.students || []).forEach(function (s) {
      if (!isActiveOn(s, iso) || schedDays(s, iso).indexOf(dw) < 0) return;
      var sa = window.schedAt ? schedAt(s, iso) : { t: studentTimes(s), h: +s.defaultHours || 1 }, tm = sa.t[dw]; if (!tm) return;
      var st = t2m(tm), en = st + Math.round(sa.h * 60);
      if (!ls) ls = (S.lessons || []).filter(function (l) { return l.date === iso && !l.extra; });
      var les = ls.filter(function (l) { return l.studentId === s.id; })[0];
      var rpl = !!les && les.status === 'Cancelled' && les.note === 'Replaced';   // swapped for a replacement class: not shown
      var hid = onStudentHoliday(s.id, iso, st, en) || (!raw && (pholHit(iso, st, en) || hdSet()['v:' + s.id + ':' + iso]));
      var canc = !hid && !!les && les.status === 'Cancelled' && HOLN.indexOf(les.note) < 0 || (!hid && rpl);   // a replaced class stays on its day, struck through
      out.push({ id: 'v:' + s.id + ':' + iso, virtual: 1, kind: 'class', sid: s.id, date: iso, time: m2t(st), endTime: m2t(en), em: en, sm: st,
        title: classLabel(s), category: 'work', holiday: hid || canc, hidden: hid, cancelled: canc, replaced: rpl && !hid, commute: +s.commute || 0 });
    });
    out.sort(function (a, b) { return a.sm - b.sm; });
    return out;
  };
  function commutesFor(classes, iso) {
    /* a replacement or extra class has its own commute, taken from the student's commute time */
    if (iso) classes = classes.concat(extrasOn(iso).filter(function (c) { return c.sm >= 0; }));
    var out = [], live = classes.filter(function (c) { return !c.holiday; });
    live.forEach(function (c) {
      if (!c.commute) return;
      /* the commute ends when the class starts. You cannot commute during another class, so when the hour before it is taken,
         the whole commute moves earlier, to end when that class starts (e.g. class 9-10, then a class at 10 with a 1 hour commute: commute 8-9). */
      var to = c.sm, from = to - c.commute, n = 0, hit;
      while (n++ < 12) {
        hit = null;
        live.forEach(function (o) { if (o !== c && o.sm >= 0 && o.sm < to && o.em > from && (!hit || o.sm < hit.sm)) hit = o; });
        if (!hit) break;
        to = hit.sm; from = to - c.commute;
      }
      if (from < 0 || to <= from) return;
      var nm = (stu(c.sid) || {}).name;
      out.push({ id: 'c:' + c.sid + ':' + c.date + (c.lid ? '#' + c.lid : ''), virtual: 1, kind: 'commute', sid: c.sid, date: c.date, time: m2t(from), endTime: m2t(to), sm: from, em: to, title: 'Commute: ' + nm, names: nm, loc: ((stu(c.sid) || {}).location || '').trim().toLowerCase(), order: c.sm, category: 'commute' });
    });
    /* commutes to the same place that overlap in time are one trip: the longer commute takes priority and the title lists every student, e.g. "Commute: A, B" */
    var merged = [], k;
    out.sort(function (x, y) { return (y.em - y.sm) - (x.em - x.sm) || x.order - y.order; }).forEach(function (c) {
      var m = null;
      if (c.loc) for (k = 0; k < merged.length; k++) if (merged[k].loc === c.loc && c.sm < merged[k].em && c.em > merged[k].sm) { m = merged[k]; break; }
      if (!m) { merged.push(c); c.group = [c]; return; }
      m.group.push(c);
      m.sm = Math.min(m.sm, c.sm); m.em = Math.max(m.em, c.em); m.time = m2t(m.sm); m.endTime = m2t(m.em);
    });
    merged.forEach(function (m) {
      if (m.group.length < 2) return;
      var seen = {}, list = m.group.slice().sort(function (x, y) { return x.order - y.order; }).map(function (g) { return g.names; }).filter(function (n) { return n && !seen[n] && (seen[n] = 1); });
      m.names = list.join(', '); m.title = 'Commute: ' + m.names;
    });
    return merged.sort(function (x, y) { return x.sm - y.sm; });
  }

  /* ---- extra / replacement classes (from Attendance) ---- */
  window.extrasOn = function (iso) {
    return (S.lessons || []).filter(function (l) { return l.extra && l.date === iso && (billable(l) || l.status === 'Scheduled') && stu(l.studentId); }).map(function (l) {
      var s = stu(l.studentId), st = l.time ? t2m(l.time) : -1, en = st >= 0 ? st + Math.round((+l.hours || 1) * 60) : -1;
      return { id: 'x:' + l.id, virtual: 1, kind: 'extra', sid: s.id, date: iso, time: l.time || '', endTime: st >= 0 ? (en >= 1440 ? '00:00' : m2t(en)) : '', sm: st, em: en,
        title: /^(Replacement class for|Additional class)/.test(l.note || '') ? l.note : (l.note || 'Extra class') + ': ' + classLabel(s), who: s.name, category: 'extra', lid: l.id, commute: +s.commute || 0, open: "extraEdit('" + l.id + "')" };
    }).filter(function (c) { return !(hdSet()[c.id] || pholHit(iso, c.sm, c.em)); });
  };

  function repOn(p, iso) { var w = dowOf(iso); return p.repeat === 'daily' || (p.repeat === 'weekdays' && ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].indexOf(w) >= 0); }
  /* ---- automatic wake-up: 1 hour before the first commute of the day, or 10 minutes before the first class when it has no commute.
         Edits are stored as "minutes before" (just that day, or every same weekday), so they follow the first class when it changes. ---- */
  function wkCfg() { try { return (JSON.parse((S.settings || {}).alarmDefaults || '{}') || {})._wk || {}; } catch (e) { return {}; } }
  window.autoWake = function (iso) {
    var D = alDefs(); if (!D.wake.on) return null;
    var manual = (S.plans || []).some(function (p) { return p.category === 'wake' && p.date <= iso && ((p.repeat && repOn(p, iso)) || p.date === iso); });
    if (manual) return null;
    var cls = classesOn(iso).filter(function (c) { return !c.holiday; }), ex = extrasOn(iso).filter(function (c) { return c.sm >= 0; });
    var all = cls.concat(ex).sort(function (a, b) { return a.sm - b.sm; });
    if (!all.length) return null;
    var F = all[0], cm = commutesFor(cls, iso).filter(function (c) { return c.sm <= F.sm; }).sort(function (x, y) { return x.sm - y.sm; })[0];   // the earliest commute of the day, even when it was moved before an earlier class
    var anchor = cm ? cm.sm : F.sm, def = cm ? 60 : 10, w = wkCfg(), dw = dowOf(iso);
    var hasD = w.d && w.d[iso] != null, hasW = w.w && w.w[dw] != null;
    var off = hasD ? +w.d[iso] : (hasW ? +w.w[dw] : def);
    return { time: m2t(Math.max(0, anchor - off)), anchor: anchor, off: off, def: def, kind: cm ? 'commute' : 'class', first: F.title, src: hasD ? 'day' : (hasW ? 'week' : 'auto') };
  };
  function wakeEvent(iso) {
    var a = window.autoWake(iso); if (!a) return null;
    var st = t2m(a.time);
    return { id: 'w:' + iso, virtual: 1, kind: 'wake', date: iso, time: a.time, endTime: m2t(st + 15), sm: st, em: st + 15, category: 'wake', title: 'Wake up',
      note: 'Automatic: ' + a.off + ' min before the first ' + (a.kind === 'commute' ? 'commute' : 'class'), open: "wakeEdit('" + iso + "')" };
  }
  /* ---- everything shown on one date ---- */
  window.dayEvents = function (iso) {
    var cls = classesOn(iso), list = [], cx = cxMap();
    (S.plans || []).forEach(function (p) {
      if (p.repeat && !isHol(p.category) && p.date <= iso && repOn(p, iso)) { list.push(p.date === iso ? p : Object.assign({}, p, { date: iso })); return; }
      if (p.date <= iso && endDateOf(p) >= iso && (isHol(p.category) || p.date === iso || (p.category === 'personal' && p.endDate))) {
        if (isHol(p.category) || (p.category === 'personal' && p.endDate && p.date !== iso)) { list.push(Object.assign({}, p, { _on: iso })); return; }
        if (p.category === 'work') { if (hdSet()[p.id]) return; if (cx[p.id]) { list.push(Object.assign({}, p, { cancelled: 1 })); return; } }
        list.push(p);
      }
    });
    cls.forEach(function (c) { if (!c.hidden) list.push(c); });
    commutesFor(cls, iso).forEach(function (c) { list.push(c); });
    extrasOn(iso).forEach(function (c) { list.push(c); });
    /* a replacement or extra class that was cancelled stays on its day, struck through */
    (S.lessons || []).filter(function (l) { return l.extra && l.date === iso && l.status === 'Cancelled' && stu(l.studentId); }).forEach(function (l) {
      var s = stu(l.studentId), st = l.time ? t2m(l.time) : -1, en = st >= 0 ? st + Math.round((+l.hours || 1) * 60) : -1;
      list.push({ id: 'xc:' + l.id, virtual: 0, kind: 'extra', sid: s.id, date: iso, time: l.time || '', endTime: st >= 0 ? m2t(en) : '', sm: st, em: en, title: /^(Replacement class for|Additional class)/.test(l.note || '') ? l.note : 'Extra class: ' + classLabel(s), who: s.name, category: 'extra', cancelled: 1, holiday: 1, open: "extraEdit('" + l.id + "')" });
    });
    var wk = wakeEvent(iso); if (wk) list.push(wk);
    var f = ui.pc;
    if (f === 'work') list = list.filter(function (p) { return p.category === 'work' || p.category === 'commute' || p.category === 'extra'; });
    else if (f === 'personal') list = list.filter(function (p) { return p.category === 'personal' || p.category === 'wake' || isHol(p.category); });
    return list.sort(function (a, b) {
      var x = isHol(a.category) || !a.time ? -1 : t2m(a.time), y = isHol(b.category) || !b.time ? -1 : t2m(b.time);
      return x - y || (a.category === 'commute' ? -1 : 1);
    });
  };
  window.plansOn = window.dayEvents;

  /* ---- clash finder ---- */
  window.findClashes = function (o) {
    var res = [], dates = datesOf(o), cx = cxMap();
    dates.forEach(function (d) {
      var w = isHol(o.category) ? holWin(o, d) : [t2m(o.time), t2m(endTimeOf(o))], a0 = w[0], a1 = w[1];
      var cls = classesOn(d, true), cand = [];
      cls.forEach(function (c) { if (!c.holiday) cand.push(c); });
      extrasOn(d).forEach(function (c) { if (c.sm >= 0) cand.push(c); });
      (S.plans || []).forEach(function (p) {
        if (p.id === o.id || p.category !== 'work' || p.date !== d || cx[p.id]) return;
        cand.push({ id: p.id, title: p.title, kind: 'work', date: d, time: p.time, endTime: toMidnight(p.time, p.endTime) ? '00:00' : endTimeOf(p), sm: t2m(p.time), em: t2m(endTimeOf(p)), sid: '' });
      });
      cand.forEach(function (c) { if (a0 < c.em && c.sm < a1) res.push(c); });
    });
    return res;
  };
  function clashHtml(list, o) {
    var rows = list.slice(0, 14).map(function (c) {
      return '<li><b>' + esc(c.title) + '</b><br><span class="sub">' + (c.kind === 'work' ? 'Work event' : c.kind === 'extra' ? 'Extra class' : 'Class') + ' · ' + esc(fullDay(c.date)) + ' · ' + c.time + '–' + c.endTime + '</span></li>';
    }).join('');
    return '<div style="margin-bottom:8px">This event clashes with ' + list.length + ' Work item' + (list.length === 1 ? '' : 's') + ':</div><ul style="margin:0;padding-left:18px;display:grid;gap:8px">' + rows + '</ul>'
      + (list.length > 14 ? '<div class="sub" style="margin-top:6px">…and ' + (list.length - 14) + ' more</div>' : '')
      + (o && (o.category === 'personal' || o.category === 'work') ? '<div class="hint" style="margin-top:10px">If you confirm, this new event wins: the items above are removed from the planner and their alarms stop. Deleting this event brings them back.</div>'
        : o && o.category === 'phol' ? '<div class="hint" style="margin-top:10px">If you confirm, these classes are cancelled: they are removed from the planner and their alarms stop.</div>' : '');
  }
  function askClash(list, o) {
    $('mno').textContent = 'Cancel event';
    var p = confirmBox('Clashes with your Work', clashHtml(list, o), 'Confirm event');
    p.then(function () { $('mno').textContent = 'Cancel'; });
    return p;
  }

  /* ---- Holidays => attendance filled in: Student Holiday = Absent, Personal Holiday = Cancelled (for every student) ---- */
  function holStatus(ev) { return ev.category === 'phol' ? ['Cancelled', 'Personal Holiday'] : ['Cancelled', 'Student Holiday']; }
  function holStudents(ev, d) {
    if (ev.category === 'phol') return (S.students || []).filter(isActive);
    var out = ids(ev).filter(function (i) { return !gOf(i); }).map(stu).filter(Boolean);
    (S.students || []).forEach(function (s) { if (out.indexOf(s) < 0 && ids(ev).some(function (i) { var k = gOf(i); return k && (d ? inGroupOn(s, k, d) : groupsOf(s).some(function (g) { return g.toLowerCase() === k; })); })) out.push(s); });
    return out;
  }
  function applyHoliday(ev) {
    var hs = holStatus(ev);
    datesOf(ev).forEach(function (d) {
      holStudents(ev, d).forEach(function (s) {
        if (schedDays(s, d).indexOf(dowOf(d)) < 0) return;
        if (holTimed(ev)) { var tm = schedAt(s, d).t[dowOf(d)]; if (!tm) return; var c0 = t2m(tm); if (!hitWin(holWin(ev, d), c0, c0 + Math.round((window.hrsOn ? hrsOn(s, d) : +s.defaultHours || 1) * 60))) return; }
        var l = S.lessons.find(function (x) { return x.date === d && x.studentId === s.id && !x.extra; });
        if (l && billable(l)) return;   // never overwrite a class that was attended
        if (l) { l.status = hs[0]; l.note = hs[1]; }
        else { l = { id: uid(), date: d, studentId: s.id, hours: window.hrsOn ? hrsOn(s, d) : +s.defaultHours || 1, status: hs[0], note: hs[1], extra: '' }; S.lessons.push(l); }
        op('saveLesson', l);
      });
    });
  }
  function clearHoliday(ev) {
    var hs = holStatus(ev), set = {}; holStudents(ev).forEach(function (s) { set[s.id] = 1; });
    var gone = S.lessons.filter(function (l) { return l.note === hs[1] && l.status === 'Cancelled' && set[l.studentId] && l.date >= ev.date && l.date <= endDateOf(ev); });
    gone.forEach(function (l) { op('deleteLesson', { id: l.id }); });
    S.lessons = S.lessons.filter(function (l) { return gone.indexOf(l) < 0; });
  }
  window.applyHoliday = applyHoliday;

  /* ---- day-before reminder, fed into the alarm engine ---- */
  /* this student's own alarm settings (title, scene, song) for the commute ('c') or class-end ('e') alarm */
  function stCfg(sid, k) { var s = stu(sid) || {}, o = {}; try { o = (JSON.parse(s.alarmCfg || '{}') || {})[k] || {}; } catch (e) {} return o; }
  function evOv(key, k) { var o = {}; try { o = ((JSON.parse((S.settings || {}).alarmDefaults || '{}') || {})._ov || {})[key] || {}; } catch (e) {} return o[k] || {}; }
  window.evOv = evOv;
  function stTh(o, def) { return o.theme && (o.theme === 'std' || TH_NAMES[o.theme]) ? o.theme : (def || 'std'); }
  window.alarmPlans = function () {
    var out = [], today = todayISO(), D = alDefs(), cx = cxMap();
    (S.plans || []).forEach(function (p) {
      if (isHol(p.category)) return;
      if (p.category === 'work' && (cx[p.id] || hdSet()[p.id])) return;
      var days = p.repeat ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map(function (i) { return addD(today, i); }).filter(function (d) { return d >= p.date && repOn(p, d); }) : [p.date];
      days.forEach(function (d) {
        var on = alOn(p), def = D[p.category] || D.work;
        var ev = Object.assign({}, p, { date: d, id: p.repeat ? p.id + '@' + d : p.id, alarm: on ? 1 : '', theme: on ? thRes(p) : 'std', title: on ? (p.alarmName || fmtName(def.name, { title: p.title, time: p.time })) : p.title });
        if (p.category === 'personal' && (p.allDay || +p.notify)) {   // notify before the event; an all-day event notifies from 09:00
          var tot = t2m(p.allDay ? '09:00' : p.time) - (+p.notify || 0); ev.time = m2t(((tot % 1440) + 1440) % 1440); ev.date = addD(d, Math.floor(tot / 1440));
        }
        out.push(ev);
      });
    });
    (S.plans || []).forEach(function (p) {   // personal holiday: packing alarm the evening before, travel-day alarm on the first day
      if (p.category !== 'phol') return;
      var pk = D.hpack, tr = D.htrip, ttl = p.title || 'Holiday';
      if (pk.on && addD(p.date, -1) >= today) out.push({ id: 'pk-' + p.id, title: fmtName(pk.name, { title: ttl }), date: addD(p.date, -1), time: '21:00', category: 'personal', alarm: 1, deviceId: '', note: ttl, virtual: 1, hol: 1, theme: pk.theme || 'std', themeData: p.themeData || '' });
      if (tr.on && p.date >= today) out.push({ id: 'tr-' + p.id, title: fmtName(tr.name, { title: ttl }), date: p.date, time: (p.time && p.time !== '00:00') ? p.time : '06:00', category: 'personal', alarm: 1, deviceId: '', note: ttl, virtual: 1, hol: 1, theme: tr.theme || 'std', themeData: p.themeData || '' });
    });
    /* a Student Holiday rings no alarm: its classes simply drop out of the planner and stop ringing */
    var on; try { on = localStorage.getItem('sd_endalarm') !== 'off'; } catch (e) { on = true; }
    for (var i = -1; i < 14; i++) {   // yesterday too, only for a class that ends after midnight (its end alarm is today)
      var d = addD(today, i), cls = classesOn(d);
      if (i < 0) cls = cls.filter(function (c) { return c.em >= 1440; });
      var aw = i >= 0 && D.wake.on ? window.autoWake(d) : null;
      if (aw) out.push({ id: 'wk-' + d, theme: thRes({ category: 'wake' }), title: fmtName(D.wake.name, {}), date: d, time: aw.time, category: 'wake', alarm: 1, deviceId: '', virtual: 1, note: 'Automatic: ' + aw.off + ' min before the first ' + (aw.kind === 'commute' ? 'commute' : 'class') });
      var cms = commutesFor(cls, d), cmAt = {};
      cms.forEach(function (m) { (m.group || [m]).forEach(function (g) { cmAt[g.sid + '@' + g.order] = 1; }); });
      /* class start: rings for every class when switched on in Settings, for a student whose own class start switch is on, and always for a class that has a commute before it (classes only, never Personal events) */
      var stSeen = {};
      if (i >= 0) cls.filter(function (c) { return !c.holiday; }).concat(extrasOn(d).filter(function (c) { return c.sm >= 0; })).forEach(function (c) {
        var ovS = evOv(c.id, 's'), sc = Object.assign({}, stCfg(c.sid, 's'), ovS);
        if (!D.start.on && !cmAt[c.sid + '@' + c.sm] && !(window.stStartOn && stStartOn(stCfg(c.sid, 's')))) return;
        var gk = grpKey(c, d); if (gk) { var gkk = gk.toLowerCase() + '|' + c.sm + '|' + c.em; if (stSeen[gkk]) return; stSeen[gkk] = 1; }   // a group class rings once, not once per student
        out.push({ id: 'st-' + c.id, theme: stTh(sc, D.start.theme), toneId: ovS.song ? 'ov:' + c.id + ':s' : (sc.song ? 'st:' + c.sid + ':s' : ''), title: fmtName(sc.name || D.start.name, { title: gk ? grpTitle(gk) : c.title, time: c.time, classtime: c.time, student: gk ? grpTitle(gk) : (stu(c.sid) || {}).name }), date: d, time: c.time, category: 'work', alarm: 1, deviceId: '', note: 'Class starts', virtual: 1 });
      });
      if (i >= 0 && D.commute.on) cms.forEach(function (c) {   // rings when it is time to leave
        if (stCfg(c.sid, 'c').on === false) return;   // switched off on the student page
        var s = stu(c.sid) || {}, sc = Object.assign({}, stCfg(c.sid, 'c'), evOv(c.id, 'c')), ovC = evOv(c.id, 'c');
        out.push({ id: 'cm-' + c.id, theme: stTh(sc, thRes({ category: 'commute' })), toneId: ovC.song ? 'ov:' + c.id + ':c' : (sc.song ? 'st:' + c.sid + ':c' : ''), title: fmtName(sc.name || D.commute.name, { student: c.names || s.name, classtime: c.endTime, time: c.time, title: c.title }), date: d, time: c.time, category: 'commute', alarm: 1, deviceId: '', note: 'Time to leave', virtual: 1 });
      });
      var enSeen = {};
      if (on && D.end.on) cls.filter(function (c) { return !c.holiday; }).concat(extrasOn(d).filter(function (c) { return c.sm >= 0 && (i >= 0 || c.em >= 1440); })).forEach(function (c) {   // first ring + 3 snoozes of 5 min
        if (stCfg(c.sid, 'e').on === false) return;   // switched off on the student page
        var gk = grpKey(c, d); if (gk) { var gkk = gk.toLowerCase() + '|' + c.sm + '|' + c.em; if (enSeen[gkk]) return; enSeen[gkk] = 1; }   // a group class rings once, not once per student
        var eDay = c.em >= 1440 ? addD(d, Math.floor(c.em / 1440)) : d, eTime = m2t(((c.em % 1440) + 1440) % 1440);   // 22:00 to 00:00 on Wednesday ends at 00:00 on Thursday
        var ovE = evOv(c.id, 'e'), sc = Object.assign({}, stCfg(c.sid, 'e'), ovE); out.push({ id: 'end-' + c.id, theme: stTh(sc, D.end.theme), toneId: ovE.song ? 'ov:' + c.id + ':e' : (sc.song ? 'st:' + c.sid + ':e' : ''), title: fmtName(sc.name || D.end.name, { title: gk ? grpTitle(gk) : c.title, time: eTime, student: gk ? grpTitle(gk) : (stu(c.sid) || {}).name }), date: eDay, time: eTime, category: 'work', alarm: 1, deviceId: '', note: c.title, virtual: 1, maxRing: END_RINGS, snoozeMs: END_SNOOZE });
      });
    }
    return out;
  };
  window.setEndAlarm = function (on) { try { localStorage.setItem('sd_endalarm', on ? 'on' : 'off'); } catch (e) {} if (typeof nativeSync === 'function') nativeSync(); toast(on ? 'Class-end alarm on' : 'Class-end alarm off'); };

  /* ---- Personal Holiday: message drafts ---- */
  function holTpl() { return String((S.settings || {}).holidayTemplate || '').trim() || HOL_TPL; }
  window.holidayDrafts = function (ev) {
    var groups = {}, order = [];
    datesOf(ev).forEach(function (d) {
      classesOn(d, true).forEach(function (c) {
        if (c.holiday || !hitWin(holWin(ev, d), c.sm, c.em)) return;
        var s = stu(c.sid), key = (s.billTo || s.name);
        if (!groups[key]) { groups[key] = []; order.push(key); }
        groups[key].push(s.name + ' - ' + fullDay(d) + ', ' + c.time + '–' + c.endTime);
      });
    });
    if (!order.length) { toast('No classes are affected by this holiday.'); return; }
    var h = hourNow(), greet = h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening';
    var when = ev.date === endDateOf(ev) ? 'on ' + fullDay(ev.date) : 'from ' + fullDay(ev.date) + ' to ' + fullDay(endDateOf(ev));
    var html = '<div class="hint">One message per parent or payer, covering every affected student. Edit before you send.</div>' + order.map(function (k, i) {
      var msg = holTpl().split('{greeting}').join(greet).split('{name}').join(k).split('{when}').join(when).split('{classes}').join(groups[k].join('\n'));
      return '<div class="card" style="margin-top:10px"><b>' + esc(k) + '</b><textarea id="hd' + i + '" style="min-height:190px;margin-top:6px">' + esc(msg) + '</textarea>'
        + '<div class="tb" style="margin-top:8px"><button class="btn sm" onclick="copyDraft(' + i + ')">Copy</button><button class="btn sm" onclick="waDraft(' + i + ')">Open in WhatsApp</button></div></div>';
    }).join('');
    openDrawer('Messages: ' + (ev.title || 'Personal Holiday'), html, '<button class="btn" onclick="copyAllDrafts(' + order.length + ')">Copy all</button><button class="btn pri" onclick="closeDrawer()">Done</button>');
  };
  window.copyDraft = function (i) { var t = $('hd' + i); t.select(); try { navigator.clipboard.writeText(t.value); } catch (e) { document.execCommand('copy'); } toast('Copied'); };
  window.copyAllDrafts = function (n) {
    var all = []; for (var i = 0; i < n; i++) all.push($('hd' + i).value);
    try { navigator.clipboard.writeText(all.join('\n\n----------\n\n')); toast('All messages copied'); } catch (e) { toast('Copy failed. Use each Copy button.', true); }
  };
  window.waDraft = function (i) { window.open('https://wa.me/?text=' + encodeURIComponent($('hd' + i).value), '_blank'); };

  /* ---- planner page ---- */
  window._pvMap = window._pvMap || {};

  /* ---- Android app: long press a planner event to share it (WhatsApp, Google Calendar, copy) ---- */
  var _evAll = {};
  function evTag(p, iso) { if (!window.AndroidAlarm) return ''; var k = String(p.id) + '|' + iso; _evAll[k] = Object.assign({}, p, { _on: iso }); return ' data-ev="' + esc(k) + '"'; }
  function evInfo(p) {
    var on = p._on || p.date, s = p.sid ? stu(p.sid) : null, r = { title: p.title || CATS[p.category] || 'Event', day: on, end: on, from: '', to: '', loc: '', note: '' };
    if (isHol(p.category)) { r.day = p.date; r.end = endDateOf(p); var w = holWin(p, p.date); if (!(w[0] === 0 && w[1] === 1440)) { r.from = p.time && p.time !== '00:00' ? p.time : ''; r.to = p.endTime || ''; } if (p.category === 'shol') r.note = ids(p).map(gTitle).join(', '); }
    else if (p.category === 'personal' && !p.virtual && p.endDate && p.endDate > p.date) { r.day = p.date; r.end = p.endDate; if (!p.allDay) { r.from = p.time || ''; r.to = p.endTime || ''; } }
    else if (!p.allDay) { r.from = p.time || ''; r.to = p.endTime || ''; }
    if (s) r.loc = [String(s.location || '').trim(), String(s.address || '').trim()].filter(Boolean).join(', ');
    else if (p.location) r.loc = String(p.location).trim();
    var n = [];
    if (r.note) n.push(r.note);
    if (p.who) n.push(p.who); else if (s && p.kind === 'class' && s.name && String(r.title).indexOf(s.name) < 0) n.push(s.name);
    if (p.cancelled) n.push(p.replaced ? 'Class replaced' : 'Class cancelled');
    if (!p.virtual && p.note) n.push(String(p.note));
    if (p.virtual && p.kind !== 'commute') { var en = evOv(p.id, 'n'); if (typeof en === 'string' && en) n.push(en); }
    r.note = n.join(' · ');
    return r;
  }
  function evText(r) {
    var when = FULLDAY[dowOf(r.day)] + ' ' + dmy(r.day) + (r.end > r.day ? ' to ' + FULLDAY[dowOf(r.end)] + ' ' + dmy(r.end) : '');
    var tm = r.from ? r.from + (r.to ? '–' + r.to : '') : 'All day';
    return '*' + r.title + '*\n' + when + ', ' + tm + (r.loc ? '\nLocation: ' + r.loc : '') + (r.note ? '\n' + r.note : '');
  }
  function gcal(r) {
    var ymd = function (iso) { return iso.replace(/-/g, ''); }, dates;
    if (!r.from) dates = ymd(r.day) + '/' + ymd(addD(r.end, 1));   // all day: the end date is the day after
    else {
      var st = t2m(r.from), en = r.to ? t2m(r.to) : st + 60, ed = r.end;
      if (ed === r.day && en <= st) { ed = addD(ed, 1); if (en === st) en = st + 60; }
      if (en >= 1440) { ed = addD(ed, Math.floor(en / 1440)); en = en % 1440; }
      dates = ymd(r.day) + 'T' + m2t(st).replace(':', '') + '00/' + ymd(ed) + 'T' + m2t(en).replace(':', '') + '00';
    }
    var tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(r.title) + '&dates=' + dates + (r.note ? '&details=' + encodeURIComponent(r.note) : '') + (r.loc ? '&location=' + encodeURIComponent(r.loc) : '') + (tz ? '&ctz=' + encodeURIComponent(tz) : '');
  }
  window.evShare = function (k) {
    var p = _evAll[k]; if (!p) return;
    var r = evInfo(p), txt = evText(r); window._evShareR = { txt: txt, url: gcal(r) };
    openDrawer('Share event', '<div class="card" style="white-space:pre-wrap;word-break:break-word;font-size:14px">' + esc(txt.replace(/^\*|\*(?=\n)/g, '')) + '</div>'
      + '<div style="display:grid;gap:8px;margin-top:12px">'
      + '<button class="btn pri" onclick="evShareGo(\'wa\')">' + '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 1-13.5 7.8L3 21l1.2-4.4A9 9 0 1 1 21 12z"/></svg> Send on WhatsApp</button>'
      + '<button class="btn" onclick="evShareGo(\'cal\')"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18M12 14v4M10 16h4"/></svg> Add to Google Calendar</button>'
      + '<button class="btn" onclick="evShareGo(\'copy\')">Copy text</button></div>',
      '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Close</button>');
  };
  window.evShareGo = function (how) {
    var r = window._evShareR; if (!r) return;
    if (how === 'wa') { closeDrawer(); window.open('https://wa.me/?text=' + encodeURIComponent(r.txt), '_blank'); }
    else if (how === 'cal') { closeDrawer(); window.open(r.url, '_blank'); }
    else { var done = function () { toast('Copied'); }; try { navigator.clipboard.writeText(r.txt).then(done, function () { toast('Copy failed', true); }); } catch (e) { toast('Copy failed', true); } }
  };
  (function () {   // long press (about half a second) on an event; a short tap still opens it as before
    var t = null, x0 = 0, y0 = 0, fired = false;
    function clear() { if (t) { clearTimeout(t); t = null; } }
    document.addEventListener('pointerdown', function (e) {
      if (!window.AndroidAlarm) return;
      var el = e.target.closest && e.target.closest('[data-ev]'); fired = false; clear(); if (!el) return;
      x0 = e.clientX; y0 = e.clientY;
      t = setTimeout(function () { t = null; fired = true; try { if (navigator.vibrate) navigator.vibrate(25); } catch (x) {} evShare(el.getAttribute('data-ev')); }, 550);
    }, true);
    document.addEventListener('pointermove', function (e) { if (t && (Math.abs(e.clientX - x0) > 10 || Math.abs(e.clientY - y0) > 10)) clear(); }, true);
    ['pointerup', 'pointercancel', 'scroll'].forEach(function (n) { document.addEventListener(n, clear, true); });
    document.addEventListener('click', function (e) { if (fired && e.target.closest && e.target.closest('[data-ev]')) { fired = false; e.preventDefault(); e.stopPropagation(); } }, true);
    document.addEventListener('contextmenu', function (e) { if (window.AndroidAlarm && e.target.closest && e.target.closest('[data-ev]')) e.preventDefault(); }, true);
  })();
  function pRow2(p) {
    if (p.virtual) window._pvMap[p.id] = p;
    var open = p.open || (p.virtual ? "evAlarm('" + p.id + "','" + p.sid + "')" : "planForm('" + p.id + "')");
    var pd = p.category === 'personal' && !p.virtual, on = p._on || p.date, tm = isHol(p.category) ? '<span class="mono">' + holText(p, p._on || p.date) + '</span>' : pd && p.allDay ? '<span class="mono">All day</span>' : pd && p.endDate && p.endDate > p.date ? '<span class="mono">' + (on === p.date ? esc(p.time) + '–' : on === p.endDate ? '–' + esc(p.endTime || '') : 'All day') + '</span>' : (p.category === 'extra' && !p.time) ? '<span class="mono">No time</span>' : '<span class="mono">' + esc(p.time) + (p.endTime ? '–' + esc(p.endTime) : '') + '</span>';
    var evn = p.virtual && p.kind !== 'commute' && typeof evOv === 'function' ? evOv(p.id, 'n') : '';
    var sub = p.cancelled ? '<span class="sub">' + (p.replaced ? 'Class replaced' : 'Class cancelled') + '</span>' : p.virtual ? ((p.who || (typeof evn === 'string' && evn)) ? '<span class="sub">' + esc([p.who, typeof evn === 'string' ? evn : ''].filter(Boolean).join(' · ')) + '</span>' : '') : ((p.note || p.location) ? '<span class="sub">' + [p.location ? mapLink(p.location) : '', esc(p.note || '')].filter(Boolean).join(' · ') + '</span>' : '');
    var tag = p.category === 'shol' ? '<span class="sub">' + ids(p).map(gTitle).join(', ') + '</span>' : '';
    return '<div class="prow c-' + p.category + (p.cancelled ? ' canc' : '') + '"' + evTag(p, p._on || p.date) + ' onclick="' + open + '">' + tm + '<span class="nm"><span class="tt">' + esc(p.title || CATS[p.category]) + '</span>' + sub + tag + '</span>' + (p.virtual ? '' : alarmTag(p)) + '</div>';
  }
  /* a group class is one event with the group's name; its students are listed under it like a note (display only) */
  function grpKey(c, iso) {
    if (c.kind !== 'class' || c.holiday || c.hidden) return '';
    var st = stu(c.sid); if (!st || !window.slotParts || !window.groupsOf || !groupsOf(st).length) return '';
    var pt = slotParts(st, { date: iso }); return pt.length === 1 && /^g:/.test(pt[0].v) ? pt[0].v.slice(2) : '';
  }
  function grpTitle(g) { return typeof gbName === 'function' ? gbName(g.toLowerCase()) : g; }
  function groupMerge(list, iso) {
    var seen = {}, out = [];
    list.forEach(function (c) {
      var g = grpKey(c, iso), nm = (stu(c.sid) || {}).name;
      if (!g) { out.push(c); return; }
      var key = g.toLowerCase() + '|' + c.time + '|' + c.endTime, m = seen[key];
      if (m) { if (nm && m._ns.indexOf(nm) < 0) m._ns.push(nm); m.who = m._ns.join(', '); return; }
      m = Object.assign({}, c, { title: typeof gbName === 'function' ? gbName(g.toLowerCase()) : g, _ns: nm ? [nm] : [], who: nm || '' });
      seen[key] = m; out.push(m);
    });
    return out;
  }
  PAGES.planner = function () {
    var v = ui.pv, t = todayISO(), label, body = '';
    if (v === 'month') {
      var y = +ui.pd.slice(0, 4), m = +ui.pd.slice(5, 7) - 1, lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7, nd = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      label = MONTHS[m] + ' ' + y;
      body = '<div class="cal">' + DOW7.map(function (d) { return '<div class="dh2">' + d + '</div>'; }).join('');
      for (var i = 0; i < lead; i++) body += '<div class="cell off"></div>';
      for (var d = 1; d <= nd; d++) {
        var iso = y + '-' + ('0' + (m + 1)).slice(-2) + '-' + ('0' + d).slice(-2), ps = groupMerge(dayEvents(iso), iso).filter(function (p) { return p.category !== 'commute'; });
        body += '<div class="cell' + (iso === t ? ' today' : '') + '" onclick="pDay(\'' + iso + '\')" style="cursor:pointer"><button class="dn" onclick="event.stopPropagation();pDay(\'' + iso + '\')" aria-label="Open day">' + d + '</button>'
          + ps.slice(0, 4).map(function (p) {
            if (p.virtual) window._pvMap[p.id] = p;
            var go = p.open || (p.virtual ? "evAlarm('" + p.id + "','" + p.sid + "')" : "planForm('" + p.id + "')");
            return '<span class="chip c-' + p.category + (p.cancelled ? ' canc' : '') + '"' + evTag(p, iso) + ' onclick="event.stopPropagation();' + go + '">' + (p.alarm ? SDI.bell + ' ' : '') + (isHol(p.category) || !p.time ? '' : esc(p.time) + ' ') + esc(p.title || CATS[p.category]) + '</span>';
          }).join('')
          + (ps.length > 4 ? '<span class="sub" style="font-size:12px">+' + (ps.length - 4) + ' more</span>' : '') + '</div>';
      }
      body += '</div>';
    } else if (v === 'week') {
      var ws = wkStart(ui.pd); label = dmy(ws) + ' – ' + dmy(addD(ws, 6));
      body = '<div class="tw">' + [0, 1, 2, 3, 4, 5, 6].map(function (i) {
        var iso = addD(ws, i), ps = groupMerge(dayEvents(iso), iso);
        return '<div class="dayh">' + FULLDAY[dowOf(iso)] + ' ' + dmy(iso) + (iso === t ? ' · Today' : '') + '</div>' + (ps.length ? ps.map(pRow2).join('') : '<div class="sub" style="padding:10px 14px">Nothing planned</div>');
      }).join('') + '</div>';
    } else {
      var ps2 = groupMerge(dayEvents(ui.pd), ui.pd); label = FULLDAY[dowOf(ui.pd)] + ' ' + dmy(ui.pd);
      body = '<div class="tw">' + (ps2.length ? ps2.map(pRow2).join('') : '<div class="empty">Nothing planned. Tap “New item” to add something.</div>') + '</div>';
    }
    var perm = ('Notification' in window) ? Notification.permission : 'unsupported';
    var banner = (window.AndroidAlarm ? !nativeOk() : perm !== 'granted') ? '<div class="card" style="margin-bottom:12px;border-color:var(--amb)">Alarms need notifications and sound enabled on this device. <button class="btn sm" onclick="enableAlerts()">Turn on alarms</button></div>' : '';
    var noTime = (S.students || []).filter(function (s) { return isActive(s) && schedDays(s).length && !schedDays(s).some(function (d) { return studentTimes(s)[d]; }); });
    var tip = noTime.length ? '<div class="card" style="margin-bottom:12px;border-color:var(--amb)">' + noTime.length + ' student' + (noTime.length === 1 ? ' has' : 's have') + ' class days but no class time, so ' + (noTime.length === 1 ? 'it is' : 'they are') + ' not on the planner yet: <b>' + noTime.map(function (s) { return esc(s.name); }).join(', ') + '</b>. Open Students and set the time for each class day.</div>' : '';
    return '<div class="head"><h1>Planner</h1><div class="seg">' + ['month', 'week', 'day'].map(function (x) { return '<button class="' + (v === x ? 'on' : '') + '" onclick="pView(\'' + x + '\')">' + x[0].toUpperCase() + x.slice(1) + '</button>'; }).join('') + '</div>'
      + '<button class="btn pri" onclick="planForm(null,\'' + (v === 'day' ? ui.pd : t) + '\')">+ New item</button></div>' + banner + tip
      + '<div class="tb plnav" style="margin-bottom:14px">'
      + fIcon('<select onchange="ui.pc=this.value;render()" aria-label="Filter"><option value="">All</option><option value="personal"' + (ui.pc === 'personal' ? ' selected' : '') + '>Personal</option><option value="work"' + (ui.pc === 'work' ? ' selected' : '') + '>Work</option></select>', !!ui.pc, 'Filter: all, work or personal')
      + '<b class="pld" style="margin:0 8px">' + label + '</b><button class="btn arw" onclick="pNav(-1)" aria-label="Previous">' + ARW_L + '</button><button class="btn" onclick="ui.pd=todayISO();render()">Today</button><button class="btn arw" onclick="pNav(1)" aria-label="Next">' + ARW_R + '</button></div>' + body;
  };

  /* ---- new / edit form ---- */
  window.pcat = function () {
    var c = $('pC').value, h = isHol(c);
    var per = c === 'personal', ad = per && $('pAd').checked;
    $('pTimeRow').style.display = h || ad ? 'none' : '';
    $('pHRow').style.display = h ? '' : 'none';
    $('pEndRow').style.display = h || per ? '' : 'none';
    $('pDL').textContent = h ? 'Date / From' : per ? 'Start date' : 'Date'; $('pEdL').textContent = h ? 'To (last day)' : 'End date';
    $('pAdBox').style.display = per ? '' : 'none'; $('pLocBox').style.display = per ? '' : 'none'; $('pNfBox').style.display = per ? '' : 'none';
    $('pStud').style.display = c === 'shol' ? '' : 'none';
    $('pAlarmBox').style.display = h ? 'none' : '';
    $('pEtBox').style.display = c === 'wake' ? 'none' : '';
    $('pRepBox').style.display = c === 'wake' ? '' : 'none';
    palMode(); if (window.thDraw) thDraw();
    $('pTHint').textContent = c === 'phol' ? 'Blocks every day you pick, or only the hours you set below. Classes in that period are cancelled, removed from the planner and their alarms stop. If it clashes with your classes, you will get draft messages for the affected parents.' : c === 'shol' ? 'Cancels each ticked student\'s classes in that period (remark: Student Holiday), removes them from the planner and stops their alarms (no reminder alarm). Set times below to cover only part of a day.' : '';
  };
  window.pDate = function () { var s = $('pD').value, e = $('pEd'); if (s && e && (!e.value || e.value < s)) e.value = s; };
  window.pStart = function () { var s = $('pTm').value; if (s && (!$('pEt').value || t2m($('pEt').value) <= t2m(s))) $('pEt').value = m2t(t2m(s) + 60); };
  window.palMode = function () {
    var m = $('pAM'); if (!m) return; var c = $('pC').value, d = alDefs()[c] || alDefs().work;
    $('pAcust').style.display = m.value === 'c' ? 'grid' : 'none';
    $('pAH').textContent = m.value === 'd' ? 'Default for this category: ' + (d.on ? 'rings as “' + d.name + '”' : 'no alarm') + '. Change it in Settings → Default alarm settings.' : 'Only this event uses these settings.';
  };
  /* custom notification: a number and a unit (minutes, hours, days, weeks), saved as minutes before the event */
  window.nfUnit = function (m) { m = +m || 0; var us = [10080, 1440, 60, 1]; for (var i = 0; i < us.length; i++) if (m && m % us[i] === 0) return { n: m / us[i], u: us[i] }; return { n: m || 1, u: 1 }; };
  window.nfRead = function () {
    var v = $('pNf').value; if (v === '0') return '';
    if (v !== 'c') return v;
    var n = Math.max(1, Math.min(999, Math.round(+$('pNfN').value || 0))), u = +$('pNfU').value || 1;
    return String(n * u);
  };
  /* location: a link that opens the place in a maps or navigation app on the phone */
  window.mapHref = function (q) {
    q = String(q || '').trim(); if (!q) return '';
    return window.AndroidAlarm ? 'geo:0,0?q=' + encodeURIComponent(q) : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
  };
  window.mapLink = function (q, label) { var h = mapHref(q); return h ? '<a class="maplk" href="' + esc(h) + '" target="_blank" rel="noopener" onclick="event.stopPropagation()">' + esc(label || q) + '</a>' : ''; };
  window.pLocLink = function () { var el = $('pLocL'), q = $('pLoc') ? $('pLoc').value.trim() : ''; if (el) el.innerHTML = q ? 'Open in maps: ' + mapLink(q) : 'Type a place and a link to open it in your maps app appears here.'; };
  window.planForm = function (id, date, preset) {
    var p = id ? S.plans.find(function (x) { return x.id === id; }) : Object.assign({ title: '', date: date || ui.pd, time: '09:00', endTime: '10:00', category: 'work', alarm: 'd', deviceId: '', note: '', endDate: '', studentIds: '', alarmName: '', repeat: '' }, preset || {});
    if (!p) return;
    var sel = {}; ids(p).forEach(function (i) { sel[i] = 1; });
    var act = (S.students || []).filter(function (s) { return isActive(s) || sel[s.id]; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    openDrawer(id ? 'Edit item' : 'New item',
      '<div><label>Type</label><select id="pC" onchange="pcat()">' + Object.keys(CATS).map(function (k) { return '<option value="' + k + '"' + (p.category === k ? ' selected' : '') + '>' + ({ work: 'Red: Work', personal: 'Blue: Personal', wake: 'Yellow: Wake-up', phol: 'Amber: Personal Holiday', shol: 'Grey: Student Holiday' })[k] + '</option>'; }).join('') + '</select><div class="hint" id="pTHint"></div></div>'
      + '<div id="pStud"><label>Which students or group classes are on holiday?</label><div class="days">' + act.map(function (s) { return '<label class="chk day"><input type="checkbox" class="pst" value="' + s.id + '"' + (sel[s.id] ? ' checked' : '') + '> ' + esc(s.name) + '</label>'; }).join('') + '</div>' + (typeof groupNames === 'function' && groupNames().length ? '<label style="margin-top:10px">Group classes</label><div class="days">' + groupNames().map(function (g) { var v = '_g:' + encodeURIComponent(g.toLowerCase()); return '<label class="chk day"><input type="checkbox" class="pst" value="' + v + '"' + (sel[v] ? ' checked' : '') + '> ' + esc(g) + '</label>'; }).join('') + '</div>' : '') + '</div>'
      + '<div><label>Title' + '</label><input id="pT" value="' + esc(p.title) + '" placeholder="Optional for holidays"></div>'
      + '<label class="chk" id="pAdBox"><input type="checkbox" id="pAd" onchange="pcat()"' + (p.allDay ? ' checked' : '') + '> All day</label>'
      + '<div class="row2"><div><label id="pDL">Date / From</label><input type="date" id="pD" value="' + p.date + '" onchange="pDate()"></div><div id="pEndRow"><label id="pEdL">To (last day)</label><input type="date" id="pEd" value="' + esc(p.endDate || p.date) + '"></div></div>'
      + '<div class="row2" id="pTimeRow"><div><label>Start time</label><input type="time" id="pTm" value="' + esc(p.time) + '" onchange="pStart()"></div><div id="pEtBox"><label>End time</label><input type="time" id="pEt" value="' + esc(endTimeOf(p)) + '"></div></div>'
      + '<div class="row2" id="pHRow"><div><label>From time (optional)</label><input type="time" id="pHs" value="' + (isHol(p.category) && p.time && p.time !== '00:00' ? esc(p.time) : '') + '"></div><div><label>Until time (optional)</label><input type="time" id="pHe" value="' + (isHol(p.category) ? esc(p.endTime || '') : '') + '"></div><div class="hint" style="grid-column:1/-1">The first time is on the first day and the second time is on the last day. Leave both empty for whole days.</div></div>'
      + '<div id="pLocBox"><label>Location</label><input id="pLoc" value="' + esc(p.location || '') + '" placeholder="Place name or address" oninput="pLocLink()" autocomplete="off"><div class="hint" id="pLocL"></div></div>'
      + (function () {
          var nv = String(p.notify || '0'), pre = ['0', '5', '10', '15', '30', '60', '1440'], cus = pre.indexOf(nv) < 0, cu = nfUnit(+nv);
          return '<div id="pNfBox"><label>Notification</label><select id="pNf" onchange="$(\'pNfC\').style.display=this.value===\'c\'?\'\':\'none\'">' + [['0', 'At time of event'], ['5', '5 minutes before'], ['10', '10 minutes before'], ['15', '15 minutes before'], ['30', '30 minutes before'], ['60', '1 hour before'], ['1440', '1 day before'], ['c', 'Custom…']].map(function (x) { return '<option value="' + x[0] + '"' + ((cus ? x[0] === 'c' : nv === x[0]) ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>'
            + '<div class="nfc" id="pNfC" style="' + (cus ? '' : 'display:none') + '"><input id="pNfN" type="number" min="1" max="999" step="1" inputmode="numeric" value="' + (cus ? cu.n : 1) + '" aria-label="How many"><select id="pNfU" aria-label="Unit">' + [['1', 'minutes'], ['60', 'hours'], ['1440', 'days'], ['10080', 'weeks']].map(function (u) { return '<option value="' + u[0] + '"' + (String(cus ? cu.u : 1440) === u[0] ? ' selected' : '') + '>' + u[1] + '</option>'; }).join('') + '</select><span class="sub">before</span></div></div>';
        })()
      + '<div id="pRepBox"><label>Repeat</label><select id="pRep"><option value="">Once</option><option value="daily"' + (p.repeat === 'daily' ? ' selected' : '') + '>Every day</option><option value="weekdays"' + (p.repeat === 'weekdays' ? ' selected' : '') + '>Mon to Fri</option></select></div>'
      + '<div id="pAlarmBox" style="display:grid;gap:12px"><div><label>Alarm</label><select id="pAM" onchange="palMode()"><option value="d"' + (p.alarm === 'd' ? ' selected' : '') + '>Use the default for this category</option><option value="c"' + (p.alarm === 'd' ? '' : ' selected') + '>Custom alarm for this event</option></select><div class="hint" id="pAH"></div></div>'
      + '<div id="pAcust" style="display:grid;gap:12px"><label class="chk"><input type="checkbox" id="pA"' + (p.alarm && p.alarm !== 'd' ? ' checked' : '') + '> Ring an alarm at the start time</label>'
      + '<div><label>Alarm name</label><input id="pAN" value="' + esc(p.alarmName || '') + '" placeholder="Leave empty for the default name"></div>'
      + '<label class="chk"><input type="checkbox" id="pDev"' + (p.deviceId ? ' checked' : '') + '> Ring on one device only' + (p.deviceId ? (p.deviceId === DEVICE ? ' (this device)' : ' (another device)') : ' (this device)') + '</label></div></div>'
      + '<div id="pThBox"></div>'
      + '<div><label>Note (optional)</label><input id="pN" value="' + esc(p.note) + '"></div>',
      (id ? '<button class="btn dng" onclick="delPlan(\'' + id + '\')">Delete</button>' : '') + (id && p.category === 'work' ? '<button class="btn" onclick="planCancel(\'' + id + '\')">' + (cxMap()[id] ? 'Restore event' : 'Class cancelled') + '</button>' : '') + (id && p.category === 'phol' ? '<button class="btn" onclick="holidayDrafts(S.plans.find(function(x){return x.id===\'' + id + '\'}))">Draft messages</button>' : '') + '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="savePlan(\'' + (id || '') + '\')">Save</button>');
    pLocLink();
    window._thEdit = { id: id || uid(), theme: p.theme || 'd', data: (function () { try { return JSON.parse(p.themeData || '{}') || {}; } catch (e) { return {}; } })() };
    pcat();
  };
  window.savePlan = function (id) {
    var old = id ? S.plans.find(function (x) { return x.id === id; }) : null, c = $('pC').value, h = isHol(c), per = c === 'personal', ad = per && $('pAd').checked;
    var multi = per && $('pEd').value && $('pEd').value > $('pD').value;
    var o = { id: id || (window._thEdit && window._thEdit.id) || uid(), title: $('pT').value.trim(), date: $('pD').value, category: c, note: $('pN').value.trim(),
      time: h ? ($('pHs').value || '00:00') : ad ? '00:00' : $('pTm').value, endTime: h ? ($('pHe').value || '') : ad ? '' : $('pEt').value, endDate: h ? ($('pEd').value || $('pD').value) : multi ? $('pEd').value : '',
      allDay: ad ? 1 : '', location: per ? $('pLoc').value.trim().slice(0, 100) : '', notify: per ? nfRead() : '',
      studentIds: c === 'shol' ? [].slice.call(document.querySelectorAll('.pst:checked')).map(function (x) { return x.value; }).join(',') : '',
      alarm: h ? '' : ($('pAM').value === 'd' ? 'd' : ($('pA').checked ? 1 : '')), alarmName: !h && $('pAM').value === 'c' ? $('pAN').value.trim() : '', repeat: c === 'wake' ? $('pRep').value : '',
      deviceId: !h && $('pAM').value === 'c' && $('pDev').checked ? ((old && old.deviceId) || DEVICE) : '' };
    if (!h && window.thRead) { var th = thRead(); o.theme = th.theme; o.themeData = th.data; }
    if (c === 'wake') { o.endTime = m2t(t2m(o.time) + 15); if (!o.title) o.title = 'Wake up'; }
    var pst = document.querySelector('.pst');
    if (!formCheck([   // every missing field at once (form checks in index.html)
      ['pD', !o.date, 'Choose the date.'],
      ['pTm', !h && !ad && !o.time, 'Add the start time.'],
      ['pEt', !h && !ad && !o.endTime, 'Add the end time.'],
      ['pT', !h && !o.title, 'Add a title.'],
      [pst ? (pst.closest('div') || pst) : 'pC', c === 'shol' && !o.studentIds, 'Tick at least one student.']
    ])) return;
    if (per && $('pEd').value && $('pEd').value < o.date) { formErr('pEd', 'The end date must be on or after the start date.'); return; }
    if (!o.date || (!h && !ad && (!o.time || !o.endTime))) { toast('Add a date' + (h ? '.' : ', start time and end time.'), true); return; }
    if (!h && !ad && !multi && t2m(o.endTime) <= t2m(o.time) && !toMidnight(o.time, o.endTime)) { formErr('pEt', 'The end time must be after the start time.'); return; }
    if (h && o.endDate < o.date) { formErr('pEd', 'The last day must be on or after the first day.'); return; }
    if (h && o.endDate === o.date && o.endTime && t2m(o.endTime) <= t2m(o.time)) { formErr('pHe', 'The until time must be after the from time.'); return; }
    if (c === 'shol' && !o.studentIds) { toast('Tick at least one student.', true); return; }
    if (!o.title) { if (!h) { toast('Add a title.', true); return; } o.title = c === 'phol' ? 'Personal Holiday' : 'Student Holiday: ' + ids(o).map(gTitle).join(', '); }
    var clashes = c === 'shol' || ad || multi ? [] : findClashes(o);
    function commit() {
      if (old && isHol(old.category)) clearHoliday(old);
      S.plans = (S.plans || []).filter(function (x) { return x.id !== o.id; }); S.plans.push(o);
      hdWrite(o.id, (c === 'personal' || c === 'work') ? clashes.map(function (x) { return x.id; }).filter(Boolean) : null);
      op('savePlan', o); if (isHol(c)) applyHoliday(o);
      if (c === 'shol' && /^Message: /.test(o.note || '') && window.mqDone) mqDone();   // a holiday read from a message is now saved
      stash(); closeDrawer(); if (o.alarm) unlockAudio(); render();
      if (c === 'shol') toast('Saved. Their classes are marked Cancelled (Student Holiday).');
      if (c === 'phol') toast('Saved. All classes in these dates are marked Cancelled and alarms are snoozed.');
      if (c === 'phol' && clashes.some(function (x) { return x.kind === 'class'; })) holidayDrafts(o);
    }
    if (clashes.length) askClash(clashes, o).then(function (ok) { if (ok) commit(); else { closeDrawer(); toast('Event cancelled.'); } });
    else commit();
  };
  window.delPlan = function (id) {
    var p = S.plans.find(function (x) { return x.id === id; });
    if (p && isHol(p.category)) clearHoliday(p);
    S.plans = S.plans.filter(function (x) { return x.id !== id; }); op('deletePlan', { id: id }); if (cxMap()[id]) cxWrite(id, false); hdWrite(id, null); stash(); closeDrawer(); render();
  };

  /* ---- cancelling a work event ---- */
  function cxWrite(id, on) {
    var o = {}; try { o = JSON.parse((S.settings || {}).alarmDefaults || '{}') || {}; } catch (e) { }
    o._cx = o._cx || {}; if (on) o._cx[id] = 1; else delete o._cx[id];
    var live = {}; (S.plans || []).forEach(function (p) { live[p.id] = 1; }); Object.keys(o._cx).forEach(function (k) { if (!live[k]) delete o._cx[k]; });
    if (!Object.keys(o._cx).length) delete o._cx;
    var js = JSON.stringify(o); S.settings = S.settings || {}; S.settings.alarmDefaults = js; op('saveSettings', { alarmDefaults: js });
  }
  window.planCancel = function (id) { var on = !cxMap()[id]; cxWrite(id, on); stash(); closeDrawer(); toast(on ? 'Class cancelled. It no longer rings.' : 'Event restored'); render(); };
  /* a weekly class: becomes a cancelled lesson in Attendance */
  window.clsCancel = function (sid, iso, on) {
    var s0 = stu(sid); if (!s0) return;
    var l = (S.lessons || []).filter(function (x) { return x.date === iso && x.studentId === sid && !x.extra; })[0];
    if (on) {
      if (window.beforeStart && beforeStart(s0, iso)) { toast(s0.name + ' starts on ' + dmy(startOf(s0)) + '. A class before that cannot be cancelled.', true); return; }
      if (l && billable(l)) { toast('This class is already marked as attended. Untick it in Attendance first.', true); return; }
      var nt = ((document.getElementById('evNote') || {}).value || '').trim().slice(0, 300);   // the note typed on this screen goes with the cancelled lesson
      if (l) { l.status = 'Cancelled'; l.note = nt || (HOLN.indexOf(l.note) < 0 && l.note) || 'Cancelled'; }
      else { l = { id: uid(), date: iso, studentId: sid, hours: window.hrsOn ? hrsOn(s0, iso) : +s0.defaultHours || 1, status: 'Cancelled', note: nt || 'Cancelled', extra: '' }; S.lessons.push(l); }
      op('saveLesson', l); toast('Class cancelled. It is now a cancelled lesson in Attendance.');
    } else if (l && l.status === 'Cancelled' && HOLN.indexOf(l.note) < 0) {
      S.lessons = S.lessons.filter(function (x) { return x.id !== l.id; }); op('deleteLesson', { id: l.id }); toast('Class restored');
    }
    stash(); closeDrawer(); render();
  };
  /* a regular class that a replacement class takes the place of: removed from the planner (and counted as a cancelled lesson in the reports) */
  window.clsReplaced = function (sid, iso) {
    var s0 = stu(sid); if (!s0) return;
    var l = (S.lessons || []).filter(function (x) { return x.date === iso && x.studentId === sid && !x.extra; })[0];
    if (l && billable(l)) return;
    if (l) { l.status = 'Cancelled'; l.note = 'Replaced'; }
    else { l = { id: uid(), date: iso, studentId: sid, hours: window.hrsOn ? hrsOn(s0, iso) : +s0.defaultHours || 1, status: 'Cancelled', note: 'Replaced', extra: '' }; S.lessons.push(l); }
    op('saveLesson', l);
  };
  /* ---- a replacement class that is cancelled or deleted: its original class date becomes "Cancelled" again, not "Replaced" ---- */
  var REPX = /^Replacement class for (\d{2}\/\d{2})/, repSeen = {};
  function unReplace(x) {   // x: the replacement lesson (or what was kept of it after it was deleted)
    var m = REPX.exec(x.note || ''); if (!m) return 0;
    var live = (S.lessons || []).some(function (y) { return y.id !== x.id && y.extra && y.studentId === x.studentId && y.status !== 'Cancelled' && (REPX.exec(y.note || '') || [])[1] === m[1]; });
    if (live) return 0;   // another replacement for that date is still on
    var best = null, dist = function (o) { return Math.abs(new Date(o.date) - new Date(x.date)); };
    (S.lessons || []).forEach(function (o) { if (!o.extra && o.studentId === x.studentId && o.status === 'Cancelled' && o.note === 'Replaced' && dm(String(o.date)) === m[1] && (!best || dist(o) < dist(best))) best = o; });
    if (!best) return 0;
    best.note = 'Cancelled'; op('saveLesson', best); return 1;
  }
  function fixReplaced() {
    var n = 0;
    (S.lessons || []).forEach(function (x) { if (!x.extra || !REPX.test(x.note || '')) return; repSeen[x.id] = { id: x.id, studentId: x.studentId, date: x.date, note: x.note }; if (x.status === 'Cancelled') n += unReplace(x); });
    if (n) stash();
  }
  var op0 = window.op;
  window.op = function (action, p) {
    var r = op0.apply(this, arguments);
    if (action === 'deleteLesson' && p && repSeen[p.id]) { var x = repSeen[p.id]; delete repSeen[p.id]; unReplace(x); stash(); }
    else if (action === 'saveLesson' && p && p.extra && p.status === 'Cancelled' && REPX.test(p.note || '')) { unReplace(p); }
    return r;
  };
  var render1 = window.render;
  window.render = function () { try { if (typeof S !== 'undefined' && S && S.lessons) fixReplaced(); } catch (e) {} return render1.apply(this, arguments); };

  window.extraCancel = function (lid) {
    var l = (S.lessons || []).filter(function (x) { return x.id === lid; })[0]; if (!l) return;
    var nt = ((document.getElementById('evNote') || {}).value || '').trim().slice(0, 200);
    l.status = 'Cancelled'; if (nt) l.note = ((l.note || '') + ' · ' + nt).replace(/^ · /, ''); op('saveLesson', l); stash(); closeDrawer(); toast('Class cancelled. Change it back in Attendance → Records.'); render();
  };

  /* ---- Settings: holiday message wording ---- */
  var prevSettings = PAGES.settings;
  PAGES.settings = function () {
    var eo; try { eo = localStorage.getItem('sd_endalarm') !== 'off'; } catch (e) { eo = true; }
    return prevSettings() + '<div class="card" style="max-width:640px;margin-top:12px;display:grid;gap:8px"><strong>Class-end alarm</strong><label class="chk"><input type="checkbox"' + (eo ? ' checked' : '') + ' onchange="setEndAlarm(this.checked)"> Ring an alarm when each class ends (this device)</label><div class="hint">Applies to weekly and extra classes. You can snooze it up to 3 times, 5 minutes each.</div></div>'
      + '<div class="card" style="max-width:640px;margin-top:12px;display:grid;gap:12px"><strong>Personal Holiday message</strong>'
      + '<textarea id="setHol" style="min-height:170px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px">' + esc(holTpl()) + '</textarea>'
      + '<div class="hint">Placeholders: <b>{greeting}</b>, <b>{name}</b> (Bill to), <b>{when}</b> (the dates), <b>{classes}</b> (the affected classes, one line each).</div>'
      + '<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn pri" onclick="saveHolTpl()">Save wording</button><button class="btn" onclick="$(\'setHol\').value=HOL_TPL">Reset to original</button></div></div>';
  };
  window.saveHolTpl = function () {
    var v = $('setHol').value, p = { bankDetails: (S.settings || {}).bankDetails || '', holidayTemplate: v.trim() === HOL_TPL ? '' : v };
    var had = (S.settings || {}).holidayTemplate; S.settings = Object.assign(S.settings || {}, p); op('saveSettings', p); stash(); toast('Wording saved'); if (p.holidayTemplate && !had) staleScript();
  };

  setInterval(function () { if (typeof nativeSync === 'function') nativeSync(); }, 1800000);   // keeps the next 14 days of class-end alarms scheduled
  if (typeof render === 'function' && typeof ui !== 'undefined' && ui.page === 'planner') render();
})();
