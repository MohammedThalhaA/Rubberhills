import fs from 'fs';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import sendEmailHandler from './api/send-email.js';
import { createCmsDevMiddleware } from './dev/cmsDevServer.js';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  Object.assign(process.env, env);

  // Vercel sets VERCEL=1 while building. There the admin API is api/cms.js;
  // on GoDaddy (and in npm run dev) it is /api/cms.php.
  const onVercel = Boolean(process.env.VERCEL);

  return {
    define: {
      __CMS_ENDPOINT__: JSON.stringify(onVercel ? '/api/cms' : '/api/cms.php'),
    },
    plugins: [
      react(),
      {
        name: 'api-dev-server-middleware',
        configureServer(server) {
          // Local stand-in for public/api/cms.php (admin panel API + /uploads)
          server.middlewares.use(createCmsDevMiddleware(process.cwd()));

          server.middlewares.use(async (req, res, next) => {
            if (req.url === '/api/send-email' && req.method === 'POST') {
              try {
                await sendEmailHandler(req, res);
              } catch (err) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: err.message }));
              }
              return;
            }
            next();
          });
        },
      },
      {
        // Vercel can't run PHP and would publish these files as readable text
        name: 'remove-php-on-vercel',
        apply: 'build',
        closeBundle() {
          if (!onVercel) return;
          fs.rmSync(path.resolve('dist/api'), { recursive: true, force: true });
          fs.rmSync(path.resolve('dist/.htaccess'), { force: true });
        },
      },
    ],
  };
});
