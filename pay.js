/* Student payments: jump from Outstanding to the right Billing month, and payment proof for every paid bill. */
(function () {
  'use strict';
  var L = window.SDLib;
  var PROOF_FROM = '2026-11-01';   // bills marked paid from November 2026 must have a proof; earlier ones can add one but are not required
  function paidOk(p) { return String(p.paid).toUpperCase() !== 'FALSE'; }
  function rowOf(sid, m) { return S.payments.filter(function (p) { return p.studentId === sid && p.month === m && paidOk(p); })[0]; }
  function proofOf(row) { try { var j = JSON.parse((row && row.proof) || 'null'); return j && j.id ? j : null; } catch (e) { return null; } }
  function required(row) { return row && String(row.paidOn || '') >= PROOF_FROM; }
  function mlabel(m) { var y = m.slice(0, 4), s = MONTHS[+m.slice(5) - 1]; return s.slice(0, 3) + (y === todayISO().slice(0, 4) ? '' : ' ' + y.slice(2)); }

  /* ---- months a student still owes ---- */
  window.payOwed = function () {
    var per = {};
    monthsWithLessons().forEach(function (mm) { lines(mm).forEach(function (x) { if (!x.paid && x.amount > 0) { var o = per[x.st.id] || (per[x.st.id] = {}); o[mm] = r2((o[mm] || 0) + x.amount); } }); });
    return per;
  };
  window.payChips = function (sid) {
    var o = window.payOwed()[sid] || {};
    return '<div class="mchs">' + Object.keys(o).sort().map(function (m) { return '<button class="mch" type="button" onclick="payGo(\'' + sid + '\',\'' + m + '\')" title="Open ' + MONTHS[+m.slice(5) - 1] + ' in Billing">' + mlabel(m) + ' · ' + rm(o[m]) + '</button>'; }).join('') + '</div>';
  };
  window.payFirst = function (sid) { var o = window.payOwed()[sid] || {}, k = Object.keys(o).sort(); if (k.length) window.payGo(sid, k[0]); else openStudent(sid); };
  window.payGo = function (sid, m) {
    var st = S.students.find(function (s) { return s.id === sid; });
    ui.month = m; ui.page = 'billing'; ui.hl = st ? (st.billTo || st.name) : ''; render();
    setTimeout(function () { var el = document.querySelector('.bill.hl'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); else $('view').scrollTop = 0; }, 60);
  };

  /* ---- the proof button on a bill ---- */
  window.payProofBtn = function (ids, m, paid) {
    if (!paid) return '';
    var rows = ids.map(function (id) { return rowOf(id, m); }).filter(Boolean), pr = rows.map(proofOf).filter(Boolean)[0];
    var idj = JSON.stringify(ids).replace(/"/g, '&quot;');
    if (pr) return '<button class="btn sm" onclick="payView(' + idj + ',\'' + m + '\')">View proof</button><button class="btn sm" onclick="payUpload(' + idj + ',\'' + m + '\')">Replace proof</button>';
    var need = rows.some(required);
    return '<button class="btn sm pri" onclick="payUpload(' + idj + ',\'' + m + '\')">Upload payment proof</button>' + (need ? '<span class="badge b-a">Proof needed</span>' : '');
  };
  window.payUpload = function (ids, m) {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*,application/pdf'; inp.style.display = 'none';
    inp.onchange = async function () {
      var file = inp.files && inp.files[0]; inp.remove(); if (!file) return;
      try {
        toast('Uploading payment proof…');
        var r = await window.accReadBytes(file), st = S.students.find(function (s) { return s.id === ids[0]; });
        var j = await post('uploadFile', { name: L.safeName('payment_proof_' + (st ? st.billTo || st.name : '') + '_' + m) + '.' + r.ext, mime: r.mime, kind: 'proof', b64: L.bytesToB64(r.bytes) });
        var rec = { id: j.result.id, name: j.result.name, mime: r.mime };
        ids.forEach(function (id) { var row = rowOf(id, m); if (row) row.proof = JSON.stringify(rec); });
        stash(); render(); toast('Payment proof saved');
        op('setPayProof', { studentIds: ids, month: m, file: rec });
      } catch (x) { toast(x.message || String(x), true); }
    };
    document.body.appendChild(inp); inp.click();
  };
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
    } catch (x) { toast(x.message || String(x), true); }
  };

  /* ---- paid bills with no proof, for "Evidence to upload" ---- */
  window.payInfo = function (sid, m) { var r = rowOf(sid, m); return r ? { paidOn: r.paidOn || '', proof: proofOf(r), required: required(r) } : null; };
  window.pendingPayProofs = function () {
    var out = [];
    monthsWithLessons().forEach(function (mm) {
      groups(lines(mm), true).forEach(function (g) {
        if (!g.paid) return;
        var miss = g.items.map(function (i) { return i.st.id; }).filter(function (id) { var r = rowOf(id, mm); return required(r) && !proofOf(r); });
        if (miss.length) out.push({ ids: miss, month: mm, label: g.label, amount: g.total });
      });
    });
    return out.sort(function (a, b) { return a.month < b.month ? 1 : -1; });
  };
})();
