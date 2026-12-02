/**
 * Local admin API for `npm run dev`.
 *
 * Runs the same code as the live Vercel API (server/cmsCore.js), but keeps its
 * data in RubberHills/.cms-dev/ (git-ignored) instead of Vercel Blob.
 *
 * Local setup key: the ADMIN_SETUP_KEY value from .env, or "rubberhills-dev".
 * Local developer key (Ctrl+Shift+D): DEV_ACCESS_KEY from .env, or "rubberhills-devmode".
 */
import fs from 'fs';
import path from 'path';
import { createCmsHandler } from '../server/cmsCore.js';

const MAX_BODY = 30 * 1024 * 1024;

function createDiskStorage(base) {
  const fileFor = (key) => {
    const file = path.resolve(base, key);
    if (!file.startsWith(base + path.sep)) throw new Error(`Bad storage key: ${key}`);
    return file;
  };
  const read = (key) => {
    try {
      return fs.readFileSync(fileFor(key));
    } catch (err) {
      if (err.code === 'ENOENT') return null;
      throw err;
    }
  };
  const write = (key, data, flag = 'w') => {
    const file = fileFor(key);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, data, { flag });
  };
  return {
    async readJson(key) {
      const data = read(key);
      return data ? JSON.parse(data.toString('utf8')) : null;
    },
    async writeJson(key, value, { create = false } = {}) {
      write(key, JSON.stringify(value, null, 2), create ? 'wx' : 'w');
    },
    async putFile(key, buffer) {
      write(key, buffer);
    },
    async getFile(key) {
      const data = read(key);
      return data ? { body: data, size: data.length } : null;
    },
    async remove(key) {
      fs.rmSync(fileFor(key), { force: true });
    },
    async list(prefix) {
      const dir = fileFor(prefix);
      if (!fs.existsSync(dir)) return [];
      return fs
        .readdirSync(dir, { withFileTypes: true, recursive: true })
        .filter((e) => e.isFile())
        .map((e) => path.relative(base, path.join(e.parentPath, e.name)).split(path.sep).join('/'));
    },
  };
}

async function toWebRequest(req) {
  let body;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const chunks = [];
    let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > MAX_BODY) return null;
      chunks.push(c);
    }
    body = Buffer.concat(chunks);
  }
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
  return new Request(new URL(req.url, 'http://localhost'), { method: req.method, headers, body });
}

export function createCmsDevMiddleware(projectRoot) {
  const handle = createCmsHandler({
    storage: createDiskStorage(path.join(projectRoot, '.cms-dev')),
    setupKey: process.env.ADMIN_SETUP_KEY || 'rubberhills-dev',
    devKey: process.env.DEV_ACCESS_KEY || 'rubberhills-devmode',
    rateLimit: process.env.CMS_RATE_LIMIT === '1', // off locally, so testing never locks you out
    storageLabel: '.cms-dev (local)',
    runtimeLabel: `Node ${process.versions.node} (local)`,
    keysHelp: 'the .env file',
  });

  return async function cmsDevMiddleware(req, res, next) {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (pathname !== '/api/cms.php' && !pathname.startsWith('/uploads/')) return next();
    try {
      const request = await toWebRequest(req);
      const response = request ? await handle(request) : Response.json({ error: 'The file is too large.' }, { status: 413 });
      res.statusCode = response.status;
      response.headers.forEach((v, k) => res.setHeader(k, v));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch (err) {
      next(err);
    }
  };
}
