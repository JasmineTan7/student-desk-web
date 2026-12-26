/* Student Desk: Gemini structured output for "From message" (Planner) and receipt reading.
   Add this as a NEW script file in the Apps Script project (File > New > Script, name it GeminiStructured).
   Apps Script cannot load the @google/genai SDK, so this calls the same Gemini API the SDK uses
   (models/{model}:generateContent) with responseMimeType "application/json" and a responseSchema.

   Entry points (called from readHoliday and readReceipt):
     sdPlannerRead_(key, p)  -> the answer shape v38.js applyRead() already reads
     sdReceiptRead_(key, p)  -> the answer shape accounts.js readReceipt() reads, plus the new fields */

var SD_TZ = 'Asia/Kuala_Lumpur';
var SD_GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/';
var SD_MODELS = {
  planner: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'],   // fallback on 429 / 503 (and 404, a model name that does not exist)
  receipt: ['gemini-4-hydrogen', 'gemini-3.1-pro-preview']       // fallback on 429 / 503 / 404, or when the sums do not add up
};

/* ---------- one Gemini call with structured output ---------- */
function sdGemini_(key, model, system, parts, schema, maxTokens) {
  var res = UrlFetchApp.fetch(SD_GEMINI_URL + encodeURIComponent(model) + ':generateContent', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-goog-api-key': key },
    payload: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: parts }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0, maxOutputTokens: maxTokens || 4000 }
    })
  });
  var code = res.getResponseCode(), body = res.getContentText();
  if (code !== 200) { var e = new Error('Gemini ' + model + ' error ' + code + ': ' + String(body).slice(0, 200)); e.code = code; throw e; }
  var j = JSON.parse(body), c = (j.candidates || [])[0];
  var txt = c && c.content && c.content.parts ? c.content.parts.map(function (x) { return x.text || ''; }).join('') : '';
  if (!txt) { var e2 = new Error('Gemini ' + model + ' gave no answer' + (c && c.finishReason ? ' (' + c.finishReason + ')' : '') + '.'); e2.code = 0; throw e2; }
  return JSON.parse(txt);
}
function sdRetryable_(e) { return e && (e.code === 429 || e.code === 503 || e.code === 404); }

/* ---------- small helpers ---------- */
function sdToday_() { return Utilities.formatDate(new Date(), SD_TZ, 'yyyy-MM-dd'); }
function sdIsIso_(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')); }
function sdAddYears_(iso, n) { return (+iso.slice(0, 4) + n) + iso.slice(4); }
function sdDays_(a, b) { return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000); }
/* a date for a class or holiday: YYYY-MM-DD, or DD/MM or DD/MM/YY(YY). Without a year, the year that puts it closest ahead of today
   (more than 60 days in the past means next year: in December, 2/1 is January of next year). */
function sdDate_(s, today) {
  s = String(s || '').trim(); if (!s) return '';
  var m = /^(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?$/.exec(s), iso = '', hadYear = true;
  if (sdIsIso_(s)) iso = s;
  else if (m) { var y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : +today.slice(0, 4); hadYear = !!m[3]; iso = y + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2); }
  else return '';
  var dt = new Date(iso + 'T12:00:00Z'); if (isNaN(dt) || dt.toISOString().slice(0, 10) !== iso) return '';
  if ((!hadYear || iso.slice(0, 4) === today.slice(0, 4)) && sdDays_(iso, today) > 60) iso = sdAddYears_(iso, 1);   // year rollover
  return iso;
}
function sdTime_(s) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '').trim()); return m && +m[1] < 24 && +m[2] < 60 ? ('0' + m[1]).slice(-2) + ':' + m[2] : ''; }
function sdClean_(s) { return String(s == null ? '' : s).replace(/\*/g, '').replace(/\s+/g, ' ').trim(); }
function sdNum_(v) { return v === null || v === undefined || v === '' || isNaN(+v) ? null : Math.round(+v * 100) / 100; }

/* ================= Planner: "From message" ================= */
var SD_PLANNER_SCHEMA = {
  type: 'OBJECT',
  properties: {
    sessions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          student_name: { type: 'STRING', nullable: true },
          subject: { type: 'STRING', nullable: true },
          lesson_type: { type: 'STRING', enum: ['replacement', 'additional', 'holiday'] },
          date: { type: 'STRING', description: 'YYYY-MM-DD. The new class date; for a holiday, its first day.' },
          original_date: { type: 'STRING', nullable: true, description: 'YYYY-MM-DD. Replacement only: the class date being replaced.' },
          end_date: { type: 'STRING', nullable: true, description: 'YYYY-MM-DD. Holiday only: its last day when it runs over several days.' },
          start_time: { type: 'STRING', nullable: true, description: '24-hour HH:MM' },
          end_time: { type: 'STRING', nullable: true, description: '24-hour HH:MM' }
        },
        required: ['lesson_type', 'date'],
        propertyOrdering: ['student_name', 'subject', 'lesson_type', 'date', 'original_date', 'end_date', 'start_time', 'end_time']
      }
    },
    summary: { type: 'STRING', description: 'One short plain sentence saying what the message asks for.' }
  },
  required: ['sessions', 'summary'],
  propertyOrdering: ['sessions', 'summary']
};

function sdPlannerSystem_(today) {
  var wd = Utilities.formatDate(new Date(today + 'T12:00:00+08:00'), SD_TZ, 'EEEE');
  return 'You read WhatsApp messages sent to a private tutor in Malaysia and turn them into class sessions. ' +
    'Reference date: today is ' + today + ' (' + wd + '). Default timezone: Asia/Kuala_Lumpur (MYT, UTC+08:00). ' +
    'Rules:\n' +
    '1. Dates in messages are Malaysian day-first: DD/MM or DD/MM/YY (2/1 is 2 January, never February 1). Output every date as YYYY-MM-DD. ' +
    'When no year is given, use the year that makes the date the nearest one on or after about two months before today: if today is in December and the message says 31/12 and 2/1, they are ' + today.slice(0, 4) + '-12-31 and ' + (+today.slice(0, 4) + 1) + '-01-02. Weekday names ("this Saturday", "next Tue") are counted from today.\n' +
    '2. One message can hold several sessions. Give one item per date. Shared details stated once (student name, subject, lesson type, time) apply to every item they cover.\n' +
    '3. lesson_type: "replacement" when a class moves to another date (replace, reschedule, make up, swap, postpone): "date" is the NEW class date and "original_date" is the date of the class it replaces. ' +
    '"additional" for an extra class added on top of the normal ones. "holiday" when the student will be absent or the class is off (sick, travel, exam leave, holiday, cancel without a new date): "date" is the first day off and "end_date" the last day (null for one day).\n' +
    '4. Times: convert to 24-hour HH:MM. "10-1130am" is 10:00 to 11:30, "8-10pm" is 20:00 to 22:00, "10.30am" is 10:30, "2pm" is 14:00. A range without am/pm on its first part takes the am/pm of the second unless that would make the start later than the end. start_time and end_time are null when not stated.\n' +
    '5. Messages come in any style or language (English, Malay, Chinese, short notes, lists, forwarded WhatsApp text with timestamps). A forwarded message\'s own timestamp is when it was sent, not a class date. ' +
    'Messages often list the regular weekly slot and its dates, then mark ONE or MORE dates with a symbol such as ^ or * whose footnote gives a different time or date: only the marked dates are replacements. When only the time changes, date and original_date are the same day.\n' +
    '6. Ignore WhatsApp formatting (*bold*, _italic_; a * or ^ right after a date is a marker, not formatting), greetings, emojis, thanks and other filler. Copy the student name and subject as written, without asterisks.\n' +
    '7. Never invent a date or time that the message does not give. If the message has no session at all, return an empty sessions list.';
}

/* the AI answer -> the shape applyRead() in v38.js reads: {kind, names, classes:[{orig_date,date,start,end}], from, to, from_time, to_time, summary} */
function sdPlannerLegacy_(out, today) {
  var ss = (out.sessions || []).map(function (x) {
    return { student_name: sdClean_(x.student_name), subject: sdClean_(x.subject), lesson_type: String(x.lesson_type || '').toLowerCase(),
      date: sdDate_(x.date, today), original_date: sdDate_(x.original_date, today), end_date: sdDate_(x.end_date, today),
      start_time: sdTime_(x.start_time), end_time: sdTime_(x.end_time) };
  }).filter(function (x) { return x.date && /^(replacement|additional|holiday)$/.test(x.lesson_type); });
  var r = { kind: 'none', names: [], classes: [], from: '', to: '', from_time: '', to_time: '', summary: sdClean_(out.summary), sessions: ss };
  if (!ss.length) return r;
  var lt = ss[0].lesson_type, same = ss.filter(function (x) { return x.lesson_type === lt; });   // one kind per message, as before: the first one wins
  same.forEach(function (x) { if (x.student_name && r.names.indexOf(x.student_name) < 0) r.names.push(x.student_name); });
  if (lt === 'holiday') {
    r.kind = 'absence';   // the live readHoliday's word for it
    r.from = same.reduce(function (a, x) { return !a || x.date < a ? x.date : a; }, '');
    r.to = same.reduce(function (a, x) { var e = x.end_date && x.end_date >= x.date ? x.end_date : x.date; return e > a ? e : a; }, r.from);
    r.from_time = same[0].start_time; r.to_time = same[0].end_time;
  } else {
    r.kind = lt === 'replacement' ? 'replace' : 'add';
    r.classes = same.map(function (x) { return { orig_date: lt === 'replacement' ? x.original_date : '', date: x.date, start: x.start_time, end: x.end_time }; });
  }
  return r;
}

/* p = {text, today, students}; returns the legacy shape plus .model. Throws when both models fail (the caller can then try Groq). */
function sdPlannerRead_(key, p) {
  var today = sdIsIso_(p.today) ? p.today : sdToday_();
  var text = String(p.text || '').slice(0, 2500);   // asterisks stay: a * after a date can mark a replacement
  var names = (p.students || []).map(String).filter(Boolean).slice(0, 300);
  var user = 'Message:\n"""\n' + text + '\n"""' + (names.length ? '\n\nThe tutor\'s students (use one of these names when the message clearly means them): ' + names.join(', ') : '');
  var last;
  for (var i = 0; i < SD_MODELS.planner.length; i++) {
    try { var r = sdPlannerLegacy_(sdGemini_(key, SD_MODELS.planner[i], sdPlannerSystem_(today), [{ text: user }], SD_PLANNER_SCHEMA, 3000), today); r.model = SD_MODELS.planner[i]; return r; }
    catch (e) { last = e; if (!sdRetryable_(e)) break; }
  }
  throw last;
}

/* ================= Receipts, SST invoices and transfer slips ================= */
var SD_RECEIPT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    document_type: { type: 'STRING', enum: ['retail_receipt', 'tax_invoice', 'invoice', 'bank_transfer', 'ewallet_transfer', 'other'] },
    merchant_or_recipient: { type: 'STRING', nullable: true },
    reference_or_invoice_no: { type: 'STRING', nullable: true },
    transaction_date: { type: 'STRING', nullable: true, description: 'YYYY-MM-DD' },
    currency: { type: 'STRING', description: 'ISO code, MYR unless the document shows another currency' },
    line_items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { description: { type: 'STRING' }, quantity: { type: 'NUMBER', nullable: true }, unit_price: { type: 'NUMBER', nullable: true }, amount: { type: 'NUMBER' } },
        required: ['description', 'amount'], propertyOrdering: ['description', 'quantity', 'unit_price', 'amount']
      }
    },
    subtotal: { type: 'NUMBER', nullable: true },
    tax_amount: { type: 'NUMBER', nullable: true },
    service_charge: { type: 'NUMBER', nullable: true },
    discount: { type: 'NUMBER', nullable: true },
    total_amount: { type: 'NUMBER', nullable: true },
    payment_method: { type: 'STRING', nullable: true },
    math_verified: { type: 'BOOLEAN' },
    category: { type: 'STRING', description: 'One id from the tax category list' },
    reason: { type: 'STRING', description: 'One short sentence on why that category applies under Malaysian tax law' },
    extraction_notes: { type: 'STRING' }
  },
  required: ['document_type', 'currency', 'line_items', 'total_amount', 'math_verified', 'category', 'reason', 'extraction_notes'],
  propertyOrdering: ['document_type', 'merchant_or_recipient', 'reference_or_invoice_no', 'transaction_date', 'currency', 'line_items', 'subtotal', 'tax_amount', 'service_charge', 'discount', 'total_amount', 'payment_method', 'math_verified', 'category', 'reason', 'extraction_notes']
};

function sdReceiptSystem_(cats) {
  return 'You read Malaysian purchase documents for a self-employed private tutor: retail receipts, SST tax invoices, invoices, and bank or e-wallet transfer slips (DuitNow, Maybank2u, CIMB Clicks, Touch \'n Go eWallet, GrabPay, Boost). ' +
    'Rules:\n' +
    '1. transaction_date as YYYY-MM-DD. Malaysian documents print dates day-first: 05/03/2026 is 5 March 2026. Null if unreadable.\n' +
    '2. currency is MYR unless the document clearly shows another currency. Amounts are plain numbers without "RM".\n' +
    '3. merchant_or_recipient: the shop or company on a receipt or invoice; the person or business paid on a transfer slip.\n' +
    '4. reference_or_invoice_no: the invoice, receipt, bill or transaction reference number as printed.\n' +
    '5. line_items: each item bought with its line amount. A bank or e-wallet transfer has no items: give an empty list.\n' +
    '6. subtotal, tax_amount (SST or service tax), service_charge, discount (a positive number) and total_amount as printed; null when the document does not show one. total_amount is the amount actually paid.\n' +
    '7. payment_method as printed, for example "Cash", "Visa", "DuitNow QR", "Maybank2u", "TNG eWallet".\n' +
    '8. math_verified: true only if subtotal + tax_amount + service_charge - discount equals total_amount within 0.02 (treat a missing part as 0; with no subtotal, use the sum of line_items). For a transfer slip with only a total, true.\n' +
    '9. category: the closest id from this list (id = label):\n' + String(cats || '') + '\nreason: one short sentence on why that category applies under Malaysian tax law.\n' +
    '10. extraction_notes: anything unclear, cut off or guessed, in one or two short sentences; empty if nothing.\n' +
    '11. Never invent a number, date or name that is not on the document.';
}

/* our own check of the sums (the model's math_verified is not trusted on its own) */
function sdMathOk_(r) {
  var total = sdNum_(r.total_amount); if (total === null) return false;
  var items = (r.line_items || []).map(function (x) { return sdNum_(x.amount); }).filter(function (v) { return v !== null; });
  var sub = sdNum_(r.subtotal);
  if (sub === null) sub = items.length ? items.reduce(function (a, b) { return a + b; }, 0) : null;
  if (sub === null) return /transfer/.test(String(r.document_type || '')) || (sdNum_(r.tax_amount) === null && sdNum_(r.service_charge) === null && sdNum_(r.discount) === null);
  var calc = sub + (sdNum_(r.tax_amount) || 0) + (sdNum_(r.service_charge) || 0) - Math.abs(sdNum_(r.discount) || 0);
  return Math.abs(calc - total) <= 0.02;
}

/* the AI answer -> what accounts.js reads ({date,item,vendor,amount,category,reason}) plus the new fields */
function sdReceiptLegacy_(r) {
  var items = (r.line_items || []).map(function (x) { return sdClean_(x.description); }).filter(Boolean);
  var who = sdClean_(r.merchant_or_recipient), transfer = /transfer/.test(String(r.document_type || ''));
  var item = items.length ? (items.slice(0, 3).join(', ') + (items.length > 3 ? ' and ' + (items.length - 3) + ' more' : '')) : (transfer && who ? 'Transfer to ' + who : '');
  var d = String(r.transaction_date || '').trim(), m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(d);
  if (m) d = m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return {
    date: sdIsIso_(d) ? d : '', item: item.slice(0, 120), vendor: who.slice(0, 120), amount: sdNum_(r.total_amount) || 0,
    category: sdClean_(r.category), reason: sdClean_(r.reason),
    document_type: String(r.document_type || ''), reference: sdClean_(r.reference_or_invoice_no), payment_method: sdClean_(r.payment_method),
    currency: (sdClean_(r.currency) || 'MYR').toUpperCase(), subtotal: sdNum_(r.subtotal), tax_amount: sdNum_(r.tax_amount),
    service_charge: sdNum_(r.service_charge), discount: sdNum_(r.discount), line_items: r.line_items || [],
    math_verified: sdMathOk_(r), notes: sdClean_(r.extraction_notes)
  };
}

/* p = {b64, mime, cats}. Primary model first; the fallback on 429/503/404, or when the sums do not add up. */
function sdReceiptRead_(key, p) {
  var mime = String(p.mime || 'image/jpeg');
  if (!/^(application\/pdf|image\/(jpeg|png|webp))$/.test(mime)) throw new Error('Only JPG, PNG, WEBP and PDF files can be read automatically.');
  var parts = [{ inlineData: { mimeType: mime, data: String(p.b64 || '') } }, { text: 'Read this document.' }], sys = sdReceiptSystem_(p.cats);
  var best = null, last = null;
  for (var i = 0; i < SD_MODELS.receipt.length; i++) {
    try {
      var r = sdReceiptLegacy_(sdGemini_(key, SD_MODELS.receipt[i], sys, parts, SD_RECEIPT_SCHEMA, 4000)); r.model = SD_MODELS.receipt[i];
      if (r.math_verified) return r;
      if (!best) best = r;   // keep the first reading in case the fallback fails
    } catch (e) { last = e; if (!sdRetryable_(e)) break; }
  }
  if (best) { best.notes = ('The amounts do not add up (subtotal + tax + service charge - discount is not the total). ' + best.notes).trim(); return best; }
  throw last || new Error('Could not read the receipt.');
}
