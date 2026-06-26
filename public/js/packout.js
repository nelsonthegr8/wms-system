let currentOrder = null;
let confirmedSkus = new Set();
let currentZPL = '';

async function loadReadyOrders() {
  const list = document.getElementById('readyOrdersList');
  const noOrders = document.getElementById('noOrders');
  list.innerHTML = '<p class="hint">Loading...</p>';
  noOrders.classList.add('hidden');

  try {
    const orders = await fetch('/api/packout/ready-orders').then(r => r.json());
    if (!orders.length) {
      list.innerHTML = '';
      noOrders.classList.remove('hidden');
      return;
    }
    list.innerHTML = orders.map(o => `
      <div class="order-card" onclick="selectOrder(${JSON.stringify(o).replace(/"/g, '&quot;')})">
        <div class="order-card-main">
          <div class="order-id">#${esc(o.id)}</div>
          <div class="order-customer">${esc(o.customer_name)}</div>
          <div class="hint">${esc(o.customer_address)}</div>
        </div>
        <div>
          <span class="badge badge-ok">${o.items.length} SKU${o.items.length !== 1 ? 's' : ''}</span>
        </div>
      </div>
    `).join('');
  } catch (e) {
    list.innerHTML = '<p class="hint">Failed to load orders.</p>';
  }
}

function selectOrder(order) {
  currentOrder = order;
  confirmedSkus = new Set();

  document.getElementById('step1').classList.add('hidden');
  document.getElementById('step2').classList.remove('hidden');
  document.getElementById('step3').classList.add('hidden');

  document.getElementById('packOrderTitle').textContent = `Pack Order #${order.id}`;
  document.getElementById('orderInfo').innerHTML = `
    <div><strong>Customer:</strong> ${esc(order.customer_name)}</div>
    <div><strong>Address:</strong> ${esc(order.customer_address)}</div>
    <div><strong>Items:</strong> ${order.items.length} line(s)</div>
  `;

  renderPickList();
  document.getElementById('scanMsg').classList.add('hidden');
  document.getElementById('packBtn').disabled = true;
}

function renderPickList() {
  const el = document.getElementById('pickList');
  el.innerHTML = currentOrder.items.map(item => {
    const needed = item.quantity - item.fulfilled_qty;
    const confirmed = confirmedSkus.has(item.sku);
    return `
      <div class="pick-item ${confirmed ? 'confirmed' : ''}" id="pick-${item.sku.replace(/[^a-z0-9]/gi, '_')}">
        <span class="pick-item-status">${confirmed ? '✅' : '⬜'}</span>
        ${item.sku && item.image_path
          ? `<img src="${item.image_path}" class="sku-thumb" alt="${esc(item.sku)}">`
          : ''
        }
        <span class="pick-item-sku">${esc(item.sku)}</span>
        <span class="pick-item-qty">Qty: ${needed}</span>
      </div>
    `;
  }).join('');
}

function handleScanKey(e) {
  if (e.key === 'Enter') confirmScan();
}

function confirmScan() {
  const input = document.getElementById('skuScanInput');
  const scanned = input.value.trim().toUpperCase();
  input.value = '';
  if (!scanned) return;

  const match = currentOrder.items.find(i => i.sku.toUpperCase() === scanned);
  const msg = document.getElementById('scanMsg');
  if (match) {
    confirmedSkus.add(match.sku);
    renderPickList();
    showMsg('scanMsg', `✅ ${match.sku} confirmed`, 'success');
  } else {
    showMsg('scanMsg', `❌ SKU "${scanned}" not in this order`, 'error');
  }
  checkAllConfirmed();
}

function confirmAll() {
  currentOrder.items.forEach(i => confirmedSkus.add(i.sku));
  renderPickList();
  showMsg('scanMsg', '✅ All items confirmed', 'success');
  checkAllConfirmed();
}

function checkAllConfirmed() {
  const allDone = currentOrder.items.every(i => confirmedSkus.has(i.sku));
  document.getElementById('packBtn').disabled = !allDone;
}

async function packOrder() {
  const operator = document.getElementById('operatorName').value.trim();
  document.getElementById('packBtn').disabled = true;

  try {
    const res = await fetch('/api/packout/pack', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_id: currentOrder.id, operator })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    currentZPL = data.label_zpl;
    showStep3(data);
  } catch (e) {
    document.getElementById('packBtn').disabled = false;
    showMsg('scanMsg', `❌ ${e.message}`, 'error');
  }
}

function showStep3(data) {
  document.getElementById('step2').classList.add('hidden');
  document.getElementById('step3').classList.remove('hidden');

  document.getElementById('labelPanel').innerHTML = `
    <div class="label-success">
      <span class="check">✅</span>
      <h3>Order #${esc(data.order_id)} Packed!</h3>
      <p>Tracking: <strong>${esc(data.tracking_number)}</strong></p>
      <p>Ship to: <strong>${esc(currentOrder.customer_name)}</strong></p>
      <p style="font-size:.85rem;color:var(--text-muted)">${esc(currentOrder.customer_address)}</p>
    </div>
  `;
  document.getElementById('zplCode').textContent = currentZPL;
}

function printLabel() {
  // Send ZPL to a local print server or open a raw print dialog
  // For direct thermal printing, open a new window with the ZPL as plain text
  const win = window.open('', '_blank');
  win.document.write(`<pre style="font-family:monospace;font-size:12px">${escHtml(currentZPL)}</pre>`);
  win.document.close();
  win.print();
}

function copyZPL() {
  navigator.clipboard.writeText(currentZPL).then(() => {
    alert('ZPL copied to clipboard. Paste into your thermal printer software.');
  });
}

function backToStep1() {
  document.getElementById('step1').classList.remove('hidden');
  document.getElementById('step2').classList.add('hidden');
  document.getElementById('step3').classList.add('hidden');
  currentOrder = null;
  confirmedSkus = new Set();
  loadReadyOrders();
}

function showMsg(id, text, type) {
  const el = document.getElementById(id);
  el.textContent = text;
  el.className = `msg ${type}`;
}

function esc(str) {
  const d = document.createElement('div');
  d.textContent = str || '';
  return d.innerHTML;
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

loadReadyOrders();
