const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const ProductModule = require('../modules/productModule');
const OrderModule = require('../modules/orderModule');

function setupTestDb() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(`
    CREATE TABLE products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price INTEGER NOT NULL,
      description TEXT,
      image_url TEXT,
      stock INTEGER NOT NULL DEFAULT 50,
      badge TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT UNIQUE NOT NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_address TEXT NOT NULL,
      note TEXT,
      total_amount INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price INTEGER NOT NULL,
      size TEXT NOT NULL DEFAULT 'M',
      sugar_level TEXT NOT NULL DEFAULT '100%',
      ice_level TEXT NOT NULL DEFAULT '100%',
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id)
    );
  `);
  return db;
}

function runTests() {
  const db = setupTestDb();
  const productModule = new ProductModule(db);
  const orderModule = new OrderModule(db);

  // 1. Test ProductModule: create & query products
  const p1 = productModule.createProduct({
    name: 'Cà Phê Sữa Đá',
    category: 'Cà phê truyền thống',
    price: 35000,
    description: 'Đậm đà',
    stock: 10,
    badge: 'Bán chạy',
  });
  const p2 = productModule.createProduct({
    name: 'Trà Đào Cam Sả',
    category: 'Trà & Đá xay',
    price: 45000,
    stock: 5,
  });

  const all = productModule.getAllProducts();
  assert.equal(all.length, 2);

  const filtered = productModule.getAllProducts({ category: 'Cà phê truyền thống' });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].name, 'Cà Phê Sữa Đá');

  const searched = productModule.getAllProducts({ search: 'đào' });
  assert.equal(searched.length, 1);
  assert.equal(searched[0].id, p2.id);

  // 2. Test OrderModule: create order, size L surcharge (+6000), stock deduction
  const order = orderModule.createOrder({
    customerName: 'Nguyễn Văn A',
    customerPhone: '0901234567',
    customerAddress: '123 Nguyễn Huệ, Q1',
    note: 'Ít đá',
    items: [
      { productId: p1.id, quantity: 2, size: 'L', sugarLevel: '50%', iceLevel: '50%' },
      { productId: p2.id, quantity: 1, size: 'M', sugarLevel: '100%', iceLevel: '100%' },
    ],
  });

  // (35000 + 10000) * 2 + (45000 + 5000) * 1 = 90000 + 50000 = 140000
  assert.equal(order.total_amount, 140000);
  assert.equal(order.items.length, 2);
  assert.match(order.order_code, /^ORD-\d{8}-\d{4}$/);

  // Verify stock was deducted in DB
  assert.equal(productModule.getProductById(p1.id).stock, 8);
  assert.equal(productModule.getProductById(p2.id).stock, 4);

  // 3. Test OrderModule: insufficient stock rolls back transaction
  assert.throws(
    () =>
      orderModule.createOrder({
        customerName: 'Trần B',
        customerPhone: '0911111111',
        customerAddress: 'Hà Nội',
        items: [{ productId: p2.id, quantity: 99, size: 'M' }],
      }),
    /chỉ còn 4 phần/
  );
  assert.equal(productModule.getProductById(p2.id).stock, 4);

  console.log('ALL_MODULE_TESTS_PASSED');
}

runTests();

