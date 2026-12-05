/* Resources tab: syllabus link and teaching-material links for each exam board, level and subject.
   Saved in the Portfolio sheet under the id '_res' (one JSON row). */
(function () {
  'use strict';
  CRUMB.resources = 'Resources';
  var BOARDS = ['AQA', 'CIE', 'Edexcel', 'IB', 'OCR', 'Oxford AQA', 'School'], LEVELS = ['A2', 'AS', 'IGCSE', 'School'];
  ui.rs = ui.rs || { board: '', level: '' };
  function eh(s) { return esc(s == null ? '' : s); }
  function row() { return (S.portfolio || []).filter(function (r) { return r.studentId === '_res'; })[0]; }
  function load() { var o = {}; try { o = JSON.parse(row() && row().data || '{}') || {}; } catch (e) { } o.groups = o.groups || []; return o; }
  function store(o) {
    var js = JSON.stringify(o); S.portfolio = S.portfolio || []; var r = row();
    if (r) { r.data = js; r.updated = new Date().toISOString(); } else S.portfolio.push({ studentId: '_res', data: js, updated: new Date().toISOString() });
    try { window.pending = window.pending.filter(function (q) { return !(q.action === 'savePortfolio' && q.p && q.p.studentId === '_res'); }); } catch (e) { }
    op('savePortfolio', { studentId: '_res', data: js }); stash();
  }
  function mut(fn) { var o = load(); fn(o); store(o); }
  function gOf(o, id) { return o.groups.filter(function (g) { return g.id === id; })[0]; }
  function cmp(a, b) { return (a.board || '').localeCompare(b.board || '') || (a.level || '').localeCompare(b.level || '') || (a.subject || '').localeCompare(b.subject || ''); }
  function okUrl(u) { return /^https?:\/\//i.test(u); }
  function short(u) { return String(u).replace(/^https?:\/\/(www\.)?/i, '').slice(0, 48); }
  function btn(t, js, cls) { return '<button class="btn' + (cls ? ' ' + cls : '') + '" style="padding:4px 10px;font-size:13px" onclick="' + js + '">' + t + '</button>'; }

  var st = document.createElement('style');
  st.textContent = '.rsbox{margin:0 40px;position:relative}'
    + '.rsrow{position:relative;display:flex;align-items:center;gap:10px;padding:8px 12px;min-height:44px;border-top:1px solid var(--bd);background:var(--panel)}'
    + '.rsrow.rsdrag{z-index:5;box-shadow:0 6px 18px rgba(0,0,0,.18);border-radius:8px;transition:none}.rsrow{transition:transform .12s}'
    + '.rsname{flex:1;min-width:0;word-break:break-word}.rsname a{font-weight:600}.rsname .sub{display:block;font-size:12px}'
    + '.rsact{display:flex;gap:4px;opacity:0}.rsrow:hover .rsact{opacity:1}'
    + '.rszl,.rszr{position:absolute;top:0;bottom:0;width:38px}.rszl{left:-40px}.rszr{right:-40px;display:flex;align-items:center;justify-content:center}'
    + '.rsplus,.rsmove{width:28px;height:28px;border-radius:50%;border:1px solid var(--bd);background:transparent;color:var(--mut);display:flex;align-items:center;justify-content:center;font-size:17px;line-height:1;padding:0;cursor:pointer;opacity:0;transition:opacity .12s}'
    + '.rsplus{position:absolute;left:5px;bottom:-14px;z-index:3}.rsmove{touch-action:none;cursor:grab;font-size:15px}'
    + '.rszl:hover .rsplus,.rszr:hover .rsmove,.rsplus:focus,.rsmove:focus{opacity:1;background:var(--panel)}'
    + '.rsadd{display:flex;width:100%;height:36px;align-items:center;justify-content:center;border:0;border-top:1px solid var(--bd);background:transparent;color:var(--mut);font-size:20px;cursor:pointer;opacity:0;transition:opacity .12s}'
    + '.rsadd:hover,.rsadd:focus{opacity:1;background:var(--panel2)}'
    + '@media (hover:none){.rsplus,.rsmove{opacity:.55}.rsadd{opacity:.6}.rsact{opacity:1}}'
    + '.rsg{margin-bottom:16px}.rsg h3{margin:0;font-size:16px;flex:1}';
  document.head.appendChild(st);

  function listHtml(g) {
    var its = g.items || [], n = its.length;
    var h = '<div class="rsbox" data-g="' + g.id + '">' + its.map(function (it, i) {
      return '<div class="rsrow" data-i="' + i + '">'
        + '<div class="rszl">' + (i < n - 1 ? '<button class="rsplus" title="Add an item below" aria-label="Add an item below" onclick="rs.add(\'' + g.id + '\',' + (i + 1) + ')">+</button>' : '') + '</div>'
        + '<div class="rsname"><a href="' + eh(it.url) + '" target="_blank" rel="noopener">' + eh(it.name) + '</a><span class="sub">' + eh(short(it.url)) + '</span></div>'
        + '<div class="rsact"><button class="btn" style="padding:2px 8px" onclick="rs.edit(\'' + g.id + '\',' + i + ')" aria-label="Edit">✎</button><button class="btn" style="padding:2px 8px" onclick="rs.del(\'' + g.id + '\',' + i + ')" aria-label="Remove">✕</button></div>'
        + '<div class="rszr"><button class="rsmove" title="Move" aria-label="Move" onpointerdown="rs.drag(event,\'' + g.id + '\',' + i + ')">✥</button></div></div>';
    }).join('') + '<button class="rsadd" title="Add an item" aria-label="Add an item" onclick="rs.add(\'' + g.id + '\',' + n + ')">+</button></div>';
    return h;
  }
  function groupHtml(g) {
    var sy = g.syllabus && g.syllabus.url ? '<a href="' + eh(g.syllabus.url) + '" target="_blank" rel="noopener" style="font-weight:600">' + eh(g.syllabus.name || 'Syllabus') + '</a> <span class="sub">' + eh(short(g.syllabus.url)) + '</span> ' + btn('Edit', "rs.syl('" + g.id + "')") : btn('+ Add syllabus link', "rs.syl('" + g.id + "')");
    return '<div class="card rsg"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px"><h3>' + eh([g.board, g.level, g.subject].filter(Boolean).join(' · ')) + '</h3>' + btn('Edit', "rs.editG('" + g.id + "')") + btn('Delete', "rs.delG('" + g.id + "')", 'dng') + '</div>'
      + '<div style="margin-bottom:12px"><div class="sub" style="margin-bottom:4px">Syllabus</div>' + sy + '</div>'
      + '<div class="sub" style="margin-bottom:2px">Teaching materials</div>' + listHtml(g) + '</div>';
  }
  PAGES.resources = function () {
    var o = load(), gs = o.groups.slice().sort(cmp), f = ui.rs;
    var boards = Array.from(new Set(o.groups.map(function (g) { return g.board; }).filter(Boolean))).sort(function (a, b) { return a.localeCompare(b); }), levels = Array.from(new Set(o.groups.map(function (g) { return g.level; }).filter(Boolean))).sort(function (a, b) { return a.localeCompare(b); });
    var vis = gs.filter(function (g) { return (!f.board || g.board === f.board) && (!f.level || g.level === f.level); });
    function sel(id, arr, val, label) { return '<select onchange="ui.rs.' + id + '=this.value;render()" aria-label="' + label + '"><option value="">All ' + label.toLowerCase() + 's</option>' + arr.map(function (x) { return '<option' + (x === val ? ' selected' : '') + '>' + eh(x) + '</option>'; }).join('') + '</select>'; }
    return '<div class="head"><h1>Resources</h1><span>' + (boards.length ? sel('board', boards, f.board, 'Exam board') + ' ' + sel('level', levels, f.level, 'Level') + ' ' : '') + btn('+ Add subject', 'rs.addG()', 'pri') + '</span></div>'
      + (vis.length ? vis.map(groupHtml).join('') : '<div class="card empty">' + (o.groups.length ? 'Nothing matches these filters.' : 'Add a subject for an exam board and level, then keep its syllabus and teaching-material links here.') + '</div>');
  };

  var R = window.rs = {};
  function field(id, label, val, extra) { return '<div><label>' + label + '</label><input id="' + id + '" value="' + eh(val) + '" ' + (extra || '') + '></div>'; }
  function V(id) { return ($(id).value || '').trim(); }
  function subjectsList() { var a = {}; (S.students || []).forEach(function (s) { String(s.subject || '').split(/[,/&]/).forEach(function (x) { x = x.trim(); if (x) a[x] = 1; }); }); return Object.keys(a).sort(); }
  function gForm(g) {
    g = g || {};
    openDrawer(g.id ? 'Edit subject' : 'Add subject',
      '<div><label>Exam board</label><input id="rsB" list="rsBl" value="' + eh(g.board || '') + '" placeholder="e.g. CIE"><datalist id="rsBl">' + BOARDS.map(function (b) { return '<option value="' + b + '">'; }).join('') + '</datalist></div>'
      + '<div><label>Level</label><select id="rsL">' + LEVELS.map(function (l) { return '<option' + (g.level === l ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select></div>'
      + '<div><label>Subject</label><input id="rsS" list="rsSl" value="' + eh(g.subject || '') + '" placeholder="e.g. Physics"><datalist id="rsSl">' + subjectsList().map(function (b) { return '<option value="' + eh(b) + '">'; }).join('') + '</datalist></div>',
      '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="rs.saveG(\'' + (g.id || '') + '\')">Save</button>');
  }
  R.addG = function () { gForm(); };
  R.editG = function (id) { gForm(gOf(load(), id)); };
  R.saveG = function (id) {
    var b = V('rsB'), l = $('rsL').value, s = V('rsS');
    if (!b || !s) { toast('Add the exam board and the subject.', true); return; }
    var o = load(); if (o.groups.some(function (g) { return g.id !== id && g.board.toLowerCase() === b.toLowerCase() && g.level === l && g.subject.toLowerCase() === s.toLowerCase(); })) { toast('That subject is already listed.', true); return; }
    mut(function (o) { var g = id ? gOf(o, id) : null; if (g) { g.board = b; g.level = l; g.subject = s; } else o.groups.push({ id: uid(), board: b, level: l, subject: s, syllabus: { name: '', url: '' }, items: [] }); });
    closeDrawer(); render();
  };
  R.delG = function (id) { confirmBox('Delete this subject?', '<div class="sub">Its syllabus and teaching-material links are removed.</div>', 'Delete').then(function (ok) { if (!ok) return; mut(function (o) { o.groups = o.groups.filter(function (g) { return g.id !== id; }); }); render(); }); };
  R.syl = function (id) {
    var g = gOf(load(), id), sy = g.syllabus || {};
    openDrawer('Syllabus', field('rsN', 'Name (optional)', sy.name, 'placeholder="e.g. IGCSE Physics 0625 syllabus 2026-2028"') + field('rsU', 'Link', sy.url, 'placeholder="https://"'),
      (sy.url ? '<button class="btn dng" onclick="rs.sylDel(\'' + id + '\')">Remove</button>' : '') + '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="rs.sylSave(\'' + id + '\')">Save</button>');
  };
  R.sylSave = function (id) { var u = V('rsU'); if (!okUrl(u)) { toast('The link must start with http:// or https://', true); return; } mut(function (o) { gOf(o, id).syllabus = { name: V('rsN'), url: u }; }); closeDrawer(); render(); };
  R.sylDel = function (id) { mut(function (o) { gOf(o, id).syllabus = { name: '', url: '' }; }); closeDrawer(); render(); };
  /* teaching materials: add at a position, edit, remove, drag to rearrange */
  R.add = function (gid, at) { itemForm(gid, at, {}); };
  R.edit = function (gid, i) { itemForm(gid, i, gOf(load(), gid).items[i], 1); };
  function itemForm(gid, at, it, editing) {
    openDrawer(editing ? 'Edit teaching material' : 'Add teaching material', field('rsIn', 'Name', it.name || '', 'placeholder="e.g. Forces worksheet pack"') + field('rsIu', 'Link', it.url || '', 'placeholder="https://"'),
      '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="rs.save(\'' + gid + '\',' + at + ',' + (editing ? 1 : 0) + ')">' + (editing ? 'Save' : 'Add') + '</button>');
    setTimeout(function () { var e = $('rsIn'); if (e) e.focus(); }, 80);
  }
  R.save = function (gid, at, editing) {
    var n = V('rsIn'), u = V('rsIu');
    if (!n) { toast('Add a name.', true); return; } if (!okUrl(u)) { toast('The link must start with http:// or https://', true); return; }
    mut(function (o) { var g = gOf(o, gid); g.items = g.items || []; if (editing) { g.items[at].name = n; g.items[at].url = u; } else g.items.splice(Math.min(at, g.items.length), 0, { id: uid(), name: n, url: u }); });
    closeDrawer(); render();
  };
  R.del = function (gid, i) { confirmBox('Remove this item?', '<div class="sub">Only the link is removed from this list.</div>', 'Remove').then(function (ok) { if (!ok) return; mut(function (o) { gOf(o, gid).items.splice(i, 1); }); render(); }); };
  R.drag = function (ev, gid, i) {
    ev.preventDefault(); var h = ev.currentTarget, row = h.closest('.rsrow'), list = row.parentNode, rows = Array.prototype.slice.call(list.querySelectorAll('.rsrow')), rects = rows.map(function (r) { return r.getBoundingClientRect(); }), y0 = ev.clientY, hh = rects[i].height, to = i;
    try { h.setPointerCapture(ev.pointerId); } catch (e) { }
    row.classList.add('rsdrag');
    function mv(e) {
      var dy = e.clientY - y0, c = rects[i].top + hh / 2 + dy; row.style.transform = 'translateY(' + dy + 'px)';
      to = rows.filter(function (r, k) { return k !== i && rects[k].top + rects[k].height / 2 < c; }).length;
      rows.forEach(function (r, k) { if (k === i) return; r.style.transform = i < k && k <= to ? 'translateY(' + (-hh) + 'px)' : i > k && k >= to ? 'translateY(' + hh + 'px)' : ''; });
    }
    function up() {
      h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up);
      if (to !== i) mut(function (o) { var a = gOf(o, gid).items, x = a.splice(i, 1)[0]; a.splice(to, 0, x); });
      render();
    }
    h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
  };

  (function addNav() {
    var ex = document.querySelector('.nav[data-p="exams"]') || document.querySelector('.nav[data-p="planner"]'); if (!ex || document.querySelector('.nav[data-p="resources"]')) return;
    var b = document.createElement('button'); b.className = 'nav'; b.dataset.p = 'resources';
    b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M9 7h6M9 11h6"/></svg><span>Resources</span>';
    b.onclick = function () { go('resources'); };
    ex.parentNode.insertBefore(b, ex.nextSibling);
  })();
})();
