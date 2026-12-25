const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
function boot(values = {}) {
  const events = {}, store = new Map(Object.entries(values));
  let writes = 0;
  const c = vm.createContext({
    structuredClone, console, CustomEvent: class {
      constructor(type, init) { this.type = type; Object.assign(this, init); }
    },
    localStorage: {
      getItem: k => store.get(k) ?? null,
      setItem(k,v) { writes++; store.set(k,v); }
    },
    addEventListener: (n, fn) => (events[n] ??= []).push(fn),
    dispatchEvent: event => events[event.type]?.forEach(fn => fn(event))
  });
  c.window = c;
  for (const file of ['shared-data','knowledge-loop']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets/js/'+file+'.js'),'utf8'),c);
  }
  return {c, model:c.IoTShared, ops:c.IoTOps, store, writes:()=>writes};
}
test('home asset identity stays constant in home, combined and direct lookup',()=>{
  const {model}=boot();
  const homes=model.getSceneDevices('home');
  const combined=model.getSceneDevices('all').filter(d=>d.domain==='home');
  assert.equal(homes.length,92);
  assert.equal(homes[0].gateway,combined[0].gateway);
  assert.deepEqual(combined,homes);
  for(const d of homes) assert.deepEqual(model.getOpsDevice(d.id),d);
});
test('invalid stored shapes recover, callers cannot mutate cached telemetry',()=>{
  const {model}=boot({'iot-dashboard-shared-model-v6':'{"version":6,"devices":null}'});
  const d=model.getFieldDevices()[0];d.history[0].time='bad';
  assert.notEqual(model.getDevice(d.id).history[0].time,'bad');
  assert.equal(model.getAll().length,1272);
});
test('scene applies ordered patches in a single commit',()=>{
  const {model,writes}=boot();
  const [a,b]=model.getHomeDevices();const before=writes();
  model.updateDevices([[a.id,{on:true}],[b.id,{on:true}],[a.id,{on:false}]]);
  assert.equal(writes()-before,1);assert.equal(model.getDevice(a.id).on,false);assert.equal(model.getDevice(b.id).on,true);
});
test('incident acknowledgements persist until the condition clears',()=>{
  const {model,ops,store}=boot();const id=model.getDemoCase().id;
  ops.acknowledge(id,true);
  assert.equal(boot(Object.fromEntries(store)).ops.isAcknowledged(id),true);
  model.updateDevice(id,{status:'online'});model.updateDevice(id,{status:'offline'});
  assert.equal(ops.isAcknowledged(id),false);
});
test('orders are idempotent, check expected status, rework and verify exactly once',()=>{
  const {ops,model,c}=boot();
  const id=model.getBuildingDevices().find(x=>x.status==='offline').id;
  const ticket=ops.create(id);
  assert.equal(ops.create(id).no,ticket.no);
  const go=s=>ops.advance(ticket.no,s);
  go('待处理');go('待处理');
  assert.equal(ops.list(id)[0].state,'已分派');
  go('已分派');go('处理中');
  assert.equal(model.getDevice(id).status,'offline');
  ops.advance(ticket.no,'待验证',true);
  assert.equal(ops.list(id)[0].state,'处理中');
  go('处理中');go('待验证');go('待验证');
  assert.equal(model.getDevice(id).status,'online');
  assert.equal(c.IoTKnowledge.read().filter(x=>x.workOrder===ticket.no).length,1);
});
test('a prior incident cannot resolve a newer event or inherit an unrelated diagnosis',()=>{
  const {model,ops}=boot({'iot-ai-confirmed':JSON.stringify({deviceId:'other',rootCause:'WRONG'})});
  const d=model.getBuildingDevices().find(x=>x.status==='warning'),o=ops.create(d.id);
  model.updateDevice(d.id,{status:'online'});model.updateDevice(d.id,{status:'offline'});
  for(const state of ['待处理','已分派','处理中','待验证'])ops.advance(o.no,state);
  assert.equal(model.getDevice(d.id).status,'offline');assert.notEqual(ops.list(d.id)[0].cause,'WRONG');
  assert.notEqual(ops.create(d.id).no,o.no);
});
test('v1 and v2 histories merge by order id, keeping the newer status',()=>{
  const {ops}=boot({'iot-work-orders-v2':JSON.stringify([['WO-1','Test','A','P2','已完成','IOT-0001']]),
    'iot-workorders-v1':JSON.stringify({'IOT-0001':[{no:'WO-1',state:'待派单'},{no:'WO-2',state:'待派单'}]})});
  const rows=ops.list('IOT-0001');assert.equal(rows.length,2);
  assert.equal(rows.find(x=>x.no==='WO-1').state,'已完成');
  assert.equal(rows.find(x=>x.no==='WO-2').state,'待处理');
});
test('failed commits do not report success or overwrite the last visible state',()=>{
  const {c,ops,model}=boot();
  const id=model.getDemoCase().id;const before=ops.list(id)[0];
  c.localStorage.setItem=()=>{throw new Error('quota')};
  assert.throws(()=>ops.advance(before.no,before.state),/quota/);
  assert.equal(ops.list(id)[0].state,before.state);
});
