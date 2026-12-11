import type { ApiRequestLike, ApiResponseLike } from './generate-lesson.js';

export default function handler(_req: ApiRequestLike, res: ApiResponseLike): void {
  const hasApiKey = Boolean(
    (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.API_KEY || '').trim(),
  );
  res.status(200).json({ ok: true, hasApiKey });
}
