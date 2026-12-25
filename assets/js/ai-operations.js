(() => {
  const $=s=>document.querySelector(s);
  const esc=s=>String(s??'').replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]||c));
  const page = new URL('../../pages/', document.currentScript.src);
  const getDevice = id => IoTShared.getOpsDevice(id);
  const score = d => IoTShared.riskScore(d);
  function diagnosis(d) {
    const peers=IoTShared.getSceneDevices(d.domain).filter(x=>x.id!==d.id && x.gateway===d.gateway);
    const offline=peers.filter(x=>x.status==='offline').length;
    const weak=d.rssi!=null && d.rssi<=-68;
    const rate=offline/Math.max(1,peers.length);
    const candidates=[
      ['共用网关链路',Math.min(95,10+Math.round(rate*250)),offline+' / '+peers.length+' 台同网关设备离线'],
      ['设备通信状态',d.status==='offline'?75:weak?65:15,d.rssi==null?'缺少当前信号值，不能判定为弱信号':'当前 RSSI '+d.rssi+' dBm'],
      ['遥测偏离基线',d.status==='warning'?72:12,d.temperature==null?'无温度测点':'最近温度 '+d.temperature+' °C']
    ].sort((a,b)=>b[1]-a[1]);
    const primary=d.status==='online'?'例行巡检':candidates[0][0];
    const actions=['核对最近上报时间及历史趋势',offline?'对照同网关离线设备的异常时间':'查看单设备历史与运行记录','确认现场证据后建立工单并复核'];
    return {primary,candidates,actions};
  }
  function ensurePanel(){
    if($('#ai-diagnosis-panel'))return $('#ai-diagnosis-panel');
    const p=document.createElement('div');p.id='ai-diagnosis-panel';p.className='ai-diagnosis hidden';
    p.innerHTML='<div class="ai-diagnosis-card"><button class="ai-close" id="ai-close">×</button><div class="ai-diag-top"><div><div class="eyebrow">AI DIAGNOSIS / DECISION SUPPORT</div><h2 id="ai-diag-title">设备诊断</h2><p id="ai-diag-sub">--</p></div><span class="ai-confidence" id="ai-confidence">--</span></div><div class="ai-diag-grid"><div><div class="ai-section-label">排查优先级 · 规则评分</div><div id="ai-causes"></div></div><div><div class="ai-section-label">RECOMMENDED ACTIONS</div><div id="ai-actions"></div></div></div><div class="ai-history" id="ai-history"></div><div class="ai-evidence" id="ai-evidence"></div><div class="ai-action-bar"><button class="action" id="ai-topology">查看拓扑</button><button class="action" id="ai-alerts">查看事件</button><button class="action" id="ai-workorder">创建工单</button><button class="action primary" id="ai-confirm">记录排查方向</button></div><div id="ai-toast" class="ai-toast"></div></div>';
    document.body.appendChild(p);$('#ai-close').onclick=()=>p.classList.add('hidden');return p;
  }
  function open(id){
    const d=getDevice(id);if(!d)return;
    const r=diagnosis(d),p=ensurePanel();
    const kb=window.IoTKnowledge?.summary(d,r.primary)||{count:0,causeCount:0,avgMttr:0,rows:[]};
    $('#ai-diag-title').textContent=`${d.name} · AI 根因分析`;
    $('#ai-diag-sub').textContent=`${d.id} · ${d.zone} · ${d.gateway||'Gateway'} · 当前${d.status==='offline'?'离线':d.status==='warning'?'异常':'在线'}`;
    $('#ai-confidence').textContent=`规则推断 · 非概率`;
    $('#ai-causes').innerHTML=r.candidates.map((x,i)=>`<div class="ai-cause"><span>${i+1}</span><div><b>${esc(x[0])}</b><small>${x[1]} 分 · ${esc(x[2])}</small></div><i><em style="width:${x[1]}%"></em></i></div>`).join('');
    $('#ai-actions').innerHTML=r.actions.map((x,i)=>`<div class="ai-action"><span>0${i+1}</span><b>${esc(x)}</b></div>`).join('');
    $('#ai-history').innerHTML=`<div class="history-title">HISTORICAL CASES / KNOWLEDGE LOOP</div><div class="history-card"><strong>${kb.count} 起</strong><span>区域 / 根因相似案例</span><b>${kb.causeCount} 起</b><span>相同根因案例</span><b>${kb.avgMttr||'--'} min</b><span>历史平均修复时间</span></div><p class="history-note">${kb.causeCount?`历史案例显示“${esc(r.primary)}”已有 ${kb.causeCount} 起记录，可参考历史处理记录。`:'暂无同根因闭环记录，本次处置结果将沉淀为新的知识。'}</p>`;
    $('#ai-evidence').innerHTML=`<span>Evidence</span><b>RSSI ${d.rssi??'--'} dBm</b><b>Temp ${d.temperature==null?'--':d.temperature+'°C'}</b><b>Last seen ${d.minutesSinceSeen??0} min</b><b>Health ${Math.max(0,100-score(d))}%</b>`;
    const go = name => () => {
      const url = new URL(name+'.html',page);
      url.searchParams.set('device',id);
      location.href=url.href;
    };
    $('#ai-toast').textContent='';
    $('#ai-topology').onclick=go('topology');
    $('#ai-alerts').onclick=go('alerts');
    $('#ai-workorder').onclick=go('maintenance');
    $('#ai-confirm').onclick=()=>{
      try {
        const current=getDevice(id);
        const ok=current && current.incidentVersion===d.incidentVersion && IoTOps.confirm(id,r.primary);
        $('#ai-toast').textContent=ok ? '已记录：'+r.primary+'。仅关联本次事件。':'当前事件已结束或发生变化，请重新选择。';
      } catch { $('#ai-toast').textContent='未保存，请检查浏览器存储空间。'; }
    };
    p.classList.remove('hidden');
    $('#ai-close').focus();
  }
  document.addEventListener('keydown',e=>{if(e.key==='Escape')$('#ai-diagnosis-panel')?.classList.add('hidden');});
  window.IoTAIDiagnosis={open};
})();
