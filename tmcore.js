/* tmcore.js (Version 184): class timing by date. Pure functions, no DOM and no app globals, so the browser (window.TMC)
   and the Node tests (require('./tmcore.js')) run the same code. Loaded without defer, before index.html's own script.

   A timing is {days: ['Mon', ...], t: {Mon: '16:00'}, h: default hours, dh: {Mon: 2} hours that differ, sf: {Mon: 's:Physics'}}.
   - cur:  the student row (what is in force now)
   - hist: past timings, oldest first: [{to: 'YYYY-MM-DD', t, h, dh?, d?: 'Mon,Thu', sf?}]; a period covers dates <= to
   - pend: one scheduled change: {from: 'YYYY-MM-DD', days, t, h, dh, sf, at}; it covers dates >= from until it is applied
   Dates are calendar dates in the app's time zone (Asia/Kuala_Lumpur, see todayISO in index.html): a change "from 12/01/27"
   takes effect at the start of that day in Malaysia, like rates (Rates.effectiveFrom) and start dates. */
(function (root) {
  'use strict';
  var DOW7 = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  function isISO(d) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d || ''))) return false;
    var x = new Date(d + 'T12:00:00Z');
    return !isNaN(x) && x.toISOString().slice(0, 10) === d;
  }
  function addDay(iso, n) { var x = new Date(iso + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
  function prevDay(iso) { return addDay(iso, -1); }
  function dowOf(iso) { return DOW7[(new Date(iso + 'T12:00:00Z').getUTCDay() + 6) % 7]; }
  function isTime(t) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t || '')); }
  function mins(t) { return +t.slice(0, 2) * 60 + +t.slice(3, 5); }
  function daysOf(v) { return (Array.isArray(v) ? v : String(v || '').split(',')).map(function (x) { return String(x).trim(); }).filter(Boolean); }
  function hoursOn(tm, day, fallback) { return +((tm.dh || {})[day]) || +tm.h || +fallback || 1; }

  /* the timing in force on a date: a past period, else the scheduled change once its day has come, else the student row */
  function at(cur, hist, pend, iso) {
    hist = hist || [];
    if (iso) {
      for (var i = 0; i < hist.length; i++) {
        var e = hist[i];
        if (iso <= e.to) return { t: e.t || {}, h: +e.h || +cur.h || 1, dh: e.dh || {}, days: e.d != null ? daysOf(e.d) : daysOf(cur.days), sf: e.sf || null, src: 'hist' };
      }
      if (pend && isISO(pend.from) && iso >= pend.from) return { t: pend.t || {}, h: +pend.h || +cur.h || 1, dh: pend.dh || {}, days: daysOf(pend.days), sf: pend.sf || null, src: 'pending' };
    }
    return { t: cur.t || {}, h: +cur.h || 1, dh: cur.dh || {}, days: daysOf(cur.days), sf: cur.sf || null, src: 'current' };
  }

  /* form rows -> a timing; the most common hours become the default, the rest per-day hours */
  function build(rows) {
    var on = rows.filter(function (r) { return r.on; }).sort(function (a, b) { return DOW7.indexOf(a.day) - DOW7.indexOf(b.day); });
    var n = {}; on.forEach(function (r) { var k = String(+r.hours); n[k] = (n[k] || 0) + 1; });
    var h = +Object.keys(n).sort(function (a, b) { return n[b] - n[a] || +a - +b; })[0] || 1, t = {}, dh = {}, sf = {};
    on.forEach(function (r) { t[r.day] = r.start; if (+r.hours !== h) dh[r.day] = +r.hours; if (r.f) sf[r.day] = r.f; });
    return { days: on.map(function (r) { return r.day; }), t: t, h: h, dh: dh, sf: sf };
  }
  function same(a, b) {   // same days, times and hours on every day
    var da = daysOf(a.days).slice().sort(), db = daysOf(b.days).slice().sort();
    if (da.join() !== db.join()) return false;
    return da.every(function (d) { return (a.t || {})[d] === (b.t || {})[d] && hoursOn(a, d) === hoursOn(b, d); });
  }

  /* checks for a change; ctx: {today, inForce (timing on that date), others: [{name, day, start, end}] (other classes on the
     first date of each weekday from the change on), pend (the change already scheduled, if any)}. Returns [{f, m}]; f names the field. */
  function validate(chg, ctx) {
    var err = [], from = chg.from, today = ctx.today;
    if (!from) err.push({ f: 'from', m: 'Enter the date the new timing starts (DD/MM/YY).' });
    else if (!isISO(from)) err.push({ f: 'from', m: 'Enter the date as DD/MM/YY, for example 12/01/27.' });
    else if (from < today) err.push({ f: 'from', m: 'Choose today or a later date. Past classes keep the timing they had.' });
    var on = chg.rows.filter(function (r) { return r.on; });
    if (!on.length) err.push({ f: 'days', m: 'Tick at least one class day.' });
    on.forEach(function (r) {
      if (!isTime(r.start)) err.push({ f: 'start:' + r.day, m: 'Enter the ' + r.day + ' start time as HH:MM in 24-hour time, for example 16:30.' });
      if (!(+r.hours >= 0.25 && +r.hours <= 12)) err.push({ f: 'hours:' + r.day, m: 'Enter the ' + r.day + ' hours, from 0.25 to 12.' });
      else if (isTime(r.start) && mins(r.start) + Math.round(+r.hours * 60) > 24 * 60) err.push({ f: 'hours:' + r.day, m: 'The ' + r.day + ' class must end by midnight.' });
    });
    if (err.length) return err;
    var nt = build(chg.rows);
    if (ctx.inForce && same(nt, ctx.inForce)) err.push({ f: 'days', m: 'This is the timing already in force on ' + dmy(from) + '. Change a day, time or hours.' });
    clashes(nt, ctx.others || []).forEach(function (c) {
      err.push({ f: 'start:' + c.day, m: c.day + ' ' + c.mine + ' overlaps ' + c.name + ' (' + c.other + '). One class at a time: choose another time.' });
    });
    return err;
  }
  function clashes(tm, others) {
    var out = [];
    daysOf(tm.days).forEach(function (d) {
      var s = mins(tm.t[d]), e = s + Math.round(hoursOn(tm, d) * 60);
      others.forEach(function (o) {
        if (o.day !== d || !isTime(o.start)) return;
        var os = mins(o.start), oe = o.end != null ? o.end : os + 60;
        if (os < e && oe > s) out.push({ day: d, name: o.name, mine: hm(s) + '\u2013' + hm(e), other: hm(os) + '\u2013' + hm(oe) });
      });
    });
    return out;
  }
  function hm(m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
  function dmy(iso) { return iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(2, 4); }

  /* the scheduled change's day has come: the row takes the new timing, the old one becomes a past period ending the day before.
     Safe to run twice (a reload can bring back the change before the save reached the sheet): nothing is added the second time. */
  function apply(cur, hist, pend) {
    hist = (hist || []).slice();
    var to = prevDay(pend.from), last = hist.length ? hist[hist.length - 1].to : '';
    var applied = same({ days: cur.days, t: cur.t, h: cur.h, dh: cur.dh }, pend) && last >= to;
    if (!applied && !(last >= to)) {
      var e = { to: to, t: cur.t || {}, h: +cur.h || 1, d: daysOf(cur.days).join(',') };
      if (cur.dh && Object.keys(cur.dh).length) e.dh = cur.dh;
      if (cur.sf && Object.keys(cur.sf).length) e.sf = cur.sf;
      hist.push(e);
    }
    return { cur: { days: daysOf(pend.days), t: pend.t || {}, h: +pend.h || 1, dh: pend.dh || {}, sf: pend.sf || {} }, hist: hist };
  }
  function due(pend, today) { return !!pend && isISO(pend.from) && pend.from <= today; }

  var TMC = { DOW7: DOW7, isISO: isISO, addDay: addDay, prevDay: prevDay, dowOf: dowOf, isTime: isTime, daysOf: daysOf, hoursOn: hoursOn, at: at, build: build, same: same, validate: validate, clashes: clashes, apply: apply, due: due };
  if (typeof module === 'object' && module.exports) module.exports = TMC; else root.TMC = TMC;
})(this);
