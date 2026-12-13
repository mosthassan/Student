import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Flame,
  Gift,
  Heart,
  RefreshCw,
  Sparkles,
  Star,
  Target,
  Volume2,
  Zap,
} from 'lucide-react';
import type { ChildProfile, Lesson } from '../types';
import {
  COMPANION_IMAGE,
  CUTE_STICKERS,
  GRADE_SHORT_LABELS,
  getCompanionLevel,
} from '../data/demoData';
import { speakArabic } from '../lib/audio';
import { AvatarImage } from './AvatarImage';

interface ChildHomeProps {
  child: ChildProfile;
  lessons: Lesson[];
  onOpenLesson: (lessonId: string) => void;
  onStartFixation: () => void;
  onOpenRewards: () => void;
  onUnlockAllLessons?: () => void;
  onClaimDailyQuest?: (questId: string, bonusStars: number) => void;
}

const WEEK_DAYS = [
  'اليوم 1',
  'اليوم 2',
  'اليوم 3',
  'اليوم 4',
  'اليوم 5',
  'اليوم 6',
  'يوم الامتحان',
];

export const ChildHome: React.FC<ChildHomeProps> = ({
  child,
  lessons,
  onOpenLesson,
  onStartFixation,
  onOpenRewards,
  onUnlockAllLessons,
  onClaimDailyQuest,
}) => {
  const isYounger = child.grade <= 3;
  const isGirlAvatar = child.avatarId === 'scientist_girl' || child.avatarId === 'artist_girl' || child.themeStyle === 'princess';
  const [selectedSubject, setSelectedSubject] = useState<string>('الكل');
  const [showAllGrades, setShowAllGrades] = useState<boolean>(true);

  const companion = getCompanionLevel(child.lifetimeStars);
  const levelProgress =
    companion.level >= 5
      ? 100
      : Math.min(
          100,
          Math.round(
            ((child.lifetimeStars - companion.minStars) /
              Math.max(1, companion.nextStars - companion.minStars)) *
              100,
          ),
        );

  const unmasteredWeaknesses = useMemo(
    () => Object.values(child.weaknesses).filter((w) => !w.mastered),
    [child.weaknesses],
  );

  // Lessons accessible to this child (before subject chip filter)
  const childAccessibleLessons = useMemo(() => {
    return lessons.filter((lesson) => {
      if (lesson.assignedChildIds && lesson.assignedChildIds.length > 0) {
        if (!lesson.assignedChildIds.includes(child.id)) return false;
      } else if (!showAllGrades && !lesson.isDemo && lesson.grade !== child.grade) {
        return false;
      }
      return true;
    });
  }, [lessons, child.id, child.grade, showAllGrades]);

  // Only show subject tabs that actually have accessible lessons for THIS child!
  const subjects = useMemo(() => {
    const set = new Set<string>();
    childAccessibleLessons.forEach((l) => set.add(l.subject));
    return ['الكل', ...Array.from(set)];
  }, [childAccessibleLessons]);

  const effectiveSubject = subjects.includes(selectedSubject) ? selectedSubject : 'الكل';

  const visibleLessons = useMemo(() => {
    if (effectiveSubject === 'الكل') return childAccessibleLessons;
    return childAccessibleLessons.filter((l) => l.subject === effectiveSubject);
  }, [childAccessibleLessons, effectiveSubject]);

  // Check if there are custom lessons assigned to a sibling so parent can share in 1 tap
  const hiddenSiblingLessonsCount = useMemo(() => {
    return lessons.filter(
      (l) =>
        l.assignedChildIds &&
        l.assignedChildIds.length > 0 &&
        !l.assignedChildIds.includes(child.id),
    ).length;
  }, [lessons, child.id]);

  const completedStagesCount = Object.keys(child.completedStages).length;
  const activeWeekStep = Math.min(7, Math.max(1, child.streakDays));
  const myStickers = useMemo(() => {
    const ids = new Set(child.stickers || []);
    return CUTE_STICKERS.filter((s) => ids.has(s.id));
  }, [child.stickers]);

  const todayStr = new Date().toISOString().slice(0, 10);
  const claimedToday = useMemo(
    () => (child.dailyQuestsDate === todayStr ? child.claimedDailyQuests || [] : []),
    [child.dailyQuestsDate, child.claimedDailyQuests, todayStr],
  );
  const stagesCompletedToday = useMemo(
    () =>
      Object.values(child.completedStages).filter((s) =>
        s.completedAt.startsWith(todayStr),
      ).length,
    [child.completedStages, todayStr],
  );
  const dailyQuests = useMemo(
    () => [
      {
        id: 'quest_story',
        emoji: '📖',
        title: 'استكشاف الشرح التفاعلي لدرس',
        done: (child.exploredLessonIds || []).length >= 1,
        reward: 8,
      },
      {
        id: 'quest_stage',
        emoji: '🎯',
        title: 'إكمال محطة تحدي اليوم',
        done: stagesCompletedToday >= 1 || completedStagesCount >= 1,
        reward: 10,
      },
      {
        id: 'quest_accuracy',
        emoji: '👑',
        title: 'تحقيق دقة 85% أو تثبيت كل الأخطاء',
        done:
          (completedStagesCount >= 1 && unmasteredWeaknesses.length === 0) ||
          Object.values(child.completedStages).some((s) => s.bestAccuracy >= 85),
        reward: 12,
      },
    ],
    [child.exploredLessonIds, stagesCompletedToday, completedStagesCount, unmasteredWeaknesses.length, child.completedStages],
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      {/* Top Hero: Companion + 7-Day Exam Week Treasure Map */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Companion Card */}
        <div
          className={`lg:col-span-7 rounded-3xl border p-6 flex flex-col justify-between ${
            isGirlAvatar
              ? 'bg-gradient-to-br from-white via-pink-50/40 to-purple-50/50 border-pink-200/80'
              : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-start gap-4 sm:gap-5">
            <AvatarImage
              src={COMPANION_IMAGE}
              alt="الرفيق نُور"
              sizeClass={isYounger ? 'w-24 h-24 sm:w-28 sm:h-28' : 'w-20 h-20 sm:w-24 sm:h-24'}
              className="border border-pink-100 shadow-sm"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p
                  className={`text-xs sm:text-sm font-bold inline-flex items-center gap-1 ${
                    isGirlAvatar ? 'text-pink-700' : 'text-sky-700'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    المستوى {companion.level} · {companion.title}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() =>
                    speakArabic(
                      `أهلاً يا نجمة التفوق ${child.name}! ${companion.message}`,
                      child.grade,
                    )
                  }
                  className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                    isGirlAvatar
                      ? 'bg-pink-100/80 text-pink-700 hover:bg-pink-200/70'
                      : 'bg-sky-50 text-sky-700 hover:bg-sky-100'
                  }`}
                  aria-label="استمع لرسالة التشجيع"
                  title="استمع للرسالة"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              </div>

              <h1
                className={`font-display font-extrabold text-slate-900 mt-1 ${
                  isYounger ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
                }`}
              >
                {isGirlAvatar ? `أهلاً يا أميرة التفوق، ${child.name}! 🌸` : `أهلاً يا بطل، ${child.name}!`}
              </h1>
              <p
                className={`text-slate-600 mt-1.5 leading-relaxed ${
                  isYounger ? 'text-base sm:text-lg' : 'text-sm sm:text-base'
                }`}
              >
                {companion.message}
              </p>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs sm:text-sm mb-2">
              <span className="font-bold text-slate-700">تطوّر رفيقك «نُور»</span>
              <span className="text-slate-600 tabular-nums">
                {companion.level >= 5
                  ? `${child.lifetimeStars} نجمة · القمة!`
                  : `${child.lifetimeStars} / ${companion.nextStars} نجمة`}
              </span>
            </div>
            <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  isGirlAvatar
                    ? 'bg-gradient-to-l from-pink-500 via-fuchsia-500 to-purple-500'
                    : 'bg-sky-600'
                }`}
                style={{ width: `${levelProgress}%` }}
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div className="flex items-center gap-4 text-slate-700">
                <span className="inline-flex items-center gap-1.5 font-bold tabular-nums">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                  {child.stars} نجمة للمتجر
                </span>
                <span className="inline-flex items-center gap-1.5 font-bold tabular-nums">
                  <Flame className="w-4 h-4 text-orange-500" />
                  {child.streakDays} أيام حماس
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenRewards}
                className="inline-flex items-center gap-1.5 text-amber-700 hover:text-amber-800 font-bold cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                <span>متجر المكافآت</span>
              </button>
            </div>
          </div>
        </div>

        {/* 7-Day Exam Week Treasure Map + Sticker Album */}
        <div className="lg:col-span-5 rounded-3xl bg-white border border-slate-200 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h2 className="font-display text-lg font-bold text-slate-900">
                خريطة كنز أسبوع الامتحانات 👑
              </h2>
              <span className="text-xs font-bold text-pink-600 tabular-nums">
                {activeWeekStep} / 7
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mb-5">
              أنهي محطة قصيرة وافتحي صندوق المفاجآت لجمع الملصقات اللطيفة!
            </p>

            {/* 7-Step Visual Trail */}
            <div className="grid grid-cols-7 gap-1.5 text-center">
              {WEEK_DAYS.map((label, idx) => {
                const dayNum = idx + 1;
                const done = dayNum <= activeWeekStep;
                const isExamDay = dayNum === 7;
                return (
                  <div key={label} className="flex flex-col items-center gap-1.5">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center font-display font-bold text-sm transition-colors ${
                        done
                          ? isGirlAvatar
                            ? 'bg-gradient-to-br from-pink-500 to-purple-500 text-white shadow-sm'
                            : 'bg-emerald-600 text-white'
                          : isExamDay
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {done ? <CheckCircle2 className="w-5 h-5" /> : isExamDay ? '👑' : dayNum}
                    </div>
                    <span className="text-[11px] font-medium text-slate-600 leading-tight">
                      {isExamDay ? 'التفوق' : `يوم ${dayNum}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Cute Collectible Stickers Shelf */}
          <div className="mt-5 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-800 inline-flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-pink-500 fill-pink-400" />
                <span>ألبوم ملصقاتي السحرية ({myStickers.length}/{CUTE_STICKERS.length})</span>
              </span>
              {!isYounger && (
                <span className="text-[11px] text-purple-700 font-bold inline-flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5" />
                  تحدي السرعة
                </span>
              )}
            </div>

            <div className="grid grid-cols-8 gap-1.5">
              {CUTE_STICKERS.map((st) => {
                const unlocked = (child.stickers || []).includes(st.id);
                return (
                  <div
                    key={st.id}
                    title={unlocked ? st.title : 'أكملي محطة مراجعة لفتح ملصق جديد!'}
                    className={`aspect-square rounded-xl border flex items-center justify-center text-lg transition-transform ${
                      unlocked
                        ? `${st.bg} scale-100 shadow-xs`
                        : 'bg-slate-50 border-slate-100 opacity-35 grayscale'
                    }`}
                  >
                    {st.emoji}
                  </div>
                );
              })}
            </div>

            {child.badges.length > 0 && (
              <p className="mt-2.5 text-[11px] text-slate-500 flex items-center gap-1 truncate">
                <Award className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="truncate">{child.badges.join(' · ')}</span>
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Daily Motivation Quests Strip */}
      <section
        aria-label="مهام البطل اليومية"
        className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Target className={`w-5 h-5 ${isGirlAvatar ? 'text-pink-600' : 'text-sky-600'}`} />
            <h2 className="font-display text-lg font-extrabold text-slate-900">
              مهام التشجيع اليومية — اربح نجوماً إضافية! 🌟
            </h2>
          </div>
          <span className="text-xs font-bold text-slate-500">
            أكمل المهام واضغط لاستلام مكافأتك الفورية
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {dailyQuests.map((q) => {
            const isClaimed = claimedToday.includes(q.id);
            return (
              <div
                key={q.id}
                className={`rounded-2xl border p-4 flex items-center justify-between gap-3 transition-colors ${
                  isClaimed
                    ? 'bg-emerald-50/70 border-emerald-200'
                    : q.done
                      ? 'bg-amber-50/80 border-amber-300'
                      : 'bg-slate-50/70 border-slate-200'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-white border border-slate-100 flex items-center justify-center text-xl shrink-0">
                    {q.emoji}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-xs sm:text-sm text-slate-900 leading-snug">
                      {q.title}
                    </p>
                    <p className="text-xs font-extrabold text-amber-700 mt-0.5 tabular-nums">
                      +{q.reward} نجوم
                    </p>
                  </div>
                </div>

                {isClaimed ? (
                  <span className="text-xs font-extrabold text-emerald-700 whitespace-nowrap shrink-0">
                    تم الاستلام ✓
                  </span>
                ) : q.done && onClaimDailyQuest ? (
                  <button
                    type="button"
                    onClick={() => onClaimDailyQuest(q.id, q.reward)}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
                  >
                    استلم +{q.reward} ⭐
                  </button>
                ) : (
                  <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap shrink-0">
                    قيد التقدم
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Priority Spaced-Repetition Fixation Box Banner */}
      {unmasteredWeaknesses.length > 0 && (
        <section className="rounded-3xl bg-gradient-to-l from-rose-50 via-pink-50 to-purple-50 border border-pink-200 p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white border border-pink-200 text-pink-600 flex items-center justify-center shrink-0 shadow-xs">
              <RefreshCw className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-rose-950">
                صندوق التثبيت الذكي ({unmasteredWeaknesses.length}{' '}
                {unmasteredWeaknesses.length === 1 ? 'سؤال' : 'أسئلة'}) ✨
              </h2>
              <p className="text-sm text-rose-900/80 mt-1 leading-relaxed">
                لديكِ أسئلة سابقة نلعبها معاً بأسلوب لطيف وممتع حتى تثبت في ذاكرتكِ 100% وتربحي نجوماً إضافية!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onStartFixation}
            className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-l from-rose-500 to-pink-600 text-white font-bold text-sm sm:text-base hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
          >
            ابدئي لعبة التثبيت الآن 🌸
          </button>
        </section>
      )}

      {/* Lessons Library */}
      <section aria-label="دروس المراجعة">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
              مراجعات الامتحان المقرّرة ({visibleLessons.length})
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              اختاري المراجعة لفتح البطاقات السحرية أو بدء تحدي الأسئلة الممتع!
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto max-w-full">
              {subjects.map((subj) => (
                <button
                  key={subj}
                  type="button"
                  onClick={() => setSelectedSubject(subj)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    effectiveSubject === subj
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {subj}
                </button>
              ))}
            </div>

            {lessons.some((l) => !l.isDemo && l.grade !== child.grade) && (
              <button
                type="button"
                onClick={() => setShowAllGrades((v) => !v)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:border-sky-300 cursor-pointer whitespace-nowrap"
              >
                {showAllGrades ? 'دروس صفي فقط' : 'عرض كل الصفوف'}
              </button>
            )}
          </div>
        </div>

        {/* Helpful notice if lessons exist for another sibling profile */}
        {hiddenSiblingLessonsCount > 0 && onUnlockAllLessons && (
          <div className="mb-4 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-amber-950">
            <span>
              يوجد <strong>{hiddenSiblingLessonsCount}</strong> درس مخصص لملف أخ/أخت آخر في الجهاز. هل تريد إظهار كل المراجعات لـ {child.name} أيضاً؟
            </span>
            <button
              type="button"
              onClick={onUnlockAllLessons}
              className="px-3.5 py-1.5 rounded-xl bg-amber-600 text-white font-bold text-xs hover:bg-amber-700 cursor-pointer"
            >
              إظهار جميع الدروس هنا
            </button>
          </div>
        )}

        {visibleLessons.length === 0 ? (
          <div className="rounded-3xl bg-white border border-slate-200 p-10 text-center">
            <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="font-display text-lg font-bold text-slate-800">
              لا توجد مراجعات معروضة حالياً
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              اضغط على «الكل» أو أضف مراجعة جديدة من لوحة المربي.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {visibleLessons.map((lesson) => {
              const totalStages = lesson.stages.length;
              const doneStages = lesson.stages.filter(
                (st) => Boolean(child.completedStages[st.id]),
              ).length;
              const progressPct =
                totalStages > 0 ? Math.round((doneStages / totalStages) * 100) : 0;
              const totalQuestions = lesson.stages.reduce(
                (acc, st) => acc + st.questions.length,
                0,
              );

              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => onOpenLesson(lesson.id)}
                  className={`group text-right rounded-3xl bg-white border p-6 transition-all duration-200 flex flex-col justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    !lesson.isDemo
                      ? 'border-pink-300 ring-1 ring-pink-100 hover:border-pink-500 hover:shadow-md'
                      : 'border-slate-200 hover:border-sky-400 hover:shadow-md'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs sm:text-sm text-slate-500 mb-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`font-bold ${
                            !lesson.isDemo ? 'text-pink-700' : 'text-sky-700'
                          }`}
                        >
                          {lesson.subject}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{GRADE_SHORT_LABELS[lesson.grade]}</span>
                        {!lesson.isDemo ? (
                          <span className="px-2 py-0.5 rounded-full bg-pink-100 text-pink-800 text-[11px] font-extrabold">
                            مراجعة الامتحان ✨
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">تجريبي</span>
                        )}
                      </div>
                      <span className="tabular-nums font-bold text-emerald-700">
                        {progressPct}%
                      </span>
                    </div>

                    <h3
                      className={`font-display font-extrabold text-slate-900 group-hover:text-pink-700 transition-colors ${
                        isYounger ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl'
                      }`}
                    >
                      {lesson.title}
                    </h3>

                    <p
                      className={`text-slate-600 mt-2 leading-relaxed ${
                        isYounger ? 'text-base' : 'text-sm'
                      }`}
                    >
                      {lesson.summary}
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100">
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden mb-3">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          progressPct === 100
                            ? 'bg-emerald-500'
                            : isGirlAvatar
                              ? 'bg-gradient-to-l from-pink-500 to-purple-500'
                              : 'bg-sky-600'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-slate-500 tabular-nums">
                        {doneStages} من {totalStages} محطات · {totalQuestions} سؤالاً
                      </span>
                      <span
                        className={`font-bold group-hover:translate-x-[-4px] transition-transform ${
                          isGirlAvatar ? 'text-pink-600' : 'text-sky-600'
                        }`}
                      >
                        {doneStages === 0
                          ? 'ابدئي اللعب والمراجعة ←'
                          : doneStages < totalStages
                            ? 'أكملي المغامرة ←'
                            : 'البطاقات السحرية والتحدي ←'}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
