/* Resources tab: syllabus file and teaching-material files (uploaded to the Drive evidence folder) for each exam board, level and subject.
   Saved in the Portfolio sheet under the id '_res' (one JSON row). */
(function () {
  'use strict';
  CRUMB.resources = 'Resources';
  var BOARDS = ['AQA', 'CIE', 'Edexcel', 'IB', 'OCR', 'Oxford AQA', 'School'], LEVELS = ['A Level', 'IGCSE', 'School'];
  function resLevel(l) { return /^(AS|A2|A Level|A-Level|A levels?)$/i.test(String(l || '').trim()) ? 'A Level' : l; }   // AS and A2 both belong to A Level
  window.resLevel = resLevel;
  ui.rs = ui.rs || { board: '', level: '', st: null };   // st: the student the page is limited to (opened from a portfolio), else null
  function eh(s) { return esc(s == null ? '' : s); }
  function row() { return (S.portfolio || []).filter(function (r) { return r.studentId === '_res'; })[0]; }
  function load() {
    var o = {}; try { o = JSON.parse(row() && row().data || '{}') || {}; } catch (e) { } o.groups = o.groups || [];
    var out = [], changed = false;   // old AS / A2 subjects become A Level; duplicates are merged and nothing is lost
    o.groups.forEach(function (g) {
      var nl = resLevel(g.level), moved = nl !== g.level; if (moved) { g.level = nl; changed = true; }
      var m = moved ? out.filter(function (x) { return x.board === g.board && x.level === g.level && x.subject === g.subject; })[0] : null;   // only the old AS / A2 entries are merged; two syllabuses for different years stay separate
      if (!m) { out.push(g); return; }
      changed = true; m.items = (m.items || []).concat(g.items || []);
      if (g.syllabus && g.syllabus.file) { if (m.syllabus && m.syllabus.file) m.items.push({ id: uid(), name: (g.syllabus.name || 'Syllabus') + ' (syllabus)', file: g.syllabus.file }); else m.syllabus = g.syllabus; }
    });
    o.groups = out; o._changed = changed; return o;
  }
  function store(o) {
    delete o._changed; var js = JSON.stringify(o); S.portfolio = S.portfolio || []; var r = row();
    if (r) { r.data = js; r.updated = new Date().toISOString(); } else S.portfolio.push({ studentId: '_res', data: js, updated: new Date().toISOString() });
    try { window.pending = window.pending.filter(function (q) { return !(q.action === 'savePortfolio' && q.p && q.p.studentId === '_res'); }); } catch (e) { }
    op('savePortfolio', { studentId: '_res', data: js }); stash();
  }
  function mut(fn) { var o = load(); fn(o); store(o); }
  function gOf(o, id) { return o.groups.filter(function (g) { return g.id === id; })[0]; }
  function cmp(a, b) { return (a.board || '').localeCompare(b.board || '') || (a.level || '').localeCompare(b.level || '') || (a.subject || '').localeCompare(b.subject || ''); }
  function kb(n) { n = +n || 0; return n >= 1048576 ? (Math.round(n / 104857.6) / 10) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  var MIME = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', txt: 'text/plain' };
  var cache = {}, MAXB = 12 * 1024 * 1024;
  /* upload one picked file to Drive; returns {id,name,mime,size} */
  async function upload(file, tag) {
    if (file.size > MAXB) throw new Error('That file is over 12 MB. Please use a smaller one.');
    var ext = (/\.([A-Za-z0-9]{1,8})$/.exec(file.name) || [, ''])[1].toLowerCase(), mime = file.type || MIME[ext] || 'application/octet-stream';
    var bytes = new Uint8Array(await file.arrayBuffer());
    var j = await post('uploadFile', { name: SDLib.safeName(tag + ' ' + file.name.replace(/\.[^.]+$/, '')) + (ext ? '.' + ext : ''), mime: mime, kind: 'resource', path: tag === 'syllabus' ? ['Resources', 'Syllabus'] : /^grade threshold/.test(tag) ? ['Resources', 'Grade Thresholds'] : ['Resources'], b64: SDLib.bytesToB64(bytes) }, 180000);
    var r = j.result; cache[r.id] = { bytes: bytes, mime: mime, name: file.name };
    return { id: r.id, name: file.name, mime: mime, size: r.size || bytes.length };
  }
  function discard(f) { if (f && f.id) { delete cache[f.id]; post('discardFile', { id: f.id }).catch(function () { }); } }
  function fileOf(f) { return f && f.id ? f : null; }
  function btn(t, js, cls) { return '<button class="btn' + (cls ? ' ' + cls : '') + '" style="padding:4px 10px;font-size:13px" onclick="' + js + '">' + t + '</button>'; }

  var st = document.createElement('style');
  st.textContent = '.rsbox{margin:0 40px;position:relative}'
    + '.rsrow{position:relative;display:flex;align-items:center;gap:10px;padding:5px 12px;min-height:36px;border-top:1px solid var(--bd);background:var(--panel)}'
    + '.rsrow.rsdrag{z-index:5;box-shadow:0 6px 18px rgba(0,0,0,.18);border-radius:8px;transition:none}.rsrow{transition:transform .12s}'
    + '.rsname{flex:1;min-width:0;word-break:break-word}.rslink{color:inherit;text-decoration:none;cursor:pointer}.rslink:hover{text-decoration:none;color:inherit}'
    + '.rsact{display:flex;gap:4px;opacity:0}.rsrow:hover .rsact{opacity:1}'
    + '.rszl,.rszr{position:absolute;top:0;bottom:0;width:38px}.rszl{left:-40px}.rszr{right:-40px;display:flex;align-items:center;justify-content:center}'
    + '.rsplus,.rsmove{width:28px;height:28px;border-radius:50%;border:1px solid var(--bd);background:transparent;color:var(--mut);display:flex;align-items:center;justify-content:center;font-size:16px;line-height:1;padding:0;cursor:pointer;opacity:0;transition:opacity .12s}'
    + '.rsplus{position:absolute;left:5px;bottom:-14px;z-index:3}.rsmove{touch-action:none;cursor:grab;font-size:16px}'
    + '.rszl:hover .rsplus,.rszr:hover .rsmove,.rsplus:focus,.rsmove:focus{opacity:1;background:var(--panel)}'
    + '.rsadd{display:flex;width:100%;height:28px;align-items:center;justify-content:center;border:0;border-top:1px solid var(--bd);background:transparent;color:var(--mut);font-size:20px;cursor:pointer;opacity:0;transition:opacity .12s}'
    + '.rsadd:hover,.rsadd:focus{opacity:1;background:var(--panel2)}'
    + '@media (hover:none){.rsplus,.rsmove{opacity:.55}.rsadd{opacity:.6}.rsact{opacity:1}}'
    + '.rsg{margin-bottom:16px}.rsg h3{margin:0;font-size:16px;flex:1}';
  document.head.appendChild(st);

  function listHtml(g) {
    var its = g.items || [], n = its.length;
    var h = '<div class="rsbox" data-g="' + g.id + '">' + its.map(function (it, i) {
      return '<div class="rsrow" data-i="' + i + '">'
        + '<div class="rszl">' + (i < n - 1 ? '<button class="rsplus" title="Add an item below" aria-label="Add an item below" onclick="rs.add(\'' + g.id + '\',' + (i + 1) + ')">+</button>' : '') + '</div>'
        + '<div class="rsname"><a class="rslink" href="#" onclick="rs.open(\'' + g.id + '\',' + i + ');return false">' + eh(it.name) + '</a></div>'
        + '<div class="rsact"><button class="btn" style="padding:2px 8px" onclick="rs.edit(\'' + g.id + '\',' + i + ')" aria-label="Edit">' + SDI.edit + '</button><button class="btn" style="padding:2px 8px" onclick="rs.del(\'' + g.id + '\',' + i + ')" aria-label="Remove">' + SDI.close + '</button></div>'
        + '<div class="rszr"><button class="rsmove" title="Move" aria-label="Move" onpointerdown="rs.drag(event,\'' + g.id + '\',' + i + ')">' + SDI.move + '</button></div></div>';
    }).join('') + '<button class="rsadd" title="Add an item" aria-label="Add an item" onclick="rs.add(\'' + g.id + '\',' + n + ')">+</button></div>';
    return h;
  }
  function groupHtml(g) {
    var sf = fileOf(g.syllabus && g.syllabus.file), sy = sf ? '<a class="rslink" href="#" onclick="rs.open(\'' + g.id + '\',-1);return false">' + eh(g.syllabus.name || 'Syllabus') + '</a> ' + btn('Edit', "rs.syl('" + g.id + "')") : btn('+ Upload syllabus', "rs.syl('" + g.id + "')");
    return '<div class="card rsg"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px"><h3>' + eh([g.board, g.level, g.subject].filter(Boolean).join(' · ')) + '</h3>' + btn('Edit', "rs.editG('" + g.id + "')") + btn('Delete', "rs.delG('" + g.id + "')", 'dng') + '</div>'
      + '<div style="margin-bottom:12px"><div class="sub" style="margin-bottom:4px">Syllabus</div>' + sy + '</div>'
      + '<div class="sub" style="margin-bottom:2px">Teaching materials</div>' + listHtml(g) + '</div>';
  }
  /* ---- one student's resources: only the subjects that student takes, each with its own exam board and the student's level ----
     scope = {sid, name, pairs: [{board, level, subject}]}. A pair with no board or level matches any board or level; the subject must match. */
  function low(x) { return String(x || '').trim().toLowerCase(); }
  function inScope(g, scope) {
    return (scope.pairs || []).some(function (p) {
      return low(p.subject) && low(g.subject) === low(p.subject) && (!low(p.board) || low(g.board) === low(p.board)) && (!low(p.level) || low(resLevel(g.level)) === low(resLevel(p.level)));
    });
  }
  function scopedPage(o, gs, sc) {
    var vis = gs.filter(function (g) { return inScope(g, sc); }), nm = eh(sc.name || 'this student');
    var miss = (sc.pairs || []).filter(function (p) { return !vis.some(function (g) { return inScope(g, { pairs: [p] }); }); });
    var pl = function (p) { return eh([p.board, p.level, p.subject].filter(Boolean).join(' · ')); };
    var back = window.SP && SP.isAway && SP.isAway() ? '' : '<div class="sp-retbar" id="spReturn"><button type="button" class="sp-ret" onclick="rs.back()" aria-label="Back to ' + nm + '"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Back to ' + nm + '</span></button></div>';
    return back + '<div class="head"><h1>Resources · ' + nm + '</h1><span class="rsh">' + btn('+ Add subject', 'rs.addFor(0)', 'pri') + '</span></div>'
      + '<div class="sub rsscope" style="margin:-4px 0 12px">Only the subjects ' + nm + ' takes: ' + ((sc.pairs || []).map(pl).join(', ') || 'none set') + '. All resources are under Resources in the menu.</div>'
      + vis.map(groupHtml).join('')
      + (miss.length ? '<div class="card empty">' + (vis.length ? 'Nothing yet for ' : 'No resources yet for ') + miss.map(function (p, i) { return pl(p) + ' ' + btn('+ Add', 'rs.addFor(' + sc.pairs.indexOf(p) + ')'); }).join(', ') + '</div>' : '');
  }
  PAGES.resources = function () {
    var o = load(), gs = o.groups.slice().sort(cmp), f = ui.rs; if (o._changed) store(o);
    if (f.st) return scopedPage(o, gs, f.st);
    var boards = Array.from(new Set(o.groups.map(function (g) { return g.board; }).filter(Boolean))).sort(function (a, b) { return a.localeCompare(b); }), levels = Array.from(new Set(o.groups.map(function (g) { return g.level; }).filter(Boolean))).sort(function (a, b) { return a.localeCompare(b); });
    var vis = gs.filter(function (g) { return (!f.board || g.board === f.board) && (!f.level || g.level === f.level); });
    function sel(id, arr, val, label) { return '<select onchange="ui.rs.' + id + '=this.value;render()" aria-label="' + label + '"><option value="">All ' + label.toLowerCase() + 's</option>' + arr.map(function (x) { return '<option' + (x === val ? ' selected' : '') + '>' + eh(x) + '</option>'; }).join('') + '</select>'; }
    return '<div class="head"><h1>Resources</h1><span class="rsh">' + (boards.length ? sel('board', boards, f.board, 'Exam board') + ' ' + sel('level', levels, f.level, 'Level') + ' ' : '') + btn('+ Add subject', 'rs.addG()', 'pri') + '</span></div>'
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
      + '<div><label>Level</label><select id="rsL">' + LEVELS.map(function (l) { return '<option' + (resLevel(g.level) === l ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select></div>'
      + '<div><label>Subject</label><input id="rsS" list="rsSl" value="' + eh(g.subject || '') + '" placeholder="e.g. Physics"><datalist id="rsSl">' + subjectsList().map(function (b) { return '<option value="' + eh(b) + '">'; }).join('') + '</datalist></div>',
      '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="rs.saveG(\'' + (g.id || '') + '\')">Save</button>');
  }
  R.forScope = function (scope) { return load().groups.filter(function (g) { return inScope(g, scope || {}); }).sort(cmp); };
  R.inScope = inScope;
  R.openStudent = function (scope) {   // from a portfolio: the student page stays open behind it, Back returns there
    ui.rs.st = scope; ui.rs.board = ''; ui.rs.level = '';
    if (window.sdGo) sdGo('resources'); else go('resources');
  };
  R.back = function () {   // only when no student page is waiting behind: go to that student's portfolio
    var sid = ui.rs.st && ui.rs.st.sid; ui.rs.st = null;
    var base = String(sid || '').split('::')[0], ok = (S.students || []).some(function (s) { return s.id === base; });
    if (ok && window.openPortfolio) openPortfolio(base); else go('students');
  };
  R.addFor = function (i) { var p = (ui.rs.st && ui.rs.st.pairs || [])[i] || {}; gForm({ board: p.board || '', level: p.level || '', subject: p.subject || '' }); };
  R.openFor = function (board, level) {
    var o = load(), b = o.groups.some(function (g) { return g.board === board; }) ? board : '', l = resLevel(level), has = o.groups.some(function (g) { return g.level === l; });
    ui.rs.board = b; ui.rs.level = has ? l : ''; go('resources');
  };
  R.addG = function () { gForm(); };
  R.editG = function (id) { gForm(gOf(load(), id)); };
  R.saveG = function (id) {
    var b = V('rsB'), l = $('rsL').value, s = V('rsS');
    if (!b || !s) { toast('Add the exam board and the subject.', true); return; }
    var o = load(); 
    mut(function (o) { var g = id ? gOf(o, id) : null; if (g) { g.board = b; g.level = l; g.subject = s; } else o.groups.push({ id: uid(), board: b, level: l, subject: s, syllabus: { name: '', url: '' }, items: [] }); });
    closeDrawer(); render();
  };
  R.delG = function (id) { confirmBox('Delete this subject?', '<div class="sub">Its syllabus and teaching-material links are removed.</div>', 'Delete').then(function (ok) { if (!ok) return; var g = gOf(load(), id); if (g) { discard(g.syllabus && g.syllabus.file); (g.items || []).forEach(function (it) { discard(it.file); }); } mut(function (o) { o.groups = o.groups.filter(function (g) { return g.id !== id; }); }); render(); }); };
  /* picking a file: it is only uploaded when you press Save, so cancelling leaves nothing behind */
  var picked = null, curBase = '';
  function fileField(cur) {
    picked = null; curBase = cur ? cur.name.replace(/\.[^.]+$/, '') : '';
    return '<div><label>File</label><input type="file" id="rsF" onchange="rs.pick(this)">' + (cur ? '<div class="sub" id="rsFc" style="margin-top:4px">Current file: ' + eh(cur.name) + ' (' + kb(cur.size) + '). Choose a new file to replace it.</div>' : '<div class="sub" id="rsFc" style="margin-top:4px">PDF, Word, PowerPoint, images and other files up to 12 MB.</div>') + '</div>';
  }
  R.pick = function (inp) {
    var f = inp.files && inp.files[0]; if (!f) { picked = null; return; }
    if (f.size > MAXB) { toast('That file is over 12 MB.', true); inp.value = ''; picked = null; return; }
    picked = f; var n = $('rsN') || $('rsIn'); if (n && (!n.value.trim() || n.value.trim() === curBase)) n.value = f.name.replace(/\.[^.]+$/, '');
    var c = $('rsFc'); if (c) c.textContent = 'Selected: ' + f.name + ' (' + kb(f.size) + ')';
  };
  function busy(on) { var b = document.querySelector('#dfoot .pri'); if (b) { b.disabled = on; b.textContent = on ? 'Uploading…' : b.dataset.t || b.textContent; } }
  R.syl = function (id) {
    var g = gOf(load(), id), sy = g.syllabus || {}, cur = fileOf(sy.file);
    openDrawer('Syllabus', field('rsN', 'Name (shown as the link)', sy.name || '', 'placeholder="e.g. IGCSE Physics syllabus 2026-2028"') + fileField(cur),
      (cur ? '<button class="btn dng" onclick="rs.sylDel(\'' + id + '\')">Remove</button>' : '') + '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="rs.sylSave(\'' + id + '\')">Save</button>');
  };
  R.sylSave = async function (id) {
    var g0 = gOf(load(), id), old = fileOf(g0.syllabus && g0.syllabus.file), n = V('rsN');
    if (!picked && !old) { toast('Choose the syllabus file.', true); return; }
    try {
      var nf = old; if (picked) { toast('Uploading…'); nf = await upload(picked, 'syllabus'); }
      if (!n) n = (nf.name || 'Syllabus').replace(/\.[^.]+$/, '');
      mut(function (o) { gOf(o, id).syllabus = { name: n, file: nf }; });
      if (picked && old) discard(old);   // the replaced file is deleted from Drive
      closeDrawer(); render();
    } catch (x) { toast(x.message || String(x), true); }
  };
  R.sylDel = function (id) { var g = gOf(load(), id); discard(g.syllabus && g.syllabus.file); mut(function (o) { gOf(o, id).syllabus = { name: '', file: null }; }); closeDrawer(); render(); };
  /* teaching materials: add at a position, edit, remove, drag to rearrange */
  R.add = function (gid, at) { itemForm(gid, at, {}); };
  R.edit = function (gid, i) { itemForm(gid, i, gOf(load(), gid).items[i], 1); };
  function itemForm(gid, at, it, editing) {
    openDrawer(editing ? 'Edit teaching material' : 'Add teaching material', field('rsIn', 'Name (shown as the link)', it.name || '', 'placeholder="e.g. Forces worksheet pack"') + fileField(fileOf(it.file)),
      '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="rs.save(\'' + gid + '\',' + at + ',' + (editing ? 1 : 0) + ')">' + (editing ? 'Save' : '+ Material') + '</button>');
    setTimeout(function () { var e = $('rsIn'); if (e) e.focus(); }, 80);
  }
  R.save = async function (gid, at, editing) {
    var n = V('rsIn'), old = editing ? fileOf(gOf(load(), gid).items[at].file) : null;
    if (!n && picked) n = picked.name.replace(/\.[^.]+$/, '');
    if (!n) { toast('Add a name.', true); return; } if (!picked && !old) { toast('Choose the file.', true); return; }
    try {
      var nf = old; if (picked) { toast('Uploading…'); nf = await upload(picked, 'material'); }
      mut(function (o) { var g = gOf(o, gid); g.items = g.items || []; if (editing) { g.items[at].name = n; g.items[at].file = nf; } else g.items.splice(Math.min(at, g.items.length), 0, { id: uid(), name: n, file: nf }); });
      if (picked && old) discard(old);
      closeDrawer(); render();
    } catch (x) { toast(x.message || String(x), true); }
  };
  R.del = function (gid, i) { confirmBox('Remove this item?', '<div class="sub">The file is also deleted from Drive.</div>', 'Remove').then(function (ok) { if (!ok) return; var it = gOf(load(), gid).items[i]; discard(it && it.file); mut(function (o) { gOf(o, gid).items.splice(i, 1); }); render(); }); };
  /* clicking a name opens the file (a download for types the browser cannot show) */
  R.open = async function (gid, i) { var g = gOf(load(), gid); return R.openFile(fileOf(i < 0 ? g.syllabus && g.syllabus.file : g.items[i] && g.items[i].file)); };
  R.upload = upload; R.discard = discard;
  function sylSpan(g) {   // '2025-27' or '2024-2026' in the syllabus name or the file name
    var txt = [g.syllabus && g.syllabus.name, g.syllabus && g.syllabus.file && g.syllabus.file.name].join(' '), m = txt.match(/(20\d\d)\s*[-–—to]+\s*(20\d\d|\d\d)\b/);
    if (!m) { m = txt.match(/\b(20\d\d)\b/); return m ? [+m[1], +m[1]] : null; }
    var a = +m[1], b = m[2].length === 2 ? Math.floor(a / 100) * 100 + +m[2] : +m[2]; return [a, b];
  }
  R.find = function (board, level, subject, year) {   // the syllabus file for this board, level and subject; with several, the one whose years cover the exam year
    var l = resLevel(level), sj = String(subject || '').toLowerCase().trim(), gs = load().groups.filter(function (x) { return String(x.board || '').toLowerCase() === String(board || '').toLowerCase() && x.level === l && x.subject.toLowerCase() === sj && fileOf(x.syllabus && x.syllabus.file); });
    if (!gs.length) return null;
    var g = gs[0];
    if (gs.length > 1 && year) { var hit = gs.filter(function (x) { var r = sylSpan(x); return r && year >= r[0] && year <= r[1]; })[0]; if (!hit) { hit = gs.filter(function (x) { var r = sylSpan(x); return r && r[0] <= year; }).sort(function (p, q) { return sylSpan(q)[0] - sylSpan(p)[0]; })[0]; } if (hit) g = hit; }
    return g.syllabus.file;
  };
  R.openFile = async function (f) {
    if (!f) return;
    try {
      var c = cache[f.id];
      if (!c) { toast('Opening…'); var j = await post('getFile', { id: f.id }, 120000), r = j.result; c = cache[f.id] = { bytes: SDLib.b64ToBytes(r.b64), mime: r.mime || f.mime, name: r.name || f.name }; }
      var blob = new Blob([c.bytes], { type: c.mime || 'application/octet-stream' }), view = /^(application\/pdf|image\/|text\/plain)/.test(c.mime || '');
      if (view && !window.AndroidAlarm) { var u = URL.createObjectURL(blob); window.open(u, '_blank'); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); }
      else await SDLib.saveBlob(f.name || c.name || 'file', blob);
    } catch (x) { toast(x.message || String(x), true); }
  };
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
    b.onclick = function () { ui.rs.st = null; go('resources'); };
    ex.parentNode.insertBefore(b, ex.nextSibling);
  })();
})();
