const RAW_API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
const API_ROOT_URL = RAW_API_URL.endsWith('/api') ? RAW_API_URL : `${RAW_API_URL}/api`;
const API_ASSETS_URL = `${API_ROOT_URL}/assets`;

const TOKEN_STORAGE_KEY = 'it_asset_auth_token';
const USER_STORAGE_KEY = 'it_asset_auth_user';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function getAuthToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getStoredUser() {
  const raw = localStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setAuthSession(token, user) {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

export function clearAuthSession() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
}

async function requestJson(url, options = {}, { handleUnauthorized = true } = {}) {
  const token = getAuthToken();
  const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      data?.error ||
      data?.message ||
      `Request failed with status ${response.status}`;

    if (response.status === 401 && handleUnauthorized) {
      clearAuthSession();
      if (typeof unauthorizedHandler === 'function') {
        unauthorizedHandler(message);
      }
    }

    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return data;
}

export async function loginAdmin({ email, password }) {
  return requestJson(
    `${API_ROOT_URL}/auth/login`,
    {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    },
    { handleUnauthorized: false }
  );
}

export async function fetchCurrentAdmin() {
  return requestJson(`${API_ROOT_URL}/auth/me`);
}

export async function fetchAssets({ status, search } = {}) {
  const params = new URLSearchParams();
  if (status && status !== 'ALL') {
    params.set('status', status);
  }
  if (search && search.trim() !== '') {
    params.set('search', search.trim());
  }
  const query = params.toString();
  return requestJson(query ? `${API_ASSETS_URL}?${query}` : API_ASSETS_URL);
}

export async function fetchAssetDetail(id) {
  return requestJson(`${API_ASSETS_URL}/${id}`);
}

export async function createAsset(payload) {
  return requestJson(API_ASSETS_URL, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAsset(id, payload) {
  return requestJson(`${API_ASSETS_URL}/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function assignAsset(id, { employee_name, remarks }) {
  return requestJson(`${API_ASSETS_URL}/${id}/assign`, {
    method: 'POST',
    body: JSON.stringify({
      assigned_to: employee_name,
      employee_name,
      remarks,
    }),
  });
}

export async function returnAsset(id, { condition_status, remarks }) {
  return requestJson(`${API_ASSETS_URL}/${id}/return`, {
    method: 'POST',
    body: JSON.stringify({
      status: condition_status,
      remarks,
    }),
  });
}

export async function sendAssetToRepair(id, { remarks }) {
  return requestJson(`${API_ASSETS_URL}/${id}/repair`, {
    method: 'POST',
    body: JSON.stringify({ remarks }),
  });
}

export async function completeAssetRepair(id, { remarks }) {
  return requestJson(`${API_ASSETS_URL}/${id}/complete-repair`, {
    method: 'POST',
    body: JSON.stringify({ remarks }),
  });
}

export async function retireAsset(id, { remarks }) {
  return requestJson(`${API_ASSETS_URL}/${id}/retire`, {
    method: 'POST',
    body: JSON.stringify({ remarks }),
  });
}