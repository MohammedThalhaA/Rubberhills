/**
 * Client for the website CMS API.
 *
 * GoDaddy / cPanel:  /api/cms.php  (public/api/cms.php)
 * Vercel:            /api/cms      (api/cms.js)
 * npm run dev:       /api/cms.php  (dev/cmsDevServer.js inside Vite)
 */

/* global __CMS_ENDPOINT__ */
const ENDPOINT = __CMS_ENDPOINT__; // chosen at build time in vite.config.js
const TOKEN_KEY = 'rh_admin_token';

export const getToken = () => sessionStorage.getItem(TOKEN_KEY) || '';
export const setToken = (t) => (t ? sessionStorage.setItem(TOKEN_KEY, t) : sessionStorage.removeItem(TOKEN_KEY));

async function request(action, { method = 'GET', body, auth = false, signal, query = '' } = {}) {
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
    res = await fetch(`${ENDPOINT}?action=${encodeURIComponent(action)}${query}`, {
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

  return readReply(res);
}

/**
 * Read a JSON reply. A server that answers with anything else (for example a
 * web page, or PHP source code on a host without PHP) is reported clearly
 * instead of being mistaken for an empty answer.
 */
async function readReply(res, fallback) {
  const data = await res.json().catch(() => null);
  if (res.ok && data && typeof data === 'object') return data;
  let message = data?.error || fallback || `Request failed (${res.status}).`;
  if (!data && res.status === 413) message = 'This file is too large for the server. Please use a file under 4 MB.';
  else if (!data && res.ok) message = 'The admin API is not running on this server.';
  throw Object.assign(new Error(message), { status: res.ok ? 502 : res.status });
}

/** Public: saved content overrides + feature switches ({} when nothing saved yet). */
export async function fetchSavedContent({ timeoutMs = 4000 } = {}) {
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
  return readReply(res);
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
  return readReply(res, 'Your application could not be sent. Please try again.');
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

/**
 * Big camera photos are resized to at most 2400 px before uploading: the website
 * loads faster, and they fit Vercel's upload limit (about 4.5 MB per request).
 */
async function shrinkPhoto(file) {
  if (file.size <= 3 * 1024 * 1024 || file.type === 'image/gif') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const encode = (type) => new Promise((resolve) => canvas.toBlob(resolve, type, 0.85));
    let blob = await encode('image/webp');
    if (blob?.type !== 'image/webp') blob = await encode('image/jpeg'); // older Safari
    return blob && blob.size < file.size ? new File([blob], file.name, { type: blob.type }) : file;
  } catch {
    return file; // the server still checks the original
  }
}

export const cms = {
  status: () => request('status'),
  setup: (setupKey, username, password) => request('setup', { method: 'POST', body: { setupKey, username, password } }),
  login: (username, password) => request('login', { method: 'POST', body: { username, password } }),
  verify: () => request('verify', { auth: true }),
  logout: () => request('logout', { method: 'POST', auth: true }).catch(() => ({})),
  // Signed-in admins also receive drafts, closed jobs and hidden features
  getContent: () => request('content', { auth: true, query: '&full=1' }),
  applications: () => request('applications', { auth: true }),
  updateApplication: (id, status) => request('application-update', { method: 'POST', body: { id, status }, auth: true }),
  deleteApplication: (id) => request('application-delete', { method: 'POST', body: { id }, auth: true }),
  saveContent: (content) => request('save', { method: 'POST', body: { content }, auth: true }),
  upload: async (file, kind = 'image') => {
    const form = new FormData();
    form.append('file', kind === 'image' ? await shrinkPhoto(file) : file);
    form.append('kind', kind);
    return request('upload', { method: 'POST', body: form, auth: true });
  },
  deleteFile: (url) => request('delete-file', { method: 'POST', body: { url }, auth: true }),
  changePassword: (currentPassword, newPassword) =>
    request('change-password', { method: 'POST', body: { currentPassword, newPassword }, auth: true }),
};
