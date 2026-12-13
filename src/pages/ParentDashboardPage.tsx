import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  FileBarChart2,
  Gamepad2,
  Heart,
  Mail,
  PenTool,
  Phone,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  UserPlus,
  WifiOff,
  X,
} from 'lucide-react';
import {
  ASSET_PATHS,
  PERSONALIZED_ACTIVITIES,
  PIN_ICON_OPTIONS,
  REWARD_SHOP_ITEMS,
} from '../data/sampleData';
import {
  addChildByParent,
  BackendDisconnectedError,
  fetchParentDashboard,
  launchChildFromParent,
  ParentDashboardData,
} from '../services/apiService';
import {
  ChildProfile,
  MascotId,
  PageRoute,
  ParentProfile,
  SupportLevel,
} from '../types/app';
import { GameCoinToken, GameStarToken } from '../components/GameIcons';
import { MascotAvatar } from '../components/MascotAvatar';
import { MascotImage } from '../components/MascotImage';
import { ScreeningObservations } from '../components/ScreeningObservations';
import { deriveScreeningObservations } from '../services/screeningObservations';
import { deriveHandwritingConclusion } from '../services/handwritingConclusion';

interface ParentDashboardPageProps {
  parent: ParentProfile;
  onPlayChildQuest: (child: ChildProfile) => void;
  onNavigate: (route: PageRoute) => void;
  onOpenChildReport?: (childId: string) => void;
}

function SupportBadge({ level }: { level: SupportLevel }) {
  if (level === 'On Track') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-display font-bold text-[#065F46]">
        <CheckCircle2 className="w-4 h-4 text-[#059669]" />
        <span>On Track</span>
      </span>
    );
  }
  if (level === 'Mild Support Suggested') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-display font-bold text-[#92400E]">
        <Sparkles className="w-4 h-4 text-[#D97706]" />
        <span>Mild Support Suggested</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-display font-bold text-[#9F1239]">
      <AlertCircle className="w-4 h-4 text-[#E11D48]" />
      <span>Targeted Support Recommended</span>
    </span>
  );
}

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function ParentDashboardPage({
  parent,
  onPlayChildQuest,
  onNavigate,
  onOpenChildReport,
}: ParentDashboardPageProps) {
  const [data, setData] = useState<ParentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [backendDisconnected, setBackendDisconnected] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [launchingChild, setLaunchingChild] = useState(false);

  const [showAddChild, setShowAddChild] = useState(false);
  const [childName, setChildName] = useState('');
  const [childAge, setChildAge] = useState(7);
  const [childSchool, setChildSchool] = useState('');
  const [childTeacherId, setChildTeacherId] = useState('');
  const [childMascot, setChildMascot] = useState<MascotId>('fox');
  const [childPinIcons, setChildPinIcons] = useState<string[]>(['star', 'rainbow', 'acorn']);
  const [addingChild, setAddingChild] = useState(false);
  const [addChildError, setAddChildError] = useState('');
  const [newlyAddedChild, setNewlyAddedChild] = useState<{
    name: string;
    studentCode: string;
  } | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setBackendDisconnected(false);
    setErrorMsg('');
    try {
      const res = await fetchParentDashboard();
      setData(res);
      if (res.children.length > 0) {
        setSelectedChildId((prev) =>
          prev && res.children.some((c) => c.id === prev) ? prev : res.children[0].id
        );
      } else {
        setSelectedChildId(null);
      }
    } catch (err) {
      if (err instanceof BackendDisconnectedError) {
        setBackendDisconnected(true);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load family dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const activeParent = data?.parent ?? parent;
  const availableChildren = data?.children ?? [];
  const allAssessments = data?.assessments ?? [];
  const allHandwriting = data?.handwritingAnalyses ?? [];
  const allActivities = data?.activityProgress ?? [];
  const allAssignments = data?.assignments ?? [];

  const handleCopyParentId = async () => {
    try {
      await navigator.clipboard.writeText(activeParent.parentCode);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      setCopiedId(false);
    }
  };

  const handleLaunchChild = async (childId: string) => {
    setLaunchingChild(true);
    try {
      const launched = await launchChildFromParent(childId);
      onPlayChildQuest(launched);
    } catch (err) {
      if (err instanceof BackendDisconnectedError) {
        setBackendDisconnected(true);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Unable to launch child quest.');
    } finally {
      setLaunchingChild(false);
    }
  };

  const handleAddChildSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAddChildError('');
    if (!childName.trim() || !childSchool.trim() || !childTeacherId.trim()) {
      setAddChildError('Child name, school name, and a registered Teacher ID are required.');
      return;
    }
    if (childPinIcons.length !== 3) {
      setAddChildError('Please pick 3 secret picture PIN icons.');
      return;
    }
    setAddingChild(true);
    try {
      const res = await addChildByParent({
        name: childName.trim(),
        age: childAge,
        schoolName: childSchool.trim(),
        teacherId: childTeacherId.trim().toUpperCase(),
        mascot: childMascot,
        secretPinIcons: childPinIcons,
      });
      setData((prev) =>
        prev ? { ...prev, children: [res.child, ...prev.children] } : prev
      );
      setSelectedChildId(res.child.id);
      setNewlyAddedChild({
        name: res.child.name,
        studentCode: res.child.studentCode,
      });
      setChildName('');
      setChildSchool('');
      setChildTeacherId('');
      setShowAddChild(false);
    } catch (err) {
      setAddChildError(err instanceof Error ? err.message : 'Unable to add child profile.');
    } finally {
      setAddingChild(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-14">
        <div className="game-card rounded-[2.25rem] bg-white/95 border-3 border-white p-10 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#FEF3C7] text-[#EA580C] flex items-center justify-center mx-auto animate-pulse">
            <Heart className="w-8 h-8" />
          </div>
          <h1 className="font-display font-bold text-2xl text-[#1E293B]">
            Loading Family Hub...
          </h1>
          <p className="text-sm text-[#475569]">
            Fetching your real connected children and learning progress.
          </p>
        </div>
      </div>
    );
  }

  if (backendDisconnected || (errorMsg && !data)) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-14">
        <div className="game-card rounded-[2.25rem] bg-gradient-to-b from-[#FFFDF7] to-[#FFE4E6]/60 border-3 border-white p-10 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center mx-auto">
            <WifiOff className="w-8 h-8" />
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#1E293B]">
            Backend not connected
          </h1>
          <p className="text-sm text-[#475569] max-w-md mx-auto">
            {errorMsg || 'The family API server could not be reached. No child data is shown.'}
          </p>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="btn-tactile inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-b from-[#FF8B4D] to-[#EA580C] text-white font-display font-bold text-sm border-b-4 border-[#9A3412] cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Retry Connection</span>
          </button>
        </div>
      </div>
    );
  }

  const child =
    availableChildren.find((c) => c.id === selectedChildId) ?? availableChildren[0] ?? null;

  const childAssessments = child
    ? allAssessments.filter((a) => a.childId === child.id)
    : [];
  const childHandwriting = child
    ? allHandwriting.filter((h) => h.childId === child.id)
    : [];
  const childActivities = child
    ? allActivities.filter((a) => a.childId === child.id)
    : [];
  const childAssignments = child
    ? allAssignments.filter((a) => a.studentId === child.id)
    : [];
  const childObservations = child
    ? deriveScreeningObservations(childAssessments, child.age)
    : [];
  const handwritingConclusion = deriveHandwritingConclusion(childHandwriting);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-8">
      {/* Mama Bear Family Treehouse Banner */}
      <section className="game-card rounded-[2.5rem] bg-gradient-to-r from-[#FEF3C7] via-[#FFF9ED] to-[#E0F2FE] border-3 border-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="hidden sm:block w-24 h-24 rounded-3xl overflow-hidden border-3 border-white shadow-md shrink-0 bg-white">
            <MascotImage src={ASSET_PATHS.bearParent} alt="Mama Bear guide" fallbackTitle="Family Guide" />
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-[#B45309]">
              <Heart className="w-4 h-4" />
              <span>Family Treehouse Hub</span>
            </div>
            <h1 className="font-display font-bold text-3xl sm:text-4xl text-[#1E293B]">
              Welcome, {activeParent.name}
            </h1>
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white border-2 border-[#FCD34D] shadow-xs">
                <span className="text-xs font-bold text-[#78350F]">Parent ID:</span>
                <span className="font-mono font-bold text-sm text-[#B45309]">
                  {activeParent.parentCode}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyParentId()}
                  className="text-[#D97706] hover:text-[#92400E] cursor-pointer"
                  aria-label="Copy Parent ID"
                >
                  {copiedId ? <Check className="w-4 h-4 text-[#059669]" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
              <span className="text-xs font-semibold text-[#475569]">
                {availableChildren.length} connected child{availableChildren.length === 1 ? '' : 'ren'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#475569]">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#D97706]" />
                <span>{activeParent.email}</span>
              </span>
              {activeParent.phone && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#D97706]" />
                  <span>{activeParent.phone}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowAddChild((prev) => !prev)}
            className="btn-tactile inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] text-white font-display font-bold text-sm border-b-4 border-[#065F46] cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Child</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('ai-assistant')}
            className="btn-tactile inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-white hover:bg-[#FEF3C7] text-[#B45309] font-display font-bold text-sm border-2 border-[#FCD34D] border-b-4 cursor-pointer"
          >
            <Bot className="w-4 h-4" />
            <span>AI Support Guide</span>
          </button>

          {child && (
            <>
              {availableChildren.length > 1 && (
                <select
                  value={child.id}
                  onChange={(e) => setSelectedChildId(e.target.value)}
                  aria-label="Select child profile"
                  className="px-4 py-3 rounded-2xl border-2 border-[#FCD34D] bg-white font-display font-bold text-sm"
                >
                  {availableChildren.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.studentCode})
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => {
                  const readingScore =
                    child.screening?.domains.reading ??
                    child.screening?.domains.reading_comprehension ??
                    child.screening?.domains.phonological ??
                    null;
                  const spellingScore =
                    child.screening?.domains.spelling ??
                    child.screening?.domains.surface_word ??
                    null;
                  const domainRows = child.screening
                    ? Object.entries(child.screening.domains)
                        .filter(([, val]) => val !== null && val !== undefined)
                        .map(
                          ([key, val]) =>
                            `<tr><td>${escapeHtml(key.replace(/_/g, ' '))}</td><td>${escapeHtml(val)}%</td></tr>`
                        )
                        .join('')
                    : '<tr><td colspan="2">No screening assessments completed yet.</td></tr>';
                  const difficultyItems =
                    child.screening && child.screening.learningDifficulties.length > 0
                      ? child.screening.learningDifficulties
                          .map((d) => `<li>${escapeHtml(d)}</li>`)
                          .join('')
                      : '<li>No difficulty markers recorded yet.</li>';
                  const recItems =
                    child.screening && child.screening.recommendations.length > 0
                      ? child.screening.recommendations
                          .map((r) => `<li>${escapeHtml(r)}</li>`)
                          .join('')
                      : '<li>Complete a preliminary screening assessment to generate tailored recommendations.</li>';
                  const hwRows =
                    childHandwriting.length > 0
                      ? childHandwriting
                          .map((hw) =>
                            hw.analysisStatus === 'completed' && hw.smoothnessPct !== null
                              ? `<li>Letter/Word "${escapeHtml(hw.targetLetter)}" (${escapeHtml(hw.sourceType)}): ${escapeHtml(hw.smoothnessPct)}% smoothness — ${escapeHtml(hw.reversalDetected ? 'Reversal indicator noted' : 'Direction clear')} — ${escapeHtml(hw.feedbackText)}</li>`
                              : `<li>Letter/Word "${escapeHtml(hw.targetLetter)}" (${escapeHtml(hw.sourceType)}): Analysis pending (sample saved to ${escapeHtml(hw.studentCode || child.studentCode)}) — Handwriting alone cannot diagnose dyslexia.</li>`
                          )
                          .join('')
                      : '<li>No handwriting analysis completed yet.</li>';
                  const actRows =
                    childActivities.length > 0
                      ? childActivities
                          .map(
                            (act) =>
                              `<li>${escapeHtml(act.activityTitle)}: ${escapeHtml(act.scorePct)}% (${escapeHtml(act.correctAnswers)}/${escapeHtml(act.questionsAttempted)})</li>`
                          )
                          .join('')
                      : '<li>No learning activities completed yet.</li>';
                  const observationRows =
                    childObservations.length > 0
                      ? childObservations
                          .map(
                            (observation) =>
                              `<li><strong>${escapeHtml(observation.label)}: ${escapeHtml(observation.scorePct)}% (${escapeHtml(observation.difficulty)}${observation.needsMostSupport ? ', Needs Most Support' : ''})</strong><br />${escapeHtml(observation.explanation)}<br /><strong>Suggested activities:</strong> ${escapeHtml(observation.activities.map((activity) => activity.title).join(', ') || 'No age-adapted activities available')}</li>`
                          )
                          .join('')
                      : '<li>No saved screening answers are available. No skill scores or recommendations are inferred.</li>';

                  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Progress Report - ${escapeHtml(child.name)}</title>
<style>
  @page { size: A4 portrait; margin: 6mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #ffffff; color: #1e293b; font-family: Arial, sans-serif; font-size: 10px; line-height: 1.28; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .report-sheet { width: 100%; max-width: 198mm; margin: 0 auto; padding: 6px; }
  .banner { background: #fffbeb; border: 1.5px solid #fcd34d; border-radius: 8px; padding: 5px 10px; margin-bottom: 6px; color: #78350f; font-size: 10px; }
  h1 { margin: 0 0 6px; font-size: 16px; color: #1e293b; }
  h2 { margin: 0 0 5px; font-size: 12px; color: #312e81; border-bottom: 1px solid #e2e8f0; padding-bottom: 2px; }
  p { margin: 2px 0; }
  ul, ol { margin: 3px 0 0; padding-left: 15px; }
  li { margin-bottom: 2.5px; }
  .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 7px 10px; margin-bottom: 6px; background: #ffffff; break-inside: avoid; page-break-inside: avoid; }
  .summary-card { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 12px; }
  .report-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; align-items: start; }
  .report-grid .card { margin-bottom: 0; }
  .span-2 { grid-column: span 2; }
  table { width: 100%; border-collapse: collapse; font-size: 10px; }
  th, td { border-bottom: 1px solid #e2e8f0; padding: 2.5px 4px; text-align: left; text-transform: capitalize; }
  @media print {
    html, body { width: 210mm; height: 297mm; overflow: hidden; }
    .report-sheet { max-width: none; width: 100%; padding: 0; }
  }
</style>
</head>
<body>
  <div class="report-sheet" id="report-sheet">
    <div class="banner"><strong>Preliminary Screening Indicators Only — Not a Medical Diagnosis.</strong></div>
    <h1>Dyslexia Detect AI — Child Progress Report</h1>
    <div class="card summary-card">
      <p><strong>Parent:</strong> ${escapeHtml(activeParent.name)} (${escapeHtml(activeParent.parentCode)})</p>
      <p><strong>Child:</strong> ${escapeHtml(child.name)} (${escapeHtml(child.studentCode)}) · Age ${escapeHtml(child.age)} · ${escapeHtml(child.schoolName)}</p>
      <p><strong>Generated:</strong> ${escapeHtml(new Date().toLocaleString())}</p>
      <p><strong>Reading Progress:</strong> ${readingScore !== null ? `${escapeHtml(readingScore)}%` : 'Not completed yet'} · <strong>Spelling Progress:</strong> ${spellingScore !== null ? `${escapeHtml(spellingScore)}%` : 'Not completed yet'}</p>
    </div>
    <div class="report-grid">
      <div class="card">
        <h2>Assessment Domain Scores (${escapeHtml(childAssessments.length)} sessions)</h2>
        <table><thead><tr><th>Skill Domain</th><th>Score</th></tr></thead><tbody>${domainRows}</tbody></table>
      </div>
      <div class="card">
        <h2>Learning Difficulties &amp; Recommendations</h2>
        <p><strong>Indicators:</strong></p><ul>${difficultyItems}</ul>
        <p><strong>Recommendations:</strong></p><ul>${recItems}</ul>
      </div>
      <div class="card span-2">
        <h2>Preliminary Skill Observations — Weakest to Strongest</h2>
        <p>Age-adapted activity suggestions are based on the child's saved answers. These are educational screening observations, not a diagnosis.</p>
        <ol>${observationRows}</ol>
      </div>
      <div class="card">
        <h2>Handwriting Analysis Status (${escapeHtml(childHandwriting.length)} samples)</h2>
        <ul>${hwRows}</ul>
      </div>
      <div class="card">
        <h2>Completed Learning Activities (${escapeHtml(childActivities.length)})</h2>
        <ul>${actRows}</ul>
      </div>
    </div>
  </div>
  <script>
    (function () {
      function fitSingleA4Page() {
        var sheet = document.getElementById('report-sheet');
        if (!sheet) return;
        sheet.style.zoom = '1';
        var maxHeightPx = 1040;
        var currentHeight = sheet.scrollHeight;
        if (currentHeight > maxHeightPx) {
          var ratio = Math.max(0.45, Math.min(1, maxHeightPx / currentHeight));
          sheet.style.zoom = String(ratio.toFixed(3));
        }
      }
      window.addEventListener('DOMContentLoaded', fitSingleA4Page);
      window.addEventListener('beforeprint', fitSingleA4Page);
    })();
  </script>
</body>
</html>`;

                  const blob = new Blob([html], { type: 'text/html' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${child.studentCode.toLowerCase()}-progress-report-${new Date().toISOString().slice(0, 10)}.html`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="btn-tactile inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-gradient-to-b from-[#6366F1] to-[#4F46E5] text-white font-display font-bold text-sm border-b-4 border-[#312E81] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download Report</span>
              </button>

              <button
                type="button"
                disabled={launchingChild}
                onClick={() => void handleLaunchChild(child.id)}
                className="btn-tactile inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-b from-[#FF8B4D] to-[#EA580C] text-white font-display font-bold text-sm border-b-4 border-[#9A3412] cursor-pointer disabled:opacity-60"
              >
                <Compass className="w-4 h-4" />
                <span>{launchingChild ? 'Launching...' : 'Launch Child Quest'}</span>
              </button>
            </>
          )}
        </div>
      </section>

      {/* Add Child Modal / Card */}
      {showAddChild && (
        <section className="game-card rounded-[2.25rem] bg-gradient-to-b from-[#FFFDF7] to-[#ECFDF5] border-3 border-[#6EE7B7] p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-2xl text-[#1E293B]">
                Add &amp; Connect Child Explorer
              </h2>
              <p className="text-sm text-[#475569]">
                Automatically links to your Parent ID ({activeParent.parentCode}) and your child’s classroom Teacher ID.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddChild(false)}
              className="p-2 rounded-xl bg-white border border-[#CBD5E1] text-[#64748B] cursor-pointer"
              aria-label="Close Add Child"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleAddChildSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">Child Name *</label>
                <input
                  type="text"
                  value={childName}
                  onChange={(e) => setChildName(e.target.value)}
                  placeholder="Child Full Name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#A7F3D0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">Age (5–12) *</label>
                <select
                  value={childAge}
                  onChange={(e) => setChildAge(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#A7F3D0] text-sm"
                >
                  {[5, 6, 7, 8, 9, 10, 11, 12].map((yr) => (
                    <option key={yr} value={yr}>
                      {yr} years
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">School Name *</label>
                <input
                  type="text"
                  value={childSchool}
                  onChange={(e) => setChildSchool(e.target.value)}
                  placeholder="Sunnyvale Elementary"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#A7F3D0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  Registered Teacher ID *
                </label>
                <input
                  type="text"
                  value={childTeacherId}
                  onChange={(e) => setChildTeacherId(e.target.value.toUpperCase())}
                  placeholder="TCH-XXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#A7F3D0] font-mono text-sm uppercase"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-[#1E293B] mr-1">Avatar:</span>
                {(['fox', 'owl', 'panda', 'bunny'] as MascotId[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setChildMascot(m)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold capitalize cursor-pointer ${
                      childMascot === m
                        ? 'bg-[#059669] text-white border-[#065F46]'
                        : 'bg-white text-[#475569] border-[#CBD5E1]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-[#1E293B]">
                  Picture PIN ({childPinIcons.length}/3):
                </span>
                {PIN_ICON_OPTIONS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      setChildPinIcons((prev) =>
                        prev.length >= 3 ? [p.id] : [...prev, p.id]
                      )
                    }
                    className="px-2.5 py-1 rounded-xl bg-white border border-[#FCD34D] text-sm cursor-pointer"
                    title={p.label}
                  >
                    {p.symbol}
                  </button>
                ))}
                <span className="text-xs font-mono text-[#047857]">
                  {childPinIcons
                    .map((id) => PIN_ICON_OPTIONS.find((o) => o.id === id)?.symbol)
                    .join(' ')}
                </span>
              </div>
            </div>

            {addChildError && (
              <div className="rounded-xl bg-[#FFE4E6] border border-[#FDA4AF] px-4 py-2.5 text-xs font-bold text-[#9F1239]">
                {addChildError}
              </div>
            )}

            <button
              type="submit"
              disabled={addingChild}
              className="btn-tactile px-6 py-3 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] text-white font-display font-bold text-sm border-b-4 border-[#065F46] cursor-pointer disabled:opacity-60"
            >
              {addingChild ? 'Adding Child...' : 'Create & Connect Child'}
            </button>
          </form>
        </section>
      )}

      {newlyAddedChild && (
        <section className="rounded-3xl bg-[#ECFDF5] border-2 border-[#6EE7B7] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-sm text-[#065F46]">
            <CheckCircle2 className="w-5 h-5 text-[#059669] shrink-0" />
            <span>
              Connected <strong className="font-display">{newlyAddedChild.name}</strong> with Student ID{' '}
              <strong className="font-mono bg-white px-2 py-0.5 rounded-lg border border-[#A7F3D0]">
                {newlyAddedChild.studentCode}
              </strong>
              .
            </span>
          </div>
          <button
            type="button"
            onClick={() => setNewlyAddedChild(null)}
            className="text-xs font-display font-bold text-[#047857] hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </section>
      )}

      {/* Empty State when 0 children are connected */}
      {!child ? (
        <section className="game-card rounded-[2.5rem] bg-gradient-to-b from-[#FFFDF7] to-[#FEF3C7]/60 border-3 border-white p-8 sm:p-12 text-center space-y-6">
          <div className="w-44 h-44 mx-auto rounded-3xl overflow-hidden border-4 border-white shadow-md bg-[#FEF3C7]">
            <MascotImage
              src={ASSET_PATHS.bearParent}
              alt="Mama Bear ready to welcome your child"
              fallbackTitle="Connect Your Child"
            />
          </div>
          <div className="space-y-2 max-w-xl mx-auto">
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#1E293B]">
              No children connected yet.
            </h2>
            <p className="text-base text-[#475569]">
              Click <span className="font-bold">Add Child</span> above using your Parent ID and your child’s Teacher ID to connect your child’s Explorer profile.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowAddChild(true)}
              className="btn-tactile inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] text-white font-display font-bold text-sm border-b-4 border-[#065F46] cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add Child</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyParentId()}
              className="btn-tactile inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#FEF3C7] text-[#92400E] font-display font-bold text-sm border-b-4 border-[#F59E0B] cursor-pointer"
            >
              {copiedId ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>
                {copiedId
                  ? `Copied ${activeParent.parentCode}!`
                  : `Copy Parent ID (${activeParent.parentCode})`}
              </span>
            </button>
          </div>
        </section>
      ) : (
        <>
          <section className="game-card rounded-[2rem] bg-white border-3 border-[#E0E7FF] p-5 sm:p-7 space-y-4">
            <div>
              <h2 className="font-display font-bold text-xl text-[#1E293B]">
                {child.name}&apos;s Learning Skill Observations
              </h2>
              <p className="text-sm text-[#64748B] mt-1">
                Preliminary educational screening observations, ordered from weakest to strongest. Suggestions adapt to the child&apos;s age group.
              </p>
            </div>
            <ScreeningObservations assessments={childAssessments} age={child.age} />
          </section>

          {/* Connected Children Cards (click any child to open their real profile & full reports) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-2xl text-[#1E293B]">
                Your Connected Children ({availableChildren.length})
              </h2>
              <span className="text-xs font-semibold text-[#64748B]">
                Click any child card to open their complete profile and screening reports
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {availableChildren.map((c) => {
                const cAssessments = allAssessments.filter((a) => a.childId === c.id);
                const cHandwriting = allHandwriting.filter((h) => h.childId === c.id);
                const cActivities = allActivities.filter((a) => a.childId === c.id);
                const readingScore =
                  c.screening?.domains.reading_comprehension ??
                  c.screening?.domains.phonological ??
                  c.screening?.domains.reading ??
                  null;
                const spellingScore =
                  c.screening?.domains.spelling ??
                  c.screening?.domains.surface_word ??
                  null;
                const completedCoreSkills = [
                  c.screening?.domains.phonological,
                  c.screening?.domains.surface_word,
                  c.screening?.domains.rapid_naming,
                  c.screening?.domains.visual_processing,
                  c.screening?.domains.reading_comprehension,
                  c.screening?.domains.combined_phonological_ran,
                ].filter((val) => val !== null && val !== undefined).length;
                const latestHw = cHandwriting[0] ?? null;
                const accessoryEmoji =
                  REWARD_SHOP_ITEMS.find((item) => item.id === c.equippedAccessory)?.emoji || null;
                const isSelected = child.id === c.id;

                return (
                  <div
                    key={c.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setSelectedChildId(c.id);
                      if (onOpenChildReport) {
                        onOpenChildReport(c.id);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedChildId(c.id);
                        if (onOpenChildReport) {
                          onOpenChildReport(c.id);
                        }
                      }
                    }}
                    className={`game-card text-left rounded-[2rem] p-5 border-3 transition-all cursor-pointer space-y-4 ${
                      isSelected
                        ? 'bg-gradient-to-b from-[#FFFDF7] to-[#FEF3C7]/75 border-[#F59E0B]'
                        : 'bg-white/95 border-white hover:border-[#FCD34D]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <MascotAvatar
                          mascot={c.mascot}
                          accessoryEmoji={accessoryEmoji}
                          size="md"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display font-bold text-xl text-[#1E293B]">
                              {c.name}
                            </h3>
                            <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-lg bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]">
                              {c.studentCode}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-[#64748B] mt-0.5">
                            Age {c.age} · {c.schoolName || 'School not listed'} · Teacher {c.teacherId}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedChildId(c.id);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white border border-[#FCD34D] text-xs font-display font-bold text-[#92400E] hover:bg-[#FEF3C7] cursor-pointer"
                        >
                          Summary
                        </button>
                        {onOpenChildReport && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedChildId(c.id);
                              onOpenChildReport(c.id);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-display font-bold cursor-pointer"
                          >
                            <FileBarChart2 className="w-3.5 h-3.5" />
                            <span>View Report</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className="rounded-xl bg-white/90 border border-[#E2E8F0] px-3 py-2">
                        <span className="text-[11px] font-bold text-[#64748B] block">Assessments</span>
                        <span className="font-display font-bold text-[#1E293B]">
                          {cAssessments.length > 0
                            ? `${completedCoreSkills}/6 skills (${cAssessments.length})`
                            : 'Not started'}
                        </span>
                      </div>
                      <div className="rounded-xl bg-white/90 border border-[#E2E8F0] px-3 py-2">
                        <span className="text-[11px] font-bold text-[#64748B] block">Reading &amp; Spelling</span>
                        <span className="font-display font-bold text-[#1E293B]">
                          {readingScore !== null || spellingScore !== null
                            ? `R ${readingScore ?? '--'}% · S ${spellingScore ?? '--'}%`
                            : 'Pending'}
                        </span>
                      </div>
                      <div className="rounded-xl bg-[#F0FDFA] border border-[#CCFBF1] px-3 py-2">
                        <span className="text-[11px] font-bold text-[#0F766E] block">Handwriting</span>
                        <span className="font-display font-bold text-[#134E4A]">
                          {latestHw
                            ? latestHw.analysisStatus === 'completed' && latestHw.smoothnessPct !== null
                              ? `${cHandwriting.length} (${latestHw.smoothnessPct}%)`
                              : `${cHandwriting.length} (Pending)`
                            : 'No samples'}
                        </span>
                      </div>
                      <div className="rounded-xl bg-[#F5F3FF] border border-[#E9D5FF] px-3 py-2">
                        <span className="text-[11px] font-bold text-[#6D28D9] block">Activities</span>
                        <span className="font-display font-bold text-[#4C1D95]">
                          {cActivities.length} completed
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Child Adventure Overview + Weekly Star Jar */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="game-card lg:col-span-7 rounded-[2.25rem] bg-gradient-to-b from-[#FFFDF7] to-[#FEF9E7]/80 border-3 border-white p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <MascotAvatar
                    mascot={child.mascot}
                    accessoryEmoji={
                      REWARD_SHOP_ITEMS.find((item) => item.id === child.equippedAccessory)?.emoji ||
                      null
                    }
                    size="lg"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#1E293B]">
                        {child.name}
                      </h2>
                      <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-lg bg-[#FEF3C7] text-[#92400E]">
                        {child.studentCode}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 mt-1 text-sm font-bold text-[#475569]">
                      <span>Age {child.age} · {child.schoolName}</span>
                      <span className="inline-flex items-center gap-1 text-[#B45309]">
                        <GameStarToken className="w-4 h-4" />
                        {child.stars} Stars
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#EA580C]">
                        <GameCoinToken className="w-4 h-4" />
                        {child.coins} Coins
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-2">
                  <div className="rounded-2xl bg-white border-2 border-[#FDE68A] px-4 py-2.5 shadow-xs">
                    <p className="text-xs font-semibold text-[#64748B]">Preliminary Indicator</p>
                    {child.screening ? (
                      <SupportBadge level={child.screening.overallSupportLevel} />
                    ) : (
                      <span className="text-sm font-display font-bold text-[#64748B]">
                        Not assessed yet
                      </span>
                    )}
                  </div>
                  {onOpenChildReport && (
                    <button
                      type="button"
                      onClick={() => onOpenChildReport(child.id)}
                      className="btn-tactile inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border-2 border-[#DDD6FE] text-xs font-display font-bold text-[#5B21B6] cursor-pointer"
                    >
                      <FileBarChart2 className="w-3.5 h-3.5" />
                      <span>Full Screening &amp; Handwriting Report</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Explicit Assessment Completion, Reading Progress & Spelling Progress */}
              {(() => {
                const completedCore = [
                  child.screening?.domains.phonological,
                  child.screening?.domains.surface_word,
                  child.screening?.domains.rapid_naming,
                  child.screening?.domains.visual_processing,
                  child.screening?.domains.reading_comprehension,
                  child.screening?.domains.combined_phonological_ran,
                ].filter((val) => val !== null && val !== undefined).length;
                const readingPct =
                  child.screening?.domains.reading ??
                  child.screening?.domains.reading_comprehension ??
                  child.screening?.domains.phonological ??
                  null;
                const spellingPct =
                  child.screening?.domains.spelling ??
                  child.screening?.domains.surface_word ??
                  null;

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-2xl bg-white border-2 border-[#E2E8F0] px-4 py-3">
                      <p className="text-xs font-bold text-[#64748B]">Assessment Completion</p>
                      <p className="font-display font-bold text-lg text-[#1E293B] mt-0.5">
                        {childAssessments.length > 0
                          ? `${completedCore}/6 Core (${childAssessments.length} Done)`
                          : '0 Completed'}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#ECFDF5] border-2 border-[#A7F3D0] px-4 py-3">
                      <p className="text-xs font-bold text-[#065F46]">Reading Progress</p>
                      <p className="font-display font-bold text-lg text-[#064E3B] mt-0.5">
                        {readingPct !== null ? `${readingPct}%` : 'Not started'}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#FFFBEB] border-2 border-[#FCD34D] px-4 py-3">
                      <p className="text-xs font-bold text-[#92400E]">Spelling Progress</p>
                      <p className="font-display font-bold text-lg text-[#78350F] mt-0.5">
                        {spellingPct !== null ? `${spellingPct}%` : 'Not started'}
                      </p>
                    </div>
                  </div>
                );
              })()}

              {child.screening ? (
                <>
                  <p className="text-sm text-[#334155] bg-white/85 border-2 border-[#FDE68A] rounded-2xl p-4 leading-relaxed">
                    {child.screening.summaryNote}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {[
                      {
                        label: 'Phonological Awareness',
                        score: child.screening.domains.phonological ?? child.screening.domains.reading,
                        barGradient: 'from-[#34D399] to-[#059669]',
                        cardBg: 'bg-gradient-to-b from-[#ECFDF5] to-[#D1FAE5]',
                        borderColor: 'border-[#6EE7B7]',
                        emoji: '🦉',
                      },
                      {
                        label: 'Surface Word Recognition',
                        score: child.screening.domains.surface_word ?? child.screening.domains.spelling,
                        barGradient: 'from-[#FBBF24] to-[#D97706]',
                        cardBg: 'bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7]',
                        borderColor: 'border-[#FCD34D]',
                        emoji: '🐰',
                      },
                      {
                        label: 'Rapid Naming (RAN)',
                        score: child.screening.domains.rapid_naming,
                        barGradient: 'from-[#38BDF8] to-[#0284C7]',
                        cardBg: 'bg-gradient-to-b from-[#F0F9FF] to-[#E0F2FE]',
                        borderColor: 'border-[#7DD3FC]',
                        emoji: '⚡',
                      },
                      {
                        label: 'Visual Processing & Mirror',
                        score: child.screening.domains.visual_processing ?? child.screening.domains.recognition,
                        barGradient: 'from-[#A78BFA] to-[#6D28D9]',
                        cardBg: 'bg-gradient-to-b from-[#F5F3FF] to-[#EDE9FE]',
                        borderColor: 'border-[#C4B5FD]',
                        emoji: '🦊',
                      },
                      {
                        label: 'Reading Comprehension',
                        score: child.screening.domains.reading_comprehension,
                        barGradient: 'from-[#FB7185] to-[#E11D48]',
                        cardBg: 'bg-gradient-to-b from-[#FFF1F2] to-[#FFE4E6]',
                        borderColor: 'border-[#FDA4AF]',
                        emoji: '📖',
                      },
                      {
                        label: 'Handwriting Smoothness',
                        score: child.screening.domains.handwriting,
                        barGradient: 'from-[#FB923C] to-[#EA580C]',
                        cardBg: 'bg-gradient-to-b from-[#FFF7ED] to-[#FFEDD5]',
                        borderColor: 'border-[#FDBA74]',
                        emoji: '🐼',
                      },
                    ].map((dom) => (
                      <div
                        key={dom.label}
                        className={`rounded-3xl border-2 p-4 space-y-2 ${dom.cardBg} ${dom.borderColor}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 font-display font-bold text-sm text-[#1E293B]">
                            <span>{dom.emoji}</span>
                            <span>{dom.label}</span>
                          </span>
                          <span className="font-mono font-bold text-sm text-[#1E293B] tabular-nums">
                            {dom.score !== null && dom.score !== undefined ? `${dom.score}%` : '--'}
                          </span>
                        </div>
                        <div className="w-full h-3 rounded-full bg-white overflow-hidden border border-white/80 p-0.5">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${dom.barGradient} transition-all duration-500`}
                            style={{ width: `${dom.score ?? 0}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="rounded-2xl bg-white/85 border-2 border-[#FDE68A] p-6 text-center space-y-1.5">
                  <p className="font-display font-bold text-lg text-[#1E293B]">
                    No screening assessment completed yet.
                  </p>
                  <p className="text-sm text-[#475569]">
                    Launch a child adventure quest to generate real reading, recognition, spelling, and handwriting insights.
                  </p>
                </div>
              )}
            </section>

            {/* Weekly Reading Stars */}
            <section className="game-card lg:col-span-5 rounded-[2.25rem] bg-gradient-to-b from-[#FFFDF7] to-[#E0F2FE]/60 border-3 border-white p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-6 h-6 text-[#059669]" />
                  <h2 className="font-display font-bold text-2xl text-[#1E293B]">Weekly Star Trail</h2>
                </div>
                <GameStarToken className="w-7 h-7 animate-float-slow" />
              </div>

              {childAssessments.length === 0 && childActivities.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center bg-white/75 rounded-3xl p-6 border-2 border-white space-y-2">
                  <p className="font-display font-bold text-base text-[#1E293B]">
                    Progress will appear after the student completes activities.
                  </p>
                  <p className="text-xs text-[#475569]">
                    Stars earned from completed quests and games will chart automatically across the week.
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-7 gap-2 items-end h-52 pt-4 bg-white/70 rounded-3xl p-4 border-2 border-white">
                    {(() => {
                      const maxWeeklyStars = Math.max(
                        10,
                        ...child.weeklyStars.map((w) => w.stars)
                      );
                      return child.weeklyStars.map((entry, idx) => {
                        const heightPct =
                          entry.stars === 0
                            ? 6
                            : Math.max(14, Math.round((entry.stars / maxWeeklyStars) * 100));
                        return (
                          <div
                            key={`${entry.day}-${idx}`}
                            className="flex flex-col items-center justify-end h-full gap-2"
                          >
                            <span className="text-xs font-mono font-bold text-[#92400E] tabular-nums">
                              {entry.stars}
                            </span>
                            <div className="w-full max-w-[34px] flex-1 flex items-end">
                              <div
                                className="w-full rounded-t-2xl bg-gradient-to-t from-[#F59E0B] via-[#FBBF24] to-[#FDE68A] border border-[#F59E0B]/40 transition-all shadow-xs"
                                style={{ height: `${heightPct}%` }}
                              />
                            </div>
                            <span className="text-xs font-display font-bold text-[#475569]">
                              {entry.day}
                            </span>
                          </div>
                        );
                      });
                    })()}
                  </div>

                  <div className="rounded-2xl bg-white/85 border-2 border-[#BAE6FD] p-4 text-xs text-[#334155] space-y-1">
                    <p className="font-display font-bold text-sm text-[#0369A1]">
                      Activity Summary
                    </p>
                    <p className="font-mono tabular-nums">
                      {childAssessments.length} Assessments · {childHandwriting.length} Handwriting ·{' '}
                      {childActivities.length} Learning Games
                    </p>
                  </div>
                </>
              )}
            </section>
          </div>

          {/* Learning Difficulties, Recommendations, Handwriting Status & Completed Activities */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="game-card lg:col-span-6 rounded-[2.25rem] bg-gradient-to-b from-[#FFFDF7] to-[#FFF1F2]/55 border-3 border-white p-6 sm:p-8 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-[#E11D48]" />
                  <h2 className="font-display font-bold text-xl sm:text-2xl text-[#1E293B]">
                    Learning Difficulties &amp; Recommendations
                  </h2>
                </div>
              </div>
              <p className="text-xs font-semibold text-[#92400E] bg-[#FFFBEB] border border-[#FCD34D] rounded-xl px-3.5 py-2">
                Preliminary Screening Indicators Only — Not a Medical Diagnosis.
              </p>

              {!child.screening || childAssessments.length === 0 ? (
                <div className="rounded-2xl bg-white/85 border-2 border-[#FECDD3] p-5 text-sm text-[#475569] text-center">
                  No screening assessment completed yet. Insights and support recommendations will appear once {child.name} completes a reading, spelling, or skill screening.
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#9F1239] mb-2">
                      Identified Learning Indicators
                    </h3>
                    {child.screening.learningDifficulties.length === 0 ? (
                      <p className="text-sm text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3.5 py-2.5 font-semibold">
                        No difficulty markers flagged in completed sessions so far.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {child.screening.learningDifficulties.map((diff, idx) => (
                          <li
                            key={idx}
                            className="text-sm text-[#881337] bg-white border border-[#FECDD3] rounded-xl px-3.5 py-2.5"
                          >
                            {diff}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <h3 className="font-display font-bold text-sm text-[#312E81] mb-2">
                      Personalized Support Recommendations
                    </h3>
                    <ul className="space-y-2">
                      {child.screening.recommendations.map((rec, idx) => (
                        <li
                          key={idx}
                          className="text-sm text-[#312E81] bg-[#EEF2FF] border border-[#C7D2FE] rounded-xl px-3.5 py-2.5"
                        >
                          {rec}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* Handwriting Analysis – Overall Conclusion */}
              <div className="rounded-2xl bg-[#F0FDFA] border-2 border-[#99F6E4] p-4 space-y-3">
                <p className="font-display font-bold text-sm text-[#0F766E] flex items-center gap-2">
                  <PenTool className="w-4 h-4" />
                  <span>Handwriting Analysis – Overall Conclusion</span>
                </p>
                <p className="text-xs text-[#134E4A] leading-relaxed">
                  {handwritingConclusion.overall}
                </p>
                <div className="grid sm:grid-cols-2 gap-2">
                  <div className="rounded-xl bg-white/80 border border-[#A7F3D0] p-3">
                    <p className="text-xs font-display font-bold text-[#065F46] mb-1.5">Identified Strengths</p>
                    <ul className="space-y-1">
                      {handwritingConclusion.strengths.slice(0, 3).map((item, index) => (
                        <li key={index} className="text-xs text-[#475569]">• {item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl bg-white/80 border border-[#FDE68A] p-3">
                    <p className="text-xs font-display font-bold text-[#92400E] mb-1.5">Areas Requiring Improvement</p>
                    <ul className="space-y-1">
                      {handwritingConclusion.improvements.slice(0, 3).map((item, index) => (
                        <li key={index} className="text-xs text-[#475569]">• {item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] p-3">
                  <p className="text-xs font-display font-bold text-[#312E81] mb-1.5">Personalized Support Recommendations</p>
                  <ul className="space-y-1">
                    {handwritingConclusion.recommendations.slice(0, 3).map((item, index) => (
                      <li key={index} className="text-xs text-[#475569]">• {item}</li>
                    ))}
                  </ul>
                </div>
                <p className="text-[11px] text-[#64748B]">
                  Samples analyzed: {handwritingConclusion.completedCount} of {handwritingConclusion.sampleCount}
                  {handwritingConclusion.latestDate
                    ? ` · Latest analysis: ${new Date(handwritingConclusion.latestDate).toLocaleDateString()}`
                    : ''}
                  {' · '}Status: {handwritingConclusion.status}
                </p>
              </div>
            </section>

            {/* Real Completed Learning Activities */}
            <section className="game-card lg:col-span-6 rounded-[2.25rem] bg-gradient-to-b from-[#FFFDF7] to-[#EDE9FE]/50 border-3 border-white p-6 sm:p-8 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Gamepad2 className="w-5 h-5 text-[#6D28D9]" />
                  <h2 className="font-display font-bold text-xl sm:text-2xl text-[#1E293B]">
                    Completed Learning Activities ({childActivities.length})
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-display font-bold text-[#5B21B6]">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{childAssessments.length} Screenings</span>
                </span>
              </div>

              {childActivities.length === 0 ? (
                <div className="rounded-2xl bg-white/85 border-2 border-[#DDD6FE] p-6 text-center space-y-1.5">
                  <p className="font-display font-bold text-base text-[#1E293B]">
                    No learning activities completed yet.
                  </p>
                  <p className="text-xs text-[#475569]">
                    Real game scores, stars, and completion dates will appear here once {child.name} plays the learning mini-games.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                  {childActivities.map((act) => (
                    <div
                      key={act.id}
                      className="rounded-2xl bg-white border-2 border-[#E9D5FF] px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-display font-bold text-sm text-[#4C1D95]">
                          {act.activityTitle}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {act.correctAnswers}/{act.questionsAttempted} correct ·{' '}
                          {new Date(act.completedAtIso).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-display font-bold text-base text-[#5B21B6]">
                          {act.scorePct}%
                        </p>
                        <p className="text-[11px] font-bold text-[#B45309]">
                          +{act.starsEarned}★ · +{act.coinsEarned}c
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Learning Activities & Playful Home Practice */}
          <section className="game-card rounded-[2.25rem] bg-gradient-to-b from-[#FFFDF7] to-[#D1FAE5]/45 border-3 border-white p-6 sm:p-8 space-y-5">
            <div>
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#1E293B]">
                Suggested Home Adventures
              </h2>
              <p className="text-sm text-[#475569]">
                Cozy screen-free activities and teacher assignments matched to your child’s real quest results.
              </p>
            </div>

            {(() => {
              const suggestedHome = PERSONALIZED_ACTIVITIES.filter((act) =>
                child.screening?.recommendedFocus.includes(act.domain)
              );
              if (suggestedHome.length === 0 && childAssignments.length === 0) {
                return (
                  <div className="rounded-3xl bg-white/85 border-2 border-[#A7F3D0] p-6 text-center space-y-1.5">
                    <p className="font-display font-bold text-lg text-[#1E293B]">
                      No personalized home suggestions unlocked yet.
                    </p>
                    <p className="text-sm text-[#475569]">
                      Home adventures tailored to specific reading or spelling needs will unlock after {child.name} completes a screening assessment or receives a teacher assignment.
                    </p>
                  </div>
                );
              }
              return (
                <div className="space-y-4">
                  {childAssignments.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {childAssignments.map((asg) => (
                        <div
                          key={asg.id}
                          className="rounded-2xl bg-white border-2 border-[#C4B5FD] p-4 flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="font-display font-bold text-sm text-[#5B21B6] capitalize">
                              Teacher Quest: {asg.domain.replace(/_/g, ' ')}
                            </p>
                            <p className="text-xs text-[#475569] mt-0.5">{asg.note}</p>
                          </div>
                          <span
                            className={`text-xs font-display font-bold px-2.5 py-1 rounded-xl shrink-0 ${
                              asg.completed
                                ? 'bg-[#D1FAE5] text-[#065F46]'
                                : 'bg-[#FEF3C7] text-[#92400E]'
                            }`}
                          >
                            {asg.completed ? 'Done' : 'Pending'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {suggestedHome.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {suggestedHome.map((act) => (
                        <div
                          key={act.id}
                          className="rounded-3xl bg-white/90 border-2 border-[#A7F3D0] p-6 space-y-3 shadow-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display font-bold text-xl text-[#1E293B]">{act.title}</h3>
                            <span className="text-xs font-display font-bold text-[#059669] bg-[#D1FAE5] px-3 py-1 rounded-xl shrink-0">
                              {act.durationMinutes} min · {act.ageRange}
                            </span>
                          </div>
                          <p className="text-sm text-[#475569]">{act.description}</p>
                          <div className="rounded-2xl bg-[#FEF3C7]/70 border border-[#FCD34D] p-3.5 text-sm text-[#78350F]">
                            <span className="font-bold">Mama Bear Tip: </span>
                            {act.homeTip}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
          </section>
        </>
      )}
    </div>
  );
}
