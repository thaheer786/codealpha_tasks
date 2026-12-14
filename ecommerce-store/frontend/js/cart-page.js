document.addEventListener('DOMContentLoaded', () => {
  initLayout('cart');

  const cartRoot = document.getElementById('cart-root');
  const subtitleEl = document.getElementById('cart-subtitle');

  function renderCart() {
    const cart = getCart();
    const totals = getCartTotals();

    subtitleEl.textContent =
      totals.itemCount > 0
        ? `You have ${totals.itemCount} item${totals.itemCount === 1 ? '' : 's'} in your shopping cart.`
        : 'Your shopping cart is currently empty.';

    if (cart.length === 0) {
      cartRoot.innerHTML = `
        <div class="empty-state">
          <h3>Your cart is empty</h3>
          <p>Looks like you haven't added any products to your cart yet.</p>
          <a href="products.html" class="btn btn-primary btn-lg">Start Shopping</a>
        </div>
      `;
      return;
    }

    const itemsHtml = cart
      .map(
        (item) => `
        <div class="cart-item" data-id="${escapeHtml(item.productId)}">
          <img
            src="${escapeHtml(resolveImageUrl(item.image))}"
            alt="${escapeHtml(item.name)}"
            class="cart-item-img"
            onerror="this.src='${escapeHtml(resolveImageUrl('/assets/images/products/placeholder.svg'))}'"
          />
          <div>
            <a href="product-details.html?id=${encodeURIComponent(item.productId)}" style="font-weight:700;font-size:1.02rem;display:block;margin-bottom:4px;">
              ${escapeHtml(item.name)}
            </a>
            <span style="font-size:0.84rem;color:var(--ink-muted);display:block;margin-bottom:6px;">
              ${escapeHtml(item.category || 'Product')} &middot; Unit Price: ${formatPrice(item.price)}
            </span>
            <button type="button" class="btn btn-secondary btn-sm remove-item-btn" data-id="${escapeHtml(item.productId)}" style="color:var(--danger);padding:4px 10px;">
              Remove
            </button>
          </div>
          <div class="qty-selector">
            <button type="button" class="qty-dec" data-id="${escapeHtml(item.productId)}" aria-label="Decrease quantity">-</button>
            <input type="number" value="${item.quantity}" min="1" max="${item.stock || 99}" readonly aria-label="Quantity" />
            <button type="button" class="qty-inc" data-id="${escapeHtml(item.productId)}" aria-label="Increase quantity">+</button>
          </div>
          <div style="font-weight:800;font-size:1.08rem;text-align:right;min-width:85px;">
            ${formatPrice(item.price * item.quantity)}
          </div>
        </div>
      `
      )
      .join('');

    cartRoot.innerHTML = `
      <div class="cart-layout">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;padding-bottom:14px;border-bottom:1px solid var(--border);">
            <h2 style="font-size:1.25rem;">Cart Items (${totals.itemCount})</h2>
            <button type="button" class="btn btn-secondary btn-sm" id="clear-cart-btn">Clear Cart</button>
          </div>
          <div>${itemsHtml}</div>
        </div>

        <aside class="card">
          <h2 style="font-size:1.25rem;margin-bottom:16px;">Order Summary</h2>
          <div class="summary-row">
            <span>Subtotal (${totals.itemCount} items)</span>
            <strong>${formatPrice(totals.subtotal)}</strong>
          </div>
          <div class="summary-row">
            <span>Shipping (Cash on Delivery)</span>
            <strong style="color:var(--success);">Free</strong>
          </div>
          <div class="summary-row summary-total">
            <span>Total</span>
            <span>${formatPrice(totals.total)}</span>
          </div>

          <button type="button" id="proceed-checkout-btn" class="btn btn-primary btn-block btn-lg" style="margin-top:20px;">
            Proceed to Checkout
          </button>
          <a href="products.html" class="btn btn-secondary btn-block" style="margin-top:10px;">
            Continue Shopping
          </a>
        </aside>
      </div>
    `;

    cartRoot.querySelectorAll('.qty-dec').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const current = getCart().find((i) => i.productId === id);
        if (current) {
          updateCartQuantity(id, current.quantity - 1);
          renderCart();
        }
      });
    });

    cartRoot.querySelectorAll('.qty-inc').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const current = getCart().find((i) => i.productId === id);
        if (current) {
          if (current.quantity >= (current.stock || 99)) {
            showToast(`Only ${current.stock} units available in stock.`, 'error');
            return;
          }
          updateCartQuantity(id, current.quantity + 1);
          renderCart();
        }
      });
    });

    cartRoot.querySelectorAll('.remove-item-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        removeFromCart(id);
        showToast('Item removed from cart.', 'info');
        renderCart();
      });
    });

    document.getElementById('clear-cart-btn').addEventListener('click', () => {
      clearCart();
      showToast('Shopping cart cleared.', 'info');
      renderCart();
    });

    document.getElementById('proceed-checkout-btn').addEventListener('click', () => {
      if (!getToken()) {
        showToast('Please sign in to complete your order.', 'info');
        window.location.href = 'login.html?redirect=checkout.html';
        return;
      }
      window.location.href = 'checkout.html';
    });
  }

  renderCart();
});
