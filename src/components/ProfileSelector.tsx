import React, { useState } from 'react';
import { Lock, Plus, Star, Flame, Check, X, Sparkles, BookOpen } from 'lucide-react';
import type { ChildProfile, GradeLevel } from '../types';
import {
  AVATAR_OPTIONS,
  COMPANION_IMAGE,
  GRADE_LABELS,
  getCompanionLevel,
} from '../data/demoData';
import { AvatarImage } from './AvatarImage';
import { PWAInstallButton } from './PWAInstallButton';

interface ProfileSelectorProps {
  childrenList: ChildProfile[];
  lessonCount: number;
  onSelectChild: (childId: string) => void;
  onAddChild: (name: string, grade: GradeLevel, avatarId: string) => void;
  onOpenParent: () => void;
}

export const ProfileSelector: React.FC<ProfileSelectorProps> = ({
  childrenList,
  lessonCount,
  onSelectChild,
  onAddChild,
  onOpenParent,
}) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [name, setName] = useState('');
  const [grade, setGrade] = useState<GradeLevel>(2);
  const [avatarId, setAvatarId] = useState<string>(AVATAR_OPTIONS[0].id);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('يرجى كتابة اسم الطفل أولاً.');
      return;
    }
    onAddChild(trimmed, grade, avatarId);
    setName('');
    setGrade(2);
    setAvatarId(AVATAR_OPTIONS[0].id);
    setError('');
    setShowAddModal(false);
  };

  return (
    <div className="min-h-screen bg-[#F7FAFC] flex flex-col">
      {/* Clean 3-Zone Top Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center font-display font-extrabold text-lg">
              ش
            </span>
            <span className="font-display font-extrabold text-xl text-slate-900">شاطر</span>
          </div>

          <div className="hidden md:flex items-center gap-6 text-sm text-slate-600">
            <span className="whitespace-nowrap shrink-0">مراجعة ذكية لأسبوع الامتحانات</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="whitespace-nowrap shrink-0 tabular-nums">{lessonCount} دروس جاهزة محلياً</span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={onOpenParent}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span>لوحة المربي</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {/* Hero Split — Balanced 2-Column on Desktop */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch mb-10">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-sm font-bold text-sky-700 mb-2">
              من الصف الثاني حتى الخامس الابتدائي · يعمل بدون إنترنت
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 leading-tight mb-4">
              من سيتدرّب معنا اليوم للامتحان؟
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              اختر بطاقة البطل لتبدأ جولة مراجعة قصيرة وممتعة مع الرفيق «نُور». كل درس مقسّم إلى محطات سريعة تثبّت المعلومة بدون ملل وتكافئ الجهد بنجوم حقيقية.
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="h-full rounded-3xl bg-white border border-slate-200 p-6 flex items-center gap-5">
              <AvatarImage
                src={COMPANION_IMAGE}
                alt="الرفيق نُور لمراجعة الامتحانات"
                sizeClass="w-24 h-24 sm:w-28 sm:h-28"
                className="rounded-2xl border border-sky-100"
              />
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold text-slate-900 mb-1">
                  مرحباً! أنا نُور
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed mb-3">
                  سأرافق أبطالك في أسبوع الامتحانات: أقرأ الأسئلة للصغار، وأحفظ الأخطاء في «صندوق التثبيت» حتى يتقنوها 100%.
                </p>
                <div className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                  <span>قراءة صوتية عربية</span>
                  <span aria-hidden="true">·</span>
                  <span>تكرار متباعد ذكي</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Child Profile Cards Grid */}
        <section aria-label="ملفات الأطفال">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-xl font-bold text-slate-900">
              ملفات الأبطال ({childrenList.length})
            </h2>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm font-bold hover:border-sky-300 hover:text-sky-700 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة طفل جديد</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {childrenList.map((child) => {
              const level = getCompanionLevel(child.lifetimeStars);
              const unmasteredCount = Object.values(child.weaknesses).filter((w) => !w.mastered).length;
              const isYounger = child.grade <= 3;

              return (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => onSelectChild(child.id)}
                  className="group text-right rounded-3xl bg-white border border-slate-200 p-6 hover:border-sky-400 hover:shadow-md transition-all duration-200 flex flex-col justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                >
                  <div>
                    <div className="flex items-center gap-4 mb-5">
                      <AvatarImage
                        avatarId={child.avatarId}
                        alt={child.name}
                        sizeClass="w-20 h-20"
                        className="border border-slate-100 group-hover:scale-[1.03] transition-transform duration-200"
                      />
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display text-2xl font-extrabold text-slate-900 truncate">
                          {child.name}
                        </h3>
                        <p className="text-sm font-medium text-sky-700 mt-0.5">
                          {GRADE_LABELS[child.grade]}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          {isYounger ? 'وضع المستكشف · خط أكبر وقراءة صوتية' : 'وضع التحدي · سرعة وشارات إنجاز'}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 py-3 border-y border-slate-100 text-center">
                      <div>
                        <div className="flex items-center justify-center gap-1 font-display font-bold text-lg text-amber-600 tabular-nums">
                          <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                          <span>{child.stars}</span>
                        </div>
                        <span className="text-xs text-slate-500">نجوم متاحة</span>
                      </div>
                      <div>
                        <div className="flex items-center justify-center gap-1 font-display font-bold text-lg text-sky-700 tabular-nums">
                          <Flame className="w-4 h-4 text-orange-500" />
                          <span>{child.streakDays}</span>
                        </div>
                        <span className="text-xs text-slate-500">أيام متتالية</span>
                      </div>
                      <div>
                        <div className="flex items-center justify-center gap-1 font-display font-bold text-lg text-emerald-700 tabular-nums">
                          <BookOpen className="w-4 h-4 text-emerald-600" />
                          <span>{Object.keys(child.completedStages).length}</span>
                        </div>
                        <span className="text-xs text-slate-500">محطة منجزة</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between text-sm">
                    <span className="text-slate-600 font-medium">
                      المستوى {level.level} · {level.title}
                    </span>
                    <span className="font-bold text-sky-600 group-hover:translate-x-[-4px] transition-transform">
                      ابدأ المراجعة ←
                    </span>
                  </div>

                  {unmasteredCount > 0 && (
                    <p className="mt-2 text-xs text-rose-700 font-medium">
                      صندوق التثبيت: {unmasteredCount} {unmasteredCount === 1 ? 'سؤال بانتظار الإتقان' : 'أسئلة بانتظار الإتقان'}
                    </p>
                  )}
                </button>
              );
            })}

            {/* Add New Child Card */}
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="min-h-[240px] rounded-3xl border-2 border-dashed border-slate-300 bg-slate-50/70 hover:bg-white hover:border-sky-400 p-6 flex flex-col items-center justify-center text-center gap-3 transition-colors cursor-pointer"
            >
              <div className="w-14 h-14 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center">
                <Plus className="w-7 h-7" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-slate-800">إضافة طفل جديد</h3>
                <p className="text-sm text-slate-500 mt-1">
                  اختر الاسم والصف الدراسي والشخصية المفضلة
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* Quick Parent Note Footer Strip */}
        <section className="mt-10 rounded-2xl bg-white border border-slate-200 px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
            <p className="text-sm text-slate-600 leading-relaxed">
              <strong className="text-slate-900">تلميح للمربي:</strong> يتضمّن التطبيق درسين تجريبيين جاهزين فوراً (العلوم واللغة العربية)، ويمكنك فتح <strong>لوحة المربي</strong> بالرقم السري الافتراضي <span className="font-mono font-bold text-slate-900 tabular-nums">1234</span> لتصوير صفحات كتب أطفالك وتوليد مراجعاتهم بالذكاء الاصطناعي.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenParent}
            className="text-sm font-bold text-sky-700 hover:text-sky-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            فتح لوحة المربي ←
          </button>
        </section>
      </main>

      {/* Add Child Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white border border-slate-200 p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-display text-xl font-bold text-slate-900">إضافة بطل جديد</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="child-name" className="block text-sm font-bold text-slate-800 mb-2">
                  اسم الطفل
                </label>
                <input
                  id="child-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="مثال: عمر أو ليلى"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white text-slate-900 text-base focus:outline-none focus:ring-2 focus:ring-sky-500"
                  autoFocus
                />
                {error && <p className="mt-1.5 text-sm text-rose-600 font-medium">{error}</p>}
              </div>

              <div>
                <span className="block text-sm font-bold text-slate-800 mb-2">الصف الدراسي</span>
                <div className="grid grid-cols-2 gap-2.5">
                  {([2, 3, 4, 5] as GradeLevel[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGrade(g)}
                      className={`min-h-[48px] px-3 py-2 rounded-xl border text-sm font-bold transition-colors cursor-pointer ${
                        grade === g
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-sky-300'
                      }`}
                    >
                      {GRADE_LABELS[g]}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {grade <= 3
                    ? 'سيتكيّف التطبيق تلقائياً بخط أكبر وقراءة صوتية بارزة وتشجيع لطيف مناسب للصغار.'
                    : 'سيتكيّف التطبيق تلقائياً بمكافآت سرعة وتحديات إتقان وشارات بطولات للصف الرابع والخامس.'}
                </p>
              </div>

              <div>
                <span className="block text-sm font-bold text-slate-800 mb-2">اختر الشخصية المفضلة</span>
                <div className="grid grid-cols-5 gap-2.5">
                  {AVATAR_OPTIONS.map((av) => {
                    const selected = avatarId === av.id;
                    return (
                      <button
                        key={av.id}
                        type="button"
                        onClick={() => setAvatarId(av.id)}
                        className={`relative rounded-2xl p-1 border-2 transition-all cursor-pointer ${
                          selected ? 'border-sky-600 bg-sky-50' : 'border-transparent hover:border-slate-200'
                        }`}
                        title={av.label}
                      >
                        <AvatarImage avatarId={av.id} alt={av.label} sizeClass="w-full aspect-square" />
                        {selected && (
                          <span className="absolute -top-1.5 -left-1.5 w-6 h-6 rounded-full bg-sky-600 text-white flex items-center justify-center shadow-sm">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[48px] rounded-xl bg-sky-600 text-white font-bold text-base hover:bg-sky-700 transition-colors cursor-pointer"
                >
                  إنشاء الملف والبدء
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="min-h-[48px] px-5 rounded-xl border border-slate-200 text-slate-700 font-bold text-sm hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
