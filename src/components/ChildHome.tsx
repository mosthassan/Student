import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Flame,
  Gift,
  RefreshCw,
  Star,
  Volume2,
  Zap,
} from 'lucide-react';
import type { ChildProfile, Lesson } from '../types';
import {
  COMPANION_IMAGE,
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
}) => {
  const isYounger = child.grade <= 3;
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

  const visibleLessons = useMemo(() => {
    return lessons.filter((lesson) => {
      if (lesson.assignedChildIds && lesson.assignedChildIds.length > 0) {
        if (!lesson.assignedChildIds.includes(child.id)) return false;
      } else if (!showAllGrades && !lesson.isDemo && lesson.grade !== child.grade) {
        return false;
      }
      if (selectedSubject !== 'الكل' && lesson.subject !== selectedSubject) {
        return false;
      }
      return true;
    });
  }, [lessons, child.id, child.grade, selectedSubject, showAllGrades]);

  const subjects = useMemo(() => {
    const set = new Set<string>();
    lessons.forEach((l) => set.add(l.subject));
    return ['الكل', ...Array.from(set)];
  }, [lessons]);

  const completedStagesCount = Object.keys(child.completedStages).length;
  const activeWeekStep = Math.min(7, Math.max(1, child.streakDays));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      {/* Top Hero: Companion + 7-Day Exam Week Treasure Map */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Companion Card */}
        <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200 p-6 flex flex-col justify-between">
          <div className="flex items-start gap-4 sm:gap-5">
            <AvatarImage
              src={COMPANION_IMAGE}
              alt="الرفيق نُور"
              sizeClass={isYounger ? 'w-24 h-24 sm:w-28 sm:h-28' : 'w-20 h-20 sm:w-24 sm:h-24'}
              className="border border-sky-100"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs sm:text-sm font-bold text-sky-700">
                  المستوى {companion.level} · {companion.title}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    speakArabic(
                      `أهلاً يا ${child.name}! ${companion.message}`,
                      child.grade,
                    )
                  }
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-sky-50 text-sky-700 hover:bg-sky-100 flex items-center justify-center transition-colors cursor-pointer"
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
                أهلاً يا بطل، {child.name}!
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
                className="h-full rounded-full bg-sky-600 transition-all duration-500"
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
                  {child.streakDays} أيام متواصلة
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

        {/* 7-Day Exam Week Treasure Map + Grade 4-5 Badges */}
        <div className="lg:col-span-5 rounded-3xl bg-white border border-slate-200 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h2 className="font-display text-lg font-bold text-slate-900">
                خريطة كنز أسبوع الامتحانات
              </h2>
              <span className="text-xs font-bold text-sky-700 tabular-nums">
                {activeWeekStep} / 7
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mb-5">
              أكمل مرحلة قصيرة كل يوم لتصل إلى كنز التفوق بثقة وهدوء.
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
                          ? 'bg-emerald-600 text-white'
                          : isExamDay
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {done ? <CheckCircle2 className="w-5 h-5" /> : dayNum}
                    </div>
                    <span className="text-[11px] font-medium text-slate-600 leading-tight">
                      {isExamDay ? 'الامتحان' : `يوم ${dayNum}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100">
            {isYounger ? (
              <div className="flex items-center justify-between text-sm text-slate-600">
                <span>المحطات المنجزة حتى الآن</span>
                <span className="font-display font-bold text-slate-900 tabular-nums">
                  {completedStagesCount} محطة
                </span>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-700 inline-flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-amber-600" />
                    شارات الإنجاز ({child.badges.length})
                  </span>
                  <span className="text-xs text-sky-700 font-medium inline-flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5" />
                    وضع التحدي السريع مفعّل
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {child.badges.length > 0 ? child.badges.join(' · ') : 'أنهِ أول محطة لتربح أول شارة!'}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Priority Spaced-Repetition Fixation Box Banner */}
      {unmasteredWeaknesses.length > 0 && (
        <section className="rounded-3xl bg-rose-50 border border-rose-200 p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
              <RefreshCw className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-rose-950">
                صندوق التثبيت الذكي ({unmasteredWeaknesses.length}{' '}
                {unmasteredWeaknesses.length === 1 ? 'سؤال' : 'أسئلة'})
              </h2>
              <p className="text-sm text-rose-900/80 mt-1 leading-relaxed">
                لديك أسئلة سابقة نحتاج أن نعيدها معاً بأسلوب لطيف حتى تثبت في ذاكرتك بنسبة 100% قبل الامتحان!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onStartFixation}
            className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-rose-600 text-white font-bold text-sm sm:text-base hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            ابدأ جولة التثبيت الآن
          </button>
        </section>
      )}

      {/* Lessons Library */}
      <section aria-label="دروس المراجعة">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
              دروس المراجعة المقرّرة
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              كل درس مقسّم لمحطات قصيرة (5 إلى 7 أسئلة) حتى تذاكر بمتعة وتركيز.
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
                    selectedSubject === subj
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

        {visibleLessons.length === 0 ? (
          <div className="rounded-3xl bg-white border border-slate-200 p-10 text-center">
            <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="font-display text-lg font-bold text-slate-800">
              لا توجد دروس في هذه المادة بعد
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              اطلب من المربي إضافة درس جديد من لوحة المربي أو اختر «الكل».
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
                  className="group text-right rounded-3xl bg-white border border-slate-200 p-6 hover:border-sky-400 hover:shadow-md transition-all duration-200 flex flex-col justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs sm:text-sm text-slate-500 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sky-700">{lesson.subject}</span>
                        <span aria-hidden="true">·</span>
                        <span>{GRADE_SHORT_LABELS[lesson.grade]}</span>
                        {lesson.isDemo && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>درس تجريبي</span>
                          </>
                        )}
                      </div>
                      <span className="tabular-nums font-bold text-emerald-700">
                        {progressPct}%
                      </span>
                    </div>

                    <h3
                      className={`font-display font-extrabold text-slate-900 group-hover:text-sky-700 transition-colors ${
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
                          progressPct === 100 ? 'bg-emerald-500' : 'bg-sky-600'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-slate-500 tabular-nums">
                        {doneStages} من {totalStages} محطات · {totalQuestions} سؤالاً
                      </span>
                      <span className="font-bold text-sky-600 group-hover:translate-x-[-4px] transition-transform">
                        {doneStages === 0
                          ? 'ابدأ الدرس ←'
                          : doneStages < totalStages
                            ? 'أكمل الرحلة ←'
                            : 'مراجعة الإتقان ←'}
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
