import { motion } from 'motion/react';
import { ArrowRight, BookOpen, Brain, Compass, Eye, HeartHandshake, Pencil, ShieldCheck, Sparkles, Bot } from 'lucide-react';
import { ASSET_PATHS } from '../data/sampleData';
import { PageRoute } from '../types/app';
import { GameCoinToken, GameStarToken } from '../components/GameIcons';
import { MascotImage } from '../components/MascotImage';

interface HomePageProps {
  onStartAdventure: () => void;
  onGetStarted: () => void;
  onNavigate: (route: PageRoute) => void;
}

const WORLD_CARDS = [
  {
    title: 'Owl’s Sound Woods',
    subtitle: 'Rhymes, phonemes & read-aloud clues',
    reward: '+20 Stars · +35 Coins',
    image: ASSET_PATHS.soundWoods,
    cardBg: 'bg-gradient-to-b from-[#ECFDF5] to-[#D1FAE5]',
    borderClass: 'border-2 border-[#6EE7B7] border-b-[6px] border-b-[#10B981]',
    iconBg: 'bg-[#10B981] text-white',
    icon: BookOpen,
  },
  {
    title: 'Fox’s Letter Bridge',
    subtitle: 'Spot tricky mirror pairs like b, d, p & q',
    reward: '+20 Stars · +40 Coins',
    image: ASSET_PATHS.adventureMap,
    cardBg: 'bg-gradient-to-b from-[#F0F9FF] to-[#E0F2FE]',
    borderClass: 'border-2 border-[#7DD3FC] border-b-[6px] border-b-[#0284C7]',
    iconBg: 'bg-[#0284C7] text-white',
    icon: Sparkles,
  },
  {
    title: 'Bunny’s Spell Meadow',
    subtitle: 'Snap wooden letter blocks to build words',
    reward: '+20 Stars · +40 Coins',
    image: ASSET_PATHS.spellMeadow,
    cardBg: 'bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7]',
    borderClass: 'border-2 border-[#FCD34D] border-b-[6px] border-b-[#D97706]',
    iconBg: 'bg-[#F59E0B] text-white',
    icon: Sparkles,
  },
  {
    title: 'Panda’s Trace Cave',
    subtitle: 'Paint & trace letters with magic brushes',
    reward: '+20 Stars · +45 Coins',
    image: ASSET_PATHS.pandaArtist,
    cardBg: 'bg-gradient-to-b from-[#FFF1F2] to-[#FFE4E6]',
    borderClass: 'border-2 border-[#FDA4AF] border-b-[6px] border-b-[#E11D48]',
    iconBg: 'bg-[#E11D48] text-white',
    icon: Pencil,
  },
];

export function HomePage({ onStartAdventure, onGetStarted, onNavigate }: HomePageProps) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-14">
      {/* Storybook Game Hero */}
      <section className="game-card relative rounded-[2.5rem] bg-gradient-to-br from-[#FEF3C7]/95 via-[#FFFBF2]/95 to-[#E0F2FE]/95 border-3 border-white p-6 sm:p-10 lg:p-12 overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center relative z-10">
          {/* Welcome Text & Playful CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2.5 text-sm sm:text-base font-display font-semibold text-[#B45309]">
              <GameStarToken className="w-6 h-6 animate-float-slow" />
              <span>Welcome to Dyslexia Detect AI · Ages 5–12</span>
            </div>

            <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-[3.5rem] leading-[1.1] text-[#1E293B] text-balance">
              Turn Reading &amp; Letters Into a Magical Animal Quest!
            </h1>

            <p className="text-base sm:text-lg text-[#334155] leading-relaxed max-w-xl">
              Join Felix the Fox and Ollie the Owl across enchanted woods, spelling meadows, and
              painting caves! Kids collect stars, coins, and badges while parents and teachers get
              smart, gentle early-screening insights.
            </p>

            {/* Primary Game Action Buttons */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={onStartAdventure}
                className="btn-tactile inline-flex items-center gap-3 px-8 py-4 rounded-2xl bg-gradient-to-b from-[#FF8B4D] to-[#EA580C] text-white font-display font-bold text-xl border-b-[5px] border-[#9A3412] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Compass className="w-6 h-6" />
                <span>Start Your Adventure</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={onGetStarted}
                className="btn-tactile inline-flex items-center gap-2.5 px-8 py-4 rounded-2xl bg-gradient-to-b from-[#6366F1] to-[#4F46E5] text-white font-display font-bold text-xl border-b-[5px] border-[#312E81] cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Get Started</span>
                <ArrowRight className="w-5 h-5" />
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onNavigate('ai-assistant')}
                className="btn-tactile inline-flex items-center gap-2.5 px-6 py-4 rounded-2xl bg-white text-[#4F46E5] font-display font-bold text-lg border-2 border-[#C7D2FE] border-b-[5px] border-b-[#818CF8] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Bot className="w-5 h-5" />
                <span>AI Assist</span>
              </motion.button>
            </div>

            {/* Game Reward Preview Row */}
            <div className="pt-2 flex flex-wrap items-center gap-5 text-sm font-semibold text-[#334155]">
              <span className="inline-flex items-center gap-1.5">
                <GameStarToken className="w-5 h-5" />
                <span>Collect Stars &amp; Badges</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <GameCoinToken className="w-5 h-5" />
                <span>Unlock Treasure Gear</span>
              </span>
            </div>
          </motion.div>

          {/* Hero Mascot Window */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: 0.08 }}
            className="lg:col-span-6"
          >
            <div className="relative rounded-[2.25rem] overflow-hidden border-[5px] border-white shadow-xl bg-[#FEF3C7] aspect-[4/3]">
              <MascotImage
                src={ASSET_PATHS.heroDuo}
                alt="Felix the Fox and Ollie the Owl reading a glowing storybook surrounded by stars"
                fallbackTitle="Felix & Ollie’s Storybook Camp"
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* Four Playful Learning Worlds */}
      <section aria-labelledby="worlds-heading" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2
              id="worlds-heading"
              className="font-display font-bold text-2xl sm:text-4xl text-[#1E293B]"
            >
              Explore Four Colorful Story Worlds
            </h2>
            <p className="text-[#475569] mt-1 text-base">
              Pick a world on the Adventure Map to play, earn gold coins, and unlock animal badges!
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('about')}
            className="btn-tactile inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#EDE9FE] hover:bg-[#DDD6FE] text-[#5B21B6] font-display font-bold text-sm border-b-4 border-[#C4B5FD] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Full About &amp; Science Guide</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {WORLD_CARDS.map((world, idx) => {
            const Icon = world.icon;
            return (
              <motion.button
                key={world.title}
                type="button"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.05 }}
                whileHover={{ y: -6 }}
                onClick={onStartAdventure}
                className={`game-card text-left rounded-[2rem] p-4 cursor-pointer flex flex-col justify-between gap-4 transition-all ${world.cardBg} ${world.borderClass}`}
              >
                <div className="space-y-3">
                  <div className="relative rounded-2xl overflow-hidden border-2 border-white aspect-[4/3] bg-white">
                    <MascotImage
                      src={world.image}
                      alt={world.title}
                      fallbackTitle={world.title}
                    />
                  </div>
                  <div className="flex items-start gap-3 px-1">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${world.iconBg}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-display font-bold text-lg text-[#1E293B] leading-snug">
                        {world.title}
                      </h3>
                      <p className="text-xs text-[#334155] mt-0.5 leading-relaxed">
                        {world.subtitle}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="px-2 pt-1 flex items-center justify-between text-xs font-bold text-[#92400E]">
                  <span className="inline-flex items-center gap-1">
                    <GameStarToken className="w-4 h-4" />
                    <span>{world.reward}</span>
                  </span>
                  <span className="text-[#1E293B] underline underline-offset-2">Play</span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* About & How Preliminary Screening Works */}
      <section
        aria-labelledby="about-home-heading"
        className="game-card rounded-[2.5rem] bg-gradient-to-br from-[#FFFDF7] via-[#F5F3FF]/90 to-[#ECFDF5]/80 border-3 border-white p-7 sm:p-10 space-y-6"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h2
              id="about-home-heading"
              className="font-display font-bold text-2xl sm:text-3xl text-[#1E293B]"
            >
              About Dyslexia Detect AI &amp; How Screening Works
            </h2>
            <p className="text-sm sm:text-base text-[#475569] max-w-3xl">
              Built for children aged 5–12, parents, and educators. Every game gently checks reading,
              spelling, rapid naming, visual patterns, and handwriting fluency without test stress.
            </p>
          </div>
          <button
            type="button"
            onClick={onGetStarted}
            className="btn-tactile inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] text-white font-display font-bold text-sm border-b-4 border-[#065F46] cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Choose Your Role</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="rounded-3xl bg-white/95 border-2 border-[#DDD6FE] p-5 space-y-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#EDE9FE] text-[#6D28D9] flex items-center justify-center">
              <Brain className="w-5 h-5" />
            </div>
            <h3 className="font-display font-bold text-base text-[#1E293B]">
              6 Age-Adapted Skill Checks
            </h3>
            <p className="text-xs text-[#475569] leading-relaxed">
              Phonological sounds, surface words, rapid naming, visual patterns, reading comprehension, and combined fluency tailored to ages 5–6, 7–8, 9–10, and 11–12.
            </p>
          </div>

          <div className="rounded-3xl bg-white/95 border-2 border-[#BAE6FD] p-5 space-y-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center">
              <Eye className="w-5 h-5" />
            </div>
            <h3 className="font-display font-bold text-base text-[#1E293B]">
              OpenCV Handwriting Analysis
            </h3>
            <p className="text-xs text-[#475569] leading-relaxed">
              Draw directly on the tracing canvas or upload a handwritten sheet to check stroke smoothness, slant, baseline alignment, and mirror reversals (b/d, p/q).
            </p>
          </div>

          <div className="rounded-3xl bg-white/95 border-2 border-[#FDE68A] p-5 space-y-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#D97706] flex items-center justify-center">
              <HeartHandshake className="w-5 h-5" />
            </div>
            <h3 className="font-display font-bold text-base text-[#1E293B]">
              15 Personalized Mini-Games
            </h3>
            <p className="text-xs text-[#475569] leading-relaxed">
              Kids reinforce phonics, rhyming, story ordering, memory cards, missing letters, and comprehension while earning real stars, coins, and badges.
            </p>
          </div>

          <div className="rounded-3xl bg-white/95 border-2 border-[#A7F3D0] p-5 space-y-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#D1FAE5] text-[#059669] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-display font-bold text-base text-[#1E293B]">
              Preliminary Guidance Only
            </h3>
            <p className="text-xs text-[#475569] leading-relaxed">
              Reports highlight early literacy strengths and learning support tips for families and teachers—always as educational screening indicators, not a medical diagnosis.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
