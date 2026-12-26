(() => {
  'use strict';
  const $=s=>document.querySelector(s);
  const text=(selector,value)=>{ $(selector).textContent=value; };
  const {escape:esc,measure,regions,energy,pct,triage,syncLinks}=DashboardStats;
  const {riskScore}=IoTShared;
  const status={online:'正常',warning:'在线预警',offline:'离线'};
  const search=$('#search'), filter=$('#status-filter'), modal=$('#detail-modal');
  const prompt=$('[data-prompt*="__CASE__"]');
  const pageSize=25, pending=new Set();
  let page=0, records=[], filtered=[], byId, ranked, activeId=null, previousFocus;
  const seen=d=>d.minutesSinceSeen>0 ? `${d.minutesSinceSeen} 分钟前` : '刚刚';
  const temp=d=>d.status!=='offline' && Number.isFinite(d.temperature) ? `${d.temperature.toFixed(1)}°C` : '—';
  const health=d=>100-riskScore(d);
  const order=(a,b)=>riskScore(b)-riskScore(a)||b.minutesSinceSeen-a.minutesSinceSeen||a.id.localeCompare(b.id);
  const icon=window.overviewIcon;
  const levels={all:'全部',critical:'P1',high:'P2',normal:'P3'};
  const tips={all:'全部优先级',critical:'离线超过 60 分钟',high:'离线不超过 60 分钟',normal:'在线预警'};
  const zoneIcons={'A 区温室':'leaf','B 区冷库':'cold','C 区仓库':'warehouse','D 区泵站':'water','E 区配电房':'bolt'};
  const ackFilter=$('#ack-filter'),sort=$('#zone-sort');
  let zone='',level='all',report,ack,scoped,openOrders;
  function link(file,args){
    const query=new URLSearchParams({scene:IoTShared.getScene()});
    for(const [k,v] of Object.entries(args))if(v)query.set(k,v);
    return `pages/${file}.html?${query}`;
  }
  function renderSummary(){
    const m=measure(records), meta=IoTShared.getSceneMeta();
    text('#domain-label',`${meta.label} · ${m.total} 台`);
    text('#fleet-scope',`${report.zones.length} 个${meta.zoneLabel} · ${new Set(records.map(d=>d.gateway)).size} 个网关`);
    text('#total',m.total.toLocaleString('en-US'));
    text('#nav-device-count',m.total);
    text('#online',m.online.toLocaleString('en-US'));
    text('#network-health',pct(m.connected));
    text('#offline',m.offline);
    text('#over-hour',`${m.critical} 台超过 60 分钟`);
    text('#warning',m.warning);
    text('#timeout',report.incidents.length);
    text('#pending-count',report.pending);
    text('#nav-alert-count',report.incidents.length);
    text('#last-updated',new Date().toLocaleTimeString('zh-CN',{hour12:false}));
  }
  function renderZones(){
    const meta=IoTShared.getSceneMeta();
    text('#zone-title',`${meta.zoneLabel}排查`);
    text('#column-name',`${meta.zoneLabel} / 设备数`);
    text('#zone-help',`选择${meta.zoneLabel}，查看对应告警和设备`);
    const zones=report.zones.slice();
    if(sort.value==='warning')zones.sort((a,b)=>b.warning-a.warning);
    if(sort.value==='zone')zones.sort((a,b)=>a.zone.localeCompare(b.zone,'zh-CN',{numeric:true}));
    const choice=$('#zone-choice');
    choice.replaceChildren(new Option('全部'+meta.zoneLabel,''),...zones.map(z=>new Option(z.zone,z.zone)));
    choice.value=zone;
    const max=Math.max(1,...zones.map(z=>z.offline+z.warning));
    const list=$('#zone-list');
    const focused=document.activeElement?.dataset.zone;
    list.innerHTML=zones.map(z=>{
      const key=zoneIcons[z.zone]||(z.gateways.some(g=>g.startsWith('HOME-'))?'home':'building');
      const title=esc(z.zone);
      return `<button class="zone-line zone-row" aria-controls="alerts-section devices" data-zone="${title}" aria-pressed="${zone===z.zone}"
        aria-label="${title}，共 ${z.total} 台，离线 ${z.offline} 台，在线预警 ${z.warning} 台">
        <span class="z-name"><i>${icon(key)}</i><span><b>${title}</b><small>${z.total} 台设备</small></span></span>
        <span class="z-track" aria-hidden="true"><i style="width:${z.offline/max*100}%"></i><i style="width:${z.warning/max*100}%"></i></span>
        <b class="z-offline">${z.offline}</b><b class="z-warning">${z.warning}</b>${icon('next')}</button>`;
    }).join('')||'<p class="queue-empty">当前场景没有设备</p>';
    if(focused)Array.from(list.children).find(b=>b.dataset.zone===focused)?.focus({preventScroll:true});
    const focus=zones.find(z=>z.zone===zone)||(sort.value==='warning'?zones[0]:report.zones[0]);
    const kindToCheck=sort.value==='warning'?'warning':'offline';
    const first=focus?.incidents.find(d=>d.status===kindToCheck)||focus?.incidents[0];
    let note='当前范围设备均正常', action='';
    if(first){
      const peers=focus.incidents.filter(d=>d.gateway===first.gateway&&d.status===first.status);
      const kind=first.status==='offline'?'离线':'在线预警';
      const count=first.status==='offline'?focus.offline:focus.warning;
      note=`${esc(focus.zone)}有 ${count} 台${kind}，${peers.length===count?'均':'其中 '+peers.length+' 台'}接入 ${esc(first.gateway)}`;
      action=`<a href="${esc(link('topology',{device:first.id}))}">查看拓扑 ${icon('arrow')}</a>`;
    }
    $('#zone-hint').innerHTML=`${icon('target')}<span>${note}</span>${action}`;
  }
  function renderQueue(){
    const group=report.zones.find(z=>z.zone===zone)||report;
    const selection=group.incidents.filter(d=>ackFilter.value==='all'||(ackFilter.value==='ack')===!!ack[d.id]);
    const queue=selection.filter(d=>level==='all'||IoTOps.priority(d)===levels[level]);
    $('#queue-scope').innerHTML=zone?`<button type="button" id="clear-zone" aria-label="清除${esc(zone)}筛选">${esc(zone)} ${icon('close')}</button>`:'';
    const focused=document.activeElement?.dataset.severity;
    $('#queue-filters').innerHTML=Object.entries(levels).map(([key,name])=>{
      const count=key==='all'?selection.length:selection.filter(d=>IoTOps.priority(d)===name).length;
      const kind={all:'全部',critical:'P1 严重',high:'P2 高',normal:'P3 预警'}[key];
      return `<button data-severity="${key}" title="${tips[key]}" aria-pressed="${key===level}">${kind} <b>${count}</b></button>`;
    }).join('');
    if(focused)$(`#queue-filters [data-severity="${focused}"]`).focus({preventScroll:true});
    $('#alerts').innerHTML=queue.slice(0,5).map(d=>{
      const type=IoTOps.priority(d);
      const url=link('alerts',{zone,device:d.id,severity:level,status:ackFilter.value});
      const event=d.status==='offline'?`离线 ${d.minutesSinceSeen} 分钟`:IoTOps.reason(d);
      const ticket=openOrders.find(o=>o.deviceId===d.id&&o.incident===(d.incidentVersion||0));
      return `<a class="queue-item" data-incident="${esc(d.id)}" href="${esc(url)}">
        <b class="tier ${type}">${type}</b>
        <span class="concern"><b>${esc(d.name)}</b><small>${esc(d.zone)} · ${esc(event)}</small></span>
        <span class="queue-state">${ack[d.id]?'已确认':'待确认'}${ticket?`<small>工单${esc(ticket.state)}</small>`:''}</span>${icon('next')}</a>`;
    }).join('')||`<p class="queue-empty">${group.incidents.length?'没有符合当前筛选的告警':'暂无活跃告警'}</p>`;
    text('#queue-count',`${queue.length>5?'前 5 条 · ':''}共 ${queue.length} 条`);
    $('#show-alerts').href=link('alerts',{zone,status:ackFilter.value,severity:level});
  }
  function renderScoped(){
    const m=measure(scoped), recent=scoped.filter(d=>d.status!=='offline'&&d.minutesSinceSeen<=5).length;
    const orders=openOrders.filter(o=>!zone||byId.get(o.deviceId)?.zone===zone);
    const scope=esc(zone||IoTShared.getSceneMeta().label);
    $('#asset-scope').innerHTML=zone?`<button data-reset-zone>${scope} ${icon('close')}</button>`:`${m.total.toLocaleString('en-US')} 台`;
    $('#scoped-readings').innerHTML=`
      <span class="scope-name">${icon('grid')} ${scope}</span>
      <span>近 5 分钟上报 <b>${recent} 台</b></span>
      <span title="${m.samples} 台在线设备有温度读数">均温 <b id="avg-temp">${m.avg===null?'—':m.avg.toFixed(1)+'°C'}</b></span>
      <span>今日估算 <b>${energy(regions(scoped)).toLocaleString('en-US')} kWh</b></span>
      <span>未结工单 <b>${orders.length} 张</b></span>`;
  }
  function renderRisk(){
    $('#risk-ranking').innerHTML=ranked.slice(0,5).map((d,i)=>`<button class="risk-item" data-id="${esc(d.id)}">
      <span class="risk-rank">0${i+1}</span><span class="risk-main"><b>${esc(d.name)}</b>
      <small>${esc(d.zone)} · ${esc(d.gateway)}</small></span><span class="risk-score">${riskScore(d)}/100</span></button>`).join('');
    const example=report.incidents[0]||records[0];
    if(example) {
      prompt.dataset.prompt=prompt.textContent=`${example.id} 设备状态如何？`;
      $('#ai-input').placeholder=`输入运维问题，例如：${prompt.textContent}`;
    }
  }
  function signal(d){
    if(!Number.isFinite(d.rssi)||d.status==='offline')return '—';
    const level=Math.max(1,Math.min(5,Math.ceil((d.rssi+100)/10)));
    const bars=[1,2,3,4,5].map(i=>`<i style="height:${i*2+3}px;opacity:${i<=level?1:.2}"></i>`).join('');
    return `<div class="signal"><span class="signal-bars">${bars}</span>${d.rssi} dBm</div>`;
  }
  function renderTable(){
    const pages=Math.ceil(filtered.length/pageSize);
    page=Math.max(0,Math.min(page,pages-1));
    const start=page*pageSize, rows=filtered.slice(start,start+pageSize);
    text('#shown-count',rows.length?`${start+1}–${start+rows.length}`:'0');
    text('#filtered-count',filtered.length);
    text('#page-count',`${pages?page+1:0} / ${pages}`);
    $('#prev-page').disabled=page===0;
    $('#next-page').disabled=page+1>=pages;
    $('#device-list').innerHTML=rows.map(d=>`<tr data-id="${esc(d.id)}" tabindex="0">
      <td><div class="device-name">${esc(d.name)}</div><div class="device-id">${esc(d.id)} · ${esc(d.zone)} · ${esc(d.gateway)}</div></td>
      <td><span class="badge ${d.status}">${status[d.status]}</span></td>
      <td>${signal(d)}</td><td>${temp(d)}</td>
      <td>${d.status==='offline'||!Number.isFinite(d.battery)?'—':`<div class="battery"><span class="battery-track"><i style="width:${d.battery}%"></i></span><span>${d.battery}%</span></div>`}</td>
      <td>${seen(d)}</td><td><span class="health-meter"><i style="width:${health(d)}%"></i></span><b>${health(d)}</b></td>
      <td class="row-action">›</td></tr>`).join('')||'<tr><td colspan="8" class="empty">没有找到匹配设备</td></tr>';
  }
  function applyFilter(reset=true){
    const query=search.value.trim().toLowerCase(), key=filter.value;
    if(reset)page=0;
    filtered=scoped.filter(d=>(key==='all'||(key==='online'?d.status!=='offline':d.status===(key==='healthy'?'online':key)))
      && (!query||[d.name,d.id,d.zone,d.gateway,d.type].join(' ').toLowerCase().includes(query)));
    renderTable();
  }
  function closeDetail(){
    if(!activeId)return;
    activeId=null;
    modal.classList.add('hidden');
    previousFocus?.focus({preventScroll:true});
  }
  function openDetail(id){
    const d=byId.get(id);
    if(!d){closeDetail();return}
    const entering=activeId!==id;
    if(entering){
      previousFocus=document.activeElement;
      text('#action-message','');
      $('#history-panel').classList.add('hidden');
    }
    activeId=id;
    const offline=d.status==='offline';
    text('#modal-name',d.name);
    text('#modal-id',`${id} · ${d.zone}`);
    text('#modal-status',status[d.status]);
    text('#modal-status-badge',d.status.toUpperCase());
    $('#modal-status-badge').className='status-badge '+d.status;
    text('#modal-signal',offline||d.rssi==null?'—':`${d.rssi} dBm`);
    text('#modal-temperature',temp(d));
    text('#modal-battery',offline||d.battery==null?'—':`${d.battery}%`);
    for(const key of ['type','gateway','protocol','firmware'])text('#modal-'+key,d[key]||'—');
    $('#offline-reason').classList.toggle('hidden',!offline);
    text('#reason-main',d.offlineReason||'通信链路异常');
    text('#reason-detail',d.offlineReasonDetail||'建议检查网关与无线链路');
    const values=d.history||[];
    $('#trend-bars').innerHTML=values.map(x=>`<div class="trend-bar" style="height:${Number.isFinite(x.temperature)?Math.min(95,Math.max(5,x.temperature*2)):0}%" title="${esc(x.temperature)}°C"></div>`).join('');
    $('#timeline').innerHTML=values.slice(-5).reverse().map(x=>`<div class="timeline-item"><i class="timeline-dot ok"></i>
      <div><strong>遥测上报</strong><span>${esc(x.time)} · ${temp(x)}</span></div></div>`).join('');
    $('#history-panel').innerHTML='<h3>最近历史数据</h3><div class="history-list">'+values.map(x=>
      `<div class="history-row"><span>${esc(x.time)}</span><strong>${temp(x)}</strong></div>`).join('')+'</div>';
    $('#case-link').hidden=d.status==='online';
    $('#case-link').href=link('alerts',{device:id,zone});
    $('#full-profile').href=`pages/device-detail.html?id=${encodeURIComponent(id)}&scene=${IoTShared.getScene()}`;
    $('#reconnect-btn').disabled=!offline||pending.has(id);
    $('#restart-btn').disabled=pending.has(id);
    modal.classList.remove('hidden');
    if(entering)$('#close-modal').focus({preventScroll:true});
  }
  function command(restart){
    const id=activeId;
    if(!id||pending.has(id))return;
    pending.add(id);
    openDetail(id);
    text('#action-message',restart?'正在模拟重启…':'正在模拟重连…');
    setTimeout(()=>{
      pending.delete(id);
      let message;
      try {
        const d=IoTShared.getOpsDevice(id);
        if(!d)throw new Error('设备已移除');
        const patch=d.domain==='home'?{online:true}:{minutesSinceSeen:0};
        if(d.domain!=='home'&&d.status==='offline')Object.assign(patch,{status:'online',signal:'良好',rssi:-66});
        if(restart)patch.restartCount=(d.restartCount||0)+1;
        IoTShared.updateDevice(id,patch);
        message=restart?'模拟重启完成':'模拟重连完成';
      } catch(e){message='操作失败，请重试。'}
      if(activeId===id){openDetail(id);text('#action-message',message)}
    },700);
  }
  function diagnose(){
    const question=$('#ai-input').value.trim();
    const id=question.match(/[a-z]+-?\d{3,5}/i)?.[0].toUpperCase();
    const answer=$('#ai-result');
    if(id){
      const d=byId.get(id);
      if(!d){answer.textContent=`当前场景未找到 ${id}，请切换场景或检查编号。`;return}
      const peers=records.filter(x=>x.id!==id && x.gateway===d.gateway);
      const offline=peers.filter(x=>x.status==='offline').length;
      answer.textContent=`${d.name} · ${id} · ${status[d.status]}。上次上报 ${seen(d)}，同网关其余 ${peers.length} 台中 ${offline} 台离线。${d.status==='offline'?'请结合网关状态核对通信链路。':''}`;
    }else if(/区域|网络/.test(question)){
      const zones=regions(records).sort((a,b)=>a.connected-b.connected);
      answer.textContent='区域在线率从低到高 · '+zones.slice(0,3).map(z=>`${z.zone} ${pct(z.connected)}`).join(' / ');
    }else if(/掉线|离线|异常/.test(question)){
      const m=measure(records);
      answer.textContent=`当前场景 ${m.offline} 台离线、${m.warning} 台在线告警，${m.critical} 台离线超过一小时。`;
    }else{
      answer.textContent='当前场景风险排行 · '+ranked.slice(0,3).map(d=>`${d.name} ${riskScore(d)}/100`).join(' / ');
    }
  }
  const initial=new URLSearchParams(location.search);
  const target=IoTShared.getOpsDevice(initial.get('device'));
  function scopedDevices(){
    if(!zone)return records;
    const affected=report.zones.find(z=>z.zone===zone)?.incidents||[];
    return affected.concat(records.filter(d=>d.zone===zone&&d.status==='online'));
  }
  function refresh(){
    records=IoTShared.getSceneDevices();
    byId=new Map(records.map(d=>[d.id,d]));
    ranked=records.slice().sort(order);
    ack=IoTOps.acknowledgements();
    openOrders=IoTOps.list().filter(o=>o.state!=='已完成'&&byId.has(o.deviceId));
    report=triage(records,ack);
    if(!report.zones.some(z=>z.zone===zone))zone='';
    scoped=scopedDevices();
    renderSummary();
    renderZones();
    renderQueue();
    renderScoped();
    renderRisk();
    applyFilter(false);
    if(activeId)openDetail(activeId);
    if(!$('#ai-result .ai-placeholder'))diagnose();
  }
  function syncScope(){
    const url=new URL(location.href);
    url.searchParams.set('scene',IoTShared.getScene());
    url.searchParams.delete('device');
    for(const [key,value] of Object.entries({zone,severity:level,status:ackFilter.value})){
      if(value && value!=='all')url.searchParams.set(key,value);
      else url.searchParams.delete(key);
    }
    history.replaceState(null,'',url);
  }
  function selectZone(name,mode='all'){
    zone=name;
    page=0;search.value='';
    filter.value=mode==='pending'?'all':mode;
    level='all';ackFilter.value=mode==='pending'?'pending':'all';
    scoped=scopedDevices();
    renderZones();renderQueue();renderScoped();applyFilter();
    syncScope();
  }
  function reveal(selector){
    const el=$(selector);
    el.scrollIntoView({block:'start'});
    el.focus({preventScroll:true});
  }
  $('#zone-list').onclick=e=>{
    const row=e.target.closest('[data-zone]');
    if(!row)return;
    selectZone(row.dataset.zone===zone?'':row.dataset.zone);
    if(zone&&matchMedia('(max-width:900px)').matches)reveal('#alerts-section');
  };
  $('#queue-scope').onclick=()=>{
    selectZone('');
    if(matchMedia('(max-width:900px)').matches)$('#topology').scrollIntoView();
    else $('#alerts-section').focus({preventScroll:true});
  };
  $('#asset-scope').onclick=e=>{if(e.target.closest('button'))selectZone('')};
  $('.fleet').onclick=e=>{
    const btn=e.target.closest('[data-summary]');
    if(!btn)return;
    selectZone('',btn.dataset.summary);
    reveal(btn.dataset.summary==='pending'?'#alerts-section':'#devices');
  };
  function showSelection(){
    const list=$('#zone-list');
    const current=list.querySelector('[aria-pressed=true]');
    list.scrollTop=current?current.getBoundingClientRect().top-list.getBoundingClientRect().top+list.scrollTop:0;
  }
  $('#zone-choice').onchange=e=>{selectZone(e.target.value);showSelection()};
  sort.onchange=()=>{renderZones();showSelection()};
  ackFilter.onchange=()=>{level='all';renderQueue();syncScope()};
  $('#queue-filters').onclick=e=>{
    const btn=e.target.closest('[data-severity]');
    if(!btn)return;
    level=btn.dataset.severity;renderQueue();syncScope();
  };
  $('#scene-tabs').innerHTML=IoTShared.SCENES.map(s=>`<button type="button" data-scene="${s.key}">${s.label}</button>`).join('');
  function switchScene(key,init=false){
    const scene=IoTShared.setScene(key).key;
    document.querySelectorAll('[data-scene]').forEach(b=>{
      b.classList.toggle('active',b.dataset.scene===scene);
      b.setAttribute('aria-pressed',String(b.dataset.scene===scene));
    });
    zone=init?initial.get('zone')||'':'';
    level=init&&Object.hasOwn(levels,initial.get('severity'))?initial.get('severity'):'all';
    ackFilter.value=init&&['ack','pending'].includes(initial.get('status'))?initial.get('status'):'all';
    sort.value='offline';
    if(!init)syncScope();
    syncLinks(scene);
    closeDetail();
    search.value='';filter.value='all';
    $('#ai-input').value='';
    $('#ai-result').innerHTML='<span class="ai-placeholder">选择一个问题，开始设备分析。</span>';
    page=0;
    refresh();
    showSelection();
  }
  window.addEventListener('pageshow',e=>{if(e.persisted){IoTShared.ensure();refresh()}});
  $('#scene-tabs').onclick=e=>{
    const b=e.target.closest('[data-scene]');
    if(b&&b.dataset.scene!==IoTShared.getScene())switchScene(b.dataset.scene);
  };
  function syncNav(){
    document.querySelectorAll('.nav-item[href^="#"]').forEach(a=>a.classList.toggle('active',a.hash===(location.hash||'#overview')));
  }
  window.addEventListener('hashchange',syncNav);
  window.addEventListener('iot-model-change',refresh);
  document.addEventListener('click',e=>{
    const row=e.target.closest('[data-id]');
    if(row)openDetail(row.dataset.id);
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!$('#ai-diagnosis-panel:not(.hidden)'))closeDetail();
    if((e.key==='Enter'||e.key===' ')&&e.target.matches('tr[data-id],.alert-item')){
      e.preventDefault();
      openDetail(e.target.dataset.id);
    }
  });
  search.oninput=filter.onchange=()=>applyFilter();
  $('#prev-page').onclick=()=>{page--;renderTable()};
  $('#next-page').onclick=()=>{page++;renderTable()};
  $('#refresh-btn').onclick=refresh;
  $('#ai-run').onclick=diagnose;
  $('#ai-input').onkeydown=e=>{if(e.key==='Enter')diagnose()};
  document.querySelectorAll('[data-prompt]').forEach(b=>b.onclick=()=>{$('#ai-input').value=b.dataset.prompt;diagnose()});
  modal.onclick=e=>{if(e.target===modal)closeDetail()};
  $('#close-modal').onclick=closeDetail;
  $('#reconnect-btn').onclick=()=>command(false);
  $('#restart-btn').onclick=()=>command(true);
  $('#history-btn').onclick=()=>$('#history-panel').classList.toggle('hidden');
  $('#open-ai-diagnosis').onclick=()=>{const id=activeId;closeDetail();window.IoTAIDiagnosis.open(id)};
  window.openDetail=window.openDeviceDetail=openDetail;
  window.switchScene=switchScene;
  window.renderAll=refresh;
  const scene=initial.get('scene');
  switchScene(target&&scene!=='all'?target.domain:scene||'field',true);
  syncNav();
  if(target)window.addEventListener('DOMContentLoaded',()=>{
    if(location.hash==='#ai-section')window.IoTAIDiagnosis.open(target.id);
    else openDetail(target.id);
  },{once:true});
})();
