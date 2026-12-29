// Browser test for Version 185: one-column student page, Resources limited to the student, Back bar on linked pages.
// Run: node --test tests/*.test.js   (needs Playwright with Chromium; skipped when it is not installed)
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const FX = require('./fixtures.js');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { }
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
function serve() {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, '127.0.0.1', () => res(s));
  });
}
// made-up resources: s1 takes CIE IGCSE Physics + Chemistry; s2 takes CIE AS (= A Level) Maths
function data() {
  const d = FX(), g = (id, board, level, subject) => ({ id, board, level, subject, syllabus: { name: subject + ' syllabus', file: null }, items: [{ id: id + 'i', name: subject + ' notes', file: null }] });
  d.portfolio.push({ studentId: '_res', data: JSON.stringify({ groups: [g('r1', 'CIE', 'IGCSE', 'Physics'), g('r2', 'CIE', 'IGCSE', 'Chemistry'), g('r3', 'Edexcel', 'IGCSE', 'Physics'), g('r4', 'CIE', 'IGCSE', 'Biology'), g('r5', 'CIE', 'A Level', 'Maths'), g('r6', 'CIE', 'A Level', 'Physics')] }) });
  d.students[0].syllabus = 'IGCSE';
  d.lessons.push({ id: 'l1', studentId: 's1', date: '2026-12-21', hours: 1.5, status: 'Present', note: '' });   // so the portfolio shows Open Attendance
  return d;
}
const SIZES = [['phone', 390, 844, true], ['tablet', 820, 1180, true], ['laptop', 1024, 768, false], ['desktop', 1440, 900, false]];

test('student page layout, scoped Resources and Back', { skip: !chromium && 'Playwright is not installed' }, async t => {
  const srv = await serve(), b = await chromium.launch(), errs = [];
  const url = 'http://127.0.0.1:' + srv.address().port + '/#students';
  async function page(w, h, touch) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch && w < 768, serviceWorkers: 'block' })).newPage();
    p.on('pageerror', e => errs.push(w + ': ' + e.message));
    await p.route('https://mock.local/**', r => { const j = JSON.parse(r.request().postData() || '{}'); return r.fulfill({ json: j.action === 'load' ? { data: data() } : { ok: 1 } }); });
    await p.addInitScript(() => localStorage.setItem('sd_cfg', JSON.stringify({ url: 'https://mock.local/exec', key: 'k' })));
    await p.goto(url); await p.waitForTimeout(1200); return p;
  }

  for (const [nm, w, h, touch] of SIZES) {
    await t.test(nm + ' ' + w + ' px: Details and Classes & Billing are one column', async () => {
      const p = await page(w, h, touch);
      for (const tab of ['details', 'billing']) {
        const r = await p.evaluate(async tab => {
          if (!window.SP || !SP.cur) studentForm('s1', tab); else SP.tab(tab, 1); await new Promise(r => setTimeout(r, 300));
          const pane = document.getElementById('spP-' + tab), cards = [...pane.querySelectorAll('.cols .sp-card')].filter(c => c.offsetParent).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
          const xs = new Set(cards.map(c => Math.round(c.getBoundingClientRect().left))), ws = cards.map(c => c.getBoundingClientRect().width);
          let gapsOk = true; for (let i = 1; i < cards.length; i++) { const g = cards[i].getBoundingClientRect().top - cards[i - 1].getBoundingClientRect().bottom; if (g < 8 || g > 20) gapsOk = false; }
          return { n: cards.length, lefts: xs.size, maxW: Math.max(...ws), gapsOk, x: document.documentElement.scrollWidth > innerWidth };
        }, tab);
        assert.ok(r.n >= 3, tab + ' has cards'); assert.equal(r.lefts, 1, tab + ' cards share one left edge');
        assert.ok(r.maxW <= 760, tab + ' cards at most 760 px wide: ' + r.maxW); assert.ok(r.gapsOk, tab + ' even vertical gaps'); assert.equal(r.x, false, 'no sideways scroll');
      }
      await p.context().close();
    });

    await t.test(nm + ' ' + w + ' px: Resources from the portfolio shows only that student, Back returns', async () => {
      const p = await page(w, h, touch);
      await p.evaluate(() => openPortfolio('s1')); await p.waitForTimeout(500);
      await p.click('#spPf button:has-text("Resources")'); await p.waitForTimeout(400);
      const r = await p.evaluate(() => ({ page: ui.page, txt: document.getElementById('view').innerText, h3: [...document.querySelectorAll('.rsg h3')].map(e => e.textContent), back: (() => { const e = document.querySelector('#view .sp-ret'); if (!e) return null; const b = e.getBoundingClientRect(); return { vis: b.width > 0 && b.height > 0 && b.top >= 0 && b.top < 200, h: b.height, txt: e.textContent }; })(), spHidden: document.getElementById('sp').hidden }));
      assert.equal(r.page, 'resources');
      assert.deepEqual(r.h3.sort(), ['CIE · IGCSE · Chemistry', 'CIE · IGCSE · Physics']);   // not Edexcel Physics, Biology or A Level
      assert.match(r.txt, /Resources · Test Alpha/);
      assert.ok(r.back && r.back.vis, 'Back bar visible at the top'); assert.match(r.back.txt, /Back to Test Alpha/);
      assert.ok(r.back.h >= (touch ? 44 : 36) - 0.5, 'Back is ' + r.back.h + ' px');
      await p.click('#view .sp-ret'); await p.waitForTimeout(400);
      const after = await p.evaluate(() => ({ sp: !!(window.SP && SP.cur && SP.cur.id === 's1'), vis: !document.getElementById('sp').hidden, tab: SP.cur && SP.cur.tab, bar: !!document.getElementById('spReturn'), st: ui.rs.st }));
      assert.deepEqual(after, { sp: true, vis: true, tab: 'pf', bar: false, st: null });
      // the menu's Resources still lists everything
      await p.evaluate(() => { SDNav.close(SDNav.top()); }); await p.waitForTimeout(300);
      await p.evaluate(() => document.querySelector('.nav[data-p="resources"]').click()); await p.waitForTimeout(300);
      assert.equal(await p.evaluate(() => document.querySelectorAll('.rsg').length), 6);
      await p.context().close();
    });
  }

  await t.test('linked pages from the portfolio keep the student page: Attendance and Billings, with browser Back', async () => {
    const p = await page(1440, 900, false);
    for (const [label, pg] of [['Open Attendance', 'attendance'], ['Open Billings', 'billing']]) {
      await p.evaluate(() => { if (!window.SP || !SP.cur) openPortfolio('s1'); }); await p.waitForTimeout(400);
      if (pg === 'attendance') { await p.evaluate(() => pf.sTab('physics')); await p.waitForTimeout(300); }   // a subject tab has the Attendance card
      const has = await p.evaluate(l => [...document.querySelectorAll('#spPf button')].some(b => b.textContent === l), label);
      assert.ok(has, label + ' button on the portfolio');
      await p.click('#spPf button:has-text("' + label + '")'); await p.waitForTimeout(400);
      assert.equal(await p.evaluate(() => ui.page), pg);
      assert.ok(await p.evaluate(() => !!document.querySelector('#view .sp-ret')), label + ': Back bar');
      await p.evaluate(() => render()); await p.waitForTimeout(200);
      assert.ok(await p.evaluate(() => !!document.querySelector('#view .sp-ret')), label + ': Back bar survives a redraw');
      await p.goBack(); await p.waitForTimeout(400);
      assert.equal(await p.evaluate(() => !!(SP.cur && !document.getElementById('sp').hidden)), true, label + ': browser Back returns to the student page');
    }
    // Classes & Billing → Monthly bills and invoices
    await p.evaluate(() => SP.tab('billing', 1)); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('#spP-billing [onclick*="SP.away"]').click()); await p.waitForTimeout(400);
    assert.equal(await p.evaluate(() => ui.page), 'billing');
    await p.click('#view .sp-ret'); await p.waitForTimeout(400);
    assert.equal(await p.evaluate(() => !document.getElementById('sp').hidden), true);
    await p.context().close();
  });

  await t.test('fallback: with no student page behind, Back goes to that student\'s portfolio', async () => {
    const p = await page(1440, 900, false);
    await p.evaluate(() => { rs.openStudent(pf.resScope('s1')); }); await p.waitForTimeout(400);
    assert.match(await p.evaluate(() => document.querySelector('#view .sp-ret').textContent), /Back to Test Alpha/);
    await p.click('#view .sp-ret'); await p.waitForTimeout(500);
    assert.deepEqual(await p.evaluate(() => ({ id: SP.cur && SP.cur.id, tab: SP.cur && SP.cur.tab })), { id: 's1', tab: 'pf' });
    await p.context().close();
  });

  await t.test('scope filter: board per subject, A Level covers AS, no board means any board', async () => {
    const p = await page(390, 844, true);
    const r = await p.evaluate(() => ({
      s2: rs.forScope(pf.resScope('s2')).map(g => g.id),
      noBoard: rs.forScope({ pairs: [{ board: '', level: 'IGCSE', subject: 'physics' }] }).map(g => g.id),
      none: rs.forScope({ pairs: [] }).length
    }));
    assert.deepEqual(r.s2, ['r5']); assert.deepEqual(r.noBoard.sort(), ['r1', 'r3']); assert.equal(r.none, 0);
    await p.context().close();
  });

  assert.deepEqual(errs, []);
  await b.close(); srv.close();
});
