import { getServerApiKey, type ApiRequestLike, type ApiResponseLike } from './generate-lesson';

export default function handler(_req: ApiRequestLike, res: ApiResponseLike): void {
  const key = getServerApiKey() || '';
  const hasApiKey = Boolean(key);
  const keyMode = !hasApiKey
    ? 'missing'
    : key.startsWith('AQ.')
      ? 'ai_studio_auth_key'
      : 'ai_studio_legacy_key';

  res.status(200).json({ ok: true, hasApiKey, keyMode });
}
