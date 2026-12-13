import { FormEvent, useState } from 'react';
import { ArrowLeft, CheckCircle2, Copy, Heart, Sparkles } from 'lucide-react';
import { ASSET_PATHS } from '../../data/sampleData';
import { ActiveUser, PageRoute, ParentProfile } from '../../types/app';
import { loginParent, registerParent } from '../../services/apiService';
import { MascotImage } from '../../components/MascotImage';

interface ParentAuthProps {
  onNavigate: (route: PageRoute) => void;
  onAuthSuccess: (user: ActiveUser) => void;
}

export function ParentLoginPage({ onNavigate, onAuthSuccess }: ParentAuthProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please enter your parent email and password.');
      return;
    }
    setLoading(true);
    try {
      const parent = await loginParent({ email, password });
      onAuthSuccess(parent);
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
        className="btn-tactile inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/90 border border-[#FDE68A] text-sm font-display font-bold text-[#475569] hover:text-[#1E293B] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Role Selection</span>
      </button>

      <div className="game-card grid grid-cols-1 lg:grid-cols-12 rounded-[2.25rem] overflow-hidden bg-gradient-to-br from-[#FFFDF7] to-[#FEF3C7]/60 border-3 border-white">
        <div className="lg:col-span-5 bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A]/70 p-8 flex flex-col justify-between gap-6">
          <div className="space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#EA580C] text-white flex items-center justify-center shadow-sm">
              <Heart className="w-6 h-6" />
            </div>
            <h1 className="font-display font-bold text-3xl text-[#1E293B]">Parent Sign In</h1>
            <p className="text-sm text-[#475569]">
              Follow your connected child’s weekly reading stars, screening insights, and playful home activities.
            </p>
          </div>
          <div className="rounded-3xl overflow-hidden border-4 border-white aspect-square bg-white shadow-md">
            <MascotImage src={ASSET_PATHS.bearParent} alt="Mama Bear reading a storybook" fallbackTitle="Parent Bear" />
          </div>
        </div>

        <div className="lg:col-span-7 p-8 sm:p-10 space-y-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="p-login-email" className="block text-sm font-bold text-[#1E293B] mb-1.5">
                Parent Email
              </label>
              <input
                id="p-login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="parent@family.com"
                className="w-full px-4 py-3.5 rounded-2xl bg-white border-2 border-[#FDE68A] focus:border-[#EA580C] focus:outline-none text-base"
              />
            </div>

            <div>
              <label htmlFor="p-login-pass" className="block text-sm font-bold text-[#1E293B] mb-1.5">
                Password
              </label>
              <input
                id="p-login-pass"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-4 py-3.5 rounded-2xl bg-white border-2 border-[#FDE68A] focus:border-[#EA580C] focus:outline-none text-base"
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
              className="btn-tactile w-full py-4 rounded-2xl bg-gradient-to-b from-[#FF8B4D] to-[#EA580C] text-white font-display font-bold text-lg border-b-[5px] border-[#9A3412] cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Signing In...' : 'Sign In as Parent'}
            </button>
          </form>

          <div className="pt-4 border-t border-[#FDE68A]">
            <p className="text-center text-sm text-[#475569]">
              New family?{' '}
              <button
                type="button"
                onClick={() => onNavigate('register-parent')}
                className="font-bold text-[#D97706] hover:underline cursor-pointer"
              >
                Create Parent Account
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ParentRegisterPage({ onNavigate, onAuthSuccess }: ParentAuthProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [createdParent, setCreatedParent] = useState<ParentProfile | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!name.trim() || !email.trim() || !phone.trim() || password.length < 4) {
      setErrorMsg('Please enter your full name, email address, phone number, and a password (4+ characters).');
      return;
    }
    setLoading(true);
    try {
      const created = await registerParent({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
      });
      setCreatedParent(created);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to register parent account.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyId = async () => {
    if (!createdParent) return;
    try {
      await navigator.clipboard.writeText(createdParent.parentCode);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Clipboard unavailable in constrained iframe
    }
  };

  if (createdParent) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-12">
        <div className="game-card rounded-[2.25rem] bg-gradient-to-br from-[#FFFDF7] to-[#FEF3C7]/70 border-3 border-white p-8 sm:p-10 text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-[#10B981] text-white flex items-center justify-center mx-auto shadow-md">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display font-bold text-3xl text-[#1E293B]">
              Welcome, {createdParent.name}!
            </h1>
            <p className="text-sm text-[#475569] max-w-lg mx-auto">
              Your Family account is saved securely. Keep your unique Parent ID handy when registering your child or linking with a teacher.
            </p>
          </div>

          <div className="rounded-3xl bg-[#FEF3C7] border-2 border-[#FCD34D] p-6 max-w-md mx-auto space-y-3">
            <span className="text-xs font-display font-bold uppercase tracking-wider text-[#B45309]">
              Your Unique Parent ID
            </span>
            <div className="flex items-center justify-center gap-3">
              <span className="font-mono font-bold text-2xl sm:text-3xl text-[#1E293B]">
                {createdParent.parentCode}
              </span>
              <button
                type="button"
                onClick={handleCopyId}
                className="btn-tactile inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#FCD34D] text-xs font-bold text-[#B45309] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedId ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onAuthSuccess(createdParent)}
            className="btn-tactile inline-flex items-center gap-2 px-8 py-4 rounded-2xl bg-gradient-to-b from-[#FF8B4D] to-[#EA580C] text-white font-display font-bold text-lg border-b-[5px] border-[#9A3412] cursor-pointer"
          >
            <Sparkles className="w-5 h-5" />
            <span>Open Family Hub</span>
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
        className="btn-tactile inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/90 border border-[#FDE68A] text-sm font-display font-bold text-[#475569] hover:text-[#1E293B] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Role Selection</span>
      </button>

      <div className="game-card grid grid-cols-1 lg:grid-cols-12 rounded-[2.25rem] overflow-hidden bg-gradient-to-br from-[#FFFDF7] to-[#FEF3C7]/60 border-3 border-white">
        <div className="lg:col-span-5 bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A]/70 p-8 flex flex-col justify-between gap-6">
          <div className="space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#EA580C] text-white flex items-center justify-center shadow-sm">
              <Heart className="w-6 h-6" />
            </div>
            <h1 className="font-display font-bold text-3xl text-[#1E293B]">Parent Registration</h1>
            <p className="text-sm text-[#475569]">
              Create your real family account and receive a unique Parent ID to connect your child’s Explorer profile.
            </p>
          </div>
          <div className="rounded-3xl overflow-hidden border-4 border-white aspect-square bg-white shadow-md">
            <MascotImage src={ASSET_PATHS.bearParent} alt="Mama Bear reading a storybook" fallbackTitle="Parent Bear" />
          </div>
        </div>

        <div className="lg:col-span-7 p-8 sm:p-10 space-y-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="p-reg-name" className="block text-sm font-bold text-[#1E293B] mb-1">
                Parent / Guardian Name *
              </label>
              <input
                id="p-reg-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jordan Smith"
                className="w-full px-4 py-3 rounded-2xl bg-white border-2 border-[#FDE68A] focus:border-[#EA580C] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="p-reg-email" className="block text-sm font-bold text-[#1E293B] mb-1">
                  Email Address *
                </label>
                <input
                  id="p-reg-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jordan@family.com"
                  className="w-full px-4 py-3 rounded-2xl bg-white border-2 border-[#FDE68A] focus:border-[#EA580C] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="p-reg-phone" className="block text-sm font-bold text-[#1E293B] mb-1">
                  Phone Number *
                </label>
                <input
                  id="p-reg-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 555 987 6543"
                  className="w-full px-4 py-3 rounded-2xl bg-white border-2 border-[#FDE68A] focus:border-[#EA580C] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="p-reg-pass" className="block text-sm font-bold text-[#1E293B] mb-1">
                Password *
              </label>
              <input
                id="p-reg-pass"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 4 characters"
                className="w-full px-4 py-3 rounded-2xl bg-white border-2 border-[#FDE68A] focus:border-[#EA580C] focus:outline-none"
              />
            </div>

            <div className="rounded-2xl bg-[#FFFBEB] border-2 border-[#FDE68A] px-4 py-3 text-xs text-[#78350F]">
              After creating your account, you will receive a unique <span className="font-bold">Parent ID</span>. Use your Parent ID along with a Teacher ID when registering your child.
            </div>

            {errorMsg && (
              <div className="rounded-2xl bg-[#FFE4E6] border-2 border-[#FDA4AF] px-4 py-3 text-sm font-semibold text-[#9F1239]">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-tactile w-full py-4 rounded-2xl bg-gradient-to-b from-[#FF8B4D] to-[#EA580C] text-white font-display font-bold text-lg border-b-[5px] border-[#9A3412] cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Creating Family Account...' : 'Create Family Account'}
            </button>
          </form>

          <p className="text-center text-sm text-[#475569] pt-2">
            Already have a parent account?{' '}
            <button
              type="button"
              onClick={() => onNavigate('login-parent')}
              className="font-bold text-[#D97706] hover:underline cursor-pointer"
            >
              Sign In Here
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
