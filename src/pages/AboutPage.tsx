import { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Compass,
  Eye,
  HeartHandshake,
  Lightbulb,
  Pencil,
  Puzzle,
  Sparkles,
} from 'lucide-react';
import { ASSET_PATHS } from '../data/sampleData';
import { GameCoinToken, GameStarToken } from '../components/GameIcons';
import { MascotImage } from '../components/MascotImage';

interface AboutPageProps {
  onStartAdventure: () => void;
  onGetStarted: () => void;
}

const MYTHS_AND_FACTS = [
  {
    myth: 'Myth: Dyslexia means a child is not trying hard enough.',
    fact: 'Fact: Dyslexic children are bright and imaginative—their brains simply connect sounds and letters along a different pathway.',
  },
  {
    myth: 'Myth: Reading screening has to feel like a stressful school exam.',
    fact: 'Fact: Playful animal quests measure sound matching, mirror-letter recognition, spelling, and strokes with zero test stress.',
  },
  {
    myth: 'Myth: Families should wait until age 9 or 10 to seek reading support.',
    fact: 'Fact: Early screening between ages 5 and 12 makes multi-sensory reading support dramatically easier and protects confidence.',
  },
];

const ASSESSMENT_PILLARS = [
  {
    title: 'Reading Assessment',
    description:
      'Checks phoneme awareness, rhyming, sound blending, and syllable counting with friendly read-aloud audio clues inside Owl’s Sound Woods.',
    image: ASSET_PATHS.soundWoods,
    cardBg: 'bg-gradient-to-b from-[#ECFDF5] to-[#D1FAE5]',
    borderClass: 'border-2 border-[#6EE7B7] border-b-[5px] border-b-[#10B981]',
    iconBg: 'bg-[#10B981] text-white',
    icon: BookOpen,
  },
  {
    title: 'Spelling Assessment',
    description:
      'Turns spelling into wooden block puzzles inside Bunny’s Spell Meadow, gently tracking vowel patterns and sound-to-letter order.',
    image: ASSET_PATHS.spellMeadow,
    cardBg: 'bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7]',
    borderClass: 'border-2 border-[#FCD34D] border-b-[5px] border-b-[#D97706]',
    iconBg: 'bg-[#F59E0B] text-white',
    icon: Sparkles,
  },
  {
    title: 'Word Recognition Assessment',
    description:
      'Measures visual word spotting and mirror-letter swaps (b/d, p/q, was/saw) on Fox’s Letter Bridge stepping stones.',
    image: ASSET_PATHS.adventureMap,
    cardBg: 'bg-gradient-to-b from-[#F0F9FF] to-[#E0F2FE]',
    borderClass: 'border-2 border-[#7DD3FC] border-b-[5px] border-b-[#0284C7]',
    iconBg: 'bg-[#0284C7] text-white',
    icon: Eye,
  },
  {
    title: 'Handwriting Analysis',
    description:
      'Captures real touch and pointer strokes in Panda’s Trace Cave to evaluate stroke smoothness, direction, and letter reversals.',
    image: ASSET_PATHS.pandaArtist,
    cardBg: 'bg-gradient-to-b from-[#FFF1F2] to-[#FFE4E6]',
    borderClass: 'border-2 border-[#FDA4AF] border-b-[5px] border-b-[#E11D48]',
    iconBg: 'bg-[#E11D48] text-white',
    icon: Pencil,
  },
  {
    title: 'Personalized Learning Activities',
    description:
      'Recommends custom daily mini-quests and playful offline tips matched to each child’s exact reading and writing strengths.',
    image: ASSET_PATHS.treasureChest,
    cardBg: 'bg-gradient-to-b from-[#F5F3FF] to-[#EDE9FE]',
    borderClass: 'border-2 border-[#C4B5FD] border-b-[5px] border-b-[#7C3AED]',
    iconBg: 'bg-[#7C3AED] text-white',
    icon: Puzzle,
  },
  {
    title: 'Teacher & Parent Monitoring',
    description:
      'Dedicated Family and Classroom hubs show domain progress bars, weekly reading stars, quest assignments, and exportable ML insights.',
    image: ASSET_PATHS.owlTeacher,
    cardBg: 'bg-gradient-to-b from-[#FFF7ED] to-[#FFEDD5]',
    borderClass: 'border-2 border-[#FDBA74] border-b-[5px] border-b-[#EA580C]',
    iconBg: 'bg-[#EA580C] text-white',
    icon: BarChart3,
  },
];

export function AboutPage({ onStartAdventure, onGetStarted }: AboutPageProps) {
  const [selectedMythIndex, setSelectedMythIndex] = useState(0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-14">
      {/* Treehouse Library Hero */}
      <section className="game-card rounded-[2.5rem] bg-gradient-to-br from-[#EDE9FE]/95 via-[#FFF9ED]/95 to-[#D1FAE5]/95 border-3 border-white p-6 sm:p-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <div className="inline-flex items-center gap-2 text-sm font-display font-bold text-[#6D28D9]">
              <GameStarToken className="w-5 h-5" />
              <span>Inside the Woodland Treehouse · Ages 5–12</span>
            </div>
            <h1 className="font-display font-bold text-3xl sm:text-5xl text-[#1E293B] text-balance leading-[1.12]">
              Kind, Playful Screening Built for Young Explorers
            </h1>
            <p className="text-base sm:text-lg text-[#334155] leading-relaxed">
              Dyslexia Detect AI turns early literacy screening into an encouraging animal quest
              adventure—helping children build confidence while giving parents and teachers clear,
              actionable guidance.
            </p>
          </div>
          <div className="lg:col-span-6">
            <div className="rounded-[2rem] overflow-hidden border-[5px] border-white shadow-lg aspect-[16/9] bg-[#FEF3C7]">
              <MascotImage
                src={ASSET_PATHS.aboutTreehouse}
                alt="Fox, owl, panda, and bunny learning together in a cozy sunlit treehouse library"
                fallbackTitle="Woodland Treehouse Library"
              />
            </div>
          </div>
        </div>
      </section>

      {/* What is Dyslexia & Why Early Screening Matters */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <article className="game-card rounded-[2rem] bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7] border-2 border-[#FCD34D] border-b-[6px] border-b-[#D97706] p-7 sm:p-8 space-y-4">
          <div className="w-13 h-13 rounded-2xl bg-[#F59E0B] text-white flex items-center justify-center shadow-sm">
            <Lightbulb className="w-7 h-7" />
          </div>
          <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#1E293B]">
            What is Dyslexia?
          </h2>
          <p className="text-[#334155] leading-relaxed text-base">
            Dyslexia is a common, natural difference in how the brain connects spoken sounds
            (phonemes) with written letters. Children with dyslexia are often wonderfully creative
            storytellers, artists, and builders—they simply benefit from playful, visual, and
            sound-rich reading practice when letters like <span className="font-bold">b / d</span> or{' '}
            <span className="font-bold">p / q</span> feel tricky.
          </p>
        </article>

        <article className="game-card rounded-[2rem] bg-gradient-to-b from-[#ECFDF5] to-[#D1FAE5] border-2 border-[#6EE7B7] border-b-[6px] border-b-[#059669] p-7 sm:p-8 space-y-4">
          <div className="w-13 h-13 rounded-2xl bg-[#059669] text-white flex items-center justify-center shadow-sm">
            <HeartHandshake className="w-7 h-7" />
          </div>
          <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#1E293B]">
            Why Early Screening is Important
          </h2>
          <p className="text-[#334155] leading-relaxed text-base">
            Ages 5 to 12 are the golden window for building reading confidence. Gentle early
            screening highlights where a child shines and where a tiny boost helps most—long before
            frustration ever dulls their love for stories.
          </p>
        </article>
      </section>

      {/* Myth vs Fact Flip Deck */}
      <section className="game-card rounded-[2rem] bg-gradient-to-r from-[#E0F2FE]/90 to-[#EDE9FE]/90 border-2 border-white p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#1E293B]">
            Myth vs. Fact Explorer Cards
          </h2>
          <div className="flex items-center gap-2">
            {MYTHS_AND_FACTS.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedMythIndex(idx)}
                className={`btn-tactile px-4 py-2 rounded-xl font-display font-bold text-sm cursor-pointer border-b-3 ${
                  selectedMythIndex === idx
                    ? 'bg-[#4F46E5] text-white border-[#312E81]'
                    : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                }`}
              >
                Card {idx + 1}
              </button>
            ))}
          </div>
        </div>

        <motion.div
          key={selectedMythIndex}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <div className="rounded-2xl bg-[#FFE4E6] border-2 border-[#FDA4AF] p-5">
            <p className="font-display font-semibold text-lg text-[#9F1239]">
              {MYTHS_AND_FACTS[selectedMythIndex].myth}
            </p>
          </div>
          <div className="rounded-2xl bg-[#D1FAE5] border-2 border-[#6EE7B7] p-5">
            <p className="font-display font-semibold text-lg text-[#065F46]">
              {MYTHS_AND_FACTS[selectedMythIndex].fact}
            </p>
          </div>
        </motion.div>
      </section>

      {/* How This Application Works */}
      <section className="space-y-6">
        <div>
          <h2 className="font-display font-bold text-2xl sm:text-4xl text-[#1E293B]">
            How This Application Works
          </h2>
          <p className="text-[#475569] mt-1 text-base">
            Three joyful steps connect game quests with smart literacy insights.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="game-card rounded-[2rem] bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A]/70 border-2 border-[#FCD34D] border-b-[5px] border-b-[#D97706] p-7 space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-[#D97706] text-white font-display font-bold text-xl flex items-center justify-center">
              1
            </div>
            <h3 className="font-display font-bold text-2xl text-[#1E293B]">Play Story Quests</h3>
            <p className="text-[#334155] text-sm leading-relaxed">
              Kids pick an animal buddy and play 4 short audio-assisted mini-games while earning
              stars, gold coins, and explorer badges.
            </p>
          </div>

          <div className="game-card rounded-[2rem] bg-gradient-to-b from-[#EDE9FE] to-[#DDD6FE]/70 border-2 border-[#C4B5FD] border-b-[5px] border-b-[#7C3AED] p-7 space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-[#7C3AED] text-white font-display font-bold text-xl flex items-center justify-center">
              2
            </div>
            <h3 className="font-display font-bold text-2xl text-[#1E293B]">Smart AI Screening</h3>
            <p className="text-[#334155] text-sm leading-relaxed">
              Our ML-ready screening engine looks at sound accuracy, mirror-letter choices,
              spelling order, response speed, and handwriting strokes.
            </p>
          </div>

          <div className="game-card rounded-[2rem] bg-gradient-to-b from-[#D1FAE5] to-[#A7F3D0]/70 border-2 border-[#6EE7B7] border-b-[5px] border-b-[#059669] p-7 space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-[#059669] text-white font-display font-bold text-xl flex items-center justify-center">
              3
            </div>
            <h3 className="font-display font-bold text-2xl text-[#1E293B]">
              Personalized Learning
            </h3>
            <p className="text-[#334155] text-sm leading-relaxed">
              Children receive custom practice quests while parents and teachers view progress charts
              and fun multi-sensory home tips.
            </p>
          </div>
        </div>
      </section>

      {/* Six Core Assessments & Support Modules */}
      <section className="space-y-6">
        <h2 className="font-display font-bold text-2xl sm:text-4xl text-[#1E293B]">
          Assessments &amp; Learning Support Worlds
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {ASSESSMENT_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className={`game-card rounded-[2rem] p-5 flex flex-col gap-4 ${pillar.cardBg} ${pillar.borderClass}`}
              >
                <div className="rounded-2xl overflow-hidden border-2 border-white aspect-[16/9] bg-white">
                  <MascotImage
                    src={pillar.image}
                    alt={pillar.title}
                    fallbackTitle={pillar.title}
                  />
                </div>
                <div className="flex items-start gap-3">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-sm ${pillar.iconBg}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display font-bold text-xl text-[#1E293B]">
                      {pillar.title}
                    </h3>
                    <p className="text-sm text-[#334155] leading-relaxed">{pillar.description}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Adventure CTA */}
      <section className="game-card rounded-[2.5rem] bg-gradient-to-r from-[#FEF3C7] via-[#FFEDD5] to-[#FFE4E6] border-3 border-white p-8 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <GameCoinToken className="w-12 h-12 shrink-0 animate-float-slow" />
          <div className="space-y-1">
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#1E293B]">
              Ready to Start Your Quest?
            </h2>
            <p className="text-[#475569]">
              Jump straight onto the Adventure Map or sign in as a Child, Parent, or Teacher.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 shrink-0">
          <button
            type="button"
            onClick={onStartAdventure}
            className="btn-tactile inline-flex items-center gap-2 px-7 py-4 rounded-2xl bg-gradient-to-b from-[#FF8B4D] to-[#EA580C] text-white font-display font-bold text-lg border-b-[5px] border-[#9A3412] cursor-pointer"
          >
            <Compass className="w-5 h-5" />
            <span>Start Your Adventure</span>
          </button>
          <button
            type="button"
            onClick={onGetStarted}
            className="btn-tactile inline-flex items-center gap-2 px-7 py-4 rounded-2xl bg-gradient-to-b from-[#6366F1] to-[#4F46E5] text-white font-display font-bold text-lg border-b-[5px] border-[#312E81] cursor-pointer"
          >
            <span>Get Started</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </section>
    </div>
  );
}
