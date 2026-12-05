import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const PORT = 3000;
const ROOT_DIR = process.cwd();
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');
const CONFIG_PATH = path.resolve(ROOT_DIR, 'firebase-applet-config.json');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

interface FirebaseClientConfig {
  apiKey?: string;
}

function getFirebaseApiKey(): string | null {
  try {
    if (!fs.existsSync(CONFIG_PATH)) return null;
    const raw = fs.readFileSync(CONFIG_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as FirebaseClientConfig;
    return parsed.apiKey || null;
  } catch {
    return null;
  }
}

async function verifyFirebaseToken(idToken: string): Promise<string | null> {
  const apiKey = getFirebaseApiKey();
  if (!apiKey) return null;
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as { users?: Array<{ localId?: string }> };
    return data.users?.[0]?.localId ?? null;
  } catch {
    return null;
  }
}

const MIME_TO_EXT: Record<string, { ext: string; mediaType: 'photo' | 'video' }> = {
  'image/jpeg': { ext: 'jpg', mediaType: 'photo' },
  'image/jpg': { ext: 'jpg', mediaType: 'photo' },
  'image/png': { ext: 'png', mediaType: 'photo' },
  'image/webp': { ext: 'webp', mediaType: 'photo' },
  'image/gif': { ext: 'gif', mediaType: 'photo' },
  'video/mp4': { ext: 'mp4', mediaType: 'video' },
  'video/webm': { ext: 'webm', mediaType: 'video' },
  'video/quicktime': { ext: 'mov', mediaType: 'video' },
};

async function startServer() {
  const app = express();

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

  app.post(
    '/api/media',
    express.raw({
      type: ['image/*', 'video/*'],
      limit: '25mb',
    }),
    async (req, res) => {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!token) {
        res.status(401).json({ error: 'Authentication required to upload media.' });
        return;
      }

      const uid = await verifyFirebaseToken(token);
      if (!uid) {
        res.status(401).json({ error: 'Invalid or expired authentication token.' });
        return;
      }

      const contentType = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      const spec = MIME_TO_EXT[contentType];
      if (!spec) {
        res.status(400).json({ error: 'Unsupported media format. Use JPG, PNG, WebP, GIF, MP4, WebM, or MOV.' });
        return;
      }

      const buffer = req.body as Buffer;
      if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
        res.status(400).json({ error: 'Empty media payload.' });
        return;
      }

      const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'user';
      const filename = `${safeUid}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${spec.ext}`;
      const targetPath = path.join(UPLOADS_DIR, filename);

      await fs.promises.writeFile(targetPath, buffer);

      res.status(201).json({
        url: `/uploads/${filename}`,
        mediaType: spec.mediaType,
        bytes: buffer.length,
      });
    }
  );

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VYBZ server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VYBZ server:', err);
  process.exit(1);
});
