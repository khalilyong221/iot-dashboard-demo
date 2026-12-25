'use strict';
const $ = s => document.querySelector(s);
const esc = value => String(value??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ops = window.IoTOps;
const params = new URLSearchParams(location.search);
const state = {selected:params.get('device'),severity:'all'};
const target = IoTShared.getOpsDevice(state.selected);
$('#scene').value = target?.domain || IoTShared.getSceneMeta(params.get('scene')).key;
if (target) $('#status').value='all';
const levels={P1:['critical','严重'],P2:['high','高'],P3:['normal','一般']};
function render() {
  const devices = IoTShared.getSceneDevices($('#scene').value);
  const ack = ops.acknowledgements();
  const incidents = devices.filter(d=>d.status!=='online').sort((a,b)=>
    ops.priority(a).localeCompare(ops.priority(b)) || b.minutesSinceSeen-a.minutesSinceSeen);
  const q = $('#q').value.trim().toLowerCase();
  const filter = $('#status').value;
  const rows = incidents.filter(d=>(state.severity==='all'||levels[ops.priority(d)][0]===state.severity)
    && (filter==='all'||(filter==='ack')===!!ack[d.id])
    && [d.zone,d.name,d.id,d.gateway].join(' ').toLowerCase().includes(q));
  $('#incident-list').innerHTML = rows.map(d=>{
    const [sev,label]=levels[ops.priority(d)];
    return `<tr class="${d.id===state.selected?'chosen':''}"><td><span class="sev-badge ${sev}">${label}</span></td>
      <td><b>${d.status==='offline'?'通信超时':'遥测异常'}</b><div class="device-id">${esc(ops.reason(d))}</div></td>
      <td>${esc(d.name)}<div class="device-id">${esc(d.id)}</div></td><td>${esc(d.zone)}</td>
      <td>${d.minutesSinceSeen<=0?'刚刚':esc(d.minutesSinceSeen)+' 分钟前'}</td>
      <td><span class="status-mini ${ack[d.id]?'ack':''}">${ack[d.id]?'已确认':'待确认'}</span></td>
      <td><button class="action-mini" data-id="${esc(d.id)}">查看</button></td></tr>`;
  }).join('') || '<tr><td colspan="7" class="empty">当前筛选条件下没有事件</td></tr>';
  $('#active-count').textContent=incidents.length;
  $('#critical-count').textContent=incidents.filter(d=>ops.priority(d)==='P1').length;
  $('#ack-count').textContent=incidents.filter(d=>ack[d.id]).length;
  $('#offline-count').textContent=incidents.filter(d=>d.status==='offline').length;
  $('#nav-alert-count').textContent=incidents.length;
  $('#nav-device-count').textContent=devices.length;
  $('#queue-note').textContent=rows.length+' / '+incidents.length;
  $('#clock').textContent=new Date().toLocaleTimeString('zh-CN');
  const device=devices.find(d=>d.id===state.selected);
  const peers=device ? devices.filter(d=>d.gateway===device.gateway && d.id!==device.id) : [];
  detail(device,peers,ack);
}
function detail(d,peers,ack) {
  const body=$('#detail-body');
  $('#detail-title').textContent=d?.name || '选择一个事件';
  const sev=$('#detail-sev');
  sev.className='sev-pill';
  if (!d || d.status==='online') {
    sev.textContent=d?'正常':'—';
    body.textContent=d ? d.id+' · 暂无活跃告警' : state.selected ? '未找到对应设备' : '选择事件，查看同网关设备及处置建议。';
    return;
  }
  const level=ops.priority(d);
  sev.classList.add(levels[level][0]);
  sev.textContent=level+' · '+levels[level][1];
  const id=encodeURIComponent(d.id);
  const offline=peers.filter(x=>x.status==='offline').length;
  const abnormal=peers.filter(x=>x.status==='warning').length;
  const values=[['设备 ID',d.id],['当前状态',d.status==='offline'?'离线':'告警'],['网关',d.gateway],['信号',d.rssi==null?'—':d.rssi+' dBm'],['最近上报',d.minutesSinceSeen+' 分钟前'],['最近温度',d.temperature==null?'—':d.temperature+'°C']];
  body.innerHTML=`<div class="detail-grid">${values.map(([k,v])=>`<div><small>${k}</small><strong>${esc(v)}</strong></div>`).join('')}</div>
    <div class="detail-section-box"><h3>关联排查 · ${esc(ops.reason(d))}</h3>
    <div class="recommend">同网关还有 ${peers.length} 台设备，其中 ${offline} 台离线、${abnormal} 台告警。${offline?'先核对离线时间及共用链路，再判断是否为网关问题。':'暂未发现其他设备离线，优先核对单台设备历史读数。'}</div></div>
    <div class="detail-actions"><button class="action ai-link" id="ai-diagnose">辅助诊断</button>
    <a class="action" href="topology.html?device=${id}">查看拓扑</a>
    <a class="action" href="maintenance.html?device=${id}">创建工单</a>
    <a class="action" href="device-detail.html?id=${id}&scene=${d.domain}">设备档案</a>
    <button class="action primary" id="ack-btn">${ack[d.id]?'取消确认':'确认事件'}</button></div>
    <p class="workflow-hint" role="status">确认状态保存在当前浏览器。工单复核通过后自动解除对应告警。</p>`;
  $('#ai-diagnose').onclick=()=>IoTAIDiagnosis.open(d.id);
  $('#ack-btn').onclick=()=>{
    try { ops.acknowledge(d.id,!ack[d.id]); }
    catch { body.querySelector('.workflow-hint').textContent='确认未保存，请检查浏览器存储空间。'; }
  };
}
$('#incident-list').addEventListener('click',e=>{
  const button=e.target.closest('[data-id]');
  if(!button)return;
  state.selected=button.dataset.id;
  render();
  if(innerWidth<=1000)$('#detail-title').scrollIntoView({block:'center'});
});
document.querySelectorAll('[data-sev]').forEach(btn=>btn.onclick=()=>{
  state.severity=btn.dataset.sev;
  document.querySelectorAll('[data-sev]').forEach(b=>b.classList.toggle('active',b===btn));
  render();
});
$('#q').oninput=render;
$('#status').onchange=render;
$('#scene').onchange=()=>{state.selected=null;render();};
window.addEventListener('iot-model-change',render);
render();
if(target && innerWidth<=1000)$('#detail-title').scrollIntoView({block:'center'});
