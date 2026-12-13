import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Gift,
  ImagePlus,
  KeyRound,
  Loader2,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type {
  AppState,
  GradeLevel,
  Lesson,
  RewardItem,
} from '../types';
import {
  AVATAR_OPTIONS,
  GRADE_LABELS,
  GRADE_SHORT_LABELS,
  SUBJECT_LIST,
  getQuestionAnswerSummary,
} from '../data/demoData';
import {
  AiGenerationError,
  checkServerAiHealth,
  generateLessonSmart,
  getEnvClientApiKey,
  getSavedParentApiKey,
  getSavedPreferredModel,
  saveParentApiKey,
  savePreferredModel,
} from '../lib/aiClient';
import { DEFAULT_GEMINI_MODELS } from '../lib/lessonGenerator';
import { AvatarImage } from './AvatarImage';
import { PWAInstallButton } from './PWAInstallButton';
import { renderRewardIcon } from './RewardsStore';

interface ParentDashboardProps {
  state: AppState;
  onExit: () => void;
  onAddLesson: (lesson: Lesson) => void;
  onUpdateLesson?: (lesson: Lesson) => void;
  onDeleteLesson: (lessonId: string) => void;
  onAddReward: (reward: Omit<RewardItem, 'id' | 'active'>) => void;
  onToggleReward: (rewardId: string) => void;
  onDeleteReward: (rewardId: string) => void;
  onFulfillRedemption: (redemptionId: string) => void;
  onAddChild: (name: string, grade: GradeLevel, avatarId: string) => void;
  onDeleteChild: (childId: string) => void;
  onUpdatePin: (newPin: string) => void;
  onImportState: (imported: AppState) => void;
  onLaunchFixationForChild: (childId: string) => void;
  onStartLessonWithChild?: (lessonId: string, childId?: string) => void;
  onOpenAdmin?: () => void;
}

type ParentTab = 'builder' | 'progress' | 'rewards' | 'settings';

interface LocalImageItem {
  id: string;
  previewUrl: string;
  data: string;
  mimeType: string;
  name: string;
}

const SAMPLE_CURRICULUM_TEMPLATES: Array<{
  label: string;
  subject: string;
  grade: GradeLevel;
  title: string;
  text: string;
}> = [
  {
    label: 'نموذج علوم (دورة الماء)',
    subject: 'العلوم',
    grade: 3,
    title: 'دورة الماء في الطبيعة',
    text: `تتحرك المياه في الطبيعة باستمرار في رحلة تسمى دورة الماء:
1. التبخر: تسخّن أشعة الشمس مياه البحار والأنهار فتتحول من الحالة السائلة إلى بخار ماء يرتفع للأعلى.
2. التكاثف: عندما يرتفع بخار الماء إلى طبقات الجو الباردة يبرد ويتحول إلى قطرات ماء صغيرة تتجمع لتكوّن الغيوم (السحب).
3. الهطول: عندما تصبح قطرات الماء في الغيوم ثقيلة تسقط على الأرض على شكل مطر أو برد أو ثلج.
4. التجمع: تعود مياه الأمطار إلى الأنهار والبحار والمياه الجوفية لتبدأ الدورة من جديد.`,
  },
  {
    label: 'نموذج رياضيات (المحيط والمساحة)',
    subject: 'الرياضيات',
    grade: 4,
    title: 'الفرق بين المحيط والمساحة',
    text: `قوانين المحيط والمساحة للأشكال الهندسية:
- المحيط هو طول الخط الخارجي الذي يحيط بالشكل، ونحسبه بجمع أطوال جميع الأضلاع.
- محيط المربع = طول الضلع × 4 (مثال: مربع طول ضلعه 5 سم، محيطه = 20 سم).
- محيط المستطيل = (الطول + العرض) × 2.
- المساحة هي عدد الوحدات المربعة التي تغطي سطح الشكل من الداخل.
- مساحة المربع = طول الضلع × نفسه.
- مساحة المستطيل = الطول × العرض (مثال: مستطيل طوله 6 سم وعرضه 4 سم، مساحته = 24 سنتيمتراً مربعاً).`,
  },
  {
    label: 'نموذج عربي (كان وأخواتها)',
    subject: 'اللغة العربية',
    grade: 5,
    title: 'كان وأخواتها في الجملة الاسمية',
    text: `كان وأخواتها أفعال ناسخة تدخل على الجملة الاسمية:
- ترفع المبتدأ ويسمى اسمها، وتنصب الخبر ويسمى خبرها.
- من أخوات كان: أصبح (تدل على الصباح)، أمسى (المساء)، ظلّ (الاستمرار نهاراً)، بات (الليل)، صار (التحول)، ليس (النفي).
- مثال: الجوُّ معتدلٌ -> بعد دخول كان: كانَ الجوُّ معتدلاً (الجوُّ: اسم كان مرفوع بالضمة، معتدلاً: خبر كان منصوب بالفتحة).`,
  },
];

async function compressImageFile(file: File): Promise<LocalImageItem> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ملف الصورة غير صالح.'));
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('تعذر معالجة الصورة.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({
          id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          previewUrl: dataUrl,
          data: base64,
          mimeType: 'image/jpeg',
          name: file.name || 'صفحة كتاب',
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const ParentDashboard: React.FC<ParentDashboardProps> = ({
  state,
  onExit,
  onAddLesson,
  onUpdateLesson,
  onDeleteLesson,
  onAddReward,
  onToggleReward,
  onDeleteReward,
  onFulfillRedemption,
  onAddChild,
  onDeleteChild,
  onUpdatePin,
  onImportState,
  onLaunchFixationForChild,
  onStartLessonWithChild,
  onOpenAdmin,
}) => {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [activeTab, setActiveTab] = useState<ParentTab>('builder');

  // AI Health & Local Key Management
  const [serverAiStatus, setServerAiStatus] = useState<{
    checked: boolean;
    reachable: boolean;
    hasServerApiKey: boolean;
  }>({ checked: false, reachable: false, hasServerApiKey: false });
  const [localApiKey, setLocalApiKey] = useState<string>(() => getSavedParentApiKey());
  const [apiKeyDraft, setApiKeyDraft] = useState<string>(() => getSavedParentApiKey());
  const [preferredModel, setPreferredModel] = useState<string>(() => getSavedPreferredModel());
  const [showAiConfigPanel, setShowAiConfigPanel] = useState<boolean>(false);
  const [aiKeySavedToast, setAiKeySavedToast] = useState<string>('');

  // Builder state
  const [subject, setSubject] = useState<string>(SUBJECT_LIST[0]);
  const [customSubject, setCustomSubject] = useState('');
  const [grade, setGrade] = useState<GradeLevel>(3);
  const [lessonTitle, setLessonTitle] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [stageCount, setStageCount] = useState<number>(2);
  const [assignedChildId, setAssignedChildId] = useState<string>('all');
  const [images, setImages] = useState<LocalImageItem[]>([]);
  const [generating, setGenerating] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [genError, setGenError] = useState('');
  const [genSuccessInfo, setGenSuccessInfo] = useState<{
    lesson: Lesson;
    modelUsed?: string;
    via: 'server' | 'browser' | 'local';
  } | null>(null);
  const [previewLesson, setPreviewLesson] = useState<Lesson | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  // Progress tab state
  const [selectedChildId, setSelectedChildId] = useState<string>(
    state.children[0]?.id || '',
  );

  // Rewards form state
  const [rewTitle, setRewTitle] = useState('');
  const [rewDesc, setRewDesc] = useState('');
  const [rewCost, setRewCost] = useState(50);
  const [rewIcon, setRewIcon] = useState<RewardItem['iconKey']>('dinner');

  // Settings tab state
  const [newPin, setNewPin] = useState('');
  const [pinSavedMsg, setPinSavedMsg] = useState('');
  const [newChildName, setNewChildName] = useState('');
  const [newChildGrade, setNewChildGrade] = useState<GradeLevel>(2);
  const [newChildAvatar, setNewChildAvatar] = useState(AVATAR_OPTIONS[2].id);
  const [importMsg, setImportMsg] = useState('');
  const importFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!generating) {
      setElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [generating]);

  useEffect(() => {
    if (!unlocked) return;
    let active = true;
    void checkServerAiHealth().then((health) => {
      if (!active) return;
      setServerAiStatus({
        checked: true,
        reachable: health.reachable,
        hasServerApiKey: health.hasServerApiKey,
      });
    });
    return () => {
      active = false;
    };
  }, [unlocked]);

  // Support physical keyboard entry for PIN
  useEffect(() => {
    if (unlocked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        handlePinDigit(e.key);
      } else if (e.key === 'Backspace') {
        setPinInput((p) => p.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const selectedChild = useMemo(
    () => state.children.find((c) => c.id === selectedChildId) || state.children[0],
    [state.children, selectedChildId],
  );

  const hasReadyAiKey =
    serverAiStatus.hasServerApiKey || Boolean(localApiKey) || Boolean(getEnvClientApiKey());

  const handleSaveAiSettings = () => {
    const cleanedKey = apiKeyDraft.trim();
    saveParentApiKey(cleanedKey);
    savePreferredModel(preferredModel);
    setLocalApiKey(cleanedKey);
    setGenError('');
    setAiKeySavedToast(
      cleanedKey
        ? 'تم حفظ مفتاح Gemini API بنجاح على هذا الجهاز! يمكنك توليد الدروس الآن.'
        : 'تم مسح المفتاح المحلي والاعتماد على مفتاح الخادم (إن وجد).',
    );
    setTimeout(() => setAiKeySavedToast(''), 4000);
  };

  const handlePinDigit = (digit: string) => {
    if (pinInput.length >= 4) return;
    const next = pinInput + digit;
    setPinInput(next);
    setPinError('');
    if (next.length === 4) {
      if (next === state.parentPin) {
        setUnlocked(true);
      } else {
        setPinError('الرقم السري غير صحيح. الرقم الافتراضي هو 1234.');
        setTimeout(() => setPinInput(''), 350);
      }
    }
  };

  const handleImageFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setGenError('');
    const remaining = Math.max(0, 4 - images.length);
    const files = Array.from(fileList).slice(0, remaining);
    try {
      const processed = await Promise.all(files.map(compressImageFile));
      setImages((prev) => [...prev, ...processed]);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'تعذر تحميل الصورة.');
    }
  };

  const handleApplyTemplate = (tpl: (typeof SAMPLE_CURRICULUM_TEMPLATES)[number]) => {
    setSubject(tpl.subject);
    setGrade(tpl.grade);
    setLessonTitle(tpl.title);
    setSourceText(tpl.text);
    setStageCount(1);
    setGenError('');
  };

  const runGeneration = async (forceLocal = false) => {
    const resolvedSubject = subject === 'أخرى' ? customSubject.trim() : subject;
    if (!resolvedSubject) {
      setGenError('يرجى تحديد اسم المادة الدراسية.');
      return;
    }
    if (!sourceText.trim() && images.length === 0) {
      setGenError('يرجى لصق نص الدرس أو رفع صورة لصفحة الكتاب أو ورقة المراجعة.');
      return;
    }

    // Auto-save draft key if user pasted it into the box without clicking "Save" first
    let activeOverrideKey = localApiKey;
    if (apiKeyDraft.trim() && apiKeyDraft.trim() !== localApiKey) {
      activeOverrideKey = apiKeyDraft.trim();
      saveParentApiKey(activeOverrideKey);
      setLocalApiKey(activeOverrideKey);
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setGenerating(true);
    setGenError('');
    setGenSuccessInfo(null);

    try {
      const result = await generateLessonSmart({
        subject: resolvedSubject,
        grade,
        lessonTitle: lessonTitle.trim(),
        sourceText: sourceText.trim(),
        stageCount,
        images: images.map((im) => ({ data: im.data, mimeType: im.mimeType })),
        overrideApiKey: activeOverrideKey,
        overrideModel: preferredModel,
        signal: controller.signal,
        forceLocal,
      });

      const generatedLesson: Lesson = {
        ...result.lesson,
        assignedChildIds: assignedChildId === 'all' ? undefined : [assignedChildId],
      };

      onAddLesson(generatedLesson);
      setGenSuccessInfo({
        lesson: generatedLesson,
        modelUsed: result.modelUsed,
        via: result.via,
      });
      setLessonTitle('');
      setSourceText('');
      setImages([]);
    } catch (err: unknown) {
      if (err instanceof AiGenerationError) {
        if (err.code === 'ABORTED') {
          setGenError('');
          return;
        }
        setGenError(err.detail ? `${err.message} (${err.detail})` : err.message);
      } else {
        setGenError('حدث خطأ غير متوقع أثناء توليد الدرس. تأكد من اتصالك بالإنترنت وحاول مجدداً.');
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    await runGeneration(false);
  };

  const handleCreateReward = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rewTitle.trim() || rewCost < 5) return;
    onAddReward({
      title: rewTitle.trim(),
      description: rewDesc.trim() || 'مكافأة عائلية رائعة لمجهودك في المذاكرة!',
      costStars: Math.round(rewCost),
      iconKey: rewIcon,
    });
    setRewTitle('');
    setRewDesc('');
    setRewCost(50);
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shatir-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppState;
        if (parsed && Array.isArray(parsed.children) && Array.isArray(parsed.lessons)) {
          onImportState(parsed);
          setImportMsg('تم استعادة النسخة الاحتياطية بنجاح!');
        } else {
          setImportMsg('ملف النسخة الاحتياطية غير صالح.');
        }
      } catch {
        setImportMsg('تعذر قراءة ملف النسخة الاحتياطية.');
      }
    };
    reader.readAsText(file);
  };

  // PIN Lock Gate
  if (!unlocked) {
    return (
      <div className="min-h-screen bg-[#F7FAFC] flex items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-3xl bg-white border border-slate-200 p-6 sm:p-7 text-center shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-slate-900 text-white flex items-center justify-center mx-auto mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            لوحة المربي
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            أدخل الرقم السري المكون من 4 أرقام للمتابعة
          </p>
          {state.parentPin === '1234' && (
            <p className="text-xs text-sky-700 font-bold mt-1">
              الرقم الافتراضي الحالي: <span className="font-mono tabular-nums">1234</span>
            </p>
          )}

          {/* 4 PIN Dots */}
          <div className="flex items-center justify-center gap-3 my-6" dir="ltr">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className={`w-12 h-12 rounded-2xl border-2 flex items-center justify-center font-display text-xl font-bold transition-colors ${
                  pinInput.length > i
                    ? 'border-sky-600 bg-sky-50 text-sky-900'
                    : 'border-slate-200 bg-slate-50 text-slate-300'
                }`}
              >
                {pinInput.length > i ? '•' : ''}
              </div>
            ))}
          </div>

          {pinError && (
            <p className="text-xs font-bold text-rose-600 mb-4">{pinError}</p>
          )}

          {/* Numeric Keypad */}
          <div className="grid grid-cols-3 gap-2.5" dir="ltr">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handlePinDigit(d)}
                className="min-h-[54px] rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-[0.98] font-display text-xl font-bold text-slate-900 transition-all cursor-pointer tabular-nums"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={onExit}
              className="min-h-[54px] rounded-2xl text-sm font-bold text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              رجوع
            </button>
            <button
              type="button"
              onClick={() => handlePinDigit('0')}
              className="min-h-[54px] rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-[0.98] font-display text-xl font-bold text-slate-900 transition-all cursor-pointer tabular-nums"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => setPinInput((p) => p.slice(0, -1))}
              className="min-h-[54px] rounded-2xl text-sm font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              مسح
            </button>
          </div>
        </div>
      </div>
    );
  }

  const pendingRedemptions = state.redemptions.filter((r) => !r.fulfilled);

  return (
    <div className="min-h-screen bg-[#F7FAFC] flex flex-col">
      {/* Clean 3-Zone Top Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center font-display font-extrabold text-base">
              ش
            </span>
            <span className="font-display font-extrabold text-lg sm:text-xl text-slate-900">
              لوحة المربي
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-bold">
            {[
              { id: 'builder' as ParentTab, label: 'إضافة درس ذكي' },
              { id: 'progress' as ParentTab, label: 'المتابعة ونقاط الضعف' },
              {
                id: 'rewards' as ParentTab,
                label: pendingRedemptions.length > 0 ? `المكافآت (${pendingRedemptions.length})` : 'المكافآت',
              },
              { id: 'settings' as ParentTab, label: 'الأطفال والإعدادات' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-2 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'border-sky-600 text-sky-700'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-bold hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>وضع الأطفال</span>
            </button>
          </div>
        </div>

        {/* Mobile Tab Strip */}
        <div className="md:hidden border-t border-slate-100 px-3 py-2 flex items-center gap-1.5 overflow-x-auto">
          {[
            { id: 'builder' as ParentTab, label: 'إضافة درس', icon: Sparkles },
            { id: 'progress' as ParentTab, label: 'المتابعة', icon: BarChart3 },
            { id: 'rewards' as ParentTab, label: 'المكافآت', icon: Gift },
            { id: 'settings' as ParentTab, label: 'الإعدادات', icon: Settings },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === id
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* ================= TAB 1: AI LESSON BUILDER ================= */}
        {activeTab === 'builder' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left/Main Form */}
            <section className="lg:col-span-7 rounded-3xl bg-white border border-slate-200 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                <div className="flex items-center gap-3">
                  <Sparkles className="w-5 h-5 text-sky-600" />
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
                    توليد حزمة مراجعة بالذكاء الاصطناعي
                  </h2>
                </div>

                {serverAiStatus.checked && (
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold ${
                      hasReadyAiKey
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-sky-50 text-sky-800 border border-sky-200'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{hasReadyAiKey ? 'الوكيل الذكي متصل وجاهز' : 'محرك التوليد السريع جاهز'}</span>
                  </span>
                )}
              </div>

              <p className="text-sm text-slate-500 mb-5">
                الصق نص الدرس أو صوّر صفحة الكتاب أو ورقة المراجعة، ليحوّلها الذكاء الاصطناعي فوراً إلى <strong>قصة شرح تفاعلية مبسّطة + شفرات حفظ ذكية + ألعاب مراجعة ممتعة</strong> تحبّب طفلك في التعلم.
              </p>

              {/* Quick Sample Templates Bar for Instant Testing */}
              <div className="mb-5">
                <span className="block text-xs font-bold text-slate-500 mb-2">
                  تجربة سريعة بنقرة واحدة (قوالب جاهزة لاختبار الذكاء الاصطناعي):
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {SAMPLE_CURRICULUM_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.title}
                      type="button"
                      onClick={() => handleApplyTemplate(tpl)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-300 text-xs font-bold text-slate-700 hover:text-sky-800 transition-colors cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-sky-600" />
                      <span>{tpl.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleGenerateLesson} className="space-y-5">
                {/* Subject + Grade */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="builder-subject" className="block text-sm font-bold text-slate-800 mb-1.5">
                      المادة الدراسية
                    </label>
                    <select
                      id="builder-subject"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      {SUBJECT_LIST.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                      <option value="أخرى">مادة أخرى...</option>
                    </select>
                    {subject === 'أخرى' && (
                      <input
                        type="text"
                        value={customSubject}
                        onChange={(e) => setCustomSubject(e.target.value)}
                        placeholder="اكتب اسم المادة"
                        className="mt-2 w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm"
                      />
                    )}
                  </div>

                  <div>
                    <label htmlFor="builder-grade" className="block text-sm font-bold text-slate-800 mb-1.5">
                      الصف الدراسي
                    </label>
                    <select
                      id="builder-grade"
                      value={grade}
                      onChange={(e) => setGrade(Number(e.target.value) as GradeLevel)}
                      className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      {([2, 3, 4, 5] as GradeLevel[]).map((g) => (
                        <option key={g} value={g}>
                          {GRADE_LABELS[g]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Title + Stage Count + Target Child */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-1">
                    <label htmlFor="builder-title" className="block text-sm font-bold text-slate-800 mb-1.5">
                      عنوان الدرس (اختياري)
                    </label>
                    <input
                      id="builder-title"
                      type="text"
                      value={lessonTitle}
                      onChange={(e) => setLessonTitle(e.target.value)}
                      placeholder="يُستنتج تلقائياً إن تُرك فارغاً"
                      className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="builder-stages" className="block text-sm font-bold text-slate-800 mb-1.5">
                      عدد المحطات القصيرة
                    </label>
                    <select
                      id="builder-stages"
                      value={stageCount}
                      onChange={(e) => setStageCount(Number(e.target.value))}
                      className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-medium"
                    >
                      <option value={1}>محطة واحدة (5–7 أسئلة)</option>
                      <option value={2}>محطتان (10–14 سؤالاً)</option>
                      <option value={3}>3 محطات (15–21 سؤالاً)</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="builder-child" className="block text-sm font-bold text-slate-800 mb-1.5">
                      مخصص لمن؟
                    </label>
                    <select
                      id="builder-child"
                      value={assignedChildId}
                      onChange={(e) => setAssignedChildId(e.target.value)}
                      className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-medium"
                    >
                      <option value="all">جميع الأطفال</option>
                      {state.children.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({GRADE_SHORT_LABELS[c.grade]})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Image / Camera Upload */}
                <div>
                  <span className="block text-sm font-bold text-slate-800 mb-2">
                    تصوير أو رفع صفحات الكتاب / ورقة المراجعة (حتى 4 صور)
                  </span>

                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      ref={cameraInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => {
                        void handleImageFiles(e.target.files);
                        e.target.value = '';
                      }}
                    />
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        void handleImageFiles(e.target.files);
                        e.target.value = '';
                      }}
                    />

                    <button
                      type="button"
                      disabled={images.length >= 4}
                      onClick={() => cameraInputRef.current?.click()}
                      className="inline-flex items-center gap-2 min-h-[46px] px-4 py-2 rounded-xl border border-sky-200 bg-sky-50 text-sky-800 text-sm font-bold hover:bg-sky-100 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      <span>تصوير صفحة بالكاميرا</span>
                    </button>

                    <button
                      type="button"
                      disabled={images.length >= 4}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 min-h-[46px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm font-bold hover:border-sky-300 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <ImagePlus className="w-4 h-4" />
                      <span>اختيار صور من الجهاز</span>
                    </button>
                  </div>

                  {images.length > 0 && (
                    <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {images.map((im) => (
                        <div
                          key={im.id}
                          className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 aspect-[4/3]"
                        >
                          <img
                            src={im.previewUrl}
                            alt={im.name}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setImages((prev) => prev.filter((item) => item.id !== im.id))
                            }
                            className="absolute top-1.5 left-1.5 w-7 h-7 rounded-full bg-slate-900/75 text-white flex items-center justify-center hover:bg-rose-600 cursor-pointer"
                            aria-label="حذف الصورة"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Pasted Text / Q&A */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="builder-text" className="block text-sm font-bold text-slate-800">
                      نص الدرس أو أسئلة وأجوبة المراجعة
                    </label>
                    {sourceText && (
                      <button
                        type="button"
                        onClick={() => setSourceText('')}
                        className="text-xs font-bold text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        مسح النص
                      </button>
                    )}
                  </div>
                  <textarea
                    id="builder-text"
                    rows={6}
                    value={sourceText}
                    onChange={(e) => setSourceText(e.target.value)}
                    placeholder="الصق هنا فقرة من الكتاب، أو ملخص الدرس، أو أسئلة وأجوبة المعلمة... (يمكنك الاكتفاء برفع صورة الصفحة بالأعلى أو الجمع بينهما)."
                    className="w-full p-4 rounded-2xl border border-slate-300 bg-white text-slate-900 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                {genError && (
                  <div
                    role="alert"
                    className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-sm text-rose-900 font-medium"
                  >
                    <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    <p>{genError}</p>
                  </div>
                )}

                {genSuccessInfo && (
                  <div
                    role="status"
                    className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-3 text-sm text-emerald-950"
                  >
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <p className="font-bold">
                          تم توليد وحفظ درس «{genSuccessInfo.lesson.title}» بنجاح!
                        </p>
                        <p className="mt-0.5 text-emerald-900/80 tabular-nums text-xs sm:text-sm">
                          {genSuccessInfo.lesson.stages.length} محطات ·{' '}
                          {genSuccessInfo.lesson.stages.reduce((a, s) => a + s.questions.length, 0)} سؤالاً متنوعاً
                          {genSuccessInfo.modelUsed ? ` · النموذج: ${genSuccessInfo.modelUsed}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setPreviewLesson(genSuccessInfo.lesson)}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white border border-emerald-300 text-emerald-900 text-xs font-bold hover:bg-emerald-100/60 cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                        <span>معاينة الأسئلة المولّدة</span>
                      </button>

                      {onStartLessonWithChild && (
                        <button
                          type="button"
                          onClick={() =>
                            onStartLessonWithChild(
                              genSuccessInfo.lesson.id,
                              assignedChildId !== 'all' ? assignedChildId : undefined,
                            )
                          }
                          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>ابدأ تجربة الدرس الآن</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  <button
                    type="submit"
                    disabled={generating}
                    className="w-full min-h-[52px] rounded-2xl bg-sky-600 text-white font-display font-extrabold text-base hover:bg-sky-700 disabled:opacity-75 transition-colors inline-flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    {generating ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span className="tabular-nums">
                          جاري قراءة المحتوى وبناء المحطات الذكية... ({elapsedSec} ث)
                        </span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5" />
                        <span>
                          {hasReadyAiKey || images.length > 0
                            ? 'توليد حزمة المراجعة بالذكاء الاصطناعي (Gemini)'
                            : 'توليد حزمة المراجعة فوراً الآن'}
                        </span>
                      </>
                    )}
                  </button>

                  {generating ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => abortControllerRef.current?.abort()}
                        className="min-h-[40px] px-4 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-xs font-bold hover:bg-rose-100 cursor-pointer"
                      >
                        إلغاء الطلب
                      </button>

                      {sourceText.trim().length > 0 && (
                        <button
                          type="button"
                          onClick={() => void runGeneration(true)}
                          className="min-h-[40px] px-4 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-bold hover:bg-amber-600 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Zap className="w-3.5 h-3.5" />
                          <span>تخطّي الانتظار والتوليد المحلي الفوري (أقل من ثانية)</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    sourceText.trim().length > 0 &&
                    images.length === 0 &&
                    hasReadyAiKey && (
                      <button
                        type="button"
                        onClick={() => void runGeneration(true)}
                        className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Zap className="w-3.5 h-3.5 text-amber-600" />
                        <span>توليد فوري فائق السرعة بدون إنترنت (أقل من ثانية)</span>
                      </button>
                    )
                  )}
                </div>
              </form>
            </section>

            {/* Right Column: Existing Lessons Library */}
            <aside className="lg:col-span-5 rounded-3xl bg-white border border-slate-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-lg font-bold text-slate-900">
                  الدروس المحفوظة ({state.lessons.length})
                </h3>
                <BookOpen className="w-5 h-5 text-slate-400" />
              </div>

              <div className="divide-y divide-slate-100">
                {state.lessons.map((lesson) => {
                  const qCount = lesson.stages.reduce(
                    (acc, st) => acc + st.questions.length,
                    0,
                  );
                  return (
                    <div key={lesson.id} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-sky-700">{lesson.subject}</span>
                            <span>·</span>
                            <span>{GRADE_SHORT_LABELS[lesson.grade]}</span>
                            {lesson.isDemo && (
                              <>
                                <span>·</span>
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-bold">
                                  تجريبي
                                </span>
                              </>
                            )}
                          </p>
                          <h4 className="font-display font-bold text-slate-900 mt-0.5">
                            {lesson.title}
                          </h4>
                          <p className="text-xs text-slate-500 mt-1 tabular-nums">
                            {lesson.stages.length} محطات · {qCount} سؤالاً · {lesson.keyFacts.length} بطاقات تذكير
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPreviewLesson(lesson)}
                            className="min-w-[38px] min-h-[38px] rounded-xl text-slate-500 hover:text-sky-700 hover:bg-sky-50 flex items-center justify-center cursor-pointer"
                            aria-label={`معاينة درس ${lesson.title}`}
                            title="معاينة الأسئلة والإجابات"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {onStartLessonWithChild && (
                            <button
                              type="button"
                              onClick={() => onStartLessonWithChild(lesson.id)}
                              className="min-w-[38px] min-h-[38px] rounded-xl text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 flex items-center justify-center cursor-pointer"
                              aria-label={`تشغيل درس ${lesson.title}`}
                              title="فتح الدرس في وضع الطفل"
                            >
                              <Play className="w-4 h-4" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onDeleteLesson(lesson.id)}
                            className="min-w-[38px] min-h-[38px] rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                            aria-label={`حذف درس ${lesson.title}`}
                            title="حذف الدرس"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </aside>
          </div>
        )}

        {/* ================= TAB 2: PROGRESS & WEAKNESS BANK ================= */}
        {activeTab === 'progress' && (
          <div className="space-y-6">
            {/* Child Selector Strip */}
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              {state.children.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedChildId(c.id)}
                  className={`min-h-[52px] px-4 py-2 rounded-2xl border flex items-center gap-3 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedChild?.id === c.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-sky-300'
                  }`}
                >
                  <AvatarImage avatarId={c.avatarId} alt={c.name} sizeClass="w-8 h-8" className="rounded-lg" />
                  <span className="font-bold text-sm">{c.name}</span>
                  <span className="text-xs opacity-75">{GRADE_SHORT_LABELS[c.grade]}</span>
                </button>
              ))}
            </div>

            {selectedChild && (() => {
              const completions = Object.values(selectedChild.completedStages);
              const avgAccuracy =
                completions.length > 0
                  ? Math.round(
                      completions.reduce((sum, c) => sum + c.bestAccuracy, 0) /
                        completions.length,
                    )
                  : 0;
              const weaknesses = Object.values(selectedChild.weaknesses).sort(
                (a, b) => Number(a.mastered) - Number(b.mastered) || b.wrongCount - a.wrongCount,
              );
              const activeWeakCount = weaknesses.filter((w) => !w.mastered).length;

              // Per-subject mastery stats
              const subjectMap = new Map<string, { total: number; done: number }>();
              state.lessons.forEach((l) => {
                if (l.assignedChildIds?.length && !l.assignedChildIds.includes(selectedChild.id)) {
                  return;
                }
                const entry = subjectMap.get(l.subject) || { total: 0, done: 0 };
                l.stages.forEach((st) => {
                  entry.total += 1;
                  if (selectedChild.completedStages[st.id]) {
                    entry.done += 1;
                  }
                });
                subjectMap.set(l.subject, entry);
              });

              return (
                <>
                  {/* 4-Column KPI Row */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-2xl bg-white border border-slate-200 p-5">
                      <p className="text-xs text-slate-500 font-medium">المحطات المنجزة</p>
                      <p className="font-display text-3xl font-extrabold text-slate-900 mt-1 tabular-nums">
                        {completions.length}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white border border-slate-200 p-5">
                      <p className="text-xs text-slate-500 font-medium">متوسط الدقة</p>
                      <p className="font-display text-3xl font-extrabold text-emerald-700 mt-1 tabular-nums">
                        {avgAccuracy}%
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white border border-slate-200 p-5">
                      <p className="text-xs text-slate-500 font-medium">إجمالي النجوم المكتسبة</p>
                      <p className="font-display text-3xl font-extrabold text-amber-600 mt-1 tabular-nums">
                        {selectedChild.lifetimeStars}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white border border-slate-200 p-5">
                      <p className="text-xs text-slate-500 font-medium">أسئلة في صندوق التثبيت</p>
                      <p className="font-display text-3xl font-extrabold text-rose-600 mt-1 tabular-nums">
                        {activeWeakCount}
                      </p>
                    </div>
                  </div>

                  {/* Subject Progress + Weakness Bank */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Subject Progress */}
                    <section className="lg:col-span-5 rounded-3xl bg-white border border-slate-200 p-6">
                      <h3 className="font-display text-lg font-bold text-slate-900 mb-4">
                        تقدم {selectedChild.name} حسب المادة
                      </h3>
                      <div className="space-y-4">
                        {Array.from(subjectMap.entries()).map(([subj, stats]) => {
                          const pct =
                            stats.total > 0
                              ? Math.round((stats.done / stats.total) * 100)
                              : 0;
                          return (
                            <div key={subj}>
                              <div className="flex items-center justify-between text-sm mb-1.5">
                                <span className="font-bold text-slate-800">{subj}</span>
                                <span className="text-xs text-slate-500 tabular-nums">
                                  {stats.done} من {stats.total} محطات ({pct}%)
                                </span>
                              </div>
                              <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    pct === 100 ? 'bg-emerald-500' : 'bg-sky-600'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>

                    {/* Weakness Bank */}
                    <section className="lg:col-span-7 rounded-3xl bg-white border border-slate-200 p-6">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                        <div>
                          <h3 className="font-display text-lg font-bold text-slate-900">
                            بنك نقاط الضعف (أكثر الأسئلة خطأً)
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            ركّز على هذه النقاط مع {selectedChild.name} قبل الامتحان.
                          </p>
                        </div>
                        {activeWeakCount > 0 && (
                          <button
                            type="button"
                            onClick={() => onLaunchFixationForChild(selectedChild.id)}
                            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 text-white text-xs sm:text-sm font-bold hover:bg-rose-700 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <RefreshCw className="w-4 h-4" />
                            <span>ابدأ جولة تثبيت مع {selectedChild.name}</span>
                          </button>
                        )}
                      </div>

                      {weaknesses.length === 0 ? (
                        <div className="py-10 text-center text-slate-500">
                          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                          <p className="font-bold text-slate-800">
                            سجل نظيف وممتاز!
                          </p>
                          <p className="text-sm mt-1">
                            لا توجد أخطاء مسجلة حتى الآن لـ {selectedChild.name}.
                          </p>
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {weaknesses.map((w) => (
                            <div key={w.questionId} className="py-4 first:pt-0 last:pb-0">
                              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
                                <span>
                                  <strong className="text-slate-700">{w.subject}</strong> · {w.lessonTitle}
                                </span>
                                <span
                                  className={`font-bold tabular-nums ${
                                    w.mastered ? 'text-emerald-700' : 'text-rose-700'
                                  }`}
                                >
                                  {w.mastered
                                    ? 'تم إتقانه ✓'
                                    : `أخطأ فيه ${w.wrongCount} ${w.wrongCount === 1 ? 'مرة' : 'مرات'}`}
                                </span>
                              </div>
                              <p className="font-bold text-sm sm:text-base text-slate-900 leading-snug">
                                {w.prompt}
                              </p>
                              <p className="text-xs sm:text-sm text-emerald-800 mt-1.5">
                                <strong>الإجابة الصحيحة:</strong> {w.correctAnswerSummary}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* ================= TAB 3: FAMILY REWARDS MANAGER ================= */}
        {activeTab === 'rewards' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Add Reward Form */}
            <section className="lg:col-span-5 rounded-3xl bg-white border border-slate-200 p-6">
              <h2 className="font-display text-xl font-bold text-slate-900 mb-1">
                إضافة مكافأة عائلية جديدة
              </h2>
              <p className="text-sm text-slate-500 mb-5">
                أضف مكافآت واقعية يحبها أطفالك ليشتروها بنجوم المراجعة.
              </p>

              <form onSubmit={handleCreateReward} className="space-y-4">
                <div>
                  <label htmlFor="rew-title" className="block text-sm font-bold text-slate-800 mb-1.5">
                    اسم المكافأة
                  </label>
                  <input
                    id="rew-title"
                    type="text"
                    required
                    value={rewTitle}
                    onChange={(e) => setRewTitle(e.target.value)}
                    placeholder="مثال: رحلة دراجة في الحديقة"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="rew-desc" className="block text-sm font-bold text-slate-800 mb-1.5">
                    وصف قصير مشجّع
                  </label>
                  <input
                    id="rew-desc"
                    type="text"
                    value={rewDesc}
                    onChange={(e) => setRewDesc(e.target.value)}
                    placeholder="مثال: جولة ممتعة عصر يوم الجمعة"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="rew-cost" className="block text-sm font-bold text-slate-800 mb-1.5">
                    السعر بالنجوم: <span className="text-amber-700 tabular-nums">{rewCost} نجمة</span>
                  </label>
                  <input
                    id="rew-cost"
                    type="range"
                    min={15}
                    max={250}
                    step={5}
                    value={rewCost}
                    onChange={(e) => setRewCost(Number(e.target.value))}
                    className="w-full accent-sky-600"
                  />
                </div>

                <div>
                  <span className="block text-sm font-bold text-slate-800 mb-2">أيقونة المكافأة</span>
                  <div className="grid grid-cols-6 gap-2">
                    {(['dinner', 'game', 'outing', 'movie', 'book', 'star'] as RewardItem['iconKey'][]).map(
                      (iconKey) => (
                        <button
                          key={iconKey}
                          type="button"
                          onClick={() => setRewIcon(iconKey)}
                          className={`min-h-[46px] rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                            rewIcon === iconKey
                              ? 'bg-sky-600 text-white border-sky-600'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-sky-300'
                          }`}
                        >
                          {renderRewardIcon(iconKey, 'w-5 h-5')}
                        </button>
                      ),
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-xl bg-sky-600 text-white font-bold text-sm hover:bg-sky-700 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة للمتجر</span>
                </button>
              </form>
            </section>

            {/* Right Column: Pending Requests + Existing Rewards */}
            <div className="lg:col-span-7 space-y-6">
              {/* Pending Redemptions */}
              <section className="rounded-3xl bg-white border border-slate-200 p-6">
                <h3 className="font-display text-lg font-bold text-slate-900 mb-4">
                  طلبات المكافآت من الأطفال ({state.redemptions.length})
                </h3>
                {state.redemptions.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    عندما يشتري أحد أطفالك مكافأة بنجومه، سيظهر طلبه هنا لتؤكد تسليمها.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {state.redemptions.map((req) => (
                      <div
                        key={req.id}
                        className="py-3.5 flex items-center justify-between gap-4"
                      >
                        <div>
                          <p className="font-bold text-slate-900">
                            {req.childName} — {req.rewardTitle}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            {req.costStars} نجمة · {new Date(req.redeemedAt).toLocaleDateString('ar')}
                          </p>
                        </div>
                        {req.fulfilled ? (
                          <span className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-4 h-4" />
                            تم التسليم
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onFulfillRedemption(req.id)}
                            className="min-h-[40px] px-4 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer whitespace-nowrap"
                          >
                            تأكيد التسليم ✓
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Existing Rewards */}
              <section className="rounded-3xl bg-white border border-slate-200 p-6">
                <h3 className="font-display text-lg font-bold text-slate-900 mb-4">
                  المكافآت المعروضة حالياً ({state.rewards.length})
                </h3>
                <div className="divide-y divide-slate-100">
                  {state.rewards.map((rew) => (
                    <div
                      key={rew.id}
                      className="py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
                          {renderRewardIcon(rew.iconKey, 'w-5 h-5')}
                        </div>
                        <div className="min-w-0">
                          <p
                            className={`font-bold text-sm truncate ${
                              rew.active ? 'text-slate-900' : 'text-slate-400 line-through'
                            }`}
                          >
                            {rew.title}
                          </p>
                          <p className="text-xs text-amber-700 font-bold inline-flex items-center gap-1 tabular-nums">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                            {rew.costStars} نجمة
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleReward(rew.id)}
                          className="min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          {rew.active ? 'إخفاء مؤقت' : 'تفعيل'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteReward(rew.id)}
                          className="min-w-[38px] min-h-[38px] rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                          aria-label="حذف المكافأة"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* ================= TAB 4: CHILDREN & SETTINGS ================= */}
        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Manage Children */}
            <section className="lg:col-span-7 rounded-3xl bg-white border border-slate-200 p-6 space-y-6">
              <div className="flex items-center gap-2.5">
                <Users className="w-5 h-5 text-sky-600" />
                <h2 className="font-display text-xl font-bold text-slate-900">
                  إدارة ملفات الأطفال
                </h2>
              </div>

              <div className="divide-y divide-slate-100">
                {state.children.map((c) => (
                  <div key={c.id} className="py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <AvatarImage avatarId={c.avatarId} alt={c.name} sizeClass="w-12 h-12" />
                      <div>
                        <p className="font-bold text-slate-900">{c.name}</p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {GRADE_LABELS[c.grade]} · {c.stars} نجمة متاحة
                        </p>
                      </div>
                    </div>
                    {state.children.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteChild(c.id)}
                        className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                        aria-label={`حذف ملف ${c.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newChildName.trim()) return;
                  onAddChild(newChildName.trim(), newChildGrade, newChildAvatar);
                  setNewChildName('');
                }}
                className="pt-4 border-t border-slate-100 space-y-4"
              >
                <h3 className="font-display text-base font-bold text-slate-900">
                  إضافة طفل جديد
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={newChildName}
                    onChange={(e) => setNewChildName(e.target.value)}
                    placeholder="اسم الطفل"
                    className="min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm"
                  />
                  <select
                    value={newChildGrade}
                    onChange={(e) => setNewChildGrade(Number(e.target.value) as GradeLevel)}
                    className="min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm"
                  >
                    {([2, 3, 4, 5] as GradeLevel[]).map((g) => (
                      <option key={g} value={g}>
                        {GRADE_LABELS[g]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {AVATAR_OPTIONS.map((av) => (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setNewChildAvatar(av.id)}
                      className={`p-1 rounded-xl border-2 cursor-pointer ${
                        newChildAvatar === av.id ? 'border-sky-600' : 'border-transparent'
                      }`}
                    >
                      <AvatarImage avatarId={av.id} alt={av.label} sizeClass="w-11 h-11" />
                    </button>
                  ))}
                  <button
                    type="submit"
                    className="mr-auto min-h-[46px] px-5 rounded-xl bg-sky-600 text-white text-sm font-bold hover:bg-sky-700 cursor-pointer"
                  >
                    إضافة
                  </button>
                </div>
              </form>
            </section>

            {/* PIN & Offline Backup + Discrete Site Admin Link */}
            <section className="lg:col-span-5 space-y-6">
              <div className="rounded-3xl bg-white border border-slate-200 p-6">
                <h3 className="font-display text-lg font-bold text-slate-900 mb-1">
                  تغيير الرقم السري للوحة المربي
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  أدخل 4 أرقام جديدة لحماية إعدادات المربي والدروس.
                </p>
                <div className="flex items-center gap-2.5">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={newPin}
                    onChange={(e) => {
                      setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                      setPinSavedMsg('');
                    }}
                    placeholder="4 أرقام جديدة"
                    className="flex-1 min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm font-mono tracking-widest"
                  />
                  <button
                    type="button"
                    disabled={newPin.length !== 4}
                    onClick={() => {
                      onUpdatePin(newPin);
                      setNewPin('');
                      setPinSavedMsg('تم تحديث الرقم السري بنجاح.');
                    }}
                    className="min-h-[46px] px-5 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                  >
                    حفظ
                  </button>
                </div>
                {pinSavedMsg && (
                  <p className="text-xs font-bold text-emerald-700 mt-2">{pinSavedMsg}</p>
                )}
              </div>

              <div className="rounded-3xl bg-white border border-slate-200 p-6">
                <h3 className="font-display text-lg font-bold text-slate-900 mb-1">
                  النسخ الاحتياطي المحلي (Offline Backup)
                </h3>
                <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                  تُحفظ جميع البيانات تلقائياً في ذاكرة الجهاز (localStorage و IndexedDB). يمكنك تصدير نسخة احتياطية لنقلها إلى جهاز لوحي آخر.
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm font-bold hover:border-sky-300 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>تصدير نسخة JSON</span>
                  </button>

                  <input
                    ref={importFileRef}
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={(e) => {
                      handleImportBackup(e.target.files?.[0] || null);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => importFileRef.current?.click()}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm font-bold hover:border-sky-300 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>استعادة نسخة</span>
                  </button>
                </div>
                {importMsg && (
                  <p className="text-xs font-bold text-sky-700 mt-2.5">{importMsg}</p>
                )}
              </div>

              {onOpenAdmin && (
                <div className="rounded-3xl bg-slate-900 text-white p-6 flex items-center justify-between gap-4">
                  <div>
                    <h3 className="font-display text-base font-bold flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-sky-400" />
                      <span>إدارة المنصة (خاص بمالك الموقع)</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      لإعداد أو تحديث مفتاح الوكيل الذكي العام لجميع مستخدمي الموقع.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="min-h-[42px] px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    لوحة الأدمن
                  </button>
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Lesson Preview Modal for Parent Verification */}
      {previewLesson && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-3xl rounded-3xl bg-white border border-slate-200 shadow-2xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-slate-100 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-sky-700">
                  {previewLesson.subject} · {GRADE_LABELS[previewLesson.grade]}
                </p>
                <h3 className="font-display text-xl font-extrabold text-slate-900 mt-0.5">
                  {previewLesson.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  {previewLesson.summary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewLesson(null)}
                className="min-w-[40px] min-h-[40px] rounded-xl text-slate-500 hover:bg-slate-100 flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="إغلاق المعاينة"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
              {previewLesson.interactiveSlides && previewLesson.interactiveSlides.length > 0 && (
                <div className="rounded-2xl bg-purple-50/70 border border-purple-200 p-4 space-y-3">
                  <h4 className="font-display text-sm font-extrabold text-purple-950">
                    ✨ رحلة الشرح التفاعلي وشفرات الحفظ ({previewLesson.interactiveSlides.length} شرائح)
                  </h4>
                  {previewLesson.storyHook && (
                    <p className="text-xs sm:text-sm font-bold text-purple-900">
                      مدخل القصة: {previewLesson.storyHook}
                    </p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {previewLesson.interactiveSlides.map((sl) => (
                      <div key={sl.id} className="rounded-xl bg-white border border-purple-100 p-3 text-xs space-y-1">
                        <p className="font-extrabold text-slate-900">
                          {sl.emoji} {sl.title}
                        </p>
                        <p className="text-slate-700 leading-relaxed">{sl.storyExplanation}</p>
                        <p className="text-purple-800 font-bold">
                          🔑 شفرة الحفظ: «{sl.memoryTrick}»
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {previewLesson.keyFacts.length > 0 && (
                <div className="rounded-2xl bg-sky-50/70 border border-sky-100 p-4">
                  <h4 className="font-display text-sm font-extrabold text-sky-950 mb-2">
                    بطاقات التذكير السريع ({previewLesson.keyFacts.length})
                  </h4>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-slate-800 list-disc list-inside">
                    {previewLesson.keyFacts.map((fact, idx) => (
                      <li key={idx}>{fact}</li>
                    ))}
                  </ul>
                </div>
              )}

              {previewLesson.stages.map((st, sIdx) => (
                <div key={st.id} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-base font-extrabold text-slate-900">
                      {sIdx + 1}. {st.title}
                    </h4>
                    <span className="text-xs font-bold text-slate-500 tabular-nums">
                      {st.questions.length} أسئلة
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {st.questions.map((q, qIdx) => (
                      <div
                        key={q.id}
                        className="rounded-2xl border border-slate-200 p-3.5 bg-slate-50/60 text-xs sm:text-sm space-y-1"
                      >
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span className="font-bold text-slate-700">سؤال {qIdx + 1}</span>
                          <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-bold text-[11px]">
                            {q.type === 'mcq' && 'اختيار من متعدد'}
                            {q.type === 'true_false_fix' && 'صح أم خطأ'}
                            {q.type === 'fill_blank' && 'أكمل الفراغ'}
                            {q.type === 'matching' && 'توصيل'}
                            {q.type === 'story' && 'سؤال قصصي'}
                          </span>
                        </div>
                        <p className="font-bold text-slate-900">{q.prompt}</p>
                        {q.sentenceWithBlank && (
                          <p className="text-slate-700">{q.sentenceWithBlank}</p>
                        )}

                        {/* Interactive One-Tap Correct Answer Selector for Parent Verification & Override */}
                        {(q.type === 'mcq' || q.type === 'story') && q.options && (
                          <div className="pt-1.5 flex flex-wrap items-center gap-1.5">
                            {q.options.map((opt, optIdx) => {
                              const isRight = optIdx === (q.correctIndex ?? 0);
                              return (
                                <button
                                  key={optIdx}
                                  type="button"
                                  onClick={() => {
                                    if (!onUpdateLesson || isRight) return;
                                    const updated: Lesson = {
                                      ...previewLesson,
                                      stages: previewLesson.stages.map((stageItem) =>
                                        stageItem.id !== st.id
                                          ? stageItem
                                          : {
                                              ...stageItem,
                                              questions: stageItem.questions.map((ques) =>
                                                ques.id !== q.id
                                                  ? ques
                                                  : { ...ques, correctIndex: optIdx },
                                              ),
                                            },
                                      ),
                                    };
                                    setPreviewLesson(updated);
                                    onUpdateLesson(updated);
                                  }}
                                  title="اضغط لتحديد هذا الخيار كإجابة صحيحة"
                                  className={`px-2.5 py-1 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                                    isRight
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-400'
                                  }`}
                                >
                                  {isRight ? `✓ ${opt}` : opt}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {q.type === 'true_false_fix' && (
                          <div className="pt-1.5 flex items-center gap-2">
                            {[
                              { val: true, label: 'صحيح' },
                              { val: false, label: 'خطأ' },
                            ].map((item) => {
                              const isRight = Boolean(q.isTrue) === item.val;
                              return (
                                <button
                                  key={String(item.val)}
                                  type="button"
                                  onClick={() => {
                                    if (!onUpdateLesson || isRight) return;
                                    const updated: Lesson = {
                                      ...previewLesson,
                                      stages: previewLesson.stages.map((stageItem) =>
                                        stageItem.id !== st.id
                                          ? stageItem
                                          : {
                                              ...stageItem,
                                              questions: stageItem.questions.map((ques) =>
                                                ques.id !== q.id
                                                  ? ques
                                                  : { ...ques, isTrue: item.val },
                                              ),
                                            },
                                      ),
                                    };
                                    setPreviewLesson(updated);
                                    onUpdateLesson(updated);
                                  }}
                                  className={`px-3 py-1 rounded-lg border text-xs font-bold cursor-pointer ${
                                    isRight
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-400'
                                  }`}
                                >
                                  {isRight ? `✓ ${item.label}` : item.label}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {q.type === 'fill_blank' && q.wordBank && (
                          <div className="pt-1.5 flex flex-wrap items-center gap-1.5">
                            {q.wordBank.map((w, wIdx) => {
                              const isRight = w.trim() === (q.correctWord || '').trim();
                              return (
                                <button
                                  key={wIdx}
                                  type="button"
                                  onClick={() => {
                                    if (!onUpdateLesson || isRight) return;
                                    const updated: Lesson = {
                                      ...previewLesson,
                                      stages: previewLesson.stages.map((stageItem) =>
                                        stageItem.id !== st.id
                                          ? stageItem
                                          : {
                                              ...stageItem,
                                              questions: stageItem.questions.map((ques) =>
                                                ques.id !== q.id
                                                  ? ques
                                                  : { ...ques, correctWord: w },
                                              ),
                                            },
                                      ),
                                    };
                                    setPreviewLesson(updated);
                                    onUpdateLesson(updated);
                                  }}
                                  className={`px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer ${
                                    isRight
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-400'
                                  }`}
                                >
                                  {isRight ? `✓ ${w}` : w}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <p className="text-emerald-800 pt-0.5">
                          <strong>الإجابة المعتمدة:</strong> {getQuestionAnswerSummary(q)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 sm:p-5 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-3">
              {onStartLessonWithChild && (
                <button
                  type="button"
                  onClick={() => {
                    const targetId = previewLesson.id;
                    setPreviewLesson(null);
                    onStartLessonWithChild(targetId);
                  }}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-sky-600 text-white text-sm font-bold hover:bg-sky-700 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>فتح الدرس في وضع الطفل</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setPreviewLesson(null)}
                className="min-h-[44px] px-5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-bold hover:bg-slate-100 cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
