// Browser integration test for "Change class timing" (timing.js + index.html + tmcore.js), with a mocked Apps Script.
// Run: node --test tests/*.test.js   (needs Playwright with Chromium; skipped when it is not installed)
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const FX = require('./fixtures.js');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { }
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

function serve() {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]) === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0]));
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, '127.0.0.1', () => res(s));
  });
}

test('change class timing in the app', { skip: !chromium && 'Playwright is not installed' }, async t => {
  const srv = await serve(), b = await chromium.launch(), ops = [], errs = [];
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' })).newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.route('https://mock.local/**', r => { const j = JSON.parse(r.request().postData() || '{}'); if (j.action === 'load') return r.fulfill({ json: { data: FX() } }); if (j.action === 'batch') ops.push(...j.p.ops); else ops.push({ action: j.action, p: j.p }); return r.fulfill({ json: { ok: 1 } }); });
  await p.addInitScript(() => localStorage.setItem('sd_cfg', JSON.stringify({ url: 'https://mock.local/exec', key: 'k' })));
  await p.goto('http://127.0.0.1:' + srv.address().port + '/#students'); await p.waitForTimeout(1500);
  const ev = (f, a) => p.evaluate(f, a), wait = ms => p.waitForTimeout(ms);
  const D = await ev(() => { const t = todayISO(); return { today: t, y: addD(t, -1), f10: addD(t, 10), f9: addD(t, 9), f20: addD(t, 20), f19: addD(t, 19) }; });
  // open the form from the student page, fill the date and Monday's time, save, confirm
  async function change(sid, fromIso, edit) {
    await ev(sid => { if (window.SP && SP.cur) SDNav.close(SDNav.top()); studentForm(sid, 'billing'); }, sid); await wait(300);
    await p.click('text=Change timing from a date'); await wait(300);
    await ev(([d, e]) => { document.getElementById('tcFrom').value = d ? dmy(d) : ''; Object.keys(e).forEach(k => { const [day, f] = k.split('.'); const el = document.getElementById({ on: 'tcC-', t: 'tcT-', h: 'tcH-' }[f] + day); if (f === 'on') { el.checked = e[k]; el.dispatchEvent(new Event('change')); } else el.value = e[k]; }); }, [fromIso, edit]);
    await p.click('#dfoot .pri'); await wait(300);
  }
  const confirm = async () => { await p.click('#myes'); await wait(500); };
  const errors = () => ev(() => [...document.querySelectorAll('#drawer .fld-err')].map(e => e.textContent));

  await t.test('validation: missing and past effective dates, double booking', async () => {
    await change('s1', '', {});
    assert.match((await errors())[0], /Enter the date the new timing starts/);
    await change('s1', D.y, {});
    assert.match((await errors())[0], /today or a later date/);
    await change('s1', D.f10, { 'Sat.on': true, 'Sat.t': '11:00', 'Sat.h': '1' });   // Test Beta's group class is Sat 10:00–12:00
    assert.match((await errors()).join(' '), /Sat 11:00–12:00 overlaps Test Beta/);
    await change('s5', D.f10, { 'Sat.t': '10:30' });   // the same group class as Test Beta: not a clash
    assert.deepEqual(await errors(), []);
    await ev(() => { document.getElementById('mno').click(); }); await wait(300);
    assert.equal(await ev(() => !!tfMap().s5), false);
  });

  await t.test('immediate change: from today, earlier days keep the old timing', async () => {
    await change('s1', D.today, { 'Mon.t': '17:00' });
    assert.match(await ev(() => document.getElementById('mt').textContent), /from today/);
    await confirm();
    const r = await ev(D => { const s = S.students.find(x => x.id === 's1'); return { row: s.times, before: schedAt(s, D.y).t.Mon, now: schedAt(s, D.today).t.Mon, pend: !!tfMap().s1, hist: JSON.parse(S.settings.timeHist).s1 }; }, D);
    assert.equal(r.row, '{"Mon":"17:00","Thu":"20:00"}');
    assert.equal(r.before, '16:00'); assert.equal(r.now, '17:00'); assert.equal(r.pend, false);
    assert.equal(r.hist[r.hist.length - 1].to, D.y);
    assert.ok(ops.some(o => o.action === 'saveStudent' && o.p.id === 's1' && /17:00/.test(o.p.times)));
    assert.ok(ops.some(o => o.action === 'saveSettings' && o.p.timeHist));
  });

  await t.test('future-dated change: previous timing before effectiveFrom, new on and after', async () => {
    await change('s1', D.f10, { 'Mon.t': '18:00' });
    await confirm();
    const r = await ev(D => { const s = S.students.find(x => x.id === 's1'); return { row: s.times, pend: tfMap().s1, d9: schedAt(s, D.f9).t.Mon, d10: schedAt(s, D.f10).t.Mon, d30: schedAt(s, addD(D.f10, 20)).t.Mon, note: (document.querySelector('.tc-note') || {}).innerText || '' }; }, D);
    assert.equal(r.row, '{"Mon":"17:00","Thu":"20:00"}');   // the student row is not overwritten early
    assert.equal(r.pend.from, D.f10);
    assert.equal(r.d9, '17:00'); assert.equal(r.d10, '18:00'); assert.equal(r.d30, '18:00');
    assert.match(r.note, /New timing from/);
    // the Planner's generated classes follow the same dates
    const pl = await ev(D => { const mon = d => { let x = d; while (dowOf(x) !== 'Mon') x = addD(x, 1); return x; }; const a = mon(D.today), b = mon(D.f10); const f = iso => (classesOn(iso, true).find(c => c.sid === 's1') || {}); return [a < D.f10 ? f(a) : null, f(b)].map(c => c && (c.time || c.start || c.sm)); }, D);
    assert.ok(pl[1] && /18:00|1080/.test(String(pl[1])), 'planner shows the new time on/after the date: ' + pl);
    if (pl[0]) assert.ok(/17:00|1020/.test(String(pl[0])), 'planner shows the old time before the date: ' + pl);
    await ev(() => { SDNav.close(SDNav.top()); go('students'); }); await wait(300);
    assert.match(await ev(() => document.getElementById('view').innerText), /New timing/);
  });

  await t.test('overriding the pending change', async () => {
    await change('s1', D.f20, { 'Mon.t': '19:00' });
    assert.match(await ev(() => document.getElementById('mt').textContent), /Replace the scheduled change/);
    await confirm();
    const r = await ev(D => { const s = S.students.find(x => x.id === 's1'); return { pend: tfMap().s1, d10: schedAt(s, D.f10).t.Mon, d19: schedAt(s, D.f19).t.Mon, d20: schedAt(s, D.f20).t.Mon }; }, D);
    assert.equal(r.pend.from, D.f20);
    assert.equal(r.d10, '17:00'); assert.equal(r.d19, '17:00'); assert.equal(r.d20, '19:00');
  });

  await t.test('cancelling the pending change', async () => {
    await ev(() => { if (window.SP && SP.cur) SDNav.close(SDNav.top()); studentForm('s1', 'billing'); }); await wait(300);
    await p.click('.tc-note .dng'); await wait(200); await confirm();
    assert.equal(await ev(() => !!tfMap().s1), false);
    assert.equal(await ev(D => schedAt(S.students.find(x => x.id === 's1'), D.f20).t.Mon, D), '17:00');
  });

  await t.test('a scheduled change is applied when its day comes', async () => {
    await ev(D => { tfSet('s2', { from: D.today, days: ['Sun'], t: { Sun: '09:00' }, h: 2, dh: {}, sf: { Sun: 'g:G Maths 28' }, at: D.y }); render(); }, D); await wait(300);
    const r = await ev(D => { const s = S.students.find(x => x.id === 's2'); return { days: s.days, times: s.times, pend: !!tfMap().s2, yDays: schedDays(s, D.y), slot: s.slotFor }; }, D);
    assert.equal(r.days, 'Sun'); assert.equal(r.times, '{"Sun":"09:00"}'); assert.equal(r.pend, false);
    assert.deepEqual(r.yDays, ['Sat']);   // yesterday was still a Saturday class
    assert.equal(r.slot, '{"Sun":"g:G Maths 28"}');
  });

  assert.deepEqual(errs, []);
  await b.close(); srv.close();
});
