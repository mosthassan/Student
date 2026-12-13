import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Layers,
  Play,
  RotateCw,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import type { ChildProfile, Lesson } from '../types';
import { COMPANION_IMAGE, GRADE_LABELS, getQuestionAnswerSummary } from '../data/demoData';
import { playSparkleSound, playTapSound, speakArabic, stopSpeaking } from '../lib/audio';
import { AvatarImage } from './AvatarImage';
import { InteractiveLessonStory } from './InteractiveLessonStory';

interface LessonMapProps {
  child: ChildProfile;
  lesson: Lesson;
  soundEnabled?: boolean;
  onBack: () => void;
  onStartStage: (stageId: string) => void;
  onCompleteStory?: (lessonId: string, bonusStars: number) => void;
}

export const LessonMap: React.FC<LessonMapProps> = ({
  child,
  lesson,
  soundEnabled = true,
  onBack,
  onStartStage,
  onCompleteStory,
}) => {
  const isYounger = child.grade <= 3;
  const isGirlAvatar =
    child.avatarId === 'scientist_girl' ||
    child.avatarId === 'artist_girl' ||
    child.themeStyle === 'princess';
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);

  // Interactive Magic Flashcards & Story Mode State
  const [showStoryMode, setShowStoryMode] = useState(false);
  const [showFlashcards, setShowFlashcards] = useState(false);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [masteredCards, setMasteredCards] = useState<Record<number, boolean>>({});

  const allCards = useMemo(() => {
    const items: Array<{ question: string; answer: string; explanation: string }> = [];
    for (const st of lesson.stages) {
      for (const q of st.questions) {
        items.push({
          question: q.sentenceWithBlank
            ? q.sentenceWithBlank.replace('___', '......')
            : q.prompt,
          answer: getQuestionAnswerSummary(q),
          explanation: q.explanation,
        });
      }
    }
    return items;
  }, [lesson]);

  const handleReadFact = (text: string, idx: number) => {
    if (speakingIdx === idx) {
      stopSpeaking();
      setSpeakingIdx(null);
      return;
    }
    speakArabic(text, child.grade, {
      onStart: () => setSpeakingIdx(idx),
      onEnd: () => setSpeakingIdx(null),
    });
  };

  const activeCard = allCards[cardIdx];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      {/* Header & Back */}
      <div>
        <button
          type="button"
          onClick={() => {
            stopSpeaking();
            onBack();
          }}
          className="inline-flex items-center gap-2 min-h-[44px] px-3 -mr-3 rounded-xl text-sm font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة إلى دروسي</span>
        </button>

        <div className="mt-3 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className={`text-sm font-bold ${isGirlAvatar ? 'text-pink-700' : 'text-sky-700'}`}>
              {lesson.subject} · {GRADE_LABELS[lesson.grade]}
            </p>
            <h1
              className={`font-display font-extrabold text-slate-900 mt-1 ${
                isYounger ? 'text-2xl sm:text-4xl' : 'text-2xl sm:text-3xl'
              }`}
            >
              {lesson.title}
            </h1>
            <p
              className={`text-slate-600 mt-2 leading-relaxed ${
                isYounger ? 'text-base sm:text-lg' : 'text-sm sm:text-base'
              }`}
            >
              {lesson.summary}
            </p>
          </div>

          {allCards.length > 0 && (
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                setShowFlashcards((v) => !v);
                setFlipped(false);
              }}
              className={`min-h-[46px] px-4 py-2.5 rounded-2xl font-bold text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                showFlashcards
                  ? 'bg-slate-900 text-white'
                  : isGirlAvatar
                    ? 'bg-gradient-to-l from-pink-500 to-purple-500 text-white shadow-sm hover:opacity-95'
                    : 'bg-amber-500 text-white hover:bg-amber-600'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>{showFlashcards ? 'إغلاق البطاقات السحرية' : `البطاقات السحرية (${allCards.length}) ✨`}</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive Story & Concept Simplifier Hero Banner ("Learn First -> Then Play!") */}
      <section
        className={`rounded-3xl border-2 p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 ${
          isGirlAvatar
            ? 'bg-gradient-to-l from-pink-50 via-purple-50/80 to-amber-50/70 border-pink-200'
            : 'bg-gradient-to-l from-sky-50 via-indigo-50/60 to-amber-50/60 border-sky-200'
        }`}
      >
        <div className="flex items-start gap-4">
          <AvatarImage
            src={COMPANION_IMAGE}
            alt="الرفيق نُور يشرح الدرس"
            sizeClass="w-16 h-16 sm:w-20 sm:h-20"
            className="rounded-2xl border border-white shadow-sm shrink-0"
          />
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/90 border border-slate-200 text-[11px] font-extrabold text-purple-800 mb-1.5">
              <Wand2 className="w-3.5 h-3.5 text-purple-600" />
              <span>
                {(child.exploredLessonIds || []).includes(lesson.id)
                  ? 'تم استكشاف الشرح التفاعلي ✓'
                  : 'الخطوة الأولى الموصى بها (+10 نجوم هدية)'}
              </span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
              افهم الدرس كقصة ممتعة قبل الاختبار! ✨
            </h2>
            <p className="text-xs sm:text-sm text-slate-700 mt-1 leading-relaxed max-w-xl">
              {lesson.storyHook ||
                'شرائح تفاعلية مصوّرة بالصوت والأمثلة اليومية و«شفرات الحفظ الذكية» لتفهم كل نقطة في دقيقة واحدة بدون ملل.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            playTapSound(soundEnabled);
            stopSpeaking();
            setShowStoryMode(true);
          }}
          className={`w-full sm:w-auto min-h-[50px] px-6 py-3 rounded-2xl text-white font-display font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 shadow-sm transition-all cursor-pointer ${
            isGirlAvatar
              ? 'bg-gradient-to-l from-purple-600 to-pink-600 hover:opacity-95'
              : 'bg-sky-600 hover:bg-sky-700'
          }`}
        >
          <Wand2 className="w-4 h-4" />
          <span>ابدأ رحلة الفهم السريع</span>
        </button>
      </section>

      {showStoryMode && (
        <InteractiveLessonStory
          child={child}
          lesson={lesson}
          soundEnabled={soundEnabled}
          alreadyExplored={(child.exploredLessonIds || []).includes(lesson.id)}
          onCompleteStory={(bonusStars) => {
            onCompleteStory?.(lesson.id, bonusStars);
          }}
          onStartFirstStage={() => {
            setShowStoryMode(false);
            if (lesson.stages[0]) {
              onStartStage(lesson.stages[0].id);
            }
          }}
          onClose={() => setShowStoryMode(false)}
        />
      )}

      {/* Interactive Magic Flashcards Play Mode */}
      {showFlashcards && activeCard && (
        <section
          aria-label="البطاقات السحرية للمراجعة"
          className="rounded-3xl bg-gradient-to-br from-pink-50 via-purple-50/70 to-amber-50/60 border border-pink-200 p-5 sm:p-7 space-y-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-pink-600" />
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                لعبة البطاقة السحرية — اضغطي لتكشفي الإجابة!
              </h2>
            </div>
            <span className="text-xs font-bold text-pink-800 bg-white px-3 py-1 rounded-full border border-pink-200 tabular-nums">
              {cardIdx + 1} / {allCards.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              setFlipped((f) => !f);
            }}
            className={`w-full min-h-[210px] rounded-3xl border-2 p-6 sm:p-8 text-center flex flex-col items-center justify-center gap-4 transition-all cursor-pointer shadow-sm ${
              flipped
                ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                : 'bg-white border-pink-300 text-slate-900 hover:border-pink-400'
            }`}
          >
            <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-white/90 border border-slate-200 text-slate-600">
              {flipped ? 'الإجابة الصحيحة ✨' : 'السؤال ❓'}
            </span>

            <p
              className={`font-display font-extrabold leading-snug max-w-2xl ${
                isYounger ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl'
              }`}
            >
              {flipped ? activeCard.answer : activeCard.question}
            </p>

            {flipped && activeCard.explanation && (
              <p className="text-sm text-emerald-800 max-w-xl leading-relaxed">
                {activeCard.explanation}
              </p>
            )}

            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 mt-1">
              <RotateCw className="w-3.5 h-3.5" />
              <span>{flipped ? 'اضغطي للعودة للسؤال' : 'اضغطي لقلب البطاقة'}</span>
            </span>
          </button>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setFlipped(false);
                  setCardIdx((i) => (i - 1 + allCards.length) % allCards.length);
                }}
                className="min-h-[42px] px-3.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm font-bold inline-flex items-center gap-1 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
                <span>السابقة</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFlipped(false);
                  setCardIdx((i) => (i + 1) % allCards.length);
                }}
                className="min-h-[42px] px-3.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm font-bold inline-flex items-center gap-1 hover:bg-slate-50 cursor-pointer"
              >
                <span>التالية</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  handleReadFact(
                    flipped ? activeCard.answer : activeCard.question,
                    900 + cardIdx,
                  )
                }
                className="min-h-[42px] px-3.5 rounded-xl bg-white border border-pink-200 text-pink-700 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 hover:bg-pink-50 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>اسمعي</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playSparkleSound(soundEnabled);
                  setMasteredCards((prev) => ({ ...prev, [cardIdx]: true }));
                  setFlipped(false);
                  setCardIdx((i) => (i + 1) % allCards.length);
                }}
                className={`min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  masteredCards[cardIdx]
                    ? 'bg-emerald-600 text-white'
                    : 'bg-pink-600 hover:bg-pink-700 text-white'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>حفظتها! 🌟</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Quick 30-Second Key Facts Flashcards */}
      {lesson.keyFacts.length > 0 && (
        <section className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <BookOpen className="w-5 h-5 text-sky-600 shrink-0" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                تذكير سريع قبل البدء (30 ثانية)
              </h2>
            </div>
            <button
              type="button"
              onClick={() =>
                handleReadFact(lesson.keyFacts.join(' . '), -1)
              }
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-xl bg-sky-50 text-sky-800 text-xs sm:text-sm font-bold hover:bg-sky-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              {speakingIdx === -1 ? (
                <>
                  <VolumeX className="w-4 h-4" />
                  <span>إيقاف القراءة</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4" />
                  <span>اقرأ الملخص بصوت</span>
                </>
              )}
            </button>
          </div>

          <ul className="space-y-3">
            {lesson.keyFacts.map((fact, idx) => (
              <li
                key={idx}
                className="flex items-start justify-between gap-3 py-2.5 border-b last:border-b-0 border-slate-100"
              >
                <div className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-lg bg-sky-100 text-sky-800 font-display font-bold text-sm flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {idx + 1}
                  </span>
                  <span
                    className={`text-slate-800 leading-relaxed ${
                      isYounger ? 'text-base sm:text-lg font-medium' : 'text-sm sm:text-base'
                    }`}
                  >
                    {fact}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleReadFact(fact, idx)}
                  className="min-w-[40px] min-h-[40px] rounded-xl text-slate-500 hover:text-sky-700 hover:bg-sky-50 flex items-center justify-center shrink-0 cursor-pointer"
                  aria-label="استمع لهذه المعلومة"
                >
                  {speakingIdx === idx ? (
                    <VolumeX className="w-4 h-4 text-sky-700" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Micro-Learning Stages Path */}
      <section aria-label="محطات الدرس">
        <h2 className="font-display text-xl font-bold text-slate-900 mb-4">
          محطات اللعب والتحدي القصيرة
        </h2>

        <div className="space-y-4">
          {lesson.stages.map((stage, index) => {
            const completion = child.completedStages[stage.id];
            const mastered = completion && completion.bestAccuracy >= 85;

            return (
              <div
                key={stage.id}
                className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
              >
                <div className="flex items-start gap-4">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center font-display font-extrabold text-lg shrink-0 ${
                      mastered
                        ? 'bg-emerald-600 text-white'
                        : completion
                          ? 'bg-amber-500 text-white'
                          : isGirlAvatar
                            ? 'bg-gradient-to-br from-pink-500 to-purple-500 text-white'
                            : 'bg-sky-600 text-white'
                    }`}
                  >
                    {mastered ? <CheckCircle2 className="w-6 h-6" /> : index + 1}
                  </div>
                  <div>
                    <h3
                      className={`font-display font-bold text-slate-900 ${
                        isYounger ? 'text-xl' : 'text-lg'
                      }`}
                    >
                      {stage.title}
                    </h3>
                    <p className="text-sm text-slate-600 mt-0.5">{stage.subtitle}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-500 tabular-nums">
                      <span>{stage.questions.length} أسئلة ممتعة</span>
                      <span aria-hidden="true">·</span>
                      <span>2–3 دقائق فقط</span>
                      {completion && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-700 font-bold">
                            أفضل نتيجة: {completion.bestAccuracy}%
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-amber-700 font-bold">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                            {completion.starsEarned} نجمة
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    onStartStage(stage.id);
                  }}
                  className={`w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl text-white font-bold text-sm sm:text-base transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                    isGirlAvatar
                      ? 'bg-gradient-to-l from-pink-500 to-purple-600 hover:opacity-95'
                      : 'bg-sky-600 hover:bg-sky-700'
                  }`}
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{completion ? 'أعد اللعب للتثبيت' : 'ابدأ المحطة'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
