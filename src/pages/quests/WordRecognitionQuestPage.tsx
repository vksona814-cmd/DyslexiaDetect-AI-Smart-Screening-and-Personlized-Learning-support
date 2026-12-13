import { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, CheckCircle2, HelpCircle, Volume2 } from 'lucide-react';
import { RECOGNITION_ROUNDS } from '../../data/sampleData';
import {
  playGentleTryAgain,
  playQuestFanfare,
  playSuccessChime,
  speakText,
} from '../../utils/soundEffects';
import { GameCoinToken, GameStarToken } from '../../components/GameIcons';

interface WordRecognitionQuestPageProps {
  onBack: () => void;
  onComplete: (
    scorePct: number,
    starsEarned: number,
    coinsEarned: number,
    avgResponseMs: number,
    errorPatterns: string[]
  ) => void;
}

const STONE_COLORS = [
  'bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7] border-[#FCD34D] border-b-[#D97706]',
  'bg-gradient-to-b from-[#ECFDF5] to-[#D1FAE5] border-[#6EE7B7] border-b-[#059669]',
  'bg-gradient-to-b from-[#F5F3FF] to-[#EDE9FE] border-[#C4B5FD] border-b-[#7C3AED]',
  'bg-gradient-to-b from-[#FFF1F2] to-[#FFE4E6] border-[#FDA4AF] border-b-[#E11D48]',
];

export function WordRecognitionQuestPage({
  onBack,
  onComplete,
}: WordRecognitionQuestPageProps) {
  const [roundIdx, setRoundIdx] = useState(0);
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<'none' | 'correct' | 'wrong'>('none');
  const [correctCount, setCorrectCount] = useState(0);
  const [showClue, setShowClue] = useState(false);
  const [finished, setFinished] = useState(false);

  const startRef = useRef<number>(Date.now());
  const timesRef = useRef<number[]>([]);
  const mirrorErrorsRef = useRef<string[]>([]);

  const round = RECOGNITION_ROUNDS[roundIdx];
  const total = RECOGNITION_ROUNDS.length;

  const handlePick = (choice: string) => {
    if (feedback === 'correct') return;
    setSelectedWord(choice);
    const elapsed = Date.now() - startRef.current;

    if (choice === round.target) {
      playSuccessChime();
      timesRef.current.push(elapsed);
      setCorrectCount((prev) => prev + 1);
      setFeedback('correct');
    } else {
      playGentleTryAgain();
      mirrorErrorsRef.current.push(`expected-${round.target}-picked-${choice}`);
      setFeedback('wrong');
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 < total) {
      setRoundIdx((prev) => prev + 1);
      setSelectedWord(null);
      setFeedback('none');
      setShowClue(false);
      startRef.current = Date.now();
    } else {
      playQuestFanfare();
      setFinished(true);
    }
  };

  const scorePct = Math.max(45, Math.round((correctCount / total) * 100));
  const starsEarned = Math.max(8, correctCount * 3 + 2);
  const coinsEarned = Math.max(20, correctCount * 7);
  const avgMs =
    timesRef.current.length > 0
      ? Math.round(timesRef.current.reduce((a, b) => a + b, 0) / timesRef.current.length)
      : 2100;

  if (finished) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <motion.div
          initial={{ scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="game-card rounded-[2.5rem] bg-gradient-to-b from-[#F0F9FF] to-[#E0F2FE] border-4 border-white p-8 sm:p-10 text-center space-y-6"
        >
          <div className="w-24 h-24 rounded-3xl bg-white mx-auto flex items-center justify-center text-5xl shadow-md">
            🦊
          </div>
          <h1 className="font-display font-bold text-3xl sm:text-4xl text-[#1E293B]">
            Fox’s Letter Bridge Crossed!
          </h1>
          <p className="text-[#334155] text-base sm:text-lg">
            Awesome eagle eyes! You spotted tricky mirror letters and helped Felix cross the river.
          </p>

          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white/90 border-2 border-[#7DD3FC] p-4">
              <p className="text-xs font-bold text-[#0369A1]">Accuracy</p>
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
              onComplete(scorePct, starsEarned, coinsEarned, avgMs, mirrorErrorsRef.current)
            }
            className="btn-tactile w-full py-4 rounded-2xl bg-gradient-to-b from-[#38BDF8] to-[#0284C7] text-white font-display font-bold text-xl border-b-[5px] border-[#075985] cursor-pointer"
          >
            Claim Rewards &amp; Continue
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
          className="btn-tactile inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/90 border border-[#7DD3FC] text-sm font-display font-bold text-[#475569] hover:text-[#1E293B] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Adventure Map</span>
        </button>

        <span className="font-display font-bold text-sm px-4 py-1.5 rounded-xl bg-[#E0F2FE] border border-[#7DD3FC] text-[#0369A1] tabular-nums">
          Bridge Stone {roundIdx + 1} of {total}
        </span>
      </div>

      <div className="w-full h-4 rounded-full bg-white border-2 border-[#7DD3FC] overflow-hidden p-0.5">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#0284C7] transition-all duration-300"
          style={{ width: `${((roundIdx + 1) / total) * 100}%` }}
        />
      </div>

      {/* River Arena Game Board */}
      <div className="game-card rounded-[2.25rem] bg-gradient-to-b from-[#E0F2FE] via-[#BAE6FD]/60 to-[#7DD3FC]/40 border-3 border-white p-6 sm:p-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="w-15 h-15 rounded-2xl bg-white flex items-center justify-center text-3xl shadow-sm">
              🦊
            </span>
            <div>
              <p className="text-xs font-bold text-[#0369A1]">
                Fox’s Letter Bridge · Word &amp; Letter Recognition
              </p>
              <h1 className="font-display font-bold text-3xl sm:text-4xl text-[#1E293B]">
                Tap the tile for “<span className="text-[#0284C7]">{round.target}</span>”
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => speakText(round.spokenPrompt)}
            className="btn-tactile inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-b from-[#38BDF8] to-[#0284C7] text-white font-display font-bold text-sm border-b-4 border-[#075985] shrink-0 cursor-pointer"
          >
            <Volume2 className="w-5 h-5" />
            <span>Hear Target</span>
          </button>
        </div>

        {/* Stepping Stone Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-5">
          {round.options.map((choice, idx) => {
            const isSelected = selectedWord === choice;
            let tileStyle = STONE_COLORS[idx % STONE_COLORS.length];
            if (isSelected && feedback === 'correct') {
              tileStyle =
                'bg-gradient-to-b from-[#D1FAE5] to-[#A7F3D0] border-[#059669] border-b-[#065F46] ring-4 ring-[#6EE7B7]';
            } else if (isSelected && feedback === 'wrong') {
              tileStyle =
                'bg-gradient-to-b from-[#FFE4E6] to-[#FECDD3] border-[#E11D48] border-b-[#9F1239]';
            }

            return (
              <motion.button
                key={choice}
                type="button"
                whileHover={{ scale: 1.04, y: -3 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => handlePick(choice)}
                className={`btn-tactile py-9 px-4 rounded-3xl border-3 border-b-[6px] font-display font-bold text-4xl sm:text-5xl text-[#1E293B] cursor-pointer ${tileStyle}`}
              >
                {choice}
              </motion.button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 bg-white/75 rounded-2xl px-5 py-4">
          <button
            type="button"
            onClick={() => setShowClue((prev) => !prev)}
            className="inline-flex items-center gap-2 text-sm font-display font-bold text-[#6D28D9] hover:underline cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
            <span>{showClue ? round.clue : 'Show Felix’s Shape Clue'}</span>
          </button>

          {feedback === 'correct' && (
            <button
              type="button"
              onClick={handleNext}
              className="btn-tactile inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-2xl bg-gradient-to-b from-[#38BDF8] to-[#0284C7] text-white font-display font-bold text-lg border-b-[5px] border-[#075985] cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>{roundIdx + 1 < total ? 'Hop Next Stone' : 'Cross the Bridge!'}</span>
            </button>
          )}

          {feedback === 'wrong' && (
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold text-[#9F1239]">
                Check which side the circle faces!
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
