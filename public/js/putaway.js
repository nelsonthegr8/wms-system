let allInventory = [];

function previewImage(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    document.getElementById('imagePreview').src = e.target.result;
    document.getElementById('imagePreview').classList.remove('hidden');
    document.getElementById('uploadPlaceholder').classList.add('hidden');
    document.getElementById('removeImage').classList.remove('hidden');
  };
  reader.readAsDataURL(file);
}

function removeImage() {
  document.getElementById('image').value = '';
  document.getElementById('imagePreview').src = '';
  document.getElementById('imagePreview').classList.add('hidden');
  document.getElementById('uploadPlaceholder').classList.remove('hidden');
  document.getElementById('removeImage').classList.add('hidden');
}

document.getElementById('putawayForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = document.getElementById('putawayMsg');
  msg.className = 'msg hidden';

  const formData = new FormData(e.target);
  try {
    const res = await fetch('/api/putaway', { method: 'POST', body: formData });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    msg.textContent = `✅ Putaway recorded: ${data.qty} units of ${data.sku} → ${data.location_id}`;
    msg.className = 'msg success';
    e.target.reset();
    removeImage();
    loadInventory();
  } catch (err) {
    msg.textContent = `❌ ${err.message}`;
    msg.className = 'msg error';
  }
  msg.classList.remove('hidden');
});

async function loadInventory() {
  try {
    allInventory = await fetch('/api/putaway/inventory').then(r => r.json());
    renderInventory(allInventory);
  } catch (e) {
    document.getElementById('inventoryTable').innerHTML = '<p class="hint">Failed to load inventory.</p>';
  }
}

function renderInventory(items) {
  const el = document.getElementById('inventoryTable');
  if (!items.length) {
    el.innerHTML = '<p class="hint" style="padding:.5rem">No inventory records yet.</p>';
    return;
  }
  el.innerHTML = `
    <table>
      <thead>
        <tr><th>Location</th><th>SKU</th><th>Qty</th><th>Image</th><th>Updated</th></tr>
      </thead>
      <tbody>
        ${items.map(i => `
          <tr>
            <td>${esc(i.location_id)}</td>
            <td><strong>${esc(i.sku)}</strong></td>
            <td>${i.qty}</td>
            <td>${i.image_path ? `<img src="${i.image_path}" class="sku-thumb" alt="${esc(i.sku)}">` : '<span class="hint">—</span>'}</td>
            <td class="hint">${formatDate(i.updated_at)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

function filterInventory() {
  const q = document.getElementById('invSearch').value.toLowerCase();
  const filtered = allInventory.filter(i =>
    i.sku.toLowerCase().includes(q) || i.location_id.toLowerCase().includes(q)
  );
  renderInventory(filtered);
}

function esc(str) {
  const d = document.createElement('div');
  d.textContent = str || '';
  return d.innerHTML;
}
function formatDate(str) {
  if (!str) return '';
  return new Date(str).toLocaleDateString();
}

loadInventory();
