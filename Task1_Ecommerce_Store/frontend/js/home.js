const CATEGORY_ICONS = {
  Electronics: '🎧',
  Accessories: '🎒',
  Fashion: '👟',
  'Home & Living': '🛋️',
  Fitness: '🏋️',
};

document.addEventListener('DOMContentLoaded', async () => {
  initLayout('home');

  const categoriesGrid = document.getElementById('categories-grid');
  const featuredGrid = document.getElementById('featured-products-grid');
  const errorBox = document.getElementById('featured-error');

  renderProductSkeletons(featuredGrid, 4);

  try {
    const data = await ProductAPI.getAll({ featured: 'true', limit: 8 });
    const categories = data.categories || [];
    const products = data.products || [];

    if (categories.length > 0) {
      categoriesGrid.innerHTML = categories
        .map(
          (cat) => `
          <a href="products.html?category=${encodeURIComponent(cat)}" class="category-card">
            <div class="category-icon">${CATEGORY_ICONS[cat] || '🛍️'}</div>
            <div class="category-info">
              <h3>${escapeHtml(cat)}</h3>
              <p>Explore collection &rarr;</p>
            </div>
          </a>
        `
        )
        .join('');
    } else {
      categoriesGrid.innerHTML = '<p style="color:var(--ink-muted);">No categories available yet.</p>';
    }

    featuredGrid.innerHTML = '';
    if (products.length === 0) {
      featuredGrid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <h3>No featured products found</h3>
          <p>Browse our full catalog to discover available products.</p>
          <a href="products.html" class="btn btn-primary">Shop All Products</a>
        </div>
      `;
    } else {
      products.forEach((product) => {
        featuredGrid.appendChild(createProductCard(product));
      });
    }
  } catch (error) {
    categoriesGrid.innerHTML = '';
    featuredGrid.innerHTML = '';
    errorBox.textContent = error.message;
    errorBox.style.display = 'block';
  }
});
