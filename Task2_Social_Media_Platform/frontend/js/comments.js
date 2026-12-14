import { commentApi } from './api.js';
import {
  escapeHtml,
  formatRelativeTime,
  renderAvatarHtml,
  showToast,
  refreshIcons,
  openConfirmModal
} from './auth.js';

function renderCommentHtml(comment) {
  const author = comment.user || { fullName: 'User', username: 'user', profilePicture: '' };
  const profileUrl = `/profile.html?username=${encodeURIComponent(author.username)}`;
  const ownerControls = comment.isOwner
    ? `
      <div class="comment-actions">
        <button type="button" class="comment-action-link" data-edit-comment="${escapeHtml(comment._id)}">Edit</button>
        <button type="button" class="comment-action-link danger" data-delete-comment="${escapeHtml(comment._id)}">Delete</button>
      </div>
    `
    : '';

  return `
    <div class="comment-item" data-comment-id="${escapeHtml(comment._id)}">
      <a href="${profileUrl}">${renderAvatarHtml(author, 'avatar-sm')}</a>
      <div class="comment-body">
        <div class="comment-top">
          <a class="comment-author" href="${profileUrl}">@${escapeHtml(author.username)}</a>
          <span class="comment-time">${escapeHtml(formatRelativeTime(comment.createdAt))}</span>
        </div>
        <div class="comment-text" data-comment-text>${escapeHtml(comment.content)}</div>
        ${ownerControls}
      </div>
    </div>
  `;
}

export async function toggleCommentsDrawer(cardEl, postId) {
  const drawer = cardEl.querySelector('[data-comments-drawer]');
  if (!drawer) return;

  const willOpen = drawer.classList.contains('hidden');
  drawer.classList.toggle('hidden');
  if (!willOpen) return;

  const listEl = drawer.querySelector('[data-comments-list]');
  if (drawer.dataset.loaded !== 'true') {
    listEl.innerHTML = `<div class="skeleton-line" style="width:100%;height:34px;"></div>`;
    try {
      const data = await commentApi.list(postId, 1, 30);
      drawer.dataset.loaded = 'true';
      renderCommentsList(cardEl, listEl, data.comments || [], postId);
    } catch (err) {
      listEl.innerHTML = `<p style="color:var(--danger);font-size:0.84rem;margin:0;">${escapeHtml(err.message)}</p>`;
    }
  }

  bindCommentForm(cardEl, drawer, listEl, postId);
}

function updatePostCommentCount(cardEl, count) {
  const countEl = cardEl.querySelector('[data-comments-count]');
  if (countEl) {
    countEl.textContent = String(count);
  }
}

function renderCommentsList(cardEl, listEl, comments, postId) {
  if (!comments.length) {
    listEl.innerHTML = `<p data-no-comments style="margin:4px 0;font-size:0.84rem;color:var(--text-muted);">No comments yet. Start the conversation!</p>`;
    return;
  }
  listEl.innerHTML = comments.map(renderCommentHtml).join('');
  bindCommentItemEvents(cardEl, listEl, postId);
}

function bindCommentItemEvents(cardEl, listEl, postId) {
  listEl.querySelectorAll('[data-edit-comment]').forEach((btn) => {
    if (btn.dataset.bound === 'true') return;
    btn.dataset.bound = 'true';
    btn.addEventListener('click', () => {
      const commentId = btn.dataset.editComment;
      const itemEl = listEl.querySelector(`[data-comment-id="${commentId}"]`);
      const textEl = itemEl?.querySelector('[data-comment-text]');
      if (!itemEl || !textEl || itemEl.querySelector('.comment-edit-form')) return;

      const originalText = textEl.textContent;
      const editForm = document.createElement('form');
      editForm.className = 'comment-edit-form';
      editForm.style.marginTop = '6px';
      editForm.innerHTML = `
        <div style="display:flex;gap:6px;">
          <input type="text" class="comment-input" maxlength="1000" value="${escapeHtml(originalText)}" required />
          <button type="submit" class="btn btn-primary btn-sm">Save</button>
          <button type="button" class="btn btn-secondary btn-sm" data-cancel-edit>Cancel</button>
        </div>
      `;

      textEl.classList.add('hidden');
      textEl.after(editForm);

      editForm.querySelector('[data-cancel-edit]').addEventListener('click', () => {
        editForm.remove();
        textEl.classList.remove('hidden');
      });

      editForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const nextContent = editForm.querySelector('input').value.trim();
        if (!nextContent) {
          showToast('Comment cannot be empty.', 'error');
          return;
        }
        try {
          const res = await commentApi.update(commentId, nextContent);
          textEl.textContent = res.comment.content;
          editForm.remove();
          textEl.classList.remove('hidden');
          showToast('Comment updated', 'success');
        } catch (err) {
          showToast(err.message || 'Could not update comment', 'error');
        }
      });
    });
  });

  listEl.querySelectorAll('[data-delete-comment]').forEach((btn) => {
    if (btn.dataset.bound === 'true') return;
    btn.dataset.bound = 'true';
    btn.addEventListener('click', async () => {
      const commentId = btn.dataset.deleteComment;
      const confirmed = await openConfirmModal({
        title: 'Delete comment',
        message: 'Are you sure you want to delete this comment?',
        confirmText: 'Delete'
      });
      if (!confirmed) return;

      try {
        const res = await commentApi.remove(commentId);
        const itemEl = listEl.querySelector(`[data-comment-id="${commentId}"]`);
        itemEl?.remove();
        updatePostCommentCount(cardEl, res.commentsCount);
        if (!listEl.querySelector('.comment-item')) {
          listEl.innerHTML = `<p data-no-comments style="margin:4px 0;font-size:0.84rem;color:var(--text-muted);">No comments yet. Start the conversation!</p>`;
        }
        showToast('Comment deleted', 'success');
      } catch (err) {
        showToast(err.message || 'Could not delete comment', 'error');
      }
    });
  });
}

function bindCommentForm(cardEl, drawer, listEl, postId) {
  const form = drawer.querySelector('[data-comment-form]');
  if (!form || form.dataset.bound === 'true') return;
  form.dataset.bound = 'true';

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = form.querySelector('input');
    const submitBtn = form.querySelector('button[type="submit"]');
    const content = input.value.trim();

    if (!content) {
      showToast('Please write a comment before posting.', 'error');
      return;
    }
    if (content.length > 1000) {
      showToast('Comment cannot exceed 1000 characters.', 'error');
      return;
    }

    submitBtn.disabled = true;
    try {
      const res = await commentApi.add(postId, content);
      input.value = '';
      listEl.querySelector('[data-no-comments]')?.remove();
      listEl.insertAdjacentHTML('beforeend', renderCommentHtml(res.comment));
      bindCommentItemEvents(cardEl, listEl, postId);
      updatePostCommentCount(cardEl, res.commentsCount);
      refreshIcons();
    } catch (err) {
      if (err.status === 401) {
        window.location.href = '/login.html';
        return;
      }
      showToast(err.message || 'Could not add comment', 'error');
    } finally {
      submitBtn.disabled = false;
    }
  });
}
