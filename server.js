const path = require('node:path');
const express = require('express');
const { initDatabase } = require('./db/database');
const ProductModule = require('./modules/productModule');
const OrderModule = require('./modules/orderModule');

// Initialize SQLite database schema and seed data
initDatabase();

const productModule = new ProductModule();
const orderModule = new OrderModule();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', database: 'sqlite', timestamp: new Date().toISOString() });
});

// Product Module routes
app.get('/api/products', (req, res) => {
  try {
    const { category, search } = req.query;
    const products = productModule.getAllProducts({ category, search });
    res.json({ success: true, data: products });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/categories', (_req, res) => {
  try {
    const categories = productModule.getCategories();
    res.json({ success: true, data: categories });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/products/:id', (req, res) => {
  try {
    const product = productModule.getProductById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy sản phẩm.' });
    }
    res.json({ success: true, data: product });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Order Module routes
app.get('/api/orders', (_req, res) => {
  try {
    const orders = orderModule.getAllOrders();
    res.json({ success: true, data: orders });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/orders/:id', (req, res) => {
  try {
    const order = orderModule.getOrderById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    }
    res.json({ success: true, data: order });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/orders', (req, res) => {
  try {
    const order = orderModule.createOrder(req.body);
    res.status(201).json({ success: true, message: 'Đặt hàng thành công!', data: order });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Coffee Shop server running at http://localhost:${PORT}`);
});

