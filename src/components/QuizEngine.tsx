import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Gift,
  HelpCircle,
  Lightbulb,
  RefreshCw,
  Scissors,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import type { ChildProfile, Lesson, Question, Stage } from '../types';
import { COMPANION_IMAGE, CUTE_STICKERS } from '../data/demoData';
import {
  auditAndFixQuestion,
  formatExplanationForAttempt,
  normalizeArabicForMatch,
} from '../lib/questionAuditor';
import {
  playCorrectSound,
  playGentleWrongSound,
  playSparkleSound,
  playStageCompleteSound,
  playTapSound,
  speakArabic,
  stopSpeaking,
} from '../lib/audio';
import { AvatarImage } from './AvatarImage';
import { ConfettiCanvas } from './ConfettiCanvas';

export interface QuizQuestionItem {
  question: Question;
  lessonId: string;
  stageId: string;
  subject: string;
  lessonTitle: string;
  isRetry?: boolean;
}

interface QuizEngineProps {
  mode: 'stage' | 'fixation';
  child: ChildProfile;
  title: string;
  subtitle: string;
  items: QuizQuestionItem[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  onQuestionAttempt: (item: QuizQuestionItem, isCorrect: boolean, isRetryRound: boolean) => void;
  onFinishSession: (summary: {
    starsEarned: number;
    firstTryAccuracy: number;
    fixedCount: number;
    stageId?: string;
    lessonId?: string;
    unlockedStickerId?: string;
  }) => void;
  onUnlockMysteryBonus?: (bonusStars: number, stickerId?: string) => void;
  onExit: () => void;
  onOpenRewards: () => void;
  stageRef?: { lesson: Lesson; stage: Stage };
}

const CHOICE_LETTERS = ['أ', 'ب', 'ج', 'د'];

function shuffleIndices(length: number): number[] {
  const arr = Array.from({ length }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const QuizEngine: React.FC<QuizEngineProps> = ({
  mode,
  child,
  title,
  subtitle,
  items,
  soundEnabled,
  onToggleSound,
  onQuestionAttempt,
  onFinishSession,
  onExit,
  onOpenRewards,
  stageRef,
  onUnlockMysteryBonus,
}) => {
  const isYounger = child.grade <= 3;
  const isGirlAvatar =
    child.avatarId === 'scientist_girl' ||
    child.avatarId === 'artist_girl' ||
    child.themeStyle === 'princess';

  const [queue, setQueue] = useState<QuizQuestionItem[]>(() =>
    items.map((it) => ({ ...it, isRetry: mode === 'fixation' })),
  );
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [isCurrentCorrect, setIsCurrentCorrect] = useState(false);

  // Per-question interaction states
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [selectedBool, setSelectedBool] = useState<boolean | null>(null);
  const [selectedWord, setSelectedWord] = useState<string | null>(null);

  // Matching interaction states
  const [selectedLeftIdx, setSelectedLeftIdx] = useState<number | null>(null);
  const [matchedLeftIndices, setMatchedLeftIndices] = useState<number[]>([]);
  const [matchSlips, setMatchSlips] = useState(0);
  const [wrongMatchFlash, setWrongMatchFlash] = useState<string | null>(null);

  // Lifelines & TTS
  const [showHint, setShowHint] = useState(false);
  const [eliminatedIndices, setEliminatedIndices] = useState<number[]>([]);
  const [fiftyFiftyLeft, setFiftyFiftyLeft] = useState(2);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [autoRead, setAutoRead] = useState<boolean>(() => isYounger && soundEnabled);

  // Session telemetry
  const [starsEarned, setStarsEarned] = useState(0);
  const [combo, setCombo] = useState(0);
  const [firstTryCorrect, setFirstTryCorrect] = useState(0);
  const [fixedCount, setFixedCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const [secondsOnQuestion, setSecondsOnQuestion] = useState(0);
  const [mysteryOpened, setMysteryOpened] = useState(false);
  const [mysteryReward, setMysteryReward] = useState<{
    emoji: string;
    title: string;
    bonusStars: number;
  } | null>(null);

  const initialCountRef = useRef(items.length);
  const hasCalledFinishRef = useRef(false);

  const currentItem = queue[currentIdx];
  const currentQ = useMemo(
    () => (currentItem?.question ? auditAndFixQuestion(currentItem.question) : undefined),
    [currentItem],
  );

  // Deterministic shuffled right column per question index for matching
  const rightOrder = useMemo(() => {
    if (!currentQ || currentQ.type !== 'matching' || !currentQ.pairs) return [];
    return shuffleIndices(currentQ.pairs.length);
  }, [currentQ, currentIdx]);

  // Speed timer for Grades 4-5 challenge bonus
  useEffect(() => {
    if (finished || answered || isYounger) return;
    const id = window.setInterval(() => {
      setSecondsOnQuestion((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [finished, answered, isYounger, currentIdx]);

  // Clean up speech on unmount or question change
  useEffect(() => {
    return () => stopSpeaking();
  }, [currentIdx]);

  const activePrompt = useMemo(() => {
    if (!currentQ) return '';
    if (currentItem.isRetry && currentQ.rephrasedPrompt) {
      return currentQ.rephrasedPrompt;
    }
    return currentQ.prompt;
  }, [currentItem, currentQ]);

  const buildSpeechPayload = (q: Question, promptText: string): string => {
    const parts: string[] = [];
    if (q.type === 'story' && q.storyContext) {
      parts.push(q.storyContext);
    }
    parts.push(promptText);
    if (q.type === 'fill_blank' && q.sentenceWithBlank) {
      parts.push(q.sentenceWithBlank);
    }
    if ((q.type === 'mcq' || q.type === 'story') && q.options) {
      parts.push(`الخيارات هي: ${q.options.join(' ، أو ')}`);
    }
    return parts.join(' . ');
  };

  // Optional auto-read for Grades 2-3 to strengthen auditory learning
  useEffect(() => {
    if (!autoRead || !soundEnabled || finished || answered || !currentQ) return;
    const timer = window.setTimeout(() => {
      speakArabic(buildSpeechPayload(currentQ, activePrompt), child.grade, {
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    }, 320);
    return () => {
      window.clearTimeout(timer);
      stopSpeaking();
    };
  }, [currentIdx, autoRead, soundEnabled, finished]);

  const speakCurrentQuestion = () => {
    if (!currentQ) return;
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    speakArabic(buildSpeechPayload(currentQ, activePrompt), child.grade, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  const finalizeQuestion = (correct: boolean) => {
    if (answered || !currentItem) return;
    setAnswered(true);
    setIsCurrentCorrect(correct);
    stopSpeaking();
    setIsSpeaking(false);

    const isRetryRound = Boolean(currentItem.isRetry);
    onQuestionAttempt(currentItem, correct, isRetryRound);

    if (correct) {
      playCorrectSound(soundEnabled);
      const speedBonus = !isYounger && secondsOnQuestion <= 15 ? 2 : 0;
      const baseStars = isRetryRound ? 4 : 6;
      const nextCombo = combo + 1;
      const comboBonus = nextCombo >= 3 ? 2 : 0;
      setStarsEarned((prev) => prev + baseStars + speedBonus + comboBonus);
      setCombo(nextCombo);

      if (!isRetryRound) {
        setFirstTryCorrect((prev) => prev + 1);
      } else {
        setFixedCount((prev) => prev + 1);
      }
    } else {
      playGentleWrongSound(soundEnabled);
      setCombo(0);
      // Spaced Repetition Fixation Queue: re-append this question with rephrasedPrompt!
      setQueue((prev) => [
        ...prev,
        {
          ...currentItem,
          isRetry: true,
        },
      ]);
    }
  };

  const handleSelectChoice = (idx: number) => {
    if (answered || !currentQ || eliminatedIndices.includes(idx)) return;
    setSelectedChoice(idx);
    const correct = idx === (currentQ.correctIndex ?? 0);
    finalizeQuestion(correct);
  };

  const handleSelectBool = (val: boolean) => {
    if (answered || !currentQ) return;
    setSelectedBool(val);
    const correct = val === Boolean(currentQ.isTrue);
    finalizeQuestion(correct);
  };

  const handleSelectWord = (word: string, idx: number) => {
    if (answered || !currentQ || eliminatedIndices.includes(idx)) return;
    setSelectedWord(word);
    const correct =
      normalizeArabicForMatch(word) === normalizeArabicForMatch(currentQ.correctWord || '');
    finalizeQuestion(correct);
  };

  const handleMatchRightTap = (origRightIdx: number) => {
    if (answered || !currentQ?.pairs || selectedLeftIdx === null) return;
    if (matchedLeftIndices.includes(origRightIdx)) return;

    if (selectedLeftIdx === origRightIdx) {
      playTapSound(soundEnabled);
      const nextMatched = [...matchedLeftIndices, origRightIdx];
      setMatchedLeftIndices(nextMatched);
      setSelectedLeftIdx(null);
      setWrongMatchFlash(null);

      if (nextMatched.length === currentQ.pairs.length) {
        // Mastered if completed with at most 1 small slip
        finalizeQuestion(matchSlips <= 1);
      }
    } else {
      playGentleWrongSound(soundEnabled);
      setMatchSlips((s) => s + 1);
      setWrongMatchFlash('جرّب توصيلاً آخر — اقتربت جداً!');
      setSelectedLeftIdx(null);
    }
  };

  const handleUseFiftyFifty = () => {
    if (answered || fiftyFiftyLeft <= 0 || eliminatedIndices.length > 0 || !currentQ) return;
    playTapSound(soundEnabled);

    if ((currentQ.type === 'mcq' || currentQ.type === 'story') && currentQ.options) {
      const wrongIndices = currentQ.options
        .map((_, i) => i)
        .filter((i) => i !== (currentQ.correctIndex ?? 0));
      const toRemove = shuffleIndices(wrongIndices.length)
        .slice(0, Math.min(2, wrongIndices.length - 1))
        .map((pos) => wrongIndices[pos]);
      setEliminatedIndices(toRemove);
      setFiftyFiftyLeft((n) => n - 1);
    } else if (currentQ.type === 'fill_blank' && currentQ.wordBank) {
      const wrongIndices = currentQ.wordBank
        .map((w, i) => ({ w, i }))
        .filter(
          ({ w }) =>
            normalizeArabicForMatch(w) !== normalizeArabicForMatch(currentQ.correctWord || ''),
        )
        .map(({ i }) => i);
      const toRemove = shuffleIndices(wrongIndices.length)
        .slice(0, Math.min(2, wrongIndices.length - 1))
        .map((pos) => wrongIndices[pos]);
      setEliminatedIndices(toRemove);
      setFiftyFiftyLeft((n) => n - 1);
    }
  };

  const handleNext = () => {
    playTapSound(soundEnabled);
    if (currentIdx + 1 >= queue.length) {
      setFinished(true);
      playStageCompleteSound(soundEnabled);
      if (!hasCalledFinishRef.current) {
        hasCalledFinishRef.current = true;
        const accuracy =
          mode === 'fixation'
            ? 100
            : Math.round((firstTryCorrect / Math.max(1, initialCountRef.current)) * 100);
        const completionBonus = accuracy >= 80 ? 10 : 5;
        const totalStars = starsEarned + completionBonus;
        setStarsEarned(totalStars);
        onFinishSession({
          starsEarned: totalStars,
          firstTryAccuracy: accuracy,
          fixedCount,
          stageId: stageRef?.stage.id,
          lessonId: stageRef?.lesson.id,
        });
      }
      return;
    }

    setCurrentIdx((i) => i + 1);
    setAnswered(false);
    setIsCurrentCorrect(false);
    setSelectedChoice(null);
    setSelectedBool(null);
    setSelectedWord(null);
    setSelectedLeftIdx(null);
    setMatchedLeftIndices([]);
    setMatchSlips(0);
    setWrongMatchFlash(null);
    setShowHint(false);
    setEliminatedIndices([]);
    setSecondsOnQuestion(0);
  };

  const canUseFiftyFifty =
    !answered &&
    fiftyFiftyLeft > 0 &&
    eliminatedIndices.length === 0 &&
    currentQ &&
    (currentQ.type === 'mcq' || currentQ.type === 'story' || currentQ.type === 'fill_blank');

  // Completion Celebration View
  if (finished) {
    const accuracy =
      mode === 'fixation'
        ? 100
        : Math.round((firstTryCorrect / Math.max(1, initialCountRef.current)) * 100);

    const handleOpenMysteryBox = () => {
      if (mysteryOpened) return;
      playSparkleSound(soundEnabled);
      setMysteryOpened(true);

      const owned = new Set(child.stickers || []);
      const unowned = CUTE_STICKERS.filter((s) => !owned.has(s.id));
      const pool = unowned.length > 0 ? unowned : CUTE_STICKERS;
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      const bonusStars = 5;

      setMysteryReward({
        emoji: chosen.emoji,
        title: unowned.length > 0 ? `ملصق جديد: ${chosen.title}` : `هدية نجوم إضافية (${chosen.title})`,
        bonusStars,
      });
      setStarsEarned((prev) => prev + bonusStars);
      onUnlockMysteryBonus?.(bonusStars, chosen.id);
    };

    return (
      <div className="min-h-screen bg-gradient-to-b from-pink-50/50 via-[#F7FAFC] to-purple-50/40 flex items-center justify-center p-4 sm:p-6">
        <ConfettiCanvas active variant={isGirlAvatar ? 'princess' : 'classic'} />
        <div className="w-full max-w-xl rounded-3xl bg-white border border-pink-200/80 p-6 sm:p-8 text-center shadow-sm">
          <AvatarImage
            src={COMPANION_IMAGE}
            alt="الرفيق نُور يحتفل معك"
            sizeClass="w-28 h-28 mx-auto mb-5"
            className="border border-pink-200"
          />

          <p className="text-sm font-bold text-pink-700">
            {mode === 'fixation' ? 'أُغلقت مهمة صندوق التثبيت بنجاح! ✨' : 'أنهيت المحطة بالكامل! 🌸'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 mt-1">
            {isGirlAvatar ? `أحسنتِ يا أميرة التفوق ${child.name}! 👑` : `أحسنت يا ${child.name}!`}
          </h1>
          <p className="text-base text-slate-600 mt-2 leading-relaxed">
            {accuracy >= 90
              ? 'إتقان مذهل! معلوماتك الآن راسخة وجاهزة تماماً للامتحان.'
              : 'مجهود رائع! كل سؤال أعدناه في صندوق التثبيت أصبح الآن محفوظاً بقوة في ذاكرتك.'}
          </p>

          {/* Interactive Mystery Gift Box Mini-Game */}
          <div className="my-5">
            {!mysteryOpened ? (
              <button
                type="button"
                onClick={handleOpenMysteryBox}
                className="w-full rounded-2xl border-2 border-dashed border-pink-300 bg-gradient-to-l from-pink-50 via-purple-50 to-amber-50 p-4 flex items-center justify-center gap-3 hover:border-pink-500 hover:scale-[1.01] transition-all cursor-pointer group"
              >
                <span className="w-12 h-12 rounded-2xl bg-gradient-to-br from-pink-500 to-purple-600 text-white flex items-center justify-center shadow-sm group-hover:rotate-6 transition-transform">
                  <Gift className="w-6 h-6" />
                </span>
                <div className="text-right">
                  <p className="font-display font-extrabold text-base text-pink-950">
                    🎁 افتحي صندوق المفاجآت السحري!
                  </p>
                  <p className="text-xs text-pink-800/80">
                    اضغطي هنا للحصول على ملصق لطيف + 5 نجوم هدية
                  </p>
                </div>
              </button>
            ) : (
              mysteryReward && (
                <div className="rounded-2xl bg-gradient-to-l from-amber-50 via-pink-50 to-purple-50 border border-amber-200 p-4 flex items-center justify-center gap-3">
                  <span className="text-4xl">{mysteryReward.emoji}</span>
                  <div className="text-right">
                    <p className="font-display font-extrabold text-sm sm:text-base text-slate-900">
                      مبروك! {mysteryReward.title}
                    </p>
                    <p className="text-xs font-bold text-amber-700">
                      + {mysteryReward.bonusStars} نجوم إضافية إلى رصيدكِ!
                    </p>
                  </div>
                </div>
              )
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 my-5 py-4 border-y border-slate-100">
            <div>
              <div className="flex items-center justify-center gap-1 font-display text-2xl font-extrabold text-amber-600 tabular-nums">
                <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
                <span>+{starsEarned}</span>
              </div>
              <span className="text-xs text-slate-500">نجوم جديدة</span>
            </div>
            <div>
              <div className="font-display text-2xl font-extrabold text-emerald-700 tabular-nums">
                {accuracy}%
              </div>
              <span className="text-xs text-slate-500">دقة المحاولة الأولى</span>
            </div>
            <div>
              <div className="font-display text-2xl font-extrabold text-sky-700 tabular-nums">
                {fixedCount}
              </div>
              <span className="text-xs text-slate-500">أسئلة تم تثبيتها</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3">
            <button
              type="button"
              onClick={onExit}
              className="w-full sm:flex-1 min-h-[50px] rounded-xl bg-sky-600 text-white font-bold text-base hover:bg-sky-700 transition-colors cursor-pointer"
            >
              متابعة رحلة المراجعة
            </button>
            <button
              type="button"
              onClick={onOpenRewards}
              className="w-full sm:w-auto min-h-[50px] px-5 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 font-bold text-sm hover:bg-amber-100 transition-colors cursor-pointer"
            >
              زيارة متجر المكافآت
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentQ) {
    return null;
  }

  const progressPct = Math.round(((currentIdx + (answered ? 1 : 0)) / Math.max(1, queue.length)) * 100);

  return (
    <div className="min-h-screen bg-[#F7FAFC] flex flex-col">
      {/* Compact Distraction-Free Top Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onExit();
            }}
            className="min-w-[44px] min-h-[44px] rounded-xl text-slate-600 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
            aria-label="خروج من الجولة"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5 tabular-nums">
              <span className="font-bold text-slate-800 truncate">{title}</span>
              <span>
                سؤال {currentIdx + 1} من {queue.length}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  currentItem.isRetry ? 'bg-rose-500' : 'bg-sky-600'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1 font-display font-bold text-sm text-amber-600 tabular-nums px-2">
              <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
              +{starsEarned}
            </span>
            <button
              type="button"
              onClick={onToggleSound}
              className="min-w-[44px] min-h-[44px] rounded-xl text-slate-600 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              aria-label={soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
              title={soundEnabled ? 'كتم المؤثرات الصوتية' : 'تفعيل المؤثرات الصوتية'}
            >
              {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-slate-400" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Question Stage */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col justify-between gap-6">
        <div className="space-y-5">
          {/* Fixation Retry Banner */}
          {currentItem.isRetry && (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 flex items-center gap-3 text-rose-900 text-sm font-bold">
              <RefreshCw className="w-4 h-4 text-rose-600 shrink-0" />
              <span>
                صندوق التثبيت الذكي: أعدنا هذه المعلومة بصياغة مختلفة لنتقنها 100%!
              </span>
            </div>
          )}

          {/* Question Card */}
          <div className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-7">
            {/* Meta Row: Type + TTS + Speed Timer for Grades 4-5 */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div className="text-xs sm:text-sm text-slate-500 flex items-center gap-2">
                <span className="font-bold text-sky-700">{currentItem.subject}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {currentQ.type === 'mcq' && 'اختيار من متعدد'}
                  {currentQ.type === 'true_false_fix' && 'صح أم خطأ مع التصويب'}
                  {currentQ.type === 'fill_blank' && 'أكمل الفراغ'}
                  {currentQ.type === 'matching' && 'توصيل الأزواج'}
                  {currentQ.type === 'story' && 'قصة وتحدي'}
                </span>
                {!isYounger && !answered && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 tabular-nums text-slate-600">
                      <Clock className="w-3.5 h-3.5" />
                      {secondsOnQuestion}ث {secondsOnQuestion <= 15 ? '(مكافأة سرعة)' : ''}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                {isYounger && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = !autoRead;
                      setAutoRead(next);
                      if (!next) {
                        stopSpeaking();
                        setIsSpeaking(false);
                      }
                    }}
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      autoRead
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                    title="تفعيل أو إيقاف القراءة التلقائية عند فتح السؤال"
                  >
                    {autoRead ? 'قراءة تلقائية ✓' : 'قراءة تلقائية'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={speakCurrentQuestion}
                  className={`inline-flex items-center gap-2 rounded-xl font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    isYounger
                      ? 'min-h-[46px] px-4 py-2 text-sm bg-sky-600 text-white hover:bg-sky-700'
                      : 'min-h-[40px] px-3.5 py-1.5 text-xs sm:text-sm bg-sky-50 text-sky-800 hover:bg-sky-100'
                  }`}
                >
                  {isSpeaking ? (
                    <>
                      <VolumeX className="w-4 h-4 shrink-0" />
                      <span>إيقاف القراءة</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4 shrink-0" />
                      <span>اقرأ السؤال بصوت</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Story Context */}
            {currentQ.type === 'story' && currentQ.storyContext && (
              <div className="mb-5 rounded-2xl bg-sky-50/70 border border-sky-100 p-4 text-slate-800 leading-relaxed text-base sm:text-lg">
                {currentQ.storyContext}
              </div>
            )}

            {/* Main Question Prompt */}
            <h2
              className={`font-display font-extrabold text-slate-900 leading-snug mb-6 ${
                isYounger ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
              }`}
            >
              {activePrompt}
            </h2>

            {/* TYPE 1 & 5: MCQ & STORY */}
            {(currentQ.type === 'mcq' || currentQ.type === 'story') && currentQ.options && (
              <div className="grid grid-cols-1 gap-3">
                {currentQ.options.map((opt, idx) => {
                  const isEliminated = eliminatedIndices.includes(idx);
                  const isSelected = selectedChoice === idx;
                  const isCorrectOpt = idx === (currentQ.correctIndex ?? 0);

                  let btnStyle =
                    'bg-white border-slate-200 text-slate-900 hover:border-sky-400 hover:bg-sky-50/40';
                  if (isEliminated) {
                    btnStyle = 'bg-slate-50 border-slate-100 text-slate-300 line-through cursor-not-allowed';
                  } else if (answered) {
                    if (isCorrectOpt) {
                      btnStyle = 'bg-emerald-50 border-emerald-500 text-emerald-950';
                    } else if (isSelected && !isCorrectOpt) {
                      btnStyle = 'bg-rose-50 border-rose-400 text-rose-950';
                    } else {
                      btnStyle = 'bg-white border-slate-100 text-slate-400';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered || isEliminated}
                      onClick={() => handleSelectChoice(idx)}
                      className={`w-full text-right rounded-2xl border-2 p-4 flex items-center justify-between gap-3 transition-all duration-150 cursor-pointer disabled:cursor-default ${
                        isYounger ? 'min-h-[60px] text-lg font-bold' : 'min-h-[54px] text-base font-bold'
                      } ${btnStyle}`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl flex items-center justify-center font-display font-extrabold text-sm shrink-0 ${
                            answered && isCorrectOpt
                              ? 'bg-emerald-600 text-white'
                              : answered && isSelected
                                ? 'bg-rose-500 text-white'
                                : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {CHOICE_LETTERS[idx] || idx + 1}
                        </span>
                        <span className="leading-snug">{opt}</span>
                      </div>

                      {answered && isCorrectOpt && (
                        <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                      )}
                      {answered && isSelected && !isCorrectOpt && (
                        <XCircle className="w-6 h-6 text-rose-500 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* TYPE 2: TRUE / FALSE WITH CORRECTION */}
            {currentQ.type === 'true_false_fix' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { val: true, label: 'العبارة صحيحة', icon: CheckCircle2 },
                  { val: false, label: 'العبارة خاطئة', icon: XCircle },
                ].map(({ val, label, icon: Icon }) => {
                  const isSelected = selectedBool === val;
                  const isCorrectVal = val === Boolean(currentQ.isTrue);

                  let style =
                    'bg-white border-slate-200 text-slate-900 hover:border-sky-400 hover:bg-sky-50/40';
                  if (answered) {
                    if (isCorrectVal) {
                      style = 'bg-emerald-50 border-emerald-500 text-emerald-950';
                    } else if (isSelected && !isCorrectVal) {
                      style = 'bg-rose-50 border-rose-400 text-rose-950';
                    } else {
                      style = 'bg-white border-slate-100 text-slate-400';
                    }
                  }

                  return (
                    <button
                      key={String(val)}
                      type="button"
                      disabled={answered}
                      onClick={() => handleSelectBool(val)}
                      className={`min-h-[72px] rounded-2xl border-2 p-5 flex items-center justify-center gap-3 font-display font-extrabold transition-all cursor-pointer disabled:cursor-default ${
                        isYounger ? 'text-xl' : 'text-lg'
                      } ${style}`}
                    >
                      <Icon
                        className={`w-6 h-6 shrink-0 ${
                          val ? 'text-emerald-600' : 'text-rose-500'
                        }`}
                      />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* TYPE 3: FILL IN THE BLANK */}
            {currentQ.type === 'fill_blank' && currentQ.sentenceWithBlank && currentQ.wordBank && (
              <div className="space-y-6">
                <div
                  className={`rounded-2xl bg-slate-50 border border-slate-200 p-5 text-slate-900 leading-loose font-bold ${
                    isYounger ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl'
                  }`}
                >
                  {currentQ.sentenceWithBlank.split('___').map((segment, i, arr) => (
                    <React.Fragment key={i}>
                      <span>{segment}</span>
                      {i < arr.length - 1 && (
                        <span
                          className={`inline-block mx-2 px-4 py-1 rounded-xl border-2 min-w-[96px] text-center align-middle transition-colors ${
                            answered
                              ? isCurrentCorrect
                                ? 'bg-emerald-100 border-emerald-500 text-emerald-900'
                                : 'bg-rose-100 border-rose-400 text-rose-900'
                              : selectedWord
                                ? 'bg-sky-100 border-sky-500 text-sky-900'
                                : 'bg-white border-dashed border-sky-400 text-sky-500'
                          }`}
                        >
                          {selectedWord || '.....'}
                        </span>
                      )}
                    </React.Fragment>
                  ))}
                </div>

                <div>
                  <p className="text-xs font-bold text-slate-500 mb-3">
                    اضغط على الكلمة الصحيحة لإكمال الفراغ:
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    {currentQ.wordBank.map((word, idx) => {
                      const isEliminated = eliminatedIndices.includes(idx);
                      const isCorrectWord =
                        normalizeArabicForMatch(word) ===
                        normalizeArabicForMatch(currentQ.correctWord || '');
                      const isSelected = selectedWord === word;

                      let style =
                        'bg-white border-slate-200 text-slate-900 hover:border-sky-400 hover:bg-sky-50/40';
                      if (isEliminated) {
                        style = 'bg-slate-50 border-slate-100 text-slate-300 line-through cursor-not-allowed';
                      } else if (answered) {
                        if (isCorrectWord) {
                          style = 'bg-emerald-50 border-emerald-500 text-emerald-950';
                        } else if (isSelected && !isCorrectWord) {
                          style = 'bg-rose-50 border-rose-400 text-rose-950';
                        } else {
                          style = 'bg-white border-slate-100 text-slate-400';
                        }
                      }

                      return (
                        <button
                          key={`${word}_${idx}`}
                          type="button"
                          disabled={answered || isEliminated}
                          onClick={() => handleSelectWord(word, idx)}
                          className={`min-h-[56px] rounded-2xl border-2 px-4 py-3 font-display font-bold transition-all cursor-pointer disabled:cursor-default ${
                            isYounger ? 'text-xl' : 'text-lg'
                          } ${style}`}
                        >
                          {word}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TYPE 4: MATCHING PAIRS */}
            {currentQ.type === 'matching' && currentQ.pairs && (
              <div className="space-y-4">
                <p className="text-xs sm:text-sm text-slate-500">
                  1. اضغط على بطاقة من العمود الأول، ثم 2. اضغط على ما يناسبها من العمود الثاني.
                </p>

                {wrongMatchFlash && !answered && (
                  <p className="text-sm font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2">
                    {wrongMatchFlash}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Column 1 (Left items) */}
                  <div className="space-y-2.5">
                    {currentQ.pairs.map((pair, idx) => {
                      const isMatched = matchedLeftIndices.includes(idx);
                      const isSelected = selectedLeftIdx === idx;
                      return (
                        <button
                          key={`l_${idx}`}
                          type="button"
                          disabled={isMatched || answered}
                          onClick={() => {
                            playTapSound(soundEnabled);
                            setSelectedLeftIdx(idx);
                            setWrongMatchFlash(null);
                          }}
                          className={`w-full min-h-[56px] text-right rounded-2xl border-2 px-4 py-3 font-bold transition-all cursor-pointer disabled:cursor-default flex items-center justify-between gap-2 ${
                            isYounger ? 'text-lg' : 'text-base'
                          } ${
                            isMatched
                              ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                              : isSelected
                                ? 'bg-sky-50 border-sky-600 text-sky-950'
                                : 'bg-white border-slate-200 text-slate-900 hover:border-sky-300'
                          }`}
                        >
                          <span>{pair.left}</span>
                          {isMatched && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  {/* Column 2 (Shuffled Right items) */}
                  <div className="space-y-2.5">
                    {rightOrder.map((origIdx) => {
                      const pair = currentQ.pairs![origIdx];
                      const isMatched = matchedLeftIndices.includes(origIdx);
                      return (
                        <button
                          key={`r_${origIdx}`}
                          type="button"
                          disabled={isMatched || answered || selectedLeftIdx === null}
                          onClick={() => handleMatchRightTap(origIdx)}
                          className={`w-full min-h-[56px] text-right rounded-2xl border-2 px-4 py-3 font-medium transition-all cursor-pointer disabled:cursor-default flex items-center justify-between gap-2 ${
                            isYounger ? 'text-base sm:text-lg' : 'text-sm sm:text-base'
                          } ${
                            isMatched
                              ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-bold'
                              : selectedLeftIdx !== null
                                ? 'bg-white border-sky-200 text-slate-900 hover:border-sky-500 hover:bg-sky-50/40'
                                : 'bg-slate-50 border-slate-200 text-slate-600'
                          }`}
                        >
                          <span>{pair.right}</span>
                          {isMatched && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Lifelines Bar (Before Answering) */}
            {!answered && (
              <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    setShowHint(true);
                  }}
                  disabled={showHint}
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-xs sm:text-sm font-bold hover:bg-amber-100 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Lightbulb className="w-4 h-4 text-amber-600" />
                  <span>{showHint ? 'التلميح ظاهر بالأسفل' : 'تلميح ذكي'}</span>
                </button>

                {canUseFiftyFifty && (
                  <button
                    type="button"
                    onClick={handleUseFiftyFifty}
                    className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-sky-200 bg-sky-50 text-sky-900 text-xs sm:text-sm font-bold hover:bg-sky-100 transition-colors cursor-pointer"
                  >
                    <Scissors className="w-4 h-4 text-sky-600" />
                    <span className="tabular-nums">حذف إجابتين ({fiftyFiftyLeft})</span>
                  </button>
                )}

                {combo >= 2 && (
                  <span className="mr-auto text-xs sm:text-sm font-bold text-amber-700 inline-flex items-center gap-1 tabular-nums">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    سلسلة متتالية: {combo}
                  </span>
                )}
              </div>
            )}

            {/* Hint Box */}
            {showHint && !answered && (
              <div className="mt-4 rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
                <HelpCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <p className="text-sm sm:text-base text-amber-950 leading-relaxed">
                  <strong>تلميح نُور:</strong> {currentQ.hint}
                </p>
              </div>
            )}
          </div>

          {/* Feedback Panel (After Answering) */}
          {answered && (
            <div
              role="status"
              className={`rounded-3xl border p-5 sm:p-6 ${
                isCurrentCorrect
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-rose-50 border-rose-200 text-rose-950'
              }`}
            >
              <div className="flex items-start gap-3.5">
                {isCurrentCorrect ? (
                  <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <RefreshCw className="w-7 h-7 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div className="flex-1 min-w-0">
                  <h3 className="font-display text-lg sm:text-xl font-extrabold">
                    {isCurrentCorrect
                      ? isYounger
                        ? 'رائع جداً يا بطل! إجابة صحيحة!'
                        : 'إجابة دقيقة وممتازة!'
                      : 'لا بأس أبداً — لنتعلمها معاً الآن!'}
                  </h3>

                  {!isCurrentCorrect &&
                    (currentQ.type === 'mcq' || currentQ.type === 'story') &&
                    currentQ.options && (
                      <p className="mt-1.5 text-sm sm:text-base font-bold text-emerald-900">
                        الإجابة الصحيحة هي: «{currentQ.options[currentQ.correctIndex ?? 0]}»
                      </p>
                    )}

                  {!isCurrentCorrect &&
                    currentQ.type === 'fill_blank' &&
                    currentQ.correctWord && (
                      <p className="mt-1.5 text-sm sm:text-base font-bold text-emerald-900">
                        الكلمة الصحيحة هي: «{currentQ.correctWord}»
                      </p>
                    )}

                  {currentQ.type === 'true_false_fix' && currentQ.correctedStatement && (
                    <p className="mt-1.5 text-sm sm:text-base font-bold">
                      المعلومة الصحيحة: {currentQ.correctedStatement}
                    </p>
                  )}

                  <p className="mt-1.5 text-sm sm:text-base leading-relaxed opacity-95">
                    {formatExplanationForAttempt(currentQ.explanation, isCurrentCorrect)}
                  </p>

                  {!isCurrentCorrect && (
                    <p className="mt-2 text-xs sm:text-sm font-bold text-rose-800">
                      أضفنا هذا السؤال إلى «صندوق التثبيت» وسنعيده لك في نهاية الجولة بأسلوب جديد حتى تتقنه 100%.
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleNext}
                className={`mt-5 w-full min-h-[52px] rounded-xl font-display font-extrabold text-base sm:text-lg text-white transition-colors cursor-pointer ${
                  isCurrentCorrect
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {currentIdx + 1 >= queue.length ? 'إنهاء المحطة واستلام النجوم' : 'السؤال التالي ←'}
              </button>
            </div>
          )}
        </div>

        {/* Quiet Subtitle Footer */}
        <p className="text-center text-xs text-slate-400 pb-2">{subtitle}</p>
      </main>
    </div>
  );
};
