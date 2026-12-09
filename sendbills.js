/* Send Bills: tick the Bill tos, then each chat opens in WhatsApp with the message already typed in (nothing is sent for you) */
(function () {
  var SB = { q: [], i: 0, t: null, delay: 4, auto: true };
  var mobile = !!window.AndroidAlarm || /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent || '');

  var st = document.createElement('style');
  st.textContent = '.sbrow{display:flex;gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid var(--bd);margin:0;color:inherit;font-size:15px;cursor:pointer}'
    + '.sbrow input.sbck{width:24px;height:24px;min-height:0;padding:0;flex:none;accent-color:var(--teal,#0f4c5c)}'
    + '.sbrow .sbn{flex:1 1 auto;min-width:0}.sbrow .sbn b{display:block;overflow-wrap:anywhere}.sbrow .sbn .sub{margin-top:2px}'
    + '.sbrow .sba{flex:none;white-space:nowrap;text-align:right}.sbq{display:flex;gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid var(--bd)}'
    + '.sbq .sbn{flex:1 1 auto;min-width:0}.sbq .sbn b{display:block;overflow-wrap:anywhere}.sbq .sba{flex:none;white-space:nowrap}.sbq .badge{flex:none}';
  document.head.appendChild(st);
  function digits(v) {   // Malaysian numbers: 012-345 6789 or +6012... become 6012...
    var raw = String(v || '').trim(), d = raw.replace(/\D/g, '');
    if (!d) return '';
    if (raw.charAt(0) === '+') return d;
    if (d.indexOf('00') === 0) return d.slice(2);
    if (d.charAt(0) === '0') return '6' + d;
    return d;
  }
  function phoneOfBill(g) {
    var ids = g.items.map(function (i) { return i.st.id; }).filter(function (x) { return String(x).indexOf('_g:') !== 0; });
    (S.students || []).forEach(function (s) { if ((s.billTo || s.name) === g.label && ids.indexOf(s.id) < 0) ids.push(s.id); });
    for (var k = 0; k < ids.length; k++) { var n = digits(window.pf && pf.phoneFor ? pf.phoneFor(ids[k]) : ''); if (n) return n; }
    return '';
  }
  function bills() {
    var m = ui.month, gs = groups(lines(m), ui.combine);
    return gs.map(function (g, gi) {
      var ta = document.getElementById('msg' + gi);
      return { gi: gi, label: g.label, total: g.total, paid: g.paid, phone: phoneOfBill(g), text: ta && ta.value ? ta.value : buildMessage(g, m) };
    });
  }
  function link(b) {
    var q = 'phone=' + b.phone + '&text=' + encodeURIComponent(b.text);
    return mobile ? 'https://wa.me/' + b.phone + '?text=' + encodeURIComponent(b.text) : 'whatsapp://send?' + q;
  }
  function openOne(b) {
    var a = document.createElement('a'); a.href = link(b); if (mobile) { a.target = '_blank'; a.rel = 'noopener'; }
    a.style.display = 'none'; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500);
  }

  function pick(all) {
    var rows = all.map(function (b) {
      var ok = !!b.phone;
      return '<label class="sbrow"' + (ok ? '' : ' style="opacity:.6;cursor:default"') + '>'
        + '<input type="checkbox" class="sbck" data-i="' + b.gi + '"' + (ok && !b.paid ? ' checked' : '') + (ok ? '' : ' disabled') + '>'
        + '<span class="sbn"><b>' + esc(b.label) + '</b><div class="sub">' + (ok ? '+' + esc(b.phone) : 'No phone number') + ' · ' + (b.paid ? 'Paid' : 'Unpaid') + '</div></span>'
        + '<span class="mono sba">' + rm(b.total) + '</span></label>';
    }).join('');
    var miss = all.some(function (b) { return !b.phone; });
    return '<div class="hint">Tick the Bill tos to send to. Each chat opens in WhatsApp with the message typed in. You press Send yourself.</div>'
      + '<div class="tb" style="margin:8px 0"><button class="btn sm" onclick="sbAll(1)">Tick all</button><button class="btn sm" onclick="sbAll(0)">Untick all</button><button class="btn sm" onclick="sbUnpaid()">Unpaid only</button></div>'
      + '<div>' + rows + '</div>'
      + (miss ? '<div class="sub" style="margin-top:8px">Add a number under Students → Portfolio → Student Information (brothers and sisters share one number).</div>' : '')
      + (mobile ? '' : '<div class="row2" style="margin-top:12px"><div><label>Open the next chat</label><select id="sbAuto"><option value="1"' + (SB.auto ? ' selected' : '') + '>Automatically</option><option value="0"' + (SB.auto ? '' : ' selected') + '>When I press Next</option></select></div>'
        + '<div><label>Seconds between chats</label><input id="sbDelay" type="number" min="2" max="60" value="' + SB.delay + '" inputmode="numeric"></div></div>');
  }
  window.sbAll = function (on) { document.querySelectorAll('.sbck:not(:disabled)').forEach(function (c) { c.checked = !!on; }); };
  window.sbUnpaid = function () {
    var all = SB.all || [];
    document.querySelectorAll('.sbck').forEach(function (c) { var b = all.filter(function (x) { return String(x.gi) === c.getAttribute('data-i'); })[0]; if (!c.disabled && b) c.checked = !b.paid; });
  };
  window.sendBills = function () {
    sbStop(true);
    var all = bills(); SB.all = all;
    if (!all.length) { toast('No bills in ' + monthLabel(ui.month) + '.', true); return; }
    openDrawer('Send Bills · ' + monthLabel(ui.month), pick(all), '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" onclick="sbStart()">Open chats</button>');
  };
  window.sbStart = function () {
    var sel = []; document.querySelectorAll('.sbck:checked').forEach(function (c) { sel.push(+c.getAttribute('data-i')); });
    var q = SB.all.filter(function (b) { return sel.indexOf(b.gi) >= 0 && b.phone; });
    if (!q.length) { toast('Tick at least one Bill to.', true); return; }
    var au = $('sbAuto'), dl = $('sbDelay');
    SB.auto = !mobile && (!au || au.value === '1'); SB.delay = Math.max(2, Math.min(60, +(dl && dl.value) || 4));
    SB.q = q; SB.i = 0; SB.done = {};
    sbNext();
  };
  function panel() {
    var rows = SB.q.map(function (b, k) {
      var st = SB.done[k] ? '<span class="badge b-g">Opened</span>' : (k === SB.i && SB.t ? '<span class="badge b-a">Next…</span>' : '<span class="badge">Waiting</span>');
      return '<div class="sbq"><span class="sbn"><b>' + esc(b.label) + '</b><div class="sub">+' + esc(b.phone) + '</div></span><span class="mono sba">' + rm(b.total) + '</span>' + st + '</div>';
    }).join('');
    var fin = SB.i >= SB.q.length;
    var foot = '<span style="flex:1"></span>' + (fin ? '' : '<button class="btn" onclick="sbStop()">' + (SB.t ? 'Pause' : 'Close') + '</button>') + (fin ? '<button class="btn pri" onclick="closeDrawer()">Done</button>' : '<button class="btn pri" onclick="sbNext()">' + (SB.i ? 'Open next' : 'Open first') + '</button>');
    openDrawer('Send Bills · ' + (fin ? 'all opened' : SB.i + ' of ' + SB.q.length + ' opened'), '<div class="hint">' + (fin ? 'Every chat has been opened. Check each message in WhatsApp and press Send.' : SB.auto && SB.t ? 'The next chat opens in ' + SB.delay + ' seconds. If WhatsApp does not open, allow this site to open WhatsApp when the browser asks, or press Open next.' : 'Press Open next for the next chat.') + '</div>' + rows, foot);
  }
  window.sbNext = function () {
    if (SB.t) { clearTimeout(SB.t); SB.t = null; }
    if (SB.i >= SB.q.length) { panel(); return; }
    openOne(SB.q[SB.i]); SB.done[SB.i] = 1; SB.i++;
    if (SB.auto && SB.i < SB.q.length) SB.t = setTimeout(sbNext, SB.delay * 1000);
    panel();
  };
  window.sbStop = function (quiet) {
    if (SB.t) { clearTimeout(SB.t); SB.t = null; }
    if (!quiet) { SB.auto = false; if (SB.q.length && SB.i < SB.q.length) panel(); else closeDrawer(); }
  };

  var b0 = PAGES.billing;
  PAGES.billing = function () {
    var h = b0();
    if (h.indexOf('class="billb"') >= 0) return h.replace('<div class="billb">', '<div class="billb"><button class="btn pri" onclick="sendBills()">Send Bills</button>');
    return h.replace('<div class="tb">', '<div class="tb"><button class="btn pri" onclick="sendBills()">Send Bills</button>');
  };
})();
