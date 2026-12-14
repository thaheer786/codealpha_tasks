document.addEventListener('DOMContentLoaded', async () => {
  initLayout('admin');

  const adminRoot = document.getElementById('admin-root');
  const addProductBtn = document.getElementById('open-add-product-btn');
  const productModal = document.getElementById('product-modal');
  const productModalTitle = document.getElementById('product-modal-title');
  const productForm = document.getElementById('product-form');
  const productFormError = document.getElementById('product-form-error');
  const productSaveBtn = document.getElementById('product-save-btn');

  if (!getToken()) {
    window.location.href = 'login.html?redirect=admin.html';
    return;
  }

  let currentUser;
  try {
    const profile = await AuthAPI.profile();
    currentUser = profile.user;
  } catch {
    window.location.href = 'login.html?redirect=admin.html';
    return;
  }

  if (!currentUser || currentUser.role !== 'admin') {
    adminRoot.innerHTML = `
      <div class="empty-state">
        <h3>Admin Access Required</h3>
        <p>You are currently signed in as a standard customer. Only administrators can access this dashboard.</p>
        <a href="index.html" class="btn btn-primary">Return to Store</a>
      </div>
    `;
    return;
  }

  addProductBtn.style.display = 'inline-flex';

  let activeTab = 'products';
  let productsList = [];
  let ordersList = [];

  function closeModal() {
    productModal.classList.remove('open');
    productFormError.style.display = 'none';
  }

  document.getElementById('product-modal-close').addEventListener('click', closeModal);
  document.getElementById('product-modal-cancel').addEventListener('click', closeModal);
  productModal.addEventListener('click', (e) => {
    if (e.target === productModal) closeModal();
  });

  function openProductModal(product = null) {
    productFormError.style.display = 'none';
    if (product) {
      productModalTitle.textContent = 'Edit Product';
      document.getElementById('prod-id').value = product._id;
      document.getElementById('prod-name').value = product.name;
      document.getElementById('prod-category').value = product.category;
      document.getElementById('prod-price').value = product.price;
      document.getElementById('prod-stock').value = product.stock;
      document.getElementById('prod-image').value = product.image;
      document.getElementById('prod-description').value = product.description;
      document.getElementById('prod-featured').checked = Boolean(product.featured);
    } else {
      productModalTitle.textContent = 'Add New Product';
      productForm.reset();
      document.getElementById('prod-id').value = '';
      document.getElementById('prod-image').value = '/assets/images/products/headphones.svg';
    }
    productModal.classList.add('open');
  }

  addProductBtn.addEventListener('click', () => openProductModal(null));

  productForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    productFormError.style.display = 'none';

    const id = document.getElementById('prod-id').value.trim();
    const payload = {
      name: document.getElementById('prod-name').value.trim(),
      category: document.getElementById('prod-category').value.trim(),
      price: Number(document.getElementById('prod-price').value),
      stock: parseInt(document.getElementById('prod-stock').value, 10),
      image: document.getElementById('prod-image').value.trim(),
      description: document.getElementById('prod-description').value.trim(),
      featured: document.getElementById('prod-featured').checked,
    };

    if (!payload.name || !payload.category || !payload.image || !payload.description) {
      productFormError.textContent = 'Please complete all required product fields.';
      productFormError.style.display = 'block';
      return;
    }

    if (Number.isNaN(payload.price) || payload.price < 0) {
      productFormError.textContent = 'Price must be a valid non-negative number.';
      productFormError.style.display = 'block';
      return;
    }

    if (Number.isNaN(payload.stock) || payload.stock < 0) {
      productFormError.textContent = 'Stock must be a non-negative integer.';
      productFormError.style.display = 'block';
      return;
    }

    productSaveBtn.disabled = true;
    productSaveBtn.textContent = 'Saving...';

    try {
      if (id) {
        await ProductAPI.update(id, payload);
        showToast('Product updated successfully.', 'success');
      } else {
        await ProductAPI.create(payload);
        showToast('Product created successfully.', 'success');
      }
      closeModal();
      await loadDashboardData();
    } catch (error) {
      productFormError.textContent = error.message;
      productFormError.style.display = 'block';
    } finally {
      productSaveBtn.disabled = false;
      productSaveBtn.textContent = 'Save Product';
    }
  });

  function renderDashboard() {
    const pendingCount = ordersList.filter((o) => o.orderStatus === 'Pending').length;
    const totalRevenue = ordersList.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);

    const productsTableHtml =
      productsList.length === 0
        ? `<div class="empty-state"><h3>No products in catalog</h3><p>Click "Add New Product" to create your first item.</p></div>`
        : `
        <div class="table-wrap card" style="padding:0;overflow:hidden;">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Featured</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${productsList
                .map(
                  (p) => `
                <tr>
                  <td>
                    <div style="display:flex;align-items:center;gap:12px;">
                      <img src="${escapeHtml(resolveImageUrl(p.image))}" alt="${escapeHtml(p.name)}" style="width:44px;height:44px;border-radius:8px;object-fit:cover;background:var(--surface-muted);" onerror="this.src='${escapeHtml(resolveImageUrl('/assets/images/products/placeholder.svg'))}'" />
                      <div>
                        <strong>${escapeHtml(p.name)}</strong>
                      </div>
                    </div>
                  </td>
                  <td>${escapeHtml(p.category)}</td>
                  <td><strong>${formatPrice(p.price)}</strong></td>
                  <td>${p.stock}</td>
                  <td>${p.featured ? 'Yes' : 'No'}</td>
                  <td>
                    <div style="display:flex;gap:6px;">
                      <button type="button" class="btn btn-secondary btn-sm edit-prod-btn" data-id="${escapeHtml(p._id)}">Edit</button>
                      <button type="button" class="btn btn-danger btn-sm delete-prod-btn" data-id="${escapeHtml(p._id)}" data-name="${escapeHtml(p.name)}">Delete</button>
                    </div>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;

    const ordersTableHtml =
      ordersList.length === 0
        ? `<div class="empty-state"><h3>No customer orders yet</h3><p>Orders placed by customers will appear here.</p></div>`
        : `
        <div class="table-wrap card" style="padding:0;overflow:hidden;">
          <table>
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Total</th>
                <th>Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${ordersList
                .map(
                  (o) => `
                <tr>
                  <td><strong style="font-family:monospace;color:var(--primary);">${escapeHtml(o.orderId)}</strong></td>
                  <td>
                    <strong>${escapeHtml(o.user ? o.user.name : o.shippingAddress.fullName)}</strong><br/>
                    <span style="font-size:0.8rem;color:var(--ink-muted);">${escapeHtml(o.phone)} &middot; ${escapeHtml(o.shippingAddress.city)}</span>
                  </td>
                  <td style="max-width:260px;">
                    ${o.products.map((i) => `${escapeHtml(i.name)} (x${i.quantity})`).join(', ')}
                  </td>
                  <td><strong>${formatPrice(o.totalAmount)}</strong></td>
                  <td>${formatDate(o.createdAt)}</td>
                  <td>
                    <select class="form-select order-status-select" data-id="${escapeHtml(o._id)}" style="width:140px;padding:6px 10px;font-size:0.85rem;">
                      <option value="Pending" ${o.orderStatus === 'Pending' ? 'selected' : ''}>Pending</option>
                      <option value="Processing" ${o.orderStatus === 'Processing' ? 'selected' : ''}>Processing</option>
                      <option value="Delivered" ${o.orderStatus === 'Delivered' ? 'selected' : ''}>Delivered</option>
                    </select>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;

    adminRoot.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card">
          <span>Total Products</span>
          <strong>${productsList.length}</strong>
        </div>
        <div class="stat-card">
          <span>Total Orders</span>
          <strong>${ordersList.length}</strong>
        </div>
        <div class="stat-card">
          <span>Pending Orders</span>
          <strong style="color:#d97706;">${pendingCount}</strong>
        </div>
        <div class="stat-card">
          <span>Total Revenue</span>
          <strong style="color:var(--success);">${formatPrice(totalRevenue)}</strong>
        </div>
      </div>

      <div class="tabs">
        <button type="button" class="tab-btn ${activeTab === 'products' ? 'active' : ''}" data-tab="products">
          Products (${productsList.length})
        </button>
        <button type="button" class="tab-btn ${activeTab === 'orders' ? 'active' : ''}" data-tab="orders">
          Customer Orders (${ordersList.length})
        </button>
      </div>

      <div>${activeTab === 'products' ? productsTableHtml : ordersTableHtml}</div>
    `;

    adminRoot.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-tab');
        renderDashboard();
      });
    });

    adminRoot.querySelectorAll('.edit-prod-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prod = productsList.find((p) => p._id === btn.getAttribute('data-id'));
        if (prod) openProductModal(prod);
      });
    });

    adminRoot.querySelectorAll('.delete-prod-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const name = btn.getAttribute('data-name');
        if (!confirm(`Delete "${name}"? This action cannot be undone.`)) return;

        try {
          await ProductAPI.remove(id);
          showToast(`Deleted "${name}".`, 'info');
          await loadDashboardData();
        } catch (error) {
          showToast(error.message, 'error');
        }
      });
    });

    adminRoot.querySelectorAll('.order-status-select').forEach((sel) => {
      sel.addEventListener('change', async (e) => {
        const id = sel.getAttribute('data-id');
        const nextStatus = e.target.value;
        try {
          await OrderAPI.updateStatus(id, nextStatus);
          showToast(`Order status updated to ${nextStatus}.`, 'success');
          await loadDashboardData();
        } catch (error) {
          showToast(error.message, 'error');
          await loadDashboardData();
        }
      });
    });
  }

  async function loadDashboardData() {
    adminRoot.innerHTML = '<div class="skeleton" style="height:260px;"></div>';
    try {
      const [prodRes, ordRes] = await Promise.all([
        ProductAPI.getAll({ limit: 100 }),
        OrderAPI.getAllAdmin(),
      ]);
      productsList = prodRes.products || [];
      ordersList = ordRes.orders || [];
      renderDashboard();
    } catch (error) {
      adminRoot.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
    }
  }

  await loadDashboardData();
});
