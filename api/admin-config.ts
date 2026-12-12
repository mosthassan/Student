import {
  getExpectedAdminPasscode,
  getGlobalAiConfig,
  maskApiKey,
  saveGlobalAiConfig,
  syncKeyToVercelEnv,
} from './_globalConfig.js';
import type { ApiRequestLike, ApiResponseLike } from './generate-lesson.js';

interface AdminRequestBody {
  adminPasscode?: string;
  action?: 'status' | 'save' | 'test';
  apiKey?: string;
  preferredModel?: string;
  vercelToken?: string;
  vercelProject?: string;
  vercelTeamId?: string;
}

function parseBody(raw: unknown): AdminRequestBody {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as AdminRequestBody;
    } catch {
      return {};
    }
  }
  return raw as AdminRequestBody;
}

async function testGeminiApiKeyQuick(apiKey: string, modelName: string): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const model = modelName || 'gemini-3.5-flash-lite';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model,
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'قل كلمة جاهز فقط' }] }],
        generationConfig: {
          maxOutputTokens: 12,
          ...(model.includes('2.5') ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        },
      }),
    });

    const latencyMs = Date.now() - start;
    if (!res.ok) {
      const txt = await res.text();
      return {
        ok: false,
        latencyMs,
        error: `رفض الخادم المفتاح (${res.status}): ${txt.slice(0, 140)}`,
      };
    }
    return { ok: true, latencyMs };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : 'انتهت مهلة اختبار المفتاح.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function handleAdminConfig(
  req: ApiRequestLike,
  res: ApiResponseLike,
): Promise<void> {
  res.setHeader?.('Access-Control-Allow-Origin', '*');
  res.setHeader?.('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader?.('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(200).end?.();
    return;
  }

  if (req.method && req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const body = parseBody(req.body);
  const providedPass = (body.adminPasscode || '').trim();
  const expectedPass = getExpectedAdminPasscode();

  if (!providedPass || providedPass !== expectedPass) {
    res.status(401).json({
      ok: false,
      error: 'رمز دخول الأدمن غير صحيح.',
    });
    return;
  }

  const action = body.action || 'status';

  if (action === 'status') {
    const current = await getGlobalAiConfig();
    res.status(200).json({
      ok: true,
      hasApiKey: Boolean(current.apiKey),
      maskedKey: maskApiKey(current.apiKey),
      preferredModel: current.preferredModel,
      source: current.source,
      updatedAt: current.updatedAt,
      isVercel: Boolean(process.env.VERCEL),
      detectedVercelProject: process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || '',
    });
    return;
  }

  if (action === 'test') {
    const current = await getGlobalAiConfig();
    const keyToTest = (body.apiKey || '').trim() || current.apiKey;
    if (!keyToTest) {
      res.status(400).json({ ok: false, error: 'أدخل مفتاح Gemini API أولاً لاختباره.' });
      return;
    }
    const testResult = await testGeminiApiKeyQuick(
      keyToTest,
      (body.preferredModel || current.preferredModel || 'gemini-3.5-flash-lite').trim(),
    );
    res.status(testResult.ok ? 200 : 400).json({
      ok: testResult.ok,
      latencyMs: testResult.latencyMs,
      error: testResult.error,
    });
    return;
  }

  if (action === 'save') {
    const newKey = (body.apiKey || '').trim();
    const newModel = (body.preferredModel || '').trim();

    if (newKey) {
      const check = await testGeminiApiKeyQuick(newKey, newModel || 'gemini-3.5-flash-lite');
      if (!check.ok) {
        res.status(400).json({
          ok: false,
          error: `المفتاح المدخل لم ينجح في الاختبار الفوري: ${check.error || 'تأكد من صحة المفتاح'}`,
        });
        return;
      }
    }

    const saveStatus = await saveGlobalAiConfig({
      apiKey: newKey,
      preferredModel: newModel,
    });

    // Optional permanent Vercel Env Sync if Admin provided Vercel Token + Project Name (or configured in env)
    let vercelSyncResult: { ok: boolean; message: string } | null = null;
    const vToken = (body.vercelToken || process.env.VERCEL_ACCESS_TOKEN || '').trim();
    const vProject = (
      body.vercelProject ||
      process.env.VERCEL_PROJECT_ID ||
      'student'
    ).trim();
    const vTeam = (body.vercelTeamId || process.env.VERCEL_TEAM_ID || '').trim();

    if (vToken && vProject && newKey) {
      vercelSyncResult = await syncKeyToVercelEnv({
        vercelToken: vToken,
        projectIdOrName: vProject,
        teamId: vTeam || undefined,
        apiKey: newKey,
        preferredModel: newModel,
      });
    }

    const updated = await getGlobalAiConfig();
    res.status(200).json({
      ok: true,
      hasApiKey: Boolean(updated.apiKey),
      maskedKey: maskApiKey(updated.apiKey),
      preferredModel: updated.preferredModel,
      source: updated.source,
      saveStatus,
      vercelSyncResult,
    });
    return;
  }

  res.status(400).json({ ok: false, error: 'إجراء غير معروف.' });
}

export default async function handler(req: ApiRequestLike, res: ApiResponseLike): Promise<void> {
  await handleAdminConfig(req, res);
}
