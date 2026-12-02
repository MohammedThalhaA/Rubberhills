/**
 * Admin / CMS API on Vercel (Vercel cannot run public/api/cms.php).
 *
 * Needs in the Vercel project:
 *   - a Postgres (Neon) database connected to the project (Storage tab)
 *   - environment variables ADMIN_SETUP_KEY and DEV_ACCESS_KEY (8+ characters)
 * See ADMIN_GUIDE.md → "Setup on Vercel".
 */
import { createCmsHandler } from '../server/cmsCore.js';
import { createPostgresStorage, databaseUrl } from '../server/postgresStorage.js';

const url = databaseUrl(process.env);

const handler =
  url &&
  createCmsHandler({
    storage: createPostgresStorage(url),
    setupKey: (process.env.ADMIN_SETUP_KEY || '').trim(),
    devKey: (process.env.DEV_ACCESS_KEY || '').trim(),
    publicCacheSeconds: 15,
    storageLabel: 'Postgres database',
    runtimeLabel: `Node ${process.versions.node} (Vercel)`,
    keysHelp: 'Vercel → Project Settings → Environment Variables',
  });

const reply = (status, data) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

async function handle(request) {
  if (handler) return handler(request);
  // Database not connected yet: the website keeps working with its built-in content
  if (new URL(request.url).searchParams.get('action') === 'content') return reply(200, { content: {}, features: {} });
  return reply(503, {
    error: 'The admin database is not connected to this project yet. In Vercel, open Storage, choose your database and press Connect Project, then redeploy.',
  });
}

export const GET = handle;
export const POST = handle;
