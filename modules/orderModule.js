const { getDatabase } = require('../db/database');

const SIZE_SURCHARGE = {
  S: 0,
  M: 5000,
  L: 10000,
};

/**
 * Order Module: Handles order placement, stock validation, and order history in SQLite.
 */
class OrderModule {
  constructor(db = getDatabase()) {
    this.db = db;
  }

  /**
   * Generates a unique order code like ORD-20261206-1234.
   * @returns {string}
   */
  generateOrderCode() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const rand = String(Math.floor(1000 + Math.random() * 9000));
    return `ORD-${y}${m}${d}-${rand}`;
  }

  /**
   * Places a new coffee order inside a database transaction.
   * Validates product existence and stock, calculates server-side total, and deducts stock.
   * @param {Object} orderInput
   * @param {string} orderInput.customerName
   * @param {string} orderInput.customerPhone
   * @param {string} orderInput.customerAddress
   * @param {string} [orderInput.note]
   * @param {Array<Object>} orderInput.items
   * @returns {Object} Created order with items
   */
  createOrder({ customerName, customerPhone, customerAddress, note = '', items }) {
    if (!customerName || !customerName.trim()) {
      throw new Error('Vui lòng nhập tên khách hàng.');
    }
    if (!customerPhone || !customerPhone.trim()) {
      throw new Error('Vui lòng nhập số điện thoại.');
    }
    if (!customerAddress || !customerAddress.trim()) {
      throw new Error('Vui lòng nhập địa chỉ giao hàng.');
    }
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('Giỏ hàng trống, vui lòng chọn ít nhất 1 sản phẩm.');
    }

    const selectProduct = this.db.prepare('SELECT id, name, price, stock FROM products WHERE id = ?');
    const deductStock = this.db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');
    const insertOrder = this.db.prepare(`
      INSERT INTO orders (order_code, customer_name, customer_phone, customer_address, note, total_amount, status)
      VALUES (?, ?, ?, ?, ?, ?, 'pending')
    `);
    const insertItem = this.db.prepare(`
      INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, size, sugar_level, ice_level)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    this.db.exec('BEGIN');
    try {
      let totalAmount = 0;
      const preparedItems = [];

      for (const item of items) {
        const productId = Number(item.productId);
        const quantity = Number(item.quantity);
        const size = ['S', 'M', 'L'].includes(item.size) ? item.size : 'M';
        const sugarLevel = item.sugarLevel || '100%';
        const iceLevel = item.iceLevel || '100%';

        if (!Number.isInteger(quantity) || quantity <= 0) {
          throw new Error('Số lượng sản phẩm không hợp lệ.');
        }

        const product = selectProduct.get(productId);
        if (!product) {
          throw new Error(`Không tìm thấy sản phẩm có mã #${productId}.`);
        }
        if (product.stock < quantity) {
          throw new Error(`Sản phẩm "${product.name}" chỉ còn ${product.stock} phần trong kho.`);
        }

        const unitPrice = product.price + (SIZE_SURCHARGE[size] || 0);
        totalAmount += unitPrice * quantity;

        preparedItems.push({
          productId: product.id,
          productName: product.name,
          quantity,
          unitPrice,
          size,
          sugarLevel,
          iceLevel,
        });
      }

      const orderCode = this.generateOrderCode();
      const orderRes = insertOrder.run(
        orderCode,
        customerName.trim(),
        customerPhone.trim(),
        customerAddress.trim(),
        note.trim(),
        totalAmount
      );
      const orderId = Number(orderRes.lastInsertRowid);

      for (const pItem of preparedItems) {
        insertItem.run(
          orderId,
          pItem.productId,
          pItem.productName,
          pItem.quantity,
          pItem.unitPrice,
          pItem.size,
          pItem.sugarLevel,
          pItem.iceLevel
        );
        deductStock.run(pItem.quantity, pItem.productId);
      }

      this.db.exec('COMMIT');
      return this.getOrderById(orderId);
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  /**
   * Retrieves a single order and its line items by order ID.
   * @param {number} orderId
   * @returns {Object|null}
   */
  getOrderById(orderId) {
    const order = this.db
      .prepare('SELECT id, order_code, customer_name, customer_phone, customer_address, note, total_amount, status, created_at FROM orders WHERE id = ?')
      .get(Number(orderId));

    if (!order) return null;

    const items = this.db
      .prepare('SELECT id, product_id, product_name, quantity, unit_price, size, sugar_level, ice_level FROM order_items WHERE order_id = ?')
      .all(order.id);

    return { ...order, items };
  }

  /**
   * Retrieves all orders sorted by newest first, including their items.
   * @returns {Array<Object>}
   */
  getAllOrders() {
    const orders = this.db
      .prepare('SELECT id, order_code, customer_name, customer_phone, customer_address, note, total_amount, status, created_at FROM orders ORDER BY id DESC')
      .all();

    const selectItems = this.db.prepare(
      'SELECT id, product_id, product_name, quantity, unit_price, size, sugar_level, ice_level FROM order_items WHERE order_id = ?'
    );

    return orders.map((order) => ({
      ...order,
      items: selectItems.all(order.id),
    }));
  }
}

module.exports = OrderModule;
module.exports.SIZE_SURCHARGE = SIZE_SURCHARGE;

