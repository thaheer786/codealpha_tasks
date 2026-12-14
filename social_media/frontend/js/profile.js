import { userApi, postApi } from './api.js';
import {
  initAppLayout,
  escapeHtml,
  formatFullDate,
  renderAvatarHtml,
  showToast,
  refreshIcons,
  openUserListModal
} from './auth.js';
import { createPostCardElement, bindCreatePostTriggers } from './posts.js';

function openEditProfileModal(profile, onUpdated) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" style="max-width:560px;">
      <div class="modal-header">
        <h3 class="modal-title">Edit Profile</h3>
        <button type="button" class="icon-btn" data-close-edit-profile aria-label="Close">
          <i data-lucide="x"></i>
        </button>
      </div>

      <form id="edit-profile-form">
        <div class="form-group">
          <label class="form-label">Cover Image</label>
          <div style="border-radius:12px;overflow:hidden;border:1px solid var(--border-color);height:110px;background:linear-gradient(135deg,#1e1b4b,#4f46e5);position:relative;margin-bottom:8px;">
            <img id="edit-cover-preview" src="${escapeHtml(profile.coverImage || '')}" class="${profile.coverImage ? '' : 'hidden'}" alt="Cover preview" style="width:100%;height:100%;object-fit:cover;" />
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
              <i data-lucide="image"></i> Upload Cover
              <input type="file" id="edit-cover-input" accept="image/jpeg,image/png,image/webp,image/gif" hidden />
            </label>
            <button type="button" class="btn btn-ghost btn-sm" id="remove-cover-btn">Remove</button>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Profile Picture</label>
          <div style="display:flex;align-items:center;gap:14px;">
            <div id="edit-avatar-preview-wrap">${renderAvatarHtml(profile, 'avatar-lg')}</div>
            <div style="display:flex;gap:8px;align-items:center;">
              <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
                <i data-lucide="camera"></i> Upload Photo
                <input type="file" id="edit-avatar-input" accept="image/jpeg,image/png,image/webp,image/gif" hidden />
              </label>
              <button type="button" class="btn btn-ghost btn-sm" id="remove-avatar-btn">Remove</button>
            </div>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="edit-fullName">Full Name</label>
          <input id="edit-fullName" type="text" class="form-control" maxlength="80" value="${escapeHtml(profile.fullName)}" required />
        </div>

        <div class="form-group">
          <label class="form-label" for="edit-username">Username</label>
          <input id="edit-username" type="text" class="form-control" maxlength="30" value="${escapeHtml(profile.username)}" required />
        </div>

        <div class="form-group">
          <label class="form-label" for="edit-bio">Bio</label>
          <textarea id="edit-bio" class="form-control" rows="3" maxlength="240">${escapeHtml(profile.bio || '')}</textarea>
        </div>

        <div class="form-group">
          <label class="form-label" for="edit-location">Location</label>
          <input id="edit-location" type="text" class="form-control" maxlength="80" value="${escapeHtml(profile.location || '')}" placeholder="City, Country" />
        </div>

        <div class="form-group">
          <label class="form-label" for="edit-website">Website</label>
          <input id="edit-website" type="url" class="form-control" maxlength="200" value="${escapeHtml(profile.website || '')}" placeholder="https://example.com" />
        </div>

        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-close-edit-profile>Cancel</button>
          <button type="submit" class="btn btn-primary" id="save-profile-btn">Save Profile</button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(backdrop);
  refreshIcons();

  const close = () => backdrop.remove();
  backdrop.querySelectorAll('[data-close-edit-profile]').forEach((b) => b.addEventListener('click', close));
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  let avatarFile = null;
  let coverFile = null;
  let removeAvatar = false;
  let removeCover = false;

  const avatarInput = backdrop.querySelector('#edit-avatar-input');
  const coverInput = backdrop.querySelector('#edit-cover-input');
  const avatarWrap = backdrop.querySelector('#edit-avatar-preview-wrap');
  const coverPreview = backdrop.querySelector('#edit-cover-preview');

  const validateFile = (file) => {
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      showToast('Only JPEG, PNG, WebP, and GIF images are allowed.', 'error');
      return false;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Image must be 5 MB or smaller.', 'error');
      return false;
    }
    return true;
  };

  avatarInput.addEventListener('change', () => {
    const file = avatarInput.files?.[0];
    if (!file || !validateFile(file)) {
      avatarInput.value = '';
      return;
    }
    avatarFile = file;
    removeAvatar = false;
    const reader = new FileReader();
    reader.onload = (e) => {
      avatarWrap.innerHTML = `<img class="avatar avatar-lg" src="${e.target.result}" alt="Preview" />`;
    };
    reader.readAsDataURL(file);
  });

  coverInput.addEventListener('change', () => {
    const file = coverInput.files?.[0];
    if (!file || !validateFile(file)) {
      coverInput.value = '';
      return;
    }
    coverFile = file;
    removeCover = false;
    const reader = new FileReader();
    reader.onload = (e) => {
      coverPreview.src = e.target.result;
      coverPreview.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
  });

  backdrop.querySelector('#remove-avatar-btn').addEventListener('click', () => {
    avatarFile = null;
    removeAvatar = true;
    avatarInput.value = '';
    avatarWrap.innerHTML = renderAvatarHtml({ ...profile, profilePicture: '' }, 'avatar-lg');
  });

  backdrop.querySelector('#remove-cover-btn').addEventListener('click', () => {
    coverFile = null;
    removeCover = true;
    coverInput.value = '';
    coverPreview.src = '';
    coverPreview.classList.add('hidden');
  });

  backdrop.querySelector('#edit-profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const saveBtn = backdrop.querySelector('#save-profile-btn');
    const formData = new FormData();
    formData.append('fullName', backdrop.querySelector('#edit-fullName').value.trim());
    formData.append('username', backdrop.querySelector('#edit-username').value.trim().toLowerCase());
    formData.append('bio', backdrop.querySelector('#edit-bio').value.trim());
    formData.append('location', backdrop.querySelector('#edit-location').value.trim());
    formData.append('website', backdrop.querySelector('#edit-website').value.trim());

    if (avatarFile) formData.append('profilePicture', avatarFile);
    if (coverFile) formData.append('coverImage', coverFile);
    if (removeAvatar) formData.append('removeProfilePicture', 'true');
    if (removeCover) formData.append('removeCoverImage', 'true');

    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    try {
      const res = await userApi.updateProfile(formData);
      showToast('Profile updated!', 'success');
      close();
      onUpdated(res.user);
    } catch (err) {
      showToast(err.message || 'Could not update profile', 'error');
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Profile';
    }
  });
}

async function initProfilePage() {
  const currentUser = await initAppLayout({ requireAuth: true });
  if (!currentUser) return;

  const params = new URLSearchParams(window.location.search);
  let targetUsername = (params.get('username') || currentUser.username).toLowerCase();

  const headerContainer = document.getElementById('profile-header-container');
  const postsContainer = document.getElementById('profile-posts-list');
  const loadMoreBtn = document.getElementById('profile-load-more');

  let activeProfile = null;
  let page = 1;
  let hasMore = false;

  function renderProfileHeader(profile) {
    activeProfile = profile;
    document.title = `${profile.fullName} (@${profile.username}) · SocialConnect`;

    const actionBtnHtml = profile.isOwnProfile
      ? `<button type="button" class="btn btn-secondary" id="edit-profile-btn"><i data-lucide="pencil"></i> Edit Profile</button>`
      : `<button type="button" class="btn ${profile.isFollowing ? 'btn-secondary' : 'btn-primary'}" id="profile-follow-btn">
           ${profile.isFollowing ? 'Following' : 'Follow'}
         </button>`;

    const websiteDisplay = profile.website
      ? profile.website.replace(/^https?:\/\//i, '').replace(/\/$/, '')
      : '';

    headerContainer.innerHTML = `
      <div class="profile-card">
        <div class="profile-cover">
          ${profile.coverImage ? `<img src="${escapeHtml(profile.coverImage)}" alt="Cover image" />` : ''}
        </div>
        <div class="profile-details">
          <div class="profile-top-row">
            ${renderAvatarHtml(profile, 'avatar-lg')}
            ${actionBtnHtml}
          </div>

          <h1 class="profile-name">${escapeHtml(profile.fullName)}</h1>
          <div class="profile-handle">@${escapeHtml(profile.username)}</div>

          ${profile.bio ? `<p class="profile-bio">${escapeHtml(profile.bio)}</p>` : ''}

          <div class="profile-meta-chips">
            ${
              profile.location
                ? `<span class="profile-meta-item"><i data-lucide="map-pin"></i> ${escapeHtml(profile.location)}</span>`
                : ''
            }
            ${
              profile.website
                ? `<span class="profile-meta-item"><i data-lucide="link-2"></i> <a href="${escapeHtml(profile.website)}" target="_blank" rel="noopener noreferrer">${escapeHtml(websiteDisplay)}</a></span>`
                : ''
            }
            <span class="profile-meta-item"><i data-lucide="calendar"></i> Joined ${escapeHtml(formatFullDate(profile.createdAt))}</span>
          </div>

          <div class="profile-stats">
            <span class="stat-btn"><strong id="profile-posts-count">${profile.postsCount}</strong> posts</span>
            <button type="button" class="stat-btn" id="open-followers-btn">
              <strong id="profile-followers-count">${profile.followersCount}</strong> followers
            </button>
            <button type="button" class="stat-btn" id="open-following-btn">
              <strong id="profile-following-count">${profile.followingCount}</strong> following
            </button>
          </div>
        </div>
      </div>
    `;

    refreshIcons();

    if (profile.isOwnProfile) {
      document.getElementById('edit-profile-btn')?.addEventListener('click', () => {
        openEditProfileModal(profile, (updated) => {
          if (updated.username !== targetUsername) {
            window.history.replaceState({}, '', `/profile.html?username=${encodeURIComponent(updated.username)}`);
            targetUsername = updated.username;
          }
          renderProfileHeader(updated);
          loadUserPosts(updated._id, 1, false);
        });
      });
    } else {
      const followBtn = document.getElementById('profile-follow-btn');
      followBtn?.addEventListener('click', async () => {
        followBtn.disabled = true;
        try {
          const res = activeProfile.isFollowing
            ? await userApi.unfollow(activeProfile._id)
            : await userApi.follow(activeProfile._id);
          activeProfile.isFollowing = Boolean(res.isFollowing);
          activeProfile.followersCount = res.followersCount;
          followBtn.textContent = activeProfile.isFollowing ? 'Following' : 'Follow';
          followBtn.classList.toggle('btn-secondary', activeProfile.isFollowing);
          followBtn.classList.toggle('btn-primary', !activeProfile.isFollowing);
          document.getElementById('profile-followers-count').textContent = String(res.followersCount);
        } catch (err) {
          showToast(err.message || 'Could not update follow status', 'error');
        } finally {
          followBtn.disabled = false;
        }
      });
    }

    document.getElementById('open-followers-btn')?.addEventListener('click', () => {
      openUserListModal({
        title: `Followers of @${profile.username}`,
        fetcher: () => userApi.getFollowers(profile._id)
      });
    });

    document.getElementById('open-following-btn')?.addEventListener('click', () => {
      openUserListModal({
        title: `@${profile.username} follows`,
        fetcher: () => userApi.getFollowing(profile._id)
      });
    });
  }

  async function loadUserPosts(userId, targetPage, append = false) {
    if (!append) {
      postsContainer.innerHTML = `<div class="skeleton-card"><div class="skeleton-line" style="width:65%;"></div><div class="skeleton-line" style="width:90%;"></div></div>`;
    }
    try {
      const data = await postApi.getUserPosts(userId, targetPage, 10);
      const posts = data.posts || [];
      hasMore = Boolean(data.pagination?.hasMore);
      page = targetPage;

      if (!append) postsContainer.innerHTML = '';

      if (!append && posts.length === 0) {
        postsContainer.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-icon"><i data-lucide="file-text"></i></div>
            <h3>No posts yet</h3>
            <p>${activeProfile?.isOwnProfile ? 'Share your first thought or photo with the community.' : 'This user has not published any posts yet.'}</p>
          </div>
        `;
      } else {
        posts.forEach((post) => {
          postsContainer.appendChild(
            createPostCardElement(post, {
              onDeleted: () => {
                const countEl = document.getElementById('profile-posts-count');
                if (countEl) {
                  countEl.textContent = String(Math.max(0, Number(countEl.textContent) - 1));
                }
              }
            })
          );
        });
      }

      loadMoreBtn?.classList.toggle('hidden', !hasMore);
      refreshIcons();
    } catch (err) {
      showToast(err.message || 'Could not load user posts', 'error');
    }
  }

  bindCreatePostTriggers((newPost) => {
    if (activeProfile?.isOwnProfile) {
      postsContainer.querySelector('.empty-state')?.remove();
      postsContainer.prepend(createPostCardElement(newPost));
      const countEl = document.getElementById('profile-posts-count');
      if (countEl) countEl.textContent = String(Number(countEl.textContent) + 1);
      refreshIcons();
    } else {
      window.location.href = '/';
    }
  });

  try {
    const res = await userApi.getProfile(targetUsername);
    renderProfileHeader(res.user);
    await loadUserPosts(res.user._id, 1, false);
  } catch (err) {
    headerContainer.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon"><i data-lucide="user-x"></i></div>
        <h3>User not found</h3>
        <p>${escapeHtml(err.message || 'This profile does not exist.')}</p>
        <a class="btn btn-primary btn-sm" href="/">Back to Home</a>
      </div>
    `;
    postsContainer.innerHTML = '';
    refreshIcons();
  }

  loadMoreBtn?.addEventListener('click', () => {
    if (hasMore && activeProfile) loadUserPosts(activeProfile._id, page + 1, true);
  });
}

if (document.body.dataset.page === 'profile') {
  initProfilePage();
}
