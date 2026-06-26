const express = require("express");
const router = express.Router();
const { getDb } = require("../db/database");

// GET /api/audit/locations
router.get("/locations", (req, res) => {
  const db = getDb();
  res.json(db.all(
    "SELECT location_id, COUNT(*) as sku_count, SUM(qty) as total_qty FROM inventory GROUP BY location_id ORDER BY location_id",
    []
  ));
});

// GET /api/audit/location/:location_id
router.get("/location/:location_id", (req, res) => {
  const db = getDb();
  const items = db.all("SELECT * FROM inventory WHERE location_id = ? ORDER BY sku", [req.params.location_id]);
  res.json({ location_id: req.params.location_id, items });
});

// POST /api/audit
router.post("/", (req, res) => {
  const { location_id, counts, operator, notes } = req.body;
  if (!location_id || !Array.isArray(counts)) {
    return res.status(400).json({ error: "location_id and counts array are required" });
  }

  const db = getDb();
  const discrepancies = [];
  const auditEntries = [];

  for (const count of counts) {
    const { sku, actual_qty } = count;
    if (!sku || actual_qty == null) continue;
    const inv = db.get("SELECT * FROM inventory WHERE location_id = ? AND sku = ?", [location_id, sku]);
    const expected = inv ? inv.qty : 0;
    const actual = parseInt(actual_qty, 10);
    const discrepancy = actual - expected;
    auditEntries.push({ location_id, sku, expected, actual, discrepancy });
    if (discrepancy !== 0) discrepancies.push({ sku, expected, actual, discrepancy });
  }

  try {
    db.run("BEGIN");
    for (const entry of auditEntries) {
      db.run(
        "INSERT INTO audit_log (location_id, sku, expected_qty, actual_qty, discrepancy, operator, notes) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [entry.location_id, entry.sku, entry.expected, entry.actual, entry.discrepancy, operator || null, notes || null]
      );
      if (entry.actual === 0) {
        db.run("DELETE FROM inventory WHERE location_id = ? AND sku = ?", [location_id, entry.sku]);
      } else {
        const exists = db.get("SELECT id FROM inventory WHERE location_id = ? AND sku = ?", [location_id, entry.sku]);
        if (exists) {
          db.run("UPDATE inventory SET qty = ?, updated_at = CURRENT_TIMESTAMP WHERE location_id = ? AND sku = ?",
            [entry.actual, location_id, entry.sku]);
        } else {
          db.run("INSERT INTO inventory (location_id, sku, qty) VALUES (?, ?, ?)", [location_id, entry.sku, entry.actual]);
        }
      }
    }
    db.run("COMMIT");
  } catch (err) {
    db.run("ROLLBACK");
    throw err;
  }

  res.json({ success: true, location_id, audited: auditEntries.length, discrepancies });
});

// GET /api/audit/history
router.get("/history", (req, res) => {
  const db = getDb();
  const { location_id, limit = 100 } = req.query;
  let query = "SELECT * FROM audit_log WHERE 1=1";
  const params = [];
  if (location_id) { query += " AND location_id = ?"; params.push(location_id); }
  query += " ORDER BY created_at DESC LIMIT ?";
  params.push(parseInt(limit, 10));
  res.json(db.all(query, params));
});

module.exports = router;
