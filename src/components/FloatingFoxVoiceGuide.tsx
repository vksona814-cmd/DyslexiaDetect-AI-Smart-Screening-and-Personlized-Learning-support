import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Square, Volume2, VolumeX } from 'lucide-react';
import foxPhoto from '../assets/images/mascot_fox_assistant.jpg';
import {
  ActiveUser,
  ActivityProgressRecord,
  AssessmentSessionRecord,
  PageRoute,
  QuestAssignment,
} from '../types/app';
import { buildCompletePageSpeechScript, PAGE_GUIDES, resolveAssistantRole } from '../data/assistantKnowledge';

interface FloatingFoxVoiceGuideProps {
  activeUser: ActiveUser | null;
  currentRoute: PageRoute;
  childAssessments?: AssessmentSessionRecord[];
  childActivities?: ActivityProgressRecord[];
  childAssignments?: QuestAssignment[];
}

function splitSpeechChunks(text: string): string[] {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buffer = '';

  for (const sentence of sentences) {
    if (!buffer) {
      buffer = sentence;
    } else if (buffer.length + 1 + sentence.length <= 185) {
      buffer = `${buffer} ${sentence}`;
    } else {
      chunks.push(buffer);
      buffer = sentence;
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks.length > 0 ? chunks : [text];
}

function pickFriendlyVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const pool = englishVoices.length > 0 ? englishVoices : voices;

  return (
    pool.find((v) => /natural|aria|jenny|samantha|google us english|zira/i.test(v.name)) ??
    pool.find((v) => v.default) ??
    pool[0] ??
    null
  );
}

export function FloatingFoxVoiceGuide({
  activeUser,
  currentRoute,
  childAssessments = [],
  childActivities = [],
  childAssignments = [],
}: FloatingFoxVoiceGuideProps) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [autoSpeakEnabled, setAutoSpeakEnabled] = useState(true);
  const speechTokenRef = useRef(0);
  const pendingGestureHandlerRef = useRef<(() => void) | null>(null);
  const hasGreetedRef = useRef(false);

  const role = resolveAssistantRole(activeUser);
  const pageGuide = PAGE_GUIDES[currentRoute] ?? PAGE_GUIDES.home;

  const getSpeechScript = useCallback(
    () =>
      buildCompletePageSpeechScript(
        {
          activeUser,
          route: currentRoute,
          childAssessments,
          childActivities,
          childAssignments,
        },
        { includeIntro: currentRoute === 'home' && !hasGreetedRef.current }
      ),
    [activeUser, childActivities, childAssessments, childAssignments, currentRoute]
  );

  const getSpeechScriptRef = useRef(getSpeechScript);
  getSpeechScriptRef.current = getSpeechScript;
  const autoSpeakEnabledRef = useRef(autoSpeakEnabled);
  autoSpeakEnabledRef.current = autoSpeakEnabled;

  const clearPendingGestureListener = useCallback(() => {
    if (pendingGestureHandlerRef.current && typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', pendingGestureHandlerRef.current, true);
      window.removeEventListener('keydown', pendingGestureHandlerRef.current, true);
      pendingGestureHandlerRef.current = null;
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    speechTokenRef.current += 1;
    clearPendingGestureListener();
    setIsSpeaking(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech cancel errors in constrained browsers
      }
    }
  }, [clearPendingGestureListener]);

  const speakFullPageDetails = useCallback(
    (scriptText: string, options?: { fromAuto?: boolean }) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

      clearPendingGestureListener();
      const token = ++speechTokenRef.current;

      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel failures
      }

      const chunks = splitSpeechChunks(scriptText);
      const voice = pickFriendlyVoice();
      let started = false;
      let fallbackTimer: number | undefined;

      const scheduleGestureRetry = () => {
        if (!options?.fromAuto || pendingGestureHandlerRef.current) return;
        const onFirstGesture = () => {
          clearPendingGestureListener();
          if (speechTokenRef.current === token) {
            speakFullPageDetails(scriptText, { fromAuto: false });
          }
        };
        pendingGestureHandlerRef.current = onFirstGesture;
        window.addEventListener('pointerdown', onFirstGesture, { capture: true, once: true });
        window.addEventListener('keydown', onFirstGesture, { capture: true, once: true });
      };

      const speakChunkAt = (index: number) => {
        if (speechTokenRef.current !== token) return;
        if (index >= chunks.length) {
          setIsSpeaking(false);
          return;
        }

        const utterance = new SpeechSynthesisUtterance(chunks[index]);
        if (voice) utterance.voice = voice;
        utterance.rate = role === 'child' ? 0.92 : 0.98;
        utterance.pitch = role === 'child' ? 1.1 : 1.04;

        utterance.onstart = () => {
          if (speechTokenRef.current !== token) return;
          started = true;
          hasGreetedRef.current = true;
          if (fallbackTimer !== undefined) {
            window.clearTimeout(fallbackTimer);
            fallbackTimer = undefined;
          }
          setIsSpeaking(true);
        };

        utterance.onend = () => {
          if (speechTokenRef.current !== token) return;
          speakChunkAt(index + 1);
        };

        utterance.onerror = (event) => {
          if (speechTokenRef.current !== token) return;
          if (fallbackTimer !== undefined) {
            window.clearTimeout(fallbackTimer);
            fallbackTimer = undefined;
          }
          setIsSpeaking(false);
          if (event.error === 'not-allowed' || event.error === 'interrupted') {
            scheduleGestureRetry();
          }
        };

        try {
          window.speechSynthesis.speak(utterance);
        } catch {
          setIsSpeaking(false);
          scheduleGestureRetry();
          return;
        }

        if (index === 0 && options?.fromAuto) {
          fallbackTimer = window.setTimeout(() => {
            if (speechTokenRef.current === token && !started && !window.speechSynthesis.speaking) {
              setIsSpeaking(false);
              scheduleGestureRetry();
            }
          }, 500);
        }
      };

      speakChunkAt(0);
    },
    [clearPendingGestureListener, role]
  );

  // Automatically speak complete page details when opening or switching pages
  useEffect(() => {
    if (!autoSpeakEnabledRef.current) {
      stopSpeaking();
      return;
    }

    const timer = window.setTimeout(() => {
      speakFullPageDetails(getSpeechScriptRef.current(), { fromAuto: true });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      clearPendingGestureListener();
    };
  }, [activeUser?.id, clearPendingGestureListener, currentRoute, role, speakFullPageDetails, stopSpeaking]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, [stopSpeaking]);

  const handleToggleAutoSpeak = () => {
    if (autoSpeakEnabled) {
      setAutoSpeakEnabled(false);
      stopSpeaking();
    } else {
      setAutoSpeakEnabled(true);
      speakFullPageDetails(getSpeechScriptRef.current(), { fromAuto: false });
    }
  };

  return (
    <aside
      aria-label="Speakable Fox Page Guide"
      className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-50 pointer-events-none flex flex-col items-end gap-1.5"
    >
      <div className="pointer-events-auto relative flex flex-col items-center">
        {/* Small Corner Controls: Stop when speaking + Auto-Speak Toggle */}
        <div className="absolute -top-2 -right-1 z-10 flex items-center gap-1">
          {isSpeaking && (
            <button
              type="button"
              onClick={stopSpeaking}
              title="Stop speaking"
              aria-label="Stop speaking"
              className="w-7 h-7 rounded-full bg-[#FFE4E6] hover:bg-[#FECDD3] border-2 border-white text-[#9F1239] shadow-md flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
            >
              <Square className="w-3 h-3 fill-current" />
            </button>
          )}
          <button
            type="button"
            onClick={handleToggleAutoSpeak}
            title={autoSpeakEnabled ? 'Mute auto-voice on page open' : 'Enable auto-voice on page open'}
            aria-label={autoSpeakEnabled ? 'Mute auto-voice' : 'Enable auto-voice'}
            className={`w-7 h-7 rounded-full border-2 border-white shadow-md flex items-center justify-center cursor-pointer transition-transform hover:scale-105 ${
              autoSpeakEnabled
                ? 'bg-[#EEF2FF] text-[#4338CA] hover:bg-[#E0E7FF]'
                : 'bg-[#F1F5F9] text-[#64748B] hover:bg-[#E2E8F0]'
            }`}
          >
            {autoSpeakEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Clickable Fox Photo Guide */}
        <motion.button
          type="button"
          onClick={() => speakFullPageDetails(getSpeechScriptRef.current(), { fromAuto: false })}
          whileHover={{ scale: 1.06, y: -3 }}
          whileTap={{ scale: 0.96 }}
          animate={isSpeaking ? { y: [0, -4, 0] } : { y: [0, -2, 0] }}
          transition={{ duration: isSpeaking ? 1.2 : 3.6, repeat: Infinity, ease: 'easeInOut' }}
          aria-label={`Click Felix the Fox to hear complete details of ${pageGuide.title}`}
          title={`Click to hear ${pageGuide.title} details`}
          className="group relative flex flex-col items-center cursor-pointer focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#EA580C] rounded-full"
        >
          {/* Animated Speaking Pulse Ring */}
          {isSpeaking && (
            <span
              className="absolute inset-0 rounded-full bg-[#FDBA74]/55 animate-ping pointer-events-none"
              aria-hidden="true"
            />
          )}

          <div
            className={`relative w-20 h-20 sm:w-22 sm:h-22 rounded-full overflow-hidden border-4 shadow-[0_12px_28px_-6px_rgba(234,88,12,0.38)] bg-[#FFF9ED] transition-all ${
              isSpeaking
                ? 'border-[#EA580C] ring-4 ring-[#FDE68A]'
                : 'border-white ring-2 ring-[#FDBA74] group-hover:ring-[#EA580C]'
            }`}
          >
            <img
              src={foxPhoto}
              alt="Felix the Fox voice guide"
              className="w-full h-full object-cover"
            />
          </div>

          <span
            className={`-mt-2 px-3 py-1 rounded-full font-display font-bold text-[11px] shadow-md border-2 border-white whitespace-nowrap transition-colors ${
              isSpeaking
                ? 'bg-gradient-to-r from-[#EA580C] to-[#F59E0B] text-white'
                : 'bg-gradient-to-r from-[#FF8B4D] to-[#EA580C] text-white group-hover:from-[#4F46E5] group-hover:to-[#6D28D9]'
            }`}
          >
            {isSpeaking ? 'Speaking...' : 'Tap Fox to Hear'}
          </span>
        </motion.button>
      </div>
    </aside>
  );
}
