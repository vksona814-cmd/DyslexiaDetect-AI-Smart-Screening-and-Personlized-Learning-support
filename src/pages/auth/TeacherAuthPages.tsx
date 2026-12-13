import { FormEvent, useState } from 'react';
import { ArrowLeft, CheckCircle2, Copy, GraduationCap, Sparkles } from 'lucide-react';
import { ASSET_PATHS } from '../../data/sampleData';
import { ActiveUser, PageRoute, TeacherProfile } from '../../types/app';
import { loginTeacher, registerTeacher } from '../../services/apiService';
import { MascotImage } from '../../components/MascotImage';

interface TeacherAuthProps {
  onNavigate: (route: PageRoute) => void;
  onAuthSuccess: (user: ActiveUser) => void;
}

export function TeacherLoginPage({ onNavigate, onAuthSuccess }: TeacherAuthProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please enter both your teacher email and password.');
      return;
    }
    setLoading(true);
    try {
      const teacher = await loginTeacher({ email, password });
      onAuthSuccess(teacher);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-10">
      <button
        type="button"
        onClick={() => onNavigate('get-started')}
        className="btn-tactile inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/90 border border-[#DDD6FE] text-sm font-display font-bold text-[#475569] hover:text-[#1E293B] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Role Selection</span>
      </button>

      <div className="game-card grid grid-cols-1 lg:grid-cols-12 rounded-[2.25rem] overflow-hidden bg-gradient-to-br from-[#FFFDF7] to-[#F5F3FF] border-3 border-white">
        <div className="lg:col-span-5 bg-gradient-to-b from-[#EDE9FE] to-[#DDD6FE]/70 p-8 flex flex-col justify-between gap-6">
          <div className="space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#6D28D9] text-white flex items-center justify-center shadow-sm">
              <GraduationCap className="w-6 h-6" />
            </div>
            <h1 className="font-display font-bold text-3xl text-[#1E293B]">Teacher Sign In</h1>
            <p className="text-sm text-[#475569]">
              Access your classroom literacy screening dashboards, registered student breakdowns, and quest assignments.
            </p>
          </div>
          <div className="rounded-3xl overflow-hidden border-4 border-white aspect-square bg-white shadow-md">
            <MascotImage src={ASSET_PATHS.owlTeacher} alt="Professor Owl mascot" fallbackTitle="Teacher Owl" />
          </div>
        </div>

        <div className="lg:col-span-7 p-8 sm:p-10 space-y-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="teacher-login-email" className="block text-sm font-bold text-[#1E293B] mb-1.5">
                School Email
              </label>
              <input
                id="teacher-login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teacher@school.edu"
                className="w-full px-4 py-3.5 rounded-2xl bg-white border-2 border-[#DDD6FE] focus:border-[#6D28D9] focus:outline-none text-base"
              />
            </div>

            <div>
              <label htmlFor="teacher-login-pass" className="block text-sm font-bold text-[#1E293B] mb-1.5">
                Password
              </label>
              <input
                id="teacher-login-pass"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-4 py-3.5 rounded-2xl bg-white border-2 border-[#DDD6FE] focus:border-[#6D28D9] focus:outline-none text-base"
              />
            </div>

            {errorMsg && (
              <div className="rounded-2xl bg-[#FFE4E6] border-2 border-[#FDA4AF] px-4 py-3 text-sm font-semibold text-[#9F1239]">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-tactile w-full py-4 rounded-2xl bg-gradient-to-b from-[#7C3AED] to-[#6D28D9] text-white font-display font-bold text-lg border-b-[5px] border-[#4C1D95] cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Signing In...' : 'Sign In as Teacher'}
            </button>
          </form>

          <div className="pt-4 border-t border-[#DDD6FE]">
            <p className="text-center text-sm text-[#475569]">
              New educator?{' '}
              <button
                type="button"
                onClick={() => onNavigate('register-teacher')}
                className="font-bold text-[#6D28D9] hover:underline cursor-pointer"
              >
                Create Teacher Account
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TeacherRegisterPage({ onNavigate, onAuthSuccess }: TeacherAuthProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [gradeLevel, setGradeLevel] = useState('Grades 1–3');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [createdTeacher, setCreatedTeacher] = useState<TeacherProfile | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!name.trim() || !email.trim() || !phone.trim() || !schoolName.trim() || password.length < 4) {
      setErrorMsg(
        'Please fill in your full name, email, phone number, school name, and a password (4+ characters).'
      );
      return;
    }
    setLoading(true);
    try {
      const created = await registerTeacher({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        schoolName: schoolName.trim(),
        gradeLevel,
        password,
      });
      setCreatedTeacher(created);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to register teacher account.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyId = async () => {
    if (!createdTeacher) return;
    try {
      await navigator.clipboard.writeText(createdTeacher.teacherCode);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Clipboard unavailable in constrained iframe
    }
  };

  if (createdTeacher) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-12">
        <div className="game-card rounded-[2.25rem] bg-gradient-to-br from-[#FFFDF7] to-[#F5F3FF] border-3 border-white p-8 sm:p-10 text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-[#10B981] text-white flex items-center justify-center mx-auto shadow-md">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display font-bold text-3xl text-[#1E293B]">
              Welcome, {createdTeacher.name}!
            </h1>
            <p className="text-sm text-[#475569] max-w-lg mx-auto">
              Your Teacher account is saved in the database. Share your unique Teacher ID with parents and students when registering children.
            </p>
          </div>

          <div className="rounded-3xl bg-[#EDE9FE] border-2 border-[#C4B5FD] p-6 max-w-md mx-auto space-y-3">
            <span className="text-xs font-display font-bold uppercase tracking-wider text-[#5B21B6]">
              Your Unique Teacher ID
            </span>
            <div className="flex items-center justify-center gap-3">
              <span className="font-mono font-bold text-2xl sm:text-3xl text-[#1E293B]">
                {createdTeacher.teacherCode}
              </span>
              <button
                type="button"
                onClick={handleCopyId}
                className="btn-tactile inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#C4B5FD] text-xs font-bold text-[#5B21B6] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedId ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onAuthSuccess(createdTeacher)}
            className="btn-tactile inline-flex items-center gap-2 px-8 py-4 rounded-2xl bg-gradient-to-b from-[#7C3AED] to-[#6D28D9] text-white font-display font-bold text-lg border-b-[5px] border-[#4C1D95] cursor-pointer"
          >
            <Sparkles className="w-5 h-5" />
            <span>Open Classroom Dashboard</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-10">
      <button
        type="button"
        onClick={() => onNavigate('get-started')}
        className="btn-tactile inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/90 border border-[#DDD6FE] text-sm font-display font-bold text-[#475569] hover:text-[#1E293B] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Role Selection</span>
      </button>

      <div className="game-card grid grid-cols-1 lg:grid-cols-12 rounded-[2.25rem] overflow-hidden bg-gradient-to-br from-[#FFFDF7] to-[#F5F3FF] border-3 border-white">
        <div className="lg:col-span-5 bg-gradient-to-b from-[#EDE9FE] to-[#DDD6FE]/70 p-8 flex flex-col justify-between gap-6">
          <div className="space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#6D28D9] text-white flex items-center justify-center shadow-sm">
              <GraduationCap className="w-6 h-6" />
            </div>
            <h1 className="font-display font-bold text-3xl text-[#1E293B]">Teacher Registration</h1>
            <p className="text-sm text-[#475569]">
              Create your real educator workspace and receive a unique Teacher ID to invite students to your classroom.
            </p>
          </div>
          <div className="rounded-3xl overflow-hidden border-4 border-white aspect-square bg-white shadow-md">
            <MascotImage src={ASSET_PATHS.owlTeacher} alt="Professor Owl mascot" fallbackTitle="Teacher Owl" />
          </div>
        </div>

        <div className="lg:col-span-7 p-8 sm:p-10 space-y-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="t-reg-name" className="block text-sm font-bold text-[#1E293B] mb-1">
                Full Name *
              </label>
              <input
                id="t-reg-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ms. Elena Torres"
                className="w-full px-4 py-3 rounded-2xl bg-white border-2 border-[#DDD6FE] focus:border-[#6D28D9] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="t-reg-email" className="block text-sm font-bold text-[#1E293B] mb-1">
                  Email Address *
                </label>
                <input
                  id="t-reg-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="elena@school.edu"
                  className="w-full px-4 py-3 rounded-2xl bg-white border-2 border-[#DDD6FE] focus:border-[#6D28D9] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="t-reg-phone" className="block text-sm font-bold text-[#1E293B] mb-1">
                  Phone Number *
                </label>
                <input
                  id="t-reg-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 555 234 5678"
                  className="w-full px-4 py-3 rounded-2xl bg-white border-2 border-[#DDD6FE] focus:border-[#6D28D9] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="t-reg-school" className="block text-sm font-bold text-[#1E293B] mb-1">
                  School Name *
                </label>
                <input
                  id="t-reg-school"
                  type="text"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="Sunnyvale Elementary"
                  className="w-full px-4 py-3 rounded-2xl bg-white border-2 border-[#DDD6FE] focus:border-[#6D28D9] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="t-reg-grade" className="block text-sm font-bold text-[#1E293B] mb-1">
                  Grade Level
                </label>
                <select
                  id="t-reg-grade"
                  value={gradeLevel}
                  onChange={(e) => setGradeLevel(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl bg-white border-2 border-[#DDD6FE] focus:border-[#6D28D9] focus:outline-none"
                >
                  <option>Kindergarten (Age 5–6)</option>
                  <option>Grades 1–3</option>
                  <option>Grades 4–6</option>
                  <option>Special Education / Literacy</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="t-reg-pass" className="block text-sm font-bold text-[#1E293B] mb-1">
                Password *
              </label>
              <input
                id="t-reg-pass"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 4 characters"
                className="w-full px-4 py-3 rounded-2xl bg-white border-2 border-[#DDD6FE] focus:border-[#6D28D9] focus:outline-none"
              />
            </div>

            {errorMsg && (
              <div className="rounded-2xl bg-[#FFE4E6] border-2 border-[#FDA4AF] px-4 py-3 text-sm font-semibold text-[#9F1239]">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-tactile w-full py-4 rounded-2xl bg-gradient-to-b from-[#7C3AED] to-[#6D28D9] text-white font-display font-bold text-lg border-b-[5px] border-[#4C1D95] cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Creating Account...' : 'Create Teacher Account'}
            </button>
          </form>

          <p className="text-center text-sm text-[#475569] pt-2">
            Already registered?{' '}
            <button
              type="button"
              onClick={() => onNavigate('login-teacher')}
              className="font-bold text-[#6D28D9] hover:underline cursor-pointer"
            >
              Sign In Here
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
