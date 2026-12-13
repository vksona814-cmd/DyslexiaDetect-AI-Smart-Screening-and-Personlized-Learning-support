import { FormEvent, Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Loader2, MapPin, RotateCcw, Send, Sparkles, User, X } from 'lucide-react';
import {
  ActiveUser,
  ActivityProgressRecord,
  AssessmentSessionRecord,
  PageRoute,
  QuestAssignment,
} from '../types/app';
import {
  generateContextualAssistantReply,
  getQuickSuggestions,
  getWelcomeMessage,
  PAGE_GUIDES,
  resolveAssistantRole,
} from '../data/assistantKnowledge';
import { askFloatingAssistant } from '../services/apiService';
import { AssistantDollCharacter, DollMood } from './AssistantDollCharacter';

interface FloatingDollAssistantProps {
  activeUser: ActiveUser | null;
  currentRoute: PageRoute;
  childAssessments?: AssessmentSessionRecord[];
  childActivities?: ActivityProgressRecord[];
  childAssignments?: QuestAssignment[];
}

interface AssistantMessage {
  id: string;
  sender: 'assistant' | 'user' | 'context';
  text: string;
  mood?: DollMood;
}

const ROLE_LABELS = {
  guest: { label: 'Visitor', pillClass: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]' },
  parent: { label: 'Parent', pillClass: 'bg-[#FFEDD5] text-[#9A3412] border-[#FDBA74]' },
  teacher: { label: 'Teacher', pillClass: 'bg-[#EDE9FE] text-[#5B21B6] border-[#C4B5FD]' },
  child: { label: 'Explorer', pillClass: 'bg-[#D1FAE5] text-[#065F46] border-[#6EE7B7]' },
} as const;

function renderFormattedText(text: string) {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return (
      <Fragment key={lineIdx}>
        {tokens.map((token, idx) => {
          if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
            return (
              <strong key={idx} className="font-bold text-[#1E293B]">
                {token.slice(2, -2)}
              </strong>
            );
          }
          if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
            return (
              <code
                key={idx}
                className="px-1.5 py-0.5 rounded-md bg-[#EEF2FF] text-[#3730A3] font-mono text-[11px] font-semibold"
              >
                {token.slice(1, -1)}
              </code>
            );
          }
          return <Fragment key={idx}>{token}</Fragment>;
        })}
        {lineIdx < lines.length - 1 && <br />}
      </Fragment>
    );
  });
}

export function FloatingDollAssistant({
  activeUser,
  currentRoute,
  childAssessments = [],
  childActivities = [],
  childAssignments = [],
}: FloatingDollAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [aiBadge, setAiBadge] = useState<'contextual' | 'ai'>('contextual');

  const role = resolveAssistantRole(activeUser);
  const pageGuide = PAGE_GUIDES[currentRoute] ?? PAGE_GUIDES.home;

  const runtimeContext = useMemo(
    () => ({
      activeUser,
      route: currentRoute,
      childAssessments,
      childActivities,
      childAssignments,
    }),
    [activeUser, childActivities, childAssessments, childAssignments, currentRoute]
  );

  const welcomeText = useMemo(() => getWelcomeMessage(runtimeContext), [runtimeContext]);
  const quickSuggestions = useMemo(() => getQuickSuggestions(runtimeContext), [runtimeContext]);

  const [messages, setMessages] = useState<AssistantMessage[]>(() => [
    {
      id: 'welcome',
      sender: 'assistant',
      text: welcomeText,
      mood: role === 'child' ? 'encouraging' : 'welcoming',
    },
  ]);

  const prevIdentityRef = useRef<string>(`${role}:${activeUser?.id ?? 'guest'}`);
  const prevRouteRef = useRef<PageRoute>(currentRoute);
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  // Sync welcome message or insert subtle page indicator when route or user changes
  useEffect(() => {
    const nextIdentity = `${role}:${activeUser?.id ?? 'guest'}`;
    const identityChanged = prevIdentityRef.current !== nextIdentity;
    const routeChanged = prevRouteRef.current !== currentRoute;

    if (identityChanged) {
      prevIdentityRef.current = nextIdentity;
      prevRouteRef.current = currentRoute;
      setMessages([
        {
          id: `welcome-${Date.now()}`,
          sender: 'assistant',
          text: welcomeText,
          mood: role === 'child' ? 'encouraging' : 'welcoming',
        },
      ]);
      return;
    }

    if (routeChanged) {
      prevRouteRef.current = currentRoute;
      setMessages((prev) => {
        if (prev.length <= 1) {
          return [
            {
              id: `welcome-${currentRoute}`,
              sender: 'assistant',
              text: welcomeText,
              mood: role === 'child' ? 'encouraging' : 'welcoming',
            },
          ];
        }
        const last = prev[prev.length - 1];
        if (last?.sender === 'context' && last.text.includes(pageGuide.title)) {
          return prev;
        }
        return [
          ...prev,
          {
            id: `ctx-${Date.now()}`,
            sender: 'context',
            text: `Now viewing: ${pageGuide.title}`,
          },
        ];
      });
    }
  }, [activeUser?.id, currentRoute, pageGuide.title, role, welcomeText]);

  useEffect(() => {
    if (isOpen) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages, sending]);

  const handleResetChat = () => {
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        sender: 'assistant',
        text: welcomeText,
        mood: role === 'child' ? 'encouraging' : 'welcoming',
      },
    ]);
  };

  const handleSend = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    const userMsg: AssistantMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    const stepsForBackend = pageGuide.stepsByRole[role] ?? pageGuide.stepsByRole.default;
    const historyPayload = messages
      .filter((m): m is AssistantMessage & { sender: 'user' | 'assistant' } =>
        m.sender === 'user' || m.sender === 'assistant'
      )
      .slice(-6)
      .map((m) => ({ sender: m.sender, text: m.text }));

    try {
      const res = await askFloatingAssistant({
        message: trimmed,
        currentRoute,
        pageTitle: pageGuide.title,
        pagePurpose: pageGuide.purpose,
        pageSteps: stepsForBackend,
        history: historyPayload,
      });

      if (res.reply && !res.useLocalFallback) {
        setAiBadge('ai');
        setMessages((prev) => [
          ...prev,
          {
            id: `asst-${Date.now()}`,
            sender: 'assistant',
            text: res.reply!,
            mood: role === 'child' ? 'encouraging' : 'welcoming',
          },
        ]);
        return;
      }

      setAiBadge('contextual');
      const localReply = generateContextualAssistantReply(trimmed, runtimeContext);
      setMessages((prev) => [
        ...prev,
        {
          id: `asst-${Date.now()}`,
          sender: 'assistant',
          text: localReply,
          mood: role === 'child' ? 'encouraging' : 'welcoming',
        },
      ]);
    } catch {
      setAiBadge('contextual');
      const localReply = generateContextualAssistantReply(trimmed, runtimeContext);
      setMessages((prev) => [
        ...prev,
        {
          id: `asst-${Date.now()}`,
          sender: 'assistant',
          text: localReply,
          mood: role === 'child' ? 'encouraging' : 'welcoming',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    void handleSend(input);
  };

  const roleStyle = ROLE_LABELS[role];
  const dollMood: DollMood = sending
    ? 'thinking'
    : role === 'child'
      ? 'encouraging'
      : 'welcoming';

  return (
    <div className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-50 pointer-events-none flex flex-col items-end">
      <AnimatePresence mode="wait">
        {isOpen ? (
          <motion.section
            key="assistant-panel"
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.94 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            aria-label="NeuroBloom AI Assistant"
            className="pointer-events-auto w-[calc(100vw-1.5rem)] sm:w-[24.5rem] max-h-[min(80vh,590px)] flex flex-col rounded-[2rem] bg-[#FFFDF9] border-3 border-[#DDD6FE] shadow-[0_20px_50px_-12px_rgba(49,46,129,0.28)] overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3 bg-gradient-to-r from-[#EDE9FE] via-[#FFF9ED] to-[#FEF3C7] border-b-2 border-[#E2E8F0] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="shrink-0 rounded-2xl bg-white/85 border border-[#DDD6FE] p-0.5 shadow-xs">
                  <AssistantDollCharacter size="md" mood={dollMood} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h2 className="font-display font-bold text-base text-[#1E293B] truncate">
                      Bloomie Guide
                    </h2>
                    <span
                      className={`text-[10px] font-display font-bold px-2 py-0.5 rounded-full border ${roleStyle.pillClass}`}
                    >
                      {roleStyle.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-[#475569] truncate mt-0.5">
                    <MapPin className="w-3 h-3 text-[#4F46E5] shrink-0" />
                    <span className="truncate">{pageGuide.shortLabel}</span>
                    {aiBadge === 'ai' && (
                      <span className="ml-1 inline-flex items-center gap-0.5 text-[10px] text-[#059669] font-bold">
                        <Sparkles className="w-2.5 h-2.5" />
                        AI
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleResetChat}
                  title="Start fresh guide"
                  aria-label="Reset assistant conversation"
                  className="w-8 h-8 rounded-xl bg-white/80 hover:bg-white border border-[#E2E8F0] flex items-center justify-center text-[#475569] hover:text-[#4F46E5] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  title="Close assistant"
                  aria-label="Close AI assistant"
                  className="w-8 h-8 rounded-xl bg-white/80 hover:bg-[#FFE4E6] border border-[#E2E8F0] flex items-center justify-center text-[#475569] hover:text-[#9F1239] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-3 bg-gradient-to-b from-[#FFFDF9] to-[#FFF9ED]/55">
              {messages.map((msg) => {
                if (msg.sender === 'context') {
                  return (
                    <div key={msg.id} className="flex justify-center">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EEF2FF] border border-[#C7D2FE] text-[10px] font-display font-bold text-[#4338CA]">
                        <MapPin className="w-2.5 h-2.5" />
                        {msg.text}
                      </span>
                    </div>
                  );
                }

                const isUser = msg.sender === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex items-start gap-2 ${isUser ? 'flex-row-reverse' : ''}`}
                  >
                    {isUser ? (
                      <div className="w-8 h-8 rounded-full bg-[#FFEDD5] border-2 border-[#FDBA74] text-[#C2410C] flex items-center justify-center shrink-0 mt-0.5">
                        <User className="w-4 h-4" />
                      </div>
                    ) : (
                      <div
                        className="w-9 h-9 rounded-full bg-[#EEF2FF] border-2 border-[#C7D2FE] flex items-center justify-center shrink-0 mt-0.5 overflow-hidden shadow-xs"
                        aria-label="Bloomie avatar"
                      >
                        <AssistantDollCharacter
                          size="sm"
                          mood={msg.mood ?? (role === 'child' ? 'encouraging' : 'welcoming')}
                          animate={false}
                        />
                      </div>
                    )}

                    <div
                      className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed ${
                        isUser
                          ? 'bg-[#EA580C] text-white font-semibold rounded-tr-xs shadow-xs'
                          : 'bg-white border-2 border-[#E2E8F0] text-[#334155] rounded-tl-xs shadow-xs'
                      }`}
                    >
                      {isUser ? msg.text : renderFormattedText(msg.text)}
                    </div>
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-full bg-[#EEF2FF] border-2 border-[#C7D2FE] flex items-center justify-center shrink-0 overflow-hidden">
                    <AssistantDollCharacter size="sm" mood="thinking" animate={false} />
                  </div>
                  <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#EEF2FF] border border-[#C7D2FE] text-xs font-display font-bold text-[#4338CA]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Preparing your step-by-step guide...</span>
                  </div>
                </div>
              )}
              <div ref={threadEndRef} />
            </div>

            {/* Quick Suggestion Chips */}
            <div className="px-3 py-2 border-t border-[#F1F5F9] bg-[#FFFBF4] shrink-0">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {quickSuggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={sending}
                    onClick={() => void handleSend(suggestion)}
                    className="shrink-0 px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#EEF2FF] border border-[#CBD5E1] hover:border-[#818CF8] text-[11px] font-display font-bold text-[#3730A3] cursor-pointer transition-colors disabled:opacity-50"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>

            {/* Input Form */}
            <form
              onSubmit={handleFormSubmit}
              className="px-3 pb-2.5 pt-2 border-t border-[#E2E8F0] bg-white flex items-center gap-2 shrink-0"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  role === 'child'
                    ? 'Ask Bloomie for help...'
                    : 'Ask about this page or next steps...'
                }
                aria-label="Ask the AI assistant"
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border-2 border-[#E2E8F0] focus:border-[#4F46E5] focus:outline-none text-xs sm:text-sm text-[#1E293B] bg-[#FFFDF9]"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send message"
                className="btn-tactile w-10 h-10 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-45 text-white flex items-center justify-center border-b-3 border-[#312E81] shrink-0 cursor-pointer"
              >
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </form>

            {/* Educational Safety Footer */}
            <div className="px-3 py-1.5 bg-[#FFFBEB] border-t border-[#FDE68A] text-[10px] font-semibold text-[#92400E] text-center shrink-0">
              Educational guidance only — not a medical diagnosis.
            </div>
          </motion.section>
        ) : (
          <motion.button
            key="assistant-doll-trigger"
            type="button"
            onClick={() => setIsOpen(true)}
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            whileHover={{ scale: 1.06, y: -2 }}
            whileTap={{ scale: 0.96 }}
            aria-label={`Open Bloomie AI Assistant for ${pageGuide.title}`}
            className="pointer-events-auto group relative flex flex-col items-center cursor-pointer focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#4F46E5] rounded-3xl p-1"
          >
            <AssistantDollCharacter
              size="lg"
              mood={role === 'child' ? 'encouraging' : 'welcoming'}
            />
            <span className="-mt-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#6D28D9] text-white font-display font-bold text-[11px] shadow-md border-2 border-white whitespace-nowrap group-hover:from-[#EA580C] group-hover:to-[#F97316] transition-colors">
              {role === 'child' ? 'Hi! Need Help?' : 'Ask Guide'}
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
