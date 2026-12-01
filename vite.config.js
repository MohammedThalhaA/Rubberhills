import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import sendEmailHandler from './api/send-email.js';
import { createCmsDevMiddleware } from './dev/cmsDevServer.js';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  Object.assign(process.env, env);

  return {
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
    ],
  };
});
