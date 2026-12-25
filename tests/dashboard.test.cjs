// node --test tests/dashboard.test.cjs  (Playwright + Chrome or CHROME_PATH)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const base = 'https://ops.test/iot-dashboard-demo/';
let browser;
before(async () => {
  browser = await chromium.launch(process.env.CHROME_PATH ?
    { executablePath: process.env.CHROME_PATH } : { channel:'chrome' });
});
after(async () => browser?.close());
function check(name, url, work) {
  test(name, async t => {
    const c = await browser.newContext();
    t.after(() => c.close());
    const errors = [];
    c.on('weberror', e => errors.push(String(e.error())));
    await c.route('**/*', r => {
      const url = r.request().url().split('?')[0];
      if (!url.startsWith(base) || !/^[\w./-]+$/.test(url.slice(base.length))) return r.abort();
      const file = path.resolve(root, url.slice(base.length));
      return file.startsWith(root+path.sep) ? r.fulfill({ path:file }) : r.abort();
    });
    const p = await c.newPage();
    p.setDefaultTimeout(3000);
    await p.goto(base + url);
    await work(p);
    assert.deepEqual(errors, []);
  });
}

check('online includes connected warning devices; all scenes and filters reconcile', 'index.html', async p => {
  assert.equal(await p.textContent('#online'),'975');
  assert.equal(await p.textContent('#network-health'),'97.5%');
  assert.equal(await p.textContent('#warning'),'45');
  for (const scene of ['field','building','home','all']) {
    await p.click('[data-scene='+scene+']');
    const m = await p.evaluate(() => {
      const all = IoTShared.getSceneDevices();
      const valid = all.filter(d => d.status!=='offline' && Number.isFinite(d.temperature));
      return { online:all.filter(d => d.status!=='offline').length, count:all.length,
        avg:(valid.reduce((a,d)=>a+d.temperature,0)/valid.length).toFixed(1)+'°C' };
    });
    assert.equal(await p.textContent('#avg-temp'),m.avg);
    await p.selectOption('#status-filter','online');
    assert.equal(+(await p.textContent('#filtered-count')),m.online);
    assert.equal(+(await p.textContent('#total')).replaceAll(',',''),m.count);
  }
});
check('pagination covers all assets without repeated shared model lookups', 'index.html', async p => {
  assert.equal(await p.locator('#device-list tr').count(),25);
  const seen = new Set();
  await p.evaluate(() => {
    window.reads=0;
    const get=IoTShared.getDevice;
    IoTShared.getDevice=(...args)=>{window.reads++;return get(...args)};
  });
  for (let page=0;page<40;page++) {
    for (const id of await p.locator('#device-list tr').evaluateAll(rows=>rows.map(r=>r.dataset.id))) seen.add(id);
    if (await p.isDisabled('#next-page')) break;
    await p.locator('#next-page').evaluate(b=>b.click());
  }
  assert.equal(seen.size,1000);
  assert(await p.isDisabled('#next-page'));
  assert.equal(await p.evaluate(()=>window.reads),0);
  await p.fill('#search','iOt-0090');
  assert.equal(await p.textContent('#filtered-count'),'1');
  assert(await p.isDisabled('#next-page'));
  await p.fill('#search','nonexistent');
  assert.equal(await p.textContent('#filtered-count'),'0');
  assert(await p.isDisabled('#prev-page'));
});
check('map counts all connected devices and tracks updates without reloading', 'pages/china-map.html', async p => {
  const online = p.locator('#cn-summary .cn-sum-cell strong').nth(1);
  assert.equal(await online.innerText(),'975');
  assert.match(await p.innerText('#cn-summary'),/97\.5%/);
  await p.evaluate(()=>IoTShared.updateDevice(IoTShared.getFieldDevices().find(d=>d.status==='offline').id,{status:'online'}));
  assert.equal(await online.innerText(),'976');
  assert.match(await p.innerText('#cn-summary'),/97\.6%/);
});
check('home asset detail, context links and diagnosis use normalized device ID', 'index.html?scene=home', async p => {
  const row=p.locator('#device-list tr').first();
  const id=await row.getAttribute('data-id');
  await row.press('Enter');
  assert(await p.isVisible('#detail-modal'));
  assert((await p.innerText('#modal-id')).includes(id));
  assert.equal(new URL(await p.getAttribute('#full-profile','href'),p.url()).searchParams.get('id'),id);
  await p.click('#open-ai-diagnosis');
  assert((await p.innerText('#ai-diag-sub')).includes(id));
});
check('diagnosis deep links and ranking drills open the chosen asset', 'index.html?scene=field&device=IOT-0042#ai-section', async p => {
  assert.match(await p.innerText('#ai-diag-sub'),/IOT-0042/);
  await p.click('#ai-close');
  const item=p.locator('#risk-ranking .risk-item').first();
  const id=await item.getAttribute('data-id');
  await item.press('Enter');
  assert((await p.innerText('#modal-id')).includes(id));
  await p.keyboard.press('Escape');
  assert(await p.isHidden('#detail-modal'));
});
check('model changes preserve search and page; switching domain resets both', 'index.html', async p => {
  await p.fill('#search','iot-');
  await p.selectOption('#status-filter','healthy');
  await p.click('#next-page');
  const before=await p.textContent('#page-count');
  await p.evaluate(()=>IoTShared.updateDevice(IoTShared.getSceneDevices().find(d=>d.status==='online').id,{status:'offline',minutesSinceSeen:80}));
  assert.equal(await p.textContent('#page-count'),before);
  assert.equal(await p.inputValue('#search'),'iot-');
  assert.equal(await p.textContent('#filtered-count'),'929');
  assert.equal(await p.textContent('#online'),'974');
  await p.click('[data-scene="home"]');
  assert.equal(await p.inputValue('#search'),'');
  assert.equal(await p.inputValue('#status-filter'),'all');
  assert.equal(new URL(p.url()).searchParams.get('scene'),'home');
  assert.match(await p.textContent('#page-count'),/^1 /);
  await p.click('a[href*="analytics.html"]');
  assert.equal(new URL(p.url()).searchParams.get('scene'),'home');
  await p.waitForURL('**/pages/analytics.html?scene=home',{waitUntil:'load'});
  assert.match(await p.textContent('#domain-label'),/家居/);
});
check('unknown device queries never substitute unrelated devices', 'index.html', async p => {
  await p.fill('#ai-input','IOT-9999 为什么离线？');
  await p.press('#ai-input','Enter');
  await p.waitForTimeout(550);
  assert.match(await p.innerText('#ai-result'),/未.*IOT-9999/);
});
check('pending restart does not reopen dismissed device', 'index.html?device=IOT-0042', async p => {
  await p.click('#restart-btn');
  await p.click('#close-modal');
  await p.waitForTimeout(780);
  assert(await p.isHidden('#detail-modal'));
});
check('analytics follows scene, zone and period; zone totals match displayed KPIs', 'pages/analytics.html?scene=building', async p => {
  assert.equal(await p.innerText('#availability'),'98.3%');
  const baseline=await p.innerText('#energy-total');
  const getTotal=async()=>p.locator('.asset-row [data-kwh]').evaluateAll(cells=>cells.reduce((a,c)=>a+Number(c.dataset.kwh),0));
  assert.equal(+baseline.replaceAll(',',''),await getTotal());
  await p.click('[data-window="7d"]');
  assert.notEqual(await p.innerText('#energy-total'),baseline);
  assert.equal(+(await p.innerText('#energy-total')).replaceAll(',',''),await getTotal());
  assert.match(await p.innerText('.x-axis'),/天/);
  await p.selectOption('#zone',{index:1});
  assert.equal(await p.locator('.asset-row:not(.head)').count(),1);
  assert.equal(+(await p.innerText('#energy-total')).replaceAll(',',''),await getTotal());
  assert.equal(await p.innerText('#availability'),await p.innerText('.asset-row small'));
});
