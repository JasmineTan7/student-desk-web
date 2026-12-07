/* Student payments: jump from Outstanding to the right Billing month, and payment proof for every paid bill. */
(function () {
  'use strict';
  var L = window.SDLib;
  var PROOF_FROM = '2026-11-01';   // bills marked paid from November 2026 must have a proof; earlier ones can add one but are not required
  function paidOk(p) { return String(p.paid).toUpperCase() !== 'FALSE'; }
  function rowOf(sid, m) { return S.payments.filter(function (p) { return p.studentId === sid && p.month === m && paidOk(p); })[0]; }
  function proofOf(row) { try { var j = JSON.parse((row && row.proof) || 'null'); return j && j.id ? j : null; } catch (e) { return null; } }
  function required(row) { return row && String(row.paidOn || '') >= PROOF_FROM; }
  function mlabel(m) { if (m.length > 7) return 'Wk ' + dm(m); var y = m.slice(0, 4), s = MONTHS[+m.slice(5) - 1]; return s.slice(0, 3) + (y === todayISO().slice(0, 4) ? '' : ' ' + y.slice(2)); }

  /* ---- months a student still owes ---- */
  window.payOwed = function () {
    var per = {};
    monthsWithLessons().forEach(function (mm) { lines(mm).forEach(function (x) { if (!x.paid && x.amount > 0 && owingNow(x)) { var o = per[x.st.id] || (per[x.st.id] = {}); o[x.key] = r2((o[x.key] || 0) + x.amount); } }); });
    return per;
  };
  window.payChips = function (sid) {
    var o = window.payOwed()[sid] || {};
    return '<div class="mchs">' + Object.keys(o).sort().map(function (m) { return '<button class="mch" type="button" onclick="payGo(\'' + sid + '\',\'' + m + '\')" title="Open ' + MONTHS[+m.slice(5) - 1] + ' in Billing">' + mlabel(m) + ' · ' + rm(o[m]) + '</button>'; }).join('') + '</div>';
  };
  window.payFirst = function (sid) { var o = window.payOwed()[sid] || {}, k = Object.keys(o).sort(); if (k.length) window.payGo(sid, k[0]); else openStudent(sid); };

  /* ---- Outstanding amount -> Billing, with every unpaid month listed at the top ---- */
  window.payOwe = function (sid) {
    var o = window.payOwed()[sid] || {}, k = Object.keys(o).sort();
    if (!k.length) { openStudent(sid); return; }
    ui.owe = sid; ui.month = k[0].slice(0, 7); ui.page = 'billing'; ui.hl = ''; render();
    setTimeout(function () { var v = $('view'); if (v) v.scrollTop = 0; }, 30);
  };
  window.payOweClose = function () { ui.owe = ''; render(); };
  window.payOwePanel = function () {
    if (!ui.owe) return '';
    var sid = ui.owe, st = S.students.find(function (s) { return s.id === sid; }), o = window.payOwed()[sid] || {}, k = Object.keys(o).sort();
    if (!st || !k.length) { ui.owe = ''; return ''; }
    var tot = r2(k.reduce(function (a, m) { return a + o[m]; }, 0));
    return '<div class="card" style="border-color:var(--amb);margin-bottom:14px"><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><strong style="font-size:16px">' + esc(st.billTo || st.name) + ' · Outstanding</strong>'
      + '<span class="badge b-a">' + k.length + ' month' + (k.length === 1 ? '' : 's') + '</span><span class="mono" style="margin-left:auto;font-weight:700;font-size:16px">' + rm(tot) + '</span></div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0"><button class="btn pri" onclick="payMarkAll(\'' + sid + '\')">Fully paid · ' + rm(tot) + '</button><button class="btn sm" onclick="payOweClose()">Close</button></div>'
      + k.map(function (m) { return '<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--bd,#e6e2f2)"><button class="btn sm" style="font-weight:600" onclick="ui.month=\'' + m.slice(0, 7) + '\';render()">' + payLabel(m) + '</button><span class="mono" style="margin-left:auto">' + rm(o[m]) + '</span><button class="btn sm pri" onclick="payMarkOne(\'' + sid + '\',\'' + m + '\')">Paid</button></div>'; }).join('') + '</div>';
  };
  function setPaidMonth(sid, m) {
    S.payments = S.payments.filter(function (p) { return !(p.month === m && p.studentId === sid); });
    S.payments.push({ studentId: sid, month: m, paid: true, paidOn: todayISO() });
    op('setPaid', { studentIds: [sid], month: m, paid: true });
  }
  window.payMarkOne = function (sid, m) {
    setPaidMonth(sid, m); stash(); toast('Marked as paid. Now add the payment proof.'); render();
    window.payUpload([sid], m);
  };
  window.payMarkAll = function (sid) {
    var o = window.payOwed()[sid] || {}, ms = Object.keys(o).sort(); if (!ms.length) return;
    var st = S.students.find(function (s) { return s.id === sid; });
    confirmBox('Mark everything as paid?', '<div><b>' + esc(st ? st.billTo || st.name : '') + '</b>: ' + ms.map(mlabel).join(', ') + '</div><div style="margin:8px 0"><b>' + rm(r2(ms.reduce(function (a, m) { return a + o[m]; }, 0))) + '</b> in total</div><div class="sub">You can attach one payment proof for all these months next.</div>', 'Fully paid').then(function (ok) {
      if (!ok) return;
      ms.forEach(function (m) { setPaidMonth(sid, m); });
      stash(); ui.owe = ''; toast('All marked as paid. Now add the payment proof.'); render();
      var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*,application/pdf'; inp.style.display = 'none';
      inp.onchange = async function () {
        var file = inp.files && inp.files[0]; inp.remove(); if (!file) return;
        try {
          toast('Uploading payment proof…');
          var r = await window.accReadBytes(file);
          var j = await post('uploadFile', Object.assign({ mime: r.mime, kind: 'proof', b64: L.bytesToB64(r.bytes) }, window.evPayPlace([sid], ms, 'Payment proof', r.ext)));
          var rec = { id: j.result.id, name: j.result.name, mime: r.mime };
          ms.forEach(function (m) { var row = rowOf(sid, m); if (row) row.proof = JSON.stringify(rec); });
          stash(); render(); await attachProof([sid], ms, rec, 'Payment proof saved for ' + ms.length + ' bill' + (ms.length === 1 ? '' : 's'));
        } catch (x) { toast(x.message || String(x), true); }
      };
      document.body.appendChild(inp); inp.click();
    });
  };
  window.payGo = function (sid, m) {
    var st = S.students.find(function (s) { return s.id === sid; });
    ui.month = m.slice(0, 7); ui.page = 'billing'; ui.hl = st ? (st.billTo || st.name) : ''; render();
    setTimeout(function () { var el = document.querySelector('.bill.hl'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); else $('view').scrollTop = 0; }, 60);
  };

  /* ---- the proof button on a bill ---- */
  window.payProofBtn = function (ids, m, paid) {
    if (!paid) return '';
    var rows = ids.map(function (id) { return rowOf(id, m); }).filter(Boolean), pr = rows.map(proofOf).filter(Boolean)[0];
    var idj = JSON.stringify(ids).replace(/"/g, '&quot;');
    if (pr) return '<button class="btn sm" onclick="payView(' + idj + ',\'' + m + '\')">View proof</button><button class="btn sm" onclick="payUpload(' + idj + ',\'' + m + '\')">Replace proof</button>'
      + (pr.slip && pr.slip.id ? '<button class="btn sm" onclick="paySlipView(' + idj + ',\'' + m + '\')">View slip</button><button class="btn sm" onclick="paySlipUpload(' + idj + ',\'' + m + '\')">Replace slip</button>' : '<button class="btn sm" onclick="paySlipUpload(' + idj + ',\'' + m + '\')">Add payment slip</button>');
    var need = rows.some(required);
    return '<button class="btn sm pri" onclick="payUpload(' + idj + ',\'' + m + '\')">Upload payment proof</button>' + (need ? '<span class="badge b-a">Proof needed</span>' : '');
  };
  /* send the proof to the sheet and check it really arrived, so a proof can never be lost silently */
  async function attachProof(ids, ms, rec, okMsg) {
    try {
      var bad = false;
      for (var i = 0; i < ms.length; i++) {
        var j = await post('setPayProof', { studentIds: ids, month: ms[i], file: rec });
        if (!j || !j.result || j.result.n !== ids.length) bad = true;
      }
      if (bad) { toast('The proof is in Drive but the sheet did not keep it. Replace the code in Apps Script with the newest Code.gs and deploy a new version, then upload the proof again.', true); return false; }
      toast(okMsg); return true;
    } catch (x) {
      if (x && x.net) { ms.forEach(function (m) { op('setPayProof', { studentIds: ids, month: m, file: rec }); }); toast('No signal: the proof will be attached when you are back online.'); return true; }
      toast('Proof uploaded to Drive but could not be attached: ' + (x.message || x), true); return false;
    }
  }
  window.payUpload = function (ids, m) {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*,application/pdf'; inp.style.display = 'none';
    inp.onchange = async function () {
      var file = inp.files && inp.files[0]; inp.remove(); if (!file) return;
      try {
        toast('Uploading payment proof…');
        var r = await window.accReadBytes(file), st = S.students.find(function (s) { return s.id === ids[0]; });
        var j = await post('uploadFile', Object.assign({ mime: r.mime, kind: 'proof', b64: L.bytesToB64(r.bytes) }, window.evPayPlace(ids, [m], 'Payment proof', r.ext)));
        var rec = { id: j.result.id, name: j.result.name, mime: r.mime };
        ids.forEach(function (id) { var row = rowOf(id, m); if (row) row.proof = JSON.stringify(rec); });
        stash(); render();
        var okp = await attachProof(ids, [m], rec, 'Payment proof saved');
        if (okp) window.paySlipAsk(ids, m);
      } catch (x) { toast(x.message || String(x), true); }
    };
    document.body.appendChild(inp); inp.click();
  };
  /* ---- optional payment slip (the slip of paper, as a photo or PDF), kept with the proof ---- */
  window.paySlipAsk = function (ids, m) {
    var pr = confirmBox('Payment slip (optional)', '<div>Payment proof saved. Do you also want to add the payment slip?</div><div class="sub" style="margin-top:6px">The proof is the compulsory one. The slip is extra (a photo or PDF of the slip of paper). You can add it later from the bill.</div>', 'Add slip');
    var no = $('mno'), old = no.textContent; no.textContent = 'Skip';
    pr.then(function (ok) { no.textContent = old || 'Cancel'; if (ok) window.paySlipUpload(ids, m); });
  };
  window.paySlipUpload = function (ids, m) {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*,application/pdf'; inp.style.display = 'none';
    inp.onchange = async function () {
      var file = inp.files && inp.files[0]; inp.remove(); if (!file) return;
      try {
        toast('Uploading payment slip…');
        var r = await window.accReadBytes(file), st = S.students.find(function (s) { return s.id === ids[0]; });
        var j = await post('uploadFile', Object.assign({ mime: r.mime, kind: 'proof', b64: L.bytesToB64(r.bytes) }, window.evPayPlace(ids, [m], 'Payment slip', r.ext)));
        var rec = { id: j.result.id, name: j.result.name, mime: r.mime };
        var k = await post('setPaySlip', { studentIds: ids, month: m, file: rec });
        if (!k || !k.result || k.result.n < 1) { toast('The slip is in Drive but the sheet did not keep it. Update Code.gs in Apps Script (new version), then try again.', true); return; }
        ids.forEach(function (id) { var row = rowOf(id, m), pj = proofOf(row); if (row && pj) { pj.slip = rec; row.proof = JSON.stringify(pj); } });
        stash(); render(); toast('Payment slip saved');
      } catch (x) { toast(x.message || String(x), true); }
    };
    document.body.appendChild(inp); inp.click();
  };
  window.paySlipView = async function (ids, m) {
    var pr = ids.map(function (id) { return proofOf(rowOf(id, m)); }).filter(Boolean)[0]; if (!pr || !pr.slip) return;
    try {
      toast('Opening…'); var f = await window.accFetch(pr.slip);
      var blob = new Blob([f.bytes], { type: f.mime || 'application/octet-stream' });
      if (/pdf/i.test(f.mime)) { L.saveBlob(f.name || 'payment-slip.pdf', blob); return; }
      var url = URL.createObjectURL(blob), o = document.createElement('div');
      o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;padding:12px';
      o.innerHTML = '<img alt="Payment slip" src="' + url + '" style="max-width:100%;max-height:100%;object-fit:contain"><button class="btn" style="position:absolute;right:12px;top:12px;min-height:44px">Close</button>';
      o.onclick = function () { o.remove(); URL.revokeObjectURL(url); }; document.body.appendChild(o);
    } catch (x) { proofGone(x, ids, m, 1); }
  };
  /* the file can no longer be opened in Google Drive (deleted, or uploaded under another Drive): say so plainly and offer a new upload */
  function proofGone(x, ids, m, slip) {
    var msg = String((x && x.message) || x || '');
    if (/No item with the given ID|not found|permission|File not found/i.test(msg)) {
      confirmBox('Proof file cannot be opened', '<div>The saved proof file is no longer in Google Drive (it was deleted, moved, or saved under a different Google account). Upload the proof again to replace it.</div>', 'Upload again').then(function (ok) { if (ok) (slip ? window.paySlipUpload : window.payUpload)(ids, m); });
    } else toast(msg, true);
  }
  window.payView = async function (ids, m) {
    var pr = ids.map(function (id) { return proofOf(rowOf(id, m)); }).filter(Boolean)[0]; if (!pr) return;
    try {
      toast('Opening…'); var f = await window.accFetch(pr);
      var blob = new Blob([f.bytes], { type: f.mime || 'application/octet-stream' });
      if (/pdf/i.test(f.mime)) { L.saveBlob(f.name || 'payment-proof.pdf', blob); return; }
      var url = URL.createObjectURL(blob), o = document.createElement('div');
      o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;padding:12px';
      o.innerHTML = '<img alt="Payment proof" src="' + url + '" style="max-width:100%;max-height:100%;object-fit:contain"><button class="btn" style="position:absolute;right:12px;top:12px;min-height:44px">Close</button>';
      o.onclick = function () { o.remove(); URL.revokeObjectURL(url); }; document.body.appendChild(o);
    } catch (x) { proofGone(x, ids, m); }
  };

  /* ---- paid bills with no proof, for "Evidence to upload" ---- */
  window.payInfo = function (sid, m) { var r = rowOf(sid, m); return r ? { paidOn: r.paidOn || '', proof: proofOf(r), required: required(r) } : null; };
  window.pendingPayProofs = function () {
    var out = [];
    monthsWithLessons().forEach(function (mm) {
      groups(lines(mm), true).forEach(function (g) {
        if (!g.paid) return;
        var miss = g.items.map(function (i) { return i.st.id; }).filter(function (id) { var r = rowOf(id, g.key); return required(r) && !proofOf(r); });
        if (miss.length) out.push({ ids: miss, month: g.key, label: g.label + (g.wk ? ' (week ' + g.wk + ')' : ''), amount: g.total });
      });
    });
    return out.sort(function (a, b) { return a.month < b.month ? 1 : -1; });
  };
})();
