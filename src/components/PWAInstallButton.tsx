import React, { useState } from 'react';
import { Download, MoreVertical, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { COMPANION_IMAGE } from '../data/demoData';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { AvatarImage } from './AvatarImage';

const DISMISS_KEY = 'shatir_pwa_first_prompt_dismissed_v1';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-3 py-2 text-xs font-bold min-h-[40px]' : 'px-4 py-2.5 text-sm font-bold min-h-[44px]'
        }`}
      >
        {isIOS && !isInstallable ? (
          <Share className="w-4 h-4 shrink-0" />
        ) : (
          <Download className="w-4 h-4 shrink-0" />
        )}
        <span>ثبّت التطبيق</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-lg font-bold text-slate-900">
                تثبيت «شاطر» على جوالك
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-slate-700 leading-relaxed list-decimal list-inside">
                <li>
                  اضغط على زر <strong>المشاركة (Share)</strong> أسفل متصفح Safari.
                </li>
                <li>
                  مرّر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
                </li>
                <li>اضغط <strong>إضافة</strong> وسيظهر التطبيق مباشرة على شاشة جوالك.</li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-sm text-slate-700 leading-relaxed list-decimal list-inside">
                <li>
                  افتح الرابط في متصفح <strong>Chrome</strong> على جوالك.
                </li>
                <li>
                  اضغط على القائمة <strong>(⋮)</strong> أعلى المتصفح واختر{' '}
                  <strong>تثبيت التطبيق</strong> أو <strong>الإضافة إلى الشاشة الرئيسية</strong>.
                </li>
                <li>سيُثبّت التطبيق فوراً ويعمل حتى بدون إنترنت.</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-sky-600 text-white font-bold text-sm hover:bg-sky-700 transition-colors cursor-pointer"
            >
              حسناً، فهمت
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const PWAFirstVisitPrompt: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [showManualSteps, setShowManualSteps] = useState(false);

  if (isInstalled || dismissed) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage error
    }
  };

  const handleInstallNow = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        handleDismiss();
      }
      return;
    }
    setShowManualSteps(true);
  };

  return (
    <div
      role="dialog"
      aria-label="تثبيت تطبيق شاطر على الجوال"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 sm:w-[400px] z-50"
    >
      <div className="rounded-3xl bg-white border border-sky-200 shadow-2xl shadow-slate-900/15 p-5">
        <div className="flex items-start gap-3.5">
          <AvatarImage
            src={COMPANION_IMAGE}
            alt="تطبيق شاطر"
            sizeClass="w-14 h-14"
            className="rounded-2xl border border-sky-100"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
                ثبّت تطبيق «شاطر» على جوالك
              </h2>
              <button
                type="button"
                onClick={handleDismiss}
                className="min-w-[36px] min-h-[36px] -mt-1 -ml-1 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
              افتحه مباشرة من الشاشة الرئيسية مثل أي تطبيق وراجع دروس الامتحانات حتى بدون إنترنت.
            </p>
          </div>
        </div>

        {showManualSteps && (
          <div className="mt-4 rounded-2xl bg-sky-50 border border-sky-100 p-3.5 text-xs sm:text-sm text-sky-950 leading-relaxed">
            {isIOS ? (
              <div className="space-y-1.5">
                <p className="font-bold flex items-center gap-1.5">
                  <Share className="w-4 h-4 text-sky-700 shrink-0" />
                  لتثبيت التطبيق على آيفون / آيباد:
                </p>
                <p>1. اضغط زر <strong>المشاركة</strong> أسفل Safari.</p>
                <p>2. اختر <strong>إضافة إلى الشاشة الرئيسية</strong> ثم اضغط <strong>إضافة</strong>.</p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <p className="font-bold flex items-center gap-1.5">
                  <MoreVertical className="w-4 h-4 text-sky-700 shrink-0" />
                  لتثبيت التطبيق من متصفح الجوال:
                </p>
                <p>1. افتح الموقع في متصفح <strong>Chrome</strong>.</p>
                <p>2. اضغط القائمة <strong>(⋮)</strong> بالأعلى واختر <strong>تثبيت التطبيق</strong>.</p>
              </div>
            )}
          </div>
        )}

        <div className="mt-4 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleInstallNow()}
            className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl bg-sky-600 text-white font-display font-extrabold text-sm sm:text-base hover:bg-sky-700 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {isInstallable ? (
              <Download className="w-5 h-5 shrink-0" />
            ) : (
              <Smartphone className="w-5 h-5 shrink-0" />
            )}
            <span>ثبّت التطبيق الآن</span>
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 font-bold text-xs sm:text-sm hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            لاحقاً
          </button>
        </div>
      </div>
    </div>
  );
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs sm:text-sm font-medium flex items-center justify-center gap-2"
    >
      <WifiOff className="w-4 h-4 shrink-0 text-amber-700" />
      <span>وضع عدم الاتصال مفعّل — جميع دروسك ونجومك محفوظة محلياً ويمكنك المذاكرة بدون إنترنت.</span>
    </div>
  );
};
