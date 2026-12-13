import { createInitialAppState, DEMO_LESSONS, getQuestionAnswerSummary } from '../data/demoData';
import { auditAndFixLesson } from './questionAuditor';
import type { AppState, Lesson, Question } from '../types';

const LS_KEY = 'shatir_exam_pwa_state_v1';
const IDB_NAME = 'shatir_offline_db';
const IDB_STORE = 'app_state';
const IDB_KEY = 'singleton';

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(IDB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeToIndexedDB(state: AppState): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(state, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function readFromIndexedDB(): Promise<AppState | null> {
  const db = await openDatabase();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => {
        const val = req.result as AppState | undefined;
        resolve(
          val && Array.isArray(val.children) && Array.isArray(val.lessons)
            ? sanitizeAndAuditAppState(val)
            : null,
        );
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function sanitizeAndAuditAppState(parsed: AppState): AppState {
  const demoMap = new Map(DEMO_LESSONS.map((d) => [d.id, d]));

  // Track any question ID whose answer key was repaired so we remove false-positive weakness entries!
  const repairedQuestionMap = new Map<string, Question>();

  const upgradedLessons: Lesson[] = parsed.lessons.map((l) => {
    const freshDemo = l.isDemo ? demoMap.get(l.id) : undefined;
    const mergedLesson = freshDemo
      ? {
          ...freshDemo,
          ...l,
          storyHook: freshDemo.storyHook,
          interactiveSlides: freshDemo.interactiveSlides,
        }
      : l;

    const audited = auditAndFixLesson(mergedLesson);
    audited.stages.forEach((st, sIdx) => {
      st.questions.forEach((aq, qIdx) => {
        const origQ = mergedLesson.stages[sIdx]?.questions[qIdx];
        if (
          origQ &&
          (origQ.correctIndex !== aq.correctIndex ||
            origQ.correctWord !== aq.correctWord ||
            origQ.isTrue !== aq.isTrue)
        ) {
          repairedQuestionMap.set(aq.id, aq);
        }
      });
    });

    return audited;
  });

  const existingIds = new Set(upgradedLessons.map((l) => l.id));
  const missingDemoLessons = DEMO_LESSONS.filter((d) => !existingIds.has(d.id));
  const allLessons = [...upgradedLessons, ...missingDemoLessons];

  // Clean children's weakness banks if a question was previously broken and just got repaired!
  const cleanedChildren = parsed.children.map((child) => {
    if (!child.weaknesses || repairedQuestionMap.size === 0) return child;
    const nextWeaknesses = { ...child.weaknesses };
    let changed = false;
    for (const [qId, fixedQ] of repairedQuestionMap.entries()) {
      if (nextWeaknesses[qId]) {
        // Remove the unfair false-positive mistake caused by the old buggy index!
        delete nextWeaknesses[qId];
        changed = true;
      } else {
        void fixedQ;
      }
    }
    // Also refresh correctAnswerSummary on remaining weaknesses from audited questions
    for (const w of Object.values(nextWeaknesses)) {
      const lesson = allLessons.find((l) => l.id === w.lessonId);
      const q = lesson?.stages.flatMap((s) => s.questions).find((item) => item.id === w.questionId);
      if (q) {
        const freshSummary = getQuestionAnswerSummary(q);
        if (freshSummary !== w.correctAnswerSummary) {
          nextWeaknesses[w.questionId] = { ...w, correctAnswerSummary: freshSummary };
          changed = true;
        }
      }
    }
    return changed ? { ...child, weaknesses: nextWeaknesses } : child;
  });

  return {
    ...createInitialAppState(),
    ...parsed,
    children: cleanedChildren,
    lessons: allLessons,
  };
}

export function loadInitialStateSync(): AppState {
  if (typeof window === 'undefined') {
    return createInitialAppState();
  }
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && Array.isArray(parsed.children) && Array.isArray(parsed.lessons)) {
        return sanitizeAndAuditAppState(parsed);
      }
    }
  } catch {
    // Fallback to initial demo state
  }
  return createInitialAppState();
}

export function persistState(state: AppState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch {
    // Quota fallback handled by IndexedDB
  }
  void writeToIndexedDB(state);
}
