const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const root=path.join(__dirname,'..');
const base='https://demo.test/iot-dashboard-demo/';
test('alarm, diagnosis, ticket and profile stay linked across pages and tabs',async()=>{
  const browser=await chromium.launch({headless:true,channel:process.env.CHROME_PATH?undefined:'chrome',executablePath:process.env.CHROME_PATH});
  try {
    const c=await browser.newContext({viewport:{width:1440,height:960},reducedMotion:'reduce'});
    c.setDefaultTimeout(4200);
    const errors=[];
    c.on('weberror',e=>errors.push(e.error().message));
    let resume;
    const delayed = new Promise(resolve=>{resume=resolve});
    await c.route('**/*',async route=>{
      const url=route.request().url();
      if(!url.startsWith(base)) return route.abort();
      if(url===base+'demo.js')await delayed;
      const file=path.resolve(root,url.slice(base.length).split('?')[0]||'index.html');
      return file.startsWith(root+path.sep)?route.fulfill({path:file}):route.abort();
    });
    const p=await c.newPage();
    await p.goto(base+'demo.html',{waitUntil:'commit'});
    await p.waitForSelector('#incident-open',{state:'attached'});
    try {
      assert.equal(await p.locator('#incident-open[href],#step-device[href]').count(),0);
      assert.equal(await p.isVisible('.route'),false);
    } finally {resume()}
    await p.waitForLoadState('load');
    const selected=await p.innerText('#case-device');
    assert.match(selected,/^IOT-\d+$/);
    for(const item of ['#incident-open','#step-device']){
      assert.equal(new URL(await p.getAttribute(item,'href'),base).searchParams.get('device'),selected);
    }
    await p.goto(base+'pages/alerts.html');
    const id=await p.evaluate(()=>IoTShared.getFieldDevices().filter(d=>d.status==='offline')[4].id);
    await p.goto(base+'pages/alerts.html?device='+id);
    await p.click('#ack-btn');await p.reload();
    await p.locator('#ack-btn').waitFor();
    assert.match(await p.innerText('#ack-btn'),/取消确认/);
    await p.selectOption('#status','ack');
    assert.equal(await p.locator('#incident-list [data-id]').count(),1);
    await p.click('#ai-diagnose');await p.click('#ai-confirm');await p.click('#ai-workorder');
    await p.waitForURL(base+'pages/maintenance.html?device='+id+'*');
    await p.click('#new-order');await p.click('#new-order');
    const row=p.locator('.work-row.hl').first();const no=await row.getAttribute('data-order');
    assert(no);assert.equal(await p.locator('.work-row.hl').count(),1);
    const device=await c.newPage();await device.goto(base+'pages/device-detail.html?id='+id);
    await device.getByText(no,{exact:true}).waitFor();
    await device.click('#dd-wo-create');
    for (const s of ['待处理','已分派','处理中']) {
      assert.equal(await row.locator('.work-status').innerText(),s);
      await row.locator('.advance').click();
    }
    await row.locator('.rework').click();await row.locator('.advance').click();
    await row.locator('.advance').click();
    await device.locator('.dd-wo-row',{hasText:no}).getByText('已完成').waitFor();
    await p.reload();
    assert.equal(await p.evaluate(id=>IoTShared.getOpsDevice(id).status,id),'online');
    assert.equal(await p.evaluate(no=>IoTKnowledge.read().filter(x=>x.workOrder===no).length,no),1);
    await p.goto(base+'pages/topology.html?device='+id);
    assert((await p.innerText('#inspector-body')).includes(id));
    assert.equal(await p.innerText('#impacted'),'24');
    assert.equal(await p.innerText('#network'),'97.6%');
    assert.equal(await p.innerText('#gateway-count'),'5');
    assert.equal(await p.locator('#tree [data-gw]').count(),5);
    await p.click('#tree [data-gw="Gateway-A03"]');
    assert.equal(await p.innerText('#ins-title'),'Gateway-A03');
    await p.click('[data-view="risk"]');
    assert.equal(await p.locator('#canvas .device:not(.offline):not(.risk)').count(),0);
    await p.evaluate(()=>IoTShared.updateDevices(IoTShared.getFieldDevices().filter(d=>d.status==='offline').map(d=>[d.id,{status:'online'}])));
    assert.equal(await p.innerText('#impacted'),'0');
    assert.equal(await p.innerText('#network'),'100.0%');
    await p.goto(base+'pages/alerts.html?device='+id);
    assert.match(await p.innerText('#detail-body'),/无活跃告警/);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});
