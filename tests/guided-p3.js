/* Phase 3 (2027.01.03): Assign step, quick chips, 2-tap chip / 3-tap unit order path, Quick Order & Units tab removed. */
const { webkit, chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const URL = 'file://' + ROOT + '/index.html#noautoplay#nowhatsnew';
let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; }
  else { fail++; console.error('  FAIL:', msg); }
}

const engines = [
  ['webkit', () => webkit.launch({ executablePath: '/home/box/.cache/ms-playwright/webkit-2272/pw_run.sh' })],
  ['chromium', () => chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })],
];

(async () => {
  for (const [vn, launch] of engines) {
    console.log('\n# ' + vn + ': Phase 3 Assign step & order paths');
    const browser = await launch();
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => {
      if (/ResizeObserver/.test(e.message)) return;
      errs.push(e.message);
    });

    await p.goto(URL);
    await p.waitForFunction(() => window.__sizeup && window.__sizeup.ready);
    await p.waitForTimeout(300);
    await p.locator('#heroHouse').tap();
    await p.selectOption('#roomSel', 'liv');
    await p.locator('#toDial').tap();
    await p.locator('#toBoard').tap();
    await p.waitForTimeout(400);

    // Arrive -> Size-up -> Report -> Assign
    await p.click('#stepMain');
    await p.click('#stepMain');
    await p.click('#stepMain');

    const assignState = await p.evaluate(() => {
      const z = window.__sizeup;
      const utab = document.querySelector('#tabbar [data-pane="units"]');
      return {
        step: z.A.step,
        pane: z.A.pane,
        kicker: document.querySelector('#pane-units .kicker')?.textContent.trim(),
        h3: document.querySelector('#pane-units h3')?.textContent.trim(),
        lineChips: [...document.querySelectorAll('#lineQuick button')].map(b => b.textContent.trim()),
        hasSupply: !!document.querySelector('#chipSupply'),
        hasSearch: !!document.querySelector('#chipSearch'),
        unitCount: document.querySelectorAll('#coList .corow2').length,
        qoBtn: !!document.querySelector('[data-sheet="qo"]'),
        qoSheet: !!document.querySelector('#sh-qo'),
        unitsTabHidden: !utab || utab.hidden,
        cmdVisible: !document.querySelector('#tabbar [data-pane="command"]').hidden,
        chkVisible: !document.querySelector('#tabbar [data-pane="check"]').hidden,
        stepMain: document.querySelector('#stepMain').textContent.trim(),
        proto: document.body.innerText.includes('Training prototype'),
      };
    });

    ok(assignState.step === 'assign' && assignState.pane === 'units', vn + ' on Assign step (pane-units)');
    ok(assignState.kicker === 'STEP 4 OF 5 · ASSIGN', vn + ' Assign kicker present');
    ok(assignState.h3 === 'Give your first orders', vn + ' Assign heading present');
    ok(assignState.lineChips.length >= 1, vn + ' quick line chip present');
    ok(assignState.hasSupply && assignState.hasSearch, vn + ' Water supply and Primary search chips present');
    ok(assignState.unitCount >= 3, vn + ' unit rows rendered');
    ok(!assignState.qoBtn && !assignState.qoSheet, vn + ' Quick Order button and sheet removed');
    ok(assignState.unitsTabHidden, vn + ' Units tab hidden in tabbar');
    ok(assignState.cmdVisible && assignState.chkVisible, vn + ' Command and Checklist tabs still visible');
    ok(assignState.stepMain === 'Done Assigning · Reassess', vn + ' stepMain reads Done Assigning · Reassess');
    ok(assignState.proto, vn + ' Training prototype label present');

    const minChip = await p.evaluate(() => {
      const els = [...document.querySelectorAll('#assignChips button')].filter(el => el.offsetWidth > 0);
      return Math.min(...els.map(el => Math.min(el.getBoundingClientRect().width, el.getBoundingClientRect().height)));
    });
    ok(minChip >= 43.5, vn + ' Assign chips >= 44pt (min ' + minChip.toFixed(1) + ')');

    // 1) Order from a chip: 2 taps
    const beforeChip = await p.evaluate(() => window.__sizeup.A.scn.actions.filter(a => a.kind === 'line').length);
    let chipTaps = 0;
    await p.click('#lineQuick button'); chipTaps++;
    await p.waitForSelector('#sh-target.on');
    const tgtInfo = await p.evaluate(() => {
      const els = [...document.querySelectorAll('#sh-target button, #sh-target summary')].filter(el => el.offsetWidth > 0);
      return {
        title: document.querySelector('#tgtTitle').textContent.trim(),
        note: document.querySelector('#tgtNote').textContent.trim(),
        hiCount: document.querySelectorAll('#tgtBody .tgtchip.hi').length,
        minH: Math.min(...els.map(el => el.getBoundingClientRect().height)),
      };
    });
    ok(tgtInfo.title === 'Line to…', vn + ' target sheet title is Line to…');
    ok(/Goes to the soonest engine/.test(tgtInfo.note), vn + ' target sheet footer names soonest engine');
    ok(tgtInfo.hiCount >= 1, vn + ' target sheet shows burning-now target chip(s)');
    ok(tgtInfo.minH >= 43.5, vn + ' target sheet controls >= 44pt (min ' + tgtInfo.minH.toFixed(1) + ')');

    await p.click('#tgtBody .tgtchip.hi'); chipTaps++;
    const afterChip = await p.evaluate(() => ({
      lines: window.__sizeup.A.scn.actions.filter(a => a.kind === 'line').length,
      sheetOpen: document.querySelector('#sh-target').classList.contains('on'),
    }));
    ok(chipTaps === 2 && afterChip.lines === beforeChip + 1 && !afterChip.sheetOpen, vn + ' chip order placed in 2 taps and sheet closed');

    // 2) Order from a unit: 3 taps
    const beforeUnit = await p.evaluate(() => window.__sizeup.A.scn.actions.filter(a => a.kind === 'assign').length);
    let unitTaps = 0;
    await p.click('.corow2[data-co="E2"] .cohead'); unitTaps++;
    await p.waitForSelector('.corow2[data-co="E2"].open .copanel');
    await p.click('.corow2[data-co="E2"] .copanel [data-k="search1"]'); unitTaps++;
    await p.waitForSelector('.corow2[data-co="E2"] .cowhere [data-tgt]:not([disabled])');
    await p.click('.corow2[data-co="E2"] .cowhere [data-tgt]:not([disabled])'); unitTaps++;
    const afterUnit = await p.evaluate(() => window.__sizeup.A.scn.actions.filter(a => a.kind === 'assign').length);
    ok(unitTaps === 3 && afterUnit === beforeUnit + 1, vn + ' unit order placed in 3 taps');
    await p.click('.corow2[data-co="E2"].open .co-top .x');

    // 3) Water supply & Primary search chips
    const beforeSup = await p.evaluate(() => window.__sizeup.A.scn.actions.filter(a => a.kind === 'supply').length);
    await p.click('#chipSupply');
    const afterSup = await p.evaluate(() => window.__sizeup.A.scn.actions.filter(a => a.kind === 'supply').length);
    ok(afterSup === beforeSup + 1, vn + ' Water supply chip places supply order');

    const beforeSearch = await p.evaluate(() => window.__sizeup.A.scn.actions.filter(a => a.kind === 'search').length);
    await p.click('#chipSearch');
    await p.waitForSelector('#sh-target.on');
    await p.click('#tgtBody [data-sf]');
    const afterSearch = await p.evaluate(() => window.__sizeup.A.scn.actions.filter(a => a.kind === 'search').length);
    ok(afterSearch === beforeSearch + 1, vn + ' Primary search chip places search order in 2 taps');

    // 4) Done Assigning -> Reassess -> Assign Units
    await p.click('#stepMain');
    const reass = await p.evaluate(() => ({ step: window.__sizeup.A.step, main: document.querySelector('#stepMain').textContent.trim() }));
    ok(reass.step === 'reassess' && reass.main === 'Assign Units', vn + ' Done Assigning goes to Reassess with Assign Units button');
    await p.click('#stepMain');
    ok((await p.evaluate(() => window.__sizeup.A.step)) === 'assign', vn + ' Assign Units returns to Assign');

    // 5) Command and Checklist tabs still work
    await p.click('#tabbar [data-pane="command"]');
    ok((await p.evaluate(() => window.__sizeup.A.pane)) === 'command', vn + ' Command tab opens');
    await p.click('#tabbar [data-pane="check"]');
    ok((await p.evaluate(() => window.__sizeup.A.pane)) === 'check', vn + ' Checklist tab opens');

    // 6) Saved drill fixture still opens
    const fixPath = path.join(ROOT, 'tests/fixtures/saved-2026.12.31-house.json');
    if (fs.existsSync(fixPath)) {
      const raw = fs.readFileSync(fixPath, 'utf8');
      await p.evaluate(txt => {
        const f = new File([txt], 'saved.json', { type: 'application/json' });
        const dt = new DataTransfer(); dt.items.add(f);
        const inp = document.querySelector('#loadIn'); inp.files = dt.files;
        inp.dispatchEvent(new Event('change'));
      }, raw);
      await p.waitForTimeout(300);
      const loaded = await p.evaluate(() => !!window.__sizeup.A.S && document.querySelector('#s-run').classList.contains('on'));
      ok(loaded, vn + ' saved drill fixture opens cleanly');
    }

    ok(errs.length === 0, vn + ' no page errors: ' + errs.join(' | '));
    await browser.close();
  }
  console.log(`\nguided-p3: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
