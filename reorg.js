/* Page layout: Settings keeps only App version, This device and AI API keys.
   Billing gets a Template button (bank details + billing messages). The Planner gets "+ Schedule" and a gear (Alarm / Message Templates). */
(function () {
  'use strict';
  var allSettings = PAGES.settings;
  var KEYS = [['appver', /^App version/], ['head', /^Settings$/], ['bank', /^Bank details/], ['device', /^This device/], ['alerts', /^Alerts on this device/], ['planner', /^Planner alerts/],
    ['ai', /^Free AI|^AI API keys/], ['colours', /^Subject colours/], ['classend', /^Class-end alarm/], ['hol', /^Personal Holiday message/], ['defaults', /^Default alarm settings/]];
  function cards() {
    var box = document.createElement('div'), out = {}, rest = [];
    box.innerHTML = allSettings();
    [].slice.call(box.children).forEach(function (c) {
      var t = (c.textContent || '').replace(/\s+/g, ' ').trim(), hit = KEYS.filter(function (k) { return k[1].test(t); })[0];
      if (hit && !out[hit[0]]) out[hit[0]] = c.outerHTML; else rest.push(c.outerHTML);
    });
    out.rest = rest.join('');
    return out;
  }
  function bare(h) { return String(h || '').replace(/style="max-width:640px;?/g, 'style="').replace(/margin-top:12px;?/g, ''); }

  /* ---- Settings ---- */
  PAGES.settings = function () {
    var c = cards();
    return (c.appver || '') + (c.head || '<div class="head"><h1>Settings</h1></div>') + (c.device || '') + (c.ai || '').replace('Free AI (optional)', 'AI API keys') + (c.rest || '');
  };

  /* ---- a drawer that is drawn again after the page redraws, so switches inside it show their new state ---- */
  var keep = null;
  var closeD = window.closeDrawer;
  window.closeDrawer = function () { keep = null; return closeD.apply(this, arguments); };
  var render0 = window.render;
  window.render = function () {
    var r = render0.apply(this, arguments);
    if (keep && document.getElementById('drawer').classList.contains('show')) { var b = document.getElementById('dbody'), y = b ? b.scrollTop : 0, f = keep; f(); var b2 = document.getElementById('dbody'); if (b2) b2.scrollTop = y; }
    return r;
  };
  function drawer(title, html, foot, again) { openDrawer(title, html, foot); keep = again; }

  /* ---- Billing: Template button ---- */
  window.billTpl = function () {
    var c = cards();
    drawer('Billing template', bare(c.bank) || '<div class="sub">Nothing to show.</div>', '<span style="flex:1"></span><button class="btn pri" onclick="closeDrawer()">Close</button>', window.billTpl);
  };
  var billing0 = PAGES.billing;
  PAGES.billing = function () {
    var h = billing0(), m = /<div class="head"><h1>Billing<\/h1>[\s\S]*?<\/div><\/div>/.exec(h);
    if (!m) return h;
    var head = m[0], mon = /<input type="month"[^>]*>/.exec(head), pay = /<button class="btn dark" onclick="paySummary\(\)">[\s\S]*?<\/button>/.exec(head), lab = /<label class="chk">[\s\S]*?<\/label>/.exec(head);
    if (!mon || !pay || !lab) return h;
    var nh = '<div class="head"><h1>Billing</h1><div class="tb" style="flex-wrap:wrap;justify-content:flex-end;gap:10px">' + mon[0]
      + '<button class="btn dark" onclick="billTpl()">Template</button>' + pay[0]
      + '<div style="flex-basis:100%;display:flex;justify-content:flex-end">' + lab[0] + '</div></div></div>';
    return h.replace(head, nh);
  };

  /* ---- Planner: + Schedule, gear ---- */
  var GEAR = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  var planner0 = PAGES.planner;
  PAGES.planner = function () {
    var h = planner0();
    h = h.replace(/<button class="btn" onclick="classForm\([^)]*\)">Add class<\/button>/, '');
    h = h.replace(/(<button class="btn pri" onclick="planForm\(null,[^)]*\)">)\+ New item<\/button>/, '$1+ Schedule</button><button class="btn" onclick="plSet()" aria-label="Planner settings" title="Alarm and message templates" style="padding:0 12px">' + GEAR + '</button>');
    return h.replace('Tap “New item” to add something.', 'Tap “+ Schedule” to add something.');
  };
  window.plSet = function (tab) {
    tab = tab || window._plsTab || 'alarm'; window._plsTab = tab;
    var c = cards();
    var alarm = bare(c.alerts) + bare(c.planner) + bare(c.classend) + bare(c.defaults);
    var msg = bare(c.hol);
    var tabs = '<div class="seg" style="margin-bottom:12px"><button class="' + (tab === 'alarm' ? 'on' : '') + '" onclick="plSet(\'alarm\')">Alarm</button><button class="' + (tab === 'msg' ? 'on' : '') + '" onclick="plSet(\'msg\')">Message Templates</button></div>';
    drawer('Planner settings', tabs + (tab === 'alarm' ? alarm : msg), '<span style="flex:1"></span><button class="btn pri" onclick="closeDrawer()">Close</button>', function () { window.plSet(); });
  };

  /* + Schedule: the Type list also offers "Class", which opens the replacement / extra class form */
  var planForm0 = window.planForm, pcat0 = window.pcat;
  window.planForm = function (id) {
    var r = planForm0.apply(this, arguments);
    var sel = document.getElementById('pC');
    if (!id && sel && !sel.querySelector('option[value="__class"]')) { var o = document.createElement('option'); o.value = '__class'; o.textContent = 'Class: extra or replacement'; sel.insertBefore(o, sel.firstChild); sel.value = 'work'; }
    return r;
  };
  window.pcat = function () {
    var sel = document.getElementById('pC');
    if (sel && sel.value === '__class') { var d = (document.getElementById('pD') || {}).value || ''; closeDrawer(); setTimeout(function () { window.classForm(d); }, 60); return; }
    return pcat0.apply(this, arguments);
  };

  /* ---- Subject colours: moved to the Students page ---- */
  var students0 = PAGES.students;
  PAGES.students = function () {
    var h = students0();
    if (ui.stTab === 'pf') return h;
    var c = cards(); return h + (c.colours ? bare(c.colours).replace('<div class="card"', '<div class="card" style="margin-top:14px;max-width:640px;display:grid;gap:10px"') : '');
  };
})();
