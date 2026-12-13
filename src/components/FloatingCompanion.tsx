import { useEffect, useMemo, useState } from 'react';
import { Minus, X } from 'lucide-react';
import { ActivityProgressRecord, AssessmentSessionRecord, ChildProfile, PageRoute } from '../types/app';
import { MascotAvatar } from './MascotAvatar';

interface FloatingCompanionProps {
  child: ChildProfile;
  route: PageRoute;
  assessments: AssessmentSessionRecord[];
  activities: ActivityProgressRecord[];
  onOpenAssistant: () => void;
}

export function FloatingCompanion({
  child,
  route,
  assessments,
  activities,
  onOpenAssistant,
}: FloatingCompanionProps) {
  const [open, setOpen] = useState(false);
  const [closed, setClosed] = useState(false);

  useEffect(() => setClosed(false), [route]);

  const message = useMemo(() => {
    const unfinished = child.screening
      ? (['phonological', 'surface_word', 'rapid_naming', 'visual_processing', 'reading_comprehension', 'combined_phonological_ran'] as const)
          .filter((key) => child.screening?.domains[key] === null || child.screening?.domains[key] === undefined)
      : [];

    if (route === 'assessments-hub') {
      return unfinished.length > 0
        ? `Take it one question at a time. Your next practice area is ready!`
        : `You completed the six screening areas. Great work!`;
    }
    if (route === 'quest-reading' || route === 'quest-recognition' || route === 'quest-spelling' || route === 'quest-handwriting') {
      return `Keep going, ${child.name}! Try your best and have fun.`;
    }
    if (route === 'results-report') {
      return `This report shows practice areas, not a diagnosis. Ask me to explain it simply!`;
    }
    if (route === 'activities-hub') {
      return activities.length > 0
        ? `Nice practice today! Each finished game helps build a progress step.`
        : `Choose a game that looks fun. I will cheer you on!`;
    }
    if (assessments.length > 0 && unfinished.length > 0) {
      return `Great start! Your next activity can help you practise one of your screening areas.`;
    }
    return `Hi ${child.name}! Choose Start Screening or a fun learning game.`;
  }, [activities.length, assessments.length, child.name, child.screening, route]);

  if (closed) return null;

  return (
    <aside className="fixed bottom-5 right-5 z-50 max-w-[min(18rem,calc(100vw-2.5rem))]" aria-live="polite">
      {open ? (
        <div className="game-card rounded-3xl bg-white border-2 border-[#FCD34D] shadow-xl overflow-hidden">
          <div className="px-4 py-3 bg-[#FFF7D6] flex items-center justify-between gap-3">
            <button type="button" onClick={onOpenAssistant} className="flex items-center gap-2 text-left cursor-pointer">
              <MascotAvatar mascot={child.mascot} size="sm" />
              <span className="font-display font-bold text-sm text-[#1E293B]">Your Reading Buddy</span>
            </button>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => setOpen(false)} className="w-8 h-8 rounded-xl hover:bg-white flex items-center justify-center" aria-label="Minimize">
                <Minus className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => setClosed(true)} className="w-8 h-8 rounded-xl hover:bg-white flex items-center justify-center" aria-label="Close">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="p-4">
            <p className="text-sm leading-relaxed text-[#334155]">{message}</p>
            <button type="button" onClick={onOpenAssistant} className="mt-3 w-full py-2.5 rounded-xl bg-[#4F46E5] text-white font-display font-bold text-sm cursor-pointer">
              Open Help
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="ml-auto block rounded-full cursor-pointer" aria-label="Open reading buddy">
          <MascotAvatar mascot={child.mascot} size="lg" />
        </button>
      )}
    </aside>
  );
}
