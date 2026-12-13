export type UserRole = 'child' | 'parent' | 'teacher';

export type PageRoute =
  | 'home'
  | 'about'
  | 'get-started'
  | 'login-teacher'
  | 'register-teacher'
  | 'login-parent'
  | 'register-parent'
  | 'login-child'
  | 'register-child'
  | 'child-dashboard'
  | 'parent-dashboard'
  | 'teacher-dashboard'
  | 'assessments-hub'
  | 'activities-hub'
  | 'results-report'
  | 'ai-assistant'
  | 'quest-reading'
  | 'quest-recognition'
  | 'quest-spelling'
  | 'quest-handwriting'
  | 'rewards-shop';

export type MascotId = 'fox' | 'owl' | 'panda' | 'bunny';

export type AgeGroup = '5-6' | '7-8' | '9-10' | '11-12';

export type SupportLevel = 'On Track' | 'Mild Support Suggested' | 'Targeted Support Recommended';

export type ScreeningSkillId =
  | 'phonological'
  | 'surface_word'
  | 'rapid_naming'
  | 'visual_processing'
  | 'reading_comprehension'
  | 'combined_phonological_ran';

export type AssessmentDomain =
  | 'reading'
  | 'recognition'
  | 'spelling'
  | 'handwriting'
  | ScreeningSkillId;

export type LearningActivityType =
  | 'letter-sound'
  | 'phonics'
  | 'rhyming'
  | 'word-building'
  | 'missing-letters'
  | 'picture-word'
  | 'word-recognition'
  | 'read-select-picture'
  | 'story-ordering'
  | 'sentence-completion'
  | 'word-meaning'
  | 'vocabulary-game'
  | 'memory-cards'
  | 'number-letter-memory'
  | 'sequence-puzzle'
  | 'puzzles'
  | 'find-different-letter'
  | 'rapid-naming'
  | 'handwriting-tracing'
  | 'reading-comprehension';

export interface DomainProgress {
  reading: number | null;
  recognition: number | null;
  spelling: number | null;
  handwriting: number | null;
  phonological: number | null;
  surface_word: number | null;
  rapid_naming: number | null;
  visual_processing: number | null;
  reading_comprehension: number | null;
  combined_phonological_ran: number | null;
}

export interface MLScreeningFeatureVector {
  phonemeAccuracyPct: number | null;
  mirrorConfusionRate: number | null;
  averageResponseMs: number | null;
  spellingEditAccuracyPct: number | null;
  handwritingSmoothnessPct: number | null;
  strokeReversalFlags: number | null;
  rapidNamingFluencyPct: number | null;
  comprehensionAccuracyPct: number | null;
  extractedAtIso: string;
  schemaVersion: string;
}

export interface ScreeningResultSummary {
  overallSupportLevel: SupportLevel;
  confidenceScore: number;
  domains: DomainProgress;
  recommendedFocus: AssessmentDomain[];
  learningDifficulties: string[];
  recommendations: string[];
  featureVector: MLScreeningFeatureVector;
  summaryNote: string;
  disclaimer: string;
}

export interface QuestionResponseRecord {
  questionId: string;
  prompt: string;
  skillTag: string;
  selectedOptionId: string;
  selectedLabel: string;
  correctLabel?: string;
  isCorrect: boolean;
  responseTimeMs: number;
  attemptsOnQuestion?: number;
}

export interface AssessmentSessionRecord {
  id: string;
  childId: string;
  studentCode?: string;
  domain: AssessmentDomain;
  ageGroup: AgeGroup;
  questionsAttempted: number;
  correctAnswers: number;
  incorrectAnswers: number;
  attempts: number;
  completionTimeMs: number;
  skillsAssessed: string[];
  questionResponses?: QuestionResponseRecord[];
  scorePct: number;
  starsEarned: number;
  coinsEarned: number;
  averageResponseMs: number;
  errorPatterns: string[];
  completedAtIso: string;
}

export interface HandwritingOpenCVFeatures {
  pipeline: string;
  opencvReady: boolean;
  preprocessingSteps: string[];
  inkCoveragePct: number | null;
  estimatedSlantDeg: number | null;
  baselineDriftPct: number | null;
  contourDensityPct: number | null;
  strokeCount: number | null;
  letterShapeScorePct?: number | null;
  spacingScorePct?: number | null;
  alignmentScorePct?: number | null;
  sizeConsistencyPct?: number | null;
  imageQualityPct?: number | null;
  imageQualityLabel?: string | null;
  reversalDetected: boolean | null;
  smoothnessPct: number | null;
  measurements?: Record<string, unknown>;
  measurementAvailability?: Record<string, unknown>;
  modelPrediction?: string | null;
  modelConfidence?: number | null;
  modelVersion?: string | null;
  analysisDate?: string | null;
}

export interface HandwritingModelDetection {
  classId: number;
  className: string;
  confidence: number;
  bbox: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  };
}

export interface HandwritingModelResult {
  available: boolean;
  prediction: string | null;
  confidence: number | null;
  version: string | null;
  detectionCounts: Record<string, number>;
  detections: HandwritingModelDetection[];
  experimental?: boolean;
  confidenceThreshold?: number;
  preprocessing?: {
    method: string;
    sourceWidth: number;
    sourceHeight: number;
    modelWidth: number;
    modelHeight: number;
    inkBounds: { x: number; y: number; width: number; height: number } | null;
    scale: number;
    diagnostics: {
      originalImage: string;
      strokeImage?: string;
      modelInput?: string;
    };
  };
  error?: string;
}

export interface HandwritingAnalysisRecord {
  id: string;
  childId: string;
  studentCode?: string;
  sourceType: 'canvas' | 'upload';
  targetLetter: string;
  fileName?: string | null;
  previewDataUrl?: string | null;
  analysisStatus: 'pending' | 'processing' | 'completed' | 'failed';
  smoothnessPct: number | null;
  reversalDetected: boolean | null;
  feedbackText: string;
  opencvFeatures: HandwritingOpenCVFeatures;
  processingStatus: 'pending' | 'processing' | 'completed' | 'failed';
  extractedFeatures: Record<string, unknown>;
  modelPrediction: string | null;
  modelConfidence: number | null;
  modelVersion: string | null;
  modelResult?: HandwritingModelResult | null;
  errorInformation: string | null;
  analysisDate: string | null;
  imagePath: string | null;
  createdAtIso: string;
}

export interface ActivityProgressRecord {
  id: string;
  childId: string;
  studentCode?: string;
  activityType: LearningActivityType;
  activityTitle: string;
  questionsAttempted: number;
  correctAnswers: number;
  incorrectAnswers: number;
  attempts?: number;
  completionTimeMs: number;
  skillsPracticed?: string[];
  scorePct: number;
  starsEarned: number;
  coinsEarned: number;
  completedAtIso: string;
}

export interface QuestAssignment {
  id: string;
  teacherId: string;
  studentId: string;
  domain: AssessmentDomain;
  note: string;
  completed: boolean;
  status: 'assigned' | 'received' | 'started' | 'completed';
  assignedAt: string;
  receivedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  scorePct: number | null;
  attempts: number | null;
  activityProgressId: string | null;
}

export interface ClassroomRecord {
  id: string;
  teacherId: string;
  name: string;
  gradeLevel: string;
  createdAt: string;
}

export interface ChildProfile {
  id: string;
  role: 'child';
  studentCode: string;
  name: string;
  age: number;
  schoolName: string;
  mascot: MascotId;
  stars: number;
  coins: number;
  xp: number;
  level: number;
  streakDays: number;
  completedQuests: AssessmentDomain[];
  unlockedBadges: string[];
  ownedShopItems: string[];
  equippedAccessory: string | null;
  screening: ScreeningResultSummary | null;
  weeklyStars: { day: string; stars: number }[];
  parentId: string;
  teacherId: string;
  classroomId?: string | null;
}

export interface ParentProfile {
  id: string;
  role: 'parent';
  parentCode: string;
  name: string;
  email: string;
  phone: string;
  linkedChildIds: string[];
}

export interface TeacherProfile {
  id: string;
  role: 'teacher';
  teacherCode: string;
  name: string;
  email: string;
  phone: string;
  schoolName: string;
  gradeLevel: string;
}

export type ActiveUser = ChildProfile | ParentProfile | TeacherProfile;

export interface BadgeItem {
  id: string;
  title: string;
  description: string;
  iconName: 'star' | 'book' | 'compass' | 'pencil' | 'sparkles' | 'trophy';
  pastelBg: string;
}

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  cost: number;
  category: 'accessory' | 'sticker';
  emoji: string;
  pastelBg: string;
}

export interface LearningActivity {
  id: string;
  title: string;
  domain: AssessmentDomain;
  durationMinutes: number;
  ageRange: string;
  description: string;
  homeTip: string;
}
