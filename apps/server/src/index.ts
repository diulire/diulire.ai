import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seedDatabase } from './db/seed.js';
import { authRouter } from './routes/auth.js';
import { publicRouter } from './routes/public.js';
import { shelfRouter } from './routes/shelf.js';
import { adminRouter } from './routes/admin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

seedDatabase(false);

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));

// Static editorial images
app.use('/images', express.static(path.resolve(__dirname, '../public/images')));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'diulire-server', time: new Date().toISOString() });
});

app.use('/api/auth', authRouter);
app.use('/api/shelf', shelfRouter);
app.use('/api/admin', adminRouter);
app.use('/api', publicRouter);

// Root RSS shortcuts
app.get('/rss.xml', (req, res, next) => {
  req.url = '/rss.xml';
  publicRouter(req, res, next);
});
app.get('/podcast.xml', (req, res, next) => {
  req.url = '/podcast.xml';
  publicRouter(req, res, next);
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[Diulire.AI Server] Listening on http://localhost:${PORT}`);
});
