(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = value => String(value??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const ops = window.IoTOps;
  const params = new URLSearchParams(location.search);
  const scene=$('#scene'), zone=$('#zone'), status=$('#status'), search=$('#q');
  const severityButtons=[...document.querySelectorAll('[data-sev]')];
  const levels={P1:['critical','严重'],P2:['high','高'],P3:['normal','一般']};
  const state={selected:params.get('device'),severity:params.get('severity')||'all'};
  const target=IoTShared.getOpsDevice(state.selected);
  const requested=IoTShared.getSceneMeta(params.get('scene')).key;
  scene.value=target && requested!=='all' ? target.domain : requested;
  status.value=params.get('status')||'all';
  if(!status.value)status.value='all';
  if(!severityButtons.some(b=>b.dataset.sev===state.severity))state.severity='all';
  search.value=params.get('q')||'';
  let devices=[];

  function loadScene(selected=''){
    const meta=IoTShared.getSceneMeta(scene.value);
    devices=IoTShared.getSceneDevices(scene.value);
    const options=[...new Set(devices.map(d=>d.zone))].sort((a,b)=>a.localeCompare(b,'zh-CN',{numeric:true}));
    zone.replaceChildren(new Option('全部'+meta.zoneLabel,''),...options.map(z=>new Option(z,z)));
    zone.value=options.includes(selected)?selected:'';
    zone.setAttribute('aria-label','选择'+meta.zoneLabel);
    for(const link of document.querySelectorAll('.nav-item,.top-actions a')){
      const url=new URL(link.href);
      if(!/\/(index|alerts|analytics|china-map|topology)\.html$/.test(url.pathname))continue;
      url.searchParams.set('scene',scene.value);
      link.href=url.href;
    }
  }
  function resetFilters(){
    zone.value='';
    status.value=state.severity='all';
    search.value='';
  }
  function syncUrl(){
    for (const a of document.querySelectorAll('a[href*="index.html"]')){
      const url=new URL(a.href);
      if(zone.value)url.searchParams.set('zone',zone.value);
      else url.searchParams.delete('zone');
      a.href=url.href;
    }
    if(!/^https?:$/.test(location.protocol))return;
    const url=new URL(location.href);
    const filters={scene:scene.value,zone:zone.value,device:state.selected,
      status:status.value==='all'?'':status.value,severity:state.severity==='all'?'':state.severity,q:search.value.trim()};
    for(const [key,value] of Object.entries(filters)){
      if(value)url.searchParams.set(key,value);
      else url.searchParams.delete(key);
    }
    if(url.href!==location.href)history.replaceState(null,'',url);
  }
  const seen=d=>d.minutesSinceSeen<=0?'刚刚':d.minutesSinceSeen+' 分钟前';
  function matches(d,ack,q){
    return (state.severity==='all'||levels[ops.priority(d)][0]===state.severity)
      && (status.value==='all'||(status.value==='ack')===!!ack[d.id])
      && (!q||[d.zone,d.name,d.id,d.gateway].join(' ').toLowerCase().includes(q));
  }
  function row(d,ack){
    const priority=ops.priority(d);
    const [sev]=levels[priority];
    const acknowledged=!!ack[d.id];
    const kind=d.status==='offline'?'离线':'在线预警';
    const ackLabel=acknowledged?'已确认':'待确认';
    const current=d.id===state.selected;
    return `<tr class="${current?'chosen':''}">
      <td><span class="sev-badge ${sev}">${priority}</span></td>
      <td><b>${esc(d.name)}</b><span class="event-kind">${kind}</span>
        <div class="device-id">${esc(d.id)} · ${esc(d.zone)}</div>
        <div class="short-context">${esc(seen(d))}上报 · ${ackLabel}</div></td>
      <td class="when">${esc(seen(d))}</td>
      <td class="ack"><span class="status-mini ${acknowledged?'ack':''}">${ackLabel}</span></td>
      <td><button class="action-mini" data-id="${esc(d.id)}" aria-pressed="${current}" aria-label="查看 ${esc(d.name)}">查看</button></td>
    </tr>`;
  }
  function render(){
    const ack=ops.acknowledgements();
    const incidents=devices.filter(d=>d.status!=='online');
    const scoped=incidents.filter(d=>!zone.value||zone.value===d.zone);
    const q=search.value.trim().toLowerCase();
    const rows=scoped.filter(d=>matches(d,ack,q)).sort((a,b)=>
      Number(!!ack[a.id])-Number(!!ack[b.id]) || ops.priority(a).localeCompare(ops.priority(b))
      || b.minutesSinceSeen-a.minutesSinceSeen || a.id.localeCompare(b.id));
    const device=devices.find(d=>d.id===state.selected);
    // Keep a recovered device visible, but never show an action for a filtered-out alert.
    if(device && ((zone.value && device.zone!==zone.value)||!matches(device,ack,q)))state.selected=null;
    for(const b of severityButtons){
      const active=b.dataset.sev===state.severity;
      b.classList.toggle('active',active);
      b.setAttribute('aria-pressed',String(active));
    }
    $('#incident-list').innerHTML=rows.map(d=>row(d,ack)).join('')||
      '<tr><td colspan="5" class="empty">当前筛选条件下没有告警</td></tr>';
    $('#active-count').textContent=rows.length;
    $('#critical-count').textContent=rows.filter(d=>ops.priority(d)==='P1').length;
    $('#ack-count').textContent=rows.filter(d=>ack[d.id]).length;
    $('#offline-count').textContent=rows.filter(d=>d.status==='offline').length;
    $('#nav-alert-count').textContent=incidents.length;
    $('#nav-device-count').textContent=devices.length;
    $('#queue-title').textContent=zone.value||'告警队列';
    $('#queue-note').textContent=`显示 ${rows.length} / ${scoped.length} 条`;
    $('#clock').textContent=new Date().toLocaleTimeString('zh-CN');
    const selected=state.selected&&device;
    const peers=selected?devices.filter(d=>d.domain===selected.domain && d.gateway===selected.gateway && d.id!==selected.id):[];
    detail(selected,peers,ack);
    syncUrl();
  }
  function detail(d,peers,ack) {
    const body=$('#detail-body');
    $('#detail-title').textContent=d?.name || '告警详情';
    const sev=$('#detail-sev');
    sev.className='sev-pill';
    if (!d || d.status==='online') {
      sev.textContent=d?'正常':'—';
      body.textContent=d ? d.id+' · 暂无活跃告警' : state.selected ? '未找到对应设备' : '在队列中选择「查看」，核对设备、网关及处置建议。';
      return;
    }
    const level=ops.priority(d);
    sev.classList.add(levels[level][0]);
    sev.textContent=level+' · '+levels[level][1];
    const id=encodeURIComponent(d.id);
    const offline=peers.filter(x=>x.status==='offline').length;
    const abnormal=peers.filter(x=>x.status==='warning').length;
    const values=[['设备 ID',d.id],['当前状态',d.status==='offline'?'离线':'告警'],['网关',d.gateway],['信号',d.rssi==null?'—':d.rssi+' dBm'],['最近上报',seen(d)],['最近温度',d.temperature==null?'—':d.temperature+'°C']];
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
      const next=!ack[d.id];
      try {
        if(!ops.acknowledge(d.id,next)){
          loadScene(zone.value);
          render();
          return;
        }
        // Acknowledging while filtering on "pending" removes the row immediately.
        // Keep a way to follow it without leaving the selected zone.
        if(!state.selected && status.value!=='all'){
          const update=next?'已确认':'已取消确认';
          body.innerHTML=`<p role="status">${esc(d.name)} ${update}，已移出当前列表。</p>
            <button class="action" type="button" id="show-updated">查看${next?'已确认':'待确认'}的事件</button>`;
          $('#show-updated').onclick=()=>{
            status.value=next?'ack':'pending';
            state.selected=d.id;
            render();
            $('#detail-title').focus({preventScroll:true});
          };
          $('#show-updated').focus({preventScroll:true});
        }
      }
      catch { body.querySelector('.workflow-hint').textContent='确认未保存，请检查浏览器存储空间。'; }
    };
  }
  function scrollToDetail(){
    if(innerWidth<=1190)$('#detail-title').scrollIntoView({block:'start'});
  }
  $('#incident-list').addEventListener('click',e=>{
    const button=e.target.closest('tr')?.querySelector('[data-id]');
    if(!button)return;
    state.selected=button.dataset.id;
    render();
    scrollToDetail();
    $('#detail-title').focus({preventScroll:true});
  });
  severityButtons.forEach(btn=>btn.onclick=()=>{
    state.severity=btn.dataset.sev;
    render();
  });
  search.oninput=status.onchange=zone.onchange=render;
  scene.onchange=()=>{
    state.selected=null;
    resetFilters();
    loadScene();
    render();
  };
  $('#clear-filters').onclick=()=>{
    resetFilters();
    render();
  };
  window.addEventListener('iot-model-change',()=>{
    loadScene(zone.value);
    render();
  });
  loadScene(params.get('zone'));
  if(target){
    // An explicit device link takes precedence over conflicting filters.
    if(zone.value!==target.zone)zone.value='';
    if(!matches(target,ops.acknowledgements(),search.value.trim().toLowerCase())){
      search.value='';
      status.value=state.severity='all';
    }
  }
  render();
  if(target)scrollToDetail();
})();
