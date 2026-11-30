// backend/src/server.ts
import dotenv from 'dotenv';
import path from 'path';
// Load backend/.env whether the server is started from backend/ or the repo
// root (src/ and dist/ are both one level below backend/). On Heroku there's
// no .env file and config vars are used instead.
dotenv.config({ path: path.join(__dirname, '../.env') });
import express, { NextFunction, Request, Response } from 'express';
import compression from 'compression';
import fs from 'fs';
import { Server } from 'http';
import { createRoutes } from './routes';
import { rateLimit } from './utilities';

const PORT = Number(process.env.PORT || 8080);

async function main() {
  const app = express();
  // Heroku's router sits in front of the app; trust it so req.ip is the client's address.
  app.set('trust proxy', 1);
  // gzip responses: the frontend bundle shrinks ~4x and forecast JSON ~10x.
  app.use(compression());
  // No CORS: the frontend is served from this same origin, so other sites'
  // pages can't read the API's responses.
  app.use(express.json({ limit: '1mb' }));

  // --- Health endpoint ---
  app.get('/healthz', (_req, res) => res.json({ ok: true }));

  // --- API routes ---
  // Each forecast request costs several Weather API calls; cap them per client.
  app.use('/api/', rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }));
  createRoutes(app); // mounts under /api/v1

  // --- Dynamic env-config.json endpoint ---
  app.get('/env-config.json', (_req, res) => {
    res.json({
      BACKEND_URL: process.env.BACKEND_URL ?? '',
      GOOGLE_MAPS_API_KEY: process.env.GOOGLE_MAPS_API_KEY ?? '',
    });
  });

  // --- Static frontend serving ---
  const publicDir = path.join(__dirname, '../public');
  const fallbackDist = path.join(__dirname, '../../frontend/dist');
  const clientDir = fs.existsSync(publicDir) ? publicDir : fallbackDist;

  if (fs.existsSync(clientDir)) {
    app.use(express.static(clientDir));

    app.get(/^(?!(?:\/api\/|\/healthz$|\/env-config\.json$)).*/, (req, res, next) => {
      // Only treat as SPA route if the client accepts HTML.
      if (req.method === 'GET' && req.accepts('html')) {
        return res.sendFile(path.join(clientDir, 'index.html'));
      }
      return next();
    });
    
    // Catch-all: serve index.html for all non-API, non-health, non-env requests
    app.get(/^(?!(?:\/api\/|\/healthz$|\/env-config\.json$)).*/, (req, res) => {
      res.sendFile(path.join(clientDir, 'index.html'));
    });
  } else {
    console.warn(
      `[WARN] No frontend build found at ${clientDir}. "/" will not serve the app until you build.`
    );
  }

  // --- Central error handler ---
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = Number(err?.statusCode || err?.status || 500);
    const message =
      typeof err?.message === 'string' ? err.message : 'Internal Server Error';
    // Log only the message and stack, never the whole error object: library
    // errors (e.g. axios) carry request config that can include secrets.
    if (status >= 500) console.error('[ERROR]', status, err?.stack ?? message);
    res.status(status).json({ error: message });
  });

  // --- Start server ---
  const server: Server = app.listen(PORT, () => {
    console.log(`✅ API listening on http://localhost:${PORT}`);
    if (fs.existsSync(clientDir)) {
      console.log(`✅ Frontend served from: ${clientDir}`);
      console.log(`➡  Open http://localhost:${PORT} to view the app`);
    }
  });

  // --- Graceful shutdown ---
  const shutdown = (signal: string) => {
    console.log(`\n${signal} received: closing server...`);
    server.close(() => {
      console.log('HTTP server closed.');
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('❌ Failed to start server', err);
  process.exit(1);
});
