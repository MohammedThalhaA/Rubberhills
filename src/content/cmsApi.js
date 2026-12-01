/**
 * Client for the website CMS API.
 *
 * Production (GoDaddy / cPanel): public/api/cms.php
 * Local development (npm run dev): the same endpoint is served by
 * dev/cmsDevServer.js inside Vite, so the admin works without PHP.
 */

const ENDPOINT = '/api/cms.php';
const TOKEN_KEY = 'rh_admin_token';

export const getToken = () => sessionStorage.getItem(TOKEN_KEY) || '';
export const setToken = (t) => (t ? sessionStorage.setItem(TOKEN_KEY, t) : sessionStorage.removeItem(TOKEN_KEY));

async function request(action, { method = 'GET', body, auth = false, signal } = {}) {
  const headers = {};
  if (auth) {
    headers.Authorization = `Bearer ${getToken()}`;
    headers['X-Admin-Token'] = getToken(); // survives hosts that strip Authorization
  }
  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(`${ENDPOINT}?action=${encodeURIComponent(action)}`, {
      method,
      headers,
      body: payload,
      cache: 'no-store',
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new Error('Could not reach the server. Check your internet connection and try again.');
  }

  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (!res.ok) {
    const error = new Error(data.error || `Request failed (${res.status}).`);
    error.status = res.status;
    throw error;
  }
  return data;
}

/** Public: saved content overrides + feature switches ({} when nothing saved yet). */
export async function fetchSavedContent({ timeoutMs = 1500 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const data = await request('content', { signal: controller.signal });
    const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    return { content: obj(data?.content), features: obj(data?.features) };
  } catch {
    return { content: {}, features: {} };
  } finally {
    clearTimeout(timer);
  }
}

/* ---------------- Developer mode (separate key, separate token) ---------------- */
const DEV_TOKEN_KEY = 'rh_dev_token';
export const getDevToken = () => sessionStorage.getItem(DEV_TOKEN_KEY) || '';
export const setDevToken = (t) => (t ? sessionStorage.setItem(DEV_TOKEN_KEY, t) : sessionStorage.removeItem(DEV_TOKEN_KEY));

async function devRequest(action, body) {
  const res = await fetch(`${ENDPOINT}?action=${encodeURIComponent(action)}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'X-Dev-Token': getDevToken(), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  }).catch(() => {
    throw new Error('Could not reach the server.');
  });
  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status}).`), { status: res.status });
  return data;
}

export const devApi = {
  login: (devKey) => devRequest('dev-login', { devKey }),
  verify: () => devRequest('dev-verify'),
  saveFeatures: (features) => devRequest('save-features', { features }),
};

/** Careers application (public, multipart with CV file). */
export async function submitApplication(formData) {
  let res;
  try {
    res = await fetch(`${ENDPOINT}?action=apply`, { method: 'POST', body: formData });
  } catch {
    throw new Error('Could not reach the server. Please check your connection and try again.');
  }
  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (!res.ok) throw new Error(data.error || 'Your application could not be sent. Please try again.');
  return data;
}

/** Download a CV (admin only) and open the browser's save dialog. */
export async function downloadApplicationCv(id, fileName) {
  const res = await fetch(`${ENDPOINT}?action=application-cv&id=${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${getToken()}`, 'X-Admin-Token': getToken() },
    cache: 'no-store',
  });
  if (!res.ok) {
    let msg = 'Could not download the CV.';
    try {
      msg = (await res.json()).error || msg;
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName || 'cv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const cms = {
  status: () => request('status'),
  setup: (setupKey, username, password) => request('setup', { method: 'POST', body: { setupKey, username, password } }),
  login: (username, password) => request('login', { method: 'POST', body: { username, password } }),
  verify: () => request('verify', { auth: true }),
  logout: () => request('logout', { method: 'POST', auth: true }).catch(() => ({})),
  // Signed-in admins also receive drafts, closed jobs and hidden features
  getContent: () => request('content', { auth: true }),
  applications: () => request('applications', { auth: true }),
  updateApplication: (id, status) => request('application-update', { method: 'POST', body: { id, status }, auth: true }),
  deleteApplication: (id) => request('application-delete', { method: 'POST', body: { id }, auth: true }),
  saveContent: (content) => request('save', { method: 'POST', body: { content }, auth: true }),
  upload: (file, kind = 'image') => {
    const form = new FormData();
    form.append('file', file);
    form.append('kind', kind);
    return request('upload', { method: 'POST', body: form, auth: true });
  },
  deleteFile: (url) => request('delete-file', { method: 'POST', body: { url }, auth: true }),
  changePassword: (currentPassword, newPassword) =>
    request('change-password', { method: 'POST', body: { currentPassword, newPassword }, auth: true }),
};
