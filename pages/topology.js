(function(){
  'use strict';
  const $ = s=>document.querySelector(s);
  const esc = value=>String(value??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
  const query = new URLSearchParams(location.search);
  const start = IoTShared.getOpsDevice(query.get('device'));
  const domain = start?.domain || IoTShared.getSceneMeta(query.get('scene') || 'field').key;
  const label = IoTShared.getSceneMeta(domain).label;
  const stats = rows => {
    const offline=rows.filter(d=>d.status==='offline').length;
    const warning=rows.filter(d=>d.status==='warning').length;
    return {offline, warning, online:rows.length-offline,
      rate:rows.length?((1-offline/rows.length)*100).toFixed(1)+'%':'—',
      status:offline?'offline':warning?'warning':'online'};
  };
  const state={offline:'离线',warning:'预警',online:'正常'};
  let id=start?.id, gateway=start?.gateway, view='all';
  function render(){
    const all=IoTShared.getSceneDevices(domain);
    const target=all.find(d=>d.id===id);
    const groups=new Map();
    for (const d of all){
      if(!groups.has(d.gateway))groups.set(d.gateway,[]);
      groups.get(d.gateway).push(d);
    }
    const totals=stats(all);
    $('#asset-count').textContent=all.length.toLocaleString('en-US');
    $('#gateway-count').textContent=groups.size;
    $('#network').textContent=totals.rate;
    $('#impacted').textContent=totals.offline;
    const active=target?.gateway || (groups.has(gateway)?gateway:null);
    const scope=groups.get(active) || all;
    const summary=active?stats(scope):totals;
    const gateways=[...groups].map(([name,rows])=>({name,count:rows.length,...stats(rows)}));
    const button=(kind,key,title,note,cls,status,selected)=>`<button type="button" data-${kind}="${esc(key)}" aria-pressed="${!!selected}" class="${cls} ${selected?'selected active':''} ${status==='warning'?'risk':status}">
      <span class="${cls==='tree-row'?'tree':'node'}-icon">${kind==='gw'?'G':kind==='root'?'P':'D'}</span><b>${esc(title)}</b><small>${esc(note)}</small></button>`;
    $('#tree').innerHTML=button('root','',label,all.length,'tree-row',totals.status,!active)
      + gateways.map(g=>button('gw',g.name,g.name,`${g.offline} 离线`,'tree-row',g.status,g.name===active)).join('');
    gateways.sort((a,b)=>Number(b.name===active)-Number(a.name===active)||b.offline-a.offline||b.warning-a.warning);
    const focus=gateways.slice(0,view==='network'?7:3);
    const slots=['g1','g2','g3','n1','n2','n3','n4'];
    const shown=scope.filter(d=>(view!=='risk'||d.status!=='online') && focus.some(g=>g.name===d.gateway))
      .sort((a,b)=>Number(b.id===id)-Number(a.id===id)||IoTShared.riskScore(b)-IoTShared.riskScore(a)).slice(0,4);
    $('#canvas-title').textContent=active || label;
    $('#scope').textContent=view==='network'?`${focus.length} 个网关`:`展示 ${shown.length} 台${view==='risk'?'异常':'重点'}设备`;
    $('#canvas').innerHTML=button('root','',label,`${groups.size} 个网关 · ${totals.rate}`,'node root',totals.status,!active)
      +focus.map((g,i)=>button('gw',g.name,g.name,`${g.count} 台 · ${g.offline} 离线`,'node gateway '+slots[i],g.status,active===g.name)).join('')
      +(view==='network'?'':shown.map((d,i)=>button('device',d.id,d.id,`${d.gateway.replace('Gateway-','')} · ${state[d.status]}`,'node device n'+(i+1),d.status,d.id===id)).join(''));
    const status=target?.status || summary.status;
    $('#ins-title').textContent=target?.name||active||label;
    $('#ins-status').className='ins-status '+({offline:'bad',warning:'warn',online:'ok'}[status]);
    $('#ins-status').textContent=target?state[status]:status==='online'?'正常':'含异常';
    const info=target?[['设备编号',id],['区域',target.zone],['网关',active],['信号',target.rssi==null?'无读数':target.rssi+' dBm']]:
      [['设备总数',scope.length],['在线率',summary.rate],['预警',summary.warning],['离线',summary.offline]];
    const ids=scope.filter(d=>d.status!=='online'&&d.id!==id).sort((a,b)=>IoTShared.riskScore(b)-IoTShared.riskScore(a)).slice(0,4);
    $('#inspector-body').innerHTML=`<div class="ins-meta">${info.map(([k,v])=>`<div><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>
      <div class="ins-section"><h3>${active?'同网关':'场景'}概况</h3>
      <p>${scope.length} 台设备中，${summary.offline} 台离线，${summary.warning} 台在线预警。${active&&summary.offline>1?'建议对照离线时间，再排查共用网络和供电。':''}</p>
      ${target?`<a class="action primary" href="device-detail.html?id=${encodeURIComponent(id)}">查看设备档案</a>`:''}</div>
      <div class="ins-section"><h3>${target?'其他异常设备':'优先排查'}</h3>
      ${ids.map(d=>`<button class="tree-row" type="button" data-device="${esc(d.id)}">${esc(d.id)}<small>${state[d.status]}</small></button>`).join('')||'<p>暂无异常</p>'}</div>`;
    for (const link of document.querySelectorAll('.decision-actions a')){
      const file=link.getAttribute('href').split('?')[0];
      link.href=file+(file==='analytics.html'?'?scene='+domain:target?'?device='+encodeURIComponent(id):'');
    }
    for (const btn of document.querySelectorAll('.view')){
      btn.classList.toggle('active',btn.dataset.view===view);
      btn.setAttribute('aria-pressed',String(btn.dataset.view===view));
    }
  }
  document.addEventListener('click',e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    const data=btn.dataset;
    if(btn.id==='reset-view'||'root' in data){id=gateway=null;view='all';}
    else if('device' in data){id=data.device;gateway=null;if(view==='network')view='all';}
    else if('gw' in data){gateway=data.gw;id=null;}
    else if(data.view){view=data.view;}
    else return;
    render();
  });
  window.addEventListener('iot-model-change',render);
  render();
})();
