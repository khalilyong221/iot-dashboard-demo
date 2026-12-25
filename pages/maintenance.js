'use strict';
const $ = s => document.querySelector(s);
const ops = window.IoTOps;
const esc = value => String(value ?? '').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const id = new URLSearchParams(location.search).get('device');
const labels = ['分派','开始处理','提交复核','确认恢复','已关闭'];
const message = text => $('#work-message').textContent = text;
function render() {
  const all = ops.list();
  const knowledge = IoTKnowledge.read();
  const device = IoTShared.getOpsDevice(id);
  const q = $('#order-search').value.trim().toLowerCase();
  const state = $('#work-filter').value;
  $('#context-banner').classList.toggle('hidden',!device);
  if (device) {
    const key = encodeURIComponent(id);
    $('#context-title').textContent = device.name;
    $('#context-meta').textContent = [id,device.zone,device.gateway,({online:'正常',offline:'离线',warning:'告警'})[device.status]].join(' · ');
    $('#context-ai').href = '../index.html?scene='+device.domain+'&device='+key+'#ai-section';
    $('#context-topology').href = 'topology.html?device='+key;
    $('#context-incident').href = 'alerts.html?device='+key;
    $('#context-pill').textContent = '关联工单优先';
  }
  $('#open-count').textContent = all.filter(o=>o.state!=='已完成').length;
  $('#progress-count').textContent = all.filter(o=>o.state==='处理中').length;
  $('#verify-count').textContent = all.filter(o=>o.state==='待验证').length;
  $('#knowledge-count').textContent = knowledge.length;
  $('#knowledge-list').innerHTML = knowledge.slice(0,5).map(x=>
    `<div><b>${esc(x.rootCause)}</b><span>${esc(x.zone)} · ${esc(x.deviceId)}</span>
    <em>${esc(x.resolution)} · ${x.mttr == null ? '未计时' : x.mttr<0.1 ? '不足 0.1 分钟' : esc(x.mttr)+' 分钟'}</em></div>`
  ).join('') || '暂无案例';
  const rows = all.filter(o=>(!state || o.state===state) &&
    [o.no,o.deviceName,o.zone,o.deviceId,o.gateway,o.title].join(' ').toLowerCase().includes(q))
    .sort((a,b)=>Number(b.deviceId===id)-Number(a.deviceId===id) || Number(a.state==='已完成')-Number(b.state==='已完成') || b.updatedAt-a.updatedAt);
  $('#work-list').innerHTML = rows.map(o=>{
    const key=encodeURIComponent(o.deviceId);
    const closed=o.state==='已完成';
    const button=o.state==='待验证' && o.incident===null ? '确认巡检' : labels[ops.states.indexOf(o.state)];
    const trace=o.log.map(e=>e.state+' '+new Date(e.at).toLocaleTimeString('zh-CN')).join(' → ');
    return `<div class="work-row${id===o.deviceId?' hl':''}" data-order="${esc(o.no)}">
      <div class="work-desc"><span class="work-id">${esc(o.no)} · ${esc(o.deviceId)}</span>
        <b><a href="device-detail.html?id=${key}">${esc(o.deviceName)}</a> · ${esc(o.title)}</b>
        <span>${esc(o.zone)} · ${esc(o.gateway)}</span>
        <details><summary>处理记录</summary><p>${esc(o.cause)} · ${esc(o.resolution || '等待复核')}</p><p>${esc(trace)}</p></details>
      </div>
      <span class="priority ${o.priority.toLowerCase()}">${o.priority}</span>
      <span class="work-status ${closed?'done':''}">${o.state}</span>
      <div class="work-actions">
        ${closed?'':`<button class="action-mini advance">${button}</button>`}
        ${o.state==='待验证'?'<button class="rework">退回</button>':''}
        <a class="work-link" href="topology.html?device=${key}">拓扑 ↗</a>
      </div>
    </div>`;
  }).join('') || '<p class="ops-message">没有符合当前筛选条件的工单。</p>';
}
$('#work-list').addEventListener('click',event=>{
  const btn=event.target.closest('button');
  if(!btn)return;
  const row=btn.closest('[data-order]');
  try {
    const o=ops.advance(row.dataset.order,row.querySelector('.work-status').textContent,btn.classList.contains('rework'));
    if(!o) {render();message('工单已更新，请重新核对。');return;}
    message(o.no+' · '+o.state+(o.resolution?' · '+o.resolution:''));
  } catch {message('未保存，请检查浏览器存储空间后重试。');}
});
$('#new-order').addEventListener('click',()=>{
  if (!id) { location.href='alerts.html?choose=1'; return; }
  if (!IoTShared.getOpsDevice(id)) { message('未找到设备，请从告警中心重新选择。');return; }
  try {
    const o=ops.create(id);
    $('#order-search').value='';
    $('#work-filter').value='';
    render();
    message('已定位 '+o.no+' · '+o.state+'。同一事件只保留一张进行中的工单。');
  } catch {message('工单未保存，请检查浏览器存储空间后重试。');}
});
if (!id) $('#new-order').textContent='从告警建单 ↗';
$('#work-filter').addEventListener('change',render);
$('#order-search').addEventListener('input',render);
window.addEventListener('iot-model-change',render);
render();
