/**
 * Admin / CMS API on Vercel (Vercel cannot run public/api/cms.php).
 *
 * Needs in the Vercel project:
 *   - a Blob store with PRIVATE access connected to the project (Storage tab)
 *   - environment variables ADMIN_SETUP_KEY and DEV_ACCESS_KEY (8+ characters)
 * See ADMIN_GUIDE.md → "Setup on Vercel".
 */
import { createCmsHandler } from '../server/cmsCore.js';
import { createBlobStorage, isBlobConfigured } from '../server/blobStorage.js';

const handler = createCmsHandler({
  storage: createBlobStorage(),
  setupKey: (process.env.ADMIN_SETUP_KEY || '').trim(),
  devKey: (process.env.DEV_ACCESS_KEY || '').trim(),
  publicCacheSeconds: 15,
  storageLabel: 'Vercel Blob (private)',
  runtimeLabel: `Node ${process.versions.node} (Vercel)`,
  keysHelp: 'Vercel → Project Settings → Environment Variables',
});

const reply = (status, data) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

async function handle(request) {
  if (isBlobConfigured(process.env)) return handler(request);
  // Storage not connected yet: the website keeps working with its built-in content
  if (new URL(request.url).searchParams.get('action') === 'content') return reply(200, { content: {}, features: {} });
  return reply(503, {
    error: 'The admin storage is not connected yet. In Vercel, open this project → Storage, create a Blob store with Private access, connect it, then redeploy.',
  });
}

export const GET = handle;
export const POST = handle;
