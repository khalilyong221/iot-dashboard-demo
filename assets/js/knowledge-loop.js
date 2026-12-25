(() => {
  'use strict';
  const shared = window.IoTShared;
  const states = ['待处理','已分派','处理中','待验证','已完成'];
  const closed = states.at(-1);
  function legacy(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }
  function priority(d) {
    if (d.status === 'offline' && d.minutesSinceSeen > 60) return 'P1';
    return d.status === 'offline' ? 'P2' : 'P3';
  }
  function reason(d) {
    if (d.status === 'online') return '例行巡检';
    if (d.status === 'warning') return d.rssi != null && d.rssi <= -68 ? '信号质量过差' : '遥测异常';
    return d.offlineReason || '通信链路中断';
  }
  function order(d,no,state,title,at) {
    return {no,deviceId:d.id,deviceName:d.name,zone:d.zone,gateway:d.gateway,
      title,priority:priority(d),state,createdAt:at,updatedAt:at,
      incident:d.status === 'online' ? null : d.incidentVersion || 0,
      cause:reason(d),log:[{state,at}]};
  }
  function initial() {
    const orders = [], now = Date.now();
    const v2 = legacy('iot-work-orders-v2');
    const v1 = legacy('iot-workorders-v1');
    const seen = new Set();
    function importOrder(id,no,title,state,level,date) {
      if (typeof no !== 'string' || !no || seen.has(no)) return;
      const d = shared.getOpsDevice(id);
      if (!d) return;
      const status = state === '已关闭' ? closed : states.includes(state) ? state : states[0];
      const row = order(d,no,status,String(title || '历史工单'),Date.parse(date) || now);
      if (['P1','P2','P3'].includes(level)) row.priority = level;
      orders.push(row);
      seen.add(no);
    }
    if (Array.isArray(v2)) {
      for (const row of v2) {
        if (Array.isArray(row)) importOrder(row[5],row[0],row[1],row[4],row[3]);
      }
    }
    if (v1 && typeof v1 === 'object') {
      for (const [id,rows] of Object.entries(v1)) {
        if (Array.isArray(rows)) for (const row of rows) importOrder(id,row?.no,row?.type,row?.state,null,row?.date);
      }
    }
    const field = shared.getFieldDevices();
    const demo = shared.getDemoCase();
    const off = field.find(d=>d.status === 'offline' && d.id !== demo?.id);
    const warnings = field.filter(d=>d.status === 'warning');
    if (!orders.length && !Array.isArray(v2)) {
      const samples = [
        [demo,'处理中','通信恢复检查'],[demo,closed,'上轮通信中断复盘'],
        [off,'待处理','离线排查'],[warnings[0],'待处理','遥测异常巡检'],
        [warnings[1],'待验证','通信质量检查'],[field.find(d=>d.status==='online'),closed,'例行点检']
      ];
      samples.forEach(([d,state,title],i) => {
        if (d) orders.push(order(d,'WO-DEMO-0'+(i+1),state,title,now-(i+1)*600000));
      });
    }
    const old = legacy('iot-knowledge-base-v2');
    const history = Array.isArray(old) ? old.filter(x=>x && typeof x.rootCause === 'string') :
      [demo,off,warnings[0]].filter(Boolean).map((d,i)=>({
        id:'KB-00'+(i+1),deviceId:d.id,zone:d.zone,gateway:d.gateway,rootCause:reason(d),
        resolution:'已比对网关记录并复核设备状态',mttr:[14,21,18][i],at:now-(i+1)*86400000
      }));
    return {orders,history,ack:{},causes:{},sequence:0};
  }

  // Orders, incident state and knowledge live in one snapshot. Upgrade v1/v2 lazily.
  let baseline;
  const current = () => shared.getOperations() || (baseline ??= initial());
  function mutate(fn) {
    const model = shared.ensure();
    const ops = model.operations ??= structuredClone(current());
    const result = fn(ops,model);
    if (result) shared.write(model);
    return result;
  }
  function list(id) {
    return current().orders.filter(o=>!id || o.deviceId === id);
  }
  function active(o,d) {
    return o.deviceId === d.id && o.state !== closed &&
      (o.incident === (d.incidentVersion || 0) || (o.incident === null && d.status === 'online'));
  }
  function acknowledge(id,on) {
    return mutate(ops=>{
      const d = shared.getOpsDevice(id);
      if (!d || d.status === 'online') return false;
      if (on) ops.ack[id] = true;
      else delete ops.ack[id];
      return true;
    });
  }
  function confirm(id,cause) {
    return mutate(ops=>{
      const d=shared.getOpsDevice(id);
      if (!d || d.status === 'online') return false;
      ops.causes[id]=cause;
      const open=ops.orders.find(o=>active(o,d));
      if (open) open.cause=cause;
      return true;
    });
  }
  function create(id) {
    let existing;
    const created = mutate(ops=>{
      const d = shared.getOpsDevice(id);
      if (!d) throw new Error('请选择有效设备');
      existing = ops.orders.find(o=>active(o,d));
      if (existing) return null;
      const now = Date.now();
      const no = 'WO-'+now.toString(36).toUpperCase()+'-'+(++ops.sequence);
      const o = order(d,no,states[0],d.status === 'online' ? '计划巡检' : '故障处置',now);
      o.cause = ops.causes[id] || o.cause;
      if (o.incident !== null) ops.ack[id] = true;
      ops.orders.unshift(o);
      return o;
    });
    return created || existing;
  }
  function advance(no,expected,rework=false) {
    return mutate((ops,model)=>{
      const o = ops.orders.find(row=>row.no === no);
      if (!o || o.state !== expected || o.state === closed || (rework && expected !== '待验证')) return false;
      o.state = rework ? '处理中' : states[states.indexOf(o.state)+1];
      o.updatedAt = Date.now();
      o.log.push({state:o.state,at:o.updatedAt});
      if (o.state !== closed) return o;
      const d = model.devices.find(row=>row.id === o.deviceId);
      // A later alarm on the same asset must survive verification of an old order.
      const matches = d && o.incident !== null && o.incident === (d.incidentVersion || 0);
      if (matches) {
        if (d.domain === 'home') Object.assign(d,{online:true,alert:false});
        else Object.assign(d,{status:'online',signal:'良好',minutesSinceSeen:0,rssi:-54});
      }
      o.resolution = matches ? '已模拟恢复并复核设备状态' : o.incident === null ? '完成巡检' : '原事件已结束，保留设备当前状态';
      o.mttr = Math.max(0,Math.round((o.updatedAt-o.createdAt)/6000)/10);
      if (!ops.history.some(x=>x.workOrder === no)) {
        ops.history.unshift({id:'KB-'+no,workOrder:no,deviceId:o.deviceId,zone:o.zone,gateway:o.gateway,
          rootCause:o.cause,resolution:o.resolution,mttr:o.mttr,priority:o.priority,at:o.updatedAt});
      }
      return o;
    });
  }
  const read = () => current().history;
  function similar(device,rootCause) {
    return read().filter(x=>x.deviceId===device?.id || x.zone===device?.zone || x.rootCause===rootCause);
  }
  function summary(device,rootCause) {
    const rows=similar(device,rootCause);
    const mean=rows.reduce((sum,x)=>sum+(Number(x.mttr)||0),0)/(rows.length||1);
    return {count:rows.length,causeCount:rows.filter(x=>x.rootCause===rootCause).length,avgMttr:+mean.toFixed(1),rows};
  }
  window.IoTKnowledge={read,similar,summary};
  window.IoTOps={list,states,create,advance,acknowledge,confirm,reason,priority,
    acknowledgements:()=>current().ack,isAcknowledged:id=>!!current().ack[id]};
})();
