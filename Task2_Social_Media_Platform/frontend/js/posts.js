import { postApi, bookmarkApi } from './api.js';
import {
  escapeHtml,
  formatRelativeTime,
  renderAvatarHtml,
  showToast,
  refreshIcons,
  openConfirmModal,
  openUserListModal
} from './auth.js';
import { toggleCommentsDrawer } from './comments.js';

function formatPostContentHtml(content = '') {
  const escaped = escapeHtml(content);
  return escaped.replace(/(^|\s)#([a-zA-Z0-9_]{1,50})\b/g, (_match, space, tag) => {
    const cleanTag = tag.toLowerCase();
    return `${space}<a class="hashtag-link" href="/explore.html?hashtag=${encodeURIComponent(cleanTag)}">#${tag}</a>`;
  });
}

function openImageLightbox(src, alt = 'Post image') {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div style="position:relative;max-width:90vw;max-height:90vh;">
      <button type="button" class="remove-preview-btn" data-close-lightbox aria-label="Close image">
        <i data-lucide="x"></i>
      </button>
      <img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" style="max-width:90vw;max-height:88vh;border-radius:14px;box-shadow:var(--shadow-lg);" />
    </div>
  `;
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop || e.target.closest('[data-close-lightbox]')) {
      backdrop.remove();
    }
  });
  document.body.appendChild(backdrop);
  refreshIcons();
}

export function createPostCardElement(post, callbacks = {}) {
  const card = document.createElement('article');
  card.className = 'post-card';
  card.dataset.postId = post._id;

  const author = post.author || { fullName: 'Unknown User', username: 'unknown', profilePicture: '' };
  const profileUrl = `/profile.html?username=${encodeURIComponent(author.username)}`;
  const editedNote =
    post.updatedAt && new Date(post.updatedAt).getTime() - new Date(post.createdAt).getTime() > 2000
      ? ' · Edited'
      : '';

  const ownerMenuItems = post.isOwner
    ? `
      <button type="button" class="dropdown-item" data-edit-post>
        <i data-lucide="pencil"></i> Edit post
      </button>
      <button type="button" class="dropdown-item danger" data-delete-post>
        <i data-lucide="trash-2"></i> Delete post
      </button>
    `
    : `
      <button type="button" class="dropdown-item" data-view-author>
        <i data-lucide="user"></i> View profile
      </button>
    `;

  const mediaHtml = post.image
    ? `
      <div class="post-media" data-post-image-wrap>
        <img src="${escapeHtml(post.image)}" alt="Post attachment by ${escapeHtml(author.fullName)}" loading="lazy" />
      </div>
    `
    : '';

  card.innerHTML = `
    <header class="post-header">
      <a class="post-author-link" href="${profileUrl}">
        ${renderAvatarHtml(author)}
        <div class="post-author-info">
          <div class="post-author-name">${escapeHtml(author.fullName)}</div>
          <div class="post-meta-row">
            <span>@${escapeHtml(author.username)}</span>
            <span>·</span>
            <time datetime="${escapeHtml(post.createdAt)}">${escapeHtml(formatRelativeTime(post.createdAt))}${editedNote}</time>
          </div>
        </div>
      </a>
      <div class="post-menu-wrap">
        <button type="button" class="icon-btn" data-menu-toggle aria-label="Post options">
          <i data-lucide="more-horizontal"></i>
        </button>
        <div class="post-dropdown hidden" data-post-dropdown>
          ${ownerMenuItems}
        </div>
      </div>
    </header>

    ${post.content ? `<div class="post-content" data-post-content>${formatPostContentHtml(post.content)}</div>` : ''}
    ${mediaHtml}

    <footer class="post-actions">
      <div class="post-actions-left">
        <button type="button" class="action-btn ${post.isLiked ? 'liked' : ''}" data-like-btn aria-label="Like post">
          <i data-lucide="heart"></i>
          <span data-likes-count>${post.likesCount || 0}</span>
        </button>
        <button type="button" class="action-btn" data-comment-btn aria-label="Toggle comments">
          <i data-lucide="message-circle"></i>
          <span data-comments-count>${post.commentsCount || 0}</span>
        </button>
        <button type="button" class="likes-count-link ${post.likesCount > 0 ? '' : 'hidden'}" data-view-likes>
          View likes
        </button>
      </div>
      <button type="button" class="action-btn ${post.isBookmarked ? 'bookmarked' : ''}" data-bookmark-btn aria-label="Bookmark post">
        <i data-lucide="bookmark"></i>
      </button>
    </footer>

    <section class="comments-drawer hidden" data-comments-drawer>
      <form class="comment-form" data-comment-form>
        <input type="text" class="comment-input" placeholder="Write a comment..." maxlength="1000" />
        <button type="submit" class="btn btn-primary btn-sm">Reply</button>
      </form>
      <div class="comments-list" data-comments-list></div>
    </section>
  `;

  // Dropdown menu toggle
  const menuBtn = card.querySelector('[data-menu-toggle]');
  const dropdown = card.querySelector('[data-post-dropdown]');
  menuBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    document.querySelectorAll('[data-post-dropdown]').forEach((d) => {
      if (d !== dropdown) d.classList.add('hidden');
    });
    dropdown.classList.toggle('hidden');
  });

  card.querySelector('[data-view-author]')?.addEventListener('click', () => {
    window.location.href = profileUrl;
  });

  // Lightbox image
  const mediaWrap = card.querySelector('[data-post-image-wrap]');
  if (mediaWrap) {
    mediaWrap.addEventListener('click', () => {
      openImageLightbox(post.image, `Image from ${author.fullName}`);
    });
  }

  // Like / Unlike
  const likeBtn = card.querySelector('[data-like-btn]');
  const likesCountEl = card.querySelector('[data-likes-count]');
  const viewLikesBtn = card.querySelector('[data-view-likes]');
  let isLiked = Boolean(post.isLiked);

  likeBtn?.addEventListener('click', async () => {
    likeBtn.disabled = true;
    try {
      const res = isLiked ? await postApi.unlike(post._id) : await postApi.like(post._id);
      isLiked = Boolean(res.isLiked);
      likeBtn.classList.toggle('liked', isLiked);
      likesCountEl.textContent = String(res.likesCount);
      viewLikesBtn?.classList.toggle('hidden', res.likesCount <= 0);
    } catch (err) {
      if (err.status === 401) {
        window.location.href = '/login.html';
        return;
      }
      showToast(err.message || 'Could not update like', 'error');
    } finally {
      likeBtn.disabled = false;
    }
  });

  viewLikesBtn?.addEventListener('click', () => {
    openUserListModal({
      title: 'Liked by',
      fetcher: () => postApi.getLikes(post._id)
    });
  });

  // Comments toggle
  card.querySelector('[data-comment-btn]')?.addEventListener('click', () => {
    toggleCommentsDrawer(card, post._id);
  });

  // Bookmark / Unbookmark
  const bookmarkBtn = card.querySelector('[data-bookmark-btn]');
  let isBookmarked = Boolean(post.isBookmarked);

  bookmarkBtn?.addEventListener('click', async () => {
    bookmarkBtn.disabled = true;
    try {
      const res = isBookmarked
        ? await bookmarkApi.remove(post._id)
        : await bookmarkApi.add(post._id);
      isBookmarked = Boolean(res.isBookmarked);
      bookmarkBtn.classList.toggle('bookmarked', isBookmarked);
      showToast(isBookmarked ? 'Saved to bookmarks' : 'Removed from bookmarks', 'success');
      if (!isBookmarked && typeof callbacks.onUnbookmark === 'function') {
        callbacks.onUnbookmark(post._id, card);
      }
    } catch (err) {
      if (err.status === 401) {
        window.location.href = '/login.html';
        return;
      }
      showToast(err.message || 'Could not update bookmark', 'error');
    } finally {
      bookmarkBtn.disabled = false;
    }
  });

  // Edit Post (owner only)
  card.querySelector('[data-edit-post]')?.addEventListener('click', () => {
    dropdown.classList.add('hidden');
    openPostModal({
      mode: 'edit',
      post,
      onSaved: (updatedPost) => {
        const replacement = createPostCardElement(updatedPost, callbacks);
        card.replaceWith(replacement);
        refreshIcons();
        if (typeof callbacks.onUpdated === 'function') {
          callbacks.onUpdated(updatedPost);
        }
      }
    });
  });

  // Delete Post (owner only)
  card.querySelector('[data-delete-post]')?.addEventListener('click', async () => {
    dropdown.classList.add('hidden');
    const confirmed = await openConfirmModal({
      title: 'Delete post',
      message: 'This action permanently deletes your post, likes, and comments. Continue?',
      confirmText: 'Delete post'
    });
    if (!confirmed) return;

    try {
      await postApi.remove(post._id);
      card.remove();
      showToast('Post deleted successfully', 'success');
      if (typeof callbacks.onDeleted === 'function') {
        callbacks.onDeleted(post._id);
      }
    } catch (err) {
      showToast(err.message || 'Could not delete post', 'error');
    }
  });

  return card;
}

// Close dropdowns on outside click
if (!window.__postDropdownListenerBound) {
  window.__postDropdownListenerBound = true;
  document.addEventListener('click', () => {
    document.querySelectorAll('[data-post-dropdown]').forEach((d) => d.classList.add('hidden'));
  });
}

function validateImageSelection(file) {
  if (!file) return true;
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!allowed.includes(file.type)) {
    showToast('Please select a JPEG, PNG, WebP, or GIF image.', 'error');
    return false;
  }
  if (file.size > 5 * 1024 * 1024) {
    showToast('Image size must be 5 MB or less.', 'error');
    return false;
  }
  return true;
}

export function initInlineComposer({ onCreated } = {}) {
  const form = document.getElementById('inline-composer-form');
  if (!form) return;

  const textarea = document.getElementById('composer-content');
  const fileInput = document.getElementById('composer-image-input');
  const previewBox = document.getElementById('composer-preview-box');
  const previewImg = document.getElementById('composer-preview-img');
  const removePreviewBtn = document.getElementById('composer-remove-preview');
  const charCounter = document.getElementById('composer-char-count');
  const submitBtn = document.getElementById('composer-submit-btn');

  let selectedFile = null;

  textarea?.addEventListener('input', () => {
    const len = textarea.value.length;
    if (charCounter) {
      charCounter.textContent = `${len}/2000`;
      charCounter.classList.toggle('warn', len > 1800);
    }
  });

  fileInput?.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    if (!validateImageSelection(file)) {
      fileInput.value = '';
      return;
    }
    selectedFile = file;
    const reader = new FileReader();
    reader.onload = (e) => {
      previewImg.src = e.target.result;
      previewBox.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
  });

  removePreviewBtn?.addEventListener('click', () => {
    selectedFile = null;
    fileInput.value = '';
    previewImg.src = '';
    previewBox.classList.add('hidden');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const content = textarea.value.trim();
    if (!content && !selectedFile) {
      showToast('Write something or attach an image to publish.', 'error');
      return;
    }

    const formData = new FormData();
    formData.append('content', content);
    if (selectedFile) {
      formData.append('image', selectedFile);
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Posting...';
    try {
      const res = await postApi.create(formData);
      textarea.value = '';
      selectedFile = null;
      if (fileInput) fileInput.value = '';
      previewImg.src = '';
      previewBox.classList.add('hidden');
      if (charCounter) charCounter.textContent = '0/2000';
      showToast('Post published!', 'success');
      if (typeof onCreated === 'function') {
        onCreated(res.post);
      }
    } catch (err) {
      showToast(err.message || 'Could not publish post', 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Post';
    }
  });
}

export function openPostModal({ mode = 'create', post = null, onSaved } = {}) {
  const isEdit = mode === 'edit' && post;
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true">
      <div class="modal-header">
        <h3 class="modal-title">${isEdit ? 'Edit Post' : 'Create Post'}</h3>
        <button type="button" class="icon-btn" data-close-post-modal aria-label="Close">
          <i data-lucide="x"></i>
        </button>
      </div>
      <form id="modal-post-form">
        <div class="form-group">
          <textarea
            id="modal-post-content"
            class="form-control"
            rows="4"
            maxlength="2000"
            placeholder="Share an update, idea, or #hashtag..."
          >${isEdit ? escapeHtml(post.content) : ''}</textarea>
        </div>

        <div id="modal-preview-box" class="image-preview-box ${isEdit && post.image ? '' : 'hidden'}" style="margin-bottom:12px;">
          <img id="modal-preview-img" src="${isEdit && post.image ? escapeHtml(post.image) : ''}" alt="Preview" />
          <button type="button" class="remove-preview-btn" id="modal-remove-preview" aria-label="Remove image">
            <i data-lucide="x"></i>
          </button>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
          <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
            <i data-lucide="image"></i>
            <span>${isEdit && post.image ? 'Change image' : 'Add image'}</span>
            <input type="file" id="modal-post-image" accept="image/jpeg,image/png,image/webp,image/gif" hidden />
          </label>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn btn-secondary" data-close-post-modal>Cancel</button>
            <button type="submit" class="btn btn-primary" id="modal-post-submit">
              ${isEdit ? 'Save Changes' : 'Publish'}
            </button>
          </div>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(backdrop);
  refreshIcons();

  const fileInput = backdrop.querySelector('#modal-post-image');
  const previewBox = backdrop.querySelector('#modal-preview-box');
  const previewImg = backdrop.querySelector('#modal-preview-img');
  const removeBtn = backdrop.querySelector('#modal-remove-preview');
  const form = backdrop.querySelector('#modal-post-form');
  const submitBtn = backdrop.querySelector('#modal-post-submit');

  let selectedFile = null;
  let removeExistingImage = false;

  const close = () => backdrop.remove();
  backdrop.querySelectorAll('[data-close-post-modal]').forEach((b) => b.addEventListener('click', close));
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    if (!validateImageSelection(file)) {
      fileInput.value = '';
      return;
    }
    selectedFile = file;
    removeExistingImage = false;
    const reader = new FileReader();
    reader.onload = (e) => {
      previewImg.src = e.target.result;
      previewBox.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
  });

  removeBtn.addEventListener('click', () => {
    selectedFile = null;
    removeExistingImage = true;
    fileInput.value = '';
    previewImg.src = '';
    previewBox.classList.add('hidden');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const content = backdrop.querySelector('#modal-post-content').value.trim();
    const hasImageAfterEdit = Boolean(selectedFile || (isEdit && post.image && !removeExistingImage));

    if (!content && !hasImageAfterEdit) {
      showToast('Post must contain text or an image.', 'error');
      return;
    }

    const formData = new FormData();
    formData.append('content', content);
    if (selectedFile) {
      formData.append('image', selectedFile);
    } else if (removeExistingImage) {
      formData.append('removeImage', 'true');
    }

    submitBtn.disabled = true;
    submitBtn.textContent = isEdit ? 'Saving...' : 'Publishing...';
    try {
      const res = isEdit
        ? await postApi.update(post._id, formData)
        : await postApi.create(formData);
      showToast(isEdit ? 'Post updated!' : 'Post published!', 'success');
      close();
      if (typeof onSaved === 'function') {
        onSaved(res.post);
      }
    } catch (err) {
      showToast(err.message || 'Could not save post', 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = isEdit ? 'Save Changes' : 'Publish';
    }
  });
}

export function bindCreatePostTriggers(onCreated) {
  document.querySelectorAll('[data-open-create-post]').forEach((btn) => {
    if (btn.dataset.bound === 'true') return;
    btn.dataset.bound = 'true';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      openPostModal({
        mode: 'create',
        onSaved: (newPost) => {
          if (typeof onCreated === 'function') {
            onCreated(newPost);
          } else {
            window.location.href = '/';
          }
        }
      });
    });
  });
}

export function openPostDetailModal(postId) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" style="max-width:640px;">
      <div class="modal-header">
        <h3 class="modal-title">Post</h3>
        <button type="button" class="icon-btn" data-close-detail aria-label="Close">
          <i data-lucide="x"></i>
        </button>
      </div>
      <div id="post-detail-body">
        <div class="skeleton-line" style="width:100%;height:110px;"></div>
      </div>
    </div>
  `;
  backdrop.querySelector('[data-close-detail]').addEventListener('click', () => backdrop.remove());
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) backdrop.remove();
  });
  document.body.appendChild(backdrop);
  refreshIcons();

  const bodyEl = backdrop.querySelector('#post-detail-body');
  postApi
    .getById(postId)
    .then((res) => {
      const card = createPostCardElement(res.post, {
        onDeleted: () => backdrop.remove()
      });
      card.style.border = 'none';
      card.style.boxShadow = 'none';
      card.style.padding = '4px';
      bodyEl.innerHTML = '';
      bodyEl.appendChild(card);
      refreshIcons();
      toggleCommentsDrawer(card, postId);
    })
    .catch((err) => {
      bodyEl.innerHTML = `<p style="color:var(--danger);text-align:center;">${escapeHtml(err.message)}</p>`;
    });
}
