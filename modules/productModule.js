const { getDatabase } = require('../db/database');

/**
 * Product Module: Handles querying and managing coffee shop products in SQLite.
 */
class ProductModule {
  constructor(db = getDatabase()) {
    this.db = db;
  }

  /**
   * Retrieves products with optional category and keyword search filters.
   * @param {Object} [filters]
   * @param {string} [filters.category]
   * @param {string} [filters.search]
   * @returns {Array<Object>}
   */
  getAllProducts({ category, search } = {}) {
    const params = [];
    let sql = `
      SELECT id, name, category, price, description, image_url, stock, badge, created_at
      FROM products
    `;

    if (category && category !== 'all') {
      sql += ' WHERE category = ?';
      params.push(category);
    }

    sql += ' ORDER BY id ASC';
    let rows = this.db.prepare(sql).all(...params);

    if (search && search.trim() !== '') {
      const keyword = search.trim().toLowerCase();
      rows = rows.filter(
        (p) =>
          p.name.toLowerCase().includes(keyword) ||
          (p.description && p.description.toLowerCase().includes(keyword))
      );
    }

    return rows;
  }

  /**
   * Retrieves a single product by its ID.
   * @param {number} id
   * @returns {Object|null}
   */
  getProductById(id) {
    const product = this.db
      .prepare('SELECT id, name, category, price, description, image_url, stock, badge, created_at FROM products WHERE id = ?')
      .get(Number(id));
    return product || null;
  }

  /**
   * Retrieves all distinct product categories with item counts.
   * @returns {Array<{category: string, count: number}>}
   */
  getCategories() {
    return this.db
      .prepare('SELECT category, COUNT(*) AS count FROM products GROUP BY category ORDER BY MIN(id) ASC')
      .all();
  }

  /**
   * Creates a new product in the database.
   * @param {Object} data
   * @returns {Object}
   */
  createProduct({ name, category, price, description = '', image_url = '', stock = 50, badge = null }) {
    if (!name || !category || typeof price !== 'number' || price < 0) {
      throw new Error('Thông tin sản phẩm không hợp lệ (cần tên, danh mục và giá >= 0).');
    }

    const result = this.db
      .prepare(
        `INSERT INTO products (name, category, price, description, image_url, stock, badge)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(name.trim(), category.trim(), Math.round(price), description, image_url, stock, badge);

    return this.getProductById(result.lastInsertRowid);
  }
}

module.exports = ProductModule;
