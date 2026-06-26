let allOrders = [];

async function loadOrders() {
  const status = document.getElementById('statusFilter').value;
  const url = status ? `/api/orders?status=${status}` : '/api/orders';
  try {
    allOrders = await fetch(url).then(r => r.json());
    renderOrders(allOrders);
  } catch (e) {
    document.getElementById('ordersContainer').innerHTML = '<p class="hint">Failed to load orders.</p>';
  }
}

function renderOrders(orders) {
  const el = document.getElementById('ordersContainer');
  if (!orders.length) {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon">📭</div><p>No orders found.</p></div>';
    return;
  }
  el.innerHTML = orders.map(o => {
    const pct = o.total_lines > 0 ? Math.round((o.fulfilled_lines / o.total_lines) * 100) : 0;
    return `
      <div class="order-card" onclick="openOrder('${o.id}')">
        <div class="order-card-main">
          <div class="order-id">#${o.id}</div>
          <div class="order-customer">${esc(o.customer_name)} — ${esc(o.customer_address)}</div>
          <div class="hint">${formatDate(o.created_at)}</div>
        </div>
        <div class="order-progress">
          <div style="display:flex;align-items:center;justify-content:space-between">
            <span class="badge badge-${o.status}">${o.status}</span>
            <span style="font-size:.8rem;color:var(--text-muted)">${o.fulfilled_lines}/${o.total_lines} lines</span>
          </div>
          <div class="progress-bar-bg"><div class="progress-bar-fill" style="width:${pct}%"></div></div>
          <div class="progress-label">${pct}% fulfilled</div>
        </div>
      </div>
    `;
  }).join('');
}

async function openOrder(id) {
  try {
    const order = await fetch(`/api/orders/${id}`).then(r => r.json());
    document.getElementById('modalTitle').textContent = `Order #${order.id}`;
    document.getElementById('modalBody').innerHTML = `
      <div class="modal-body-pad">
        <div class="order-info-panel" style="margin-bottom:1rem">
          <div><strong>Customer:</strong> ${esc(order.customer_name)}</div>
          <div><strong>Address:</strong> ${esc(order.customer_address)}</div>
          <div><strong>Status:</strong> <span class="badge badge-${order.status}">${order.status}</span></div>
          <div><strong>Created:</strong> ${formatDate(order.created_at)}</div>
        </div>
        <h3>Items</h3>
        <table>
          <thead><tr><th>SKU</th><th>Ordered</th><th>Fulfilled</th><th>Progress</th></tr></thead>
          <tbody>
            ${order.items.map(i => {
              const pct = Math.round((i.fulfilled_qty / i.quantity) * 100);
              return `<tr>
                <td><strong>${esc(i.sku)}</strong></td>
                <td>${i.quantity}</td>
                <td>${i.fulfilled_qty}</td>
                <td>
                  <div class="progress-bar-bg" style="min-width:80px">
                    <div class="progress-bar-fill" style="width:${pct}%"></div>
                  </div>
                  <div class="progress-label">${pct}%</div>
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
        ${order.shipment ? `
          <div style="margin-top:1rem;padding:.75rem;background:#f0fdf4;border-radius:8px;border:1px solid #86efac">
            <strong>Tracking:</strong> ${esc(order.shipment.tracking_number)}<br>
            <strong>Packed:</strong> ${formatDate(order.shipment.packed_at)}
          </div>
        ` : ''}
      </div>
    `;
    document.getElementById('modal').classList.remove('hidden');
  } catch (e) { alert('Failed to load order details'); }
}

function closeModal() { document.getElementById('modal').classList.add('hidden'); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
document.getElementById('modal').addEventListener('click', e => { if (e.target === e.currentTarget) closeModal(); });

function esc(str) {
  const d = document.createElement('div');
  d.textContent = str || '';
  return d.innerHTML;
}
function formatDate(str) {
  if (!str) return '';
  return new Date(str).toLocaleString();
}

loadOrders();
