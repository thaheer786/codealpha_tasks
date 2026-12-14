document.addEventListener('DOMContentLoaded', async () => {
  initLayout('products');

  const params = new URLSearchParams(window.location.search);
  const productId = params.get('id');

  const container = document.getElementById('product-details-container');
  const errorBox = document.getElementById('details-error');
  const breadcrumbEl = document.getElementById('breadcrumb-product');
  const relatedSection = document.getElementById('related-section');
  const relatedGrid = document.getElementById('related-products-grid');

  if (!productId) {
    container.innerHTML = '';
    errorBox.textContent = 'No product ID provided. Please select a product from the catalog.';
    errorBox.style.display = 'block';
    return;
  }

  try {
    const { product } = await ProductAPI.getById(productId);
    document.title = `${product.name} | NovaCart`;
    breadcrumbEl.textContent = product.name;

    const inStock = product.stock > 0;
    const stockBadge = inStock
      ? `<span class="stock-label" style="font-size:0.9rem;">In Stock (${product.stock} available)</span>`
      : `<span class="stock-label empty" style="font-size:0.9rem;">Out of Stock</span>`;

    container.innerHTML = `
      <div class="details-grid">
        <div class="details-image">
          <img
            src="${escapeHtml(resolveImageUrl(product.image))}"
            alt="${escapeHtml(product.name)}"
            onerror="this.src='${escapeHtml(resolveImageUrl('/assets/images/products/placeholder.svg'))}'"
          />
        </div>

        <div class="details-info">
          <span class="details-category">${escapeHtml(product.category)}</span>
          <h1 class="details-title">${escapeHtml(product.name)}</h1>
          <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
            <span class="product-rating" style="font-size:0.95rem;">&#9733; ${Number(product.rating || 4.6).toFixed(1)} Customer Rating</span>
            ${stockBadge}
          </div>

          <div class="details-price">${formatPrice(product.price)}</div>
          <p class="details-desc">${escapeHtml(product.description)}</p>

          <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:24px;">
            <div>
              <span style="display:block;font-size:0.82rem;font-weight:600;color:var(--ink-muted);margin-bottom:6px;">Quantity</span>
              <div class="qty-selector">
                <button type="button" id="qty-minus" aria-label="Decrease quantity" ${!inStock ? 'disabled' : ''}>-</button>
                <input type="number" id="qty-input" value="1" min="1" max="${Math.max(1, product.stock)}" ${!inStock ? 'disabled' : ''} aria-label="Quantity" />
                <button type="button" id="qty-plus" aria-label="Increase quantity" ${!inStock ? 'disabled' : ''}>+</button>
              </div>
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:12px;">
            <button type="button" class="btn btn-primary btn-lg" id="details-add-cart" ${!inStock ? 'disabled' : ''}>
              ${inStock ? 'Add to Cart' : 'Out of Stock'}
            </button>
            <button type="button" class="btn btn-secondary btn-lg" id="details-buy-now" ${!inStock ? 'disabled' : ''}>
              Buy Now (COD)
            </button>
          </div>

          <div style="margin-top:24px;padding-top:18px;border-top:1px solid var(--border);font-size:0.87rem;color:var(--ink-muted);display:flex;flex-direction:column;gap:6px;">
            <span>&#10003; Free Cash on Delivery across serviceable pin codes</span>
            <span>&#10003; Instant unique Order ID generated on checkout</span>
          </div>
        </div>
      </div>
    `;

    const qtyInput = document.getElementById('qty-input');
    const minusBtn = document.getElementById('qty-minus');
    const plusBtn = document.getElementById('qty-plus');
    const addBtn = document.getElementById('details-add-cart');
    const buyNowBtn = document.getElementById('details-buy-now');

    if (inStock) {
      minusBtn.addEventListener('click', () => {
        const val = Math.max(1, (parseInt(qtyInput.value, 10) || 1) - 1);
        qtyInput.value = val;
      });

      plusBtn.addEventListener('click', () => {
        const val = Math.min(product.stock, (parseInt(qtyInput.value, 10) || 1) + 1);
        qtyInput.value = val;
      });

      qtyInput.addEventListener('change', () => {
        let val = parseInt(qtyInput.value, 10) || 1;
        val = Math.max(1, Math.min(product.stock, val));
        qtyInput.value = val;
      });

      addBtn.addEventListener('click', () => {
        const qty = parseInt(qtyInput.value, 10) || 1;
        addToCart(product, qty);
      });

      buyNowBtn.addEventListener('click', () => {
        const qty = parseInt(qtyInput.value, 10) || 1;
        if (addToCart(product, qty)) {
          window.location.href = getToken() ? 'checkout.html' : 'login.html?redirect=checkout.html';
        }
      });
    }

    // Load related products
    try {
      const relatedData = await ProductAPI.getAll({ category: product.category, limit: 5 });
      const related = (relatedData.products || []).filter((p) => p._id !== product._id).slice(0, 4);
      if (related.length > 0) {
        relatedSection.hidden = false;
        relatedGrid.innerHTML = '';
        related.forEach((item) => relatedGrid.appendChild(createProductCard(item)));
      }
    } catch {
      // Ignore non-critical related product fetch failures
    }
  } catch (error) {
    container.innerHTML = '';
    errorBox.textContent = error.message;
    errorBox.style.display = 'block';
  }
});
