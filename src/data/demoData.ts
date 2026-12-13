import type { AppState, AvatarOption, GradeLevel, Lesson, Question } from '../types';

export const COMPANION_IMAGE = '/src/assets/images/hero_study_companion_1797019807648.jpg';

export const AVATAR_OPTIONS: AvatarOption[] = [
  {
    id: 'scientist_girl',
    label: 'العالمة الصغيرة',
    imageUrl: '/src/assets/images/avatar_scientist_girl_1797019811420.jpg',
    fallbackBg: 'from-emerald-100 to-sky-100',
  },
  {
    id: 'explorer_boy',
    label: 'المستكشف الذكي',
    imageUrl: '/src/assets/images/avatar_explorer_boy_1797019808140.jpg',
    fallbackBg: 'from-sky-100 to-cyan-100',
  },
  {
    id: 'astronaut_kid',
    label: 'رائد الفضاء',
    imageUrl: '/src/assets/images/avatar_astronaut_kid_1797019811197.jpg',
    fallbackBg: 'from-indigo-100 to-sky-100',
  },
  {
    id: 'artist_girl',
    label: 'نجمة الإبداع',
    imageUrl: '/src/assets/images/avatar_artist_girl_1797019810697.jpg',
    fallbackBg: 'from-amber-100 to-rose-100',
  },
  {
    id: 'companion_fox',
    label: 'نُور الرفيق',
    imageUrl: COMPANION_IMAGE,
    fallbackBg: 'from-sky-100 to-amber-100',
  },
];

export const SUBJECT_LIST = [
  'التربية الإسلامية',
  'القرآن الكريم والتجويد',
  'العلوم',
  'اللغة العربية',
  'الرياضيات',
  'الدراسات الاجتماعية',
  'اللغة الإنجليزية',
] as const;

export interface CuteSticker {
  id: string;
  emoji: string;
  title: string;
  bg: string;
}

export const CUTE_STICKERS: CuteSticker[] = [
  { id: 'crown', emoji: '👑', title: 'تاج الأميرة الذكية', bg: 'bg-pink-50 border-pink-200' },
  { id: 'butterfly', emoji: '🦋', title: 'فراشة التفوق', bg: 'bg-purple-50 border-purple-200' },
  { id: 'flower', emoji: '🌸', title: 'زهرة الإبداع', bg: 'bg-rose-50 border-rose-200' },
  { id: 'unicorn', emoji: '🦄', title: 'نجمة الخيال', bg: 'bg-fuchsia-50 border-fuchsia-200' },
  { id: 'diamond', emoji: '💎', title: 'ماسة الإتقان', bg: 'bg-sky-50 border-sky-200' },
  { id: 'rainbow', emoji: '🌈', title: 'قوس السعادة', bg: 'bg-amber-50 border-amber-200' },
  { id: 'heart_star', emoji: '💖', title: 'قلب التميز', bg: 'bg-pink-50 border-pink-200' },
  { id: 'trophy', emoji: '🏆', title: 'كأس البطولة', bg: 'bg-yellow-50 border-yellow-200' },
];

export const GRADE_LABELS: Record<GradeLevel, string> = {
  2: 'الصف الثاني الابتدائي',
  3: 'الصف الثالث الابتدائي',
  4: 'الصف الرابع الابتدائي',
  5: 'الصف الخامس الابتدائي',
};

export const GRADE_SHORT_LABELS: Record<GradeLevel, string> = {
  2: 'الصف الثاني',
  3: 'الصف الثالث',
  4: 'الصف الرابع',
  5: 'الصف الخامس',
};

export interface CompanionLevel {
  level: number;
  title: string;
  minStars: number;
  nextStars: number;
  message: string;
}

export const COMPANION_LEVELS: CompanionLevel[] = [
  {
    level: 1,
    title: 'مستكشف البدايات',
    minStars: 0,
    nextStars: 40,
    message: 'هيا نجمع أول نجومنا معاً في رحلة الامتحان!',
  },
  {
    level: 2,
    title: 'قارئ النجوم',
    minStars: 40,
    nextStars: 100,
    message: 'رائع! ذاكرتك تصبح أقوى مع كل محطة تنهيها.',
  },
  {
    level: 3,
    title: 'صائد المعلومات',
    minStars: 100,
    nextStars: 180,
    message: 'ممتاز! أنت تتقدم بثبات نحو التفوق في الامتحان.',
  },
  {
    level: 4,
    title: 'عبقري المراجعة',
    minStars: 180,
    nextStars: 280,
    message: 'مذهل! أصبحت جاهزاً للتحديات الصعبة بثقة عالية.',
  },
  {
    level: 5,
    title: 'بطل الامتحان الذهبي',
    minStars: 280,
    nextStars: 280,
    message: 'قمة التألق! وصلت إلى أعلى مستوى في رحلة شاطر.',
  },
];

export function getCompanionLevel(lifetimeStars: number): CompanionLevel {
  for (let i = COMPANION_LEVELS.length - 1; i >= 0; i--) {
    if (lifetimeStars >= COMPANION_LEVELS[i].minStars) {
      return COMPANION_LEVELS[i];
    }
  }
  return COMPANION_LEVELS[0];
}

export function getQuestionAnswerSummary(q: Question): string {
  if (q.type === 'mcq' || q.type === 'story') {
    const idx = q.correctIndex ?? 0;
    return q.options?.[idx] ?? q.explanation;
  }
  if (q.type === 'true_false_fix') {
    return `${q.isTrue ? 'صحيح' : 'خطأ'} — ${q.correctedStatement || q.explanation}`;
  }
  if (q.type === 'fill_blank') {
    return q.correctWord || q.explanation;
  }
  if (q.type === 'matching' && q.pairs) {
    return q.pairs.map((p) => `${p.left}: ${p.right}`).join(' · ');
  }
  return q.explanation;
}

export const DEMO_LESSONS: Lesson[] = [
  {
    id: 'demo_science_plants',
    title: 'أجزاء النبات واحتياجاته',
    subject: 'العلوم',
    grade: 2,
    summary: 'نتعرف في هذا الدرس على أجزاء النبات الأساسية ووظيفة كل جزء، وما يحتاج إليه النبات لينمو ويصنع غذاءه.',
    keyFacts: [
      'الجذور تثبّت النبات في التربة وتمتص الماء والأملاح المعدنية.',
      'الساق تحمل الأوراق وتنقل الماء والغذاء إلى بقية أجزاء النبات.',
      'الأوراق هي مصنع الغذاء في النبات وتستخدم ضوء الشمس والهواء والماء.',
      'يحتاج النبات لينمو إلى: ضوء الشمس، الماء، الهواء، والتربة المناسبة.',
    ],
    createdAt: '2026-12-09T09:00:00.000Z',
    isDemo: true,
    stages: [
      {
        id: 'st_sci_1',
        title: 'المحطة الأولى: أجزاء النبات العجيبة',
        subtitle: 'وظيفة الجذور والساق والأوراق والزهرة',
        questions: [
          {
            id: 'q_sci_1',
            type: 'mcq',
            prompt: 'أي جزء من النبات يمتص الماء والأملاح من التربة؟',
            rephrasedPrompt: 'ما الجزء المختبئ تحت التربة والذي يشرب منه النبات الماء؟',
            options: ['الأوراق', 'الجذور', 'الأزهار', 'البذور'],
            correctIndex: 1,
            hint: 'هذا الجزء ينمو داخل التربة في الأسفل ليثبّت النبات.',
            explanation: 'أحسنت! الجذور تثبّت النبات في التربة وتمتص الماء والأملاح المعدنية.',
          },
          {
            id: 'q_sci_2',
            type: 'true_false_fix',
            prompt: 'تقوم الأوراق بصنع الغذاء للنبات بمساعدة ضوء الشمس.',
            rephrasedPrompt: 'هل الأوراق هي الجزء المسؤول عن صنع غذاء النبات؟',
            isTrue: true,
            correctedStatement: 'الأوراق هي مصنع الغذاء في النبات باستخدام ضوء الشمس والماء والهواء.',
            hint: 'تذكّر ما هو «مصنع الغذاء» الأخضر في النبات.',
            explanation: 'صحيح! الأوراق الخضراء تصنع غذاء النبات بمساعدة ضوء الشمس.',
          },
          {
            id: 'q_sci_3',
            type: 'fill_blank',
            prompt: 'أكمل الجملة التالية بالكلمة الصحيحة:',
            rephrasedPrompt: 'اختر اسم الجزء الذي ينقل الماء للأعلى مثل الأنبوب:',
            sentenceWithBlank: 'تنقل ___ الماء من الجذور إلى الأوراق وتحمل النبات.',
            correctWord: 'الساق',
            wordBank: ['الساق', 'التربة', 'البذرة', 'الثمرة'],
            hint: 'تقف منتصبة فوق التربة وتصل بين الجذور والأوراق.',
            explanation: 'ممتاز! الساق تحمل الأوراق وتنقل الماء والغذاء داخل النبات.',
          },
          {
            id: 'q_sci_4',
            type: 'matching',
            prompt: 'صِل كل جزء من أجزاء النبات بوظيفته الصحيحة:',
            rephrasedPrompt: 'طابق بين أجزاء النبات ومهمة كل جزء منها:',
            pairs: [
              { left: 'الجذور', right: 'تمتص الماء وتثبت النبات' },
              { left: 'الأوراق', right: 'تصنع الغذاء بضوء الشمس' },
              { left: 'الساق', right: 'تنقل الماء وتحمل الأوراق' },
            ],
            hint: 'ابدأ بالجذور لأنها دائماً في التربة لامتصاص الماء.',
            explanation: 'رائع جداً! كل جزء في النبات يعمل بتعاون مذهل مع بقية الأجزاء.',
          },
          {
            id: 'q_sci_5',
            type: 'story',
            storyContext: 'زرعت سارة وردة جميلة في أصيص صغير، ولاحظت بعد أيام أن أوراقها تذبل رغم وجودها في الشمس، فعندما لمست التربة وجدتها جافة تماماً.',
            prompt: 'ما الذي ينقص نبتة سارة الآن حتى تعود خضراء ونشيطة؟',
            rephrasedPrompt: 'عندما تكون تربة النبتة جافة تماماً، ماذا تحتاج سارة أن تعطيها؟',
            options: ['الماء', 'الرمل الجاف', 'الصخور', 'الظلام'],
            correctIndex: 0,
            hint: 'انظر إلى حالة التربة في القصة: لقد كانت جافة تماماً!',
            explanation: 'إجابة ذكية! النبات يحتاج إلى الماء باستمرار لتنقل الجذور الغذاء وتبقى الأوراق نضرة.',
          },
        ],
      },
      {
        id: 'st_sci_2',
        title: 'المحطة الثانية: سرّ نمو النبات',
        subtitle: 'احتياجات النبات والزهرة والبذور',
        questions: [
          {
            id: 'q_sci_6',
            type: 'true_false_fix',
            prompt: 'يستطيع النبات الأخضر أن ينمو بصحة جيدة داخل خزانة مظلمة تماماً لأسابيع.',
            rephrasedPrompt: 'هل يعيش النبات الأخضر ويكبر بشكل سليم بدون ضوء الشمس أبداً؟',
            isTrue: false,
            correctedStatement: 'يحتاج النبات الأخضر إلى ضوء الشمس ليصنع غذاءه وينمو بصحة جيدة.',
            hint: 'كيف تصنع الأوراق الغذاء إذا لم يصلها الضوء؟',
            explanation: 'أحسنت التصحيح! ضوء الشمس ضروري جداً ليصنع النبات غذاءه ولا يذبل.',
          },
          {
            id: 'q_sci_7',
            type: 'fill_blank',
            prompt: 'أكمل العبارة العلمية التالية:',
            rephrasedPrompt: 'ما الذي ينمو بداخل الثمرة لينتج نباتاً جديداً؟',
            sentenceWithBlank: 'توجد ___ داخل الثمرة وعندما نزرعها ينمو نبات جديد.',
            correctWord: 'البذور',
            wordBank: ['البذور', 'الأشواك', 'الجذور', 'السحب'],
            hint: 'تراها صغيرة داخل التفاحة أو البطيخ عندما نأكلها.',
            explanation: 'ممتاز! البذور تحمل بداية نبات جديد ينمو عندما تتوفر له التربة والماء والشمس.',
          },
          {
            id: 'q_sci_8',
            type: 'mcq',
            prompt: 'ما الاحتياجات الأربعة الأساسية التي تساعد معظم النباتات على النمو؟',
            rephrasedPrompt: 'أي مجموعة تحتوي فقط على ما يحتاجه النبات لينمو؟',
            options: [
              'الماء والهواء وضوء الشمس والتربة',
              'الماء والملح والثلج والظلام',
              'الحليب والهواء والورق والضوء',
              'التراب والصخور والحديد والظل',
            ],
            correctIndex: 0,
            hint: 'ابحث عن المجموعة التي تضم الماء وضوء الشمس والهواء.',
            explanation: 'بطل العلوم! الماء والهواء وضوء الشمس والتربة هي سرّ نمو النبات السليم.',
          },
          {
            id: 'q_sci_9',
            type: 'story',
            storyContext: 'أحضر عمر نبتتين متشابهتين؛ وضع الأولى بجانب النافذة المشمسة وسقاها، ووضع الثانية داخل صندوق مغلق بدون ضوء وسقاها.',
            prompt: 'ماذا سيلحظ عمر على النبتة الأولى التي بجانب النافذة بعد أسبوع؟',
            rephrasedPrompt: 'أي النبتتين ستنمو بقوة وتبقى أوراقها خضراء زاهية؟',
            options: [
              'ستنمو وتبقى أوراقها خضراء قوية',
              'ستذبل فوراً بسبب الشمس',
              'ستتحول جذورها إلى أزهار',
              'لن تتغير أبداً ولن تحتاج للماء',
            ],
            correctIndex: 0,
            hint: 'النبتة الأولى حصلت على الماء والهواء وضوء الشمس معاً.',
            explanation: 'رائع! لأنها حصلت على ضوء الشمس والماء والهواء فستنمو بقوة وحيوية.',
          },
          {
            id: 'q_sci_10',
            type: 'matching',
            prompt: 'صِل كل احتياج للنبات بفائدته المهمة:',
            rephrasedPrompt: 'اربط كل عنصر من احتياجات النبات بدوره:',
            pairs: [
              { left: 'ضوء الشمس', right: 'يساعد الأوراق على صنع الغذاء' },
              { left: 'التربة', right: 'تثبت الجذور وتعطي الأملاح' },
              { left: 'البذور', right: 'نزرعها لينمو نبات جديد' },
            ],
            hint: 'التربة هي البيت الذي تعيش فيه الجذور.',
            explanation: 'إتقان 100%! أصبحت تعرف كل أسرار حياة النبات.',
          },
        ],
      },
    ],
  },
  {
    id: 'demo_arabic_sentences',
    title: 'أقسام الكلام والجملة الاسمية والفعلية',
    subject: 'اللغة العربية',
    grade: 4,
    summary: 'نراجع في هذا الدرس الفرق بين الاسم والفعل والحرف، وكيف نميّز الجملة الاسمية (المبتدأ والخبر) من الجملة الفعلية (الفعل والفاعل).',
    keyFacts: [
      'أقسام الكلام في اللغة العربية ثلاثة: الاسم، والفعل، والحرف.',
      'الجملة الاسمية تبدأ باسم، وتتكون من ركنين أساسيين هما: المبتدأ والخبر.',
      'الجملة الفعلية تبدأ بفعل (ماضٍ أو مضارع أو أمر)، ومن أركانها: الفعل والفاعل.',
      'الفعل الماضي دلّ على حدث انتهى (كتبَ)، والمضارع يحدث الآن (يكتبُ)، والأمر يدل على طلب (اكتبْ).',
    ],
    createdAt: '2026-12-10T10:30:00.000Z',
    isDemo: true,
    stages: [
      {
        id: 'st_ar_1',
        title: 'المحطة الأولى: أقسام الكلام الثلاثة',
        subtitle: 'التمييز السريع بين الاسم والفعل والحرف',
        questions: [
          {
            id: 'q_ar_1',
            type: 'mcq',
            prompt: 'ما نوع الكلمة التي تحتها تركيز في عبارة: «يقرأُ الطالبُ القصةَ» — كلمة (يقرأُ)؟',
            rephrasedPrompt: 'كلمة «يقرأُ» تدل على عمل يحدث الآن، فما قسمها من الكلام؟',
            options: ['اسم إنسان', 'فعل مضارع', 'حرف جر', 'فعل أمر'],
            correctIndex: 1,
            hint: 'لاحظ أنها تدل على حركة وعمل يحدث في الوقت الحاضر وتبدأ بحرف الياء.',
            explanation: 'ممتاز! «يقرأُ» فعل مضارع لأنه يدل على عمل يحدث في الزمن الحاضر.',
          },
          {
            id: 'q_ar_2',
            type: 'matching',
            prompt: 'صِل كل كلمة بقسم الكلام المناسب لها:',
            rephrasedPrompt: 'طابق بين الكلمات التالية ونوع كل كلمة:',
            pairs: [
              { left: 'المدرسةُ', right: 'اسم (يقبل الـ التعريف)' },
              { left: 'سافرَ', right: 'فعل ماضٍ (حدث وانتهى)' },
              { left: 'في', right: 'حرف جر' },
            ],
            hint: 'الكلمة التي تبدأ بـ (الـ) هي دائماً اسم.',
            explanation: 'أحسنت! التفريق بين الاسم والفعل والحرف هو مفتاح الإعراب الصحيح.',
          },
          {
            id: 'q_ar_3',
            type: 'fill_blank',
            prompt: 'أكمل الجملة التالية بحرف الجر المناسب:',
            rephrasedPrompt: 'اختر الحرف الصحيح لإتمام معنى الجملة:',
            sentenceWithBlank: 'وضعَ يوسفُ الكتابَ ___ الطاولةِ قبلَ المذاكرةِ.',
            correctWord: 'على',
            wordBank: ['على', 'قرأَ', 'كتابٌ', 'سريعٌ'],
            hint: 'نحتاج إلى حرف جر يدل على فوق الشيء.',
            explanation: 'رائع! «على» حرف جر يربط بين الكلمات ليتم المعنى.',
          },
          {
            id: 'q_ar_4',
            type: 'true_false_fix',
            prompt: 'كلمة «اكتبْ» هي فعل ماضٍ لأنها تدل على عمل انتهى في الماضي.',
            rephrasedPrompt: 'هل كلمة «اكتبْ» فعل ماضٍ أم فعل أمر؟',
            isTrue: false,
            correctedStatement: 'كلمة «اكتبْ» هي فعل أمر لأنها تدل على طلب القيام بالكتابة.',
            hint: 'عندما تقول لصديقك «اكتبْ»، هل تخبره عن الماضي أم تطلب منه فعلاً؟',
            explanation: 'تصويب رائع! «اكتبْ» فعل أمر يدل على الطلب، أما الماضي فهو «كتبَ».',
          },
          {
            id: 'q_ar_5',
            type: 'story',
            storyContext: 'في مسابقة اللغة العربية، سألت المعلمة: أي كلمة من الكلمات التالية تقبل دخول (الـ) والتنوين وتدل على معنى في نفسها دون زمن؟',
            prompt: 'أي كلمة يجب أن يختارها الفريق ليفوز بالنقطة؟',
            rephrasedPrompt: 'أي من الكلمات الآتية تُعد اسماً؟',
            options: ['حديقةٌ', 'ذهبَ', 'عن', 'اجلسْ'],
            correctIndex: 0,
            hint: 'جرّب إضافة (الـ) لكل كلمة: هل نقول «الحديقة» أم «الذهبَ»؟',
            explanation: 'بطل اللغة العربية! «حديقةٌ» اسم لأنها تقبل التنوين و(الـ) التعريف.',
          },
        ],
      },
      {
        id: 'st_ar_2',
        title: 'المحطة الثانية: الجملة الاسمية والفعلية',
        subtitle: 'المبتدأ والخبر مقابل الفعل والفاعل',
        questions: [
          {
            id: 'q_ar_6',
            type: 'mcq',
            prompt: 'ما نوع الجملة: «الشمسُ مشرقةٌ في الصباحِ»؟',
            rephrasedPrompt: 'بماذا بدأت جملة «الشمسُ مشرقةٌ»؟ وما نوعها؟',
            options: [
              'جملة اسمية لأنها تبدأ باسم',
              'جملة فعلية لأنها تبدأ بفعل',
              'جملة أمر لأنها تدل على طلب',
              'شبه جملة فقط',
            ],
            correctIndex: 0,
            hint: 'انظر إلى أول كلمة في الجملة: «الشمسُ» — هل هي اسم أم فعل؟',
            explanation: 'ممتاز! تبدأ باسم «الشمسُ» لذا فهي جملة اسمية، والشمسُ مبتدأ ومشرقةٌ خبر.',
          },
          {
            id: 'q_ar_7',
            type: 'fill_blank',
            prompt: 'أكمل القاعدة النحوية التالية:',
            rephrasedPrompt: 'ما الركنان الأساسيان اللذان تتكون منهما الجملة الاسمية؟',
            sentenceWithBlank: 'تتكون الجملة الاسمية من ركنين أساسيين هما المبتدأ و___.',
            correctWord: 'الخبر',
            wordBank: ['الخبر', 'الفاعل', 'الحرف', 'الأمر'],
            hint: 'هو الذي يخبرنا بمعلومة مفيدة عن المبتدأ.',
            explanation: 'صحيح تماماً! المبتدأ والخبر هما ركنا الجملة الاسمية وهما مرفوعان دائماً.',
          },
          {
            id: 'q_ar_8',
            type: 'true_false_fix',
            prompt: 'جملة «فازَ الفريقُ بالكأسِ» هي جملة فعلية، والفاعل فيها هو كلمة (الفريقُ).',
            rephrasedPrompt: 'في جملة «فازَ الفريقُ بالكأسِ»، هل كلمة «الفريقُ» هي الفاعل؟',
            isTrue: true,
            correctedStatement: 'نعم، «فازَ» فعل ماضٍ، و«الفريقُ» فاعل مرفوع لأنه من قام بالفعل.',
            hint: 'اسأل نفسك: من الذي فاز؟ الإجابة هي الفاعل!',
            explanation: 'أحسنت! نسأل عن الفاعل بـ «من قام بالفعل؟» فيظهر لنا الفاعل فوراً.',
          },
          {
            id: 'q_ar_9',
            type: 'story',
            storyContext: 'طلب المعلم من يوسف تحويل الجملة الاسمية «الطالبُ يذاكرُ دروسَه» إلى جملة فعلية تبدأ بالفعل.',
            prompt: 'أي تحويل كتبه يوسف بشكل صحيح؟',
            rephrasedPrompt: 'كيف نحول «الطالبُ يذاكرُ دروسَه» لتصبح جملة فعلية؟',
            options: [
              'يذاكرُ الطالبُ دروسَه',
              'دروسَه الطالبُ يذاكرُ',
              'الطالبُ المجتهدُ يذاكرُ',
              'في المدرسةِ الطالبُ',
            ],
            correctIndex: 0,
            hint: 'اجعل الفعل «يذاكرُ» في بداية الجملة مباشرة.',
            explanation: 'إجابة ذكية! عندما نضع الفعل في البداية تتحول فوراً إلى جملة فعلية.',
          },
          {
            id: 'q_ar_10',
            type: 'matching',
            prompt: 'صِل كل جملة أو ركن بوصفه الصحيح:',
            rephrasedPrompt: 'اربط كل مثال بالقاعدة النحوية الصحيحة:',
            pairs: [
              { left: 'العلمُ نورٌ', right: 'جملة اسمية (مبتدأ + خبر)' },
              { left: 'رسمتْ سارةُ لوحةً', right: 'جملة فعلية (فعل + فاعل)' },
              { left: 'مَن قام بالفعل', right: 'الفاعل' },
            ],
            hint: 'لاحظ الكلمة الأولى في كل جملة لمعرفة نوعها فوراً.',
            explanation: 'عمل رائع! أصبحت تتقن التمييز بين الجملة الاسمية والفعلية بسهولة.',
          },
        ],
      },
    ],
  },
  {
    id: 'demo_islamic_pillars',
    title: 'مراجعة أركان الإسلام والوضوء وآداب المسلم',
    subject: 'التربية الإسلامية',
    grade: 3,
    summary: 'مراجعة ممتعة وسريعة لأركان الإسلام الخمسة، وفرائض الوضوء، وأجمل الأخلاق والآداب الإسلامية اليومية قبل الامتحان.',
    keyFacts: [
      'بُني الإسلام على خمسة أركان: الشهادتان، إقام الصلاة، إيتاء الزكاة، صوم رمضان، وحج البيت.',
      'الصلاة هي الركن الثاني من أركان الإسلام وعدد الصلوات المفروضة في اليوم والليلة 5 صلوات.',
      'نبدأ الوضوء وأعمالنا دائماً بقول «بسم الله» ونختم الطعام والشراب بقول «الحمد لله».',
      'الصدق والأمانة وبرّ الوالدين والابتسامة في وجه الآخرين من أحب الأخلاق في الإسلام.',
    ],
    createdAt: '2026-12-12T08:00:00.000Z',
    isDemo: true,
    stages: [
      {
        id: 'st_isl_1',
        title: 'المحطة الأولى: أركان الإسلام والصلاة',
        subtitle: 'تثبيت الأركان الخمسة والصلوات المفروضة',
        questions: [
          {
            id: 'q_isl_1',
            type: 'mcq',
            prompt: 'كم عدد أركان الإسلام التي بُني عليها ديننا الحنيف؟',
            rephrasedPrompt: 'على كم ركنٍ بُني الإسلام؟',
            options: ['خمسة أركان', 'ثلاثة أركان', 'سبعة أركان', 'أربعة أركان'],
            correctIndex: 0,
            hint: 'تذكّر الحديث الشريف: «بُني الإسلام على خمس...».',
            explanation: 'بارك الله فيكِ! بُني الإسلام على خمسة أركان عظيمة.',
          },
          {
            id: 'q_isl_2',
            type: 'fill_blank',
            prompt: 'أكملي الحديث الشريف بالكلمة الصحيحة:',
            rephrasedPrompt: 'ما الركن الثاني من أركان الإسلام بعد الشهادتين مباشرة؟',
            sentenceWithBlank: 'الركن الثاني من أركان الإسلام بعد الشهادتين هو إقام ___.',
            correctWord: 'الصلاة',
            wordBank: ['الصلاة', 'السفر', 'التجارة', 'القراءة'],
            hint: 'نؤديها خمس مرات في اليوم والليلة تقرباً لله.',
            explanation: 'ممتازة! إقام الصلاة هو الركن الثاني وعمود الدين.',
          },
          {
            id: 'q_isl_3',
            type: 'true_false_fix',
            prompt: 'يصوم المسلمون شهر رمضان المبارك كل عام وهو من أركان الإسلام.',
            rephrasedPrompt: 'هل صوم شهر رمضان ركن من أركان الإسلام الخمسة؟',
            isTrue: true,
            correctedStatement: 'صوم شهر رمضان هو الركن الرابع من أركان الإسلام الخمسة.',
            hint: 'تذكّري شهر الصيام والقرآن الكريم.',
            explanation: 'أحسنتِ! صوم رمضان ركن عظيم من أركان الإسلام.',
          },
          {
            id: 'q_isl_4',
            type: 'matching',
            prompt: 'صِلي كل عبادة بمعناها الصحيح:',
            rephrasedPrompt: 'طابقي بين كل ركن من أركان الإسلام ووصفه:',
            pairs: [
              { left: 'إقام الصلاة', right: '5 صلوات في اليوم والليلة' },
              { left: 'إيتاء الزكاة', right: 'مساعدة الفقراء والمحتاجين من المال' },
              { left: 'صوم رمضان', right: 'الإمساك عن المفطرات من الفجر للمغرب' },
            ],
            hint: 'الزكاة فيها عطاء ومساعدة للفقراء.',
            explanation: 'رائعة جداً! إتقان جميل لمعاني أركان الإسلام.',
          },
          {
            id: 'q_isl_5',
            type: 'story',
            storyContext: 'سمعت مريم أذان العصر وهي تلعب بألوانها، فتركت التلوين فوراً وذهبت لتتوضأ استعداداً للصلاة.',
            prompt: 'ماذا تقول مريم في بداية وضوئها؟',
            rephrasedPrompt: 'بماذا يبدأ المسلم الوضوء؟',
            options: ['بسم الله', 'تصبحون على خير', 'مع السلامة', 'شكراً لكم'],
            correctIndex: 0,
            hint: 'نقولها دائماً في بداية كل عمل طيب كالأكل والوضوء.',
            explanation: 'بطلة! نبدأ الوضوء بقول «بسم الله» اتباعاً لسنة نبينا ﷺ.',
          },
        ],
      },
    ],
  },
];

export function createInitialAppState(): AppState {
  const today = new Date().toISOString().slice(0, 10);
  return {
    version: 1,
    parentPin: '1234',
    soundEnabled: true,
    activeChildId: null,
    children: [
      {
        id: 'child_sara',
        name: 'سارة',
        grade: 2,
        avatarId: 'scientist_girl',
        stars: 35,
        lifetimeStars: 35,
        streakDays: 2,
        lastActiveDate: today,
        completedStages: {},
        weaknesses: {},
        badges: ['بداية موفقة'],
        stickers: ['crown', 'flower'],
        themeStyle: 'princess',
      },
      {
        id: 'child_youssef',
        name: 'يوسف',
        grade: 4,
        avatarId: 'explorer_boy',
        stars: 75,
        lifetimeStars: 95,
        streakDays: 4,
        lastActiveDate: today,
        completedStages: {
          st_ar_1: {
            stageId: 'st_ar_1',
            lessonId: 'demo_arabic_sentences',
            bestAccuracy: 80,
            starsEarned: 25,
            attempts: 1,
            completedAt: new Date(Date.now() - 86400000).toISOString(),
          },
        },
        weaknesses: {
          q_ar_4: {
            questionId: 'q_ar_4',
            lessonId: 'demo_arabic_sentences',
            stageId: 'st_ar_1',
            subject: 'اللغة العربية',
            lessonTitle: 'أقسام الكلام والجملة الاسمية والفعلية',
            prompt: 'كلمة «اكتبْ» هي فعل ماضٍ لأنها تدل على عمل انتهى في الماضي.',
            rephrasedPrompt: 'هل كلمة «اكتبْ» فعل ماضٍ أم فعل أمر؟',
            correctAnswerSummary: 'خطأ — كلمة «اكتبْ» هي فعل أمر لأنها تدل على طلب القيام بالكتابة.',
            wrongCount: 2,
            consecutiveCorrect: 0,
            mastered: false,
            lastMissedAt: new Date(Date.now() - 86400000).toISOString(),
          },
        },
        badges: ['بداية موفقة', 'متحدّي النحو'],
      },
    ],
    lessons: DEMO_LESSONS,
    rewards: [
      {
        id: 'rew_dinner',
        title: 'اختيار وجبة العشاء',
        description: 'أنت الشيف الصغير اليوم وتختار وجبة العشاء للعائلة!',
        costStars: 40,
        iconKey: 'dinner',
        active: true,
      },
      {
        id: 'rew_game',
        title: '30 دقيقة لعب إضافي',
        description: 'نصف ساعة إضافية من لعبتك المفضلة بعد المراجعة.',
        costStars: 55,
        iconKey: 'game',
        active: true,
      },
      {
        id: 'rew_movie',
        title: 'اختيار فيلم السهرة',
        description: 'تختار فيلم العائلة في عطلة نهاية الأسبوع مع الفشار.',
        costStars: 70,
        iconKey: 'movie',
        active: true,
      },
      {
        id: 'rew_outing',
        title: 'نزهة خاصة مع آيس كريم',
        description: 'مشوار ممتع للحديقة أو الملاهي مع الآيس كريم المفضل.',
        costStars: 110,
        iconKey: 'outing',
        active: true,
      },
    ],
    redemptions: [],
  };
}
