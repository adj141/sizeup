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
  // long fast-forwarded drill: only the latest condition nudge, and event nudges are never stuck behind it
  const ff = await ev(async () => {
    const z = window.__sizeup, M = z.M;
    const load = async () => {
      await z.loadScenario({ format: 'sizeup-scenario', v: 2, sceneId: 'house', origin: 'liv', fuel: 'modern', preburn: 210, openings: {}, doors: {}, occupant: 'none', wind: { dir: 'calm', spd: 0 }, glass: 'fails', seed: 1, actions: [], tNow: 30, mode: 'solo', companies: M.PRESETS.generic.companies(), command: { on: true, sub: {}, set: {}, terms: {} } });
      z.A.playing = false; z.renderBoard();
    };
    const kinds = new Set(['spread','fail','flashover','collapse','change','vent','wind','inject','water','crew','control-lost']);
    const state = () => { const n = z.nudgeState(); const all = [...(n.cur ? [n.cur] : []), ...n.q]; return { n, queued: n.q.filter(x => x.kind === 'cond').length, total: all.filter(x => x.kind === 'cond').length, queuedEvents: n.q.filter(x => x.kind !== 'cond').length }; };
    const shown = () => document.querySelector('#nudge').hidden ? null : document.querySelector('#nudgeText').textContent;

    await load();
    z.A.playing = true;
    let maxQueued = 0, maxTotal = 0, condCount = 0, stale = 0, chiefDelay = null, chiefText = null, chiefReplaced = false, clockStopped = false;
    let n0 = z.A.S.events.length;
    for (let k = 0; k < 30; k++) {
      const before = state().n.cur;
      z.A.playing = true;
      z.advance(20); z.renderBoard();
      const S = z.A.S;
      const fresh = S.events.slice(n0); n0 = S.events.length;
      const conds = fresh.filter(e => kinds.has(e.kind)); condCount += conds.length;
      const st = state();
      maxQueued = Math.max(maxQueued, st.queued); maxTotal = Math.max(maxTotal, st.total);
      const c = [...(st.n.cur ? [st.n.cur] : []), ...st.n.q].find(x => x.kind === 'cond');
      if (conds.length && (!c || c.text !== conds[conds.length - 1].msg)) stale++;
      if (chiefDelay === null && S.cmd && S.cmd.xfer.avail != null && S.cmd.xfer.avail <= S.t) {
        chiefDelay = 0; chiefText = shown();
      } else if (before && before.kind === 'bc' && shown() !== before.text) chiefReplaced = true;
      if (z.A.playing !== true) clockStopped = true;
    }
    z.A.playing = false;
    const end = state();

    // a single long jump with the 360 completed: follow-up comes first, then the chief, then only the latest condition
    await load();
    z.setSide('B'); z.setSide('C'); z.setSide('D');
    const j0 = z.A.S.events.length;
    z.A.playing = true;
    z.advance(600); z.renderBoard();
    const jumpConds = z.A.S.events.slice(j0).filter(e => kinds.has(e.kind));
    const jump = state();
    const jumpPlaying = z.A.playing;
    z.A.playing = false;
    const order = [];
    for (let k = 0; k < 10; k++) {
      const t = shown(); if (t === null) break;
      order.push(z.nudgeState().cur.kind + ':' + t);
      document.querySelector('#nudgeX').click();
    }

    // under control banner shows even while a condition nudge is showing
    await z.loadScenario({ format: 'sizeup-scenario', v: 2, sceneId: 'house', origin: 'liv', fuel: 'modern', preburn: 210, openings: {}, doors: {}, occupant: 'none', wind: { dir: 'calm', spd: 0 }, glass: 'fails', seed: 1, actions: [], tNow: 30, mode: 'solo', companies: M.PRESETS.generic.companies() });
    z.A.playing = false;
    z.order({ kind: 'line', target: 'liv' });
    let uc = false;
    for (let k = 0; k < 30 && !uc; k++) { z.advance(10); z.syncUI(); z.renderBoard(); uc = document.querySelector('#ucBanner').classList.contains('show'); }
    return { maxQueued, maxTotal, condCount, stale, chiefDelay, chiefText, chiefReplaced, clockStopped, end,
      jump, jumpConds: jumpConds.length, lastJump: jumpConds.length ? jumpConds[jumpConds.length - 1].msg : null, jumpPlaying, order, uc };
  });
  ok(ff.condCount >= 10, vn + ' long fast-forward produces many condition updates: ' + ff.condCount);
  ok(ff.maxQueued <= 1 && ff.maxTotal <= 1, vn + ' never more than one condition nudge queued or showing: ' + ff.maxQueued + '/' + ff.maxTotal);
  ok(ff.stale === 0, vn + ' condition nudge always shows the latest update: ' + ff.stale + ' stale');
  ok(ff.chiefDelay === 0 && ff.chiefText === 'Battalion 1 on scene.', vn + ' chief nudge appears as soon as the chief arrives: ' + ff.chiefText);
  ok(!ff.chiefReplaced, vn + ' later condition updates do not replace the chief nudge');
  ok(!ff.clockStopped && ff.jumpPlaying, vn + ' nudges during fast-forward do not pause the clock');
  ok(ff.jump.queued <= 1 && ff.jump.total <= 1, vn + ' a single 10-minute jump keeps at most one condition nudge');
  ok(ff.order.length === 3 && ff.order[0] === 'fu:Follow-up report ready.' && ff.order[1] === 'bc:Battalion 1 on scene.' && ff.order[2] === 'cond:' + ff.lastJump, vn + ' follow-up, then chief, then the latest condition: ' + JSON.stringify(ff.order));
  ok(ff.uc, vn + ' under-control banner shows without waiting on nudges');

  ok(await ev(() => window.__sizeup.VERSION === '2027.01.05.1' && window.__sizeup.CHANGELOG[0].v === '2027.01.05.1'), vn + ' version 2027.01.05.1');
  ok(/Training prototype · not for operational use/.test(await ev(() => document.body.innerText)), vn + ' training prototype label');
  const small = await ev(() => ['#nudgeOpen', '#nudgeX', '#rcRow', '#ckRow', '#stepEnd2', '#endKeep', '#resetBtn', '#newBtn', '#finishBtn'].filter(s => { const e = document.querySelector(s); return !e; }));
  ok(!small.length, vn + ' Phase 4 controls exist: ' + small.join());
  ok(!errs.length, vn + ' no page errors: ' + errs.join(' | '));
  await br.close();
}
console.log('guided-p4: ' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
