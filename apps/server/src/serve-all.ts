import './env.js';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachApiRoutes, createApiApp } from './app.js';
import { startPipelineScheduler } from './pipeline/scheduler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '../../..');

const webDist = path.join(repoRoot, 'apps/web/dist');
const adminDist = path.join(repoRoot, 'apps/admin/dist');

const API_PORT = Number(process.env.PORT || 4000);
const WEB_PORT = Number(process.env.WEB_PORT || 5173);
const ADMIN_PORT = Number(process.env.ADMIN_PORT || 5174);

function createSpaApp(distDir: string, label: string): express.Express {
  const app = express();
  attachApiRoutes(app);

  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir, { index: 'index.html' }));
    // Express 5 catch-all fallback for client-side SPA routes
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.status(503).send(`${label} dist not found. Please run "npm run build" first.`);
    });
  }
  return app;
}

const apiApp = createApiApp();
startPipelineScheduler();
const webApp = createSpaApp(webDist, 'Diulire.AI Web');
const adminApp = createSpaApp(adminDist, 'Diulire.AI Admin');

apiApp.listen(API_PORT, '0.0.0.0', () => {
  console.log(`[Diulire.AI] API Server listening on http://0.0.0.0:${API_PORT}`);
});

webApp.listen(WEB_PORT, '0.0.0.0', () => {
  console.log(`[Diulire.AI] Web Frontend listening on http://0.0.0.0:${WEB_PORT}`);
});

adminApp.listen(ADMIN_PORT, '0.0.0.0', () => {
  console.log(`[Diulire.AI] Admin Console listening on http://0.0.0.0:${ADMIN_PORT}`);
});
