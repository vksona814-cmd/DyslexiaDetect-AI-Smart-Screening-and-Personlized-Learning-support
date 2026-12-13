import { useEffect, useId, useState } from 'react';
import { motion } from 'motion/react';

export type DollMood = 'welcoming' | 'encouraging' | 'thinking';

interface AssistantDollCharacterProps {
  size?: 'sm' | 'md' | 'lg';
  mood?: DollMood;
  animate?: boolean;
  className?: string;
}

export function AssistantDollCharacter({
  size = 'lg',
  mood = 'welcoming',
  animate = true,
  className = '',
}: AssistantDollCharacterProps) {
  const uid = useId().replace(/:/g, '');
  const [isBlinking, setIsBlinking] = useState(false);

  useEffect(() => {
    if (!animate) return;
    let blinkTimeout: number | undefined;
    const interval = window.setInterval(() => {
      setIsBlinking(true);
      blinkTimeout = window.setTimeout(() => {
        setIsBlinking(false);
      }, 170);
    }, 3600);

    return () => {
      window.clearInterval(interval);
      if (blinkTimeout !== undefined) window.clearTimeout(blinkTimeout);
    };
  }, [animate]);

  const dimensions =
    size === 'sm'
      ? 'w-9 h-9'
      : size === 'md'
        ? 'w-12 h-12'
        : 'w-20 h-20 sm:w-22 sm:h-22';

  const isAvatar = size === 'sm';

  return (
    <motion.div
      className={`relative inline-flex items-center justify-center select-none ${dimensions} ${className}`}
      animate={
        animate && !isAvatar
          ? { y: [0, -4, 0], rotate: mood === 'thinking' ? [0, -2, 0] : [0, 1.2, 0, -1.2, 0] }
          : undefined
      }
      transition={
        animate && !isAvatar
          ? { duration: 4.2, repeat: Infinity, ease: 'easeInOut' }
          : undefined
      }
      aria-hidden="true"
    >
      <svg
        viewBox={isAvatar ? '18 8 84 82' : '0 0 120 132'}
        className="w-full h-full drop-shadow-[0_6px_10px_rgba(79,70,229,0.18)] overflow-visible"
        fill="none"
      >
        <defs>
          {/* 3D Soft Pedestal Glow */}
          <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.85" />
            <stop offset="65%" stopColor="#DDD6FE" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#FFF9ED" stopOpacity="0" />
          </radialGradient>

          {/* 3D Skin Shading */}
          <radialGradient id={`${uid}-skin`} cx="38%" cy="32%" r="68%">
            <stop offset="0%" stopColor="#FFF0E5" />
            <stop offset="55%" stopColor="#FFD9BF" />
            <stop offset="100%" stopColor="#F5B792" />
          </radialGradient>

          {/* 3D Hair Shading */}
          <radialGradient id={`${uid}-hair`} cx="35%" cy="25%" r="75%">
            <stop offset="0%" stopColor="#8B5A3C" />
            <stop offset="55%" stopColor="#5C3622" />
            <stop offset="100%" stopColor="#3B2012" />
          </radialGradient>

          {/* 3D Hair Highlight */}
          <linearGradient id={`${uid}-hairShine`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FDBA74" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#8B5A3C" stopOpacity="0" />
          </linearGradient>

          {/* 3D Dress / Tunic (NeuroBloom Indigo-Violet) */}
          <linearGradient id={`${uid}-dress`} x1="20%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stopColor="#818CF8" />
            <stop offset="55%" stopColor="#4F46E5" />
            <stop offset="100%" stopColor="#312E81" />
          </linearGradient>

          {/* Warm Coral Apron / Sash */}
          <linearGradient id={`${uid}-coral`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFA26B" />
            <stop offset="100%" stopColor="#EA580C" />
          </linearGradient>

          {/* Butter Gold Star Clip */}
          <linearGradient id={`${uid}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="55%" stopColor="#FBBF24" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>

          {/* Mint Collar & Shoes */}
          <linearGradient id={`${uid}-mint`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6EE7B7" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>

          {/* Cheek Blush */}
          <radialGradient id={`${uid}-blush`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FB7185" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#FB7185" stopOpacity="0" />
          </radialGradient>

          {/* Glossy Eye Iris */}
          <radialGradient id={`${uid}-iris`} cx="45%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#6366F1" />
            <stop offset="55%" stopColor="#312E81" />
            <stop offset="100%" stopColor="#0F172A" />
          </radialGradient>
        </defs>

        {!isAvatar && (
          <>
            {/* Ambient Halo & Soft Ground Shadow */}
            <circle cx="60" cy="66" r="52" fill={`url(#${uid}-glow)`} />
            <ellipse cx="60" cy="124" rx="28" ry="5.5" fill="#1E293B" fillOpacity="0.14" />

            {/* Cute Little Sparkles around Doll */}
            <motion.path
              d="M17 34 L19 29 L21 34 L26 36 L21 38 L19 43 L17 38 L12 36 Z"
              fill="#FBBF24"
              animate={animate ? { scale: [0.85, 1.15, 0.85], opacity: [0.65, 1, 0.65] } : undefined}
              transition={animate ? { duration: 2.4, repeat: Infinity, ease: 'easeInOut' } : undefined}
              style={{ transformOrigin: '19px 36px' }}
            />
            <motion.path
              d="M101 25 L102.6 21 L104.2 25 L108 26.5 L104.2 28 L102.6 32 L101 28 L97 26.5 Z"
              fill="#34D399"
              animate={animate ? { scale: [1, 0.8, 1], opacity: [0.9, 0.5, 0.9] } : undefined}
              transition={animate ? { duration: 2.8, repeat: Infinity, ease: 'easeInOut' } : undefined}
              style={{ transformOrigin: '102.6px 26.5px' }}
            />
          </>
        )}

        {/* Back Hair Puffs (3D Bun / Twin Curls) */}
        <circle cx="29" cy="48" r="14.5" fill={`url(#${uid}-hair)`} />
        <circle cx="91" cy="48" r="14.5" fill={`url(#${uid}-hair)`} />
        <ellipse cx="26" cy="44" rx="5.5" ry="3.5" fill={`url(#${uid}-hairShine)`} />
        <ellipse cx="88" cy="44" rx="5.5" ry="3.5" fill={`url(#${uid}-hairShine)`} />

        {/* Hair Ties */}
        <circle cx="34" cy="42" r="4.2" fill={`url(#${uid}-coral)`} stroke="#FFF9ED" strokeWidth="1.4" />
        <circle cx="86" cy="42" r="4.2" fill={`url(#${uid}-coral)`} stroke="#FFF9ED" strokeWidth="1.4" />

        {!isAvatar && (
          <>
            {/* Legs & Cute Mint Shoes */}
            <rect x="46" y="102" width="10" height="16" rx="5" fill={`url(#${uid}-skin)`} />
            <rect x="64" y="102" width="10" height="16" rx="5" fill={`url(#${uid}-skin)`} />
            <ellipse cx="50" cy="118.5" rx="8.5" ry="5" fill={`url(#${uid}-mint)`} stroke="#FFFFFF" strokeWidth="1.3" />
            <ellipse cx="70" cy="118.5" rx="8.5" ry="5" fill={`url(#${uid}-mint)`} stroke="#FFFFFF" strokeWidth="1.3" />

            {/* Left Resting Arm */}
            <g>
              <path
                d="M42 78 C32 82 28 92 31 99"
                stroke={`url(#${uid}-skin)`}
                strokeWidth="9.5"
                strokeLinecap="round"
              />
              <circle cx="31.5" cy="100" r="5.2" fill={`url(#${uid}-skin)`} />
              <path
                d="M42 75 C35 76 32 81 33 85"
                stroke="#818CF8"
                strokeWidth="10.5"
                strokeLinecap="round"
              />
            </g>

            {/* Right Waving Arm & Hand */}
            <motion.g
              animate={
                animate
                  ? { rotate: mood === 'encouraging' ? [-14, 18, -12, 18, -14] : [-6, 14, -6] }
                  : undefined
              }
              transition={
                animate
                  ? {
                      duration: mood === 'encouraging' ? 1.5 : 2.3,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }
                  : undefined
              }
              style={{ transformOrigin: '78px 77px' }}
            >
              <path
                d="M78 78 C89 74 96 63 97 53"
                stroke={`url(#${uid}-skin)`}
                strokeWidth="9.5"
                strokeLinecap="round"
              />
              {/* Sleeve Puff */}
              <path
                d="M77 76 C83 75 87 72 88 68"
                stroke="#818CF8"
                strokeWidth="10.5"
                strokeLinecap="round"
              />
              {/* Cute Waving Hand */}
              <circle cx="97" cy="51.5" r="5.6" fill={`url(#${uid}-skin)`} />
              <circle cx="93.5" cy="47.5" r="2.1" fill={`url(#${uid}-skin)`} />
            </motion.g>

            {/* 3D Layered Storybook Outfit / Dress */}
            <path
              d="M42 73 C42 69 78 69 78 73 L86 102 C86 106 74 109 60 109 C46 109 34 106 34 102 Z"
              fill={`url(#${uid}-dress)`}
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
            {/* Dress Highlight Fold */}
            <path
              d="M52 75 L47 104"
              stroke="#C7D2FE"
              strokeOpacity="0.45"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {/* Coral Pocket Apron */}
            <path
              d="M45 86 Q60 91 75 86 L78 104 Q60 108 42 104 Z"
              fill={`url(#${uid}-coral)`}
              fillOpacity="0.95"
            />
            {/* Mint Peter-Pan Collar */}
            <path
              d="M47 71 Q53 79 60 74 Q67 79 73 71 Z"
              fill={`url(#${uid}-mint)`}
              stroke="#FFFFFF"
              strokeWidth="1.2"
            />
            {/* Golden Star Badge on Chest */}
            <path
              d="M60 78 L61.8 81.6 L65.8 82.2 L62.9 85 L63.6 89 L60 87.1 L56.4 89 L57.1 85 L54.2 82.2 L58.2 81.6 Z"
              fill={`url(#${uid}-gold)`}
              stroke="#FFFBEB"
              strokeWidth="0.9"
            />
          </>
        )}

        {/* Neck */}
        <rect x="53.5" y="64" width="13" height="10" rx="5" fill={`url(#${uid}-skin)`} />

        {/* Ears */}
        <circle cx="32.5" cy="50" r="6" fill={`url(#${uid}-skin)`} />
        <circle cx="87.5" cy="50" r="6" fill={`url(#${uid}-skin)`} />

        {/* 3D Round Doll Head */}
        <ellipse
          cx="60"
          cy="45"
          rx="27.5"
          ry="25"
          fill={`url(#${uid}-skin)`}
          stroke="#F8CBAF"
          strokeWidth="1"
        />

        {/* Rosy Cheeks */}
        <ellipse cx="42" cy="53" rx="6.5" ry="4" fill={`url(#${uid}-blush)`} />
        <ellipse cx="78" cy="53" rx="6.5" ry="4" fill={`url(#${uid}-blush)`} />

        {/* Expressive Eyes (Blink + Mood Support) */}
        {mood === 'encouraging' ? (
          <>
            {/* Happy Curved Sparkle Eyes */}
            <path
              d="M42.5 47 Q47.5 41 52.5 47"
              stroke="#1E293B"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M67.5 47 Q72.5 41 77.5 47"
              stroke="#1E293B"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </>
        ) : isBlinking ? (
          <>
            {/* Smooth Closed Blinking Eyelids */}
            <path
              d="M41.5 46.5 Q47.5 50 53.5 46.5"
              stroke="#3B2012"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M66.5 46.5 Q72.5 50 78.5 46.5"
              stroke="#3B2012"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            {/* Left Expressive 3D Eye */}
            <ellipse cx="47.5" cy="46" rx="6" ry="6.8" fill="#FFFFFF" />
            <circle cx="48" cy="46.2" r="4.6" fill={`url(#${uid}-iris)`} />
            <circle cx="48" cy="46.6" r="2.2" fill="#0F172A" />
            <circle cx="49.7" cy="44.2" r="1.7" fill="#FFFFFF" />
            <circle cx="46.2" cy="48.2" r="0.9" fill="#FFFFFF" fillOpacity="0.85" />
            <path
              d="M41.2 42.5 Q47.5 38.5 53.5 42"
              stroke="#3B2012"
              strokeWidth="2.1"
              strokeLinecap="round"
            />

            {/* Right Expressive 3D Eye */}
            <ellipse cx="72.5" cy="46" rx="6" ry="6.8" fill="#FFFFFF" />
            <circle cx="72" cy="46.2" r="4.6" fill={`url(#${uid}-iris)`} />
            <circle cx="72" cy="46.6" r="2.2" fill="#0F172A" />
            <circle cx="73.7" cy="44.2" r="1.7" fill="#FFFFFF" />
            <circle cx="70.2" cy="48.2" r="0.9" fill="#FFFFFF" fillOpacity="0.85" />
            <path
              d="M66.5 42 Q72.5 38.5 78.8 42.5"
              stroke="#3B2012"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Cute Eyebrows */}
        <path
          d={mood === 'thinking' ? 'M43 37.5 Q47.5 35 52 37.5' : 'M43 38 Q47.5 35.8 52 38'}
          stroke="#5C3622"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d={mood === 'thinking' ? 'M68 36.2 Q72.5 33.8 77 36.8' : 'M68 38 Q72.5 35.8 77 38'}
          stroke="#5C3622"
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* Cute Button Nose */}
        <ellipse cx="60" cy="51.2" rx="2.1" ry="1.3" fill="#F29E74" />

        {/* Friendly Smile */}
        {mood === 'thinking' ? (
          <path
            d="M55.5 58 Q60 59.5 64.5 57.2"
            stroke="#9A3412"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
        ) : (
          <>
            <path
              d="M52.5 56.2 Q60 63.2 67.5 56.2"
              fill="#FB7185"
              fillOpacity="0.22"
              stroke="#9A3412"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            <path
              d="M56 59.2 Q60 61.5 64 59.2"
              stroke="#FB7185"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Hair Crown & Swept Bangs */}
        <path
          d="M32 45 C31 24 44 15 60 15 C76 15 89 24 88 45 C84 35 76 30 65 29 C61 35 52 37 42 35 C37 37 34 41 32 45 Z"
          fill={`url(#${uid}-hair)`}
        />
        {/* Glossy Hair Band Shine */}
        <path
          d="M42 23 Q60 18 77 24"
          stroke={`url(#${uid}-hairShine)`}
          strokeWidth="5"
          strokeLinecap="round"
        />

        {/* Cute NeuroBloom Headband & Golden Star Hairpin */}
        <path
          d="M34 36 C41 21 79 21 86 36"
          stroke="#4F46E5"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <path
          d="M78 26 L79.8 29.5 L83.7 30.1 L80.9 32.8 L81.5 36.7 L78 34.8 L74.5 36.7 L75.1 32.8 L72.3 30.1 L76.2 29.5 Z"
          fill={`url(#${uid}-gold)`}
          stroke="#FFFBEB"
          strokeWidth="1"
        />
      </svg>
    </motion.div>
  );
}
