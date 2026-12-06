import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  createAudio,
  createPhoto,
  createVideo,
  formatGeminiError,
  transcribeVoiceFile,
  type UploadedMediaFile,
} from './server/geminiService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '50mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 60 * 1024 * 1024, // 60 MB max per file
    files: 8,
  },
});

const mediaUploadFields = upload.fields([
  { name: 'photos', maxCount: 6 },
  { name: 'video', maxCount: 1 },
  { name: 'voice', maxCount: 1 },
]);

function toMediaFile(file: Express.Multer.File): UploadedMediaFile {
  return {
    buffer: file.buffer,
    mimeType: file.mimetype || 'application/octet-stream',
    originalName: file.originalname || 'upload',
  };
}

function extractUploads(req: express.Request): {
  photos: UploadedMediaFile[];
  video?: UploadedMediaFile;
  voice?: UploadedMediaFile;
} {
  const files = (req.files || {}) as Record<string, Express.Multer.File[]>;
  const photos = (files.photos || []).map(toMediaFile);
  const video = files.video?.[0] ? toMediaFile(files.video[0]) : undefined;
  const voice = files.voice?.[0] ? toMediaFile(files.voice[0]) : undefined;
  return { photos, video, voice };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/transcribe', upload.single('voice'), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No audio file was provided for transcription.' });
      return;
    }
    const transcript = await transcribeVoiceFile(toMediaFile(req.file));
    res.json({ transcript });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/create/photo', mediaUploadFields, async (req, res) => {
  try {
    const { photos, video, voice } = extractUploads(req);
    const result = await createPhoto({
      prompt: String(req.body.prompt || ''),
      aspectRatio: String(req.body.aspectRatio || '4:3'),
      quality: req.body.quality === 'ultra' ? 'ultra' : 'fast',
      imageSize: req.body.imageSize === '4K' ? '4K' : req.body.imageSize === '2K' ? '2K' : '1K',
      photos,
      video,
      voice,
    });
    res.json(result);
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/create/video', mediaUploadFields, async (req, res) => {
  try {
    req.setTimeout(320000);
    res.setTimeout(320000);

    const { photos, video, voice } = extractUploads(req);
    const action =
      req.body.action === 'edit' ? 'edit' : req.body.action === 'extend' ? 'extend' : 'create';
    const result = await createVideo({
      prompt: String(req.body.prompt || ''),
      action,
      aspectRatio: req.body.aspectRatio === '9:16' ? '9:16' : '16:9',
      duration: String(req.body.duration || '10s'),
      resolution: req.body.resolution === '1080p' ? '1080p' : '720p',
      previousInteractionId: req.body.previousInteractionId
        ? String(req.body.previousInteractionId)
        : undefined,
      photos,
      video,
      voice,
    });
    res.json(result);
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/create/audio', mediaUploadFields, async (req, res) => {
  try {
    const { photos, video, voice } = extractUploads(req);
    const result = await createAudio({
      subtype: req.body.subtype === 'voiceover' ? 'voiceover' : 'music',
      prompt: String(req.body.prompt || ''),
      musicLength: req.body.musicLength === 'full' ? 'full' : 'clip',
      voiceMode: req.body.voiceMode === 'dialogue' ? 'dialogue' : 'single',
      voiceName: String(req.body.voiceName || 'Kore'),
      speakerTwoVoice: String(req.body.speakerTwoVoice || 'Puck'),
      voiceStyle: String(req.body.voiceStyle || ''),
      photos,
      video,
      voice,
    });
    res.json(result);
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Multer & API error handler
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({ error: `Upload error: ${err.message}` });
      return;
    }
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
);

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Atelier Libre server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
