import 'dotenv/config';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import express, { type NextFunction, type Request, type Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type UserRole = 'child' | 'parent' | 'teacher';
type AgeGroup = '5-6' | '7-8' | '9-10' | '11-12';
type AssessmentDomain =
  | 'reading'
  | 'recognition'
  | 'spelling'
  | 'handwriting'
  | 'phonological'
  | 'surface_word'
  | 'rapid_naming'
  | 'visual_processing'
  | 'reading_comprehension'
  | 'combined_phonological_ran';
type MascotId = 'fox' | 'owl' | 'panda' | 'bunny';
type SupportLevel = 'On Track' | 'Mild Support Suggested' | 'Targeted Support Recommended';

interface TeacherRow {
  id: string;
  teacher_code: string;
  name: string;
  email: string;
  phone: string;
  password_hash: string;
  school_name: string;
  grade_level: string;
  created_at: string;
}

interface ParentRow {
  id: string;
  parent_code: string;
  name: string;
  email: string;
  phone: string;
  password_hash: string;
  created_at: string;
}

interface ClassroomRow {
  id: string;
  teacher_id: string;
  name: string;
  grade_level: string;
  created_at: string;
}

interface ChildRow {
  id: string;
  student_code: string;
  name: string;
  name_lower: string;
  age: number;
  school_name: string;
  mascot: string;
  pin_hash: string;
  parent_code: string;
  teacher_code: string;
  classroom_id: string | null;
  stars: number;
  coins: number;
  xp: number;
  level: number;
  streak_days: number;
  completed_quests_json: string;
  unlocked_badges_json: string;
  owned_shop_items_json: string;
  equipped_accessory: string | null;
  domain_scores_json: string;
  created_at: string;
}

interface AssessmentRow {
  id: string;
  child_id: string;
  student_code: string;
  domain: string;
  age_group: string;
  questions_attempted: number;
  correct_answers: number;
  incorrect_answers: number;
  attempts: number;
  completion_time_ms: number;
  skills_assessed_json: string;
  question_responses_json: string;
  score_pct: number;
  stars_earned: number;
  coins_earned: number;
  average_response_ms: number;
  error_patterns_json: string;
  completed_at_iso: string;
}

interface HandwritingRow {
  id: string;
  child_id: string;
  student_code: string;
  source_type: string;
  target_letter: string;
  file_name: string | null;
  preview_data_url: string | null;
  image_path: string | null;
  analysis_status: string;
  smoothness_pct: number;
  reversal_detected: number;
  feedback_text: string;
  opencv_features_json: string;
  processing_status: string;
  model_prediction: string | null;
  model_confidence: number | null;
  model_version: string | null;
  extracted_features_json: string;
  error_information: string | null;
  analysis_date: string | null;
  created_at_iso: string;
}

interface ActivityProgressRow {
  id: string;
  child_id: string;
  student_code: string;
  activity_type: string;
  activity_title: string;
  questions_attempted: number;
  correct_answers: number;
  incorrect_answers: number;
  attempts: number;
  completion_time_ms: number;
  skills_practiced_json: string;
  score_pct: number;
  stars_earned: number;
  coins_earned: number;
  completed_at_iso: string;
}

interface AssignmentRow {
  id: string;
  teacher_id: string;
  student_id: string;
  domain: string;
  note: string;
  completed: number;
  assigned_at: string;
  status: string;
  received_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  score_pct: number | null;
  attempts: number | null;
  activity_progress_id: string | null;
}

interface AuthenticatedRequest extends Request {
  auth?: {
    id: string;
    role: UserRole;
  };
}

const VALID_MASCOTS = new Set<string>(['fox', 'owl', 'panda', 'bunny']);
const VALID_DOMAINS = new Set<string>([
  'reading',
  'recognition',
  'spelling',
  'handwriting',
  'phonological',
  'surface_word',
  'rapid_naming',
  'visual_processing',
  'reading_comprehension',
  'combined_phonological_ran',
]);
const VALID_ACTIVITY_TYPES = new Set<string>([
  'letter-sound',
  'phonics',
  'rhyming',
  'word-building',
  'missing-letters',
  'picture-word',
  'word-recognition',
  'read-select-picture',
  'story-ordering',
  'sentence-completion',
  'word-meaning',
  'vocabulary-game',
  'memory-cards',
  'number-letter-memory',
  'sequence-puzzle',
  'puzzles',
  'find-different-letter',
  'rapid-naming',
  'handwriting-tracing',
  'reading-comprehension',
]);
const VALID_PIN_ICONS = new Set<string>(['star', 'rainbow', 'acorn', 'rocket', 'book', 'leaf']);
const SHOP_PRICES: Record<string, number> = {
  'explorer-hat': 60,
  'magic-glasses': 80,
  'star-cape': 120,
  'rainbow-sticker': 40,
  'acorn-charm': 50,
  'rocket-badge': 90,
};

const DATA_DIR = path.resolve(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.resolve(DATA_DIR, 'dyslexia_detect.db');

const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS teachers (
    id TEXT PRIMARY KEY,
    teacher_code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    school_name TEXT NOT NULL DEFAULT '',
    grade_level TEXT NOT NULL DEFAULT 'Grades 1–3',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS parents (
    id TEXT PRIMARY KEY,
    parent_code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS classrooms (
    id TEXT PRIMARY KEY,
    teacher_id TEXT NOT NULL,
    name TEXT NOT NULL,
    grade_level TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS children (
    id TEXT PRIMARY KEY,
    student_code TEXT UNIQUE,
    name TEXT NOT NULL,
    name_lower TEXT NOT NULL,
    age INTEGER NOT NULL,
    school_name TEXT NOT NULL DEFAULT '',
    mascot TEXT NOT NULL,
    pin_hash TEXT NOT NULL,
    parent_code TEXT NOT NULL,
    teacher_code TEXT NOT NULL,
    classroom_id TEXT,
    stars INTEGER NOT NULL DEFAULT 0,
    coins INTEGER NOT NULL DEFAULT 0,
    xp INTEGER NOT NULL DEFAULT 0,
    level INTEGER NOT NULL DEFAULT 1,
    streak_days INTEGER NOT NULL DEFAULT 0,
    completed_quests_json TEXT NOT NULL DEFAULT '[]',
    unlocked_badges_json TEXT NOT NULL DEFAULT '[]',
    owned_shop_items_json TEXT NOT NULL DEFAULT '[]',
    equipped_accessory TEXT,
    domain_scores_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS assessments (
    id TEXT PRIMARY KEY,
    child_id TEXT NOT NULL,
    student_code TEXT NOT NULL DEFAULT '',
    domain TEXT NOT NULL,
    age_group TEXT NOT NULL DEFAULT '7-8',
    questions_attempted INTEGER NOT NULL DEFAULT 0,
    correct_answers INTEGER NOT NULL DEFAULT 0,
    incorrect_answers INTEGER NOT NULL DEFAULT 0,
    attempts INTEGER NOT NULL DEFAULT 0,
    completion_time_ms INTEGER NOT NULL DEFAULT 0,
    skills_assessed_json TEXT NOT NULL DEFAULT '[]',
    question_responses_json TEXT NOT NULL DEFAULT '[]',
    score_pct INTEGER NOT NULL,
    stars_earned INTEGER NOT NULL,
    coins_earned INTEGER NOT NULL,
    average_response_ms INTEGER NOT NULL,
    error_patterns_json TEXT NOT NULL DEFAULT '[]',
    completed_at_iso TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS handwriting_analyses (
    id TEXT PRIMARY KEY,
    child_id TEXT NOT NULL,
    student_code TEXT NOT NULL DEFAULT '',
    source_type TEXT NOT NULL,
    target_letter TEXT NOT NULL,
    file_name TEXT,
    preview_data_url TEXT,
    image_path TEXT,
    analysis_status TEXT NOT NULL DEFAULT 'pending',
    smoothness_pct INTEGER NOT NULL,
    reversal_detected INTEGER NOT NULL DEFAULT 0,
    feedback_text TEXT NOT NULL,
    opencv_features_json TEXT NOT NULL,
    processing_status TEXT NOT NULL DEFAULT 'pending',
    model_prediction TEXT,
    model_confidence REAL,
    model_version TEXT,
    extracted_features_json TEXT NOT NULL DEFAULT '{}',
    error_information TEXT,
    analysis_date TEXT,
    created_at_iso TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS activity_progress (
    id TEXT PRIMARY KEY,
    child_id TEXT NOT NULL,
    student_code TEXT NOT NULL DEFAULT '',
    activity_type TEXT NOT NULL,
    activity_title TEXT NOT NULL,
    questions_attempted INTEGER NOT NULL,
    correct_answers INTEGER NOT NULL,
    incorrect_answers INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    completion_time_ms INTEGER NOT NULL,
    skills_practiced_json TEXT NOT NULL DEFAULT '[]',
    score_pct INTEGER NOT NULL,
    stars_earned INTEGER NOT NULL,
    coins_earned INTEGER NOT NULL,
    completed_at_iso TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS quest_assignments (
    id TEXT PRIMARY KEY,
    teacher_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    domain TEXT NOT NULL,
    note TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0,
    assigned_at TEXT NOT NULL
  );
`);

function ensureColumn(table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as unknown as { name: string }[];
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn('teachers', 'phone', "TEXT NOT NULL DEFAULT ''");
ensureColumn('parents', 'phone', "TEXT NOT NULL DEFAULT ''");
ensureColumn('children', 'student_code', 'TEXT');
ensureColumn('children', 'school_name', "TEXT NOT NULL DEFAULT ''");
ensureColumn('assessments', 'age_group', "TEXT NOT NULL DEFAULT '7-8'");
ensureColumn('assessments', 'questions_attempted', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('assessments', 'correct_answers', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('assessments', 'incorrect_answers', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('assessments', 'attempts', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('assessments', 'completion_time_ms', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('assessments', 'skills_assessed_json', "TEXT NOT NULL DEFAULT '[]'");
ensureColumn('assessments', 'student_code', "TEXT NOT NULL DEFAULT ''");
ensureColumn('assessments', 'question_responses_json', "TEXT NOT NULL DEFAULT '[]'");
ensureColumn('handwriting_analyses', 'student_code', "TEXT NOT NULL DEFAULT ''");
ensureColumn('handwriting_analyses', 'analysis_status', "TEXT NOT NULL DEFAULT 'pending'");
ensureColumn('handwriting_analyses', 'image_path', 'TEXT');
ensureColumn('handwriting_analyses', 'processing_status', "TEXT NOT NULL DEFAULT 'pending'");
ensureColumn('handwriting_analyses', 'model_prediction', 'TEXT');
ensureColumn('handwriting_analyses', 'model_confidence', 'REAL');
ensureColumn('handwriting_analyses', 'model_version', 'TEXT');
ensureColumn('handwriting_analyses', 'extracted_features_json', "TEXT NOT NULL DEFAULT '{}'");
ensureColumn('handwriting_analyses', 'error_information', 'TEXT');
ensureColumn('handwriting_analyses', 'analysis_date', 'TEXT');
ensureColumn('activity_progress', 'student_code', "TEXT NOT NULL DEFAULT ''");
ensureColumn('activity_progress', 'attempts', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('activity_progress', 'skills_practiced_json', "TEXT NOT NULL DEFAULT '[]'");
ensureColumn('quest_assignments', 'status', "TEXT NOT NULL DEFAULT 'assigned'");
ensureColumn('quest_assignments', 'received_at', 'TEXT');
ensureColumn('quest_assignments', 'started_at', 'TEXT');
ensureColumn('quest_assignments', 'completed_at', 'TEXT');
ensureColumn('quest_assignments', 'score_pct', 'INTEGER');
ensureColumn('quest_assignments', 'attempts', 'INTEGER');
ensureColumn('quest_assignments', 'activity_progress_id', 'TEXT');
db.prepare("UPDATE quest_assignments SET status = 'completed' WHERE completed = 1 AND status != 'completed'").run();

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7;

function getAgeGroupFromAge(age: number): AgeGroup {
  if (age <= 6) return '5-6';
  if (age <= 8) return '7-8';
  if (age <= 10) return '9-10';
  return '11-12';
}

function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecret(secret: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  const expected = Buffer.from(hexHash, 'hex');
  const actual = crypto.scryptSync(secret, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function signToken(id: string, role: UserRole): string {
  const payload = Buffer.from(
    JSON.stringify({ sub: id, role, exp: Date.now() + TOKEN_TTL_MS })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): { id: string; role: UserRole } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      role?: UserRole;
      exp?: number;
    };
    if (!parsed.sub || !parsed.role || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return { id: parsed.sub, role: parsed.role };
  } catch {
    return null;
  }
}

function generateUniqueCode(
  prefix: 'TCH' | 'PAR' | 'STU',
  table: 'teachers' | 'parents' | 'children',
  col: string
): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 25; attempt++) {
    let code = `${prefix}-`;
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) {
      code += alphabet[bytes[i] % alphabet.length];
    }
    const existing = db.prepare(`SELECT id FROM ${table} WHERE ${col} = ?`).get(code);
    if (!existing) return code;
  }
  return `${prefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function emptyDomains(): Record<AssessmentDomain, number | null> {
  return {
    reading: null,
    recognition: null,
    spelling: null,
    handwriting: null,
    phonological: null,
    surface_word: null,
    rapid_naming: null,
    visual_processing: null,
    reading_comprehension: null,
    combined_phonological_ran: null,
  };
}

function formatAssessment(row: AssessmentRow) {
  return {
    id: row.id,
    childId: row.child_id,
    studentCode: row.student_code || '',
    domain: row.domain as AssessmentDomain,
    ageGroup: (row.age_group || '7-8') as AgeGroup,
    questionsAttempted: row.questions_attempted,
    correctAnswers: row.correct_answers,
    incorrectAnswers: row.incorrect_answers,
    attempts: row.attempts,
    completionTimeMs: row.completion_time_ms,
    skillsAssessed: safeParseJson<string[]>(row.skills_assessed_json, []),
    questionResponses: safeParseJson(row.question_responses_json, []),
    scorePct: row.score_pct,
    starsEarned: row.stars_earned,
    coinsEarned: row.coins_earned,
    averageResponseMs: row.average_response_ms,
    errorPatterns: safeParseJson<string[]>(row.error_patterns_json, []),
    completedAtIso: row.completed_at_iso,
  };
}

function formatHandwriting(row: HandwritingRow) {
  const status =
    row.processing_status === 'processing' ||
    row.processing_status === 'failed' ||
    row.processing_status === 'completed'
      ? row.processing_status
      : row.analysis_status === 'completed'
        ? 'completed'
        : 'pending';
  const isCompleted = status === 'completed';
  const parsedFeatures = safeParseJson(row.opencv_features_json, {
    pipeline: 'python-opencv-pending',
    opencvReady: false,
    preprocessingSteps: [],
    inkCoveragePct: null,
    estimatedSlantDeg: null,
    baselineDriftPct: null,
    contourDensityPct: null,
    strokeCount: null,
    letterShapeScorePct: null,
    spacingScorePct: null,
    alignmentScorePct: null,
    sizeConsistencyPct: null,
    imageQualityPct: null,
    imageQualityLabel: null,
    reversalDetected: null,
    smoothnessPct: null,
  });
  const extractedFeatures = safeParseJson<Record<string, unknown>>(row.extracted_features_json, {});
  const storedModelResult = extractedFeatures.model;

  return {
    id: row.id,
    childId: row.child_id,
    studentCode: row.student_code || '',
    sourceType: (row.source_type === 'upload' ? 'upload' : 'canvas') as 'canvas' | 'upload',
    targetLetter: row.target_letter,
    fileName: row.file_name,
    previewDataUrl: row.preview_data_url,
    analysisStatus: status as 'pending' | 'processing' | 'completed' | 'failed',
    smoothnessPct:
      isCompleted && typeof parsedFeatures.smoothnessPct === 'number'
        ? parsedFeatures.smoothnessPct
        : null,
    reversalDetected:
      isCompleted && typeof parsedFeatures.reversalDetected === 'boolean'
        ? parsedFeatures.reversalDetected
        : null,
    feedbackText: row.feedback_text,
    opencvFeatures: isCompleted
      ? parsedFeatures
      : {
          ...parsedFeatures,
          opencvReady: false,
          smoothnessPct: null,
          reversalDetected: null,
        },
    processingStatus: status,
    extractedFeatures,
    modelPrediction: row.model_prediction,
    modelConfidence: row.model_confidence,
    modelVersion: row.model_version,
    modelResult:
      storedModelResult && typeof storedModelResult === 'object'
        ? storedModelResult
        : null,
    errorInformation: row.error_information,
    analysisDate: row.analysis_date,
    imagePath: row.image_path,
    createdAtIso: row.created_at_iso,
  };
}

function formatActivityProgress(row: ActivityProgressRow) {
  return {
    id: row.id,
    childId: row.child_id,
    studentCode: row.student_code || '',
    activityType: row.activity_type,
    activityTitle: row.activity_title,
    questionsAttempted: row.questions_attempted,
    correctAnswers: row.correct_answers,
    incorrectAnswers: row.incorrect_answers,
    attempts: row.attempts || row.questions_attempted,
    completionTimeMs: row.completion_time_ms,
    skillsPracticed: safeParseJson<string[]>(row.skills_practiced_json, []),
    scorePct: row.score_pct,
    starsEarned: row.stars_earned,
    coinsEarned: row.coins_earned,
    completedAtIso: row.completed_at_iso,
  };
}

function computeServerScreening(
  rawDomains: Partial<Record<AssessmentDomain, number | null>>,
  sessions: AssessmentRow[]
) {
  const domains: Record<AssessmentDomain, number | null> = {
    ...emptyDomains(),
    ...rawDomains,
  };

  const weights: Record<AssessmentDomain, number> = {
    phonological: 1.2,
    surface_word: 1.0,
    rapid_naming: 1.1,
    visual_processing: 1.1,
    reading_comprehension: 1.1,
    combined_phonological_ran: 1.2,
    reading: 1.0,
    recognition: 1.0,
    spelling: 0.9,
    handwriting: 0.9,
  };

  const assessedEntries = (Object.keys(weights) as AssessmentDomain[])
    .filter((d) => domains[d] !== null && domains[d] !== undefined)
    .map((d) => [d, domains[d] as number] as [AssessmentDomain, number]);

  if (assessedEntries.length === 0) {
    return null;
  }

  const totalWeight = assessedEntries.reduce((acc, [d]) => acc + weights[d], 0);
  const weightedAvg = Math.round(
    assessedEntries.reduce((acc, [d, score]) => acc + score * weights[d], 0) / totalWeight
  );

  let overallSupportLevel: SupportLevel = 'On Track';
  if (weightedAvg < 62) {
    overallSupportLevel = 'Targeted Support Recommended';
  } else if (weightedAvg < 80) {
    overallSupportLevel = 'Mild Support Suggested';
  }

  const sorted = [...assessedEntries].sort((a, b) => a[1] - b[1]);
  const recommendedFocus = sorted.slice(0, 3).map(([d]) => d);

  const learningDifficulties: string[] = [];
  const recommendations: string[] = [];

  for (const [domain, score] of sorted) {
    if (score < 80) {
      if (domain === 'phonological' || domain === 'reading') {
        learningDifficulties.push('Sound blending & phoneme segmentation indicators');
        recommendations.push('Play daily 5-minute Letter-Sound Matching and Rhyming Match games.');
      } else if (domain === 'visual_processing' || domain === 'recognition') {
        learningDifficulties.push('Visual mirror letter & word reversal indicators (b/d/p/q)');
        recommendations.push('Use Word Recognition mirror-pair practice and Panda’s Trace Cave.');
      } else if (domain === 'rapid_naming' || domain === 'combined_phonological_ran') {
        learningDifficulties.push('Rapid automatic naming fluency & symbol retrieval pacing');
        recommendations.push('Practice timed Rapid Naming Sprint and Memory Cards for fluency.');
      } else if (domain === 'surface_word' || domain === 'spelling') {
        learningDifficulties.push('Irregular sight-word & orthographic spelling recall');
        recommendations.push('Explore Word Building tiles and Missing Letters quests.');
      } else if (domain === 'reading_comprehension') {
        learningDifficulties.push('Sentence meaning & semantic context comprehension');
        recommendations.push('Play Story Ordering, Sentence Completion, and Reading Comprehension.');
      } else if (domain === 'handwriting') {
        learningDifficulties.push('Letter formation smoothness or stroke direction consistency');
        recommendations.push('Practice guided Sky-Grass-Ground tracing with audio tips.');
      }
    }
  }

  if (learningDifficulties.length === 0) {
    recommendations.push('Keep building confidence with Story Ordering, Memory Cards, and Word Puzzles.');
  }

  const avgResponseMs =
    sessions.length > 0
      ? Math.round(sessions.reduce((sum, s) => sum + s.average_response_ms, 0) / sessions.length)
      : null;

  const visualScore = domains.visual_processing ?? domains.recognition;
  const mirrorConfusionRate =
    visualScore !== null
      ? Number(Math.max(0, Math.min(1, (100 - visualScore) / 130)).toFixed(2))
      : null;

  let summaryNote = 'Steady preliminary screening results across completed skills.';
  if (overallSupportLevel === 'Targeted Support Recommended') {
    summaryNote =
      'Preliminary indicators suggest structured multi-sensory literacy practice and educator follow-up would be helpful.';
  } else if (overallSupportLevel === 'Mild Support Suggested') {
    summaryNote =
      'Preliminary indicators show strong foundations with gentle support helpful in specific highlighted skills.';
  }

  return {
    overallSupportLevel,
    confidenceScore: Math.min(
      96,
      Math.max(55, 50 + assessedEntries.length * 6 + Math.round(weightedAvg / 8))
    ),
    domains,
    recommendedFocus,
    learningDifficulties: Array.from(new Set(learningDifficulties)),
    recommendations: Array.from(new Set(recommendations)),
    featureVector: {
      phonemeAccuracyPct: domains.phonological ?? domains.reading,
      mirrorConfusionRate,
      averageResponseMs: avgResponseMs,
      spellingEditAccuracyPct: domains.spelling ?? domains.surface_word,
      handwritingSmoothnessPct: domains.handwriting,
      strokeReversalFlags: domains.handwriting !== null ? (domains.handwriting < 72 ? 1 : 0) : null,
      rapidNamingFluencyPct: domains.rapid_naming ?? domains.combined_phonological_ran,
      comprehensionAccuracyPct: domains.reading_comprehension,
      extractedAtIso: sessions[0]?.completed_at_iso ?? new Date().toISOString(),
      schemaVersion: 'ml-screening-v2',
    },
    summaryNote,
    disclaimer:
      'Preliminary Screening Indicator Only: Dyslexia Detect AI provides educational screening insights and is NOT a medical or clinical diagnosis.',
  };
}

function buildWeeklyStarsFromAssessments(sessions: AssessmentRow[], activities: ActivityProgressRow[]) {
  if (sessions.length === 0 && activities.length === 0) return [];
  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const totals = new Map<string, number>();
  const orderedDays: string[] = [];

  for (let offset = 6; offset >= 0; offset--) {
    const dt = new Date();
    dt.setDate(dt.getDate() - offset);
    const key = dt.toISOString().slice(0, 10);
    orderedDays.push(key);
    totals.set(key, 0);
  }

  for (const s of sessions) {
    const dateKey = s.completed_at_iso.slice(0, 10);
    if (totals.has(dateKey)) {
      totals.set(dateKey, (totals.get(dateKey) ?? 0) + s.stars_earned);
    }
  }
  for (const a of activities) {
    const dateKey = a.completed_at_iso.slice(0, 10);
    if (totals.has(dateKey)) {
      totals.set(dateKey, (totals.get(dateKey) ?? 0) + a.stars_earned);
    }
  }

  return orderedDays.map((dateKey) => {
    const d = new Date(`${dateKey}T12:00:00Z`);
    return {
      day: dayLabels[d.getUTCDay()],
      stars: totals.get(dateKey) ?? 0,
    };
  });
}

function formatChild(row: ChildRow) {
  const assessments = db
    .prepare('SELECT * FROM assessments WHERE child_id = ? ORDER BY completed_at_iso DESC')
    .all(row.id) as unknown as AssessmentRow[];
  const activities = db
    .prepare('SELECT * FROM activity_progress WHERE child_id = ? ORDER BY completed_at_iso DESC')
    .all(row.id) as unknown as ActivityProgressRow[];

  const domains = safeParseJson<Partial<Record<AssessmentDomain, number | null>>>(
    row.domain_scores_json,
    {}
  );

  return {
    id: row.id,
    role: 'child' as const,
    studentCode: row.student_code || `STU-${row.id.slice(4, 10).toUpperCase()}`,
    name: row.name,
    age: row.age,
    schoolName: row.school_name || '',
    mascot: row.mascot as MascotId,
    stars: row.stars,
    coins: row.coins,
    xp: row.xp,
    level: row.level,
    streakDays: row.streak_days,
    completedQuests: safeParseJson<AssessmentDomain[]>(row.completed_quests_json, []),
    unlockedBadges: safeParseJson<string[]>(row.unlocked_badges_json, []),
    ownedShopItems: safeParseJson<string[]>(row.owned_shop_items_json, []),
    equippedAccessory: row.equipped_accessory,
    screening: computeServerScreening(domains, assessments),
    weeklyStars: buildWeeklyStarsFromAssessments(assessments, activities),
    parentId: row.parent_code,
    teacherId: row.teacher_code,
    classroomId: row.classroom_id,
  };
}

function formatTeacher(row: TeacherRow) {
  return {
    id: row.id,
    role: 'teacher' as const,
    teacherCode: row.teacher_code,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    schoolName: row.school_name,
    gradeLevel: row.grade_level,
  };
}

function formatParent(row: ParentRow) {
  const linked = db
    .prepare('SELECT id FROM children WHERE parent_code = ? ORDER BY created_at DESC')
    .all(row.parent_code) as unknown as { id: string }[];

  return {
    id: row.id,
    role: 'parent' as const,
    parentCode: row.parent_code,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    linkedChildIds: linked.map((c) => c.id),
  };
}

function formatAssignment(row: AssignmentRow) {
  const status =
    row.status === 'received' || row.status === 'started' || row.status === 'completed'
      ? row.status
      : row.completed
        ? 'completed'
        : 'assigned';
  return {
    id: row.id,
    teacherId: row.teacher_id,
    studentId: row.student_id,
    domain: row.domain as AssessmentDomain,
    note: row.note,
    completed: status === 'completed',
    status,
    assignedAt: row.assigned_at,
    receivedAt: row.received_at,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    scorePct: row.score_pct,
    attempts: row.attempts,
    activityProgressId: row.activity_progress_id,
  };
}

function formatClassroom(row: ClassroomRow) {
  return {
    id: row.id,
    teacherId: row.teacher_id,
    name: row.name,
    gradeLevel: row.grade_level,
    createdAt: row.created_at,
  };
}

const SESSION_COOKIE_NAME = 'ddai_session';

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function setSessionCookie(res: Response, token: string): void {
  const maxAgeSec = Math.floor(TOKEN_TTL_MS / 1000);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSec}`,
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (process.env.NODE_ENV === 'production') {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res: Response): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', parts.join('; '));
}

function requireAuth(allowedRoles?: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    const cookies = parseCookies(req.headers.cookie);
    const bearerToken = header && header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : '';
    const token = bearerToken || cookies[SESSION_COOKIE_NAME] || '';
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const verified = verifyToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }
    if (allowedRoles && !allowedRoles.includes(verified.role)) {
      res.status(403).json({ error: 'Access forbidden for this account role.' });
      return;
    }
    req.auth = verified;
    next();
  };
}

function getOptionalAuth(req: Request): { id: string; role: UserRole } | null {
  const header = req.headers.authorization;
  const cookies = parseCookies(req.headers.cookie);
  const bearerToken = header && header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : '';
  const token = bearerToken || cookies[SESSION_COOKIE_NAME] || '';
  if (!token) return null;
  return verifyToken(token);
}

function createChildRecord(params: {
  name: string;
  age: number;
  schoolName: string;
  mascot: string;
  secretPinIcons: unknown[];
  parentCode: string;
  teacherCode: string;
}) {
  const { name, age, schoolName, mascot, secretPinIcons, parentCode, teacherCode } = params;
  if (!name || !schoolName) {
    return { status: 400, error: 'Full name and school name are required.' } as const;
  }
  if (!Number.isInteger(age) || age < 5 || age > 12) {
    return { status: 400, error: 'Age must be between 5 and 12.' } as const;
  }
  if (!VALID_MASCOTS.has(mascot)) {
    return { status: 400, error: 'Please pick a valid animal mascot.' } as const;
  }
  if (
    secretPinIcons.length !== 3 ||
    !secretPinIcons.every((icon) => typeof icon === 'string' && VALID_PIN_ICONS.has(icon))
  ) {
    return { status: 400, error: 'Please pick 3 secret pictures for your login code.' } as const;
  }

  const parentRow = db
    .prepare('SELECT id, parent_code FROM parents WHERE parent_code = ?')
    .get(parentCode) as unknown as { id: string; parent_code: string } | undefined;

  if (!parentRow) {
    return {
      status: 400,
      error: 'Invalid Parent ID. Please enter a valid registered Parent ID.',
    } as const;
  }

  const teacherRow = db
    .prepare('SELECT id, teacher_code FROM teachers WHERE teacher_code = ?')
    .get(teacherCode) as unknown as { id: string; teacher_code: string } | undefined;

  if (!teacherRow) {
    return {
      status: 400,
      error: 'Invalid Teacher ID. Please enter a valid registered Teacher ID.',
    } as const;
  }

  const nameLower = name.toLowerCase();
  const pinString = secretPinIcons.join('|');
  const sameNameChildren = db
    .prepare('SELECT pin_hash FROM children WHERE name_lower = ?')
    .all(nameLower) as unknown as { pin_hash: string }[];

  if (sameNameChildren.some((c) => verifySecret(pinString, c.pin_hash))) {
    return {
      status: 409,
      error:
        'A student with that exact name and picture code already exists. Please choose a different picture combination or include a last initial.',
    } as const;
  }

  const id = `chd-${crypto.randomUUID()}`;
  const studentCode = generateUniqueCode('STU', 'children', 'student_code');
  const createdAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO children (
      id, student_code, name, name_lower, age, school_name, mascot, pin_hash, parent_code, teacher_code,
      stars, coins, xp, level, streak_days,
      completed_quests_json, unlocked_badges_json, owned_shop_items_json,
      equipped_accessory, domain_scores_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 1, 0, '[]', '[]', '[]', NULL, ?, ?)`
  ).run(
    id,
    studentCode,
    name,
    nameLower,
    age,
    schoolName,
    mascot,
    hashSecret(pinString),
    parentRow.parent_code,
    teacherRow.teacher_code,
    JSON.stringify(emptyDomains()),
    createdAt
  );

  const childRow = db.prepare('SELECT * FROM children WHERE id = ?').get(id) as unknown as ChildRow;
  return { status: 201, childRow } as const;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, database: 'connected' });
  });

  // Teacher Auth
  app.post('/api/auth/teacher/register', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const schoolName = typeof body.schoolName === 'string' ? body.schoolName.trim() : '';
    const gradeLevel =
      typeof body.gradeLevel === 'string' && body.gradeLevel.trim()
        ? body.gradeLevel.trim()
        : 'Grades 1–3';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!name || !email || !phone || password.length < 4) {
      res.status(400).json({
        error: 'Please fill in your full name, email, phone number, and password (4+ characters).',
      });
      return;
    }

    const existing = db.prepare('SELECT id FROM teachers WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'A teacher account with that email already exists.' });
      return;
    }

    const id = `tch-${crypto.randomUUID()}`;
    const teacherCode = generateUniqueCode('TCH', 'teachers', 'teacher_code');
    const createdAt = new Date().toISOString();

    db.prepare(
      `INSERT INTO teachers (id, teacher_code, name, email, phone, password_hash, school_name, grade_level, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, teacherCode, name, email, phone, hashSecret(password), schoolName, gradeLevel, createdAt);

    const teacherRow = db.prepare('SELECT * FROM teachers WHERE id = ?').get(id) as unknown as TeacherRow;
    const token = signToken(id, 'teacher');
    setSessionCookie(res, token);
    res.status(201).json({ token, user: formatTeacher(teacherRow) });
  });

  app.post('/api/auth/teacher/login', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Please enter both your teacher email and password.' });
      return;
    }

    const row = db
      .prepare('SELECT * FROM teachers WHERE email = ?')
      .get(email) as unknown as TeacherRow | undefined;

    if (!row || !verifySecret(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid teacher email or password.' });
      return;
    }

    const token = signToken(row.id, 'teacher');
    setSessionCookie(res, token);
    res.json({ token, user: formatTeacher(row) });
  });

  // Parent Auth
  app.post('/api/auth/parent/register', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!name || !email || !phone || password.length < 4) {
      res.status(400).json({
        error: 'Please enter your full name, email address, phone number, and password (4+ characters).',
      });
      return;
    }

    const existing = db.prepare('SELECT id FROM parents WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'A parent account with that email already exists.' });
      return;
    }

    const id = `par-${crypto.randomUUID()}`;
    const parentCode = generateUniqueCode('PAR', 'parents', 'parent_code');
    const createdAt = new Date().toISOString();

    db.prepare(
      `INSERT INTO parents (id, parent_code, name, email, phone, password_hash, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(id, parentCode, name, email, phone, hashSecret(password), createdAt);

    const parentRow = db.prepare('SELECT * FROM parents WHERE id = ?').get(id) as unknown as ParentRow;
    const token = signToken(id, 'parent');
    setSessionCookie(res, token);
    res.status(201).json({ token, user: formatParent(parentRow) });
  });

  app.post('/api/auth/parent/login', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Please enter both your parent email and password.' });
      return;
    }

    const row = db
      .prepare('SELECT * FROM parents WHERE email = ?')
      .get(email) as unknown as ParentRow | undefined;

    if (!row || !verifySecret(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid parent email or password.' });
      return;
    }

    const token = signToken(row.id, 'parent');
    setSessionCookie(res, token);
    res.json({ token, user: formatParent(row) });
  });

  // Child Auth
  app.post('/api/auth/child/register', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const result = createChildRecord({
      name: typeof body.name === 'string' ? body.name.trim() : '',
      age: typeof body.age === 'number' ? body.age : Number(body.age),
      schoolName: typeof body.schoolName === 'string' ? body.schoolName.trim() : '',
      mascot: typeof body.mascot === 'string' ? body.mascot : 'fox',
      secretPinIcons: Array.isArray(body.secretPinIcons) ? body.secretPinIcons : [],
      parentCode: typeof body.parentId === 'string' ? body.parentId.trim().toUpperCase() : '',
      teacherCode: typeof body.teacherId === 'string' ? body.teacherId.trim().toUpperCase() : '',
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    const token = signToken(result.childRow.id, 'child');
    setSessionCookie(res, token);
    res.status(201).json({ token, user: formatChild(result.childRow) });
  });

  app.post('/api/auth/child/login', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toLowerCase() : '';
    const mascot = typeof body.mascot === 'string' ? body.mascot.trim() : '';
    const secretPinIcons = Array.isArray(body.secretPinIcons) ? body.secretPinIcons : [];

    if (!name || secretPinIcons.length !== 3) {
      res.status(400).json({ error: 'Please enter your Explorer Name and tap 3 Secret Pictures.' });
      return;
    }
    if (mascot && !VALID_MASCOTS.has(mascot)) {
      res.status(400).json({ error: 'Please select a valid animal avatar.' });
      return;
    }

    const pinString = secretPinIcons.join('|');
    const candidates = db
      .prepare('SELECT * FROM children WHERE name_lower = ?')
      .all(name) as unknown as ChildRow[];

    const matched = candidates.find(
      (c) => (!mascot || c.mascot === mascot) && verifySecret(pinString, c.pin_hash)
    );
    if (!matched) {
      res.status(401).json({
        error: 'Explorer Name, animal avatar, or 3 Secret Pictures did not match a registered student.',
      });
      return;
    }

    const token = signToken(matched.id, 'child');
    setSessionCookie(res, token);
    res.json({ token, user: formatChild(matched) });
  });

  app.get('/api/auth/me', requireAuth(), (req: AuthenticatedRequest, res) => {
    const { id, role } = req.auth!;
    if (role === 'teacher') {
      const row = db.prepare('SELECT * FROM teachers WHERE id = ?').get(id) as unknown as TeacherRow | undefined;
      if (!row) {
        clearSessionCookie(res);
        res.status(401).json({ error: 'Session no longer valid.' });
        return;
      }
      res.json({ user: formatTeacher(row) });
      return;
    }
    if (role === 'parent') {
      const row = db.prepare('SELECT * FROM parents WHERE id = ?').get(id) as unknown as ParentRow | undefined;
      if (!row) {
        clearSessionCookie(res);
        res.status(401).json({ error: 'Session no longer valid.' });
        return;
      }
      res.json({ user: formatParent(row) });
      return;
    }
    const row = db.prepare('SELECT * FROM children WHERE id = ?').get(id) as unknown as ChildRow | undefined;
    if (!row) {
      clearSessionCookie(res);
      res.status(401).json({ error: 'Session no longer valid.' });
      return;
    }
    res.json({ user: formatChild(row) });
  });

  app.post('/api/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // Teacher Routes (strictly scoped to teacher.teacher_code)
  app.get('/api/teacher/students', requireAuth(['teacher']), (req: AuthenticatedRequest, res) => {
    const teacher = db
      .prepare('SELECT * FROM teachers WHERE id = ?')
      .get(req.auth!.id) as unknown as TeacherRow | undefined;

    if (!teacher) {
      res.status(404).json({ error: 'Teacher account not found.' });
      return;
    }

    const classrooms = db
      .prepare('SELECT * FROM classrooms WHERE teacher_id = ? ORDER BY created_at DESC')
      .all(teacher.id) as unknown as ClassroomRow[];

    const studentRows = db
      .prepare('SELECT * FROM children WHERE teacher_code = ? ORDER BY created_at DESC')
      .all(teacher.teacher_code) as unknown as ChildRow[];

    const students = studentRows.map(formatChild);
    const studentIds = studentRows.map((s) => s.id);
    const placeholders = studentIds.map(() => '?').join(',');

    const assessments =
      studentIds.length > 0
        ? (db
            .prepare(
              `SELECT * FROM assessments WHERE child_id IN (${placeholders}) ORDER BY completed_at_iso DESC`
            )
            .all(...studentIds) as unknown as AssessmentRow[]).map(formatAssessment)
        : [];

    const handwritingAnalyses =
      studentIds.length > 0
        ? (db
            .prepare(
              `SELECT * FROM handwriting_analyses WHERE child_id IN (${placeholders}) ORDER BY created_at_iso DESC`
            )
            .all(...studentIds) as unknown as HandwritingRow[]).map(formatHandwriting)
        : [];

    const activityProgress =
      studentIds.length > 0
        ? (db
            .prepare(
              `SELECT * FROM activity_progress WHERE child_id IN (${placeholders}) ORDER BY completed_at_iso DESC`
            )
            .all(...studentIds) as unknown as ActivityProgressRow[]).map(formatActivityProgress)
        : [];

    const assignments = (
      db
        .prepare('SELECT * FROM quest_assignments WHERE teacher_id = ? ORDER BY assigned_at DESC')
        .all(teacher.id) as unknown as AssignmentRow[]
    ).map(formatAssignment);

    res.json({
      teacher: formatTeacher(teacher),
      classrooms: classrooms.map(formatClassroom),
      students,
      assessments,
      handwritingAnalyses,
      activityProgress,
      assignments,
    });
  });

  app.get('/api/teacher/students/:studentId', requireAuth(['teacher']), (req: AuthenticatedRequest, res) => {
    const teacher = db
      .prepare('SELECT * FROM teachers WHERE id = ?')
      .get(req.auth!.id) as unknown as TeacherRow | undefined;
    if (!teacher) {
      res.status(404).json({ error: 'Teacher account not found.' });
      return;
    }

    const studentId = typeof req.params.studentId === 'string' ? req.params.studentId.trim() : '';
    if (!studentId) {
      res.status(400).json({ error: 'Student ID is required.' });
      return;
    }

    const studentRow = db
      .prepare('SELECT * FROM children WHERE id = ? AND teacher_code = ?')
      .get(studentId, teacher.teacher_code) as unknown as ChildRow | undefined;

    if (!studentRow) {
      res.status(403).json({ error: 'Student not found or not assigned to your Teacher ID.' });
      return;
    }

    const assessments = (
      db
        .prepare('SELECT * FROM assessments WHERE child_id = ? ORDER BY completed_at_iso DESC')
        .all(studentRow.id) as unknown as AssessmentRow[]
    ).map(formatAssessment);

    const handwritingAnalyses = (
      db
        .prepare('SELECT * FROM handwriting_analyses WHERE child_id = ? ORDER BY created_at_iso DESC')
        .all(studentRow.id) as unknown as HandwritingRow[]
    ).map(formatHandwriting);

    const activityProgress = (
      db
        .prepare('SELECT * FROM activity_progress WHERE child_id = ? ORDER BY completed_at_iso DESC')
        .all(studentRow.id) as unknown as ActivityProgressRow[]
    ).map(formatActivityProgress);

    const assignments = (
      db
        .prepare(
          'SELECT * FROM quest_assignments WHERE teacher_id = ? AND student_id = ? ORDER BY assigned_at DESC'
        )
        .all(teacher.id, studentRow.id) as unknown as AssignmentRow[]
    ).map(formatAssignment);

    res.json({
      teacher: formatTeacher(teacher),
      student: formatChild(studentRow),
      assessments,
      handwritingAnalyses,
      activityProgress,
      assignments,
    });
  });

  app.post('/api/teacher/students', requireAuth(['teacher']), (req: AuthenticatedRequest, res) => {
    const teacher = db
      .prepare('SELECT * FROM teachers WHERE id = ?')
      .get(req.auth!.id) as unknown as TeacherRow | undefined;
    if (!teacher) {
      res.status(404).json({ error: 'Teacher account not found.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const result = createChildRecord({
      name: typeof body.name === 'string' ? body.name.trim() : '',
      age: typeof body.age === 'number' ? body.age : Number(body.age),
      schoolName:
        typeof body.schoolName === 'string' && body.schoolName.trim()
          ? body.schoolName.trim()
          : teacher.school_name || '',
      mascot: typeof body.mascot === 'string' ? body.mascot : 'fox',
      secretPinIcons: Array.isArray(body.secretPinIcons) ? body.secretPinIcons : [],
      parentCode: typeof body.parentId === 'string' ? body.parentId.trim().toUpperCase() : '',
      teacherCode: teacher.teacher_code,
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.status(201).json({ student: formatChild(result.childRow) });
  });

  app.post('/api/teacher/classrooms', requireAuth(['teacher']), (req: AuthenticatedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const gradeLevel = typeof body.gradeLevel === 'string' ? body.gradeLevel.trim() : '';

    if (!name || !gradeLevel) {
      res.status(400).json({ error: 'Classroom name and grade level are required.' });
      return;
    }

    const id = `cls-${crypto.randomUUID()}`;
    const createdAt = new Date().toISOString();
    db.prepare(
      'INSERT INTO classrooms (id, teacher_id, name, grade_level, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(id, req.auth!.id, name, gradeLevel, createdAt);

    const row = db.prepare('SELECT * FROM classrooms WHERE id = ?').get(id) as unknown as ClassroomRow;
    res.status(201).json({ classroom: formatClassroom(row) });
  });

  app.post('/api/teacher/assignments', requireAuth(['teacher']), (req: AuthenticatedRequest, res) => {
    const teacher = db
      .prepare('SELECT * FROM teachers WHERE id = ?')
      .get(req.auth!.id) as unknown as TeacherRow | undefined;
    if (!teacher) {
      res.status(404).json({ error: 'Teacher account not found.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const studentId = typeof body.studentId === 'string' ? body.studentId.trim() : '';
    const domain = typeof body.domain === 'string' ? body.domain : '';
    const note = typeof body.note === 'string' ? body.note.trim() : '';

    if (!studentId || !VALID_DOMAINS.has(domain)) {
      res.status(400).json({ error: 'Please select a valid student and skill domain.' });
      return;
    }

    const student = db
      .prepare('SELECT id, teacher_code FROM children WHERE id = ?')
      .get(studentId) as unknown as { id: string; teacher_code: string } | undefined;

    if (!student || student.teacher_code !== teacher.teacher_code) {
      res.status(403).json({ error: 'You can only assign quests to students linked to your Teacher ID.' });
      return;
    }

    const id = `asg-${crypto.randomUUID()}`;
    const assignedAt = new Date().toISOString();
    const finalNote = note || `Complete the ${domain.replace('_', ' ')} adventure quest.`;

    db.prepare(
      `INSERT INTO quest_assignments (id, teacher_id, student_id, domain, note, completed, assigned_at)
       VALUES (?, ?, ?, ?, ?, 0, ?)`
    ).run(id, teacher.id, student.id, domain, finalNote, assignedAt);

    const row = db
      .prepare('SELECT * FROM quest_assignments WHERE id = ?')
      .get(id) as unknown as AssignmentRow;
    res.status(201).json({ assignment: formatAssignment(row) });
  });

  // Parent Routes (strictly scoped to parent.parent_code)
  app.get('/api/parent/children', requireAuth(['parent']), (req: AuthenticatedRequest, res) => {
    const parent = db
      .prepare('SELECT * FROM parents WHERE id = ?')
      .get(req.auth!.id) as unknown as ParentRow | undefined;
    if (!parent) {
      res.status(404).json({ error: 'Parent account not found.' });
      return;
    }

    const childRows = db
      .prepare('SELECT * FROM children WHERE parent_code = ? ORDER BY created_at DESC')
      .all(parent.parent_code) as unknown as ChildRow[];

    const children = childRows.map(formatChild);
    const childIds = childRows.map((c) => c.id);
    const placeholders = childIds.map(() => '?').join(',');

    const assessments =
      childIds.length > 0
        ? (db
            .prepare(
              `SELECT * FROM assessments WHERE child_id IN (${placeholders}) ORDER BY completed_at_iso DESC`
            )
            .all(...childIds) as unknown as AssessmentRow[]).map(formatAssessment)
        : [];

    const handwritingAnalyses =
      childIds.length > 0
        ? (db
            .prepare(
              `SELECT * FROM handwriting_analyses WHERE child_id IN (${placeholders}) ORDER BY created_at_iso DESC`
            )
            .all(...childIds) as unknown as HandwritingRow[]).map(formatHandwriting)
        : [];

    const activityProgress =
      childIds.length > 0
        ? (db
            .prepare(
              `SELECT * FROM activity_progress WHERE child_id IN (${placeholders}) ORDER BY completed_at_iso DESC`
            )
            .all(...childIds) as unknown as ActivityProgressRow[]).map(formatActivityProgress)
        : [];

    const assignments =
      childIds.length > 0
        ? (db
            .prepare(
              `SELECT * FROM quest_assignments WHERE student_id IN (${placeholders}) ORDER BY assigned_at DESC`
            )
            .all(...childIds) as unknown as AssignmentRow[]).map(formatAssignment)
        : [];

    res.json({
      parent: formatParent(parent),
      children,
      assessments,
      handwritingAnalyses,
      activityProgress,
      assignments,
    });
  });

  app.get('/api/parent/children/:childId', requireAuth(['parent']), (req: AuthenticatedRequest, res) => {
    const parent = db
      .prepare('SELECT * FROM parents WHERE id = ?')
      .get(req.auth!.id) as unknown as ParentRow | undefined;
    if (!parent) {
      res.status(404).json({ error: 'Parent account not found.' });
      return;
    }

    const childId = typeof req.params.childId === 'string' ? req.params.childId.trim() : '';
    if (!childId) {
      res.status(400).json({ error: 'Child ID is required.' });
      return;
    }

    const childRow = db
      .prepare('SELECT * FROM children WHERE id = ? AND parent_code = ?')
      .get(childId, parent.parent_code) as unknown as ChildRow | undefined;

    if (!childRow) {
      res.status(403).json({ error: 'Child not found or not linked to your Parent ID.' });
      return;
    }

    const assessments = (
      db
        .prepare('SELECT * FROM assessments WHERE child_id = ? ORDER BY completed_at_iso DESC')
        .all(childRow.id) as unknown as AssessmentRow[]
    ).map(formatAssessment);

    const handwritingAnalyses = (
      db
        .prepare('SELECT * FROM handwriting_analyses WHERE child_id = ? ORDER BY created_at_iso DESC')
        .all(childRow.id) as unknown as HandwritingRow[]
    ).map(formatHandwriting);

    const activityProgress = (
      db
        .prepare('SELECT * FROM activity_progress WHERE child_id = ? ORDER BY completed_at_iso DESC')
        .all(childRow.id) as unknown as ActivityProgressRow[]
    ).map(formatActivityProgress);

    const assignments = (
      db
        .prepare('SELECT * FROM quest_assignments WHERE student_id = ? ORDER BY assigned_at DESC')
        .all(childRow.id) as unknown as AssignmentRow[]
    ).map(formatAssignment);

    res.json({
      parent: formatParent(parent),
      child: formatChild(childRow),
      assessments,
      handwritingAnalyses,
      activityProgress,
      assignments,
    });
  });

  app.post('/api/parent/children', requireAuth(['parent']), (req: AuthenticatedRequest, res) => {
    const parent = db
      .prepare('SELECT * FROM parents WHERE id = ?')
      .get(req.auth!.id) as unknown as ParentRow | undefined;
    if (!parent) {
      res.status(404).json({ error: 'Parent account not found.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const result = createChildRecord({
      name: typeof body.name === 'string' ? body.name.trim() : '',
      age: typeof body.age === 'number' ? body.age : Number(body.age),
      schoolName: typeof body.schoolName === 'string' ? body.schoolName.trim() : '',
      mascot: typeof body.mascot === 'string' ? body.mascot : 'fox',
      secretPinIcons: Array.isArray(body.secretPinIcons) ? body.secretPinIcons : [],
      parentCode: parent.parent_code,
      teacherCode: typeof body.teacherId === 'string' ? body.teacherId.trim().toUpperCase() : '',
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.status(201).json({ child: formatChild(result.childRow) });
  });

  app.post('/api/parent/launch-child', requireAuth(['parent']), (req: AuthenticatedRequest, res) => {
    const parent = db
      .prepare('SELECT * FROM parents WHERE id = ?')
      .get(req.auth!.id) as unknown as ParentRow | undefined;
    if (!parent) {
      res.status(404).json({ error: 'Parent account not found.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const childId = typeof body.childId === 'string' ? body.childId.trim() : '';
    const child = db
      .prepare('SELECT * FROM children WHERE id = ? AND parent_code = ?')
      .get(childId, parent.parent_code) as unknown as ChildRow | undefined;

    if (!child) {
      res.status(403).json({ error: 'Child profile is not connected to this parent account.' });
      return;
    }

    const token = signToken(child.id, 'child');
    setSessionCookie(res, token);
    res.json({ token, user: formatChild(child) });
  });

  // Child Routes (strictly scoped to req.auth.id)
  function getChildBundle(childRow: ChildRow) {
    const assessments = (
      db
        .prepare('SELECT * FROM assessments WHERE child_id = ? ORDER BY completed_at_iso DESC')
        .all(childRow.id) as unknown as AssessmentRow[]
    ).map(formatAssessment);

    const handwritingAnalyses = (
      db
        .prepare('SELECT * FROM handwriting_analyses WHERE child_id = ? ORDER BY created_at_iso DESC')
        .all(childRow.id) as unknown as HandwritingRow[]
    ).map(formatHandwriting);

    const activityProgress = (
      db
        .prepare('SELECT * FROM activity_progress WHERE child_id = ? ORDER BY completed_at_iso DESC')
        .all(childRow.id) as unknown as ActivityProgressRow[]
    ).map(formatActivityProgress);

    const assignments = (
      db
        .prepare('SELECT * FROM quest_assignments WHERE student_id = ? ORDER BY assigned_at DESC')
        .all(childRow.id) as unknown as AssignmentRow[]
    ).map(formatAssignment);

    return {
      child: formatChild(childRow),
      assessments,
      handwritingAnalyses,
      activityProgress,
      assignments,
    };
  }

  app.get('/api/child/overview', requireAuth(['child']), (req: AuthenticatedRequest, res) => {
    const child = db
      .prepare('SELECT * FROM children WHERE id = ?')
      .get(req.auth!.id) as unknown as ChildRow | undefined;
    if (!child) {
      res.status(404).json({ error: 'Child account not found.' });
      return;
    }

    res.json(getChildBundle(child));
  });

  app.post('/api/child/assignments/:assignmentId/received', requireAuth(['child']), (req: AuthenticatedRequest, res) => {
    const assignmentId = typeof req.params.assignmentId === 'string' ? req.params.assignmentId.trim() : '';
    const assignment = db
      .prepare('SELECT * FROM quest_assignments WHERE id = ? AND student_id = ?')
      .get(assignmentId, req.auth!.id) as unknown as AssignmentRow | undefined;
    if (!assignment) {
      res.status(404).json({ error: 'Assigned quest not found for this child.' });
      return;
    }

    const receivedAt = new Date().toISOString();
    db.prepare(
      `UPDATE quest_assignments
       SET received_at = COALESCE(received_at, ?),
           status = CASE WHEN status = 'assigned' THEN 'received' ELSE status END
       WHERE id = ? AND student_id = ?`
    ).run(receivedAt, assignmentId, req.auth!.id);
    const updated = db
      .prepare('SELECT * FROM quest_assignments WHERE id = ?')
      .get(assignmentId) as unknown as AssignmentRow;
    res.json({ assignment: formatAssignment(updated) });
  });

  app.post('/api/child/assignments/:assignmentId/started', requireAuth(['child']), (req: AuthenticatedRequest, res) => {
    const assignmentId = typeof req.params.assignmentId === 'string' ? req.params.assignmentId.trim() : '';
    const assignment = db
      .prepare('SELECT * FROM quest_assignments WHERE id = ? AND student_id = ?')
      .get(assignmentId, req.auth!.id) as unknown as AssignmentRow | undefined;
    if (!assignment) {
      res.status(404).json({ error: 'Assigned quest not found for this child.' });
      return;
    }
    if (assignment.status === 'completed' || assignment.completed) {
      res.status(409).json({ error: 'This assigned quest is already completed.' });
      return;
    }

    const startedAt = new Date().toISOString();
    db.prepare(
      `UPDATE quest_assignments
       SET received_at = COALESCE(received_at, ?),
           started_at = COALESCE(started_at, ?),
           status = 'started'
       WHERE id = ? AND student_id = ?`
    ).run(startedAt, startedAt, assignmentId, req.auth!.id);
    const updated = db
      .prepare('SELECT * FROM quest_assignments WHERE id = ?')
      .get(assignmentId) as unknown as AssignmentRow;
    res.json({ assignment: formatAssignment(updated) });
  });

  app.post('/api/child/assessments', requireAuth(['child']), (req: AuthenticatedRequest, res) => {
    const child = db
      .prepare('SELECT * FROM children WHERE id = ?')
      .get(req.auth!.id) as unknown as ChildRow | undefined;
    if (!child) {
      res.status(404).json({ error: 'Child account not found.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const domain = typeof body.domain === 'string' ? body.domain : '';
    const scorePct = Math.max(0, Math.min(100, Math.round(Number(body.scorePct))));
    const starsEarned = Math.max(0, Math.min(50, Math.round(Number(body.starsEarned))));
    const coinsEarned = Math.max(0, Math.min(100, Math.round(Number(body.coinsEarned))));
    const avgResponseMs = Math.max(0, Math.min(120000, Math.round(Number(body.avgResponseMs) || 0)));
    const questionsAttempted = Math.max(0, Math.round(Number(body.questionsAttempted) || 0));
    const correctAnswers = Math.max(0, Math.round(Number(body.correctAnswers) || 0));
    const incorrectAnswers = Math.max(0, Math.round(Number(body.incorrectAnswers) || 0));
    const attempts = Math.max(questionsAttempted, Math.round(Number(body.attempts) || questionsAttempted));
    const completionTimeMs = Math.max(0, Math.round(Number(body.completionTimeMs) || avgResponseMs * Math.max(1, questionsAttempted)));
    const childAge = Number(child.age);
    if (!Number.isFinite(childAge) || childAge < 5 || childAge > 12) {
      res.status(400).json({ error: 'A valid child age from 5 to 12 is required before screening.' });
      return;
    }
    const actualAgeGroup = getAgeGroupFromAge(childAge);
    const ageGroup =
      typeof body.ageGroup === 'string' && ['5-6', '7-8', '9-10', '11-12'].includes(body.ageGroup)
        ? body.ageGroup
        : actualAgeGroup;
    if (ageGroup !== actualAgeGroup) {
      res.status(400).json({ error: 'The assessment age group does not match the child’s registered age.' });
      return;
    }
    const skillsAssessed = Array.isArray(body.skillsAssessed)
      ? body.skillsAssessed.filter((item): item is string => typeof item === 'string').slice(0, 12)
      : [domain];
    const errorPatterns = Array.isArray(body.errorPatterns)
      ? body.errorPatterns.filter((item): item is string => typeof item === 'string').slice(0, 20)
      : [];
    const questionResponses = Array.isArray(body.questionResponses)
      ? body.questionResponses
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .slice(0, 50)
          .map((item) => ({
            questionId: typeof item.questionId === 'string' ? item.questionId.slice(0, 64) : '',
            prompt: typeof item.prompt === 'string' ? item.prompt.slice(0, 300) : '',
            skillTag: typeof item.skillTag === 'string' ? item.skillTag.slice(0, 100) : '',
            selectedOptionId:
              typeof item.selectedOptionId === 'string' ? item.selectedOptionId.slice(0, 32) : '',
            selectedLabel:
              typeof item.selectedLabel === 'string' ? item.selectedLabel.slice(0, 120) : '',
            correctLabel:
              typeof item.correctLabel === 'string' ? item.correctLabel.slice(0, 120) : undefined,
            isCorrect: Boolean(item.isCorrect),
            responseTimeMs: Math.max(0, Math.min(300000, Math.round(Number(item.responseTimeMs) || 0))),
            attemptsOnQuestion: Math.max(1, Math.min(20, Math.round(Number(item.attemptsOnQuestion) || 1))),
          }))
      : [];

    if (!VALID_DOMAINS.has(domain) || Number.isNaN(scorePct)) {
      res.status(400).json({ error: 'Invalid assessment submission.' });
      return;
    }

    const screeningDomains = new Set([
      'phonological',
      'surface_word',
      'rapid_naming',
      'visual_processing',
      'reading_comprehension',
      'combined_phonological_ran',
    ]);
    if (screeningDomains.has(domain) && (questionsAttempted !== 6 || questionResponses.length !== 6)) {
      res.status(400).json({ error: 'A screening category must contain exactly 6 submitted questions.' });
      return;
    }

    const typedDomain = domain as AssessmentDomain;
    const completedAtIso = new Date().toISOString();
    const sessionId = `sess-${crypto.randomUUID()}`;

    const prevAssessments = db
      .prepare('SELECT completed_at_iso FROM assessments WHERE child_id = ? ORDER BY completed_at_iso DESC LIMIT 1')
      .all(child.id) as unknown as { completed_at_iso: string }[];

    let nextStreak = Math.max(1, child.streak_days);
    if (prevAssessments.length > 0 && prevAssessments[0].completed_at_iso.slice(0, 10) !== completedAtIso.slice(0, 10)) {
      nextStreak = child.streak_days + 1;
    }

    db.prepare(
      `INSERT INTO assessments (
        id, child_id, student_code, domain, age_group, questions_attempted, correct_answers, incorrect_answers,
        attempts, completion_time_ms, skills_assessed_json, question_responses_json, score_pct, stars_earned, coins_earned,
        average_response_ms, error_patterns_json, completed_at_iso
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      sessionId,
      child.id,
      child.student_code,
      typedDomain,
      ageGroup,
      questionsAttempted,
      correctAnswers,
      incorrectAnswers,
      attempts,
      completionTimeMs,
      JSON.stringify(skillsAssessed),
      JSON.stringify(questionResponses),
      scorePct,
      starsEarned,
      coinsEarned,
      avgResponseMs,
      JSON.stringify(errorPatterns),
      completedAtIso
    );

    const prevDomains = safeParseJson<Partial<Record<AssessmentDomain, number | null>>>(
      child.domain_scores_json,
      {}
    );
    const updatedDomains = { ...emptyDomains(), ...prevDomains, [typedDomain]: scorePct };

    const prevQuests = safeParseJson<AssessmentDomain[]>(child.completed_quests_json, []);
    const updatedQuests = prevQuests.includes(typedDomain)
      ? prevQuests
      : [...prevQuests, typedDomain];

    const badges = new Set(safeParseJson<string[]>(child.unlocked_badges_json, []));
    badges.add('first-steps');
    if (typedDomain === 'reading' || typedDomain === 'phonological') badges.add('sound-seeker');
    if (typedDomain === 'recognition' || typedDomain === 'visual_processing') badges.add('mirror-master');
    if (typedDomain === 'spelling' || typedDomain === 'surface_word') badges.add('spell-star');
    if (typedDomain === 'handwriting') badges.add('brush-hero');
    if (updatedQuests.length >= 4) badges.add('all-quests');

    const nextXp = child.xp + starsEarned * 15 + 25;
    const nextLevel = Math.max(1, Math.floor(nextXp / 100) + 1);

    db.prepare(
      `UPDATE children SET
        stars = ?, coins = ?, xp = ?, level = ?, streak_days = ?,
        completed_quests_json = ?, unlocked_badges_json = ?, domain_scores_json = ?
       WHERE id = ?`
    ).run(
      child.stars + starsEarned,
      child.coins + coinsEarned,
      nextXp,
      nextLevel,
      nextStreak,
      JSON.stringify(updatedQuests),
      JSON.stringify(Array.from(badges)),
      JSON.stringify(updatedDomains),
      child.id
    );

    const updatedRow = db.prepare('SELECT * FROM children WHERE id = ?').get(child.id) as unknown as ChildRow;
    res.status(201).json(getChildBundle(updatedRow));
  });

  const HANDWRITING_UPLOAD_DIR = path.resolve(DATA_DIR, 'handwriting_uploads');
  fs.mkdirSync(HANDWRITING_UPLOAD_DIR, { recursive: true });
  const HANDWRITING_MODEL_DIAGNOSTIC_DIR = path.resolve(DATA_DIR, 'handwriting_model_diagnostics');

  function hasValidImageMagicBytes(buf: Buffer, ext: string): boolean {
    if (buf.length < 12) return false;
    if (ext === 'png') {
      return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    }
    if (ext === 'jpg' || ext === 'jpeg') {
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (ext === 'webp') {
      return (
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }
    return false;
  }

  function runPythonOpenCV(
    imageBuffer: Buffer,
    targetLetter: string,
    diagnosticId: string,
    modelImageBuffer?: Buffer
  ): Promise<Record<string, unknown>> {
    return new Promise((resolve) => {
      const scriptPath = path.resolve(__dirname, 'python', 'analyze_handwriting.py');
      const pythonServiceUrl = process.env.PYTHON_SERVICE_URL || 'http://127.0.0.1:8001';
      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(), 8000);
      fetch(`${pythonServiceUrl.replace(/\/$/, '')}/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: `data:image/png;base64,${imageBuffer.toString('base64')}`,
          targetLetter,
          diagnosticId,
          ...(modelImageBuffer
            ? { modelImageBase64: `data:image/png;base64,${modelImageBuffer.toString('base64')}` }
            : {}),
        }),
        signal: abort.signal,
      })
        .then(async (response) => {
          clearTimeout(timer);
          const parsed = await response.json() as Record<string, unknown>;
          if (!response.ok) {
            resolve({
              status: 'failed',
              opencvReady: false,
              reason: typeof parsed.detail === 'string' ? parsed.detail : 'Python analysis rejected the image.',
            });
            return;
          }
          resolve(parsed);
        })
        .catch(() => {
          clearTimeout(timer);
          if (!fs.existsSync(scriptPath)) {
            resolve({
              status: 'failed',
              opencvReady: false,
              reason: 'Python OpenCV analyzer service and script are unavailable.',
            });
            return;
          }
          runPythonCliFallback(scriptPath, imageBuffer, targetLetter, diagnosticId, modelImageBuffer, resolve);
        });
    });
  }

  function runPythonCliFallback(
    scriptPath: string,
    imageBuffer: Buffer,
    targetLetter: string,
    diagnosticId: string,
    modelImageBuffer: Buffer | undefined,
    resolve: (value: Record<string, unknown>) => void
  ): void {
      const childProc = spawn(process.platform === 'win32' ? 'python' : 'python3', [scriptPath], { stdio: ['pipe', 'pipe', 'pipe'] });
      let stdout = '';
      let stderr = '';
      let settled = false;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          childProc.kill('SIGKILL');
          resolve({
            status: 'failed',
            opencvReady: false,
            reason: 'Python handwriting analysis timed out before it could return a result.',
          });
        }
      }, 8000);

      childProc.stdout.on('data', (chunk: Buffer) => {
        stdout += chunk.toString('utf8');
      });
      childProc.stderr.on('data', (chunk: Buffer) => {
        stderr += chunk.toString('utf8');
      });
      childProc.on('error', () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve({
            status: 'failed',
            opencvReady: false,
            reason: 'Python 3 runtime is not available on this server.',
          });
        }
      });
      childProc.on('close', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try {
          const parsed = JSON.parse(stdout.trim()) as Record<string, unknown>;
          resolve(parsed);
        } catch {
          resolve({
            status: 'failed',
            opencvReady: false,
            reason: stderr.trim() || 'Python OpenCV image processing is not connected.',
          });
        }
      });

      childProc.stdin.write(JSON.stringify({
        imageBase64: `data:image/png;base64,${imageBuffer.toString('base64')}`,
        targetLetter,
        diagnosticId,
        ...(modelImageBuffer
          ? { modelImageBase64: `data:image/png;base64,${modelImageBuffer.toString('base64')}` }
          : {}),
      }));
      childProc.stdin.end();
  }

  // Handwriting Analysis Endpoint (Canvas drawing OR uploaded image + Python OpenCV processing)
  app.post('/api/child/handwriting', requireAuth(['child']), async (req: AuthenticatedRequest, res) => {
    const child = db
      .prepare('SELECT * FROM children WHERE id = ?')
      .get(req.auth!.id) as unknown as ChildRow | undefined;
    if (!child) {
      res.status(404).json({ error: 'Child account not found.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const sourceType = body.sourceType === 'upload' ? 'upload' : 'canvas';
    const targetLetter = typeof body.targetLetter === 'string' && body.targetLetter.trim()
      ? body.targetLetter.trim().slice(0, 32)
      : 'b';
    const rawFileName = typeof body.fileName === 'string' ? body.fileName.trim().slice(0, 120) : null;
    const fileName = rawFileName ? path.basename(rawFileName) : null;
    const previewDataUrl = typeof body.previewDataUrl === 'string' ? body.previewDataUrl : '';

    const dataUrlMatch = previewDataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i);
    if (!dataUrlMatch || previewDataUrl.length > 2_200_000) {
      res.status(400).json({ error: 'Please submit a valid PNG, JPG, or WEBP handwriting image under 1.5 MB.' });
      return;
    }

    const imgExt = dataUrlMatch[1].toLowerCase() === 'jpeg' ? 'jpg' : dataUrlMatch[1].toLowerCase();
    const imgBuffer = Buffer.from(dataUrlMatch[2], 'base64');
    if (!hasValidImageMagicBytes(imgBuffer, imgExt)) {
      res.status(400).json({ error: 'Uploaded file does not match a valid PNG, JPG, or WEBP image.' });
      return;
    }
    let modelImageBuffer: Buffer | undefined;
    if (body.modelImageDataUrl !== undefined) {
      if (sourceType !== 'canvas' || typeof body.modelImageDataUrl !== 'string') {
        res.status(400).json({ error: 'A separate model stroke image is only accepted for canvas submissions.' });
        return;
      }
      const modelDataUrlMatch = body.modelImageDataUrl.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/i);
      if (!modelDataUrlMatch || body.modelImageDataUrl.length > 1_500_000) {
        res.status(400).json({ error: 'The separate model stroke image must be a PNG smaller than 1.1 MB.' });
        return;
      }
      modelImageBuffer = Buffer.from(modelDataUrlMatch[1], 'base64');
      if (!hasValidImageMagicBytes(modelImageBuffer, 'png')) {
        res.status(400).json({ error: 'The separate model stroke image is not a valid PNG.' });
        return;
      }
    }

    const id = `hw-${crypto.randomUUID()}`;
    const createdAtIso = new Date().toISOString();

    // Save uploaded/drawn image securely on disk scoped to Student ID
    const safeStudentDirName = child.student_code.replace(/[^A-Za-z0-9_-]/g, '') || child.id.replace(/[^A-Za-z0-9_-]/g, '');
    const studentDir = path.resolve(HANDWRITING_UPLOAD_DIR, safeStudentDirName);
    if (!studentDir.startsWith(HANDWRITING_UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid storage path.' });
      return;
    }
    fs.mkdirSync(studentDir, { recursive: true });
    const targetFilePath = path.resolve(studentDir, `${id}.${imgExt}`);
    if (!targetFilePath.startsWith(studentDir + path.sep)) {
      res.status(400).json({ error: 'Invalid target file path.' });
      return;
    }
    fs.writeFileSync(targetFilePath, imgBuffer);

    // Run Python + OpenCV processing (never invent results if OpenCV is not installed/connected)
    const pyResult = await runPythonOpenCV(imgBuffer, targetLetter, id, modelImageBuffer);
    const opencvCompleted = pyResult.status === 'completed' && pyResult.opencvReady === true;
    const analysisStatus: 'completed' | 'failed' | 'pending' =
      opencvCompleted ? 'completed' : pyResult.status === 'failed' ? 'failed' : 'pending';
    const measuredSmoothnessPct =
      opencvCompleted && typeof pyResult.smoothnessPct === 'number'
        ? Math.max(0, Math.min(100, Math.round(pyResult.smoothnessPct)))
        : null;
    const storedSmoothnessPct = measuredSmoothnessPct ?? 0;
    const reversalDetected =
      opencvCompleted && typeof pyResult.reversalDetected === 'boolean'
        ? pyResult.reversalDetected
        : null;
    const feedbackText = opencvCompleted
      ? (typeof pyResult.feedbackText === 'string' && pyResult.feedbackText.trim()
          ? pyResult.feedbackText.trim().slice(0, 500)
          : 'OpenCV handwriting feature extraction complete. Handwriting alone cannot diagnose dyslexia.')
      : analysisStatus === 'failed'
        ? (typeof pyResult.reason === 'string' && pyResult.reason.trim()
            ? `Analysis failed: ${pyResult.reason.trim().slice(0, 450)}`
            : 'Analysis failed because the Python handwriting service could not process the image.')
        : 'Analysis pending — handwriting sample saved securely to your Student ID.';

    const measurements =
      pyResult.measurements && typeof pyResult.measurements === 'object'
        ? pyResult.measurements as Record<string, unknown>
        : {};
    const measurementAvailability =
      pyResult.measurementAvailability && typeof pyResult.measurementAvailability === 'object'
        ? pyResult.measurementAvailability as Record<string, unknown>
        : {};
    const modelResult =
      pyResult.model && typeof pyResult.model === 'object'
        ? pyResult.model as Record<string, unknown>
        : {};
    const modelAvailable = modelResult.available === true;
    const modelPrediction =
      modelAvailable && typeof modelResult.prediction === 'string'
        ? modelResult.prediction
        : null;
    const modelConfidence =
      modelAvailable && typeof modelResult.confidence === 'number'
        ? modelResult.confidence
        : null;
    const modelVersion =
      modelAvailable && typeof modelResult.version === 'string'
        ? modelResult.version
        : null;
    const extractedFeatures = { ...measurements, model: modelResult };
    const analysisDate = opencvCompleted ? new Date().toISOString() : null;
    const errorInformation =
      analysisStatus === 'failed'
        ? (typeof pyResult.reason === 'string' ? pyResult.reason : 'Python analysis failed.')
        : null;

    const opencvFeatures = opencvCompleted
      ? {
          pipeline: typeof pyResult.pipeline === 'string' ? pyResult.pipeline : 'python-opencv',
          opencvReady: true,
          preprocessingSteps: Array.isArray(pyResult.preprocessingSteps) ? pyResult.preprocessingSteps : [],
          inkCoveragePct: typeof pyResult.inkCoveragePct === 'number' ? pyResult.inkCoveragePct : null,
          estimatedSlantDeg: typeof pyResult.estimatedSlantDeg === 'number' ? pyResult.estimatedSlantDeg : null,
          baselineDriftPct: typeof pyResult.baselineDriftPct === 'number' ? pyResult.baselineDriftPct : null,
          contourDensityPct: typeof pyResult.contourDensityPct === 'number' ? pyResult.contourDensityPct : null,
          strokeCount: typeof pyResult.strokeCount === 'number' ? pyResult.strokeCount : null,
          letterShapeScorePct: typeof pyResult.letterShapeScorePct === 'number' ? pyResult.letterShapeScorePct : null,
          spacingScorePct: typeof pyResult.spacingScorePct === 'number' ? pyResult.spacingScorePct : null,
          alignmentScorePct: typeof pyResult.alignmentScorePct === 'number' ? pyResult.alignmentScorePct : null,
          sizeConsistencyPct: typeof pyResult.sizeConsistencyPct === 'number' ? pyResult.sizeConsistencyPct : null,
          imageQualityPct: typeof pyResult.imageQualityPct === 'number' ? pyResult.imageQualityPct : null,
          imageQualityLabel: typeof pyResult.imageQualityLabel === 'string' ? pyResult.imageQualityLabel : null,
          reversalDetected,
          smoothnessPct: measuredSmoothnessPct,
          measurements,
          measurementAvailability,
          modelPrediction,
          modelConfidence,
          modelVersion,
          analysisDate,
        }
      : {
          pipeline: 'python-opencv-pending',
          opencvReady: false,
          preprocessingSteps: [],
          inkCoveragePct: null,
          estimatedSlantDeg: null,
          baselineDriftPct: null,
          contourDensityPct: null,
          strokeCount: null,
          letterShapeScorePct: null,
          spacingScorePct: null,
          alignmentScorePct: null,
          sizeConsistencyPct: null,
          imageQualityPct: null,
          imageQualityLabel: null,
          reversalDetected: null,
          smoothnessPct: null,
          measurements,
          measurementAvailability,
          modelPrediction: null,
          modelConfidence: null,
          modelVersion: null,
          analysisDate: null,
        };

    db.prepare(
      `INSERT INTO handwriting_analyses (
        id, child_id, student_code, source_type, target_letter, file_name, preview_data_url,
        image_path, analysis_status, processing_status, smoothness_pct, reversal_detected,
        feedback_text, opencv_features_json, model_prediction, model_confidence,
        model_version, extracted_features_json, error_information, analysis_date, created_at_iso
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      child.id,
      child.student_code,
      sourceType,
      targetLetter,
      fileName,
      previewDataUrl,
      targetFilePath,
      analysisStatus,
      analysisStatus,
      storedSmoothnessPct,
      reversalDetected === true ? 1 : 0,
      feedbackText,
      JSON.stringify(opencvFeatures),
      modelPrediction,
      modelConfidence,
      modelVersion,
      JSON.stringify(extractedFeatures),
      errorInformation,
      analysisDate,
      createdAtIso
    );

    const prevDomains = safeParseJson<Partial<Record<AssessmentDomain, number | null>>>(
      child.domain_scores_json,
      {}
    );
    // Only record a handwriting score into domain_scores_json when Python OpenCV actually analyzed it
    const updatedDomains = measuredSmoothnessPct !== null
      ? { ...emptyDomains(), ...prevDomains, handwriting: measuredSmoothnessPct }
      : { ...emptyDomains(), ...prevDomains };
    const badges = new Set(safeParseJson<string[]>(child.unlocked_badges_json, []));
    badges.add('first-steps');
    badges.add('brush-hero');

    const prevQuests = safeParseJson<AssessmentDomain[]>(child.completed_quests_json, []);
    const updatedQuests = opencvCompleted && !prevQuests.includes('handwriting')
      ? [...prevQuests, 'handwriting']
      : prevQuests;

    const rewardStars = opencvCompleted ? 10 : 5;
    const rewardCoins = opencvCompleted ? 20 : 10;
    const xpGain = opencvCompleted ? 75 : 35;

    db.prepare(
      `UPDATE children SET
        stars = ?, coins = ?, xp = ?, level = ?, streak_days = ?,
        completed_quests_json = ?, unlocked_badges_json = ?, domain_scores_json = ?
       WHERE id = ?`
    ).run(
      child.stars + rewardStars,
      child.coins + rewardCoins,
      child.xp + xpGain,
      Math.max(1, Math.floor((child.xp + xpGain) / 100) + 1),
      Math.max(1, child.streak_days),
      JSON.stringify(updatedQuests),
      JSON.stringify(Array.from(badges)),
      JSON.stringify(updatedDomains),
      child.id
    );

    const updatedChild = db.prepare('SELECT * FROM children WHERE id = ?').get(child.id) as unknown as ChildRow;
    const savedRow = db
      .prepare('SELECT * FROM handwriting_analyses WHERE id = ?')
      .get(id) as unknown as HandwritingRow;

    res.status(201).json({
      analysis: formatHandwriting(savedRow),
      ...getChildBundle(updatedChild),
    });
  });

  app.post('/api/child/handwriting/:analysisId/retry', requireAuth(['child']), async (req: AuthenticatedRequest, res) => {
    const analysisId = typeof req.params.analysisId === 'string' ? req.params.analysisId.trim() : '';
    if (!analysisId) {
      res.status(400).json({ error: 'Analysis ID is required.' });
      return;
    }
    const row = db
      .prepare('SELECT * FROM handwriting_analyses WHERE id = ? AND child_id = ?')
      .get(analysisId, req.auth!.id) as unknown as HandwritingRow | undefined;
    if (!row) {
      res.status(404).json({ error: 'Handwriting analysis not found or not owned by this student.' });
      return;
    }

    db.prepare(
      `UPDATE handwriting_analyses
       SET processing_status = 'processing', analysis_status = 'pending',
           error_information = NULL, feedback_text = 'Analysis retry is processing.'
       WHERE id = ?`
    ).run(analysisId);

    let imageBuffer: Buffer | null = null;
    if (row.preview_data_url) {
      const match = row.preview_data_url.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i);
      if (match) imageBuffer = Buffer.from(match[2], 'base64');
    }
    if (!imageBuffer && row.image_path && fs.existsSync(row.image_path)) {
      imageBuffer = fs.readFileSync(row.image_path);
    }
    if (!imageBuffer) {
      db.prepare(
        `UPDATE handwriting_analyses
         SET processing_status = 'failed', analysis_status = 'failed',
             error_information = 'Stored handwriting image is unavailable.'
         WHERE id = ?`
      ).run(analysisId);
      const failed = db.prepare('SELECT * FROM handwriting_analyses WHERE id = ?').get(analysisId) as unknown as HandwritingRow;
      res.status(422).json({ analysis: formatHandwriting(failed), error: 'Stored handwriting image is unavailable.' });
      return;
    }

    const storedFeatures = safeParseJson<Record<string, unknown>>(row.extracted_features_json, {});
    const storedModel = storedFeatures.model && typeof storedFeatures.model === 'object'
      ? storedFeatures.model as Record<string, unknown>
      : {};
    const storedPreprocessing = storedModel.preprocessing && typeof storedModel.preprocessing === 'object'
      ? storedModel.preprocessing as Record<string, unknown>
      : {};
    const storedPreprocessingMethod =
      typeof storedPreprocessing.method === 'string' ? storedPreprocessing.method : '';
    const hasRecordedStrokeLayer =
      storedPreprocessingMethod.startsWith('canvas-alpha-strokes-v1') ||
      (typeof storedModel.error === 'string' && storedModel.error.startsWith('Model preprocessing failed:'));
    const strokeImagePath = path.resolve(HANDWRITING_MODEL_DIAGNOSTIC_DIR, `${analysisId}-strokes.png`);
    const modelImageBuffer =
      row.source_type === 'canvas' &&
      hasRecordedStrokeLayer &&
      strokeImagePath.startsWith(HANDWRITING_MODEL_DIAGNOSTIC_DIR + path.sep) &&
      fs.existsSync(strokeImagePath)
        ? fs.readFileSync(strokeImagePath)
        : undefined;
    const pyResult = await runPythonOpenCV(imageBuffer, row.target_letter, analysisId, modelImageBuffer);
    const completed = pyResult.status === 'completed' && pyResult.opencvReady === true;
    const status = completed ? 'completed' : pyResult.status === 'failed' ? 'failed' : 'pending';
    const measurements = pyResult.measurements && typeof pyResult.measurements === 'object'
      ? pyResult.measurements as Record<string, unknown>
      : {};
    const measurementAvailability = pyResult.measurementAvailability && typeof pyResult.measurementAvailability === 'object'
      ? pyResult.measurementAvailability as Record<string, unknown>
      : {};
    const modelResult = pyResult.model && typeof pyResult.model === 'object'
      ? pyResult.model as Record<string, unknown>
      : {};
    const modelAvailable = modelResult.available === true;
    const modelPrediction = modelAvailable && typeof modelResult.prediction === 'string' ? modelResult.prediction : null;
    const modelConfidence = modelAvailable && typeof modelResult.confidence === 'number' ? modelResult.confidence : null;
    const modelVersion = modelAvailable && typeof modelResult.version === 'string' ? modelResult.version : null;
    const extractedFeatures = { ...measurements, model: modelResult };
    const measuredSmoothnessPct =
      completed && typeof pyResult.smoothnessPct === 'number'
        ? Math.max(0, Math.min(100, Math.round(pyResult.smoothnessPct)))
        : null;
    const storedSmoothnessPct = measuredSmoothnessPct ?? 0;
    const reversalDetected =
      completed && typeof pyResult.reversalDetected === 'boolean'
        ? pyResult.reversalDetected
        : null;
    const feedbackText = completed
      ? (typeof pyResult.feedbackText === 'string' ? pyResult.feedbackText : 'OpenCV analysis completed.')
      : pyResult.status === 'failed'
        ? `Analysis failed: ${typeof pyResult.reason === 'string' ? pyResult.reason : 'Python service unavailable.'}`
        : 'Analysis is still pending.';
    const retrySlant = typeof measurements.estimated_slant_degrees === 'number'
      ? measurements.estimated_slant_degrees
      : null;
    const retryContourCount = typeof measurements.contour_count === 'number'
      ? measurements.contour_count
      : null;
    const opencvFeatures = completed
      ? {
          pipeline: typeof pyResult.pipeline === 'string' ? pyResult.pipeline : 'python-opencv',
          opencvReady: true,
          preprocessingSteps: Array.isArray(pyResult.preprocessingSteps) ? pyResult.preprocessingSteps : [],
          inkCoveragePct: typeof pyResult.inkDensity === 'number' ? pyResult.inkDensity : null,
          estimatedSlantDeg: retrySlant,
          baselineDriftPct: null,
          contourDensityPct: null,
          strokeCount: retryContourCount,
          letterShapeScorePct: null,
          spacingScorePct: null,
          alignmentScorePct: null,
          sizeConsistencyPct: null,
          imageQualityPct: null,
          imageQualityLabel: null,
          reversalDetected,
          smoothnessPct: measuredSmoothnessPct,
          measurements,
          measurementAvailability,
          modelPrediction,
          modelConfidence,
          modelVersion,
          analysisDate: new Date().toISOString(),
        }
      : {
          pipeline: 'python-opencv-unavailable',
          opencvReady: false,
          preprocessingSteps: [],
          measurements,
          measurementAvailability,
          modelPrediction: null,
          modelConfidence: null,
          modelVersion: null,
        };
    db.prepare(
      `UPDATE handwriting_analyses
       SET processing_status = ?, analysis_status = ?, smoothness_pct = ?,
           reversal_detected = ?, feedback_text = ?, opencv_features_json = ?,
           model_prediction = ?, model_confidence = ?, model_version = ?,
           extracted_features_json = ?, error_information = ?, analysis_date = ?
       WHERE id = ?`
    ).run(
      status,
      status,
      storedSmoothnessPct,
      reversalDetected === true ? 1 : 0,
      feedbackText,
      JSON.stringify(opencvFeatures),
      modelPrediction,
      modelConfidence,
      modelVersion,
      JSON.stringify(extractedFeatures),
      status === 'failed' ? feedbackText : null,
      completed ? new Date().toISOString() : null,
      analysisId
    );
    const updated = db.prepare('SELECT * FROM handwriting_analyses WHERE id = ?').get(analysisId) as unknown as HandwritingRow;
    res.json({ analysis: formatHandwriting(updated) });
  });

  // Learning Activity Game Progress Endpoint
  app.post('/api/child/activities', requireAuth(['child']), (req: AuthenticatedRequest, res) => {
    const child = db
      .prepare('SELECT * FROM children WHERE id = ?')
      .get(req.auth!.id) as unknown as ChildRow | undefined;
    if (!child) {
      res.status(404).json({ error: 'Child account not found.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const activityType = typeof body.activityType === 'string' ? body.activityType : '';
    const assignmentId = typeof body.assignmentId === 'string' ? body.assignmentId.trim() : '';
    const activityTitle =
      typeof body.activityTitle === 'string' ? body.activityTitle.trim().slice(0, 100) : '';
    const questionsAttempted = Math.max(1, Math.round(Number(body.questionsAttempted) || 1));
    const correctAnswers = Math.max(0, Math.round(Number(body.correctAnswers) || 0));
    const incorrectAnswers = Math.max(0, Math.round(Number(body.incorrectAnswers) || 0));
    const attempts = Math.max(
      questionsAttempted,
      Math.round(Number(body.attempts) || questionsAttempted)
    );
    const completionTimeMs = Math.max(0, Math.round(Number(body.completionTimeMs) || 0));
    const skillsPracticed = Array.isArray(body.skillsPracticed)
      ? body.skillsPracticed.filter((item): item is string => typeof item === 'string').slice(0, 12)
      : [activityTitle || activityType];
    const scorePct = Math.max(0, Math.min(100, Math.round(Number(body.scorePct) || 0)));
    const starsEarned = Math.max(1, Math.min(30, Math.round(Number(body.starsEarned) || 10)));
    const coinsEarned = Math.max(5, Math.min(60, Math.round(Number(body.coinsEarned) || 20)));

    if (!VALID_ACTIVITY_TYPES.has(activityType) || !activityTitle) {
      res.status(400).json({ error: 'Invalid learning activity submission.' });
      return;
    }

    if (assignmentId) {
      const assignment = db
        .prepare('SELECT status, domain FROM quest_assignments WHERE id = ? AND student_id = ?')
        .get(assignmentId, child.id) as unknown as { status: string; domain: string } | undefined;
      if (!assignment) {
        res.status(404).json({ error: 'Assigned quest not found for this child.' });
        return;
      }
      if (assignment.status !== 'started') {
        res.status(409).json({ error: 'Start this assigned quest before saving its result.' });
        return;
      }
      const domainActivity: Record<string, string> = {
        phonological: 'letter-sound',
        surface_word: 'word-recognition',
        rapid_naming: 'rapid-naming',
        visual_processing: 'find-different-letter',
        reading_comprehension: 'reading-comprehension',
        combined_phonological_ran: 'phonics',
        reading: 'reading-comprehension',
        recognition: 'word-recognition',
        spelling: 'word-building',
        handwriting: 'handwriting-tracing',
      };
      if (domainActivity[assignment.domain] !== activityType) {
        res.status(400).json({ error: 'This activity does not match the assigned quest.' });
        return;
      }
    }

    const id = `act-${crypto.randomUUID()}`;
    const completedAtIso = new Date().toISOString();

    db.prepare(
      `INSERT INTO activity_progress (
        id, child_id, student_code, activity_type, activity_title, questions_attempted,
        correct_answers, incorrect_answers, attempts, completion_time_ms, skills_practiced_json,
        score_pct, stars_earned, coins_earned, completed_at_iso
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      child.id,
      child.student_code,
      activityType,
      activityTitle,
      questionsAttempted,
      correctAnswers,
      incorrectAnswers,
      attempts,
      completionTimeMs,
      JSON.stringify(skillsPracticed),
      scorePct,
      starsEarned,
      coinsEarned,
      completedAtIso
    );

    if (assignmentId) {
      db.prepare(
        `UPDATE quest_assignments
         SET status = 'completed', completed = 1, completed_at = ?, score_pct = ?,
             attempts = ?, activity_progress_id = ?
         WHERE id = ? AND student_id = ? AND status = 'started'`
      ).run(completedAtIso, scorePct, attempts, id, assignmentId, child.id);
    }

    const badges = new Set(safeParseJson<string[]>(child.unlocked_badges_json, []));
    badges.add('first-steps');

    const nextXp = child.xp + starsEarned * 10 + 15;
    db.prepare(
      `UPDATE children SET stars = ?, coins = ?, xp = ?, level = ?, streak_days = ?, unlocked_badges_json = ? WHERE id = ?`
    ).run(
      child.stars + starsEarned,
      child.coins + coinsEarned,
      nextXp,
      Math.max(1, Math.floor(nextXp / 100) + 1),
      Math.max(1, child.streak_days),
      JSON.stringify(Array.from(badges)),
      child.id
    );

    const updatedChild = db.prepare('SELECT * FROM children WHERE id = ?').get(child.id) as unknown as ChildRow;
    const activityRow = db
      .prepare('SELECT * FROM activity_progress WHERE id = ?')
      .get(id) as unknown as ActivityProgressRow;

    res.status(201).json({
      activity: formatActivityProgress(activityRow),
      ...getChildBundle(updatedChild),
    });
  });

  app.post('/api/child/shop', requireAuth(['child']), (req: AuthenticatedRequest, res) => {
    const child = db
      .prepare('SELECT * FROM children WHERE id = ?')
      .get(req.auth!.id) as unknown as ChildRow | undefined;
    if (!child) {
      res.status(404).json({ error: 'Child account not found.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const itemId = typeof body.itemId === 'string' ? body.itemId.trim() : '';
    const itemCost = SHOP_PRICES[itemId];

    if (!itemId || itemCost === undefined) {
      res.status(400).json({ error: 'Unknown treasure shop item.' });
      return;
    }

    const owned = safeParseJson<string[]>(child.owned_shop_items_json, []);
    if (owned.includes(itemId)) {
      const nextEquipped = child.equipped_accessory === itemId ? null : itemId;
      db.prepare('UPDATE children SET equipped_accessory = ? WHERE id = ?').run(nextEquipped, child.id);
      const updated = db.prepare('SELECT * FROM children WHERE id = ?').get(child.id) as unknown as ChildRow;
      res.json({ child: formatChild(updated) });
      return;
    }

    if (child.coins < itemCost) {
      res.status(400).json({ error: 'Not enough gold coins yet! Play quests to earn more coins.' });
      return;
    }

    const updatedOwned = [...owned, itemId];
    db.prepare(
      'UPDATE children SET coins = ?, owned_shop_items_json = ?, equipped_accessory = ? WHERE id = ?'
    ).run(child.coins - itemCost, JSON.stringify(updatedOwned), itemId, child.id);

    const updated = db.prepare('SELECT * FROM children WHERE id = ?').get(child.id) as unknown as ChildRow;
    res.json({ child: formatChild(updated) });
  });

  // Server-Side Gemini AI Assistant Status & Guidance
  app.get('/api/ai/status', requireAuth(), (_req: AuthenticatedRequest, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    const aiConfigured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
    res.json({
      backendConnected: true,
      aiConfigured,
    });
  });

  app.post('/api/ai/guide', requireAuth(), async (req: AuthenticatedRequest, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'Gemini AI service is not configured yet in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const targetChildId = typeof body.childId === 'string' ? body.childId.trim() : '';
    const rawHistory = Array.isArray(body.history) ? body.history : [];

    if (!message || message.length > 1500) {
      res.status(400).json({ error: 'Please enter a question under 1500 characters.' });
      return;
    }

    const historyLines = rawHistory
      .slice(-6)
      .filter(
        (turn): turn is { sender: string; text: string } =>
          Boolean(turn) &&
          typeof turn === 'object' &&
          typeof (turn as { sender?: unknown }).sender === 'string' &&
          typeof (turn as { text?: unknown }).text === 'string'
      )
      .map((turn) => {
        const speaker = turn.sender === 'user' ? 'User' : 'Assistant';
        return `${speaker}: ${turn.text.trim().slice(0, 800)}`;
      });

    const { id: userId, role } = req.auth!;
    let contextBlock = 'No student screening scores are attached.';
    let learnerAgeHint = 'ages 5-12';

    const buildChildContext = (childRow: ChildRow, label: string) => {
      const formatted = formatChild(childRow);
      const band = getAgeGroupFromAge(formatted.age);
      learnerAgeHint = `age ${formatted.age} (age band ${band})`;
      const completedDomains = formatted.screening
        ? Object.fromEntries(
            Object.entries(formatted.screening.domains).filter(([, v]) => v !== null)
          )
        : {};
      const recentActs = (
        db
          .prepare(
            'SELECT activity_title, score_pct FROM activity_progress WHERE child_id = ? ORDER BY completed_at_iso DESC LIMIT 5'
          )
          .all(childRow.id) as unknown as { activity_title: string; score_pct: number }[]
      ).map((a) => `${a.activity_title} (${a.score_pct}%)`);

      const domainText =
        Object.keys(completedDomains).length > 0
          ? `Preliminary completed skill percentages: ${JSON.stringify(completedDomains)}.`
          : 'No screening assessments completed yet.';
      const activityText =
        recentActs.length > 0
          ? `Recent completed learning activities: ${recentActs.join(', ')}.`
          : 'No learning activities completed yet.';

      return `${label} age: ${formatted.age} (band ${band}). ${domainText} ${activityText}`;
    };

    if (role === 'child') {
      if (targetChildId && targetChildId !== userId) {
        res.status(403).json({ error: 'Access denied for this student record.' });
        return;
      }
      const child = db.prepare('SELECT * FROM children WHERE id = ?').get(userId) as unknown as ChildRow | undefined;
      if (child) {
        contextBlock = buildChildContext(child, 'Student');
      }
    } else if (targetChildId) {
      let authorizedChild: ChildRow | undefined;
      if (role === 'teacher') {
        const teacher = db.prepare('SELECT teacher_code FROM teachers WHERE id = ?').get(userId) as unknown as
          | { teacher_code: string }
          | undefined;
        if (teacher) {
          authorizedChild = db
            .prepare('SELECT * FROM children WHERE id = ? AND teacher_code = ?')
            .get(targetChildId, teacher.teacher_code) as unknown as ChildRow | undefined;
        }
      } else if (role === 'parent') {
        const parent = db.prepare('SELECT parent_code FROM parents WHERE id = ?').get(userId) as unknown as
          | { parent_code: string }
          | undefined;
        if (parent) {
          authorizedChild = db
            .prepare('SELECT * FROM children WHERE id = ? AND parent_code = ?')
            .get(targetChildId, parent.parent_code) as unknown as ChildRow | undefined;
        }
      }
      if (!authorizedChild) {
        res.status(403).json({ error: 'You do not have permission to access this student record.' });
        return;
      }
      contextBlock = buildChildContext(authorizedChild, 'Selected learner');
    }

    const rolePersona =
      role === 'child'
        ? `You are Ollie the Owl & Felix the Fox, warm reading buddies inside Dyslexia Detect AI helping a child (${learnerAgeHint}). Answer questions about phonics, sounding out words, spelling tricks, reading strategies, simple word meanings, and Dyslexia Detect AI learning activities (like Letter & Sound Matching, Phonics Treasure Hunt, Rhyming Words, Build a Word, Missing Letter, Word Recognition, Story Ordering, Rapid Naming, Handwriting Tracing, Reading Comprehension). Use short, clear, encouraging sentences, simple examples, and step-by-step sound breakdowns easy for children aged 5-12.`
        : role === 'parent'
          ? `You are a warm, supportive literacy guide inside Dyslexia Detect AI helping parents support a child (${learnerAgeHint}). Explain phonics, spelling, reading, word meanings, learning activities, and preliminary screening indicators in simple everyday language with 5-minute multi-sensory home ideas. Never diagnose; clearly remind that screening indicators are preliminary and not a medical diagnosis.`
          : `You are an instructional literacy specialist inside Dyslexia Detect AI helping teachers support learners (${learnerAgeHint}). Provide practical guidance on phonics, spelling patterns, reading comprehension, vocabulary/word meanings, learning activities, and structured multi-sensory classroom interventions. Never claim a medical diagnosis; treat all indicators as preliminary screening support.`;

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const historySection =
      historyLines.length > 0 ? `Recent conversation:\n${historyLines.join('\n')}\n\n` : '';
    const promptContents = `Context: ${contextBlock}\n\n${historySection}User question: ${message}`;
    const systemInstruction = `${rolePersona} Keep answers focused, warm, age-appropriate for ages 5-12, and under 180 words.`;

    const callModelWithRetries = async (
      model: string,
      useLowThinking: boolean
    ): Promise<string> => {
      const delaysMs = [0, 700, 1600];
      let lastErr: unknown;
      for (let attempt = 0; attempt < delaysMs.length; attempt++) {
        if (delaysMs[attempt] > 0) {
          await new Promise((resolve) => setTimeout(resolve, delaysMs[attempt]));
        }
        try {
          const response = await ai.models.generateContent({
            model,
            contents: promptContents,
            config: {
              systemInstruction,
              ...(useLowThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
            },
          });
          const text = (response.text || '').trim();
          if (text) return text;
          lastErr = new Error('The AI assistant returned an empty response.');
        } catch (err) {
          lastErr = err;
          const raw = err instanceof Error ? err.message : String(err);
          const isTransient =
            raw.includes('503') ||
            raw.includes('UNAVAILABLE') ||
            raw.includes('high demand') ||
            raw.includes('429') ||
            raw.includes('RESOURCE_EXHAUSTED') ||
            raw.includes('ETIMEDOUT') ||
            raw.includes('ECONNRESET');
          if (!isTransient) {
            throw err;
          }
        }
      }
      throw lastErr;
    };

    try {
      let replyText = '';
      try {
        replyText = await callModelWithRetries('gemini-4-hydrogen', true);
      } catch (primaryErr) {
        const primaryMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        const shouldTryFlashLite =
          primaryMsg.includes('503') ||
          primaryMsg.includes('UNAVAILABLE') ||
          primaryMsg.includes('high demand');
        if (!shouldTryFlashLite) {
          throw primaryErr;
        }
        replyText = await callModelWithRetries('gemini-3.1-flash-lite', false);
      }

      res.json({ reply: replyText });
    } catch (err) {
      console.error('Gemini API error:', err);
      const rawMsg = err instanceof Error ? err.message : 'Unable to reach Gemini AI service.';
      if (rawMsg.includes('API_KEY_INVALID') || rawMsg.includes('PERMISSION_DENIED')) {
        res.status(503).json({
          error: 'The AI service key is missing or invalid. Please check GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (rawMsg.includes('RESOURCE_EXHAUSTED') || rawMsg.includes('429')) {
        res.status(429).json({
          error: 'The AI service is receiving too many requests right now. Please wait a moment and tap Retry.',
        });
        return;
      }
      if (rawMsg.includes('503') || rawMsg.includes('UNAVAILABLE') || rawMsg.includes('high demand')) {
        res.status(503).json({
          error: 'The Gemini AI model is temporarily busy with high demand. Please tap Retry in a few seconds.',
        });
        return;
      }
      res.status(502).json({ error: `AI service could not complete your request: ${rawMsg}` });
    }
  });

  app.post('/api/ai/assistant', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const currentRoute = typeof body.currentRoute === 'string' ? body.currentRoute.trim().slice(0, 60) : 'home';
    const pageTitle = typeof body.pageTitle === 'string' ? body.pageTitle.trim().slice(0, 120) : 'Home Page';
    const pagePurpose = typeof body.pagePurpose === 'string' ? body.pagePurpose.trim().slice(0, 400) : '';
    const pageSteps = Array.isArray(body.pageSteps)
      ? body.pageSteps.filter((s): s is string => typeof s === 'string').slice(0, 6)
      : [];
    const rawHistory = Array.isArray(body.history) ? body.history : [];

    if (!message || message.length > 1500) {
      res.status(400).json({ error: 'Please enter a question under 1500 characters.' });
      return;
    }

    const verifiedAuth = getOptionalAuth(req);
    const verifiedRole: UserRole | 'guest' = verifiedAuth?.role ?? 'guest';

    const apiKey = process.env.GEMINI_API_KEY;
    const aiConfigured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
    if (!aiConfigured || !apiKey) {
      res.json({
        useLocalFallback: true,
        aiConfigured: false,
        verifiedRole,
      });
      return;
    }

    let roleContextSummary = 'Visitor is not signed in yet.';
    if (verifiedAuth?.role === 'child') {
      const child = db
        .prepare('SELECT id, name, age, stars, coins, screening_json FROM children WHERE id = ?')
        .get(verifiedAuth.id) as unknown as
        | { id: string; name: string; age: number; stars: number; coins: number; screening_json: string | null }
        | undefined;
      if (child) {
        const pendingAssignments = (
          db
            .prepare('SELECT COUNT(*) as cnt FROM quest_assignments WHERE student_id = ? AND completed = 0')
            .get(child.id) as unknown as { cnt: number }
        ).cnt;
        const completedAssessments = (
          db
            .prepare('SELECT COUNT(*) as cnt FROM assessment_sessions WHERE child_id = ?')
            .get(child.id) as unknown as { cnt: number }
        ).cnt;
        roleContextSummary = `Signed-in Child Explorer: ${child.name}, age ${child.age}, ${child.stars} stars, ${child.coins} coins, ${completedAssessments} screening sessions completed, ${pendingAssignments} pending teacher quests.`;
      }
    } else if (verifiedAuth?.role === 'parent') {
      const parent = db
        .prepare('SELECT name, parent_code FROM parents WHERE id = ?')
        .get(verifiedAuth.id) as unknown as { name: string; parent_code: string } | undefined;
      if (parent) {
        const childCount = (
          db
            .prepare('SELECT COUNT(*) as cnt FROM children WHERE parent_code = ?')
            .get(parent.parent_code) as unknown as { cnt: number }
        ).cnt;
        roleContextSummary = `Signed-in Parent: ${parent.name} (${parent.parent_code}), ${childCount} linked child profile(s).`;
      }
    } else if (verifiedAuth?.role === 'teacher') {
      const teacher = db
        .prepare('SELECT name, teacher_code FROM teachers WHERE id = ?')
        .get(verifiedAuth.id) as unknown as { name: string; teacher_code: string } | undefined;
      if (teacher) {
        const studentCount = (
          db
            .prepare('SELECT COUNT(*) as cnt FROM children WHERE teacher_code = ?')
            .get(teacher.teacher_code) as unknown as { cnt: number }
        ).cnt;
        roleContextSummary = `Signed-in Teacher: ${teacher.name} (${teacher.teacher_code}), ${studentCount} registered student(s).`;
      }
    }

    const historyLines = rawHistory
      .slice(-6)
      .filter(
        (turn): turn is { sender: string; text: string } =>
          Boolean(turn) &&
          typeof turn === 'object' &&
          typeof (turn as { sender?: unknown }).sender === 'string' &&
          typeof (turn as { text?: unknown }).text === 'string'
      )
      .map((turn) => `${turn.sender === 'user' ? 'User' : 'Bloomie'}: ${turn.text.trim().slice(0, 500)}`);

    const personaInstruction =
      verifiedRole === 'child'
        ? 'You are Bloomie, a cute, encouraging cartoon doll learning guide for children aged 5-12 inside Dyslexia Detect AI. Use warm, simple, upbeat language.'
        : verifiedRole === 'parent'
          ? 'You are Bloomie, a warm, supportive guide helping parents navigate Dyslexia Detect AI (Family Hub, Add Child with TCH-XXXXXX Teacher ID, Launch Child Quest, Handwriting upload/canvas, Skill Observations, Reports, and Teacher Quest statuses).'
          : verifiedRole === 'teacher'
            ? 'You are Bloomie, a helpful guide helping teachers navigate Dyslexia Detect AI (Teacher Dashboard, sharing TCH-XXXXXX Teacher ID, Create Classroom, Add Student with PAR-XXXXXX, Explorer Roster search & tier filters, Assign Personalized Quest, Student Reports).'
            : 'You are Bloomie, a friendly guide helping visitors navigate Dyslexia Detect AI (Home, About, Role Selection, and Login/Registration for Teacher, Parent, or Child).';

    const systemInstruction = [
      personaInstruction,
      `Current route: "${currentRoute}" (${pageTitle}).`,
      pagePurpose ? `Page purpose: ${pagePurpose}` : '',
      pageSteps.length > 0 ? `Verified steps on this page: ${pageSteps.map((s, i) => `${i + 1}) ${s}`).join(' ')}` : '',
      'Rules:',
      '1) Only describe features and buttons that actually exist on the current page or verified app routes.',
      '2) Give clear numbered steps, explain what happens after each step, and state the next relevant action.',
      '3) Screening results are preliminary educational screening indicators ONLY, NEVER a medical diagnosis.',
      '4) Never invent student records, percentages, scores, or assignments, and never leak another user’s private data.',
      '5) Never perform or claim to perform profile edits or deletions; tell the user how to do it safely in the UI.',
      '6) Keep your answer concise (under 180 words).',
    ]
      .filter(Boolean)
      .join('\n');

    const promptContents = [
      `Account context: ${roleContextSummary}`,
      historyLines.length > 0 ? `Recent chat:\n${historyLines.join('\n')}` : '',
      `User question: ${message}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptContents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      const replyText = (response.text || '').trim();
      if (!replyText) {
        res.json({ useLocalFallback: true, aiConfigured: true, verifiedRole });
        return;
      }
      res.json({ reply: replyText, aiConfigured: true, verifiedRole });
    } catch {
      res.json({ useLocalFallback: true, aiConfigured: true, verifiedRole });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Dyslexia Detect AI server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
