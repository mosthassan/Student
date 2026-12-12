import { getGlobalAiConfig } from './_globalConfig.js';
import type { ApiRequestLike, ApiResponseLike } from './generate-lesson.js';

export default async function handler(_req: ApiRequestLike, res: ApiResponseLike): Promise<void> {
  const cfg = await getGlobalAiConfig();
  const hasApiKey = Boolean(cfg.apiKey);

  res.status(200).json({
    ok: true,
    hasApiKey,
    source: cfg.source,
    preferredModel: cfg.preferredModel || 'gemini-3.5-flash-lite',
  });
}
