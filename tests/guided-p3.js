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
        tabbar: !!document.querySelector('#tabbar'),
        stepMain: document.querySelector('#stepMain').textContent.trim(),
        proto: document.body.innerText.includes('Training prototype'),
      };
    });

    ok(assignState.step === 'assign' && assignState.pane === 'units', vn + ' on Assign step (pane-units)');
    ok(assignState.kicker === 'STEP 4 OF 5 · ASSIGN', vn + ' Assign kicker present');
    ok(assignState.h3 === 'Give your first orders', vn + ' Assign heading present');
    ok(assignState.lineChips.length === 1 && assignState.lineChips[0] === 'Stretch a hoseline', vn + ' quick line chip names only the task');
    const neutralChips = await p.evaluate(() => {
      const els = [...document.querySelectorAll('#assignChips button')];
      return {texts: els.map(e => e.textContent.trim()), styles: [...new Set(els.map(e => {const c=getComputedStyle(e);return [c.backgroundColor,c.color,c.borderColor].join('|');}))]};
    });
    ok(neutralChips.texts.join('|') === 'Stretch a hoseline|Water supply|Primary search', vn + ' Assign chips are the three task names only');
    ok(neutralChips.styles.length === 1 && neutralChips.texts.length === 3, vn + ' all Assign chips have the same style');

    ok(assignState.hasSupply && assignState.hasSearch, vn + ' Water supply and Primary search chips present');
    ok(assignState.unitCount >= 3, vn + ' unit rows rendered');
    ok(!assignState.qoBtn && !assignState.qoSheet, vn + ' Quick Order button and sheet removed');
    ok(assignState.unitsTabHidden, vn + ' Units tab hidden in tabbar');
    ok(!assignState.tabbar, vn + ' bottom tab bar removed (Phase 4)');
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
        groups: [...document.querySelectorAll('#tgtBody .tgtgroup')].map(g => ({
          label: g.querySelector('.sech').textContent.trim(),
          rooms: [...g.querySelectorAll('[data-lt]')].map(b => b.dataset.lt),
        })),
        expected: (() => {
          const B = window.__sizeup.A.B;
          return [...new Set(B.zones.filter(z=>!z.attic).map(z=>z.floor))].map(f => ({
            label: f === 'B' ? 'Basement' : f === 'Attic' ? (B.atticName || 'Attic') : 'Floor ' + f,
            rooms: B.zones.filter(z=>!z.attic && z.floor===f).map(z=>z.id),
          }));
        })(),
        extra: [...document.querySelectorAll('#tgtBody details')].map(d=>d.querySelector('summary').firstChild.textContent.trim()),
        styles: [...new Set([...document.querySelectorAll('#tgtBody [data-lt]')].filter(e=>!e.disabled).map(e=>{const c=getComputedStyle(e);return [c.backgroundColor,c.color,c.borderColor,c.fontWeight].join('|');}))],
        marked: [...document.querySelectorAll('#tgtBody [data-lt]')].some(e=>e.className!=='tgtchip'||e.hasAttribute('aria-pressed')),
        text: document.querySelector('#tgtBody').textContent,
        all: [...document.querySelectorAll('#tgtBody [data-lt]')].map(e=>e.dataset.lt),

        minH: Math.min(...els.map(el => el.getBoundingClientRect().height)),
      };
    });
    ok(tgtInfo.title === 'Line to…', vn + ' target sheet title is Line to…');
    ok(/Goes to the soonest engine/.test(tgtInfo.note), vn + ' target sheet footer names soonest engine');
    ok(tgtInfo.groups.map(g=>g.label).join('|') === tgtInfo.expected.map(g=>g.label).join('|') &&
       tgtInfo.groups.every((g,i)=>JSON.stringify(g.rooms.filter(r=>!r.includes('@')))===JSON.stringify(tgtInfo.expected[i].rooms)),
       vn + ' target sheet lists every room by floor in building order: ' + JSON.stringify(tgtInfo.groups));
    ok(tgtInfo.extra.join('|') === 'Attic (pull ceiling)|Exterior water', vn + ' attic and exterior water remain neutral groups');
    ok(tgtInfo.styles.length === 1 && !tgtInfo.marked, vn + ' every room target has the same style and none is selected');
    ok(!/burning now|other rooms|go in|recommended|🔥/i.test(tgtInfo.text), vn + ' target sheet has no fire-based hints');
    ok(tgtInfo.minH >= 43.5, vn + ' target sheet controls >= 44pt (min ' + tgtInfo.minH.toFixed(1) + ')');

    await p.click('#tgtBody [data-lt=br2]'); chipTaps++;
    const afterChip = await p.evaluate(() => ({
      lines: window.__sizeup.A.scn.actions.filter(a => a.kind === 'line').length,
      sheetOpen: document.querySelector('#sh-target').classList.contains('on'),
    }));
    ok(await p.evaluate(()=>window.__sizeup.A.scn.actions.some(a=>a.kind==='line'&&a.target==='br2')), vn + ' chip order goes to the room the user chose');
    ok(chipTaps === 2 && afterChip.lines === beforeChip + 1 && !afterChip.sheetOpen, vn + ' chip order placed in 2 taps and sheet closed');

    // Inspect unit targets before placing the counted order.
    await p.click('.corow2[data-co="E2"] .cohead');
    await p.click('.corow2[data-co="E2"] .copanel [data-k="line"]');
    const unitNeutral = await p.evaluate(() => {
      const r=document.querySelector('.corow2[data-co="E2"]');
      return {
        selected:r.querySelector('.co-tgt').value,
        chips:[...r.querySelectorAll('.cowhere [data-tgt]')].map(b=>b.dataset.tgt),
        marked:!!r.querySelector('.cowhere .on,.cowhere .hi,.cowhere .fire'),
        text:r.querySelector('.cowhere').textContent,
        upper:r.querySelectorAll('.cowhere > .cochips [data-tgt=br1]').length,
        reassign:[...document.querySelectorAll('#linesList .lre')].map(s=>({value:s.value,groups:[...s.querySelectorAll('optgroup')].map(g=>g.label),text:s.textContent})),
      };
    });
    ok(unitNeutral.selected==='' && !unitNeutral.marked, vn + ' unit hoseline has no preselected or highlighted target');
    ok(JSON.stringify(unitNeutral.chips)===JSON.stringify(tgtInfo.all), vn + ' unit and quick chip offer the same targets in the same order');
    ok(!/burning now|other rooms|go in|recommended|🔥/i.test(unitNeutral.text) && unitNeutral.upper===1, vn + ' unit target list is neutral and shows every floor');
    ok(unitNeutral.reassign.length>0 && unitNeutral.reassign.every(r=>!r.value && r.groups.slice(0,3).join('|')==='Floor 1|Floor 2|Basement' && !/burning now|other rooms|🔥/i.test(r.text) && r.text.startsWith('Reassign Line') && r.text.includes('Interior line to Living room')), vn + ' line reassignment list is neutral');
    await p.click('.corow2[data-co="E2"].open .co-top .x');

    // 2) Order from a unit: 3 taps
    const beforeUnit = await p.evaluate(() => window.__sizeup.A.scn.actions.filter(a => a.kind === 'assign').length);
    let unitTaps = 0;
    await p.click('.corow2[data-co="E2"] .cohead'); unitTaps++;
    await p.waitForSelector('.corow2[data-co="E2"].open .copanel');
    await p.click('.corow2[data-co="E2"] .copanel [data-k="line"]'); unitTaps++;
    await p.waitForSelector('.corow2[data-co="E2"] .cowhere [data-tgt=br1]:not([disabled])');
    await p.click('.corow2[data-co="E2"] .cowhere [data-tgt=br1]:not([disabled])'); unitTaps++;
    const afterUnit = await p.evaluate(() => window.__sizeup.A.scn.actions.filter(a => a.kind === 'assign').length);
    ok(unitTaps === 3 && afterUnit === beforeUnit + 1, vn + ' unit order placed in 3 taps');
    ok(await p.evaluate(()=>window.__sizeup.A.scn.actions.some(a=>a.kind==='assign'&&a.co==='E2'&&a.task==='line'&&a.target==='br1')), vn + ' unit order sends the chosen hoseline to a second-floor room');
    await p.click('.corow2[data-co="E2"].open .co-top .x');

    // 3) Water supply & Primary search chips
    const beforeSup = await p.evaluate(() => window.__sizeup.A.scn.actions.filter(a => a.kind === 'supply').length);
    await p.click('#chipSupply');
    const afterSup = await p.evaluate(() => window.__sizeup.A.scn.actions.filter(a => a.kind === 'supply').length);
    ok(afterSup === beforeSup + 1, vn + ' Water supply chip places supply order');

    const beforeSearch = await p.evaluate(() => window.__sizeup.A.scn.actions.filter(a => a.kind === 'search').length);
    await p.click('#chipSearch');
    await p.waitForSelector('#sh-target.on');
    ok(await p.evaluate(()=>[...document.querySelectorAll('#tgtBody [data-sf]')].every(b=>b.className==='tgtchip')), vn + ' search floors are equally styled with none preselected');
    await p.click('#tgtBody [data-sf]');
    const afterSearch = await p.evaluate(() => window.__sizeup.A.scn.actions.filter(a => a.kind === 'search').length);
    ok(afterSearch === beforeSearch + 1, vn + ' Primary search chip places search order in 2 taps');

    // 4) Done Assigning -> Reassess -> Assign Units
    await p.click('#stepMain');
    const reass = await p.evaluate(() => ({ step: window.__sizeup.A.step, main: document.querySelector('#stepMain').textContent.trim() }));
    ok(reass.step === 'reassess' && reass.main === 'Assign Units', vn + ' Done Assigning goes to Reassess with Assign Units button');
    await p.click('#stepMain');
    ok((await p.evaluate(() => window.__sizeup.A.step)) === 'assign', vn + ' Assign Units returns to Assign');

    // 5) Command and Checklist now live in sheets on the Reassess step (Phase 4)
    await p.evaluate(() => window.__sizeup.goStep('reassess'));
    await p.click('#rcRow'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => document.querySelector('#sh-reportcmd').classList.contains('on')), vn + ' Report, follow-up and command opens its sheet');
    await p.evaluate(() => window.__sizeup.closeSheet()); await p.waitForTimeout(300);
    await p.click('#ckRow'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => document.querySelector('#sh-checklist').classList.contains('on')), vn + ' Checklist and timeline opens its sheet');
    await p.evaluate(() => window.__sizeup.closeSheet()); await p.waitForTimeout(300);

    // Different fire locations, buildings and strategies must not change the list.
    const variants = await p.evaluate(async () => {
      const z=window.__sizeup, M=z.M;
      const snap=async(sceneId,origin,strategy)=>{
        await z.loadScenario({format:'sizeup-scenario',v:2,sceneId,origin,fuel:'modern',preburn:300,openings:{},doors:{},occupant:'none',wind:{dir:'calm',spd:0},glass:'fails',seed:7,actions:[],tNow:0,mode:'solo',companies:M.PRESETS.generic.companies()});
        z.A.playing=false;z.A.S.strategy=strategy;z.goStep('assign');z.syncUI();z.renderBoard();z.openTargetSheet('line');
        const body=document.querySelector('#tgtBody');
        return {
          chips:[...document.querySelectorAll('#assignChips button')].map(b=>b.textContent.trim()).join('|'),
          data:[...document.querySelectorAll('#assignChips button')].map(b=>b.getAttribute('data-t')||'').join('|'),
          list:[...body.querySelectorAll('.sech,summary,[data-lt]')].map(e=>e.className+':'+(e.dataset.lt||'')+':'+e.textContent.trim()).join('|'),
          floors:[...body.querySelectorAll('.tgtgroup .sech')].map(e=>e.textContent.trim()),
          rooms:[...body.querySelectorAll('.tgtgroup [data-lt]')].map(e=>e.dataset.lt).filter(v=>!v.includes('@')).sort().join('|'),
          expected:z.A.B.zones.filter(q=>!q.attic).map(q=>q.id).sort().join('|'),
        };
      };
      const base=await snap('house','liv','Offensive');
      const upper=await snap('house','br3','Offensive');
      const defensive=await snap('house','kit','Defensive');
      const attic=await snap('house','attic','Offensive');
      const mixed=await snap('mixed','a2L','Offensive');
      return {base,upper,defensive,attic,mixed};
    });
    ok(variants.base.rooms===variants.base.expected && variants.mixed.rooms===variants.mixed.expected, vn + ' house and mixed-use buildings each list all their rooms');
    ok(['upper','defensive','attic'].every(k=>JSON.stringify(variants[k])===JSON.stringify(variants.base)), vn + ' chips and target list do not change with fire location or strategy');
    ok(variants.mixed.floors.length>0 && variants.mixed.floors.every(f=>/^(Floor .+|Basement|Attic|Cockloft)$/.test(f)), vn + ' mixed-use rooms are grouped by floor');

    const roof=await p.evaluate(()=>{
      const z=window.__sizeup;z.closeSheet();
      z.vtEnter(null,null);z.vtList();document.querySelector('#sh-vtlist [data-o=roof]').click();
      const before={room:z.VT.room,selected:document.querySelectorAll('#sh-vt .vtrooms [data-room].on').length,disabled:document.querySelector('#sh-vt .vtgo').disabled};
      document.querySelector('#sh-vt [data-room]').click();
      const after=z.VT.room;z.vtExit();z.closeSheet();
      return {before,after};
    });
    ok(!roof.before.room && roof.before.selected===0 && roof.before.disabled && !!roof.after, vn + ' roof chosen from the list has no preselected room');

    const reportLoc=await p.evaluate(async()=>{
      const z=window.__sizeup,M=z.M;
      await z.loadScenario({format:'sizeup-scenario',v:2,sceneId:'house',origin:'br2',fuel:'modern',preburn:300,openings:{},doors:{},occupant:'none',wind:{dir:'calm',spd:0},glass:'fails',seed:7,actions:[],tNow:0,mode:'solo',companies:M.PRESETS.generic.companies(),command:{on:true,sub:{irr:true},set:{},terms:{}}});
      z.goStep('report');z.syncUI();z.renderBoard();
      const irr=document.querySelector('#irrBox [data-irrs=task]');
      if(!irr)return {missing:true};
      irr.value='line';irr.dispatchEvent(new Event('change',{bubbles:true}));
      const loc=document.querySelector('#irrBox [data-irrs=loc]');
      return {value:loc&&loc.value,first:loc&&loc.options[1]&&loc.options[1].value};
    });
    ok(!reportLoc.missing && reportLoc.value==='' && reportLoc.first==='liv', vn + ' report builder does not preselect a hoseline target: '+JSON.stringify(reportLoc));

    // 6) Saved drills still open
    for(const name of ['saved-2026.12.31.json','saved-2026.12.31-crew.json']){
      await p.goto('about:blank');await p.goto(URL);
      await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready);
      await p.setInputFiles('#fileScn',path.join(ROOT,'tests/fixtures',name));
      await p.waitForFunction(()=>window.__sizeup.A.screen===4,null,{timeout:20000});
      await p.evaluate(()=>window.__sizeup.goStep('assign'));
      const loaded=await p.evaluate(()=>!!window.__sizeup.A.S&&document.querySelector('#pane-units').classList.contains('on')&&document.querySelector('#lineQuick').textContent.trim()==='Stretch a hoseline');
      ok(loaded,vn+' saved drill '+name+' opens on Assign with neutral chips');
    }

    ok(errs.length === 0, vn + ' no page errors: ' + errs.join(' | '));
    await browser.close();
  }
  console.log(`\nguided-p3: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
