/* Student Desk: move, resize and format dashboard blocks with the cursor (or a finger). Saved on this device. */
(function () {
  'use strict';
  var KEY = 'sd_layout2', FKEY = 'sd_fmt', editing = false, sel = '', pos = load(KEY), fmt = load(FKEY);
  var NAMES = { title: 'Title', alert: 'Reminder', legend: 'Legend', chart: 'Chart', out: 'Outstanding', det: 'Active students details', month: 'Month', btns: 'Buttons', k0: 'Fees card', k1: 'Hours card', k2: 'Cancelled card', k3: 'Extra classes card', k4: 'Active students card' };
  function load(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(pos)); localStorage.setItem(FKEY, JSON.stringify(fmt)); } catch (e) {} }
  function all(s) { return [].slice.call(document.querySelectorAll(s)); }
  // one-time: put the five cards back in an even row
  if (!pos._t6) { ['title', 'month', 'btns', 'dline', 'alert', 'chart', 'out', 'note', 'det', 'legend', 'k0', 'k1', 'k2', 'k3', 'k4'].forEach(function (k) { delete pos[k]; }); pos._t5 = 1; pos._t6 = 1; save(); }

  function tag() {
    var d = document.querySelector('.dash'); if (!d) return [];
    var list = [], row = function (n) { return d.querySelector('[data-row="' + n + '"]'); }, add = function (el, id) { if (el) { el.dataset.d = id; list.push(el); } };
    add(d.querySelector('.head h1'), 'title'); add(d.querySelector('.head .mp'), 'month'); add(d.querySelector('.head .hbtn'), 'btns'); add(row('alert'), 'alert'); add(row('legend'), 'legend');
    var kg = row('kpi'); if (kg) [].slice.call(kg.children).forEach(function (c, i) { if (c.classList.contains('kpi')) add(c, 'k' + i); });
    var tw = row('two'); if (tw) [].slice.call(tw.children).forEach(function (c, i) { if (c.classList.contains('card')) add(c, ['chart', 'out', 'det'][i]); });
    return list;
  }
  function put(el) {
    var p = pos[el.dataset.d]; el.style.transform = p && (p.x || p.y) ? 'translate(' + p.x + 'px,' + p.y + 'px)' : '';
    el.style.width = p && p.w ? p.w + 'px' : ''; el.style.height = p && p.h ? p.h + 'px' : '';
    el.style.zIndex = p && (p.x || p.y || p.w || p.h) ? '3' : '';
  }
  function textNodes(el) { return [el].concat([].slice.call(el.querySelectorAll('*'))).filter(function (n) { return !(n instanceof SVGElement) && !n.classList.contains('rz'); }); }
  function applyFmt(el) {
    var f = fmt[el.dataset.d]; var nodes = textNodes(el);
    nodes.forEach(function (n) { if (!n.dataset.f0) n.dataset.f0 = parseFloat(getComputedStyle(n).fontSize) || 14; });
    if (!f) return;
    nodes.forEach(function (n) {
      if (f.sc && f.sc !== 1) n.style.fontSize = (n.dataset.f0 * f.sc).toFixed(1) + 'px'; else n.style.fontSize = '';
      n.style.fontFamily = f.ff || ''; n.style.fontWeight = f.b ? '700' : ''; n.style.fontStyle = f.i ? 'italic' : ''; n.style.color = f.c || '';
    });
  }
  function fitLegend() {
    var card = document.querySelector('.dash [data-d="legend"]'); if (!card) return;
    var gs = all('.legend2 .grp'), fs = 13, sc = 1;
    function set(s, p) { gs.forEach(function (g) { g.querySelectorAll('.it,.lt').forEach(function (n) { n.style.fontSize = s + 'px'; }); g.querySelectorAll('.pill').forEach(function (n) { n.style.fontSize = (s * p).toFixed(1) + 'px'; n.style.padding = (2 * p).toFixed(1) + 'px ' + (12 * p).toFixed(1) + 'px'; }); }); }
    gs.forEach(function (g) { g.querySelectorAll('.it,.lt,.pill').forEach(function (n) { n.style.fontSize = ''; n.style.padding = ''; }); });
    var over = function () { return card.scrollHeight > card.clientHeight + 1 || gs.some(function (g) { return g.scrollWidth > g.clientWidth + 1; }); };
    while (over() && fs > 7) { fs -= 0.5; sc = fs / 13; set(fs, sc); }
  }
  // header height + reminder pill height follow the sidebar "Dashboard" pill so the two sit on the same row
  function alignRows() {
    var d = document.querySelector('.dash'), n = document.querySelector('.side .nav.on'), h = d && d.querySelector('.head'); if (!d || !n || !h) return;
    var z = parseFloat(getComputedStyle(d).getPropertyValue('--zoom')) || 1;
    h.style.height = ''; var nr = n.getBoundingClientRect(), hr = h.getBoundingClientRect();
    d.style.setProperty('--pillh', (nr.height / z).toFixed(1) + 'px');
    h.style.height = Math.max(48, (nr.top - hr.top) / z).toFixed(1) + 'px';
  }
  window.addEventListener('resize', function () { alignRows(); });
  window.applyLayout = function () {
    var d = document.querySelector('.dash'); if (!d) return;
    if (window.matchMedia('(max-width:720px)').matches) {   // phone: plain stacked layout, no dragging
      editing = false; d.classList.remove('editing');
      tag().forEach(function (el) { el.style.transform = ''; el.style.width = ''; el.style.height = ''; el.style.fontSize = ''; var o = el.querySelector(':scope > .rz'); if (o) o.remove(); });
      var hd = d.querySelector('.head'); if (hd) hd.style.height = '';
      return;
    }
    alignRows();
    d.classList.toggle('editing', editing);
    tag().forEach(function (el) {
      put(el); applyFmt(el);
      var old = el.querySelector(':scope > .rz'); if (old) old.remove();
      el.classList.toggle('sel', editing && el.dataset.d === sel);
      if (editing) { var h = document.createElement('i'); h.className = 'rz'; h.title = 'Drag to resize'; el.appendChild(h); }
    });
    fitLegend();
  };

  var drag = null;
  document.addEventListener('pointerdown', function (e) {
    if (!editing) return;
    var el = e.target.closest && e.target.closest('.dash [data-d]'); if (!el) return;
    var id = el.dataset.d, p = pos[id] = pos[id] || { x: 0, y: 0, w: 0, h: 0 }, r = el.getBoundingClientRect();
    drag = { el: el, id: id, moved: false, mode: e.target.classList.contains('rz') ? 'size' : 'move', sx: e.clientX, sy: e.clientY, p0: { x: p.x, y: p.y, w: p.w || r.width, h: p.h || r.height } };
    el.style.zIndex = '9'; try { el.setPointerCapture(e.pointerId); } catch (x) {}
    e.preventDefault();
  });
  document.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy, p = pos[drag.id];
    if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
    if (!drag.moved) return;
    if (drag.mode === 'move') { p.x = Math.round(drag.p0.x + dx); p.y = Math.round(drag.p0.y + dy); }
    else { p.w = Math.max(100, Math.round(drag.p0.w + dx)); p.h = Math.max(30, Math.round(drag.p0.h + dy)); }
    put(drag.el);
    if (drag.mode === 'move') {   // keep the block inside the page area so it can't be lost under the top bar or sidebar
      var c = document.getElementById('view').getBoundingClientRect(), r = drag.el.getBoundingClientRect();
      if (r.top < c.top) p.y += Math.ceil(c.top - r.top); if (r.left < c.left) p.x += Math.ceil(c.left - r.left);
      put(drag.el);
    }
    drag.el.style.zIndex = '9';
  });
  function end() {
    if (!drag) return; var d = drag; drag = null;
    if (!d.moved) { sel = d.id; bar(); } else { save(); }
    put(d.el); applyLayout(); fitLegend();
  }
  document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);

  /* ---------- toolbar ---------- */
  var FONTS = [['', 'Default'], ['Georgia, serif', 'Serif'], ['Arial, Helvetica, sans-serif', 'Arial'], ['"Trebuchet MS", sans-serif', 'Trebuchet'], ['ui-monospace, Menlo, Consolas, monospace', 'Monospace'], ['"Brush Script MT", cursive', 'Script']];
  function bar() {
    var b = document.getElementById('lbar');
    if (!b) { b = document.createElement('div'); b.id = 'lbar'; b.className = 'lbar'; document.body.appendChild(b); }
    var f = fmt[sel] || {}, row2 = '';
    if (sel) row2 = '<div class="fr"><b>' + NAMES[sel] + '</b>'
      + '<select onchange="lyFmt(\'ff\',this.value)" aria-label="Font">' + FONTS.map(function (x) { return '<option value="' + x[0].replace(/"/g, '&quot;') + '"' + ((f.ff || '') === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>'
      + '<button class="btn sm" onclick="lyFmt(\'sc\',-0.1)" aria-label="Smaller text">A&minus;</button><button class="btn sm" onclick="lyFmt(\'sc\',0.1)" aria-label="Bigger text">A+</button>'
      + '<button class="btn sm' + (f.b ? ' on' : '') + '" style="font-weight:600" onclick="lyFmt(\'b\')" aria-label="Bold">B</button><button class="btn sm' + (f.i ? ' on' : '') + '" style="font-style:italic" onclick="lyFmt(\'i\')" aria-label="Italic">I</button>'
      + '<input type="color" value="' + (f.c || '#12343b') + '" oninput="lyFmt(\'c\',this.value)" aria-label="Text colour" style="width:34px;height:28px;padding:0;min-height:0">'
      + '<button class="btn sm" onclick="lyFmt(\'clear\')">Clear</button></div>';
    else row2 = '<div class="fr sub">Click a block to format its text.</div>';
    b.innerHTML = '<div class="fr"><span>Drag a block to move it. Drag its corner to resize.</span><button class="btn sm" onclick="layoutTidy()">Tidy cards</button><button class="btn sm" onclick="layoutReset()">Reset</button><button class="btn sm dark" onclick="layoutPanel()">Done</button></div>' + row2;
    return b;
  }
  window.lyFmt = function (k, v) {
    if (!sel) return; var f = fmt[sel] = fmt[sel] || {};
    if (k === 'sc') f.sc = Math.min(3, Math.max(0.5, Math.round(((f.sc || 1) + v) * 10) / 10));
    else if (k === 'b' || k === 'i') f[k] = f[k] ? 0 : 1;
    else if (k === 'clear') { delete fmt[sel]; all('.dash [data-d="' + sel + '"], .dash [data-d="' + sel + '"] *').forEach(function (n) { n.style.fontSize = n.style.fontFamily = n.style.fontWeight = n.style.fontStyle = n.style.color = ''; }); }
    else f[k] = v;
    save(); applyLayout(); bar();
  };
  window.layoutTidy = function () { ['k0', 'k1', 'k2', 'k3', 'k4'].forEach(function (k) { delete pos[k]; }); save(); applyLayout(); };
  window.layoutPanel = function () { editing = !editing; sel = ''; var b = bar(); b.style.display = editing ? 'block' : 'none'; applyLayout(); };
  window.layoutReset = function () { pos = { _t5: 1, _t6: 1 }; fmt = {}; save(); all('.dash [data-d], .dash [data-d] *').forEach(function (n) { n.style.fontSize = n.style.fontFamily = n.style.fontWeight = n.style.fontStyle = n.style.color = ''; }); applyLayout(); };
  // no button: double-click the "Welcome to" heading, or press Alt+L, to start/stop moving blocks
  document.addEventListener('dblclick', function (e) { if (!editing && e.target.closest && e.target.closest('.dash .head h1')) window.layoutPanel(); });
  document.addEventListener('keydown', function (e) { if (e.altKey && (e.key === 'l' || e.key === 'L') && document.querySelector('.dash')) { e.preventDefault(); window.layoutPanel(); } else if (e.key === 'Escape' && editing) window.layoutPanel(); });
})();
