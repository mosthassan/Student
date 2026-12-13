import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { getGlobalAiConfig } from './api/_globalConfig.ts';
import { handleAdminConfig } from './api/admin-config.ts';
import { handleGenerateLesson } from './api/generate-lesson.ts';
import { handleSharedLessons } from './api/shared-lessons.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '16mb' }));

app.get('/api/health', async (_req, res) => {
  const cfg = await getGlobalAiConfig();
  res.json({
    ok: true,
    hasApiKey: Boolean(cfg.apiKey),
    source: cfg.source,
    preferredModel: cfg.preferredModel || 'gemini-3.5-flash-lite',
  });
});

app.post('/api/admin-config', async (req, res) => {
  await handleAdminConfig(req, res);
});

app.get('/api/shared-lessons', async (req, res) => {
  await handleSharedLessons(req, res);
});

app.post('/api/shared-lessons', async (req, res) => {
  await handleSharedLessons(req, res);
});

app.post('/api/generate-lesson', async (req, res) => {
  await handleGenerateLesson(req, res);
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Shatir PWA server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
