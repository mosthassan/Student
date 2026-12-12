import {
  generateLessonLocallyInstant,
  generateLessonWithGeminiFast,
  type GenerateLessonInput,
} from './lessonGenerator';
import type { Lesson } from '../types';

const LOCAL_KEY_STORAGE = 'shatir_parent_gemini_api_key_v1';
const LOCAL_MODEL_STORAGE = 'shatir_parent_gemini_model_v1';

export function getSavedParentApiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (window.localStorage.getItem(LOCAL_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function saveParentApiKey(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = key.trim();
    if (trimmed) {
      window.localStorage.setItem(LOCAL_KEY_STORAGE, trimmed);
    } else {
      window.localStorage.removeItem(LOCAL_KEY_STORAGE);
    }
  } catch {
    // Ignore storage quota issues
  }
}

export function getSavedPreferredModel(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (window.localStorage.getItem(LOCAL_MODEL_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function savePreferredModel(model: string): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = model.trim();
    if (trimmed) {
      window.localStorage.setItem(LOCAL_MODEL_STORAGE, trimmed);
    } else {
      window.localStorage.removeItem(LOCAL_MODEL_STORAGE);
    }
  } catch {
    // Ignore storage issues
  }
}

export function getEnvClientApiKey(): string {
  try {
    const raw = (import.meta.env?.VITE_GEMINI_API_KEY as string | undefined) || '';
    const trimmed = raw.trim();
    return trimmed && trimmed !== 'MY_GEMINI_API_KEY' ? trimmed : '';
  } catch {
    return '';
  }
}

export async function checkServerAiHealth(): Promise<{
  reachable: boolean;
  hasServerApiKey: boolean;
}> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 2500);
    const res = await fetch('/api/health', { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) {
      return { reachable: false, hasServerApiKey: false };
    }
    const data = (await res.json()) as { ok?: boolean; hasApiKey?: boolean };
    return {
      reachable: Boolean(data?.ok),
      hasServerApiKey: Boolean(data?.hasApiKey),
    };
  } catch {
    return { reachable: false, hasServerApiKey: false };
  }
}

export interface ClientGenerateResult {
  lesson: Lesson;
  modelUsed?: string;
  via: 'browser' | 'server' | 'local';
}

export class AiGenerationError extends Error {
  code: 'MISSING_API_KEY' | 'INVALID_API_KEY' | 'QUOTA_EXCEEDED' | 'TIMEOUT' | 'ABORTED' | 'GENERIC';
  detail?: string;

  constructor(
    message: string,
    code: AiGenerationError['code'] = 'GENERIC',
    detail?: string,
  ) {
    super(message);
    this.name = 'AiGenerationError';
    this.code = code;
    this.detail = detail;
  }
}

export async function generateLessonSmart(
  input: Omit<GenerateLessonInput, 'apiKey' | 'preferredModel'> & {
    overrideApiKey?: string;
    overrideModel?: string;
    signal?: AbortSignal;
    forceLocal?: boolean;
  },
): Promise<ClientGenerateResult> {
  const sourceText = (input.sourceText || '').trim();
  const hasImages = Boolean(input.images && input.images.length > 0);

  // Instant Local Smart Mode (< 50ms) when requested explicitly
  if (input.forceLocal && sourceText) {
    const lesson = generateLessonLocallyInstant({
      subject: input.subject,
      grade: input.grade,
      lessonTitle: input.lessonTitle,
      sourceText,
      stageCount: input.stageCount,
    });
    return {
      lesson,
      modelUsed: 'محرك شاطر المحلي الفوري',
      via: 'local',
    };
  }

  const localApiKey =
    (input.overrideApiKey || '').trim() ||
    getSavedParentApiKey() ||
    getEnvClientApiKey();
  const preferredModel =
    (input.overrideModel || '').trim() || getSavedPreferredModel();

  // FAST PATH 1: Direct Browser -> Gemini REST API when a client key is available!
  // Totally bypasses localhost:3000 so a hung dev server or serverless cold-start NEVER blocks the parent!
  if (localApiKey) {
    try {
      const { lesson, modelUsed } = await generateLessonWithGeminiFast({
        ...input,
        apiKey: localApiKey,
        preferredModel,
        signal: input.signal,
      });
      return {
        lesson,
        modelUsed,
        via: 'browser',
      };
    } catch (browserErr: unknown) {
      if (input.signal?.aborted || (browserErr as { name?: string })?.name === 'AbortError') {
        throw new AiGenerationError('تم إلغاء عملية التوليد.', 'ABORTED');
      }
      const msg = String((browserErr as { message?: string })?.message || '');
      const status = (browserErr as { status?: number })?.status;
      if (
        status === 401 ||
        status === 403 ||
        msg.includes('API_KEY_INVALID') ||
        msg.includes('API key not valid') ||
        msg.includes('API key')
      ) {
        throw new AiGenerationError(
          'مفتاح Gemini API المُدخل غير صالح. يرجى التأكد من نسخ المفتاح الصحيح من Google AI Studio.',
          'INVALID_API_KEY',
          msg.slice(0, 220),
        );
      }
      if (status === 429 || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('quota')) {
        // Automatic graceful fallback to local engine for text if Gemini quota is exhausted!
        if (sourceText && !hasImages) {
          const lesson = generateLessonLocallyInstant({
            subject: input.subject,
            grade: input.grade,
            lessonTitle: input.lessonTitle,
            sourceText,
            stageCount: input.stageCount,
          });
          return {
            lesson,
            modelUsed: 'محرك شاطر المحلي الفوري (تلقائي بسبب امتلاء حصة Gemini المؤقتة)',
            via: 'local',
          };
        }
        throw new AiGenerationError(
          'تم تجاوز الحد المجاني المؤقت لطلبات Gemini API. انتظر نصف دقيقة ثم أعد المحاولة.',
          'QUOTA_EXCEEDED',
          msg.slice(0, 220),
        );
      }
      // If network/timeout happened on text-only, auto-fallback to local engine so user NEVER gets stuck!
      if (sourceText && !hasImages) {
        const lesson = generateLessonLocallyInstant({
          subject: input.subject,
          grade: input.grade,
          lessonTitle: input.lessonTitle,
          sourceText,
          stageCount: input.stageCount,
        });
        return {
          lesson,
          modelUsed: 'محرك شاطر المحلي الفوري (تلقائي لضعف الاتصال)',
          via: 'local',
        };
      }
      throw new AiGenerationError(
        msg.startsWith('تعذر') ? msg : 'تعذر الاتصال بـ Gemini API لقراءة الصور. تحقق من اتصالك بالإنترنت.',
        'GENERIC',
        msg.slice(0, 220),
      );
    }
  }

  // PATH 2: No local key -> probe /api/health in max 2.5 seconds BEFORE sending heavy payload!
  const health = await checkServerAiHealth();

  if (!health.reachable || !health.hasServerApiKey) {
    // If user typed text (no images) and neither server nor client has an API key,
    // generate the interactive lesson IMMEDIATELY via local smart engine instead of spinning or failing!
    if (sourceText && !hasImages) {
      const lesson = generateLessonLocallyInstant({
        subject: input.subject,
        grade: input.grade,
        lessonTitle: input.lessonTitle,
        sourceText,
        stageCount: input.stageCount,
      });
      return {
        lesson,
        modelUsed: 'محرك شاطر المحلي الفوري (أضف مفتاح Gemini لتوليد أعمق وقراءة الصور)',
        via: 'local',
      };
    }

    throw new AiGenerationError(
      'لقراءة الصور بالذكاء الاصطناعي يلزم إدخال مفتاح Gemini API المجاني في صندوق «إعداد مفتاح Gemini API» أعلاه.',
      'MISSING_API_KEY',
    );
  }

  // PATH 3: Server is alive AND has GEMINI_API_KEY configured -> call /api/generate-lesson with strict 22s cap
  const controller = new AbortController();
  const onParentAbort = () => controller.abort();
  if (input.signal) {
    if (input.signal.aborted) {
      throw new AiGenerationError('تم إلغاء عملية التوليد.', 'ABORTED');
    }
    input.signal.addEventListener('abort', onParentAbort, { once: true });
  }
  const timeoutId = window.setTimeout(() => controller.abort(), hasImages ? 28000 : 20000);

  try {
    const response = await fetch('/api/generate-lesson', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        subject: input.subject,
        grade: input.grade,
        lessonTitle: input.lessonTitle,
        sourceText: input.sourceText,
        stageCount: input.stageCount,
        images: input.images,
        ...(preferredModel ? { preferredModel } : {}),
      }),
    });

    const rawText = await response.text();
    const payload = (rawText ? JSON.parse(rawText) : {}) as {
      code?: string;
      error?: string;
      detail?: string;
      lesson?: Lesson;
      modelUsed?: string;
    };

    if (response.ok && payload.lesson) {
      return {
        lesson: payload.lesson,
        modelUsed: payload.modelUsed,
        via: 'server',
      };
    }

    if (sourceText && !hasImages) {
      const lesson = generateLessonLocallyInstant({
        subject: input.subject,
        grade: input.grade,
        lessonTitle: input.lessonTitle,
        sourceText,
        stageCount: input.stageCount,
      });
      return {
        lesson,
        modelUsed: 'محرك شاطر المحلي الفوري',
        via: 'local',
      };
    }

    throw new AiGenerationError(
      payload.error || 'حدث خطأ أثناء إنشاء الدرس على الخادم.',
      'GENERIC',
      payload.detail,
    );
  } catch (err: unknown) {
    if (err instanceof AiGenerationError) throw err;
    if (input.signal?.aborted) {
      throw new AiGenerationError('تم إلغاء عملية التوليد.', 'ABORTED');
    }
    if (sourceText && !hasImages) {
      const lesson = generateLessonLocallyInstant({
        subject: input.subject,
        grade: input.grade,
        lessonTitle: input.lessonTitle,
        sourceText,
        stageCount: input.stageCount,
      });
      return {
        lesson,
        modelUsed: 'محرك شاطر المحلي الفوري (تلقائي بعد تأخر الخادم)',
        via: 'local',
      };
    }
    throw new AiGenerationError(
      'تأخر الخادم في الاستجابة. أضف مفتاح Gemini API في الصندوق أعلاه للتوليد المباشر فائق السرعة عبر المتصفح.',
      'TIMEOUT',
    );
  } finally {
    window.clearTimeout(timeoutId);
    if (input.signal) {
      input.signal.removeEventListener('abort', onParentAbort);
    }
  }
}
