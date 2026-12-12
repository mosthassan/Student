import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Cloud,
  Cpu,
  ExternalLink,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { DEFAULT_GEMINI_MODELS } from '../lib/lessonGenerator';

interface AdminDashboardProps {
  onExit: () => void;
}

interface AdminStatusResponse {
  ok: boolean;
  hasApiKey?: boolean;
  maskedKey?: string;
  preferredModel?: string;
  source?: string;
  updatedAt?: string;
  isVercel?: boolean;
  detectedVercelProject?: string;
  error?: string;
  saveStatus?: {
    persistedToKv: boolean;
    persistedToDisk: boolean;
    isServerlessEphemeral: boolean;
  };
  vercelSyncResult?: {
    ok: boolean;
    message: string;
  } | null;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onExit }) => {
  const [passcode, setPasscode] = useState('');
  const [authenticated, setAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [statusInfo, setStatusInfo] = useState<AdminStatusResponse | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [preferredModel, setPreferredModel] = useState('gemini-3.5-flash-lite');

  // Optional permanent Vercel sync fields for one-click cloud persistence
  const [showVercelSync, setShowVercelSync] = useState(false);
  const [vercelToken, setVercelToken] = useState('');
  const [vercelProject, setVercelProject] = useState('student');

  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) return;
    setAuthLoading(true);
    setAuthError('');

    try {
      const res = await fetch('/api/admin-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminPasscode: passcode.trim(),
          action: 'status',
        }),
      });

      const rawText = await res.text();
      let data: AdminStatusResponse = { ok: false };
      try {
        data = rawText ? (JSON.parse(rawText) as AdminStatusResponse) : { ok: false };
      } catch {
        setAuthError(
          res.status === 404
            ? 'نقطة /api/admin-config غير موجودة بعد؛ انتظر 20 ثانية لاكتمال النشر على Vercel ثم أعد المحاولة.'
            : `خطأ من الخادم السحابي (HTTP ${res.status}). انتظر لحظات لاكتمال التحديث ثم جرّب مجدداً.`,
        );
        return;
      }
      if (!res.ok || !data.ok) {
        setAuthError(data.error || 'رمز دخول الأدمن غير صحيح.');
        return;
      }

      setStatusInfo(data);
      if (data.preferredModel) {
        setPreferredModel(data.preferredModel);
      }
      setAuthenticated(true);
    } catch {
      setAuthError('تعذر الاتصال بخادم الموقع. تأكد من اتصالك بالإنترنت.');
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    if (statusInfo?.isVercel && statusInfo.source !== 'env_var' && statusInfo.source !== 'admin_cloud') {
      setShowVercelSync(true);
    }
  }, [statusInfo]);

  const handleTestKey = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminPasscode: passcode.trim(),
          action: 'test',
          apiKey: apiKeyInput.trim(),
          preferredModel,
        }),
      });
      const rawText = await res.text();
      let data: { ok?: boolean; latencyMs?: number; error?: string } = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        setFeedback({ type: 'error', text: `خطأ استجابة من الخادم (HTTP ${res.status}).` });
        return;
      }
      if (res.ok && data.ok) {
        setFeedback({
          type: 'success',
          text: `اتصال الوكيل يعمل بنجاح فائق! زمن الاستجابة: ${data.latencyMs}ms`,
        });
      } else {
        setFeedback({
          type: 'error',
          text: data.error || 'فشل اختبار المفتاح. تأكد من صحة المفتاح.',
        });
      }
    } catch {
      setFeedback({ type: 'error', text: 'تعذر إجراء اختبار الاتصال بالخادم.' });
    } finally {
      setTesting(false);
    }
  };

  const handleSaveGlobalKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKeyInput.trim() && !statusInfo?.hasApiKey) {
      setFeedback({ type: 'error', text: 'يرجى لصق مفتاح Gemini API أولاً.' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminPasscode: passcode.trim(),
          action: 'save',
          apiKey: apiKeyInput.trim(),
          preferredModel,
          vercelToken: vercelToken.trim() || undefined,
          vercelProject: vercelProject.trim() || undefined,
        }),
      });

      const rawText = await res.text();
      let data: AdminStatusResponse = { ok: false };
      try {
        data = rawText ? (JSON.parse(rawText) as AdminStatusResponse) : { ok: false };
      } catch {
        setFeedback({ type: 'error', text: `خطأ استجابة من الخادم (HTTP ${res.status}).` });
        return;
      }
      if (!res.ok || !data.ok) {
        setFeedback({
          type: 'error',
          text: data.error || 'حدث خطأ أثناء حفظ مفتاح الوكيل.',
        });
        return;
      }

      setStatusInfo((prev) => ({ ...prev, ...data }));
      setApiKeyInput('');

      if (data.vercelSyncResult?.ok) {
        setFeedback({
          type: 'success',
          text: `تم تفعيل المفتاح وحفظه بشكل دائم في سحابة Vercel لجميع المستخدمين!`,
        });
      } else if (data.vercelSyncResult && !data.vercelSyncResult.ok) {
        setFeedback({
          type: 'info',
          text: `تم تفعيل المفتاح فوراً على الخادم الحالي، لكن لم يتم التثبيت الدائم في Vercel: ${data.vercelSyncResult.message}`,
        });
      } else {
        setFeedback({
          type: 'success',
          text: 'تم حفظ وتفعيل مفتاح الوكيل العام بنجاح! جميع أولياء الأمور يستخدمون الوكيل الآن تلقائياً دون الحاجة لأي مفتاح.',
        });
      }
    } catch {
      setFeedback({ type: 'error', text: 'تعذر حفظ الإعدادات على الخادم.' });
    } finally {
      setSaving(false);
    }
  };

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-800 p-6 sm:p-8 shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-sky-600 text-white flex items-center justify-center mx-auto mb-4">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-center">
            لوحة مدير الموقع (Admin)
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 text-center mt-1.5 leading-relaxed">
            مخصصة لمالك المنصة فقط لإعداد مفتاح الذكاء الاصطناعي المركزي لجميع مستخدمي الموقع.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-pass" className="block text-xs font-bold text-slate-300 mb-1.5">
                كلمة مرور مدير الموقع
              </label>
              <input
                id="admin-pass"
                type="password"
                dir="ltr"
                autoFocus
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="ADMIN_PASSWORD (الافتراضي: admin2026)"
                className="w-full min-h-[48px] px-4 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            {authError && (
              <p className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </p>
            )}

            <div className="flex items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={authLoading}
                className="flex-1 min-h-[48px] rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {authLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Lock className="w-4 h-4" />
                )}
                <span>دخول لوحة الأدمن</span>
              </button>
              <button
                type="button"
                onClick={onExit}
                className="min-h-[48px] px-4 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm font-bold cursor-pointer"
              >
                رجوع للموقع
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 bg-slate-900/90 sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div>
              <h1 className="font-display font-extrabold text-base sm:text-lg text-white">
                لوحة الإدارة المركزية — شاطر
              </h1>
              <p className="text-[11px] text-slate-400">
                إعداد الوكيل الذكي العام لجميع الزوار وأولياء الأمور
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة للموقع</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Live Status Banner */}
        <section
          className={`rounded-3xl border p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            statusInfo?.hasApiKey
              ? 'bg-emerald-950/50 border-emerald-800/70'
              : 'bg-amber-950/40 border-amber-800/70'
          }`}
        >
          <div className="flex items-start gap-3.5">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                statusInfo?.hasApiKey
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : 'bg-amber-500/20 text-amber-400'
              }`}
            >
              <Cpu className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-white">
                {statusInfo?.hasApiKey
                  ? 'الوكيل الذكي مفعّل وجاهز لجميع مستخدمي الموقع ✓'
                  : 'الوكيل الذكي بانتظار إدخال المفتاح العام'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                {statusInfo?.hasApiKey ? (
                  <>
                    المفتاح النشط حالياً:{' '}
                    <span className="font-mono text-emerald-300" dir="ltr">
                      {statusInfo.maskedKey}
                    </span>{' '}
                    · المصدر:{' '}
                    <strong>
                      {statusInfo.source === 'env_var'
                        ? 'متغيرات بيئة Vercel الدائمة'
                        : statusInfo.source === 'admin_cloud'
                          ? 'قاعدة البيانات السحابية'
                          : 'إعداد لوحة الأدمن المباشر'}
                    </strong>
                  </>
                ) : (
                  'أضف مفتاح Gemini API أدناه مرة واحدة فقط، وسيعمل التوليد تلقائياً عند كل ولي أمر يفتح الموقع دون أن يُطلب منه أي مفتاح.'
                )}
              </p>
            </div>
          </div>
        </section>

        {/* Global Key Form */}
        <form
          onSubmit={handleSaveGlobalKey}
          className="rounded-3xl bg-slate-900 border border-slate-800 p-6 sm:p-7 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <KeyRound className="w-5 h-5 text-sky-400" />
              <h3 className="font-display text-xl font-bold text-white">
                بيانات مفتاح الوكيل العام (Gemini API)
              </h3>
            </div>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-400 hover:text-sky-300 underline"
            >
              <span>جلب المفتاح من Google AI Studio</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="global-gemini-key" className="block text-xs font-bold text-slate-300 mb-2">
                مفتاح Gemini API للموقع بالكامل
              </label>
              <input
                id="global-gemini-key"
                type="password"
                dir="ltr"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder={
                  statusInfo?.hasApiKey
                    ? `محفوظ حالياً (${statusInfo.maskedKey}) — الصق مفتاحاً جديداً لتحديثه`
                    : 'AIzaSy...'
                }
                className="w-full min-h-[48px] px-4 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label htmlFor="global-gemini-model" className="block text-xs font-bold text-slate-300 mb-2">
                نموذج الوكيل الافتراضي
              </label>
              <select
                id="global-gemini-model"
                value={preferredModel}
                onChange={(e) => setPreferredModel(e.target.value)}
                className="w-full min-h-[48px] px-3.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {DEFAULT_GEMINI_MODELS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Optional Permanent Vercel Cloud Sync */}
          <div className="rounded-2xl bg-slate-950/80 border border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-200">
                <Cloud className="w-4 h-4 text-sky-400" />
                <span>تثبيت دائم في سحابة Vercel (اختياري للاستضافة السحابية)</span>
              </div>
              <button
                type="button"
                onClick={() => setShowVercelSync((v) => !v)}
                className="text-xs font-bold text-sky-400 hover:underline cursor-pointer"
              >
                {showVercelSync ? 'إخفاء' : 'إعداد التثبيت السحابي الدائم'}
              </button>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              عند الحفظ العادي يعمل المفتاح فوراً على الخادم. وإذا كان موقعك مستضافاً على Vercel وتريد تثبيت المفتاح للأبد حتى بعد إعادة تشغيل الخوادم السحابية، يمكنك إما إضافة `GEMINI_API_KEY` في لوحة Vercel مرة واحدة، أو وضع رمز وصول Vercel هنا ليقوم النظام بحفظه وإعادة النشر تلقائياً!
            </p>

            {showVercelSync && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">
                    Vercel Access Token (اختياري)
                  </label>
                  <input
                    type="password"
                    dir="ltr"
                    value={vercelToken}
                    onChange={(e) => setVercelToken(e.target.value)}
                    placeholder="vercel.com/account/tokens"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">
                    اسم مشروع Vercel
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={vercelProject}
                    onChange={(e) => setVercelProject(e.target.value)}
                    placeholder="student"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white"
                  />
                </div>
              </div>
            )}
          </div>

          {feedback && (
            <div
              className={`rounded-2xl border p-4 flex items-start gap-3 text-xs sm:text-sm font-medium ${
                feedback.type === 'success'
                  ? 'bg-emerald-950/60 border-emerald-700 text-emerald-200'
                  : feedback.type === 'error'
                    ? 'bg-rose-950/60 border-rose-700 text-rose-200'
                    : 'bg-sky-950/60 border-sky-700 text-sky-200'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[50px] px-6 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white font-display font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>جاري الاختبار والحفظ لجميع المستخدمين...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-5 h-5" />
                  <span>حفظ وتفعيل المفتاح لجميع مستخدمي الموقع</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={testing}
              onClick={() => void handleTestKey()}
              className="min-h-[50px] px-5 rounded-2xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {testing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Zap className="w-4 h-4 text-amber-400" />
              )}
              <span>اختبار سرعة المفتاح</span>
            </button>
          </div>
        </form>
      </main>
    </div>
  );
};
