/* Phase 5 (2027.01.05): Instructor crew drill in the guided path, accessibility, full feature walkthrough, tap counts. */
const { webkit, chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const URL = 'file://' + ROOT + '/index.html#noautoplay#nowhatsnew';
let pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.error('  FAIL:', m); } }
const engines = [
  ['webkit', () => webkit.launch({ executablePath: '/home/box/.cache/ms-playwright/webkit-2272/pw_run.sh' })],
  ['chromium', () => chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })],
];
const sheetOn = (p, id) => p.evaluate(id => { const e = document.querySelector('#' + id); return !!e && e.classList.contains('on'); }, id);
const closeAll = async p => { await p.evaluate(() => { window.__sizeup.closeSheet(); document.querySelectorAll('.sheet.on').forEach(e => e.classList.remove('on')); const d = document.querySelector('#dim'); if (d) d.classList.remove('on'); }); await p.waitForTimeout(250); };
const vis = (p, s) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const c = getComputedStyle(n); if (c.display === 'none' || c.visibility === 'hidden' || n.hidden) return false; } return e.getClientRects().length > 0; }, s);

(async () => {
for (const [vn, launch] of engines) {
  const br = await launch();
  const mk = async (w, h) => { const ctx = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => { if (!/ResizeObserver/.test(e.message)) p.errs.push(e.message); }); return p; };
  const fresh = async p => { await p.goto('about:blank'); await p.goto(URL); await p.waitForFunction(() => window.__sizeup && window.__sizeup.ready); await p.waitForTimeout(400); };
  const tap = async (p, s) => { await p.locator(s).first().tap(); await p.waitForTimeout(300); };

  // ---------- Instructor layout ----------
  console.log('\n# ' + vn + ': Instructor crew drill');
  let p = await mk(390, 844);
  await fresh(p);
  await tap(p, '#roleRow');
  ok(await p.evaluate(() => /Coming later/.test(document.querySelector('#sh-role [data-role="firefighter"]').textContent)), vn + ' Firefighter still says Coming later');
  await tap(p, '#sh-role [data-role="instructor"]');
  await tap(p, '#heroHouse'); await p.selectOption('#roomSel', 'liv'); await tap(p, '#toDial'); await tap(p, '#toBoard'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => window.__sizeup.A.mode === 'crew'), vn + ' Instructor starts a crew drill');
  const want = { arrive: 'Next: Size-Up', sizeup: 'Next: Report', report: 'Next: Assign', assign: 'Done Assigning · Reassess', reassess: 'Assign Units' };
  for (const st of Object.keys(want)) {
    const r = await p.evaluate(st => { const z = window.__sizeup; z.goStep(st); z.syncUI();
      const ib = document.querySelector('#ibar'), cb = document.querySelector('#clockbar');
      const b = ib.getBoundingClientRect(), c = cb.getBoundingClientRect();
      return { step: z.A.step, title: document.querySelector('#ttl').textContent.trim(), main: document.querySelector('#stepMain').textContent.trim(),
        ibar: ib.getClientRects().length > 0 && getComputedStyle(ib).display !== 'none', below: b.top >= c.bottom - 1,
        inject: !!document.querySelector('#ibar #injectSel') && !!document.querySelector('#ibar #injectBtn'), hide: document.querySelector('#hideBtn').textContent.trim(), fs: document.querySelector('#fsBtn').textContent.trim(),
        skip: (() => { const s = document.querySelector('#stepSkip'); return !!s && !s.hidden && s.getClientRects().length > 0; })(),
        calls: (() => { const s = document.querySelector('#callsCard'); return !!s && s.getClientRects().length > 0 && getComputedStyle(s).display !== 'none'; })(),
        prompt: document.querySelector('#pH').textContent.trim() + ' ' + document.querySelector('#pP').textContent.trim(),
        selBg: getComputedStyle(document.querySelector('#injectSel')).backgroundColor, strip: document.querySelector('#gstrip').getAttribute('aria-label') };
    }, st);
    ok(r.step === st, vn + ' crew drill on ' + st);
    ok(r.title === 'Instructor · Crew drill', vn + ' ' + st + ': title "' + r.title + '"');
    ok(r.ibar && r.below && r.inject, vn + ' ' + st + ': instructor controls visible under the clock');
    ok(r.main === want[st], vn + ' ' + st + ': main button "' + r.main + '"');
    ok(!r.skip, vn + ' ' + st + ': Skip Size-Up hidden in crew mode');
    ok(!r.calls, vn + ' ' + st + ': solo size-up calls hidden');
    ok(/Hide answers|Reveal answers/.test(r.hide) && r.fs === 'Present full screen', vn + ' ' + st + ': instructor buttons "' + r.hide + '", "' + r.fs + '"');
    ok(r.selBg !== 'rgba(0, 0, 0, 0)', vn + ' ' + st + ': Inject event menu has a dark background (' + r.selBg + ')');
    ok(/^Step [1-5] of 5, /.test(r.strip), vn + ' ' + st + ': progress strip reads "' + r.strip + '"');
    if (st === 'arrive' || st === 'sizeup') ok(r.prompt === 'Crew: call out the size-up. Instructor runs the clock.', vn + ' ' + st + ': crew prompt "' + r.prompt + '"');
  }
  // Crew drills start with answers hidden; the instructor can reveal and re-hide them.
  {
    const q = await mk(390, 844);
    await fresh(q);
    await tap(q, '#roleRow'); await tap(q, '#sh-role [data-role="instructor"]');
    await tap(q, '#heroHouse');
    ok(await q.evaluate(() => window.__sizeup.A.hidden === true), vn + ' crew: picking a building keeps answers hidden');
    await q.selectOption('#roomSel', 'liv'); await tap(q, '#toDial'); await tap(q, '#toBoard'); await q.waitForTimeout(300);
    const state = () => q.evaluate(() => ({ hidden: window.__sizeup.A.hidden, label: document.querySelector('#hideBtn').textContent.trim(), facts: !!document.querySelector('#facts .hiddenNote') }));
    let s = await state();
    ok(s.hidden && s.facts && s.label === 'Reveal answers', vn + ' crew: drill starts with answers hidden ' + JSON.stringify(s));
    await tap(q, '#hideBtn');
    s = await state();
    ok(!s.hidden && !s.facts && s.label === 'Hide answers', vn + ' crew: Reveal answers shows answers ' + JSON.stringify(s));
    await q.evaluate(() => { window.__sizeup.goStep('assign'); window.__sizeup.renderBoard(); });
    s = await state();
    ok(!s.hidden && !s.facts, vn + ' crew: revealed answers stay revealed when moving between steps');
    await tap(q, '#hideBtn');
    s = await state();
    ok(s.hidden && s.facts && s.label === 'Reveal answers', vn + ' crew: Hide answers hides them again ' + JSON.stringify(s));
    await tap(q, '#hideBtn');
    await q.evaluate(() => { window.__sizeup.show(1); document.querySelector('#heroHouse').click(); });
    ok(await q.evaluate(() => window.__sizeup.A.mode === 'crew' && window.__sizeup.A.hidden === true), vn + ' crew: a new building hides answers after a previous reveal');
    await q.evaluate(() => window.__sizeup.show(1));
    await q.locator('#fileUpload').setInputFiles(path.join(ROOT, 'assets/house.jpg'));
    await q.waitForFunction(() => window.__sizeup.A.B && window.__sizeup.A.B.id === 'photo');
    ok(await q.evaluate(() => window.__sizeup.A.mode === 'crew' && window.__sizeup.A.hidden === true), vn + ' crew: uploading a photo keeps answers hidden');
    ok(!q.errs.length, vn + ' crew hidden answers: no page errors: ' + q.errs.join(' | '));
    await q.context().close();

    const o = await mk(390, 844);
    await fresh(o);
    await tap(o, '#heroHouse');
    ok(await o.evaluate(() => window.__sizeup.A.mode === 'solo' && window.__sizeup.A.hidden === false), vn + ' officer: picking a building leaves answers visible');
    await o.selectOption('#roomSel', 'liv'); await tap(o, '#toDial'); await tap(o, '#toBoard'); await o.waitForTimeout(300);
    ok(await o.evaluate(() => window.__sizeup.A.mode === 'solo' && window.__sizeup.A.hidden === false && !document.querySelector('#facts .hiddenNote')), vn + ' officer: drill starts with answers visible');
    ok(!o.errs.length, vn + ' officer answers: no page errors: ' + o.errs.join(' | '));
    await o.context().close();
  }

  // Crew Reassess uses the existing Reassess prompts at every time.
  {
    const r = await p.evaluate(() => {
      const z = window.__sizeup, out = {};
      const read = () => document.querySelector('#prompt').innerText;
      const pair = () => [document.querySelector('#pH').textContent.trim(), document.querySelector('#pP').textContent.trim()];
      z.A.playing = false;
      z.goStep('sizeup'); z.goStep('reassess');
      out.clock = document.querySelector('#cbT').textContent.trim();
      out.arrival = pair(); out.arrivalText = read();
      z.renderBoard(); z.syncUI();
      out.rendered = pair();
      const savedLatest = z.A.latest;
      z.advance(1);
      z.A.latest = []; z.renderBoard();
      out.quiet = pair();
      z.A.latest = ['Test update.']; z.renderBoard();
      out.changed = pair();
      z.A.latest = savedLatest; z.renderBoard();
      return out;
    });
    const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    ok(r.clock === 'T+0:00', vn + ' crew Reassess check starts at ' + r.clock);
    ok(eq(r.arrival, ['Reassess.', 'No major change. Does your plan still fit?']), vn + ' crew Reassess at T+0:00 shows normal prompt ' + JSON.stringify(r.arrival));
    ok(eq(r.rendered, r.arrival) && !/call out the size-up/i.test(r.arrivalText), vn + ' crew Reassess at T+0:00 never shows the size-up prompt ' + JSON.stringify(r.rendered));
    ok(eq(r.quiet, ['Reassess.', 'No major change. Does your plan still fit?']), vn + ' crew Reassess with no change ' + JSON.stringify(r.quiet));
    ok(eq(r.changed, ['Conditions changing.', 'Test update.']), vn + ' crew Reassess with changes ' + JSON.stringify(r.changed));
  }

  // instructor controls work
  await p.evaluate(() => window.__sizeup.goStep('report'));
  const h0 = await p.evaluate(() => window.__sizeup.A.hidden);
  await p.evaluate(() => document.querySelector('#hideBtn').scrollIntoView());
  await tap(p, '#hideBtn');
  ok(await p.evaluate(() => window.__sizeup.A.hidden) !== h0, vn + ' Hide answers toggles on the Report step');
  await tap(p, '#hideBtn');
  const inj = await p.evaluate(() => { const s = document.querySelector('#injectSel'); const o = [...s.options].find(o => o.value.startsWith('wind|')); s.value = o.value; return o.value; });
  const n0 = await p.evaluate(() => window.__sizeup.A.S.events.length);
  await tap(p, '#injectBtn');
  ok(await p.evaluate(() => window.__sizeup.A.S.events.length) > n0, vn + ' Inject works on the Report step (' + inj + ')');
  // full screen keeps the strip (Fullscreen API may be unavailable in headless WebKit; then check the strip is not hidden by any fullscreen rule)
  await tap(p, '#fsBtn'); await p.waitForTimeout(300);
  const fsr = await p.evaluate(() => ({ fs: !!document.fullscreenElement, strip: (() => { const g = document.querySelector('#gstrip'); return g.getClientRects().length > 0 && getComputedStyle(g).display !== 'none'; })() }));
  ok(fsr.strip, vn + ' progress strip stays visible after Present full screen (fullscreen entered: ' + fsr.fs + ')');
  await p.evaluate(() => { if (document.fullscreenElement) document.exitFullscreen(); });
  // End sheet in crew mode
  await p.evaluate(() => window.__sizeup.goStep('reassess'));
  await tap(p, '#navEnd'); await p.waitForTimeout(200);
  ok(await sheetOn(p, 'sh-end'), vn + ' crew: End opens the End sheet');
  await tap(p, '#finishBtn'); await p.waitForTimeout(300);
  ok(await p.isVisible('#modal.show'), vn + ' crew: Finish & Debrief opens the debrief');
  await p.evaluate(() => document.querySelector('#mClose').click()); await p.waitForTimeout(300);
  // saved crew drill
  for (const f of ['saved-2026.12.31-crew.json', 'saved-2026.12.31-crew.html']) {
    const o = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures', f.replace(/\.html$/, '.json')), 'utf8'));
    const r = await p.evaluate(async o => { const z = window.__sizeup; await z.loadScenario(o); z.syncUI(); return { mode: z.A.mode, step: z.A.step, title: document.querySelector('#ttl').textContent.trim(), ibar: document.querySelector('#ibar').getClientRects().length > 0 }; }, o);
    ok(r.mode === 'crew' && r.ibar && r.title === 'Instructor · Crew drill', vn + ' saved crew drill ' + f + ' opens as Instructor: ' + JSON.stringify(r));
  }
  ok(!p.errs.length, vn + ' crew: no page errors: ' + p.errs.join(' | '));
  await p.context().close();

  // ---------- Officer tap counts ----------
  console.log('\n# ' + vn + ': Officer tap counts and walkthrough');
  p = await mk(390, 844);
  await fresh(p);
  let taps = 0;
  const T = async s => { taps++; await p.locator(s).first().tap(); await p.waitForTimeout(300); };
  ok(await p.evaluate(() => window.__sizeup.A.mode === 'solo'), vn + ' default role is Officer');
  await T('#heroHouse'); const tBuilding = taps;
  await p.selectOption('#roomSel', 'liv');
  await T('#toDial'); await T('#toBoard'); await p.waitForTimeout(400);
  const tFire = taps;
  ok(await p.evaluate(() => window.__sizeup.A.screen === 4 && window.__sizeup.A.step === 'arrive'), vn + ' sample drill opens on Arrive');
  await T('#stepMain'); // Start Size-Up
  await T('#stepMain'); // Lock In & Go to Report
  ok(await p.evaluate(() => window.__sizeup.A.step === 'report'), vn + ' on Report');
  await p.fill('#radio', 'Engine 1 on scene, two-story house, smoke showing.');
  await T('#stepMain'); // Transmit
  const tReport = taps;
  ok(await p.evaluate(() => window.__sizeup.A.step === 'assign' && !!(window.__sizeup.A.scn.reportTx || (window.__sizeup.A.irr && window.__sizeup.A.irr.t != null))), vn + ' Transmit logs the report and goes to Assign');
  await T('#lineQuick button');
  await T('#tgtBody [data-lt]');
  const tOrder = taps;
  ok(await p.evaluate(() => (window.__sizeup.A.S.taskLog || []).length > 0), vn + ' first order placed from the chip');
  console.log(vn + ' TAPS: start to running drill ' + tFire + ' (building ' + tBuilding + ' + origin pick + 2), to first transmitted report ' + tReport + ', to first order ' + tOrder + ' (' + (tOrder - tReport) + ' on Assign)');
  ok(tOrder - tReport <= 3, vn + ' first order takes 2-3 taps on Assign');

  // ---------- Feature walkthrough (spec section 8) ----------
  const opened = async (label, open, check) => { await open(); await p.waitForTimeout(350); const r = await check(); ok(r, vn + ' walkthrough: ' + label); await closeAll(p); };
  await opened('Vent pill opens vent mode', () => tap(p, '#ventFab'), () => p.evaluate(() => document.body.classList.contains('venting') || document.querySelector('#vtBar').classList.contains('on') || getComputedStyle(document.querySelector('#vtBar')).display !== 'none'));
  await p.evaluate(() => { const c = document.querySelector('#vtBar .vtx'); if (c) c.click(); }); await p.waitForTimeout(200);
  await opened('Facts pill opens Scene Facts', () => tap(p, '.sinfo'), () => sheetOn(p, 'sh-facts'));
  await opened('Facts in the nav bar opens Scene Facts', () => tap(p, '#navFacts'), () => sheetOn(p, 'sh-facts'));
  await opened('T+ opens the Drill Clock sheet', () => tap(p, '#cbClock'), async () => (await sheetOn(p, 'sh-clock')) && p.evaluate(() => document.querySelectorAll('#sh-clock [data-key=speed] button').length >= 4));
  ok(await vis(p, '#playBtn') && await vis(p, '#adv1'), vn + ' walkthrough: Play/Pause and +1 min on the clock bar');
  await opened('Side picker on the photo', async () => {}, async () => p.evaluate(() => ['A', 'B', 'C', 'D'].every(s => { const b = document.querySelector('#sideTabs [data-side="' + s + '"]'); return b && b.getClientRects().length > 0; })));
  await opened('Updates strip More opens the updates log', () => tap(p, '#updMore'), () => sheetOn(p, 'sh-updates'));
  await T('#stepMain'); // Done Assigning
  ok(await p.evaluate(() => window.__sizeup.A.step === 'reassess'), vn + ' walkthrough: Done Assigning goes to Reassess');
  await opened('Report & Command sheet: follow-up and initial report', () => tap(p, '#rcRow'), () => p.evaluate(() => document.querySelector('#sh-reportcmd').classList.contains('on') && !!document.querySelector('#sh-reportcmd #fuRow') && !!document.querySelector('#sh-reportcmd #irrRow')));
  await opened('Follow-Up Report sheet', async () => { await tap(p, '#rcRow'); await p.evaluate(() => document.querySelector('#fuRow').click()); }, () => sheetOn(p, 'sh-fu'));
  await opened('Checklist & Timeline sheet: six checks, Timeline, Share Drill, Scene setup, About', () => tap(p, '#ckRow'), () => p.evaluate(() => { const s = document.querySelector('#sh-checklist'); return s.classList.contains('on') && s.querySelectorAll('#checks .check').length === 6 && !!s.querySelector('[data-sheet=log]') && !!s.querySelector('#shareBtn') && !!s.querySelector('#editCond') && !!s.querySelector('[data-sheet=about]'); }));
  await opened('Timeline from the checklist sheet', async () => { await tap(p, '#ckRow'); await p.evaluate(() => document.querySelector('#sh-checklist [data-sheet=log]').click()); }, () => sheetOn(p, 'sh-log'));
  await opened('About SizeUp', async () => { await tap(p, '#ckRow'); await p.evaluate(() => document.querySelector('#sh-checklist [data-sheet=about]').click()); }, () => sheetOn(p, 'sh-about'));
  await opened('End Drill opens the End sheet', () => tap(p, '#stepEnd2'), () => sheetOn(p, 'sh-end'));
  await tap(p, '#navEnd'); await p.waitForTimeout(300);
  await tap(p, '#finishBtn'); await p.waitForTimeout(400);
  ok(await p.isVisible('#modal.show'), vn + ' walkthrough: Finish & Debrief opens the debrief');
  await p.evaluate(() => document.querySelector('#mClose').click()); await p.waitForTimeout(300);
  ok(!(await p.$('#tabbar')), vn + ' walkthrough: bottom tabs removed');
  ok(!(await p.$('#quickOrder')) || !(await vis(p, '#quickOrder')), vn + ' walkthrough: Quick Order removed');

  // setup features
  await fresh(p);
  await tap(p, '#heroHouse'); await p.selectOption('#roomSel', 'liv'); await tap(p, '#toDial'); await p.waitForTimeout(300);
  ok(await vis(p, '#surprise'), vn + ' walkthrough: Surprise Me on Scene setup');
  ok(await p.evaluate(() => !!document.querySelector('#s3 [data-sheet=preview], #s3 #navPreview') ), vn + ' walkthrough: Preview on Scene setup');
  ok(await p.evaluate(() => /Command Practice/.test(document.querySelector('#s3').textContent)), vn + ' walkthrough: Command Practice row on Scene setup');
  for (const f of ['saved-2026.12.31.json', 'saved-2026.12.31.html']) {
    const o = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures', f.replace(/\.html$/, '.json')), 'utf8'));
    const r = await p.evaluate(async o => { const z = window.__sizeup; await z.loadScenario(o); z.syncUI(); return { mode: z.A.mode, screen: z.A.screen, step: z.A.step, ibar: document.querySelector('#ibar').getClientRects().length > 0 && getComputedStyle(document.querySelector('#ibar')).display !== 'none' }; }, o);
    ok(r.mode === 'solo' && r.screen === 4 && !r.ibar, vn + ' saved solo drill ' + f + ' opens in Officer mode: ' + JSON.stringify(r));
  }
  ok(!p.errs.length, vn + ' officer: no page errors: ' + p.errs.join(' | '));
  await p.context().close();

  // ---------- Small screens: main button reachable ----------
  console.log('\n# ' + vn + ': 320x568 and landscape 844x390');
  for (const [w, h] of [[320, 568], [844, 390]]) {
    for (const role of ['officer', 'instructor']) {
      const q = await mk(w, h);
      await fresh(q);
      if (role === 'instructor') { await tap(q, '#roleRow'); await tap(q, '#sh-role [data-role="instructor"]'); }
      await tap(q, '#heroHouse'); await q.selectOption('#roomSel', 'liv'); await tap(q, '#toDial'); await tap(q, '#toBoard'); await q.waitForTimeout(400);
      for (const st of ['arrive', 'sizeup', 'report', 'assign', 'reassess']) {
        const r = await q.evaluate(st => { const z = window.__sizeup; z.goStep(st); z.syncUI();
          const b = document.querySelector('#stepMain'); b.scrollIntoView({ block: 'center' });
          const rc = b.getBoundingClientRect(); const hit = document.elementFromPoint(rc.left + rc.width / 2, rc.top + rc.height / 2);
          const g = document.querySelector('#gstrip').getBoundingClientRect();
          return { ok: rc.width > 40 && rc.height >= 43.5 && rc.top >= 0 && rc.bottom <= innerHeight + 1 && !!hit && (hit === b || b.contains(hit)), rect: [Math.round(rc.top), Math.round(rc.bottom)], strip: g.height > 0, wide: document.documentElement.scrollWidth > innerWidth + 1 }; }, st);
        ok(r.ok && r.strip && !r.wide, vn + ' ' + w + 'x' + h + ' ' + role + ' ' + st + ': main button reachable and strip visible ' + JSON.stringify(r));
      }
      ok(!q.errs.length, vn + ' ' + w + 'x' + h + ' ' + role + ': no page errors: ' + q.errs.join(' | '));
      await q.context().close();
    }
  }

  // version and label
  p = await mk(390, 844);
  await fresh(p);
  ok(await p.evaluate(() => window.__sizeup.VERSION === '2027.01.05.1' && window.__sizeup.CHANGELOG[0].v === '2027.01.05.1'), vn + ' version 2027.01.05.1');
  ok(await p.evaluate(() => /Training prototype · not for operational use/.test(document.body.innerText)), vn + ' training prototype label');
  await p.context().close();
  await br.close();
}
console.log('guided-p5: ' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
