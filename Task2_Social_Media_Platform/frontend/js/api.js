function getCookie(name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : '';
}

export async function apiRequest(endpoint, options = {}) {
  const { method = 'GET', body = null, headers = {} } = options;
  const upperMethod = method.toUpperCase();
  const requestHeaders = { ...headers };

  if (upperMethod !== 'GET' && upperMethod !== 'HEAD' && upperMethod !== 'OPTIONS') {
    const csrfToken = getCookie('socialconnect_csrf');
    if (csrfToken) {
      requestHeaders['X-CSRF-Token'] = csrfToken;
    }
  }

  let finalBody = body;
  if (body && !(body instanceof FormData) && typeof body === 'object') {
    requestHeaders['Content-Type'] = 'application/json';
    finalBody = JSON.stringify(body);
  }

  const response = await fetch(endpoint, {
    method: upperMethod,
    headers: requestHeaders,
    body: finalBody,
    credentials: 'include'
  });

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    const error = new Error(data?.message || `Request failed (${response.status})`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const authApi = {
  getCsrf: () => apiRequest('/api/auth/csrf'),
  register: (payload) => apiRequest('/api/auth/register', { method: 'POST', body: payload }),
  login: (payload) => apiRequest('/api/auth/login', { method: 'POST', body: payload }),
  logout: () => apiRequest('/api/auth/logout', { method: 'POST' }),
  getMe: () => apiRequest('/api/auth/me')
};

export const userApi = {
  search: (q, page = 1, limit = 10) =>
    apiRequest(`/api/users/search?q=${encodeURIComponent(q)}&page=${page}&limit=${limit}`),
  getSuggestions: (limit = 5) => apiRequest(`/api/users/suggestions?limit=${limit}`),
  getProfile: (username) => apiRequest(`/api/users/${encodeURIComponent(username)}`),
  updateProfile: (formData) =>
    apiRequest('/api/users/profile', { method: 'PATCH', body: formData }),
  getFollowers: (userId, page = 1) => apiRequest(`/api/users/${userId}/followers?page=${page}`),
  getFollowing: (userId, page = 1) => apiRequest(`/api/users/${userId}/following?page=${page}`),
  follow: (userId) => apiRequest(`/api/users/${userId}/follow`, { method: 'POST' }),
  unfollow: (userId) => apiRequest(`/api/users/${userId}/follow`, { method: 'DELETE' })
};

export const postApi = {
  create: (formData) => apiRequest('/api/posts', { method: 'POST', body: formData }),
  getFeed: (page = 1, limit = 10) => apiRequest(`/api/posts/feed?page=${page}&limit=${limit}`),
  getExplore: ({ page = 1, limit = 10, q = '', hashtag = '', sort = 'recent' } = {}) => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit), sort });
    if (q) params.set('q', q);
    if (hashtag) params.set('hashtag', hashtag);
    return apiRequest(`/api/posts/explore?${params.toString()}`);
  },
  getTrendingHashtags: (limit = 8) => apiRequest(`/api/posts/trending-hashtags?limit=${limit}`),
  getUserPosts: (userId, page = 1, limit = 10) =>
    apiRequest(`/api/posts/user/${userId}?page=${page}&limit=${limit}`),
  getById: (postId) => apiRequest(`/api/posts/${postId}`),
  update: (postId, body) => apiRequest(`/api/posts/${postId}`, { method: 'PATCH', body }),
  remove: (postId) => apiRequest(`/api/posts/${postId}`, { method: 'DELETE' }),
  like: (postId) => apiRequest(`/api/posts/${postId}/like`, { method: 'POST' }),
  unlike: (postId) => apiRequest(`/api/posts/${postId}/like`, { method: 'DELETE' }),
  getLikes: (postId, page = 1) => apiRequest(`/api/posts/${postId}/likes?page=${page}`)
};

export const commentApi = {
  list: (postId, page = 1, limit = 20) =>
    apiRequest(`/api/posts/${postId}/comments?page=${page}&limit=${limit}`),
  add: (postId, content) =>
    apiRequest(`/api/posts/${postId}/comments`, { method: 'POST', body: { content } }),
  update: (commentId, content) =>
    apiRequest(`/api/comments/${commentId}`, { method: 'PATCH', body: { content } }),
  remove: (commentId) => apiRequest(`/api/comments/${commentId}`, { method: 'DELETE' })
};

export const notificationApi = {
  list: (page = 1, limit = 20) =>
    apiRequest(`/api/notifications?page=${page}&limit=${limit}`),
  markRead: (id) => apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => apiRequest('/api/notifications/read-all', { method: 'PATCH' })
};

export const bookmarkApi = {
  list: (page = 1, limit = 10) => apiRequest(`/api/bookmarks?page=${page}&limit=${limit}`),
  add: (postId) => apiRequest(`/api/posts/${postId}/bookmark`, { method: 'POST' }),
  remove: (postId) => apiRequest(`/api/posts/${postId}/bookmark`, { method: 'DELETE' })
};
