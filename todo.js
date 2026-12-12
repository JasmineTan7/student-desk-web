/* v162: month picker with collapsible years, To-do list, and a to-do sticky note you can pin on the desktop */
(function () {
  'use strict';
  var MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function h(s) { return esc(s); }

  /* ================= month picker =================
     Every <input type="month"> opens this instead of the browser's picker. Years are rows you can open and close;
     picking a month sets the input's value and fires its change event, so the code that reads it is unchanged. */
  var pk = null, pkIn = null, pkBack = null;
  function isMonth(el) { return el && el.tagName === 'INPUT' && (el.getAttribute('type') || '').toLowerCase() === 'month'; }
  function yearSpan(cur) {
    var now = +todayISO().slice(0, 4), lo = now - 1, hi = now + 1, y = +String(cur || '').slice(0, 4);
    try { (S.lessons || []).forEach(function (l) { var v = +String(l.date || '').slice(0, 4); if (v > 1999 && v < lo) lo = v; }); } catch (e) {}
    if (y && y < lo) lo = y; if (y && y > hi) hi = y;
    var mn = pkIn && pkIn.getAttribute('min'), mx = pkIn && pkIn.getAttribute('max');
    if (mn) lo = Math.max(lo, +mn.slice(0, 4)); if (mx) hi = Math.min(hi, +mx.slice(0, 4));
    var out = []; for (var i = hi; i >= lo; i--) out.push(i); return out;   // newest year first
  }
  function pkHtml(val) {
    var cy = val ? +val.slice(0, 4) : +todayISO().slice(0, 4), tm = todayISO().slice(0, 7);
    var mn = (pkIn && pkIn.getAttribute('min')) || '', mx = (pkIn && pkIn.getAttribute('max')) || '';
    return '<div class="mpkh"><b id="mpkt">Choose a month</b><button type="button" class="mpkx" aria-label="Close">×</button></div><div class="mpkb">'
      + yearSpan(val).map(function (y) {
        var open = y === cy;
        return '<div class="mpky"><button type="button" class="mpkyr" aria-expanded="' + open + '" aria-controls="mpkg' + y + '" data-y="' + y + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>' + y + '</button>'
          + '<div class="mpkg" id="mpkg' + y + '" role="group" aria-label="' + y + '"' + (open ? '' : ' hidden') + '>'
          + MS.map(function (m, i) {
            var k = y + '-' + (i < 9 ? '0' : '') + (i + 1), off = (mn && k < mn) || (mx && k > mx);
            return '<button type="button" class="mpkm' + (k === tm ? ' now' : '') + '" data-m="' + k + '" aria-pressed="' + (k === val) + '" aria-label="' + MONTHS[i] + ' ' + y + '"' + (off ? ' disabled' : '') + '>' + m + '</button>';
          }).join('') + '</div></div>';
      }).join('') + '</div><div class="mpkf"><button type="button" class="btn sm mpkn" data-m="' + tm + '">This month</button></div>';
  }
  function place() {
    if (!pk || !pkIn) return;
    if (matchMedia('(max-width:720px)').matches) { pk.classList.add('sheet'); pk.style.left = pk.style.top = ''; return; }
    pk.classList.remove('sheet');
    var a = (pkIn.closest('.mp') || pkIn).getBoundingClientRect(), w = pk.offsetWidth, ht = pk.offsetHeight;
    var x = Math.max(8, Math.min(a.left, innerWidth - w - 8)), y = a.bottom + 6;
    if (y + ht > innerHeight - 8) y = Math.max(8, a.top - ht - 6);
    pk.style.left = x + 'px'; pk.style.top = y + 'px';
  }
  function openPk(inp) {
    closePk(false);
    pkIn = inp;
    pkBack = document.createElement('div'); pkBack.className = 'mpkov'; pkBack.addEventListener('click', function () { closePk(true); });
    pk = document.createElement('div'); pk.className = 'mpk'; pk.setAttribute('role', 'dialog'); pk.setAttribute('aria-modal', 'true'); pk.setAttribute('aria-labelledby', 'mpkt');
    pk.innerHTML = pkHtml(inp.value);
    document.body.appendChild(pkBack); document.body.appendChild(pk);
    place();
    var sel = pk.querySelector('.mpkm[aria-pressed="true"]') || pk.querySelector('.mpkg:not([hidden]) .mpkm:not([disabled])') || pk.querySelector('.mpkyr');
    if (sel) { sel.focus(); if (sel.scrollIntoView) sel.scrollIntoView({ block: 'nearest' }); }
    pk.addEventListener('click', pkClick);
    pk.addEventListener('keydown', pkKey);
  }
  function closePk(refocus) {
    if (!pk) return;
    var inp = pkIn; pk.remove(); if (pkBack) pkBack.remove(); pk = pkBack = null; pkIn = null;
    if (refocus && inp && document.contains(inp)) try { inp.focus({ preventScroll: true }); } catch (e) {}
  }
  function pick(v) {
    var inp = pkIn, lab = inp.getAttribute('aria-label') || '';
    closePk(false);
    if (inp.value === v) { try { inp.focus({ preventScroll: true }); } catch (e) {} return; }
    inp.value = v;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    setTimeout(function () {   // the page usually redraws: put focus back on its month box
      var n = document.contains(inp) ? inp : document.querySelector('input[type="month"]' + (lab ? '[aria-label="' + lab.replace(/"/g, '') + '"]' : ''));
      if (n) try { n.focus({ preventScroll: true }); } catch (e) {}
    }, 30);
  }
  function toggleYear(b) {
    var g = document.getElementById(b.getAttribute('aria-controls')), open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', open); if (g) g.hidden = !open;
  }
  function pkClick(e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.classList.contains('mpkx')) closePk(true);
    else if (b.classList.contains('mpkyr')) toggleYear(b);
    else if (b.dataset.m) pick(b.dataset.m);
  }
  function pkKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePk(true); return; }
    var b = document.activeElement;
    if (e.key === 'Tab') {   // keep Tab inside the picker
      var f = [].slice.call(pk.querySelectorAll('button:not([disabled])')).filter(function (x) { return x.offsetParent; });
      if (!f.length) return;
      if (e.shiftKey && b === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && b === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      return;
    }
    if (!b || !b.classList) return;
    if (b.classList.contains('mpkyr') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      var on = b.getAttribute('aria-expanded') === 'true';
      if ((e.key === 'ArrowRight') !== on) { e.preventDefault(); toggleYear(b); }
      return;
    }
    if (!b.classList.contains('mpkm')) return;
    var d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[e.key]; if (!d) return;
    var all = [].slice.call(b.parentNode.querySelectorAll('.mpkm')), i = all.indexOf(b) + d;
    if (i >= 0 && i < all.length) { e.preventDefault(); all[i].focus(); }
  }
  // stop the browser's own picker and open ours: pointer, Enter / Space / Alt+Down, and pages that call showPicker()
  document.addEventListener('pointerdown', function (e) { if (isMonth(e.target)) { e.preventDefault(); } }, true);
  document.addEventListener('mousedown', function (e) { if (isMonth(e.target)) { e.preventDefault(); } }, true);
  document.addEventListener('click', function (e) { if (isMonth(e.target)) { e.preventDefault(); e.stopPropagation(); openPk(e.target); } }, true);
  document.addEventListener('keydown', function (e) {
    if (!isMonth(e.target)) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'F4' || (e.altKey && e.key === 'ArrowDown')) { e.preventDefault(); e.stopPropagation(); openPk(e.target); }
  }, true);
  try {
    var sp0 = HTMLInputElement.prototype.showPicker;
    if (sp0) HTMLInputElement.prototype.showPicker = function () { if (isMonth(this)) return openPk(this); return sp0.apply(this, arguments); };
  } catch (e) {}
  window.addEventListener('resize', place);
  document.addEventListener('scroll', function (e) { if (pk && !pk.contains(e.target)) place(); }, true);

  /* ================= To-do list =================
     Saved inside the alarmDefaults setting (_td), like the other extra settings, so the Google Sheet script needs no change.
     Each item: {i id, t text, d due yyyy-mm-dd, h time HH:MM, s student id, x done (1), c created, f finished} */
  function adObj() { try { return JSON.parse((S.settings || {}).alarmDefaults || '{}') || {}; } catch (e) { return {}; } }
  function tdAll() { var a = adObj()._td; return Array.isArray(a) ? a : []; }
  function tdSave(list) {
    var o = adObj(), cut = addD(todayISO(), -60);
    list = list.filter(function (t) { return !(t.x && t.f && t.f < cut); });   // done items go after 60 days
    if (list.length) o._td = list; else delete o._td;
    var js = JSON.stringify(o); S.settings = S.settings || {}; S.settings.alarmDefaults = js;
    op('saveSettings', { alarmDefaults: js });
    if (typeof stash === 'function') stash();
    noteDraw();
  }
  function tdId() { return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function stu(id) { return id ? (S.students || []).find(function (s) { return s.id === id; }) : null; }
  function stuName(id) { var s = stu(id); return s ? s.name : ''; }
  function dueLabel(t) {
    if (!t.d) return '';
    var td = todayISO(), p = t.d.split('-'), dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    var lab = t.d === td ? 'Today' : t.d === addD(td, 1) ? 'Tomorrow' : t.d === addD(td, -1) ? 'Yesterday'
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dt.getUTCDay()] + ' ' + (+p[2]) + ' ' + MS[+p[1] - 1] + (p[0] !== td.slice(0, 4) ? ' ' + p[0] : '');
    return lab + (t.h ? ' ' + t.h : '');
  }
  function overdue(t) { var td = todayISO(); return !t.x && t.d && (t.d < td || (t.d === td && t.h && t.h < nowHM())); }
  function nowHM() { try { return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()); } catch (e) { return '23:59'; } }
  function sortKey(t) { return (t.d || '9999-99-99') + ' ' + (t.h || '99:99') + ' ' + (t.c || ''); }
  function bucket(t) {
    if (t.x) return 'Done';
    if (!t.d) return 'No due date';
    var td = todayISO();
    if (overdue(t)) return 'Overdue';
    if (t.d === td) return 'Today';
    if (t.d === addD(td, 1)) return 'Tomorrow';
    if (t.d <= addD(td, 7)) return 'Next 7 days';
    return 'Later';
  }
  var ORDER = ['Overdue', 'Today', 'Tomorrow', 'Next 7 days', 'Later', 'No due date', 'Done'];

  /* the list for the Android home-screen widget and the desktop note */
  function openSorted() { return tdAll().filter(function (t) { return !t.x; }).sort(function (a, b) { return sortKey(a) < sortKey(b) ? -1 : 1; }); }
  window.todoWidget = function () {
    return openSorted().slice(0, 40).map(function (t) { return { i: t.i, t: t.t, d: t.d || '', h: t.h || '', w: stuName(t.s), o: overdue(t) ? 1 : 0 }; });
  };

  function stuOptions(sel) {
    var act = (S.students || []).filter(function (s) { return typeof isActive !== 'function' || isActive(s) || s.id === sel; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    return '<option value="">No student</option>' + act.map(function (s) { return '<option value="' + s.id + '"' + (s.id === sel ? ' selected' : '') + '>' + h(s.name) + '</option>'; }).join('');
  }
  function rowHtml(t) {
    var s = stu(t.s), od = overdue(t);
    return '<li class="tdr' + (t.x ? ' x' : '') + '">'
      + '<button type="button" class="tdc" role="checkbox" aria-checked="' + !!t.x + '" aria-label="' + (t.x ? 'Mark not done: ' : 'Mark done: ') + h(t.t) + '" onclick="tdToggle(\'' + t.i + '\')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg></button>'
      + '<div class="tdm"><span class="tdt">' + h(t.t) + '</span><span class="tdi">'
      + (t.d ? '<span class="tdd' + (od ? ' od' : '') + '">' + (od ? 'Overdue · ' : 'Due ') + h(dueLabel(t)) + '</span>' : '')
      + (s ? (typeof namePill === 'function' ? namePill(s) : '<span class="pill">' + h(s.name) + '</span>') : '')
      + '</span></div>'
      + '<button type="button" class="btn sm" onclick="tdForm(\'' + t.i + '\')" aria-label="Edit ' + h(t.t) + '">Edit</button></li>';
  }
  function canPin() { return !window.AndroidAlarm && !matchMedia('(max-width:720px)').matches; }

  PAGES.todo = function () {
    ui.tdf = ui.tdf || 'open';
    var all = tdAll(), f = ui.tdf, who = ui.tds || '';
    var list = all.filter(function (t) { return (f === 'all' || (f === 'done') === !!t.x) && (!who || t.s === who); })
      .sort(function (a, b) { return f === 'done' ? ((b.f || '') < (a.f || '') ? -1 : 1) : (sortKey(a) < sortKey(b) ? -1 : 1); });
    var groups = {}; list.forEach(function (t) { var k = bucket(t); (groups[k] = groups[k] || []).push(t); });
    var nOpen = all.filter(function (t) { return !t.x; }).length, nOver = all.filter(overdue).length;
    var students = (S.students || []).filter(function (s) { return all.some(function (t) { return t.s === s.id; }); }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    return '<div class="head tdH"><h1>To-do</h1><div class="tdbar">'
      + (canPin() ? '<button class="btn" onclick="tdPin()" title="Opens a small note that stays on top of your other windows">' + '<svg class="tdpi" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/></svg>Pin to desktop</button>' : '')
      + '<button class="btn dark" onclick="tdForm()">+ Add to-do</button></div></div>'
      + '<form class="card tdq" onsubmit="event.preventDefault();tdQuick()" aria-label="Quick add">'
      + '<div class="tdqt"><label for="tdqT">What needs doing</label><input id="tdqT" autocomplete="off" placeholder="e.g. Mark Ali\'s essay"></div>'
      + '<div><label for="tdqD">Due</label><input type="date" id="tdqD"></div>'
      + '<div><label for="tdqH">Time</label><input type="time" id="tdqH"></div>'
      + '<div><label for="tdqS">Student</label><select id="tdqS">' + stuOptions(who) + '</select></div>'
      + '<div class="tdqb"><button class="btn pri" type="submit">Add</button></div></form>'
      + '<div class="tdf"><div class="seg" role="group" aria-label="Show">'
      + [['open', 'To do (' + nOpen + ')'], ['done', 'Done'], ['all', 'All']].map(function (x) { return '<button type="button" class="' + (f === x[0] ? 'on' : '') + '" aria-pressed="' + (f === x[0]) + '" onclick="ui.tdf=\'' + x[0] + '\';render()">' + x[1] + '</button>'; }).join('') + '</div>'
      + (students.length ? '<select aria-label="Student" onchange="ui.tds=this.value;render()"><option value="">All students</option>' + students.map(function (s) { return '<option value="' + s.id + '"' + (s.id === who ? ' selected' : '') + '>' + h(s.name) + '</option>'; }).join('') + '</select>' : '')
      + (nOver ? '<span class="badge tdob">' + nOver + ' overdue</span>' : '') + '</div>'
      + (list.length ? ORDER.filter(function (k) { return groups[k]; }).map(function (k) {
        return '<section class="tdg"><h2' + (k === 'Overdue' ? ' class="od"' : '') + '>' + k + ' <span class="sub">' + groups[k].length + '</span></h2><ul class="tdl">' + groups[k].map(rowHtml).join('') + '</ul></section>';
      }).join('') : '<div class="card tde">' + (f === 'done' ? 'Nothing done yet.' : 'Nothing to do. Add what needs doing above.') + '</div>')
      + (window.AndroidAlarm ? '<p class="sub tdhint">Tip: add the Student Desk To-do widget to your home screen to see this list there.</p>' : '');
  };
  window.tdQuick = function () {
    var t = ($('tdqT').value || '').trim(); if (!t) { toast('Write what needs doing.', true); $('tdqT').focus(); return; }
    var list = tdAll(); list.push({ i: tdId(), t: t, d: $('tdqD').value || '', h: $('tdqD').value ? ($('tdqH').value || '') : '', s: $('tdqS').value || '', c: new Date().toISOString() });
    tdSave(list); render(); toast('Added to your to-do list');
    var n = $('tdqT'); if (n) n.focus();
  };
  window.tdToggle = function (id) {
    var list = tdAll(), t = list.find(function (x) { return x.i === id; }); if (!t) return;
    if (t.x) { delete t.x; delete t.f; } else { t.x = 1; t.f = todayISO(); }
    tdSave(list); if (ui.page === 'todo') render();
    try { var a = $('srlive'); if (a) a.textContent = t.x ? 'Done: ' + t.t : 'Not done: ' + t.t; } catch (e) {}
  };
  window.tdForm = function (id) {
    var t = id ? tdAll().find(function (x) { return x.i === id; }) : { t: '', d: '', h: '', s: ui.tds || '' }; if (!t) return;
    openDrawer(id ? 'Edit to-do' : 'New to-do',
      '<div><label for="tdT">What needs doing</label><textarea id="tdT" rows="3">' + h(t.t) + '</textarea></div>'
      + '<div class="row2"><div><label for="tdD">Due date (optional)</label><input type="date" id="tdD" value="' + h(t.d || '') + '"></div><div><label for="tdHm">Time (optional)</label><input type="time" id="tdHm" value="' + h(t.h || '') + '"></div></div>'
      + '<div><label for="tdS">For which student</label><select id="tdS">' + stuOptions(t.s) + '</select></div>'
      + (id ? '<label class="chk"><input type="checkbox" id="tdX"' + (t.x ? ' checked' : '') + '> Done</label>' : ''),
      (id ? '<button class="btn dng" onclick="tdDel(\'' + id + '\')">Delete</button><span style="flex:1"></span>' : '') + '<button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="tdSaveForm(\'' + (id || '') + '\')">Save</button>');
    setTimeout(function () { var n = $('tdT'); if (n) n.focus(); }, 50);
  };
  window.tdSaveForm = function (id) {
    var txt = ($('tdT').value || '').trim(); if (!txt) { toast('Write what needs doing.', true); return; }
    var list = tdAll(), t = id ? list.find(function (x) { return x.i === id; }) : null;
    if (!t) { t = { i: tdId(), c: new Date().toISOString() }; list.push(t); }
    t.t = txt; t.d = $('tdD').value || ''; t.h = t.d ? ($('tdHm').value || '') : ''; t.s = $('tdS').value || '';
    var x = $('tdX'); if (x) { if (x.checked && !t.x) { t.x = 1; t.f = todayISO(); } else if (!x.checked) { delete t.x; delete t.f; } }
    tdSave(list); closeDrawer(); render(); toast(id ? 'To-do saved' : 'Added to your to-do list');
  };
  window.tdDel = function (id) {
    confirmBox('Delete this to-do?', 'It will be removed from every device.', 'Delete').then(function (ok) {
      if (!ok) return; tdSave(tdAll().filter(function (x) { return x.i !== id; })); closeDrawer(); render(); toast('To-do deleted');
    });
  };

  /* sidebar tab, after Exams (or Planner) */
  CRUMB.todo = 'To-do';
  function addNav() {
    if (document.querySelector('.nav[data-p="todo"]')) return;
    var after = document.querySelector('.nav[data-p="exams"]') || document.querySelector('.nav[data-p="planner"]'); if (!after) return;
    var b = document.createElement('button'); b.className = 'nav'; b.dataset.p = 'todo';
    b.innerHTML = '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="m8 9 1.5 1.5L12 8M8 15l1.5 1.5L12 14M14 9.5h3M14 15.5h3"/></svg><span>To-do</span>';
    b.onclick = function () { go('todo'); };
    after.parentNode.insertBefore(b, after.nextSibling);
    if (ui.page === 'todo') b.classList.add('on');
  }
  addNav(); setTimeout(addNav, 0);

  /* ================= sticky note pinned on the desktop =================
     Chrome and Edge: Document Picture-in-Picture keeps a small window on top of every other window.
     Other browsers: a small pop-up window you can put beside your work. */
  var noteWin = null;
  var NOTE_CSS = 'html,body{margin:0;height:100%}body{font:14px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#FFF3A8;color:#2B2A1F;display:flex;flex-direction:column}'
    + 'header{display:flex;align-items:center;gap:8px;padding:10px 12px 6px}header b{flex:1;font-size:15px}header span{font-size:12px;color:#6B6340}'
    + 'form{display:flex;gap:6px;padding:0 12px 8px}form input{flex:1;min-width:0;font:inherit;border:1px solid #D9C76A;background:#FFFBE0;border-radius:6px;padding:7px 8px;color:inherit}'
    + 'button{font:inherit;cursor:pointer}form button{border:0;border-radius:6px;background:#0F4C5C;color:#fff;padding:0 12px;min-height:34px}'
    + 'ul{list-style:none;margin:0;padding:0 6px 10px;overflow:auto;flex:1}li{display:flex;gap:8px;align-items:flex-start;padding:7px 6px;border-top:1px dashed #E2CF6E}'
    + 'li .c{flex:none;width:22px;height:22px;border:2px solid #8A7A2E;border-radius:5px;background:transparent;padding:0;display:grid;place-items:center;margin-top:1px}'
    + 'li .c svg{width:14px;height:14px;stroke:#fff;fill:none;stroke-width:3;stroke-linecap:round;stroke-linejoin:round;opacity:0}li.x .c{background:#1E7A45;border-color:#1E7A45}li.x .c svg{opacity:1}'
    + 'li.x .t{text-decoration:line-through;color:#6B6340}.m{flex:1;min-width:0}.t{display:block;word-wrap:break-word}.i{display:block;font-size:12px;color:#5E5634}.i .od{color:#B83A22;font-weight:600}'
    + '.e{padding:16px 12px;color:#5E5634}button:focus-visible,input:focus-visible{outline:2px solid #0F4C5C;outline-offset:2px}';
  var justDone = {};
  function noteBody() {
    var list = openSorted(), done = tdAll().filter(function (t) { return justDone[t.i] && t.x; });
    var rows = list.concat(done).map(function (t) {
      var od = overdue(t), who = stuName(t.s);
      return '<li class="' + (t.x ? 'x' : '') + '"><button type="button" class="c" data-i="' + t.i + '" role="checkbox" aria-checked="' + !!t.x + '" aria-label="' + (t.x ? 'Mark not done: ' : 'Mark done: ') + h(t.t) + '"><svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg></button>'
        + '<div class="m"><span class="t">' + h(t.t) + '</span>' + (t.d || who ? '<span class="i">' + (t.d ? '<span class="' + (od ? 'od' : '') + '">' + (od ? 'Overdue · ' : '') + h(dueLabel(t)) + '</span>' : '') + (t.d && who ? ' · ' : '') + h(who) + '</span>' : '') + '</div></li>';
    }).join('');
    return '<header><b>To-do</b><span>' + list.length + ' left</span></header>'
      + '<form><input name="t" aria-label="Add a to-do" placeholder="Add a to-do" autocomplete="off"><button type="submit">Add</button></form>'
      + (rows ? '<ul>' + rows + '</ul>' : '<div class="e">All done.</div>');
  }
  function noteDraw() {
    if (!noteWin || noteWin.closed) { noteWin = null; return; }
    var d = noteWin.document, a = d.activeElement, keep = a && a.name === 't' ? a.value : null;
    d.body.innerHTML = noteBody();
    if (keep !== null) { var n = d.querySelector('input[name=t]'); n.value = keep; n.focus(); }
  }
  function noteWire(w) {
    noteWin = w; justDone = {};
    var d = w.document;
    d.title = 'To-do · Student Desk';
    var st = d.createElement('style'); st.textContent = NOTE_CSS; d.head.appendChild(st);
    d.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.c'); if (!b) return;
      var id = b.dataset.i, t = tdAll().find(function (x) { return x.i === id; });
      if (t && !t.x) justDone[id] = 1;   // a ticked item stays on the note, crossed out, until the note is reopened
      tdToggle(id);
    });
    d.addEventListener('submit', function (e) {
      e.preventDefault(); var n = d.querySelector('input[name=t]'), v = (n.value || '').trim(); if (!v) return;
      var list = tdAll(); list.push({ i: tdId(), t: v, d: '', h: '', s: '', c: new Date().toISOString() });
      n.value = ''; tdSave(list); if (ui.page === 'todo') render();
      var n2 = d.querySelector('input[name=t]'); if (n2) n2.focus();
    });
    w.addEventListener('pagehide', function () { if (noteWin === w) noteWin = null; });
    noteDraw();
  }
  window.tdPin = function () {
    if (noteWin && !noteWin.closed) { try { noteWin.focus(); } catch (e) {} return; }
    if (window.documentPictureInPicture && documentPictureInPicture.requestWindow) {
      documentPictureInPicture.requestWindow({ width: 320, height: 420 }).then(noteWire).catch(popup);
    } else popup();
  };
  function popup() {
    var w = window.open('', 'sdtodo', 'popup=yes,width=320,height=460');
    if (!w) { toast('Allow pop-ups for this site to pin the note.', true); return; }
    if (!w.document.body) w.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"></head><body></body></html>');
    w.document.head.innerHTML = '<meta charset="utf-8">'; noteWire(w);
  }
  // keep the note up to date when data arrives from another device, and every minute for "Overdue"
  var r0 = window.render;
  window.render = function () { var r = r0.apply(this, arguments); try { noteDraw(); } catch (e) {} return r; };
  setInterval(function () { try { noteDraw(); } catch (e) {} }, 60000);
})();
