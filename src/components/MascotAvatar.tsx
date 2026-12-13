import { MascotId } from '../types/app';

interface MascotAvatarProps {
  mascot: MascotId;
  size?: 'sm' | 'md' | 'lg';
  accessoryEmoji?: string | null;
}

const MASCOT_STYLES: Record<MascotId, { bg: string; face: string; label: string }> = {
  fox: { bg: 'bg-[#FFEDD5]', face: '🦊', label: 'Fox Explorer' },
  owl: { bg: 'bg-[#E0F2FE]', face: '🦉', label: 'Wise Owl' },
  panda: { bg: 'bg-[#D1FAE5]', face: '🐼', label: 'Panda Artist' },
  bunny: { bg: 'bg-[#FFE4E6]', face: '🐰', label: 'Sunny Bunny' },
};

export function MascotAvatar({ mascot, size = 'md', accessoryEmoji }: MascotAvatarProps) {
  const info = MASCOT_STYLES[mascot] || MASCOT_STYLES.fox;
  const sizeClass =
    size === 'sm'
      ? 'w-10 h-10 text-xl'
      : size === 'lg'
        ? 'w-20 h-20 text-4xl'
        : 'w-14 h-14 text-3xl';

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-2xl border-2 border-white shadow-sm shrink-0 ${info.bg} ${sizeClass}`}
      aria-label={info.label}
      title={info.label}
    >
      <span role="img" aria-hidden="true">
        {info.face}
      </span>
      {accessoryEmoji && (
        <span
          className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-white shadow-sm border border-[#FDE68A] flex items-center justify-center text-sm"
          aria-hidden="true"
        >
          {accessoryEmoji}
        </span>
      )}
    </div>
  );
}
