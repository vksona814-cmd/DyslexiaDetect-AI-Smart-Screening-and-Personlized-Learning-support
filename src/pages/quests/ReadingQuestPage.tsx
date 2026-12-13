import { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, CheckCircle2, HelpCircle, Volume2 } from 'lucide-react';
import { ASSET_PATHS, READING_QUEST_QUESTIONS } from '../../data/sampleData';
import {
  playGentleTryAgain,
  playQuestFanfare,
  playSuccessChime,
  speakText,
} from '../../utils/soundEffects';
import { GameCoinToken, GameStarToken } from '../../components/GameIcons';
import { MascotImage } from '../../components/MascotImage';

interface ReadingQuestPageProps {
  onBack: () => void;
  onComplete: (
    scorePct: number,
    starsEarned: number,
    coinsEarned: number,
    avgResponseMs: number,
    errorPatterns: string[]
  ) => void;
}

const OPTION_PALETTES = [
  'bg-gradient-to-b from-[#F0F9FF] to-[#E0F2FE] border-[#7DD3FC] border-b-[#0284C7]',
  'bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7] border-[#FCD34D] border-b-[#D97706]',
  'bg-gradient-to-b from-[#F5F3FF] to-[#EDE9FE] border-[#C4B5FD] border-b-[#7C3AED]',
  'bg-gradient-to-b from-[#FFF1F2] to-[#FFE4E6] border-[#FDA4AF] border-b-[#E11D48]',
];

export function ReadingQuestPage({ onBack, onComplete }: ReadingQuestPageProps) {
  const [index, setIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<'none' | 'correct' | 'wrong'>('none');
  const [finished, setFinished] = useState(false);
  const questionStartRef = useRef<number>(Date.now());
  const responseTimesRef = useRef<number[]>([]);
  const errorPatternsRef = useRef<string[]>([]);

  const question = READING_QUEST_QUESTIONS[index];
  const total = READING_QUEST_QUESTIONS.length;

  const handleSelectOption = (optionId: string, isCorrect: boolean, text: string) => {
    if (feedback === 'correct') return;
    setSelectedId(optionId);
    const elapsed = Date.now() - questionStartRef.current;

    if (isCorrect) {
      playSuccessChime();
      responseTimesRef.current.push(elapsed);
      setCorrectCount((prev) => prev + 1);
      setFeedback('correct');
    } else {
      playGentleTryAgain();
      errorPatternsRef.current.push(`reading-${question.id}-picked-${text}`);
      setFeedback('wrong');
    }
  };

  const handleNext = () => {
    if (index + 1 < total) {
      setIndex((prev) => prev + 1);
      setSelectedId(null);
      setFeedback('none');
      setShowHint(false);
      questionStartRef.current = Date.now();
    } else {
      playQuestFanfare();
      setFinished(true);
    }
  };

  const scorePct = Math.max(50, Math.round((correctCount / total) * 100));
  const starsEarned = Math.max(8, correctCount * 4);
  const coinsEarned = Math.max(15, correctCount * 7);
  const avgMs =
    responseTimesRef.current.length > 0
      ? Math.round(
          responseTimesRef.current.reduce((a, b) => a + b, 0) / responseTimesRef.current.length
        )
      : 2200;

  if (finished) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <motion.div
          initial={{ scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="game-card rounded-[2.5rem] bg-gradient-to-b from-[#ECFDF5] to-[#D1FAE5] border-4 border-white p-8 sm:p-10 text-center space-y-6"
        >
          <div className="w-24 h-24 rounded-3xl bg-white mx-auto flex items-center justify-center text-5xl shadow-md">
            🦉
          </div>
          <h1 className="font-display font-bold text-3xl sm:text-4xl text-[#1E293B]">
            Owl’s Sound Woods Complete!
          </h1>
          <p className="text-[#334155] text-base sm:text-lg">
            Amazing listening and reading! Ollie the Owl unlocked your Sound Seeker rewards.
          </p>

          <div className="grid grid-cols-3 gap-4 pt-2">
            <div className="rounded-2xl bg-white/90 border-2 border-[#6EE7B7] p-4">
              <p className="text-xs font-bold text-[#065F46]">Score</p>
              <p className="font-display font-bold text-3xl text-[#1E293B] tabular-nums">{scorePct}%</p>
            </div>
            <div className="rounded-2xl bg-white/90 border-2 border-[#FCD34D] p-4 flex flex-col items-center">
              <p className="text-xs font-bold text-[#92400E]">Stars</p>
              <p className="font-display font-bold text-3xl text-[#1E293B] tabular-nums inline-flex items-center gap-1">
                <GameStarToken className="w-6 h-6" />+{starsEarned}
              </p>
            </div>
            <div className="rounded-2xl bg-white/90 border-2 border-[#FDBA74] p-4 flex flex-col items-center">
              <p className="text-xs font-bold text-[#9A3412]">Coins</p>
              <p className="font-display font-bold text-3xl text-[#1E293B] tabular-nums inline-flex items-center gap-1">
                <GameCoinToken className="w-6 h-6" />+{coinsEarned}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onComplete(scorePct, starsEarned, coinsEarned, avgMs, errorPatternsRef.current)
            }
            className="btn-tactile w-full py-4 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] text-white font-display font-bold text-xl border-b-[5px] border-[#065F46] cursor-pointer"
          >
            Collect Rewards &amp; Return to Map
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="btn-tactile inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/90 border border-[#A7F3D0] text-sm font-display font-bold text-[#475569] hover:text-[#1E293B] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Adventure Map</span>
        </button>

        <span className="font-display font-bold text-sm px-4 py-1.5 rounded-xl bg-[#D1FAE5] border border-[#6EE7B7] text-[#065F46] tabular-nums">
          Quest Step {index + 1} of {total}
        </span>
      </div>

      {/* Illustrated Woodlands Banner */}
      <div className="game-card relative rounded-[2rem] overflow-hidden border-3 border-white h-36 sm:h-44 bg-[#D1FAE5]">
        <MascotImage
          src={ASSET_PATHS.soundWoods}
          alt="Owl perched in enchanted woodland clearing"
          fallbackTitle="Owl’s Sound Woods"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#064E3B]/75 via-[#064E3B]/35 to-transparent flex items-center px-6 sm:px-8">
          <div className="text-white space-y-1">
            <p className="text-xs font-bold text-[#A7F3D0]">Owl’s Sound Woods · Reading Quest</p>
            <h1 className="font-display font-bold text-2xl sm:text-3xl">
              Match the Woodland Sounds!
            </h1>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-4 rounded-full bg-white border-2 border-[#A7F3D0] overflow-hidden p-0.5">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#34D399] to-[#059669] transition-all duration-300"
          style={{ width: `${((index + 1) / total) * 100}%` }}
        />
      </div>

      <div className="game-card rounded-[2.25rem] bg-gradient-to-b from-[#FFFDF7] to-[#ECFDF5]/60 border-3 border-white p-6 sm:p-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#1E293B]">
            {question.prompt}
          </h2>

          <button
            type="button"
            onClick={() => speakText(question.spokenText)}
            className="btn-tactile inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-b from-[#38BDF8] to-[#0284C7] text-white font-display font-bold text-sm border-b-4 border-[#075985] shrink-0 cursor-pointer"
          >
            <Volume2 className="w-5 h-5" />
            <span>Listen</span>
          </button>
        </div>

        {/* Colorful Candy-Game Option Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {question.options.map((opt, idx) => {
            const isPicked = selectedId === opt.id;
            let styleClass = OPTION_PALETTES[idx % OPTION_PALETTES.length];
            if (isPicked && feedback === 'correct') {
              styleClass =
                'bg-gradient-to-b from-[#D1FAE5] to-[#A7F3D0] border-[#059669] border-b-[#065F46] ring-4 ring-[#6EE7B7]';
            } else if (isPicked && feedback === 'wrong') {
              styleClass =
                'bg-gradient-to-b from-[#FFE4E6] to-[#FECDD3] border-[#E11D48] border-b-[#9F1239]';
            }

            return (
              <motion.button
                key={opt.id}
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => handleSelectOption(opt.id, opt.isCorrect, opt.text)}
                className={`btn-tactile p-5 rounded-3xl border-2 border-b-[5px] flex items-center gap-4 text-left cursor-pointer ${styleClass}`}
              >
                <span className="w-14 h-14 rounded-2xl bg-white flex items-center justify-center text-3xl shadow-xs shrink-0">
                  {opt.emoji}
                </span>
                <span className="font-display font-bold text-2xl sm:text-3xl text-[#1E293B]">
                  {opt.text}
                </span>
              </motion.button>
            );
          })}
        </div>

        {/* Hint & Next Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <button
            type="button"
            onClick={() => setShowHint((prev) => !prev)}
            className="inline-flex items-center gap-2 text-sm font-display font-bold text-[#6D28D9] hover:underline cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
            <span>{showHint ? question.hint : 'Ask Ollie for a clue'}</span>
          </button>

          {feedback === 'correct' && (
            <button
              type="button"
              onClick={handleNext}
              className="btn-tactile inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] text-white font-display font-bold text-lg border-b-[5px] border-[#065F46] cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>{index + 1 < total ? 'Next Question' : 'Finish Quest!'}</span>
            </button>
          )}

          {feedback === 'wrong' && (
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold text-[#9F1239]">
                Try another card or peek at Ollie’s clue!
              </span>
              <button
                type="button"
                onClick={handleNext}
                className="btn-tactile px-4 py-2 rounded-xl bg-white border border-[#CBD5E1] text-sm font-bold text-[#334155] cursor-pointer"
              >
                Skip
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
