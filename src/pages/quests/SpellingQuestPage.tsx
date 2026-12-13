import { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, CheckCircle2, RotateCcw, Volume2 } from 'lucide-react';
import { ASSET_PATHS, SPELLING_PUZZLES } from '../../data/sampleData';
import {
  playGentleTryAgain,
  playQuestFanfare,
  playSuccessChime,
  speakText,
} from '../../utils/soundEffects';
import { GameCoinToken, GameStarToken } from '../../components/GameIcons';
import { MascotImage } from '../../components/MascotImage';

interface SpellingQuestPageProps {
  onBack: () => void;
  onComplete: (
    scorePct: number,
    starsEarned: number,
    coinsEarned: number,
    avgResponseMs: number,
    errorPatterns: string[]
  ) => void;
}

export function SpellingQuestPage({ onBack, onComplete }: SpellingQuestPageProps) {
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [chosenIndices, setChosenIndices] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<'none' | 'correct' | 'wrong'>('none');
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);

  const startRef = useRef<number>(Date.now());
  const timesRef = useRef<number[]>([]);
  const errorPatternsRef = useRef<string[]>([]);

  const puzzle = SPELLING_PUZZLES[puzzleIdx];
  const total = SPELLING_PUZZLES.length;

  const scrambledTiles = useMemo(() => {
    const combined = [...puzzle.word.split(''), ...puzzle.extraLetters];
    return combined
      .map((letter, idx) => ({
        letter,
        sortKey: ((idx * 7 + puzzleIdx * 3) % 11) + letter.charCodeAt(0) * 0.01,
      }))
      .sort((a, b) => a.sortKey - b.sortKey)
      .map((entry) => entry.letter);
  }, [puzzle, puzzleIdx]);

  const builtWord = chosenIndices.map((idx) => scrambledTiles[idx]).join('');

  const handleTapTile = (tileIndex: number) => {
    if (feedback === 'correct' || chosenIndices.includes(tileIndex)) return;
    if (chosenIndices.length >= puzzle.word.length) return;
    setFeedback('none');
    setChosenIndices((prev) => [...prev, tileIndex]);
  };

  const handleCheckWord = () => {
    if (builtWord.length < puzzle.word.length) return;
    const elapsed = Date.now() - startRef.current;

    if (builtWord === puzzle.word) {
      playSuccessChime();
      timesRef.current.push(elapsed);
      setCorrectCount((prev) => prev + 1);
      setFeedback('correct');
    } else {
      playGentleTryAgain();
      errorPatternsRef.current.push(`target-${puzzle.word}-spelled-${builtWord}`);
      setFeedback('wrong');
    }
  };

  const handleClear = () => {
    setChosenIndices([]);
    setFeedback('none');
  };

  const handleNext = () => {
    if (puzzleIdx + 1 < total) {
      setPuzzleIdx((prev) => prev + 1);
      setChosenIndices([]);
      setFeedback('none');
      startRef.current = Date.now();
    } else {
      playQuestFanfare();
      setFinished(true);
    }
  };

  const scorePct = Math.max(50, Math.round((correctCount / total) * 100));
  const starsEarned = Math.max(8, correctCount * 4);
  const coinsEarned = Math.max(20, correctCount * 8);
  const avgMs =
    timesRef.current.length > 0
      ? Math.round(timesRef.current.reduce((a, b) => a + b, 0) / timesRef.current.length)
      : 3200;

  if (finished) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <motion.div
          initial={{ scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="game-card rounded-[2.5rem] bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7] border-4 border-white p-8 sm:p-10 text-center space-y-6"
        >
          <div className="w-24 h-24 rounded-3xl bg-white mx-auto flex items-center justify-center text-5xl shadow-md">
            🐰
          </div>
          <h1 className="font-display font-bold text-3xl sm:text-4xl text-[#1E293B]">
            Bunny’s Spell Meadow Complete!
          </h1>
          <p className="text-[#334155] text-base sm:text-lg">
            Fantastic spelling! You snapped every wooden letter block together like a champion.
          </p>

          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white/90 border-2 border-[#FCD34D] p-4">
              <p className="text-xs font-bold text-[#92400E]">Score</p>
              <p className="font-display font-bold text-3xl text-[#1E293B] tabular-nums">{scorePct}%</p>
            </div>
            <div className="rounded-2xl bg-white/90 border-2 border-[#6EE7B7] p-4 flex flex-col items-center">
              <p className="text-xs font-bold text-[#065F46]">Stars</p>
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
            className="btn-tactile w-full py-4 rounded-2xl bg-gradient-to-b from-[#F59E0B] to-[#D97706] text-white font-display font-bold text-xl border-b-[5px] border-[#92400E] cursor-pointer"
          >
            Save Rewards &amp; Return to Map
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
          className="btn-tactile inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/90 border border-[#FCD34D] text-sm font-display font-bold text-[#475569] hover:text-[#1E293B] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Adventure Map</span>
        </button>

        <span className="font-display font-bold text-sm px-4 py-1.5 rounded-xl bg-[#FEF3C7] border border-[#FCD34D] text-[#92400E] tabular-nums">
          Word {puzzleIdx + 1} of {total}
        </span>
      </div>

      {/* Bunny Meadow Scene Banner */}
      <div className="game-card relative rounded-[2rem] overflow-hidden border-3 border-white h-36 sm:h-44 bg-[#FEF3C7]">
        <MascotImage
          src={ASSET_PATHS.spellMeadow}
          alt="Bunny in sunny wildflower meadow with letter blocks"
          fallbackTitle="Bunny’s Spell Meadow"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#78350F]/75 via-[#78350F]/30 to-transparent flex items-center px-6 sm:px-8">
          <div className="text-white space-y-1">
            <p className="text-xs font-bold text-[#FDE68A]">Bunny’s Spell Meadow · Word Builder</p>
            <h1 className="font-display font-bold text-2xl sm:text-3xl">
              Snap Letter Blocks Together!
            </h1>
          </div>
        </div>
      </div>

      <div className="w-full h-4 rounded-full bg-white border-2 border-[#FCD34D] overflow-hidden p-0.5">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#FBBF24] to-[#D97706] transition-all duration-300"
          style={{ width: `${((puzzleIdx + 1) / total) * 100}%` }}
        />
      </div>

      <div className="game-card rounded-[2.25rem] bg-gradient-to-b from-[#FFFDF7] to-[#FEF3C7]/60 border-3 border-white p-6 sm:p-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-18 h-18 rounded-3xl bg-[#FEF3C7] border-2 border-white shadow-sm flex items-center justify-center text-4xl">
              {puzzle.emoji}
            </div>
            <div>
              <p className="text-xs font-bold text-[#D97706]">Picture Clue</p>
              <h2 className="font-display font-bold text-2xl text-[#1E293B]">{puzzle.clue}</h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => speakText(`Spell the word ${puzzle.word.toLowerCase()}. ${puzzle.clue}`)}
            className="btn-tactile inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-b from-[#FBBF24] to-[#D97706] text-white font-display font-bold text-sm border-b-4 border-[#92400E] shrink-0 cursor-pointer"
          >
            <Volume2 className="w-5 h-5" />
            <span>Hear Word</span>
          </button>
        </div>

        {/* Answer Slots */}
        <div className="flex items-center justify-center gap-3 flex-wrap">
          {puzzle.word.split('').map((_, slotIdx) => {
            const tileIdx = chosenIndices[slotIdx];
            const char = tileIdx !== undefined ? scrambledTiles[tileIdx] : '';
            return (
              <div
                key={slotIdx}
                className={`w-18 h-18 sm:w-22 sm:h-22 rounded-3xl border-3 flex items-center justify-center font-display font-bold text-3xl sm:text-4xl transition-colors shadow-inner ${
                  feedback === 'correct'
                    ? 'bg-[#D1FAE5] border-[#059669] text-[#065F46]'
                    : feedback === 'wrong'
                      ? 'bg-[#FFE4E6] border-[#E11D48] text-[#9F1239]'
                      : char
                        ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#1E293B]'
                        : 'bg-white border-dashed border-[#CBD5E1] text-[#94A3B8]'
                }`}
              >
                {char}
              </div>
            );
          })}
        </div>

        {/* Wooden Letter Blocks */}
        <div className="flex items-center justify-center gap-3.5 flex-wrap">
          {scrambledTiles.map((letter, idx) => {
            const used = chosenIndices.includes(idx);
            return (
              <motion.button
                key={idx}
                type="button"
                whileHover={!used ? { scale: 1.07, y: -3 } : undefined}
                whileTap={!used ? { scale: 0.95 } : undefined}
                disabled={used || feedback === 'correct'}
                onClick={() => handleTapTile(idx)}
                className={`btn-tactile w-16 h-16 sm:w-18 sm:h-18 rounded-2xl font-display font-bold text-2xl sm:text-3xl border-2 border-b-[5px] transition-all ${
                  used
                    ? 'bg-[#F1F5F9] text-[#94A3B8] border-[#E2E8F0] cursor-not-allowed'
                    : 'bg-gradient-to-b from-[#E0F2FE] to-[#BAE6FD] text-[#0369A1] border-white border-b-[#0284C7] cursor-pointer'
                }`}
              >
                {letter}
              </motion.button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <button
            type="button"
            onClick={handleClear}
            className="btn-tactile inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white border border-[#CBD5E1] text-sm font-display font-bold text-[#334155] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Clear Blocks</span>
          </button>

          {feedback === 'correct' ? (
            <button
              type="button"
              onClick={handleNext}
              className="btn-tactile inline-flex items-center gap-2 px-8 py-3.5 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] text-white font-display font-bold text-lg border-b-[5px] border-[#065F46] cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>{puzzleIdx + 1 < total ? 'Next Word' : 'Finish Quest!'}</span>
            </button>
          ) : (
            <div className="flex items-center gap-3">
              {feedback === 'wrong' && (
                <button
                  type="button"
                  onClick={handleNext}
                  className="btn-tactile px-4 py-2.5 rounded-xl bg-white border border-[#CBD5E1] text-sm font-bold text-[#334155] cursor-pointer"
                >
                  Skip Word
                </button>
              )}
              <button
                type="button"
                disabled={builtWord.length < puzzle.word.length}
                onClick={handleCheckWord}
                className="btn-tactile px-8 py-3.5 rounded-2xl bg-gradient-to-b from-[#F59E0B] to-[#D97706] disabled:opacity-45 text-white font-display font-bold text-lg border-b-[5px] border-[#92400E] cursor-pointer"
              >
                Check Spelling
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
