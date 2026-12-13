import { PointerEvent, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eraser,
  Eye,
  Gamepad2,
  PenTool,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { ALL_20_ACTIVITIES, InteractiveActivityDef } from '../data/assessmentBank';
import {
  FIND_DIFFERENT_LETTER_BY_AGE,
  isQuizActivity,
  NUMBER_LETTER_MEMORY_BY_AGE,
  QUIZ_ACTIVITY_BANK,
  STORY_ORDER_BY_AGE,
  WORD_BUILD_BY_AGE,
} from '../data/activityBank';
import { getAgeGroupFromAge } from '../services/mlScreeningService';
import {
  ActivityProgressRecord,
  ChildProfile,
  LearningActivityType,
  PageRoute,
} from '../types/app';
import { playErrorTone, playQuestFanfare, playSuccessChime, speakText } from '../utils/soundEffects';
import { GameCoinToken, GameStarToken } from '../components/GameIcons';

interface ActivitiesHubPageProps {
  child: ChildProfile;
  activityProgress?: ActivityProgressRecord[];
  initialActivityType?: LearningActivityType | null;
  assignmentId?: string | null;
  onBack: () => void;
  onNavigate: (route: PageRoute) => void;
  onSubmitActivity: (payload: {
    activityType: LearningActivityType;
    activityTitle: string;
    questionsAttempted: number;
    correctAnswers: number;
    incorrectAnswers: number;
    attempts: number;
    completionTimeMs: number;
    skillsPracticed: string[];
    scorePct: number;
    starsEarned: number;
    coinsEarned: number;
    assignmentId?: string;
  }) => Promise<void>;
}

const TRACE_TARGETS_BY_AGE = {
  '5-6': ['b', 'd', 's'],
  '7-8': ['b', 'd', 'p'],
  '9-10': ['q', 'p', 'bed'],
  '11-12': ['b', 'd', 'spot'],
} as const;

export function ActivitiesHubPage({
  child,
  activityProgress = [],
  initialActivityType = null,
  assignmentId = null,
  onBack,
  onNavigate,
  onSubmitActivity,
}: ActivitiesHubPageProps) {
  const ageGroup = getAgeGroupFromAge(child.age) ?? '5-6';
  const [activeDef, setActiveDef] = useState<InteractiveActivityDef | null>(null);
  const [roundIdx, setRoundIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [attemptsCount, setAttemptsCount] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  // Word-building / Puzzles state
  const [tileChoices, setTileChoices] = useState<{ id: number; ch: string }[]>([]);
  const [pickedTiles, setPickedTiles] = useState<{ id: number; ch: string }[]>([]);

  // Story ordering state
  const [storyPool, setStoryPool] = useState<string[]>([]);
  const [storyPicked, setStoryPicked] = useState<string[]>([]);

  // Memory cards state
  const [deck, setDeck] = useState<{ id: number; word: string; matched: boolean }[]>([]);
  const [flippedIds, setFlippedIds] = useState<number[]>([]);

  // Number & Letter Memory state
  const [codeVisible, setCodeVisible] = useState(true);

  // Rapid naming live timer
  const [ranStep, setRanStep] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Handwriting tracing mini-canvas state
  const traceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const traceDrawingRef = useRef(false);
  const [traceHasInk, setTraceHasInk] = useState(false);

  const startedAtRef = useRef<number>(Date.now());
  const [finalDurationMs, setFinalDurationMs] = useState<number>(0);

  useEffect(() => {
    if (!initialActivityType || activeDef) return;
    const initialDef = ALL_20_ACTIVITIES.find((activity) => activity.type === initialActivityType);
    if (initialDef) startActivity(initialDef);
  }, [initialActivityType]);

  const RAN_TARGETS_BY_AGE = {
    '5-6': [
      { target: 'RED STAR ⭐', choices: ['BLUE BALL 🔵', 'RED STAR ⭐', 'GREEN TREE 🌳', 'YELLOW SUN ☀️'] },
      { target: 'OWL 🦉', choices: ['FOX 🦊', 'BEAR 🐻', 'OWL 🦉', 'PANDA 🐼'] },
      { target: 'NUMBER 3', choices: ['NUMBER 2', 'NUMBER 3', 'NUMBER 9', 'NUMBER 4'] },
    ],
    '7-8': [
      { target: 'LETTER b', choices: ['LETTER d', 'LETTER b', 'LETTER p', 'LETTER q'] },
      { target: 'GREEN FROG 🐸', choices: ['BLUE FISH 🐟', 'GREEN FROG 🐸', 'RED APPLE 🍎', 'SUN ☀️'] },
      { target: 'NUMBER 7', choices: ['NUMBER 1', 'NUMBER 4', 'NUMBER 7', 'NUMBER 9'] },
    ],
    '9-10': [
      { target: 'LETTER q', choices: ['LETTER p', 'LETTER b', 'LETTER q', 'LETTER d'] },
      { target: 'WORD "SPOT"', choices: ['STOP', 'POTS', 'SPOT', 'TOPS'] },
      { target: 'NUMBER 24', choices: ['42', '24', '29', '14'] },
    ],
    '11-12': [
      { target: 'WORD "THROUGH"', choices: ['THOUGH', 'THOROUGH', 'THROUGH', 'TOUGH'] },
      { target: 'CODE 6-b-9', choices: ['9-d-6', '6-b-9', '6-d-9', '9-b-6'] },
      { target: 'COMPASS 🧭', choices: ['HOURGLASS ⏳', 'ANCHOR ⚓', 'COMPASS 🧭', 'ROCKET 🚀'] },
    ],
  }[ageGroup];

  // Live timer for Timed Rapid Naming & active play
  useEffect(() => {
    if (!activeDef || finished) return;
    const id = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAtRef.current) / 1000));
    }, 500);
    return () => clearInterval(id);
  }, [activeDef, finished]);

  // Memory reveal countdown for Number & Letter Memory
  useEffect(() => {
    if (activeDef?.type !== 'number-letter-memory' || finished) return;
    setCodeVisible(true);
    const timer = setTimeout(() => setCodeVisible(false), 2800);
    return () => clearTimeout(timer);
  }, [activeDef?.type, roundIdx, finished]);

  const drawTraceGuide = (targetText: string) => {
    const canvas = traceCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFDF9';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = '#93C5FD';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, 48);
    ctx.lineTo(canvas.width - 16, 48);
    ctx.stroke();
    ctx.strokeStyle = '#6EE7B7';
    ctx.beginPath();
    ctx.moveTo(16, 145);
    ctx.lineTo(canvas.width - 16, 145);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.font = 'bold 105px Fredoka, Lexend, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.fillText(targetText, canvas.width / 2, 115);
    ctx.restore();
  };

  useEffect(() => {
    if (activeDef?.type !== 'handwriting-tracing' || finished) return;
    const targets = TRACE_TARGETS_BY_AGE[ageGroup];
    setTraceHasInk(false);
    drawTraceGuide(targets[roundIdx] || targets[0]);
  }, [activeDef?.type, ageGroup, roundIdx, finished]);

  const setupWordRound = (type: 'word-building' | 'puzzles', idx: number) => {
    const word = WORD_BUILD_BY_AGE[type][ageGroup][idx].word;
    const chars = word.split('').map((ch, i) => ({ id: i, ch }));
    const rotated = [...chars.slice(1), chars[0]].reverse();
    setTileChoices(rotated);
    setPickedTiles([]);
  };

  const startActivity = (def: InteractiveActivityDef) => {
    setActiveDef(def);
    setRoundIdx(0);
    setCorrectCount(0);
    setWrongCount(0);
    setAttemptsCount(0);
    setFeedback(null);
    setFinished(false);
    setSaveError('');
    setElapsedSec(0);
    startedAtRef.current = Date.now();

    if (def.type === 'word-building' || def.type === 'puzzles') {
      setupWordRound(def.type, 0);
    } else if (def.type === 'story-ordering') {
      const steps = STORY_ORDER_BY_AGE[ageGroup].steps;
      setStoryPool([steps[2], steps[0], steps[1]]);
      setStoryPicked([]);
    } else if (def.type === 'memory-cards') {
      const baseWords =
        ageGroup === '5-6' || ageGroup === '7-8'
          ? ['FOX', 'OWL', 'STAR', 'BOOK']
          : ['PLANET', 'FOREST', 'RHYME', 'SPARK', 'CLOUD', 'OWL'];
      const paired = [...baseWords, ...baseWords]
        .map((word, idx) => ({ id: idx, word, matched: false }))
        .sort((a, b) => ((a.id * 7 + a.word.charCodeAt(0)) % 13) - ((b.id * 7 + b.word.charCodeAt(0)) % 13));
      setDeck(paired);
      setFlippedIds([]);
    } else if (def.type === 'rapid-naming') {
      setRanStep(0);
    }
  };

  const finishGame = (finalCorrect: number, finalWrong: number, finalAttempts?: number) => {
    setCorrectCount(finalCorrect);
    setWrongCount(finalWrong);
    if (finalAttempts !== undefined) {
      setAttemptsCount(finalAttempts);
    }
    setFinalDurationMs(Math.max(1500, Date.now() - startedAtRef.current));
    playQuestFanfare();
    setFinished(true);
  };

  const handleSave = async () => {
    if (!activeDef) return;
    setSaving(true);
    setSaveError('');
    const totalQ = Math.max(1, correctCount + wrongCount);
    const scorePct = Math.round((correctCount / totalQ) * 100);
    const starsEarned = Math.max(8, Math.round((scorePct / 100) * 18));
    const coinsEarned = Math.max(15, Math.round((scorePct / 100) * 36));
    try {
      await onSubmitActivity({
        activityType: activeDef.type,
        activityTitle: activeDef.title,
        questionsAttempted: totalQ,
        correctAnswers: correctCount,
        incorrectAnswers: wrongCount,
        attempts: Math.max(totalQ, attemptsCount),
        completionTimeMs: finalDurationMs || Math.max(1500, Date.now() - startedAtRef.current),
        skillsPracticed: activeDef.skillsPracticed,
        scorePct,
        starsEarned,
        coinsEarned,
        assignmentId: assignmentId || undefined,
      });
      setActiveDef(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save activity results.');
    } finally {
      setSaving(false);
    }
  };

  // Assessment-based recommendations (strictly grounded in child.screening)
  const recommendedActivities = child.screening
    ? ALL_20_ACTIVITIES.filter((act) =>
        act.targetDomains.some((dom) => child.screening!.recommendedFocus.includes(dom))
      ).slice(0, 6)
    : [];

  if (!activeDef) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="btn-tactile inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/90 border border-[#FDE68A] text-sm font-display font-bold text-[#475569] hover:text-[#1E293B] self-start cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Adventure Map</span>
          </button>

          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#FEF3C7] border border-[#FCD34D] text-xs font-display font-bold text-[#92400E]">
            <Gamepad2 className="w-4 h-4" />
            <span>20 Interactive Activities · Ages {ageGroup} Difficulty</span>
          </div>
        </div>

        <section className="game-card rounded-[2.25rem] bg-gradient-to-r from-[#FFFDF7] via-[#FEF3C7]/80 to-[#ECFDF5]/80 border-3 border-white p-6 sm:p-8 space-y-2">
          <h1 className="font-display font-bold text-3xl sm:text-4xl text-[#1E293B]">
            20 Interactive Learning Activities
          </h1>
          <p className="text-sm sm:text-base text-[#475569] max-w-3xl">
            Every game adapts automatically for <span className="font-bold text-[#1E293B]">{child.name}</span> (Age {child.age} · Level {ageGroup}). Complete any activity to save your real progress, skills practiced, and rewards!
          </p>
        </section>

        {/* Assessment-Based Activity Recommendations */}
        <section className="game-card rounded-[2rem] bg-white/95 border-2 border-[#C4B5FD] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-bold text-xl text-[#1E293B] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#7C3AED]" />
              <span>Recommended Based on Your Assessments</span>
            </h2>
            {!child.screening && (
              <button
                type="button"
                onClick={() => onNavigate('assessments-hub')}
                className="btn-tactile px-4 py-2 rounded-xl bg-[#EDE9FE] text-[#5B21B6] text-xs font-display font-bold border border-[#C4B5FD] cursor-pointer"
              >
                Take Screening Assessment →
              </button>
            )}
          </div>

          {!child.screening || recommendedActivities.length === 0 ? (
            <p className="text-sm text-[#475569]">
              No screening assessments completed yet. Once you complete a preliminary screening check, personalized activity picks for your focus skills will appear here automatically!
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {recommendedActivities.map((act) => (
                <button
                  key={`rec-${act.type}`}
                  type="button"
                  onClick={() => startActivity(act)}
                  className={`btn-tactile text-left rounded-2xl p-4 border-2 border-b-4 flex items-center gap-3 cursor-pointer ${act.cardBg} ${act.borderClass}`}
                >
                  <span className="text-3xl">{act.emoji}</span>
                  <div>
                    <p className="text-[11px] font-display font-bold text-[#6D28D9] uppercase">
                      Recommended Pick
                    </p>
                    <p className="font-display font-bold text-base text-[#1E293B]">{act.title}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* All 20 Activities Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ALL_20_ACTIVITIES.map((act, idx) => {
            const sessionsForAct = activityProgress.filter((p) => p.activityType === act.type);
            const bestScore =
              sessionsForAct.length > 0
                ? Math.max(...sessionsForAct.map((s) => s.scorePct))
                : null;
            return (
              <motion.button
                key={act.type}
                type="button"
                whileHover={{ y: -4 }}
                onClick={() => startActivity(act)}
                className={`game-card text-left rounded-[1.75rem] p-4 border-2 border-b-[5px] cursor-pointer flex flex-col justify-between gap-3 ${act.cardBg} ${act.borderClass}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="w-12 h-12 rounded-2xl bg-white/95 border-2 border-white flex items-center justify-center text-2xl shrink-0 shadow-xs">
                    {act.emoji}
                  </div>
                  <span className="text-[11px] font-display font-bold px-2.5 py-1 rounded-xl bg-white/85 text-[#475569]">
                    {bestScore !== null ? `Best ${bestScore}%` : `#${idx + 1} of 20`}
                  </span>
                </div>
                <div className="space-y-1">
                  <h2 className="font-display font-bold text-base text-[#1E293B] leading-snug">
                    {act.title}
                  </h2>
                  <p className="text-xs text-[#475569]">{act.subtitle}</p>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    );
  }

  if (finished) {
    const totalQ = Math.max(1, correctCount + wrongCount);
    const totalAtt = Math.max(totalQ, attemptsCount);
    const scorePct = Math.round((correctCount / totalQ) * 100);
    const starsEarned = Math.max(8, Math.round((scorePct / 100) * 18));
    const coinsEarned = Math.max(15, Math.round((scorePct / 100) * 36));
    const durationSec = Math.max(1, Math.round((finalDurationMs || 1500) / 1000));

    return (
      <div className="max-w-2xl mx-auto px-4 py-10">
        <motion.div
          initial={{ scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className={`game-card rounded-[2.5rem] border-4 border-white p-7 sm:p-10 text-center space-y-6 ${activeDef.cardBg}`}
        >
          <div className="w-24 h-24 rounded-3xl bg-white mx-auto flex items-center justify-center text-5xl shadow-md">
            {activeDef.emoji}
          </div>
          <div className="space-y-1">
            <h1 className="font-display font-bold text-3xl text-[#1E293B]">
              {activeDef.title} Complete!
            </h1>
            <p className="text-sm text-[#475569]">
              {child.name} ({child.studentCode}) · Age {child.age} (Level {ageGroup})
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="rounded-2xl bg-white/95 p-3.5 border-2 border-[#CBD5E1]">
              <p className="text-[11px] font-bold text-[#475569]">Score</p>
              <p className="font-display font-bold text-2xl text-[#1E293B] tabular-nums">{scorePct}%</p>
            </div>
            <div className="rounded-2xl bg-white/95 p-3.5 border-2 border-[#A7F3D0]">
              <p className="text-[11px] font-bold text-[#065F46]">Correct / Missed</p>
              <p className="font-display font-bold text-2xl text-[#1E293B] tabular-nums">
                {correctCount}/{wrongCount}
              </p>
            </div>
            <div className="rounded-2xl bg-white/95 p-3.5 border-2 border-[#C4B5FD]">
              <p className="text-[11px] font-bold text-[#5B21B6]">Attempts · Time</p>
              <p className="font-display font-bold text-lg text-[#1E293B] tabular-nums">
                {totalAtt} · {durationSec}s
              </p>
            </div>
            <div className="rounded-2xl bg-white/95 p-3.5 border-2 border-[#FCD34D]">
              <p className="text-[11px] font-bold text-[#92400E]">Rewards</p>
              <p className="font-display font-bold text-lg text-[#1E293B] inline-flex items-center gap-1">
                <GameStarToken className="w-4 h-4" />+{starsEarned}{' '}
                <GameCoinToken className="w-4 h-4" />+{coinsEarned}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white/90 border border-[#CBD5E1] p-3.5 text-xs text-[#334155]">
            <strong className="font-display font-bold">Skills Practiced:</strong>{' '}
            {activeDef.skillsPracticed.join(' · ')}
          </div>

          {saveError && (
            <div className="rounded-2xl bg-[#FFE4E6] border border-[#FDA4AF] px-4 py-2.5 text-xs font-bold text-[#9F1239]">
              {saveError}
            </div>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="btn-tactile w-full py-4 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] text-white font-display font-bold text-xl border-b-[5px] border-[#065F46] cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving Activity Progress...' : 'Collect Rewards & Return to Activities'}
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setActiveDef(null)}
          className="btn-tactile inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/90 border border-[#CBD5E1] text-sm font-display font-bold text-[#475569] hover:text-[#1E293B] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>All 20 Activities</span>
        </button>

        <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#CBD5E1] text-xs font-display font-bold text-[#334155]">
          <Clock className="w-4 h-4 text-[#0284C7]" />
          <span>
            Ages {ageGroup} · {elapsedSec}s
          </span>
        </div>
      </div>

      <div className={`game-card rounded-[2.25rem] border-3 border-white p-6 sm:p-8 space-y-6 ${activeDef.cardBg}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-4xl">{activeDef.emoji}</span>
            <div>
              <h1 className="font-display font-bold text-2xl text-[#1E293B]">{activeDef.title}</h1>
              <p className="text-xs text-[#475569]">{activeDef.skillsPracticed.join(' · ')}</p>
            </div>
          </div>
          <Sparkles className="w-6 h-6 text-[#D97706]" />
        </div>

        {/* 1. Quiz-backed activities (12 activities) */}
        {isQuizActivity(activeDef.type) && (() => {
          const questions = QUIZ_ACTIVITY_BANK[activeDef.type][ageGroup];
          const q = questions[roundIdx];
          return (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-xs font-bold text-[#64748B]">
                    Question {roundIdx + 1} of {questions.length}
                  </span>
                  <h2 className="font-display font-bold text-xl sm:text-2xl text-[#1E293B]">
                    {q.prompt}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => speakText(q.spoken)}
                  className="btn-tactile px-4 py-2.5 rounded-2xl bg-white border border-[#CBD5E1] inline-flex items-center gap-2 text-xs font-bold shrink-0 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4 text-[#0284C7]" />
                  <span>Listen</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {q.options.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    disabled={Boolean(feedback)}
                    onClick={() => {
                      const nextAtt = attemptsCount + 1;
                      setAttemptsCount(nextAtt);
                      const nextC = opt.correct ? correctCount + 1 : correctCount;
                      const nextW = opt.correct ? wrongCount : wrongCount + 1;
                      if (opt.correct) {
                        playSuccessChime();
                        setCorrectCount(nextC);
                        setFeedback('Great job!');
                      } else {
                        playErrorTone();
                        setWrongCount(nextW);
                        setFeedback('Nice try! Let’s keep going!');
                      }
                      setTimeout(() => {
                        setFeedback(null);
                        if (roundIdx + 1 < questions.length) {
                          setRoundIdx(roundIdx + 1);
                        } else {
                          finishGame(nextC, nextW, nextAtt);
                        }
                      }, 750);
                    }}
                    className="btn-tactile rounded-2xl bg-white border-2 border-white border-b-4 border-b-[#94A3B8] p-4 font-display font-bold text-lg text-[#1E293B] flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {opt.emoji && <span className="text-2xl">{opt.emoji}</span>}
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })()}

        {/* 2. Word-building & Word Puzzles */}
        {(activeDef.type === 'word-building' || activeDef.type === 'puzzles') && (() => {
          const rounds = WORD_BUILD_BY_AGE[activeDef.type as 'word-building' | 'puzzles'][ageGroup];
          const item = rounds[roundIdx];
          return (
            <div className="space-y-5">
              <div className="flex items-center gap-3 bg-white/85 rounded-2xl p-4">
                <span className="text-4xl">{item.emoji}</span>
                <div>
                  <p className="font-display font-bold text-lg text-[#1E293B]">
                    {activeDef.type === 'puzzles' ? 'Unscramble this word:' : 'Build this word:'}
                  </p>
                  <p className="text-sm text-[#475569]">{item.hint}</p>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2.5 min-h-[64px] bg-white rounded-2xl border-2 border-dashed border-[#CBD5E1] p-3">
                {pickedTiles.length === 0 ? (
                  <span className="text-sm text-[#94A3B8]">Tap letter tiles below in order!</span>
                ) : (
                  pickedTiles.map((t) => (
                    <span
                      key={t.id}
                      className="w-12 h-12 rounded-xl bg-[#FEF3C7] border-2 border-[#F59E0B] flex items-center justify-center font-display font-bold text-2xl text-[#1E293B]"
                    >
                      {t.ch}
                    </span>
                  ))
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                {tileChoices.map((t) => {
                  const used = pickedTiles.some((p) => p.id === t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={used}
                      onClick={() => {
                        const nextPicked = [...pickedTiles, t];
                        setPickedTiles(nextPicked);
                        if (nextPicked.length === item.word.length) {
                          const nextAtt = attemptsCount + 1;
                          setAttemptsCount(nextAtt);
                          const built = nextPicked.map((p) => p.ch).join('');
                          const ok = built === item.word;
                          const nextC = ok ? correctCount + 1 : correctCount;
                          const nextW = ok ? wrongCount : wrongCount + 1;
                          if (ok) {
                            playSuccessChime();
                            setCorrectCount(nextC);
                            setFeedback(`You spelled ${item.word}!`);
                          } else {
                            playErrorTone();
                            setWrongCount(nextW);
                            setFeedback(`That spelled ${built}; target was ${item.word}!`);
                          }
                          setTimeout(() => {
                            setFeedback(null);
                            if (roundIdx + 1 < rounds.length) {
                              const nxt = roundIdx + 1;
                              setRoundIdx(nxt);
                              setupWordRound(activeDef.type as 'word-building' | 'puzzles', nxt);
                            } else {
                              finishGame(nextC, nextW, nextAtt);
                            }
                          }, 850);
                        }
                      }}
                      className="btn-tactile w-13 h-13 rounded-2xl bg-white border-2 border-[#FCD34D] border-b-4 border-b-[#D97706] font-display font-bold text-xl text-[#1E293B] cursor-pointer disabled:opacity-35"
                    >
                      {t.ch}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setPickedTiles([])}
                  className="btn-tactile px-4 py-3 rounded-2xl bg-white border border-[#CBD5E1] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          );
        })()}

        {/* 3. Arrange Story Sentences */}
        {activeDef.type === 'story-ordering' && (() => {
          const story = STORY_ORDER_BY_AGE[ageGroup];
          return (
            <div className="space-y-4">
              <p className="font-display font-bold text-lg text-[#1E293B]">
                {story.title}: Tap sentences in order (1 → 2 → 3):
              </p>
              <div className="space-y-2 bg-white/90 rounded-2xl p-4 min-h-[90px]">
                {storyPicked.length === 0 ? (
                  <p className="text-sm text-[#94A3B8]">Tap cards below to build the story...</p>
                ) : (
                  storyPicked.map((line, i) => (
                    <p key={line} className="text-sm font-bold text-[#059669] flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        Step {i + 1}: {line.slice(3)}
                      </span>
                    </p>
                  ))
                )}
              </div>
              <div className="space-y-2.5">
                {storyPool.map((line) => {
                  const used = storyPicked.includes(line);
                  return (
                    <button
                      key={line}
                      type="button"
                      disabled={used}
                      onClick={() => {
                        const nextAtt = attemptsCount + 1;
                        setAttemptsCount(nextAtt);
                        const next = [...storyPicked, line];
                        setStoryPicked(next);
                        if (next.length === story.steps.length) {
                          const matches = next.filter((val, idx) => val === story.steps[idx]).length;
                          finishGame(matches, story.steps.length - matches, nextAtt);
                        }
                      }}
                      className="btn-tactile w-full text-left p-4 rounded-2xl bg-white border-2 border-[#FCD34D] font-semibold text-sm text-[#1E293B] cursor-pointer disabled:opacity-40"
                    >
                      {line.slice(3)}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* 4. Memory Card Matching */}
        {activeDef.type === 'memory-cards' && (
          <div className="space-y-4">
            <p className="font-display font-bold text-lg text-[#1E293B]">
              Flip two cards at a time to match all {deck.length / 2} word pairs!
            </p>
            <div className="grid grid-cols-4 gap-3">
              {deck.map((card) => {
                const revealed = card.matched || flippedIds.includes(card.id);
                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={revealed || flippedIds.length === 2}
                    onClick={() => {
                      const nextFlipped = [...flippedIds, card.id];
                      setFlippedIds(nextFlipped);
                      if (nextFlipped.length === 2) {
                        const nextAtt = attemptsCount + 1;
                        setAttemptsCount(nextAtt);
                        const [aId, bId] = nextFlipped;
                        const cA = deck.find((c) => c.id === aId)!;
                        const cB = deck.find((c) => c.id === bId)!;
                        if (cA.word === cB.word) {
                          playSuccessChime();
                          const nextDeck = deck.map((c) =>
                            c.id === aId || c.id === bId ? { ...c, matched: true } : c
                          );
                          setDeck(nextDeck);
                          setFlippedIds([]);
                          const nextC = correctCount + 1;
                          setCorrectCount(nextC);
                          if (nextDeck.every((c) => c.matched)) {
                            finishGame(nextC, wrongCount, nextAtt);
                          }
                        } else {
                          playErrorTone();
                          setWrongCount((w) => w + 1);
                          setTimeout(() => setFlippedIds([]), 650);
                        }
                      }
                    }}
                    className={`btn-tactile h-20 rounded-2xl font-display font-bold text-base border-2 cursor-pointer ${
                      card.matched
                        ? 'bg-[#D1FAE5] border-[#10B981] text-[#065F46]'
                        : revealed
                          ? 'bg-white border-[#F43F5E] text-[#1E293B]'
                          : 'bg-gradient-to-b from-[#FFE4E6] to-[#FECDD3] border-white text-[#9F1239]'
                    }`}
                  >
                    {revealed ? card.word : '⭐'}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 5. Number & Letter Memory */}
        {activeDef.type === 'number-letter-memory' && (() => {
          const rounds = NUMBER_LETTER_MEMORY_BY_AGE[ageGroup];
          const item = rounds[roundIdx];
          const targetKey = item.code.join('-');
          return (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-display font-bold text-lg text-[#1E293B]">{item.hint}</p>
                <button
                  type="button"
                  onClick={() => setCodeVisible(true)}
                  className="btn-tactile px-3 py-1.5 rounded-xl bg-white border border-[#C4B5FD] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Peek Again</span>
                </button>
              </div>

              <div className="rounded-3xl bg-white border-2 border-[#C4B5FD] p-6 text-center">
                {codeVisible ? (
                  <div className="flex items-center justify-center gap-3">
                    {item.code.map((sym, i) => (
                      <span
                        key={`${sym}-${i}`}
                        className="w-12 h-12 rounded-2xl bg-[#EDE9FE] border-2 border-[#7C3AED] font-display font-bold text-2xl text-[#4C1D95] flex items-center justify-center"
                      >
                        {sym}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="font-display font-bold text-base text-[#6D28D9]">
                    Code hidden! Tap the matching code below:
                  </p>
                )}
              </div>

              {!codeVisible && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {item.choices.map((ch) => {
                    const label = ch.join(' - ');
                    const isMatch = ch.join('-') === targetKey;
                    return (
                      <button
                        key={label}
                        type="button"
                        disabled={Boolean(feedback)}
                        onClick={() => {
                          const nextAtt = attemptsCount + 1;
                          setAttemptsCount(nextAtt);
                          const nextC = isMatch ? correctCount + 1 : correctCount;
                          const nextW = isMatch ? wrongCount : wrongCount + 1;
                          if (isMatch) {
                            playSuccessChime();
                            setCorrectCount(nextC);
                            setFeedback('Awesome memory!');
                          } else {
                            playErrorTone();
                            setWrongCount(nextW);
                            setFeedback(`Target was ${item.code.join(' - ')}`);
                          }
                          setTimeout(() => {
                            setFeedback(null);
                            if (roundIdx + 1 < rounds.length) {
                              setRoundIdx(roundIdx + 1);
                            } else {
                              finishGame(nextC, nextW, nextAtt);
                            }
                          }, 800);
                        }}
                        className="btn-tactile py-4 px-3 rounded-2xl bg-white border-2 border-[#C4B5FD] border-b-4 border-b-[#7C3AED] font-display font-bold text-lg text-[#1E293B] cursor-pointer"
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {/* 6. Find the Different Letter */}
        {activeDef.type === 'find-different-letter' && (() => {
          const rounds = FIND_DIFFERENT_LETTER_BY_AGE[ageGroup];
          const item = rounds[roundIdx];
          return (
            <div className="space-y-4">
              <p className="font-display font-bold text-xl text-[#1E293B]">
                Tap the ONE letter that is different from &ldquo;{item.majorityChar}&rdquo;!
              </p>
              <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
                {item.grid.map((ch, idx) => (
                  <button
                    key={`${ch}-${idx}`}
                    type="button"
                    disabled={Boolean(feedback)}
                    onClick={() => {
                      const nextAtt = attemptsCount + 1;
                      setAttemptsCount(nextAtt);
                      const ok = ch === item.targetChar;
                      const nextC = ok ? correctCount + 1 : correctCount;
                      const nextW = ok ? wrongCount : wrongCount + 1;
                      if (ok) {
                        playSuccessChime();
                        setCorrectCount(nextC);
                        setFeedback(`Sharp eyes! You spotted "${item.targetChar}"!`);
                      } else {
                        playErrorTone();
                        setWrongCount(nextW);
                        setFeedback(`That was "${ch}". Look closely for "${item.targetChar}".`);
                      }
                      setTimeout(() => {
                        setFeedback(null);
                        if (roundIdx + 1 < rounds.length) {
                          setRoundIdx(roundIdx + 1);
                        } else {
                          finishGame(nextC, nextW, nextAtt);
                        }
                      }, 800);
                    }}
                    className="btn-tactile h-20 rounded-2xl bg-white border-2 border-[#FDA4AF] border-b-4 border-b-[#E11D48] font-display font-bold text-4xl text-[#1E293B] cursor-pointer"
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>
          );
        })()}

        {/* 7. Timed Rapid Naming */}
        {activeDef.type === 'rapid-naming' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-2xl text-[#1E293B]">
                Quick! Tap: <span className="text-[#0284C7]">{RAN_TARGETS_BY_AGE[ranStep].target}</span>
              </h2>
              <span className="font-mono text-xs font-bold px-3 py-1 rounded-xl bg-white border border-[#7DD3FC] text-[#0369A1]">
                Round {ranStep + 1}/{RAN_TARGETS_BY_AGE.length}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {RAN_TARGETS_BY_AGE[ranStep].choices.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  onClick={() => {
                    const nextAtt = attemptsCount + 1;
                    setAttemptsCount(nextAtt);
                    const ok = choice === RAN_TARGETS_BY_AGE[ranStep].target;
                    const nextC = ok ? correctCount + 1 : correctCount;
                    const nextW = ok ? wrongCount : wrongCount + 1;
                    if (ok) {
                      playSuccessChime();
                      setCorrectCount(nextC);
                    } else {
                      playErrorTone();
                      setWrongCount(nextW);
                    }
                    if (ranStep + 1 < RAN_TARGETS_BY_AGE.length) {
                      setRanStep(ranStep + 1);
                    } else {
                      finishGame(nextC, nextW, nextAtt);
                    }
                  }}
                  className="btn-tactile p-5 rounded-2xl bg-white border-2 border-[#7DD3FC] font-display font-bold text-lg text-[#1E293B] cursor-pointer"
                >
                  {choice}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 8. Handwriting Tracing Activity */}
        {activeDef.type === 'handwriting-tracing' && (() => {
          const targets = TRACE_TARGETS_BY_AGE[ageGroup];
          const target = targets[roundIdx];
          const getTracePos = (e: PointerEvent<HTMLCanvasElement>) => {
            const canvas = traceCanvasRef.current;
            if (!canvas) return { x: 0, y: 0 };
            const rect = canvas.getBoundingClientRect();
            return {
              x: ((e.clientX - rect.left) * canvas.width) / rect.width,
              y: ((e.clientY - rect.top) * canvas.height) / rect.height,
            };
          };
          return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display font-bold text-lg text-[#1E293B]">
                  Trace &ldquo;{target}&rdquo; ({roundIdx + 1}/{targets.length})
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('quest-handwriting')}
                  className="btn-tactile inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#FDA4AF] text-xs font-display font-bold text-[#9F1239] cursor-pointer"
                >
                  <PenTool className="w-3.5 h-3.5" />
                  <span>Open Full Handwriting Upload &amp; Analysis</span>
                </button>
              </div>

              <div className="p-2.5 rounded-3xl bg-[#FDE68A] border-2 border-[#F59E0B]">
                <canvas
                  ref={traceCanvasRef}
                  width={480}
                  height={220}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    traceDrawingRef.current = true;
                    setTraceHasInk(true);
                    const p = getTracePos(e);
                    const ctx = traceCanvasRef.current?.getContext('2d');
                    if (ctx) {
                      ctx.strokeStyle = '#E11D48';
                      ctx.lineWidth = 10;
                      ctx.lineCap = 'round';
                      ctx.beginPath();
                      ctx.moveTo(p.x, p.y);
                    }
                  }}
                  onPointerMove={(e) => {
                    if (!traceDrawingRef.current) return;
                    const p = getTracePos(e);
                    const ctx = traceCanvasRef.current?.getContext('2d');
                    if (ctx) {
                      ctx.lineTo(p.x, p.y);
                      ctx.stroke();
                    }
                  }}
                  onPointerUp={() => {
                    traceDrawingRef.current = false;
                  }}
                  className="w-full h-auto rounded-2xl bg-[#FFFDF9] touch-none cursor-crosshair"
                />
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setTraceHasInk(false);
                    drawTraceGuide(target);
                  }}
                  className="btn-tactile px-4 py-3 rounded-2xl bg-white border border-[#CBD5E1] text-sm font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Eraser className="w-4 h-4" />
                  <span>Clear</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!traceHasInk) {
                      setFeedback('Trace the letter on the canvas first!');
                      return;
                    }
                    playSuccessChime();
                    const nextAtt = attemptsCount + 1;
                    const nextC = correctCount + 1;
                    setAttemptsCount(nextAtt);
                    setCorrectCount(nextC);
                    setFeedback(null);
                    if (roundIdx + 1 < targets.length) {
                      setRoundIdx(roundIdx + 1);
                    } else {
                      finishGame(nextC, wrongCount, nextAtt);
                    }
                  }}
                  className="btn-tactile flex-1 py-3 rounded-2xl bg-gradient-to-b from-[#F43F5E] to-[#E11D48] text-white font-display font-bold text-base border-b-4 border-[#9F1239] cursor-pointer"
                >
                  {roundIdx + 1 < targets.length ? 'Save Trace & Next →' : 'Complete Tracing!'}
                </button>
              </div>
            </div>
          );
        })()}

        {feedback && (
          <div className="rounded-2xl bg-white/95 border-2 border-[#FCD34D] px-4 py-3 text-sm font-display font-bold text-[#1E293B]">
            {feedback}
          </div>
        )}
      </div>
    </div>
  );
}
