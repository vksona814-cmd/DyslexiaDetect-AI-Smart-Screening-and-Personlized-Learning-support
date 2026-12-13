export function GameStarToken({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
      <path
        d="M18 3L22.4 12.1L32.4 13.5L25.1 20.5L26.9 30.5L18 25.7L9.1 30.5L10.9 20.5L3.6 13.5L13.6 12.1L18 3Z"
        fill="#FBBF24"
        stroke="#B45309"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M18 6.5L21 12.8L27.5 13.8L22.8 18.4"
        stroke="#FEF3C7"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function GameCoinToken({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
      <circle cx="18" cy="18" r="15" fill="#F59E0B" stroke="#92400E" strokeWidth="2.2" />
      <circle cx="18" cy="18" r="11" fill="#FDE047" stroke="#D97706" strokeWidth="1.5" />
      <path
        d="M18 11L20.1 15.2L24.7 15.9L21.4 19.1L22.2 23.7L18 21.5L13.8 23.7L14.6 19.1L11.3 15.9L15.9 15.2L18 11Z"
        fill="#F59E0B"
      />
    </svg>
  );
}

export function GameMedalBadge({
  iconName,
  unlocked,
}: {
  iconName: 'star' | 'book' | 'compass' | 'pencil' | 'sparkles' | 'trophy';
  unlocked: boolean;
}) {
  const symbolMap = {
    star: '⭐',
    book: '📖',
    compass: '🧭',
    pencil: '✏️',
    sparkles: '🔍',
    trophy: '🏆',
  };

  return (
    <div
      className={`relative w-14 h-14 rounded-2xl flex items-center justify-center text-2xl border-2 shadow-sm shrink-0 ${
        unlocked
          ? 'bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] border-[#F59E0B]'
          : 'bg-[#E2E8F0] border-[#CBD5E1] grayscale opacity-60'
      }`}
      aria-hidden="true"
    >
      <span>{symbolMap[iconName]}</span>
      {unlocked && (
        <span className="absolute -bottom-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#10B981] border-2 border-white flex items-center justify-center text-[10px] text-white font-bold">
          ✓
        </span>
      )}
    </div>
  );
}
