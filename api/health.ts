import type { ApiRequestLike, ApiResponseLike } from './generate-lesson.js';

export default function handler(_req: ApiRequestLike, res: ApiResponseLike): void {
  const key = (
    process.env.GEMINI_API_KEY ||
    process.env.VERTEX_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.API_KEY ||
    process.env.VITE_GEMINI_API_KEY ||
    ''
  ).trim();

  const hasApiKey = Boolean(key && key !== 'MY_GEMINI_API_KEY');
  const keyMode = !hasApiKey
    ? 'missing'
    : key.startsWith('AQ.')
      ? 'ai_studio_auth_key'
      : 'ai_studio_legacy_key';

  res.status(200).json({ ok: true, hasApiKey, keyMode });
}
