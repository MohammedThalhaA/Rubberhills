/**
 * Local development version of public/api/cms.php.
 *
 * Runs inside `npm run dev` (Vite) so the /admin panel can be used without
 * installing PHP. It speaks exactly the same API as the PHP file used on the
 * live GoDaddy server. Data is stored in RubberHills/.cms-dev/ (git-ignored).
 *
 * Local setup key: the ADMIN_SETUP_KEY value from .env, or "rubberhills-dev".
 * Local developer key (Ctrl+Shift+D): DEV_ACCESS_KEY from .env, or "rubberhills-devmode".
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const MAX_CONTENT_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_PDF_BYTES = 25 * 1024 * 1024;
const TOKEN_TTL = 8 * 3600;
const URL_KEYS = new Set(['src', 'url', 'photo', 'facebook', 'instagram']);
const MAX_CV_BYTES = 5 * 1024 * 1024;
const DEV_TOKEN_TTL = 4 * 3600;

export function createCmsDevMiddleware(projectRoot) {
  const base = path.join(projectRoot, '.cms-dev');
  const dataDir = path.join(base, 'data');
  const uploadsDir = path.join(base, 'uploads');
  // (Re)create the storage folders. Called on every API request, so deleting
  // .cms-dev while the dev server is running never breaks the admin.
  const ensureDirs = () => {
    for (const d of [dataDir, path.join(dataDir, 'backups'), path.join(dataDir, 'applications', 'cv'), path.join(uploadsDir, 'images'), path.join(uploadsDir, 'brochure')]) {
      fs.mkdirSync(d, { recursive: true });
    }
  };
  ensureDirs();
  const contentFile = path.join(dataDir, 'site-content.json');
  const featuresFile = path.join(dataDir, 'features.json');
  const applicationsDir = path.join(dataDir, 'applications');
  const applicationsFile = path.join(applicationsDir, 'applications.json');
  const devKey = process.env.DEV_ACCESS_KEY || 'rubberhills-devmode';
  const devSecret = crypto.randomBytes(32).toString('hex'); // dev sessions reset when the dev server restarts
  const accountFile = path.join(dataDir, 'admin-account.json');
  const setupKey = process.env.ADMIN_SETUP_KEY || 'rubberhills-dev';

  const readJson = (file) => {
    try {
      const v = JSON.parse(fs.readFileSync(file, 'utf8'));
      return v && typeof v === 'object' ? v : {};
    } catch {
      return {};
    }
  };
  const writeJson = (file, value) => {
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
    fs.renameSync(tmp, file);
  };

  const readJsonList = (file) => {
    try {
      const v = JSON.parse(fs.readFileSync(file, 'utf8'));
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  };

  // Developer module settings (same format as public/api/cms.php)
  const getFeatures = () => {
    const saved = readJson(featuresFile);
    const modules = saved.modules && typeof saved.modules === 'object' ? { ...saved.modules } : {};
    for (const k of ['blog', 'careers']) {
      if (!modules[k] && saved[k] && typeof saved[k] === 'object') {
        modules[k] = { website: !!saved[k].enabled, admin: !!saved[k].enabled, menu: !!saved[k].showInMenu };
      }
    }
    const mt = saved.maintenance || {};
    return {
      modules,
      maintenance: { enabled: !!mt.enabled, title: String(mt.title || ''), message: String(mt.message || '') },
    };
  };
  const moduleOnWebsite = (features, id, def) => {
    const v = features.modules?.[id]?.website;
    return typeof v === 'boolean' ? v : def;
  };
  const sanitizeFeatures = (input) => {
    const modules = {};
    for (const [id, m] of Object.entries(input?.modules || {}).slice(0, 150)) {
      if (!/^[a-z][a-z0-9.-]{0,60}$/.test(id) || !m || typeof m !== 'object') continue;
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
  };
  const publicContent = (content, features) => {
    const out = { ...content };
    if (!moduleOnWebsite(features, 'blog', false)) delete out.blog;
    else if (Array.isArray(out.blog?.posts)) out.blog = { ...out.blog, posts: out.blog.posts.filter((p) => p?.status === 'published') };
    if (!moduleOnWebsite(features, 'careers', false)) delete out.careers;
    else if (Array.isArray(out.careers?.jobs)) out.careers = { ...out.careers, jobs: out.careers.jobs.filter((j) => (j?.status || 'open') === 'open') };
    return out;
  };
  const createDevToken = () => {
    const payload = Buffer.from(JSON.stringify({ dev: 1, exp: Math.floor(Date.now() / 1000) + DEV_TOKEN_TTL })).toString('base64url');
    return `${payload}.${crypto.createHmac('sha256', devSecret).update(payload).digest('hex')}`;
  };
  const verifyDevToken = (token) => {
    const [payload, sig] = String(token || '').split('.');
    if (!payload || !sig) return false;
    const expected = crypto.createHmac('sha256', devSecret).update(payload).digest('hex');
    if (expected.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return false;
    try {
      const d = JSON.parse(Buffer.from(payload, 'base64url').toString());
      return d.dev === 1 && d.exp > Date.now() / 1000;
    } catch {
      return false;
    }
  };
  const sniffCv = (b) => {
    if (b.subarray(0, 5).toString() === '%PDF-') return 'pdf';
    if (b.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))) return 'doc';
    if (b.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) return 'docx';
    return '';
  };
  const adminTokenFrom = (req) =>
    String(req.headers['x-admin-token'] || (/Bearer\s+(\S+)/i.exec(req.headers.authorization || '') || [])[1] || '');

  const hashPassword = (pw) => {
    const salt = crypto.randomBytes(16).toString('hex');
    return `scrypt$${salt}$${crypto.scryptSync(pw, salt, 64).toString('hex')}`;
  };
  const checkPassword = (pw, stored) => {
    const [, salt, hash] = String(stored).split('$');
    if (!salt || !hash) return false;
    const a = crypto.scryptSync(String(pw), salt, 64);
    const b = Buffer.from(hash, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  };
  const getAccount = () => {
    const a = readJson(accountFile);
    return a.username && a.passwordHash && a.secret ? a : null;
  };
  const pwVersion = (acc) => crypto.createHash('sha256').update(acc.passwordHash).digest('hex').slice(0, 16);
  const b64url = (s) => Buffer.from(s).toString('base64url');
  const createToken = (acc) => {
    const payload = b64url(JSON.stringify({ u: acc.username, v: pwVersion(acc), exp: Math.floor(Date.now() / 1000) + TOKEN_TTL }));
    return `${payload}.${crypto.createHmac('sha256', acc.secret).update(payload).digest('hex')}`;
  };
  const verifyToken = (token, acc) => {
    if (!acc || !token || token.split('.').length !== 2) return false;
    const [payload, sig] = token.split('.');
    const expected = crypto.createHmac('sha256', acc.secret).update(payload).digest('hex');
    if (expected.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return false;
    try {
      const d = JSON.parse(Buffer.from(payload, 'base64url').toString());
      return d.exp > Date.now() / 1000 && d.v === pwVersion(acc) && d.u === acc.username;
    } catch {
      return false;
    }
  };
  const validatePassword = (pw) => {
    if (typeof pw !== 'string' || pw.length < 8) return 'Password must be at least 8 characters.';
    if (pw.length > 200) return 'Password is too long.';
    if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return 'Password must contain both letters and numbers.';
    return null;
  };

  const safeUrl = (v) => {
    v = String(v).trim();
    if (!v) return '';
    if (/^\/(?!\/)/.test(v) || /^https?:\/\//i.test(v)) return v;
    return '';
  };
  const sanitize = (value, key = '', depth = 0) => {
    if (depth > 12) return null;
    if (Array.isArray(value)) return value.slice(0, 200).map((v) => sanitize(v, key, depth + 1));
    if (value && typeof value === 'object') {
      const out = {};
      for (const [k, v] of Object.entries(value)) {
        if (!/^[A-Za-z0-9_.-]{1,80}$/.test(k)) continue;
        out[k] = sanitize(v, k, depth + 1);
      }
      return out;
    }
    if (typeof value === 'string') {
      const s = value.slice(0, 5000);
      return URL_KEYS.has(key) ? safeUrl(s) : s;
    }
    if (['number', 'boolean'].includes(typeof value) || value === null) return value;
    return null;
  };

  const readBody = (req, limit) =>
    new Promise((resolve, reject) => {
      const chunks = [];
      let size = 0;
      req.on('data', (c) => {
        size += c.length;
        if (size > limit) {
          reject(Object.assign(new Error('The data sent is too large.'), { status: 413 }));
          req.destroy();
        } else chunks.push(c);
      });
      req.on('end', () => resolve(Buffer.concat(chunks)));
      req.on('error', reject);
    });
  const readJsonBody = async (req, limit = MAX_CONTENT_BYTES + 4096) => {
    const buf = await readBody(req, limit);
    if (!buf.length) return {};
    try {
      const v = JSON.parse(buf.toString('utf8'));
      if (v && typeof v === 'object') return v;
    } catch {
      /* fall through */
    }
    throw Object.assign(new Error('Invalid request data.'), { status: 400 });
  };

  /** Minimal multipart/form-data parser (one file + text fields). */
  const parseMultipart = (buf, contentType) => {
    const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '');
    if (!m) return { fields: {}, file: null };
    const boundary = Buffer.from(`--${m[1] || m[2]}`);
    const fields = {};
    let file = null;
    let start = buf.indexOf(boundary);
    while (start !== -1) {
      const next = buf.indexOf(boundary, start + boundary.length);
      if (next === -1) break;
      const part = buf.subarray(start + boundary.length + 2, next - 2);
      const headerEnd = part.indexOf('\r\n\r\n');
      if (headerEnd !== -1) {
        const headers = part.subarray(0, headerEnd).toString('utf8');
        const body = part.subarray(headerEnd + 4);
        const name = /name="([^"]*)"/i.exec(headers)?.[1];
        const filename = /filename="([^"]*)"/i.exec(headers)?.[1];
        if (filename !== undefined) file = { name: filename, data: body };
        else if (name) fields[name] = body.toString('utf8');
      }
      start = next;
    }
    return { fields, file };
  };

  const sniffImage = (b) => {
    if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
    if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
    if (b.length > 12 && b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'webp';
    if (b.length > 6 && /^GIF8[79]a$/.test(b.subarray(0, 6).toString())) return 'gif';
    return null;
  };

  const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', pdf: 'application/pdf' };

  return async function cmsDevMiddleware(req, res, next) {
    const url = new URL(req.url, 'http://localhost');

    // Serve uploaded files
    if (url.pathname.startsWith('/uploads/') && req.method === 'GET') {
      const rel = decodeURIComponent(url.pathname.slice('/uploads/'.length));
      const file = path.resolve(uploadsDir, rel);
      if (!file.startsWith(uploadsDir + path.sep) || !fs.existsSync(file)) return next();
      const ext = path.extname(file).slice(1).toLowerCase();
      res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      fs.createReadStream(file).pipe(res);
      return;
    }

    if (url.pathname !== '/api/cms.php') return next();
    ensureDirs();

    const send = (status, data) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json; charset=UTF-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify(data));
    };
    const fail = (status, error) => send(status, { error });
    const requireDev = () => {
      if (!verifyDevToken(req.headers['x-dev-token'])) {
        fail(401, 'Developer session expired. Press Ctrl+Shift+D and enter the developer key again.');
        return false;
      }
      return true;
    };
    const requireAuth = () => {
      const acc = getAccount();
      if (!verifyToken(adminTokenFrom(req), acc)) {
        fail(401, 'Your session has expired. Please log in again.');
        return null;
      }
      return acc;
    };

    try {
      const action = url.searchParams.get('action') || '';
      const isPost = req.method === 'POST';

      switch (action) {
        case 'status':
          return send(200, { setupRequired: !getAccount(), setupEnabled: true });

        case 'content': {
          const features = getFeatures();
          const content = readJson(contentFile);
          const isAdmin = verifyToken(adminTokenFrom(req), getAccount());
          return send(200, { content: isAdmin ? content : publicContent(content, features), features });
        }

        case 'dev-login': {
          if (!isPost) return fail(405, 'Method not allowed.');
          const body = await readJsonBody(req, 4096);
          if (String(body.devKey || '') !== devKey) return fail(403, 'That developer key is not correct.');
          return send(200, { token: createDevToken(), features: getFeatures() });
        }

        case 'dev-verify':
          if (!requireDev()) return;
          return send(200, { ok: true, features: getFeatures(), storage: '.cms-dev (local)', php: 'n/a (local dev server)' });

        case 'save-features': {
          if (!isPost) return fail(405, 'Method not allowed.');
          if (!requireDev()) return;
          const body = await readJsonBody(req, 65536);
          const out = sanitizeFeatures(body.features);
          writeJson(featuresFile, out);
          return send(200, { ok: true, features: out });
        }

        case 'apply': {
          if (!isPost) return fail(405, 'Method not allowed.');
          const f = getFeatures();
          if (!moduleOnWebsite(f, 'careers', false) || !moduleOnWebsite(f, 'careers.applications', true)) {
            return fail(404, 'Applications are not open right now.');
          }
          const buf = await readBody(req, MAX_CV_BYTES + 512 * 1024);
          const { fields, file } = parseMultipart(buf, req.headers['content-type']);
          if (fields.website) return send(200, { ok: true });
          const clean = (v, max) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, max);
          const name = clean(fields.name, 100);
          const email = clean(fields.email, 160);
          const phone = clean(fields.phone, 30);
          const position = clean(fields.position, 120);
          const message = String(fields.message || '').trim().slice(0, 3000);
          if (name.length < 2) return fail(400, 'Please enter your full name.');
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, 'Please enter a valid email address.');
          if (phone.replace(/\D/g, '').length < 10) return fail(400, 'Please enter a valid phone number (at least 10 digits).');
          if (!position) return fail(400, 'Please choose the position you are applying for.');
          if (!fields.consent) return fail(400, 'Please agree to the privacy notice.');
          if (!file || !file.data.length) return fail(400, 'Please attach your CV (PDF or Word, up to 5 MB).');
          if (file.data.length > MAX_CV_BYTES) return fail(400, 'Your CV must be 5 MB or smaller.');
          const ext = sniffCv(file.data);
          if (!ext) return fail(400, 'Please upload your CV as a PDF or Word document.');
          const id = `${stamp().replace(/-/, '').slice(0, 8)}-${stamp().slice(9, 15)}-${crypto.randomBytes(4).toString('hex')}`;
          fs.writeFileSync(path.join(applicationsDir, 'cv', `${id}.${ext}`), file.data);
          const list = readJsonList(applicationsFile);
          list.unshift({
            id, name, email, phone, position, message, cvExt: ext,
            cvName: (file.name || `cv.${ext}`).replace(/[^A-Za-z0-9._\- ]+/g, '').slice(0, 120) || `cv.${ext}`,
            cvSize: file.data.length, status: 'new', submittedAt: new Date().toISOString(),
          });
          writeJson(applicationsFile, list);
          return send(200, { ok: true });
        }

        case 'applications':
          if (!requireAuth()) return;
          return send(200, { applications: readJsonList(applicationsFile) });

        case 'application-cv': {
          if (!requireAuth()) return;
          const id = url.searchParams.get('id') || '';
          const app = /^[0-9]{8}-[0-9]{6}-[0-9a-f]{8}$/.test(id) && readJsonList(applicationsFile).find((a) => a.id === id);
          if (!app) return fail(404, 'Application not found.');
          const file = path.join(applicationsDir, 'cv', `${id}.${app.cvExt}`);
          if (!fs.existsSync(file)) return fail(404, 'The CV file is missing.');
          const types = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
          res.setHeader('Content-Type', types[app.cvExt] || 'application/octet-stream');
          res.setHeader('Content-Disposition', `attachment; filename="${String(app.cvName).replace(/["\r\n]/g, '')}"`);
          fs.createReadStream(file).pipe(res);
          return;
        }

        case 'application-update':
        case 'application-delete': {
          if (!isPost) return fail(405, 'Method not allowed.');
          if (!requireAuth()) return;
          const body = await readJsonBody(req, 4096);
          const list = readJsonList(applicationsFile);
          const i = list.findIndex((a) => a.id === body.id);
          if (i === -1) return fail(404, 'Application not found.');
          if (action === 'application-delete') {
            const f = path.join(applicationsDir, 'cv', `${list[i].id}.${list[i].cvExt}`);
            if (fs.existsSync(f)) fs.unlinkSync(f);
            list.splice(i, 1);
          } else {
            if (!['new', 'reviewed', 'shortlisted', 'rejected'].includes(body.status)) return fail(400, 'Unknown status.');
            list[i].status = body.status;
          }
          writeJson(applicationsFile, list);
          return send(200, { ok: true });
        }


        case 'setup': {
          if (!isPost) return fail(405, 'Method not allowed.');
          if (getAccount()) return fail(409, 'The admin account already exists. Please log in.');
          const body = await readJsonBody(req, 8192);
          if (body.setupKey !== setupKey) return fail(403, 'The setup key is not correct.');
          const username = String(body.username || '').trim();
          if (!/^[A-Za-z0-9_.@-]{3,60}$/.test(username)) return fail(400, 'Username must be 3–60 characters (letters, numbers, . _ - @).');
          const err = validatePassword(body.password);
          if (err) return fail(400, err);
          const acc = { username, passwordHash: hashPassword(body.password), secret: crypto.randomBytes(32).toString('hex'), createdAt: new Date().toISOString() };
          writeJson(accountFile, acc);
          return send(200, { token: createToken(acc), username });
        }

        case 'login': {
          if (!isPost) return fail(405, 'Method not allowed.');
          const acc = getAccount();
          if (!acc) return fail(409, 'No admin account exists yet. Please complete the first-time setup.');
          const body = await readJsonBody(req, 8192);
          const ok =
            String(body.username || '').trim().toLowerCase() === acc.username.toLowerCase() &&
            checkPassword(body.password || '', acc.passwordHash);
          if (!ok) return fail(401, 'Incorrect username or password.');
          return send(200, { token: createToken(acc), username: acc.username });
        }

        case 'verify': {
          const acc = requireAuth();
          if (acc) send(200, { ok: true, username: acc.username });
          return;
        }

        case 'logout':
          return send(200, { ok: true });

        case 'save': {
          if (!isPost) return fail(405, 'Method not allowed.');
          if (!requireAuth()) return;
          const body = await readJsonBody(req);
          if (!body.content || typeof body.content !== 'object') return fail(400, 'Missing content.');
          const clean = sanitize(body.content);
          if (fs.existsSync(contentFile)) {
            fs.copyFileSync(contentFile, path.join(dataDir, 'backups', `site-content-${stamp()}.json`));
          }
          writeJson(contentFile, clean);
          return send(200, { ok: true, content: clean, savedAt: new Date().toISOString() });
        }

        case 'upload': {
          if (!isPost) return fail(405, 'Method not allowed.');
          if (!requireAuth()) return;
          const buf = await readBody(req, MAX_PDF_BYTES + 1024 * 1024);
          const { fields, file } = parseMultipart(buf, req.headers['content-type']);
          if (!file || !file.data.length) return fail(400, 'No file received.');
          const kind = fields.kind === 'pdf' ? 'pdf' : 'image';
          let name;
          let publicPath;
          if (kind === 'image') {
            const ext = sniffImage(file.data);
            if (!ext) return fail(400, 'Please upload a JPG, PNG, WEBP or GIF image.');
            if (file.data.length > MAX_IMAGE_BYTES) return fail(400, 'Images must be 10 MB or smaller.');
            name = `${stamp()}-${crypto.randomBytes(5).toString('hex')}.${ext}`;
            fs.writeFileSync(path.join(uploadsDir, 'images', name), file.data);
            publicPath = `/uploads/images/${name}`;
          } else {
            if (file.data.subarray(0, 5).toString() !== '%PDF-') return fail(400, 'Please upload a PDF file.');
            if (file.data.length > MAX_PDF_BYTES) return fail(400, 'The brochure must be 25 MB or smaller.');
            const baseName = path.parse(file.name).name.replace(/[^A-Za-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'brochure';
            name = `${baseName.slice(0, 60)}-${crypto.randomBytes(3).toString('hex')}.pdf`;
            fs.writeFileSync(path.join(uploadsDir, 'brochure', name), file.data);
            publicPath = `/uploads/brochure/${name}`;
          }
          return send(200, { ok: true, url: publicPath, fileName: kind === 'pdf' ? file.name : name, size: file.data.length });
        }

        case 'delete-file': {
          if (!isPost) return fail(405, 'Method not allowed.');
          if (!requireAuth()) return;
          const body = await readJsonBody(req, 4096);
          const u = String(body.url || '');
          if (/^\/uploads\/(images|brochure)\/[A-Za-z0-9._-]+$/.test(u)) {
            const file = path.resolve(uploadsDir, u.slice('/uploads/'.length));
            if (file.startsWith(uploadsDir + path.sep) && fs.existsSync(file)) fs.unlinkSync(file);
          }
          return send(200, { ok: true });
        }

        case 'change-password': {
          if (!isPost) return fail(405, 'Method not allowed.');
          const acc = requireAuth();
          if (!acc) return;
          const body = await readJsonBody(req, 8192);
          if (!checkPassword(body.currentPassword || '', acc.passwordHash)) return fail(403, 'Your current password is not correct.');
          const err = validatePassword(body.newPassword);
          if (err) return fail(400, err);
          acc.passwordHash = hashPassword(body.newPassword);
          acc.passwordChangedAt = new Date().toISOString();
          writeJson(accountFile, acc);
          return send(200, { ok: true, token: createToken(acc) });
        }

        default:
          return fail(404, 'Unknown action.');
      }
    } catch (err) {
      if (!err.status) console.error('[admin dev server]', err);
      return fail(err.status || 500, err.status ? err.message : `Local server error: ${err.message}`);
    }
  };
}
