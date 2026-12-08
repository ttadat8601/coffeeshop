const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

const DB_DIR = __dirname;
const DB_PATH = path.join(DB_DIR, 'coffee_shop.db');

let dbInstance = null;

/**
 * Returns the singleton SQLite database connection.
 * @returns {DatabaseSync}
 */
function getDatabase() {
  if (!dbInstance) {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }
    dbInstance = new DatabaseSync(DB_PATH);
    dbInstance.exec('PRAGMA foreign_keys = ON;');
  }
  return dbInstance;
}

/**
 * Initializes database tables and seeds initial coffee shop products if empty.
 */
function initDatabase() {
  const db = getDatabase();

  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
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

    CREATE TABLE IF NOT EXISTS orders (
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

    CREATE TABLE IF NOT EXISTS order_items (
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

  const countRow = db.prepare('SELECT COUNT(*) AS count FROM products').get();
  if (countRow.count === 0) {
    seedProducts(db);
  }
}

/**
 * Seeds sample Vietnamese coffee shop products into the database.
 * @param {DatabaseSync} db
 */
function seedProducts(db) {
  const insert = db.prepare(`
    INSERT INTO products (name, category, price, description, image_url, stock, badge)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const sampleProducts = [
    [
      'Cà Phê Sữa Đá Sài Gòn',
      'Cà phê truyền thống',
      35000,
      'Cà phê phin Robusta đậm đà hòa quyện cùng sữa đặc béo ngậy và đá viên mát lạnh.',
      'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80',
      60,
      'Bán chạy',
    ],
    [
      'Cà Phê Đen Đá',
      'Cà phê truyền thống',
      29000,
      'Hương vị nguyên bản từ hạt Robusta Đắk Lắk rang mộc, hậu vị ngọt thanh.',
      'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=600&q=80',
      80,
      null,
    ],
    [
      'Bạc Xỉu Đá',
      'Cà phê truyền thống',
      38000,
      'Nhiều sữa tươi và sữa đặc, thoảng nhẹ hương cà phê phin thơm lừng.',
      'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=600&q=80',
      55,
      'Yêu thích',
    ],
    [
      'Cà Phê Muối Huế',
      'Cà phê đặc biệt',
      45000,
      'Lớp kem muối mặn béo mịn phủ trên nền cà phê phin đậm vị, cân bằng hoàn hảo.',
      'https://images.unsplash.com/photo-1572442388796-11668a67e53d?auto=format&fit=crop&w=600&q=80',
      40,
      'Đặc biệt',
    ],
    [
      'Cà Phê Trứng Hà Nội',
      'Cà phê đặc biệt',
      49000,
      'Kem trứng đánh bông mịn như nhung, thơm mùi vani hòa cùng espresso nóng.',
      'https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?auto=format&fit=crop&w=600&q=80',
      30,
      'Đặc biệt',
    ],
    [
      'Latte Hạnh Nhân',
      'Cà phê máy',
      52000,
      'Espresso Arabica Cầu Đất kết hợp sữa tươi đánh bọt mịn và syrup hạnh nhân.',
      'https://images.unsplash.com/photo-1534778101976-62847782c213?auto=format&fit=crop&w=600&q=80',
      45,
      null,
    ],
    [
      'Caramel Macchiato',
      'Cà phê máy',
      55000,
      'Espresso, sữa tươi thanh trùng và sốt caramel nướng thơm lừng.',
      'https://images.unsplash.com/photo-1485808191679-5f86510681a2?auto=format&fit=crop&w=600&q=80',
      42,
      'Bán chạy',
    ],
    [
      'Cold Brew Cam Sả',
      'Cà phê máy',
      54000,
      'Cà phê ủ lạnh 16 giờ thanh mát kết hợp nước cam tươi và hương sả dịu nhẹ.',
      'https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=600&q=80',
      35,
      'Mới',
    ],
    [
      'Trà Đào Cam Sả',
      'Trà & Đá xay',
      45000,
      'Trà đen ủ thơm, đào miếng giòn ngọt cùng cam vàng và sả tươi.',
      'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=600&q=80',
      50,
      'Bán chạy',
    ],
    [
      'Matcha Latte Đá Xay',
      'Trà & Đá xay',
      56000,
      'Bột trà xanh Uji Nhật Bản nguyên chất xay mịn cùng sữa tươi và kem whipping.',
      'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=600&q=80',
      38,
      null,
    ],
    [
      'Croissant Bơ Pháp',
      'Bánh ngọt',
      39000,
      'Bánh sừng bò nghìn lớp nướng giòn rụm, thơm nức hương bơ lạt Normandy.',
      'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=600&q=80',
      25,
      null,
    ],
    [
      'Tiramisu Cà Phê',
      'Bánh ngọt',
      48000,
      'Bánh tiramisu mềm mịn thấm đẫm hương espresso và bột cacao nguyên chất.',
      'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=600&q=80',
      20,
      'Mới',
    ],
  ];

  db.exec('BEGIN');
  try {
    for (const product of sampleProducts) {
      insert.run(...product);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

module.exports = {
  getDatabase,
  initDatabase,
  DB_PATH,
};

