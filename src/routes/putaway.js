const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const { getDb } = require("../db/database");

const storage = multer.diskStorage({
  destination: path.join(__dirname, "../../uploads"),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  }
});
const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) return cb(new Error("Only image files allowed"));
    cb(null, true);
  },
  limits: { fileSize: 5 * 1024 * 1024 }
});

// POST /api/putaway
router.post("/", upload.single("image"), (req, res) => {
  const { location_id, sku, qty, operator } = req.body;
  if (!location_id || !sku || qty == null) {
    return res.status(400).json({ error: "Missing required fields: location_id, sku, qty" });
  }
  const quantity = parseInt(qty, 10);
  if (isNaN(quantity) || quantity <= 0) {
    return res.status(400).json({ error: "qty must be a positive integer" });
  }

  const db = getDb();
  const imagePath = req.file ? `/uploads/${req.file.filename}` : null;
  const existing = db.get("SELECT * FROM inventory WHERE location_id = ? AND sku = ?", [location_id, sku]);

  if (existing) {
    if (imagePath) {
      db.run("UPDATE inventory SET qty = qty + ?, image_path = ?, updated_at = CURRENT_TIMESTAMP WHERE location_id = ? AND sku = ?",
        [quantity, imagePath, location_id, sku]);
    } else {
      db.run("UPDATE inventory SET qty = qty + ?, updated_at = CURRENT_TIMESTAMP WHERE location_id = ? AND sku = ?",
        [quantity, location_id, sku]);
    }
  } else {
    db.run("INSERT INTO inventory (location_id, sku, qty, image_path) VALUES (?, ?, ?, ?)",
      [location_id, sku, quantity, imagePath]);
  }

  db.run("INSERT INTO putaway_log (location_id, sku, qty, operator) VALUES (?, ?, ?, ?)",
    [location_id, sku, quantity, operator || null]);

  res.json({ success: true, location_id, sku, qty: quantity });
});

// GET /api/putaway/inventory
router.get("/inventory", (req, res) => {
  const db = getDb();
  const { sku, location_id } = req.query;
  let query = "SELECT * FROM inventory WHERE 1=1";
  const params = [];
  if (sku) { query += " AND sku = ?"; params.push(sku); }
  if (location_id) { query += " AND location_id = ?"; params.push(location_id); }
  query += " ORDER BY location_id, sku";
  res.json(db.all(query, params));
});

// GET /api/putaway/sku-totals
router.get("/sku-totals", (req, res) => {
  const db = getDb();
  res.json(db.all("SELECT sku, SUM(qty) as total_qty, MAX(image_path) as image_path FROM inventory GROUP BY sku ORDER BY sku", []));
});

module.exports = router;
