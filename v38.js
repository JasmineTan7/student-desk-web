/* Student Desk v38: 24-hour time boxes, Available timings, default alarm settings, Android alarm sound.
   Loaded after planner2.js. */
(function () {
  'use strict';
  function $(i) { return document.getElementById(i); }

  /* ---------- 24-hour time boxes (browsers show 12-hour clocks for type="time", so they become HH:MM boxes) ---------- */
  function fix24(el) {
    if (el.__t24) return; el.__t24 = 1;
    var v = el.value; el.type = 'text'; el.value = v;
    el.setAttribute('inputmode', 'numeric'); el.setAttribute('maxlength', '5'); el.setAttribute('placeholder', 'HH:MM'); el.setAttribute('autocomplete', 'off');
    el.style.width = el.style.width || '96px'; el.style.textAlign = 'center';
  }
  function scan(root) { (root || document).querySelectorAll('input[type="time"]').forEach(fix24); }
  new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) { if (n.matches && n.matches('input[type="time"]')) fix24(n); else if (n.querySelectorAll) scan(n); } }); }); }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('input', function (e) {
    var el = e.target; if (!el || !el.__t24 || e.inputType === 'deleteContentBackward') return;
    var d = el.value.replace(/\D/g, '').slice(0, 4); el.value = d.length > 2 ? d.slice(0, 2) + ':' + d.slice(2) : (d.length === 2 ? d + ':' : d);
  });
  document.addEventListener('change', function (e) {   // capture phase: tidy the value before the page's own handler reads it
    var el = e.target; if (!el || !el.__t24) return;
    var d = el.value.replace(/\D/g, ''); if (!d) { el.value = ''; return; }
    var h, m; if (d.length <= 2) { h = +d; m = 0; } else if (d.length === 3) { h = +d.slice(0, 1); m = +d.slice(1); } else { h = +d.slice(0, 2); m = +d.slice(2); }
    if (h > 23) h = 23; if (m > 59) m = 59; el.value = ('0' + h).slice(-2) + ':' + ('0' + m).slice(-2);
  }, true);
  scan();

  /* ---------- Personal Holiday: planner alarms stay quiet from the first day to the last day, and ring again the next day ---------- */
  var _plannerOn = window.plannerOn;
  if (typeof _plannerOn === 'function') window.plannerOn = function (p) {
    var d = String(p && p.date || '');
    if (p && p.hol) return _plannerOn(p);   // the holiday's own packing and travel alarms still ring
    if ((S.plans || []).some(function (x) { return x.category === 'phol' && x.date <= d && (x.endDate && x.endDate >= x.date ? x.endDate : x.date) >= d; })) return false;
    return _plannerOn(p);
  };
  var _alarmTag = window.alarmTag;
  if (typeof _alarmTag === 'function') window.alarmTag = function (p) {
    if (p && p.alarm === 'd') { var d = (window.alarmDefs ? alarmDefs() : {})[p.category]; return _alarmTag(Object.assign({}, p, { alarm: d && d.on ? 1 : '' })); }
    return _alarmTag(p);
  };

  /* ---------- Available timings (pop-up) ---------- */
  function t2m(t) { var a = String(t || '0:0').split(':'); return (+a[0] || 0) * 60 + (+a[1] || 0); }
  function m2t(m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
  function prefs() { var o = { from: '07:00', to: '22:00', min: 60 }; try { Object.assign(o, JSON.parse(localStorage.getItem('sd_avail') || '{}')); } catch (e) {} return o; }
  function locOf(sid) { var s = (S.students || []).find(function (x) { return x.id === sid; }); return s && s.location ? s.location : ''; }
  function freeSlots(iso, pf, evsIn) {
    var evs = evsIn || dayEvents(iso), a0 = t2m(pf.from), a1 = t2m(pf.to);
    if (evs.some(function (e) { return e.category === 'phol'; })) return { off: 'Personal holiday' };
    var busy = [];
    evs.forEach(function (e) {
      if (e.category === 'phol' || e.category === 'shol' || e.category === 'wake' || e.holiday || e.cancelled) return;
      if (!e.time) return;
      var st = t2m(e.time), en = e.endTime ? t2m(e.endTime) : st + 60; if (en === 0 && st > 0) en = 1440; if (en <= st) en = st + 60;
      busy.push({ s: st, e: en, sid: e.sid && e.kind !== 'commute' ? e.sid : (e.kind === 'commute' ? e.sid : ''), kind: e.kind || e.category });
    });
    busy.sort(function (x, y) { return x.s - y.s; });
    var merged = []; busy.forEach(function (b) { var l = merged[merged.length - 1]; if (l && b.s <= l.e) { l.e = Math.max(l.e, b.e); if (b.sid && b.kind !== 'commute') l.sid = b.sid; if (b.sid) l.sidAny = b.sid; } else merged.push({ s: b.s, e: b.e, sid: b.kind === 'commute' ? '' : b.sid, sidAny: b.sid }); });
    var out = [], cur = a0;
    function push(x, y, prev, next) {
      if (y - x < pf.min) return;
      var pl = prev && prev.sid ? locOf(prev.sid) : '', nl = next ? locOf(next.sidAny || next.sid) : '';
      var where = pl && nl ? (pl === nl ? pl : pl + ' → ' + nl) : pl ? 'after ' + pl : nl ? 'before ' + nl : 'no classes';
      out.push({ s: x, e: y, where: where });
    }
    var prev = null;
    merged.forEach(function (b) { if (b.e <= a0) { prev = b; return; } if (b.s >= a1) return; push(cur, Math.min(b.s, a1), prev, b); cur = Math.max(cur, b.e); prev = b; });
    if (cur < a1) push(cur, a1, prev, null);
    return { slots: out };
  }
  /* the fixed weekly schedule only: each student's class days and times, plus the commute before each class. One-off changes are ignored here. */
  function weeklyBlocks(dw, iso) {
    var cls = [];
    (S.students || []).forEach(function (s) {
      if (!isActiveOn(s, iso) || schedDays(s, iso).indexOf(dw) < 0) return;
      var sa = schedAt(s, iso), tm = sa.t[dw]; if (!tm) return;
      var st = t2m(tm), en = st + Math.round(sa.h * 60);
      cls.push({ sid: s.id, sm: st, em: en, commute: +s.commute || 0 });
    });
    var evs = [];
    cls.forEach(function (c) {
      evs.push({ category: 'work', kind: 'class', sid: c.sid, time: m2t(c.sm), endTime: m2t(c.em) });
      if (!c.commute) return;
      var from = c.sm - c.commute, prev = 0;
      cls.forEach(function (o) { if (o !== c && o.em <= c.sm && o.em > prev) prev = o.em; });
      if (prev > from) from = prev;
      if (from < c.sm) evs.push({ category: 'commute', kind: 'commute', sid: c.sid, time: m2t(from), endTime: m2t(c.sm) });
    });
    return evs;
  }
  window.availTimes = function () {
    var pf = prefs(), ws = wkStart(ui.pd), html = '', gen = {}, today = todayISO();
    var head = '<div class="row2" style="margin-bottom:6px"><div><label>From</label><input type="time" id="avF" value="' + pf.from + '" onchange="availSave()"></div><div><label>To</label><input type="time" id="avT" value="' + pf.to + '" onchange="availSave()"></div></div>'
      + '<div style="margin-bottom:10px"><label>Shortest gap to list</label><select id="avM" onchange="availSave()">' + [30, 45, 60, 90, 120].map(function (m) { return '<option value="' + m + '"' + (pf.min === m ? ' selected' : '') + '>' + m + ' minutes</option>'; }).join('') + '</select></div>';
    for (var i = 0; i < 7; i++) {
      var iso = addD(ws, i), dw = dowOf(iso), r = freeSlots(iso, pf, weeklyBlocks(dw, iso));
      gen[dw] = r.slots || [];
      html += '<div style="margin-top:12px"><div style="font-weight:600;color:var(--tx)">' + FULLDAY[dw] + '</div>';
      if (!gen[dw].length) html += '<div class="sub">No free time</div>';
      else html += gen[dw].map(function (x) { return '<div style="padding:3px 0"><span class="mono">' + m2t(x.s) + '–' + m2t(x.e) + '</span>, ' + esc(x.where) + '</div>'; }).join('');
      html += '</div>';
    }
    /* exceptions: replacement and added classes (from today on) that fall inside one of those general free timings */
    var ex = (S.lessons || []).filter(function (l) {
      if (!l.extra || l.date < today || !(S.students || []).some(function (x) { return x.id === l.studentId; }) || !(billable(l) || l.status === 'Scheduled')) return false;
      var sl = gen[dowOf(l.date)] || [];
      if (!l.time) return false;
      var st = t2m(l.time), en = st + Math.round((+l.hours || 1) * 60);
      return sl.some(function (x) { return st < x.e && en > x.s; });
    }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : t2m(a.time) - t2m(b.time); });
    html += '<div style="margin-top:18px;padding-top:10px;border-top:1px solid var(--bd,#ddd)"><div style="font-weight:600;color:var(--tx)">Exceptions</div>'
      + (ex.length ? ex.map(function (l) { var en = t2m(l.time) + Math.round((+l.hours || 1) * 60); return '<div style="padding:3px 0">' + dmy(l.date) + ', <span class="mono">' + l.time + '–' + m2t(en) + '</span>, ' + esc(stName(l.studentId)) + '</div>'; }).join('')
        : '<div class="sub">None. No replacement or added class takes up these free timings.</div>') + '</div>';
    openDrawer('Available timings', avcBox() + head + '<div class="hint">Free gaps in your fixed weekly schedule (classes and commute). Replaced or added classes are listed under Exceptions.</div>' + html, '<button class="btn pri" onclick="closeDrawer()">Close</button>');
  };
  /* ---------- Check a timing: can I take a new weekly slot? ----------
     Cannot = it clashes with the fixed weekly schedule (classes and commutes).
     Can = free on the next 3 weeks of that weekday too. Otherwise Can, with the dates that do not work
     (extra or replacement classes, personal events, personal holidays) within 3 weeks of today. */
  var AVD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  function hm12(t) { var m = t2m(t) % 1440, h = Math.floor(m / 60), mm = m % 60, ap = h < 12 ? 'am' : 'pm', h12 = h % 12 || 12; return h12 + (mm ? '.' + ('0' + mm).slice(-2) : '') + ap; }
  function andJoin(a, sep) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(sep || ', ') + ' and ' + a[a.length - 1]; }
  function ovl(s1, e1, s2, e2) { return s1 < e2 && e1 > s2; }
  function avcRows() { if (!ui.avc || !ui.avc.length) ui.avc = [{ d: 'Tue', f: '14:00', t: '16:00' }]; return ui.avc; }
  function dateBusy(iso, sm, em) {   // what takes up [sm, em) on this date, beyond the weekly schedule
    var keep = ui.pc; ui.pc = ''; var evs = []; try { evs = window.dayEvents ? dayEvents(iso) : []; } catch (e) {} ui.pc = keep;
    var why = [];
    evs.forEach(function (e) {
      if (e.cancelled || e.holiday || e.category === 'shol' || e.category === 'wake') return;
      var a, b, ed = e.endDate || e.date;
      if (e.category === 'phol') { a = iso === e.date && e.time && e.time !== '00:00' ? t2m(e.time) : 0; b = iso === ed && e.endTime ? t2m(e.endTime) : 1440; if (ovl(sm, em, a, b)) why.push('personal holiday'); return; }
      if (e.category === 'personal' && (e.allDay || (e.endDate && e.endDate > e.date))) { a = e.allDay || iso !== e.date ? 0 : t2m(e.time); b = e.allDay || iso !== ed ? 1440 : t2m(e.endTime || '23:59'); if (ovl(sm, em, a, b)) why.push(e.title || 'personal event'); return; }
      if (!e.time) return;
      a = t2m(e.time); b = e.endTime ? t2m(e.endTime) : a + 60; if (b === 0 && a > 0) b = 1440; if (b <= a) b = a + 60;
      if (!ovl(sm, em, a, b)) return;
      if (e.kind === 'extra') why.push(/^Replacement/i.test(e.title || '') ? 'replacement class' : 'extra class');
      else if (e.category === 'personal') why.push(e.title || 'personal event');
      else if (e.kind === 'commute') why.push('commute');
      else why.push(e.title || 'class');
    });
    return why;
  }
  function avcCheck(r) {
    var sm = t2m(r.f), em = t2m(r.t), today = todayISO(); if (em <= sm) return { bad: 'The end time must be after the start time.' };
    var off = (AVD.indexOf(r.d) - AVD.indexOf(dowOf(today)) + 7) % 7, first = addD(today, off);
    var wk = weeklyBlocks(r.d, first).filter(function (e) { var a = t2m(e.time), b = t2m(e.endTime); return ovl(sm, em, a, b); });
    if (wk.length) return { st: 'no', why: wk.map(function (e) { return e.kind === 'commute' ? 'commute to ' + stName(e.sid) : stName(e.sid) + '’s class'; }) };
    var lim = addD(today, 21), nextWkEnd = addD(wkStart(today), 13), blocked = [], free = [];
    for (var d = first; d <= lim; d = addD(d, 7)) { var w = dateBusy(d, sm, em); if (w.length) blocked.push({ d: d, why: w }); else free.push(d); }
    if (!blocked.length) return { st: 'yes' };
    var lastB = blocked[blocked.length - 1].d, startOn = '';
    if (lastB <= nextWkEnd && blocked.every(function (b) { return b.d <= nextWkEnd; })) { startOn = addD(lastB, 7); }
    return { st: 'part', blocked: blocked, startOn: startOn };
  }
  function avcMsg(res) {
    var rows = avcRows(), full = [], part = [], all = [];
    rows.forEach(function (r, i) {
      var x = res[i]; if (!x || x.bad || x.st === 'no') return;
      var line = FULLDAY[r.d] + ' ' + hm12(r.f) + ' to ' + hm12(r.t);
      if (x.st === 'yes') { full.push(line); all.push(line); return; }
      var tail = x.startOn ? ' but I can only start on ' + dm(x.startOn) : ' but I am unable to make it on ' + andJoin(x.blocked.map(function (b) { return dm(b.d); }));
      part.push(line + tail); all.push(line + tail);
    });
    if (!all.length) return 'Sorry, I am not available at ' + andJoin(rows.map(function (r) { return FULLDAY[r.d] + ' ' + hm12(r.f) + ' to ' + hm12(r.t); })) + '.';
    var body = all.length < 2 ? all[0] : all.slice(0, -1).join(',\n') + ' and\n' + all[all.length - 1];
    return (part.length ? 'I am available on:\n' : 'I am available for ' + (all.length > 1 ? 'these timings' : 'this timing') + ':\n') + body + '.';
  }
  function avcBox() {
    var rows = avcRows(), res = ui.avcRes || null;
    var h = '<div class="card avc"><b>Check a timing</b><div class="hint" style="margin:2px 0 8px">Pick a weekly timing a parent asked for. The check looks at your weekly classes and commutes, then the next 3 weeks for extra or replacement classes, personal events and holidays.</div>';
    rows.forEach(function (r, i) {
      var x = res && res[i];
      h += '<div class="avcr"><select aria-label="Day" onchange="avcSet(' + i + ',\'d\',this.value)">' + AVD.map(function (d) { return '<option value="' + d + '"' + (r.d === d ? ' selected' : '') + '>' + FULLDAY[d] + '</option>'; }).join('') + '</select>'
        + '<input type="time" aria-label="From" value="' + r.f + '" onchange="avcSet(' + i + ',\'f\',this.value)"><span class="sub">to</span><input type="time" aria-label="To" value="' + r.t + '" onchange="avcSet(' + i + ',\'t\',this.value)">'
        + (rows.length > 1 ? '<button class="btn sm dng" aria-label="Remove this timing" onclick="avcDel(' + i + ')">' + SDI.close + '</button>' : '') + '</div>';
      if (x) {
        if (x.bad) h += '<div class="avres no">' + esc(x.bad) + '</div>';
        else if (x.st === 'yes') h += '<div class="avres yes"><span aria-hidden="true">✔</span> Can</div>';
        else if (x.st === 'no') h += '<div class="avres no"><span aria-hidden="true">✘</span> Cannot <span class="sub">clashes with ' + esc(andJoin(x.why)) + '</span></div>';
        else h += '<div class="avres yes"><span aria-hidden="true">✔</span> Can, ' + (x.startOn ? 'from ' + dmy(x.startOn) : 'except') + '<ul class="avx">' + x.blocked.map(function (b) { return '<li>' + dmy(b.d) + ': ' + esc(andJoin(b.why)) + '</li>'; }).join('') + '</ul></div>';
      }
    });
    h += '<div class="tb" style="margin-top:8px"><button class="btn sm" onclick="avcAdd()">+ Add timing</button><button class="btn sm pri" onclick="avcRun()">Check</button></div>';
    if (res) h += '<label style="margin-top:10px">Message for WhatsApp</label><textarea id="avcM" rows="5">' + esc(avcMsg(res)) + '</textarea><div class="tb" style="margin-top:6px"><button class="btn sm" onclick="avcCopy()">Copy message</button><button class="btn sm" onclick="window.open(\'https://wa.me/?text=\'+encodeURIComponent($(\'avcM\').value),\'_blank\')">Open WhatsApp</button></div>';
    return h + '</div>';
  }
  window.avcSet = function (i, k, v) { var r = avcRows()[i]; if (r) r[k] = v; ui.avcRes = null; };
  window.avcAdd = function () { var r = avcRows(), l = r[r.length - 1]; r.push({ d: AVD[(AVD.indexOf(l.d) + 1) % 7], f: l.f, t: l.t }); ui.avcRes = null; availTimes(); };
  window.avcDel = function (i) { avcRows().splice(i, 1); ui.avcRes = null; availTimes(); };
  window.avcRun = function () { document.querySelectorAll('.avcr input').forEach(function (el) { el.dispatchEvent(new Event('change')); }); ui.avcRes = avcRows().map(avcCheck); availTimes(); var m = $('avcM'); if (m) m.scrollIntoView({ block: 'nearest' }); };
  window.avcCopy = function () { var t = $('avcM').value; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Message copied'); }, function () { $('avcM').select(); try { document.execCommand('copy'); toast('Message copied'); } catch (e) { toast('Select the message and copy it.', true); } }); };
  window.availSave = function () { try { localStorage.setItem('sd_avail', JSON.stringify({ from: $('avF').value || '07:00', to: $('avT').value || '22:00', min: +$('avM').value || 60 })); } catch (e) {} availTimes(); };
  var _planner = PAGES.planner;
  PAGES.planner = function () { return _planner().replace('<button class="btn pri" onclick="planForm(', '<button class="btn" onclick="availTimes()">Available timings</button><button class="btn pri" onclick="planForm('); };

  /* ---------- Settings: default alarm settings + (Android) alarm sound ---------- */
  var _settings = PAGES.settings;
  PAGES.settings = function () {
    var D = window.alarmDefs ? alarmDefs() : {}, L = window.ALARM_LBL || {};
    var rows = Object.keys(L).map(function (k) {
      var ths = (TH_BY_CAT[k] || []), thSel = ths.length ? '<label style="font-size:12px;color:var(--mut)">Alarm screen</label><select id="adTh_' + k + '" onchange="saveAlarmDefs(1)"><option value="std"' + (D[k].theme === 'std' ? ' selected' : '') + '>Standard alarm</option>' + ths.map(function (t) { return '<option value="' + t + '"' + (D[k].theme === t ? ' selected' : '') + '>' + TH_NAMES[t] + '</option>'; }).join('') + '</select>' : '';
      var what = k === 'start' ? 'ring for every class' : 'ring an alarm', hint = k === 'start' ? '<div class="hint">When this is off, the class start alarm still rings for students whose own class start alarm is ticked (Students → edit → Alarm), and for any class that has a commute before it. Personal events are not affected.</div>' : '';
      return '<div style="display:grid;gap:6px;padding:10px 0;border-top:1px solid var(--bd)"><label class="chk"><input type="checkbox" id="adOn_' + k + '"' + (D[k].on ? ' checked' : '') + ' onchange="saveAlarmDefs(1)"> <b>' + L[k] + '</b>: ' + what + '</label>' + hint
        + '<input id="adNm_' + k + '" value="' + esc(D[k].name) + '" onchange="saveAlarmDefs(1)" aria-label="Alarm name for ' + L[k] + '">' + thSel + '</div>';
    }).join('');
    var card = '<div class="card" style="max-width:640px;margin-top:12px;display:grid;gap:4px"><strong>Default alarm settings</strong>'
      + '<div class="hint">One default per category. Any event can use its category default or its own custom alarm. In names, <b>{student}</b>, <b>{classtime}</b> (class start), <b>{time}</b> and <b>{title}</b> are filled in automatically.</div>' + rows
      + '<div style="padding:10px 0;border-top:1px solid var(--bd);display:grid;gap:8px"><b>Themed alarm screens</b>'
      + '<label class="chk"><input type="checkbox" id="adWx"' + (thWeatherOn() ? ' checked' : '') + ' onchange="thAskLoc(this);saveAlarmDefs(1)"> Use my location to show the weather on my commute alarm</label>'
      + '<div class="hint">Only the weather is looked up (Open-Meteo). Your location is not stored or sent anywhere else. It is asked for only here.</div>'
      + '<div style="display:flex;gap:10px;flex-wrap:wrap">' + ['lakeside', 'luggage', 'travel', 'commute', 'classend'].map(function (t) { return '<label style="font-size:12px;color:var(--mut)">' + TH_NAMES[t] + ' snooze (min)<input id="adSz_' + t + '" type="number" min="1" max="30" value="' + thSnz(t) + '" onchange="saveAlarmDefs(1)" style="width:90px"></label>'; }).join('') + '</div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap">' + ['lakeside', 'luggage', 'travel', 'commute', 'classend'].map(function (t) { return '<button class="btn" onclick="thPreview(\'' + t + '\')">Preview ' + TH_NAMES[t] + '</button>'; }).join('') + '</div></div>'
      + '<div style="margin-top:8px;display:flex;gap:10px;flex-wrap:wrap"><span class="hint" style="align-self:center">Changes here save straight away.</span><button class="btn" onclick="resetAlarmDefs()">Reset to original</button></div></div>';
    return _settings() + card + toneCard();
  };
  window.saveAlarmDefs = function (quiet) {
    if (!$('adOn_start')) return;
    var o = {}; try { o = JSON.parse((S.settings || {}).alarmDefaults || '{}') || {}; } catch (e) { o = {}; }   // keep everything else stored here (archive dates, to-dos, group billing...)
    Object.keys(window.ALARM_LBL).forEach(function (k) { o[k] = { on: $('adOn_' + k).checked, name: $('adNm_' + k).value.trim() || ALARM_DEF[k].name, theme: $('adTh_' + k) ? $('adTh_' + k).value : 'std' }; });
    o._weather = $('adWx').checked; o._snz = {}; ['lakeside', 'luggage', 'travel', 'commute', 'classend'].forEach(function (t) { var v = +$('adSz_' + t).value; if (v >= 1 && v <= 30) o._snz[t] = v; });
    var js = JSON.stringify(o); S.settings = S.settings || {}; S.settings.alarmDefaults = js; op('saveSettings', { alarmDefaults: js }); stash(); toast(quiet ? 'Saved' : 'Default alarm settings saved'); render();
  };
  window.resetAlarmDefs = function () { S.settings = S.settings || {}; var _k = {}; try { var _o1 = JSON.parse(S.settings.alarmDefaults || '{}') || {}; Object.keys(_o1).forEach(function (x) { if (x.charAt(0) === '_' && x !== '_weather' && x !== '_snz') _k[x] = _o1[x]; }); } catch (e) {} var _js = Object.keys(_k).length ? JSON.stringify(_k) : ''; S.settings.alarmDefaults = _js; op('saveSettings', { alarmDefaults: _js }); stash(); toast('Defaults restored'); render(); };

  function ti() { try { return JSON.parse(AndroidAlarm.toneInfo()); } catch (e) { return null; } }
  function mmss(s) { s = Math.max(0, Math.round(+s || 0)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function parseMs(v) { var a = String(v || '').split(':'); return a.length === 2 ? (+a[0] || 0) * 60 + (+a[1] || 0) : (+a[0] || 0); }
  function toneCard() {
    if (!window.AndroidAlarm || !AndroidAlarm.toneInfo) return '';
    var t = ti() || {};
    return '<div class="card" style="max-width:640px;margin-top:12px;display:grid;gap:10px"><strong>Alarm sound</strong>'
      + '<div class="sub">Now: <b>' + esc(t.name || 'Phone default alarm sound') + '</b>' + (t.name && t.end > 0 ? ' · ' + mmss(t.start) + ' to ' + mmss(t.end) : t.name ? ' · whole song' : '') + '</div>'
      + '<div class="tb"><button class="btn pri" onclick="pickTone()">Choose a song from my phone</button>' + (t.name ? '<button class="btn" onclick="toneReset()">Use default sound</button>' : '') + '</div>'
      + (t.name ? '<div><label class="chk"><input type="radio" name="tmode" value="all"' + (t.end > 0 ? '' : ' checked') + ' onchange="toneMode()"> Play the whole song</label><label class="chk" style="margin-top:6px"><input type="radio" name="tmode" value="part"' + (t.end > 0 ? ' checked' : '') + ' onchange="toneMode()"> Play only a section</label></div>'
        + '<div class="row2" id="toneSec" style="' + (t.end > 0 ? '' : 'display:none') + '"><div><label>From (m:ss)</label><input id="tnS" value="' + mmss(t.start) + '" inputmode="numeric"></div><div><label>To (m:ss)</label><input id="tnE" value="' + mmss(t.end > 0 ? t.end : (t.len || 30)) + '" inputmode="numeric"></div></div>'
        + '<div class="hint">Song length: ' + mmss(t.len || 0) + '. The section repeats until the alarm is snoozed or dismissed.</div>'
        + '<div class="tb"><button class="btn" onclick="toneSave()">Save</button><button class="btn" onclick="tonePlay()">Preview</button><button class="btn" onclick="AndroidAlarm.stopTone()">Stop</button></div>' : '') + '</div>';
  }
  window.pickTone = function () { AndroidAlarm.pickTone(); var n = 0, h = setInterval(function () { var t = ti(); if ((t && t.pending === false && t.name) || ++n > 120) { clearInterval(h); render(); } }, 1000); };
  window.toneMode = function () { var part = document.querySelector('input[name=tmode]:checked').value === 'part'; $('toneSec').style.display = part ? '' : 'none'; };
  window.toneSave = function () {
    var part = document.querySelector('input[name=tmode]:checked').value === 'part', st = part ? parseMs($('tnS').value) : 0, en = part ? parseMs($('tnE').value) : 0;
    if (part && !(en > st)) { toast('The end must be after the start.', true); return; }
    AndroidAlarm.setToneRange(st, en); toast('Alarm sound saved'); render();
  };
  window.tonePlay = function () { toneSave(); AndroidAlarm.previewTone(); };
  window.toneReset = function () { AndroidAlarm.resetTone(); toast('Using the phone default sound'); render(); };

  if (typeof render === 'function' && typeof ui !== 'undefined') render();

  /* ---------- Themed alarm screens: picker, boarding pass, photo, preview ---------- */
  var PASS = [['airline', 'Airline', 'Holiday Airlines'], ['fromCity', 'From city', 'Home'], ['fromCode', 'From code', 'HME'], ['toCity', 'To city', 'Holiday'], ['toCode', 'To code', 'HOL'], ['flight', 'Flight', 'HD 600'], ['gate', 'Gate', 'A1'], ['boarding', 'Boarding time (24-hour)', '06:00'], ['seat', 'Seat', 'WINDOW'], ['passenger', 'Passenger', 'YOU'], ['date', 'Date', 'TODAY']];
  window.thAskLoc = function (el) { if (el.checked && window.AndroidAlarm && AndroidAlarm.askLocation) { try { AndroidAlarm.askLocation(); } catch (e) {} } };
  /* the alarm options of an event: scene and song, each with a "follow the default" tick */
  function sgInfo(id) { try { return JSON.parse(AndroidAlarm.toneInfoFor(id)); } catch (e) { return {}; } }
  window.thDraw = function () {
    var box = $('pThBox'); if (!box) return; var c = $('pC').value;
    if (c === 'phol' || c === 'shol') { box.innerHTML = ''; return; }
    var E = window._thEdit || { theme: 'd', data: {} }, d = alarmDefs()[c] || {}, isD = !E.theme || E.theme === 'd';
    var h = '<div style="display:grid;gap:8px"><label class="chk"><input type="checkbox" id="pThD"' + (isD ? ' checked' : '') + ' onchange="thSel()"> <b>Alarm scene:</b> follow the default (' + TH_NAMES[d.theme || 'std'] + ')</label>'
      + '<div id="pThSelBox" style="' + (isD ? 'display:none' : '') + '"><select id="pTh" onchange="thSel()"><option value="std"' + (E.theme === 'std' ? ' selected' : '') + '>Standard alarm</option>'
      + TH_ALL.map(function (o) { return '<option value="' + o + '"' + (E.theme === o ? ' selected' : '') + '>' + TH_NAMES[o] + '</option>'; }).join('') + '</select></div>'
      + '<div id="pThMore" style="display:grid;gap:10px"></div></div>'
      + '<div style="display:grid;gap:8px;margin-top:10px"><label class="chk"><input type="checkbox" id="pSgD"' + (E.data.song ? '' : ' checked') + ' onchange="sgSel()"> <b>Alarm song:</b> follow the default song</label><div id="pSgMore" style="display:grid;gap:8px"></div></div>';
    box.innerHTML = h; thSel(true); sgSel(true);
  };
  window.thSel = function (first) {
    var more = $('pThMore'); if (!more) return; var E = window._thEdit, c = $('pC').value, isD = $('pThD').checked;
    $('pThSelBox').style.display = isD ? 'none' : ''; if (!first) E.theme = isD ? 'd' : $('pTh').value;
    var eff = isD ? ((alarmDefs()[c] || {}).theme || 'std') : $('pTh').value, h = '';
    if (eff === 'travel') h += '<div class="row2" style="gap:8px">' + PASS.map(function (f) { return '<div><label style="font-size:12px">' + f[1] + '</label><input class="pPs" data-k="' + f[0] + '" value="' + esc((E.data.pass || {})[f[0]] || '') + '" placeholder="' + esc(f[2]) + '"></div>'; }).join('') + '</div>';
    if (eff === 'luggage' || eff === 'travel') { var has = !!(E.data.photoId && thPhotos()[E.data.photoId]); h += '<div><label style="font-size:12px">Photo</label><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span class="hint" id="pPhS">' + (has ? 'Your own photo (kept on this device).' : 'Supplied photo.') + '</span><input type="file" accept="image/*" id="pPhF" onchange="thPhoto(this)" style="max-width:220px"><button class="btn" type="button" onclick="thPhotoClear()">Use supplied photo</button></div></div>'; }
    if (eff !== 'std') h += '<div><button class="btn" type="button" onclick="thPreview(\'' + eff + '\',true)">Preview this alarm screen</button></div>';
    more.innerHTML = h;
  };
  window.sgSel = function (first) {
    var more = $('pSgMore'); if (!more) return; var E = window._thEdit, on = !$('pSgD').checked, h = '';
    if (!on) { delete E.data.song; more.innerHTML = '<div class="hint">The default song is set in Planner settings → Alarm → Alarm sound (the phone\'s alarm sound if none is chosen).</div>'; return; }
    if (!window.AndroidAlarm || !AndroidAlarm.toneInfoFor) {
      var sg = E.data.song; more.innerHTML = '<div class="hint">' + (sg ? 'Song: <b>' + esc(sg.name) + '</b>. ' : '') + 'Songs are chosen in the Android app, because they come from the songs on your phone. Open this event there to choose one.</div>';
      if (!sg) { $('pSgD').checked = true; } return;
    }
    var t = sgInfo(E.id), sg2 = E.data.song || {}, nm = t.name || sg2.name || '', part = (t.name ? t.end > 0 : sg2.end > 0);
    h = '<div class="sub">Song for this event: <b>' + esc(nm || 'none chosen yet') + '</b></div>'
      + '<div class="tb"><button class="btn pri" type="button" onclick="sgPick()">Choose a song from my phone</button></div>';
    if (nm) h += '<div><label class="chk"><input type="radio" name="sgm" value="all"' + (part ? '' : ' checked') + ' onchange="sgMode()"> Play the whole song</label><label class="chk" style="margin-top:6px"><input type="radio" name="sgm" value="part"' + (part ? ' checked' : '') + ' onchange="sgMode()"> Play only a section</label></div>'
      + '<div class="row2" id="sgSec" style="' + (part ? '' : 'display:none') + '"><div><label>From (m:ss)</label><input id="sgS" value="' + mmss(t.name ? t.start : sg2.start || 0) + '" inputmode="numeric"></div><div><label>To (m:ss)</label><input id="sgE" value="' + mmss((t.name ? t.end : sg2.end) > 0 ? (t.name ? t.end : sg2.end) : (t.len || 30)) + '" inputmode="numeric"></div></div>'
      + '<div class="tb"><button class="btn" type="button" onclick="sgPlay()">Preview</button><button class="btn" type="button" onclick="AndroidAlarm.stopTone()">Stop</button></div>';
    more.innerHTML = h;
  };
  window.sgMode = function () { var part = document.querySelector('input[name=sgm]:checked').value === 'part'; $('sgSec').style.display = part ? '' : 'none'; };
  window.sgPick = function () {
    var id = window._thEdit.id; AndroidAlarm.pickToneFor(id);
    var n = 0, h = setInterval(function () { var t = sgInfo(id); if ((t && t.pending === false && t.name) || ++n > 120) { clearInterval(h); if ($('pSgMore')) sgSel(); } }, 1000);
  };
  function sgApply() {   // writes the chosen section to the phone and returns the song details to keep with the event
    var E = window._thEdit, id = E.id; if (!$('pSgD') || $('pSgD').checked || !window.AndroidAlarm || !AndroidAlarm.toneInfoFor) return null;
    var t = sgInfo(id); if (!t.name) return null;
    var partEl = document.querySelector('input[name=sgm]:checked'), part = partEl && partEl.value === 'part', st = part ? parseMs($('sgS').value) : 0, en = part ? parseMs($('sgE').value) : 0;
    if (part && !(en > st)) { st = 0; en = 0; }
    AndroidAlarm.setToneRangeFor(id, st, en); return { name: t.name, start: st, end: en, len: t.len || 0 };
  }
  window.sgPlay = function () { sgApply(); AndroidAlarm.previewToneFor(window._thEdit.id); };
  window.thRead = function () {
    var E = window._thEdit || { theme: 'd', data: {} }, isD = !$('pThD') || $('pThD').checked, t = isD ? 'd' : $('pTh').value, d = { photoId: E.data.photoId || '' }, pass = {};
    [].slice.call(document.querySelectorAll('.pPs')).forEach(function (i) { if (i.value.trim()) pass[i.dataset.k] = i.value.trim(); });
    if (Object.keys(pass).length) d.pass = pass; if (!d.photoId) delete d.photoId;
    var sg = sgApply() || (($('pSgD') && !$('pSgD').checked) ? E.data.song : null); if (sg) d.song = sg;
    else if (window.AndroidAlarm && AndroidAlarm.clearToneFor) { try { AndroidAlarm.clearToneFor(E.id); } catch (e) {} }
    return { theme: t, data: Object.keys(d).length ? JSON.stringify(d) : '' };
  };

  /* ---------- Student form: "Alarm" section (commute alarm + class-end alarm) ---------- */
  var ST = { c: { name: '', theme: '', song: null }, e: { name: '', theme: '', song: null } };
  /* the student's own class start switch: saved as on true/false; older saves with a custom title, scene or song count as on */
  function stStartOn(o) { o = o || {}; return o.on === undefined ? !!(o.name || o.theme || o.song) : !!o.on; }
  window.stStartOn = stStartOn;
  function stBlock(k, title, defName, defTheme) {
    var o = ST[k], tid = 'st:' + window._stId + ':' + k, android = !!(window.AndroidAlarm && AndroidAlarm.toneInfoFor);
    var ring = k === 's' ? '<label class="chk"><input type="checkbox" id="stOns"' + (stStartOn(o) ? ' checked' : '') + '> <b>Ring an alarm when this student\'s class starts</b></label>'
      + '<div class="hint">' + (alarmDefs().start.on ? 'Class start alarms are on for every class in Settings, so this student\'s classes ring either way.' : 'Class start alarms are off for other students. They still ring when a class has a commute before it.') + '</div>' : '';
    return '<div style="display:grid;gap:8px;padding:10px 0;border-top:1px solid var(--bd)"><b>' + title + '</b>' + ring
      + '<label class="chk"><input type="checkbox" id="stN' + k + 'D"' + (o.name ? '' : ' checked') + ' onchange="stAlTog(\'' + k + '\')"> Alarm title: follow the default (“' + esc(defName) + '”)</label>'
      + '<input id="stN' + k + '" value="' + esc(o.name || '') + '" placeholder="e.g. {student}, {classtime}hrs" style="' + (o.name ? '' : 'display:none') + '">'
      + '<label class="chk"><input type="checkbox" id="stT' + k + 'D"' + (o.theme ? '' : ' checked') + ' onchange="stAlTog(\'' + k + '\')"> Alarm scene: follow the default (' + TH_NAMES[defTheme || 'std'] + ')</label>'
      + '<select id="stT' + k + '" style="' + (o.theme ? '' : 'display:none') + '"><option value="std"' + (o.theme === 'std' ? ' selected' : '') + '>Standard alarm</option>' + TH_ALL.map(function (t) { return '<option value="' + t + '"' + (o.theme === t ? ' selected' : '') + '>' + TH_NAMES[t] + '</option>'; }).join('') + '</select>'
      + '<label class="chk"><input type="checkbox" id="stS' + k + 'D"' + (o.song ? '' : ' checked') + ' onchange="stAlTog(\'' + k + '\')"> Alarm song: follow the default song</label>'
      + '<div id="stS' + k + 'M" style="display:grid;gap:8px"></div></div>';
  }
  window.stAlDraw = function (s, id) {
    window._stId = id || window._stId_new || (window._stId_new = uid());
    var o = {}; try { o = JSON.parse((s && s.alarmCfg) || '{}') || {}; } catch (e) {}
    ST = { c: Object.assign({ name: '', theme: '', song: null }, o.c || {}), s: Object.assign({ name: '', theme: '', song: null }, o.s || {}), e: Object.assign({ name: '', theme: '', song: null }, o.e || {}) };
    var D = alarmDefs(), box = $('sAlBox'); if (!box) return;
    box.innerHTML = '<div class="hint">Applies to this student only. Tick "follow the default" to use what is set in Settings → Default alarm settings.</div>'
      + stBlock('c', 'Commute alarm (rings when it is time to leave)', D.commute.name, D.commute.theme)
      + stBlock('s', 'Class start alarm', D.start.name, D.start.theme)
      + stBlock('e', 'Class-end alarm', D.end.name, D.end.theme);
    stAlTog('c'); stAlTog('s'); stAlTog('e');
  };
  window.stAlTog = function (k) {
    var o = ST[k];
    $('stN' + k).style.display = $('stN' + k + 'D').checked ? 'none' : '';
    $('stT' + k).style.display = $('stT' + k + 'D').checked ? 'none' : '';
    var m = $('stS' + k + 'M'), on = !$('stS' + k + 'D').checked; if (!m) return;
    if (!on) { m.innerHTML = '<div class="hint">The default song is set in Planner settings → Alarm → Alarm sound.</div>'; return; }
    var tid = 'st:' + window._stId + ':' + k;
    if (!window.AndroidAlarm || !AndroidAlarm.toneInfoFor) { m.innerHTML = '<div class="hint">' + (o.song ? 'Song: <b>' + esc(o.song.name) + '</b>. ' : '') + 'Songs are chosen in the Android app, because they come from your phone.</div>'; if (!o.song) $('stS' + k + 'D').checked = true; return; }
    var t = sgInfo(tid), nm = t.name || (o.song && o.song.name) || '', part = t.name ? t.end > 0 : !!(o.song && o.song.end > 0), st0 = t.name ? t.start : (o.song && o.song.start) || 0, en0 = t.name ? t.end : (o.song && o.song.end) || 0;
    m.innerHTML = '<div class="sub">Song: <b>' + esc(nm || 'none chosen yet') + '</b></div><div class="tb"><button class="btn pri" type="button" onclick="stSgPick(\'' + k + '\')">Choose a song from my phone</button></div>'
      + (nm ? '<div><label class="chk"><input type="radio" name="stm' + k + '" value="all"' + (part ? '' : ' checked') + ' onchange="stSgMode(\'' + k + '\')"> Play the whole song</label><label class="chk" style="margin-top:6px"><input type="radio" name="stm' + k + '" value="part"' + (part ? ' checked' : '') + ' onchange="stSgMode(\'' + k + '\')"> Play only a section</label></div>'
        + '<div class="row2" id="stSec' + k + '" style="' + (part ? '' : 'display:none') + '"><div><label>From (m:ss)</label><input id="stSS' + k + '" value="' + mmss(st0) + '" inputmode="numeric"></div><div><label>To (m:ss)</label><input id="stSE' + k + '" value="' + mmss(en0 > 0 ? en0 : (t.len || 30)) + '" inputmode="numeric"></div></div>'
        + '<div class="tb"><button class="btn" type="button" onclick="stSgPlay(\'' + k + '\')">Preview</button><button class="btn" type="button" onclick="AndroidAlarm.stopTone()">Stop</button></div>' : '');
  };
  window.stSgMode = function (k) { $('stSec' + k).style.display = document.querySelector('input[name=stm' + k + ']:checked').value === 'part' ? '' : 'none'; };
  window.stSgPick = function (k) {
    var tid = 'st:' + window._stId + ':' + k; AndroidAlarm.pickToneFor(tid);
    var n = 0, h = setInterval(function () { var t = sgInfo(tid); if ((t && t.pending === false && t.name) || ++n > 120) { clearInterval(h); if ($('stS' + k + 'M')) stAlTog(k); } }, 1000);
  };
  function stSgApply(k) {
    var tid = 'st:' + window._stId + ':' + k; if (!$('stS' + k + 'D') || $('stS' + k + 'D').checked || !window.AndroidAlarm || !AndroidAlarm.toneInfoFor) return null;
    var t = sgInfo(tid); if (!t.name) return null;
    var pe = document.querySelector('input[name=stm' + k + ']:checked'), part = pe && pe.value === 'part', a = part ? parseMs($('stSS' + k).value) : 0, b = part ? parseMs($('stSE' + k).value) : 0;
    if (part && !(b > a)) { a = 0; b = 0; }
    AndroidAlarm.setToneRangeFor(tid, a, b); return { name: t.name, start: a, end: b, len: t.len || 0 };
  }
  window.stSgPlay = function (k) { stSgApply(k); AndroidAlarm.previewToneFor('st:' + window._stId + ':' + k); };
  window.stAlRead = function () {
    if (!$('sAlBox') || !$('stNcD')) return '';
    var out = {};
    ['c', 's', 'e'].forEach(function (k) {
      if (!$('stN' + k + 'D')) return;
      var o = {}; if (!$('stN' + k + 'D').checked && $('stN' + k).value.trim()) o.name = $('stN' + k).value.trim();
      if (!$('stT' + k + 'D').checked) o.theme = $('stT' + k).value;
      var sg = stSgApply(k) || ((!$('stS' + k + 'D').checked) ? ST[k].song : null);
      if (sg) o.song = sg; else if (window.AndroidAlarm && AndroidAlarm.clearToneFor) { try { AndroidAlarm.clearToneFor('st:' + window._stId + ':' + k); } catch (e) {} }
      if (k === 's' && $('stOns')) o.on = $('stOns').checked;
      if (Object.keys(o).length) out[k] = o;
    });
    return Object.keys(out).length ? JSON.stringify(out) : '';
  };
  window.thPhoto = function (inp) {
    var f = inp.files && inp.files[0]; if (!f) return;
    L.toJpeg(f, 900, 0.72).then(function (r) { var id = 'ph' + Date.now().toString(36), ph = thPhotos(); ph[id] = 'data:image/jpeg;base64,' + L.bytesToB64(r.bytes);
      var ks = Object.keys(ph); if (ks.length > 12) delete ph[ks[0]];
      try { localStorage.setItem('sd_tphotos', JSON.stringify(ph)); } catch (e) { toast('Not enough space to keep that photo.', true); return; }
      window._thEdit.data.photoId = id; $('pPhS').textContent = 'Your own photo (kept on this device).'; toast('Photo added'); }).catch(function () { toast('Could not read that image.', true); });
  };
  window.thPhotoClear = function () { delete window._thEdit.data.photoId; if ($('pPhS')) $('pPhS').textContent = 'Supplied photo.'; };
  /* what the page needs to draw itself, for the preview and for the phone */
  window.thConfig = function (theme, data, time, title) {
    var c = { time: time || '07:00', snoozeMin: thSnz(theme), label: title || '' };
    if (data && data.pass) c.pass = data.pass; if (data && data.photoId) c.photo = thPhotos()[data.photoId] || '';
    if (!c.photo) delete c.photo; if (!c.label) delete c.label; return c;
  };
  window.thPreview = function (theme, fromForm) {
    var data = {}, time = '07:00', title = '';
    if (fromForm) { var r = thRead(); try { data = JSON.parse(r.data || '{}'); } catch (e) {} if ($('pTm')) time = $('pTm').value || time; }
    var cfg = thConfig(theme, data, time, title); cfg.preview = true;
    var url = 'alarms/' + theme + '.html#' + btoa(unescape(encodeURIComponent(JSON.stringify(cfg))));
    var o = $('thov'); if (!o) { o = document.createElement('div'); o.id = 'thov'; o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000'; document.body.appendChild(o); }
    o.innerHTML = '<iframe title="Alarm screen preview" style="position:absolute;inset:0;width:100%;height:100%;border:0" src="' + url + '"></iframe><button class="btn" onclick="thClose()" style="position:absolute;right:12px;top:12px;min-height:44px;min-width:44px;z-index:2">Close preview</button>';
    o.style.display = 'block';
  };
  window.thClose = function () { var o = $('thov'); if (o) { o.style.display = 'none'; o.innerHTML = ''; } };
  window.addEventListener('message', function (e) { var m = e.data || {}; if (m.sd === 'stop') setTimeout(thClose, 2200); });

  /* ---- alarm choices for one automatic class event (commute, class start, class end) ---- */
  function ovAll() { try { return JSON.parse((S.settings || {}).alarmDefaults || '{}') || {}; } catch (e) { return {}; } }
  function ovKey(id, kind, sid) { var m = /^c:([^:]+):(.+)$/.exec(id); return m ? 'v:' + m[1] + ':' + m[2] : id; }
  window.evAlarm = function (id, sid) {
    var p = (window._pvMap || {})[id] || {}, key = ovKey(id, p.kind, sid), st = (S.students.find(function (x) { return x.id === sid; }) || {}), ov = (ovAll()._ov || {})[key] || {}, D = alarmDefs();
    var secs = []; if (p.kind !== 'extra') secs.push(['c', 'Commute alarm (time to leave)']); secs.push(['s', 'Class start alarm']); secs.push(['e', 'Class end alarm']);
    window._evKey = key; window._evCls = p.kind === 'class' ? { sid: sid, date: p.date } : null;
    var html = '<div class="sub"><b>' + esc(p.title || 'Class') + '</b> · ' + dmy(p.date || '') + ' ' + esc(p.time || '') + (st.name ? ' · ' + esc(st.name) : '') + '</div><div class="hint">Only this one event uses what you choose here. Tick “follow default” to use the student’s setting or the default.</div>';
    var cxBtn = '';
    if (p.kind === 'class' && p.replaced) cxBtn = '';
    else if (p.kind === 'class') cxBtn = p.cancelled ? '<button class="btn" onclick="clsCancel(\'' + sid + '\',\'' + p.date + '\',false)">Restore this class</button>' : '<button class="btn dng" onclick="clsCancel(\'' + sid + '\',\'' + p.date + '\',true)">Class cancelled</button>';
    else if (p.kind === 'extra' && p.lid) cxBtn = '<button class="btn dng" onclick="extraCancel(\'' + p.lid + '\')">Class cancelled</button>';
    if (cxBtn) html += '<div class="card" style="margin-top:10px;display:grid;gap:8px"><b>' + (p.cancelled ? 'This class is cancelled' : 'Cancel this class') + '</b><div class="hint">' + (p.cancelled ? 'It does not ring and counts as a cancelled lesson in Attendance and the reports.' : 'Marks this one class as a cancelled lesson in Attendance and stops its alarms. You can restore it here.') + '</div><div>' + cxBtn + '</div></div>';
    var curNote = typeof ov.n === 'string' ? ov.n : '';
    html += '<div class="card" style="margin-top:10px;display:grid;gap:8px"><b>Note for this event</b><textarea id="evNote" style="min-height:80px" maxlength="300" placeholder="Anything to remember for this class (only this one)">' + esc(curNote) + '</textarea></div>';
    var rowI = function (lb, val) { return val ? '<div style="display:grid;grid-template-columns:78px 1fr;gap:8px;padding:3px 0"><span class="sub">' + lb + '</span><span style="word-break:break-word">' + val + '</span></div>' : ''; };
    var addr = String(st.address || '').trim(), locn = String(st.location || '').trim(), nts = String(st.notes || '').trim();
    var mapQ = encodeURIComponent(addr || locn);
    if (locn || addr || nts) html += '<div class="card" style="margin-top:10px"><b>Class details</b>' + rowI('Location', esc(locn)) + rowI('Address', esc(addr) + (mapQ ? ' <a href="https://www.google.com/maps/search/?api=1&query=' + mapQ + '" target="_blank" rel="noopener">Open map</a>' : '')) + rowI('Notes', esc(nts).replace(/\n/g, '<br>')) + '</div>';
    secs.forEach(function (x) {
      var k = x[0], o = ov[k] || {}, dTh = ((D[k === 'c' ? 'commute' : k === 's' ? 'start' : 'end'] || {}).theme || 'std'), tid = 'ov:' + key + ':' + k, sg = o.song || null;
      html += '<div class="card" style="margin-top:10px;display:grid;gap:8px"><b>' + x[1] + '</b>'
        + '<label class="chk"><input type="checkbox" id="evTD_' + k + '"' + (o.theme ? '' : ' checked') + ' onchange="$(\'evTS_' + k + '\').style.display=this.checked?\'none\':\'\'"> Alarm scene: follow default (' + esc(TH_NAMES[dTh] || 'Standard alarm') + ')</label>'
        + '<select id="evTS_' + k + '" style="' + (o.theme ? '' : 'display:none') + '"><option value="std"' + (o.theme === 'std' ? ' selected' : '') + '>Standard alarm</option>' + TH_ALL.map(function (t) { return '<option value="' + t + '"' + (o.theme === t ? ' selected' : '') + '>' + TH_NAMES[t] + '</option>'; }).join('') + '</select>'
        + '<div><label style="font-size:12px">Alarm title (empty = default)</label><input id="evN_' + k + '" value="' + esc(o.name || '') + '"></div>'
        + '<label class="chk"><input type="checkbox" id="evSD_' + k + '"' + (sg ? '' : ' checked') + ' onchange="evSong(\'' + k + '\')"> Alarm song: follow default</label><div id="evSG_' + k + '"></div></div>';
    });
    openDrawer('Alarm for this event', html, '<button class="btn" onclick="closeDrawer();studentForm(\'' + sid + '\')">Edit student</button><span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="evSave()">Save</button>');
    window._evSecs = secs.map(function (x) { return x[0]; }); window._evOv = JSON.parse(JSON.stringify(ov)); window._evSecs.forEach(evSong);
  };
  window.evSong = function (k) {
    var box = $('evSG_' + k), on = !$('evSD_' + k).checked, tid = 'ov:' + window._evKey + ':' + k, o = (window._evOv[k] = window._evOv[k] || {});
    if (!box) return; if (!on) { box.innerHTML = ''; return; }
    if (!window.AndroidAlarm || !AndroidAlarm.toneInfoFor) { box.innerHTML = '<div class="hint">Songs are chosen in the Android app, from the songs on your phone.</div>'; $('evSD_' + k).checked = true; return; }
    var t = sgInfo(tid), nm = t.name || (o.song || {}).name || '', part = t.name ? t.end > 0 : ((o.song || {}).end > 0);
    box.innerHTML = '<div class="sub">Song: <b>' + esc(nm || 'none chosen yet') + '</b></div><div class="tb"><button class="btn" type="button" onclick="evPick(\'' + k + '\')">Choose a song from my phone</button></div>'
      + (nm ? '<div class="row2"><div><label style="font-size:12px">From (m:ss, 0:00 = start)</label><input id="evSS_' + k + '" value="' + mmss(t.name ? t.start : (o.song || {}).start || 0) + '"></div><div><label style="font-size:12px">To (m:ss, 0:00 = whole song)</label><input id="evSE_' + k + '" value="' + mmss(part ? (t.name ? t.end : o.song.end) : 0) + '"></div></div>' : '');
  };
  window.evPick = function (k) {
    var tid = 'ov:' + window._evKey + ':' + k; AndroidAlarm.pickToneFor(tid);
    var n = 0, h = setInterval(function () { var t = sgInfo(tid); if ((t && t.pending === false && t.name) || ++n > 120) { clearInterval(h); if ($('evSG_' + k)) evSong(k); } }, 1000);
  };
  window.evSave = function () {
    var all = ovAll(), ov = all._ov = all._ov || {}, key = window._evKey, rec = {}, today = todayISO();
    window._evSecs.forEach(function (k) {
      var o = {}; if (!$('evTD_' + k).checked) o.theme = $('evTS_' + k).value; var nm = $('evN_' + k).value.trim(); if (nm) o.name = nm;
      var tid = 'ov:' + key + ':' + k;
      if (!$('evSD_' + k).checked && window.AndroidAlarm && AndroidAlarm.toneInfoFor) {
        var t = sgInfo(tid); if (t.name) { var s0 = $('evSS_' + k) ? parseMs($('evSS_' + k).value) : 0, e0 = $('evSE_' + k) ? parseMs($('evSE_' + k).value) : 0; if (!(e0 > s0)) { s0 = 0; e0 = 0; } AndroidAlarm.setToneRangeFor(tid, s0, e0); o.song = { name: t.name, start: s0, end: e0 }; }
      } else if (window.AndroidAlarm && AndroidAlarm.clearToneFor) { try { AndroidAlarm.clearToneFor(tid); } catch (e) {} }
      if (Object.keys(o).length) rec[k] = o;
    });
    var nt = ($('evNote') ? $('evNote').value : '').trim(); if (nt) rec.n = nt.slice(0, 300);
    var ec = window._evCls;   // a cancelled class: the note also goes to the cancelled lesson in Attendance
    if (ec) {
      var cl = (S.lessons || []).filter(function (x) { return x.date === ec.date && x.studentId === ec.sid && !x.extra; })[0];
      if (cl && cl.status === 'Cancelled' && ['Personal Holiday', 'Student Holiday', 'Replaced'].indexOf(cl.note) < 0) { cl.note = nt.slice(0, 300) || 'Cancelled'; op('saveLesson', cl); }
    }
    if (Object.keys(rec).length) ov[key] = rec; else delete ov[key];
    Object.keys(ov).forEach(function (kk) { var d = kk.slice(-10); if (/^\d{4}-\d\d-\d\d$/.test(d) && d < today) delete ov[kk]; });   // past events are dropped
    var ks = Object.keys(ov); while (ks.length > 25) delete ov[ks.shift()];
    if (!ks.length) delete all._ov;
    var js = JSON.stringify(all); S.settings = S.settings || {}; S.settings.alarmDefaults = js; op('saveSettings', { alarmDefaults: js }); stash(); closeDrawer(); toast('Alarm saved for this event'); render();
  };

  /* ---- a student coming back online (start / resume date) must not clash with the current schedule ---- */
  function tmin(t) { var a = String(t || '').split(':'); return (+a[0] || 0) * 60 + (+a[1] || 0); }
  function mhm(m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
  function addDaysISO(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return new Intl.DateTimeFormat('en-CA').format(d); }
  function span(e) {
    if (!e.time || e.category === 'phol' || e.category === 'shol' || e.category === 'wake') return null;
    var s = tmin(e.time), en = e.em != null ? e.em : (e.endTime ? tmin(e.endTime) : s + 60);
    if (en <= s) en = s + 1;
    return [s, en];
  }
  window.clashScan = function () {
    var t = todayISO(), out = {}, keep = ui.pc; ui.pc = '';
    try {
      (S.students || []).forEach(function (s) {
        var f = typeof stFrom === 'function' ? stFrom(s) : '';
        if (!f || f > addDaysISO(t, 14) || f < addDaysISO(t, -14)) return;
        var from = f > t ? f : t;
        for (var i = 0; i < 42; i++) {
          var iso = addDaysISO(from, i), ev = window.dayEvents(iso);
          ev.forEach(function (a) {
            if (!(a.virtual && a.kind === 'class' && a.sid === s.id)) return;
            var sa = span(a); if (!sa) return;
            ev.forEach(function (b) {
              if (b === a || (b.virtual && b.sid === s.id)) return;
              var sb = span(b); if (!sb || sb[0] >= sa[1] || sb[1] <= sa[0]) return;
              var o = out[s.id] || (out[s.id] = { sid: s.id, name: s.name, from: f, list: [] });
              if (o.list.length < 5) o.list.push({ date: iso, mine: mhm(sa[0]) + '–' + mhm(sa[1]), other: b.title || 'Event', otherT: mhm(sb[0]) + '–' + mhm(sb[1]) });
              o.n = (o.n || 0) + 1;
            });
          });
        }
      });
    } catch (e) { }
    ui.pc = keep;
    return Object.keys(out).map(function (k) { return out[k]; });
  };
  function clashPopup(cl) {
    if (document.getElementById('clashBox')) return;
    var o = document.createElement('div'); o.id = 'clashBox';
    o.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(15,25,35,.72);display:flex;align-items:center;justify-content:center;padding:14px';
    o.innerHTML = '<div style="background:#fff;color:#16323b;border-radius:18px;max-width:560px;width:100%;max-height:88vh;overflow:auto;padding:20px;box-shadow:0 20px 60px rgba(0,0,0,.4)"><h3 style="margin:0 0 6px;font-size:16px">Schedule clash</h3><div class="sub" style="margin-bottom:12px">A student who is coming back online has classes that overlap your current schedule. Change the class days or times, or the other event, so they no longer overlap. This message comes back every time you open the app until it is fixed.</div>'
      + cl.map(function (c) { return '<div style="border:1px solid #E8A9A0;background:#FDECEA;border-radius:12px;padding:10px 12px;margin-bottom:10px"><b>' + esc(c.name) + '</b> <span class="sub">online from ' + dmy(c.from) + ' · ' + c.n + ' clash' + (c.n === 1 ? '' : 'es') + '</span>'
        + c.list.map(function (x) { return '<div class="mono" style="font-size:13px;margin-top:4px">' + dmy(x.date) + ' · class ' + x.mine + ' overlaps <b>' + esc(x.other) + '</b> ' + x.otherT + '</div>'; }).join('')
        + (c.n > c.list.length ? '<div class="sub" style="margin-top:4px">and ' + (c.n - c.list.length) + ' more</div>' : '')
        + '<div style="margin-top:8px"><button class="btn sm" onclick="document.getElementById(\'clashBox\').remove();openStudent(\'' + c.sid + '\')">Open ' + esc(c.name) + '</button></div></div>'; }).join('')
      + '<div style="text-align:right"><button class="btn pri" style="min-height:44px" onclick="document.getElementById(\'clashBox\').remove()">Close</button></div></div>';
    document.body.appendChild(o);
  }
  var clashAt = 0;
  function clashCheck(force) {
    try {
      if (typeof CFG === 'undefined' || !CFG || !S || !S.students || !S.students.length || ui.page === 'connect') return;
      if (!force && Date.now() - clashAt < 300000) return;
      clashAt = Date.now();
      var cl = window.clashScan(); if (!cl.length) return;
      clashPopup(cl);
      var sig = todayISO() + '|' + cl.map(function (c) { return c.sid + c.n; }).join(',');
      if (localStorage.getItem('sd_clash_n') !== sig) {
        localStorage.setItem('sd_clash_n', sig);
        var body = cl.map(function (c) { return c.name + ' (' + c.n + ')'; }).join(', ') + ' clash with your schedule. Open Student Desk to fix it.';
        if (window.AndroidAlarm && AndroidAlarm.notify) { try { AndroidAlarm.notify('Student Desk: schedule clash', body); } catch (e) { } }
        else if (typeof notify === 'function') notify('Student Desk: schedule clash', body, 'clash');
      }
    } catch (e) { }
  }
  window.clashCheck = clashCheck;
  var clashTimer = setInterval(function () { if (window.S && S.students && S.students.length && typeof CFG !== 'undefined' && CFG) { clearInterval(clashTimer); setTimeout(function () { clashCheck(true); }, 1200); } }, 1500);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(function () { clashCheck(false); }, 800); });

  /* ---- date boxes (DD/MM/YY): type the numbers only, the "/" appears by itself ---- */
  document.addEventListener('input', function (e) {
    var el = e.target;
    if (!el || el.tagName !== 'INPUT' || !/DD\/MM\/YY/.test(el.getAttribute('placeholder') || '')) return;
    var it = e.inputType || '';
    if (it.indexOf('delete') === 0) { if (/\/$/.test(el.value)) el.value = el.value.slice(0, -1); return; }
    if (it === 'insertFromPaste' && /^\d{1,2}\/\d{1,2}\/\d{2}$/.test(el.value.trim())) return;
    var d = el.value.replace(/\D/g, '').slice(0, 6), o = d.slice(0, 2);
    if (d.length >= 2) o += '/';
    if (d.length > 2) o += d.slice(2, 4);
    if (d.length >= 4) o += '/';
    if (d.length > 4) o += d.slice(4, 6);
    if (o !== el.value) el.value = o;
  });


  /* ---- a message forwarded from WhatsApp ("Jason, they will be traveling from 18/12-31/12.") becomes a Student Holiday ---- */
  var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function p2(n) { return ('0' + n).slice(-2); }
  function mkISO(d, m, y, near) {
    d = +d; m = +m; if (m < 1 || m > 12 || d < 1 || d > 31) return '';
    var t = todayISO(), yy = y ? (+y < 100 ? 2000 + +y : +y) : +t.slice(0, 4), iso = yy + '-' + p2(m) + '-' + p2(d);
    if (!y && !near && iso < addDaysISO(t, -60)) iso = (yy + 1) + '-' + p2(m) + '-' + p2(d);
    var dt = new Date(iso + 'T12:00:00Z'); return dt.getUTCMonth() + 1 === m ? iso : '';
  }
  function parseHol(text) {
    var t = String(text || '').split(/\r?\n/).map(function (l) { return l.replace(/^\s*\[[^\]]*\]\s*[^:]{0,40}:\s*/, '').replace(/^\s*\d{1,2}\/\d{1,2}\/\d{2,4},?\s+\d{1,2}:\d{2}(?:\s*[ap]m)?\s*[-–]\s*[^:]{0,40}:\s*/i, ''); }).join(' ');
    t = t.replace(/(\d)(?:st|nd|rd|th)\b/gi, '$1');
    t = t.replace(/(\d{1,2})(?:st|nd|rd|th)?\s*(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:\s*(\d{4}))?/gi, function (m, d, mo, y) { return d + '/' + MON[mo.toLowerCase()] + (y ? '/' + y : ''); });
    var a, b, m = /(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s*(?:-|–|—|to|until|till|through)\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/i.exec(t);
    if (m) { a = [m[1], m[2], m[3]]; b = [m[4], m[5], m[6]]; }
    else {
      var m2 = /(\d{1,2})\s*(?:-|–|—|to|until|till|through)\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/i.exec(t);
      if (m2) { a = [m2[1], m2[3], m2[4]]; b = [m2[2], m2[3], m2[4]]; }
      else { var m3 = /(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/.exec(t); if (!m3) return null; a = [m3[1], m3[2], m3[3]]; b = a; }
    }
    var from = mkISO(a[0], a[1], a[2]); if (!from) return null;
    var to = mkISO(b[0], b[1], b[2] || (from.slice(0, 4)), true) || from;
    if (to < from) to = mkISO(b[0], b[1], +from.slice(0, 4) + 1, true) || from;
    var norm = function (x) { return ' ' + String(x || '').toLowerCase().replace(/[^a-z0-9À-￿]+/g, ' ').trim() + ' '; }, low = norm(t), sids = [], maybe = [], first = {};
    var list = (S.students || []).filter(function (s) { return typeof stState === 'function' ? stState(s) !== 'removed' : true; });
    list.forEach(function (s) { var f = norm(s.name).trim().split(' ')[0]; if (f.length > 1) (first[f] = first[f] || []).push(s); });
    list.forEach(function (s) {
      var nm = norm(s.name); if (nm.trim() && low.indexOf(nm) >= 0) { sids.push(s.id); return; }
      var f = nm.trim().split(' ')[0]; if (f.length < 2 || low.indexOf(' ' + f + ' ') < 0) return;
      if (first[f].length === 1) sids.push(s.id); else maybe.push(s.name);
    });
    return { from: from, to: to, sids: sids, maybe: maybe, text: t.replace(/\s+/g, ' ').trim() };
  }
  function openHol(r) {
    if (typeof go === 'function' && ui.page !== 'planner') go('planner');
    setTimeout(function () {
      planForm(null, r.from, { category: 'shol', endDate: r.to, studentIds: r.sids.join(','), time: r.fromT || '00:00', endTime: r.toT || '', alarm: '', note: ('Message: ' + r.text).slice(0, 120) });
      toast(r.sids.length ? 'Check the student and dates, then press Save.' : (r.maybe.length ? 'Several students are called ' + r.maybe.join(' / ') + '. Tick the right one, then Save.' : 'Tick the student this message is from, then press Save.'), false);
    }, 120);
  }
  /* ---- replacement and extra classes from a message ---- */
  function hm(t) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim()); return m && +m[1] < 24 && +m[2] < 60 ? ('0' + m[1]).slice(-2) + ':' + m[2] : ''; }
  function nameHits(text) {
    var norm = function (x) { return ' ' + String(x || '').toLowerCase().replace(/[^a-z0-9À-￿]+/g, ' ').trim() + ' '; }, low = norm(text), sids = [], first = {};
    var list = (S.students || []).filter(function (s) { return typeof stState !== 'function' || stState(s) !== 'removed'; });
    list.forEach(function (s) { var f = norm(s.name).trim().split(' ')[0]; if (f.length > 1) (first[f] = first[f] || []).push(s); });
    list.forEach(function (s) { var nm = norm(s.name), f = nm.trim().split(' ')[0]; if (nm.trim() && low.indexOf(nm) >= 0) sids.push(s.id); else if (f.length > 1 && low.indexOf(' ' + f + ' ') >= 0 && first[f].length === 1) sids.push(s.id); });
    return sids;
  }
  function stuOf(id) { return (S.students || []).filter(function (s) { return s.id === id; })[0]; }
  function dowL(iso) { return ({ Mon: 'Mon', Tue: 'Tue', Wed: 'Wed', Thu: 'Thu', Fri: 'Fri', Sat: 'Sat', Sun: 'Sun' })[dowOf(iso)] + ' ' + dmy(iso); }
  /* turns the message's classes into planned changes for one student, with any clashes */
  function planClasses(kind, cls, sid) {
    var s0 = stuOf(sid), out = [];
    cls.forEach(function (c) {
      var orig = kind === 'replace' ? (c.orig || c.date) : '', reg = null, rows = [];
      if (orig) reg = window.classesOn(orig, true).filter(function (x) { return x.sid === sid; })[0] || null;
      var tm = (window.schedAt ? schedAt(s0, c.date).t : studentTimes(s0))[dowOf(c.date)] || '';
      var st = c.start || tm, hrs = +s0.defaultHours || 1, en = c.end || '';
      if (!st) { out.push({ err: 'No time for ' + dowL(c.date) + ' and the student has no regular time that day.' }); return; }
      if (!en) { var m0 = t2m(st) + Math.round(hrs * 60); en = m2t(m0); }
      var o = { id: '', date: c.date, time: st, endTime: en, category: 'work' }, cl = (window.findClashes ? findClashes(o) : []).filter(function (x) { return !(reg && x.id === reg.id); });
      out.push({ kind: kind, orig: orig, reg: reg, date: c.date, time: st, endTime: en, hours: Math.round(((t2m(en) === 0 && t2m(st) > 0 ? 1440 : t2m(en)) - t2m(st)) / 60 * 100) / 100, clashes: cl });
    });
    return out;
  }
  function describe(list, kind) {
    return list.map(function (x) {
      if (x.err) return '<li style="color:var(--red)">' + esc(x.err) + '</li>';
      var h = '';
      if (x.kind === 'replace') h += '<div><b>Remove</b> ' + (x.reg ? dowL(x.orig) + ' · ' + x.reg.time + '–' + x.reg.endTime + ' (regular class)' : dowL(x.orig) + ' <span class="sub">(no regular class found that day)</span>') + '</div>';
      h += '<div><b>Add</b> ' + dowL(x.date) + ' · ' + x.time + '–' + x.endTime + ' (' + (x.kind === 'replace' ? 'Replacement' : 'Additional') + ')</div>';
      if (x.clashes.length) h += '<div style="color:var(--red);margin-top:2px">Clashes with: ' + x.clashes.map(function (c) { return esc(c.title) + ' ' + c.time + '–' + c.endTime; }).join('; ') + '</div>';
      return '<li style="margin-bottom:8px">' + h + '</li>';
    }).join('');
  }
  function applyClasses(list, sid, text) {
    var all = {}; try { all = JSON.parse((S.settings || {}).alarmDefaults || '{}') || {}; } catch (e) { }
    var ov = all._ov = all._ov || {}, msg = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 200);
    list.forEach(function (x) {
      if (x.err) return;
      if (x.kind === 'replace' && x.reg) clsReplaced(sid, x.orig);
      var l = { id: uid(), date: x.date, studentId: sid, hours: x.hours || 1, status: 'Scheduled', note: x.kind === 'replace' ? 'Replacement class for ' + dm(x.orig || x.date) : 'Additional class', extra: 1, time: x.time };
      S.lessons.push(l); op('saveLesson', l);
      if (msg) { var k = 'x:' + l.id; ov[k] = Object.assign(ov[k] || {}, { n: msg }); }
    });
    if (!Object.keys(ov).length) delete all._ov;
    var js = JSON.stringify(all); if (js !== ((S.settings || {}).alarmDefaults || '')) { S.settings = S.settings || {}; S.settings.alarmDefaults = js; op('saveSettings', { alarmDefaults: js }); }
    window._mqApplied = 1; if (!window._cfQ) mqDone();
    stash(); render(); toast('Done. Open Planner to see the changes.');
  }
  function askClasses(kind, cls, sid0, text, always, done) {
    done = done || function () {};
    var sid = sid0, act = (S.students || []).filter(function (s) { return typeof isActive !== 'function' || isActive(s); }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    var list = sid ? planClasses(kind, cls, sid) : [], clash = list.some(function (x) { return x.clashes && x.clashes.length; }), bad = list.some(function (x) { return x.err; });
    if (sid && !clash && !bad && !always) { applyClasses(list, sid, text); done(); return; }
    var sel = sid ? '<div class="sub" style="margin-bottom:8px">Student: <b>' + esc(stuOf(sid).name) + '</b></div>'
      : '<div style="margin-bottom:10px"><label>Which student is this message from?</label><select id="msS" onchange="window._msSid=this.value"><option value="">Choose…</option>' + act.map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + '</option>'; }).join('') + '</select></div>';
    window._msSid = '';
    var body = sel + (sid ? '<ul style="margin:0;padding-left:18px">' + describe(list, kind) + '</ul>' + (clash ? '<div class="hint">Nothing has been changed yet. Apply anyway, or cancel and change the class yourself.</div>' : '<div class="hint">Nothing has been changed yet. Press Apply to make these changes. Attendance is still marked on the day of the class.</div>')
        + (always && text ? '<div class="sub" style="margin-top:10px;border-left:3px solid var(--bd);padding-left:8px">Message: ' + esc(String(text).replace(/\s+/g, ' ').trim().slice(0, 200)) + '</div>' : '')
      : '<div class="hint">After you choose, you will see exactly what changes before anything is saved.</div>')
      + (mqOpenId ? '<div style="margin-top:12px"><button class="btn dng sm" onclick="mqDropOpen()">Delete message</button> <span class="sub">Nothing more is added from it.</span></div>' : '');
    window.confirmBox(sid ? (clash ? 'Clash found' : (always ? 'Check these changes' : 'Apply these changes?')) : 'Student needed', body, sid ? (clash ? 'Apply anyway' : 'Apply') : 'Continue').then(function (ok) {
      if (!ok) { done(); return; }
      if (sid) { if (!bad) applyClasses(list, sid, text); else toast('Fix the time first.', true); done(); return; }
      if (!window._msSid) { toast('Choose the student.', true); setTimeout(function () { askClasses(kind, cls, '', text, always, done); }, 150); return; }
      askClasses(kind, cls, window._msSid, text, always, done);
    });
  }
  /* ---- add a replacement or extra class by hand, any time before the day ---- */
  window.classForm = function (date, preset) {
    if (!preset) window._cfQ = null;   // opened by hand: no message in progress
    preset = preset || {};
    var act = (S.students || []).filter(function (x) { return typeof isActive !== 'function' || isActive(x); }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    if (!act.length) { toast('Add a student first.', true); return; }
    var d0 = date || (window.ui && ui.pd) || todayISO();
    var q = window._cfQ, ttl = 'Add a replacement or extra class' + (q && q.items.length > 1 ? ' (' + (q.i + 1) + ' of ' + q.items.length + ')' : '');
    openDrawer(ttl,
      '<div><label>Type</label><select id="cfK" onchange="cfType()"><option value="add">Additional (extra) class</option><option value="replace">Replacement class</option></select></div>'
      + '<div><label>Student</label><select id="cfS" onchange="cfAuto()"><option value="">Choose…</option>' + act.map(function (x) { return '<option value="' + x.id + '">' + esc(x.name) + '</option>'; }).join('') + '</select></div>'
      + '<div class="row2"><div><label>Class date</label><input type="date" id="cfD" value="' + d0 + '" onchange="cfAuto()"></div><div id="cfOBox" style="display:none"><label>Replaces the class on</label><input type="date" id="cfO" value="' + d0 + '"></div></div>'
      + '<div class="row2"><div><label>Start time</label><input type="time" id="cfT" onchange="cfAuto(1)"></div><div><label>End time</label><input type="time" id="cfE"></div></div>'
      + '<div class="card" style="margin-top:10px;display:grid;gap:8px"><b>Note</b><textarea id="cfN" style="min-height:80px" maxlength="200" placeholder="Anything to remember for this class (for example the message)"></textarea></div>'
      + '<div class="hint" id="cfH">The class is added to the planner and Attendance. If it overlaps something, you are told before anything changes.</div>',
      (q && mqOpenId ? '<button class="btn dng" onclick="mqDropOpen()">Delete message</button>' : '') + '<span style="flex:1"></span><button class="btn" onclick="cfCancel()">' + (q && q.items.length > 1 ? 'Skip' : 'Cancel') + '</button><button class="btn pri" onclick="cfSave()">+ Class</button>');
    if (preset.kind) { $('cfK').value = preset.kind; cfType(); }
    if (preset.sid) $('cfS').value = preset.sid;
    if (preset.orig) $('cfO').value = preset.orig;
    if (preset.start) $('cfT').value = preset.start;
    if (preset.end) $('cfE').value = preset.end;
    if (preset.sid && !preset.start) cfAuto();
    if (preset.note) $('cfN').value = preset.note;
  };
  window.cfType = function () { var r = $('cfK').value === 'replace'; $('cfOBox').style.display = r ? '' : 'none'; $('cfH').textContent = r ? 'The regular class on the “Replaces” date is removed from the planner, and this class is added. If only the time changes, use the same date for both.' : 'The class is added to the planner and Attendance. If it overlaps something, you are told before anything changes.'; };
  window.cfAuto = function (fromTime) {
    var s0 = stuOf($('cfS').value); if (!s0) return;
    if (!fromTime && !$('cfT').value) { var cd = $('cfD').value || todayISO(), tm = (window.schedAt ? schedAt(s0, cd).t : studentTimes(s0))[dowOf(cd)]; if (tm) $('cfT').value = tm; }
    var st = $('cfT').value; if (st) { var m = t2m(st) + Math.round((+s0.defaultHours || 1) * 60); $('cfE').value = m >= 1440 ? '00:00' : m2t(m); }
  };
  window.cfSave = function () {
    var kind = $('cfK').value, sid = $('cfS').value, d = $('cfD').value, st = $('cfT').value, en = $('cfE').value, o = kind === 'replace' ? ($('cfO').value || d) : '';
    if (!formCheck([['cfS', !sid, 'Choose the student.'], ['cfD', !d, 'Choose the class date.'], ['cfT', !st, 'Add the start time.'], ['cfE', !en, 'Add the end time.'],
      ['cfE', st && en && t2m(en) <= t2m(st) && !(t2m(en) === 0 && t2m(st) > 0), 'The end time must be after the start time.']])) return;   // 00:00 after a later start is midnight
    var note = ($('cfN').value || '').trim().slice(0, 200);
    closeDrawer();
    setTimeout(function () { askClasses(kind, [{ orig: o, date: d, start: st, end: en }], sid, note, false, cfNext); }, 60);
  };
  /* a message with several classes: they open one after another in the same form */
  function cfNext() { if (window._cfQ) { window._cfQ.i++; setTimeout(openNextCf, 200); } }
  window.cfCancel = function () { closeDrawer(); cfNext(); };
  function openNextCf() {
    var q = window._cfQ; if (!q) return;
    if (q.i >= q.items.length) { window._cfQ = null; if (window._mqApplied) mqDone(); return; }
    var c = q.items[q.i];
    window.classForm(c.date, { kind: q.kind, sid: q.sid, orig: c.orig, start: c.start, end: c.end, note: q.note });
  }
  function classFlow(kind, cls, sid, text) {
    window._mqApplied = 0;
    window._cfQ = { kind: kind, items: cls, i: 0, sid: sid || '', note: String(text || '').replace(/\s+/g, ' ').trim().slice(0, 200) };
    openNextCf();
  }

  /* any style of message: the saved free AI service reads it (when set up); otherwise the built-in reader looks for absence dates */
  /* ---- messages are saved on this device first, so nothing is lost when the connection is slow or down ---- */
  var MQ = 'sd_msgq', mqBusy = false;
  function mqGet() { try { return JSON.parse(localStorage.getItem(MQ) || '[]') || []; } catch (e) { return []; } }
  function mqSet(a) { try { localStorage.setItem(MQ, JSON.stringify(a)); } catch (e) {} mqRefresh(); }
  /* a message stays in the queue (and on the dashboard's Pending events card) until its events are saved: mqOpenId is the one being checked now */
  var mqOpenId = null;
  function mqRefresh() { setTimeout(function () { if (window.ui && ui.page === 'dashboard' && typeof render === 'function' && !$('drawer').classList.contains('show')) render(); }, 0); }
  function mqHold(id, x) { var m = mqFind(id); if (!m) return; m.st = 'ready'; m.x = x || {}; delete m.err; delete m.tries; mqPut(m); mqOpenId = id; }
  function mqNew(text, st) { var id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); mqPut({ id: id, text: String(text).slice(0, 2500), at: Date.now(), st: st || 'wait' }); return id; }
  window.mqDone = function () { if (!mqOpenId) return; var id = mqOpenId; mqOpenId = null; mqDel(id); };
  function mqFind(id) { return mqGet().filter(function (m) { return m.id === id; })[0]; }
  function mqPut(m) { var a = mqGet(), i = a.findIndex(function (x) { return x.id === m.id; }); if (i < 0) a.push(m); else a[i] = m; mqSet(a); }
  function mqDel(id) { mqSet(mqGet().filter(function (m) { return m.id !== id; })); }
  window.mqCount = function () { return mqGet().length; };
  function isWordy(t) { return /replac|reschedul|make.?up|extra class|additional|add(ed)? (a )?class|swap/i.test(t); }

  /* what to do with the AI's reading of a message (everything is checked by you before it is saved) */
  function applyRead(text, x) {
    if (localRead(text)) return;   // a class list or a one-off cancellation: read in the app, whatever the AI said
    var local = parseHol(text), wordy = isWordy(text);
    var kind = String(x.kind || '').toLowerCase(), isD = function (d) { return /^\d{4}-\d\d-\d\d$/.test(d || ''); };
    var low = String((x.names || []).join(' | ')).toLowerCase(), sids = [];
    (S.students || []).forEach(function (s) { var n = String(s.name || '').toLowerCase().trim(); if (n && low.indexOf(n) >= 0) sids.push(s.id); });
    if (!sids.length) sids = nameHits(text);
    if (kind === 'cancel') {   // the AI read a one-off cancellation (newer Apps Script): only that class, never a Student Holiday
      var cd = isD(x.from) ? [x.from] : [];
      openCancel({ text: slTxt(text).replace(/\s+/g, ' ').trim(), sids: sids, dates: cd }); return;
    }
    if ((kind === 'replace' || kind === 'add') && (x.classes || []).length) {
      var cls = x.classes.map(function (c) { return { orig: isD(c.orig_date) ? c.orig_date : '', date: isD(c.date) ? c.date : (isD(c.orig_date) ? c.orig_date : ''), start: hm(c.start), end: hm(c.end) }; }).filter(function (c) { return c.date; });
      if (cls.length) { if (typeof go === 'function' && ui.page !== 'planner') go('planner'); classFlow(kind, cls, sids.length === 1 ? sids[0] : '', text); return; }
    }
    var from = isD(x.from) ? x.from : '', to = isD(x.to) ? x.to : from;
    if (!from) { if (local && !wordy) openHol(local); else toast('Could not find dates for a holiday, replacement or extra class in that message.', true); return; }
    if (to < from) to = from;
    var maybe = [];
    if (!sids.length && local) { sids = local.sids; maybe = local.maybe; }
    openHol({ from: from, to: to, fromT: hm(x.from_time), toT: hm(x.to_time), sids: sids, maybe: maybe, text: (x.summary || String(text)).replace(/\s+/g, ' ').trim() });
  }

  /* ask the AI to read one saved message. interactive = you are waiting for it on screen */
  function mqRun(id, interactive) {
    var m = mqFind(id); if (!m || m.st === 'busy') return Promise.resolve();
    var names = (S.students || []).filter(function (s) { return typeof stState !== 'function' || stState(s) !== 'removed'; }).map(function (s) { return s.name; });
    m.st = 'busy'; mqPut(m);
    var slow = interactive ? setTimeout(function () { toast('Taking a while. Your message is saved on this device and will be read when the connection is good.'); }, 12000) : 0;
    return post('readHoliday', { text: String(m.text).slice(0, 2500), today: todayISO(), students: names }, 60000).then(function (j) {
      clearTimeout(slow);
      var x = (j && j.result) || {}, cur = mqFind(id); if (!cur) return; delete cur.tries;
      if (interactive) { mqHold(id, x); applyRead(cur.text, x); }
      else { cur.st = 'ready'; cur.x = x; mqPut(cur); toast('A saved message has been read. Open Planner → From message to check it.'); if (typeof render === 'function' && ui.page === 'planner' && !$('drawer').classList.contains('show')) render(); }
    }, function (e) {
      clearTimeout(slow);
      var cur = mqFind(id); if (!cur) return;
      var local = parseHol(cur.text);
      if (interactive && local && !isWordy(cur.text)) { mqHold(id, {}); openHol(local); return; }   // a plain holiday can be read without the AI
      if (e && e.net) { cur.st = 'wait'; mqPut(cur); if (interactive) toast('No connection right now. The message is saved on this device and will be read later.'); }
      else if ((cur.tries || 0) < 3 && !TPERM.test(String((e && e.message) || ''))) {   // try again by itself up to 3 times
        cur.tries = (cur.tries || 0) + 1; cur.st = 'retry'; cur.err = String((e && e.message) || 'unknown error').slice(0, 500); mqPut(cur);
        if (interactive) toast('Could not read the message yet. Retrying (' + cur.tries + ' of 3)…');
        setTimeout(function () { var c = mqFind(id); if (c && c.st === 'retry') { c.st = 'wait'; mqPut(c); mqRun(id, interactive); } }, TWAIT[cur.tries - 1]);
      }
      else { cur.st = 'err'; cur.err = String((e && e.message) || 'unknown error').slice(0, 500); mqPut(cur); if (interactive) toast('Could not read the message: ' + cur.err, true); }
    });
  }
  function mqFlush() {
    if (mqBusy || !window.S || !S.claudeReady || navigator.onLine === false) return;
    var w = mqGet().filter(function (m) { return m.st === 'wait' || m.st === 'busy'; }); if (!w.length) return;
    mqBusy = true;
    w.reduce(function (p, m) { return p.then(function () { var c = mqFind(m.id); if (c && c.st === 'busy') { c.st = 'wait'; mqPut(c); } return mqRun(m.id, false); }); }, Promise.resolve()).then(function () { mqBusy = false; }, function () { mqBusy = false; });
  }
  window.addEventListener('online', function () { setTimeout(mqFlush, 1500); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(mqFlush, 1500); });
  setInterval(mqFlush, 60000); setTimeout(mqFlush, 6000);

  /* ---- a class-dates notice, e.g.  "Physics - Jasmine / Tuesdays 9am-10:30am - 1/12, 8/12 ... / class resumes on 1/1/27" ----
     Classes happen only on the listed dates, so every other day of that weekday up to the resume date is a holiday for that group class. Read here, no AI needed. */
  function isoAdd(iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function pDate(tok, ref) {
    var m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/.exec(tok); if (!m) return '';
    var d = +m[1], mo = +m[2], y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : 0;
    function mk(yy) { return yy + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2); }
    if (y) return mk(y);
    var best = '', bd = 1e9, ry = +ref.slice(0, 4);
    [ry - 1, ry, ry + 1].forEach(function (yy) { var iso = mk(yy), diff = Math.abs((new Date(iso + 'T12:00:00Z') - new Date(ref + 'T12:00:00Z')) / 86400000); if (diff < bd) { bd = diff; best = iso; } });
    return best;
  }
  var WDK = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };
  function parseSched(text) {
    var ref = todayISO(), lines = String(text).split(/\r?\n/).map(function (x) { return x.replace(/[\t ]+/g, ' ').trim(); }), blocks = [], head = null, resume = '', i;
    var rm = /resum\w*\s+(?:on\s+)?(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)/i.exec(text); if (rm) resume = pDate(rm[1], ref);
    for (i = 0; i < lines.length; i++) {
      var ln = lines[i]; if (!ln) continue;
      var h = /^([A-Za-z][A-Za-z &]*?)\s*[-–]\s*([A-Za-z][A-Za-z .]*)$/.exec(ln);
      if (h && !/\d/.test(ln) && !WDK[h[1].slice(0, 3).toLowerCase()]) { head = { subject: h[1].trim(), tutor: h[2].trim() }; continue; }
      var d = /^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\s+(.*)$/i.exec(ln);
      if (d && head) {
        var dates = (d[2].match(/\d{1,2}\/\d{1,2}(?:\/\d{2,4})?/g) || []).map(function (t) { return pDate(t, ref); }).filter(Boolean);
        if (dates.length) blocks.push({ subject: head.subject, tutor: head.tutor, dow: WDK[d[1].slice(0, 3).toLowerCase()], when: d[2].split(/\s[-–]\s*\d{1,2}\/\d{1,2}/)[0].trim(), dates: dates.sort() });
      }
    }
    return blocks.length && (resume || /only these dates/i.test(text)) ? { blocks: blocks, resume: resume } : null;
  }
  function dowIso(iso) { return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(iso + 'T12:00:00Z').getUTCDay()]; }
  function schedPlans(b, resume) {
    var out = [], first = b.dates[0], last = b.dates[b.dates.length - 1], end = resume ? isoAdd(resume, -1) : last.slice(0, 7) + '-' + ('0' + new Date(Date.UTC(+last.slice(0, 4), +last.slice(5, 7), 0)).getUTCDate()).slice(-2), x;
    for (x = first; x < last; x = isoAdd(x, 1)) if (dowIso(x) === b.dow && b.dates.indexOf(x) < 0) out.push({ from: x, to: x });   // a week skipped between the listed dates
    if (end > last) out.push({ from: isoAdd(last, 1), to: end });                                                                      // after the last class until it resumes
    return out;
  }
  function openSched(sc) {
    var names = typeof groupNames === 'function' ? groupNames() : [], rows = '', n = 0, notes = [];
    sc.blocks.forEach(function (b, bi) {
      var hits = names.filter(function (g) { return g.toLowerCase().indexOf(b.subject.toLowerCase()) >= 0; }), pl = schedPlans(b, sc.resume);
      rows += '<div style="border-top:1px solid var(--bd);padding:8px 0"><b>' + esc(b.subject) + '</b> · ' + esc(b.dow) + ' ' + esc(b.when) + '<div class="sub">Classes on ' + b.dates.map(function (d) { return d.slice(8) + '/' + d.slice(5, 7); }).join(', ') + (sc.resume ? ', resumes ' + sc.resume.slice(8) + '/' + sc.resume.slice(5, 7) + '/' + sc.resume.slice(0, 4) : '') + '</div>';
      if (!hits.length) rows += '<div class="sub" style="color:var(--red)">No group class with “' + esc(b.subject) + '” in its name. Add the group to the students first.</div>';
      else if (!pl.length) rows += '<div class="sub">No missing classes in these dates.</div>';
      else {
        rows += '<div class="sub" style="margin:4px 0">Holiday (no class): ' + pl.map(function (q) { var f = q.from.slice(8) + '/' + q.from.slice(5, 7); return q.from === q.to ? f : f + ' to ' + q.to.slice(8) + '/' + q.to.slice(5, 7); }).join(', ') + '</div>';
        hits.forEach(function (g) { n++; rows += '<label class="chk" style="display:block"><input type="checkbox" class="scG" data-b="' + bi + '" value="' + esc(g.toLowerCase()) + '" checked> ' + esc(g) + '</label>'; });
      }
      rows += '</div>';
    });
    window._sched = sc;
    openDrawer('Class dates from message', '<div class="hint">Classes run only on the dates listed. The other days are saved as a Student Holiday for the group class, so they leave the planner, widgets and attendance. Untick a group to skip it.</div>' + rows,
      '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button>' + (n ? '<button class="btn pri" onclick="schedSave()">Save holidays</button>' : ''));
  }
  window.schedSave = function () {
    var sc = window._sched, made = 0;
    [].slice.call(document.querySelectorAll('.scG:checked')).forEach(function (c) {
      var b = sc.blocks[+c.dataset.b], key = '_g:' + encodeURIComponent(c.value), nm = (typeof gbName === 'function' ? gbName(c.value) : c.value);
      schedPlans(b, sc.resume).forEach(function (q) {
        var o = { id: uid(), title: 'Student Holiday: ' + nm + ' (group)', date: q.from, category: 'shol', note: 'No class (from message)', time: '00:00', endTime: '', endDate: q.to, studentIds: key, alarm: '', alarmName: '', repeat: '', deviceId: '' };
        S.plans = (S.plans || []).concat([o]); op('savePlan', o); if (window.applyHoliday) applyHoliday(o); made++;
      });
    });
    if (made) mqDone();
    stash(); closeDrawer(); render(); toast(made ? made + ' holiday' + (made === 1 ? '' : 's') + ' saved for the group class.' : 'Nothing to save.');
  };


  /* ==== Month class lists and one-off cancellations, read here without the AI ====
     A class list:  "Jan 2027 Ali 1️⃣A2 - Chemistry (Thu) 230pm-430pm ~7/1~ no class 14/1 21/1 28/1"
       Every date is a class, except a date that is struck through (~7/1~) or carries a "no class / holiday / off / PH …" word.
       That word belongs to ONE date: the date right before it ("7/1 no class", "7/1 (PH)"), or, when it opens the list, the date right after it ("no class on 7/1").
       It never reaches the other dates of the message.
     A one-off cancellation:  "Abu not feeling well again Can resume tuition next wk."
       Sick / can't make it / cancel today / resume next week (and no holiday word): only this week's class is cancelled, next week's stays. */
  var SL_MOD = /\b(?:no\s+(?:class(?:es)?|lessons?|tuition)|cancel(?:l?ed)?|holidays?|hols?|off|ph|public\s+holiday|away|break|skip(?:ped)?|tiada\s+kelas|cuti)\b/gi;
  var SL_DOW = /\b(mon(?:day)?s?|tue(?:s|sday)?s?|wed(?:nesday)?s?|thu(?:r|rs|rsday)?s?|fri(?:day)?s?|sat(?:urday)?s?|sun(?:day)?s?)\b/gi;
  function slTxt(t) { return String(t || '').replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u2013\u2014]/g, '-'); }
  /* a time range in any common style -> {start:'14:30', end:'16:30', hours:2}. Dates are blanked first, so "14/1-21/1" is never a time */
  function slRange(text) {
    var t = slTxt(text).replace(/\d{1,2}\/\d{1,2}(?:\/\d{2,4})?/g, ' # ');
    var re = /(\d{1,2})(?:[:.]?(\d{2}))?(?!\d)\s*(am|pm)?\s*(?:-|to|until|till)\s*(\d{1,2})(?:[:.]?(\d{2}))?(?!\d)\s*(am|pm)?/gi, m;
    while ((m = re.exec(t))) {
      var a = m[3] && m[3].toLowerCase(), b = m[6] && m[6].toLowerCase(), sep = /[:.]\d{2}/.test(m[0]);
      if (!a && !b && !sep) continue;   // "7-9" alone is not a time
      var h1 = +m[1], m1 = +(m[2] || 0), h2 = +m[4], m2 = +(m[5] || 0);
      if (h1 > 24 || h2 > 24 || m1 > 59 || m2 > 59) continue;
      var to24 = function (h, ap) { return !ap ? h : ap === 'pm' ? (h % 12) + 12 : h % 12; };
      var e = to24(h2, b), s;
      if (a) s = to24(h1, a);
      else if (b) { s = to24(h1, b); if (s * 60 + m1 > e * 60 + m2) s = to24(h1, b === 'pm' ? 'am' : 'pm'); }   // "11-1pm" starts at 11am
      else s = h1;
      if (!a && !b && s < 8 && e < 12) { s += 12; e += 12; }   // "2.30-4.30": tuition runs in the afternoon
      var sm = s * 60 + m1, em = e * 60 + m2; if (em === 0 && sm > 0) em = 1440; if (em <= sm) continue;
      return { start: p2(s) + ':' + p2(m1), end: em >= 1440 ? '00:00' : p2(Math.floor(em / 60)) + ':' + p2(em % 60), hours: Math.round((em - sm) / 60 * 100) / 100 };
    }
    return null;
  }
  function slDowTags(text) {
    var out = [], m; SL_DOW.lastIndex = 0;
    while ((m = SL_DOW.exec(text))) { var k = WDK[m[1].slice(0, 3).toLowerCase()]; if (k && out.indexOf(k) < 0) out.push(k); }
    return out;
  }
  function slHeader(text) {
    var m = /(?:^|[^\d\/])\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*'?(\d{4}|\d{2})\b(?!\s*\/)/i.exec(text);
    if (!m) return null; var y = +m[2] < 100 ? 2000 + +m[2] : +m[2];
    return { m: MON[m[1].toLowerCase()], y: y, iso: y + '-' + p2(MON[m[1].toLowerCase()]) + '-15' };
  }
  function parseList(text) {
    var t = slTxt(text); if (isWordy(t)) return null;
    var hd = slHeader(t), ref = hd ? hd.iso : todayISO(), toks = [], m;
    /* struck-through parts: ~7/1~ or ~~7/1~~ */
    var struck = []; t.replace(/~+([^~\n]+)~+/g, function (all, inner, at) { struck.push([at, at + all.length]); return all; });
    var isStruck = function (at) { return struck.some(function (r) { return at >= r[0] && at < r[1]; }); };
    var dre = /(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)(?:\s*-\s*(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?))?/g;
    while ((m = dre.exec(t))) {
      var a = pDate(m[1], ref); if (!a) continue;
      var b = m[2] ? pDate(m[2], a) : a; if (!b || b < a) b = a;
      toks.push({ k: 'd', s: m.index, e: m.index + m[0].length, from: a, to: b, off: isStruck(m.index), why: isStruck(m.index) ? 'struck through' : '' });
    }
    if (!toks.length) return null;
    SL_MOD.lastIndex = 0;
    while ((m = SL_MOD.exec(t))) toks.push({ k: 'm', s: m.index, e: m.index + m[0].length, w: m[0] });
    toks.sort(function (x, y) { return x.s - y.s; });
    var quiet = function (s) { return !/[a-z0-9]/i.test(s); }, linky = function (s) { return /^[\s~*_(),:;.\-]*(?:(?:on|for|the|class|classes|lesson|this|date|dates)[\s~*_(),:;.\-]+)*$/i.test(s + ' '); };
    toks.forEach(function (x, i) {
      if (x.k !== 'm') return;
      var pv = null, nx = null, j;
      for (j = i - 1; j >= 0; j--) if (toks[j].k === 'd') { pv = toks[j]; break; } else break;
      for (j = i + 1; j < toks.length; j++) if (toks[j].k === 'd') { nx = toks[j]; break; } else break;
      if (pv && quiet(t.slice(pv.e, x.s))) { pv.off = true; pv.why = x.w.toLowerCase(); }        // "7/1 no class", "~7/1~ no class", "21/1 (PH)"
      else if (nx && linky(t.slice(x.e, nx.s))) { nx.off = true; nx.why = x.w.toLowerCase(); }   // "no class on 7/1"
    });
    var ds = toks.filter(function (x) { return x.k === 'd'; });
    var cls = [], off = [];
    ds.forEach(function (x) {
      if (x.off) off.push({ from: x.from, to: x.to, why: x.why });
      else for (var d = x.from; d <= x.to; d = isoAdd(d, 1)) if (cls.indexOf(d) < 0) cls.push(d);
    });
    var tags = slDowTags(t.replace(/~+[^~\n]+~+/g, ' ')), rg = slRange(t);
    /* a class list names its weekday or month (or strikes dates out) and holds at least one class date */
    if (!cls.length || !(tags.length || hd || struck.length) || !(ds.length >= 2 || rg)) return null;
    cls.sort(); off.sort(function (x, y) { return x.from < y.from ? -1 : 1; });
    /* the weekday: the tag in the message, checked against the calendar */
    var cnt = {}; cls.concat(off.map(function (o) { return o.from; })).forEach(function (d) { var w = dowIso(d); cnt[w] = (cnt[w] || 0) + 1; });
    var calDays = Object.keys(cnt).sort(function (x, y) { return cnt[y] - cnt[x]; }), days = tags.filter(function (w) { return cnt[w]; }), warn = '';
    if (!days.length) {
      days = calDays.filter(function (w) { return cnt[w] >= 2; }); if (!days.length) days = calDays.slice(0, 1);
      if (tags.length) warn = 'The message says ' + tags.join('/') + ', but its dates fall on ' + calDays.join('/') + '. The calendar days are ticked.';
    }
    var sids = nameHits(t), month = hd ? hd.y + '-' + p2(hd.m) : '';
    return { text: t.replace(/\s+/g, ' ').trim(), sids: sids, month: month, days: days, warn: warn, start: rg ? rg.start : '', end: rg ? rg.end : '', hours: rg ? rg.hours : 0, classes: cls, off: off };
  }

  /* ---- reactivated students: the first weekly class message after they come back asks to update their weekly schedule ----
     alarmDefaults._ra {id: day the student was made active again}, alarmDefaults._wk {id: the comeback already asked about} */
  function adGet() { try { return JSON.parse((S.settings || {}).alarmDefaults || '{}') || {}; } catch (e) { return {}; } }
  function adPut(key, id, val) {
    var o = adGet(); o[key] = o[key] || {}; if (val) o[key][id] = val; else delete o[key][id]; if (!Object.keys(o[key]).length) delete o[key];
    var js = JSON.stringify(o); if (js === ((S.settings || {}).alarmDefaults || '')) return;
    S.settings = S.settings || {}; S.settings.alarmDefaults = js; op('saveSettings', { alarmDefaults: js });
  }
  window.markReactivated = function (id) { adPut('_ra', id, todayISO()); };
  function comebackKey(st) {
    if (!st || (typeof stState === 'function' && stState(st) === 'removed')) return '';
    var f = typeof stFrom === 'function' ? stFrom(st) : '', on = typeof stFlag === 'function' ? stFlag(st) : true;
    if (!on && f) return 'r:' + f;                         // archived, resumes on a date
    var ra = (adGet()._ra || {})[st.id]; return ra ? 'a:' + ra : '';   // archived, then made active again
  }
  window.needsWeekly = function (st) { var k = comebackKey(st); return !!k && (adGet()._wk || {})[st.id] !== k; };
  function weeklyDone(st) { var k = comebackKey(st); if (k) adPut('_wk', st.id, k); }
  function schedTxt(st) {
    var t = studentTimes(st), d = schedDays(st); if (!d.length) return 'none';
    return DOW7.filter(function (x) { return d.indexOf(x) >= 0; }).map(function (x) { return x + (t[x] ? ' ' + t[x] : ''); }).join(', ') + ' (' + (+st.defaultHours || 1) + ' h)';
  }
  /* the "Update weekly class schedule" pop-up, filled in from the message. Resolves true when saved */
  window.weeklyPrompt = function (sid, slot) {
    var st = stuOf(sid); if (!st) return Promise.resolve(false);
    var f = typeof stFrom === 'function' ? stFrom(st) : '', why = f ? esc(st.name) + ' resumes on ' + dmy(f) + '.' : esc(st.name) + ' is active again.';
    var body = '<div class="sub" style="margin-bottom:8px">' + why + ' This is the first class message since, so check the weekly class schedule. It applies from today; earlier classes keep their old timing.</div>'
      + '<div class="sub" style="margin-bottom:8px">Now: ' + esc(schedTxt(st)) + '</div>'
      + (slot.warn ? '<div class="sub" style="color:var(--red);margin-bottom:8px">' + esc(slot.warn) + '</div>' : '')
      + '<label>Day of week</label><div id="wkD" style="display:flex;flex-wrap:wrap;gap:4px 12px;margin-bottom:10px">' + DOW7.map(function (d) { return '<label class="chk"><input type="checkbox" class="wkd" value="' + d + '"' + (slot.days.indexOf(d) >= 0 ? ' checked' : '') + '> ' + d + '</label>'; }).join('') + '</div>'
      + '<div class="row2"><div><label for="wkT">Start time</label><input type="time" id="wkT" value="' + esc(slot.start || '') + '"></div><div><label for="wkH">Duration (hours)</label><input type="number" id="wkH" min="0.25" max="12" step="0.25" value="' + (slot.hours || +st.defaultHours || 1) + '"></div></div>';
    var pr = window.confirmBox('Update weekly class schedule', body, 'Update schedule'); $('mno').textContent = 'Not now';
    return pr.then(function (ok) {
      $('mno').textContent = 'Cancel';
      if (!ok) { weeklyDone(st); return false; }
      var days = [].slice.call(document.querySelectorAll('.wkd:checked')).map(function (x) { return x.value; }), tm = hm(($('wkT') || {}).value), hrs = +(($('wkH') || {}).value);
      if (!days.length || !tm || !(hrs > 0 && hrs <= 12)) { toast(!days.length ? 'Tick at least one day.' : !tm ? 'Add the start time.' : 'Enter the duration in hours, for example 2.', true); return new Promise(function (r) { setTimeout(function () { r(window.weeklyPrompt(sid, { days: days.length ? days : slot.days, start: tm || slot.start, hours: hrs > 0 ? hrs : slot.hours, warn: slot.warn })); }, 150); }); }
      var oldT = studentTimes(st), oldH = +st.defaultHours || 1, t = {}; days.forEach(function (d) { t[d] = tm; });
      if (typeof pushTmHist === 'function') pushTmHist(st.id, oldT, oldH, t, hrs);
      st.days = DOW7.filter(function (d) { return days.indexOf(d) >= 0; }).join(','); st.times = JSON.stringify(t); st.defaultHours = hrs;
      op('saveStudent', Object.assign({}, st, { active: typeof stFlag === 'function' ? stFlag(st) : true }));
      weeklyDone(st); stash(); toast('Weekly class schedule updated: ' + st.days + ' ' + tm + ' for ' + hrs + ' h.');
      return true;
    });
  };
  function weeklyGate(sid, slot) {
    var st = stuOf(sid); if (!st || !slot || !slot.days.length || !window.needsWeekly(st)) return Promise.resolve(false);
    return window.weeklyPrompt(sid, slot);
  }

  /* ---- the class list check form ---- */
  function slRegular(st, d, r) {   // is this listed date already one of the student's weekly classes?
    if (!isActiveOn(st, d) || schedDays(st, d).indexOf(dowIso(d)) < 0) return false;
    var sa = schedAt(st, d), tm = sa.t[dowIso(d)]; return !!tm && (!r.start || tm === r.start);
  }
  function slHasExtra(sid, d, start) { return (S.lessons || []).some(function (l) { return l.extra && l.studentId === sid && l.date === d && l.status !== 'Cancelled' && (!start || !l.time || l.time === start); }); }
  function slHasHol(sid, d) { return (S.plans || []).some(function (p) { return p.category === 'shol' && p.date <= d && (p.endDate || p.date) >= d && String(p.studentIds || '').split(',').indexOf(sid) >= 0; }); }
  function slUnlisted(st, r) {   // weekly class days of the month that the message leaves out
    if (!r.month) return [];
    var out = [], d = r.month + '-01', listed = r.classes.concat([]); r.off.forEach(function (o) { for (var x = o.from; x <= o.to; x = isoAdd(x, 1)) listed.push(x); });
    for (; d.slice(0, 7) === r.month; d = isoAdd(d, 1)) if (r.days.indexOf(dowIso(d)) >= 0 && listed.indexOf(d) < 0 && isActiveOn(st, d)) out.push(d);
    return out;
  }
  function openList(r) {
    if (typeof go === 'function' && ui.page !== 'planner') go('planner');
    window._sl = r;
    var sid = r.sids.length === 1 ? r.sids[0] : '';
    if (!sid) { slDraw(r, ''); return; }
    weeklyGate(sid, r).then(function () { slDraw(r, sid); });
  }
  window.slPick = function (sid) { var r = window._sl; if (!r) return; if (!sid) { slDraw(r, ''); return; } closeDrawer(); weeklyGate(sid, r).then(function () { slDraw(r, sid); }); };
  window.slWeekly = function (sid) { var r = window._sl; closeDrawer(); window.weeklyPrompt(sid, r).then(function () { slDraw(r, sid); }); };
  function slDraw(r, sid) {
    var st = stuOf(sid), act = (S.students || []).filter(function (s) { return typeof stState !== 'function' || stState(s) !== 'removed'; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    var tm = r.start ? ' · ' + r.start + '–' + r.end : '', h = '';
    h += '<div><label for="slS">Student</label><select id="slS" onchange="slPick(this.value)"><option value="">Choose…</option>' + act.map(function (s) { return '<option value="' + s.id + '"' + (s.id === sid ? ' selected' : '') + '>' + esc(s.name) + '</option>'; }).join('') + '</select></div>';
    if (!st) h += '<div class="hint">Choose the student this message is about.</div>';
    else {
      h += '<div class="sub" style="margin:6px 0">Weekly class now: ' + esc(schedTxt(st)) + ' · <a href="#" onclick="slWeekly(\'' + sid + '\');return false">Update weekly schedule</a></div>';
      h += '<div class="card" style="margin-top:8px"><b>Classes (' + r.classes.length + ')</b>' + r.classes.map(function (d) {
        var reg = slRegular(st, d, r), dup = !reg && slHasExtra(sid, d, r.start), pre = !isActiveOn(st, d);
        var lab = reg ? 'weekly class, already in the planner' : dup ? 'already added' : (pre ? 'before ' + esc(st.name) + ' starts; ' : '') + 'added as an extra class';
        return '<label class="chk" style="display:block;margin-top:6px"><input type="checkbox" class="slC" value="' + d + '"' + (reg || dup ? ' disabled' : ' checked') + '> ' + dowL(d) + tm + ' <span class="sub">(' + lab + ')</span></label>';
      }).join('') + '</div>';
      var un = slUnlisted(st, r);
      h += '<div class="card" style="margin-top:8px"><b>No class (Student Holiday)</b>' + (r.off.length ? r.off.map(function (o) {
        var lab = o.from === o.to ? dowL(o.from) : dowL(o.from) + ' to ' + dowL(o.to), dup = slHasHol(sid, o.from);
        return '<label class="chk" style="display:block;margin-top:6px"><input type="checkbox" class="slH" value="' + o.from + '|' + o.to + '"' + (dup ? ' disabled' : ' checked') + '> ' + lab + ' <span class="sub">(' + esc(dup ? 'already saved' : o.why) + ')</span></label>';
      }).join('') : '<div class="sub">None in the message.</div>')
        + un.map(function (d) { return '<label class="chk" style="display:block;margin-top:6px"><input type="checkbox" class="slH" value="' + d + '|' + d + '"> ' + dowL(d) + ' <span class="sub">(not in the message: tick it if there is no class)</span></label>'; }).join('') + '</div>';
      h += '<div class="hint">Each “no class” mark covers only its own date. Nothing is saved until you press Save.</div>';
    }
    h += '<div class="sub" style="margin-top:10px;border-left:3px solid var(--bd);padding-left:8px">Message: ' + esc(r.text.slice(0, 220)) + '</div>';
    openDrawer('Classes from message', h, (mqOpenId ? '<button class="btn dng" onclick="mqDropOpen()">Delete message</button>' : '') + '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button>' + (st ? '<button class="btn pri" onclick="slSave(\'' + sid + '\')">Save</button>' : ''));
  }
  window.slSave = function (sid) {
    var r = window._sl, st = stuOf(sid); if (!r || !st) return;
    var cls = [].slice.call(document.querySelectorAll('.slC:checked')).map(function (x) { return x.value; }), hol = [].slice.call(document.querySelectorAll('.slH:checked')).map(function (x) { return x.value.split('|'); });
    var msg = r.text.slice(0, 200), all = adGet(), ov = all._ov = all._ov || {}, hrs = r.hours || schedAt(st, cls[0] || todayISO()).h || +st.defaultHours || 1;
    cls.forEach(function (d) {
      var l = { id: uid(), date: d, studentId: sid, hours: hrs, status: 'Scheduled', note: 'Additional class', extra: 1, time: r.start || (schedAt(st, d).t[dowIso(d)] || '') };
      S.lessons.push(l); op('saveLesson', l); ov['x:' + l.id] = { n: msg };
    });
    if (cls.length) { if (!Object.keys(ov).length) delete all._ov; var js = JSON.stringify(all); S.settings = S.settings || {}; S.settings.alarmDefaults = js; op('saveSettings', { alarmDefaults: js }); }
    hol.forEach(function (q) {
      var o = { id: uid(), title: 'Student Holiday: ' + st.name, date: q[0], category: 'shol', note: ('Message: ' + msg).slice(0, 120), time: '00:00', endTime: '', endDate: q[1], studentIds: sid, alarm: '', alarmName: '', repeat: '', deviceId: '' };
      S.plans = (S.plans || []).concat([o]); op('savePlan', o); if (window.applyHoliday) applyHoliday(o);
    });
    mqDone(); stash(); closeDrawer(); render();
    var bits = []; if (cls.length) bits.push(cls.length + ' extra class' + (cls.length === 1 ? '' : 'es')); if (hol.length) bits.push(hol.length + ' Student Holiday' + (hol.length === 1 ? '' : 's'));
    toast(bits.length ? 'Saved: ' + bits.join(' and ') + '. Weekly classes on the listed dates stay as they are.' : 'Nothing new to save. The listed dates are already weekly classes.');
  };

  /* ---- one-off cancellation (sick, can't make it, resume next week) -> only this week's class is Cancelled ---- */
  var SC_ADHOC = /\b(?:sick|unwell|not\s+(?:feeling|feel)\s+(?:well|good|great|ok)|not\s+well|fever|flu|cough|headache|migraine|vomit\w*|diarrh\w*|mc|medical|clinic|doctor|hospital\w*|demam|sakit|tak\s+sihat|(?:can'?t|cannot|can\s+not|unable\s+to|not\s+able\s+to)\s+(?:make\s+it|come|attend|join|go)|won'?t\s+be\s+(?:able|coming|joining|attending)|not\s+(?:coming|attending|joining)|(?:cancel|skip)\s+(?:today|tonight|tomorrow|tmr|this\s+week|(?:the\s+|this\s+week'?s?\s+|today'?s?\s+|tomorrow'?s?\s+)?(?:class|lesson|tuition))|resume\s+(?:the\s+)?(?:tuition\s+|class(?:es)?\s+|lessons?\s+)?(?:next|nxt)\s+(?:wk|week)|see\s+you\s+(?:next|nxt)\s+(?:wk|week)|absent|rest\s+(?:today|this\s+week))/i;
  var SC_HOL = /\b(?:holidays?|hols|vacation|vacay|away|trip|travel\w*|overseas|outstation|balik\s+kampung|cuti|ph|public\s+holiday|festive|cny|chinese\s+new\s+year|hari\s+raya|raya|deepavali|christmas|school\s+break|semester\s+break|break)\b/i;
  function isAdhocCancel(text) { var t = slTxt(text); return SC_ADHOC.test(t) && !SC_HOL.test(t) && !isWordy(t); }
  function scClassOn(sid, d) {   // the student's class on that date: a weekly class, or an extra class
    var c = window.classesOn(d, true).filter(function (x) { return x.sid === sid && !x.hidden; })[0];
    if (c) return { date: d, time: c.time, endTime: c.endTime, reg: true, done: c.cancelled };
    var l = (S.lessons || []).filter(function (x) { return x.extra && x.studentId === sid && x.date === d && x.status !== 'Cancelled'; })[0];
    return l ? { date: d, time: l.time || '', lid: l.id, reg: false } : null;
  }
  /* which class the message means. No date given: this week's class (Monday to Sunday of the reference date), next week is left alone */
  function scResolve(sid, text, ref) {
    var t = slTxt(text).toLowerCase(), ds = [], m, re = /(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)/g;
    while ((m = re.exec(t))) { var d = pDate(m[1], ref); if (d) ds.push(d); }
    if (!ds.length && /\b(?:today|tonight|hari\s+ini|this\s+(?:morning|afternoon|evening))\b/.test(t)) ds.push(ref);
    if (!ds.length && /\b(?:tomorrow|tmr|tmrw|esok)\b/.test(t)) ds.push(isoAdd(ref, 1));
    if (!ds.length) { var tg = slDowTags(t.replace(/\bnext\s+\w+/g, ' ')); if (tg.length) for (var i = 0; i < 7; i++) { var x = isoAdd(ref, i); if (dowIso(x) === tg[0]) { ds.push(x); break; } } }
    if (ds.length) return { dates: ds, how: 'from the message' };
    var w = (new Date(ref + 'T12:00:00Z').getUTCDay() + 6) % 7, mon = isoAdd(ref, -w), wk = [];
    for (var k = 0; k < 7; k++) { var dd = isoAdd(mon, k), c = sid ? scClassOn(sid, dd) : null; if (c && !c.done) wk.push(dd); }
    var next = wk.filter(function (d) { return d >= ref; })[0];
    if (next) return { dates: [next], how: "this week's class" };
    var past = wk.filter(function (d) { return d < ref && !(S.lessons || []).some(function (l) { return l.studentId === sid && l.date === d && billable(l); }); }).pop();
    if (past) return { dates: [past], how: "this week's class (already passed and not marked attended)" };
    return { dates: [], how: 'no class left this week' };
  }
  function parseCancel(text) {
    if (!isAdhocCancel(text)) return null;
    return { text: slTxt(text).replace(/\s+/g, ' ').trim(), sids: nameHits(slTxt(text)) };
  }
  function openCancel(r, sid) {
    if (typeof go === 'function' && ui.page !== 'planner') go('planner');
    sid = sid || (r.sids.length === 1 ? r.sids[0] : '');
    var ref = todayISO(), rs = r.dates && r.dates.length ? { dates: r.dates, how: 'from the message' } : scResolve(sid, r.text, ref), st = stuOf(sid);
    var act = (S.students || []).filter(function (s) { return typeof isActive !== 'function' || isActive(s); }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    var d0 = rs.dates[0] || '', c0 = sid && d0 ? scClassOn(sid, d0) : null;
    window._sc = r;
    var body = '<div><label for="scS">Student</label><select id="scS" onchange="scPick(this.value)"><option value="">Choose…</option>' + act.map(function (s) { return '<option value="' + s.id + '"' + (s.id === sid ? ' selected' : '') + '>' + esc(s.name) + '</option>'; }).join('') + '</select></div>'
      + '<div style="margin-top:8px"><label for="scD">Class date</label><input type="date" id="scD" value="' + d0 + '"></div>'
      + (st ? '<div class="sub" style="margin-top:4px">' + (c0 ? dowL(d0) + (c0.time ? ' · ' + c0.time + (c0.endTime ? '–' + c0.endTime : '') : '') + ' (' + esc(rs.how) + ')' : (d0 ? 'No class for ' + esc(st.name) + ' on ' + dowL(d0) + '. Pick the class date.' : 'No class left this week for ' + esc(st.name) + '. Pick the class date.')) + '</div>' : '<div class="sub" style="margin-top:4px">Choose the student first.</div>')
      + '<div style="margin-top:8px"><label for="evNoteSc">Note</label><textarea id="evNoteSc" maxlength="300" style="min-height:60px">' + esc(r.text.slice(0, 300)) + '</textarea></div>'
      + '<div class="hint">Only this one class is cancelled (it shows as Cancelled in Attendance). Next week’s class stays. This is not a Student Holiday.</div>'
      + (mqOpenId ? '<div style="margin-top:10px"><button class="btn dng sm" onclick="mqDropOpen()">Delete message</button></div>' : '');
    var pr = window.confirmBox("Cancel this week's class", body, 'Cancel class'); $('mno').textContent = 'Back';
    pr.then(function (ok) {
      $('mno').textContent = 'Cancel';
      if (!ok) return;
      var s2 = ($('scS') || {}).value || '', d = ($('scD') || {}).value || '', note = (($('evNoteSc') || {}).value || '').trim().slice(0, 300);
      var again = function (m) { toast(m, true); setTimeout(function () { openCancel(r, s2); }, 150); };
      if (!s2) return again('Choose the student.');
      if (!d) return again('Choose the class date.');
      var s0 = stuOf(s2), c = scClassOn(s2, d);
      if (!c) return again('No class for ' + s0.name + ' on ' + dmy(d) + '.');
      if (window.beforeStart && beforeStart(s0, d)) return again(s0.name + ' starts on ' + dmy(startOf(s0)) + '. A class before that cannot be cancelled.');
      var l = c.reg ? (S.lessons || []).filter(function (x) { return x.date === d && x.studentId === s2 && !x.extra; })[0] : (S.lessons || []).filter(function (x) { return x.id === c.lid; })[0];
      if (l && billable(l)) return again('This class is already marked as attended. Untick it in Attendance first.');
      if (l) { l.status = 'Cancelled'; l.note = note || 'Cancelled'; }
      else { l = { id: uid(), date: d, studentId: s2, hours: schedAt(s0, d).h || +s0.defaultHours || 1, status: 'Cancelled', note: note || 'Cancelled', extra: '' }; S.lessons.push(l); }
      op('saveLesson', l); mqDone(); stash(); render();
      toast('Cancelled ' + s0.name + "'s class on " + dmy(d) + '. Next week’s class stays.');
    });
  }
  window.scPick = function (sid) { var r = window._sc; if (!r) return; $('mno').click(); setTimeout(function () { openCancel(r, sid); }, 120); };
  /* the message is read here when it is a class list or a one-off cancellation: these need no AI */
  function localRead(text) {
    var l = parseList(text); if (l) { openList(l); return true; }
    var c = parseCancel(text); if (c) { openCancel(c); return true; }
    return false;
  }
  window.sdMsgTest = { parseList: parseList, parseCancel: parseCancel, slRange: slRange, scResolve: scResolve, isAdhocCancel: isAdhocCancel };

  window.shareHoliday = function (text) {
    var sch = parseSched(text); if (sch) { mqHold(mqNew(text), {}); if (typeof go === 'function' && ui.page !== 'planner') go('planner'); openSched(sch); return; }
    if (parseList(text) || parseCancel(text)) { mqHold(mqNew(text), {}); localRead(text); return; }   // class lists and one-off cancellations need no AI
    var local = parseHol(text), wordy = isWordy(text);
    if (!window.S || !S.claudeReady || !window.post) {
      if (wordy) { toast('Replacement and extra-class messages need the free AI service saved in Settings.', true); return; }
      if (!local) { toast('No dates found in that message.', true); return; } mqHold(mqNew(text), {}); openHol(local); return;
    }
    if (!wordy && local && navigator.onLine === false) { mqHold(mqNew(text), {}); openHol(local); return; }
    var id = mqNew(text);   // saved on this device before anything is sent
    if (navigator.onLine === false) { toast('You are offline. The message is saved on this device and will be read when you are back online.'); return; }
    toast('Reading the message…'); mqRun(id, true);
  };
  /* the Android app hands over text shared to Student Desk; wait until the data has loaded */
  window.sdShare = function (text) {
    var n = 0, h = setInterval(function () {
      if (window.S && S.students && S.students.length && typeof CFG !== 'undefined' && CFG) { clearInterval(h); shareHoliday(text); }
      else if (++n > 80) clearInterval(h);
    }, 500);
  };
  window.msgHol = function () {
    var q = mqGet(), lab = { wait: 'Waiting for a connection', busy: 'Reading…', ready: 'Ready to check', err: 'Could not read', retry: 'Retrying…' };
    var list = q.length ? '<div class="card" style="margin-top:10px"><b>Saved messages</b><div class="hint">Kept on this device. They are read automatically when you are online. Nothing is changed until you check it.</div>'
      + q.map(function (m) {
        return '<div style="border-top:1px solid var(--bd,#ddd);padding:8px 0"><div style="word-break:break-word">' + esc(String(m.text).replace(/\s+/g, ' ').slice(0, 110)) + '</div><div class="sub">' + (lab[m.st] || '') + (m.err ? ': ' + esc(m.err) : '') + '</div>'
          + '<div class="btnrow" style="margin-top:6px;gap:6px;display:flex;flex-wrap:wrap">'
          + (m.st === 'ready' ? '<button class="btn pri sm" onclick="mqCheck(\'' + m.id + '\')">Check</button>' : (m.st === 'busy' ? '' : '<button class="btn sm" onclick="mqRetry(\'' + m.id + '\')">Try now</button>'))
          + '<button class="btn dng sm" onclick="mqRemove(\'' + m.id + '\')">Delete</button></div></div>';
      }).join('') + '</div>' : '';
    openDrawer('Read a message', '<div class="hint">Paste the message from the parent or student: a holiday (“away 18/12-31/12”), a replacement class or an extra class. It can be in any style. You check the details before anything is saved. On the Android app you can also share a WhatsApp message straight to Student Desk.</div><textarea id="mhT" style="min-height:130px" placeholder="Paste the message here"></textarea>' + list,
      '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="msgHolGo()">Read message</button>');
  };
  window.mqCheck = function (id) {
    var m = mqFind(id); if (!m) return; mqOpenId = id; closeDrawer();
    setTimeout(function () { var sch = parseSched(m.text); if (sch) { if (ui.page !== 'planner') go('planner'); openSched(sch); return; } applyRead(m.text, m.x || {}); if (ui.page === 'planner') render(); }, 80);
  };
  window.mqRetry = function (id) { var m = mqFind(id); if (!m) return; if (m.tries) { delete m.tries; mqPut(m); } closeDrawer(); toast('Reading the message…'); mqRun(id, true); };
  window.mqRemove = function (id) { if (mqOpenId === id) mqOpenId = null; mqDel(id); if ($('drawer').classList.contains('show')) msgHol(); if (ui.page === 'planner' || ui.page === 'dashboard') render(); };
  /* "Delete message" in the class form or the clash box of a message being checked: drop the message and stop its remaining classes */
  window.mqDropOpen = function () {
    var id = mqOpenId, some = window._mqApplied; mqOpenId = null; window._cfQ = null; if (id) mqDel(id);
    if ($('modal').classList.contains('show')) $('mno').click(); else closeDrawer();
    toast(some ? 'Message deleted. Classes already added from it stay.' : 'Message deleted. Nothing was saved from it.');
    if (ui.page === 'planner' || ui.page === 'dashboard') render();
  };
  window.msgHolGo = function () { var t = $('mhT').value; if (!t.trim()) { toast('Paste the message first.', true); return; } closeDrawer(); setTimeout(function () { shareHoliday(t); }, 80); };

  /* ---- edit the automatic wake-up time: just that day, or every same weekday ---- */
  window.wakeEdit = function (iso) {
    var a = window.autoWake(iso); if (!a) { toast('No class that day.'); return; }
    var dw = dowOf(iso), fullD = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' }[dw] || dw;
    var src = { auto: 'Automatic', day: 'Set for this day only', week: 'Set for every ' + fullD }[a.src];
    var anchorT = ('0' + Math.floor(a.anchor / 60)).slice(-2) + ':' + ('0' + (a.anchor % 60)).slice(-2);
    var html = '<div class="sub"><b>Wake up</b> · ' + fullD + ' ' + dmy(iso) + '</div>'
      + '<div class="hint" style="margin:6px 0 10px">' + src + '. Normally this rings ' + (a.kind === 'commute' ? '1 hour before the first commute' : '10 minutes before the first class') + ' (' + anchorT + ', ' + esc(a.first) + '). It moves by itself when the first class of the day changes.</div>'
      + '<div><label>Wake-up time</label><input type="time" id="wkT" value="' + a.time + '"></div>'
      + '<div style="display:grid;gap:8px;margin-top:12px"><label class="chk"><input type="radio" name="wkS" value="day" checked> Just this day</label>'
      + '<label class="chk"><input type="radio" name="wkS" value="week"> Every ' + fullD + ' (each week)</label></div>';
    openDrawer('Wake-up time', html, '<button class="btn" onclick="wakeReset(\'' + iso + '\')">Back to automatic</button><span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="wakeSave(\'' + iso + '\')">Save</button>');
  };
  function wkWrite(mut) {
    var o = {}; try { o = JSON.parse((S.settings || {}).alarmDefaults || '{}') || {}; } catch (e) { }
    o._wk = o._wk || { d: {}, w: {} }; o._wk.d = o._wk.d || {}; o._wk.w = o._wk.w || {};
    mut(o._wk);
    var t = todayISO(); Object.keys(o._wk.d).forEach(function (k) { if (k < t) delete o._wk.d[k]; });
    if (!Object.keys(o._wk.d).length && !Object.keys(o._wk.w).length) delete o._wk;
    var js = JSON.stringify(o); S.settings = S.settings || {}; S.settings.alarmDefaults = js; op('saveSettings', { alarmDefaults: js }); stash();
  }
  window.wakeSave = function (iso) {
    var a = window.autoWake(iso); if (!a) { closeDrawer(); return; }
    var v = ($('wkT').value || '').trim(), m = /^(\d{1,2}):(\d{2})$/.exec(v);
    if (!m || +m[1] > 23 || +m[2] > 59) { formErr('wkT', 'Enter the time as HH:MM.'); return; }
    var tm = +m[1] * 60 + +m[2];
    if (tm >= a.anchor) { toast('Wake up must be before the ' + (a.kind === 'commute' ? 'commute' : 'class') + '.', true); return; }
    var off = a.anchor - tm, scope = (document.querySelector('input[name="wkS"]:checked') || {}).value || 'day', dw = dowOf(iso);
    wkWrite(function (w) { if (scope === 'week') { w.w[dw] = off; delete w.d[iso]; } else w.d[iso] = off; });
    closeDrawer(); toast(scope === 'week' ? 'Wake-up saved for every ' + dw : 'Wake-up saved for this day'); render();
  };
  window.wakeReset = function (iso) {
    var dw = dowOf(iso); wkWrite(function (w) { delete w.d[iso]; delete w.w[dw]; });
    closeDrawer(); toast('Wake-up is automatic again'); render();
  };

  /* ---- background file reads (receipt, syllabus, grade threshold): one list shared by the section that started each read and the dashboard Pending events card.
     sdTask.exec(key, meta, fn, again) runs fn (a promise), tries it again up to 3 times after a short wait, and keeps the task until it succeeds.
     After the last try it stays as failed, with Try again (again()). Every element with data-sdtask="key" shows its status and is updated in place. ---- */
  var TASKS = {}, TWAIT = [3000, 8000, 15000];
  var TPERM = /Gemini only|Save a Gemini key|too large|Only PDF|File not found|Unknown action|Upload the|not the latest version|did not list paper marks/i;   // retrying cannot fix these
  function tErr(e) { if (e && e.net) return navigator.onLine === false ? 'No internet connection' : 'It took too long or the connection dropped'; return String((e && e.message) || e || 'Unknown error').slice(0, 300); }
  var tDash = 0;
  function tChanged(key) {
    document.querySelectorAll('[data-sdtask="' + key + '"]').forEach(function (el) { el.innerHTML = sdTask.inner(key); });
    clearTimeout(tDash); tDash = setTimeout(function () { if (window.ui && ui.page === 'dashboard' && typeof render === 'function' && !$('drawer').classList.contains('show')) render(); }, 0);
  }
  function tStatus(t) {
    if (t.st === 'retry') return 'Retrying in ' + Math.max(1, Math.round(t.wait / 1000)) + (Math.round(t.wait / 1000) > 1 ? ' seconds' : ' second') + ' (retry ' + (t.n - 1) + ' of 3). Last try: ' + t.err;
    if (t.st === 'err') return 'Failed' + (t.n > 1 ? ' after ' + t.n + ' tries' : '') + ': ' + t.err;
    return t.action + (t.n > 1 ? ' (retry ' + (t.n - 1) + ' of 3)' : '');
  }
  window.sdTask = {
    get: function (k) { return TASKS[k]; },
    list: function () { return Object.keys(TASKS).map(function (k) { return TASKS[k]; }).sort(function (a, b) { return a.at - b.at; }); },
    status: tStatus, waits: TWAIT,
    exec: function (key, meta, fn, again) {
      var t = TASKS[key] = { key: key, title: meta.title, where: meta.where || '', action: meta.action || 'Reading the file…', open: meta.open, again: again, st: 'busy', n: 1, err: '', at: Date.now() };
      tChanged(key);
      return new Promise(function (res, rej) {
        function go() {
          if (TASKS[key] !== t) { rej(new Error('cancelled')); return; }
          t.st = 'busy'; tChanged(key);
          Promise.resolve().then(fn).then(function (v) { if (TASKS[key] === t) delete TASKS[key]; tChanged(key); res(v); }, function (e) {
            if (TASKS[key] !== t) { rej(e); return; }
            t.err = tErr(e);
            if (t.n <= 3 && !TPERM.test(t.err)) { t.n++; t.st = 'retry'; t.wait = sdTask.waits[t.n - 2]; tChanged(key); setTimeout(go, t.wait); return; }   // t.n = the try that comes next
            t.st = 'err'; tChanged(key); e.sdFailed = true; rej(e);
          });
        }
        go();
      });
    },
    note: function (key, action) { var t = TASKS[key]; if (t) { t.action = action; tChanged(key); } },   // the step a long read is on
    retry: function (key) { var t = TASKS[key]; if (t && t.st === 'err' && t.again) t.again(); },
    dismiss: function (key) { if (TASKS[key]) { delete TASKS[key]; tChanged(key); } },
    open: function (key) { var t = TASKS[key]; if (t && t.open) t.open(); },
    inner: function (key) {
      var t = TASKS[key]; if (!t) return '';
      var bad = t.st === 'err', k = String(key).replace(/'/g, '');
      return '<div class="sdtask' + (bad ? ' bad' : '') + '" role="status" aria-live="polite">' + (bad ? '' : '<span class="sdspin" aria-hidden="true"></span>') + '<span class="sdtx">' + esc(tStatus(t)) + '</span>'
        + (bad ? '<button class="btn sm pri" onclick="sdTask.retry(\'' + k + '\')">Try again</button>' : '') + '</div>';
    },
    slot: function (key) { return '<div data-sdtask="' + esc(key) + '">' + sdTask.inner(key) + '</div>'; }
  };

  /* ---- Android app: dashboard "Pending events" card, above Outstanding, while any From-message event is still being read or not yet saved ---- */
  window.pendingCard = function () {
    var q = window.AndroidAlarm ? mqGet() : [], tk = sdTask.list(); if (!q.length && !tk.length) return '';
    var lab = { wait: 'Waiting for a connection', busy: 'Reading…', ready: 'Ready to check', err: 'Could not read', retry: 'Retrying…' };
    return '<section class="card pendc" aria-labelledby="pendT"><div class="pendh"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><h3 id="pendT">Pending events</h3><span class="pendn">' + (q.length + tk.length) + '</span></div>'
      + '<div class="pends">' + (q.length ? 'From messages and files being read. Nothing from a message is saved until you check it.' : 'Files being read. They stay here until they are read.') + '</div>'
      + tk.map(function (t) {
        var k = String(t.key).replace(/'/g, ''), bad = t.st === 'err';
        var btns = (bad ? '<button class="btn sm pendb" onclick="sdTask.retry(\'' + k + '\')">Try again</button><button class="btn sm" onclick="sdTask.dismiss(\'' + k + '\')" aria-label="Remove this task">Dismiss</button>' : '') + (t.open ? '<button class="btn sm" onclick="sdTask.open(\'' + k + '\')">Open</button>' : '');
        var rn = t.n - 1;   // which automatic retry this is (0 = first try)
        var line = bad ? t.title + ' failed: ' + t.err : t.title + (rn > 0 ? ' (' + rn + ' of 3)' : '');   // e.g. "Extracting syllabus (1 of 3)"
        return '<div class="pendr"><div class="pendx"><div class="pendm" style="white-space:normal;overflow-wrap:anywhere">' + esc(t.where || t.title) + '</div><div class="pendst' + (bad ? ' bad' : '') + '">' + (bad ? '' : '<span class="sdspin" aria-hidden="true"></span>') + esc(line) + '</div></div>' + btns + '</div>';
      }).join('')
      + q.map(function (m) {
        var btn = m.st === 'ready' ? '<button class="btn sm pendb" onclick="mqCheck(\'' + m.id + '\')">Check</button>' : m.st === 'busy' || m.st === 'retry' ? '' : '<button class="btn sm' + (m.st === 'err' ? ' pendb' : '') + '" onclick="mqRetry(\'' + m.id + '\')">' + (m.st === 'err' ? 'Try again' : 'Try now') + '</button>';
        return '<div class="pendr"><div class="pendx"><div class="pendm">' + esc(String(m.text).replace(/\s+/g, ' ').slice(0, 90)) + '</div><div class="pendst">' + (lab[m.st] || '') + (m.st === 'retry' && m.tries ? ' (retry ' + m.tries + ' of 3)' : '') + (m.st === 'err' && m.err ? ': ' + esc(m.err) : '') + '</div></div>' + btn + '<button class="btn sm" onclick="mqRemove(\'' + m.id + '\')" aria-label="Delete this message">Delete</button></div>';
      }).join('') + '</section>';
  };
  var _dashP = PAGES.dashboard;
  PAGES.dashboard = function () {
    var h = _dashP.apply(this, arguments), c = window.pendingCard(); if (!c) return h;
    var i = h.indexOf('<div class="two grow g4"'); return i < 0 ? h : h.slice(0, i) + c + h.slice(i);
  };
})();
