(() => {
  'use strict';

  const $ = selector => document.querySelector(selector);
  const stages = [
    ['园区总览', '打开驾驶舱', 'index.html?scene=field',
      '哪个区域离线最多？', '在「区域排查」里点选一行，查看该区的告警队列和设备列表。点一条告警进入告警中心，回到总览选「全部区域」可比较其他区域。'],
    ['地理分布', '打开分布地图', 'pages/china-map.html?scene=field',
      '想按地理位置查设备？', '全国分布支持按省、市、县逐级查看。对照各地设备总数和离线数量，看看哪些地方离线比例更高。'],
    ['设备档案', '查看档案', 'pages/device-detail.html?device=',
      '设备最后一次上报是什么时候？', '查看设备的信号、供电和最近遥测。离线时，最近一次上报的温度不能代表当前读数。'],
    ['告警核对', '进入告警', 'pages/alerts.html?device=',
      '哪些告警要先处理？', '队列优先显示待确认的告警。P1 表示离线超过 60 分钟，P2 表示其余离线，P3 表示在线预警。核对设备编号后确认事件，再跟进工单。'],
    ['辅助诊断', '查看诊断', 'index.html?scene=field&device=',
      '哪些线索支持这个判断？', '比较信号强度、电池余量和邻近设备状态。诊断结果来自预设规则，请先核实证据再决定如何处理。'],
    ['网关拓扑', '查看拓扑', 'pages/topology.html?device=',
      '同一个网关下还有其他异常吗？', '先核对当前设备所属网关，再看同一网关下的设备。多台设备同时离线，可能与共享链路有关。'],
    ['工单跟进', '处理工单', 'pages/maintenance.html?device=',
      '维修任务由谁接手？', '优先查看关联的未完成工单。没有记录时新建任务，确认分派后开始处理，处理完毕再提交验证。'],
    ['复核归档', '查看处理结果', 'pages/maintenance.html?device=',
      '是否可以结束这次维修？', '检查待验证工单的处理记录。问题仍在就退回处理，确认解决后再完成工单，回看记录中的故障原因和解决办法。']
  ];
  let current = 0;
  let deviceId = '';
  const two = n => String(n).padStart(2, '0');
  const id = new URLSearchParams(location.search).get('device');
  const stepLinks = stages.map(([name], index) => {
    const item = document.createElement('li');
    item.className = 'step';
    item.dataset.step = index + 1;
    const button = document.createElement('button');
    const num = document.createElement('span');
    num.textContent = two(index + 1);
    button.append(num, name);
    button.addEventListener('click', () => select(index));
    const link = document.createElement('a');
    link.setAttribute('aria-label', stages[index][1]);
    link.title = stages[index][1];
    link.textContent = '↗';
    item.append(button,link);
    $('#steps').append(item);
    return item;
  });

  function select(index) {
    current = index;
    const [, action, , title, text] = stages[index];
    stepLinks.forEach((item, i) => {
      item.classList.toggle('active', i === index);
      item.querySelector('button').setAttribute('aria-pressed', String(i === index));
    });
    $('#progress').textContent = two(index+1) + ' / ' + two(stages.length);
    $('#marker').style.width = (index+1) / stages.length * 100 + '%';
    $('#step-tag').textContent = 'STEP ' + two(index+1) + '   /   ' + deviceId;
    $('#step-title').textContent = title;
    $('#talk-text').textContent = text;
    $('#case-open').textContent = action + ' ↗';
    $('#case-open').href = stepLinks[index].querySelector('a').href;
    $('#next-step').textContent = index === stages.length-1 ? '重新开始 ↺' : '下一步 →';
  }

  const labels = { online:'正常', warning:'在线预警', offline:'离线' };
  function plot(devices, selected) {
    const totals = { online:0, warning:0, offline:0 };
    const zones = new Map();
    for (const d of devices) {
      if (!zones.has(d.zone)) zones.set(d.zone,{online:0,warning:0,offline:0,total:0});
      const zone = zones.get(d.zone);
      zone.total++;
      zone[d.status]++;
      totals[d.status]++;
    }
    const rows = [];
    for (const [key, zone] of zones) {
      const row = document.createElement('div');
      row.className = key === selected ? 'zone highlight' : 'zone';
      const label = document.createElement('span');
      label.textContent = key;
      const graph = document.createElement('div');
      graph.className = 'segments';
      graph.setAttribute('role','img');
      const desc = Object.keys(labels).map(k => {
        const part = document.createElement('i');
        part.className = k;
        part.style.width = (zone[k] * 100 / zone.total) + '%';
        graph.append(part);
        return labels[k] + ' ' + zone[k];
      }).join('，');
      graph.setAttribute('aria-label',desc);
      graph.title = desc;
      const ratio = document.createElement('span');
      ratio.textContent = (100 * zone.online / zone.total).toFixed(1) + '%';
      ratio.title = '正常设备占比';
      row.append(label,graph,ratio);
      rows.push(row);
    }
    $('#plant').replaceChildren(...rows);
    $('#totals').replaceChildren(...Object.keys(labels).map(k => {
      const el = document.createElement('span');
      el.className = k;
      el.textContent = labels[k] + ' ' + totals[k].toLocaleString('zh-CN');
      return el;
    }));
  }

  function refresh(){
    const model = window.IoTShared;
    const devices = model.getFieldDevices();
    // Keep the same device throughout a walkthrough, even if its alert is resolved.
    const d = devices.find(item => item.id === (deviceId || id)) || model.getDemoCase('field');
    plot(devices, d?.zone);
    if(!d) {
      $('#incident-open').removeAttribute('href');
      $('#step-device').removeAttribute('href');
      $('#case-meta').textContent = '暂无工业设备，请进入驾驶舱查看其他场景。';
      $('.route').hidden = true;
      return;
    }
    $('.route').hidden = false;
    deviceId = d.id;
    const encoded = encodeURIComponent(deviceId);
    stepLinks.forEach((item, i) => {
      const target = stages[i][2] + (i >= 2 ? encoded : '') + (i === 4 ? '#ai-section' : '');
      item.querySelector('a').href = target;
    });
    $('#incident-open').href = stepLinks[3].querySelector('a').href;
    $('#step-device').href = stepLinks[6].querySelector('a').href;
    $('#case-device').textContent = deviceId;
    $('#case-meta').textContent = [d.name,d.zone,d.gateway].filter(Boolean).join('  ·  ');
    $('#case-status').className = d.status;
    $('#case-status').textContent = d.status === 'offline' ? '离线 ' + d.minutesSinceSeen + ' 分钟' : labels[d.status];
    select(current);
  }
  $('#next-step').addEventListener('click', () => select((current+1)%stages.length));
  refresh();
  window.addEventListener('iot-model-change',refresh);
  window.addEventListener('pageshow',event=>{if(event.persisted)refresh()});
})();
