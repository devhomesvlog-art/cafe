type SurfaceToken = 'obsidian' | 'charcoal' | 'ivory' | 'burgundy';

const BG_MAP: Record<SurfaceToken, string> = {
  obsidian: 'bg-obsidian',
  charcoal: 'bg-charcoal',
  ivory: 'bg-ivory',
  burgundy: 'bg-burgundy',
};

const FILL_MAP: Record<SurfaceToken, string> = {
  obsidian: 'fill-obsidian',
  charcoal: 'fill-charcoal',
  ivory: 'fill-ivory',
  burgundy: 'fill-burgundy',
};

export function WaveTransition({
  from,
  to,
  flip = false,
  compact = false,
}: {
  from: SurfaceToken;
  to: SurfaceToken;
  flip?: boolean;
  compact?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={`relative -my-px w-full overflow-hidden leading-none select-none ${BG_MAP[from]}`}
    >
      <svg
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        className={`block w-full ${
          compact
            ? 'h-8 sm:h-11 md:h-14'
            : 'h-12 sm:h-16 md:h-20 lg:h-24'
        } ${flip ? '-scale-x-100' : ''}`}
      >
        <path
          d="M0,66 C260,12 520,18 760,58 C1000,96 1240,100 1440,50 L1440,120 L0,120 Z"
          className={FILL_MAP[to]}
        />
      </svg>
    </div>
  );
}
