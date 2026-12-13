import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileBarChart2,
  Gamepad2,
  GraduationCap,
  Mail,
  PenTool,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  UserPlus,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { ASSET_PATHS, PIN_ICON_OPTIONS, REWARD_SHOP_ITEMS } from '../data/sampleData';
import {
  addStudentByTeacher,
  assignQuestByTeacher,
  BackendDisconnectedError,
  createClassroom,
  fetchTeacherDashboard,
  TeacherDashboardData,
} from '../services/apiService';
import {
  AssessmentDomain,
  MascotId,
  PageRoute,
  SupportLevel,
  TeacherProfile,
} from '../types/app';
import { GameStarToken } from '../components/GameIcons';
import { MascotAvatar } from '../components/MascotAvatar';
import { MascotImage } from '../components/MascotImage';
import { ScreeningObservations } from '../components/ScreeningObservations';
import { deriveHandwritingConclusion } from '../services/handwritingConclusion';

interface TeacherDashboardPageProps {
  teacher: TeacherProfile;
  onNavigate?: (route: PageRoute) => void;
  onOpenStudentReport?: (studentId: string) => void;
}

function SupportLabel({ level }: { level: SupportLevel }) {
  if (level === 'On Track') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-display font-bold text-[#065F46]">
        <CheckCircle2 className="w-4 h-4 text-[#059669]" />
        <span>On Track</span>
      </span>
    );
  }
  if (level === 'Mild Support Suggested') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-display font-bold text-[#92400E]">
        <Sparkles className="w-4 h-4 text-[#D97706]" />
        <span>Mild Support</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-display font-bold text-[#9F1239]">
      <AlertCircle className="w-4 h-4 text-[#E11D48]" />
      <span>Targeted Support</span>
    </span>
  );
}

export function TeacherDashboardPage({
  teacher,
  onNavigate,
  onOpenStudentReport,
}: TeacherDashboardPageProps) {
  const [data, setData] = useState<TeacherDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [backendDisconnected, setBackendDisconnected] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [filterTier, setFilterTier] = useState<'all' | SupportLevel>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  const [copiedId, setCopiedId] = useState(false);
  const [showCreateClass, setShowCreateClass] = useState(false);
  const [className, setClassName] = useState('');
  const [classGrade, setClassGrade] = useState(teacher.gradeLevel || 'Grades 1–3');
  const [creatingClass, setCreatingClass] = useState(false);

  const [showAddStudent, setShowAddStudent] = useState(false);
  const [studentName, setStudentName] = useState('');
  const [studentAge, setStudentAge] = useState(7);
  const [studentSchool, setStudentSchool] = useState(teacher.schoolName || '');
  const [studentParentId, setStudentParentId] = useState('');
  const [studentMascot, setStudentMascot] = useState<MascotId>('fox');
  const [studentPinIcons, setStudentPinIcons] = useState<string[]>(['star', 'rainbow', 'acorn']);
  const [addingStudent, setAddingStudent] = useState(false);
  const [addStudentError, setAddStudentError] = useState('');
  const [newlyAddedStudent, setNewlyAddedStudent] = useState<{
    name: string;
    studentCode: string;
  } | null>(null);

  const [assignDomain, setAssignDomain] = useState<AssessmentDomain>('phonological');
  const [assignNote, setAssignNote] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [assignConfirmed, setAssignConfirmed] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setBackendDisconnected(false);
    setErrorMsg('');
    try {
      const res = await fetchTeacherDashboard();
      setData(res);
      if (res.students.length > 0) {
        setSelectedStudentId((prev) =>
          prev && res.students.some((s) => s.id === prev) ? prev : res.students[0].id
        );
      } else {
        setSelectedStudentId(null);
      }
    } catch (err) {
      if (err instanceof BackendDisconnectedError) {
        setBackendDisconnected(true);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load classroom data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const activeTeacher = data?.teacher ?? teacher;
  const students = data?.students ?? [];
  const classrooms = data?.classrooms ?? [];
  const allAssessments = data?.assessments ?? [];
  const allHandwriting = data?.handwritingAnalyses ?? [];
  const allActivities = data?.activityProgress ?? [];
  const allAssignments = data?.assignments ?? [];

  const handleCopyTeacherId = async () => {
    try {
      await navigator.clipboard.writeText(activeTeacher.teacherCode);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      setCopiedId(false);
    }
  };

  const handleCreateClassroom = async (e: FormEvent) => {
    e.preventDefault();
    if (!className.trim()) return;
    setCreatingClass(true);
    try {
      const res = await createClassroom({ name: className.trim(), gradeLevel: classGrade });
      setData((prev) =>
        prev ? { ...prev, classrooms: [res.classroom, ...prev.classrooms] } : prev
      );
      setClassName('');
      setShowCreateClass(false);
    } catch (err) {
      if (err instanceof BackendDisconnectedError) {
        setBackendDisconnected(true);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Could not create classroom.');
    } finally {
      setCreatingClass(false);
    }
  };

  const handleAddStudentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAddStudentError('');
    if (!studentName.trim() || !studentSchool.trim() || !studentParentId.trim()) {
      setAddStudentError('Student name, school name, and a verified Parent ID are required.');
      return;
    }
    if (studentPinIcons.length !== 3) {
      setAddStudentError('Please choose 3 secret picture PIN icons for the student.');
      return;
    }
    setAddingStudent(true);
    try {
      const res = await addStudentByTeacher({
        name: studentName.trim(),
        age: studentAge,
        schoolName: studentSchool.trim(),
        parentId: studentParentId.trim().toUpperCase(),
        mascot: studentMascot,
        secretPinIcons: studentPinIcons,
      });
      setData((prev) =>
        prev ? { ...prev, students: [res.student, ...prev.students] } : prev
      );
      setSelectedStudentId(res.student.id);
      setNewlyAddedStudent({
        name: res.student.name,
        studentCode: res.student.studentCode,
      });
      setStudentName('');
      setStudentParentId('');
      setShowAddStudent(false);
    } catch (err) {
      setAddStudentError(err instanceof Error ? err.message : 'Unable to add student.');
    } finally {
      setAddingStudent(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-14">
        <div className="game-card rounded-[2.25rem] bg-white/95 border-3 border-white p-10 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#EDE9FE] text-[#6D28D9] flex items-center justify-center mx-auto animate-pulse">
            <GraduationCap className="w-8 h-8" />
          </div>
          <h1 className="font-display font-bold text-2xl text-[#1E293B]">
            Loading Classroom Dashboard...
          </h1>
          <p className="text-sm text-[#475569]">
            Fetching your real connected student records and screening reports.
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
            {errorMsg || 'The classroom API server could not be reached. No student data is shown.'}
          </p>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="btn-tactile inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-b from-[#7C3AED] to-[#6D28D9] text-white font-display font-bold text-sm border-b-4 border-[#4C1D95] cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Retry Connection</span>
          </button>
        </div>
      </div>
    );
  }

  const filteredStudents = students.filter((s) => {
    const matchesTier =
      filterTier === 'all' || s.screening?.overallSupportLevel === filterTier;
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
      s.studentCode.toLowerCase().includes(searchQuery.trim().toLowerCase());
    return matchesTier && matchesSearch;
  });

  const selectedStudent =
    students.find((s) => s.id === selectedStudentId) ?? students[0] ?? null;

  const selectedAssessments = selectedStudent
    ? allAssessments.filter((a) => a.childId === selectedStudent.id)
    : [];
  const selectedHandwriting = selectedStudent
    ? allHandwriting.filter((h) => h.childId === selectedStudent.id)
    : [];
  const selectedActivities = selectedStudent
    ? allActivities.filter((a) => a.childId === selectedStudent.id)
    : [];
  const selectedAssignments = selectedStudent
    ? allAssignments.filter((a) => a.studentId === selectedStudent.id)
    : [];
  const handwritingConclusion = deriveHandwritingConclusion(selectedHandwriting);

  const screenedCount = students.filter((s) => s.screening !== null).length;
  const onTrackCount = students.filter(
    (s) => s.screening?.overallSupportLevel === 'On Track'
  ).length;
  const supportCount = students.filter(
    (s) =>
      s.screening !== null &&
      s.screening.overallSupportLevel !== 'On Track'
  ).length;

  const handleExportReport = () => {
    if (students.length === 0) return;
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      disclaimer:
        'Preliminary Screening Indicator Only — Not a Medical Diagnosis.',
      educator: activeTeacher.name,
      teacherId: activeTeacher.teacherCode,
      school: activeTeacher.schoolName,
      registeredStudentsCount: students.length,
      students: students.map((s) => ({
        id: s.id,
        studentCode: s.studentCode,
        name: s.name,
        age: s.age,
        school: s.schoolName,
        supportLevel: s.screening?.overallSupportLevel ?? 'Not screened yet',
        domains: s.screening?.domains ?? null,
        mlFeatures: s.screening?.featureVector ?? null,
      })),
    };

    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dyslexia-detect-screening-report-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleAssignSubmit = async () => {
    if (!selectedStudent) return;
    setAssigning(true);
    try {
      const res = await assignQuestByTeacher({
        studentId: selectedStudent.id,
        domain: assignDomain,
        note: assignNote,
      });
      setData((prev) =>
        prev ? { ...prev, assignments: [res.assignment, ...prev.assignments] } : prev
      );
      setAssignNote('');
      setAssignConfirmed(true);
      setTimeout(() => setAssignConfirmed(false), 2500);
    } catch (err) {
      if (err instanceof BackendDisconnectedError) {
        setBackendDisconnected(true);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Unable to assign quest.');
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-8">
      {/* Professor Owl Classroom Header */}
      <section className="game-card rounded-[2.5rem] bg-gradient-to-r from-[#EDE9FE] via-[#FFF9ED] to-[#E0F2FE] border-3 border-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="hidden sm:block w-24 h-24 rounded-3xl overflow-hidden border-3 border-white shadow-md shrink-0 bg-white">
            <MascotImage
              src={ASSET_PATHS.owlTeacher}
              alt="Professor Owl educator guide"
              fallbackTitle="Teacher Owl"
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-[#5B21B6]">
              <GraduationCap className="w-4 h-4" />
              <span>
                {activeTeacher.schoolName} · {activeTeacher.gradeLevel}
              </span>
            </div>
            <h1 className="font-display font-bold text-3xl sm:text-4xl text-[#1E293B]">
              {activeTeacher.name}’s Owl Treehouse Classroom
            </h1>
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white border-2 border-[#DDD6FE] shadow-xs">
                <span className="text-xs font-bold text-[#64748B]">Teacher ID:</span>
                <span className="font-mono font-bold text-sm text-[#5B21B6]">
                  {activeTeacher.teacherCode}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyTeacherId()}
                  className="text-[#6D28D9] hover:text-[#4C1D95] cursor-pointer"
                  aria-label="Copy Teacher ID"
                >
                  {copiedId ? <Check className="w-4 h-4 text-[#059669]" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
              <span className="text-xs font-semibold text-[#475569]">
                {students.length} registered student{students.length === 1 ? '' : 's'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#475569]">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#6D28D9]" />
                <span>{activeTeacher.email}</span>
              </span>
              {activeTeacher.phone && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#6D28D9]" />
                  <span>{activeTeacher.phone}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowAddStudent((prev) => !prev)}
            className="btn-tactile inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] text-white font-display font-bold text-sm border-b-4 border-[#065F46] cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Student</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCreateClass((prev) => !prev)}
            className="btn-tactile inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-white hover:bg-[#F5F3FF] text-[#5B21B6] font-display font-bold text-sm border-2 border-[#DDD6FE] border-b-4 border-b-[#C4B5FD] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Classroom</span>
          </button>

          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('ai-assistant')}
              className="btn-tactile inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-gradient-to-b from-[#FF8B4D] to-[#EA580C] text-white font-display font-bold text-sm border-b-4 border-[#9A3412] cursor-pointer"
            >
              <Bot className="w-4 h-4" />
              <span>AI Assistant</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportReport}
            disabled={students.length === 0}
            className="btn-tactile inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-gradient-to-b from-[#6366F1] to-[#4F46E5] disabled:opacity-45 text-white font-display font-bold text-sm border-b-4 border-[#312E81] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export JSON</span>
          </button>
        </div>
      </section>

      {/* Add Real Student Form */}
      {showAddStudent && (
        <section className="game-card rounded-[2.25rem] bg-gradient-to-b from-[#FFFDF7] to-[#ECFDF5] border-3 border-[#6EE7B7] p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-2xl text-[#1E293B]">
                Add New Student to Classroom
              </h2>
              <p className="text-sm text-[#475569]">
                Automatically links the student to your Teacher ID ({activeTeacher.teacherCode}) and their registered Parent ID.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddStudent(false)}
              className="p-2 rounded-xl bg-white border border-[#CBD5E1] text-[#64748B] cursor-pointer"
              aria-label="Close Add Student"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleAddStudentSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">Student Name *</label>
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#A7F3D0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">Age (5–12) *</label>
                <select
                  value={studentAge}
                  onChange={(e) => setStudentAge(Number(e.target.value))}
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
                  value={studentSchool}
                  onChange={(e) => setStudentSchool(e.target.value)}
                  placeholder="School Name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#A7F3D0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  Registered Parent ID *
                </label>
                <input
                  type="text"
                  value={studentParentId}
                  onChange={(e) => setStudentParentId(e.target.value.toUpperCase())}
                  placeholder="PAR-XXXXXX"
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
                    onClick={() => setStudentMascot(m)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold capitalize cursor-pointer ${
                      studentMascot === m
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
                  Picture PIN ({studentPinIcons.length}/3):
                </span>
                {PIN_ICON_OPTIONS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      setStudentPinIcons((prev) =>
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
                  {studentPinIcons
                    .map((id) => PIN_ICON_OPTIONS.find((o) => o.id === id)?.symbol)
                    .join(' ')}
                </span>
              </div>
            </div>

            {addStudentError && (
              <div className="rounded-xl bg-[#FFE4E6] border border-[#FDA4AF] px-4 py-2.5 text-xs font-bold text-[#9F1239]">
                {addStudentError}
              </div>
            )}

            <button
              type="submit"
              disabled={addingStudent}
              className="btn-tactile px-6 py-3 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] text-white font-display font-bold text-sm border-b-4 border-[#065F46] cursor-pointer disabled:opacity-60"
            >
              {addingStudent ? 'Adding Student...' : 'Register & Connect Student'}
            </button>
          </form>
        </section>
      )}

      {newlyAddedStudent && (
        <section className="rounded-3xl bg-[#ECFDF5] border-2 border-[#6EE7B7] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-sm text-[#065F46]">
            <CheckCircle2 className="w-5 h-5 text-[#059669] shrink-0" />
            <span>
              Registered <strong className="font-display">{newlyAddedStudent.name}</strong> with Student ID{' '}
              <strong className="font-mono bg-white px-2 py-0.5 rounded-lg border border-[#A7F3D0]">
                {newlyAddedStudent.studentCode}
              </strong>
              .
            </span>
          </div>
          <button
            type="button"
            onClick={() => setNewlyAddedStudent(null)}
            className="text-xs font-display font-bold text-[#047857] hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </section>
      )}

      {/* Classroom Management & Student Invite Card */}
      {(showCreateClass || classrooms.length > 0 || students.length === 0) && (
        <section className="game-card rounded-[2rem] bg-white/95 border-3 border-white p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display font-bold text-xl text-[#1E293B]">
                Invite Students &amp; Manage Classrooms
              </h2>
              <p className="text-sm text-[#475569]">
                Share your Teacher ID <span className="font-mono font-bold text-[#5B21B6]">{activeTeacher.teacherCode}</span> with families, or use <span className="font-bold">Add Student</span> above to connect students directly.
              </p>
            </div>
          </div>

          {showCreateClass && (
            <form
              onSubmit={handleCreateClassroom}
              className="rounded-2xl bg-[#F5F3FF] border-2 border-[#DDD6FE] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
            >
              <div>
                <label htmlFor="cls-name" className="block text-xs font-bold text-[#1E293B] mb-1">
                  Classroom Name
                </label>
                <input
                  id="cls-name"
                  type="text"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="Room 104 Morning Literacy"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#DDD6FE] text-sm focus:outline-none focus:border-[#6D28D9]"
                />
              </div>
              <div>
                <label htmlFor="cls-grade" className="block text-xs font-bold text-[#1E293B] mb-1">
                  Grade Level
                </label>
                <input
                  id="cls-grade"
                  type="text"
                  value={classGrade}
                  onChange={(e) => setClassGrade(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#DDD6FE] text-sm focus:outline-none focus:border-[#6D28D9]"
                />
              </div>
              <button
                type="submit"
                disabled={creatingClass || !className.trim()}
                className="btn-tactile px-5 py-2.5 rounded-xl bg-gradient-to-b from-[#7C3AED] to-[#6D28D9] text-white font-display font-bold text-sm border-b-4 border-[#4C1D95] cursor-pointer disabled:opacity-50"
              >
                {creatingClass ? 'Saving...' : 'Save Classroom'}
              </button>
            </form>
          )}

          {classrooms.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {classrooms.map((cls) => (
                <div
                  key={cls.id}
                  className="rounded-2xl bg-[#EDE9FE]/70 border-2 border-[#DDD6FE] px-4 py-2.5 flex items-center gap-3"
                >
                  <Users className="w-4 h-4 text-[#6D28D9]" />
                  <div>
                    <p className="font-display font-bold text-sm text-[#1E293B]">{cls.name}</p>
                    <p className="text-xs text-[#475569]">{cls.gradeLevel}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Playful KPI Trophy Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="game-card rounded-3xl bg-gradient-to-b from-[#F0F9FF] to-[#E0F2FE] border-2 border-white border-b-[5px] border-b-[#38BDF8] p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-[#0369A1]">Registered Students</p>
            <p className="font-display font-bold text-3xl text-[#1E293B] mt-1 tabular-nums">
              {students.length}
            </p>
          </div>
          <GameStarToken className="w-10 h-10" />
        </div>
        <div className="game-card rounded-3xl bg-gradient-to-b from-[#ECFDF5] to-[#D1FAE5] border-2 border-white border-b-[5px] border-b-[#10B981] p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-[#065F46]">On Track ({screenedCount} Screened)</p>
            <p className="font-display font-bold text-3xl text-[#1E293B] mt-1 tabular-nums">
              {onTrackCount}
            </p>
          </div>
          <span className="text-3xl" aria-hidden="true">
            🦉
          </span>
        </div>
        <div className="game-card rounded-3xl bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7] border-2 border-white border-b-[5px] border-b-[#F59E0B] p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-[#92400E]">Support Suggested / Targeted</p>
            <p className="font-display font-bold text-3xl text-[#1E293B] mt-1 tabular-nums">
              {supportCount}
            </p>
          </div>
          <span className="text-3xl" aria-hidden="true">
            🦊
          </span>
        </div>
      </section>

      {/* Empty State when 0 students are registered */}
      {students.length === 0 ? (
        <section className="game-card rounded-[2.5rem] bg-gradient-to-b from-[#FFFDF7] to-[#EDE9FE]/55 border-3 border-white p-8 sm:p-12 text-center space-y-6">
          <div className="w-44 h-44 mx-auto rounded-3xl overflow-hidden border-4 border-white shadow-md bg-[#FEF3C7]">
            <MascotImage
              src={ASSET_PATHS.heroDuo}
              alt="Felix the Fox and Ollie the Owl waiting for new explorers"
              fallbackTitle="Ready for Explorers"
            />
          </div>
          <div className="space-y-2 max-w-xl mx-auto">
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#1E293B]">
              No students registered yet.
            </h2>
            <p className="text-base text-[#475569]">
              No students registered yet. Add a student now or share your Teacher ID so families can register their children.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowAddStudent(true)}
              className="btn-tactile inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] text-white font-display font-bold text-sm border-b-4 border-[#065F46] cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add Student</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyTeacherId()}
              className="btn-tactile inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-b from-[#7C3AED] to-[#6D28D9] text-white font-display font-bold text-sm border-b-4 border-[#4C1D95] cursor-pointer"
            >
              {copiedId ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>
                {copiedId
                  ? `Copied ${activeTeacher.teacherCode}!`
                  : `Copy Invite ID (${activeTeacher.teacherCode})`}
              </span>
            </button>
          </div>
        </section>
      ) : (
        /* Classroom Roster + Student Quest Inspector */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="game-card lg:col-span-7 rounded-[2.25rem] bg-gradient-to-b from-[#FFFDF7] to-[#F5F3FF]/60 border-3 border-white p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-display font-bold text-2xl text-[#1E293B]">Explorer Roster</h2>
              <div className="relative">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name or STU ID..."
                  className="pl-10 pr-4 py-2.5 rounded-2xl bg-white border-2 border-[#DDD6FE] text-sm focus:outline-none focus:border-[#6D28D9]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white/80 rounded-2xl border-2 border-[#EDE9FE]">
              {(
                [
                  ['all', 'All Learners'],
                  ['On Track', 'On Track'],
                  ['Mild Support Suggested', 'Mild Support'],
                  ['Targeted Support Recommended', 'Targeted Support'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setFilterTier(val)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-display font-bold transition-colors cursor-pointer ${
                    filterTier === val
                      ? 'bg-[#6D28D9] text-white shadow-xs'
                      : 'text-[#64748B] hover:text-[#1E293B]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {filteredStudents.length === 0 ? (
              <div className="rounded-2xl bg-white/80 border-2 border-[#EDE9FE] p-6 text-center text-sm text-[#475569]">
                No registered students match the current filter or search.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredStudents.map((student) => {
                  const active = selectedStudent?.id === student.id;
                  const studentAssessments = allAssessments.filter((a) => a.childId === student.id);
                  const studentHandwriting = allHandwriting.filter((h) => h.childId === student.id);
                  const studentActivities = allActivities.filter((a) => a.childId === student.id);
                  const uniqueActivityTypes = new Set(studentActivities.map((a) => a.activityType)).size;
                  const activityAvg =
                    studentActivities.length > 0
                      ? Math.round(
                          studentActivities.reduce((sum, a) => sum + a.scorePct, 0) /
                            studentActivities.length
                        )
                      : null;
                  const latestHandwriting = studentHandwriting[0] ?? null;
                  const accessoryEmoji =
                    REWARD_SHOP_ITEMS.find((item) => item.id === student.equippedAccessory)?.emoji ||
                    null;

                  return (
                    <div
                      key={student.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setSelectedStudentId(student.id);
                        if (onOpenStudentReport) {
                          onOpenStudentReport(student.id);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedStudentId(student.id);
                          if (onOpenStudentReport) {
                            onOpenStudentReport(student.id);
                          }
                        }
                      }}
                      className={`w-full text-left rounded-2xl p-4 border-2 transition-all cursor-pointer space-y-3 ${
                        active
                          ? 'bg-[#EDE9FE]/90 border-[#6D28D9] shadow-sm'
                          : 'bg-white/95 border-white hover:border-[#C4B5FD] hover:shadow-xs'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <MascotAvatar
                            mascot={student.mascot}
                            accessoryEmoji={accessoryEmoji}
                            size="sm"
                          />
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-display font-bold text-base text-[#1E293B]">
                                {student.name}
                              </p>
                              <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] text-[#4338CA]">
                                {student.studentCode}
                              </span>
                            </div>
                            <p className="text-xs text-[#64748B]">
                              Age {student.age} · {student.schoolName || activeTeacher.schoolName} · Parent{' '}
                              {student.parentId}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedStudentId(student.id);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-[#F5F3FF] hover:bg-[#DDD6FE] text-[#5B21B6] font-display font-bold text-xs border border-[#DDD6FE] cursor-pointer"
                          >
                            Assign Quest
                          </button>
                          {onOpenStudentReport && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedStudentId(student.id);
                                onOpenStudentReport(student.id);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white font-display font-bold text-xs cursor-pointer"
                            >
                              <FileBarChart2 className="w-3.5 h-3.5" />
                              <span>View Student Report</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Real Assessment, Handwriting, and Learning Activity Statuses */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                        <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2">
                          <p className="text-[11px] font-display font-bold text-[#475569] flex items-center gap-1">
                            <FileBarChart2 className="w-3 h-3 text-[#4F46E5]" />
                            <span>Assessment Status</span>
                          </p>
                          {studentAssessments.length > 0 && student.screening ? (
                            <div className="mt-0.5 flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-[#1E293B]">
                                {studentAssessments.length} Done
                              </span>
                              <SupportLabel level={student.screening.overallSupportLevel} />
                            </div>
                          ) : (
                            <p className="text-xs font-semibold text-[#64748B] mt-0.5">
                              Not started yet
                            </p>
                          )}
                        </div>

                        <div className="rounded-xl bg-[#F0FDFA] border border-[#CCFBF1] px-3 py-2">
                          <p className="text-[11px] font-display font-bold text-[#0F766E] flex items-center gap-1">
                            <PenTool className="w-3 h-3 text-[#0D9488]" />
                            <span>Handwriting Status</span>
                          </p>
                          {latestHandwriting ? (
                            <p className="text-xs font-bold text-[#134E4A] mt-0.5">
                              {studentHandwriting.length} sample{studentHandwriting.length === 1 ? '' : 's'} ·{' '}
                              {latestHandwriting.analysisStatus === 'completed' && latestHandwriting.smoothnessPct !== null
                                ? `${latestHandwriting.smoothnessPct}% smooth${latestHandwriting.reversalDetected ? ' (Reversal)' : ''}`
                                : 'Analysis pending'}
                            </p>
                          ) : (
                            <p className="text-xs font-semibold text-[#64748B] mt-0.5">
                              No samples yet
                            </p>
                          )}
                        </div>

                        <div className="rounded-xl bg-[#F5F3FF] border border-[#E9D5FF] px-3 py-2">
                          <p className="text-[11px] font-display font-bold text-[#6D28D9] flex items-center gap-1">
                            <Gamepad2 className="w-3 h-3 text-[#7C3AED]" />
                            <span>Learning Progress</span>
                          </p>
                          {studentActivities.length > 0 ? (
                            <div className="mt-0.5 space-y-1">
                              <p className="text-xs font-bold text-[#4C1D95]">
                                {uniqueActivityTypes}/20 games · Avg {activityAvg}%
                              </p>
                              <div className="h-1.5 rounded-full bg-white overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#7C3AED]"
                                  style={{
                                    width: `${Math.min(100, Math.max(8, Math.round((uniqueActivityTypes / 20) * 100)))}%`,
                                  }}
                                />
                              </div>
                            </div>
                          ) : (
                            <p className="text-xs font-semibold text-[#64748B] mt-0.5">
                              0 activities completed
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Selected Student Detail & Quest Assignment */}
          {selectedStudent && (
            <section className="game-card lg:col-span-5 rounded-[2.25rem] bg-gradient-to-b from-[#FFFDF7] to-[#EDE9FE]/70 border-3 border-white p-6 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-4">
                  <MascotAvatar mascot={selectedStudent.mascot} size="lg" />
                  <div>
                    <h2 className="font-display font-bold text-2xl text-[#1E293B]">
                      {selectedStudent.name}
                    </h2>
                    <p className="text-xs font-semibold text-[#64748B]">
                      {selectedStudent.studentCode} · Age {selectedStudent.age} · {selectedStudent.stars}★
                    </p>
                  </div>
                </div>
                {onOpenStudentReport && (
                  <button
                    type="button"
                    onClick={() => onOpenStudentReport(selectedStudent.id)}
                    className="btn-tactile inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border-2 border-[#C4B5FD] text-xs font-display font-bold text-[#5B21B6] cursor-pointer"
                  >
                    <FileBarChart2 className="w-4 h-4" />
                    <span>Full Report</span>
                  </button>
                )}
              </div>

              {selectedStudent.screening ? (
                <>
                  <div className="rounded-2xl bg-white/90 border-2 border-[#DDD6FE] p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#64748B]">
                        Preliminary Screening Tier
                      </span>
                      <SupportLabel level={selectedStudent.screening.overallSupportLevel} />
                    </div>
                    <p className="text-sm text-[#334155] leading-relaxed">
                      {selectedStudent.screening.summaryNote}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/90 border-2 border-[#DDD6FE] p-4 space-y-2">
                    <h3 className="font-display font-bold text-sm text-[#1E293B]">
                      Skill Observations (lowest saved score first)
                    </h3>
                    <ScreeningObservations assessments={selectedAssessments} age={selectedStudent.age} />
                  </div>

                </>
              ) : (
                <div className="rounded-2xl bg-white/90 border-2 border-[#DDD6FE] p-4 space-y-1.5">
                  <p className="font-display font-bold text-sm text-[#1E293B]">
                    No screening assessment completed yet.
                  </p>
                  <p className="text-xs text-[#475569]">
                    Progress will appear after the student completes assessments or handwriting checks.
                  </p>
                </div>
              )}

              <div className="rounded-2xl bg-[#F0FDFA]/90 border-2 border-[#99F6E4] p-4 space-y-3">
                <h3 className="font-display font-bold text-sm text-[#0F766E] flex items-center gap-2">
                  <PenTool className="w-4 h-4" />
                  <span>Handwriting Analysis – Overall Conclusion</span>
                </h3>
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
                  <p className="text-xs font-display font-bold text-[#312E81] mb-1.5">Personalized Teaching Recommendations</p>
                  <ul className="space-y-1">
                    {handwritingConclusion.recommendations.slice(0, 3).map((item, index) => (
                      <li key={index} className="text-xs text-[#475569]">• {item}</li>
                    ))}
                  </ul>
                </div>
                <p className="text-[11px] text-[#64758B]">
                  Samples analyzed: {handwritingConclusion.completedCount} of {handwritingConclusion.sampleCount}
                  {handwritingConclusion.latestDate
                    ? ` · Latest analysis: ${new Date(handwritingConclusion.latestDate).toLocaleDateString()}`
                    : ''}
                  {' · '}Status: {handwritingConclusion.status}
                </p>
              </div>

              {/* Recent Completed Assessments & Games */}
              <div className="rounded-2xl bg-white/85 border-2 border-[#E2E8F0] p-4 space-y-2">
                <h3 className="font-display font-bold text-sm text-[#1E293B]">
                  Recent Screening &amp; Games ({selectedAssessments.length + selectedActivities.length})
                </h3>
                {selectedAssessments.length === 0 && selectedActivities.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No learning activities completed yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedAssessments.slice(0, 3).map((sess) => (
                      <div
                        key={sess.id}
                        className="flex items-center justify-between text-xs text-[#334155] bg-[#F8FAFC] rounded-xl px-3 py-2"
                      >
                        <span className="font-semibold capitalize">
                          {sess.domain.replace(/_/g, ' ')}
                        </span>
                        <span className="font-mono font-bold">
                          {sess.scorePct}% ({sess.correctAnswers}/{sess.questionsAttempted || '?'})
                        </span>
                      </div>
                    ))}
                    {selectedActivities.slice(0, 2).map((act) => (
                      <div
                        key={act.id}
                        className="flex items-center justify-between text-xs text-[#334155] bg-[#ECFDF5] rounded-xl px-3 py-2"
                      >
                        <span className="font-semibold">{act.activityTitle}</span>
                        <span className="font-mono font-bold">{act.scorePct}%</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Assign Personalized Quest */}
              <div className="pt-2 border-t border-[#DDD6FE] space-y-3">
                <h3 className="font-display font-bold text-lg text-[#1E293B]">
                  Assign Personalized Quest
                </h3>
                <select
                  value={assignDomain}
                  onChange={(e) => setAssignDomain(e.target.value as AssessmentDomain)}
                  aria-label="Select quest domain"
                  className="w-full px-4 py-3 rounded-2xl bg-white border-2 border-[#DDD6FE] text-sm font-semibold"
                >
                  <option value="phonological">Phonological Awareness</option>
                  <option value="surface_word">Surface Word Recognition</option>
                  <option value="rapid_naming">Rapid Naming (RAN)</option>
                  <option value="visual_processing">Visual Processing &amp; Mirror Letters</option>
                  <option value="reading_comprehension">Reading Comprehension</option>
                  <option value="combined_phonological_ran">Combined Phonological &amp; RAN</option>
                  <option value="handwriting">Panda’s Trace Cave (Handwriting)</option>
                </select>
                <input
                  type="text"
                  value={assignNote}
                  onChange={(e) => setAssignNote(e.target.value)}
                  placeholder="Optional teacher note (e.g., Practice b/d 2x)"
                  className="w-full px-4 py-3 rounded-2xl bg-white border-2 border-[#DDD6FE] text-sm"
                />
                <button
                  type="button"
                  disabled={assigning}
                  onClick={() => void handleAssignSubmit()}
                  className="btn-tactile w-full py-3.5 rounded-2xl bg-gradient-to-b from-[#7C3AED] to-[#6D28D9] text-white font-display font-bold text-base border-b-[5px] border-[#4C1D95] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {assigning ? 'Sending...' : assignConfirmed ? 'Quest Sent!' : 'Send Quest to Explorer'}
                  </span>
                </button>

                {selectedAssignments.length > 0 && (
                  <div className="space-y-1.5 pt-2">
                    <p className="text-xs font-bold text-[#64748B]">Assigned Quests</p>
                    {selectedAssignments.slice(0, 3).map((asg) => (
                      <div
                        key={asg.id}
                        className="text-xs bg-white/80 border border-[#DDD6FE] rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <span className="truncate">
                          <span className="font-bold capitalize">{asg.domain.replace(/_/g, ' ')}:</span> {asg.note}
                          {asg.status === 'completed' && ` · ${asg.scorePct ?? 'No score'}% · ${asg.attempts ?? 'No attempts'} attempts`}
                        </span>
                        <span
                          className={`shrink-0 font-bold ${
                            asg.status === 'completed' ? 'text-[#059669]' : asg.status === 'started' ? 'text-[#4F46E5]' : 'text-[#D97706]'
                          }`}
                        >
                          {asg.status.charAt(0).toUpperCase() + asg.status.slice(1)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
