const links=[...document.querySelectorAll('a[href^="#"]')];links.forEach(a=>a.addEventListener('click',()=>{links.forEach(x=>x.classList.remove('active'));a.classList.add('active')}));

// Use the industrial dashboard's own data, priority rules and queue order.
function renderPreview() {
  const {measure, triage, pct, escape: esc} = DashboardStats;
  const devices = IoTShared.getFieldDevices();
  const summary = measure(devices);
  const ack = IoTOps.acknowledgements();
  const {zones, incidents} = triage(devices, ack);
  const el = key => document.getElementById('preview-' + key);
  el('total').textContent = summary.total.toLocaleString('zh-CN');
  el('rate').textContent = pct(summary.connected);
  el('offline').textContent = summary.offline;
  el('warning').textContent = summary.warning;
  el('alerts').textContent = `全部 ${incidents.length} 条 ↗`;
  el('p1').textContent = summary.critical;
  el('p2').textContent = summary.offline - summary.critical;
  el('p3').textContent = summary.warning;
  el('zones').innerHTML = zones.map(z =>
    `<a class="preview-row" href="../index.html?scene=field&amp;zone=${encodeURIComponent(z.zone)}">
      <span>${esc(z.zone)}</span><span>${z.offline}</span><span>${z.warning}</span></a>`
  ).join('');
  el('queue').innerHTML = incidents.slice(0, 5).map(d =>
    `<a class="preview-row" href="alerts.html?scene=field&amp;device=${encodeURIComponent(d.id)}">
      <span>${esc(d.id)}</span><span>${IoTOps.priority(d)}</span><span>${ack[d.id]?'已确认':'待确认'}</span></a>`
  ).join('') || '<p>当前没有告警</p>';
}
window.addEventListener('iot-model-change', renderPreview);
renderPreview();
