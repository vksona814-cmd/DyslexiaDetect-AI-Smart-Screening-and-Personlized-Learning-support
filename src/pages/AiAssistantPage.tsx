import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  Loader2,
  RefreshCw,
  Send,
  Volume2,
  VolumeX,
  Square,
  Minus,
  X,
  ShieldAlert,
  Sparkles,
  User,
} from 'lucide-react';
import { ActiveUser, ChildProfile } from '../types/app';
import {
  askAiGuidance,
  BackendDisconnectedError,
  fetchAiStatus,
  fetchParentDashboard,
  fetchTeacherDashboard,
} from '../services/apiService';
import { MascotAvatar } from '../components/MascotAvatar';

interface AiAssistantPageProps {
  activeUser: ActiveUser | null;
  initialChildId?: string | null;
  onBack: () => void;
}

interface ChatTurn {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
}

type ConnectionState = 'checking' | 'connected' | 'unconfigured' | 'disconnected';

function offlineLearningReply(question: string): string {
  const topic = question.toLowerCase();
  if (topic.includes('b and d') || topic.includes('b/d') || topic.includes('letter')) {
    return 'Try saying “b” and “d” slowly, then trace each letter with your finger. A short matching game can help you notice which way each letter faces.';
  }
  if (topic.includes('sound') || topic.includes('phon')) {
    return 'Say the word slowly, listen for its first sound, and match it with another word that begins the same way. Keep practice short and cheerful.';
  }
  if (topic.includes('story') || topic.includes('comprehension') || topic.includes('read')) {
    return 'Read one small part at a time. After each part, tell someone what happened and point to a clue in the words or picture.';
  }
  if (topic.includes('spell') || topic.includes('word')) {
    return 'Break the word into smaller sounds, build it with letters, and read it back. If it feels tricky, take a little break and try again.';
  }
  return 'Choose one small reading or word activity, take your time, and ask a trusted adult to practise with you. Learning grows one step at a time.';
}

export function AiAssistantPage({
  activeUser,
  initialChildId = null,
  onBack,
}: AiAssistantPageProps) {
  const role = activeUser?.role ?? 'guest';
  const [learners, setLearners] = useState<ChildProfile[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>(
    activeUser?.role === 'child' ? activeUser.id : initialChildId || ''
  );
  const [prompt, setPrompt] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [failedPrompt, setFailedPrompt] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('checking');
  const [muted, setMuted] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const lastSpokenId = useRef<string | null>(null);

  const welcomeMessage =
    role === 'child'
      ? `Hi ${activeUser?.name ?? 'there'}! I am your friendly learning buddy. Ask me for help sounding out tricky words, spelling tips, word meanings, or fun reading tricks!`
      : role === 'parent'
        ? `Hello ${activeUser?.name ?? 'there'}! Ask me how to explain preliminary screening indicators, practice phonics and word meanings at home, or support your child's reading confidence.`
        : role === 'teacher'
          ? `Welcome ${activeUser?.name ?? 'there'}! Ask for phonics, spelling, reading comprehension, vocabulary activities, or classroom strategies based on your students' real screening data.`
          : 'Hi there! I am your friendly learning buddy. Ask me a reading or spelling question, and I will share a simple practice idea.';

  const [messages, setMessages] = useState<ChatTurn[]>([
    { id: 'welcome', sender: 'assistant', text: welcomeMessage },
  ]);

  const verifyConnection = useCallback(async () => {
    if (!activeUser) {
      setConnectionState('unconfigured');
      return;
    }
    setConnectionState('checking');
    try {
      const status = await fetchAiStatus();
      if (status.backendConnected && status.aiConfigured) {
        setConnectionState('connected');
        setErrorMsg((prev) =>
          prev.includes('Backend server') || prev.includes('not configured') ? '' : prev
        );
      } else if (status.backendConnected && !status.aiConfigured) {
        setConnectionState('unconfigured');
      } else {
        setConnectionState('disconnected');
      }
    } catch (err) {
      if (err instanceof BackendDisconnectedError) {
        setConnectionState('disconnected');
      } else {
        setConnectionState('unconfigured');
      }
    }
  }, [activeUser]);

  useEffect(() => {
    void verifyConnection();
  }, [verifyConnection]);

  useEffect(() => {
    const latest = messages[messages.length - 1];
    if (!latest || latest.sender !== 'assistant' || muted || lastSpokenId.current === latest.id) return;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(latest.text);
      window.speechSynthesis.speak(utterance);
      lastSpokenId.current = latest.id;
    }
  }, [messages, muted]);

  useEffect(() => {
    let active = true;
    const loadLearners = async () => {
      if (!activeUser || activeUser.role === 'child') return;
      try {
        if (activeUser.role === 'parent') {
          const res = await fetchParentDashboard();
          if (!active) return;
          setLearners(res.children);
          setSelectedChildId((prev) => prev || (res.children[0]?.id ?? ''));
        } else {
          const res = await fetchTeacherDashboard();
          if (!active) return;
          setLearners(res.students);
          setSelectedChildId((prev) => prev || (res.students[0]?.id ?? ''));
        }
      } catch {
        // Optional learner context list; user can still chat if AI is connected
      }
    };
    void loadLearners();
    return () => {
      active = false;
    };
  }, [activeUser]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const starterPrompts =
    role === 'child'
      ? [
          'How do I sound out tricky words like "elephant"?',
          'How can I tell the difference between b and d?',
          'What trick helps me read long sentences smoothly?',
          'What does the word "curious" mean?',
          'Which learning game helps me practice word sounds?',
        ]
      : role === 'parent'
        ? [
            'Explain my child’s recent screening indicators in simple words.',
            'What 10-minute phonics and spelling games can we play at home?',
            'How can I help with b/d letter reversals without frustration?',
          ]
        : role === 'teacher' ? [
            'Suggest multisensory phonics and spelling activities for this student.',
            'How should I build a reading comprehension and vocabulary plan?',
            'What rapid naming and decoding activities fit this age group?',
          ] : [
            'How can I practise letter sounds?',
            'What can help me read a tricky word?',
            'How can I remember the difference between b and d?',
          ];

  const sendMessage = async (textToSend: string, options?: { isRetry?: boolean }) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    setErrorMsg('');
    setFailedPrompt(null);

    if (!options?.isRetry) {
      const userTurn: ChatTurn = {
        id: `u-${Date.now()}`,
        sender: 'user',
        text: trimmed,
      };
      setMessages((prev) => [...prev, userTurn]);
      setPrompt('');
    }

    if (!activeUser) {
      setConnectionState('unconfigured');
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: `Offline learning guide (not live AI): ${offlineLearningReply(trimmed)}`,
        },
      ]);
      return;
    }

    setSending(true);

    try {
      const recentHistory = messages
        .filter((m) => m.id !== 'welcome')
        .slice(-6)
        .map((m) => ({ sender: m.sender, text: m.text }));

      const res = await askAiGuidance({
        message: trimmed,
        childId: selectedChildId || undefined,
        history: recentHistory,
      });

      setConnectionState('connected');
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: res.reply,
        },
      ]);
    } catch (err) {
      setFailedPrompt(trimmed);
      if (err instanceof BackendDisconnectedError) {
        setConnectionState('disconnected');
        setErrorMsg('Backend server is currently disconnected. Please verify the server connection.');
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Unable to reach AI guidance service right now.'
        );
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: `Offline learning guide (not live AI): ${offlineLearningReply(trimmed)}`,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(prompt);
  };

  const childMascot = activeUser?.role === 'child' ? activeUser.mascot : 'owl';
  const stopSpeaking = () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  };
  const setVoiceMuted = (nextMuted: boolean) => {
    setMuted(nextMuted);
    if (nextMuted) stopSpeaking();
  };

  if (minimized) {
    return (
      <div className="fixed bottom-5 right-5 z-50 w-[min(22rem,calc(100vw-2.5rem))] rounded-3xl bg-white border-2 border-[#C7D2FE] p-4 shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => setMinimized(false)} className="flex-1 text-left font-display font-bold text-sm text-[#312E81] cursor-pointer">
            Restore AI Assist
          </button>
          <button type="button" onClick={() => setVoiceMuted(!muted)} className="rounded-xl p-2 hover:bg-[#EEF2FF]" aria-label={muted ? 'Unmute voice' : 'Mute voice'}>
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button type="button" onClick={stopSpeaking} className="rounded-xl p-2 hover:bg-[#EEF2FF]" aria-label="Stop speaking">
            <Square className="w-4 h-4" />
          </button>
          <button type="button" onClick={onBack} className="rounded-xl p-2 hover:bg-[#FFE4E6]" aria-label="Close AI Assist">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border-2 border-[#E2E8F0] hover:border-[#6366F1] font-display font-bold text-[#334155] shadow-xs cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={() => setVoiceMuted(!muted)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#CBD5E1] text-xs font-bold cursor-pointer" aria-label={muted ? 'Unmute voice' : 'Mute voice'}>
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span>{muted ? 'Unmute' : 'Mute'}</span>
          </button>
          <button type="button" onClick={stopSpeaking} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#CBD5E1] text-xs font-bold cursor-pointer" aria-label="Stop speaking">
            <Square className="w-3.5 h-3.5" />
            <span>Stop</span>
          </button>
          <button type="button" onClick={() => setMinimized(true)} className="rounded-xl p-2 bg-white border border-[#CBD5E1] cursor-pointer" aria-label="Minimize AI Assist">
            <Minus className="w-4 h-4" />
          </button>
          <button type="button" onClick={onBack} className="rounded-xl p-2 bg-white border border-[#CBD5E1] cursor-pointer" aria-label="Close AI Assist">
            <X className="w-4 h-4" />
          </button>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#EEF2FF] border border-[#C7D2FE] text-[#3730A3] font-display font-bold text-sm">
            <Sparkles className="w-4 h-4 text-[#4F46E5]" />
            <span>AI Learning &amp; Support Assistant</span>
          </div>

          {connectionState === 'checking' && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-display font-bold text-[#475569]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Checking AI...</span>
            </span>
          )}
          {connectionState === 'connected' && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-display font-bold text-[#065F46]">
              <span>● AI Connected</span>
            </span>
          )}
          {connectionState === 'unconfigured' && (
            <button
              type="button"
              onClick={() => void verifyConnection()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFBEB] border border-[#FCD34D] text-xs font-display font-bold text-[#92400E] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{role === 'guest' ? 'Offline Guide · Not Live AI' : 'AI Key Needed · Retry'}</span>
            </button>
          )}
          {connectionState === 'disconnected' && (
            <button
              type="button"
              onClick={() => void verifyConnection()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFE4E6] border border-[#FDA4AF] text-xs font-display font-bold text-[#9F1239] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Server Offline · Retry</span>
            </button>
          )}
        </div>
      </div>

      {/* Mascot Learning Buddy Intro Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#EEF2FF] via-[#FFFDF7] to-[#FEF3C7]/70 border-2 border-[#C7D2FE] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <MascotAvatar mascot={childMascot} size="md" />
          <div>
            <h1 className="font-display font-bold text-lg sm:text-xl text-[#1E293B]">
              {role === 'child'
                ? 'Ollie & Your Reading Buddy'
                : 'AI Literacy & Learning Guide'}
            </h1>
            <p className="text-xs sm:text-sm text-[#475569]">
              Ask about phonics, spelling tricks, reading strategies, word meanings, and learning games for ages 5–12.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold text-[#92400E] bg-[#FFFBEB] border border-[#FCD34D] rounded-2xl px-3.5 py-2 shrink-0">
          <ShieldAlert className="w-4 h-4 text-[#D97706] shrink-0" />
          <span>Educational Support Only — Not a Medical Diagnosis</span>
        </div>
      </div>

      {connectionState === 'disconnected' && !errorMsg && (
        <div className="rounded-3xl bg-[#FFE4E6] border-2 border-[#FDA4AF] p-4 flex flex-wrap items-center justify-between gap-3 text-sm font-semibold text-[#9F1239]">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>Backend server is currently disconnected. Please verify the server connection.</span>
          </div>
          <button
            type="button"
            onClick={() => void verifyConnection()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#FDA4AF] text-xs font-display font-bold text-[#9F1239] hover:bg-[#FFF1F2] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry Connection</span>
          </button>
        </div>
      )}

      {connectionState === 'unconfigured' && !errorMsg && (
        <div className="rounded-3xl bg-[#FFFBEB] border-2 border-[#FCD34D] p-4 flex flex-wrap items-center justify-between gap-3 text-sm font-semibold text-[#92400E]">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{role === 'guest' ? 'Guest mode uses the offline learning guide. Sign in to use the configured AI service.' : 'Gemini API key is not configured yet in Settings > Secrets. Real AI replies will work once configured.'}</span>
          </div>
          <button
            type="button"
            onClick={() => void verifyConnection()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#FCD34D] text-xs font-display font-bold text-[#92400E] hover:bg-[#FEF3C7] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry Check</span>
          </button>
        </div>
      )}

      {/* Optional Learner Context Picker for Parent/Teacher */}
      {activeUser && activeUser.role !== 'child' && (
        <div className="bg-white/95 rounded-3xl border-2 border-[#E2E8F0] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <span className="font-display font-bold text-sm text-[#334155]">
            Attach Learner Context:
          </span>
          {learners.length === 0 ? (
            <span className="text-xs font-semibold text-[#64748B]">
              No registered learners linked yet — general guidance active.
            </span>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedChildId('')}
                className={`px-3 py-1.5 rounded-xl text-xs font-display font-bold border cursor-pointer ${
                  selectedChildId === ''
                    ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                    : 'bg-[#F8FAFC] text-[#475569] border-[#CBD5E1]'
                }`}
              >
                General Question
              </button>
              {learners.map((learner) => (
                <button
                  key={learner.id}
                  type="button"
                  onClick={() => setSelectedChildId(learner.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-display font-bold border cursor-pointer ${
                    selectedChildId === learner.id
                      ? 'bg-[#EEF2FF] text-[#312E81] border-[#4F46E5]'
                      : 'bg-[#F8FAFC] text-[#475569] border-[#CBD5E1]'
                  }`}
                >
                  <MascotAvatar mascot={learner.mascot} size="sm" />
                  <span>{learner.name}</span>
                  <span className="opacity-75">({learner.studentCode})</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Starter Prompts */}
      <div className="flex flex-wrap gap-2">
        {starterPrompts.map((starter) => (
          <button
            key={starter}
            type="button"
            disabled={sending}
            onClick={() => void sendMessage(starter)}
            className="px-4 py-2 rounded-2xl bg-white hover:bg-[#EEF2FF] border-2 border-[#E2E8F0] hover:border-[#818CF8] text-xs sm:text-sm font-display font-bold text-[#3730A3] cursor-pointer transition-colors disabled:opacity-50"
          >
            {starter}
          </button>
        ))}
      </div>

      {/* Chat Thread */}
      <div className="bg-white/95 rounded-[2rem] border-3 border-[#CBD5E1] shadow-md flex flex-col min-h-[420px] max-h-[600px]">
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${
                msg.sender === 'user' ? 'flex-row-reverse' : ''
              }`}
            >
              <div
                className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border-2 ${
                  msg.sender === 'user'
                    ? 'bg-[#FFEDD5] border-[#FDBA74] text-[#C2410C]'
                    : 'bg-[#EEF2FF] border-[#A5B4FC] text-[#4338CA]'
                }`}
              >
                {msg.sender === 'user' ? <User className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
              </div>
              <div
                className={`max-w-[80%] rounded-3xl px-5 py-3.5 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.sender === 'user'
                    ? 'bg-[#EA580C] text-white font-semibold rounded-tr-sm'
                    : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#1E293B] rounded-tl-sm'
                }`}
              >
                {msg.text}
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-3 text-sm font-display font-bold text-[#4F46E5] bg-[#EEF2FF]/70 border border-[#C7D2FE] rounded-2xl px-4 py-3 w-fit">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Thinking of helpful phonics &amp; reading tips...</span>
            </div>
          )}
          <div ref={threadEndRef} />
        </div>

        {errorMsg && (
          <div className="mx-5 mb-3 rounded-2xl bg-[#FFE4E6] border-2 border-[#FDA4AF] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm font-semibold text-[#9F1239]">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            {failedPrompt && (
              <button
                type="button"
                disabled={sending}
                onClick={() => void sendMessage(failedPrompt, { isRetry: true })}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white border border-[#FDA4AF] text-xs font-display font-bold text-[#9F1239] hover:bg-[#FFF1F2] cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="border-t-2 border-[#E2E8F0] p-4 flex items-center gap-3 bg-[#FFFDF9] rounded-b-[2rem]"
        >
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              role === 'child' || role === 'guest'
                ? 'Ask your buddy about phonics, spelling, reading, or word meanings...'
                : 'Ask about screening results, reading strategies, or classroom support...'
            }
            className="flex-1 px-4 py-3 rounded-2xl border-2 border-[#CBD5E1] focus:border-[#4F46E5] focus:outline-none bg-white text-sm font-semibold text-[#1E293B]"
          />
          <button
            type="submit"
            disabled={sending || !prompt.trim()}
            className="btn-tactile inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-50 text-white font-display font-bold text-sm border-b-4 border-[#312E81] cursor-pointer"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>{sending ? 'Sending...' : 'Send'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
