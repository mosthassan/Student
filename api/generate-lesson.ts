import {
  generateLessonLocallyInstant,
  generateLessonWithGeminiFast,
  type UploadedImage,
} from '../src/lib/lessonGenerator.js';
import { getGlobalAiConfig } from './_globalConfig.js';

export type { UploadedImage };

export interface GenerateLessonBody {
  subject: string;
  grade: number;
  lessonTitle?: string;
  sourceText?: string;
  images?: UploadedImage[];
  stageCount?: number;
  apiKey?: string;
  preferredModel?: string;
}

export interface ApiRequestLike {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
}

export interface ApiResponseLike {
  status: (code: number) => ApiResponseLike;
  json: (body: unknown) => unknown;
  setHeader?: (name: string, value: string) => unknown;
  end?: () => unknown;
}

export const config = {
  maxDuration: 60,
  api: {
    bodyParser: {
      sizeLimit: '16mb',
    },
  },
};

function parseBody(rawBody: unknown): GenerateLessonBody {
  if (!rawBody) return {} as GenerateLessonBody;
  if (typeof rawBody === 'string') {
    try {
      return JSON.parse(rawBody) as GenerateLessonBody;
    } catch {
      return {} as GenerateLessonBody;
    }
  }
  return rawBody as GenerateLessonBody;
}

function getHeaderKey(headers?: Record<string, string | string[] | undefined>): string | null {
  if (!headers) return null;
  const val = headers['x-gemini-api-key'] || headers['X-Gemini-Api-Key'];
  const str = Array.isArray(val) ? val[0] : val;
  const trimmed = (str || '').trim();
  return trimmed && trimmed !== 'MY_GEMINI_API_KEY' ? trimmed : null;
}

export async function handleGenerateLesson(
  req: ApiRequestLike,
  res: ApiResponseLike,
): Promise<void> {
  res.setHeader?.('Access-Control-Allow-Origin', '*');
  res.setHeader?.('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader?.('Access-Control-Allow-Headers', 'Content-Type, X-Gemini-Api-Key');

  if (req.method === 'OPTIONS') {
    res.status(200).end?.();
    return;
  }

  if (req.method && req.method !== 'POST') {
    res.status(405).json({ error: 'الطريقة غير مسموحة. استخدم POST.' });
    return;
  }

  try {
    const body = parseBody(req.body);
    const subject = (body.subject || '').trim();
    const grade = Number(body.grade);
    const lessonTitle = (body.lessonTitle || '').trim();
    const sourceText = (body.sourceText || '').trim();
    const images = Array.isArray(body.images) ? body.images.slice(0, 4) : [];

    if (!subject || !grade || grade < 2 || grade > 5) {
      res.status(400).json({ error: 'يرجى تحديد المادة والصف الدراسي (من الثاني إلى الخامس الابتدائي).' });
      return;
    }

    if (!sourceText && images.length === 0) {
      res.status(400).json({ error: 'يرجى لصق نص الدرس أو رفع صورة لصفحة الكتاب أو ورقة المراجعة.' });
      return;
    }

    const globalCfg = await getGlobalAiConfig();
    const clientProvidedKey = (body.apiKey || '').trim() || getHeaderKey(req.headers);
    const apiKey = globalCfg.apiKey || clientProvidedKey;

    if (!apiKey) {
      if (sourceText && images.length === 0) {
        const localLesson = generateLessonLocallyInstant({
          subject,
          grade,
          lessonTitle,
          sourceText,
          stageCount: body.stageCount,
        });
        res.status(200).json({
          lesson: localLesson,
          modelUsed: 'محرك شاطر الذكي السريع',
        });
        return;
      }

      res.status(503).json({
        code: 'MISSING_API_KEY',
        error:
          'لم يقم مدير الموقع بتفعيل مفتاح قراءة الصور بعد. يرجى لصق نص الدرس مباشرة أو التواصل مع مدير الموقع.',
      });
      return;
    }

    const preferredModel = (
      body.preferredModel ||
      globalCfg.preferredModel ||
      ''
    ).trim();

    const { lesson, modelUsed } = await generateLessonWithGeminiFast({
      subject,
      grade,
      lessonTitle,
      sourceText,
      images,
      stageCount: body.stageCount,
      apiKey,
      preferredModel,
    });

    res.status(200).json({
      lesson,
      modelUsed,
    });
  } catch (err: unknown) {
    console.error('Gemini lesson generation error:', err);
    const message = String((err as { message?: string })?.message || '');
    const status = (err as { status?: number })?.status;

    if (
      status === 401 ||
      status === 403 ||
      message.includes('API_KEY_INVALID') ||
      message.includes('API key not valid') ||
      message.includes('API_KEY') ||
      message.includes('API key')
    ) {
      res.status(status || 401).json({
        code: 'INVALID_API_KEY',
        error: 'مفتاح الذكاء الاصطناعي العام في الخادم يحتاج إلى تحديث من مدير الموقع.',
        detail: message.slice(0, 240),
      });
      return;
    }
    if (status === 429 || message.includes('RESOURCE_EXHAUSTED') || message.includes('quota')) {
      res.status(429).json({
        code: 'QUOTA_EXCEEDED',
        error: 'الوكيل الذكي مزدحم حالياً، انتظر ثواني قليلة ثم أعد المحاولة.',
        detail: message.slice(0, 240),
      });
      return;
    }
    res.status(500).json({
      code: 'GENERATION_FAILED',
      error: message.startsWith('تعذر')
        ? message
        : 'حدث خطأ أثناء توليد حزمة المراجعة من الذكاء الاصطناعي. يرجى المحاولة مرة أخرى.',
      detail: message.slice(0, 240),
    });
  }
}

export default async function handler(req: ApiRequestLike, res: ApiResponseLike): Promise<void> {
  await handleGenerateLesson(req, res);
}
