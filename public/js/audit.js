let currentLocation = null;
let auditCounts = [];

async function loadLocations() {
  try {
    const locs = await fetch('/api/audit/locations').then(r => r.json());
    const el = document.getElementById('locationsList');
    if (!locs.length) {
      el.innerHTML = '<p class="hint" style="padding:.5rem">No locations in inventory yet.</p>';
      return;
    }
    el.innerHTML = `
      <table>
        <thead><tr><th>Location ID</th><th>SKUs</th><th>Total Units</th><th></th></tr></thead>
        <tbody>
          ${locs.map(l => `
            <tr>
              <td><strong>${esc(l.location_id)}</strong></td>
              <td>${l.sku_count}</td>
              <td>${l.total_qty}</td>
              <td><button class="btn btn-sm btn-secondary" onclick="setLocation('${esc(l.location_id)}')">Audit</button></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  } catch (e) {
    document.getElementById('locationsList').innerHTML = '<p class="hint">Failed to load locations.</p>';
  }
}

function setLocation(id) {
  document.getElementById('locationInput').value = id;
  loadLocation();
}

async function loadLocation() {
  const locId = document.getElementById('locationInput').value.trim();
  if (!locId) return;
  currentLocation = locId;

  try {
    const data = await fetch(`/api/audit/location/${encodeURIComponent(locId)}`).then(r => r.json());

    document.getElementById('step1').classList.add('hidden');
    document.getElementById('step2').classList.remove('hidden');
    document.getElementById('step3').classList.add('hidden');
    document.getElementById('auditMsg').classList.add('hidden');

    document.getElementById('auditLocationTitle').textContent = `Location: ${locId}`;

    const items = data.items;
    if (!items.length) {
      document.getElementById('auditItems').innerHTML = '<p class="hint">No inventory recorded at this location.</p>';
    } else {
      auditCounts = items;
      renderAuditItems(items);
    }
  } catch (e) {
    alert('Failed to load location inventory.');
  }
}

function renderAuditItems(items) {
  const el = document.getElementById('auditItems');
  el.innerHTML = items.map(item => `
    <div class="audit-item" id="audit-row-${esc(item.sku.replace(/[^a-z0-9]/gi, '_'))}">
      <div>
        <div class="audit-item-sku">${esc(item.sku)}</div>
        <div class="audit-item-expected">Expected: ${item.qty}</div>
      </div>
      ${item.image_path ? `<img src="${item.image_path}" class="sku-thumb" alt="${esc(item.sku)}">` : '<div></div>'}
      <input
        type="number"
        class="audit-qty-input"
        min="0"
        value="${item.qty}"
        data-sku="${esc(item.sku)}"
        data-expected="${item.qty}"
        oninput="highlightDiscrepancy(this)"
      >
    </div>
  `).join('');
}

function highlightDiscrepancy(input) {
  const expected = parseInt(input.dataset.expected, 10);
  const actual = parseInt(input.value, 10);
  const row = input.closest('.audit-item');
  row.classList.remove('discrepancy', 'ok');
  if (!isNaN(actual)) {
    row.classList.add(actual === expected ? 'ok' : 'discrepancy');
  }
}

async function submitAudit() {
  if (!currentLocation) return;
  const inputs = document.querySelectorAll('.audit-qty-input');
  const counts = [];
  inputs.forEach(input => {
    counts.push({ sku: input.dataset.sku, actual_qty: parseInt(input.value, 10) });
  });

  const operator = document.getElementById('auditOperator').value.trim();
  const notes = document.getElementById('auditNotes').value.trim();
  const msg = document.getElementById('auditMsg');

  try {
    const res = await fetch('/api/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ location_id: currentLocation, counts, operator, notes })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    document.getElementById('step2').classList.add('hidden');
    document.getElementById('step3').classList.remove('hidden');
    renderAuditResults(data);
    loadHistory();
  } catch (e) {
    msg.textContent = `❌ ${e.message}`;
    msg.className = 'msg error';
    msg.classList.remove('hidden');
  }
}

function renderAuditResults(data) {
  const el = document.getElementById('auditResults');
  const hasDiscrepancies = data.discrepancies.length > 0;
  el.innerHTML = `
    <div class="${hasDiscrepancies ? 'msg error' : 'msg success'}" style="display:block;margin-bottom:1rem">
      ${hasDiscrepancies
        ? `⚠️ ${data.discrepancies.length} discrepanc${data.discrepancies.length !== 1 ? 'ies' : 'y'} found at ${esc(data.location_id)}`
        : `✅ Audit complete — no discrepancies at ${esc(data.location_id)}`
      }
    </div>
    ${hasDiscrepancies ? `
      <table>
        <thead><tr><th>SKU</th><th>Expected</th><th>Actual</th><th>Discrepancy</th></tr></thead>
        <tbody>
          ${data.discrepancies.map(d => `
            <tr>
              <td><strong>${esc(d.sku)}</strong></td>
              <td>${d.expected}</td>
              <td>${d.actual}</td>
              <td><span class="badge ${d.discrepancy > 0 ? 'badge-ok' : 'badge-error'}">${d.discrepancy > 0 ? '+' : ''}${d.discrepancy}</span></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    ` : ''}
    <p class="hint" style="margin-top:.75rem">Inventory has been reconciled to the audited counts.</p>
  `;
}

async function loadHistory() {
  try {
    const rows = await fetch('/api/audit/history?limit=50').then(r => r.json());
    const el = document.getElementById('auditHistory');
    if (!rows.length) { el.innerHTML = '<p class="hint" style="padding:.5rem">No audit history yet.</p>'; return; }
    el.innerHTML = `
      <table>
        <thead><tr><th>Date</th><th>Location</th><th>SKU</th><th>Expected</th><th>Actual</th><th>Δ</th><th>Operator</th></tr></thead>
        <tbody>
          ${rows.map(r => `
            <tr>
              <td class="hint">${formatDate(r.created_at)}</td>
              <td>${esc(r.location_id)}</td>
              <td><strong>${esc(r.sku)}</strong></td>
              <td>${r.expected_qty}</td>
              <td>${r.actual_qty}</td>
              <td><span class="badge ${r.discrepancy === 0 ? 'badge-ok' : 'badge-error'}">${r.discrepancy > 0 ? '+' : ''}${r.discrepancy}</span></td>
              <td class="hint">${esc(r.operator || '—')}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  } catch (e) { console.error(e); }
}

function backToStep1() {
  document.getElementById('step1').classList.remove('hidden');
  document.getElementById('step2').classList.add('hidden');
  document.getElementById('step3').classList.add('hidden');
  currentLocation = null;
  document.getElementById('locationInput').value = '';
  loadLocations();
}

function esc(str) {
  const d = document.createElement('div');
  d.textContent = str || '';
  return d.innerHTML;
}
function formatDate(str) {
  if (!str) return '';
  return new Date(str).toLocaleString();
}

loadLocations();
