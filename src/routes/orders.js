const express = require("express");
const router = express.Router();
const { getDb } = require("../db/database");

// GET /api/orders - list all orders with progress
router.get("/", (req, res) => {
  const db = getDb();
  const { status } = req.query;

  let query = `
    SELECT o.*,
      COUNT(oi.id) AS total_lines,
      SUM(CASE WHEN oi.fulfilled_qty >= oi.quantity THEN 1 ELSE 0 END) AS fulfilled_lines
    FROM orders o
    LEFT JOIN order_items oi ON o.id = oi.order_id
  `;
  const params = [];
  if (status) {
    query += " WHERE o.status = ?";
    params.push(status);
  }
  query += " GROUP BY o.id ORDER BY o.created_at DESC";

  const orders = db.all(query, params);
  res.json(orders);
});

// GET /api/orders/:id - single order with items
router.get("/:id", (req, res) => {
  const db = getDb();
  const order = db.get("SELECT * FROM orders WHERE id = ?", [req.params.id]);
  if (!order) return res.status(404).json({ error: "Order not found" });

  const items = db.all("SELECT * FROM order_items WHERE order_id = ?", [req.params.id]);
  const shipment = db.get("SELECT * FROM shipments WHERE order_id = ?", [req.params.id]);

  res.json({ ...order, items, shipment: shipment || null });
});

// GET /api/orders/:id/fulfillable
router.get("/:id/fulfillable", (req, res) => {
  const db = getDb();
  const items = db.all("SELECT * FROM order_items WHERE order_id = ?", [req.params.id]);
  if (!items.length) return res.status(404).json({ error: "Order not found" });

  const results = items.map(item => {
    const needed = item.quantity - item.fulfilled_qty;
    const row = db.get("SELECT COALESCE(SUM(qty),0) as total FROM inventory WHERE sku = ?", [item.sku]);
    return {
      sku: item.sku,
      needed,
      available: row.total,
      fulfillable: row.total >= needed
    };
  });

  const allFulfillable = results.every(r => r.fulfillable);
  res.json({ order_id: req.params.id, fulfillable: allFulfillable, items: results });
});

module.exports = router;
