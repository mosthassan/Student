import type { GradeLevel, InteractiveSlide, Lesson, Question, Stage } from '../types.js';
import { auditAndFixQuestion, auditAndFixSlide } from './questionAuditor.js';

export interface UploadedImage {
  data: string;
  mimeType: string;
}

export interface GenerateLessonInput {
  subject: string;
  grade: number;
  lessonTitle?: string;
  sourceText?: string;
  images?: UploadedImage[];
  stageCount?: number;
  apiKey?: string;
  preferredModel?: string;
  signal?: AbortSignal;
}

export const DEFAULT_GEMINI_MODELS = [
  'gemini-3.8-flash',
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash',
] as const;

export const LESSON_JSON_REST_SCHEMA = {
  type: 'OBJECT',
  required: ['title', 'summary', 'storyHook', 'interactiveSlides', 'keyFacts', 'stages'],
  properties: {
    title: { type: 'STRING' },
    summary: { type: 'STRING' },
    storyHook: { type: 'STRING' },
    interactiveSlides: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: [
          'emoji',
          'title',
          'storyExplanation',
          'realLifeExample',
          'memoryTrick',
          'checkQuestion',
          'checkOptions',
          'checkCorrectAnswer',
          'checkCorrectIndex',
        ],
        properties: {
          emoji: { type: 'STRING' },
          title: { type: 'STRING' },
          storyExplanation: { type: 'STRING' },
          realLifeExample: { type: 'STRING' },
          memoryTrick: { type: 'STRING' },
          checkQuestion: { type: 'STRING' },
          checkOptions: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
          checkCorrectAnswer: { type: 'STRING' },
          checkCorrectIndex: { type: 'INTEGER' },
        },
      },
    },
    keyFacts: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    stages: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['title', 'subtitle', 'questions'],
        properties: {
          title: { type: 'STRING' },
          subtitle: { type: 'STRING' },
          questions: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              required: ['type', 'prompt', 'rephrasedPrompt', 'hint', 'explanation'],
              properties: {
                type: { type: 'STRING' },
                prompt: { type: 'STRING' },
                rephrasedPrompt: { type: 'STRING' },
                storyContext: { type: 'STRING' },
                options: {
                  type: 'ARRAY',
                  items: { type: 'STRING' },
                },
                correctAnswer: { type: 'STRING' },
                correctIndex: { type: 'INTEGER' },
                isTrue: { type: 'BOOLEAN' },
                correctedStatement: { type: 'STRING' },
                sentenceWithBlank: { type: 'STRING' },
                correctWord: { type: 'STRING' },
                wordBank: {
                  type: 'ARRAY',
                  items: { type: 'STRING' },
                },
                pairs: {
                  type: 'ARRAY',
                  items: {
                    type: 'OBJECT',
                    required: ['left', 'right'],
                    properties: {
                      left: { type: 'STRING' },
                      right: { type: 'STRING' },
                    },
                  },
                },
                hint: { type: 'STRING' },
                explanation: { type: 'STRING' },
              },
            },
          },
        },
      },
    },
  },
};

export function extractCleanJsonObject(raw: string): Record<string, unknown> {
  let cleaned = raw.trim();

  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    cleaned = fenceMatch[1].trim();
  }

  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const sliced = cleaned.slice(firstBrace, lastBrace + 1);
      return JSON.parse(sliced) as Record<string, unknown>;
    }
    throw new Error('تعذر تحليل استجابة النموذج كبيانات JSON صالحة.');
  }
}

function normalizeQuestionType(raw: unknown): 'mcq' | 'true_false_fix' | 'fill_blank' | 'matching' | 'story' {
  const val = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');

  if (val === 'true_false_fix' || val === 'true_false' || val === 'tf' || val === 'boolean') {
    return 'true_false_fix';
  }
  if (val === 'fill_blank' || val === 'fill_in_the_blank' || val === 'fill_in_blank' || val === 'complete') {
    return 'fill_blank';
  }
  if (val === 'matching' || val === 'match' || val === 'pairs') {
    return 'matching';
  }
  if (val === 'story' || val === 'story_mcq') {
    return 'story';
  }
  return 'mcq';
}

export function sanitizeGeneratedLesson(
  parsed: Record<string, unknown>,
  meta: { subject: string; grade: number; lessonTitle?: string },
): Lesson {
  const now = Date.now();
  const rawStages = Array.isArray(parsed.stages) ? parsed.stages : [];

  const sanitizedStages = rawStages
    .map((stageItem: unknown, sIdx: number) => {
      const stage = (stageItem || {}) as Record<string, unknown>;
      const rawQuestions = Array.isArray(stage.questions) ? stage.questions : [];

      const questions = rawQuestions
        .map((qItem: unknown, qIdx: number) => {
          const q = (qItem || {}) as Record<string, unknown>;
          const type = normalizeQuestionType(q.type);
          const prompt = String(q.prompt || q.sentenceWithBlank || '').trim();
          if (!prompt) return null;

          const base = {
            id: `q_${now}_${sIdx}_${qIdx}`,
            type,
            prompt,
            rephrasedPrompt: String(q.rephrasedPrompt || prompt).trim(),
            hint: String(q.hint || 'فكّر في الفكرة الأساسية التي قرأتها في الدرس.').trim(),
            explanation: String(q.explanation || 'معلومة رائعة ومهمة للامتحان!').trim(),
          };

          const rawCorrectAnswer = String(q.correctAnswer || '').trim();

          if (type === 'mcq' || type === 'story') {
            const opts = Array.isArray(q.options)
              ? q.options.map((o) => String(o).trim()).filter(Boolean).slice(0, 4)
              : [];
            if (opts.length < 2) return null;
            const rawIdx = Number(q.correctIndex);
            const ci = Number.isFinite(rawIdx)
              ? Math.min(Math.max(0, Math.trunc(rawIdx)), opts.length - 1)
              : 0;
            const built = {
              ...base,
              ...(type === 'story' ? { storyContext: String(q.storyContext || '').trim() } : {}),
              options: opts,
              correctIndex: ci,
            } as Question;
            return auditAndFixQuestion(built, rawCorrectAnswer);
          }

          if (type === 'true_false_fix') {
            const isTrue =
              typeof q.isTrue === 'boolean'
                ? q.isTrue
                : String(q.isTrue).toLowerCase() === 'true';
            const built = {
              ...base,
              isTrue,
              correctedStatement: String(
                q.correctedStatement || q.explanation || prompt,
              ).trim(),
            } as Question;
            return auditAndFixQuestion(built, rawCorrectAnswer);
          }

          if (type === 'fill_blank') {
            let correctWord = String(q.correctWord || rawCorrectAnswer || '').trim();
            let wordBank = Array.isArray(q.wordBank)
              ? q.wordBank.map((w) => String(w).trim()).filter(Boolean)
              : Array.isArray(q.options)
                ? q.options.map((w) => String(w).trim()).filter(Boolean)
                : [];

            if (!correctWord && wordBank.length > 0) {
              const ci = Math.min(Math.max(0, Number(q.correctIndex) || 0), wordBank.length - 1);
              correctWord = wordBank[ci];
            }
            if (correctWord && !wordBank.some((w) => w === correctWord)) {
              wordBank = [correctWord, ...wordBank.slice(0, 3)];
            }

            let sentence = String(q.sentenceWithBlank || base.prompt).trim();
            sentence = sentence.replace(/_{2,}|\.{3,}|…+/g, '___');
            if (!sentence.includes('___') && correctWord && sentence.includes(correctWord)) {
              sentence = sentence.replace(correctWord, '___');
            } else if (!sentence.includes('___')) {
              sentence = `${sentence} ___`;
            }

            if (!correctWord || wordBank.length < 2) return null;
            const built = {
              ...base,
              sentenceWithBlank: sentence,
              correctWord,
              wordBank: wordBank.slice(0, 4),
            } as Question;
            return auditAndFixQuestion(built, rawCorrectAnswer);
          }

          if (type === 'matching') {
            const pairs = Array.isArray(q.pairs)
              ? q.pairs
                  .map((pItem: unknown) => {
                    const p = (pItem || {}) as Record<string, unknown>;
                    return {
                      left: String(p.left || '').trim(),
                      right: String(p.right || '').trim(),
                    };
                  })
                  .filter((p) => p.left && p.right)
                  .slice(0, 4)
              : [];
            if (pairs.length < 2) return null;
            const built = {
              ...base,
              pairs,
            } as Question;
            return auditAndFixQuestion(built);
          }

          return null;
        })
        .filter((item): item is Question => Boolean(item));

      return {
        id: `st_${now}_${sIdx}`,
        title: String(stage.title || `المحطة ${sIdx + 1}`).trim(),
        subtitle: String(stage.subtitle || 'مراجعة سريعة وممتعة').trim(),
        questions,
      };
    })
    .filter((st) => st.questions.length > 0);

  if (sanitizedStages.length === 0) {
    throw new Error('تعذر استخراج أسئلة صالحة من المحتوى المرفق. يرجى التأكد من وضوح النص أو الصورة.');
  }

  const keyFacts = Array.isArray(parsed.keyFacts)
    ? parsed.keyFacts.map((f: unknown) => String(f).trim()).filter(Boolean)
    : [];

  const rawSlides = Array.isArray(parsed.interactiveSlides) ? parsed.interactiveSlides : [];
  let sanitizedSlides: InteractiveSlide[] = rawSlides
    .map((slItem: unknown, idx: number) => {
      const sl = (slItem || {}) as Record<string, unknown>;
      const title = String(sl.title || '').trim();
      const storyExplanation = String(sl.storyExplanation || '').trim();
      if (!title || !storyExplanation) return null;
      const opts = Array.isArray(sl.checkOptions)
        ? sl.checkOptions.map((o) => String(o).trim()).filter(Boolean).slice(0, 3)
        : [];
      const checkOptions = opts.length >= 2 ? opts : ['نعم، فهمت الفكرة!', 'تحتاج تركيزاً بسيطاً'];
      const rawCi = Number(sl.checkCorrectIndex);
      const checkCorrectIndex = Number.isFinite(rawCi)
        ? Math.min(Math.max(0, Math.trunc(rawCi)), checkOptions.length - 1)
        : 0;

      const builtSlide: InteractiveSlide = {
        id: `slide_${now}_${idx}`,
        emoji: String(sl.emoji || '✨').trim().slice(0, 4) || '✨',
        title,
        storyExplanation,
        realLifeExample: String(sl.realLifeExample || 'نلاحظ هذا في حياتنا اليومية باستمرار.').trim(),
        memoryTrick: String(sl.memoryTrick || title).trim(),
        checkQuestion: String(sl.checkQuestion || `ما أهم ما تعلّمناه في «${title}»؟`).trim(),
        checkOptions,
        checkCorrectIndex,
      };
      return auditAndFixSlide(builtSlide, String(sl.checkCorrectAnswer || '').trim());
    })
    .filter((item): item is InteractiveSlide => Boolean(item));

  if (sanitizedSlides.length === 0) {
    sanitizedSlides = buildFallbackInteractiveSlides(sanitizedStages, keyFacts, meta.subject, now);
  }

  const resolvedTitle =
    (meta.lessonTitle || '').trim() || String(parsed.title || `مراجعة ${meta.subject}`).trim();

  return {
    id: `lesson_${now}`,
    title: resolvedTitle,
    subject: meta.subject,
    grade: Math.min(5, Math.max(2, Math.trunc(meta.grade))) as GradeLevel,
    summary: String(parsed.summary || '').trim(),
    storyHook:
      String(parsed.storyHook || '').trim() ||
      `هيا ننطلق مع الرفيق «نُور» في مغامرة مشوّقة لاكتشاف أسرار «${resolvedTitle}» خطوة بخطوة بطريقة سهلة لا تُنسى!`,
    interactiveSlides: sanitizedSlides,
    keyFacts,
    stages: sanitizedStages,
    createdAt: new Date().toISOString(),
    isDemo: false,
  };
}

export function buildFallbackInteractiveSlides(
  stages: Stage[],
  keyFacts: string[],
  subject: string,
  seed = Date.now(),
): InteractiveSlide[] {
  const emojis = ['🌟', '💡', '🚀', '🌸', '🔮'];
  const allQuestions = stages.flatMap((s) => s.questions);
  const count = Math.min(4, Math.max(2, keyFacts.length || allQuestions.length));
  const slides: InteractiveSlide[] = [];

  for (let i = 0; i < count; i++) {
    const fact = keyFacts[i] || allQuestions[i]?.explanation || allQuestions[i]?.prompt || '';
    const q = allQuestions[i];
    if (!fact && !q) continue;

    let checkQuestion = `هل تذكّرت هذه الفكرة الذهبية في ${subject}؟`;
    let checkOptions = ['نعم، أصبحت واضحة تماماً!', 'سأقرأ المثال مرة ثانية'];
    let checkCorrectIndex = 0;

    if (q && (q.type === 'mcq' || q.type === 'story') && q.options && q.options.length >= 2) {
      checkQuestion = q.prompt;
      const ans = q.options[q.correctIndex ?? 0];
      const wrong = q.options.find((_, idx) => idx !== (q.correctIndex ?? 0)) || 'خيار آخر';
      checkOptions = i % 2 === 0 ? [ans, wrong] : [wrong, ans];
      checkCorrectIndex = checkOptions.indexOf(ans);
    } else if (q && q.type === 'fill_blank' && q.correctWord && q.wordBank) {
      checkQuestion = q.sentenceWithBlank
        ? q.sentenceWithBlank.replace('___', '......')
        : q.prompt;
      const wrong = q.wordBank.find((w) => w !== q.correctWord) || 'كلمة أخرى';
      checkOptions = i % 2 === 0 ? [q.correctWord, wrong] : [wrong, q.correctWord];
      checkCorrectIndex = checkOptions.indexOf(q.correctWord);
    }

    slides.push({
      id: `slide_fb_${seed}_${i}`,
      emoji: emojis[i % emojis.length],
      title: `الفكرة الذهبية ${i + 1}`,
      storyExplanation: fact || q?.explanation || '',
      realLifeExample: q?.hint || `تذكّر هذه القاعدة دائماً عندما تراجع درس ${subject}.`,
      memoryTrick: (fact || q?.explanation || '').split(/[.،]/)[0] || 'مفتاح التفوق السريع!',
      checkQuestion,
      checkOptions,
      checkCorrectIndex: Math.max(0, checkCorrectIndex),
    });
  }

  return slides;
}

export function buildLessonPromptAndParts(input: GenerateLessonInput) {
  const grade = Number(input.grade);
  const sourceText = (input.sourceText || '').trim();
  const images = Array.isArray(input.images) ? input.images.slice(0, 4) : [];
  const lessonTitle = (input.lessonTitle || '').trim();

  const gradeStyle =
    grade <= 3
      ? 'الصف الثاني أو الثالث الابتدائي: استخدم جملاً قصيرة جداً، لغة عربية بسيطة ودافئة، وأمثلة قريبة من عالم الطفل.'
      : 'الصف الرابع أو الخامس الابتدائي: استخدم لغة عربية واضحة ومشوقة تتضمن أسئلة فهم وتطبيق وتمييز دقيق.';

  const desiredStages = Math.min(
    3,
    Math.max(1, Number(input.stageCount) || (sourceText.length > 900 || images.length > 1 ? 2 : 1)),
  );

  const systemInstruction = `أنت معلم مبدع ومصمم تجارب تعليمية تفاعلية للأطفال باللغة العربية (EdTech Storyteller & Game Designer).
مهمتك تحويل أي درس أو ورقة مراجعة يضيفها الوالدان إلى **رحلة تعليمية تفاعلية مذهلة** تشرح وتبسّط المعلومة للطفل أولاً بأسلوب قصصي مشوّق يحبّبه في التعلم، ثم تختبره بألعاب ممتعة تثبّت المعلومة 100%.

قواعد صارمة لبناء الدرس التفاعلي:
1. الالتزام الكامل بمنهج الطفل المرفق: غطِّ جميع المفاهيم أو الأسئلة المرفقة في النص أو الصور بدقة دون إهمال أي نقطة مهمة.
2. المستوى والأسلوب: ${gradeStyle} استخدم لغة دافئة ومبهجة وتشبيهات ذكية قريبة من خيال الأطفال.
3. **رحلة الفهم والشرح التفاعلي (storyHook + interactiveSlides):**
   - اكتب في storyHook مدخلاً تشويقياً لطيفاً من جملة أو جملتين يثير فضول الطفل للدرس.
   - أنشئ في interactiveSlides من 3 إلى 4 شرائح شرح تفاعلية متدرجة تبسّط أفكار الدرس الأساسية قبل الاختبار، بحيث تحتوي كل شريحة على:
     * emoji: رمز تعبيري معبّر وجذاب (مثل 🌱، 💡، 🕌، 🦋، ⚡).
     * title: عنوان قصير مشوّق للفكرة.
     * storyExplanation: شرح مبسّط وسلس جداً من جملتين إلى 3 جمل يوصل المعلومة لعقل الطفل بوضوح تام.
     * realLifeExample: مثال واقعي ملموس من حياة الطفل اليومية أو تشبيه ذكي يقرّب الفكرة.
     * memoryTrick: «شفرة الحفظ الذكية» — جملة إيقاعية قصيرة أو رابط ذهني ذكي لا يُنسى في الامتحان!
     * checkQuestion + checkOptions (خياران أو 3 خيارات قصيرة) + checkCorrectAnswer (النص الحرفي الدقيق للخيار الصحيح من داخل checkOptions) + checkCorrectIndex: سؤال تفاعلي خاطف وسهل جداً في نهاية الشريحة.
4. **محطات اللعب والتثبيت (stages) — دقة علمية ورياضية 100% بلا أي خطأ:**
   - قسّم الأسئلة إلى محطات قصيرة (${desiredStages} مرحلة أو أكثر حسب حجم المحتوى، في كل مرحلة 5 إلى 7 أسئلة) تغطي كل الدرس/ورقة المراجعة.
   - **قاعدة الدقة الصارمة (مهم جداً):** في أسئلة الرياضيات أو العلوم أو النحو، احسب الناتج وتحقّق منه مرتين قبل كتابة الخيارات! في mcq و story يجب أن تكتب النص الحرفي للإجابة الصحيحة في حقل \`correctAnswer\` مطابقاً تماماً لأحد عناصر \`options\`، وتأكد أن \`correctIndex\` (يبدأ من 0) يشير إلى نفس ذلك العنصر بالضبط، وأن \`explanation\` يذكر نفس هذه الإجابة بلا أي تناقض!
   - لا تبدأ \`explanation\` بكلمات تهنئة مثل "رائع!" أو "أحسنت!" بل اكتب التفسير العلمي/التعليمي الواضح مباشرة (مثل: "ناتج جمع 5 + 4 يساوي 9 لأننا نضيف 4 خطوات بعد الرقم 5.").
   - نوّع أنماط اللعب داخل كل مرحلة بين:
     * mcq: اختيار من متعدد (4 خيارات مختلفة تماماً في options + correctAnswer النصي المطابق + correctIndex من 0 لـ 3)
     * true_false_fix: صح أو خطأ (تأكد 100% هل العبارة في prompt صحيحة أم خاطئة علمياً واضبط isTrue بدقة + correctedStatement المصوّبة الكاملة)
     * fill_blank: جملة بها ___ في sentenceWithBlank + correctWord + wordBank (4 كلمات مختلفة بينها correctWord حرفياً)
     * matching: 3 أزواج قصيرة ومختلفة في pairs ({left, right}) بحيث يكون لكل عنصر إجابة واحدة واضحة غير ملتبسة
     * story: موقف قصصي ممتع من سطرين في storyContext + سؤال + 4 خيارات في options + correctAnswer النصي المطابق + correctIndex
5. لكل سؤال في المحطات: اكتب rephrasedPrompt (صياغة ثانية ذكية لصندوق التثبيت عند الخطأ) و hint ذكي و explanation مشجع ومبهج.
6. أخرج كائن JSON صالحاً فقط دون أي نص إضافي.`;

  const parts: Array<{ text?: string; inline_data?: { mime_type: string; data: string } }> = [];

  for (const img of images) {
    if (img?.data && img?.mimeType) {
      parts.push({
        inline_data: {
          mime_type: img.mimeType,
          data: img.data,
        },
      });
    }
  }

  const userPrompt = [
    `المادة الدراسية: ${input.subject}`,
    `الصف الدراسي: الصف ${grade} الابتدائي`,
    lessonTitle
      ? `العنوان المقترح للدرس: ${lessonTitle}`
      : 'استنتج عنواناً قصيراً ومناسباً للدرس من المحتوى المرفق.',
    sourceText
      ? `\nمحتوى الدرس / ورقة المراجعة:\n${sourceText}`
      : '\nاعتمد بالكامل على الصور المرفقة لصفحة الكتاب أو ورقة المراجعة واستخرج كل المعلومات المهمة منها بدقة.',
    '\nأخرج كائن JSON الآن.',
  ].join('\n');

  parts.push({ text: userPrompt });

  return { systemInstruction, parts };
}

interface RestApiError extends Error {
  status?: number;
}

async function callGeminiRestSingleModel(params: {
  apiKey: string;
  modelName: string;
  systemInstruction: string;
  parts: Array<{ text?: string; inline_data?: { mime_type: string; data: string } }>;
  useSchema: boolean;
  timeoutMs: number;
  parentSignal?: AbortSignal;
}): Promise<string> {
  const controller = new AbortController();
  const onParentAbort = () => controller.abort();
  if (params.parentSignal) {
    if (params.parentSignal.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    params.parentSignal.addEventListener('abort', onParentAbort, { once: true });
  }

  const timer = setTimeout(() => controller.abort(), params.timeoutMs);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      params.modelName,
    )}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

    const generationConfig: Record<string, unknown> = {
      responseMimeType: 'application/json',
      temperature: 0.15,
      ...(params.useSchema ? { responseSchema: LESSON_JSON_REST_SCHEMA } : {}),
    };

    // Keep a small fast thinking budget (512 tokens) on 2.5+ models so math/logic verification is 100% accurate while still returning in ~4s!
    if (params.modelName.includes('2.5')) {
      generationConfig.thinkingConfig = { thinkingBudget: 512 };
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: params.systemInstruction }],
        },
        contents: [
          {
            role: 'user',
            parts: params.parts,
          },
        ],
        generationConfig,
      }),
    });

    const rawBody = await res.text();
    if (!res.ok) {
      let errMsg = rawBody.slice(0, 300);
      try {
        const errJson = JSON.parse(rawBody) as { error?: { message?: string } };
        if (errJson?.error?.message) {
          errMsg = errJson.error.message;
        }
      } catch {
        // keep rawBody slice
      }
      const err: RestApiError = new Error(errMsg || `HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }

    const data = JSON.parse(rawBody) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string; thought?: boolean }>;
        };
      }>;
    };

    const candidateParts = data?.candidates?.[0]?.content?.parts || [];
    const nonThought = candidateParts
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('\n')
      .trim();
    if (nonThought) return nonThought;

    const anyText = candidateParts
      .filter((p) => typeof p.text === 'string')
      .map((p) => p.text)
      .join('\n')
      .trim();
    return anyText;
  } finally {
    clearTimeout(timer);
    if (params.parentSignal) {
      params.parentSignal.removeEventListener('abort', onParentAbort);
    }
  }
}

/**
 * Fast, bounded-latency Gemini lesson generator using direct REST + thinkingBudget: 0.
 * Never hangs indefinitely: each model attempt has a strict per-call timeout (18s text / 26s images).
 */
export async function generateLessonWithGeminiFast(
  input: GenerateLessonInput & { apiKey: string },
): Promise<{ lesson: Lesson; modelUsed: string }> {
  const apiKey = input.apiKey.trim();
  if (!apiKey) {
    throw new Error('مفتاح Gemini API غير متوفر.');
  }

  const { systemInstruction, parts } = buildLessonPromptAndParts(input);
  const hasImages = Boolean(input.images && input.images.length > 0);
  const perModelTimeoutMs = hasImages ? 26000 : 18000;

  const candidateModels = Array.from(
    new Set(
      [
        (input.preferredModel || '').trim(),
        ...DEFAULT_GEMINI_MODELS,
      ].filter(Boolean),
    ),
  ).slice(0, 3); // Cap to top 3 models max so total worst-case wait is strictly bounded!

  let lastErr: unknown;

  for (const modelName of candidateModels) {
    if (input.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    try {
      const rawText = await callGeminiRestSingleModel({
        apiKey,
        modelName,
        systemInstruction,
        parts,
        useSchema: true,
        timeoutMs: perModelTimeoutMs,
        parentSignal: input.signal,
      });

      if (rawText) {
        const parsed = extractCleanJsonObject(rawText);
        const lesson = sanitizeGeneratedLesson(parsed, {
          subject: input.subject,
          grade: input.grade,
          lessonTitle: input.lessonTitle,
        });
        return { lesson, modelUsed: modelName };
      }
    } catch (err: unknown) {
      lastErr = err;
      // If user explicitly clicked Cancel, abort immediately
      if (input.signal?.aborted) {
        throw err;
      }

      const status = (err as RestApiError)?.status;
      const msg = String((err as { message?: string })?.message || '');

      // Fail fast immediately on invalid API key (no point trying 3 models!)
      if (
        status === 401 ||
        msg.includes('API_KEY_INVALID') ||
        msg.includes('API key not valid') ||
        msg.includes('API key expired')
      ) {
        throw err;
      }

      // Retry without responseSchema if 400 schema error on this model
      if (status === 400 && (msg.includes('schema') || msg.includes('response_schema') || msg.includes('thinking'))) {
        try {
          const fallbackPrompt = `${systemInstruction}\n\nالتزم بهذا الهيكل الدقيق في JSON:\n{"title":"...","summary":"...","keyFacts":["..."],"stages":[{"title":"...","subtitle":"...","questions":[{"type":"mcq|true_false_fix|fill_blank|matching|story","prompt":"...","rephrasedPrompt":"...","hint":"...","explanation":"...","options":["..."],"correctIndex":0,"isTrue":true,"correctedStatement":"...","sentenceWithBlank":"... ___ ...","correctWord":"...","wordBank":["..."],"pairs":[{"left":"...","right":"..."}],"storyContext":"..."}]}]}`;
          const rawNoSchema = await callGeminiRestSingleModel({
            apiKey,
            modelName: modelName.includes('2.5') ? 'gemini-2.0-flash' : modelName,
            systemInstruction: fallbackPrompt,
            parts,
            useSchema: false,
            timeoutMs: 16000,
            parentSignal: input.signal,
          });
          if (rawNoSchema) {
            const parsed = extractCleanJsonObject(rawNoSchema);
            const lesson = sanitizeGeneratedLesson(parsed, {
              subject: input.subject,
              grade: input.grade,
              lessonTitle: input.lessonTitle,
            });
            return { lesson, modelUsed: modelName };
          }
        } catch (innerErr) {
          lastErr = innerErr;
        }
      }
    }
  }

  throw lastErr || new Error('انتهت مهلة الاتصال بنماذج Gemini. يرجى المحاولة مرة أخرى.');
}

// ============================================================================
// INSTANT LOCAL SMART LESSON BUILDER (< 50ms, works 100% offline / zero API key)
// Parses Arabic lesson text, definitions, bullet points, or Q&A lines into
// real interactive micro-learning stages with all 5 question types!
// ============================================================================

const ARABIC_STOP_WORDS = new Set([
  'في', 'من', 'إلى', 'الى', 'على', 'عن', 'مع', 'هذا', 'هذه', 'ذلك', 'تلك',
  'التي', 'الذي', 'الذين', 'كان', 'كانت', 'يكون', 'تكون', 'هو', 'هي', 'هم',
  'أن', 'إن', 'ان', 'لا', 'لم', 'لن', 'ما', 'قد', 'كل', 'بعض', 'أو', 'او',
  'ثم', 'حتى', 'بين', 'فوق', 'تحت', 'قبل', 'بعد', 'عند', 'عبر', 'خلال',
  'جدا', 'جداً', 'أيضا', 'أيضاً', 'مثل', 'كما', 'لأن', 'لان', 'حيث', 'وهو', 'وهي',
]);

function extractArabicKeywords(sentences: string[]): string[] {
  const words: string[] = [];
  for (const s of sentences) {
    const tokens = s
      .replace(/[.,،؛:؟!()«»"'\-–—0-9٠-٩]/g, ' ')
      .split(/\s+/)
      .map((w) => w.trim())
      .filter((w) => w.length >= 3 && !ARABIC_STOP_WORDS.has(w));
    for (const t of tokens) {
      if (!words.includes(t)) {
        words.push(t);
      }
    }
  }
  return words;
}

export function generateLessonLocallyInstant(input: {
  subject: string;
  grade: number;
  lessonTitle?: string;
  sourceText: string;
  stageCount?: number;
}): Lesson {
  const now = Date.now();
  const grade = Math.min(5, Math.max(2, Math.trunc(input.grade))) as GradeLevel;
  const rawText = input.sourceText.trim();

  // Split text into meaningful factual sentences / lines
  const rawLines = rawText
    .split(/[\n.!؟؛]+/)
    .map((line) => line.replace(/^[\s\-•*0-9٠-٩.)]+/, '').trim())
    .filter((line) => line.length >= 8);

  const baseFacts =
    rawLines.length > 0
      ? rawLines
      : [rawText || `مراجعة أساسية في مادة ${input.subject}`];

  // Ensure we have enough statements to build rich questions
  const facts = [...baseFacts];
  while (facts.length < 5) {
    facts.push(baseFacts[facts.length % baseFacts.length]);
  }

  const allKeywords = extractArabicKeywords(baseFacts);
  const fallbackDistractors = ['الشمس', 'الماء', 'الكتاب', 'المعلم', 'القاعدة', 'المثال', 'النتيجة', 'العنصر'];
  const wordPool = Array.from(new Set([...allKeywords, ...fallbackDistractors]));

  const pickDistractors = (exclude: string, count: number): string[] => {
    const picked: string[] = [];
    for (const w of wordPool) {
      if (w !== exclude && !exclude.includes(w) && !picked.includes(w)) {
        picked.push(w);
        if (picked.length >= count) break;
      }
    }
    while (picked.length < count) {
      picked.push(`خيار ${picked.length + 1}`);
    }
    return picked;
  };

  // Detect "Term : Definition" or "Term هو ..." pairs for matching & MCQ
  const extractedPairs: Array<{ left: string; right: string }> = [];
  for (const line of baseFacts) {
    const colonParts = line.split(/[:–—-]/).map((s) => s.trim()).filter(Boolean);
    if (colonParts.length >= 2 && colonParts[0].length <= 32 && colonParts[1].length >= 4) {
      extractedPairs.push({
        left: colonParts[0],
        right: colonParts.slice(1).join(' ').slice(0, 55),
      });
      continue;
    }
    const pronounMatch = line.match(/^([^\s]+(?:\s+[^\s]+){0,2})\s+(?:هو|هي|هم|عبارة عن|تسمى|يسمى)\s+(.+)$/);
    if (pronounMatch) {
      extractedPairs.push({
        left: pronounMatch[1].trim(),
        right: pronounMatch[2].trim().slice(0, 55),
      });
    }
  }

  while (extractedPairs.length < 3) {
    const idx = extractedPairs.length;
    const f = facts[idx % facts.length];
    const words = f.split(/\s+/).filter(Boolean);
    const left = words.slice(0, Math.min(2, words.length)).join(' ') || `معلومة ${idx + 1}`;
    const right = words.slice(Math.min(2, words.length)).join(' ').slice(0, 55) || f.slice(0, 55);
    extractedPairs.push({ left, right: right || f });
  }

  const desiredStages = Math.min(3, Math.max(1, Number(input.stageCount) || 1));
  const stages: Stage[] = [];

  for (let sIdx = 0; sIdx < desiredStages; sIdx++) {
    const offset = (sIdx * 3) % facts.length;
    const f1 = facts[offset % facts.length];
    const f2 = facts[(offset + 1) % facts.length];
    const f3 = facts[(offset + 2) % facts.length];
    const f4 = facts[(offset + 3) % facts.length];

    // 1. Fill in the blank from f1
    const f1Keywords = extractArabicKeywords([f1]);
    const targetWord = f1Keywords[f1Keywords.length - 1] || f1.split(/\s+/).pop() || 'المعلومة';
    const blankSentence = f1.includes(targetWord)
      ? f1.replace(targetWord, '___')
      : `${f1} ___`;
    const bankDistractors = pickDistractors(targetWord, 3);
    const wordBank = [targetWord, ...bankDistractors].sort((a, b) => a.localeCompare(b, 'ar'));

    // 2. True / False Fix from f2
    const isTrueCard = sIdx % 2 === 0;
    let tfPrompt = f2;
    if (!isTrueCard) {
      const f2Kw = extractArabicKeywords([f2])[0];
      const replacement = pickDistractors(f2Kw || '', 1)[0];
      if (f2Kw && replacement && f2.includes(f2Kw)) {
        tfPrompt = f2.replace(f2Kw, replacement);
      } else {
        tfPrompt = `لا ينطبق ما يلي على الدرس: ${f2}`;
      }
    }

    // 3. MCQ from f3
    const f3Kw = extractArabicKeywords([f3]);
    const mcqAnswer = f3Kw[0] || targetWord;
    const mcqQuestionStem = f3.includes(mcqAnswer)
      ? `ما الكلمة الصحيحة التي تُكمل المعلومة: «${f3.replace(mcqAnswer, '......')}»؟`
      : `أيٌّ مما يلي ورد بشكل صحيح في درس ${input.subject}؟`;
    const mcqOptionsRaw = f3.includes(mcqAnswer)
      ? [mcqAnswer, ...pickDistractors(mcqAnswer, 3)]
      : [
          f3.slice(0, 65),
          `عبارة غير مذكورة في درس ${input.subject}`,
          'لا توجد علاقة بين عناصر الدرس',
          'عكس القاعدة المذكورة في الملخص',
        ];
    const correctVal = mcqOptionsRaw[0];
    const mcqOptions = [...mcqOptionsRaw];
    // Swap position deterministically so answer isn't always index 0
    const targetPos = (sIdx + 1) % mcqOptions.length;
    [mcqOptions[0], mcqOptions[targetPos]] = [mcqOptions[targetPos], mcqOptions[0]];
    const mcqCorrectIdx = mcqOptions.indexOf(correctVal);

    // 4. Matching pairs
    const stagePairs = extractedPairs.slice(0, 3);

    // 5. Story question from f4
    const f4Kw = extractArabicKeywords([f4])[0] || mcqAnswer;
    const storyOptions = [f4.slice(0, 70), ...pickDistractors(f4Kw, 3).map((d) => `الاعتماد على ${d} فقط`)];

    const stageQuestions: Question[] = [
      {
        id: `q_loc_${now}_${sIdx}_0`,
        type: 'mcq',
        prompt: mcqQuestionStem,
        rephrasedPrompt: `لنتأكد من تثبيت الفكرة: ${mcqQuestionStem}`,
        options: mcqOptions,
        correctIndex: Math.max(0, mcqCorrectIdx),
        hint: 'تذكّر الجمل الأساسية التي وردت في ملخص الدرس.',
        explanation: `أحسنت! المعلومة الصحيحة من الدرس هي: ${f3}`,
      },
      {
        id: `q_loc_${now}_${sIdx}_1`,
        type: 'true_false_fix',
        prompt: tfPrompt,
        rephrasedPrompt: `هل هذه العبارة صحيحة أم خاطئة وفق الدرس: «${tfPrompt}»؟`,
        isTrue: isTrueCard,
        correctedStatement: f2,
        hint: 'قارن كل كلمة في العبارة بما قرأته في بطاقات التذكير.',
        explanation: `المعلومة الدقيقة في الدرس: ${f2}`,
      },
      {
        id: `q_loc_${now}_${sIdx}_2`,
        type: 'fill_blank',
        prompt: 'اختر الكلمة الصحيحة لإكمال الجملة التالية من الدرس:',
        rephrasedPrompt: 'أكمل الفراغ بالكلمة الدقيقة لتثبيت المعلومة:',
        sentenceWithBlank: blankSentence,
        correctWord: targetWord,
        wordBank,
        hint: `الكلمة المطلوبة تتكون من ${targetWord.length} حروف تقريباً ووردت في النص.`,
        explanation: `رائع! الجملة الكاملة هي: ${f1}`,
      },
      {
        id: `q_loc_${now}_${sIdx}_3`,
        type: 'matching',
        prompt: 'صِل كل عنصر من العمود الأول بما يناسبه من العمود الثاني:',
        rephrasedPrompt: 'طابق بين المفاهيم التالية وما يرتبط بها في الدرس:',
        pairs: stagePairs,
        hint: 'ابدأ بالعنصر الأوضح لك أولاً ثم أكمل البقية.',
        explanation: 'توصيل ممتاز! ربط المفاهيم ببعضها يثبّت المعلومة في الذاكرة طويلة المدى.',
      },
      {
        id: `q_loc_${now}_${sIdx}_4`,
        type: 'story',
        storyContext: `أثناء الاستعداد لامتحان مادة ${input.subject}، سأل زميلك سؤالاً سريعاً حول إحدى نقاط الدرس المهمة للتأكد من فهمه.`,
        prompt: 'أي معلومة من المعلومات التالية هي المعلومة الصحيحة التي وردت في درسنا؟',
        rephrasedPrompt: 'اختر العبارة الصحيحة تماماً كما جاءت في مراجعة الدرس:',
        options: storyOptions,
        correctIndex: 0,
        hint: 'ابحث عن العبارة الكاملة المتطابقة مع نص المراجعة.',
        explanation: `بطل المراجعة! بالفعل: ${f4}`,
      },
    ];

    stages.push({
      id: `st_loc_${now}_${sIdx}`,
      title:
        desiredStages === 1
          ? 'محطة المراجعة السريعة'
          : `المحطة ${sIdx + 1}: تثبيت أفكار الدرس`,
      subtitle: '5 أسئلة تفاعلية متنوعة من نص المراجعة',
      questions: stageQuestions,
    });
  }

  const inferredTitle =
    (input.lessonTitle || '').trim() ||
    baseFacts[0].split(/\s+/).slice(0, 5).join(' ') ||
    `مراجعة ${input.subject}`;

  const keyFacts = baseFacts.slice(0, 4);

  return {
    id: `lesson_${now}`,
    title: inferredTitle,
    subject: input.subject,
    grade,
    summary: `رحلة تعليمية تفاعلية في مادة ${input.subject} تشرح أهم الأفكار بأسلوب مبسّط ثم تثبّتها بالألعاب.`,
    storyHook: `مرحباً بك في مغامرة «${inferredTitle}»! تعالَ نكتشف أسرار الدرس خطوة بخطوة مع الرفيق نُور ثم ننطلق لتحدي النجوم!`,
    interactiveSlides: buildFallbackInteractiveSlides(stages, keyFacts, input.subject, now),
    keyFacts,
    stages,
    createdAt: new Date().toISOString(),
    isDemo: false,
  };
}
