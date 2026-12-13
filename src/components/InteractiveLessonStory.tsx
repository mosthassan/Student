import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Lightbulb,
  Play,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ChildProfile, InteractiveSlide, Lesson } from '../types';
import { COMPANION_IMAGE } from '../data/demoData';
import { buildFallbackInteractiveSlides } from '../lib/lessonGenerator';
import {
  playCorrectSound,
  playGentleWrongSound,
  playSparkleSound,
  playTapSound,
  speakArabic,
  stopSpeaking,
} from '../lib/audio';
import { AvatarImage } from './AvatarImage';
import { ConfettiCanvas } from './ConfettiCanvas';

interface InteractiveLessonStoryProps {
  child: ChildProfile;
  lesson: Lesson;
  soundEnabled: boolean;
  alreadyExplored: boolean;
  onCompleteStory: (bonusStars: number) => void;
  onStartFirstStage: () => void;
  onClose: () => void;
}

export const InteractiveLessonStory: React.FC<InteractiveLessonStoryProps> = ({
  child,
  lesson,
  soundEnabled,
  alreadyExplored,
  onCompleteStory,
  onStartFirstStage,
  onClose,
}) => {
  const isYounger = child.grade <= 3;
  const isGirlAvatar =
    child.avatarId === 'scientist_girl' ||
    child.avatarId === 'artist_girl' ||
    child.themeStyle === 'princess';

  const slides: InteractiveSlide[] = useMemo(() => {
    if (lesson.interactiveSlides && lesson.interactiveSlides.length > 0) {
      return lesson.interactiveSlides;
    }
    return buildFallbackInteractiveSlides(
      lesson.stages,
      lesson.keyFacts,
      lesson.subject,
      101,
    );
  }, [lesson]);

  const [slideIdx, setSlideIdx] = useState(0);
  const [selectedCheck, setSelectedCheck] = useState<number | null>(null);
  const [revealedTrick, setRevealedTrick] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [completedAll, setCompletedAll] = useState(false);

  const currentSlide = slides[slideIdx];
  const isCheckCorrect =
    selectedCheck !== null && selectedCheck === (currentSlide?.checkCorrectIndex ?? 0);

  useEffect(() => {
    return () => stopSpeaking();
  }, [slideIdx]);

  const handleSpeakSlide = () => {
    if (!currentSlide) return;
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const narration = [
      slideIdx === 0 && lesson.storyHook ? lesson.storyHook : '',
      currentSlide.title,
      currentSlide.storyExplanation,
      `مثال من حياتنا: ${currentSlide.realLifeExample}`,
      `شفرة الحفظ السحرية: ${currentSlide.memoryTrick}`,
    ]
      .filter(Boolean)
      .join(' . ');

    speakArabic(narration, child.grade, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
    });
  };

  const handleSelectCheckOption = (idx: number) => {
    if (!currentSlide || isCheckCorrect) return;
    setSelectedCheck(idx);
    if (idx === currentSlide.checkCorrectIndex) {
      playCorrectSound(soundEnabled);
    } else {
      playGentleWrongSound(soundEnabled);
    }
  };

  const handleNextSlide = () => {
    playTapSound(soundEnabled);
    stopSpeaking();
    setSpeaking(false);

    if (slideIdx + 1 >= slides.length) {
      playSparkleSound(soundEnabled);
      setCompletedAll(true);
      onCompleteStory(alreadyExplored ? 3 : 10);
      return;
    }

    setSlideIdx((i) => i + 1);
    setSelectedCheck(null);
    setRevealedTrick(false);
  };

  const handlePrevSlide = () => {
    if (slideIdx === 0) return;
    playTapSound(soundEnabled);
    stopSpeaking();
    setSpeaking(false);
    setSlideIdx((i) => i - 1);
    setSelectedCheck(null);
    setRevealedTrick(false);
  };

  if (completedAll) {
    const earned = alreadyExplored ? 3 : 10;
    return (
      <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
        <ConfettiCanvas active variant={isGirlAvatar ? 'princess' : 'classic'} />
        <div className="w-full max-w-lg rounded-3xl bg-white border border-pink-200 p-6 sm:p-8 text-center shadow-2xl">
          <AvatarImage
            src={COMPANION_IMAGE}
            alt="الرفيق نُور"
            sizeClass="w-24 h-24 mx-auto mb-4"
            className="border border-amber-200"
          />
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-extrabold mb-2">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
            <span>+{earned} نجوم فهم واكتشاف!</span>
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            {isGirlAvatar
              ? `رائعة يا ${child.name}! فهمتِ أسرار الدرس بالكامل 🌸`
              : `رائع يا ${child.name}! اكتشفتَ أسرار الدرس بالكامل 🚀`}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
            أصبحت كل الأفكار وشفرات الحفظ الذكية واضحة في ذهنك الآن — هل ننطلق لجمع نجوم التحدي؟
          </p>

          <div className="mt-6 flex flex-col sm:flex-row items-center gap-3">
            <button
              type="button"
              onClick={onStartFirstStage}
              className={`w-full sm:flex-1 min-h-[50px] rounded-2xl text-white font-display font-extrabold text-base inline-flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-95 ${
                isGirlAvatar
                  ? 'bg-gradient-to-l from-pink-500 to-purple-600'
                  : 'bg-sky-600 hover:bg-sky-700'
              }`}
            >
              <Play className="w-4 h-4 fill-current" />
              <span>ابدأ تحدي الأسئلة الآن!</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto min-h-[50px] px-5 rounded-2xl border border-slate-200 text-slate-700 font-bold text-sm hover:bg-slate-50 cursor-pointer"
            >
              العودة للدرس
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentSlide) return null;

  const progressPct = Math.round(((slideIdx + 1) / Math.max(1, slides.length)) * 100);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-auto">
        {/* Top Story Header */}
        <div
          className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
            isGirlAvatar
              ? 'bg-gradient-to-l from-pink-50 via-purple-50 to-amber-50 border-pink-100'
              : 'bg-gradient-to-l from-sky-50 via-indigo-50/50 to-amber-50/40 border-sky-100'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-white shadow-xs flex items-center justify-center text-xl shrink-0">
              {currentSlide.emoji}
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold text-slate-500">
                رحلة الشرح التفاعلي · خطوة {slideIdx + 1} من {slides.length}
              </p>
              <h2 className="font-display text-sm sm:text-base font-extrabold text-slate-900 truncate">
                {lesson.title}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSpeakSlide}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                speaking
                  ? 'bg-rose-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-800 hover:bg-slate-50'
              }`}
            >
              {speaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-sky-600" />}
              <span>{speaking ? 'إيقاف الصوت' : 'اشرح لي بصوت'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                onClose();
              }}
              className="w-9 h-9 rounded-xl bg-white/80 hover:bg-white text-slate-500 flex items-center justify-center cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 w-full bg-slate-100">
          <div
            className={`h-full transition-all duration-300 ${
              isGirlAvatar
                ? 'bg-gradient-to-l from-pink-500 to-purple-600'
                : 'bg-sky-600'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Story Body */}
        <div className="p-5 sm:p-7 space-y-5 max-h-[78vh] overflow-y-auto">
          {/* Intro Story Hook on Slide 1 */}
          {slideIdx === 0 && lesson.storyHook && (
            <div className="rounded-2xl bg-amber-50/80 border border-amber-200/80 p-3.5 flex items-start gap-3">
              <AvatarImage
                src={COMPANION_IMAGE}
                alt="نُور"
                sizeClass="w-11 h-11"
                className="rounded-xl border border-amber-200"
              />
              <p className="text-xs sm:text-sm font-bold text-amber-950 leading-relaxed">
                {lesson.storyHook}
              </p>
            </div>
          )}

          {/* Slide Concept Title & Simplified Story Explanation */}
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-sky-700 mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>الفكرة المبسّطة</span>
            </div>
            <h3
              className={`font-display font-extrabold text-slate-900 ${
                isYounger ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
              }`}
            >
              {currentSlide.emoji} {currentSlide.title}
            </h3>
            <p
              className={`mt-2.5 text-slate-700 leading-relaxed ${
                isYounger ? 'text-lg sm:text-xl font-medium' : 'text-base sm:text-lg'
              }`}
            >
              {currentSlide.storyExplanation}
            </p>
          </div>

          {/* Real-Life Relatable Example */}
          <div className="rounded-2xl bg-sky-50/70 border border-sky-100 p-4 flex items-start gap-3">
            <Lightbulb className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-extrabold text-sky-900">مثال قريب من حياتنا اليومية:</p>
              <p className="text-sm sm:text-base text-slate-800 mt-0.5 leading-relaxed">
                {currentSlide.realLifeExample}
              </p>
            </div>
          </div>

          {/* Interactive Tap-to-Reveal Magic Memory Trick */}
          <div>
            {!revealedTrick ? (
              <button
                type="button"
                onClick={() => {
                  playSparkleSound(soundEnabled);
                  setRevealedTrick(true);
                }}
                className="w-full rounded-2xl border-2 border-dashed border-purple-300 bg-purple-50/60 hover:bg-purple-50 p-3.5 flex items-center justify-center gap-2 text-purple-900 font-bold text-xs sm:text-sm transition-all cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-purple-600" />
                <span>✨ اضغط هنا لكشف «شفرة الحفظ الذكية» التي لا تُنسى في الامتحان!</span>
              </button>
            ) : (
              <div className="rounded-2xl bg-gradient-to-l from-purple-50 via-pink-50 to-amber-50 border border-purple-200 p-4 text-center">
                <p className="text-[11px] font-extrabold text-purple-700 mb-1">
                  🔑 شفرة الحفظ السحرية
                </p>
                <p className="font-display font-extrabold text-base sm:text-lg text-slate-900">
                  «{currentSlide.memoryTrick}»
                </p>
              </div>
            )}
          </div>

          {/* Instant Micro-Check ("تأكّد أنك فهمتها!") */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
            <p className="text-xs font-extrabold text-slate-500">
              🎯 سؤال الفهم السريع قبل الانتقال للخطوة التالية:
            </p>
            <p className="font-display font-bold text-sm sm:text-base text-slate-900">
              {currentSlide.checkQuestion}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {currentSlide.checkOptions.map((opt, idx) => {
                const isPicked = selectedCheck === idx;
                const isRight = idx === currentSlide.checkCorrectIndex;
                let cls =
                  'bg-white border-slate-200 text-slate-800 hover:border-sky-400';
                if (isPicked && isRight) {
                  cls = 'bg-emerald-50 border-emerald-500 text-emerald-950';
                } else if (isPicked && !isRight) {
                  cls = 'bg-rose-50 border-rose-400 text-rose-900';
                } else if (isCheckCorrect && isRight) {
                  cls = 'bg-emerald-50 border-emerald-500 text-emerald-950';
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectCheckOption(idx)}
                    className={`min-h-[46px] px-4 py-2.5 rounded-xl border-2 text-right font-bold text-xs sm:text-sm flex items-center justify-between gap-2 transition-all cursor-pointer ${cls}`}
                  >
                    <span>{opt}</span>
                    {((isPicked && isRight) || (isCheckCorrect && isRight)) && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
            {selectedCheck !== null && !isCheckCorrect && (
              <p className="text-xs font-bold text-rose-700">
                جرّب الخيار الآخر يا بطل — انظر للشرح بالأعلى وستعرفها فوراً!
              </p>
            )}
          </div>
        </div>

        {/* Footer Navigation */}
        <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={slideIdx === 0}
            onClick={handlePrevSlide}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs sm:text-sm font-bold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
            <span>السابق</span>
          </button>

          <button
            type="button"
            onClick={handleNextSlide}
            className={`min-h-[46px] px-6 rounded-xl text-white font-display font-extrabold text-sm sm:text-base inline-flex items-center gap-2 transition-all cursor-pointer ${
              isGirlAvatar
                ? 'bg-gradient-to-l from-pink-500 to-purple-600 hover:opacity-95'
                : 'bg-sky-600 hover:bg-sky-700'
            }`}
          >
            <span>
              {slideIdx + 1 >= slides.length
                ? 'أتممتُ فهم الدرس! استلم النجوم 🌟'
                : 'الفكرة التالية'}
            </span>
            {slideIdx + 1 < slides.length && <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
