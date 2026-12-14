document.addEventListener('DOMContentLoaded', async () => {
  initLayout('orders');

  if (!getToken() || !getStoredUser()) {
    window.location.href = 'login.html?redirect=orders.html';
    return;
  }

  const container = document.getElementById('orders-container');
  const errorBox = document.getElementById('orders-error');
  const modal = document.getElementById('order-modal');
  const modalTitle = document.getElementById('order-modal-title');
  const modalBody = document.getElementById('order-modal-body');
  const modalClose = document.getElementById('order-modal-close');

  modalClose.addEventListener('click', () => modal.classList.remove('open'));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  });

  async function openOrderDetails(id) {
    modalTitle.textContent = 'Loading Order...';
    modalBody.innerHTML = '<div class="skeleton" style="height:180px;"></div>';
    modal.classList.add('open');

    try {
      const { order } = await OrderAPI.getById(id);
      modalTitle.textContent = `Order ${order.orderId}`;

      const itemsHtml = order.products
        .map(
          (item) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--border);">
            <div>
              <strong>${escapeHtml(item.name)}</strong>
              <div style="font-size:0.84rem;color:var(--ink-muted);">Qty: ${item.quantity} &times; ${formatPrice(item.price)}</div>
            </div>
            <strong>${formatPrice(item.price * item.quantity)}</strong>
          </div>
        `
        )
        .join('');

      modalBody.innerHTML = `
        <div style="margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;">
          <span style="color:var(--ink-muted);font-size:0.88rem;">Placed on ${formatDate(order.createdAt)}</span>
          <span class="status-badge status-${escapeHtml(order.orderStatus)}">${escapeHtml(order.orderStatus)}</span>
        </div>
        <div style="background:var(--surface-muted);padding:14px;border-radius:12px;margin-bottom:16px;font-size:0.9rem;">
          <strong>Shipping Details</strong><br/>
          ${escapeHtml(order.shippingAddress.fullName)} &middot; ${escapeHtml(order.phone)}<br/>
          ${escapeHtml(order.shippingAddress.address)}, ${escapeHtml(order.shippingAddress.city)}, ${escapeHtml(order.shippingAddress.state)} ${escapeHtml(order.shippingAddress.postalCode)}
        </div>
        <div style="margin-bottom:16px;">${itemsHtml}</div>
        <div class="summary-row summary-total">
          <span>Total (${escapeHtml(order.paymentMethod)})</span>
          <span>${formatPrice(order.totalAmount)}</span>
        </div>
      `;
    } catch (error) {
      modalBody.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
    }
  }

  try {
    const { orders } = await OrderAPI.getMyOrders();

    if (!orders || orders.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <h3>You haven't placed any orders yet</h3>
          <p>Explore our store and place your first Cash on Delivery order today.</p>
          <a href="products.html" class="btn btn-primary btn-lg">Shop Now</a>
        </div>
      `;
      return;
    }

    container.innerHTML = orders
      .map(
        (order) => `
        <div class="card" style="margin-bottom:20px;">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;padding-bottom:14px;border-bottom:1px solid var(--border);margin-bottom:14px;">
            <div>
              <div style="font-size:0.82rem;color:var(--ink-muted);">Order ID</div>
              <strong style="font-family:monospace;font-size:1.05rem;color:var(--primary);">${escapeHtml(order.orderId)}</strong>
            </div>
            <div>
              <div style="font-size:0.82rem;color:var(--ink-muted);">Placed Date</div>
              <strong>${formatDate(order.createdAt)}</strong>
            </div>
            <div>
              <div style="font-size:0.82rem;color:var(--ink-muted);">Total Amount</div>
              <strong>${formatPrice(order.totalAmount)}</strong>
            </div>
            <div>
              <span class="status-badge status-${escapeHtml(order.orderStatus)}">${escapeHtml(order.orderStatus)}</span>
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:16px;">
            <div style="font-size:0.92rem;color:var(--ink-secondary);">
              <strong>${order.products.length} item${order.products.length === 1 ? '' : 's'}:</strong>
              ${order.products.map((p) => `${escapeHtml(p.name)} (x${p.quantity})`).join(', ')}
            </div>
            <button type="button" class="btn btn-outline-primary btn-sm view-order-btn" data-id="${escapeHtml(order._id)}">
              View Details
            </button>
          </div>
        </div>
      `
      )
      .join('');

    container.querySelectorAll('.view-order-btn').forEach((btn) => {
      btn.addEventListener('click', () => openOrderDetails(btn.getAttribute('data-id')));
    });
  } catch (error) {
    container.innerHTML = '';
    if (error.status === 401) {
      window.location.href = 'login.html?redirect=orders.html';
      return;
    }
    errorBox.textContent = error.message;
    errorBox.style.display = 'block';
  }
});
