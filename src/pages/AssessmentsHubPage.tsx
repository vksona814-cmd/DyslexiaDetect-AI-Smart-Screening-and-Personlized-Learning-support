import { useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Brain,
  CheckCircle2,
  Clock,
  PenTool,
  ShieldAlert,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { AGE_GROUPED_ASSESSMENTS, SCREENING_SKILLS, ScreeningSkillInfo } from '../data/assessmentBank';
import { getAgeGroupFromAge } from '../services/mlScreeningService';
import {
  AgeGroup,
  AssessmentDomain,
  ChildProfile,
  HandwritingAnalysisRecord,
  QuestionResponseRecord,
  ScreeningSkillId,
} from '../types/app';
import { playErrorTone, playQuestFanfare, playSuccessChime, speakText } from '../utils/soundEffects';
import { GameCoinToken, GameStarToken } from '../components/GameIcons';
import { HandwritingQuestPage } from './quests/HandwritingQuestPage';

interface AssessmentsHubPageProps {
  child: ChildProfile;
  handwritingAnalyses: HandwritingAnalysisRecord[];
  onBack: () => void;
  onSaveHandwritingSample: (payload: {
    sourceType: 'canvas' | 'upload';
    targetLetter: string;
    fileName?: string | null;
    previewDataUrl: string;
    modelImageDataUrl?: string;
  }) => Promise<HandwritingAnalysisRecord | void>;
  onRetryHandwritingAnalysis: (analysisId: string) => Promise<HandwritingAnalysisRecord>;
  onSubmitAssessment: (payload: {
    domain: AssessmentDomain;
    studentCode?: string;
    ageGroup: AgeGroup;
    questionsAttempted: number;
    correctAnswers: number;
    incorrectAnswers: number;
    attempts: number;
    completionTimeMs: number;
    skillsAssessed: string[];
    questionResponses: QuestionResponseRecord[];
    scorePct: number;
    starsEarned: number;
    coinsEarned: number;
    avgResponseMs: number;
    errorPatterns: string[];
  }) => Promise<void>;
}

export function AssessmentsHubPage({
  child,
  handwritingAnalyses,
  onBack,
  onSaveHandwritingSample,
  onRetryHandwritingAnalysis,
  onSubmitAssessment,
}: AssessmentsHubPageProps) {
  const defaultAgeGroup = getAgeGroupFromAge(child.age);
  const [selectedSkill, setSelectedSkill] = useState<ScreeningSkillInfo | null>(null);
  const [guidedFullMode, setGuidedFullMode] = useState(false);
  const [showHandwritingAnalysis, setShowHandwritingAnalysis] = useState(false);
  const [questionIdx, setQuestionIdx] = useState(0);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [incorrectAnswers, setIncorrectAnswers] = useState(0);
  const [totalAttempts, setTotalAttempts] = useState(0);
  const [errorPatterns, setErrorPatterns] = useState<string[]>([]);
  const [questionResponses, setQuestionResponses] = useState<QuestionResponseRecord[]>([]);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [finished, setFinished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const questStartRef = useRef<number>(Date.now());
  const questionStartRef = useRef<number>(Date.now());
  const latenciesRef = useRef<number[]>([]);

  const completedDomainsCount = child.screening
    ? SCREENING_SKILLS.filter(
        (s) =>
          child.screening?.domains[s.id as ScreeningSkillId] !== null &&
          child.screening?.domains[s.id as ScreeningSkillId] !== undefined
      ).length
    : 0;

  const startSkillAssessment = (skill: ScreeningSkillInfo, fullMode = false) => {
    if (!defaultAgeGroup) return;
    setShowHandwritingAnalysis(false);
    setSelectedSkill(skill);
    setGuidedFullMode(fullMode);
    setQuestionIdx(0);
    setCorrectAnswers(0);
    setIncorrectAnswers(0);
    setTotalAttempts(0);
    setErrorPatterns([]);
    setQuestionResponses([]);
    setFeedback(null);
    setFinished(false);
    setSaveError('');
    questStartRef.current = Date.now();
    questionStartRef.current = Date.now();
    latenciesRef.current = [];
  };

  const startGuidedFullScreening = () => {
    setShowHandwritingAnalysis(false);
    const nextUnfinished =
      SCREENING_SKILLS.find(
        (s) =>
          child.screening?.domains[s.id as ScreeningSkillId] === null ||
          child.screening?.domains[s.id as ScreeningSkillId] === undefined
      ) || SCREENING_SKILLS[0];
    startSkillAssessment(nextUnfinished, true);
  };

  if (showHandwritingAnalysis) {
    return (
      <HandwritingQuestPage
        child={child}
        handwritingAnalyses={handwritingAnalyses}
        onBack={() => setShowHandwritingAnalysis(false)}
        backLabel="Back to Screening"
        onSaveHandwritingSample={onSaveHandwritingSample}
        onRetryHandwritingAnalysis={onRetryHandwritingAnalysis}
      />
    );
  }

  if (!selectedSkill) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-8">
        {!defaultAgeGroup && (
          <div className="game-card rounded-3xl bg-[#FFF7ED] border-2 border-[#FDBA74] px-5 py-4 text-sm font-bold text-[#9A3412]">
            This child’s age is missing or outside ages 5–12. Ask a parent or teacher to complete the age before starting a screening.
          </div>
        )}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="btn-tactile inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/90 border border-[#DDD6FE] text-sm font-display font-bold text-[#475569] hover:text-[#1E293B] self-start cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Adventure Map</span>
          </button>

          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#EDE9FE] border border-[#C4B5FD] text-xs font-display font-bold text-[#5B21B6]">
            <Brain className="w-4 h-4" />
            <span>
              Age-Adapted Level: Ages {defaultAgeGroup} · {completedDomainsCount}/6 Completed
            </span>
          </div>
        </div>

        <section className="game-card rounded-[2.25rem] bg-gradient-to-r from-[#FFFDF7] via-[#F5F3FF] to-[#E0F2FE] border-3 border-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-3xl">
            <h1 className="font-display font-bold text-3xl sm:text-4xl text-[#1E293B]">
              Preliminary Dyslexia Screening Adventure
            </h1>
            <p className="text-sm sm:text-base text-[#475569]">
              Every skill check automatically adapts to <span className="font-bold text-[#1E293B]">{child.name}’s</span> age ({child.age} years · bracket {defaultAgeGroup}) with spoken audio prompts, pictures, and quick matching tasks.
            </p>
          </div>
          <button
            type="button"
            onClick={startGuidedFullScreening}
            disabled={!defaultAgeGroup}
            className="btn-tactile inline-flex items-center justify-center gap-2 px-6 py-4 rounded-2xl bg-gradient-to-b from-[#7C3AED] to-[#5B21B6] text-white font-display font-bold text-base border-b-[5px] border-[#3B0764] shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-5 h-5" />
            <span>
              {completedDomainsCount > 0 && completedDomainsCount < 6
                ? 'Continue Full 6-Area Screening'
                : 'Start Full 6-Area Screening'}
            </span>
          </button>
        </section>

        {/* Explicit 6-Area Preliminary Screening Disclaimer */}
        <div className="rounded-3xl bg-[#FFFBEB] border-2 border-[#FCD34D] p-5 flex items-start gap-3.5 shadow-xs">
          <ShieldAlert className="w-6 h-6 text-[#D97706] shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-[#78350F] leading-relaxed">
            <strong className="font-display font-bold block text-sm sm:text-base">
              Preliminary Screening Only — Not Six Medical Diagnoses
            </strong>
            These 6 areas are preliminary educational screening dimensions—not six equally established medical diagnoses. Results do not diagnose dyslexia or confirm any subtype. A qualified specialist is needed for a formal clinical evaluation.
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {SCREENING_SKILLS.map((skill) => {
            const existingScore = child.screening?.domains[skill.id as ScreeningSkillId] ?? null;
            return (
              <motion.div
                key={skill.id}
                whileHover={{ y: -4 }}
                className={`game-card rounded-[2rem] p-6 border-2 border-b-[6px] flex flex-col justify-between gap-5 ${skill.colorBg} ${skill.borderColor}`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-4xl">{skill.emoji}</span>
                    {existingScore !== null ? (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-white text-xs font-display font-bold text-[#059669] shadow-xs">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{existingScore}%</span>
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-xl bg-white/80 text-xs font-display font-bold text-[#475569]">
                        Ready to Play
                      </span>
                    )}
                  </div>
                  <h2 className="font-display font-bold text-xl text-[#1E293B]">{skill.title}</h2>
                  <p className="text-sm text-[#334155] leading-relaxed">{skill.description}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {skill.skillsAssessed.map((tag) => (
                      <span
                        key={tag}
                        className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white/85 text-[#475569]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => startSkillAssessment(skill, false)}
                  disabled={!defaultAgeGroup}
                  className="btn-tactile w-full py-3.5 rounded-2xl text-white font-display font-bold text-base border-b-4 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                  style={{
                    backgroundColor: skill.accentHex,
                    borderBottomColor: '#1E293B',
                  }}
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{existingScore !== null ? 'Play Again' : 'Start Assessment'}</span>
                </button>
              </motion.div>
            );
          })}
        </div>
        {completedDomainsCount === SCREENING_SKILLS.length && (
          <section className="game-card rounded-3xl bg-[#F0FDFA] border-2 border-[#99F6E4] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display font-bold text-lg text-[#134E4A]">
                Add an optional handwriting sample
              </h2>
              <p className="mt-1 text-sm text-[#475569]">
                Use the existing writing canvas or upload a sample for OpenCV/YOLO analysis.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowHandwritingAnalysis(true)}
              className="btn-tactile inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-b from-[#0F766E] to-[#0D9488] text-white font-display font-bold border-b-4 border-[#134E4A] cursor-pointer shrink-0"
            >
              <PenTool className="w-4 h-4" />
              <span>Analyze Handwriting</span>
            </button>
          </section>
        )}
      </div>
    );
  }

  if (!defaultAgeGroup) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <div className="game-card rounded-3xl bg-[#FFF7ED] border-2 border-[#FDBA74] p-6 text-[#9A3412] font-bold">
          Ask a parent or teacher to complete this child’s age before continuing the screening.
        </div>
      </div>
    );
  }

  const questions = AGE_GROUPED_ASSESSMENTS[selectedSkill.id][defaultAgeGroup];
  const currentQ = questions[questionIdx];
  const totalQuestions = questions.length;
  const completionTimeMs = Math.max(1500, Date.now() - questStartRef.current);
  const avgResponseMs =
    latenciesRef.current.length > 0
      ? Math.round(latenciesRef.current.reduce((a, b) => a + b, 0) / latenciesRef.current.length)
      : Math.round(completionTimeMs / totalQuestions);
  const scorePct = Math.round((correctAnswers / totalQuestions) * 100);
  const starsEarned = Math.max(10, Math.round((correctAnswers / totalQuestions) * 20));
  const coinsEarned = Math.max(20, Math.round((correctAnswers / totalQuestions) * 40));

  const currentSkillIdx = SCREENING_SKILLS.findIndex((s) => s.id === selectedSkill.id);
  const nextSkillInSequence =
    currentSkillIdx >= 0 && currentSkillIdx + 1 < SCREENING_SKILLS.length
      ? SCREENING_SKILLS[currentSkillIdx + 1]
      : null;

  const handleOptionPick = (optionId: string, optionLabel: string, isCorrect: boolean) => {
    if (feedback) return;
    const elapsed = Math.max(250, Date.now() - questionStartRef.current);
    latenciesRef.current.push(elapsed);
    setTotalAttempts((a) => a + 1);

    const correctOption = currentQ.options.find((opt) => opt.isCorrect);
    const responseRecord: QuestionResponseRecord = {
      questionId: currentQ.id,
      prompt: currentQ.prompt,
      skillTag: currentQ.skillTag,
      selectedOptionId: optionId,
      selectedLabel: optionLabel,
      correctLabel: correctOption?.label,
      isCorrect,
      responseTimeMs: elapsed,
      attemptsOnQuestion: 1,
    };
    setQuestionResponses((prev) => [...prev, responseRecord]);

    if (isCorrect) {
      playSuccessChime();
      setCorrectAnswers((c) => c + 1);
      setFeedback({ text: `Awesome! "${currentQ.skillTag}" nailed!`, ok: true });
    } else {
      playErrorTone();
      setIncorrectAnswers((i) => i + 1);
      setErrorPatterns((prev) => [...prev, `${selectedSkill.id}:${currentQ.skillTag}:${optionId}`]);
      setFeedback({ text: `Good try! Hint: ${currentQ.hint}`, ok: false });
    }

    setTimeout(() => {
      setFeedback(null);
      if (questionIdx + 1 < totalQuestions) {
        setQuestionIdx((idx) => idx + 1);
        questionStartRef.current = Date.now();
      } else {
        playQuestFanfare();
        setFinished(true);
      }
    }, 950);
  };

  const handleSave = async (advanceToNext: boolean, addHandwriting = false) => {
    setSaving(true);
    setSaveError('');
    try {
      await onSubmitAssessment({
        domain: selectedSkill.id,
        studentCode: child.studentCode,
        ageGroup: defaultAgeGroup,
        questionsAttempted: totalQuestions,
        correctAnswers,
        incorrectAnswers,
        attempts: totalAttempts,
        completionTimeMs,
        skillsAssessed: selectedSkill.skillsAssessed,
        questionResponses,
        scorePct,
        starsEarned,
        coinsEarned,
        avgResponseMs,
        errorPatterns,
      });
      if (addHandwriting) {
        setSelectedSkill(null);
        setGuidedFullMode(false);
        setShowHandwritingAnalysis(true);
      } else if (advanceToNext && nextSkillInSequence) {
        startSkillAssessment(nextSkillInSequence, guidedFullMode);
      } else {
        setSelectedSkill(null);
        setGuidedFullMode(false);
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save assessment right now.');
    } finally {
      setSaving(false);
    }
  };

  if (finished) {
    const strengths = questionResponses.filter((r) => r.isCorrect);
    const supportAreas = questionResponses.filter((r) => !r.isCorrect);

    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <motion.div
          initial={{ scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className={`game-card rounded-[2.5rem] border-4 border-white p-6 sm:p-10 space-y-6 ${selectedSkill.colorBg}`}
        >
          <div className="text-center space-y-3">
            <div className="w-20 h-20 rounded-3xl bg-white mx-auto flex items-center justify-center text-5xl shadow-md">
              {selectedSkill.emoji}
            </div>
            <h1 className="font-display font-bold text-3xl sm:text-4xl text-[#1E293B]">
              {selectedSkill.shortTitle} Check Complete!
            </h1>
            <p className="text-sm sm:text-base text-[#334155]">
              {child.name} ({child.studentCode}) completed {totalQuestions} questions ({correctAnswers} correct, {incorrectAnswers} needing practice, {totalAttempts} total attempts) in {Math.round(completionTimeMs / 1000)}s · Ages {defaultAgeGroup}.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="rounded-2xl bg-white/95 border-2 border-[#CBD5E1] p-4">
              <p className="text-xs font-bold text-[#475569]">Accuracy</p>
              <p className="font-display font-bold text-3xl text-[#1E293B] tabular-nums">{scorePct}%</p>
            </div>
            <div className="rounded-2xl bg-white/95 border-2 border-[#FCD34D] p-4 flex flex-col items-center">
              <p className="text-xs font-bold text-[#92400E]">Stars</p>
              <p className="font-display font-bold text-3xl text-[#1E293B] tabular-nums inline-flex items-center gap-1">
                <GameStarToken className="w-6 h-6" />+{starsEarned}
              </p>
            </div>
            <div className="rounded-2xl bg-white/95 border-2 border-[#FDBA74] p-4 flex flex-col items-center">
              <p className="text-xs font-bold text-[#9A3412]">Coins</p>
              <p className="font-display font-bold text-3xl text-[#1E293B] tabular-nums inline-flex items-center gap-1">
                <GameCoinToken className="w-6 h-6" />+{coinsEarned}
              </p>
            </div>
          </div>

          {/* Strengths vs Areas Needing Support */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
            <div className="rounded-2xl bg-white/95 border-2 border-[#A7F3D0] p-4 space-y-2">
              <h2 className="font-display font-bold text-sm text-[#065F46] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#059669]" />
                <span>Strengths Observed ({strengths.length})</span>
              </h2>
              {strengths.length === 0 ? (
                <p className="text-xs text-[#475569]">
                  Keep practicing! Every attempt builds new reading pathways.
                </p>
              ) : (
                <ul className="space-y-1.5 text-xs text-[#064E3B]">
                  {strengths.map((item) => (
                    <li key={item.questionId} className="bg-[#ECFDF5] rounded-xl px-2.5 py-1.5 font-medium">
                      ✓ {item.skillTag} — answered “{item.selectedLabel}” ({Math.round(item.responseTimeMs / 100) / 10}s)
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl bg-white/95 border-2 border-[#FDE68A] p-4 space-y-2">
              <h2 className="font-display font-bold text-sm text-[#92400E] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-[#D97706]" />
                <span>Areas Needing Support ({supportAreas.length})</span>
              </h2>
              {supportAreas.length === 0 ? (
                <p className="text-xs text-[#065F46] font-medium">
                  Great work! No support flags noted in this skill check.
                </p>
              ) : (
                <ul className="space-y-1.5 text-xs text-[#78350F]">
                  {supportAreas.map((item) => (
                    <li key={item.questionId} className="bg-[#FFFBEB] rounded-xl px-2.5 py-1.5 font-medium">
                      • {item.skillTag} — picked “{item.selectedLabel}”
                      {item.correctLabel ? ` (expected “${item.correctLabel}”)` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Preliminary Non-Diagnostic Disclaimer */}
          <div className="rounded-2xl bg-white/95 border-2 border-[#FCD34D] p-4 text-left text-xs text-[#78350F] leading-relaxed">
            <strong className="font-display font-bold block mb-0.5">
              Important Preliminary Screening Notice
            </strong>
            These 6 categories are preliminary screening dimensions—not six equally established medical diagnoses. This score does not diagnose dyslexia or confirm any subtype. Please consult a qualified specialist for a professional clinical evaluation.
          </div>

          {saveError && (
            <div className="rounded-2xl bg-[#FFE4E6] border border-[#FDA4AF] px-4 py-3 text-sm font-semibold text-[#9F1239]">
              {saveError}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave(false)}
              className="btn-tactile flex-1 py-4 px-5 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] text-white font-display font-bold text-lg border-b-[5px] border-[#065F46] cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving Results...' : 'Save Results & Collect Rewards!'}
            </button>

            {nextSkillInSequence && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave(true)}
                className="btn-tactile flex-1 py-4 px-5 rounded-2xl bg-gradient-to-b from-[#6366F1] to-[#4F46E5] text-white font-display font-bold text-lg border-b-[5px] border-[#312E81] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <span>Save &amp; Next: {nextSkillInSequence.shortTitle}</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            )}
            {guidedFullMode && !nextSkillInSequence && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave(false, true)}
                className="btn-tactile flex-1 py-4 px-5 rounded-2xl bg-gradient-to-b from-[#0F766E] to-[#0D9488] text-white font-display font-bold text-lg border-b-[5px] border-[#134E4A] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <PenTool className="w-5 h-5" />
                <span>{saving ? 'Saving Results...' : 'Save & Add Handwriting'}</span>
              </button>
            )}
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            setSelectedSkill(null);
            setGuidedFullMode(false);
          }}
          className="btn-tactile inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/90 border border-[#CBD5E1] text-sm font-display font-bold text-[#475569] hover:text-[#1E293B] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>All 6 Assessments</span>
        </button>

        <div className="flex items-center gap-2 text-xs font-display font-bold px-3.5 py-2 rounded-xl bg-white border border-[#CBD5E1] text-[#334155]">
          <Clock className="w-4 h-4 text-[#0284C7]" />
          <span>
            {guidedFullMode ? `Area ${currentSkillIdx + 1}/6 · ` : ''}
            Ages {defaultAgeGroup} · Question {questionIdx + 1}/{totalQuestions}
          </span>
        </div>
      </div>

      <div className="w-full h-4 rounded-full bg-white border-2 border-[#CBD5E1] overflow-hidden p-0.5">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${((questionIdx + 1) / totalQuestions) * 100}%`,
            backgroundColor: selectedSkill.accentHex,
          }}
        />
      </div>

      <div className={`game-card rounded-[2.25rem] border-3 border-white p-6 sm:p-8 space-y-6 ${selectedSkill.colorBg}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-display font-bold uppercase tracking-wider text-[#475569]">
              {selectedSkill.title} · {currentQ.skillTag}
            </span>
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#1E293B] leading-snug">
              {currentQ.prompt}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => speakText(currentQ.spokenText)}
            className="btn-tactile inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white text-[#1E293B] font-display font-bold text-sm border-2 border-[#CBD5E1] shrink-0 cursor-pointer"
          >
            <Volume2 className="w-5 h-5 text-[#0284C7]" />
            <span>Read Aloud</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {currentQ.options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={Boolean(feedback)}
              onClick={() => handleOptionPick(opt.id, opt.label, opt.isCorrect)}
              className="btn-tactile rounded-3xl bg-white/95 hover:bg-white border-2 border-white border-b-[5px] border-b-[#94A3B8] p-5 text-left flex items-center gap-4 cursor-pointer disabled:opacity-75"
            >
              {opt.emoji && <span className="text-3xl">{opt.emoji}</span>}
              <span className="font-display font-bold text-xl text-[#1E293B]">{opt.label}</span>
            </button>
          ))}
        </div>

        {feedback && (
          <div
            className={`rounded-2xl px-5 py-3.5 text-sm font-display font-bold border-2 ${
              feedback.ok
                ? 'bg-[#D1FAE5] border-[#6EE7B7] text-[#065F46]'
                : 'bg-[#FEF3C7] border-[#FCD34D] text-[#92400E]'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>
    </div>
  );
}
