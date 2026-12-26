// Shared reporting semantics for the dashboard and analytics pages.
(() => {
  'use strict';
  const escape = value => String(value ?? '').replace(/[&<>'"]/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
  const pct = n => Number.isFinite(n) ? `${n.toFixed(1)}%` : '—';
  const ratio = (n,total) => total ? 100*n/total : null;

  function measure(rows){
    const total = rows.length;
    let warning=0, offline=0, critical=0, samples=0, sum=0, weak=0, load=0;
    for(const d of rows){
      if(d.status==='offline'){
        offline++;
        if(d.minutesSinceSeen>60) critical++;
        continue;
      }
      if(d.status==='warning') warning++;
      if(d.rssi!=null && d.rssi < -80) weak++;
      if(Number.isFinite(d.temperature)){
        sum+=d.temperature;
        samples++;
      }
      // Explicit demo assumption: daily kWh per connected asset by domain.
      load += d.domain==='home' ? 0.32 : d.domain==='building' ? 4.2 : 2.54;
    }
    const online=total-offline, healthy=online-warning;
    return {total,online,healthy,warning,offline,critical,weak,samples,
      avg:samples ? sum/samples : null,
      connected:ratio(online,total), normal:ratio(healthy,total), load};
  }

  // Sum rounded region projections, so every drill-down adds up to the fleet KPI.
  function regions(rows,days=1){
    const groups=new Map();
    for(const d of rows){
      if(!groups.has(d.zone)) groups.set(d.zone,[]);
      groups.get(d.zone).push(d);
    }
    return Array.from(groups,([zone,list])=>{
      const m=measure(list);
      return {zone,...m,energy:Math.round(m.load*days)};
    });
  }
  const energy=zones=>zones.reduce((sum,z)=>sum+z.energy,0);

  // Synthetic history anchored to the observed snapshot, not a recorded SLA.
  function series(current,n){
    const wave=i=>Math.sin(i*.75)*.8+Math.cos(i*.31)*.35;
    return Array.from({length:n},(_,i)=>Math.max(0,Math.min(100,
      current+wave(i)-wave(n-1))));
  }
  const profile=[62,68,58,74,65,79,71,67,82,76,88,72];
  function syncLinks(scene){
    document.querySelectorAll('a[href*=".html"]').forEach(a=>{
      const url=new URL(a.href);
      if(!/\/(analytics|alerts|maintenance|index|china-map|topology)\.html$/.test(url.pathname))return;
      url.searchParams.set('scene',scene);
      a.href=url.href;
    });
  }
  function triage(rows,ack={}){
    const byZone=new Map();
    for(const d of rows){
      if(!byZone.has(d.zone))byZone.set(d.zone,{gateways:new Set(),devices:[],incidents:[],pending:0});
      const group=byZone.get(d.zone);
      group.gateways.add(d.gateway);
      group.devices.push(d);
    }
    // Acknowledgement does not resolve an alarm. Count all active incidents in the chart.
    const incidents=rows.filter(d=>d.status!=='online').sort((a,b)=>
      Number(Boolean(ack[a.id]))-Number(Boolean(ack[b.id])) ||
      IoTOps.priority(a).localeCompare(IoTOps.priority(b)) ||
      b.minutesSinceSeen-a.minutesSinceSeen || a.id.localeCompare(b.id)
    );
    let pending=0;
    for(const d of incidents){
      const group=byZone.get(d.zone);
      group.incidents.push(d);
      if(!ack[d.id]){group.pending++;pending++;}
    }
    const zones=Array.from(byZone,([zone,g])=>({
      zone,...measure(g.devices),gateways:Array.from(g.gateways),pending:g.pending,incidents:g.incidents
    })).sort((a,b)=>b.offline-a.offline || b.warning-a.warning || a.zone.localeCompare(b.zone,'zh-CN'));
    return {zones,incidents,pending};
  }
  window.DashboardStats={escape,pct,ratio,measure,regions,energy,series,profile,syncLinks,triage};
})();
