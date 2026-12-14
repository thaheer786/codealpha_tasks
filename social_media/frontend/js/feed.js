import { postApi, userApi, bookmarkApi } from './api.js';
import {
  initAppLayout,
  escapeHtml,
  showToast,
  refreshIcons,
  renderUserRowHtml,
  bindFollowButtons
} from './auth.js';
import {
  createPostCardElement,
  initInlineComposer,
  bindCreatePostTriggers
} from './posts.js';

function renderSkeletonCards(count = 3) {
  return Array.from({ length: count })
    .map(
      () => `
    <div class="skeleton-card">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
        <div class="skeleton-circle"></div>
        <div style="flex:1;">
          <div class="skeleton-line" style="width:36%;"></div>
          <div class="skeleton-line" style="width:22%;height:9px;margin-bottom:0;"></div>
        </div>
      </div>
      <div class="skeleton-line" style="width:94%;"></div>
      <div class="skeleton-line" style="width:76%;"></div>
      <div class="skeleton-line" style="width:52%;margin-bottom:0;"></div>
    </div>
  `
    )
    .join('');
}

function renderEmptyState({ icon = 'sparkles', title, subtitle, actionHtml = '' }) {
  return `
    <div class="empty-state">
      <div class="empty-state-icon"><i data-lucide="${icon}"></i></div>
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(subtitle)}</p>
      ${actionHtml}
    </div>
  `;
}

async function initHomeFeed() {
  const currentUser = await initAppLayout({ requireAuth: true });
  if (!currentUser) return;

  const feedEl = document.getElementById('feed-list');
  const loadMoreBtn = document.getElementById('load-more-btn');
  const sentinel = document.getElementById('scroll-sentinel');

  let page = 1;
  let hasMore = false;
  let loading = false;

  const prependPost = (newPost) => {
    feedEl.querySelector('.empty-state')?.remove();
    const card = createPostCardElement(newPost, {
      onDeleted: () => {
        if (!feedEl.querySelector('.post-card')) {
          feedEl.innerHTML = renderEmptyState({
            icon: 'message-square',
            title: 'Your feed is quiet',
            subtitle: 'Follow creators or share your first post to start seeing updates here.',
            actionHtml: `<a class="btn btn-primary btn-sm" href="/explore.html">Explore Community</a>`
          });
          refreshIcons();
        }
      }
    });
    feedEl.prepend(card);
    refreshIcons();
  };

  initInlineComposer({ onCreated: prependPost });
  bindCreatePostTriggers(prependPost);

  async function loadPage(targetPage, append = false) {
    if (loading) return;
    loading = true;
    if (!append) {
      feedEl.innerHTML = renderSkeletonCards(3);
    }
    if (loadMoreBtn) loadMoreBtn.disabled = true;

    try {
      const data = await postApi.getFeed(targetPage, 10);
      const posts = data.posts || [];
      hasMore = Boolean(data.pagination?.hasMore);
      page = targetPage;

      if (!append) {
        feedEl.innerHTML = '';
      }

      if (!append && posts.length === 0) {
        feedEl.innerHTML = renderEmptyState({
          icon: 'compass',
          title: 'Nothing in your feed yet',
          subtitle: 'Follow interesting people from Suggestions or Explore to see their posts here.',
          actionHtml: `<a class="btn btn-primary btn-sm" href="/explore.html">Discover People & Posts</a>`
        });
      } else {
        posts.forEach((post) => {
          const card = createPostCardElement(post, {
            onDeleted: () => {
              if (!feedEl.querySelector('.post-card')) {
                loadPage(1, false);
              }
            }
          });
          feedEl.appendChild(card);
        });
      }

      if (loadMoreBtn) {
        loadMoreBtn.classList.toggle('hidden', !hasMore);
        loadMoreBtn.disabled = false;
      }
      refreshIcons();
    } catch (err) {
      if (!append) {
        feedEl.innerHTML = renderEmptyState({
          icon: 'alert-triangle',
          title: 'Could not load feed',
          subtitle: err.message || 'Please try refreshing the page.'
        });
        refreshIcons();
      } else {
        showToast(err.message || 'Could not load more posts', 'error');
      }
    } finally {
      loading = false;
    }
  }

  loadMoreBtn?.addEventListener('click', () => {
    if (hasMore && !loading) loadPage(page + 1, true);
  });

  if (sentinel && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasMore && !loading) {
          loadPage(page + 1, true);
        }
      },
      { rootMargin: '180px' }
    );
    observer.observe(sentinel);
  }

  await loadPage(1, false);
}

async function initExplorePage() {
  const currentUser = await initAppLayout({ requireAuth: true });
  if (!currentUser) return;

  bindCreatePostTriggers(() => {
    window.location.href = '/';
  });

  const urlParams = new URLSearchParams(window.location.search);
  let activeHashtag = (urlParams.get('hashtag') || '').replace(/^#/, '').toLowerCase();
  let searchQuery = urlParams.get('q') || '';
  let sortMode = 'recent';
  let page = 1;
  let hasMore = false;
  let loading = false;

  const searchInput = document.getElementById('explore-search-input');
  const usersResultsSection = document.getElementById('explore-users-section');
  const usersResultsList = document.getElementById('explore-users-list');
  const hashtagChipsEl = document.getElementById('explore-hashtags-chips');
  const activeFilterBanner = document.getElementById('active-filter-banner');
  const activeFilterText = document.getElementById('active-filter-text');
  const clearFilterBtn = document.getElementById('clear-filter-btn');
  const sortTabs = document.querySelectorAll('[data-sort-tab]');
  const feedEl = document.getElementById('explore-feed-list');
  const loadMoreBtn = document.getElementById('explore-load-more');

  if (searchInput && searchQuery) {
    searchInput.value = searchQuery;
  }

  function updateFilterBanner() {
    if (activeHashtag) {
      activeFilterBanner.classList.remove('hidden');
      activeFilterText.textContent = `Filtering posts by #${activeHashtag}`;
    } else if (searchQuery) {
      activeFilterBanner.classList.remove('hidden');
      activeFilterText.textContent = `Search results for "${searchQuery}"`;
    } else {
      activeFilterBanner.classList.add('hidden');
    }
  }

  async function loadHashtags() {
    if (!hashtagChipsEl) return;
    try {
      const data = await postApi.getTrendingHashtags(10);
      const tags = data.hashtags || [];
      hashtagChipsEl.innerHTML = tags
        .map(
          (t) => `
          <button type="button" class="hashtag-pill ${activeHashtag === t.tag ? 'active' : ''}" data-tag="${escapeHtml(t.tag)}">
            #${escapeHtml(t.tag)} <span class="hashtag-count">${t.count}</span>
          </button>`
        )
        .join('');

      hashtagChipsEl.querySelectorAll('[data-tag]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tag = btn.dataset.tag;
          activeHashtag = activeHashtag === tag ? '' : tag;
          loadHashtags();
          updateFilterBanner();
          loadPosts(1, false);
        });
      });
    } catch {
      hashtagChipsEl.innerHTML = '';
    }
  }

  async function loadMatchingUsers() {
    if (!usersResultsSection || !usersResultsList) return;
    if (!searchQuery.trim()) {
      usersResultsSection.classList.add('hidden');
      usersResultsList.innerHTML = '';
      return;
    }

    try {
      const data = await userApi.search(searchQuery.trim(), 1, 6);
      const users = data.users || [];
      usersResultsSection.classList.remove('hidden');
      if (users.length === 0) {
        usersResultsList.innerHTML = `<p style="margin:0;color:var(--text-muted);font-size:0.86rem;">No users matched "${escapeHtml(searchQuery)}".</p>`;
      } else {
        usersResultsList.innerHTML = users.map((u) => renderUserRowHtml(u)).join('');
        bindFollowButtons(usersResultsList);
      }
    } catch {
      usersResultsSection.classList.add('hidden');
    }
  }

  async function loadPosts(targetPage, append = false) {
    if (loading) return;
    loading = true;
    if (!append) feedEl.innerHTML = renderSkeletonCards(3);
    if (loadMoreBtn) loadMoreBtn.disabled = true;

    try {
      const data = await postApi.getExplore({
        page: targetPage,
        limit: 10,
        q: searchQuery.trim(),
        hashtag: activeHashtag,
        sort: sortMode
      });
      const posts = data.posts || [];
      hasMore = Boolean(data.pagination?.hasMore);
      page = targetPage;

      if (!append) feedEl.innerHTML = '';

      if (!append && posts.length === 0) {
        feedEl.innerHTML = renderEmptyState({
          icon: 'search-x',
          title: 'No matching posts found',
          subtitle: 'Try a different keyword, clear the hashtag filter, or explore recent posts.'
        });
      } else {
        posts.forEach((post) => {
          feedEl.appendChild(createPostCardElement(post));
        });
      }

      if (loadMoreBtn) {
        loadMoreBtn.classList.toggle('hidden', !hasMore);
        loadMoreBtn.disabled = false;
      }
      refreshIcons();
    } catch (err) {
      showToast(err.message || 'Could not load explore posts', 'error');
    } finally {
      loading = false;
    }
  }

  let debounceTimer = null;
  searchInput?.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      searchQuery = searchInput.value;
      updateFilterBanner();
      loadMatchingUsers();
      loadPosts(1, false);
    }, 300);
  });

  clearFilterBtn?.addEventListener('click', () => {
    activeHashtag = '';
    searchQuery = '';
    if (searchInput) searchInput.value = '';
    updateFilterBanner();
    loadHashtags();
    loadMatchingUsers();
    loadPosts(1, false);
  });

  sortTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      sortTabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      sortMode = tab.dataset.sortTab;
      loadPosts(1, false);
    });
  });

  loadMoreBtn?.addEventListener('click', () => {
    if (hasMore && !loading) loadPosts(page + 1, true);
  });

  updateFilterBanner();
  await Promise.all([loadHashtags(), loadMatchingUsers(), loadPosts(1, false)]);
}

async function initBookmarksPage() {
  const currentUser = await initAppLayout({ requireAuth: true });
  if (!currentUser) return;

  bindCreatePostTriggers(() => {
    window.location.href = '/';
  });

  const listEl = document.getElementById('bookmarks-list');
  const loadMoreBtn = document.getElementById('bookmarks-load-more');
  let page = 1;
  let hasMore = false;

  async function loadBookmarks(targetPage, append = false) {
    if (!append) listEl.innerHTML = renderSkeletonCards(2);
    try {
      const data = await bookmarkApi.list(targetPage, 10);
      const posts = data.posts || [];
      hasMore = Boolean(data.pagination?.hasMore);
      page = targetPage;

      if (!append) listEl.innerHTML = '';

      if (!append && posts.length === 0) {
        listEl.innerHTML = renderEmptyState({
          icon: 'bookmark',
          title: 'No saved posts yet',
          subtitle: 'Bookmark posts from your feed or Explore to revisit them anytime.',
          actionHtml: `<a class="btn btn-primary btn-sm" href="/explore.html">Browse Posts</a>`
        });
      } else {
        posts.forEach((post) => {
          const card = createPostCardElement(post, {
            onUnbookmark: (_postId, cardEl) => {
              cardEl.remove();
              if (!listEl.querySelector('.post-card')) {
                listEl.innerHTML = renderEmptyState({
                  icon: 'bookmark',
                  title: 'No saved posts yet',
                  subtitle: 'Bookmark posts from your feed or Explore to revisit them anytime.',
                  actionHtml: `<a class="btn btn-primary btn-sm" href="/explore.html">Browse Posts</a>`
                });
                refreshIcons();
              }
            }
          });
          listEl.appendChild(card);
        });
      }

      loadMoreBtn?.classList.toggle('hidden', !hasMore);
      refreshIcons();
    } catch (err) {
      showToast(err.message || 'Failed to load bookmarks', 'error');
    }
  }

  loadMoreBtn?.addEventListener('click', () => {
    if (hasMore) loadBookmarks(page + 1, true);
  });

  await loadBookmarks(1, false);
}

async function initSettingsPage() {
  const currentUser = await initAppLayout({ requireAuth: true });
  if (!currentUser) return;

  bindCreatePostTriggers(() => {
    window.location.href = '/';
  });

  const accountSummary = document.getElementById('settings-account-summary');
  if (accountSummary) {
    accountSummary.innerHTML = `
      <div>
        <div style="font-weight:700;">${escapeHtml(currentUser.fullName)}</div>
        <div style="color:var(--text-muted);font-size:0.86rem;">@${escapeHtml(currentUser.username)} · ${escapeHtml(currentUser.email)}</div>
      </div>
      <a class="btn btn-secondary btn-sm" href="/profile.html?username=${encodeURIComponent(currentUser.username)}">
        Manage Profile
      </a>
    `;
  }
}

const page = document.body.dataset.page;
if (page === 'feed') {
  initHomeFeed();
} else if (page === 'explore') {
  initExplorePage();
} else if (page === 'bookmarks') {
  initBookmarksPage();
} else if (page === 'settings') {
  initSettingsPage();
}
