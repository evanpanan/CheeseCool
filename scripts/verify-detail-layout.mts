// Measure the production iframe in a real layout engine. No account or network data required.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import {buildNetwork} from '../lib/knowledge-network';
import {orbitDocument} from '../lib/orbit-document';

const graph = buildNetwork(Array.from({length:18}, (_,i) => ({
  id:'n'+i, title:'深入理解界面设计', original_url:'https://example.invalid/'+i,
  final_url:null, platform:'web', summary:'真实案例', ai_summary:'理解产品的使用场景，做出更好的交互设计。'.repeat(10),
  status:'indexed', tags:['人工智能']
})), []);
const doc = orbitDocument.replace('__PAYLOAD__', 'window.__cheesecool='+JSON.stringify(graph)+';');
const browser = await puppeteer.launch({executablePath:await chromium.executablePath(),headless:true,args:['--no-sandbox']});
try {
  for (const [width,height] of [[1280,800],[1366,640],[1440,980],[1024,422],[820,600],[680,355],[390,770],[320,508]]) {
    const page = await browser.newPage();
    const errors:string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewport({width,height});
    await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
    await page.setContent('<style>body{margin:0}iframe{border:0;width:100vw;height:100dvh}</style><iframe></iframe>');
    const frame = await (await page.$('iframe'))!.contentFrame();
    assert(frame);
    await frame.setContent(doc);
    await frame.evaluate(`
      function searchFor(term, count=18){
        dispatchEvent(new MessageEvent('message',{source:parent,data:{
          type:'cheesecool:state',mode:'light',query:term,searchIds:payload.nodes.slice(0,count).map(n=>n.id),focus:'',paused:true
        }}));
      }
      searchFor('没有结果',0);
    `);
    assert(await frame.$eval('.detail-header .search-result-description',el=>el.getClientRects().length>0),
      'empty search message should be visible at '+width);
    await frame.evaluate("searchFor('设计');if(w<=650)setSheetDetent('reading')");
    await frame.evaluate(async () => {
      await Promise.all(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished.catch(()=>{})));
    });
    const position = await frame.evaluate(() => {
      const row = document.querySelectorAll<HTMLButtonElement>('[data-search-node]')[13];
      row.focus();
      row.scrollIntoView({block:'center'});
      const before = document.querySelector('.search-result-list')!.scrollTop;
      row.click();
      document.querySelector<HTMLButtonElement>('[data-search-back]')!.click();
      return {before,after:document.querySelector('.search-result-list')!.scrollTop,
        detent:document.querySelector<HTMLElement>('.panel')!.dataset.detent,
        focused:document.activeElement?.getAttribute('data-search-node')===row.dataset.searchNode};
    });
    assert(position.before>0 && position.after===position.before && position.focused && position.detent==='reading',
      width+'px return from result '+JSON.stringify(position));
    if (width===390) {
      await page.setViewport({width:height,height:width});
      await frame.waitForSelector('[data-search-clear].detail-close',{visible:true});
      assert(await frame.$eval('.panel',el=>el.getBoundingClientRect().bottom<=innerHeight),'landscape search must fit');
      await page.setViewport({width,height});
      await frame.waitForSelector('[data-search-clear].scope-exit',{visible:true});
    }
    await frame.evaluate("setLibraryMode('list');libraryList.scrollTop=450;searchFor('新搜索')");
    assert.equal(await frame.$eval('#material-list',el=>el.scrollTop),0);
    assert(await frame.$eval('[data-library-exit]',el=>{
      const box=el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
    }), 'list search exit should be reachable at '+width);
    await frame.evaluate("searchFor('');setLibraryMode('graph')");
    await frame.evaluate(`
      document.documentElement.dataset.theme='light';
      verifiedVideoUrls.set('n0','https://example.invalid/video');
      show(byId.get('n0'));
    `);
    const scenarios = [
      ['detail', ''],
      ['long category', `groups[byId.get('n0').g].name='交互设计'.repeat(12);renderPanel();`],
      ['search', `document.documentElement.dataset.theme='dark';query='工具';searchIds=new Set(['n0']);
        payloadById.get('n0').detail_title='长标题与更多交互设计案例'.repeat(4);renderPanel();`],
      ['reading', width<=650 ? "setSheetDetent('reading')" : "document.querySelector('[data-full-title]').click()"],
      ['back', "show(byId.get('n1'))"],
      ['list', "setLibraryMode('list');show(byId.get('n0'))"],
      ['shared', "payload.readOnly=true;renderPanel()"]
    ];
    for (const [step,action] of scenarios) {
      if (action) await frame.evaluate(action);
      await frame.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(document.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished.catch(()=>{})));
      });
      const issues = await frame.evaluate(step => {
        const problems:string[] = [];
        const panel = document.querySelector<HTMLElement>('.panel.show')!;
        const toolbar = panel.querySelector<HTMLElement>('.detail-toolbar')!;
        const required = ['[data-close]','.detail-source'];
        if (step !== 'shared') required.push('[data-ask-ai]','[data-edit-title]','[data-share-neighborhood]');
        if (step === 'detail') required.push('[data-video-download]');
        if (step === 'back') required.push('[data-back]');
        if (step === 'search') required.push('[data-search-back]');
        for (const selector of required) {
          const button = panel.querySelector(selector);
          if (!button?.getClientRects().length) problems.push('missing '+selector);
        }
        if (toolbar.offsetHeight>46) problems.push('toolbar wrapped');
        if (panel.scrollWidth>panel.clientWidth) problems.push('horizontal overflow');
        const readingHeight = panel.querySelector('.detail-viewport')!.clientHeight;
        if (readingHeight<24) problems.push('no reading space');
        if (innerWidth>900 && innerHeight>=640) {
          const box = panel.getBoundingClientRect();
          if (box.top<16 || box.bottom>innerHeight-16) problems.push('missing panel clearance');
          if (readingHeight<Math.min(innerHeight,800)-500) problems.push('cramped reading area: '+readingHeight);
        }
        for (const el of panel.querySelectorAll<HTMLElement>('.detail-header button,.detail-header .tag,.detail-tabs button,.detail-pagination :is(a,button)')) {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height || el.matches(':disabled')) continue;
          const name = el.classList[0] || el.getAttribute('aria-label') || el.textContent;
          for (const [x,y] of [[r.width/2,1],[1,r.height/2],[r.width/2,r.height/2],[r.width-1,r.height/2],[r.width/2,r.height-1]]) {
            const hit = document.elementFromPoint(r.left+x, r.top+y);
            if (!el.contains(hit)) {
              problems.push(name+' covered at '+x+','+y+' by '+(hit?.className||hit?.tagName));
              break;
            }
          }
        }
        return problems;
      }, step);
      assert.deepEqual(issues, [], width+'×'+height+' '+step+' '+issues.join(', '));
    }
    assert.deepEqual(errors, []);
    console.log('PASS detail controls '+width+'×'+height);
    await page.close();
  }
} finally {
  await browser.close();
}
