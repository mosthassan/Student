export type GradeLevel = 2 | 3 | 4 | 5;

export type QuestionType =
  | 'mcq'
  | 'true_false_fix'
  | 'fill_blank'
  | 'matching'
  | 'story';

export interface MatchingPair {
  left: string;
  right: string;
}

export interface Question {
  id: string;
  type: QuestionType;
  prompt: string;
  rephrasedPrompt: string;
  hint: string;
  explanation: string;
  // mcq & story
  storyContext?: string;
  options?: string[];
  correctIndex?: number;
  // true_false_fix
  isTrue?: boolean;
  correctedStatement?: string;
  // fill_blank
  sentenceWithBlank?: string;
  correctWord?: string;
  wordBank?: string[];
  // matching
  pairs?: MatchingPair[];
}

export interface Stage {
  id: string;
  title: string;
  subtitle: string;
  questions: Question[];
}

export interface InteractiveSlide {
  id: string;
  emoji: string;
  title: string;
  storyExplanation: string;
  realLifeExample: string;
  memoryTrick: string;
  checkQuestion: string;
  checkOptions: string[];
  checkCorrectIndex: number;
}

export interface Lesson {
  id: string;
  title: string;
  subject: string;
  grade: GradeLevel;
  summary: string;
  storyHook?: string;
  interactiveSlides?: InteractiveSlide[];
  keyFacts: string[];
  stages: Stage[];
  createdAt: string;
  isDemo?: boolean;
  assignedChildIds?: string[];
}

export interface StageCompletion {
  stageId: string;
  lessonId: string;
  bestAccuracy: number; // 0-100
  starsEarned: number;
  attempts: number;
  completedAt: string;
}

export interface WeaknessEntry {
  questionId: string;
  lessonId: string;
  stageId: string;
  subject: string;
  lessonTitle: string;
  prompt: string;
  rephrasedPrompt: string;
  correctAnswerSummary: string;
  wrongCount: number;
  consecutiveCorrect: number;
  mastered: boolean;
  lastMissedAt: string;
}

export interface ChildProfile {
  id: string;
  name: string;
  grade: GradeLevel;
  avatarId: string;
  stars: number;
  lifetimeStars: number;
  streakDays: number;
  lastActiveDate: string;
  completedStages: Record<string, StageCompletion>;
  exploredLessonIds?: string[];
  dailyQuestsDate?: string;
  claimedDailyQuests?: string[];
  weaknesses: Record<string, WeaknessEntry>;
  badges: string[];
  stickers?: string[];
  themeStyle?: 'princess' | 'sky';
}

export interface RewardItem {
  id: string;
  title: string;
  description: string;
  costStars: number;
  iconKey: 'dinner' | 'game' | 'outing' | 'movie' | 'book' | 'star';
  active: boolean;
}

export interface RewardRedemption {
  id: string;
  childId: string;
  childName: string;
  rewardId: string;
  rewardTitle: string;
  costStars: number;
  redeemedAt: string;
  fulfilled: boolean;
}

export interface AppState {
  version: number;
  parentPin: string;
  soundEnabled: boolean;
  activeChildId: string | null;
  children: ChildProfile[];
  lessons: Lesson[];
  rewards: RewardItem[];
  redemptions: RewardRedemption[];
}

export interface AvatarOption {
  id: string;
  label: string;
  imageUrl: string;
  fallbackBg: string;
}

export type AppView =
  | 'profiles'
  | 'child_home'
  | 'lesson_map'
  | 'quiz'
  | 'fixation_quiz'
  | 'rewards'
  | 'parent'
  | 'admin';
