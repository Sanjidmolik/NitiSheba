import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { initializeDatabase } from './server/common/db.ts';
import { createApiRouter } from './server/app.ts';

dotenv.config();

async function startServer() {
  initializeDatabase();

  const app = express();
  const httpServer = http.createServer(app);
  const port = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  // Baseline security headers (Section 9)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use('/api', createApiRouter());

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !hmrDisabled,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      try {
        const url = req.originalUrl;
        const templatePath = path.resolve(process.cwd(), 'index.html');
        let html = fs.readFileSync(templatePath, 'utf-8');
        html = await vite.transformIndexHtml(url, html);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        next(err);
      }
    });
  }

  // Global safe JSON error handler (never expose internal stack traces)
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    console.error('[NitiSheba Server Error]', err);
    if (res.headersSent) return;
    if (req.originalUrl.startsWith('/api')) {
      res.status(500).json({ error: 'An unexpected server error occurred.' });
    } else {
      res.status(500).send('An unexpected server error occurred.');
    }
  });

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`NitiSheba server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NitiSheba server:', err);
  process.exit(1);
});
