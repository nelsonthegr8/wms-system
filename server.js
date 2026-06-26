const express = require('express');
const path = require('path');
const { getDb } = require('./src/db/database');

const webhookRoutes = require('./src/routes/webhook');
const ordersRoutes = require('./src/routes/orders');
const putawayRoutes = require('./src/routes/putaway');
const packoutRoutes = require('./src/routes/packout');
const auditRoutes = require('./src/routes/audit');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Initialize DB on startup
getDb();

// Routes
app.use('/webhook', webhookRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/putaway', putawayRoutes);
app.use('/api/packout', packoutRoutes);
app.use('/api/audit', auditRoutes);

// Serve HTML pages
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/orders', (req, res) => res.sendFile(path.join(__dirname, 'public', 'orders.html')));
app.get('/putaway', (req, res) => res.sendFile(path.join(__dirname, 'public', 'putaway.html')));
app.get('/packout', (req, res) => res.sendFile(path.join(__dirname, 'public', 'packout.html')));
app.get('/audit', (req, res) => res.sendFile(path.join(__dirname, 'public', 'audit.html')));

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`WMS Server running on http://localhost:${PORT}`);
});

module.exports = app;
