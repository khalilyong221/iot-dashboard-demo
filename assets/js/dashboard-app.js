(() => {
  'use strict';
  const $=s=>document.querySelector(s);
  const text=(selector,value)=>{ $(selector).textContent=value; };
  const {escape:esc,measure,regions,energy,profile,pct,series,syncLinks}=DashboardStats;
  const {riskScore}=IoTShared;
  const status={online:'正常',warning:'异常',offline:'离线'};
  const search=$('#search'), filter=$('#status-filter'), modal=$('#detail-modal');
  const prompt=$('[data-prompt*="__CASE__"]');
  const pageSize=25, pending=new Set();
  let page=0, records=[], filtered=[], byId, ranked, activeId=null, previousFocus;
  const seen=d=>d.minutesSinceSeen>0 ? `${d.minutesSinceSeen} 分钟前` : '刚刚';
  const temp=d=>d.status!=='offline' && Number.isFinite(d.temperature) ? `${d.temperature.toFixed(1)}°C` : '—';
  const health=d=>100-riskScore(d);
  const order=(a,b)=>riskScore(b)-riskScore(a)||b.minutesSinceSeen-a.minutesSinceSeen||a.id.localeCompare(b.id);
  function renderSummary(){
    const m=measure(records), rate=pct(m.connected);
    text('#total',m.total.toLocaleString());
    text('#nav-device-count',m.total);
    text('#online',m.online.toLocaleString());
    text('#online-rate',`${rate} 在线率`);
    text('#network-health',rate);
    text('#connected-count',`${m.online} / ${m.total}`);
    $('#health-bar').style.width=rate;
    text('#healthy',pct(m.normal));
    text('#healthy-count',`正常 ${m.healthy} 台`);
    text('#warning',m.warning);
    text('#timeout',m.offline+m.warning);
    text('#critical-rate',`${m.offline} 离线 / ${m.warning} 异常`);
    text('#nav-alert-count',m.offline+m.warning);
    text('#alert-count',`${m.offline+m.warning} ACTIVE`);
    text('#sev-critical',m.critical);
    text('#sev-high',m.offline-m.critical);
    text('#sev-normal',m.warning);
    text('#last-updated',new Date().toLocaleTimeString('zh-CN',{hour12:false}));
    text('#avg-temp',m.avg===null?'—':m.avg.toFixed(1)+'°C');
    text('#temp-count',m.samples+' 台');
    text('#kwh',energy(regions(records)).toLocaleString());
    const recent=records.filter(d=>d.status!=='offline'&&d.minutesSinceSeen<=5);
    text('#activity-count',recent.length.toLocaleString());
    const counts=Array(6).fill(0);
    for(const d of recent) counts[d.minutesSinceSeen]++;
    const max=Math.max(1,...counts);
    $('#activity-bars').innerHTML=counts.map((n,i)=>`<i style="height:${n/max*32}px" title="${i} 分钟前 · ${n} 台"></i>`).join('');
    $('#energy-bars').innerHTML=profile.map(v=>`<i style="height:${v}%"></i>`).join('');
    const trend=series(m.connected,24);
    const floor=Math.max(0,Math.min(...trend)-1);
    $('#health-chart').innerHTML=trend.map((v,i)=>`<i style="height:${(v-floor)/(100-floor)*100}%" title="${23-i} 小时前 · ${pct(v)}"></i>`).join('');
  }
  function renderMap(){
    const meta=IoTShared.getSceneMeta(), zones=[...new Set(records.map(d=>d.zone))];
    const gateways=new Set(records.map(d=>d.gateway));
    text('#domain-label',`${meta.label} · ${records.length} 台`);
    text('#map-title',meta.mapTitle);
    text('#scene-desc',meta.desc);
    text('#map-zones',`● ${zones.length} 个${meta.zoneLabel}`);
    text('#map-gateways',`● ${gateways.size} 个网关`);
    text('#map-total',`● ${records.length.toLocaleString()} 台 · 点位抽样`);
    text('#map-health',`在线率 ${$('#network-health').textContent}`);
    const cols=Math.max(2,Math.ceil(Math.sqrt(zones.length))), rows=Math.ceil(zones.length/cols);
    const labels=zones.map((z,i)=>`<div class="zone-label" style="left:${7+(i%cols)*86/cols}%;top:${9+Math.floor(i/cols)*72/rows}%">${esc(z)}</div>`);
    const step=Math.max(1,Math.ceil(records.length/70));
    const pins=records.filter((_,i)=>i%step===0).map(d=>
      `<button class="map-pin ${d.status}" style="left:${Number(d.x)}%;top:${Number(d.y)}%" title="${esc(d.name)} · ${status[d.status]}" aria-label="查看 ${esc(d.name)}" data-id="${esc(d.id)}"></button>`);
    $('#device-map').innerHTML=labels.concat(pins).join('');
  }
  function renderRisk(){
    const incidents=ranked.filter(d=>d.status!=='online');
    $('#alerts').innerHTML=incidents.slice(0,6).map(d=>`<div class="alert-item ${d.status}" role="button" tabindex="0" data-id="${esc(d.id)}">
      <div class="alert-icon">${d.status==='offline'?'!':'△'}</div>
      <div><strong>${esc(d.name)}</strong><span>${esc(d.zone)} · ${d.status==='offline'?seen(d)+' · 未上报':'遥测异常'}</span></div>
      <b class="alert-arrow">›</b></div>`).join('')||'<div class="empty">暂无活动事件</div>';
    $('#risk-ranking').innerHTML=ranked.slice(0,5).map((d,i)=>`<button class="risk-item" data-id="${esc(d.id)}">
      <span class="risk-rank">0${i+1}</span><span class="risk-main"><b>${esc(d.name)}</b>
      <small>${esc(d.zone)} · ${esc(d.gateway)}</small></span><span class="risk-score">${riskScore(d)}/100</span></button>`).join('');
    const example=incidents[0]||records[0];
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
    filtered=records.filter(d=>(key==='all'||(key==='online'?d.status!=='offline':d.status===(key==='healthy'?'online':key)))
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
  function refresh(){
    records=IoTShared.getSceneDevices();
    byId=new Map(records.map(d=>[d.id,d]));
    ranked=records.slice().sort(order);
    renderSummary();
    renderMap();
    renderRisk();
    applyFilter(false);
    if(activeId)openDetail(activeId);
    if(!$('#ai-result .ai-placeholder'))diagnose();
  }
  const initial=new URLSearchParams(location.search);
  const target=IoTShared.getOpsDevice(initial.get('device'));
  $('#scene-tabs').innerHTML=IoTShared.SCENES.map(s=>`<button class="scene-tab" type="button" data-scene="${s.key}"><span class="scene-icon">${s.icon}</span><span class="scene-text"><strong>${s.label}</strong><small>${s.sub}</small></span></button>`).join('');
  function switchScene(key,init=false){
    const scene=IoTShared.setScene(key).key;
    document.querySelectorAll('[data-scene]').forEach(b=>{
      b.classList.toggle('active',b.dataset.scene===scene);
      b.setAttribute('aria-pressed',String(b.dataset.scene===scene));
    });
    if(!init){
      const url=new URL(location.href);
      url.searchParams.set('scene',scene);
      url.searchParams.delete('device');
      history.replaceState(null,'',url);
    }
    syncLinks(scene);
    closeDetail();
    search.value='';
    filter.value='all';
    $('#ai-input').value='';
    $('#ai-result').innerHTML='<span class="ai-placeholder">选择一个问题，开始设备分析。</span>';
    page=0;
    refresh();
  }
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
