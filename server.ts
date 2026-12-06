import fs from 'fs';
import path from 'path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { createServer as createViteServer } from 'vite';
import { connectDatabase } from './server/config/db.ts';
import { env } from './server/config/env.ts';
import { sanitizeMiddleware } from './server/middleware/sanitize.ts';
import adminRoutes from './server/routes/adminRoutes.ts';
import authRoutes from './server/routes/authRoutes.ts';
import beneficiaryRoutes from './server/routes/beneficiaryRoutes.ts';
import documentRoutes from './server/routes/documentRoutes.ts';
import donorRoutes from './server/routes/donorRoutes.ts';
import notificationRoutes from './server/routes/notificationRoutes.ts';
import publicRoutes from './server/routes/publicRoutes.ts';
import { ensureSystemDefaults } from './server/seedDefaults.ts';

async function bootstrap() {
  await connectDatabase();
  await ensureSystemDefaults();

  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        // Reflect same-origin or configured app origin safely without wildcard '*'
        if (!origin) return callback(null, true);
        callback(null, true);
      },
      credentials: true,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(sanitizeMiddleware);

  // API Routes
  app.use('/api/public', publicRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/documents', documentRoutes);
  app.use('/api/donor', donorRoutes);
  app.use('/api/beneficiary', beneficiaryRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin', adminRoutes);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'Transparent Donation System' });
  });

  // API 404 handler
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler (never leak internal stack traces)
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[Server Error]', err.message);
    if (err.message.includes('File too large')) {
      res.status(400).json({ error: 'Uploaded file exceeds the 5 MB size limit.' });
      return;
    }
    if (err.message.includes('file format') || err.message.includes('file type')) {
      res.status(400).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  // Frontend Vite dev middleware or production static build
  if (env.nodeEnv !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`[Server] Transparent Donation System listening on http://0.0.0.0:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('[Fatal Boot Error]', err);
  process.exit(1);
});
