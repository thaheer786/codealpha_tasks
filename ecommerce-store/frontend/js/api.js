const API_BASE_URL =
  window.location.port === '5000'
    ? '/api'
    : 'http://localhost:5000/api';

const ASSET_BASE_URL =
  window.location.port === '5000'
    ? ''
    : 'http://localhost:5000';

const TOKEN_KEY = 'novacart_token';
const USER_KEY = 'novacart_user';

/**
 * Resolve product image paths whether relative (/assets/...) or absolute (https://...).
 */
function resolveImageUrl(imagePath) {
  if (!imagePath) return `${ASSET_BASE_URL}/assets/images/products/placeholder.svg`;
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://') || imagePath.startsWith('data:')) {
    return imagePath;
  }
  const normalized = imagePath.startsWith('/') ? imagePath : `/${imagePath}`;
  return `${ASSET_BASE_URL}${normalized}`;
}

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveAuthSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearAuthSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

/**
 * Core HTTP helper with automatic Bearer token injection and error extraction.
 */
async function apiRequest(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch (networkError) {
    throw new Error('Unable to reach the server. Please ensure the backend server is running.');
  }

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    if (response.status === 401 && !endpoint.includes('/auth/login') && !endpoint.includes('/auth/register')) {
      clearAuthSession();
    }
    const err = new Error(data.message || `Request failed with status ${response.status}`);
    err.status = response.status;
    throw err;
  }

  return data;
}

const AuthAPI = {
  register: (payload) =>
    apiRequest('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    apiRequest('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  profile: () => apiRequest('/auth/profile'),
};

const ProductAPI = {
  getAll: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        query.append(k, v);
      }
    });
    const qs = query.toString();
    return apiRequest(`/products${qs ? `?${qs}` : ''}`);
  },
  getById: (id) => apiRequest(`/products/${encodeURIComponent(id)}`),
  create: (payload) =>
    apiRequest('/products', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id, payload) =>
    apiRequest(`/products/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  remove: (id) =>
    apiRequest(`/products/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

const OrderAPI = {
  create: (payload) =>
    apiRequest('/orders', { method: 'POST', body: JSON.stringify(payload) }),
  getMyOrders: () => apiRequest('/orders/my-orders'),
  getById: (id) => apiRequest(`/orders/${encodeURIComponent(id)}`),
  getAllAdmin: (status = '') =>
    apiRequest(`/orders${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  updateStatus: (id, orderStatus) =>
    apiRequest(`/orders/${encodeURIComponent(id)}/status`, {
      method: 'PUT',
      body: JSON.stringify({ orderStatus }),
    }),
};
