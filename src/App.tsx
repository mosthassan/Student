/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import {
  Compass,
  Gift,
  Lock,
  RefreshCw,
  Star,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AppState,
  AppView,
  ChildProfile,
  GradeLevel,
  Lesson,
  RewardItem,
} from './types';
import { getQuestionAnswerSummary } from './data/demoData';
import { auditAndFixLesson } from './lib/questionAuditor';
import { loadInitialStateSync, persistState, readFromIndexedDB, sanitizeAndAuditAppState } from './lib/storage';
import { playRewardSound, playSparkleSound, playTapSound, stopSpeaking } from './lib/audio';
import { AvatarImage } from './components/AvatarImage';
import {
  OfflineBanner,
  PWAFirstVisitPrompt,
  PWAInstallButton,
} from './components/PWAInstallButton';
import { ProfileSelector } from './components/ProfileSelector';
import { ChildHome } from './components/ChildHome';
import { LessonMap } from './components/LessonMap';
import { QuizEngine, type QuizQuestionItem } from './components/QuizEngine';
import { RewardsStore } from './components/RewardsStore';
import { ParentDashboard } from './components/ParentDashboard';
import { AdminDashboard } from './components/AdminDashboard';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadInitialStateSync());
  const [view, setView] = useState<AppView>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      const params = new URLSearchParams(window.location.search);
      if (path === '/admin' || params.get('admin') === '1' || window.location.hash === '#admin') {
        return 'admin';
      }
    }
    return loadInitialStateSync().activeChildId ? 'child_home' : 'profiles';
  });
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);

  // Sync IndexedDB mirror on first mount if localStorage was wiped
  useEffect(() => {
    let active = true;
    void readFromIndexedDB().then((idbState) => {
      if (!active || !idbState) return;
      const hasLocal = typeof window !== 'undefined' && Boolean(window.localStorage.getItem('shatir_exam_pwa_state_v1'));
      if (!hasLocal) {
        setState(idbState);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist every change automatically to localStorage + IndexedDB
  useEffect(() => {
    persistState(state);
  }, [state]);

  // Sync shared custom lessons with server (/api/shared-lessons) so lessons added on parent's phone appear on kids' tablets
  useEffect(() => {
    let active = true;
    void fetch('/api/shared-lessons')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; lessons?: Lesson[] } | null) => {
        if (!active || !data?.ok || !Array.isArray(data.lessons)) return;
        const remoteLessons = data.lessons.map(auditAndFixLesson);
        setState((prev) => {
          const existingIds = new Set(prev.lessons.map((l) => l.id));
          const missingFromLocal = remoteLessons.filter((rl) => !existingIds.has(rl.id));
          const localCustom = prev.lessons.filter((l) => !l.isDemo);
          const remoteIds = new Set(remoteLessons.map((rl) => rl.id));
          const missingFromRemote = localCustom.filter((lc) => !remoteIds.has(lc.id));

          if (missingFromRemote.length > 0) {
            void fetch('/api/shared-lessons', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'sync_bulk', lessons: missingFromRemote }),
            }).catch(() => {});
          }

          if (missingFromLocal.length === 0) return prev;
          return {
            ...prev,
            lessons: [...missingFromLocal, ...prev.lessons],
          };
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const activeChild: ChildProfile | null = useMemo(
    () => state.children.find((c) => c.id === state.activeChildId) || null,
    [state.children, state.activeChildId],
  );

  const selectedLesson: Lesson | null = useMemo(
    () => state.lessons.find((l) => l.id === selectedLessonId) || null,
    [state.lessons, selectedLessonId],
  );

  const selectedStage = useMemo(
    () => selectedLesson?.stages.find((s) => s.id === selectedStageId) || null,
    [selectedLesson, selectedStageId],
  );

  const updateChild = (childId: string, updater: (c: ChildProfile) => ChildProfile) => {
    setState((prev) => ({
      ...prev,
      children: prev.children.map((c) => (c.id === childId ? updater(c) : c)),
    }));
  };

  const handleSelectChild = (childId: string) => {
    playTapSound(state.soundEnabled);
    setState((prev) => ({ ...prev, activeChildId: childId }));
    setView('child_home');
  };

  const handleAddChild = (name: string, grade: GradeLevel, avatarId: string) => {
    const today = new Date().toISOString().slice(0, 10);
    const newChild: ChildProfile = {
      id: `child_${Date.now()}`,
      name,
      grade,
      avatarId,
      stars: 10,
      lifetimeStars: 10,
      streakDays: 1,
      lastActiveDate: today,
      completedStages: {},
      weaknesses: {},
      badges: ['بداية موفقة'],
    };
    setState((prev) => ({
      ...prev,
      children: [...prev.children, newChild],
      activeChildId: view === 'profiles' ? newChild.id : prev.activeChildId,
    }));
    if (view === 'profiles') {
      setView('child_home');
    }
  };

  const handleDeleteChild = (childId: string) => {
    setState((prev) => {
      const remaining = prev.children.filter((c) => c.id !== childId);
      if (remaining.length === 0) return prev;
      return {
        ...prev,
        children: remaining,
        activeChildId:
          prev.activeChildId === childId ? remaining[0].id : prev.activeChildId,
      };
    });
  };

  const handleQuestionAttempt = (
    item: QuizQuestionItem,
    isCorrect: boolean,
    isRetryRound: boolean,
  ) => {
    if (!activeChild) return;
    const qId = item.question.id;

    updateChild(activeChild.id, (c) => {
      const existing = c.weaknesses[qId];
      const nextWeaknesses = { ...c.weaknesses };

      if (!isCorrect) {
        nextWeaknesses[qId] = {
          questionId: qId,
          lessonId: item.lessonId,
          stageId: item.stageId,
          subject: item.subject,
          lessonTitle: item.lessonTitle,
          prompt: item.question.prompt,
          rephrasedPrompt: item.question.rephrasedPrompt || item.question.prompt,
          correctAnswerSummary: getQuestionAnswerSummary(item.question),
          wrongCount: (existing?.wrongCount || 0) + 1,
          consecutiveCorrect: 0,
          mastered: false,
          lastMissedAt: new Date().toISOString(),
        };
      } else if (existing) {
        const nextConsecutive = existing.consecutiveCorrect + 1;
        // Mark mastered once answered correctly in fixation round or 2 consecutive times
        const mastered = isRetryRound ? nextConsecutive >= 1 : nextConsecutive >= 2;
        nextWeaknesses[qId] = {
          ...existing,
          consecutiveCorrect: nextConsecutive,
          mastered,
        };
      }

      return {
        ...c,
        weaknesses: nextWeaknesses,
      };
    });
  };

  const handleFinishSession = (summary: {
    starsEarned: number;
    firstTryAccuracy: number;
    fixedCount: number;
    stageId?: string;
    lessonId?: string;
  }) => {
    if (!activeChild) return;
    const today = new Date().toISOString().slice(0, 10);

    updateChild(activeChild.id, (c) => {
      const isNewDay = c.lastActiveDate !== today;
      const nextLifetime = c.lifetimeStars + summary.starsEarned;
      const nextStars = c.stars + summary.starsEarned;
      const nextBadges = new Set(c.badges);

      if (summary.firstTryAccuracy === 100) nextBadges.add('بطل الدقة 100%');
      if (summary.fixedCount >= 1) nextBadges.add('قاهر صندوق التثبيت');
      if (nextLifetime >= 100) nextBadges.add('نجم الـ 100 نقطة');
      if (Object.keys(c.completedStages).length + 1 >= 3) nextBadges.add('مثابر أسبوع الامتحان');

      const nextCompleted = { ...c.completedStages };
      if (summary.stageId && summary.lessonId) {
        const prevStage = nextCompleted[summary.stageId];
        nextCompleted[summary.stageId] = {
          stageId: summary.stageId,
          lessonId: summary.lessonId,
          bestAccuracy: Math.max(prevStage?.bestAccuracy || 0, summary.firstTryAccuracy),
          starsEarned: (prevStage?.starsEarned || 0) + summary.starsEarned,
          attempts: (prevStage?.attempts || 0) + 1,
          completedAt: new Date().toISOString(),
        };
      }

      return {
        ...c,
        stars: nextStars,
        lifetimeStars: nextLifetime,
        streakDays: isNewDay ? c.streakDays + 1 : Math.max(1, c.streakDays),
        lastActiveDate: today,
        completedStages: nextCompleted,
        badges: Array.from(nextBadges),
      };
    });
  };

  const handleRedeemReward = (rewardId: string) => {
    if (!activeChild) return;
    const reward = state.rewards.find((r) => r.id === rewardId && r.active);
    if (!reward || activeChild.stars < reward.costStars) return;

    playRewardSound(state.soundEnabled);
    setState((prev) => ({
      ...prev,
      children: prev.children.map((c) =>
        c.id === activeChild.id ? { ...c, stars: c.stars - reward.costStars } : c,
      ),
      redemptions: [
        {
          id: `red_${Date.now()}`,
          childId: activeChild.id,
          childName: activeChild.name,
          rewardId: reward.id,
          rewardTitle: reward.title,
          costStars: reward.costStars,
          redeemedAt: new Date().toISOString(),
          fulfilled: false,
        },
        ...prev.redemptions,
      ],
    }));
  };

  const buildFixationItemsForChild = (child: ChildProfile): QuizQuestionItem[] => {
    const unmastered = Object.values(child.weaknesses).filter((w) => !w.mastered);
    const items: QuizQuestionItem[] = [];

    for (const w of unmastered) {
      const lesson = state.lessons.find((l) => l.id === w.lessonId);
      const stage = lesson?.stages.find((s) => s.id === w.stageId);
      const originalQ = stage?.questions.find((q) => q.id === w.questionId);
      if (originalQ && lesson && stage) {
        items.push({
          question: originalQ,
          lessonId: lesson.id,
          stageId: stage.id,
          subject: lesson.subject,
          lessonTitle: lesson.title,
          isRetry: true,
        });
      }
    }
    return items;
  };

  const unmasteredCount = activeChild
    ? Object.values(activeChild.weaknesses).filter((w) => !w.mastered).length
    : 0;

  // Safely fall back from fixation_quiz if all weaknesses are resolved
  useEffect(() => {
    if (view === 'fixation_quiz' && activeChild) {
      const items = buildFixationItemsForChild(activeChild);
      if (items.length === 0) {
        setView('child_home');
      }
    }
  }, [view, activeChild, state.lessons]);

  // Site Owner Global Admin Panel (/admin)
  if (view === 'admin') {
    return (
      <AdminDashboard
        onExit={() => {
          if (typeof window !== 'undefined' && window.location.pathname === '/admin') {
            window.history.replaceState({}, '', '/');
          }
          setView(activeChild ? 'child_home' : 'profiles');
        }}
      />
    );
  }

  // Parent Dashboard View
  if (view === 'parent') {
    return (
      <>
        <OfflineBanner />
        <ParentDashboard
          state={state}
          onExit={() => setView(activeChild ? 'child_home' : 'profiles')}
          onOpenAdmin={() => setView('admin')}
          onAddLesson={(lesson) => {
            const audited = auditAndFixLesson(lesson);
            setState((prev) => ({ ...prev, lessons: [audited, ...prev.lessons] }));
            void fetch('/api/shared-lessons', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'upsert', lesson: audited }),
            }).catch(() => {});
          }}
          onUpdateLesson={(updatedLesson) => {
            setState((prev) => ({
              ...prev,
              lessons: prev.lessons.map((l) => (l.id === updatedLesson.id ? updatedLesson : l)),
            }));
            void fetch('/api/shared-lessons', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'upsert', lesson: updatedLesson }),
            }).catch(() => {});
          }}
          onDeleteLesson={(lessonId) => {
            setState((prev) => ({
              ...prev,
              lessons: prev.lessons.filter((l) => l.id !== lessonId),
            }));
            void fetch('/api/shared-lessons', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'delete', lessonId }),
            }).catch(() => {});
          }}
          onAddReward={(rewardData: Omit<RewardItem, 'id' | 'active'>) =>
            setState((prev) => ({
              ...prev,
              rewards: [
                { ...rewardData, id: `rew_${Date.now()}`, active: true },
                ...prev.rewards,
              ],
            }))
          }
          onToggleReward={(rewardId) =>
            setState((prev) => ({
              ...prev,
              rewards: prev.rewards.map((r) =>
                r.id === rewardId ? { ...r, active: !r.active } : r,
              ),
            }))
          }
          onDeleteReward={(rewardId) =>
            setState((prev) => ({
              ...prev,
              rewards: prev.rewards.filter((r) => r.id !== rewardId),
            }))
          }
          onFulfillRedemption={(redemptionId) =>
            setState((prev) => ({
              ...prev,
              redemptions: prev.redemptions.map((r) =>
                r.id === redemptionId ? { ...r, fulfilled: true } : r,
              ),
            }))
          }
          onAddChild={handleAddChild}
          onDeleteChild={handleDeleteChild}
          onUpdatePin={(newPin) => setState((prev) => ({ ...prev, parentPin: newPin }))}
          onImportState={(imported) => setState(sanitizeAndAuditAppState(imported))}
          onLaunchFixationForChild={(childId) => {
            setState((prev) => ({ ...prev, activeChildId: childId }));
            setView('fixation_quiz');
          }}
          onStartLessonWithChild={(lessonId, childId) => {
            const targetChildId =
              childId || state.activeChildId || state.children[0]?.id || null;
            if (targetChildId) {
              setState((prev) => ({ ...prev, activeChildId: targetChildId }));
            }
            setSelectedLessonId(lessonId);
            setView('lesson_map');
          }}
        />
      </>
    );
  }

  // Profile Selector View
  if (view === 'profiles' || !activeChild) {
    return (
      <>
        <OfflineBanner />
        <ProfileSelector
          childrenList={state.children}
          lessonCount={state.lessons.length}
          onSelectChild={handleSelectChild}
          onAddChild={handleAddChild}
          onOpenParent={() => setView('parent')}
        />
        <PWAFirstVisitPrompt />
      </>
    );
  }

  // Full-Focus Stage Quiz View
  if (view === 'quiz' && selectedLesson && selectedStage) {
    const stageItems: QuizQuestionItem[] = selectedStage.questions.map((q) => ({
      question: q,
      lessonId: selectedLesson.id,
      stageId: selectedStage.id,
      subject: selectedLesson.subject,
      lessonTitle: selectedLesson.title,
    }));

    return (
      <>
        <OfflineBanner />
        <QuizEngine
          mode="stage"
          child={activeChild}
          title={selectedStage.title}
          subtitle={`${selectedLesson.subject} · ${selectedLesson.title}`}
          items={stageItems}
          soundEnabled={state.soundEnabled}
          onToggleSound={() =>
            setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
          }
          onQuestionAttempt={handleQuestionAttempt}
          onFinishSession={handleFinishSession}
          onUnlockMysteryBonus={(bonusStars, stickerId) => {
            updateChild(activeChild.id, (c) => {
              const nextStickers = new Set(c.stickers || []);
              if (stickerId) nextStickers.add(stickerId);
              return {
                ...c,
                stars: c.stars + bonusStars,
                lifetimeStars: c.lifetimeStars + bonusStars,
                stickers: Array.from(nextStickers),
              };
            });
          }}
          onExit={() => setView('lesson_map')}
          onOpenRewards={() => setView('rewards')}
          stageRef={{ lesson: selectedLesson, stage: selectedStage }}
        />
      </>
    );
  }

  // Full-Focus Spaced-Repetition Fixation Box Quiz
  if (view === 'fixation_quiz') {
    const fixationItems = buildFixationItemsForChild(activeChild);
    if (fixationItems.length === 0) {
      return null;
    }

    return (
      <>
        <OfflineBanner />
        <QuizEngine
          mode="fixation"
          child={activeChild}
          title="جولة صندوق التثبيت الذكي"
          subtitle="نعيد الأسئلة السابقة بأسلوب مختلف حتى نتقنها 100%"
          items={fixationItems}
          soundEnabled={state.soundEnabled}
          onToggleSound={() =>
            setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
          }
          onQuestionAttempt={handleQuestionAttempt}
          onFinishSession={handleFinishSession}
          onExit={() => setView('child_home')}
          onOpenRewards={() => setView('rewards')}
        />
      </>
    );
  }

  // Main Child Shell (ChildHome / LessonMap / RewardsStore)
  return (
    <div className="min-h-screen bg-[#F7FAFC] flex flex-col pb-20 md:pb-0">
      <OfflineBanner />

      {/* Clean 3-Zone Top Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              setView('child_home');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center font-display font-extrabold text-lg">
              ش
            </span>
            <span className="font-display font-extrabold text-xl text-slate-900">شاطر</span>
          </button>

          {/* Zone 2: Clean Single-Line Nav Links (Desktop) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-bold text-slate-600">
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setView('child_home');
              }}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'child_home' || view === 'lesson_map'
                  ? 'text-sky-700 underline underline-offset-8 decoration-2'
                  : 'hover:text-slate-900'
              }`}
            >
              رحلتي
            </button>
            <button
              type="button"
              disabled={unmasteredCount === 0}
              onClick={() => {
                stopSpeaking();
                setView('fixation_quiz');
              }}
              className="py-1 hover:text-slate-900 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
            >
              صندوق التثبيت ({unmasteredCount})
            </button>
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setView('rewards');
              }}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'rewards'
                  ? 'text-sky-700 underline underline-offset-8 decoration-2'
                  : 'hover:text-slate-900'
              }`}
            >
              متجر المكافآت
            </button>
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setView('profiles');
              }}
              className="py-1 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              تبديل البطل
            </button>
          </nav>

          {/* Zone 3: Active Child Stars + Sound + Parent Gate */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setView('rewards')}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-amber-50 text-amber-800 font-display font-extrabold text-sm tabular-nums hover:bg-amber-100 transition-colors cursor-pointer"
              title="رصيد النجوم"
            >
              <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
              <span>{activeChild.stars}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
              }
              className="min-w-[40px] min-h-[40px] rounded-xl text-slate-600 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              aria-label={state.soundEnabled ? 'كتم المؤثرات الصوتية' : 'تفعيل المؤثرات الصوتية'}
            >
              {state.soundEnabled ? (
                <Volume2 className="w-5 h-5" />
              ) : (
                <VolumeX className="w-5 h-5 text-slate-400" />
              )}
            </button>

            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>

            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setView('parent');
              }}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-bold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>المربي</span>
            </button>
          </div>
        </div>
      </header>

      {/* Active Child Screen */}
      <main className="flex-1">
        {view === 'child_home' && (
          <ChildHome
            child={activeChild}
            lessons={state.lessons}
            onOpenLesson={(lessonId) => {
              playTapSound(state.soundEnabled);
              setSelectedLessonId(lessonId);
              setView('lesson_map');
            }}
            onStartFixation={() => {
              playTapSound(state.soundEnabled);
              setView('fixation_quiz');
            }}
            onOpenRewards={() => {
              playTapSound(state.soundEnabled);
              setView('rewards');
            }}
            onUnlockAllLessons={() => {
              setState((prev) => ({
                ...prev,
                lessons: prev.lessons.map((l) => ({ ...l, assignedChildIds: undefined })),
              }));
            }}
            onClaimDailyQuest={(questId, bonusStars) => {
              playSparkleSound(state.soundEnabled);
              const todayStr = new Date().toISOString().slice(0, 10);
              updateChild(activeChild.id, (c) => {
                const prevClaimed = c.dailyQuestsDate === todayStr ? c.claimedDailyQuests || [] : [];
                if (prevClaimed.includes(questId)) return c;
                return {
                  ...c,
                  stars: c.stars + bonusStars,
                  lifetimeStars: c.lifetimeStars + bonusStars,
                  dailyQuestsDate: todayStr,
                  claimedDailyQuests: [...prevClaimed, questId],
                };
              });
            }}
          />
        )}

        {view === 'lesson_map' && selectedLesson && (
          <LessonMap
            child={activeChild}
            lesson={selectedLesson}
            soundEnabled={state.soundEnabled}
            onBack={() => setView('child_home')}
            onStartStage={(stageId) => {
              playTapSound(state.soundEnabled);
              setSelectedStageId(stageId);
              setView('quiz');
            }}
            onCompleteStory={(lessonId, bonusStars) => {
              updateChild(activeChild.id, (c) => {
                const explored = new Set(c.exploredLessonIds || []);
                explored.add(lessonId);
                const badges = new Set(c.badges);
                badges.add('مستكشف القصص الذكي');
                return {
                  ...c,
                  stars: c.stars + bonusStars,
                  lifetimeStars: c.lifetimeStars + bonusStars,
                  exploredLessonIds: Array.from(explored),
                  badges: Array.from(badges),
                };
              });
            }}
          />
        )}

        {view === 'rewards' && (
          <RewardsStore
            child={activeChild}
            rewards={state.rewards}
            redemptions={state.redemptions}
            onRedeem={handleRedeemReward}
          />
        )}
      </main>

      {/* Ergonomic Thumb-Zone Mobile Bottom Tab Bar (<= 15% viewport height) */}
      <nav
        aria-label="التنقل السريع"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-4 items-center h-16">
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              setView('child_home');
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
              view === 'child_home' || view === 'lesson_map'
                ? 'text-sky-600 font-bold'
                : 'text-slate-500'
            }`}
          >
            <Compass className="w-5 h-5" />
            <span className="text-[11px]">رحلتي</span>
          </button>

          <button
            type="button"
            disabled={unmasteredCount === 0}
            onClick={() => {
              stopSpeaking();
              setView('fixation_quiz');
            }}
            className="min-h-[48px] flex flex-col items-center justify-center gap-1 text-slate-600 disabled:opacity-40 cursor-pointer"
          >
            <RefreshCw className={`w-5 h-5 ${unmasteredCount > 0 ? 'text-rose-600' : ''}`} />
            <span className="text-[11px] tabular-nums">
              التثبيت {unmasteredCount > 0 ? `(${unmasteredCount})` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              setView('rewards');
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
              view === 'rewards' ? 'text-amber-600 font-bold' : 'text-slate-500'
            }`}
          >
            <Gift className="w-5 h-5" />
            <span className="text-[11px]">المكافآت</span>
          </button>

          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              setView('profiles');
            }}
            className="min-h-[48px] flex flex-col items-center justify-center gap-1 text-slate-500 cursor-pointer"
          >
            <div className="relative">
              <AvatarImage avatarId={activeChild.avatarId} alt={activeChild.name} sizeClass="w-5 h-5" className="rounded-md" />
            </div>
            <span className="text-[11px] inline-flex items-center gap-0.5">
              <Users className="w-3 h-3" />
              الأبطال
            </span>
          </button>
        </div>
      </nav>

      <PWAFirstVisitPrompt />
    </div>
  );
}
