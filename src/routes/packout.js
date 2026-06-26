const express = require("express");
const router = express.Router();
const { getDb } = require("../db/database");
const { generateZPL } = require("../shipping/labelGenerator");

// GET /api/packout/ready-orders
router.get("/ready-orders", (req, res) => {
  const db = getDb();
  const orders = db.all("SELECT * FROM orders WHERE status IN ('pending','partial') ORDER BY created_at ASC", []);
  const readyOrders = [];

  for (const order of orders) {
    const items = db.all("SELECT * FROM order_items WHERE order_id = ?", [order.id]);
    let allFulfillable = true;
    const itemDetails = [];

    for (const item of items) {
      const needed = item.quantity - item.fulfilled_qty;
      if (needed <= 0) { itemDetails.push({ ...item, needed: 0, available: 0, fulfillable: true }); continue; }
      const inv = db.get("SELECT COALESCE(SUM(qty),0) as total FROM inventory WHERE sku = ?", [item.sku]);
      const invRow = db.get("SELECT image_path FROM inventory WHERE sku = ? LIMIT 1", [item.sku]);
      const fulfillable = inv.total >= needed;
      if (!fulfillable) allFulfillable = false;
      itemDetails.push({ ...item, needed, available: inv.total, fulfillable, image_path: invRow ? invRow.image_path : null });
    }

    if (allFulfillable) readyOrders.push({ ...order, items: itemDetails });
  }

  res.json(readyOrders);
});

// POST /api/packout/pack
router.post("/pack", (req, res) => {
  const { order_id, operator } = req.body;
  if (!order_id) return res.status(400).json({ error: "order_id is required" });

  const db = getDb();
  const order = db.get("SELECT * FROM orders WHERE id = ?", [order_id]);
  if (!order) return res.status(404).json({ error: "Order not found" });
  if (order.status === "shipped") return res.status(400).json({ error: "Order already shipped" });

  const items = db.all("SELECT * FROM order_items WHERE order_id = ?", [order_id]);

  for (const item of items) {
    const needed = item.quantity - item.fulfilled_qty;
    if (needed <= 0) continue;
    const inv = db.get("SELECT COALESCE(SUM(qty),0) as total FROM inventory WHERE sku = ?", [item.sku]);
    if (inv.total < needed) {
      return res.status(409).json({
        error: `Insufficient inventory for SKU ${item.sku}. Need ${needed}, have ${inv.total}`
      });
    }
  }

  const trackingNumber = `TRK${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const zpl = generateZPL({
    trackingNumber,
    customerName: order.customer_name,
    customerAddress: order.customer_address,
    orderId: order_id,
    items
  });

  try {
    db.run("BEGIN");
    for (const item of items) {
      let needed = item.quantity - item.fulfilled_qty;
      if (needed <= 0) continue;

      const locations = db.all("SELECT * FROM inventory WHERE sku = ? AND qty > 0 ORDER BY updated_at ASC", [item.sku]);
      for (const loc of locations) {
        if (needed <= 0) break;
        const deduct = Math.min(loc.qty, needed);
        db.run("UPDATE inventory SET qty = qty - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [deduct, loc.id]);
        needed -= deduct;
      }

      db.run("UPDATE order_items SET fulfilled_qty = quantity WHERE order_id = ? AND sku = ?", [order_id, item.sku]);
    }

    db.run("DELETE FROM inventory WHERE qty <= 0");
    db.run("UPDATE orders SET status = 'shipped', updated_at = CURRENT_TIMESTAMP WHERE id = ?", [order_id]);
    db.run("INSERT INTO shipments (order_id, tracking_number, label_zpl) VALUES (?, ?, ?)", [order_id, trackingNumber, zpl]);
    db.run("COMMIT");
  } catch (err) {
    db.run("ROLLBACK");
    throw err;
  }

  res.json({ success: true, order_id, tracking_number: trackingNumber, label_zpl: zpl });
});

// GET /api/packout/label/:order_id
router.get("/label/:order_id", (req, res) => {
  const db = getDb();
  const shipment = db.get("SELECT * FROM shipments WHERE order_id = ? ORDER BY packed_at DESC LIMIT 1", [req.params.order_id]);
  if (!shipment) return res.status(404).json({ error: "No label found for this order" });
  res.json(shipment);
});

module.exports = router;
