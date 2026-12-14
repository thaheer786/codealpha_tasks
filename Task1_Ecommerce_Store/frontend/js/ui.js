function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatPrice(amount) {
  return `$${Number(amount || 0).toFixed(2)}`;
}

function formatDate(dateString) {
  if (!dateString) return '';
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function showToast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span>${escapeHtml(message)}</span>
    <button type="button" aria-label="Close" style="background:none;border:none;color:#fff;font-size:1.1rem;line-height:1;">&times;</button>
  `;

  toast.querySelector('button').addEventListener('click', () => toast.remove());
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3600);
}

function handleNavbarSearch(event) {
  event.preventDefault();
  const input = event.target.querySelector('input');
  const query = input ? input.value.trim() : '';
  const target = query ? `products.html?search=${encodeURIComponent(query)}` : 'products.html';
  window.location.href = target;
}

function logoutUser() {
  clearAuthSession();
  showToast('You have been logged out.', 'info');
  setTimeout(() => {
    window.location.href = 'index.html';
  }, 400);
}

function initLayout(activePage = '') {
  const header = document.getElementById('site-header');
  const footer = document.getElementById('site-footer');
  const user = getStoredUser();
  const isLoggedIn = Boolean(getToken() && user);
  const isAdmin = isLoggedIn && user.role === 'admin';
  const cartCount = getCartCount();

  if (header) {
    const currentSearch = new URLSearchParams(window.location.search).get('search') || '';
    header.innerHTML = `
      <nav class="navbar">
        <div class="container nav-inner">
          <a href="index.html" class="brand-logo">
            <span class="brand-mark">N</span>
            <span class="brand-text">NovaCart</span>
          </a>

          <form class="nav-search" id="global-search-form">
            <input type="search" placeholder="Search headphones, watches, sneakers..." value="${escapeHtml(currentSearch)}" aria-label="Search products" />
            <button type="submit" aria-label="Submit search">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            </button>
          </form>

          <ul class="nav-links">
            <li><a href="index.html" class="nav-link ${activePage === 'home' ? 'active' : ''}">Home</a></li>
            <li><a href="products.html" class="nav-link ${activePage === 'products' ? 'active' : ''}">Shop</a></li>
            ${isLoggedIn ? `<li><a href="orders.html" class="nav-link ${activePage === 'orders' ? 'active' : ''}">My Orders</a></li>` : ''}
            ${isAdmin ? `<li><a href="admin.html" class="nav-link ${activePage === 'admin' ? 'active' : ''}">Admin</a></li>` : ''}
          </ul>

          <div class="nav-actions">
            <a href="cart.html" class="cart-btn" aria-label="Shopping cart">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>
              <span>Cart</span>
              <span class="cart-badge">${cartCount}</span>
            </a>

            ${
              isLoggedIn
                ? `
                  <div class="auth-desktop">
                    <span class="user-pill" title="${escapeHtml(user.email)}">${escapeHtml(user.name.split(' ')[0])}</span>
                    <button type="button" class="btn btn-secondary btn-sm" id="logout-btn">Logout</button>
                  </div>
                `
                : `
                  <div class="auth-desktop">
                    <a href="login.html" class="btn btn-secondary btn-sm">Login</a>
                    <a href="register.html" class="btn btn-primary btn-sm">Sign Up</a>
                  </div>
                `
            }

            <button type="button" class="mobile-menu-btn" id="mobile-menu-toggle" aria-label="Toggle Menu">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
            </button>
          </div>
        </div>

        <div class="mobile-drawer" id="mobile-drawer">
          <form class="nav-search" id="mobile-search-form" style="display:block;max-width:100%;">
            <input type="search" placeholder="Search products..." value="${escapeHtml(currentSearch)}" />
            <button type="submit" aria-label="Search">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            </button>
          </form>
          <a href="index.html" class="nav-link ${activePage === 'home' ? 'active' : ''}">Home</a>
          <a href="products.html" class="nav-link ${activePage === 'products' ? 'active' : ''}">Shop Products</a>
          ${isLoggedIn ? `<a href="orders.html" class="nav-link ${activePage === 'orders' ? 'active' : ''}">My Orders</a>` : ''}
          ${isAdmin ? `<a href="admin.html" class="nav-link ${activePage === 'admin' ? 'active' : ''}">Admin Dashboard</a>` : ''}
          ${
            isLoggedIn
              ? `<button type="button" class="btn btn-secondary btn-sm" id="mobile-logout-btn">Logout (${escapeHtml(user.name)})</button>`
              : `<div style="display:flex;gap:8px;"><a href="login.html" class="btn btn-secondary btn-sm" style="flex:1;">Login</a><a href="register.html" class="btn btn-primary btn-sm" style="flex:1;">Sign Up</a></div>`
          }
        </div>
      </nav>
    `;

    const globalSearch = document.getElementById('global-search-form');
    const mobileSearch = document.getElementById('mobile-search-form');
    if (globalSearch) globalSearch.addEventListener('submit', handleNavbarSearch);
    if (mobileSearch) mobileSearch.addEventListener('submit', handleNavbarSearch);

    const logoutBtn = document.getElementById('logout-btn');
    const mobileLogoutBtn = document.getElementById('mobile-logout-btn');
    if (logoutBtn) logoutBtn.addEventListener('click', logoutUser);
    if (mobileLogoutBtn) mobileLogoutBtn.addEventListener('click', logoutUser);

    const menuToggle = document.getElementById('mobile-menu-toggle');
    const drawer = document.getElementById('mobile-drawer');
    if (menuToggle && drawer) {
      menuToggle.addEventListener('click', () => {
        drawer.classList.toggle('open');
      });
    }
  }

  if (footer) {
    footer.className = 'footer';
    footer.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            <a href="index.html" class="brand-logo" style="color:#fff;margin-bottom:14px;">
              <span class="brand-mark">N</span>
              <span class="brand-text">NovaCart</span>
            </a>
            <p style="font-size:0.9rem;color:#94a3b8;max-width:300px;">
              Curated everyday essentials across electronics, lifestyle, fashion, and fitness — delivered right to your door with Cash on Delivery.
            </p>
          </div>
          <div>
            <h4>Shop</h4>
            <ul>
              <li><a href="products.html">All Products</a></li>
              <li><a href="products.html?category=Electronics">Electronics</a></li>
              <li><a href="products.html?category=Fashion">Fashion</a></li>
              <li><a href="products.html?category=Home%20%26%20Living">Home &amp; Living</a></li>
            </ul>
          </div>
          <div>
            <h4>Account</h4>
            <ul>
              <li><a href="cart.html">Shopping Cart</a></li>
              <li><a href="orders.html">Order History</a></li>
              <li><a href="login.html">Sign In</a></li>
              <li><a href="register.html">Create Account</a></li>
            </ul>
          </div>
          <div>
            <h4>Contact Us</h4>
            <ul>
              <li>Email: support@novacart.com</li>
              <li>Phone: +91 98765 43210</li>
              <li>Hours: Mon–Sat, 9 AM – 7 PM IST</li>
              <li>Location: Bengaluru, India</li>
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <span>&copy; ${new Date().getFullYear()} NovaCart &middot; CodeAlpha Full Stack Internship Project</span>
          <span>Cash on Delivery &middot; Secure JWT Auth &middot; MongoDB Powered</span>
        </div>
      </div>
    `;
  }
}

function createProductCard(product) {
  const inStock = Number(product.stock) > 0;
  const lowStock = inStock && Number(product.stock) <= 5;
  const stockText = !inStock
    ? 'Out of Stock'
    : lowStock
    ? `Only ${product.stock} left`
    : 'In Stock';
  const stockClass = !inStock ? 'empty' : lowStock ? 'low' : '';

  const card = document.createElement('article');
  card.className = 'product-card';
  card.innerHTML = `
    <a href="product-details.html?id=${encodeURIComponent(product._id)}" class="product-img-wrap">
      <img
        src="${escapeHtml(resolveImageUrl(product.image))}"
        alt="${escapeHtml(product.name)}"
        loading="lazy"
        onerror="this.src='${escapeHtml(resolveImageUrl('/assets/images/products/placeholder.svg'))}'"
      />
      <span class="product-badge ${!inStock ? 'out-of-stock' : ''}">
        ${!inStock ? 'Sold Out' : escapeHtml(product.category)}
      </span>
    </a>
    <div class="product-body">
      <div class="product-meta">
        <span>${escapeHtml(product.category)}</span>
        <span class="product-rating">&#9733; ${Number(product.rating || 4.6).toFixed(1)}</span>
      </div>
      <h3 class="product-title">
        <a href="product-details.html?id=${encodeURIComponent(product._id)}">${escapeHtml(product.name)}</a>
      </h3>
      <p class="product-desc">${escapeHtml(product.description)}</p>
      <div class="product-price-row">
        <span class="product-price">${formatPrice(product.price)}</span>
        <span class="stock-label ${stockClass}">${stockText}</span>
      </div>
      <div class="product-actions">
        <button type="button" class="btn btn-primary btn-sm add-cart-btn" ${!inStock ? 'disabled' : ''}>
          ${inStock ? 'Add to Cart' : 'Unavailable'}
        </button>
        <a href="product-details.html?id=${encodeURIComponent(product._id)}" class="btn btn-outline-primary btn-sm">
          View Details
        </a>
      </div>
    </div>
  `;

  const addBtn = card.querySelector('.add-cart-btn');
  if (addBtn && inStock) {
    addBtn.addEventListener('click', () => addToCart(product, 1));
  }

  return card;
}

function renderProductSkeletons(container, count = 4) {
  container.innerHTML = Array.from({ length: count })
    .map(
      () => `
      <div class="product-card" style="padding:16px;">
        <div class="skeleton" style="height:190px;margin-bottom:14px;"></div>
        <div class="skeleton" style="height:14px;width:45%;margin-bottom:10px;"></div>
        <div class="skeleton" style="height:20px;width:85%;margin-bottom:10px;"></div>
        <div class="skeleton" style="height:36px;width:100%;"></div>
      </div>
    `
    )
    .join('');
}
