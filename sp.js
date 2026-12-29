/* sp.js (Version 183): the student page. One page per student with three tabs: Details, Classes & Billing, Portfolio.
   stform.js builds the fields (same ids as before, so the existing saveStudent still checks and saves); this file is the shell:
   the layer over the main area (the phone icon rail stays visible), tabs, status, Back and unsaved-edit checks (SDNav, sdnav.js),
   the Portfolio tab (portfolio.js pf.scopes / pf.pane), the ⋮ menu, and the desktop side panel. Load after stform.js, before sdnav.js. */
(function () {
  'use strict';
  function $(i) { return document.getElementById(i); }
  function q(s) { return esc(s).replace(/'/g, '&#39;'); }
  var TABS = [['details', 'Details'], ['billing', 'Classes & Billing'], ['pf', 'Portfolio']];
  var STAT = [['active', 'Active'], ['paused', 'Paused'], ['archived', 'Archived']];
  var wide = window.matchMedia('(min-width:1280px)');

  var SP = window.SP = { cur: null };
  var layer = null, snap = '', cfg = null, scroll = {}, focus0 = null, scope = '', awayL = null, awayFrom = '';

  function statSel(id, cur) {
    return '<select id="' + id + '" class="sp-pill sp-st" aria-label="Status" onchange="sf.status(this.value)">' + STAT.map(function (s) { return '<option value="' + s[0] + '"' + (s[0] === cur ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select>';
  }
  var BACK = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var MORE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="5" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="19" r="1.8" fill="currentColor"/></svg>';

  SP.open = function (c) {
    cfg = c; scroll = {}; scope = ''; focus0 = document.activeElement;
    var isNew = !c.id, main = document.querySelector('main.main') || document.body, old = $('sp'); if (old) old.remove();
    var tab = c.tab === 'portfolio' || c.tab === 'pf' ? (isNew ? 'details' : 'pf') : (c.tab === 'billing' ? 'billing' : 'details');
    var nm = esc(c.name || 'New student');
    var pills = (isNew ? '<span class="sp-pill">New</span>' : statSel('spStatus', c.status)) + '<span class="sp-pill sp-badge" id="spBadge"></span>';
    var h = '<div id="sp" class="sp" data-tab="' + tab + '" data-st="' + c.status + '" role="region" aria-label="Student">'
      + '<aside class="sp-side"><button type="button" class="sp-back" onclick="SDNav.back()">' + BACK + '<span>Students</span></button>'
      + '<h2 class="sp-nm" id="spName2" tabindex="-1">' + nm + '</h2><div class="sp-pills">' + (isNew ? '<span class="sp-pill">New</span>' : statSel('spStatus2', c.status)) + '<span class="sp-pill sp-badge" id="spBadge2"></span></div>'
      + '<dl class="sp-sum" id="spSum"></dl>'
      + '<nav class="sp-links" aria-label="Sections"><button type="button" data-go="details" onclick="SP.tab(\'details\',1)">Details</button><button type="button" data-go="billing" onclick="SP.tab(\'billing\',1)">Classes &amp; Billing</button><button type="button" data-go="pf" onclick="SP.tab(\'pf\')"' + (isNew ? ' disabled' : '') + '>Portfolio</button></nav>'
      + '<span style="flex:1"></span>' + (isNew ? '' : '<button type="button" class="sp-mlink" onclick="SP.menu(this)" aria-haspopup="true">More actions</button>')
      + '<div class="sp-acts"><button type="button" class="btn" onclick="SDNav.back()">Cancel</button><button type="button" class="btn pri" onclick="SP.save()">Save</button></div></aside>'
      + '<div class="sp-main"><header class="sp-top"><button type="button" class="sp-ib" onclick="SDNav.back()" aria-label="Back to students">' + BACK + '</button>'
      + '<div class="sp-ttl"><h2 id="spName" tabindex="-1">' + nm + '</h2><div class="sp-pills">' + pills + '</div></div>'
      + (isNew ? '' : '<button type="button" class="sp-ib" onclick="SP.menu(this)" aria-label="More actions" aria-haspopup="true">' + MORE + '</button>') + '</header>'
      + '<div class="sp-tabs" role="tablist" aria-label="Student sections">' + TABS.map(function (t) { return '<button type="button" role="tab" class="sp-tab" id="spT-' + t[0] + '" aria-controls="spP-' + t[0] + '" aria-selected="' + (t[0] === tab) + '" tabindex="' + (t[0] === tab ? 0 : -1) + '" onclick="SP.tab(\'' + t[0] + '\')"' + (isNew && t[0] === 'pf' ? ' disabled title="Save the student first"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div>'
      + '<div class="sp-scroll" id="spScroll">'
      + '<section class="sp-pane" id="spP-details" role="tabpanel" aria-labelledby="spT-details">' + c.details + '</section>'
      + '<section class="sp-pane" id="spP-billing" role="tabpanel" aria-labelledby="spT-billing">' + c.billing + '</section>'
      + '<section class="sp-pane" id="spP-pf" role="tabpanel" aria-labelledby="spT-pf"><div class="sp-show" id="spShowBox"><label for="spShow">Showing</label><select id="spShow" onchange="SP.scope(this.value)"></select></div><div id="spPf"></div></section>'
      + '</div>'
      + '<footer class="sp-bar"><button type="button" class="btn" onclick="SDNav.back()">Cancel</button><button type="button" class="btn pri" onclick="SP.save()">Save' + (isNew ? ' student' : '') + '</button></footer></div>'
      + '<div id="spShadow" hidden>' + c.shadow + '</div></div>';
    main.insertAdjacentHTML('beforeend', h);
    SP.cur = { id: c.id || '', tab: tab };
    layer = SDNav.open({ close: shut, guard: dirty, ask: askDiscard });
    $('sp').addEventListener('keydown', keys);
  };
  /* after stform.js has filled the fields: remember them, so Back can tell whether anything changed */
  SP.ready = function () {
    SP.tab(SP.cur.tab, 0, 1);
    setTimeout(function () { if (SP.cur) snap = state(); }, 60);   // after the 24-hour time boxes and alarm fields have settled
    snap = state();
    var h = $(wide.matches ? 'spName2' : 'spName'); if (h) try { h.focus({ preventScroll: true }); } catch (e) { }
  };
  function state() {
    var sp = $('sp'); if (!sp) return '';
    var v = [].map.call(sp.querySelectorAll('input,select,textarea,[role=switch],[aria-pressed]'), function (e) {
      if (e.closest('#spP-pf,#spShadow,.sp-pills,#spShowBox')) return '';
      if (e.getAttribute('role') === 'switch' || e.hasAttribute('aria-pressed')) return e.id + ':' + (e.getAttribute('aria-checked') || e.getAttribute('aria-pressed'));
      return (e.id || e.className) + '=' + (e.type === 'checkbox' || e.type === 'radio' ? e.checked : e.value);
    }).filter(Boolean).join('\u0001');
    return v + '\u0002' + (cfg && cfg.state ? cfg.state() : '');
  }
  function dirty() { return !!SP.cur && !!snap && state() !== snap; }
  SP.isDirty = dirty;
  function askDiscard(discard) {
    confirmBox('Discard changes?', '<div>Your changes to <b>' + esc(($('sName') && $('sName').value.trim()) || 'this student') + '</b> are not saved.</div>', 'Discard changes').then(function (ok) { if (ok) discard(); });
  }
  function shut() {   // the layer is closed (Back, Cancel, after Save or Delete): remove the page
    var sp = $('sp'); if (sp) sp.remove();
    if (awayL) { awayL = null; }
    SP.cur = null; layer = null; snap = ''; cfg = null;
    var r = $('spReturn'); if (r) r.remove();
    if (window.sfReset) sfReset();
    if (focus0 && document.body.contains(focus0)) try { focus0.focus({ preventScroll: true }); } catch (e) { }
  }
  SP.done = function () { if (layer) SDNav.close(layer); };                     // saved: close without asking
  SP.replace = function (fn) {                                                // another student's page replaces this one
    var go = function () { if (layer) SDNav.close(layer); fn(); };
    if (dirty()) askDiscard(go); else go();
  };
  SP.leave = function (fn) { if (!SP.cur) return fn(); if (dirty()) askDiscard(function () { SP.done(); fn(); }); else { SP.done(); fn(); } };
  SP.save = function () { if (SP.cur) saveStudent(SP.cur.id); };

  SP.title = function (t) { ['spName', 'spName2'].forEach(function (i) { if ($(i)) $(i).textContent = t; }); };
  SP.badge = function (t) { ['spBadge', 'spBadge2'].forEach(function (i) { if ($(i)) $(i).textContent = t; }); };
  SP.status = function (v) { ['spStatus', 'spStatus2'].forEach(function (i) { if ($(i)) $(i).value = v; }); if ($('sp')) $('sp').dataset.st = v; };
  SP.summary = function (rows) { var d = $('spSum'); if (d) d.innerHTML = rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd class="mono">' + esc(r[1]) + '</dd></div>'; }).join(''); };

  SP.tab = function (k, jump, first) {
    var sp = $('sp'); if (!sp || !SP.cur) return;
    var sc = $('spScroll'), was = sp.dataset.tab;
    if (k === 'pf' && !SP.cur.id) return;
    if (!first) scroll[wide.matches && was !== 'pf' ? 'db' : was] = sc.scrollTop;
    sp.dataset.tab = k; SP.cur.tab = k;
    TABS.forEach(function (t) { var b = $('spT-' + t[0]); if (b) { b.setAttribute('aria-selected', t[0] === k); b.tabIndex = t[0] === k ? 0 : -1; } });
    [].forEach.call(sp.querySelectorAll('.sp-links button'), function (b) { b.classList.toggle('on', b.dataset.go === k || (k !== 'pf' && wide.matches && b.dataset.go !== 'pf' && b.dataset.go === k)); });
    if (k === 'pf') pfDraw();
    if (wide.matches && k !== 'pf') {
      if (jump) { var p = $('spP-' + k); sc.scrollTop = k === 'details' ? 0 : p.offsetTop - 12; }
      else sc.scrollTop = scroll.db || 0;
    } else sc.scrollTop = scroll[k] || 0;
  };
  function keys(e) {
    if (e.key === 'Escape' && !$('drawer').classList.contains('show') && !$('modal').classList.contains('show') && !$('spMenu')) { e.preventDefault(); SDNav.back(); return; }
    var t = e.target; if (!t.classList || !t.classList.contains('sp-tab')) return;
    var i = TABS.map(function (x) { return x[0]; }).indexOf(SP.cur.tab), n = TABS.length - (SP.cur.id ? 0 : 1);
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); i = (i + (e.key === 'ArrowRight' ? 1 : n - 1)) % n; SP.tab(TABS[i][0]); $('spT-' + TABS[i][0]).focus(); }
  }

  /* ---------- Portfolio tab: the existing portfolio, drawn for this student and the chosen "Showing" ---------- */
  function pfDraw(keep) {
    if (!SP.cur || !SP.cur.id || !window.pf || !pf.pane) return;
    var sc = $('spScroll'), top = sc.scrollTop, opts = pf.scopes(SP.cur.id);
    if (!scope || !opts.some(function (o) { return o.v === scope; })) scope = opts.length ? opts[0].v : 'me';
    var r = pf.pane(SP.cur.id, scope); scope = r.scope;
    $('spShow').innerHTML = opts.map(function (o) { return '<option value="' + q(o.v) + '"' + (o.v === scope ? ' selected' : '') + '>' + esc(o.l) + '</option>'; }).join('');
    $('spShowBox').hidden = opts.length < 2;
    var html = r.html, n = 0; html = html.replace(/@@N@@/g, function () { return ++n; });   // section numbers are hidden on this page
    $('spPf').innerHTML = html;
    if (keep) sc.scrollTop = top;
  }
  SP.scope = function (v) { scope = v; if (SP.cur.tab !== 'pf') SP.tab('pf'); else { pfDraw(); $('spScroll').scrollTop = 0; } };
  SP.pfOpen = function (sid, sc) {   // another student's portfolio (a group member): their own page
    if (!sid || sid === (SP.cur && SP.cur.id)) { if (sc) SP.scope(sc); return; }
    SP.leave(function () { studentForm(sid, 'portfolio'); if (sc && SP.cur) SP.scope(sc); });
  };
  /* portfolio's own tab buttons, while the page shows it */
  function grpKey() { return /^(grp|gst):/.test(scope) ? scope.slice(4) : ''; }
  function wrapPf() {
    if (!window.pf || pf._sp) return; pf._sp = 1;
    var o = { gTab: pf.gTab, gOverview: pf.gOverview, sTab: pf.sTab, sOv: pf.sOv, pickEntry: pf.pickEntry };
    var on = function () { return SP.cur && SP.cur.tab === 'pf' && $('spPf'); };
    var base = function (id) { return String(id).split('::')[0]; };
    pf.gTab = function (id) { if (!on()) return o.gTab.apply(this, arguments); var b = base(id), k = grpKey(); SP.pfOpen(b, k ? 'gst:' + k : ''); };
    pf.gOverview = function () { if (!on()) return o.gOverview.apply(this, arguments); var k = grpKey(); if (k) SP.scope('grp:' + k); };
    pf.sTab = function (k) { if (!on()) return o.sTab.apply(this, arguments); if (grpKey()) { ui.pf.ss = k; pf.resetNav(); pfDraw(); } else SP.scope('sub:' + k); };
    pf.sOv = function () { if (!on()) return o.sOv.apply(this, arguments); if (grpKey()) { ui.pf.ss = '~'; pf.resetNav(); pfDraw(); } else SP.scope('ov'); };
    pf.pickEntry = function (v) { if (!on()) return o.pickEntry.apply(this, arguments); if (String(v).indexOf('grp:') === 0) SP.scope(v); else SP.pfOpen(v, ''); };
  }

  /* ---------- ⋮ menu ---------- */
  var menuL = null;
  SP.menu = function (btn) {
    if ($('spMenu')) { closeMenu(); return; }
    var pfOn = SP.cur.tab === 'pf', r = btn.getBoundingClientRect(), m = document.createElement('div');
    m.id = 'spMenu'; m.className = 'sp-menu'; m.setAttribute('role', 'menu');
    m.innerHTML = (pfOn ? '<button role="menuitem" onclick="SP.act(\'order\')">Arrange sections</button><button role="menuitem" onclick="SP.act(\'hidden\')">Hidden sections</button>' : '')
      + '<button role="menuitem" onclick="SP.act(\'report\')">Share report</button>'
      + '<button role="menuitem" class="dng" onclick="SP.act(\'del\')">Delete student</button>';
    $('sp').appendChild(m);
    var w = 220, left = Math.min(window.innerWidth - w - 8, Math.max(8, r.right - w)), pr = $('sp').getBoundingClientRect();
    m.style.left = (left - pr.left) + 'px'; m.style.top = (r.bottom < window.innerHeight - 220 ? r.bottom + 4 - pr.top : r.top - 4 - pr.top - m.offsetHeight) + 'px';
    menuL = SDNav.open({ close: function () { menuL = null; var x = $('spMenu'); if (x) x.remove(); btn.focus(); } });
    m.querySelector('button').focus();
    m.addEventListener('keydown', function (e) {
      var bs = [].slice.call(m.querySelectorAll('button')), i = bs.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); bs[(i + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); }
    });
    setTimeout(function () { document.addEventListener('pointerdown', outside, true); }, 0);
  };
  function outside(e) { var m = $('spMenu'); if (m && !m.contains(e.target)) { e.preventDefault(); e.stopPropagation(); closeMenu(); } if (!m) document.removeEventListener('pointerdown', outside, true); }
  function closeMenu() { document.removeEventListener('pointerdown', outside, true); if (menuL) SDNav.close(menuL); }
  SP.act = function (a) {
    closeMenu(); var id = SP.cur && SP.cur.id; if (!id) return;
    if (a === 'del') { delStudent(id); return; }
    if (SP.cur.tab !== 'pf') { scope = scope || ''; pfDraw(); }   // the report and arrange read the portfolio state the pane sets
    if (a === 'order') pf.order(); else if (a === 'hidden') pf.hidden(); else if (a === 'report') pf.report();
  };

  /* ---------- leaving for another page (Billing, Attendance, Resources) and coming back ----------
     The page reached this way gets a Back bar at the top of its view, on every screen size (Version 185).
     Back (the bar, Android Back, browser Back, Esc) returns to the student page as it was; with nothing to
     return to, the bar's fallback is the parent page (sdBackBar(label, fallback)). */
  var awayName = '';
  SP.away = function (p) {
    if (!SP.cur) return;
    awayFrom = ui.page; awayName = ($('sName') && $('sName').value.trim()) || 'student';
    $('sp').hidden = true;
    awayL = SDNav.open({ close: function () { awayL = null; awayName = ''; if (ui.rs) ui.rs.st = null; var r = $('spReturn'); if (r) r.remove(); if (awayFrom) go0(awayFrom); var sp = $('sp'); if (sp) { sp.hidden = false; if (SP.cur && SP.cur.tab === 'pf') pfDraw(1); if (window.spPaint) spPaint(); } } });
    go0(p); awayBar();
  };
  SP.isAway = function () { return !!awayL; };
  function awayBar() { if (awayL) sdBackBar('Back to ' + awayName, function () { SDNav.back(); }); }
  /* a Back bar as the first row of the current view; fallback runs when Back has nothing to go back to */
  window.sdBackBar = function (label, fallback) {
    var v = $('view'), r = $('spReturn'); if (!v) return;
    if (!r || r.parentNode !== v) {
      if (r) r.remove();
      r = document.createElement('div'); r.id = 'spReturn'; r.className = 'sp-retbar';
      r.innerHTML = '<button type="button" class="sp-ret">' + BACK + '<span></span></button>';
      v.insertBefore(r, v.firstChild);
    }
    var b = r.firstChild; b.lastChild.textContent = label; b.setAttribute('aria-label', label); b.onclick = fallback;
  };
  /* buttons inside the student page that open another page: come back to the page instead of closing it */
  window.sdGo = function (p) { if (SP.cur && $('sp') && !$('sp').hidden) SP.away(p); else go(p); };

  /* ---------- app hooks ---------- */
  var go0 = function (p) { return (window._spGo0 || window.go)(p); };
  function hook() {
    window._spGo0 = window.go;
    window.go = function (p) {   // a rail tap while the page is open: same as Back (asks if there are unsaved edits)
      if (!SP.cur) return window._spGo0(p);
      SP.leave(function () { window._spGo0(p); });
    };
    var r0 = window.render;
    window.render = function () {
      var x = r0.apply(this, arguments);
      if (SP.cur && $('sp') && !$('sp').hidden) { if (SP.cur.tab === 'pf' && SP.cur.id) pfDraw(1); if (window.spPaint) spPaint(); }
      awayBar();   // render() replaces the view, so put the Back bar back
      return x;
    };
    var fc0 = window.formCheck;
    window.formCheck = function (rules) {   // the page's fields: errors on hidden copies show on the visible row, in the right tab
      if (!SP.cur || !$('sp') || $('drawer').classList.contains('show')) return fc0(rules);
      var m = rules.map(function (r) { return [mapEl(r[0]), r[1], r[2]]; }), bad = m.filter(function (r) { return r[1] && r[0]; });
      if (!bad.length) return fc0(m);
      var first = typeof bad[0][0] === 'string' ? $(bad[0][0]) : bad[0][0];
      if (first) {
        var pane = first.closest('.sp-pane'); if (pane) { var k = pane.id.slice(4); if (k !== SP.cur.tab && !(wide.matches && k !== 'pf' && SP.cur.tab !== 'pf')) SP.tab(k); else if (wide.matches && SP.cur.tab === 'pf') SP.tab(k); }
        var d = first.closest('details'); if (d) d.open = true;
      }
      var ok = fc0(m), ob = $('formBanner'); if (ob) ob.remove();
      if (ok) return true;
      var host = first && first.closest('.sp-pane') || $('spP-details'), b = document.createElement('div');
      b.id = 'formBanner'; b.className = 'form-banner'; b.setAttribute('role', 'alert');
      b.innerHTML = '<b>Cannot save:</b> ' + (bad.length === 1 ? esc(bad[0][2]) : 'please fix the ' + bad.length + ' fields marked in red.<ul>' + bad.map(function (r) { return '<li>' + esc(r[2]) + '</li>'; }).join('') + '</ul>');
      host.insertBefore(b, host.firstChild);
      return false;
    };
    function mapEl(x) {
      var el = typeof x === 'string' ? $(x) : x, sh = $('spShadow');
      if (!el || !sh || !sh.contains(el)) return x;
      if (el.id === 'sGrp' || el.classList.contains('grpi')) return $('sfGq');
      var c = el.closest('[data-d]'), d = el.getAttribute('data-d') || (c && c.getAttribute('data-d'));
      return (d && document.querySelector('#spSlots [data-slotday="' + d + '"]')) || $('spSlots');
    }
    var op0 = window.op;
    window.op = function (a, p) {   // Delete student (⋮ menu) went through: close the page
      var x = op0.apply(this, arguments);
      if (a === 'deleteStudent' && SP.cur && p && p.id === SP.cur.id) setTimeout(SP.done, 0);
      return x;
    };
    var od = window.openDrawer;
    window.openDrawer = function () { $('drawer').classList.toggle('sp-sheet', !!SP.cur); return od.apply(this, arguments); };
    wrapPf();
    wide.addEventListener && wide.addEventListener('change', function () { if (SP.cur) SP.tab(SP.cur.tab, 0, 1); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook); else hook();
})();
