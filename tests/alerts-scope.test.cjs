const {test, before, after} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const base = 'https://alerts.test/iot-dashboard-demo/';
let browser;
before(async()=>{browser=await chromium.launch(process.env.CHROME_PATH?
  {executablePath: process.env.CHROME_PATH}:{channel:'chrome'});});
after(async()=>browser?.close());
function check(name, work) {
  test(name,async t=>{
    const context=await browser.newContext({reducedMotion:'reduce',locale:'zh-CN'});
    t.after(()=>context.close());
    const errors=[];
    context.on('weberror',event=>errors.push(event.error().message));
    await context.route('**/*',r=>{
      const url=r.request().url().split('?')[0];
      if(!url.startsWith(base))return r.abort();
      const file=path.resolve(root,url.slice(base.length));
      return file.startsWith(root+path.sep)?r.fulfill({path:file}):r.abort();
    });
    const p=await context.newPage();
    p.setDefaultTimeout(4200);
    const go=params=>p.goto(base+'pages/alerts.html?'+new URLSearchParams(params));
    await go({});
    await work(p,go);
    assert.deepEqual(errors,[]);
  });
}
async function ids(p){
  return p.locator('#incident-list [data-id]').evaluateAll(rows=>rows.map(r=>r.dataset.id).sort());
}
check('exact zone filters and P1, P2, P3 links match the shared model in all scenes',async(p,go)=>{
  const cases=await p.evaluate(()=>IoTShared.SCENES.map(({key})=>{
    const rows=IoTShared.getSceneDevices(key).filter(d=>d.status!=='online');
    const zone=rows[0].zone;
    const devices=rows.filter(d=>d.zone===zone);
    return {key,zone,all:devices.map(d=>d.id).sort(),levels:['P1','P2','P3'].map(level=>
      devices.filter(d=>IoTOps.priority(d)===level).map(d=>d.id).sort())};
  }));
  for (const {key,zone,all,levels} of cases) {
    await go({scene:key,zone,status:'pending',severity:'critical'});
    assert.equal(await p.inputValue('#scene'),key);
    assert.equal(await p.inputValue('#zone'),zone);
    assert.equal(await p.inputValue('#status'),'pending');
    assert.deepEqual(await ids(p),levels[0]);
    for(const [i,sev] of ['critical','high','normal'].entries()){
      await p.click('[data-sev="'+sev+'"]');
      assert.deepEqual(await ids(p),levels[i]);
    }
    await p.click('[data-sev=all]');
    assert.deepEqual(await ids(p),all);
    assert.equal(await p.innerText('#active-count'),String(all.length));
    assert.equal(await p.innerText('#critical-count'),String(levels[0].length));
    assert.equal(await p.innerText('#offline-count'),String(levels[0].length+levels[1].length));
    await p.click('#clear-filters');
    assert.equal(await p.inputValue('#zone'),'');
    assert.equal(await p.inputValue('#scene'),key);
    assert.equal(await p.inputValue('#status'),'all');
  }
});
check('device selection, acknowledgements and URL remain scoped after reload and filter changes',async(p,go)=>{
  const d=await p.evaluate(()=>IoTShared.getFieldDevices().find(d=>d.status==='offline'));
  await go({scene:'all',zone:d.zone,device:d.id});
  assert.equal(await p.inputValue('#scene'),'all');
  assert((await p.innerText('#detail-body')).includes(d.id));
  await p.click('#ack-btn');
  await p.selectOption('#status','ack');
  await p.reload();
  assert.deepEqual(await ids(p),[d.id]);
  assert.equal(await p.innerText('#ack-btn'),'取消确认');
  await p.click('#ack-btn');
  assert.equal(await p.locator('#ack-btn').count(),0);
  assert.deepEqual(await ids(p),[]);
  assert.equal(new URL(p.url()).searchParams.has('device'),false);
  await p.click('#show-updated');
  assert.equal(await p.inputValue('#status'),'pending');
  assert((await p.innerText('#detail-body')).includes(d.id));
  await p.click('#ack-btn');
  assert.match(await p.innerText('#detail-body'),/已确认/);
  await p.click('#show-updated');
  assert.equal(await p.inputValue('#status'),'ack');
  await p.locator('#incident-list [data-id]').first().click();
  await p.fill('#q','nonexistent');
  assert.equal(await p.locator('#ack-btn').count(),0);
  await p.selectOption('#scene','home');
  assert.equal(await p.inputValue('#zone'),'');
  assert.equal(await p.inputValue('#q'),'');
  assert.equal(await p.locator('#ack-btn').count(),0);
  await go({scene:'home',zone:'unrelated',device:d.id,status:'pending',severity:'normal'});
  assert.equal(await p.inputValue('#scene'),'field');
  assert.equal(await p.inputValue('#zone'),'');
  assert((await p.innerText('#detail-body')).includes(d.id));
});
check('scope controls and detail actions fit desktop and mobile',async(p,go)=>{
  for(const width of [320,390,768,1024,1120,1440]){
    await p.setViewportSize({width,height:850});
    await go({scene:'all'});
    await p.locator('#incident-list button').first().click();
    assert(await p.isVisible('#ack-btn'));
    const clipped=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll(
      '.table-wrap,.filter-bar,.tabs,.detail-panel,.incident-layout'
    )].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>e.className||e.tagName));
    assert.deepEqual(clipped,[],String(width)+'px '+clipped);
  }
});
