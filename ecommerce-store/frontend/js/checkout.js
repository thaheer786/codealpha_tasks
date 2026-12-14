document.addEventListener('DOMContentLoaded', async () => {
  initLayout('checkout');

  const root = document.getElementById('checkout-root');
  const token = getToken();
  let user = getStoredUser();

  if (!token || !user) {
    window.location.href = 'login.html?redirect=checkout.html';
    return;
  }

  // Verify token validity against backend profile
  try {
    const profileRes = await AuthAPI.profile();
    user = profileRes.user;
  } catch {
    window.location.href = 'login.html?redirect=checkout.html';
    return;
  }

  const cart = getCart();
  const totals = getCartTotals();

  if (cart.length === 0) {
    root.innerHTML = `
      <div class="empty-state">
        <h3>No items ready for checkout</h3>
        <p>Add products to your cart before proceeding to checkout.</p>
        <a href="products.html" class="btn btn-primary btn-lg">Browse Products</a>
      </div>
    `;
    return;
  }

  const summaryItemsHtml = cart
    .map(
      (item) => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--border);gap:12px;">
        <div>
          <div style="font-weight:600;font-size:0.94rem;">${escapeHtml(item.name)}</div>
          <div style="font-size:0.82rem;color:var(--ink-muted);">Qty: ${item.quantity} &times; ${formatPrice(item.price)}</div>
        </div>
        <strong>${formatPrice(item.price * item.quantity)}</strong>
      </div>
    `
    )
    .join('');

  root.innerHTML = `
    <div class="cart-layout">
      <div class="card">
        <h2 style="font-size:1.3rem;margin-bottom:18px;">Delivery Information</h2>
        <div id="checkout-error" class="alert alert-error" style="display:none;"></div>

        <form id="checkout-form" novalidate>
          <div class="form-row">
            <div class="form-group">
              <label for="ship-name" class="form-label">Customer Full Name</label>
              <input type="text" id="ship-name" class="form-control" value="${escapeHtml(user.name)}" required />
            </div>
            <div class="form-group">
              <label for="ship-phone" class="form-label">Phone Number</label>
              <input type="tel" id="ship-phone" class="form-control" placeholder="+91 98765 43210" required />
            </div>
          </div>

          <div class="form-group">
            <label for="ship-address" class="form-label">Street Address / Apartment</label>
            <input type="text" id="ship-address" class="form-control" placeholder="42 MG Road, Indiranagar" required />
          </div>

          <div class="form-row">
            <div class="form-group">
              <label for="ship-city" class="form-label">City</label>
              <input type="text" id="ship-city" class="form-control" placeholder="Bengaluru" required />
            </div>
            <div class="form-group">
              <label for="ship-state" class="form-label">State / Province</label>
              <input type="text" id="ship-state" class="form-control" placeholder="Karnataka" required />
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label for="ship-postal" class="form-label">Postal / ZIP Code</label>
              <input type="text" id="ship-postal" class="form-control" placeholder="560038" required />
            </div>
            <div class="form-group">
              <label for="ship-country" class="form-label">Country</label>
              <input type="text" id="ship-country" class="form-control" value="India" required />
            </div>
          </div>

          <div class="form-group">
            <label for="ship-notes" class="form-label">Delivery Instructions (Optional)</label>
            <textarea id="ship-notes" class="form-control" rows="2" placeholder="Landmark, preferred delivery time, etc."></textarea>
          </div>

          <div class="form-group" style="padding:16px;border-radius:12px;border:1px solid #bfdbfe;background:var(--primary-soft);">
            <label style="display:flex;align-items:center;gap:10px;font-weight:700;color:var(--primary);cursor:pointer;">
              <input type="radio" name="paymentMethod" value="Cash on Delivery" checked />
              Cash on Delivery (Pay upon arrival)
            </label>
            <p style="font-size:0.84rem;color:var(--ink-secondary);margin-top:6px;margin-left:24px;">
              No online payment needed now. Pay in cash or UPI directly to the courier at delivery.
            </p>
          </div>

          <button type="submit" id="place-order-btn" class="btn btn-primary btn-block btn-lg">
            Place Order &middot; ${formatPrice(totals.total)}
          </button>
        </form>
      </div>

      <aside class="card">
        <h2 style="font-size:1.25rem;margin-bottom:14px;">Order Summary</h2>
        <div style="margin-bottom:14px;">${summaryItemsHtml}</div>
        <div class="summary-row">
          <span>Subtotal</span>
          <strong>${formatPrice(totals.subtotal)}</strong>
        </div>
        <div class="summary-row">
          <span>Delivery</span>
          <strong style="color:var(--success);">Free</strong>
        </div>
        <div class="summary-row summary-total">
          <span>Pay on Delivery</span>
          <span>${formatPrice(totals.total)}</span>
        </div>
      </aside>
    </div>
  `;

  const checkoutForm = document.getElementById('checkout-form');
  const checkoutError = document.getElementById('checkout-error');

  checkoutForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    checkoutError.style.display = 'none';

    const fullName = document.getElementById('ship-name').value.trim();
    const phone = document.getElementById('ship-phone').value.trim();
    const address = document.getElementById('ship-address').value.trim();
    const city = document.getElementById('ship-city').value.trim();
    const state = document.getElementById('ship-state').value.trim();
    const postalCode = document.getElementById('ship-postal').value.trim();
    const country = document.getElementById('ship-country').value.trim() || 'India';
    const notes = document.getElementById('ship-notes').value.trim();

    if (!fullName || !phone || !address || !city || !state || !postalCode) {
      checkoutError.textContent = 'Please fill in all required shipping address fields.';
      checkoutError.style.display = 'block';
      return;
    }

    if (!/^[+\d\s()-]{7,20}$/.test(phone)) {
      checkoutError.textContent = 'Please enter a valid contact phone number (at least 7 digits).';
      checkoutError.style.display = 'block';
      return;
    }

    const submitBtn = document.getElementById('place-order-btn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Placing Order...';

    try {
      const payload = {
        products: cart.map((item) => ({
          product: item.productId,
          quantity: item.quantity,
        })),
        shippingAddress: {
          fullName,
          address,
          city,
          state,
          postalCode,
          country,
          notes,
        },
        phone,
        paymentMethod: 'Cash on Delivery',
      };

      const { order } = await OrderAPI.create(payload);
      clearCart();
      showToast('Order placed successfully!', 'success');

      root.innerHTML = `
        <div class="card" style="max-width:680px;margin:0 auto;text-align:center;padding:40px 28px;">
          <div style="width:64px;height:64px;border-radius:50%;background:var(--success-soft);color:var(--success);display:grid;place-items:center;font-size:1.8rem;margin:0 auto 18px;">
            &#10003;
          </div>
          <h2 style="font-size:1.8rem;margin-bottom:8px;">Order Confirmed!</h2>
          <p style="color:var(--ink-secondary);margin-bottom:22px;">
            Thank you for shopping with NovaCart, <strong>${escapeHtml(order.shippingAddress.fullName)}</strong>.
            Your Cash on Delivery order has been received.
          </p>

          <div style="background:var(--surface-muted);border-radius:14px;padding:20px;text-align:left;margin-bottom:24px;">
            <div class="summary-row">
              <span>Order ID</span>
              <strong style="color:var(--primary);font-family:monospace;font-size:1rem;">${escapeHtml(order.orderId)}</strong>
            </div>
            <div class="summary-row">
              <span>Status</span>
              <span class="status-badge status-${escapeHtml(order.orderStatus)}">${escapeHtml(order.orderStatus)}</span>
            </div>
            <div class="summary-row">
              <span>Payment Method</span>
              <strong>${escapeHtml(order.paymentMethod)}</strong>
            </div>
            <div class="summary-row">
              <span>Delivery Address</span>
              <span style="text-align:right;max-width:60%;">
                ${escapeHtml(order.shippingAddress.address)}, ${escapeHtml(order.shippingAddress.city)}, ${escapeHtml(order.shippingAddress.state)} ${escapeHtml(order.shippingAddress.postalCode)}
              </span>
            </div>
            <div class="summary-row summary-total">
              <span>Total Amount</span>
              <span>${formatPrice(order.totalAmount)}</span>
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:12px;justify-content:center;">
            <a href="orders.html" class="btn btn-primary btn-lg">View Order History</a>
            <a href="products.html" class="btn btn-secondary btn-lg">Continue Shopping</a>
          </div>
        </div>
      `;
    } catch (error) {
      checkoutError.textContent = error.message;
      checkoutError.style.display = 'block';
      submitBtn.disabled = false;
      submitBtn.textContent = `Place Order · ${formatPrice(totals.total)}`;
    }
  });
});
