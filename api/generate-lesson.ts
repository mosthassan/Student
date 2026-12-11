import { GoogleGenAI, Type } from '@google/genai';

export interface UploadedImage {
  data: string;
  mimeType: string;
}

export interface GenerateLessonBody {
  subject: string;
  grade: number;
  lessonTitle?: string;
  sourceText?: string;
  images?: UploadedImage[];
  stageCount?: number;
}

export interface ApiRequestLike {
  method?: string;
  body?: unknown;
}

export interface ApiResponseLike {
  status: (code: number) => ApiResponseLike;
  json: (body: unknown) => unknown;
  setHeader?: (name: string, value: string) => unknown;
  end?: () => unknown;
}

export const config = {
  maxDuration: 60,
};

const LESSON_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  required: ['title', 'summary', 'keyFacts', 'stages'],
  properties: {
    title: {
      type: Type.STRING,
      description: 'عنوان قصير وواضح للدرس باللغة العربية مستخلص من المادة المرفقة.',
    },
    summary: {
      type: Type.STRING,
      description: 'ملخص لطيف من جملتين مناسب لعمر الطفل يوضح الفكرة الأساسية للدرس.',
    },
    keyFacts: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '3 إلى 5 بطاقات حقائق سريعة ومختصرة من الدرس للمراجعة قبل الاختبار.',
    },
    stages: {
      type: Type.ARRAY,
      description: 'مراحل قصيرة (1 إلى 3 مراحل)، تحتوي كل مرحلة على 5 إلى 7 أسئلة متنوعة الأنماط.',
      items: {
        type: Type.OBJECT,
        required: ['title', 'subtitle', 'questions'],
        properties: {
          title: {
            type: Type.STRING,
            description: 'عنوان المرحلة القصيرة (مثل: المحطة الأولى: أجزاء النبات).',
          },
          subtitle: {
            type: Type.STRING,
            description: 'وصف قصير جداً من 3 إلى 6 كلمات يوضح هدف المرحلة.',
          },
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              required: ['type', 'prompt', 'rephrasedPrompt', 'hint', 'explanation'],
              properties: {
                type: {
                  type: Type.STRING,
                  description: 'أحد الأنماط الخمسة فقط: mcq | true_false_fix | fill_blank | matching | story',
                },
                prompt: {
                  type: Type.STRING,
                  description: 'نص السؤال الأساسي باللغة العربية الواضحة والمناسبة للصف.',
                },
                rephrasedPrompt: {
                  type: Type.STRING,
                  description: 'إعادة صياغة لنفس المعلومة بأسلوب مختلف قليلاً لاستخدامها في صندوق التثبيت عند الخطأ.',
                },
                storyContext: {
                  type: Type.STRING,
                  description: 'مطلوب فقط عند type=story: قصة قصيرة جداً من سطرين تربط المعلومة بحياة الطفل اليومية.',
                },
                options: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'مطلوب لـ mcq و story (4 خيارات واضحة ومختصرة).',
                },
                correctIndex: {
                  type: Type.INTEGER,
                  description: 'مطلوب لـ mcq و story: رقم الإجابة الصحيحة (0 إلى 3).',
                },
                isTrue: {
                  type: Type.BOOLEAN,
                  description: 'مطلوب لـ true_false_fix: هل العبارة في prompt صحيحة أم خاطئة.',
                },
                correctedStatement: {
                  type: Type.STRING,
                  description: 'مطلوب لـ true_false_fix: العبارة الصحيحة المصوّبة بالكامل لتثبيت المعلومة.',
                },
                sentenceWithBlank: {
                  type: Type.STRING,
                  description: 'مطلوب لـ fill_blank: جملة تحتوي على فراغ واحد بالرمز ___ في مكان الكلمة المفقودة.',
                },
                correctWord: {
                  type: Type.STRING,
                  description: 'مطلوب لـ fill_blank: الكلمة الصحيحة التي تملأ الفراغ ___ وتكون موجودة ضمن wordBank.',
                },
                wordBank: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'مطلوب لـ fill_blank: 4 كلمات قصيرة (إحداها correctWord و3 مشتتات منطقية من الدرس).',
                },
                pairs: {
                  type: Type.ARRAY,
                  description: 'مطلوب لـ matching: 3 أو 4 أزواج قصيرة للتوصيل بين العمود الأول والثاني.',
                  items: {
                    type: Type.OBJECT,
                    required: ['left', 'right'],
                    properties: {
                      left: { type: Type.STRING },
                      right: { type: Type.STRING },
                    },
                  },
                },
                hint: {
                  type: Type.STRING,
                  description: 'تلميح ذكي ولطيف يساعد الطفل على التفكير دون كشف الإجابة مباشرة.',
                },
                explanation: {
                  type: Type.STRING,
                  description: 'توضيح مشجع ومختصر من جملة واحدة يثبت المعلومة الصحيحة في ذهن الطفل.',
                },
              },
            },
          },
        },
      },
    },
  },
};

function getApiKey(): string | null {
  const raw =
    process.env.GEMINI_API_KEY ||
    process.env.VERTEX_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.API_KEY ||
    process.env.VITE_GEMINI_API_KEY ||
    '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return trimmed;
}

function createAiClient(apiKey: string, vertexai = false): GoogleGenAI {
  return new GoogleGenAI({
    ...(vertexai ? { vertexai: true } : {}),
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      const retryable = status === 429 || (typeof status === 'number' && status >= 500);
      if (!retryable || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 700 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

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

export async function handleGenerateLesson(
  req: ApiRequestLike,
  res: ApiResponseLike,
): Promise<void> {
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

    const apiKey = getApiKey();
    if (!apiKey) {
      res.status(503).json({
        error:
          'مفتاح GEMINI_API_KEY غير موجود في متغيرات البيئة على الخادم. أضف المتغير باسم GEMINI_API_KEY في Vercel ثم أعد النشر (Redeploy).',
      });
      return;
    }

    const gradeStyle =
      grade <= 3
        ? 'الصف الثاني أو الثالث الابتدائي: استخدم جملاً قصيرة جداً، لغة عربية بسيطة ودافئة مع تشكيل خفيف عند الحاجة، وأمثلة قريبة من عالم الطفل اليومي.'
        : 'الصف الرابع أو الخامس الابتدائي: استخدم لغة عربية واضحة ومشوقة تتضمن أسئلة فهم وتطبيق وتمييز دقيق دون تعقيد ممل.';

    const desiredStages = Math.min(
      3,
      Math.max(1, Number(body.stageCount) || (sourceText.length > 900 || images.length > 1 ? 2 : 1)),
    );

    const systemInstruction = `أنت خبير تصميم مناهج وتجارب تعليمية للأطفال باللغة العربية (EdTech Curriculum Designer).
مهمتك تحويل محتوى المراجعة المرفق (نص أو صور صفحات كتاب/ورقة عمل) إلى حزمة مراجعة ذكية ومنظمة بصيغة JSON.

قواعد صارمة لا يجوز مخالفتها أبداً:
1. الالتزام الكامل بالمحتوى المرفق فقط: لا تضف أي معلومات أو حقائق غير موجودة في النص أو الصور المرفقة. إذا كانت الصور تحتوي على نص عربي فاقرأه بدقة واستخرج منه جميع المعلومات والأسئلة.
2. مستوى الطفل المستهدف: ${gradeStyle}
3. التنظيم إلى مراحل قصيرة (Micro-Learning): أنشئ ${desiredStages} مرحلة، وتحتوي كل مرحلة على 5 إلى 7 أسئلة بالضبط.
4. التنويع الإلزامي لأنماط الأسئلة داخل كل مرحلة: يجب أن تتضمن كل مرحلة مزيجاً من:
   - mcq (اختيار من متعدد بـ 4 خيارات و correctIndex من 0 إلى 3)
   - true_false_fix (عبارة صح أو خطأ مع isTrue و correctedStatement المصوّبة دائماً)
   - fill_blank (جملة تحتوي على ___ و correctWord و wordBank من 4 كلمات تحتوي على correctWord بالضبط)
   - matching (3 أزواج قصيرة وواضحة في pairs لكل عنصر left و right)
   - story (قصة قصيرة لطيفة في storyContext مع سؤال و4 خيارات و correctIndex)
5. لكل سؤال، اكتب rephrasedPrompt يعيد صياغة نفس الفكرة بزاوية مختلفة لتثبيت المعلومة عند الخطأ في صندوق التثبيت.
6. لكل سؤال، اكتب hint (تلميح ذكي) و explanation (توضيح إيجابي قصير).
7. أخرج JSON صالحاً ومطابقاً تماماً للمخطط المطلوب دون أي نص إضافي.`;

    const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];

    for (const img of images) {
      if (img?.data && img?.mimeType) {
        parts.push({
          inlineData: {
            mimeType: img.mimeType,
            data: img.data,
          },
        });
      }
    }

    const userPrompt = [
      `المادة الدراسية: ${subject}`,
      `الصف الدراسي: الصف ${grade} الابتدائي`,
      lessonTitle
        ? `العنوان المقترح للدرس: ${lessonTitle}`
        : 'استنتج عنواناً قصيراً ومناسباً للدرس من المحتوى المرفق.',
      sourceText
        ? `\nمحتوى الدرس / ورقة المراجعة:\n${sourceText}`
        : '\nاعتمد بالكامل على الصور المرفقة لصفحة الكتاب أو ورقة المراجعة واستخرج كل المعلومات المهمة منها بدقة.',
      '\nولّد الآن حزمة المراجعة التفاعلية بصيغة JSON.',
    ].join('\n');

    parts.push({ text: userPrompt });

    const preferredModel = (process.env.GEMINI_MODEL || '').trim();
    const candidateModels = preferredModel
      ? [preferredModel]
      : ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-2.5-flash'];

    const runWithClient = async (client: GoogleGenAI) => {
      let lastErr: unknown;
      for (const modelName of candidateModels) {
        try {
          return await withRetry(() =>
            client.models.generateContent({
              model: modelName,
              contents: { parts },
              config: {
                systemInstruction,
                responseMimeType: 'application/json',
                responseSchema: LESSON_RESPONSE_SCHEMA,
              },
            }),
          );
        } catch (err: unknown) {
          lastErr = err;
          const status = (err as { status?: number })?.status;
          const msg = String((err as { message?: string })?.message || '');
          const isModelUnavailable =
            status === 404 ||
            msg.includes('NOT_FOUND') ||
            msg.includes('is not found') ||
            msg.includes('not supported') ||
            msg.includes('Publisher Model');
          if (!isModelUnavailable) {
            throw err;
          }
        }
      }
      throw lastErr || new Error('تعذر الوصول إلى نموذج Gemini.');
    };

    let response;
    try {
      // Standard Gemini Developer API supports both AIza... and newer AI Studio AQ.* auth keys
      const primaryClient = createAiClient(apiKey, false);
      response = await runWithClient(primaryClient);
    } catch (primaryErr: unknown) {
      const pStatus = (primaryErr as { status?: number })?.status;
      const pMsg = String((primaryErr as { message?: string })?.message || '');
      const shouldTryVertex =
        apiKey.startsWith('AQ.') &&
        (pStatus === 400 || pStatus === 401 || pStatus === 403 || pMsg.includes('API key'));

      if (!shouldTryVertex) {
        throw primaryErr;
      }

      // Only fall back to Vertex Express if the standard Gemini API rejected the AQ.* key
      const vertexClient = createAiClient(apiKey, true);
      response = await runWithClient(vertexClient);
    }

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      res.status(502).json({ error: 'لم يُرجع نموذج الذكاء الاصطناعي محتوى قابلاً للقراءة. حاول مرة أخرى.' });
      return;
    }

    const parsed = JSON.parse(rawText);

    const now = Date.now();
    const validTypes = new Set(['mcq', 'true_false_fix', 'fill_blank', 'matching', 'story']);

    const sanitizedStages = (Array.isArray(parsed.stages) ? parsed.stages : [])
      .map((stage: Record<string, unknown>, sIdx: number) => {
        const rawQuestions = Array.isArray(stage.questions) ? stage.questions : [];
        const questions = rawQuestions
          .map((q: Record<string, unknown>, qIdx: number) => {
            const rawType = String(q.type || 'mcq');
            const type = validTypes.has(rawType) ? rawType : 'mcq';
            const base = {
              id: `q_${now}_${sIdx}_${qIdx}`,
              type,
              prompt: String(q.prompt || '').trim(),
              rephrasedPrompt: String(q.rephrasedPrompt || q.prompt || '').trim(),
              hint: String(q.hint || 'فكّر في الفكرة الأساسية التي قرأتها في الدرس.').trim(),
              explanation: String(q.explanation || 'معلومة رائعة ومهمة للامتحان!').trim(),
            };

            if (type === 'mcq' || type === 'story') {
              const opts = Array.isArray(q.options)
                ? q.options.map((o) => String(o).trim()).filter(Boolean).slice(0, 4)
                : [];
              if (opts.length < 2) return null;
              const ci = Math.min(Math.max(0, Number(q.correctIndex) || 0), opts.length - 1);
              return {
                ...base,
                ...(type === 'story' ? { storyContext: String(q.storyContext || '').trim() } : {}),
                options: opts,
                correctIndex: ci,
              };
            }

            if (type === 'true_false_fix') {
              return {
                ...base,
                isTrue: Boolean(q.isTrue),
                correctedStatement: String(q.correctedStatement || q.explanation || q.prompt || '').trim(),
              };
            }

            if (type === 'fill_blank') {
              const correctWord = String(q.correctWord || '').trim();
              let wordBank = Array.isArray(q.wordBank)
                ? q.wordBank.map((w) => String(w).trim()).filter(Boolean)
                : [];
              if (correctWord && !wordBank.includes(correctWord)) {
                wordBank = [correctWord, ...wordBank.slice(0, 3)];
              }
              const sentence = String(q.sentenceWithBlank || base.prompt);
              if (!correctWord || wordBank.length < 2) return null;
              return {
                ...base,
                sentenceWithBlank: sentence.includes('___') ? sentence : `${sentence} ___`,
                correctWord,
                wordBank: wordBank.slice(0, 4),
              };
            }

            if (type === 'matching') {
              const pairs = Array.isArray(q.pairs)
                ? q.pairs
                    .map((p: Record<string, unknown>) => ({
                      left: String(p.left || '').trim(),
                      right: String(p.right || '').trim(),
                    }))
                    .filter((p) => p.left && p.right)
                    .slice(0, 4)
                : [];
              if (pairs.length < 2) return null;
              return {
                ...base,
                pairs,
              };
            }

            return null;
          })
          .filter(Boolean);

        return {
          id: `st_${now}_${sIdx}`,
          title: String(stage.title || `المحطة ${sIdx + 1}`).trim(),
          subtitle: String(stage.subtitle || 'مراجعة سريعة وممتعة').trim(),
          questions,
        };
      })
      .filter((st: { questions: unknown[] }) => st.questions.length > 0);

    if (sanitizedStages.length === 0) {
      res.status(502).json({
        error: 'تعذر استخراج أسئلة صالحة من المحتوى المرفق. يرجى التأكد من وضوح النص أو الصورة.',
      });
      return;
    }

    res.status(200).json({
      lesson: {
        id: `lesson_${now}`,
        title: lessonTitle || String(parsed.title || `مراجعة ${subject}`).trim(),
        subject,
        grade,
        summary: String(parsed.summary || '').trim(),
        keyFacts: Array.isArray(parsed.keyFacts)
          ? parsed.keyFacts.map((f: unknown) => String(f).trim()).filter(Boolean)
          : [],
        stages: sanitizedStages,
        createdAt: new Date().toISOString(),
        isDemo: false,
      },
    });
  } catch (err: unknown) {
    console.error('Gemini lesson generation error:', err);
    const message = (err as { message?: string })?.message || '';
    const status = (err as { status?: number })?.status;

    if (status === 403 || status === 400 || message.includes('API_KEY') || message.includes('API key')) {
      res.status(status || 400).json({
        error:
          'مفتاح Gemini API غير صالح أو غير مفعل. تأكد من قيمة GEMINI_API_KEY في إعدادات Vercel ثم أعد النشر.',
        detail: message.slice(0, 220),
      });
      return;
    }
    if (status === 429 || message.includes('RESOURCE_EXHAUSTED') || message.includes('quota')) {
      res.status(429).json({
        error: 'تم تجاوز الحد المجاني المؤقت لطلبات Gemini API. انتظر دقيقة واحدة ثم أعد المحاولة.',
        detail: message.slice(0, 220),
      });
      return;
    }
    res.status(500).json({
      error: 'حدث خطأ أثناء توليد حزمة المراجعة من الذكاء الاصطناعي. يرجى المحاولة مرة أخرى.',
      detail: message.slice(0, 220),
    });
  }
}

export default async function handler(req: ApiRequestLike, res: ApiResponseLike): Promise<void> {
  await handleGenerateLesson(req, res);
}
