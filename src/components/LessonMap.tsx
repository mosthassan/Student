import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Play,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ChildProfile, Lesson } from '../types';
import { GRADE_LABELS } from '../data/demoData';
import { speakArabic, stopSpeaking } from '../lib/audio';

interface LessonMapProps {
  child: ChildProfile;
  lesson: Lesson;
  onBack: () => void;
  onStartStage: (stageId: string) => void;
}

export const LessonMap: React.FC<LessonMapProps> = ({
  child,
  lesson,
  onBack,
  onStartStage,
}) => {
  const isYounger = child.grade <= 3;
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);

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

        <div className="mt-3">
          <p className="text-sm font-bold text-sky-700">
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
      </div>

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
          محطات المراجعة القصيرة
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
                      <span>{stage.questions.length} أسئلة متنوعة</span>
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
                  className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-sky-600 text-white font-bold text-sm sm:text-base hover:bg-sky-700 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{completion ? 'أعد الجولة للتثبيت' : 'ابدأ المحطة'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
