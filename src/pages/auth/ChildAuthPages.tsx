import { FormEvent, useState } from 'react';
import { ArrowLeft, CheckCircle2, Compass, Copy, KeyRound, RotateCcw, Sparkles } from 'lucide-react';
import { ASSET_PATHS, PIN_ICON_OPTIONS } from '../../data/sampleData';
import { ActiveUser, ChildProfile, MascotId, PageRoute } from '../../types/app';
import { loginChild, registerChild } from '../../services/apiService';
import { MascotAvatar } from '../../components/MascotAvatar';
import { MascotImage } from '../../components/MascotImage';

interface ChildAuthProps {
  onNavigate: (route: PageRoute) => void;
  onAuthSuccess: (user: ActiveUser) => void;
}

const MASCOT_CHOICES: { id: MascotId; name: string }[] = [
  { id: 'fox', name: 'Fox' },
  { id: 'owl', name: 'Owl' },
  { id: 'panda', name: 'Panda' },
  { id: 'bunny', name: 'Bunny' },
];

export function ChildLoginPage({ onNavigate, onAuthSuccess }: ChildAuthProps) {
  const [name, setName] = useState('');
  const [mascot, setMascot] = useState<MascotId>('fox');
  const [pinIcons, setPinIcons] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleToggleIcon = (iconId: string) => {
    setErrorMsg('');
    if (pinIcons.length < 3) {
      setPinIcons([...pinIcons, iconId]);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!name.trim() || pinIcons.length !== 3) {
      setErrorMsg('Type your Explorer Name, pick your Animal Avatar, and tap 3 Secret Pictures!');
      return;
    }
    setLoading(true);
    try {
      const found = await loginChild({ name, mascot, secretPinIcons: pinIcons });
      onAuthSuccess(found);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to sign in right now. Please check your Explorer Name, Avatar, and 3 Secret Pictures.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-10">
      <button
        type="button"
        onClick={() => onNavigate('get-started')}
        className="btn-tactile inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/90 border border-[#A7F3D0] text-sm font-display font-bold text-[#475569] hover:text-[#1E293B] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Role Selection</span>
      </button>

      <div className="game-card grid grid-cols-1 lg:grid-cols-12 rounded-[2.25rem] overflow-hidden bg-gradient-to-br from-[#FFFDF7] to-[#D1FAE5]/60 border-3 border-white">
        <div className="lg:col-span-5 bg-gradient-to-b from-[#D1FAE5] to-[#A7F3D0]/70 p-8 flex flex-col justify-between gap-6">
          <div className="space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#059669] text-white flex items-center justify-center shadow-sm">
              <Compass className="w-6 h-6" />
            </div>
            <h1 className="font-display font-bold text-3xl text-[#1E293B]">Explorer Sign In</h1>
            <p className="text-sm text-[#334155]">
              Pick your Animal Avatar, enter your Explorer Name, and tap your 3 secret storybook pictures to jump back onto the Adventure Map!
            </p>
          </div>
          <div className="rounded-3xl overflow-hidden border-4 border-white aspect-[4/3] bg-[#FEF3C7] shadow-md">
            <MascotImage src={ASSET_PATHS.heroDuo} alt="Felix Fox and Ollie Owl" fallbackTitle="Adventure Buddies" />
          </div>
        </div>

        <div className="lg:col-span-7 p-8 sm:p-10 space-y-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="child-login-name" className="block text-sm font-bold text-[#1E293B] mb-1.5">
                Your Explorer Name
              </label>
              <input
                id="child-login-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your registered Explorer Name"
                className="w-full px-4 py-3.5 rounded-2xl bg-white border-2 border-[#A7F3D0] focus:border-[#059669] focus:outline-none text-lg font-medium"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-bold text-[#1E293B]">Tap Your Animal Avatar</span>
              <div className="grid grid-cols-4 gap-2.5">
                {MASCOT_CHOICES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMascot(m.id)}
                    className={`btn-tactile p-2.5 rounded-2xl border-2 flex flex-col items-center gap-1.5 cursor-pointer transition-all ${
                      mascot === m.id
                        ? 'border-[#059669] bg-[#D1FAE5] ring-2 ring-[#A7F3D0]'
                        : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <MascotAvatar mascot={m.id} size="sm" />
                    <span className="font-display font-bold text-xs text-[#1E293B]">{m.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#1E293B]">
                  Tap Your 3 Secret Pictures ({pinIcons.length}/3)
                </span>
                {pinIcons.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPinIcons([])}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#059669] hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#ECFDF5] border-2 border-[#A7F3D0]">
                {[0, 1, 2].map((slot) => {
                  const iconObj = PIN_ICON_OPTIONS.find((p) => p.id === pinIcons[slot]);
                  return (
                    <div
                      key={slot}
                      className="w-12 h-12 rounded-xl bg-white border-2 border-[#6EE7B7] flex items-center justify-center text-2xl shadow-xs"
                    >
                      {iconObj ? iconObj.symbol : '?'}
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {PIN_ICON_OPTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleToggleIcon(item.id)}
                    className="btn-tactile py-3 rounded-2xl bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7] border-2 border-[#FCD34D] border-b-4 border-b-[#F59E0B] flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <span className="text-2xl">{item.symbol}</span>
                    <span className="text-xs font-bold text-[#1E293B]">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-2xl bg-[#FFE4E6] border-2 border-[#FDA4AF] px-4 py-3 text-sm font-semibold text-[#9F1239]">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-tactile w-full py-4 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] text-white font-display font-bold text-xl border-b-[5px] border-[#065F46] cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Signing In...' : 'Go to Adventure Map!'}
            </button>
          </form>

          <div className="pt-4 border-t border-[#A7F3D0]">
            <p className="text-center text-sm text-[#475569]">
              First time here?{' '}
              <button
                type="button"
                onClick={() => onNavigate('register-child')}
                className="font-bold text-[#059669] hover:underline cursor-pointer"
              >
                Create Your Explorer Profile!
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ChildRegisterPage({ onNavigate, onAuthSuccess }: ChildAuthProps) {
  const [name, setName] = useState('');
  const [age, setAge] = useState(7);
  const [schoolName, setSchoolName] = useState('');
  const [mascot, setMascot] = useState<MascotId>('fox');
  const [parentId, setParentId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [pinIcons, setPinIcons] = useState<string[]>(['star', 'rainbow', 'acorn']);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [createdChild, setCreatedChild] = useState<ChildProfile | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const handleAddIcon = (iconId: string) => {
    setErrorMsg('');
    if (pinIcons.length === 3) {
      setPinIcons([iconId]);
    } else {
      setPinIcons([...pinIcons, iconId]);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!name.trim() || !schoolName.trim()) {
      setErrorMsg('Please enter your Explorer Name and School Name!');
      return;
    }
    if (!parentId.trim() || !teacherId.trim()) {
      setErrorMsg('Both a valid Parent ID and a valid Teacher ID are required to register.');
      return;
    }
    if (pinIcons.length !== 3) {
      setErrorMsg('Please pick 3 secret pictures for your login code!');
      return;
    }

    setLoading(true);
    try {
      const child = await registerChild({
        name: name.trim(),
        age,
        schoolName: schoolName.trim(),
        mascot,
        secretPinIcons: pinIcons,
        parentId: parentId.trim().toUpperCase(),
        teacherId: teacherId.trim().toUpperCase(),
      });
      setCreatedChild(child);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to register Explorer profile.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyId = async () => {
    if (!createdChild) return;
    try {
      await navigator.clipboard.writeText(createdChild.studentCode);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Clipboard unavailable in constrained iframe
    }
  };

  if (createdChild) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-12">
        <div className="game-card rounded-[2.25rem] bg-gradient-to-br from-[#FFFDF7] to-[#D1FAE5]/70 border-3 border-white p-8 sm:p-10 text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-[#10B981] text-white flex items-center justify-center mx-auto shadow-md">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div className="flex justify-center">
            <MascotAvatar mascot={createdChild.mascot} size="lg" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display font-bold text-3xl text-[#1E293B]">
              Adventure Ready, {createdChild.name}!
            </h1>
            <p className="text-sm text-[#334155] max-w-lg mx-auto">
              Your Explorer profile is connected to Parent <span className="font-mono font-bold">{createdChild.parentId}</span> and Teacher <span className="font-mono font-bold">{createdChild.teacherId}</span>.
            </p>
          </div>

          <div className="rounded-3xl bg-[#ECFDF5] border-2 border-[#6EE7B7] p-6 max-w-md mx-auto space-y-2">
            <span className="text-xs font-display font-bold uppercase tracking-wider text-[#047857]">
              Your Unique Student ID
            </span>
            <div className="flex items-center justify-center gap-3">
              <span className="font-mono font-bold text-2xl sm:text-3xl text-[#1E293B]">
                {createdChild.studentCode}
              </span>
              <button
                type="button"
                onClick={handleCopyId}
                className="btn-tactile inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#6EE7B7] text-xs font-bold text-[#047857] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedId ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onAuthSuccess(createdChild)}
            className="btn-tactile inline-flex items-center gap-2 px-8 py-4 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] text-white font-display font-bold text-xl border-b-[5px] border-[#065F46] cursor-pointer"
          >
            <Sparkles className="w-5 h-5" />
            <span>Enter Adventure Map!</span>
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
        className="btn-tactile inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/90 border border-[#A7F3D0] text-sm font-display font-bold text-[#475569] hover:text-[#1E293B] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Role Selection</span>
      </button>

      <div className="game-card grid grid-cols-1 lg:grid-cols-12 rounded-[2.25rem] overflow-hidden bg-gradient-to-br from-[#FFFDF7] to-[#D1FAE5]/60 border-3 border-white">
        <div className="lg:col-span-5 bg-gradient-to-b from-[#D1FAE5] to-[#A7F3D0]/70 p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <h1 className="font-display font-bold text-3xl text-[#1E293B]">
              Create Explorer Profile
            </h1>
            <p className="text-sm text-[#334155]">
              Connect with your Parent ID and Teacher ID, choose your animal friend, and start playing quests to earn stars and coins!
            </p>
            <div className="pt-2 flex items-center gap-4 bg-white/90 rounded-2xl p-4 border-2 border-white shadow-sm">
              <MascotAvatar mascot={mascot} size="lg" />
              <div>
                <p className="font-display font-bold text-lg text-[#1E293B]">
                  {name.trim() || 'Explorer Name'}
                </p>
                <p className="text-xs font-bold text-[#059669]">
                  Age {age} · {schoolName.trim() || 'School Name'}
                </p>
              </div>
            </div>
          </div>
          <div className="rounded-3xl overflow-hidden border-4 border-white aspect-[4/3] bg-[#FEF3C7] shadow-md">
            <MascotImage src={ASSET_PATHS.heroDuo} alt="Felix Fox and Ollie Owl" fallbackTitle="Adventure Buddies" />
          </div>
        </div>

        <div className="lg:col-span-7 p-8 sm:p-10 space-y-5">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="c-reg-name" className="block text-sm font-bold text-[#1E293B] mb-1">
                  Child Full Name *
                </label>
                <input
                  id="c-reg-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter Child Name"
                  className="w-full px-4 py-3 rounded-2xl bg-white border-2 border-[#A7F3D0] focus:border-[#059669] focus:outline-none text-base"
                />
              </div>
              <div>
                <label htmlFor="c-reg-age" className="block text-sm font-bold text-[#1E293B] mb-1">
                  Age (5–12) *
                </label>
                <select
                  id="c-reg-age"
                  value={age}
                  onChange={(e) => setAge(Number(e.target.value))}
                  className="w-full px-4 py-3 rounded-2xl bg-white border-2 border-[#A7F3D0] focus:border-[#059669] focus:outline-none"
                >
                  {[5, 6, 7, 8, 9, 10, 11, 12].map((yr) => (
                    <option key={yr} value={yr}>
                      {yr} years old
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="c-reg-school" className="block text-sm font-bold text-[#1E293B] mb-1">
                School Name *
              </label>
              <input
                id="c-reg-school"
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="Sunnyvale Elementary"
                className="w-full px-4 py-3 rounded-2xl bg-white border-2 border-[#A7F3D0] focus:border-[#059669] focus:outline-none text-base"
              />
            </div>

            <div className="rounded-2xl bg-[#ECFDF5] border-2 border-[#A7F3D0] p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-display font-bold text-[#065F46]">
                <KeyRound className="w-4 h-4" />
                <span>Connect to Real Registered Parent &amp; Teacher (Required)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="c-reg-parent-id" className="block text-xs font-bold text-[#1E293B] mb-1">
                    Parent ID *
                  </label>
                  <input
                    id="c-reg-parent-id"
                    type="text"
                    value={parentId}
                    onChange={(e) => setParentId(e.target.value.toUpperCase())}
                    placeholder="e.g., PAR-XXXXXX"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#A7F3D0] focus:border-[#059669] focus:outline-none font-mono text-sm uppercase"
                  />
                </div>
                <div>
                  <label htmlFor="c-reg-teacher-id" className="block text-xs font-bold text-[#1E293B] mb-1">
                    Teacher ID *
                  </label>
                  <input
                    id="c-reg-teacher-id"
                    type="text"
                    value={teacherId}
                    onChange={(e) => setTeacherId(e.target.value.toUpperCase())}
                    placeholder="e.g., TCH-XXXXXX"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#A7F3D0] focus:border-[#059669] focus:outline-none font-mono text-sm uppercase"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-bold text-[#1E293B]">Pick Your Animal Buddy</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {MASCOT_CHOICES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMascot(m.id)}
                    className={`btn-tactile p-3 rounded-2xl border-2 flex flex-col items-center gap-2 cursor-pointer transition-all ${
                      mascot === m.id
                        ? 'border-[#059669] bg-[#D1FAE5] ring-2 ring-[#A7F3D0]'
                        : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <MascotAvatar mascot={m.id} size="sm" />
                    <span className="font-display font-bold text-sm text-[#1E293B]">{m.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#1E293B]">
                  Pick 3 Secret Pictures (your easy password!)
                </span>
                <span className="text-xs font-bold text-[#059669]">{pinIcons.length}/3 picked</span>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#ECFDF5] border-2 border-[#A7F3D0]">
                {[0, 1, 2].map((slot) => {
                  const iconObj = PIN_ICON_OPTIONS.find((p) => p.id === pinIcons[slot]);
                  return (
                    <div
                      key={slot}
                      className="w-11 h-11 rounded-xl bg-white border-2 border-[#6EE7B7] flex items-center justify-center text-xl shadow-xs"
                    >
                      {iconObj ? iconObj.symbol : '?'}
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {PIN_ICON_OPTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleAddIcon(item.id)}
                    className="btn-tactile py-2.5 rounded-2xl bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7] border-2 border-[#FCD34D] border-b-4 border-b-[#F59E0B] flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <span className="text-xl">{item.symbol}</span>
                    <span className="text-xs font-bold text-[#1E293B]">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-2xl bg-[#FFE4E6] border-2 border-[#FDA4AF] px-4 py-3 text-sm font-semibold text-[#9F1239]">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-tactile w-full py-4 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] text-white font-display font-bold text-xl border-b-[5px] border-[#065F46] cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Creating Explorer Profile...' : 'Start My Adventure!'}
            </button>
          </form>

          <p className="text-center text-sm text-[#475569]">
            Already an explorer?{' '}
            <button
              type="button"
              onClick={() => onNavigate('login-child')}
              className="font-bold text-[#059669] hover:underline cursor-pointer"
            >
              Sign In Here
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
