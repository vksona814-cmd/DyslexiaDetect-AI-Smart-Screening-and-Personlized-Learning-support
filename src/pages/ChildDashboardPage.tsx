import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Flame,
  Pencil,
  RefreshCw,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import {
  ALL_BADGES,
  ASSET_PATHS,
  PERSONALIZED_ACTIVITIES,
  REWARD_SHOP_ITEMS,
} from '../data/sampleData';
import {
  ActivityProgressRecord,
  AssessmentDomain,
  AssessmentSessionRecord,
  ChildProfile,
  PageRoute,
  QuestAssignment,
} from '../types/app';
import { isSoundEnabled, setSoundEnabled } from '../utils/soundEffects';
import { GameCoinToken, GameMedalBadge, GameStarToken } from '../components/GameIcons';
import { MascotAvatar } from '../components/MascotAvatar';
import { MascotImage } from '../components/MascotImage';
import { ALL_20_ACTIVITIES } from '../data/assessmentBank';
import { LearningActivityType } from '../types/app';
import { ScreeningObservations } from '../components/ScreeningObservations';

interface ChildDashboardPageProps {
  child: ChildProfile;
  assessments: AssessmentSessionRecord[];
  activityProgress?: ActivityProgressRecord[];
  handwritingCount?: number;
  assignments: QuestAssignment[];
  backendDisconnected?: boolean;
  onRetrySync?: () => void;
  onNavigate: (route: PageRoute) => void;
  onStartActivity?: (activityType: LearningActivityType) => void;
  onMarkAssignmentReceived?: (assignmentId: string) => Promise<void>;
  onStartAssignment?: (assignmentId: string, domain: AssessmentDomain) => Promise<void>;
}

const QUEST_NODES: {
  domain: AssessmentDomain;
  route: PageRoute;
  title: string;
  subtitle: string;
  rewardText: string;
  cardBg: string;
  borderClass: string;
  iconBg: string;
  icon: typeof BookOpen;
  mapPosition: string;
}[] = [
  {
    domain: 'reading',
    route: 'quest-reading',
    title: '1. Owl’s Sound Woods',
    subtitle: 'Reading & Sound Blending',
    rewardText: '+20 Stars · +35 Coins',
    cardBg: 'bg-gradient-to-b from-[#ECFDF5] to-[#D1FAE5]',
    borderClass: 'border-2 border-white border-b-[5px] border-b-[#10B981]',
    iconBg: 'bg-[#10B981] text-white',
    icon: BookOpen,
    mapPosition: 'lg:top-[50%] lg:left-[6%]',
  },
  {
    domain: 'recognition',
    route: 'quest-recognition',
    title: '2. Fox’s Letter Bridge',
    subtitle: 'Mirror Letters (b / d / p / q)',
    rewardText: '+20 Stars · +40 Coins',
    cardBg: 'bg-gradient-to-b from-[#F0F9FF] to-[#E0F2FE]',
    borderClass: 'border-2 border-white border-b-[5px] border-b-[#0284C7]',
    iconBg: 'bg-[#0284C7] text-white',
    icon: Sparkles,
    mapPosition: 'lg:top-[62%] lg:left-[38%]',
  },
  {
    domain: 'spelling',
    route: 'quest-spelling',
    title: '3. Bunny’s Spell Meadow',
    subtitle: 'Build Picture Words',
    rewardText: '+20 Stars · +40 Coins',
    cardBg: 'bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7]',
    borderClass: 'border-2 border-white border-b-[5px] border-b-[#D97706]',
    iconBg: 'bg-[#F59E0B] text-white',
    icon: Star,
    mapPosition: 'lg:top-[30%] lg:left-[68%]',
  },
  {
    domain: 'handwriting',
    route: 'quest-handwriting',
    title: '4. Panda’s Trace Cave',
    subtitle: 'Handwriting & Letter Shapes',
    rewardText: '+20 Stars · +45 Coins',
    cardBg: 'bg-gradient-to-b from-[#FFF1F2] to-[#FFE4E6]',
    borderClass: 'border-2 border-white border-b-[5px] border-b-[#E11D48]',
    iconBg: 'bg-[#E11D48] text-white',
    icon: Pencil,
    mapPosition: 'lg:top-[12%] lg:left-[36%]',
  },
];

export function ChildDashboardPage({
  child,
  assessments,
  activityProgress = [],
  handwritingCount = 0,
  assignments,
  backendDisconnected,
  onRetrySync,
  onNavigate,
  onStartActivity,
  onMarkAssignmentReceived,
  onStartAssignment,
}: ChildDashboardPageProps) {
  const [muted, setMuted] = useState(!isSoundEnabled());
  const [assignmentError, setAssignmentError] = useState('');
  const receivedAssignmentIds = useRef(new Set<string>());

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    setSoundEnabled(!next);
  };

  const equippedItem = REWARD_SHOP_ITEMS.find((i) => i.id === child.equippedAccessory);
  const xpIntoLevel = child.xp % 100;
  const completedScreeningDomains = child.screening
    ? (
        [
          'phonological',
          'surface_word',
          'rapid_naming',
          'visual_processing',
          'reading_comprehension',
          'combined_phonological_ran',
        ] as const
      ).filter((key) => child.screening?.domains[key] !== null && child.screening?.domains[key] !== undefined)
    : [];
  const totalMilestonesDone = completedScreeningDomains.length + child.completedQuests.length;
  const overallProgressPct = Math.min(100, Math.round((totalMilestonesDone / 10) * 100));

  const recommendedActivities = child.screening
    ? PERSONALIZED_ACTIVITIES.filter((act) =>
        child.screening!.recommendedFocus.includes(act.domain)
      )
    : [];
  const pendingAssignments = assignments.filter((a) => !a.completed);

  // Recommended Next Activity driven strictly by real database state (zero fake defaults)
  const nextAssignment = pendingAssignments[0] || null;
  const nextScreeningMeta: { id: string; title: string; subtitle: string }[] = [
    { id: 'phonological', title: 'Phonological Awareness Check', subtitle: 'Listen to sounds, rhymes, and word parts.' },
    { id: 'surface_word', title: 'Surface Word Check', subtitle: 'Spot familiar sight words and spelling patterns.' },
    { id: 'rapid_naming', title: 'Rapid Naming Adventure', subtitle: 'Find colors, letters, and objects quickly!' },
    { id: 'visual_processing', title: 'Visual & Mirror Letters Check', subtitle: 'Match tricky mirror letters like b, d, p, and q.' },
    { id: 'reading_comprehension', title: 'Story Comprehension Check', subtitle: 'Read short stories and pick what makes sense.' },
    { id: 'combined_phonological_ran', title: 'Combined Sound & Speed Check', subtitle: 'Pair word sounds with speedy matching.' },
  ];
  const nextUnfinishedScreening =
    nextScreeningMeta.find((item) => !completedScreeningDomains.includes(item.id as typeof completedScreeningDomains[number])) || null;
  const nextQuestNode = QUEST_NODES.find((q) => !child.completedQuests.includes(q.domain)) || QUEST_NODES[0];
  const recommendedGames = child.screening
    ? ALL_20_ACTIVITIES.filter((activity) =>
        activity.targetDomains.some((domain) => child.screening?.recommendedFocus.includes(domain))
      ).slice(0, 4)
    : ALL_20_ACTIVITIES.slice(0, 4);
  const ageIsValid = Number.isFinite(child.age) && child.age >= 5 && child.age <= 12;

  useEffect(() => {
    if (!onMarkAssignmentReceived) return;
    for (const assignment of assignments) {
      if (assignment.status !== 'assigned' || receivedAssignmentIds.current.has(assignment.id)) continue;
      receivedAssignmentIds.current.add(assignment.id);
      void onMarkAssignmentReceived(assignment.id).catch((error: unknown) => {
        receivedAssignmentIds.current.delete(assignment.id);
        setAssignmentError(error instanceof Error ? error.message : 'Unable to update quest status.');
      });
    }
  }, [assignments, onMarkAssignmentReceived]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-8">
      {!ageIsValid && (
        <div className="game-card rounded-3xl bg-[#FFF7ED] border-2 border-[#FDBA74] px-5 py-4 text-sm font-bold text-[#9A3412]">
          Please ask your parent or teacher to complete a valid age (5–12 years) before starting a screening.
        </div>
      )}
      {backendDisconnected && (
        <div className="game-card rounded-3xl bg-[#FFE4E6] border-2 border-[#FDA4AF] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-bold text-[#9F1239]">
            <WifiOff className="w-5 h-5 shrink-0" />
            <span>Backend not connected. Progress cannot sync until the server is reachable.</span>
          </div>
          {onRetrySync && (
            <button
              type="button"
              onClick={onRetrySync}
              className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-[#9F1239] text-xs font-display font-bold border-b-3 border-[#FDA4AF] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          )}
        </div>
      )}

      {/* Kid-Friendly Game Welcome Hero HUD */}
      <section className="game-card rounded-[2.5rem] bg-gradient-to-br from-[#FFFDF7] via-[#FEF3C7]/70 to-[#E0F2FE]/85 border-4 border-white p-6 sm:p-8 shadow-md space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="flex items-center gap-3 shrink-0">
              <MascotAvatar
                mascot={child.mascot}
                size="lg"
                accessoryEmoji={equippedItem?.emoji ?? null}
              />
              <div className="hidden sm:block w-20 h-20 rounded-3xl overflow-hidden border-3 border-white shadow-sm bg-[#FEF3C7]">
                <MascotImage
                  src={ASSET_PATHS.heroDuo}
                  alt="Cute woodland animal learning buddies cheering you on"
                  fallbackTitle="Buddies"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display font-bold text-2xl sm:text-4xl text-[#1E293B]">
                  Welcome back, {child.name}!
                </h1>
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857]">
                  {child.studentCode}
                </span>
              </div>
              <p className="text-sm sm:text-base font-medium text-[#334155]">
                Level {child.level} Explorer · Age {child.age} · Pick a big colorful button below to play, earn real stars &amp; coins, and unlock badges!
              </p>

              {/* Real Progress Bars (XP + Overall Screening & Quest Progress) */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                <div className="flex items-center gap-2.5">
                  <div className="w-40 sm:w-48 h-4 rounded-full bg-white overflow-hidden border-2 border-[#CBD5E1] p-0.5">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#34D399] to-[#059669] transition-all duration-300"
                      style={{ width: `${overallProgressPct}%` }}
                    />
                  </div>
                  <span className="text-xs font-display font-bold text-[#065F46] tabular-nums">
                    {overallProgressPct}% Adventure Progress ({completedScreeningDomains.length}/6 Checks · {child.completedQuests.length}/4 Quests)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-28 h-3.5 rounded-full bg-white overflow-hidden border-2 border-[#E2E8F0] p-0.5">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] transition-all duration-300"
                      style={{ width: `${xpIntoLevel}%` }}
                    />
                  </div>
                  <span className="text-xs font-mono font-bold text-[#475569] tabular-nums">
                    {xpIntoLevel}/100 XP
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Real Earned Stars, Coins, Streak & Sound Control */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7] border-2 border-white border-b-4 border-b-[#F59E0B] shadow-xs">
              <GameStarToken className="w-6 h-6" />
              <span className="font-display font-bold text-xl text-[#1E293B] tabular-nums">
                {child.stars}
              </span>
              <span className="text-xs font-bold text-[#92400E]">Stars</span>
            </div>

            <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-b from-[#FFF7ED] to-[#FFEDD5] border-2 border-white border-b-4 border-b-[#EA580C] shadow-xs">
              <GameCoinToken className="w-6 h-6" />
              <span className="font-display font-bold text-xl text-[#1E293B] tabular-nums">
                {child.coins}
              </span>
              <span className="text-xs font-bold text-[#9A3412]">Coins</span>
            </div>

            <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-b from-[#FFF1F2] to-[#FFE4E6] border-2 border-white border-b-4 border-b-[#E11D48] shadow-xs">
              <Flame className="w-5 h-5 text-[#E11D48]" />
              <span className="font-display font-bold text-xl text-[#1E293B] tabular-nums">
                {child.streakDays}d
              </span>
              <span className="text-xs font-bold text-[#9F1239]">Streak</span>
            </div>

            <button
              type="button"
              onClick={toggleSound}
              className="btn-tactile w-11 h-11 rounded-2xl bg-white hover:bg-[#FEF3C7] border-2 border-[#E2E8F0] flex items-center justify-center text-[#334155] cursor-pointer"
              aria-label={muted ? 'Unmute game sounds' : 'Mute game sounds'}
              title={muted ? 'Unmute sounds' : 'Mute sounds'}
            >
              {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Big Game Buttons + Recommended Next Activity Banner */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-1">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => onNavigate('assessments-hub')}
              className="btn-tactile rounded-3xl bg-gradient-to-b from-[#7C3AED] to-[#5B21B6] text-white p-5 border-2 border-white/40 border-b-[6px] border-b-[#3B0764] text-left cursor-pointer space-y-1.5"
            >
              <span className="text-3xl block">🧠</span>
              <span className="font-display font-bold text-xl block">Start Screening</span>
              <span className="text-xs text-white/90 block">
                Age {child.age} · {completedScreeningDomains.length}/6 checks done
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('activities-hub')}
              className="btn-tactile rounded-3xl bg-gradient-to-b from-[#FF8B4D] to-[#EA580C] text-white p-5 border-2 border-white/40 border-b-[6px] border-b-[#9A3412] text-left cursor-pointer space-y-1.5"
            >
              <span className="text-3xl block">🎮</span>
              <span className="font-display font-bold text-xl block">My Learning Games</span>
              <span className="text-xs text-white/90 block">
                {activityProgress.length} games played · 20 fun levels
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('rewards-shop')}
              className="btn-tactile rounded-3xl bg-gradient-to-b from-[#10B981] to-[#059669] text-white p-5 border-2 border-white/40 border-b-[6px] border-b-[#065F46] text-left cursor-pointer space-y-1.5"
            >
              <span className="text-3xl block">🏆</span>
              <span className="font-display font-bold text-xl block">My Rewards</span>
              <span className="text-xs text-white/90 block">
                {child.unlockedBadges.length}/{ALL_BADGES.length} badges · Treasure Shop
              </span>
            </button>
          </div>

          {/* Recommended Next Activity Card (100% Real State) */}
          <div className="lg:col-span-5 rounded-3xl bg-white/95 border-2 border-[#FCD34D] p-5 flex flex-col justify-between gap-3 shadow-xs">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-display font-bold uppercase tracking-wide text-[#B45309]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Recommended Next Activity</span>
              </span>
              {nextAssignment ? (
                <>
                  <h2 className="font-display font-bold text-lg text-[#1E293B]">
                    Teacher Quest: {nextAssignment.domain.replace(/_/g, ' ')}
                  </h2>
                  <p className="text-xs text-[#475569]">{nextAssignment.note}</p>
                </>
              ) : nextUnfinishedScreening ? (
                <>
                  <h2 className="font-display font-bold text-lg text-[#1E293B]">
                    {nextUnfinishedScreening.title}
                  </h2>
                  <p className="text-xs text-[#475569]">{nextUnfinishedScreening.subtitle}</p>
                </>
              ) : (
                <>
                  <h2 className="font-display font-bold text-lg text-[#1E293B]">
                    {nextQuestNode.title}
                  </h2>
                  <p className="text-xs text-[#475569]">{nextQuestNode.subtitle}</p>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                if (nextAssignment) {
                  void onStartAssignment?.(nextAssignment.id, nextAssignment.domain).catch((error: unknown) => {
                    setAssignmentError(error instanceof Error ? error.message : 'Unable to start teacher quest.');
                  });
                } else if (nextUnfinishedScreening) {
                  onNavigate('assessments-hub');
                } else {
                  onNavigate(nextQuestNode.route);
                }
              }}
              className="btn-tactile w-full py-2.5 px-4 rounded-2xl bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] font-display font-bold text-sm border-2 border-[#F59E0B] cursor-pointer"
            >
              Let’s Go Play This Next! →
            </button>
          </div>
        </div>
      </section>

      {ageIsValid && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display font-bold text-xl text-[#1E293B]">
              {child.screening ? 'My Recommended Games' : 'Fun Games to Start'}
            </h2>
            <button type="button" onClick={() => onNavigate('activities-hub')} className="text-sm font-bold text-[#EA580C] cursor-pointer">
              See all games
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recommendedGames.map((activity) => (
              <article key={activity.type} className={`game-card rounded-3xl p-4 border-2 border-white border-b-4 ${activity.cardBg}`}>
                <span className="text-3xl block">{activity.emoji}</span>
                <h3 className="mt-2 font-display font-bold text-base text-[#1E293B]">{activity.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#475569]">{activity.subtitle}</p>
                <button
                  type="button"
                  onClick={() => onStartActivity?.(activity.type)}
                  disabled={!onStartActivity}
                  className="btn-tactile mt-3 w-full py-2.5 rounded-xl bg-white text-[#9A3412] font-display font-bold text-sm border-2 border-[#FDBA74] cursor-pointer disabled:opacity-50"
                >
                  Start Activity
                </button>
              </article>
            ))}
          </div>
        </section>
      )}

      {assessments.length > 0 && (
        <section className="game-card rounded-3xl bg-white/95 border-2 border-[#E2E8F0] p-5 space-y-3">
          <h2 className="font-display font-bold text-xl text-[#1E293B]">My Skill Practice Order</h2>
          <p className="text-sm text-[#475569]">Your saved screening answers are shown from most practice needed to strongest.</p>
          <ScreeningObservations
            assessments={assessments}
            age={child.age}
            onStartActivity={onStartActivity}
          />
        </section>
      )}

      {/* Quick Explorer Tools Bar */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('quest-handwriting')}
          className="btn-tactile game-card text-left rounded-3xl p-4 bg-gradient-to-b from-[#FFF1F2] to-[#FFE4E6] border-2 border-white border-b-4 border-b-[#E11D48] cursor-pointer space-y-1"
        >
          <span className="text-2xl">🐼</span>
          <p className="font-display font-bold text-base text-[#1E293B]">Handwriting Lab</p>
          <p className="text-xs text-[#475569]">Draw or upload letters ({handwritingCount} saved)</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('results-report')}
          className="btn-tactile game-card text-left rounded-3xl p-4 bg-gradient-to-b from-[#ECFDF5] to-[#D1FAE5] border-2 border-white border-b-4 border-b-[#10B981] cursor-pointer space-y-1"
        >
          <span className="text-2xl">📊</span>
          <p className="font-display font-bold text-base text-[#1E293B]">My Progress</p>
          <p className="text-xs text-[#475569]">{assessments.length} completed checks</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('rewards-shop')}
          className="btn-tactile game-card text-left rounded-3xl p-4 bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7] border-2 border-white border-b-4 border-b-[#D97706] cursor-pointer space-y-1"
        >
          <span className="text-2xl">🛍️</span>
          <p className="font-display font-bold text-base text-[#1E293B]">Treasure Shop</p>
          <p className="text-xs text-[#475569]">Spend your {child.coins} real coins</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('ai-assistant')}
          className="btn-tactile game-card text-left rounded-3xl p-4 bg-gradient-to-b from-[#F0F9FF] to-[#E0F2FE] border-2 border-white border-b-4 border-b-[#0284C7] cursor-pointer space-y-1"
        >
          <span className="text-2xl">🦉</span>
          <p className="font-display font-bold text-base text-[#1E293B]">AI Reading Buddy</p>
          <p className="text-xs text-[#475569]">Ask Owl for friendly reading help</p>
        </button>
      </section>

      {/* Interactive Adventure Island Map */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Compass className="w-7 h-7 text-[#EA580C]" />
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#1E293B]">
              Storybook Adventure Map
            </h2>
          </div>
          <p className="text-sm font-bold text-[#475569]">
            {child.completedQuests.length} of 4 Quests Completed · Tap an island stop to play!
          </p>
        </div>

        <div className="game-card relative rounded-[2.5rem] overflow-hidden border-[5px] border-white bg-[#D1FAE5]">
          <div className="relative w-full aspect-[16/9] min-h-[360px] hidden lg:block">
            <MascotImage
              src={ASSET_PATHS.adventureMap}
              alt="Whimsical pastel adventure island map with hills, woods, river bridge, and castle"
              fallbackTitle="Adventure Island"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/15 via-transparent to-transparent pointer-events-none" />

            {/* Dotted Winding Trail Connecting Stops */}
            <svg
              viewBox="0 0 1000 562"
              className="absolute inset-0 w-full h-full pointer-events-none"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M 190 340 Q 320 420 470 390 T 760 220 Q 640 110 470 120"
                stroke="#FFFBEB"
                strokeWidth="7"
                strokeDasharray="14 14"
                strokeLinecap="round"
                opacity="0.88"
              />
            </svg>

            {QUEST_NODES.map((quest) => {
              const Icon = quest.icon;
              const isDone = child.completedQuests.includes(quest.domain);
              return (
                <motion.button
                  key={quest.domain}
                  type="button"
                  whileHover={{ scale: 1.05, y: -4 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onNavigate(quest.route)}
                  className={`game-card absolute ${quest.mapPosition} w-64 text-left rounded-3xl p-4 cursor-pointer transition-shadow hover:shadow-xl ${quest.cardBg} ${quest.borderClass}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 shadow-sm ${quest.iconBg}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    {isDone ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#065F46] bg-white px-2.5 py-1 rounded-xl shadow-xs">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />
                        Done
                      </span>
                    ) : (
                      <span className="text-xs font-display font-bold text-white bg-[#FF7A3D] px-3 py-1 rounded-xl shadow-xs">
                        Play!
                      </span>
                    )}
                  </div>
                  <h3 className="font-display font-bold text-lg text-[#1E293B] mt-2.5">
                    {quest.title}
                  </h3>
                  <p className="text-xs text-[#334155] font-medium">{quest.subtitle}</p>
                  <p className="text-xs font-bold text-[#B45309] mt-1.5 inline-flex items-center gap-1">
                    <GameStarToken className="w-3.5 h-3.5" />
                    <span>{quest.rewardText}</span>
                  </p>
                </motion.button>
              );
            })}
          </div>

          {/* Mobile/Tablet Responsive Quest Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-5 lg:hidden">
            {QUEST_NODES.map((quest) => {
              const Icon = quest.icon;
              const isDone = child.completedQuests.includes(quest.domain);
              return (
                <button
                  key={quest.domain}
                  type="button"
                  onClick={() => onNavigate(quest.route)}
                  className={`game-card text-left rounded-3xl p-5 cursor-pointer ${quest.cardBg} ${quest.borderClass}`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center ${quest.iconBg}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-display font-bold px-3 py-1 rounded-xl bg-white text-[#1E293B]">
                      {isDone ? 'Completed' : 'Play Now!'}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-lg text-[#1E293B]">{quest.title}</h3>
                  <p className="text-sm text-[#334155]">{quest.subtitle}</p>
                  <p className="text-xs font-bold text-[#B45309] mt-2">{quest.rewardText}</p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Personalized Quests & Badge Medallions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <section className="game-card lg:col-span-7 rounded-[2.25rem] bg-gradient-to-b from-[#FFFDF7] to-[#FEF3C7]/40 border-3 border-white p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#1E293B]">
              Picked Just for You!
            </h2>
            <p className="text-sm text-[#475569]">
              Personalized mini-adventures and teacher quests from your real completed sessions.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="font-display font-bold text-lg text-[#1E293B]">My Teacher&apos;s Quests</h3>
            {assignmentError && (
              <p role="alert" className="rounded-xl bg-[#FFE4E6] px-3 py-2 text-xs font-bold text-[#9F1239]">{assignmentError}</p>
            )}
            {assignments.length === 0 ? (
              <p className="rounded-2xl bg-white/90 border border-dashed border-[#C4B5FD] p-4 text-sm text-[#64748B]">
                You don&apos;t have any teacher-assigned quests yet.
              </p>
            ) : assignments.map((assignment) => (
              <div key={assignment.id} className="rounded-3xl bg-[#EDE9FE]/85 border-2 border-[#C4B5FD] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-display font-bold text-[#6D28D9] uppercase">
                    {assignment.domain.replace(/_/g, ' ')} · {assignment.status}
                  </p>
                  <p className="font-display font-bold text-base text-[#1E293B]">{assignment.note}</p>
                  {assignment.completed && (
                    <p className="mt-1 text-xs text-[#475569]">
                      Completed {assignment.completedAt ? new Date(assignment.completedAt).toLocaleDateString() : ''} · Score {assignment.scorePct ?? 'not recorded'}% · {assignment.attempts ?? 'not recorded'} attempts
                    </p>
                  )}
                </div>
                {!assignment.completed && (
                  <button
                    type="button"
                    disabled={!onStartAssignment}
                    onClick={() => {
                      setAssignmentError('');
                      void onStartAssignment?.(assignment.id, assignment.domain).catch((error: unknown) => {
                        setAssignmentError(error instanceof Error ? error.message : 'Unable to start teacher quest.');
                      });
                    }}
                    className="btn-tactile px-5 py-2.5 rounded-2xl bg-gradient-to-b from-[#7C3AED] to-[#6D28D9] text-white font-display font-bold text-xs border-b-4 border-[#4C1D95] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {assignment.status === 'started' ? 'Continue Quest' : 'Start Quest'}
                  </button>
                )}
              </div>
            ))}
          </div>

          {assessments.length === 0 && activityProgress.length === 0 && assignments.length === 0 ? (
            <div className="rounded-3xl bg-white/90 border-2 border-[#FDE68A] p-6 text-center space-y-2">
              <p className="font-display font-bold text-lg text-[#1E293B]">
                No learning activities completed yet.
              </p>
              <p className="text-sm text-[#475569]">
                Progress will appear after the student completes activities. Pick any island stop on the Storybook Adventure Map or play any of the 20 Interactive Games above!
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {recommendedActivities.map((act) => {
                const questMatch = QUEST_NODES.find((q) => q.domain === act.domain);
                return (
                  <div
                    key={act.id}
                    className="rounded-3xl bg-white/90 border-2 border-[#FDE68A] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
                  >
                    <div className="space-y-1">
                      <h3 className="font-display font-bold text-xl text-[#1E293B]">{act.title}</h3>
                      <p className="text-sm text-[#475569]">{act.description}</p>
                      <p className="text-xs font-semibold text-[#B45309]">
                        {act.durationMinutes} mins · {act.ageRange}
                      </p>
                    </div>
                    {questMatch && (
                      <button
                        type="button"
                        onClick={() => onNavigate(questMatch.route)}
                        className="btn-tactile px-6 py-3 rounded-2xl bg-gradient-to-b from-[#FF8B4D] to-[#EA580C] text-white font-display font-bold text-sm border-b-4 border-[#9A3412] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Practice Now
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Medallion Badges Shelf */}
        <section className="game-card lg:col-span-5 rounded-[2.25rem] bg-gradient-to-b from-[#FFFDF7] to-[#EDE9FE]/45 border-3 border-white p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="w-6 h-6 text-[#D97706]" />
              <h2 className="font-display font-bold text-2xl text-[#1E293B]">My Rewards &amp; Badges</h2>
            </div>
            <span className="text-sm font-display font-bold text-[#6D28D9] tabular-nums">
              {child.unlockedBadges.length}/{ALL_BADGES.length} Unlocked
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ALL_BADGES.map((badge) => {
              const unlocked = child.unlockedBadges.includes(badge.id);
              return (
                <div
                  key={badge.id}
                  className={`rounded-2xl p-3.5 border-2 flex items-center gap-3 ${
                    unlocked
                      ? `${badge.pastelBg} border-white shadow-xs`
                      : 'bg-white/60 border-[#E2E8F0] opacity-65'
                  }`}
                >
                  <GameMedalBadge iconName={badge.iconName} unlocked={unlocked} />
                  <div>
                    <p className="font-display font-bold text-sm text-[#1E293B]">{badge.title}</p>
                    <p className="text-xs text-[#475569] leading-snug">{badge.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
