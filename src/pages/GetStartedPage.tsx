import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2, GraduationCap, Heart, Sparkles } from 'lucide-react';
import { ASSET_PATHS } from '../data/sampleData';
import { PageRoute, UserRole } from '../types/app';
import { GameStarToken } from '../components/GameIcons';
import { MascotImage } from '../components/MascotImage';

interface GetStartedPageProps {
  onSelectRoleLogin: (role: UserRole) => void;
  onNavigate: (route: PageRoute) => void;
}

const ROLE_OPTIONS: {
  role: UserRole;
  title: string;
  subtitle: string;
  description: string;
  image: string;
  cardBg: string;
  unselectedBorder: string;
  selectedBorder: string;
  badgeColor: string;
  registerRoute: PageRoute;
  icon: typeof GraduationCap;
}[] = [
  {
    role: 'teacher',
    title: 'Teacher Login',
    subtitle: 'Classroom Screening & Analytics',
    description:
      'View student screening rosters, assign targeted learning quests, and export ML-ready literacy reports.',
    image: ASSET_PATHS.owlTeacher,
    cardBg: 'bg-gradient-to-b from-[#F5F3FF] to-[#EDE9FE]',
    unselectedBorder: 'border-3 border-white border-b-[6px] border-b-[#C4B5FD]',
    selectedBorder: 'border-3 border-[#6D28D9] border-b-[6px] border-b-[#4C1D95] ring-4 ring-[#DDD6FE]',
    badgeColor: 'bg-[#6D28D9] text-white',
    registerRoute: 'register-teacher',
    icon: GraduationCap,
  },
  {
    role: 'parent',
    title: 'Parent Login',
    subtitle: 'Family Progress & Home Practice',
    description:
      'Track your child’s reading, spelling, and handwriting growth with gentle, supportive home tips.',
    image: ASSET_PATHS.bearParent,
    cardBg: 'bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7]',
    unselectedBorder: 'border-3 border-white border-b-[6px] border-b-[#FCD34D]',
    selectedBorder: 'border-3 border-[#D97706] border-b-[6px] border-b-[#92400E] ring-4 ring-[#FDE68A]',
    badgeColor: 'bg-[#D97706] text-white',
    registerRoute: 'register-parent',
    icon: Heart,
  },
  {
    role: 'child',
    title: 'Child Login',
    subtitle: 'Adventure Map & Fun Quests',
    description:
      'Explore enchanted woods, play word games, trace letters, collect stars, and unlock badges!',
    image: ASSET_PATHS.heroDuo,
    cardBg: 'bg-gradient-to-b from-[#ECFDF5] to-[#D1FAE5]',
    unselectedBorder: 'border-3 border-white border-b-[6px] border-b-[#6EE7B7]',
    selectedBorder: 'border-3 border-[#059669] border-b-[6px] border-b-[#065F46] ring-4 ring-[#A7F3D0]',
    badgeColor: 'bg-[#059669] text-white',
    registerRoute: 'register-child',
    icon: Sparkles,
  },
];

export function GetStartedPage({ onSelectRoleLogin, onNavigate }: GetStartedPageProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('child');

  const activeCard = ROLE_OPTIONS.find((r) => r.role === selectedRole) ?? ROLE_OPTIONS[2];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-10">
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <div className="inline-flex items-center gap-2 text-sm font-display font-bold text-[#EA580C]">
          <GameStarToken className="w-5 h-5" />
          <span>Choose Your Adventure Guide</span>
        </div>
        <h1 className="font-display font-bold text-3xl sm:text-5xl text-[#1E293B]">
          Who is Exploring Today?
        </h1>
        <p className="text-base sm:text-lg text-[#475569]">
          Tap one of the three character cards below and press Continue to enter your portal!
        </p>
      </div>

      {/* Three Large Selectable Character Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
        {ROLE_OPTIONS.map((option) => {
          const isSelected = selectedRole === option.role;
          const Icon = option.icon;
          return (
            <motion.button
              key={option.role}
              type="button"
              whileHover={{ y: -5 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => setSelectedRole(option.role)}
              aria-pressed={isSelected}
              className={`game-card text-left rounded-[2.25rem] p-6 transition-all cursor-pointer flex flex-col justify-between gap-5 ${
                option.cardBg
              } ${isSelected ? option.selectedBorder : option.unselectedBorder}`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm ${option.badgeColor}`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  {isSelected && (
                    <span className="inline-flex items-center gap-1.5 text-sm font-display font-bold text-[#065F46] bg-white px-3 py-1 rounded-xl shadow-xs">
                      <CheckCircle2 className="w-4 h-4 text-[#059669]" />
                      <span>Selected</span>
                    </span>
                  )}
                </div>

                <div className="rounded-3xl overflow-hidden border-3 border-white bg-white aspect-square shadow-sm">
                  <MascotImage
                    src={option.image}
                    alt={option.title}
                    fallbackTitle={option.title}
                  />
                </div>

                <div>
                  <h2 className="font-display font-bold text-2xl sm:text-[1.7rem] text-[#1E293B]">
                    {option.title}
                  </h2>
                  <p className="text-sm font-semibold text-[#475569] mt-0.5">{option.subtitle}</p>
                  <p className="text-sm text-[#334155] mt-2 leading-relaxed">{option.description}</p>
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Prominent Continue Button */}
      <div className="flex flex-col items-center gap-4 pt-2">
        <motion.button
          type="button"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => onSelectRoleLogin(selectedRole)}
          className="btn-tactile inline-flex items-center justify-center gap-3 px-12 py-4.5 rounded-2xl bg-gradient-to-b from-[#6366F1] to-[#4F46E5] text-white font-display font-bold text-xl sm:text-2xl border-b-[5px] border-[#312E81] shadow-lg cursor-pointer min-w-[290px]"
        >
          <span>Continue to {activeCard.title}</span>
          <ArrowRight className="w-6 h-6" />
        </motion.button>

        <button
          type="button"
          onClick={() => onNavigate(activeCard.registerRoute)}
          className="text-sm sm:text-base font-display font-bold text-[#4F46E5] hover:text-[#312E81] underline underline-offset-4 cursor-pointer"
        >
          New here? Create a{' '}
          {activeCard.role === 'child'
            ? 'Child Explorer'
            : activeCard.role === 'parent'
              ? 'Parent'
              : 'Teacher'}{' '}
          account
        </button>
      </div>
    </div>
  );
}
