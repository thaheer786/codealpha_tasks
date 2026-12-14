import { authApi, userApi, postApi, notificationApi } from './api.js';
import { initTheme } from './theme.js';

export function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function refreshIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

export function formatRelativeTime(dateInput) {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 45) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatFullDate(dateInput) {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function getInitials(fullName = '') {
  const parts = String(fullName).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function renderAvatarHtml(user, sizeClass = '') {
  const name = escapeHtml(user?.fullName || 'User');
  const cls = ['avatar', sizeClass].filter(Boolean).join(' ');
  if (user?.profilePicture) {
    return `<img class="${cls}" src="${escapeHtml(user.profilePicture)}" alt="${name}" loading="lazy" />`;
  }
  return `<span class="${cls}" aria-label="${name}">${escapeHtml(getInitials(user?.fullName))}</span>`;
}

export function showToast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const iconName =
    type === 'success' ? 'check-circle-2' : type === 'error' ? 'alert-circle' : 'info';

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <i data-lucide="${iconName}" style="width:18px;height:18px;flex-shrink:0;"></i>
    <span>${escapeHtml(message)}</span>
  `;

  container.appendChild(toast);
  refreshIcons();

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-6px)';
    toast.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
    setTimeout(() => toast.remove(), 220);
  }, 3400);
}

export function openConfirmModal({
  title = 'Confirm action',
  message = 'Are you sure?',
  confirmText = 'Confirm',
  danger = true
}) {
  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true" style="max-width:420px;">
        <div class="modal-header">
          <h3 class="modal-title">${escapeHtml(title)}</h3>
          <button type="button" class="icon-btn" data-close-confirm aria-label="Close">
            <i data-lucide="x"></i>
          </button>
        </div>
        <p style="margin:0;color:var(--text-secondary);font-size:0.94rem;">${escapeHtml(message)}</p>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-cancel-confirm>Cancel</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-accept-confirm>${escapeHtml(confirmText)}</button>
        </div>
      </div>
    `;

    const cleanup = (result) => {
      backdrop.remove();
      resolve(result);
    };

    backdrop.querySelector('[data-close-confirm]').addEventListener('click', () => cleanup(false));
    backdrop.querySelector('[data-cancel-confirm]').addEventListener('click', () => cleanup(false));
    backdrop.querySelector('[data-accept-confirm]').addEventListener('click', () => cleanup(true));
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) cleanup(false);
    });

    document.body.appendChild(backdrop);
    refreshIcons();
  });
}

export function renderUserRowHtml(user, { showFollowBtn = true } = {}) {
  const profileUrl = `/profile.html?username=${encodeURIComponent(user.username)}`;
  const followBtnHtml =
    showFollowBtn && !user.isOwnProfile
      ? `<button type="button" class="btn btn-sm ${user.isFollowing ? 'btn-secondary' : 'btn-primary'}" data-follow-toggle="${escapeHtml(user._id)}" data-following="${user.isFollowing ? 'true' : 'false'}">
           ${user.isFollowing ? 'Following' : 'Follow'}
         </button>`
      : '';

  return `
    <div class="user-row">
      <a class="user-row-left" href="${profileUrl}">
        ${renderAvatarHtml(user, 'avatar-sm')}
        <div class="user-row-text">
          <div class="user-row-name">${escapeHtml(user.fullName)}</div>
          <div class="user-row-handle">@${escapeHtml(user.username)}</div>
        </div>
      </a>
      ${followBtnHtml}
    </div>
  `;
}

export function bindFollowButtons(container, onFollowChange) {
  if (!container) return;
  container.querySelectorAll('[data-follow-toggle]').forEach((btn) => {
    if (btn.dataset.bound === 'true') return;
    btn.dataset.bound = 'true';
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const userId = btn.dataset.followToggle;
      const isFollowing = btn.dataset.following === 'true';
      btn.disabled = true;
      try {
        const res = isFollowing ? await userApi.unfollow(userId) : await userApi.follow(userId);
        const nextFollowing = Boolean(res.isFollowing);
        btn.dataset.following = String(nextFollowing);
        btn.textContent = nextFollowing ? 'Following' : 'Follow';
        btn.classList.toggle('btn-secondary', nextFollowing);
        btn.classList.toggle('btn-primary', !nextFollowing);
        if (typeof onFollowChange === 'function') {
          onFollowChange(userId, nextFollowing, res.followersCount);
        }
      } catch (err) {
        if (err.status === 401) {
          window.location.href = '/login.html';
          return;
        }
        showToast(err.message || 'Could not update follow status', 'error');
      } finally {
        btn.disabled = false;
      }
    });
  });
}

export async function openUserListModal({ title, fetcher }) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true">
      <div class="modal-header">
        <h3 class="modal-title">${escapeHtml(title)}</h3>
        <button type="button" class="icon-btn" data-close-modal aria-label="Close">
          <i data-lucide="x"></i>
        </button>
      </div>
      <div id="user-list-modal-body">
        <div class="skeleton-line" style="width:100%;height:40px;"></div>
        <div class="skeleton-line" style="width:100%;height:40px;"></div>
      </div>
    </div>
  `;

  backdrop.querySelector('[data-close-modal]').addEventListener('click', () => backdrop.remove());
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) backdrop.remove();
  });

  document.body.appendChild(backdrop);
  refreshIcons();

  const bodyEl = backdrop.querySelector('#user-list-modal-body');
  try {
    const data = await fetcher();
    const users = data.users || [];
    if (users.length === 0) {
      bodyEl.innerHTML = `<p style="color:var(--text-muted);text-align:center;padding:24px 0;">No users found.</p>`;
      return;
    }
    bodyEl.innerHTML = users.map((u) => renderUserRowHtml(u)).join('');
    bindFollowButtons(bodyEl);
  } catch (err) {
    bodyEl.innerHTML = `<p style="color:var(--danger);text-align:center;padding:24px 0;">${escapeHtml(err.message)}</p>`;
  }
}

export function updateUnreadBadges(count) {
  document.querySelectorAll('[data-unread-badge]').forEach((badge) => {
    if (count > 0) {
      badge.textContent = count > 99 ? '99+' : String(count);
      badge.classList.remove('hidden');
    } else {
      badge.textContent = '';
      badge.classList.add('hidden');
    }
  });
}

async function loadRightSidebarWidgets(currentUser) {
  const searchInput = document.getElementById('sidebar-user-search');
  const searchResults = document.getElementById('sidebar-search-results');
  const suggestionsContainer = document.getElementById('suggested-users-list');
  const hashtagsContainer = document.getElementById('trending-hashtags-list');

  if (searchInput && searchResults) {
    let debounceTimer = null;
    searchInput.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      const q = searchInput.value.trim();
      if (!q) {
        searchResults.innerHTML = '';
        searchResults.classList.add('hidden');
        return;
      }
      debounceTimer = setTimeout(async () => {
        try {
          const data = await userApi.search(q, 1, 5);
          searchResults.classList.remove('hidden');
          if (!data.users || data.users.length === 0) {
            searchResults.innerHTML = `<p style="margin:6px 0 0;font-size:0.82rem;color:var(--text-muted);">No matching users found.</p>`;
          } else {
            searchResults.innerHTML = data.users.map((u) => renderUserRowHtml(u)).join('');
            bindFollowButtons(searchResults);
          }
        } catch {
          searchResults.innerHTML = '';
        }
      }, 300);
    });
  }

  if (suggestionsContainer && currentUser) {
    try {
      const data = await userApi.getSuggestions(5);
      const users = data.users || [];
      if (users.length === 0) {
        suggestionsContainer.innerHTML = `<p style="margin:0;font-size:0.84rem;color:var(--text-muted);">You are following everyone!</p>`;
      } else {
        suggestionsContainer.innerHTML = users.map((u) => renderUserRowHtml(u)).join('');
        bindFollowButtons(suggestionsContainer);
      }
    } catch {
      suggestionsContainer.innerHTML = `<p style="margin:0;font-size:0.84rem;color:var(--text-muted);">Could not load suggestions.</p>`;
    }
  }

  if (hashtagsContainer) {
    try {
      const data = await postApi.getTrendingHashtags(8);
      const tags = data.hashtags || [];
      if (tags.length === 0) {
        hashtagsContainer.innerHTML = `<p style="margin:0;font-size:0.84rem;color:var(--text-muted);">No trending hashtags yet.</p>`;
      } else {
        hashtagsContainer.innerHTML = tags
          .map(
            (item) => `
            <a class="hashtag-pill" href="/explore.html?hashtag=${encodeURIComponent(item.tag)}">
              <span>#${escapeHtml(item.tag)}</span>
              <span class="hashtag-count">${item.count}</span>
            </a>`
          )
          .join('');
      }
    } catch {
      hashtagsContainer.innerHTML = '';
    }
  }
}

export async function initAppLayout({ requireAuth = true } = {}) {
  initTheme();

  let currentUser = null;
  try {
    const me = await authApi.getMe();
    currentUser = me.user;
  } catch (err) {
    if (requireAuth) {
      window.location.href = '/login.html';
      return null;
    }
  }

  window.__currentUser = currentUser;

  if (currentUser) {
    const userChip = document.getElementById('sidebar-user-chip');
    if (userChip) {
      userChip.href = `/profile.html?username=${encodeURIComponent(currentUser.username)}`;
      userChip.innerHTML = `
        ${renderAvatarHtml(currentUser, 'avatar-sm')}
        <div class="sidebar-user-meta">
          <div class="sidebar-user-name">${escapeHtml(currentUser.fullName)}</div>
          <div class="sidebar-user-handle">@${escapeHtml(currentUser.username)}</div>
        </div>
      `;
    }

    document.querySelectorAll('[data-my-profile-link]').forEach((link) => {
      link.href = `/profile.html?username=${encodeURIComponent(currentUser.username)}`;
    });

    const composerAvatar = document.getElementById('composer-avatar');
    if (composerAvatar) {
      composerAvatar.innerHTML = renderAvatarHtml(currentUser);
    }

    // Load initial unread notifications count & poll every 30s
    const fetchUnread = async () => {
      try {
        const res = await notificationApi.list(1, 1);
        updateUnreadBadges(res.unreadCount || 0);
      } catch {
        // Ignore polling errors silently
      }
    };
    fetchUnread();
    setInterval(fetchUnread, 30000);
  }

  // Logout button(s)
  document.querySelectorAll('[data-logout-btn]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await authApi.logout();
        window.location.href = '/login.html';
      } catch (err) {
        showToast(err.message || 'Logout failed', 'error');
      }
    });
  });

  // Mobile drawer toggle
  const sidebar = document.querySelector('.left-sidebar');
  const backdrop = document.getElementById('mobile-drawer-backdrop');
  const openDrawerBtn = document.getElementById('mobile-menu-btn');

  if (sidebar && backdrop && openDrawerBtn) {
    openDrawerBtn.addEventListener('click', () => {
      sidebar.classList.add('drawer-open');
      backdrop.classList.add('open');
    });
    backdrop.addEventListener('click', () => {
      sidebar.classList.remove('drawer-open');
      backdrop.classList.remove('open');
    });
  }

  await loadRightSidebarWidgets(currentUser);
  refreshIcons();
  return currentUser;
}

/* Auth Pages (login.html & register.html) */
function evaluatePasswordStrength(password) {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  return score;
}

function initPasswordToggles() {
  document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.togglePassword;
      const input = document.getElementById(targetId);
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      const iconEl = btn.querySelector('i[data-lucide], svg');
      if (iconEl) {
        const replacement = document.createElement('i');
        replacement.setAttribute('data-lucide', show ? 'eye-off' : 'eye');
        iconEl.replaceWith(replacement);
        refreshIcons();
      }
    });
  });
}

async function initAuthPages() {
  const pageType = document.body.dataset.page;
  if (pageType !== 'login' && pageType !== 'register') return;

  initTheme();
  initPasswordToggles();

  // Redirect already authenticated users to home feed
  try {
    await authApi.getMe();
    window.location.href = '/';
    return;
  } catch {
    await authApi.getCsrf().catch(() => {});
  }

  if (pageType === 'login') {
    const form = document.getElementById('login-form');
    const alertBox = document.getElementById('auth-alert');
    const fillDemoBtn = document.getElementById('fill-demo-btn');

    if (fillDemoBtn) {
      fillDemoBtn.addEventListener('click', () => {
        document.getElementById('identifier').value = 'alex_mercer';
        document.getElementById('password').value = 'Demo@1234';
      });
    }

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      alertBox.classList.add('hidden');
      const submitBtn = form.querySelector('button[type="submit"]');
      const identifier = document.getElementById('identifier').value.trim();
      const password = document.getElementById('password').value;

      if (!identifier || !password) {
        alertBox.textContent = 'Please enter your email or username and password.';
        alertBox.classList.remove('hidden');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Signing in...';
      try {
        await authApi.login({ identifier, password });
        window.location.href = '/';
      } catch (err) {
        alertBox.textContent = err.message || 'Invalid credentials.';
        alertBox.classList.remove('hidden');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Sign In';
      }
    });
  }

  if (pageType === 'register') {
    const form = document.getElementById('register-form');
    const alertBox = document.getElementById('auth-alert');
    const passwordInput = document.getElementById('password');
    const strengthFill = document.getElementById('strength-bar-fill');
    const strengthLabel = document.getElementById('strength-label');

    passwordInput?.addEventListener('input', () => {
      const val = passwordInput.value;
      if (!val) {
        strengthFill.style.width = '0%';
        strengthLabel.textContent = 'Use at least 8 characters with letters and numbers';
        return;
      }
      const score = evaluatePasswordStrength(val);
      const labels = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong'];
      const colors = ['#ef4444', '#f97316', '#f59e0b', '#10b981', '#059669'];
      strengthFill.style.width = `${Math.max(score, 1) * 25}%`;
      strengthFill.style.backgroundColor = colors[score];
      strengthLabel.textContent = `Password strength: ${labels[score]}`;
    });

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      alertBox.classList.add('hidden');

      const fullName = document.getElementById('fullName').value.trim();
      const username = document.getElementById('username').value.trim().toLowerCase();
      const email = document.getElementById('email').value.trim().toLowerCase();
      const password = document.getElementById('password').value;
      const confirmPassword = document.getElementById('confirmPassword').value;

      if (fullName.length < 2) {
        alertBox.textContent = 'Full name must be at least 2 characters.';
        alertBox.classList.remove('hidden');
        return;
      }
      if (!/^[a-z0-9_]{3,30}$/.test(username)) {
        alertBox.textContent =
          'Username must be 3-30 characters using lowercase letters, numbers, or underscores.';
        alertBox.classList.remove('hidden');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        alertBox.textContent = 'Please enter a valid email address.';
        alertBox.classList.remove('hidden');
        return;
      }
      if (password.length < 8 || !/^(?=.*[A-Za-z])(?=.*\d).+$/.test(password)) {
        alertBox.textContent =
          'Password must be at least 8 characters and include at least one letter and one number.';
        alertBox.classList.remove('hidden');
        return;
      }
      if (password !== confirmPassword) {
        alertBox.textContent = 'Passwords do not match.';
        alertBox.classList.remove('hidden');
        return;
      }

      const submitBtn = form.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating account...';
      try {
        await authApi.register({ fullName, username, email, password, confirmPassword });
        window.location.href = '/';
      } catch (err) {
        alertBox.textContent = err.message || 'Registration failed.';
        alertBox.classList.remove('hidden');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Create Account';
      }
    });
  }

  refreshIcons();
}

initAuthPages();
