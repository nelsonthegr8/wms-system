const express = require('express');
const router = express.Router();
const { getDb } = require('../db/database');

// POST /webhook/orders - receive order from external system
router.post('/orders', (req, res) => {
  const { orderid, customer_name, customer_address, skus } = req.body;

  if (!orderid || !customer_name || !customer_address || !skus || !Array.isArray(skus)) {
    return res.status(400).json({
      error: 'Missing required fields: orderid, customer_name, customer_address, skus (array)'
    });
  }

  for (const item of skus) {
    if (!item.sku || item.quantity == null) {
      return res.status(400).json({ error: 'Each sku entry must have sku and quantity' });
    }
  }

  const db = getDb();

  const existing = db.get('SELECT id FROM orders WHERE id = ?', [orderid]);
  if (existing) {
    return res.status(409).json({ error: 'Order already exists', orderid });
  }

  try {
    db.run('BEGIN');
    db.run(
      'INSERT INTO orders (id, customer_name, customer_address, status) VALUES (?, ?, ?, ?)',
      [orderid, customer_name, customer_address, 'pending']
    );
    for (const item of skus) {
      db.run(
        'INSERT INTO order_items (order_id, sku, quantity) VALUES (?, ?, ?)',
        [orderid, item.sku, item.quantity]
      );
    }
    db.run('COMMIT');
  } catch (err) {
    db.run('ROLLBACK');
    throw err;
  }

  res.status(201).json({ success: true, orderid, message: 'Order received' });
});

module.exports = router;
