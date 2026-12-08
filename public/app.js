const SIZE_SURCHARGE = { S: 0, M: 5000, L: 10000 };

const FALLBACK_IMG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
      <rect width="400" height="300" fill="#f5ebe0"/>
      <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-size="64">☕</text>
    </svg>`
  );

const state = {
  products: [],
  categories: [],
  activeCategory: 'all',
  searchQuery: '',
  cart: [],
  selectedProduct: null,
  modalOptions: { size: 'M', sugarLevel: '100%', iceLevel: '100%', quantity: 1 },
};

const formatVND = (amount) => `${Number(amount).toLocaleString('vi-VN')}₫`;

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.add('hidden'), 2600);
}

// --- API Calls (Product & Order Modules) ---
async function fetchCategories() {
  const res = await fetch('/api/categories');
  const json = await res.json();
  if (json.success) {
    state.categories = json.data;
    renderCategoryPills();
  }
}

async function fetchProducts() {
  const params = new URLSearchParams();
  if (state.activeCategory !== 'all') params.set('category', state.activeCategory);
  if (state.searchQuery.trim()) params.set('search', state.searchQuery.trim());

  const res = await fetch(`/api/products?${params.toString()}`);
  const json = await res.json();
  if (json.success) {
    state.products = json.data;
    renderProducts();
  }
}

async function fetchOrders() {
  const res = await fetch('/api/orders');
  const json = await res.json();
  if (json.success) {
    document.getElementById('ordersCountBadge').textContent = json.data.length;
    renderOrders(json.data);
  }
}

// --- Rendering ---
function renderCategoryPills() {
  const container = document.getElementById('categoryPills');
  const buttons = [
    `<button class="pill ${state.activeCategory === 'all' ? 'active' : ''}" data-category="all">Tất cả</button>`,
    ...state.categories.map(
      (c) =>
        `<button class="pill ${state.activeCategory === c.category ? 'active' : ''}" data-category="${c.category}">
          ${c.category} (${c.count})
        </button>`
    ),
  ];
  container.innerHTML = buttons.join('');
}

function renderProducts() {
  const grid = document.getElementById('productGrid');
  if (state.products.length === 0) {
    grid.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">Không tìm thấy sản phẩm phù hợp.</div>`;
    return;
  }

  grid.innerHTML = state.products
    .map(
      (p) => `
      <article class="product-card">
        <div class="product-img-wrap">
          <img src="${p.image_url || FALLBACK_IMG}" alt="${p.name}" onerror="this.src='${FALLBACK_IMG}'" />
          ${p.badge ? `<span class="product-badge">${p.badge}</span>` : ''}
        </div>
        <div class="product-body">
          <span class="product-cat">${p.category}</span>
          <h3 class="product-title">${p.name}</h3>
          <p class="product-desc">${p.description || ''}</p>
          <div class="product-footer">
            <div>
              <span class="product-price">${formatVND(p.price)}</span>
            </div>
            <button
              class="btn btn-primary"
              data-open-product="${p.id}"
              ${p.stock <= 0 ? 'disabled' : ''}
            >
              ${p.stock <= 0 ? 'Hết hàng' : '+ Chọn món'}
            </button>
          </div>
        </div>
      </article>
    `
    )
    .join('');
}

function renderCart() {
  const countEl = document.getElementById('cartCount');
  const container = document.getElementById('cartItemsContainer');
  const checkoutForm = document.getElementById('checkoutForm');
  const totalEl = document.getElementById('cartTotalAmount');
  const submitBtn = document.getElementById('submitOrderBtn');

  const totalQty = state.cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = state.cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

  countEl.textContent = totalQty;
  totalEl.textContent = formatVND(totalAmount);
  submitBtn.disabled = state.cart.length === 0;

  if (state.cart.length === 0) {
    container.innerHTML = `<div class="empty-state">Giỏ hàng đang trống.<br/>Hãy chọn món yêu thích từ thực đơn!</div>`;
    checkoutForm.classList.add('hidden');
    return;
  }

  checkoutForm.classList.remove('hidden');
  container.innerHTML = state.cart
    .map(
      (item, idx) => `
      <div class="cart-item">
        <div class="cart-item-info">
          <h4>${item.name}</h4>
          <div class="cart-item-meta">Size ${item.size} • Đường ${item.sugarLevel} • Đá ${item.iceLevel}</div>
          <strong>${formatVND(item.unitPrice * item.quantity)}</strong>
        </div>
        <div class="cart-item-actions">
          <button type="button" class="remove-btn" data-remove-cart="${idx}">Xóa</button>
          <div class="mini-qty">
            <button type="button" data-cart-minus="${idx}">-</button>
            <span>${item.quantity}</span>
            <button type="button" data-cart-plus="${idx}">+</button>
          </div>
        </div>
      </div>
    `
    )
    .join('');
}

function renderOrders(orders) {
  const list = document.getElementById('ordersList');
  if (orders.length === 0) {
    list.innerHTML = `<div class="empty-state">Chưa có đơn hàng nào được đặt.</div>`;
    return;
  }

  const statusLabels = {
    pending: 'Đang chờ pha chế',
    preparing: 'Đang pha chế',
    completed: 'Hoàn thành',
    cancelled: 'Đã hủy',
  };

  list.innerHTML = orders
    .map(
      (o) => `
      <div class="order-card">
        <div class="order-card-top">
          <div>
            <div class="order-code">${o.order_code}</div>
            <small>${new Date(o.created_at + 'Z').toLocaleString('vi-VN')}</small>
          </div>
          <span class="order-status">${statusLabels[o.status] || o.status}</span>
        </div>
        <div class="order-customer">
          <strong>${o.customer_name}</strong> • ${o.customer_phone} • ${o.customer_address}
          ${o.note ? `<br/>Ghi chú: <em>${o.note}</em>` : ''}
        </div>
        <div class="order-items-table">
          ${o.items
          .map(
            (item) => `
              <div class="order-item-line">
                <span>${item.quantity}x ${item.product_name} (Size ${item.size}, Đường ${item.sugar_level}, Đá ${item.ice_level})</span>
                <span>${formatVND(item.unit_price * item.quantity)}</span>
              </div>
            `
          )
          .join('')}
          <div class="order-total-line">
            <span>Tổng thanh toán</span>
            <span>${formatVND(o.total_amount)}</span>
          </div>
        </div>
      </div>
    `
    )
    .join('');
}

// --- Modal & Drawer Logic ---
function openProductModal(productId) {
  const product = state.products.find((p) => p.id === Number(productId));
  if (!product) return;

  state.selectedProduct = product;
  state.modalOptions = { size: 'M', sugarLevel: '100%', iceLevel: '100%', quantity: 1 };

  document.getElementById('modalProductImg').src = product.image_url || FALLBACK_IMG;
  document.getElementById('modalProductImg').onerror = function () {
    this.src = FALLBACK_IMG;
  };
  document.getElementById('modalProductCategory').textContent = product.category;
  document.getElementById('modalProductName').textContent = product.name;
  document.getElementById('modalProductDesc').textContent = product.description || '';
  document.getElementById('modalProductPrice').textContent = formatVND(product.price);

  resetOptionGroup('sizeOptions', 'data-size', 'M');
  resetOptionGroup('sugarOptions', 'data-sugar', '100%');
  resetOptionGroup('iceOptions', 'data-ice', '100%');
  updateModalPrice();

  document.getElementById('productModal').classList.remove('hidden');
}

function resetOptionGroup(containerId, attr, defaultVal) {
  document.querySelectorAll(`#${containerId} .opt-btn`).forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute(attr) === defaultVal);
  });
}

function updateModalPrice() {
  if (!state.selectedProduct) return;
  const { size, quantity } = state.modalOptions;
  const unitPrice = state.selectedProduct.price + (SIZE_SURCHARGE[size] || 0);
  document.getElementById('modalQtyValue').textContent = quantity;
  document.getElementById('modalTotalPrice').textContent = formatVND(unitPrice * quantity);
}

function switchView(view) {
  const menuView = document.getElementById('menuView');
  const ordersView = document.getElementById('ordersView');
  document.getElementById('tabMenu').classList.toggle('active', view === 'menu');
  document.getElementById('tabOrders').classList.toggle('active', view === 'orders');

  if (view === 'orders') {
    menuView.classList.add('hidden');
    ordersView.classList.remove('hidden');
    fetchOrders();
  } else {
    ordersView.classList.add('hidden');
    menuView.classList.remove('hidden');
  }
}

// --- Event Listeners ---
document.addEventListener('DOMContentLoaded', () => {
  fetchCategories();
  fetchProducts();
  fetchOrders();
  renderCart();

  // Category filter
  document.getElementById('categoryPills').addEventListener('click', (e) => {
    const btn = e.target.closest('.pill');
    if (!btn) return;
    state.activeCategory = btn.dataset.category;
    renderCategoryPills();
    fetchProducts();
  });

  // Search input (debounced)
  let searchTimer;
  document.getElementById('searchInput').addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.searchQuery = e.target.value;
      fetchProducts();
    }, 200);
  });

  // Product grid click
  document.getElementById('productGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-open-product]');
    if (btn) openProductModal(btn.dataset.openProduct);
  });

  // Modal option buttons
  document.getElementById('sizeOptions').addEventListener('click', (e) => {
    const btn = e.target.closest('.opt-btn');
    if (!btn) return;
    state.modalOptions.size = btn.dataset.size;
    resetOptionGroup('sizeOptions', 'data-size', btn.dataset.size);
    updateModalPrice();
  });

  document.getElementById('sugarOptions').addEventListener('click', (e) => {
    const btn = e.target.closest('.opt-btn');
    if (!btn) return;
    state.modalOptions.sugarLevel = btn.dataset.sugar;
    resetOptionGroup('sugarOptions', 'data-sugar', btn.dataset.sugar);
  });

  document.getElementById('iceOptions').addEventListener('click', (e) => {
    const btn = e.target.closest('.opt-btn');
    if (!btn) return;
    state.modalOptions.iceLevel = btn.dataset.ice;
    resetOptionGroup('iceOptions', 'data-ice', btn.dataset.ice);
  });

  document.getElementById('modalQtyMinus').addEventListener('click', () => {
    if (state.modalOptions.quantity > 1) {
      state.modalOptions.quantity -= 1;
      updateModalPrice();
    }
  });

  document.getElementById('modalQtyPlus').addEventListener('click', () => {
    if (state.selectedProduct && state.modalOptions.quantity < state.selectedProduct.stock) {
      state.modalOptions.quantity += 1;
      updateModalPrice();
    }
  });

  document.getElementById('closeProductModal').addEventListener('click', () => {
    document.getElementById('productModal').classList.add('hidden');
  });

  document.getElementById('confirmAddToCart').addEventListener('click', () => {
    const p = state.selectedProduct;
    if (!p) return;
    const { size, sugarLevel, iceLevel, quantity } = state.modalOptions;
    const unitPrice = p.price + (SIZE_SURCHARGE[size] || 0);

    const existing = state.cart.find(
      (item) =>
        item.productId === p.id &&
        item.size === size &&
        item.sugarLevel === sugarLevel &&
        item.iceLevel === iceLevel
    );

    if (existing) {
      existing.quantity += quantity;
    } else {
      state.cart.push({
        productId: p.id,
        name: p.name,
        size,
        sugarLevel,
        iceLevel,
        quantity,
        unitPrice,
      });
    }

    renderCart();
    document.getElementById('productModal').classList.add('hidden');
    showToast(`Đã thêm ${quantity}x ${p.name} vào giỏ hàng`);
  });

  // Cart drawer
  document.getElementById('openCartBtn').addEventListener('click', () => {
    document.getElementById('cartDrawerBackdrop').classList.remove('hidden');
  });

  document.getElementById('closeCartBtn').addEventListener('click', () => {
    document.getElementById('cartDrawerBackdrop').classList.add('hidden');
  });

  document.getElementById('cartItemsContainer').addEventListener('click', (e) => {
    const removeIdx = e.target.dataset.removeCart;
    const minusIdx = e.target.dataset.cartMinus;
    const plusIdx = e.target.dataset.cartPlus;

    if (removeIdx !== undefined) {
      state.cart.splice(Number(removeIdx), 1);
      renderCart();
    } else if (minusIdx !== undefined) {
      const idx = Number(minusIdx);
      if (state.cart[idx].quantity > 1) state.cart[idx].quantity -= 1;
      else state.cart.splice(idx, 1);
      renderCart();
    } else if (plusIdx !== undefined) {
      const idx = Number(plusIdx);
      state.cart[idx].quantity += 1;
      renderCart();
    }
  });

  // Checkout submit -> Order Module API
  document.getElementById('checkoutForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById('checkoutError');
    const submitBtn = document.getElementById('submitOrderBtn');
    errorEl.classList.add('hidden');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Đang xử lý...';

    const payload = {
      customerName: document.getElementById('customerName').value,
      customerPhone: document.getElementById('customerPhone').value,
      customerAddress: document.getElementById('customerAddress').value,
      note: document.getElementById('orderNote').value,
      items: state.cart.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        size: item.size,
        sugarLevel: item.sugarLevel,
        iceLevel: item.iceLevel,
      })),
    };

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Không thể đặt hàng.');
      }

      const order = json.data;
      state.cart = [];
      renderCart();
      document.getElementById('checkoutForm').reset();
      document.getElementById('cartDrawerBackdrop').classList.add('hidden');

      document.getElementById('receiptBox').innerHTML = `
        <div><strong>Mã đơn:</strong> ${order.order_code}</div>
        <div><strong>Khách hàng:</strong> ${order.customer_name} (${order.customer_phone})</div>
        <div><strong>Địa chỉ:</strong> ${order.customer_address}</div>
        <div><strong>Tổng tiền:</strong> ${formatVND(order.total_amount)}</div>
      `;
      document.getElementById('successModal').classList.remove('hidden');

      fetchProducts();
      fetchOrders();
    } catch (err) {
      errorEl.textContent = err.message;
      errorEl.classList.remove('hidden');
    } finally {
      submitBtn.disabled = state.cart.length === 0;
      submitBtn.textContent = 'Xác nhận đặt hàng';
    }
  });

  // Navigation & Success Modal
  document.getElementById('tabMenu').addEventListener('click', () => switchView('menu'));
  document.getElementById('tabOrders').addEventListener('click', () => switchView('orders'));
  document.getElementById('brandHome').addEventListener('click', (e) => {
    e.preventDefault();
    switchView('menu');
  });
  document.getElementById('refreshOrdersBtn').addEventListener('click', fetchOrders);

  document.getElementById('closeSuccessModal').addEventListener('click', () => {
    document.getElementById('successModal').classList.add('hidden');
  });
  document.getElementById('viewOrdersAfterSuccess').addEventListener('click', () => {
    document.getElementById('successModal').classList.add('hidden');
    switchView('orders');
  });
});

