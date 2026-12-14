document.addEventListener('DOMContentLoaded', () => {
  initLayout('products');

  const params = new URLSearchParams(window.location.search);
  const state = {
    category: params.get('category') || 'All',
    search: params.get('search') || '',
    sort: params.get('sort') || 'newest',
  };

  const categoryPillsEl = document.getElementById('category-pills');
  const searchInput = document.getElementById('catalog-search-input');
  const sortSelect = document.getElementById('sort-select');
  const productsGrid = document.getElementById('products-grid');
  const summaryEl = document.getElementById('products-summary');
  const errorBox = document.getElementById('products-error');

  searchInput.value = state.search;
  sortSelect.value = state.sort;

  let debounceTimer = null;

  function syncUrl() {
    const nextParams = new URLSearchParams();
    if (state.category && state.category !== 'All') nextParams.set('category', state.category);
    if (state.search) nextParams.set('search', state.search);
    if (state.sort && state.sort !== 'newest') nextParams.set('sort', state.sort);
    const qs = nextParams.toString();
    const newUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
    window.history.replaceState({}, '', newUrl);
  }

  function renderCategoryPills(categories) {
    const allCats = ['All', ...categories];
    categoryPillsEl.innerHTML = allCats
      .map(
        (cat) => `
        <button
          type="button"
          class="filter-pill ${state.category.toLowerCase() === cat.toLowerCase() ? 'active' : ''}"
          data-category="${escapeHtml(cat)}"
        >
          ${escapeHtml(cat)}
        </button>
      `
      )
      .join('');

    categoryPillsEl.querySelectorAll('.filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.category = btn.getAttribute('data-category');
        syncUrl();
        loadProducts();
      });
    });
  }

  async function loadProducts() {
    errorBox.style.display = 'none';
    renderProductSkeletons(productsGrid, 8);

    try {
      const data = await ProductAPI.getAll({
        category: state.category !== 'All' ? state.category : '',
        search: state.search,
        sort: state.sort,
        limit: 50,
      });

      renderCategoryPills(data.categories || []);

      const products = data.products || [];
      summaryEl.textContent = `Showing ${products.length} of ${data.total} product${data.total === 1 ? '' : 's'}${
        state.category !== 'All' ? ` in ${state.category}` : ''
      }${state.search ? ` matching "${state.search}"` : ''}.`;

      productsGrid.innerHTML = '';
      if (products.length === 0) {
        productsGrid.innerHTML = `
          <div class="empty-state" style="grid-column:1/-1;">
            <h3>No products match your filters</h3>
            <p>Try clearing your search keyword or switching to a different category.</p>
            <button type="button" class="btn btn-primary" id="reset-filters-btn">Reset All Filters</button>
          </div>
        `;
        document.getElementById('reset-filters-btn').addEventListener('click', () => {
          state.category = 'All';
          state.search = '';
          state.sort = 'newest';
          searchInput.value = '';
          sortSelect.value = 'newest';
          syncUrl();
          loadProducts();
        });
        return;
      }

      products.forEach((product) => {
        productsGrid.appendChild(createProductCard(product));
      });
    } catch (error) {
      productsGrid.innerHTML = '';
      errorBox.textContent = error.message;
      errorBox.style.display = 'block';
    }
  }

  searchInput.addEventListener('input', (e) => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      state.search = e.target.value.trim();
      syncUrl();
      loadProducts();
    }, 300);
  });

  sortSelect.addEventListener('change', (e) => {
    state.sort = e.target.value;
    syncUrl();
    loadProducts();
  });

  loadProducts();
});
