/* Phase 4 (2027.01.04): Reassess card, nudges, Report & Command / Checklist & Timeline / End sheets, bottom tabs removed. */
const { webkit, chromium } = require('playwright-core');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const URL = 'file://' + ROOT + '/index.html#noautoplay#nowhatsnew';
let pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.error('  FAIL:', m); } }
const engines = [
  ['webkit', () => webkit.launch({ executablePath: '/home/box/.cache/ms-playwright/webkit-2272/pw_run.sh' })],
  ['chromium', () => chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })],
];
(async () => {
for (const [vn, launch] of engines) {
  console.log('\n# ' + vn + ': Phase 4 Reassess');
  const br = await launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const ev = f => p.evaluate(f);
  await p.goto(URL); await p.waitForFunction(() => window.__sizeup && window.__sizeup.ready); await p.waitForTimeout(300);
  await p.locator('#heroHouse').tap(); await p.selectOption('#roomSel', 'liv'); await p.locator('#toDial').tap(); await p.locator('#toBoard').tap(); await p.waitForTimeout(400);
  for (let i = 0; i < 4; i++) { await p.locator('#stepMain').tap(); await p.waitForTimeout(200); }
  await ev(() => { const z = window.__sizeup; z.order({ kind: 'line', target: 'kit' }); z.advance(40); z.A.playing = true; z.syncUI(); z.renderBoard(); });
  await p.waitForTimeout(300);
  ok(await ev(() => window.__sizeup.A.step === 'reassess'), vn + ' reaches Reassess');
  ok(!(await p.$('#tabbar')), vn + ' bottom tab bar removed');
  const chips = await p.textContent('#doneChips');
  ok(/Size-up/.test(chips) && /Report/.test(chips) && /Line 1 →/.test(chips), vn + ' Reassess shows done-so-far chips: ' + chips);
  ok(await p.isVisible('#rcRow') && await p.isVisible('#ckRow'), vn + ' Reassess rows for reports and checklist');
  ok((await p.textContent('#stepMain')).trim() === 'Assign Units' && await p.isVisible('#stepEnd2'), vn + ' Reassess has Assign Units and End Drill');
  ok(!(await p.isVisible('#callsCard')), vn + ' size-up calls hidden on Reassess');
  const txt = await ev(() => document.querySelector('#pane-sizeup').innerText + ' ' + document.querySelector('#stepBar').innerText);
  ok(!/recommend/i.test(txt), vn + ' Reassess has no recommended actions');
  await p.locator('#stepMain').tap(); await p.waitForTimeout(200);
  ok(await ev(() => window.__sizeup.A.step === 'assign'), vn + ' Assign Units loops back to Assign');
  await p.locator('#stepMain').tap(); await p.waitForTimeout(200);
  ok(await ev(() => window.__sizeup.A.step === 'reassess'), vn + ' Done Assigning returns to Reassess');

  // sheets
  await p.locator('#rcRow').tap(); await p.waitForTimeout(400);
  ok(await ev(() => document.querySelector('#sh-reportcmd').classList.contains('on') && !!document.querySelector('#sh-reportcmd #fuRow') && !!document.querySelector('#sh-reportcmd #cmdCard')), vn + ' Report & Command sheet holds follow-up and command');
  ok((await p.textContent('#vIrr')).trim() === 'Transmitted', vn + ' initial report shows Transmitted');
  await ev(() => window.__sizeup.closeSheet()); await p.waitForTimeout(300);
  await p.locator('#ckRow').tap(); await p.waitForTimeout(400);
  ok(await ev(() => document.querySelector('#sh-checklist').classList.contains('on') && document.querySelectorAll('#sh-checklist #checks .check').length === 6 && !!document.querySelector('#sh-checklist [data-sheet=log]')), vn + ' Checklist & Timeline sheet holds checks and timeline');
  ok(/Scene setup · edit conditions/.test(await p.textContent('#editCond')), vn + ' Edit Conditions renamed');
  ok(!(await p.$('#sh-checklist #finishBtn')) && !(await p.$('#resetBtn:not(#sh-end #resetBtn)')), vn + ' end controls are not in the checklist sheet');
  await ev(() => window.__sizeup.closeSheet()); await p.waitForTimeout(300);

  // nudge: condition update, clock keeps running
  await ev(() => { const z = window.__sizeup; z.A.playing = true; });
  for (let k = 0; k < 6 && !(await p.isVisible('#nudge')); k++) { await ev(() => { window.__sizeup.advance(30); window.__sizeup.renderBoard(); }); await p.waitForTimeout(100); }
  ok(await p.isVisible('#nudge'), vn + ' condition update shows a nudge on Reassess');
  const nt = (await p.textContent('#nudgeText')).trim();
  ok(nt.length > 0 && !/recommend|should|stretch|attack/i.test(nt), vn + ' nudge says what changed: ' + nt);
  const before = await ev(() => window.__sizeup.A.playing);
  await p.locator('#nudgeX').tap(); await p.waitForTimeout(200);
  ok(before === true && await ev(() => window.__sizeup.A.playing) === true, vn + ' nudge does not pause the clock');

  // End sheet
  await p.locator('#navEnd').tap(); await p.waitForTimeout(400);
  ok(await ev(() => document.querySelector('#sh-end').classList.contains('on')) && !(await p.isVisible('#modal.show')), vn + ' End opens the End sheet, not the debrief');
  const labels = await ev(() => [...document.querySelectorAll('#endMain button')].map(b => b.textContent.trim()).join('|'));
  ok(labels === 'Finish & Debrief|Keep Playing|Reset to Arrival|New Building', vn + ' End sheet options: ' + labels);
  await p.locator('#resetBtn').tap(); await p.waitForTimeout(200);
  ok(await p.isVisible('#endAsk') && /Are you sure|Reset to arrival\?/.test(await p.textContent('#endAskText')), vn + ' Reset asks first');
  await p.locator('#endNo').tap(); await p.waitForTimeout(200);
  ok(await p.isVisible('#endMain') && await ev(() => window.__sizeup.A.step === 'reassess'), vn + ' Cancel keeps the drill');
  await p.locator('#endKeep').tap(); await p.waitForTimeout(300);
  ok(!(await ev(() => document.querySelector('#sh-end').classList.contains('on'))), vn + ' Keep Playing closes the End sheet');
  await p.locator('#stepEnd2').tap(); await p.waitForTimeout(400);
  ok(await ev(() => document.querySelector('#sh-end').classList.contains('on')), vn + ' End Drill opens the End sheet');
  await p.locator('#finishBtn').tap(); await p.waitForTimeout(400);
  ok(await p.isVisible('#modal.show'), vn + ' Finish & Debrief opens the debrief');
  await p.locator('#mClose').tap(); await p.waitForTimeout(300);

  // saved drill with time opens at Reassess
  const loaded = await ev(async () => { const z = window.__sizeup, M = z.M; await z.loadScenario({ format: 'sizeup-scenario', v: 2, sceneId: 'house', origin: 'liv', fuel: 'modern', preburn: 210, openings: {}, doors: {}, occupant: 'none', wind: { dir: 'calm', spd: 0 }, glass: 'fails', seed: 1, actions: [], tNow: 65, mode: 'solo', companies: M.PRESETS.generic.companies() }); return { step: z.A.step, done: z.A.stepDone, chips: document.querySelector('#doneChips').textContent }; });
  ok(loaded.step === 'reassess' && loaded.done.assign, vn + ' saved drill with time opens at Reassess');
  ok(/^Size-up/.test(loaded.chips.trim()), vn + ' loaded drill size-up chip has no check (lock not saved): ' + loaded.chips);
  ok(await ev(() => window.__sizeup.VERSION === '2027.01.04' && window.__sizeup.CHANGELOG[0].v === '2027.01.04'), vn + ' version 2027.01.04');
  ok(/Training prototype · not for operational use/.test(await ev(() => document.body.innerText)), vn + ' training prototype label');
  const small = await ev(() => ['#nudgeOpen', '#nudgeX', '#rcRow', '#ckRow', '#stepEnd2', '#endKeep', '#resetBtn', '#newBtn', '#finishBtn'].filter(s => { const e = document.querySelector(s); return !e; }));
  ok(!small.length, vn + ' Phase 4 controls exist: ' + small.join());
  ok(!errs.length, vn + ' no page errors: ' + errs.join(' | '));
  await br.close();
}
console.log('guided-p4: ' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
