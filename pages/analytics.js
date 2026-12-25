(() => {
  'use strict';
  const {escape:esc,measure,regions,energy,profile,pct,ratio,series,syncLinks}=DashboardStats;
  const $=selector=>document.querySelector(selector);
  const zone=$('#zone'), tabs=document.querySelectorAll('.tabs button');
  const scene=IoTShared.setScene(new URLSearchParams(location.search).get('scene')||'field');
  const periods={
    '24h':{days:1,points:24,labels:['24 小时前','18 小时','12 小时','6 小时','现在']},
    '7d':{days:7,points:14,labels:['7 天前','5 天','3 天','1 天','现在']},
    '30d':{days:30,points:30,labels:['30 天前','20 天','10 天','现在']}
  };
  let records=[],period='24h';

  function renderLine(rate,window){
    const chart=$('#availability-chart');
    const values=rate==null?[]:series(rate,window.points);
    const floor=Math.max(0,Math.floor(Math.min(95,...values))-1);
    $('.y-axis').innerHTML=Array.from({length:6},(_,i)=>`<span>${pct(100-i*(100-floor)/5)}</span>`).join('');
    $('.x-axis').innerHTML=window.labels.map(l=>`<span>${l}</span>`).join('');
    const points=values.map((v,i)=>`${900*i/(values.length-1)},${220*(100-v)/(100-floor)}`).join(' ');
    chart.innerHTML=points?`<svg viewBox="0 0 900 220" preserveAspectRatio="none" role="img" aria-label="模拟趋势，当前在线率 ${pct(rate)}">
      <polygon points="${points} 900,220 0,220" fill="currentColor" opacity=".08"/>
      <polyline points="${points}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`:'暂无数据';
  }
  function renderBars(total,days){
    const weights=profile.slice(0,days===1?12:days===7?7:10);
    const sum=weights.reduce((a,b)=>a+b,0), mean=total/weights.length;
    const scale=total?90/Math.max(...weights):0;
    $('#energy-chart').innerHTML=weights.map((w,i)=>{
      const label=days===1?`${(12-i)*2}–${(11-i)*2} 小时前`:days===7?`第 ${i+1} 天`:`第 ${i*3+1}–${i*3+3} 天`;
      const tip=`${label} · ${(total*w/sum).toFixed(1)} kWh · 均值 ${mean.toFixed(1)} kWh`;
      return `<div class="bar-group" role="img" aria-label="${tip}" title="${tip}">
        <span class="bar" style="height:${w*scale}%"></span><span class="bar target" style="height:${sum*scale/weights.length}%"></span></div>`;
    }).join('');
  }
  function renderTable(rows){
    $('#asset-table').innerHTML=`<div class="asset-row head"><div>区域</div><div>在线率</div><div>告警率</div><div>估算能耗</div></div>`+
      rows.map(r=>`<div class="asset-row"><div class="asset-main"><i class="zone-dot"></i><strong>${esc(r.zone)}</strong></div>
        <div><div class="meter"><em style="width:${r.connected}%"></em></div><small>${pct(r.connected)}</small></div>
        <div class="value">${pct(ratio(r.warning,r.total))}</div><div class="value" data-kwh="${r.energy}">${r.energy} kWh</div></div>`).join('');
  }
  function renderReliability(m,rows){
    const values=[['设备在线率',m.connected],['设备正常率',m.normal],['在线设备非弱信号占比',ratio(m.online-m.weak,m.online)],['在线设备温度采样率',ratio(m.samples,m.online)]];
    $('.reliability-list').innerHTML=values.map(([label,value])=>`<div><span>${label}</span><b>${pct(value)}</b><i><em style="width:${value||0}%"></em></i></div>`).join('');
    const worst=rows.filter(z=>z.offline+z.warning>0).sort((a,b)=>a.normal-b.normal)[0];
    $('.insight strong').textContent=worst?`优先排查 · ${worst.zone}`:m.total?'全部设备正常':'暂无设备';
    $('.insight p').textContent=worst?`正常率 ${pct(worst.normal)}，共 ${worst.offline} 台离线、${worst.warning} 台在线告警。${worst.critical?`其中 ${worst.critical} 台已离线超过一小时。`:''}`:'当前范围内无活动事件。';
  }
  function render(){
    const active=periods[period];
    const list=zone.value==='all'?records:records.filter(d=>d.zone===zone.value);
    const m=measure(list), rows=regions(list,active.days), total=energy(rows);
    $('#availability').textContent=pct(m.connected);
    $('#normal').textContent=pct(m.normal);
    $('#offline').textContent=m.offline;
    $('#warnings').textContent=m.warning;
    $('#energy-total').textContent=total.toLocaleString('en-US');
    tabs.forEach(button=>{
      const selected=button.dataset.window===period;
      button.classList.toggle('active',selected);
      button.setAttribute('aria-pressed',String(selected));
      if(selected)$('#window-label').textContent=button.textContent;
    });
    renderLine(m.connected,active);
    renderBars(total,active.days);
    renderTable(rows);
    renderReliability(m,rows);
  }
  function refresh(){
    const selected=zone.value;
    records=IoTShared.getSceneDevices(scene.key);
    const zones=[...new Set(records.map(d=>d.zone))];
    zone.replaceChildren(new Option('全部区域','all'),...zones.map(z=>new Option(z,z)));
    if(zones.includes(selected))zone.value=selected;
    $('#domain-label').textContent=`${scene.label} · ${records.length} 台`;
    render();
  }
  tabs.forEach(b=>b.onclick=()=>{period=b.dataset.window;render()});
  zone.onchange=render;
  $('#refresh').onclick=refresh;
  window.addEventListener('iot-model-change',refresh);
  syncLinks(scene.key);
  refresh();
})();
