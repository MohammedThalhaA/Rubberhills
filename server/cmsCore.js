/**
 * Website CMS API – shared JavaScript version of public/api/cms.php.
 *
 * Used by:
 *   - api/cms.js           (live site on Vercel, data in a private Vercel Blob store)
 *   - dev/cmsDevServer.js  (npm run dev, data in .cms-dev/)
 * GoDaddy / cPanel uses public/api/cms.php, which speaks the same API.
 *
 * `storage` adapter (a missing file returns null; every other problem must throw,
 * so a storage outage can never look like "no admin account yet"):
 *   readJson(key), writeJson(key, value, { create }), putFile(key, buffer, type),
 *   getFile(key) → { body, size }, remove(key), list(prefix) → keys
 */
import crypto from 'crypto';

const MB = 1024 * 1024;
const MAX_CONTENT_BYTES = 2 * MB;
const MAX_IMAGE_BYTES = 10 * MB;
const MAX_PDF_BYTES = 25 * MB;
const MAX_CV_BYTES = 4 * MB;
const TOKEN_TTL = 8 * 3600;
const DEV_TOKEN_TTL = 4 * 3600;
const KEEP_BACKUPS = 20;
const LOGIN_LIMIT = { max: 5, windowMs: 15 * 60 * 1000 };
const APPLY_LIMIT = { max: 5, windowMs: 60 * 60 * 1000 };

const URL_KEYS = new Set(['src', 'url', 'photo', 'facebook', 'instagram']);
const APP_ID = /^[0-9]{8}-[0-9]{6}-[0-9a-f]{8}$/;
const UPLOAD_PATH = /^(images|brochure)\/[A-Za-z0-9][A-Za-z0-9._-]*$/;
const MIME = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const KEYS = {
  content: 'data/site-content.json',
  features: 'data/features.json',
  account: 'data/admin-account.json',
  devSecret: 'data/dev-secret.json',
};

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const fail = (status, message) => {
  throw new ApiError(status, message);
};

/* ---------------- Small helpers ---------------- */

const isObj = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const safeEqual = (a, b) => crypto.timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);

const json = (status, data, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=UTF-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      ...headers,
    },
  });

async function readJsonBody(request, limit) {
  const text = await request.text();
  if (Buffer.byteLength(text) > limit) fail(413, 'The data sent is too large.');
  if (!text) return {};
  try {
    const v = JSON.parse(text);
    if (isObj(v)) return v;
  } catch {
    /* fall through */
  }
  return fail(400, 'Invalid request data.');
}

async function readForm(request) {
  try {
    return await request.formData();
  } catch {
    return fail(400, 'Invalid form data.');
  }
}

async function fileFrom(form, name) {
  const f = form.get(name);
  if (!f || typeof f === 'string' || !f.size) return null;
  return { name: f.name || '', data: Buffer.from(await f.arrayBuffer()) };
}

/* ---------------- Tokens & passwords ---------------- */

function signToken(payload, secret) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${crypto.createHmac('sha256', secret).update(body).digest('hex')}`;
}

function openToken(token, secret) {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return null;
  const expected = crypto.createHmac('sha256', secret).update(parts[0]).digest('hex');
  if (!safeEqual(expected, parts[1])) return null;
  try {
    const d = JSON.parse(Buffer.from(parts[0], 'base64url').toString());
    return d.exp > Date.now() / 1000 ? d : null;
  } catch {
    return null;
  }
}

const expiry = (ttl) => Math.floor(Date.now() / 1000) + ttl;
/** Changing the password changes this, which signs out every old session. */
const pwVersion = (acc) => sha(acc.passwordHash).slice(0, 16);
const adminToken = (acc) => signToken({ u: acc.username, v: pwVersion(acc), exp: expiry(TOKEN_TTL) }, acc.secret);

const hashPassword = (pw) => {
  const salt = crypto.randomBytes(16).toString('hex');
  return `scrypt$${salt}$${crypto.scryptSync(pw, salt, 64).toString('hex')}`;
};
const checkPassword = (pw, stored) => {
  const [, salt, hash] = String(stored).split('$');
  if (!salt || !hash) return false;
  return safeEqual(crypto.scryptSync(String(pw), salt, 64).toString('hex'), hash);
};
const validatePassword = (pw) => {
  if (typeof pw !== 'string' || pw.length < 8) fail(400, 'Password must be at least 8 characters.');
  if (pw.length > 200) fail(400, 'Password is too long.');
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) fail(400, 'Password must contain both letters and numbers.');
};

/* ---------------- Content rules ---------------- */

const safeUrl = (v) => {
  const s = v.trim();
  return /^\/(?!\/)/.test(s) || /^https?:\/\//i.test(s) ? s : '';
};

function sanitize(value, key = '', depth = 0) {
  if (depth > 12) return null;
  if (Array.isArray(value)) return value.slice(0, 200).map((v) => sanitize(v, key, depth + 1));
  if (isObj(value)) {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (/^[A-Za-z0-9_.-]{1,80}$/.test(k) && k !== '__proto__') out[k] = sanitize(v, k, depth + 1);
    }
    return out;
  }
  if (typeof value === 'string') {
    const s = value.slice(0, 5000);
    return URL_KEYS.has(key) ? safeUrl(s) : s;
  }
  return typeof value === 'number' || typeof value === 'boolean' ? value : null;
}

/** Developer module settings; also understands the first { blog: { enabled } } format. */
function normaliseFeatures(saved) {
  const src = isObj(saved) ? saved : {};
  const modules = isObj(src.modules) ? { ...src.modules } : {};
  for (const k of ['blog', 'careers']) {
    if (!modules[k] && isObj(src[k])) {
      modules[k] = { website: !!src[k].enabled, admin: !!src[k].enabled, menu: !!src[k].showInMenu };
    }
  }
  const mt = src.maintenance || {};
  return {
    modules,
    maintenance: { enabled: !!mt.enabled, title: String(mt.title || ''), message: String(mt.message || '') },
  };
}

function sanitizeFeatures(input) {
  const modules = {};
  for (const [id, m] of Object.entries(isObj(input?.modules) ? input.modules : {}).slice(0, 150)) {
    if (!/^[a-z][a-z0-9.-]{0,60}$/.test(id) || !isObj(m)) continue;
    modules[id] = {};
    for (const col of ['website', 'admin', 'menu']) if (typeof m[col] === 'boolean') modules[id][col] = m[col];
  }
  const mt = input?.maintenance || {};
  return {
    modules,
    maintenance: {
      enabled: !!mt.enabled,
      title: String(mt.title || '').replace(/\s+/g, ' ').trim().slice(0, 120),
      message: String(mt.message || '').trim().slice(0, 600),
    },
  };
}

const onWebsite = (features, id, def) => {
  const v = features.modules?.[id]?.website;
  return typeof v === 'boolean' ? v : def;
};

/** What visitors may see: no drafts, no closed jobs, nothing from switched-off features. */
function publicContent(content, features) {
  const out = { ...content };
  if (!onWebsite(features, 'blog', false)) delete out.blog;
  else if (Array.isArray(out.blog?.posts)) out.blog = { ...out.blog, posts: out.blog.posts.filter((p) => p?.status === 'published') };
  if (!onWebsite(features, 'careers', false)) delete out.careers;
  else if (Array.isArray(out.careers?.jobs)) out.careers = { ...out.careers, jobs: out.careers.jobs.filter((j) => (j?.status || 'open') === 'open') };
  return out;
}

/* ---------------- File type detection (by contents, not by name) ---------------- */

const startsWith = (b, bytes) => b.subarray(0, bytes.length).equals(Buffer.from(bytes));
const isPdf = (b) => b.subarray(0, 5).toString('latin1') === '%PDF-';

function sniffImage(b) {
  if (startsWith(b, [0xff, 0xd8, 0xff])) return 'jpg';
  if (startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
  if (/^GIF8[79]a$/.test(b.subarray(0, 6).toString('latin1'))) return 'gif';
  return '';
}
function sniffCv(b) {
  if (isPdf(b)) return 'pdf';
  if (startsWith(b, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return 'doc';
  if (startsWith(b, [0x50, 0x4b, 0x03, 0x04])) return 'docx';
  return '';
}

/* ================================================================== */
/* Handler                                                             */
/* ================================================================== */

/**
 * @param {object} options
 * @param {object} options.storage        storage adapter (see top of file)
 * @param {string} options.setupKey       first-time setup key ('' = setup locked)
 * @param {string} options.devKey         developer passcode ('' = Developer Mode off)
 * @param {boolean} [options.rateLimit]   lock out repeated wrong passwords / applications
 * @param {number} [options.publicCacheSeconds]  CDN cache for the public content
 * @param {string} options.storageLabel   shown in Developer Console → System
 * @param {string} options.runtimeLabel
 * @param {string} options.keysHelp       where the keys are configured
 * @returns {(request: Request) => Promise<Response>}
 */
export function createCmsHandler(options) {
  const { storage, setupKey, devKey, rateLimit = true, publicCacheSeconds = 0, storageLabel, runtimeLabel, keysHelp } = options;

  const getAccount = async () => {
    const a = await storage.readJson(KEYS.account);
    return a?.username && a.passwordHash && a.secret ? a : null;
  };
  const getFeatures = async () => normaliseFeatures(await storage.readJson(KEYS.features));

  const isAdmin = (request, acc) => {
    if (!acc) return false;
    const header = request.headers.get('x-admin-token') || (/Bearer\s+(\S+)/i.exec(request.headers.get('authorization') || '') || [])[1];
    const d = openToken(header, acc.secret);
    return Boolean(d) && d.u === acc.username && d.v === pwVersion(acc);
  };
  const requireAdmin = async (request) => {
    const acc = await getAccount();
    if (!isAdmin(request, acc)) fail(401, 'Your session has expired. Please log in again.');
    return acc;
  };

  const getDevSecret = async () => {
    const existing = await storage.readJson(KEYS.devSecret);
    if (existing?.secret) return existing.secret;
    try {
      const secret = crypto.randomBytes(32).toString('hex');
      await storage.writeJson(KEYS.devSecret, { secret }, { create: true });
      return secret;
    } catch (err) {
      // Another request may have created it at the same moment
      const again = await storage.readJson(KEYS.devSecret);
      if (again?.secret) return again.secret;
      throw err;
    }
  };
  const devKeyVersion = () => sha(devKey).slice(0, 16);
  const requireDev = async (request) => {
    const token = request.headers.get('x-dev-token');
    const d = devKey && token ? openToken(token, await getDevSecret()) : null;
    if (!d || d.dev !== 1 || d.k !== devKeyVersion()) {
      fail(401, 'Developer session expired. Press Ctrl+Shift+D and enter the developer key again.');
    }
  };

  /* Simple per-visitor limits (the IP address is only stored as a hash) */
  const limitKey = (request, kind) => {
    const ip = request.headers.get('x-real-ip') || (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
    return `data/limits/${kind}-${sha(ip).slice(0, 32)}.json`;
  };
  const recentHits = async (key, { windowMs }) => {
    const rec = await storage.readJson(key);
    return (Array.isArray(rec?.hits) ? rec.hits : []).filter((t) => t > Date.now() - windowMs);
  };
  const checkLimit = async (request, kind, limit, message) => {
    if (!rateLimit) return;
    const hits = await recentHits(limitKey(request, kind), limit);
    if (hits.length >= limit.max) {
      const mins = Math.max(1, Math.ceil((hits[0] + limit.windowMs - Date.now()) / 60000));
      fail(429, `${message} Please try again in ${mins} minute${mins === 1 ? '' : 's'}.`);
    }
  };
  const addHit = async (request, kind, limit) => {
    if (!rateLimit) return;
    const key = limitKey(request, kind);
    await storage.writeJson(key, { hits: [...(await recentHits(key, limit)), Date.now()] });
  };
  const checkLogin = (request) => checkLimit(request, 'login', LOGIN_LIMIT, 'Too many failed attempts.');
  const failLogin = async (request, status, message) => {
    await addHit(request, 'login', LOGIN_LIMIT);
    fail(status, message);
  };

  const applicationKey = (id) => `data/applications/${id}.json`;
  const cvKey = (app) => `data/applications/cv/${app.id}.${app.cvExt}`;
  const getApplication = async (id) => {
    const app = APP_ID.test(String(id || '')) ? await storage.readJson(applicationKey(id)) : null;
    return app || fail(404, 'Application not found.');
  };

  /* ---------------- Actions ---------------- */

  const GET = {
    async status() {
      return json(200, { setupRequired: !(await getAccount()), setupEnabled: setupKey.length >= 8, keysHelp });
    },

    async content(request, params) {
      const wantsAll = params.get('full') === '1';
      const [saved, features, acc] = await Promise.all([
        storage.readJson(KEYS.content),
        getFeatures(),
        wantsAll ? getAccount() : null,
      ]);
      const content = isObj(saved) ? saved : {};
      if (wantsAll) {
        if (!isAdmin(request, acc)) fail(401, 'Your session has expired. Please log in again.');
        return json(200, { content, features });
      }
      const cache = publicCacheSeconds ? { 'Cache-Control': `public, max-age=0, s-maxage=${publicCacheSeconds}` } : {};
      return json(200, { content: publicContent(content, features), features }, cache);
    },

    async verify(request) {
      const acc = await requireAdmin(request);
      return json(200, { ok: true, username: acc.username });
    },

    async 'dev-verify'(request) {
      await requireDev(request);
      return json(200, { ok: true, features: await getFeatures(), storage: storageLabel, php: runtimeLabel });
    },

    async applications(request) {
      await requireAdmin(request);
      const keys = (await storage.list('data/applications/')).filter((k) => /^data\/applications\/[^/]+\.json$/.test(k));
      const apps = (await Promise.all(keys.map((k) => storage.readJson(k)))).filter((a) => a?.id);
      apps.sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt)));
      return json(200, { applications: apps });
    },

    async 'application-cv'(request, params) {
      await requireAdmin(request);
      const app = await getApplication(params.get('id'));
      const file = await storage.getFile(cvKey(app));
      if (!file) fail(404, 'The CV file is missing.');
      return new Response(file.body, {
        headers: {
          'Content-Type': MIME[app.cvExt] || 'application/octet-stream',
          'Content-Disposition': `attachment; filename="${String(app.cvName).replace(/[^A-Za-z0-9._\- ]+/g, '')}"`,
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    },
  };

  const POST = {
    async setup(request) {
      if (await getAccount()) fail(409, 'The admin account already exists. Please log in.');
      if (setupKey.length < 8) fail(503, `Admin setup is not enabled on this server. Set ADMIN_SETUP_KEY in ${keysHelp}.`);
      await checkLogin(request);
      const body = await readJsonBody(request, 8192);
      if (!safeEqual(setupKey, String(body.setupKey || ''))) await failLogin(request, 403, 'The setup key is not correct.');
      const username = String(body.username || '').trim();
      if (!/^[A-Za-z0-9_.@-]{3,60}$/.test(username)) fail(400, 'Username must be 3–60 characters (letters, numbers, . _ - @).');
      validatePassword(body.password);
      const acc = {
        username,
        passwordHash: hashPassword(body.password),
        secret: crypto.randomBytes(32).toString('hex'),
        createdAt: new Date().toISOString(),
      };
      await storage.writeJson(KEYS.account, acc, { create: true });
      return json(200, { token: adminToken(acc), username });
    },

    async login(request) {
      const acc = await getAccount();
      if (!acc) fail(409, 'No admin account exists yet. Please reload this page to complete the first-time setup.');
      await checkLogin(request);
      const body = await readJsonBody(request, 8192);
      const userOk = safeEqual(String(body.username || '').trim().toLowerCase(), acc.username.toLowerCase());
      const passOk = checkPassword(body.password || '', acc.passwordHash);
      if (!userOk || !passOk) await failLogin(request, 401, 'Incorrect username or password.');
      return json(200, { token: adminToken(acc), username: acc.username });
    },

    async logout() {
      return json(200, { ok: true });
    },

    async save(request) {
      await requireAdmin(request);
      const body = await readJsonBody(request, MAX_CONTENT_BYTES + 4096);
      if (!isObj(body.content)) fail(400, 'Missing content.');
      const clean = sanitize(body.content);
      const previous = await storage.readJson(KEYS.content);
      if (previous) {
        await storage.writeJson(`data/backups/site-content-${stamp()}.json`, previous);
        const old = (await storage.list('data/backups/')).sort().slice(0, -KEEP_BACKUPS);
        await Promise.all(old.map((k) => storage.remove(k)));
      }
      await storage.writeJson(KEYS.content, clean);
      return json(200, { ok: true, content: clean, savedAt: new Date().toISOString() });
    },

    async upload(request) {
      await requireAdmin(request);
      const form = await readForm(request);
      const file = await fileFrom(form, 'file');
      if (!file) fail(400, 'No file received.');
      let key;
      let ext;
      if (form.get('kind') === 'pdf') {
        ext = 'pdf';
        if (!isPdf(file.data)) fail(400, 'Please upload a PDF file.');
        if (file.data.length > MAX_PDF_BYTES) fail(400, 'The brochure must be 25 MB or smaller.');
        const base = file.name.replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'brochure';
        key = `brochure/${base}-${crypto.randomBytes(3).toString('hex')}.pdf`;
      } else {
        ext = sniffImage(file.data);
        if (!ext) fail(400, 'Please upload a JPG, PNG, WEBP or GIF image.');
        if (file.data.length > MAX_IMAGE_BYTES) fail(400, 'Images must be 10 MB or smaller.');
        key = `images/${stamp()}-${crypto.randomBytes(5).toString('hex')}.${ext}`;
      }
      await storage.putFile(`uploads/${key}`, file.data, MIME[ext]);
      return json(200, { ok: true, url: `/uploads/${key}`, fileName: file.name, size: file.data.length });
    },

    async 'delete-file'(request) {
      await requireAdmin(request);
      const { url } = await readJsonBody(request, 4096);
      const key = String(url || '').replace(/^\/uploads\//, '');
      // Built-in website files are never deleted, only uploads
      if (String(url || '').startsWith('/uploads/') && UPLOAD_PATH.test(key)) await storage.remove(`uploads/${key}`);
      return json(200, { ok: true });
    },

    async 'change-password'(request) {
      const acc = await requireAdmin(request);
      await checkLogin(request);
      const body = await readJsonBody(request, 8192);
      if (!checkPassword(body.currentPassword || '', acc.passwordHash)) await failLogin(request, 403, 'Your current password is not correct.');
      validatePassword(body.newPassword);
      const next = { ...acc, passwordHash: hashPassword(body.newPassword), passwordChangedAt: new Date().toISOString() };
      await storage.writeJson(KEYS.account, next);
      return json(200, { ok: true, token: adminToken(next) });
    },

    async 'dev-login'(request) {
      if (devKey.length < 8) fail(503, `Developer mode is not enabled on this server. Set DEV_ACCESS_KEY in ${keysHelp}.`);
      await checkLogin(request);
      const body = await readJsonBody(request, 4096);
      if (!safeEqual(devKey, String(body.devKey || ''))) await failLogin(request, 403, 'That developer key is not correct.');
      const token = signToken({ dev: 1, k: devKeyVersion(), exp: expiry(DEV_TOKEN_TTL) }, await getDevSecret());
      return json(200, { token, features: await getFeatures() });
    },

    async 'save-features'(request) {
      await requireDev(request);
      const body = await readJsonBody(request, 65536);
      const features = sanitizeFeatures(body.features);
      await storage.writeJson(KEYS.features, features);
      return json(200, { ok: true, features });
    },

    async apply(request) {
      const features = await getFeatures();
      if (!onWebsite(features, 'careers', false) || !onWebsite(features, 'careers.applications', true)) {
        fail(404, 'Applications are not open right now.');
      }
      const form = await readForm(request);
      const text = (name, max) => String(form.get(name) || '').replace(/\s+/g, ' ').trim().slice(0, max);
      if (text('website', 10)) return json(200, { ok: true }); // honeypot: silently ignore bots
      const name = text('name', 100);
      const email = text('email', 160);
      const phone = text('phone', 30);
      const position = text('position', 120);
      const message = String(form.get('message') || '').trim().slice(0, 3000);
      if (name.length < 2) fail(400, 'Please enter your full name.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Please enter a valid email address.');
      if (phone.replace(/\D/g, '').length < 10) fail(400, 'Please enter a valid phone number (at least 10 digits).');
      if (!position) fail(400, 'Please choose the position you are applying for.');
      if (!form.get('consent')) fail(400, 'Please agree to the privacy notice.');
      const cv = await fileFrom(form, 'cv');
      if (!cv) fail(400, 'Please attach your CV (PDF or Word, up to 4 MB).');
      if (cv.data.length > MAX_CV_BYTES) fail(400, 'Your CV must be 4 MB or smaller.');
      const cvExt = sniffCv(cv.data);
      if (!cvExt) fail(400, 'Please upload your CV as a PDF or Word document.');
      await checkLimit(request, 'apply', APPLY_LIMIT, 'Too many applications from this connection.');
      await addHit(request, 'apply', APPLY_LIMIT);

      const app = {
        id: `${stamp()}-${crypto.randomBytes(4).toString('hex')}`,
        name,
        email,
        phone,
        position,
        message,
        cvExt,
        cvName: cv.name.replace(/[^A-Za-z0-9._\- ]+/g, '').slice(-120) || `cv.${cvExt}`,
        cvSize: cv.data.length,
        status: 'new',
        submittedAt: new Date().toISOString(),
      };
      await storage.putFile(cvKey(app), cv.data, MIME[cvExt]);
      await storage.writeJson(applicationKey(app.id), app);
      return json(200, { ok: true });
    },

    async 'application-update'(request) {
      await requireAdmin(request);
      const body = await readJsonBody(request, 4096);
      if (!['new', 'reviewed', 'shortlisted', 'rejected'].includes(body.status)) fail(400, 'Unknown status.');
      const app = await getApplication(body.id);
      await storage.writeJson(applicationKey(app.id), { ...app, status: body.status });
      return json(200, { ok: true });
    },

    async 'application-delete'(request) {
      await requireAdmin(request);
      const body = await readJsonBody(request, 4096);
      const app = await getApplication(body.id);
      await storage.remove(cvKey(app));
      await storage.remove(applicationKey(app.id));
      return json(200, { ok: true });
    },
  };

  /** Uploaded photos and brochures. Names are unique, so they can be cached for a year. */
  async function serveUpload(key) {
    const file = UPLOAD_PATH.test(key) ? await storage.getFile(`uploads/${key}`) : null;
    if (!file) return json(404, { error: 'File not found.' });
    return new Response(file.body, {
      headers: {
        'Content-Type': MIME[key.split('.').pop()] || 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  return async function handle(request) {
    try {
      const url = new URL(request.url);
      const params = url.searchParams;
      const upload = url.pathname.startsWith('/uploads/') ? url.pathname.slice('/uploads/'.length) : params.get('file');
      if (upload !== null && request.method === 'GET') return await serveUpload(decodeURIComponent(upload));

      const action = params.get('action') || '';
      const table = request.method === 'POST' ? POST : request.method === 'GET' ? GET : {};
      if (Object.hasOwn(table, action)) return await table[action](request, params);
      const known = Object.hasOwn(GET, action) || Object.hasOwn(POST, action);
      return known ? json(405, { error: 'Method not allowed.' }) : json(404, { error: 'Unknown action.' });
    } catch (err) {
      if (err instanceof ApiError) return json(err.status, { error: err.message });
      console.error('[cms]', err);
      return json(500, { error: 'The server could not read or save its data. Please try again in a moment.' });
    }
  };
}
