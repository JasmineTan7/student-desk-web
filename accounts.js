/* Student Desk: Accounts (expenses + tax relief evidence) and the Payment Summary PDF.
   Needs lib.js and the globals from index.html (S, ui, PAGES, call, post, toast, openDrawer, ...). */
(function () {
  'use strict';
  var L = window.SDLib;

  /* ---------- Malaysian tax categories (general LHDN rules: s33(1) allowed, s39(1) not allowed) ---------- */
  var TAXCATS = [
    // tax-deductible: wholly and exclusively incurred in producing your teaching income (s33(1) ITA 1967)
    { id: 'teach', ded: 1, label: 'Teaching materials & stationery', why: 'Used wholly for tutoring, so deductible under s33(1).' },
    { id: 'print', ded: 1, label: 'Printing, photocopy & teaching books', why: 'Printed notes and books for your students are a business cost under s33(1).' },
    { id: 'soft', ded: 1, label: 'Software & online tools (teaching)', why: 'Tools used to run your lessons are deductible under s33(1).' },
    { id: 'comm', ded: 1, label: 'Phone & internet (business portion)', why: 'Only the part used for tutoring is deductible. Private use is not (s39(1)).' },
    { id: 'travel', ded: 1, label: 'Transport to students / classes', why: 'Travel to teach is a business cost. Ordinary commuting to a fixed workplace is not.' },
    { id: 'train', ded: 1, label: 'Courses & training for current work', why: 'Training that maintains or improves your existing teaching work is deductible.' },
    { id: 'ads', ded: 1, label: 'Advertising & marketing', why: 'Costs of finding students are deductible under s33(1).' },
    { id: 'bank', ded: 1, label: 'Bank & payment charges', why: 'Charges on business receipts and payments are deductible.' },
    { id: 'rent', ded: 1, label: 'Rent & utilities (teaching space)', why: 'Only the part used for teaching is deductible.' },
    { id: 'equip', ded: 1, label: 'Equipment & computers (capital allowance)', why: 'A capital item: claimed as capital allowance in your tax computation rather than as a direct expense.' },
    { id: 'repair', ded: 1, label: 'Repairs & maintenance', why: 'Repairs to business assets are deductible.' },
    { id: 'prof', ded: 1, label: 'Professional fees (accounting, tax, legal)', why: 'Fees for running or reporting your business are deductible.' },
    { id: 'post', ded: 1, label: 'Postage & courier', why: 'Deductible when sent for the business.' },
    { id: 'bizins', ded: 1, label: 'Business insurance', why: 'Insurance protecting the business is deductible. Personal life insurance goes under Life & Medical Insurance.' },
    { id: 'lic', ded: 1, label: 'Licences & registration', why: 'Business licences and registration fees are deductible.' },
    { id: 'othd', ded: 1, label: 'Other business expense', why: 'Wholly and exclusively for producing your income (s33(1)).' },
    // not deductible
    { id: 'private', ded: 0, label: 'Private / domestic expenses', why: 'Domestic or private spending is not deductible (s39(1)).' },
    { id: 'meals', ded: 0, label: 'Personal meals & groceries', why: 'Personal food is a private expense (s39(1)).' },
    { id: 'cloth', ded: 0, label: 'Personal clothing & grooming', why: 'Personal clothing and grooming are private expenses (s39(1)).' },
    { id: 'ent', ded: 0, label: 'Entertainment & gifts', why: 'Generally not deductible. Ask your tax agent if it was for clients.' },
    { id: 'fine', ded: 0, label: 'Fines, penalties & compounds', why: 'Not deductible.' },
    { id: 'taxpaid', ded: 0, label: 'Income tax & zakat payments', why: 'Not an expense. Tax paid is credited and zakat is claimed on your return.' },
    { id: 'medical', ded: 0, label: 'Personal medical & health', why: 'Not a business expense. Claim it under the medical relief on your return.' },
    { id: 'othn', ded: 0, label: 'Other non-business expense', why: 'Not incurred to produce your income.' }
  ];
  function catByLabel(l) { return TAXCATS.filter(function (c) { return c.label === l; })[0]; }
  function catById(id) { return TAXCATS.filter(function (c) { return c.id === id; })[0]; }
  function catListText() { return TAXCATS.map(function (c) { return c.id + ' = ' + c.label + (c.ded ? ' (deductible)' : ' (not deductible)'); }).join('\n'); }

  var KEYWORDS = [
    ['teach', /stationer|pen\b|pens|paper|marker|whiteboard|notebook|folder|worksheet|flash ?card/],
    ['print', /print|photocopy|textbook|workbook|exercise book|binding|\bbook/],
    ['soft', /software|\bapp\b|zoom|canva|office 365|microsoft|google workspace|domain|hosting|cloud/],
    ['comm', /internet|wifi|unifi|maxis|celcom|digi|umobile|data plan|top ?up|postpaid/],
    ['travel', /grab|petrol|fuel|toll|parking|touch ?n ?go|tng|lrt|mrt|taxi|transport|bus\b/],
    ['train', /course|training|workshop|seminar|webinar|certificate|cpd/],
    ['ads', /advert|facebook ads|flyer|banner|marketing|business card/],
    ['bank', /bank charge|service charge|transfer fee|paypal|stripe|merchant/],
    ['rent', /\brent|tnb|electric|water bill|utilit/],
    ['equip', /laptop|computer|tablet|ipad|monitor|printer|projector|\bdesk\b|chair|furniture/],
    ['repair', /repair|maintenance|servicing/],
    ['prof', /accountant|audit|tax agent|lawyer|legal|professional fee/],
    ['post', /postage|courier|pos laju|poslaju|j&t/],
    ['meals', /restaurant|cafe|food|meal|grocery|supermarket|mcd|kfc|starbucks|lunch|dinner|bubble tea/],
    ['cloth', /cloth|shirt|shoes|fashion|salon|haircut|spa\b|cosmetic/],
    ['ent', /gift|entertain|karaoke|cinema|movie|concert|netflix/],
    ['fine', /saman|\bfine\b|penalty|compound/],
    ['taxpaid', /income tax|cukai pendapatan|zakat/],
    ['medical', /clinic|hospital|pharmacy|medicine|doctor|dental/]
  ];
  function suggestCat(text) {
    text = String(text || '').toLowerCase();
    for (var i = 0; i < KEYWORDS.length; i++) if (KEYWORDS[i][1].test(text)) return KEYWORDS[i][0];
    return '';
  }

  /* ---------- Main categories (all are tax-deductible except where an expense is marked otherwise) ---------- */
  var GROUPS = {
    expense:   { label: 'Expenses', short: 'Expenses', docs: [{ k: 'receipt', l: 'Receipt' }, { k: 'proof', l: 'Payment proof' }] },
    sports:    { label: 'Sports equipment', short: 'Sports', taxCat: 'Sports equipment (relief)', cap: 1000, docs: [{ k: 'receipt', l: 'Receipt' }, { k: 'proof', l: 'Payment proof' }] },
    lifestyle: { label: 'Lifestyle', short: 'Lifestyle', taxCat: 'Lifestyle (relief)', cap: 2500, docs: [{ k: 'receipt', l: 'Receipt / invoice' }, { k: 'proof', l: 'Payment proof' }] },
    insurance: { label: 'Life & medical insurance', short: 'Insurance', taxCats: ['Life insurance / family takaful (relief)', 'Education & medical insurance (relief)'], docs: [{ k: 'receipt', l: 'Receipt / invoice' }, { k: 'proof', l: 'Payment proof' }], note: 'Limits: life insurance / takaful RM3,000 (RM7,000 together with EPF); education and medical insurance RM4,000.' },
    epf:       { label: 'EPF contributions', short: 'EPF', taxCat: 'EPF contribution (relief)', cap: 4000, docs: [{ k: 'statement', l: 'EPF contribution statement' }] },
    prs:       { label: 'PRS contributions', short: 'PRS', taxCat: 'PRS contribution (relief)', cap: 3000, docs: [{ k: 'statement', l: 'PRS contribution statement' }] },
    ai:        { label: 'AI subscriptions', short: 'AI subscriptions', taxCat: 'AI subscription (lifestyle relief from 2027)', docs: [{ k: 'receipt', l: 'Receipt / invoice' }, { k: 'proof', l: 'Payment proof' }], note: 'Not claimable for 2026 or earlier. From 1 Jan 2027, AI subscriptions count under the lifestyle relief (Budget 2027), which shares the RM2,500 lifestyle limit. Tick or untick the box on the entry if your tax agent says otherwise.' }
  };
  var ORDER = ['expense', 'sports', 'lifestyle', 'insurance', 'epf', 'prs', 'ai'];

  var acc = { group: 'all', from: '', to: '', ded: 'all', cat: '', q: '', open: {} };
  function setDefaultPeriod() { var y = todayISO().slice(0, 4); acc.from = y + '-01-01'; acc.to = y + '-12-31'; }
  setDefaultPeriod();

  /* ---------- data helpers ---------- */
  function files(e) { if (e._fl) return e._fl; try { e._fl = JSON.parse(e.files || '[]'); } catch (x) { e._fl = []; } return e._fl; }
  function fileFor(e, k) { return files(e).filter(function (f) { return f.kind === k; })[0]; }
  function evOk(e) { return GROUPS[e.group].docs.every(function (d) { return !!fileFor(e, d.k); }); }
  function defaultDed(group, date, taxCat) {
    if (group === 'ai') return String(date || '') >= '2027-01-01';
    if (group === 'expense') { var c = catByLabel(taxCat); return c ? !!c.ded : true; }
    return true;
  }
  function dedWhy(group, date, taxCat) {
    if (group === 'ai') return String(date || '') >= '2027-01-01' ? 'AI subscriptions from 1 Jan 2027 are claimable under the lifestyle relief (shared RM2,500 limit).' : 'AI subscriptions are not claimable before 1 Jan 2027.';
    if (group === 'expense') { var c = catByLabel(taxCat); return c ? c.why : 'Choose a tax category to see the default.'; }
    return 'A relief item you can claim on your tax return, up to its limit.';
  }
  function isDed(e) { if (+e.dedManual === 1) return +e.deductible === 1 || e.deductible === true; return defaultDed(e.group, e.date, e.taxCat); }
  function all() { return (S.expenses || []).filter(function (e) { return GROUPS[e.group]; }); }
  function inView() {
    var q = acc.q.trim().toLowerCase();
    return all().filter(function (e) {
      if (acc.group !== 'all' && e.group !== acc.group) return false;
      if (acc.from && e.date < acc.from) return false;
      if (acc.to && e.date > acc.to) return false;
      if (acc.ded === 'ded' && !isDed(e)) return false;
      if (acc.ded === 'non' && isDed(e)) return false;
      if (acc.cat && e.taxCat !== acc.cat) return false;
      if (q && (e.date + ' ' + e.item + ' ' + e.vendor + ' ' + e.taxCat + ' ' + e.note + ' ' + e.amount + ' ' + GROUPS[e.group].label).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.id < b.id ? 1 : -1); });   // latest on top
  }
  function sum(list) { return r2(list.reduce(function (a, e) { return a + (+e.amount || 0); }, 0)); }
  function byYear(list) {
    var m = {}, order = [];
    list.forEach(function (e) { var y = e.date.slice(0, 4); if (!m[y]) { m[y] = []; order.push(y); } m[y].push(e); });
    order.sort(function (a, b) { return a < b ? 1 : -1; });
    return order.map(function (y) { return { year: y, items: m[y] }; });
  }
  function range() { return (acc.from ? dmy(acc.from) : 'start') + ' – ' + (acc.to ? dmy(acc.to) : 'today'); }
  function scopeLabel() {
    var g = acc.group === 'all' ? 'All accounts' : GROUPS[acc.group].label;
    if (acc.group === 'expense' && acc.ded !== 'all') g += ' (' + (acc.ded === 'ded' ? 'tax-deductible' : 'non-deductible') + ')';
    if (acc.cat) g += ' · ' + acc.cat;
    return g;
  }

  /* ---------- page ---------- */
  function badgeEv(e) { return evOk(e) ? '<span class="badge b-g">Complete</span>' : '<span class="badge b-a">Evidence missing</span>'; }
  function rowHtml(e, showGroup) {
    var fl = files(e).length;
    return '<tr style="cursor:pointer" onclick="accOpen(\'' + e.id + '\')"><td class="mono">' + esc(e.date) + '</td>'
      + '<td style="white-space:normal;min-width:170px"><b>' + esc(e.item) + '</b>' + (e.vendor ? '<div class="sub">' + esc(e.vendor) + '</div>' : '') + '<div class="evl">' + GROUPS[e.group].docs.map(function (d) { return fileFor(e, d.k) ? '<span class="ok">&#10003; ' + d.l + '</span>' : '<span class="no">&#10007; ' + d.l + ' missing</span>'; }).join('') + '</div></td>'
      + (showGroup ? '<td><span class="badge b-m">' + esc(GROUPS[e.group].short) + '</span></td>' : '')
      + '<td style="white-space:normal;min-width:150px">' + esc(e.taxCat || '') + '</td>'
      + '<td class="num mono">' + rm(e.amount) + '</td><td>' + badgeEv(e) + '</td>'
      + '<td class="num"><button class="btn sm" title="A4 evidence page (PDF)" onclick="event.stopPropagation();accRowPdf(\'' + e.id + '\')">PDF</button> '
      + '<button class="btn sm" title="Original files" ' + (fl ? '' : 'disabled') + ' onclick="event.stopPropagation();accRowFiles(\'' + e.id + '\')">Files</button></td></tr>';
  }
  function tableHtml(list, showGroup) {
    return '<div class="tw" style="margin-bottom:12px"><table style="min-width:760px"><thead><tr><th>Date</th><th>Item</th>' + (showGroup ? '<th>Type</th>' : '') + '<th>Tax category</th><th class="num">Amount</th><th>Evidence</th><th class="num">Download</th></tr></thead><tbody>'
      + list.map(function (e) { return rowHtml(e, showGroup); }).join('') + '</tbody></table></div>';
  }
  function yearHead(y, list, g) {
    var cap = '';
    if (g !== 'all' && GROUPS[g].cap) { var t = sum(list); cap = ' <span class="badge ' + (t > GROUPS[g].cap ? 'b-r' : 'b-g') + '">' + rm(t) + ' of ' + rm(GROUPS[g].cap) + ' limit</span>'; }
    return '<div style="display:flex;align-items:center;gap:10px;margin:18px 0 8px;flex-wrap:wrap"><h2 style="margin:0;font-size:20px">' + y + '</h2>' + cap + '<span class="sub" style="margin-left:auto">' + list.length + ' entr' + (list.length === 1 ? 'y' : 'ies') + ' · <b class="mono" style="color:var(--tx)">' + rm(sum(list)) + '</b></span></div>';
  }

  PAGES.accounts = function () {
    var list = inView(), years = byYear(list), showGroup = acc.group === 'all';
    var ded = sum(list.filter(isDed)), non = sum(list.filter(function (e) { return !isDed(e); })), miss = list.filter(function (e) { return !evOk(e); }).length;
    var yrs = {}; all().forEach(function (e) { yrs[e.date.slice(0, 4)] = 1; }); yrs[todayISO().slice(0, 4)] = 1;
    var yopt = '<option value="">Year…</option>' + Object.keys(yrs).sort().reverse().map(function (y) { return '<option value="' + y + '"' + (acc.from === y + '-01-01' && acc.to === y + '-12-31' ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '<option value="all">All years</option>';
    var tabs = '<select id="accGrp" onchange="accSet(\'group\',this.value)" aria-label="Category" style="min-width:220px;font-weight:600">' + [['all', 'All categories']].concat(ORDER.map(function (g) { return [g, GROUPS[g].label]; })).map(function (t) { return '<option value="' + t[0] + '"' + (acc.group === t[0] ? ' selected' : '') + '>' + t[1] + '</option>'; }).join('') + '</select>';
    var catOpts = '<option value="">All tax categories</option>' + (acc.group === 'expense' || acc.group === 'all'
      ? '<optgroup label="Tax-deductible">' + TAXCATS.filter(function (c) { return c.ded; }).sort(function (x, y) { return x.label.localeCompare(y.label); }).map(function (c) { return '<option' + (acc.cat === c.label ? ' selected' : '') + '>' + esc(c.label) + '</option>'; }).join('') + '</optgroup><optgroup label="Not deductible">' + TAXCATS.filter(function (c) { return !c.ded; }).sort(function (x, y) { return x.label.localeCompare(y.label); }).map(function (c) { return '<option' + (acc.cat === c.label ? ' selected' : '') + '>' + esc(c.label) + '</option>'; }).join('') + '</optgroup>' : '');
    var body = '';
    if (!list.length) body = '<div class="card empty">' + (all().length ? 'Nothing matches these filters.' : 'No entries yet. Press “+ Add entry” and attach the receipt and payment proof.') + '</div>';
    years.forEach(function (y) {
      body += yearHead(y.year, y.items, acc.group);
      if (acc.group === 'expense' || acc.group === 'all') {
        var d = y.items.filter(isDed), n = y.items.filter(function (e) { return !isDed(e); });
        if (d.length) body += '<div style="margin:6px 0"><span class="badge b-g">Tax-deductible</span> <b class="mono">' + rm(sum(d)) + '</b></div>' + tableHtml(d, showGroup);
        if (n.length) body += '<div style="margin:6px 0"><span class="badge b-r">Non-deductible</span> <b class="mono">' + rm(sum(n)) + '</b></div>' + tableHtml(n, showGroup);
      } else body += tableHtml(y.items, false);
    });
    if (acc.group === 'all' && list.length) {
      body = ''; var forceOpen = !!acc.q.trim();
      ORDER.forEach(function (g) {
        var items = list.filter(function (e) { return e.group === g; }); if (!items.length) return;
        var open = !!acc.open[g] || forceOpen, miss = items.filter(function (e) { return !evOk(e); }).length;
        body += '<div class="card acg" style="padding:0;margin-bottom:10px;overflow:hidden"><button class="acgh" aria-expanded="' + open + '" onclick="accToggle(\'' + g + '\')"><span class="chev">' + (open ? '&#9662;' : '&#9656;') + '</span><b>' + esc(GROUPS[g].label) + '</b><span class="sub">' + items.length + (items.length === 1 ? ' entry' : ' entries') + '</span>' + (miss ? '<span class="badge b-a">' + miss + ' missing</span>' : '') + '<span class="mono" style="margin-left:auto">' + rm(sum(items)) + '</span></button>' + (open ? '<div style="padding:0 12px 4px">' + tableHtml(items, false) + '</div>' : '') + '</div>';
      });
    }
    var note = acc.group !== 'all' && GROUPS[acc.group].note ? '<div class="hint" style="margin:6px 0">' + esc(GROUPS[acc.group].note) + '</div>' : '';
    var k = function (t, v, s) { return '<div class="card"><h3 style="color:var(--tx)">' + t + '</h3><div class="big" style="font-size:24px">' + v + '</div><div class="sub">' + s + '</div></div>'; };
    return '<div class="head accH"><h1>Accounts</h1><div class="accbar">' + rptMenu('Reports', [['Financial statement', 'finStatement()'], ['Expense report (PDF)', 'accReportPdf()'], ['Expense receipts (PDF)', 'accEvidencePdf()'], ['Tax year pack (ZIP)', 'accExpenseReport()'], ['Save to Google Drive', 'evDrive()']], 'r') + '<button class="btn dark" onclick="accForm()">+ Add entry</button></div></div>'
      + '<div style="margin-bottom:12px;overflow-x:auto">' + tabs + '</div>'
      + '<div class="card" style="margin-bottom:14px;display:grid;gap:10px">'
      + '<div class="tb"><select onchange="accYear(this.value)" aria-label="Year">' + yopt + '</select><input type="date" value="' + acc.from + '" onchange="accSet(\'from\',this.value)" aria-label="From"><span class="sub">to</span><input type="date" value="' + acc.to + '" onchange="accSet(\'to\',this.value)" aria-label="To">'
      + (acc.group === 'expense' || acc.group === 'all' ? '<span class="accfl"><select onchange="accSet(\'ded\',this.value)" aria-label="Tax treatment"><option value="all">All Expenses</option><option value="ded"' + (acc.ded === 'ded' ? ' selected' : '') + '>Tax-deductible only</option><option value="non"' + (acc.ded === 'non' ? ' selected' : '') + '>Non-deductible only</option></select>' : '')
      + (acc.group === 'expense' || acc.group === 'all' ? fIcon('<select onchange="accSet(\'cat\',this.value)" aria-label="Tax category">' + catOpts + '</select>', !!acc.cat, 'Filter by tax category') + '</span>' : '')
      + '<input type="search" id="accQ" placeholder="Search item, shop, category, amount…" value="' + esc(acc.q) + '" oninput="accSearch(this.value)" style="flex:1;min-width:200px"></div>'
      + '<div class="tb"><span class="sub">Reports use this selection: ' + esc(scopeLabel()) + ', ' + range() + ' (' + list.length + ' entr' + (list.length === 1 ? 'y' : 'ies') + ')</span></div></div>'
      + '<div class="grid" style="margin-bottom:6px">' + k('Total', rm(sum(list)), list.length + ' entries') + k('Tax-deductible', rm(ded), 'Including reliefs') + k('Non-deductible', rm(non), 'Not claimable') + k('Evidence missing', miss, miss ? 'Add the missing files' : 'All complete') + '</div>'
      + note + body
      + '<div class="hint" style="margin-top:16px">Category suggestions follow general LHDN rules (sections 33 and 39 of the Income Tax Act 1967) and are not tax advice. Relief limits shown are the YA 2025 amounts: confirm the current limits with LHDN or your tax agent. Keep receipts for 7 years.</div>';
  };
  window.accToggle = function (g) { acc.open[g] = !acc.open[g]; render(); };
  window.accSet = function (k, v) { acc[k] = v; if (k === 'group') { acc.cat = ''; acc.ded = 'all'; } render(); };
  window.accYear = function (v) { if (v === 'all') { acc.from = ''; acc.to = ''; } else if (v) { acc.from = v + '-01-01'; acc.to = v + '-12-31'; } render(); };
  var qT = null;
  window.accSearch = function (v) { acc.q = v; clearTimeout(qT); qT = setTimeout(function () { render(); var q = document.getElementById('accQ'); if (q) { q.focus(); q.setSelectionRange(v.length, v.length); } }, 250); };

  /* ---------- file cache + downloads ---------- */
  var cache = {};
  function msg(t) { toast(t); }
  async function fetchFile(f) {
    if (cache[f.id]) return cache[f.id];
    var j = await post('getFile', { id: f.id });
    var r = j.result; var out = { bytes: L.b64ToBytes(r.b64), mime: r.mime || f.mime, name: r.name || f.name };
    cache[f.id] = out; return out;
  }
  async function prefetchF(need) {
    need = need.filter(function (f, k) { return f && f.id && !cache[f.id] && need.findIndex(function (g) { return g && g.id === f.id; }) === k; });
    var i = 0, done = 0;
    async function worker() { while (i < need.length) { var f = need[i++]; try { await fetchFile(f); } catch (x) {} done++; msg('Getting files… ' + done + ' of ' + need.length); } }
    var ws = []; for (var k = 0; k < Math.min(8, need.length); k++) ws.push(worker());
    await Promise.all(ws);
  }
  async function prefetch(list) {
    var need = []; list.forEach(function (e) { files(e).forEach(function (f) { need.push(f); }); });
    await prefetchF(need);
  }
  function entryLines(e) {
    var g = GROUPS[e.group];
    var l = [['Purchase date', e.date], ['Amount', rm(e.amount)], ['Item', e.item], ['Shop / issuer', e.vendor || '-'], ['Category', g.label + (e.taxCat ? ' - ' + e.taxCat : '')], ['Tax treatment', isDed(e) ? 'Tax-deductible' : 'Not deductible']];
    if (e.reason) l.push(['Why', e.reason]);
    return l;
  }
  var pdfLibP = null;
  function loadPdfJs() {
    if (window.pdfjsLib && window.pdfjsLib.__ready) return Promise.resolve(window.pdfjsLib);
    if (pdfLibP) return pdfLibP;
    var base = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
    pdfLibP = new Promise(function (ok, bad) {
      var sc = document.createElement('script'); sc.src = base + 'pdf.min.js';
      sc.onload = function () {
        fetch(base + 'pdf.worker.min.js').then(function (r) { return r.text(); }).then(function (t) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([t], { type: 'text/javascript' }));
          window.pdfjsLib.__ready = 1; ok(window.pdfjsLib);
        }).catch(function () { pdfLibP = null; bad(new Error('could not load the PDF viewer')); });
      };
      sc.onerror = function () { pdfLibP = null; bad(new Error('could not load the PDF viewer')); };
      document.head.appendChild(sc);
    });
    return pdfLibP;
  }
  /* draws up to 3 pages of a PDF into one tall JPEG so it can sit in the evidence column */
  async function pdfToJpeg(bytes) {
    var lib = await loadPdfJs(), pdf = await lib.getDocument({ data: bytes.slice(0) }).promise, n = Math.min(pdf.numPages, 3), pages = [], W = 1100, H = 0;
    for (var i = 1; i <= n; i++) {
      var pg = await pdf.getPage(i), v0 = pg.getViewport({ scale: 1 }), sc = W / v0.width, v = pg.getViewport({ scale: sc });
      var cv = document.createElement('canvas'); cv.width = Math.round(v.width); cv.height = Math.round(v.height);
      var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
      await pg.render({ canvasContext: cx, viewport: v }).promise; pages.push(cv); H += cv.height + (i > 1 ? 10 : 0);
    }
    var out = document.createElement('canvas'); out.width = W; out.height = H; var ox = out.getContext('2d'); ox.fillStyle = '#fff'; ox.fillRect(0, 0, W, H);
    var y = 0; pages.forEach(function (cv, k) { ox.drawImage(cv, 0, y); y += cv.height + 10; });
    var blob = await new Promise(function (r) { out.toBlob(r, 'image/jpeg', 0.82); });
    return { bytes: new Uint8Array(await blob.arrayBuffer()), pages: pdf.numPages, shown: n, more: pdf.numPages > n };
  }
  async function addEvidencePages(doc, e) {
    var docs = GROUPS[e.group].docs.map(function (d) {
      var f = fileFor(e, d.k);
      if (!f) return { label: d.l, img: null, note: 'No file uploaded.' };
      return { label: d.l, f: f };
    });
    for (var i = 0; i < docs.length; i++) {
      var d = docs[i]; if (!d.f) continue;
      var c = await fetchFile(d.f);
      if (/jpe?g/i.test(c.mime) || /\.jpe?g$/i.test(c.name)) { try { d.img = doc.addJPEG(c.bytes); } catch (x) { d.img = null; d.note = 'This image could not be placed on the page. The original file is in the Evidence ZIP.'; } }
      else if (/pdf/i.test(c.mime) || /\.pdf$/i.test(c.name)) {
        try { var pj = await pdfToJpeg(c.bytes); d.img = doc.addJPEG(pj.bytes); if (pj.more) d.note = 'Showing the first ' + pj.shown + ' of ' + pj.pages + ' pages. The full PDF is in the Evidence ZIP.'; }
        catch (x) { d.img = null; d.note = 'This PDF could not be drawn here (' + (x && x.message || 'needs internet to load the PDF viewer') + '). The original is in the Evidence ZIP.'; }
      }
      else { d.img = null; d.note = 'This file type cannot be shown here. The original is in the Evidence ZIP.'; }
    }
    L.evidencePage(doc, { title: e.date + '  ' + e.item, lines: entryLines(e), docs: docs });
  }
  function stamp() { return todayISO(); }
  window.accRowPdf = async function (id) {
    var e = all().filter(function (x) { return x.id === id; })[0]; if (!e) return;
    try { msg('Preparing PDF…'); var doc = new L.Doc({ title: 'Evidence ' + e.date + ' ' + e.item }); await addEvidencePages(doc, e); await L.saveBlob(L.safeName(e.date + ' ' + e.item) + '.pdf', doc.blob()); msg('PDF ready'); }
    catch (x) { toast(x.message || String(x), true); }
  };
  window.accEvidencePdf = async function () {
    var list = inView(); if (!list.length) { toast('Nothing to download for this selection.', true); return; }
    try { await prefetch(list); var doc = new L.Doc({ title: 'Evidence ' + scopeLabel() });
      for (var i = 0; i < list.length; i++) { msg('Building page ' + (i + 1) + ' of ' + list.length + '…'); await addEvidencePages(doc, list[i]); }
      await L.saveBlob(L.safeName('Evidence ' + scopeLabel() + ' ' + (acc.from || 'all') + ' to ' + (acc.to || stamp())) + '.pdf', doc.blob()); msg('Evidence PDF ready'); }
    catch (x) { toast(x.message || String(x), true); }
  };
  function entryFolder(e) { return e.date.slice(0, 4) + '/' + L.safeName(GROUPS[e.group].label) + '/' + e.date + '_' + L.safeName(e.item); }
  function csvCell(v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  async function zipEntries(list, withCsv, extra) {
    await prefetch(list);
    var out = [], enc = new TextEncoder(), rows = [['Date', 'Item', 'Shop', 'Amount (RM)', 'Type', 'Tax category', 'Tax treatment', 'Reason', 'Folder']];
    list.forEach(function (e) {
      rows.push([e.date, e.item, e.vendor, (+e.amount).toFixed(2), GROUPS[e.group].label, e.taxCat, isDed(e) ? 'Tax-deductible' : 'Not deductible', e.reason, entryFolder(e)]);
      GROUPS[e.group].docs.forEach(function (d) {
        var f = fileFor(e, d.k); if (!f) return; var c = cache[f.id]; if (!c) return;
        var ext = (/pdf/i.test(c.mime) ? 'pdf' : 'jpg');
        out.push({ name: entryFolder(e) + '/' + L.safeName(d.l) + '.' + ext, data: c.bytes });
      });
    });
    if (extra) extra.slice().reverse().forEach(function (x) { out.unshift(x); });
    if (withCsv) out.unshift({ name: 'summary.csv', data: enc.encode('﻿' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n')) });
    return L.zip(out);
  }
  window.accEvidenceZip = async function () {
    var list = inView(); if (!list.length) { toast('Nothing to download for this selection.', true); return; }
    try { var z = await zipEntries(list, true); await L.saveBlob(L.safeName('Evidence ' + scopeLabel() + ' ' + (acc.from || 'all') + ' to ' + (acc.to || stamp())) + '.zip', z); msg('Evidence ZIP ready'); }
    catch (x) { toast(x.message || String(x), true); }
  };
  window.accRowFiles = async function (id) {
    var e = all().filter(function (x) { return x.id === id; })[0]; if (!e) return;
    try {
      msg('Getting files…'); var fl = files(e);
      if (fl.length === 1) { var c = await fetchFile(fl[0]); await L.saveBlob(L.safeName(e.date + ' ' + e.item) + (/pdf/i.test(c.mime) ? '.pdf' : '.jpg'), new Blob([c.bytes], { type: c.mime })); }
      else { var z = await zipEntries([e], false); await L.saveBlob(L.safeName(e.date + ' ' + e.item) + '.zip', z); }
    } catch (x) { toast(x.message || String(x), true); }
  };
  window.accDl = async function (id, label) {
    try { msg('Getting file…'); var f = { id: id }; var c = await fetchFile(f); await L.saveBlob(L.safeName(label || c.name) + (/pdf/i.test(c.mime) ? '.pdf' : '.jpg'), new Blob([c.bytes], { type: c.mime })); }
    catch (x) { toast(x.message || String(x), true); }
  };

  window.accReportPdf = function () {
    var list = inView(); if (!list.length) { toast('Nothing to download for this selection.', true); return; }
    var R = new L.Report({ title: 'Accounts report', subtitle: scopeLabel() + '  |  ' + range(), right: 'Generated ' + dmy(todayISO()), footer: 'Student Desk accounts' });
    var cols = [{ key: 'd', label: 'Date', w: 1.35 }, { key: 'i', label: 'Item', w: 3 }, { key: 'c', label: 'Tax category', w: 3 }, { key: 't', label: 'Treatment', w: 1.5 }, { key: 'a', label: 'Amount', w: 1.5, align: 'right' }, { key: 'e', label: 'Evidence', w: 1.3 }];
    var rows = [];
    function entryRow(e) { return { d: e.date, i: e.item + (e.vendor ? ' (' + e.vendor + ')' : ''), c: (acc.group === 'all' ? GROUPS[e.group].short + ': ' : '') + (e.taxCat || ''), t: isDed(e) ? 'Deductible' : 'Not deductible', a: rm(e.amount), e: evOk(e) ? 'Complete' : 'Missing' }; }
    byYear(list).forEach(function (y) {
      rows.push({ __type: 'group', label: y.year, right: rm(sum(y.items)) + (acc.group !== 'all' && GROUPS[acc.group].cap ? '  (limit ' + rm(GROUPS[acc.group].cap) + ')' : '') });
      if (acc.group === 'expense' || acc.group === 'all') {
        var d = y.items.filter(isDed), n = y.items.filter(function (e) { return !isDed(e); });
        if (d.length) { rows.push({ __type: 'group', label: '  Tax-deductible', right: rm(sum(d)) }); d.forEach(function (e) { rows.push(entryRow(e)); }); }
        if (n.length) { rows.push({ __type: 'group', label: '  Non-deductible', right: rm(sum(n)) }); n.forEach(function (e) { rows.push(entryRow(e)); }); }
      } else y.items.forEach(function (e) { rows.push(entryRow(e)); });
    });
    R.table(cols, rows, { size: 8.5 });
    // totals by tax category
    var cats = {}, order = []; list.forEach(function (e) { var k = (isDed(e) ? 'Deductible: ' : 'Not deductible: ') + (e.taxCat || GROUPS[e.group].label); if (!cats[k]) { cats[k] = { n: 0, v: 0 }; order.push(k); } cats[k].n++; cats[k].v += +e.amount; });
    R.space(6); R.heading('Totals by tax category', { size: 12 });
    var crow = order.sort().map(function (k) { return { c: k, n: String(cats[k].n), a: rm(cats[k].v) }; });
    crow.push({ c: 'Total', n: String(list.length), a: rm(sum(list)), __type: 'total' });
    R.table([{ key: 'c', label: 'Category', w: 6 }, { key: 'n', label: 'Entries', w: 1, align: 'right' }, { key: 'a', label: 'Amount', w: 2, align: 'right' }], crow, { size: 9 });
    R.para('Relief limits are the YA 2025 amounts. Receipts and statements must be kept for 7 years (sections 82 and 82A, Income Tax Act 1967). This report is a record aid and not tax advice.', { size: 8 });
    L.saveBlob(L.safeName('Accounts ' + scopeLabel() + ' ' + (acc.from || 'all') + ' to ' + (acc.to || stamp())) + '.pdf', R.finish().blob()); msg('Report PDF ready');
  };

  /* ---------- add / edit form ---------- */
  var draft = null;
  function newDraft(group) { return { id: '', group: group, files: {}, uploaded: [], saved: false, reasonTouched: false, readDone: false }; }
  window.accForm = function (id, group) {
    var e = id ? all().filter(function (x) { return x.id === id; })[0] : null;
    if (!e) { id = ''; }
    draft = newDraft(e ? e.group : (group || (acc.group !== 'all' ? acc.group : 'expense')));
    if (e) { draft.id = id; files(e).forEach(function (f) { draft.files[f.kind] = f; }); draft.reasonTouched = true; }
    var d = e || { date: '', item: '', vendor: '', amount: '', taxCat: '', note: '', reason: '', missing: '' };
    var h = '<div><label>Category</label><select id="aG" onchange="accGroupChange()">' + ORDER.map(function (g) { return '<option value="' + g + '"' + (g === draft.group ? ' selected' : '') + '>' + GROUPS[g].label + '</option>'; }).join('') + '</select></div>'
      + '<div id="aSlots"></div>'
      + '<div id="aRead" class="hint" style="display:none"></div>'
      + '<div class="row2"><div><label>Purchase date</label><input id="aD" type="date" value="' + esc(d.date) + '" onchange="accDedRefresh()"><div class="hint">Saved as YYYY-MM-DD.</div></div><div><label>Amount (RM)</label><input id="aA" type="number" step="0.01" min="0" inputmode="decimal" value="' + esc(d.amount) + '"></div></div>'
      + '<div><label>Item purchased</label><input id="aI" value="' + esc(d.item) + '" oninput="accSuggest()" placeholder="What was bought"></div>'
      + '<div><label>Shop / issuer</label><input id="aV" value="' + esc(d.vendor) + '"></div>'
      + '<div id="aCatBox"></div>'
      + '<div id="aDedBox"></div>'
      + '<div><label>Note (optional)</label><input id="aN" value="' + esc(d.note) + '"></div>'
      + '<label class="chk"><input type="checkbox" id="aM"' + (d.missing ? ' checked' : '') + '> Save without all evidence for now (it will be flagged as missing)</label>';
    openDrawer(e ? 'Edit entry' : 'Add entry', h,
      (e ? '<button class="btn dng" onclick="accDelete(\'' + id + '\')">Delete</button><span style="flex:1"></span>' : '') + '<button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn pri" id="aSave" onclick="accSave()">Save</button>');
    draft.initCat = e ? e.taxCat : ''; draft.initReason = e ? e.reason : ''; draft.dedManual = e ? (+e.dedManual === 1) : false; draft.dedVal = e ? isDed(e) : null;
    $('dbody').scrollTop = 0;
    drawSlots(); drawCat(draft.initCat, draft.initReason);
  };
  window.accOpen = function (id) { accForm(id); };
  window.accGroupChange = function () { draft.group = $('aG').value; draft.files = draft.files || {}; drawSlots(); drawCat('', ''); };
  function slotHtml(d) {
    var f = draft.files[d.k], busy = draft.busy === d.k;
    var req = '<span class="sub"> (required)</span>';
    if (busy) return '<div class="card" style="padding:12px"><b>' + d.l + '</b><div class="sub">Uploading…</div></div>';
    if (f) return '<div class="card" style="padding:12px;display:grid;gap:8px"><b>' + d.l + ' <span class="badge b-g">Attached</span></b><div class="sub" style="word-break:break-all">' + esc(f.name) + '</div><div class="tb"><button class="btn sm" onclick="accDl(\'' + f.id + '\',\'' + esc(d.l) + '\')">Download</button><label class="btn sm" style="margin:0;cursor:pointer">Replace<input type="file" accept="image/*,application/pdf" style="display:none" onchange="accPick(\'' + d.k + '\',this)"></label><button class="btn sm dng" onclick="accUnattach(\'' + d.k + '\')">Remove</button></div></div>';
    return '<div class="card" style="padding:12px;display:grid;gap:8px"><b>' + d.l + req + '</b><input type="file" accept="image/*,application/pdf" onchange="accPick(\'' + d.k + '\',this)"><div class="hint">Take a photo or choose a file (photo or PDF). Keep the whole page in view so every detail can be read.</div></div>';
  }
  function drawSlots() {
    var g = GROUPS[draft.group];
    $('aSlots').innerHTML = '<div style="display:grid;gap:10px">' + g.docs.map(slotHtml).join('') + '</div>' + (g.note ? '<div class="hint" style="margin-top:6px">' + esc(g.note) + '</div>' : '');
  }
  function drawCat(cur, reason) {
    var g = GROUPS[draft.group], h = '';
    if (draft.group === 'expense') {
      h = '<div><label>Tax category</label><select id="aC" onchange="accCatChange()"><option value="">Choose…</option><optgroup label="Tax-deductible">' + TAXCATS.filter(function (c) { return c.ded; }).sort(function (x, y) { return x.label.localeCompare(y.label); }).map(function (c) { return '<option value="' + c.id + '"' + (c.label === cur ? ' selected' : '') + '>' + esc(c.label) + '</option>'; }).join('')
        + '</optgroup><optgroup label="Not deductible">' + TAXCATS.filter(function (c) { return !c.ded; }).sort(function (x, y) { return x.label.localeCompare(y.label); }).map(function (c) { return '<option value="' + c.id + '"' + (c.label === cur ? ' selected' : '') + '>' + esc(c.label) + '</option>'; }).join('') + '</optgroup></select><div id="aTreat" style="margin-top:6px"></div></div>'
        + '<div><label for="aR">Why this category</label><textarea id="aR" rows="2" style="min-height:44px;resize:none;overflow:hidden;white-space:pre-wrap;overflow-wrap:anywhere" oninput="accReasonTouched()">' + esc(reason) + '</textarea></div>';   // wraps and grows with the text (was a one-line box that scrolled sideways)
    } else if (g.taxCats) {
      h = '<div><label>Type</label><select id="aC">' + g.taxCats.map(function (c) { return '<option' + (c === cur ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div>';
    } else h = '<div class="hint">Category: <b>' + esc(g.taxCat) + '</b></div>';
    $('aCatBox').innerHTML = h; accFitR(); treat(); drawDed();
  }
  function curTaxCat() { var g = GROUPS[draft.group]; if (draft.group === 'expense') { var c = catById(($('aC') || {}).value); return c ? c.label : ''; } return g.taxCats ? (($('aC') || {}).value || '') : g.taxCat; }
  function drawDed() {
    var box = $('aDedBox'); if (!box || !draft) return;
    var def = defaultDed(draft.group, $('aD') ? $('aD').value : '', curTaxCat());
    var on = draft.dedManual && draft.dedVal !== null ? draft.dedVal : def;
    box.innerHTML = '<label class="chk"><input type="checkbox" id="aDed" ' + (on ? 'checked' : '') + ' onchange="accDedTouch()"> Tax-deductible / claimable</label><div class="hint" id="aDedH">Default: <b>' + (def ? 'Yes' : 'No') + '</b>. ' + esc(dedWhy(draft.group, $('aD') ? $('aD').value : '', curTaxCat())) + (draft.dedManual && on !== def ? ' <b>You changed this from the default.</b>' : '') + ' Tick or untick if this is wrong.</div>';
  }
  window.accDedRefresh = function () { drawDed(); };
  window.accDedTouch = function () { draft.dedManual = true; draft.dedVal = $('aDed').checked; drawDed(); };
  window.accReasonTouched = function () { if (draft) draft.reasonTouched = true; accFitR(); };
  /* "Why this category" box: as tall as its text, so nothing scrolls sideways */
  window.accFitR = function () { var t = $('aR'); if (!t || t.tagName !== 'TEXTAREA') return; t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; };
  function treat() { drawDed(); var el = $('aTreat'), c = $('aC'); if (!el || !c) return; var cat = catById(c.value); el.innerHTML = cat ? '<span class="badge ' + (cat.ded ? 'b-g' : 'b-r') + '">' + (cat.ded ? 'Tax-deductible' : 'Not deductible') + '</span>' : '<span class="sub">Pick a category to see the tax treatment.</span>'; }
  window.accCatChange = function () { var cat = catById($('aC').value); if (cat && !draft.reasonTouched && $('aR')) $('aR').value = cat.why; accFitR(); treat(); };
  window.accSuggest = function () { if (draft.group !== 'expense') return; var c = $('aC'); if (!c || c.value) return; var s = suggestCat($('aI').value + ' ' + $('aV').value); if (s) { c.value = s; accCatChange(); } };

  async function readFileBytes(file) {
    if (file.size > 25 * 1024 * 1024) throw new Error('That file is too large (limit 25 MB).');
    var isPdf = /pdf/i.test(file.type) || /\.pdf$/i.test(file.name);
    if (isPdf) { if (file.size > 8 * 1024 * 1024) throw new Error('That PDF is over 8 MB. Please use a smaller file or a photo.'); return { bytes: new Uint8Array(await file.arrayBuffer()), mime: 'application/pdf', ext: 'pdf' }; }
    try { var j = await L.toJpeg(file, 1400, 0.75); return { bytes: j.bytes, mime: 'image/jpeg', ext: 'jpg' }; }
    catch (x) { throw new Error('This image could not be opened. Please use a JPG or PNG photo, or a PDF.'); }
  }
  window.accReadBytes = readFileBytes; window.accFetch = fetchFile;
  window.accPick = async function (k, input) {
    var file = input.files && input.files[0]; if (!file) return;
    try {
      draft.busy = k; drawSlots();
      var r = await readFileBytes(file), g = GROUPS[draft.group], slot = g.docs.filter(function (d) { return d.k === k; })[0];
      var b64 = L.bytesToB64(r.bytes);
      if (S.geminiReady && !draft.readDone && (k === 'receipt' || k === 'statement') && (r.mime === 'image/jpeg' || r.mime === 'application/pdf')) {   // read it at the same time as it uploads, from a small copy
        draft.readDone = true;
        if (r.mime === 'application/pdf') readReceipt(b64, r.mime);
        else L.toJpeg(file, 1000, 0.7).then(function (sm) { readReceipt(L.bytesToB64(sm.bytes), 'image/jpeg'); }).catch(function () { readReceipt(b64, r.mime); });
      }
      var j = await post('uploadFile', { name: L.safeName(draft.group + '_' + k + '_' + (file.name || 'file').replace(/\.[^.]+$/, '')) + '.' + r.ext, mime: r.mime, kind: k, b64: b64 });
      var rec = j.result; rec.kind = k; cache[rec.id] = { bytes: r.bytes, mime: r.mime, name: rec.name };
      var old = draft.files[k]; if (old) dropFile(old);
      draft.files[k] = rec; draft.uploaded.push(rec.id); draft.busy = null; drawSlots();
    } catch (x) { draft.busy = null; drawSlots(); toast(x.message || String(x), true); }
  };
  function dropFile(f) { var i = draft.uploaded.indexOf(f.id); if (i >= 0) { draft.uploaded.splice(i, 1); post('discardFile', { id: f.id }).catch(function () {}); } }
  window.accUnattach = function (k) { var f = draft.files[k]; if (f) { dropFile(f); delete draft.files[k]; drawSlots(); } };
  async function readReceipt(b64, mime) {
    var box = $('aRead'), d0 = draft, key = 'rcpt:' + (d0.tk = d0.tk || uid());
    box.style.display = 'block'; box.style.color = ''; box.textContent = ''; box.setAttribute('data-sdtask', key);   // sdTask (v38.js) keeps "Reading the receipt…", retries and Try again here and in Pending events
    var again = function () { if (draft !== d0 || !$('aRead')) { sdTask.dismiss(key); toast('The entry was closed, so the receipt cannot be read into it. Attach the receipt again.', true); return; } readReceipt(b64, mime); };
    try {
      var j = await sdTask.exec(key, { title: 'Reading receipt', where: 'Accounts · ' + (d0.id ? 'Edit entry' : 'Add entry'), action: 'Reading the receipt…',
        open: function () { if (draft === d0 && $('aRead')) $('aRead').scrollIntoView({ block: 'center' }); else go('accounts'); } },
        function () { return post('readReceipt', { b64: b64, mime: mime, cats: catListText() }, 180000); }, again), r = j.result || {};   // the receipt models can take a minute (and a second model when the sums do not add up)
      if (draft !== d0 || !$('aRead')) return;   // the entry was closed while the receipt was read
      box = $('aRead'); box.removeAttribute('data-sdtask');
      if (/^\d{4}-\d{2}-\d{2}$/.test(r.date || '') && !$('aD').value) $('aD').value = r.date;
      if (r.item && !$('aI').value) $('aI').value = r.item;
      if (r.vendor && !$('aV').value) $('aV').value = r.vendor;
      if (+r.amount > 0 && !$('aA').value) $('aA').value = r2(+r.amount);
      if (draft.group === 'expense' && $('aC') && !$('aC').value && catById(r.category)) { $('aC').value = r.category; draft.reasonTouched = false; accCatChange(); if (r.reason && $('aR')) { $('aR').value = r.reason; accFitR(); } }
      /* newer Apps Script (GeminiStructured.gs): document details go into Note, and sums or currency that look wrong are flagged */
      var DT = { retail_receipt: 'Receipt', tax_invoice: 'SST invoice', invoice: 'Invoice', bank_transfer: 'Bank transfer', ewallet_transfer: 'e-wallet transfer' };
      var money = function (v) { return 'RM' + r2(+v).toFixed(2); };
      var nt = [DT[r.document_type] ? DT[r.document_type] + (r.reference ? ' ' + r.reference : '') : (r.reference || ''), r.payment_method || '', +r.tax_amount > 0 ? 'Tax ' + money(r.tax_amount) : '', +r.service_charge > 0 ? 'Service charge ' + money(r.service_charge) : '', +r.discount > 0 ? 'Discount ' + money(r.discount) : ''].filter(Boolean).join(' · ');
      if (nt && $('aN') && !$('aN').value) $('aN').value = nt.slice(0, 200);
      var warn = [];
      if (r.math_verified === false) warn.push('The amounts on the receipt do not add up, so check the total.');
      if (r.currency && r.currency !== 'MYR') warn.push('The receipt is in ' + r.currency + ', not RM. Enter the amount you paid in RM.');
      if (r.notes) warn.push(r.notes);
      box.textContent = 'Details were read from the receipt. Please check the date, item, amount and category before saving.' + (warn.length ? ' ' + warn.join(' ') : '');
      if (warn.length) box.style.color = 'var(--red)'; else box.style.color = '';
    } catch (x) { /* the failed status, with the reason and Try again, stays in the box (sdTask) and in Pending events */ }
  }
  window.accSave = function () {
    var g = GROUPS[draft.group], date = $('aD').value, item = $('aI').value.trim(), amt = +$('aA').value, missing = $('aM').checked;
    if (draft.busy) { formErr('aSlots', 'Wait for the upload to finish, then press Save again.'); return; }
    var lacking = g.docs.filter(function (d) { return !draft.files[d.k]; });
    if (!formCheck([   // every missing field at once (form checks in index.html)
      ['aSlots', lacking.length && !missing, 'Please attach: ' + lacking.map(function (d) { return d.l; }).join(', ') + '. Or tick “Save without all evidence”.'],
      ['aD', !/^\d{4}-\d{2}-\d{2}$/.test(date), 'Enter the purchase date.'],
      ['aI', !item, 'Enter what was purchased.'],
      ['aA', !(amt > 0), 'Enter the amount.']
    ])) return;
    var p = { id: draft.id || undefined, group: draft.group, date: date, item: item, vendor: $('aV').value, amount: amt, note: $('aN').value, missing: lacking.length > 0,
      files: Object.keys(draft.files).map(function (k) { return draft.files[k]; }) };
    if (draft.group === 'expense') {
      var cat = catById($('aC').value); if (!cat) { toast('Choose the tax category.', true); return; }
      p.taxCat = cat.label; p.reason = $('aR').value.replace(/\s*\n\s*/g, ' ').trim();
    } else { p.taxCat = g.taxCats ? $('aC').value : g.taxCat; p.reason = ''; }
    var dv = $('aDed').checked; p.deductible = dv ? 1 : 0; p.dedManual = dv !== defaultDed(p.group, p.date, p.taxCat) ? 1 : '';
    p.id = p.id || uid();   // shows at once; the sheet is updated in the background
    var rec = { id: p.id, date: p.date, item: p.item, vendor: p.vendor || '', amount: Math.round(p.amount * 100) / 100, group: p.group, taxCat: p.taxCat || '', deductible: p.deductible, dedManual: p.dedManual, reason: p.reason || '', note: p.note || '', files: JSON.stringify(p.files), missing: p.missing ? 1 : '' };
    S.expenses = (S.expenses || []).filter(function (x) { return x.id !== rec.id; }); S.expenses.push(rec);
    op('saveExpense', p); stash(); try { window.evTidy(expPlan(rec)); } catch (x) { } draft.saved = true; draft = null; closeDrawer(); toast('Saved'); render();
  };
  window.accDelete = async function (id) {
    var ok = await confirmBox('Delete this entry?', '<p>The entry and its stored receipt files will be deleted. Files go to the Google Drive bin.</p>', 'Delete');
    if (!ok) return; draft = null; S.expenses = (S.expenses || []).filter(function (x) { return x.id !== id; }); op('deleteExpense', { id: id }); stash(); closeDrawer(); toast('Deleted'); render();
  };
  // closing the form without saving removes files that were uploaded during this session
  var _close = window.closeDrawer;
  window.closeDrawer = function () {
    if (draft && !draft.saved && draft.uploaded.length) { draft.uploaded.forEach(function (id) { post('discardFile', { id: id }).catch(function () {}); }); }
    if (draft && draft.tk && window.sdTask) sdTask.dismiss('rcpt:' + draft.tk);   // the receipt can only be read into the open entry
    draft = null; _close();
  };

  /* ---------- Payment Summary (dashboard button) ---------- */
  function endOfMonth(y, m) { return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); }
  function periodPicker(title, okText, cb) {
    var cur = ui.month || todayISO().slice(0, 7), ys = {}; ys[todayISO().slice(0, 4)] = 1; S.lessons.forEach(function (l) { ys[String(l.date).slice(0, 4)] = 1; }); all().forEach(function (e) { ys[e.date.slice(0, 4)] = 1; });
    var yopt = Object.keys(ys).sort().reverse().map(function (y) { return '<option' + (y === cur.slice(0, 4) ? ' selected' : '') + '>' + y + '</option>'; }).join('');
    var mopt = '<option value="">Whole year</option>' + MONTHS.map(function (n, i) { return '<option value="' + (i + 1) + '"' + (+cur.slice(5) === i + 1 ? ' selected' : '') + '>' + n + '</option>'; }).join('');
    confirmBox(title, '<div style="display:grid;gap:12px"><div class="row2"><div><label>Year</label><select id="psY">' + yopt + '</select></div><div><label>Month</label><select id="psM">' + mopt + '</select></div></div>'
      + '<div><label>Dates (optional)</label><div class="row2"><input type="date" id="psF" aria-label="From date"><input type="date" id="psT" aria-label="To date"></div><div class="hint">Pick dates to override the year and month. Leave a side empty to use the start or end of the chosen month or year.</div></div></div>', okText)
      .then(function (ok) {
        if (!ok) return;
        var y = +$('psY').value, m = $('psM').value, f = $('psF').value, t = $('psT').value;
        var from = m ? y + '-' + ('0' + m).slice(-2) + '-01' : y + '-01-01', to = m ? endOfMonth(y, +m) : y + '-12-31';
        if (f) from = f; if (t) to = t;
        if (to < from) { toast('The end date must be on or after the start date.', true); return; }
        cb(from, to);
      });
  }
  window.paySummary = function () { periodPicker('Payment summary', 'Download PDF', buildPaySummary); };
  window.finStatement = function () { periodPicker('Financial statement', 'Download PDF', buildFinStatement); };
  function buildFinStatement(from, to) {
    var months = [], d = from.slice(0, 7), end = to.slice(0, 7);
    while (d <= end) { months.push(d); var p = d.split('-'); d = new Date(Date.UTC(+p[0], +p[1], 1)).toISOString().slice(0, 7); }
    var inc = [], billed = 0, paid = 0;
    months.forEach(function (m) { var ls = lines(m, from, to), b = 0, pd = 0; ls.forEach(function (l) { b += l.amount; if (l.paid) pd += l.amount; }); if (ls.length) { inc.push({ m: m, b: r2(b), p: r2(pd) }); billed += b; paid += pd; } });
    billed = r2(billed); paid = r2(paid);
    var ex = all().filter(function (e) { return e.date >= from && e.date <= to; });
    var BIZ = ['expense', 'ai'], REL = ['sports', 'lifestyle', 'insurance', 'epf', 'prs'];
    var biz = ex.filter(function (e) { return BIZ.indexOf(e.group) >= 0 && isDed(e); }), non = ex.filter(function (e) { return e.group === 'expense' && !isDed(e); });
    var bizTot = sum(biz), net = r2(billed - bizTot), cash = r2(paid - bizTot);
    var R = new L.Report({ title: 'Financial Statement', subtitle: 'Period: ' + dmy(from) + ' to ' + dmy(to), right: 'Generated ' + dmy(todayISO()), footer: 'Student Desk financial statement' });
    R.heading('Income (tuition fees)', { size: 12 });
    var irows = inc.map(function (x) { return { a: monthLabel(x.m), b: rm(x.b), c: rm(x.p), d: rm(x.b - x.p) }; });
    if (!irows.length) irows.push({ a: 'No billable lessons in this period', b: '', c: '', d: '' });
    irows.push({ a: 'Total income', b: rm(billed), c: rm(paid), d: rm(r2(billed - paid)), __type: 'total' });
    R.table([{ key: 'a', label: 'Month', w: 3 }, { key: 'b', label: 'Billed', w: 2, align: 'right' }, { key: 'c', label: 'Received', w: 2, align: 'right' }, { key: 'd', label: 'Outstanding', w: 2, align: 'right' }], irows, { size: 9.5 });
    R.heading('Business expenses (tax-deductible)', { size: 12 });
    var cats = {}, order = []; biz.forEach(function (e) { var k = e.taxCat || GROUPS[e.group].label; if (!cats[k]) { cats[k] = { n: 0, v: 0 }; order.push(k); } cats[k].n++; cats[k].v += +e.amount; });
    var erows = order.sort().map(function (k) { return { a: k, n: String(cats[k].n), b: rm(cats[k].v) }; });
    if (!erows.length) erows.push({ a: 'No business expenses in this period', n: '', b: '' });
    erows.push({ a: 'Total business expenses', n: String(biz.length), b: rm(bizTot), __type: 'total' });
    R.table([{ key: 'a', label: 'Category', w: 6 }, { key: 'n', label: 'Entries', w: 1, align: 'right' }, { key: 'b', label: 'Amount', w: 2, align: 'right' }], erows, { size: 9.5 });
    R.heading('Result', { size: 12 });
    R.table([{ key: 'a', label: 'Item', w: 5 }, { key: 'b', label: 'Amount', w: 2, align: 'right' }], [
      { a: 'Income billed', b: rm(billed) }, { a: 'Less business expenses', b: rm(bizTot) }, { a: 'Net business profit (billed basis)', b: rm(net), __type: 'total' },
      { a: 'Net cash result (received less expenses)', b: rm(cash) }
    ], { size: 9.5 });
    var rel = REL.map(function (g) { var it = ex.filter(function (e) { return e.group === g; }); return it.length ? { a: GROUPS[g].label, n: String(it.length), b: rm(sum(it)), c: GROUPS[g].cap ? rm(GROUPS[g].cap) + ' a year' : '-' } : null; }).filter(Boolean);
    if (rel.length) { R.heading('Tax reliefs recorded (not business expenses)', { size: 12 }); R.table([{ key: 'a', label: 'Relief', w: 4 }, { key: 'n', label: 'Entries', w: 1, align: 'right' }, { key: 'b', label: 'Amount', w: 2, align: 'right' }, { key: 'c', label: 'Limit', w: 2, align: 'right' }], rel, { size: 9.5 }); }
    if (non.length) R.para('Non-deductible personal spending recorded in this period: ' + rm(sum(non)) + ' across ' + non.length + (non.length === 1 ? ' entry' : ' entries') + '. It is not included above.', { size: 9 });
    var miss = ex.filter(function (e) { return !evOk(e); }).length;
    if (miss) R.para(miss + (miss === 1 ? ' entry in this period is' : ' entries in this period are') + ' still missing evidence. Complete them under Accounts.', { size: 9 });
    R.para('Prepared from the records in Student Desk. Relief limits are not applied here. This statement is a record aid and not tax advice.', { size: 8 });
    L.saveBlob('Financial Statement ' + from + ' to ' + to + '.pdf', R.finish().blob()); toast('Financial Statement ready');
  }
  window.pendingEvidence = function () {
    return all().filter(function (e) { return !evOk(e); }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }).map(function (e) {
      return { id: e.id, item: e.item, amount: e.amount, date: e.date, missing: GROUPS[e.group].docs.filter(function (d) { return !fileFor(e, d.k); }).map(function (d) { return d.l; }) };
    });
  };
  var _bill = PAGES.billing;
  PAGES.billing = function () { return _bill().replace('<h1>Billing</h1>', '<h1>Billing</h1><button class="btn dark" onclick="paySummary()">Payment Summary</button>'); };
  function buildPaySummary(from, to) {
    var months = [], d = from.slice(0, 7), end = to.slice(0, 7);
    while (d <= end) { months.push(d); var p = d.split('-'); d = new Date(Date.UTC(+p[0], +p[1], 1)).toISOString().slice(0, 7); }
    var data = months.map(function (m) { return { m: m, ls: lines(m, from, to) }; }).filter(function (x) { return x.ls.length; });
    if (!data.length) { toast('There are no billable lessons in that period.', true); return; }
    var billed = 0, paid = 0, hours = 0, per = {};
    data.forEach(function (x) { x.ls.forEach(function (l) { billed += l.amount; hours += l.hours; if (l.paid) paid += l.amount; else { var o = per[l.st.id] || (per[l.st.id] = { st: l.st, v: 0 }); o.v += l.amount; } }); });
    billed = r2(billed); paid = r2(paid); hours = r2(hours);
    var R = new L.Report({ title: 'Payment Summary', subtitle: 'Period: ' + dmy(from) + ' to ' + dmy(to), right: 'Generated ' + dmy(todayISO()), footer: 'Student Desk payment summary' });
    R.heading('Overview', { size: 12 });
    R.table([{ key: 'a', label: 'Item', w: 4 }, { key: 'b', label: 'Amount', w: 2, align: 'right' }], [
      { a: 'Total billed', b: rm(billed) }, { a: 'Paid', b: rm(paid) }, { a: 'Unpaid', b: rm(billed - paid) }, { a: 'Billable hours', b: String(hours) }
    ], { size: 9.5 });
    R.heading('Fees by month', { size: 12 });
    var rows = [];
    data.forEach(function (x) {
      rows.push({ __type: 'group', label: monthLabel(x.m), right: rm(x.ls.reduce(function (a, l) { return a + l.amount; }, 0)) });
      x.ls.forEach(function (l) { rows.push({ s: l.st.name + (l.st.level ? ' (' + l.st.level + ')' : ''), h: String(l.hours), dt: l.dates.join(', '), a: rm(l.amount), p: l.paid ? 'Paid' : 'Unpaid' }); });
    });
    R.table([{ key: 's', label: 'Student', w: 3 }, { key: 'h', label: 'Hours', w: 1, align: 'right' }, { key: 'dt', label: 'Dates (DD/MM)', w: 4 }, { key: 'a', label: 'Amount', w: 1.7, align: 'right' }, { key: 'p', label: 'Status', w: 1.2 }], rows, { size: 9 });
    var ou = Object.keys(per).map(function (k) { return per[k]; }).sort(function (a, b) { return b.v - a.v; });
    R.heading('Outstanding in this period', { size: 12 });
    if (ou.length) { var orows = ou.map(function (o) { return { s: o.st.name + (o.st.level ? ' (' + o.st.level + ')' : ''), a: rm(o.v) }; }); orows.push({ s: 'Total outstanding', a: rm(billed - paid), __type: 'total' }); R.table([{ key: 's', label: 'Student', w: 5 }, { key: 'a', label: 'Unpaid', w: 2, align: 'right' }], orows, { size: 9.5 }); }
    else R.para('Everything in this period is paid.');
    L.saveBlob('Payment Summary ' + from + ' to ' + to + '.pdf', R.finish().blob()); toast('Payment Summary ready');
  }

  /* ---------- Settings: optional receipt reader ---------- */
  var _s = PAGES.settings;
  window.refreshApp = function () {
    var done = function () { location.reload(); };
    var jobs = [];
    if (window.caches) jobs.push(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }));
    if (navigator.serviceWorker) jobs.push(navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); }));
    Promise.all(jobs).then(done, done);
  };
  PAGES.settings = function () {
    return '<div class="card" style="max-width:640px;margin-bottom:12px;display:grid;gap:8px"><strong>App version</strong><div class="sub">This copy is version ' + ((document.querySelector('script[src^="lib.js"]') || {}).src || '').replace(/^.*[?&]v=(\d+).*$/, '$1') + '. If a change you were told about is missing, press the button below. A new version can take a few minutes to appear after it is published.</div><div><button class="btn" onclick="refreshApp()">Load latest version</button></div></div>' + _s() + '<div class="card" style="max-width:640px;margin-top:12px;display:grid;gap:10px"><strong>Free AI (optional)</strong>'
      + '<div class="sub">Paste a free API key. The app recognises it: a Gemini key (starts with AQ. or AIza) reads receipt photos, PDFs and WhatsApp messages; a Groq key (starts with gsk_) is a backup for WhatsApp messages only, used when Gemini fails. Photos and PDFs only ever go to Gemini. Keys stay private inside your Apps Script.</div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">'
      + (S.geminiReady ? '<span class="badge b-g">Gemini: ' + esc(S.llmModel || 'saved') + '</span><button class="btn sm dng" onclick="saveClaudeKey(true,\'gemini\')">Remove</button>' : '<span class="badge b-m">Gemini: not set</span>')
      + (S.groqReady ? '<span class="badge b-g">Groq: ' + esc(S.groqModel || 'saved') + '</span><button class="btn sm dng" onclick="saveClaudeKey(true,\'groq\')">Remove</button>' : '<span class="badge b-m">Groq: not set</span>') + '</div>'
      + '<div class="tb"><input type="password" id="ckey" aria-label="Gemini or Groq API key" placeholder="Paste a Gemini or Groq API key" autocomplete="off" style="flex:1;min-width:220px"><button class="btn" onclick="saveAiKey()">Save</button></div>'
      + '<details><summary class="sub" style="cursor:pointer">Models (change only if a model stops working)</summary><div class="row2" style="margin-top:8px"><div><label for="llmM">Gemini model</label><input id="llmM" value="' + esc(S.llmModel || 'gemini-flash-latest') + '"></div><div><label for="grM">Groq model</label><input id="grM" value="' + esc(S.groqModel || 'llama-3.3-70b-versatile') + '"></div></div>'
      + '<div style="margin-top:8px"><label for="llmB">Gemini service address</label><input id="llmB" value="' + esc(S.llmBase || 'https://generativelanguage.googleapis.com/v1beta/openai') + '"></div><div class="hint">To change a model, edit it and press Save with the key box empty.</div></details>'
      + '<div class="hint">Receipts and payment proofs are stored in the “Student Desk Evidence” folder in your Google Drive.</div></div>';
  };
  function saveSlot(slot, key, keep) {
    var gq = slot === 'groq', bs = gq ? '' : (($('llmB') || {}).value || ''), md = ((gq ? ($('grM') || {}).value : ($('llmM') || {}).value) || '').trim() || (gq ? 'llama-3.3-70b-versatile' : 'gemini-flash-latest');
    return post('setLlm', { slot: slot, key: key, keep: keep, base: bs, model: md }).then(function (j) {
      var ok = !!(j.result && j.result.ready);
      if (gq) { S.groqReady = ok; S.groqModel = ok ? md : ''; } else { S.geminiReady = ok; S.llmModel = ok ? md : ''; S.llmBase = ok ? (bs || 'https://generativelanguage.googleapis.com/v1beta/openai') : ''; }
      S.claudeReady = !!(S.geminiReady || S.groqReady); return ok;
    });
  }
  /* one key box: the key's first letters say which service it is */
  window.saveAiKey = function () {
    var k = ($('ckey').value || '').trim(), jobs;
    if (k) {
      var slot = /^gsk_/.test(k) ? 'groq' : 'gemini';   // Groq keys start with gsk_; anything else is treated as a Gemini key (they start with AQ. or AIza)
      jobs = [saveSlot(slot, k, false)];
    } else {
      jobs = []; if (S.geminiReady) jobs.push(saveSlot('gemini', '', true)); if (S.groqReady) jobs.push(saveSlot('groq', '', true));
      if (!jobs.length) { toast('Paste a key first.', true); return; }
    }
    busy(true); Promise.all(jobs).then(function () { busy(false); stash(); toast('Saved'); render(); }, function (e) { busy(false, true); toast(e.message || String(e), true); });
  };
  window.saveClaudeKey = function (remove, slot) {
    busy(true); saveSlot(slot, '', false).then(function () { busy(false); stash(); toast('Removed'); render(); }, function (e) { busy(false, true); toast(e.message || String(e), true); });
  };

  /* ---------- Monthly report (per student) ---------- */
  function prevMonth(m) { var p = m.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 2, 1)).toISOString().slice(0, 7); }
  function reportDueMonth() {
    var t = todayISO(), last = new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7), 0)).getUTCDate();
    if (+t.slice(8) === last) return t.slice(0, 7);        // last day of the month
    if (+t.slice(8) <= 10) return prevMonth(t.slice(0, 7)); // first days of the next month
    return '';
  }
  function repDone(m) { try { return localStorage.getItem('sd_rep_' + m) === '1'; } catch (e) { return false; } }
  function dueYear() {
    var t = todayISO(); if (t.slice(5) === '12-31') return t.slice(0, 4);
    if (t.slice(5, 7) === '01' && +t.slice(8) <= 10) return String(+t.slice(0, 4) - 1);
    return '';
  }
  window.reportBanner = function () {
    var out = '', m = reportDueMonth(), y = dueYear();
    if (m && !repDone(m) && S.lessons.length) out += '<div class="repbar"><strong>' + MONTHS[+m.slice(5) - 1] + ' report is ready</strong><span class="sub" style="margin-right:auto;font-size:14px">Every student: classes attended, added and cancelled, hourly rate and total billed.</span>'
      + '<button class="btn dark" onclick="monthReport(\'' + m + '\')">Download PDF</button><button class="btn sm" onclick="repDismiss(\'' + m + '\')">Dismiss</button></div>';
    if (y && !repDone('Y' + y) && S.lessons.length) out += '<div class="repbar"><strong>' + y + ' yearly report is ready</strong><span class="sub" style="margin-right:auto;font-size:14px">The whole year for every student, month by month.</span>'
      + '<button class="btn dark" onclick="buildSummary(\'' + y + '-01\',\'' + y + '-12\',\'\')">Download PDF</button><button class="btn sm" onclick="repDismiss(\'Y' + y + '\')">Dismiss</button></div>';
    return out;
  };
  window.repDismiss = function (m) { try { localStorage.setItem('sd_rep_' + m, '1'); } catch (e) {} render(); };

  /* ---------- Summary report: any months / years, all students or one ---------- */
  function monthsBetween(a, b) {
    var out = [], y = +a.slice(0, 4), m = +a.slice(5), ey = +b.slice(0, 4), em = +b.slice(5);
    while ((y < ey || (y === ey && m <= em)) && out.length < 120) { out.push(y + '-' + ('0' + m).slice(-2)); if (++m > 12) { m = 1; y++; } }
    return out;
  }
  function yearsAvail() {
    var ys = {}, ty = +todayISO().slice(0, 4); ys[ty] = 1; ys[ty - 1] = 1;
    S.lessons.forEach(function (l) { var y = +String(l.date).slice(0, 4); if (y) ys[y] = 1; });
    return Object.keys(ys).map(Number).sort();
  }
  function monthSel(id, v) { return '<select id="' + id + '">' + MONTHS.map(function (n, i) { return '<option value="' + (i + 1) + '"' + (i + 1 === +v ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select>'; }
  function yearSel(id, v) { return '<select id="' + id + '">' + yearsAvail().map(function (y) { return '<option' + (y === +v ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>'; }
  window.srPreset = function (k) {
    var t = todayISO(), y = +t.slice(0, 4), m = +t.slice(5, 7), p = m === 1 ? [y - 1, 12] : [y, m - 1], r;
    r = k === 'tm' ? [y, m, y, m] : k === 'lm' ? [p[0], p[1], p[0], p[1]] : k === 'ty' ? [y, 1, y, 12] : [y - 1, 1, y - 1, 12];
    $('srFm').value = r[1]; $('srFy').value = r[0]; $('srTm').value = r[3]; $('srTy').value = r[2];
  };
  window.summaryReport = function (m0) {
    var def = m0 || reportDueMonth() || ui.month, y = def.slice(0, 4), m = def.slice(5);
    var stu = S.students.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + '</option>'; }).join('');
    confirmBox('Attendance report',
      '<div class="row2"><div><label>From</label><div class="row2">' + monthSel('srFm', m) + yearSel('srFy', y) + '</div></div><div><label>To</label><div class="row2">' + monthSel('srTm', m) + yearSel('srTy', y) + '</div></div></div>'
      + '<div class="tb" style="margin-top:10px"><button class="btn sm" onclick="srPreset(\'tm\')">This month</button><button class="btn sm" onclick="srPreset(\'lm\')">Last month</button><button class="btn sm" onclick="srPreset(\'ty\')">This year</button><button class="btn sm" onclick="srPreset(\'ly\')">Last year</button></div>'
      + '<div style="margin-top:10px"><label>Student</label><select id="srS"><option value="">All students</option>' + stu + '</select></div>'
      + '<div class="hint" style="margin-top:8px">One month gives the monthly report. A longer period adds a month-by-month breakdown for each student.</div>', 'Download PDF')
      .then(function (ok) {
        if (!ok) return;
        var f = $('srFy').value + '-' + ('0' + $('srFm').value).slice(-2), t = $('srTy').value + '-' + ('0' + $('srTm').value).slice(-2), sid = $('srS').value;
        if (t < f) { toast('The end month must not be before the start month.', true); return; }
        buildSummary(f, t, sid);
      });
  };
  window.monthReport = function (m) { if (m) buildSummary(m, m, ''); else summaryReport(); };
  var FULLD = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
  function endAt(t, hrs) { var m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); if (!m) return ''; var e = Math.round(+m[1] * 60 + +m[2] + (+hrs || 1) * 60) % 1440; return ('0' + Math.floor(e / 60)).slice(-2) + ':' + ('0' + (e % 60)).slice(-2); }
  /** "Every Monday 16:00 to 17:30; Every Wednesday & Friday 15:00 to 16:00" */
  function weeklyText(s) {
    var tm = {}; try { tm = JSON.parse(s.times || '{}') || {}; } catch (e) { }
    var by = {}, order = [];
    schedDays(s).forEach(function (d) { var t = tm[d] || '', k = t ? t + ' to ' + (endAt(t, s.defaultHours) || '?') : '(time not set)'; if (!by[k]) { by[k] = []; order.push(k); } by[k].push(FULLD[d] || d); });
    return order.map(function (k) { return 'Every ' + by[k].join(' & ') + ' ' + k; }).join('; ') || '-';
  }
  /* ----- 1-to-1 and group classes: which of a student's class days are group days ----- */
  var DOWS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  function refDate(dw) { for (var i = 1; i <= 7; i++) { var iso = '2024-01-0' + i; if (dowOf(iso) === dw) return iso; } return '2024-01-01'; }
  function partsOn(s, iso) { try { return typeof slotParts === 'function' ? slotParts(s, { date: iso }) : []; } catch (e) { return []; } }
  function kindOn(s, iso) {   // {g: [group names], ind: true when a 1-to-1 class is held that day}
    var ps = partsOn(s, iso), g = ps.filter(function (p) { return /^g:/.test(p.v); }).map(function (p) { return p.v.slice(2); });
    return { g: g, ind: !ps.length || ps.some(function (p) { return !/^g:/.test(p.v); }) };
  }
  function studentKind(s) {   // 'g' when every class day is a group class, otherwise 'i'
    var ds = schedDays(s), hasI = false;
    ds.forEach(function (d) { if (kindOn(s, refDate(d)).ind) hasI = true; });
    return !ds.length ? (groupsOf(s).length ? 'g' : 'i') : (hasI ? 'i' : 'g');
  }
  /** One line for each class day: "Every Tuesday 09:00 to 10:30" */
  function weeklyLines(s, pick) {
    var tm = {}; try { tm = JSON.parse(s.times || '{}') || {}; } catch (e) { }
    var ds = schedDays(s).filter(function (d) { return pick(kindOn(s, refDate(d))); }).sort(function (a, b) { return DOWS.indexOf(a) - DOWS.indexOf(b); });
    return ds.map(function (d) { var t = tm[d] || ''; return 'Every ' + (FULLD[d] || d) + ' ' + (t ? t + ' to ' + (endAt(t, s.defaultHours) || '?') : '(time not set)'); });
  }
  var REPRE = /^Replacement class for (\d{2}\/\d{2})/;
  window.buildSummary = function (from, to, sid, cb) {
    var ms = monthsBetween(from, to), by = {};
    ms.forEach(function (m) { var o = {}; lines(m).forEach(function (x) { var q = o[x.st.id]; if (q) { q.hours = r2(q.hours + x.hours); q.amount = r2(q.amount + x.amount); q.count = (q.count || 0) + (x.count || 0); } else o[x.st.id] = Object.assign({}, x); }); by[m] = o; });
    var single = ms.length === 1, tot = { a: 0, d: 0, p: 0, c: 0, h: 0, b: 0 }, ind = [], grp = [], sched = [], canT = [], addT = [], grids = [], gKeep = [];
    var studs = S.students.filter(function (s) { return !sid || s.id === sid; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    function repFor(s, d) {   // the replacement class booked for a cancelled class
      var key = 'Replacement class for ' + dm(d);
      return S.lessons.filter(function (l) { return l.studentId === s.id && l.extra && l.status !== 'Cancelled' && String(l.note || '').indexOf(key) === 0 && l.date >= d.slice(0, 4) + '-01-01'; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; })[0] || null;
    }
    studs.forEach(function (s) {
      var sum = { a: 0, d: 0, p: 0, c: 0, h: 0, b: 0 }, rates = {}, mrows = [], clsD = [], canL = [], addL = [], kind = studentKind(s);
      ms.forEach(function (m) {
        var inM = S.lessons.filter(function (l) { return l.studentId === s.id && String(l.date).indexOf(m) === 0; });
        var att = inM.filter(function (l) { return !l.extra && l.status === 'Present'; }).length;
        var add = inM.filter(function (l) { return l.extra && l.status === 'Present' && !REPRE.test(l.note || ''); }), rep = inM.filter(function (l) { return l.extra && l.status === 'Present' && REPRE.test(l.note || ''); });
        var can = missedFor(s, m), x = by[m][s.id], cn = {};
        inM.forEach(function (l) { if (l.note && l.note !== 'Cancelled' && l.status === 'Cancelled') cn[l.date] = l.note; });
        if (!att && !add.length && !rep.length && !can.length && !x) return;
        sum.a += att; sum.d += add.length; sum.p += rep.length; sum.c += can.length; sum.h += x ? x.hours : 0; sum.b += x ? x.amount : 0;
        if (x) Object.keys(x.byRate).forEach(function (r) { rates[+r] = 1; });
        inM.filter(function (l) { return l.status === 'Present'; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (l) { var k = l.extra ? { ind: true, g: [] } : kindOn(s, l.date); if (k.ind && clsD.indexOf(dm(l.date)) < 0) clsD.push(dm(l.date)); });
        can.forEach(function (d) { canL.push({ d: d, why: cn[d] || '' }); });
        add.forEach(function (l) { addL.push({ d: l.date, why: l.note && l.note !== 'Additional class' ? l.note : '' }); });
        mrows.push({ m: monthLabel(m), a: String(att), d: String(add.length), c: String(can.length), p: String(rep.length), h: String(x ? r2(x.hours) : 0), b: rm(x ? x.amount : 0) });
      });
      if (!mrows.length) return;
      Object.keys(sum).forEach(function (k) { tot[k] += sum[k]; });
      var tag = s.syllabus ? ' (' + sylOf(s).s + (sitLabel(s) ? ' ' + sitLabel(s) : '') + ')' : '';
      var rr = Object.keys(rates).map(Number).sort(function (a, b) { return a - b; }).map(function (r) { return rm(r); }).join(' / ') || '-';
      (kind === 'g' ? grp : ind).push({ s: s.name + tag, a: String(sum.a), d: String(sum.d), c: String(sum.c), p: String(sum.p), h: String(r2(sum.h)), r: rr, b: rm(sum.b) });
      gKeep.push(s);
      if (single) {
        if (kind === 'i') sched.push({ s: s.name, w: weeklyLines(s, function (k) { return k.ind; }).join('\n') || '-', d: clsD.join(', ') || '-' });
        var myCan = canL.filter(function (c) { return kindOn(s, c.d).ind; });
        if (myCan.length) { canT.push({ s: s.name, c: 'Total: ' + myCan.length, r: '', p: '', __first: 1 }); myCan.forEach(function (c) { var rp = repFor(s, c.d); canT.push({ s: '', c: dm(c.d), r: c.why || '-', p: rp ? dm(rp.date) : '' }); }); }
        if (addL.length) { addT.push({ s: s.name, d: 'Total: ' + addL.length }); addL.forEach(function (a) { addT.push({ s: '', d: dm(a.d) + (a.why ? ' (' + a.why + ')' : '') }); }); }
      } else grids.push({ name: s.name + tag, rows: mrows.concat([{ m: 'Total', a: String(sum.a), d: String(sum.d), c: String(sum.c), p: String(sum.p), h: String(r2(sum.h)), b: rm(sum.b), __type: 'total' }]) });
    });
    /* group classes: one row for each group */
    var gRows = [];
    if (single) {
      var m0 = ms[0], gm = {}, gorder = [];
      gKeep.forEach(function (s) { DOWS.forEach(function (dw) { if (schedDays(s).indexOf(dw) < 0) return; kindOn(s, refDate(dw)).g.forEach(function (g) { var k = g.toLowerCase(); if (!gm[k]) { gm[k] = { name: g, mem: [] }; gorder.push(k); } if (gm[k].mem.indexOf(s) < 0) gm[k].mem.push(s); }); }); });
      gorder.sort().forEach(function (k) {
        var G = gm[k], isG = function (st, iso) { return kindOn(st, iso).g.some(function (x) { return x.toLowerCase() === k; }); }, held = {}, canc = {}, reps = [], seen = {};
        G.mem.forEach(function (st) {
          S.lessons.forEach(function (l) { if (l.studentId === st.id && !l.extra && l.status === 'Present' && String(l.date).indexOf(m0) === 0 && isG(st, l.date)) held[l.date] = 1; });
          missedFor(st, m0).forEach(function (d) { if (isG(st, d)) canc[d] = 1; });
        });
        Object.keys(held).forEach(function (d) { delete canc[d]; });
        var cd = Object.keys(canc).sort();
        cd.forEach(function (d) { G.mem.forEach(function (st) { var rp = repFor(st, d); if (rp) { var t = dm(d) + ' -> ' + dm(rp.date) + (rp.time ? ' (' + rp.time + ')' : ''); if (!seen[t]) { seen[t] = 1; reps.push(t); } } }); });
        var first = G.mem[0];
        gRows.push({ c: G.name + '\n' + (weeklyLines(first, function (kk) { return kk.g.some(function (x) { return x.toLowerCase() === k; }); }).join('\n') || '-'), s: G.mem.map(function (x) { return x.name; }).join('\n'), d: Object.keys(held).sort().map(dm).join(', ') || '-', x: cd.map(dm).join(', ') || '-', r: reps.join('\n') || '-' });
      });
    }
    var label = single ? monthLabel(from) : (from.slice(5) === '01' && to.slice(5) === '12' && from.slice(0, 4) === to.slice(0, 4)) ? from.slice(0, 4) : monthLabel(from) + ' to ' + monthLabel(to);
    if (!ind.length && !grp.length) { if (cb) { cb(null, ''); return; } toast('There are no classes recorded for ' + label + '.', true); return; }
    var rows = [];
    if (grp.length) { rows.push({ __type: 'group', label: '1-to-1 classes' }); }
    rows = rows.concat(ind);
    if (grp.length) { rows.push({ __type: 'group', label: 'Group classes' }); rows = rows.concat(grp); }
    if (!ind.length && grp.length) rows.shift();
    rows.push({ s: 'Total', a: String(tot.a), d: String(tot.d), c: String(tot.c), p: String(tot.p), h: String(r2(tot.h)), r: '', b: rm(tot.b), __type: 'total' });
    var kind = single ? 'Attendance Report' : (/^\d{4}$/.test(label) ? 'Yearly Report' : 'Summary Report');
    var R = new L.Report({ title: kind + ': ' + label, subtitle: sid ? stName(sid) : 'Classes, rates and fees for each student', right: 'Generated ' + dmy(todayISO()), footer: 'Student Desk ' + kind.toLowerCase() });
    R.table([{ key: 's', label: 'Student', w: 2.2 }, { key: 'a', label: 'Attended', w: 1.1, align: 'right' }, { key: 'd', label: 'Additional', w: 1.4, align: 'right' }, { key: 'c', label: 'Cancelled', w: 1.3, align: 'right' }, { key: 'p', label: 'Replacement', w: 1.7, align: 'right' }, { key: 'h', label: 'Hours', w: 0.8, align: 'right' }, { key: 'r', label: 'Rate / hour', w: 1.3, align: 'right' }, { key: 'b', label: 'Total billed', w: 1.4, align: 'right' }], rows, { size: 9 });
    R.para('Attended = scheduled classes that took place. Additional = extra classes that took place. Replacement = classes that took place in place of a cancelled class. Cancelled = scheduled classes that did not take place (cancelled in advance or at the last minute, holidays and absences); these are not billed.', { size: 8.5 });
    /* each section starts on its own page: summary | 1-to-1 classes | group classes | cancelled lessons | the rest */
    var secs = [];
    if (single && sched.length) secs.push({ k: 'ind', f: function () { R.heading('1-to-1 classes: weekly classes and class dates (DD/MM)', { size: 12 }); R.table([{ key: 's', label: 'Student', w: 1.5 }, { key: 'w', label: 'Weekly classes', w: 2.6 }, { key: 'd', label: 'Dates of classes', w: 3.6 }], sched, { size: 9 }); } });
    if (single && gRows.length) secs.push({ k: 'grp', f: function () { R.heading('Group classes (DD/MM)', { size: 12 }); R.table([{ key: 'c', label: 'Class', w: 3 }, { key: 's', label: 'Student', w: 1.5 }, { key: 'd', label: 'Dates', w: 2 }, { key: 'x', label: 'Cancelled', w: 1.4 }, { key: 'r', label: 'Replacement', w: 2.2 }], gRows, { size: 9 }); } });
    if (single && canT.length) secs.push({ k: 'can', f: function () { R.heading('Cancelled lessons (DD/MM)', { size: 12 }); R.table([{ key: 's', label: 'Student', w: 1.6 }, { key: 'c', label: 'Cancelled lessons', w: 1.8 }, { key: 'r', label: 'Reasons', w: 2.6 }, { key: 'p', label: 'Replacement', w: 1.8 }], canT, { size: 9 }); } });
    if (single && addT.length) secs.push({ k: 'add', f: function () { R.heading('Additional lessons (DD/MM)', { size: 12 }); R.table([{ key: 's', label: 'Student', w: 1.6 }, { key: 'd', label: 'Additional lessons', w: 6 }], addT, { size: 9 }); } });
    if (grids.length) secs.push({ k: 'grid', f: function () {
    grids.forEach(function (g) {
      R.heading(g.name, { size: 12 });
      R.table([{ key: 'm', label: 'Month', w: 2 }, { key: 'a', label: 'Attended', w: 1.2, align: 'right' }, { key: 'd', label: 'Additional', w: 1.4, align: 'right' }, { key: 'c', label: 'Cancelled', w: 1.3, align: 'right' }, { key: 'p', label: 'Replacement', w: 1.7, align: 'right' }, { key: 'h', label: 'Hours', w: 1, align: 'right' }, { key: 'b', label: 'Total billed', w: 1.6, align: 'right' }], g.rows, { size: 9 });
    });
    } });
    var brkAfter = { ind: 1, grp: 1, can: 1 };
    secs.forEach(function (sc, i) { if (i === 0 || brkAfter[secs[i - 1].k]) R.newPage(false); sc.f(); });
    if (cb) { cb(R.finish().bytes(), kind + ' ' + label.replace(/ /g, '-') + '.pdf'); return; }
    L.saveBlob(kind + ' ' + label.replace(/ /g, '-') + '.pdf', R.finish().blob());
    if (single) { try { localStorage.setItem('sd_rep_' + from, '1'); } catch (e) {} }
    else if (/^\d{4}$/.test(label)) { try { localStorage.setItem('sd_rep_Y' + label, '1'); } catch (e) {} }
    toast(kind + ' ready'); if (ui.page === 'dashboard') render();
  };

  /* ---------- Settings: subject colours ---------- */
  var _s2 = PAGES.settings;
  PAGES.settings = function () {
    var subs = allSubjects();
    return _s2() + '<div class="card" style="max-width:640px;margin-top:12px;display:grid;gap:10px"><strong>Subject colours</strong>'
      + (subs.length ? '<div style="display:grid;gap:8px">' + subs.map(function (n) { return '<label class="chk" style="color:var(--tx)"><input type="color" value="' + subjColor(n) + '" onchange="setSubjColor(\'' + esc(n).replace(/'/g, "\\'") + '\',this.value)" style="width:44px;height:30px;padding:0;min-height:0"> ' + esc(n) + '</label>'; }).join('') + '</div>' : '<div class="sub">Add subjects to your students first (Students > student > Subject).</div>')
      + '<div class="hint">These colours are the bullets next to each student on the dashboard.</div></div>';
  };
  window.setSubjColor = function (n, c) {
    var m = subjMap(); allSubjects().forEach(function (x) { if (!m[x]) m[x] = subjColor(x); }); m[n] = c;
    S.settings = S.settings || {}; S.settings.subjectColors = JSON.stringify(m); stash(); op('saveSubjects', { colors: m });
  };

  /* ---------- Expense Report, Full Income Report and the 7-year clean-up ---------- */
  function lastDay(m) { return new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).toISOString().slice(0, 10); }
  function expYears() { var ys = {}; ys[+todayISO().slice(0, 4)] = 1; all().forEach(function (e) { ys[+e.date.slice(0, 4)] = 1; }); return Object.keys(ys).map(Number).sort(); }
  function incYears() { var ys = {}; ys[+todayISO().slice(0, 4)] = 1; S.lessons.forEach(function (l) { var y = +String(l.date).slice(0, 4); if (y) ys[y] = 1; }); return Object.keys(ys).map(Number).sort(); }
  function mSel(id, v) { return '<select id="' + id + '">' + MONTHS.map(function (n, i) { return '<option value="' + (i + 1) + '"' + (i + 1 === +v ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select>'; }
  function ySel(id, v, ys) { return '<select id="' + id + '">' + ys.map(function (y) { return '<option' + (y === +v ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>'; }
  window.rpPreset = function (k, lo, hi) {
    var t = todayISO(), y = +t.slice(0, 4), m = +t.slice(5, 7);
    var r = k === 'ty' ? [y, 1, y, 12] : k === 'ly' ? [y - 1, 1, y - 1, 12] : k === 'tm' ? [y, m, y, m] : [lo, 1, y, 12];
    $('rpFm').value = r[1]; $('rpFy').value = r[0]; $('rpTm').value = r[3]; $('rpTy').value = r[2];
  };
  /** Pop-up to pick the period. Resolves to {from:'YYYY-MM', to:'YYYY-MM'} or null. */
  async function periodBox(title, ys, hint, yes) {
    var t = todayISO(), y = t.slice(0, 4), lo = ys[0];
    var ok = await confirmBox(title,
      '<div class="row2"><div><label>From</label><div class="row2">' + mSel('rpFm', 1) + ySel('rpFy', y, ys) + '</div></div><div><label>To</label><div class="row2">' + mSel('rpTm', 12) + ySel('rpTy', y, ys) + '</div></div></div>'
      + '<div class="tb" style="margin-top:10px"><button class="btn sm" onclick="rpPreset(\'tm\',' + lo + ')">This month</button><button class="btn sm" onclick="rpPreset(\'ty\',' + lo + ')">This year</button><button class="btn sm" onclick="rpPreset(\'ly\',' + lo + ')">Last year</button><button class="btn sm" onclick="rpPreset(\'all\',' + lo + ')">All years</button></div>'
      + '<div class="hint" style="margin-top:8px">' + hint + '</div>', yes);
    if (!ok) return null;
    var f = $('rpFy').value + '-' + ('0' + $('rpFm').value).slice(-2), to = $('rpTy').value + '-' + ('0' + $('rpTm').value).slice(-2);
    if (to < f) { toast('The end month must not be before the start month.', true); return null; }
    return { from: f, to: to };
  }
  function expRows(list) {
    var rows = [], by = {}, order = [];
    list.forEach(function (e) { var m = e.date.slice(0, 7); if (!by[m]) { by[m] = []; order.push(m); } by[m].push(e); });
    order.sort().forEach(function (m) {
      var items = by[m].slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
      rows.push({ __type: 'group', label: monthLabel(m), right: rm(sum(items)) + '  (' + items.length + ' entr' + (items.length === 1 ? 'y' : 'ies') + ')' });
      items.forEach(function (e) { rows.push({ d: e.date, i: e.item + (e.vendor ? ' (' + e.vendor + ')' : ''), c: GROUPS[e.group].short + (e.taxCat ? ': ' + e.taxCat : ''), t: isDed(e) ? 'Deductible' : 'Not deductible', a: rm(e.amount), e: evOk(e) ? 'Complete' : 'Missing' }); });
    });
    return rows;
  }
  /** The full expense report as a PDF: a header for every month, then totals. Returns the Doc. */
  function expenseReportDoc(list, from, to, scope) {
    var R = new L.Report({ title: 'Expense Report', subtitle: scope + '  |  ' + monthLabel(from) + (from === to ? '' : ' to ' + monthLabel(to)), right: 'Generated ' + dmy(todayISO()), footer: 'Student Desk expense report' });
    R.table([{ key: 'd', label: 'Date', w: 1.35 }, { key: 'i', label: 'Item', w: 3.1 }, { key: 'c', label: 'Category', w: 2.9 }, { key: 't', label: 'Treatment', w: 1.5 }, { key: 'a', label: 'Amount', w: 1.4, align: 'right' }, { key: 'e', label: 'Evidence', w: 1.2 }], expRows(list), { size: 8.5 });
    var cats = {}, order = [];
    list.forEach(function (e) { var k = (isDed(e) ? 'Deductible: ' : 'Not deductible: ') + (e.taxCat || GROUPS[e.group].label); if (!cats[k]) { cats[k] = { n: 0, v: 0 }; order.push(k); } cats[k].n++; cats[k].v += +e.amount; });
    R.space(6); R.heading('Totals by tax category', { size: 12 });
    var crow = order.sort().map(function (k) { return { c: k, n: String(cats[k].n), a: rm(cats[k].v) }; });
    crow.push({ c: 'Total', n: String(list.length), a: rm(sum(list)), __type: 'total' });
    R.table([{ key: 'c', label: 'Category', w: 6 }, { key: 'n', label: 'Entries', w: 1, align: 'right' }, { key: 'a', label: 'Amount', w: 2, align: 'right' }], crow, { size: 9 });
    R.para('Receipts and statements must be kept for 7 years (sections 82 and 82A, Income Tax Act 1967). Documents are in the folders of the same ZIP. This report is a record aid and not tax advice.', { size: 8 });
    return R.finish();
  }
  function expList(from, to, useScope) {
    var a = from + '-01', b = lastDay(to);
    return all().filter(function (e) {
      if (e.date < a || e.date > b) return false;
      if (!useScope) return true;
      if (acc.group !== 'all' && e.group !== acc.group) return false;
      if (acc.ded === 'ded' && !isDed(e)) return false;
      if (acc.ded === 'non' && isDed(e)) return false;
      if (acc.cat && e.taxCat !== acc.cat) return false;
      return true;
    }).sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : 0; });
  }
  /* ----- Full Income Report: every bill by month, and the payment proofs ----- */
  async function placeFile(doc, f) {
    var d = { label: 'Payment proof', img: null, note: '' }, c = await fetchFile(f);
    if (/jpe?g/i.test(c.mime) || /\.jpe?g$/i.test(c.name)) { try { d.img = doc.addJPEG(c.bytes); } catch (x) { d.note = 'This image could not be placed on the page. The original is in the ZIP.'; } }
    else if (/pdf/i.test(c.mime) || /\.pdf$/i.test(c.name)) {
      try { var pj = await pdfToJpeg(c.bytes); d.img = doc.addJPEG(pj.bytes); if (pj.more) d.note = 'Showing the first ' + pj.shown + ' of ' + pj.pages + ' pages.'; }
      catch (x) { d.note = 'This PDF could not be drawn here (it needs internet to load the PDF viewer).'; }
    } else d.note = 'This file type cannot be shown here.';
    return d;
  }
  function incomeBills(from, to) {
    var out = [];
    monthsBetween(from, to).forEach(function (mm) {
      var gs = groups(lines(mm), true); if (!gs.length) return;
      out.push({ m: mm, gs: gs.map(function (g) {
        var ids = g.items.map(function (i) { return i.st.id; }), inf = ids.map(function (id) { return window.payInfo ? payInfo(id, g.key) : {}; }), pr = inf.filter(function (x) { return x && x.proof; })[0];
        var paidOn = (inf.filter(function (x) { return x && x.paidOn; })[0] || {}).paidOn || '';
        return { g: g, ids: ids, paidOn: paidOn, proof: pr ? pr.proof : null, need: g.paid && inf.some(function (x) { return x && x.required && !x.proof; }) };
      }) });
    });
    return out;
  }
  async function incomeReportDoc(from, to, embed, opt) {
    opt = opt || {};
    var months = incomeBills(from, to);
    if (opt.label) months = months.map(function (x) { return { m: x.m, gs: x.gs.filter(function (b) { return b.g.label === opt.label; }) }; }).filter(function (x) { return x.gs.length; });
    if (!months.length) return null;
    var R = new L.Report({ title: opt.title || 'Full Income Report', subtitle: (opt.label ? opt.label + '  |  ' : '') + monthLabel(from) + (from === to ? '' : ' to ' + monthLabel(to)), right: 'Generated ' + dmy(todayISO()), footer: 'Student Desk income report' });
    var rows = [], billed = 0, got = 0;
    months.forEach(function (x) {
      var mb = r2(x.gs.reduce(function (a, b) { return a + b.g.total; }, 0)), mr = r2(x.gs.reduce(function (a, b) { return a + (b.g.paid ? b.g.total : 0); }, 0));
      billed += mb; got += mr;
      rows.push({ __type: 'group', label: monthLabel(x.m), right: 'Billed ' + rm(mb) + '   Received ' + rm(mr) });
      x.gs.forEach(function (b) { rows.push({ b: b.g.label + (b.g.items.length > 1 ? '\nTotal: ' + b.g.items.length : ''), s: b.g.items.map(function (i) { return i.st.name; }).join('\n'), a: rm(b.g.total), p: b.g.paid ? 'Paid' : 'Unpaid', o: b.paidOn ? dmy(b.paidOn) : '-', e: b.proof ? 'Attached' : (b.g.paid ? (b.need ? 'Missing' : 'Not required') : '-') }); });
    });
    R.table([{ key: 'b', label: 'Bill to', w: 2.2 }, { key: 's', label: 'Students', w: 2.6 }, { key: 'a', label: 'Amount', w: 1.4, align: 'right' }, { key: 'p', label: 'Status', w: 1.1 }, { key: 'o', label: 'Paid on', w: 1.3 }, { key: 'e', label: 'Proof', w: 1.3 }], rows, { size: 8.5 });
    R.space(6); R.heading('Totals', { size: 12 });
    R.table([{ key: 'a', label: 'Item', w: 4 }, { key: 'b', label: 'Amount', w: 2, align: 'right' }], [{ a: 'Total billed', b: rm(r2(billed)) }, { a: 'Received', b: rm(r2(got)) }, { a: 'Outstanding', b: rm(r2(billed - got)), __type: 'total' }], { size: 9 });
    R.para('The payment proofs follow, one page for each paid bill. Records must be kept for 7 years. This report is a record aid and not tax advice.', { size: 8 });
    var doc = R.doc;
    if (opt.docs) months.forEach(function (x) { x.gs.forEach(function (b) {
      R.newPage(false); R.heading('Invoice: ' + monthLabel(x.m) + (b.g.wk ? ' (week ' + b.g.wk + ')' : ''), { size: 14 }); invoiceBody(R, x.m, b);
      if (b.g.paid) { R.newPage(false); R.heading('Receipt: ' + monthLabel(x.m) + (b.g.wk ? ' (week ' + b.g.wk + ')' : ''), { size: 14 }); receiptBody(R, x.m, b); }
    }); });
    if (embed) {
      await prefetchF(months.reduce(function (a, x) { return a.concat(x.gs.map(function (b) { return b.proof; })); }, []));
      for (var i = 0; i < months.length; i++) for (var j = 0; j < months[i].gs.length; j++) {
        var b = months[i].gs[j]; if (!b.proof) continue;
        try {
          var d = await placeFile(doc, b.proof);
          L.evidencePage(doc, { title: 'Payment proof  ' + monthLabel(months[i].m) + '  ' + b.g.label, lines: [['Month', monthLabel(months[i].m)], ['Bill to', b.g.label], ['Students', b.g.items.map(function (x) { return x.st.name; }).join(', ')], ['Amount', rm(b.g.total)], ['Paid on', b.paidOn ? dmy(b.paidOn) : '-']], docs: [d] });
        } catch (x) {}
      }
    }
    return R.finish();
  }
  window.incomeFull = async function () {
    var per = await periodBox('Payments with proof', incYears(), 'A PDF with every bill month by month (billed, paid, paid on) followed by the payment proof of each paid bill.', 'Download PDF');
    if (!per) return;
    try {
      msg('Building the income report…');
      var doc = await incomeReportDoc(per.from, per.to, true);
      if (!doc) { toast('There are no bills in that period.', true); return; }
      await L.saveBlob(L.safeName('Full Income Report ' + per.from + ' to ' + per.to) + '.pdf', doc.blob()); msg('Full Income Report ready');
    } catch (x) { toast(x.message || String(x), true); }
  };

  /* ----- Records older than 7 years ----- */
  function retentionItems() {
    var cut = +todayISO().slice(0, 4) - 8;   // a year's records can go once 7 more years have passed after its end
    var ex = all().filter(function (e) { return +e.date.slice(0, 4) <= cut; });
    var pr = (S.payments || []).filter(function (p) { return +String(p.month).slice(0, 4) <= cut && p.proof; });
    var ys = ex.map(function (e) { return +e.date.slice(0, 4); }).concat(pr.map(function (p) { return +String(p.month).slice(0, 4); }));
    return { ex: ex, pr: pr, y1: ys.length ? Math.min.apply(null, ys) : 0, y2: ys.length ? Math.max.apply(null, ys) : 0 };
  }
  async function taxZip(it) {
    var out = [], docsList = it.ex;
    await prefetch(docsList);
    await prefetchF(it.pr.map(function (p) { try { return JSON.parse(p.proof); } catch (x) { return null; } }));
    for (var y = it.y1; y <= it.y2; y++) {
      var ye = it.ex.filter(function (e) { return +e.date.slice(0, 4) === y; });
      if (ye.length) out.push({ name: y + '/Expense Report ' + y + '.pdf', data: expenseReportDoc(ye.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }), y + '-01', y + '-12', 'All expenses').bytes() });
      ye.forEach(function (e) { GROUPS[e.group].docs.forEach(function (d) { var f = fileFor(e, d.k), c = f && cache[f.id]; if (c) out.push({ name: y + '/Expense documents/' + entryFolder(e).split('/').slice(1).join('/') + '/' + L.safeName(d.l) + '.' + (/pdf/i.test(c.mime) ? 'pdf' : 'jpg'), data: c.bytes }); }); });
      var inc = await incomeReportDoc(y + '-01', y + '-12', true); if (inc) out.push({ name: y + '/Full Income Report ' + y + '.pdf', data: inc.bytes() });
      await new Promise(function (res) { window.buildSummary(y + '-01', y + '-12', '', function (bytes, nm) { if (bytes) out.push({ name: y + '/' + nm, data: bytes }); res(); }); });
      for (var i = 0; i < it.pr.length; i++) {
        var p = it.pr[i]; if (+String(p.month).slice(0, 4) !== y) continue;
        var pj = null; try { pj = JSON.parse(p.proof); } catch (x) {} if (!pj) continue;
        try { var c2 = await fetchFile(pj); out.push({ name: y + '/Income proofs/' + p.month + '/' + L.safeName(stName(p.studentId) || p.studentId) + '.' + (/pdf/i.test(c2.mime) ? 'pdf' : 'jpg'), data: c2.bytes }); } catch (x) {}
      }
    }
    return L.zip(out);
  }
  async function retentionCheck() {
    try { if (localStorage.getItem('sd_ret_until') && localStorage.getItem('sd_ret_until') > todayISO()) return; } catch (e) {}
    var it = retentionItems(); if (!it.ex.length && !it.pr.length) return;
    var name = it.y1 + ' to ' + it.y2 + ' - Full Taxation Documents';
    var noBtn = $('mno'), noTxt = noBtn.textContent; noBtn.textContent = 'Keep for now';
    var ok = await confirmBox('Remove records older than 7 years?',
      '<div>Records from <b>' + it.y1 + '</b> to <b>' + it.y2 + '</b> are more than 7 years old and can be removed: <b>' + it.ex.length + '</b> expense entr' + (it.ex.length === 1 ? 'y' : 'ies') + ' with their receipts and <b>' + it.pr.length + '</b> payment proof' + (it.pr.length === 1 ? '' : 's') + '.</div>'
      + '<div class="hint" style="margin-top:8px">If you remove them, all the statements, reports and evidence are first downloaded as a ZIP called “' + esc(name) + '”. Removed files go to your Google Drive bin, so they can still be restored for a while.</div>', 'Download and remove');
    noBtn.textContent = noTxt;
    if (!ok) { try { localStorage.setItem('sd_ret_until', new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10)); } catch (e) {} return; }
    try {
      msg('Preparing the Full Taxation Documents ZIP…');
      var z = await taxZip(it); await L.saveBlob(L.safeName(name) + '.zip', z); msg('ZIP downloaded. Removing the old records…');
    } catch (x) { toast('The ZIP could not be made, so nothing was removed. ' + (x.message || ''), true); return; }
    it.ex.forEach(function (e) { S.expenses = S.expenses.filter(function (x) { return x.id !== e.id; }); op('deleteExpense', { id: e.id }); });
    it.pr.forEach(function (p) { p.proof = ''; op('setPayProof', { studentIds: [p.studentId], month: p.month, file: null }); });
    stash(); render(); toast('Old records removed');
  }
  window.retentionCheck = retentionCheck;
  (function wait(n) {
    if (window.__retDone) return;
    if (window.CFG && S && ((S.expenses || []).length || (S.payments || []).length)) { window.__retDone = 1; setTimeout(retentionCheck, 2500); }
    else if (n < 40) setTimeout(function () { wait(n + 1); }, 3000);
  })(0);

  /* ----- Invoice and receipt PDFs, made from the billing data (so they exist for old months too) ----- */
  function invoiceBody(R, m, b) {
    var g = b.g;
    R.para('Bill to: ' + g.label, { size: 11, bold: true });
    R.para('Billing period: ' + (g.wk ? g.wk + ', ' : '') + monthLabel(m) + '     Status: ' + (g.paid ? 'Paid' + (b.paidOn ? ' on ' + dmy(b.paidOn) : '') : 'Unpaid'), { size: 9.5 });
    R.space(6);
    var rows = g.items.map(function (i) { return { s: i.st.name, c: String(i.count), h: String(r2(i.hours)), r: Object.keys(i.byRate).map(Number).sort(function (x, y) { return x - y; }).map(function (r) { return rm(r); }).join(' / ') || '-', a: rm(i.amount) }; });
    rows.push({ s: 'Total', c: '', h: '', r: '', a: rm(g.total), __type: 'total' });
    R.table([{ key: 's', label: 'Student', w: 3 }, { key: 'c', label: 'Classes', w: 1.1, align: 'right' }, { key: 'h', label: 'Hours', w: 1.1, align: 'right' }, { key: 'r', label: 'Rate / hour', w: 1.7, align: 'right' }, { key: 'a', label: 'Amount', w: 1.6, align: 'right' }], rows, { size: 9.5 });
    var bank = String((S.settings || {}).bankDetails || '').trim();
    if (bank) { R.space(8); R.heading('Payment details', { size: 11 }); bank.split(/\r?\n/).forEach(function (l) { if (l.trim()) R.para(l.trim(), { size: 9.5 }); }); }
  }
  function receiptBody(R, m, b) {
    var g = b.g;
    R.table([{ key: 'k', label: 'Receipt', w: 2 }, { key: 'v', label: '', w: 5 }], [
      { k: 'Received from', v: g.label },
      { k: 'For', v: (g.wk ? g.wk + ', ' : '') + monthLabel(m) + ': ' + g.items.map(function (i) { return i.st.name; }).join(', ') },
      { k: 'Amount received', v: rm(g.total) },
      { k: 'Date received', v: b.paidOn ? dmy(b.paidOn) : '-' },
      { k: 'Payment proof', v: b.proof ? 'Attached' : (b.need ? 'Missing' : 'Not required') }
    ], { size: 10 });
    R.para('Thank you for your payment.', { size: 9.5 });
  }
  async function invoicePdf(m, b, receipt) {
    var R = new L.Report({ title: receipt ? 'Receipt' : 'Invoice', subtitle: b.g.label + '  |  ' + monthLabel(m), right: 'Generated ' + dmy(todayISO()), footer: 'Student Desk ' + (receipt ? 'receipt' : 'invoice') });
    if (receipt) receiptBody(R, m, b); else invoiceBody(R, m, b);
    return R.finish().bytes();
  }

  /* ----- Tax Records: a ZIP with a folder for each tax year ----- */
  var MS3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function mShort(m) { return MS3[+m.slice(5) - 1] + ' ' + m.slice(0, 4); }
  async function capturePdf(fn) {
    var orig = L.saveBlob, got = null;
    L.saveBlob = function (n, b) { got = b; return Promise.resolve(); };
    try { await fn(); } catch (x) { got = null; } finally { L.saveBlob = orig; }
    return got ? new Uint8Array(await got.arrayBuffer()) : null;
  }
  window.accExpenseReport = async function () {
    var ys = {}; expYears().concat(incYears()).forEach(function (y) { ys[y] = 1; });
    var per = await periodBox('Tax year pack', Object.keys(ys).map(Number).sort(), 'Gives a ZIP with a folder for each tax year: the financial, income and expense statements, an Income folder (attendance and payment statements, then each student or Bill to with monthly statements, invoices, receipts and payment proofs) and an Expenses folder with every receipt and proof. It always includes all expenses and all income in the period.', 'Download');
    if (!per) return;
    var out = [], keep = { from: acc.from, to: acc.to, group: acc.group, ded: acc.ded, cat: acc.cat, q: acc.q };
    try {
      var y1 = +per.from.slice(0, 4), y2 = +per.to.slice(0, 4), made = 0;
      for (var y = y1; y <= y2; y++) {
        var a = per.from > y + '-01' ? per.from : y + '-01', b = per.to < y + '-12' ? per.to : y + '-12', per_ = ' (' + mShort(a) + ' - ' + mShort(b) + ')', root = 'Tax Records/' + y + '/';
        var exps = expList(a, b, false), bills = incomeBills(a, b);
        if (!exps.length && !bills.length) continue;
        made++;
        function put(path, bytes) { if (bytes) out.push({ name: root + path, data: bytes }); }
        acc.from = a + '-01'; acc.to = lastDay(b); acc.group = 'all'; acc.ded = 'all'; acc.cat = ''; acc.q = '';
        msg('Tax Records ' + y + ': statements…');
        put('Financial Statement ' + y + per_ + '.pdf', await capturePdf(function () { buildFinStatement(a + '-01', lastDay(b)); }));
        put('Income Statement ' + y + per_ + '.pdf', await capturePdf(function () { buildPaySummary(a + '-01', lastDay(b)); }));
        put('Expense Statement ' + y + per_ + '.pdf', await capturePdf(function () { window.accReportPdf(); }));
        /* Income */
        msg('Tax Records ' + y + ': income…');
        await new Promise(function (res) { window.buildSummary(a, b, '', function (bytes) { put('Income/Attendance Statement ' + y + per_ + '.pdf', bytes); res(); }); });
        var pay = await incomeReportDoc(a, b, true); if (pay) put('Income/Payment Statement ' + y + per_ + '.pdf', pay.bytes());
        var byWho = {}, order = [];
        bills.forEach(function (x) { x.gs.forEach(function (bb) { var k = bb.g.label; if (!byWho[k]) { byWho[k] = []; order.push(k); } byWho[k].push({ m: x.m, b: bb }); }); });
        await prefetchF(bills.reduce(function (r, x) { return r.concat(x.gs.reduce(function (q, bb) { return q.concat(bb.proof ? [bb.proof, bb.proof.slip].filter(function (f) { return f && f.id; }) : []); }, [])); }, []));
        for (var wi = 0; wi < order.length; wi++) {
          var who = order[wi], dir = 'Income/Payment proofs/' + sf(who) + '/', used = {};
          msg('Tax Records ' + y + ': ' + who + '…');
          var full = await incomeReportDoc(a, b, true, { label: who, docs: true, title: 'Full Income Statement' }); if (full) put(dir + '00. Full Income Statement - ' + sf(who) + '.pdf', full.bytes());
          var seenM = {};
          for (var bi = 0; bi < byWho[who].length; bi++) {
            var it = byWho[who][bi], m = it.m, bb = it.b, yy = m.slice(2, 4) + m.slice(5, 7), tail = bb.g.wk ? ' (week ' + bb.g.wk.replace(/\//g, '-') + ')' : '';
            function uname(base, ext) { var n = base + '.' + ext, c = 2; while (used[n]) n = base + ' ' + (c++) + '.' + ext; used[n] = 1; return n; }
            if (!seenM[m]) { seenM[m] = 1; var md = await incomeReportDoc(m, m, true, { label: who, docs: true, title: MONTHS[+m.slice(5) - 1] + ' Income Statement' }); if (md) put(dir + m.slice(5) + '. ' + MONTHS[+m.slice(5) - 1] + ' Income Statement.pdf', md.bytes()); }
            put(dir + uname(yy + ' Invoice - ' + sf(who) + tail, 'pdf'), await invoicePdf(m, bb, false));
            if (bb.g.paid) put(dir + uname(yy + ' Receipt - ' + sf(who) + tail, 'pdf'), await invoicePdf(m, bb, true));
            if (bb.proof) {
              try { var c1 = await fetchFile(bb.proof); put(dir + uname(yy + ' Payment Proof - ' + sf(who) + tail, extOf({ name: c1.name, mime: c1.mime })), c1.bytes); } catch (x) {}
              if (bb.proof.slip && bb.proof.slip.id) { try { var c2 = await fetchFile(bb.proof.slip); put(dir + uname(yy + ' Payment Slip - ' + sf(who) + tail, extOf({ name: c2.name, mime: c2.mime })), c2.bytes); } catch (x) {} }
            }
          }
        }
        /* Expenses: the same layout as the Drive folders */
        if (exps.length) {
          msg('Tax Records ' + y + ': expenses…');
          await prefetch(exps);
          put('Expenses/00. Detailed Expense Statement (Documents) ' + y + per_ + '.pdf', await capturePdf(function () { return window.accEvidencePdf(); }));
          var eu = {};
          exps.forEach(function (e) { expPlan(e).forEach(function (f) { var c = cache[f.id]; if (!c) return; var n = f.path[2] + '/' + f.name, k = 2, base = n; while (eu[n]) n = base.replace(/(\.[A-Za-z0-9]+)$/, ' ' + (k++) + '$1'); eu[n] = 1; put('Expenses/' + n, c.bytes); }); });
        }
      }
      if (!made) { toast('There is nothing to include in that period.', true); return; }
      msg('Packing the ZIP…');
      var z = await L.zip(out); await L.saveBlob('Tax Records ' + per.from + ' to ' + per.to + '.zip', z); msg('Tax Records ready');
    } catch (x) { toast(x.message || String(x), true); }
    finally { acc.from = keep.from; acc.to = keep.to; acc.group = keep.group; acc.ded = keep.ded; acc.cat = keep.cat; acc.q = keep.q; render(); }
  };

  /* ---------- Drive folders ----------
     Student Desk Evidence / Resources                         (files from the Resources tab)
     Student Desk Evidence / 2026 /                            00. statements (PDF)
     Student Desk Evidence / 2026 / Expenses / <tax category or relief type> /   YYMMDD · item · RM · Receipt.ext
     Student Desk Evidence / 2026 / Incomes / <student> /      YYMMDD · month · Payment proof.ext
     Folders are made only when a file needs one. */
  function YY(iso) { iso = String(iso || ''); return iso.slice(2, 4) + iso.slice(5, 7) + iso.slice(8, 10); }
  function sf(x) { return L.safeName(String(x == null ? '' : x)).replace(/\s+/g, ' ').trim() || '-'; }
  function extOf(f) { var m = /\.([A-Za-z0-9]{1,8})$/.exec((f && f.name) || ''); return m ? m[1].toLowerCase() : /pdf/i.test((f && f.mime) || '') ? 'pdf' : /png/i.test((f && f.mime) || '') ? 'png' : 'jpg'; }
  var KINDN = { receipt: 'Receipt', proof: 'Payment proof', statement: 'Statement' };
  function expPlan(e) {
    var g = GROUPS[e.group]; if (!g) return [];
    var folder = e.group === 'expense' ? (e.taxCat || 'General') : (g.short || g.label);
    return files(e).filter(function (f) { return f && f.id; }).map(function (f) {
      return { id: f.id, path: [String(e.date).slice(0, 4), 'Expenses', sf(folder)], name: YY(e.date) + ' ' + sf(e.item) + ' · ' + (KINDN[f.kind] || 'File') + '.' + extOf(f) };
    });
  }
  function stOf(id) { return (S.students || []).filter(function (s) { return s.id === id; })[0]; }
  function payPlan() {
    var by = {}, order = [];
    (S.payments || []).forEach(function (p) {
      var pr = null; try { pr = JSON.parse(p.proof || 'null'); } catch (e) { } if (!pr) return;
      [[pr, 'Payment proof'], [pr.slip, 'Payment slip']].forEach(function (x) { var f = x[0]; if (!f || !f.id) return; if (!by[f.id]) { by[f.id] = { f: f, label: x[1], rows: [] }; order.push(f.id); } by[f.id].rows.push(p); });
    });
    return order.map(function (id) {
      var b = by[id], ms = b.rows.map(function (r) { return r.month; }).sort().filter(function (m, i, a) { return a.indexOf(m) === i; }), sids = b.rows.map(function (r) { return r.studentId; }).filter(function (m, i, a) { return a.indexOf(m) === i; });
      var st = stOf(sids[0]), who = st ? (sids.length > 1 ? (st.billTo || st.name) : st.name) : 'Unknown student';
      var pd = b.rows.map(function (r) { return r.paidOn; }).filter(Boolean).sort()[0] || ms[0] + '-01';
      return { id: id, path: [ms[0].slice(0, 4), 'Incomes', sf(who)], name: YY(pd) + ' ' + (ms.length > 1 ? ms[0] + ' to ' + ms[ms.length - 1] : ms[0]) + ' · ' + b.label + '.' + extOf(b.f) };
    });
  }
  function resPlan() {
    var out = [], seen = {};
    function add(f, path) { if (f && f.id && !seen[f.id]) { seen[f.id] = 1; out.push({ id: f.id, path: path, label: f.name || 'Resource file' }); } }
    (S.portfolio || []).forEach(function (r) {
      var o = null; try { o = JSON.parse(r.data || '{}'); } catch (e) { } if (!o) return;
      if (r.studentId === '_res') {
        (o.groups || []).forEach(function (g) { add(g.syllabus && g.syllabus.file, ['Resources', 'Syllabus']); (g.items || []).forEach(function (it) { add(it.file, ['Resources']); }); });
      } else {   // grade thresholds uploaded in a student's portfolio
        var th = o.trk && o.trk.th; if (th) Object.keys(th).forEach(function (k) { add(th[k] && th[k].file, ['Resources', 'Grade Thresholds']); });
      }
    });
    return out;
  }
  async function moveAll(items, say) {
    var done = 0, fails = [], queue = items.slice(), tries = {}, total = items.length;
    while (queue.length) {
      var chunk = queue.splice(0, 8);
      if (say) say('Moving files… ' + done + ' of ' + total + ' done');
      try {
        var j = await post('moveFiles', { items: chunk }, 150000), byId = {};
        ((j.result && j.result.r) || []).forEach(function (x) { byId[x.id] = x; });
        chunk.forEach(function (it) {
          var x = byId[it.id];
          if (x && x.ok) done++;
          else if ((!x || x.retry) && (tries[it.id] = (tries[it.id] || 0) + 1) < 4) queue.push(it);
          else fails.push({ it: it, why: x ? x.why : 'No answer from Google Drive.' });
        });
      } catch (x) {
        chunk.forEach(function (it) { if ((tries[it.id] = (tries[it.id] || 0) + 1) < 3) queue.push(it); else fails.push({ it: it, why: String((x && x.message) || x) }); });
      }
    }
    return { done: done, fails: fails };
  }
  /* quietly tidy the files of one saved entry (errors are ignored; "Organise existing files" can be run later) */
  window.evTidy = function (items) { if (items && items.length) moveAll(items).catch(function () { }); };
  /* where a new payment proof / slip goes, and what it is called */
  window.evPayPlace = function (ids, ms, label, ext) {
    var st = stOf(ids[0]), multi = ids.length > 1, who = st ? (multi ? (st.billTo || st.name) : st.name) : 'Unknown student', info = window.payInfo ? payInfo(ids[0], ms[0]) : null;
    return { path: [ms[0].slice(0, 4), 'Incomes', sf(who)], name: YY((info && info.paidOn) || todayISO()) + ' ' + (ms.length > 1 ? ms[0] + ' to ' + ms[ms.length - 1] : ms[0]) + ' · ' + label + '.' + ext };
  };

  /* statements for one tax year, saved at the top of that year's folder, labelled 00. */
  async function saveStatements(y, say) {
    var orig = L.saveBlob, got = [], made = [], skipped = [], keep = { from: acc.from, to: acc.to, group: acc.group, ded: acc.ded, cat: acc.cat, q: acc.q };
    L.saveBlob = function (n, b) { got.push({ n: n, b: b }); return Promise.resolve(); };
    async function run(label, fn) { got = []; say('Preparing ' + label + '…'); try { await fn(); } catch (x) { skipped.push(label); return; } var g = got[got.length - 1]; if (g) made.push({ label: label, blob: g.b }); else skipped.push(label); }
    try {
      acc.from = y + '-01-01'; acc.to = y + '-12-31'; acc.group = 'all'; acc.ded = 'all'; acc.cat = ''; acc.q = '';
      await run('Financial Statement', function () { buildFinStatement(y + '-01-01', y + '-12-31'); });
      await run('Income Summary', function () { return new Promise(function (res) { window.buildSummary(y + '-01', y + '-12', '', function (bytes) { if (bytes) got.push({ n: 'x', b: new Blob([bytes], { type: 'application/pdf' }) }); res(); }); }); });
      await run('Full Income Report', async function () { var d = await incomeReportDoc(y + '-01', y + '-12', true); if (d) got.push({ n: 'x', b: d.blob() }); });
      await run('Expense Summary', function () { window.accReportPdf(); });
      await run('Detailed Expense Summary (Documents)', function () { return window.accEvidencePdf(); });
    } finally { L.saveBlob = orig; acc.from = keep.from; acc.to = keep.to; acc.group = keep.group; acc.ded = keep.ded; acc.cat = keep.cat; acc.q = keep.q; }
    var n = 0;
    for (var i = 0; i < made.length; i++) {
      say('Saving ' + made[i].label + ' to Drive… (' + (i + 1) + ' of ' + made.length + ')');
      var bytes = new Uint8Array(await made[i].blob.arrayBuffer());
      await post('uploadFile', { name: '00. ' + made[i].label + ' ' + y + '.pdf', mime: 'application/pdf', kind: 'statement', path: [String(y)], replace: true, b64: L.bytesToB64(bytes) }, 240000); n++;
    }
    return { n: n, skipped: skipped };
  }
  function evYears() { var ys = {}; ys[todayISO().slice(0, 4)] = 1; (S.expenses || []).forEach(function (e) { ys[String(e.date).slice(0, 4)] = 1; }); (S.payments || []).forEach(function (p) { ys[String(p.month).slice(0, 4)] = 1; }); return Object.keys(ys).filter(Boolean).sort().reverse(); }
  /* the first time the app is opened after a tax year ends, that year's statements are saved to Drive (once per device) */
  (function autoYear(n) {
    var y = String(+todayISO().slice(0, 4) - 1), key = 'sd_stm_' + y, done = false;
    try { done = localStorage.getItem(key) === '1'; } catch (e) { }
    if (done || window.__stmRun) return;
    if (!(window.CFG && S && S.students && S.students.length && ((S.expenses || []).length || (S.payments || []).length))) { if (n < 40) setTimeout(function () { autoYear(n + 1); }, 3000); return; }
    var has = (S.expenses || []).some(function (e) { return String(e.date).slice(0, 4) === y; }) || (S.payments || []).some(function (p) { return String(p.month).slice(0, 4) === y; });
    try { if (!has) { localStorage.setItem(key, '1'); return; } } catch (e) { }
    if (navigator.onLine === false) return;
    window.__stmRun = 1;
    setTimeout(async function () {
      try { toast('Saving the ' + y + ' statements to Drive…'); var r = await saveStatements(y, function () { }); if (r.n) { try { localStorage.setItem(key, '1'); } catch (e) { } toast(y + ' statements saved to Drive (' + r.n + ' file' + (r.n === 1 ? '' : 's') + ').'); } }
      catch (x) { toast('Could not save the ' + y + ' statements to Drive yet. It will try again next time, or use Accounts > Drive folders.', true); }
      window.__stmRun = 0;
    }, 5000);
  })(0);
  window.evDrive = function () {
    var yo = evYears().map(function (y) { return '<option>' + y + '</option>'; }).join('');
    openDrawer('Save to Google Drive', '<div class="hint">Student Desk Evidence has a <b>Resources</b> folder and one folder for each tax year (for example <b>2026</b>). Inside a tax year: the statements (named starting “00.”), an <b>Expenses</b> folder (one folder for each tax category or relief type) and an <b>Incomes</b> folder (one folder for each student). Files are named starting with the date as YYMMDD. A folder is made only when a file needs it.</div>'
      + '<div class="card" style="margin-top:12px;display:grid;gap:10px"><h3>Statements</h3><div class="sub">Saves the Financial Statement, Income Summary, Full Income Report, Expense Summary and Detailed Expense Summary (with documents) for a tax year. Saving again replaces the older copy.</div><div class="tb"><select id="evY" aria-label="Tax year">' + yo + '</select><button class="btn dark" onclick="evSaveSt()">Save statements to Drive</button></div></div>'
      + '<div class="card" style="margin-top:12px;display:grid;gap:10px"><h3>Existing files</h3><div class="sub">Moves and renames the files already in Drive into these folders, using the dates and names saved in the app. Files the app does not know about are left where they are. Safe to run again.</div><div class="tb"><button class="btn dark" onclick="evOrganise()">Organise existing files</button></div></div>'
      + '<div class="card" style="margin-top:12px;display:grid;gap:10px"><h3>Moved to a new Drive?</h3><div class="sub">If the files were copied into this Drive, the app still points at the old copies. This matches each record to the copy in this Drive by file name and reconnects it. It only reads this Drive. Files it cannot match are listed so you can upload them again.</div><div class="tb"><button class="btn" onclick="evRelink()">Reconnect files</button></div></div>'
      + '<div id="evWho" class="sub" style="margin-top:12px"></div><div id="evSay" class="sub" style="margin-top:12px" aria-live="polite"></div>', '<span style="flex:1"></span><button class="btn" onclick="closeDrawer()">Close</button>');
    post('driveWho', {}).then(function (j) { var e = $('evWho'), r = (j && j.result) || {}; if (e) e.textContent = 'The app reads and writes Drive as: ' + (r.email || 'unknown') + (r.folderOwner && r.folderOwner !== r.email ? ' (the evidence folder belongs to ' + r.folderOwner + ')' : '') + '. Files it cannot open must belong to, or be shared with, this account.'; }).catch(function () { var e = $('evWho'); if (e) e.textContent = 'Redeploy the newest Code.gs to see which Google account the app uses.'; });
  };
  function evSay(t) { var e = $('evSay'); if (e) e.textContent = t; }
  window.evSaveSt = async function () {
    var y = ($('evY') || {}).value; if (!y) return;
    try { var r = await saveStatements(y, evSay); evSay((r.n ? r.n + ' statement' + (r.n === 1 ? '' : 's') + ' saved in the ' + y + ' folder.' : 'Nothing was saved for ' + y + '.') + (r.skipped.length ? ' Skipped (nothing to show, or it could not be built): ' + r.skipped.join(', ') + '.' : '')); } catch (x) { evSay(''); toast(x.message || String(x), true); }
  };
  window.evOrganise = async function () {
    var items = []; all().forEach(function (e) { items = items.concat(expPlan(e)); }); items = items.concat(payPlan(), resPlan());
    if (!items.length) { evSay('There are no files to organise.'); return; }
    try {
      var r = await moveAll(items, evSay), e = $('evSay');
      if (!e) return;
      e.textContent = r.done + ' file' + (r.done === 1 ? '' : 's') + ' organised' + (r.fails.length ? '. These ' + r.fails.length + ' could not be moved:' : '.');
      if (r.fails.length) { var ul = document.createElement('div'); ul.style.cssText = 'margin-top:8px;font-size:12px;display:grid;gap:6px'; r.fails.slice(0, 40).forEach(function (f) { var d = document.createElement('div'); d.textContent = (f.it.name || f.it.label || f.it.path.join(' / ')) + ': ' + f.why + ' '; var a = document.createElement('a'); a.href = 'https://drive.google.com/open?id=' + encodeURIComponent(f.it.id); a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Try opening in Drive'; d.appendChild(a); ul.appendChild(d); }); e.appendChild(ul); }
    } catch (x) { evSay(''); toast(x.message || String(x), true); }
  };

  /* ---------- Reconnect files after the Drive was moved: records still point at the old file ids; match them to the copies by name ---------- */
  function normName(n) { return String(n || '').toLowerCase().replace(/^copy of /, '').trim(); }
  function expPayload(e) { return { id: e.id, group: e.group, date: e.date, item: e.item, vendor: e.vendor || '', amount: e.amount, note: e.note || '', missing: !!(e.missing && e.missing !== '0'), files: files(e), taxCat: e.taxCat || '', reason: e.reason || '', deductible: e.deductible, dedManual: e.dedManual }; }
  function allRefs() {
    var out = [];
    all().forEach(function (e) { files(e).forEach(function (f) { if (f && f.id) out.push({ id: f.id, name: f.name, label: e.date + ' ' + e.item, apply: function (n) { f.id = n.id; f.name = n.name; e.files = JSON.stringify(e._fl); op('saveExpense', expPayload(e)); } }); }); });
    (S.payments || []).forEach(function (row) {
      var pr = null; try { pr = JSON.parse(row.proof || 'null'); } catch (x) { } if (!pr) return;
      var st = stOf(row.studentId), who = (st ? st.name : 'student') + ' ' + row.month;
      if (pr.id) out.push({ id: pr.id, name: pr.name, label: who + ' payment proof', apply: function (n) { var q = JSON.parse(row.proof); q.id = n.id; q.name = n.name; row.proof = JSON.stringify(q); op('setPayProof', { studentIds: [row.studentId], month: row.month, file: { id: n.id, name: n.name, mime: q.mime || n.mime } }); } });
      if (pr.slip && pr.slip.id) out.push({ id: pr.slip.id, name: pr.slip.name, label: who + ' payment slip', apply: function (n) { var q = JSON.parse(row.proof); q.slip.id = n.id; q.slip.name = n.name; row.proof = JSON.stringify(q); op('setPaySlip', { studentIds: [row.studentId], month: row.month, file: { id: n.id, name: n.name, mime: q.slip.mime || n.mime } }); } });
    });
    (S.portfolio || []).forEach(function (r) {
      var o = null; try { o = JSON.parse(r.data || '{}'); } catch (x) { } if (!o) return;
      (function walk(x) { if (!x || typeof x !== 'object') return; if (x.file && x.file.id) { var f = x.file; out.push({ id: f.id, name: f.name, label: (r.studentId === '_res' ? 'Resources' : 'Grade threshold') + ': ' + (f.name || ''), apply: function (n) { r.data = r.data.split(f.id).join(n.id); r.updated = new Date().toISOString(); op('savePortfolio', { studentId: r.studentId, data: r.data }); } }); } Object.keys(x).forEach(function (k) { walk(x[k]); }); })(o);
    });
    return out;
  }
  window.evRelink = async function () {
    try {
      evSay('Reading the files in this Drive…');
      var j = await post('listEvidence', {}, 180000), have = (j.result && j.result.files) || [], ids = {}, refs = allRefs();
      have.forEach(function (f) { ids[f.id] = f; });
      var claimed = {}; refs.forEach(function (r) { if (ids[r.id]) claimed[r.id] = 1; });
      var groups = {}, order = [];
      refs.forEach(function (r) { if (ids[r.id]) return; if (!groups[r.id]) { groups[r.id] = []; order.push(r.id); } groups[r.id].push(r); });
      if (!order.length) { evSay('Every file in the app is found in this Drive. Nothing to reconnect.'); return; }
      var pool = {}; have.forEach(function (f) { if (claimed[f.id] || f.path === '' && /^00\. /.test(f.name)) return; (pool[normName(f.name)] = pool[normName(f.name)] || []).push(f); });
      var want = {}; order.forEach(function (id) { var k = normName(groups[id][0].name); want[k] = (want[k] || 0) + 1; });
      var done = 0, lost = [], used = {};
      order.forEach(function (id) {
        var k = normName(groups[id][0].name), cand = (pool[k] || []).filter(function (f) { return !used[f.id]; });
        if (cand.length && cand.length === want[k]) { var n = cand[0]; used[n.id] = 1; groups[id].forEach(function (r) { r.apply(n); }); done++; }
        else lost.push(groups[id][0].label + (cand.length > 1 || want[k] > 1 ? ' (several files share the name ' + (groups[id][0].name || '') + ')' : ' (' + (groups[id][0].name || 'no name') + ' not found)'));
      });
      stash(); render();
      var e = $('evSay'); if (!e) return;
      e.textContent = done + ' file' + (done === 1 ? '' : 's') + ' reconnected to this Drive' + (lost.length ? '. These ' + lost.length + ' were not found (upload them again):' : '. Now press Organise existing files.');
      if (lost.length) { var ul = document.createElement('div'); ul.style.cssText = 'margin-top:8px;font-size:12px;display:grid;gap:6px'; lost.slice(0, 40).forEach(function (t) { var d = document.createElement('div'); d.textContent = t; ul.appendChild(d); }); e.appendChild(ul); }
    } catch (x) { evSay(''); toast(x.message || String(x), true); }
  };
})();
