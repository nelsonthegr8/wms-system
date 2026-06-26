# WMS System

A full-featured Warehouse Management System built with Node.js + Express + SQLite.

## Features

- **Webhook Order Intake** — accepts orders via HTTP POST with order ID, customer info, SKUs and quantities
- **Orders View** — real-time order list with fulfillment progress bars, filterable by status
- **Putaway** — record incoming inventory by location with optional SKU photo upload
- **Packout** — operator station that finds fulfillable orders, confirms item picks by SKU scan, decrements inventory, and generates ZPL shipping labels
- **Inventory Audit** — count items per location, flag discrepancies, and reconcile inventory
- **Thermal Label Printing** — ZPL label generation compatible with Zebra thermal printers

## Quick Start

```bash
npm install
npm start
# Server runs at http://localhost:3000
```

For development with auto-reload:
```bash
npm run dev
```

## Pages

| URL | Description |
|-----|-------------|
| `/` | Dashboard with live stats |
| `/orders` | View all orders and progress |
| `/putaway` | Record inventory putaway with image upload |
| `/packout` | Operator packout station |
| `/audit` | Inventory location audit |

## Webhook API

### Receive an Order

```
POST /webhook/orders
Content-Type: application/json

{
  "orderid": "ORD-001",
  "customer_name": "Jane Smith",
  "customer_address": "123 Main St, Springfield, IL 62701",
  "skus": [
    { "sku": "WIDGET-RED", "quantity": 2 },
    { "sku": "GADGET-BLU", "quantity": 1 }
  ]
}
```

## REST API Summary

| Method | Path | Description |
|--------|------|-------------|
| POST | `/webhook/orders` | Receive order from external system |
| GET | `/api/orders` | List orders (filter by `?status=`) |
| GET | `/api/orders/:id` | Order detail with items and shipment |
| GET | `/api/orders/:id/fulfillable` | Check if order can be fulfilled |
| POST | `/api/putaway` | Add inventory (multipart, supports image) |
| GET | `/api/putaway/inventory` | List all inventory |
| GET | `/api/putaway/sku-totals` | Inventory totals by SKU |
| GET | `/api/packout/ready-orders` | Orders ready to pack |
| POST | `/api/packout/pack` | Pack order, deduct inventory, get label |
| GET | `/api/packout/label/:order_id` | Retrieve ZPL label for an order |
| GET | `/api/audit/locations` | List all inventory locations |
| GET | `/api/audit/location/:id` | Get inventory for a location |
| POST | `/api/audit` | Submit audit counts |
| GET | `/api/audit/history` | Audit history log |

## Thermal Printing

The packout screen generates ZPL (Zebra Programming Language) code for a 4"×6" shipping label. To print:

1. **Direct send** — paste the ZPL into a tool like [Labelary](https://labelary.com/viewer.html) to preview, then send raw to your printer on port 9100.
2. **Copy ZPL** — use the "Copy ZPL" button and send via `netcat` or your printer's software.
3. **Browser print** — the "Send to Thermal Printer" button opens the ZPL in a new window for printing (works if your driver intercepts raw text).

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Express 4
- **Database**: SQLite via `better-sqlite3`
- **File uploads**: Multer
- **Frontend**: Vanilla JS, no build step required
