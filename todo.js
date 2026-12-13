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
    return openSorted().slice(0, 40).map(function (t) { return { i: t.i, t: t.t, d: t.d || '', h: t.h || '', w: whoLabel(t), o: overdue(t) ? 1 : 0 }; });
  };

  /* who a to-do is for: one student, or a group class (all its students or some of them) */
  function grpMembers(g) { var k = String(g || '').toLowerCase(); return (S.students || []).filter(function (s) { return typeof groupsOf === 'function' && groupsOf(s).some(function (x) { return x.toLowerCase() === k; }) && (typeof isActive !== 'function' || isActive(s)); }).sort(function (a, b) { return a.name.localeCompare(b.name); }); }
  function whoLabel(t) {
    if (t.g) { var ss = (t.ss || []).map(stuName).filter(Boolean); return t.g + (ss.length ? ' (' + ss.join(', ') + ')' : ''); }
    return stuName(t.s);
  }
  /* ---- rich text for Tasks: only simple formatting is kept ---- */
  var OK_TAGS = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, STRIKE: 1, DEL: 1, OL: 1, UL: 1, LI: 1, DIV: 1, P: 1, BR: 1, SPAN: 1, FONT: 1, BLOCKQUOTE: 1 };
  var OK_CSS = /^(color|background-color|font-size|text-align|margin-left|padding-left|text-decoration|text-decoration-line|font-weight|font-style)$/;
  function clean(html) {
    var box = document.createElement('div'); box.innerHTML = String(html || '');
    (function walk(n) {
      [].slice.call(n.childNodes).forEach(function (c) {
        if (c.nodeType === 3) return;
        if (c.nodeType !== 1 || !OK_TAGS[c.tagName]) { if (c.nodeType === 1 && !/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED)$/.test(c.tagName)) { walk(c); while (c.firstChild) n.insertBefore(c.firstChild, c); } n.removeChild(c); return; }
        var keep = {}; if (c.tagName === 'FONT') { ['color', 'size'].forEach(function (a) { if (c.getAttribute(a)) keep[a] = c.getAttribute(a).replace(/[^#\w]/g, ''); }); }
        var st = c.getAttribute('style') || '', ok = st.split(';').map(function (d) { var kv = d.split(':'); return kv.length === 2 && OK_CSS.test(kv[0].trim().toLowerCase()) && !/url|expression|[<>]/i.test(kv[1]) ? kv[0].trim().toLowerCase() + ':' + kv[1].trim() : ''; }).filter(Boolean).join(';');
        var cls = (c.className || '').split(/\s+/).filter(function (x) { return x === 'ck' || x === 'tbox'; }).join(' '), dc = c.getAttribute('data-c');
        [].slice.call(c.attributes).forEach(function (a) { c.removeAttribute(a.name); });
        Object.keys(keep).forEach(function (a) { c.setAttribute(a, keep[a]); });
        if (ok) c.setAttribute('style', ok); if (cls) c.className = cls; if (dc === '1' || dc === '0') c.setAttribute('data-c', dc);
        walk(c);
      });
    })(box);
    return box.innerHTML.replace(/^(<br>|\s)+|(<br>|\s)+$/g, '');
  }
  function plain(html) { var d = document.createElement('div'); d.innerHTML = String(html || '').replace(/<\/(div|p|li)>/gi, '\n$&').replace(/<br\s*\/?>/gi, '\n'); return (d.textContent || '').replace(/\n{2,}/g, '\n').trim(); }
  function taskHtml(t) { return t.r ? clean(t.r) : h(t.t).replace(/\n/g, '<br>'); }

  var TB = [
    ['ck', 'Checklist', '<rect x="4" y="5" width="14" height="14" rx="2"/><path d="m8 12 3 3 5-6"/>'],
    ['fc', 'Text colour', '<path d="M7 16 12 4l5 12M9 11.5h6"/><path class="bar" d="M5 20h14"/>'],
    ['hl', 'Highlight', '<rect x="5" y="3" width="14" height="13" rx="2"/><path d="M9 13l3-7 3 7M10 11h4"/><path class="bar" d="M5 20h14"/>'],
    ['fs', 'Text size', '<path d="M3 18 7.5 6 12 18M4.7 14h5.6M14 18l3-8 3 8M15 15.6h4"/>'],
    ['-'],
    ['undo', 'Undo', '<path d="M9 7 4 12l5 5"/><path d="M4 12h11a5 5 0 0 1 0 10h-3"/>'],
    ['redo', 'Redo', '<path d="m15 7 5 5-5 5"/><path d="M20 12H9a5 5 0 0 0 0 10h3"/>'],
    ['-'],
    ['bold', 'Bold', '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/>'],
    ['italic', 'Italic', '<path d="M14 5h-4M14 19h-4M13 5l-2 14"/>'],
    ['underline', 'Underline', '<path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14"/>'],
    ['strikeThrough', 'Strikethrough', '<path d="M4 12h16M16 7a4 3 0 0 0-8 0c0 4 8 3 8 7a4 3 0 0 1-8 0"/>'],
    ['-'],
    ['insertOrderedList', 'Numbered list', '<path d="M10 6h10M10 12h10M10 18h10M4 5h1v4M4 9h2M4 14h2l-2 3h2"/>'],
    ['insertUnorderedList', 'Bullet list', '<path d="M10 6h10M10 12h10M10 18h10"/><circle cx="5" cy="6" r="1"/><circle cx="5" cy="12" r="1"/><circle cx="5" cy="18" r="1"/>'],
    ['al', 'Align', '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>'],
    ['indent', 'Indent', '<path d="M4 5h16M10 10h10M10 14h10M4 19h16M4 9l3 3-3 3"/>'],
    ['outdent', 'Outdent', '<path d="M4 5h16M10 10h10M10 14h10M4 19h16M7 9l-3 3 3 3"/>'],
    ['box', 'Text box', '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M8 9h8M12 9v7"/>']
  ];
  var COLS = ['#12343B', '#B83A22', '#8A5A00', '#1E7A45', '#0F4C5C', '#4A4FB0', '#A62D68', '#56696C'], HLS = ['#FFF3A8', '#FDE2D8', '#DDF2E3', '#DCEBF5', '#EDE3F7', 'transparent'];
  function toolbar() {
    return '<div class="rtb" role="toolbar" aria-label="Formatting">' + TB.map(function (b) {
      if (b[0] === '-') return '<span class="rtsep" aria-hidden="true"></span>';
      return '<button type="button" class="rtbtn" data-c="' + b[0] + '" title="' + b[1] + '" aria-label="' + b[1] + '" onmousedown="event.preventDefault()" onclick="tdFmt(\'' + b[0] + '\',this)"><svg viewBox="0 0 24 24" aria-hidden="true">' + b[2] + '</svg>' + (/^(fs|al|fc|hl)$/.test(b[0]) ? '<i class="rtdd" aria-hidden="true"></i>' : '') + '</button>';
    }).join('') + '</div>';
  }
  function menu(btn, items) {
    var old = document.querySelector('.rtm'); if (old) { var same = old._for === btn; old.remove(); if (same) return; }
    var m = document.createElement('div'); m.className = 'rtm'; m._for = btn; m.setAttribute('role', 'menu');
    m.innerHTML = items.map(function (x, i) { return '<button type="button" role="menuitem" data-i="' + i + '" onmousedown="event.preventDefault()">' + x[0] + '</button>'; }).join('');
    m.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; m.remove(); items[+b.dataset.i][1](); };
    var r = btn.getBoundingClientRect(); m.style.left = Math.max(8, Math.min(r.left, innerWidth - 200)) + 'px'; m.style.top = (r.bottom + 4) + 'px';
    document.body.appendChild(m);
    setTimeout(function () { document.addEventListener('mousedown', function off(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('mousedown', off); } }); }, 0);
  }
  function ed() { return $('tdR'); }
  function exec(c, v) { var e = ed(); if (!e) return; e.focus(); try { document.execCommand('styleWithCSS', false, true); } catch (x) {} document.execCommand(c, false, v == null ? null : v); }
  window.tdFmt = function (c, btn) {
    var e = ed(); if (!e) return;
    if (c === 'fc') return menu(btn, COLS.map(function (col) { return ['<span class="sw" style="background:' + col + '"></span>' + ({ '#12343B': 'Ink', '#B83A22': 'Red', '#8A5A00': 'Amber', '#1E7A45': 'Green', '#0F4C5C': 'Teal', '#4A4FB0': 'Indigo', '#A62D68': 'Plum', '#56696C': 'Grey' })[col], function () { exec('foreColor', col); }]; }));
    if (c === 'hl') return menu(btn, HLS.map(function (col) { return ['<span class="sw" style="background:' + (col === 'transparent' ? '#fff' : col) + '"></span>' + (col === 'transparent' ? 'No highlight' : 'Highlight'), function () { exec('hiliteColor', col); }]; }));
    if (c === 'fs') return menu(btn, [['Small', 2], ['Normal', 3], ['Large', 4], ['Larger', 5]].map(function (x) { return ['<span style="font-size:' + [0, 0, 12, 14, 18, 22][x[1]] + 'px">' + x[0] + '</span>', function () { exec('fontSize', x[1]); }]; }));
    if (c === 'al') return menu(btn, [['Align left', 'justifyLeft'], ['Centre', 'justifyCenter'], ['Align right', 'justifyRight'], ['Justify', 'justifyFull']].map(function (x) { return [x[0], function () { exec(x[1]); }]; }));
    if (c === 'ck') { exec('insertUnorderedList'); var sel = getSelection(), n = sel.anchorNode; while (n && n !== e && n.tagName !== 'UL') n = n.parentNode; if (n && n.tagName === 'UL') { n.className = n.className === 'ck' ? '' : 'ck'; [].forEach.call(n.children, function (li) { if (!li.getAttribute('data-c')) li.setAttribute('data-c', '0'); }); } return; }
    if (c === 'box') { exec('insertHTML', '<div class="tbox">' + (getSelection().toString() ? h(getSelection().toString()) : '<br>') + '</div><div><br></div>'); return; }
    exec(c);
  };
  /* checklist: tap the box at the start of a line to tick it */
  document.addEventListener('click', function (e) {
    var li = e.target.closest && e.target.closest('ul.ck > li'); if (!li) return;
    var r = li.getBoundingClientRect(); if (e.clientX - r.left > 26) return;
    li.setAttribute('data-c', li.getAttribute('data-c') === '1' ? '0' : '1');
    var view = li.closest('.tdt[data-i]'); if (view) tdCheck(view.dataset.i, view);
  });
  window.tdCheck = function (id, el) { var list = tdAll(), t = list.find(function (x) { return x.i === id; }); if (!t) return; t.r = clean(el.innerHTML); t.t = plain(t.r); tdSave(list); };

  /* ---- student picker: a compact list (small text, groups first) instead of the phone's large native list ---- */
  function pickRows() {
    var act = (S.students || []).filter(function (s) { return typeof isActive !== 'function' || isActive(s); }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    var gs = typeof groupNames === 'function' ? groupNames() : [];
    return [{ v: '', l: 'No student' }].concat(gs.length ? [{ hd: 'Group classes' }] : [], gs.map(function (g) { return { v: 'g:' + g, l: g }; }), act.length ? [{ hd: 'Students' }] : [], act.map(function (s) { return { v: 's:' + s.id, l: s.name }; }));
  }
  function pickLabel(v) { if (!v) return 'No student'; if (v.indexOf('g:') === 0) return v.slice(2) + ' (group class)'; return stuName(v.slice(2)) || 'No student'; }
  window.tdPick = function (btn) {
    var box = btn.parentNode, old = box.querySelector('.tdpl'); if (old) { old.remove(); btn.setAttribute('aria-expanded', 'false'); return; }
    var cur = box.querySelector('input[type=hidden]').value;
    var l = document.createElement('div'); l.className = 'tdpl'; l.setAttribute('role', 'listbox');
    l.innerHTML = pickRows().map(function (r) { return r.hd ? '<div class="tdph">' + h(r.hd) + '</div>' : '<button type="button" role="option" aria-selected="' + (r.v === cur) + '" data-v="' + h(r.v) + '">' + h(r.l) + '</button>'; }).join('');
    l.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; tdPickSet(box, b.dataset.v); l.remove(); btn.setAttribute('aria-expanded', 'false'); btn.focus(); };
    l.onkeydown = function (e) { var bs = [].slice.call(l.querySelectorAll('button')), i = bs.indexOf(document.activeElement); if (e.key === 'ArrowDown') { e.preventDefault(); (bs[i + 1] || bs[0]).focus(); } else if (e.key === 'ArrowUp') { e.preventDefault(); (bs[i - 1] || bs[bs.length - 1]).focus(); } else if (e.key === 'Escape') { l.remove(); btn.focus(); } };
    box.appendChild(l); btn.setAttribute('aria-expanded', 'true');
    var sel = l.querySelector('[aria-selected=true]') || l.querySelector('button'); if (sel) { sel.focus(); sel.scrollIntoView({ block: 'nearest' }); }
    setTimeout(function () { document.addEventListener('mousedown', function off(e) { if (!box.contains(e.target)) { l.remove(); btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('mousedown', off); } }); }, 0);
  };
  function tdPickSet(box, v) {
    box.querySelector('input[type=hidden]').value = v; box.querySelector('.tdpb span').textContent = pickLabel(v);
    var g = $('tdGrp'); if (!g) return;
    if (v.indexOf('g:') === 0) { g.innerHTML = grpRow(v.slice(2), []); g.hidden = false; } else { g.innerHTML = ''; g.hidden = true; }
  }
  function grpRow(gname, ss) {
    var mem = grpMembers(gname), all = !ss || !ss.length;
    return '<label class="chk"><input type="checkbox" id="tdGA"' + (all ? ' checked' : '') + ' onchange="$(\'tdGS\').hidden=this.checked"> All students</label>'
      + '<div id="tdGS"' + (all ? ' hidden' : '') + '><div class="tdgsl">Specific students</div><div class="tdms" role="group" aria-label="Specific students">' + (mem.length ? mem.map(function (s) { return '<label class="chk"><input type="checkbox" class="tdGs" value="' + s.id + '"' + (ss && ss.indexOf(s.id) >= 0 ? ' checked' : '') + '> ' + h(s.name) + '</label>'; }).join('') : '<span class="sub">No active students in this class.</span>') + '</div></div>';
  }
  /* the form: Student, then Due and Time, then Tasks */
  function composer(t) {
    var v = t.g ? 'g:' + t.g : (t.s ? 's:' + t.s : '');
    return '<div class="tdfm">'
      + '<div class="tdrow"><label id="tdSL">Student</label><div class="tdpk"><input type="hidden" id="tdS" value="' + h(v) + '"><button type="button" class="tdpb" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="tdSL" onclick="tdPick(this)"><span>' + h(pickLabel(v)) + '</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></div></div>'
      + '<div class="tdrow tdgrp" id="tdGrp"' + (t.g ? '' : ' hidden') + '>' + (t.g ? grpRow(t.g, t.ss || []) : '') + '</div>'
      + '<div class="tdrow tdtwo"><div><label for="tdD">Due</label><input type="date" id="tdD" value="' + h(t.d || '') + '"></div><div><label for="tdHm">Time</label><input type="time" id="tdHm" value="' + h(t.h || '') + '"></div></div>'
      + '<div class="tdrow"><label id="tdRL">Tasks</label>' + toolbar() + '<div class="rte" id="tdR" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="tdRL" data-ph="What needs doing">' + (t.t || t.r ? taskHtml(t) : '') + '</div></div>'
      + '</div>';
  }
  function readComposer(t) {
    var r = clean(ed().innerHTML), txt = plain(r);
    if (!txt) { toast('Write what needs doing.', true); ed().focus(); return null; }
    var v = $('tdS').value || '';
    t.r = r; t.t = txt; t.d = $('tdD').value || ''; t.h = t.d ? ($('tdHm').value || '') : '';
    if (v.indexOf('g:') === 0) { t.g = v.slice(2); t.s = ''; t.ss = $('tdGA') && $('tdGA').checked ? [] : [].slice.call(document.querySelectorAll('.tdGs:checked')).map(function (x) { return x.value; }); if (!t.ss.length) delete t.ss; }
    else { t.s = v.slice(2); delete t.g; delete t.ss; }
    return t;
  }
  function stuOptions(sel) {
    var act = (S.students || []).filter(function (s) { return typeof isActive !== 'function' || isActive(s) || s.id === sel; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    return '<option value="">No student</option>' + act.map(function (s) { return '<option value="' + s.id + '"' + (s.id === sel ? ' selected' : '') + '>' + h(s.name) + '</option>'; }).join('');
  }
  function rowHtml(t) {
    var s = stu(t.s), od = overdue(t);
    return '<li class="tdr' + (t.x ? ' x' : '') + '">'
      + '<button type="button" class="tdc" role="checkbox" aria-checked="' + !!t.x + '" aria-label="' + (t.x ? 'Mark not done: ' : 'Mark done: ') + h(t.t) + '" onclick="tdToggle(\'' + t.i + '\')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg></button>'
      + '<div class="tdm"><div class="tdt" data-i="' + t.i + '">' + taskHtml(t) + '</div><span class="tdi">'
      + (t.d ? '<span class="tdd' + (od ? ' od' : '') + '">' + (od ? 'Overdue · ' : 'Due ') + h(dueLabel(t)) + '</span>' : '')
      + (t.g ? '<span class="pill" style="--pc:#0F4C5C">' + h(whoLabel(t)) + '</span>' : s ? (typeof namePill === 'function' ? namePill(s) : '<span class="pill">' + h(s.name) + '</span>') : '')
      + '</span></div>'
      + '<button type="button" class="btn sm" onclick="tdForm(\'' + t.i + '\')" aria-label="Edit ' + h(String(t.t || '').slice(0, 60)) + '">Edit</button></li>';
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
      + ($('drawer') && $('drawer').classList.contains('show') && $('tdR') ? '' : '<form class="card tdq" onsubmit="event.preventDefault();tdQuick()" aria-label="Add a to-do">' + composer({ s: who }) + '<div class="tdqb"><button class="btn pri" type="submit">Add</button></div></form>')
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
    var t = readComposer({ i: tdId(), c: new Date().toISOString() }); if (!t) return;
    var list = tdAll(); list.push(t);
    tdSave(list); render(); toast('Added to your to-do list');
  };
  window.tdToggle = function (id) {
    var list = tdAll(), t = list.find(function (x) { return x.i === id; }); if (!t) return;
    if (t.x) { delete t.x; delete t.f; } else { t.x = 1; t.f = todayISO(); }
    tdSave(list); if (ui.page === 'todo') render();
    try { var a = $('srlive'); if (a) a.textContent = t.x ? 'Done: ' + t.t : 'Not done: ' + t.t; } catch (e) {}
  };
  window.tdForm = function (id) {
    var t = id ? tdAll().find(function (x) { return x.i === id; }) : { t: '', d: '', h: '', s: ui.tds || '' }; if (!t) return;
    var q = document.querySelector('.tdq'); if (q) q.remove();   // one form on screen at a time, so the field ids stay unique
    openDrawer(id ? 'Edit to-do' : 'New to-do',
      composer(t)
      + (id ? '<label class="chk"><input type="checkbox" id="tdX"' + (t.x ? ' checked' : '') + '> Done</label>' : ''),
      (id ? '<button class="btn dng" onclick="tdDel(\'' + id + '\')">Delete</button><span style="flex:1"></span>' : '') + '<button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="tdSaveForm(\'' + (id || '') + '\')">Save</button>');
    setTimeout(function () { var n = $('tdR'); if (n) n.focus(); }, 50);
  };
  window.tdSaveForm = function (id) {
    var list = tdAll(), t = id ? list.find(function (x) { return x.i === id; }) : null, isNew = !t;
    t = readComposer(t || { i: tdId(), c: new Date().toISOString() }); if (!t) return;
    if (isNew) list.push(t);
    var x = $('tdX'); if (x) { if (x.checked && !t.x) { t.x = 1; t.f = todayISO(); } else if (!x.checked) { delete t.x; delete t.f; } }
    tdSave(list); closeDrawer(); render(); toast(id ? 'To-do saved' : 'Added to your to-do list');
  };
  window.tdDel = function (id) {
    confirmBox('Delete this to-do?', 'It will be removed from every device.', 'Delete').then(function (ok) {
      if (!ok) return; tdSave(tdAll().filter(function (x) { return x.i !== id; })); closeDrawer(); render(); toast('To-do deleted');
    });
  };

  /* to-dos ticked, added, edited or deleted on the Android home-screen widget: saved here, once fresh data has arrived from the server */
  window.sdPullTodo = function () {
    if (!window.AndroidAlarm || !AndroidAlarm.takeTodoOps || !window.__fresh) return;
    var ops = []; try { ops = JSON.parse(AndroidAlarm.takeTodoOps() || '[]') || []; } catch (e) { ops = []; }
    if (!ops.length) return;
    var list = tdAll();
    ops.forEach(function (o) {
      var t = list.find(function (x) { return x.i === o.i; });
      if (o.op === 'add' && !t) list.push({ i: o.i, t: String(o.t || ''), r: h(String(o.t || '')).replace(/\n/g, '<br>'), d: o.d || '', h: o.d ? (o.h || '') : '', s: '', c: new Date(o.at || Date.now()).toISOString() });
      else if (o.op === 'edit' && t) {
        if (String(o.t || '') !== String(t.t || '')) { t.t = String(o.t || ''); t.r = h(t.t).replace(/\n/g, '<br>'); }
        t.d = o.d || ''; t.h = t.d ? (o.h || '') : '';
        if (o.x === 1 && !t.x) { t.x = 1; t.f = todayISO(); } else if (o.x === 0) { delete t.x; delete t.f; }
      }
      else if (o.op === 'toggle' && t) { if (t.x) { delete t.x; delete t.f; } else { t.x = 1; t.f = todayISO(); } }
      else if (o.op === 'del' && t) list = list.filter(function (x) { return x !== t; });
    });
    tdSave(list);
    if (!$('drawer').classList.contains('show')) render();
    toast(ops.length === 1 ? 'To-do from the widget saved' : ops.length + ' to-do changes from the widget saved');
  };

  /* closing the edit form brings back the add form on the To-do page */
  var cd0 = window.closeDrawer;
  window.closeDrawer = function () { var r = cd0.apply(this, arguments); if (ui.page === 'todo' && !document.querySelector('.tdq')) setTimeout(function () { if (!$('drawer').classList.contains('show')) render(); }, 0); return r; };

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
      var od = overdue(t), who = whoLabel(t);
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
