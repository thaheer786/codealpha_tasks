import { notificationApi } from './api.js';
import {
  initAppLayout,
  escapeHtml,
  formatRelativeTime,
  renderAvatarHtml,
  showToast,
  refreshIcons,
  updateUnreadBadges
} from './auth.js';
import { bindCreatePostTriggers, openPostDetailModal } from './posts.js';

function getNotificationMeta(notification) {
  if (notification.type === 'like') {
    return {
      icon: 'heart',
      badgeClass: 'like',
      actionText: 'liked your post'
    };
  }
  if (notification.type === 'comment') {
    return {
      icon: 'message-circle',
      badgeClass: 'comment',
      actionText: 'commented on your post'
    };
  }
  return {
    icon: 'user-plus',
    badgeClass: 'follow',
    actionText: 'started following you'
  };
}

async function initNotificationsPage() {
  const currentUser = await initAppLayout({ requireAuth: true });
  if (!currentUser) return;

  bindCreatePostTriggers(() => {
    window.location.href = '/';
  });

  const listEl = document.getElementById('notifications-list');
  const markAllBtn = document.getElementById('mark-all-read-btn');
  const filterTabs = document.querySelectorAll('[data-notif-filter]');
  const loadMoreBtn = document.getElementById('notifications-load-more');

  let filterMode = 'all';
  let page = 1;
  let hasMore = false;
  let allNotifications = [];

  function renderNotifications() {
    const visible =
      filterMode === 'unread' ? allNotifications.filter((n) => !n.isRead) : allNotifications;

    if (visible.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon"><i data-lucide="bell"></i></div>
          <h3>${filterMode === 'unread' ? 'No unread notifications' : 'No notifications yet'}</h3>
          <p>${
            filterMode === 'unread'
              ? 'You are all caught up!'
              : 'When someone likes, comments on your posts, or follows you, updates will appear here.'
          }</p>
        </div>
      `;
      refreshIcons();
      return;
    }

    listEl.innerHTML = visible
      .map((n) => {
        const meta = getNotificationMeta(n);
        const snippet = n.post?.content
          ? `<div style="margin-top:4px;font-size:0.82rem;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">"${escapeHtml(n.post.content)}"</div>`
          : '';
        return `
          <div class="notification-item ${n.isRead ? '' : 'unread'}" data-notif-id="${escapeHtml(n._id)}">
            <span class="notif-icon-badge ${meta.badgeClass}">
              <i data-lucide="${meta.icon}" style="width:16px;height:16px;"></i>
            </span>
            ${renderAvatarHtml(n.sender, 'avatar-sm')}
            <div class="notif-body">
              <div class="notif-text">
                <strong>${escapeHtml(n.sender.fullName)}</strong>
                <span style="color:var(--text-muted);">@${escapeHtml(n.sender.username)}</span>
                ${escapeHtml(meta.actionText)}
              </div>
              ${snippet}
              <div class="notif-time">${escapeHtml(formatRelativeTime(n.createdAt))}</div>
            </div>
            ${n.isRead ? '' : '<span class="unread-dot" title="Unread"></span>'}
          </div>
        `;
      })
      .join('');

    listEl.querySelectorAll('[data-notif-id]').forEach((itemEl) => {
      itemEl.addEventListener('click', async () => {
        const notifId = itemEl.dataset.notifId;
        const notif = allNotifications.find((x) => x._id === notifId);
        if (!notif) return;

        if (!notif.isRead) {
          try {
            const res = await notificationApi.markRead(notifId);
            notif.isRead = true;
            updateUnreadBadges(res.unreadCount);
            renderNotifications();
          } catch {
            // Continue navigation even if markRead fails
          }
        }

        if ((notif.type === 'like' || notif.type === 'comment') && notif.post?._id) {
          openPostDetailModal(notif.post._id);
        } else {
          window.location.href = `/profile.html?username=${encodeURIComponent(notif.sender.username)}`;
        }
      });
    });

    refreshIcons();
  }

  async function loadNotifications(targetPage, append = false) {
    if (!append) {
      listEl.innerHTML = `<div class="skeleton-card"><div class="skeleton-line" style="width:70%;"></div></div>`;
    }
    try {
      const data = await notificationApi.list(targetPage, 20);
      const items = data.notifications || [];
      hasMore = Boolean(data.pagination?.hasMore);
      page = targetPage;
      allNotifications = append ? [...allNotifications, ...items] : items;
      updateUnreadBadges(data.unreadCount || 0);
      renderNotifications();
      loadMoreBtn?.classList.toggle('hidden', !hasMore);
    } catch (err) {
      showToast(err.message || 'Could not load notifications', 'error');
    }
  }

  markAllBtn?.addEventListener('click', async () => {
    markAllBtn.disabled = true;
    try {
      await notificationApi.markAllRead();
      allNotifications.forEach((n) => {
        n.isRead = true;
      });
      updateUnreadBadges(0);
      renderNotifications();
      showToast('All notifications marked as read', 'success');
    } catch (err) {
      showToast(err.message || 'Could not mark all as read', 'error');
    } finally {
      markAllBtn.disabled = false;
    }
  });

  filterTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      filterTabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      filterMode = tab.dataset.notifFilter;
      renderNotifications();
    });
  });

  loadMoreBtn?.addEventListener('click', () => {
    if (hasMore) loadNotifications(page + 1, true);
  });

  await loadNotifications(1, false);
}

if (document.body.dataset.page === 'notifications') {
  initNotificationsPage();
}
