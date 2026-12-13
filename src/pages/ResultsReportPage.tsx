import { useCallback, useEffect, useMemo, useState } from 'react';
import { createScreeningReportPdf } from '../services/pdfReport';
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  CheckCircle2,
  Clock,
  Download,
  FileBarChart2,
  Gamepad2,
  PenTool,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  WifiOff,
} from 'lucide-react';
import {
  ActiveUser,
  ActivityProgressRecord,
  AssessmentDomain,
  AssessmentSessionRecord,
  ChildProfile,
  HandwritingAnalysisRecord,
  QuestAssignment,
  SupportLevel,
} from '../types/app';
import {
  assignQuestByTeacher,
  BackendDisconnectedError,
  fetchParentChildDetail,
  fetchParentDashboard,
  fetchTeacherDashboard,
  fetchTeacherStudentDetail,
} from '../services/apiService';
import { SCREENING_SKILLS } from '../data/assessmentBank';
import { REWARD_SHOP_ITEMS } from '../data/sampleData';
import { MascotAvatar } from '../components/MascotAvatar';
import { GameCoinToken, GameStarToken } from '../components/GameIcons';
import { ScreeningObservations } from '../components/ScreeningObservations';
import { LearningActivityType } from '../types/app';
import { deriveScreeningObservations } from '../services/screeningObservations';

interface ResultsReportPageProps {
  activeUser: ActiveUser;
  childAssessments?: AssessmentSessionRecord[];
  childHandwriting?: HandwritingAnalysisRecord[];
  childActivities?: ActivityProgressRecord[];
  initialSelectedChildId?: string | null;
  onBack: () => void;
  onOpenAiAssistant: (childId?: string | null) => void;
  onStartActivity?: (activityType: LearningActivityType) => void;
}

const ALL_DOMAIN_LABELS: { key: AssessmentDomain; label: string; colorClass: string }[] = [
  ...SCREENING_SKILLS.map((skill, i) => ({
    key: skill.id as AssessmentDomain,
    label: skill.title,
    colorClass: [
      'from-[#6366F1] to-[#4F46E5]',
      'from-[#EC4899] to-[#DB2777]',
      'from-[#0EA5E9] to-[#0284C7]',
      'from-[#10B981] to-[#059669]',
      'from-[#F59E0B] to-[#D97706]',
      'from-[#8B5CF6] to-[#7C3AED]',
    ][i % 6],
  })),
  { key: 'reading', label: 'Story Reading Quest', colorClass: 'from-[#F97316] to-[#EA580C]' },
  { key: 'recognition', label: 'Word Recognition Quest', colorClass: 'from-[#06B6D4] to-[#0891B2]' },
  { key: 'spelling', label: 'Spelling Quest', colorClass: 'from-[#A855F7] to-[#9333EA]' },
  { key: 'handwriting', label: 'Handwriting Tracing Quest', colorClass: 'from-[#14B8A6] to-[#0D9488]' },
];

function SupportIndicatorPill({ level }: { level: SupportLevel | null }) {
  if (!level) {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#F1F5F9] text-[#475569] font-display font-bold text-xs border border-[#CBD5E1]">
        <Clock className="w-3.5 h-3.5" />
        <span>Pending Screening</span>
      </span>
    );
  }
  if (level === 'On Track') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#D1FAE5] text-[#065F46] font-display font-bold text-xs border border-[#6EE7B7]">
        <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />
        <span>On Track</span>
      </span>
    );
  }
  if (level === 'Mild Support Suggested') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#FEF3C7] text-[#92400E] font-display font-bold text-xs border border-[#FCD34D]">
        <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
        <span>Mild Support Suggested</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#FFE4E6] text-[#9F1239] font-display font-bold text-xs border border-[#FDA4AF]">
      <AlertCircle className="w-3.5 h-3.5 text-[#E11D48]" />
      <span>Targeted Support Recommended</span>
    </span>
  );
}

function formatDuration(ms: number): string {
  const secs = Math.max(0, Math.round(ms / 1000));
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${mins}m ${rem}s`;
}

export function ResultsReportPage({
  activeUser,
  childAssessments = [],
  childHandwriting = [],
  childActivities = [],
  initialSelectedChildId = null,
  onBack,
  onOpenAiAssistant,
  onStartActivity,
}: ResultsReportPageProps) {
  const [loading, setLoading] = useState(activeUser.role !== 'child');
  const [disconnected, setDisconnected] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [learners, setLearners] = useState<ChildProfile[]>(
    activeUser.role === 'child' ? [activeUser] : []
  );
  const [assessments, setAssessments] = useState<AssessmentSessionRecord[]>(childAssessments);
  const [handwriting, setHandwriting] = useState<HandwritingAnalysisRecord[]>(childHandwriting);
  const [activities, setActivities] = useState<ActivityProgressRecord[]>(childActivities);
  const [assignments, setAssignments] = useState<QuestAssignment[]>([]);
  const [selectedId, setSelectedId] = useState<string>(
    activeUser.role === 'child' ? activeUser.id : initialSelectedChildId || ''
  );
  const [assignDomain, setAssignDomain] = useState<AssessmentDomain>('phonological');
  const [assignNote, setAssignNote] = useState('');
  const [assignSaving, setAssignSaving] = useState(false);
  const [assignFeedback, setAssignFeedback] = useState('');

  useEffect(() => {
    if (activeUser.role === 'child') {
      setLearners([activeUser]);
      setAssessments(childAssessments);
      setHandwriting(childHandwriting);
      setActivities(childActivities);
      setSelectedId(activeUser.id);
      setLoading(false);
    }
  }, [activeUser, childAssessments, childHandwriting, childActivities]);

  const loadRoleReports = useCallback(async () => {
    if (activeUser.role === 'child') return;
    setLoading(true);
    setDisconnected(false);
    setErrorMsg('');
    try {
      if (activeUser.role === 'parent') {
        const res = await fetchParentDashboard();
        setLearners(res.children);
        setAssessments(res.assessments);
        setHandwriting(res.handwritingAnalyses);
        setActivities(res.activityProgress);
        if (res.children.length > 0) {
          setSelectedId((prev) =>
            prev && res.children.some((c) => c.id === prev)
              ? prev
              : initialSelectedChildId && res.children.some((c) => c.id === initialSelectedChildId)
                ? initialSelectedChildId
                : res.children[0].id
          );
        } else {
          setSelectedId('');
        }
      } else {
        const res = await fetchTeacherDashboard();
        setLearners(res.students);
        setAssessments(res.assessments);
        setHandwriting(res.handwritingAnalyses);
        setActivities(res.activityProgress);
        setAssignments(res.assignments);
        if (res.students.length > 0) {
          setSelectedId((prev) =>
            prev && res.students.some((s) => s.id === prev)
              ? prev
              : initialSelectedChildId && res.students.some((s) => s.id === initialSelectedChildId)
                ? initialSelectedChildId
                : res.students[0].id
          );
        } else {
          setSelectedId('');
        }
      }
    } catch (err) {
      if (err instanceof BackendDisconnectedError) {
        setDisconnected(true);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load screening reports.');
      }
    } finally {
      setLoading(false);
    }
  }, [activeUser.role, initialSelectedChildId]);

  useEffect(() => {
    if (activeUser.role !== 'child') {
      void loadRoleReports();
    }
  }, [activeUser.role, loadRoleReports]);

  // For parents and teachers viewing a specific student, refresh their complete scoped profile & reports directly
  useEffect(() => {
    let active = true;
    const loadSelectedStudentDetail = async () => {
      if (activeUser.role === 'child' || !selectedId) return;
      try {
        const detail =
          activeUser.role === 'teacher'
            ? await fetchTeacherStudentDetail(selectedId)
            : await fetchParentChildDetail(selectedId);
        if (!active) return;
        const fetchedLearner = 'student' in detail ? detail.student : detail.child;
        setLearners((prev) =>
          prev.map((item) => (item.id === fetchedLearner.id ? fetchedLearner : item))
        );
        setAssessments((prev) => [
          ...detail.assessments,
          ...prev.filter((a) => a.childId !== fetchedLearner.id),
        ]);
        setHandwriting((prev) => [
          ...detail.handwritingAnalyses,
          ...prev.filter((h) => h.childId !== fetchedLearner.id),
        ]);
        setActivities((prev) => [
          ...detail.activityProgress,
          ...prev.filter((act) => act.childId !== fetchedLearner.id),
        ]);
        setAssignments((prev) => [
          ...detail.assignments,
          ...prev.filter((asg) => asg.studentId !== fetchedLearner.id),
        ]);
      } catch {
        // Keep dashboard list error handling consistent
      }
    };
    void loadSelectedStudentDetail();
    return () => {
      active = false;
    };
  }, [activeUser.role, selectedId]);

  const selectedChild = useMemo(
    () => learners.find((l) => l.id === selectedId) || null,
    [learners, selectedId]
  );

  const childAssessmentsList = useMemo(
    () => (selectedChild ? assessments.filter((a) => a.childId === selectedChild.id) : []),
    [assessments, selectedChild]
  );

  const childHandwritingList = useMemo(
    () => (selectedChild ? handwriting.filter((h) => h.childId === selectedChild.id) : []),
    [handwriting, selectedChild]
  );

  const childActivitiesList = useMemo(
    () => (selectedChild ? activities.filter((act) => act.childId === selectedChild.id) : []),
    [activities, selectedChild]
  );

  const childAssignmentsList = useMemo(
    () => (selectedChild ? assignments.filter((asg) => asg.studentId === selectedChild.id) : []),
    [assignments, selectedChild]
  );

  const handleAssignFromReport = async () => {
    if (!selectedChild || activeUser.role !== 'teacher') return;
    setAssignSaving(true);
    setAssignFeedback('');
    try {
      const res = await assignQuestByTeacher({
        studentId: selectedChild.id,
        domain: assignDomain,
        note: assignNote,
      });
      setAssignments((prev) => [res.assignment, ...prev]);
      setAssignNote('');
      setAssignFeedback('Personalized quest assigned to student.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to assign quest.');
    } finally {
      setAssignSaving(false);
    }
  };

  const sortedObservations = useMemo(
    () => (selectedChild ? deriveScreeningObservations(childAssessmentsList, selectedChild.age) : []),
    [childAssessmentsList, selectedChild]
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border-2 border-[#E2E8F0] hover:border-[#6366F1] font-display font-bold text-[#334155] shadow-xs cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="flex flex-wrap items-center gap-3">
          {selectedChild && (
            <>
              <button
                type="button"
                onClick={() => {
                  try {
                    const pdf = createScreeningReportPdf({
                      child: selectedChild,
                      assessments: childAssessmentsList,
                      handwriting: childHandwritingList,
                      activities: childActivitiesList,
                      assignments: childAssignmentsList,
                    });
                    const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
                    const link = document.createElement('a');
                    link.href = url;
                    const safeStudentName = selectedChild.name
                      .normalize('NFKD')
                      .replace(/[^A-Za-z0-9]+/g, '_')
                      .replace(/^_+|_+$/g, '') || 'Student';
                    link.download = `DyslexiaDetect_AI_${safeStudentName}_Progress_Report.pdf`;
                    document.body.appendChild(link);
                    link.click();
                    link.remove();
                    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                  } catch (error) {
                    setErrorMsg(error instanceof Error ? `Unable to generate report: ${error.message}` : 'Unable to generate report.');
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border-2 border-[#C7D2FE] hover:border-[#4F46E5] font-display font-bold text-sm text-[#4338CA] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download Report</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAiAssistant(selectedChild.id)}
                className="btn-tactile inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#4F46E5] hover:bg-[#4338CA] text-white font-display font-bold text-sm border-b-4 border-[#312E81] cursor-pointer"
              >
                <Bot className="w-4 h-4" />
                <span>Ask AI About Results</span>
              </button>
            </>
          )}
          {activeUser.role !== 'child' && (
            <button
              type="button"
              onClick={() => void loadRoleReports()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border-2 border-[#E2E8F0] font-display font-bold text-sm text-[#475569] hover:border-[#CBD5E1] cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Refresh</span>
            </button>
          )}
        </div>
      </div>

      {/* Prominent Preliminary Non-Diagnostic Disclaimer */}
      <div className="rounded-3xl bg-[#FFFBEB] border-2 border-[#FCD34D] p-5 flex items-start gap-4 shadow-xs">
        <div className="w-11 h-11 rounded-2xl bg-[#FEF3C7] border border-[#FBBF24] flex items-center justify-center shrink-0">
          <ShieldAlert className="w-6 h-6 text-[#D97706]" />
        </div>
        <div>
          <h2 className="font-display font-bold text-base sm:text-lg text-[#78350F]">
            Preliminary Screening Indicators Only — Not a Medical Diagnosis
          </h2>
          <p className="text-sm text-[#92400E] mt-1 leading-relaxed">
            The 6 screening areas shown here are preliminary educational screening dimensions—not six equally
            established medical diagnoses. These metrics summarize real assessment responses, handwriting OpenCV
            feature signals, and learning game accuracy stored in the database. They do not diagnose dyslexia or
            confirm any subtype; a qualified specialist is needed for formal evaluation.
          </p>
        </div>
      </div>

      {disconnected && (
        <div className="rounded-3xl bg-[#FFE4E6] border-2 border-[#FDA4AF] p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-[#9F1239] font-display font-bold">
            <WifiOff className="w-5 h-5 shrink-0" />
            <span>Backend server is disconnected. Unable to load saved screening records.</span>
          </div>
          <button
            type="button"
            onClick={() => void loadRoleReports()}
            className="px-4 py-2 rounded-xl bg-white text-[#9F1239] font-display font-bold text-sm cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl bg-[#FFE4E6] border-2 border-[#FDA4AF] px-4 py-3 text-sm font-semibold text-[#9F1239]">
          {errorMsg}
        </div>
      )}

      {/* Learner Selector for Parent & Teacher */}
      {activeUser.role !== 'child' && learners.length > 0 && (
        <div className="bg-white/95 rounded-3xl border-2 border-[#E2E8F0] p-5 shadow-sm">
          <label
            htmlFor="report-learner-select"
            className="block font-display font-bold text-sm text-[#475569] mb-2"
          >
            Select {activeUser.role === 'teacher' ? 'Registered Student' : 'Registered Child'} Report
          </label>
          <div className="flex flex-wrap gap-2.5" id="report-learner-select">
            {learners.map((learner) => {
              const isSelected = learner.id === selectedId;
              return (
                <button
                  key={learner.id}
                  type="button"
                  onClick={() => setSelectedId(learner.id)}
                  className={`flex items-center gap-2.5 px-4 py-2.5 rounded-2xl border-2 font-display font-bold text-sm cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-[#EEF2FF] border-[#4F46E5] text-[#312E81] shadow-xs'
                      : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569] hover:border-[#CBD5E1]'
                  }`}
                >
                  <MascotAvatar mascot={learner.mascot} size="sm" />
                  <span>{learner.name}</span>
                  <span className="text-xs px-2 py-0.5 rounded-lg bg-white border border-[#CBD5E1] text-[#334155]">
                    {learner.studentCode}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-3xl border-2 border-[#E2E8F0] p-12 text-center">
          <p className="font-display font-bold text-lg text-[#475569]">Loading real screening records...</p>
        </div>
      ) : !selectedChild ? (
        <div className="bg-white rounded-3xl border-2 border-[#E2E8F0] p-10 text-center space-y-3">
          <FileBarChart2 className="w-12 h-12 text-[#94A3B8] mx-auto" />
          <h3 className="font-display font-bold text-xl text-[#1E293B]">
            No Registered Students Connected Yet
          </h3>
          <p className="text-sm text-[#64748B] max-w-md mx-auto">
            {activeUser.role === 'teacher'
              ? 'No students have registered with your Teacher ID yet. Add a student or share your Teacher ID to begin tracking real screening reports.'
              : 'No children are linked to your Parent ID yet. Add your child from the Family Hub or share your Parent ID during child registration.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Student Overview Header Card */}
          <div className="bg-white/95 rounded-[2rem] border-3 border-[#CBD5E1] p-6 sm:p-8 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <MascotAvatar
                mascot={selectedChild.mascot}
                accessoryEmoji={
                  REWARD_SHOP_ITEMS.find((item) => item.id === selectedChild.equippedAccessory)
                    ?.emoji || null
                }
                size="lg"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#1E293B]">
                    {selectedChild.name}
                  </h1>
                  <span className="px-2.5 py-1 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] font-display font-bold text-xs text-[#4338CA]">
                    {selectedChild.studentCode}
                  </span>
                </div>
                <p className="text-sm text-[#475569] mt-1">
                  Age {selectedChild.age} • {selectedChild.schoolName || 'School not listed'} • Level{' '}
                  {selectedChild.level} • Badges {selectedChild.unlockedBadges.length}
                </p>
                <p className="text-xs font-mono text-[#64748B] mt-0.5">
                  Parent ID: {selectedChild.parentId} • Teacher ID: {selectedChild.teacherId}
                </p>
                <div className="mt-2.5">
                  <SupportIndicatorPill level={selectedChild.screening?.overallSupportLevel || null} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              <div className="rounded-2xl bg-[#FEF3C7] border border-[#FCD34D] px-4 py-3 text-center">
                <div className="flex items-center justify-center gap-1 font-display font-bold text-xl text-[#92400E]">
                  <GameStarToken className="w-5 h-5" />
                  <span>{selectedChild.stars}</span>
                </div>
                <p className="text-xs font-semibold text-[#B45309]">Stars</p>
              </div>
              <div className="rounded-2xl bg-[#E0F2FE] border border-[#7DD3FC] px-4 py-3 text-center">
                <div className="flex items-center justify-center gap-1 font-display font-bold text-xl text-[#075985]">
                  <GameCoinToken className="w-5 h-5" />
                  <span>{selectedChild.coins}</span>
                </div>
                <p className="text-xs font-semibold text-[#0369A1]">Coins</p>
              </div>
              <div className="rounded-2xl bg-[#EDE9FE] border border-[#C4B5FD] px-4 py-3 text-center">
                <p className="font-display font-bold text-xl text-[#5B21B6]">
                  {childAssessmentsList.length}
                </p>
                <p className="text-xs font-semibold text-[#6D28D9]">Screenings</p>
              </div>
            </div>
          </div>

          {/* Domain Scores Bar Visualization + Difficulty Indicators */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white/95 rounded-3xl border-2 border-[#E2E8F0] p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <TrendingUp className="w-5 h-5 text-[#4F46E5]" />
                  <h2 className="font-display font-bold text-xl text-[#1E293B]">
                    Screening Domain Scores
                  </h2>
                </div>
                {selectedChild.screening && (
                  <span className="text-xs font-display font-bold text-[#64748B]">
                    Confidence: {Math.round(selectedChild.screening.confidenceScore * 100)}%
                  </span>
                )}
              </div>

              {sortedObservations.length === 0 ? (
                <div className="rounded-2xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] p-6 text-center text-sm font-semibold text-[#64748B]">
                  No screening assessment completed yet. Complete any reading or skill assessment to view domain scores.
                </div>
              ) : (
                <div className="space-y-3.5">
                  {sortedObservations.map((observation) => {
                  const item = ALL_DOMAIN_LABELS.find((entry) => entry.key === observation.domain);
                  if (!item) return null;
                  const value = observation.scorePct;
                    return (
                    <div key={item.key} className={`space-y-1.5 ${observation.needsMostSupport ? 'rounded-xl bg-[#FFF7ED] p-2' : ''}`}>
                        <div className="flex items-center justify-between text-sm font-display font-bold">
                        <span className="text-[#334155]">{item.label}{observation.needsMostSupport ? ' · Needs Most Support' : ''}</span>
                          <span className="text-[#1E293B]">{value}%</span>
                        </div>
                        <div className="h-3.5 rounded-full bg-[#F1F5F9] overflow-hidden border border-[#E2E8F0]">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${item.colorClass} transition-all duration-500`}
                            style={{ width: `${Math.min(100, Math.max(4, value))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Identified Difficulties & Recommendations */}
            <div className="lg:col-span-5 bg-white/95 rounded-3xl border-2 border-[#E2E8F0] p-6 shadow-sm space-y-5">
              <h2 className="font-display font-bold text-xl text-[#1E293B]">
                Observations & Personalized Support
              </h2>
              <p className="text-sm text-[#475569] leading-relaxed bg-[#F8FAFC] rounded-2xl p-4 border border-[#E2E8F0]">
                Preliminary educational screening observations, ordered from lowest saved performance score to highest. Equal scores share equal priority.
              </p>
              <ScreeningObservations
                assessments={childAssessmentsList}
                age={selectedChild.age}
                onStartActivity={activeUser.role === 'child' ? onStartActivity : undefined}
              />
            </div>
          </div>

          {/* Assessment History */}
          <div className="bg-white/95 rounded-3xl border-2 border-[#E2E8F0] p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5">
              <FileBarChart2 className="w-5 h-5 text-[#EA580C]" />
              <h2 className="font-display font-bold text-xl text-[#1E293B]">
                Assessment Session Records ({childAssessmentsList.length})
              </h2>
            </div>

            {childAssessmentsList.length === 0 ? (
              <p className="text-sm font-semibold text-[#64748B] bg-[#F8FAFC] rounded-2xl p-5 text-center border border-dashed border-[#CBD5E1]">
                No screening assessment completed yet.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b-2 border-[#E2E8F0] text-[#475569] font-display">
                        <th className="py-3 pr-4">Skill / Quest</th>
                        <th className="py-3 pr-4">Age Band</th>
                        <th className="py-3 pr-4">Accuracy</th>
                        <th className="py-3 pr-4">Correct / Attempted</th>
                        <th className="py-3 pr-4">Time</th>
                        <th className="py-3 pr-4">Patterns Noted</th>
                        <th className="py-3">Completed</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {childAssessmentsList.map((session) => (
                        <tr key={session.id} className="hover:bg-[#FFFBEB]/60">
                          <td className="py-3 pr-4 font-display font-bold text-[#1E293B] capitalize">
                            {session.domain.replace(/_/g, ' ')}
                          </td>
                          <td className="py-3 pr-4 text-[#475569]">{session.ageGroup} yrs</td>
                          <td className="py-3 pr-4 font-display font-bold text-[#4F46E5]">
                            {session.scorePct}%
                          </td>
                          <td className="py-3 pr-4 text-[#334155]">
                            {session.correctAnswers} / {session.questionsAttempted} ({session.incorrectAnswers} missed · {session.attempts} attempts)
                          </td>
                          <td className="py-3 pr-4 text-[#475569]">
                            {formatDuration(session.completionTimeMs || session.averageResponseMs)}
                          </td>
                          <td className="py-3 pr-4 text-[#475569] max-w-xs">
                            {session.errorPatterns.length > 0 ? session.errorPatterns.join(', ') : 'None flagged'}
                          </td>
                          <td className="py-3 text-[#64748B] whitespace-nowrap">
                            {new Date(session.completedAtIso).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Individual Question Responses Breakdown */}
                {childAssessmentsList.some((s) => s.questionResponses && s.questionResponses.length > 0) && (
                  <div className="space-y-3 pt-2">
                    <h3 className="font-display font-bold text-sm text-[#334155]">
                      Individual Question Responses (Saved to Database)
                    </h3>
                    <div className="grid md:grid-cols-2 gap-3">
                      {childAssessmentsList
                        .filter((s) => s.questionResponses && s.questionResponses.length > 0)
                        .slice(0, 6)
                        .map((session) => (
                          <div
                            key={`${session.id}-responses`}
                            className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-2"
                          >
                            <div className="flex items-center justify-between text-xs font-display font-bold">
                              <span className="capitalize text-[#1E293B]">
                                {session.domain.replace(/_/g, ' ')} ({session.ageGroup} yrs)
                              </span>
                              <span className="text-[#4F46E5]">
                                {session.studentCode || selectedChild.studentCode}
                              </span>
                            </div>
                            <ul className="space-y-1.5">
                              {session.questionResponses!.map((qr) => (
                                <li
                                  key={qr.questionId}
                                  className={`text-xs rounded-xl px-2.5 py-1.5 border ${
                                    qr.isCorrect
                                      ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                                      : 'bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]'
                                  }`}
                                >
                                  <span className="font-bold">{qr.skillTag}:</span> picked &ldquo;
                                  {qr.selectedLabel}&rdquo;
                                  {!qr.isCorrect && qr.correctLabel
                                    ? ` (expected "${qr.correctLabel}")`
                                    : ''}{' '}
                                  · {Math.round(qr.responseTimeMs / 100) / 10}s
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Handwriting OpenCV Analysis Results */}
          <div className="bg-white/95 rounded-3xl border-2 border-[#E2E8F0] p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <PenTool className="w-5 h-5 text-[#0D9488]" />
                <h2 className="font-display font-bold text-xl text-[#1E293B]">
                  Handwriting Analysis Results ({childHandwritingList.length})
                </h2>
              </div>
              <span className="text-xs font-semibold text-[#92400E] bg-[#FFFBEB] border border-[#FCD34D] rounded-xl px-3 py-1">
                Handwriting alone cannot diagnose dyslexia
              </span>
            </div>

            {childHandwritingList.length === 0 ? (
              <p className="text-sm font-semibold text-[#64748B] bg-[#F8FAFC] rounded-2xl p-5 text-center border border-dashed border-[#CBD5E1]">
                No handwriting analysis completed yet. Draw letters on the Handwriting Quest canvas or upload a handwriting sample image.
              </p>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {childHandwritingList.map((hw) => {
                  const isCompleted = hw.analysisStatus === 'completed';
                  const modelResult = hw.modelResult;
                  const modelPrediction = modelResult?.prediction ?? hw.modelPrediction;
                  return (
                    <div
                      key={hw.id}
                      className="rounded-2xl bg-[#F0FDFA] border-2 border-[#99F6E4] p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-display font-bold text-base text-[#134E4A]">
                            Letter/Word &ldquo;{hw.targetLetter}&rdquo; ({hw.sourceType === 'upload' ? 'Uploaded Sample' : 'Canvas Tracing'})
                          </p>
                          <p className="text-xs font-mono text-[#0F766E] mt-0.5">
                            Student ID: {hw.studentCode || selectedChild.studentCode}
                            {hw.fileName ? ` • ${hw.fileName}` : ''}
                          </p>
                          <p className="text-xs text-[#64748B] mt-0.5">
                            {new Date(hw.createdAtIso).toLocaleString()}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-xl text-xs font-display font-bold ${
                            !isCompleted
                              ? 'bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]'
                              : hw.reversalDetected
                              ? 'bg-[#FFE4E6] text-[#9F1239]'
                              : 'bg-[#D1FAE5] text-[#065F46]'
                          }`}
                        >
                          {!isCompleted
                            ? 'Analysis pending'
                            : hw.reversalDetected
                            ? 'Possible Reversal Noted'
                            : 'OpenCV Analyzed'}
                        </span>
                      </div>

                      {hw.previewDataUrl && (
                        <img
                          src={hw.previewDataUrl}
                          alt={`Handwriting sample for ${hw.targetLetter}`}
                          className="w-full max-h-40 object-contain rounded-xl bg-white border border-[#CCFBF1] p-2"
                        />
                      )}

                      <p className="text-sm text-[#1E293B] leading-relaxed">{hw.feedbackText}</p>

                      {isCompleted && (modelResult || hw.modelPrediction) && (
                        <div className="rounded-xl bg-white/80 border border-[#CCFBF1] p-3 text-xs text-[#334155] space-y-1">
                          <p className="font-display font-bold">Experimental YOLO handwriting pattern detection</p>
                          <p className="font-semibold text-[#92400E]">
                            Not validated against manually verified real-handwriting labels.
                          </p>
                          {modelResult?.available ? (
                            <>
                              {modelResult.error ? (
                                <p>Model loaded, but inference failed: {modelResult.error}</p>
                              ) : modelPrediction ? (
                                <p>Detected handwriting pattern: {modelPrediction}</p>
                              ) : (
                                <p>The model is loaded, but no handwriting patterns were detected.</p>
                              )}
                              {typeof modelResult.confidence === 'number' && (
                                <p>Confidence: {(modelResult.confidence * 100).toFixed(1)}%</p>
                              )}
                              {typeof modelResult.confidenceThreshold === 'number' && (
                                <p>
                                  Production confidence threshold:{' '}
                                  {(modelResult.confidenceThreshold * 100).toFixed(0)}%
                                </p>
                              )}
                              <p>
                                Detection counts:{' '}
                                {Object.entries(modelResult.detectionCounts ?? {})
                                  .map(([name, count]) => `${name}: ${count}`)
                                  .join(' · ')}
                              </p>
                              {(modelResult.detections ?? []).map((detection, index) => (
                                <p key={`${detection.classId}-${index}`}>
                                  {detection.className} · {(detection.confidence * 100).toFixed(1)}% · box (
                                  {detection.bbox.x1}, {detection.bbox.y1})–({detection.bbox.x2}, {detection.bbox.y2})
                                </p>
                              ))}
                              {modelResult.preprocessing && (
                                <p>
                                  Model input: {modelResult.preprocessing.method}
                                  {modelResult.preprocessing.diagnostics.modelInput
                                    ? ` · ${modelResult.preprocessing.diagnostics.modelInput}`
                                    : ''}
                                </p>
                              )}
                            </>
                          ) : (
                            <p>
                              {modelResult?.error
                                ? `Handwriting model unavailable: ${modelResult.error}`
                                : `Detected handwriting pattern: ${modelPrediction}`}
                            </p>
                          )}
                          <p className="text-[#64748B]">
                            Pattern labels do not diagnose dyslexia or identify dyslexia subtypes.
                          </p>
                        </div>
                      )}

                      {!isCompleted ? (
                        <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3 text-xs text-[#92400E] space-y-1">
                          <p className="font-display font-bold">Analysis pending</p>
                          <p>
                            Sample securely saved to {hw.studentCode || selectedChild.studentCode}. Automated OpenCV metrics will appear once the Python OpenCV image-processing engine is connected—no invented scores are displayed.
                          </p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs bg-white/80 rounded-xl p-3 border border-[#CCFBF1]">
                          <div>
                            <span className="text-[#64748B] block">Letter Shape</span>
                            <span className="font-display font-bold text-[#0F766E]">
                              {typeof hw.opencvFeatures.letterShapeScorePct === 'number'
                                ? `${hw.opencvFeatures.letterShapeScorePct}%`
                                : typeof hw.opencvFeatures.smoothnessPct === 'number'
                                  ? `${hw.opencvFeatures.smoothnessPct}%`
                                  : 'Unavailable'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#64748B] block">Spacing</span>
                            <span className="font-display font-bold text-[#0F766E]">
                              {typeof hw.opencvFeatures.spacingScorePct === 'number'
                                ? `${hw.opencvFeatures.spacingScorePct}%`
                                : 'Unavailable'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#64748B] block">Writing Alignment</span>
                            <span className="font-display font-bold text-[#0F766E]">
                              {typeof hw.opencvFeatures.alignmentScorePct === 'number'
                                ? `${hw.opencvFeatures.alignmentScorePct}%`
                                : 'Unavailable'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#64748B] block">Size Consistency</span>
                            <span className="font-display font-bold text-[#0F766E]">
                              {typeof hw.opencvFeatures.sizeConsistencyPct === 'number'
                                ? `${hw.opencvFeatures.sizeConsistencyPct}%`
                                : 'Unavailable'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#64748B] block">Possible Reversals</span>
                            <span className="font-display font-bold text-[#0F766E]">
                              {hw.reversalDetected === null
                                ? 'Not assessed'
                                : hw.reversalDetected
                                  ? 'Check Orientation'
                                  : 'None Detected'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#64748B] block">Image Quality</span>
                            <span className="font-display font-bold text-[#0F766E]">
                              {hw.opencvFeatures.imageQualityLabel ||
                                (typeof hw.opencvFeatures.imageQualityPct === 'number'
                                  ? `${hw.opencvFeatures.imageQualityPct}%`
                                  : 'Unavailable')}
                            </span>
                          </div>
                        </div>
                      )}
                      {isCompleted && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs bg-white/80 rounded-xl p-3 border border-[#CCFBF1]">
                          {Object.entries(hw.extractedFeatures)
                            .filter(([key, value]) => key !== 'model' && (typeof value === 'number' || value === null))
                            .map(([key, value]) => (
                              <div key={key}>
                                <span className="text-[#64748B] block capitalize">{key.replace(/_/g, ' ')}</span>
                                <span className="font-display font-bold text-[#0F766E]">
                                  {typeof value === 'number' ? String(value) : 'Unavailable'}
                                </span>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Learning Games Progress */}
          <div className="bg-white/95 rounded-3xl border-2 border-[#E2E8F0] p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5">
              <Gamepad2 className="w-5 h-5 text-[#7C3AED]" />
              <h2 className="font-display font-bold text-xl text-[#1E293B]">
                Learning Games Progress ({childActivitiesList.length})
              </h2>
            </div>

            {childActivitiesList.length === 0 ? (
              <p className="text-sm font-semibold text-[#64748B] bg-[#F8FAFC] rounded-2xl p-5 text-center border border-dashed border-[#CBD5E1]">
                No learning activities completed yet.
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {childActivitiesList.map((act) => (
                  <div
                    key={act.id}
                    className="rounded-2xl bg-[#F5F3FF] border border-[#DDD6FE] p-4 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-sm text-[#4C1D95]">
                          {act.activityTitle}
                        </span>
                        <span className="font-display font-bold text-sm text-[#6D28D9]">
                          {act.scorePct}%
                        </span>
                      </div>
                      <p className="text-xs text-[#64748B] mt-1">
                        {act.correctAnswers}/{act.questionsAttempted} correct · {act.attempts ?? act.questionsAttempted} attempts •{' '}
                        {formatDuration(act.completionTimeMs)}
                      </p>
                      {act.skillsPracticed && act.skillsPracticed.length > 0 && (
                        <p className="text-[11px] font-semibold text-[#5B21B6] mt-1">
                          Skills: {act.skillsPracticed.join(', ')}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-xs font-display font-bold text-[#5B21B6] pt-1 border-t border-[#EDE9FE]">
                      <span>+{act.starsEarned} Stars • +{act.coinsEarned} Coins</span>
                      <span>{new Date(act.completedAtIso).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Teacher Quest Assignment inside Complete Student Profile */}
          {activeUser.role === 'teacher' && (
            <div className="bg-white/95 rounded-3xl border-2 border-[#DDD6FE] p-6 shadow-sm space-y-4">
              <h2 className="font-display font-bold text-xl text-[#1E293B]">
                Assigned Quests &amp; Personalized Practice ({childAssignmentsList.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <select
                  value={assignDomain}
                  onChange={(e) => setAssignDomain(e.target.value as AssessmentDomain)}
                  aria-label="Assign quest skill domain"
                  className="px-4 py-3 rounded-2xl bg-[#F8FAFC] border-2 border-[#DDD6FE] text-sm font-semibold"
                >
                  <option value="phonological">Phonological Awareness</option>
                  <option value="surface_word">Surface Word Recognition</option>
                  <option value="rapid_naming">Rapid Naming (RAN)</option>
                  <option value="visual_processing">Visual Processing &amp; Mirror Letters</option>
                  <option value="reading_comprehension">Reading Comprehension</option>
                  <option value="combined_phonological_ran">Combined Phonological &amp; RAN</option>
                  <option value="handwriting">Handwriting Practice</option>
                </select>
                <input
                  type="text"
                  value={assignNote}
                  onChange={(e) => setAssignNote(e.target.value)}
                  placeholder="Optional teacher guidance note..."
                  className="px-4 py-3 rounded-2xl bg-[#F8FAFC] border-2 border-[#DDD6FE] text-sm"
                />
                <button
                  type="button"
                  disabled={assignSaving}
                  onClick={() => void handleAssignFromReport()}
                  className="btn-tactile px-5 py-3 rounded-2xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white font-display font-bold text-sm border-b-4 border-[#4C1D95] cursor-pointer disabled:opacity-60"
                >
                  {assignSaving ? 'Assigning...' : 'Assign Personalized Quest'}
                </button>
              </div>
              {assignFeedback && (
                <p className="text-xs font-bold text-[#059669]">{assignFeedback}</p>
              )}
              {childAssignmentsList.length > 0 && (
                <div className="space-y-2">
                  {childAssignmentsList.map((asg) => (
                    <div
                      key={asg.id}
                      className="rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] px-4 py-2.5 flex items-center justify-between text-xs"
                    >
                      <span>
                        <strong className="capitalize text-[#5B21B6]">
                          {asg.domain.replace(/_/g, ' ')}:
                        </strong>{' '}
                        {asg.note}
                      </span>
                      <span
                        className={`font-bold ${
                          asg.completed ? 'text-[#059669]' : 'text-[#D97706]'
                        }`}
                      >
                        {asg.status.charAt(0).toUpperCase() + asg.status.slice(1)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
