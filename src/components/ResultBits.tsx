import { cn } from '@/lib/cn';
import { formatWon, type Multiplier } from '@/lib/scoring';

/** 개인 순액 한 줄: 부호·색·텍스트로 동시 표현 */
export function PlayerAmount({ net, size = 'md' }: { net: number; size?: 'md' | 'lg' }) {
  const positive = net > 0;
  const zero = net === 0;
  return (
    <span
      className={cn(
        'font-mono font-bold tabular-nums',
        size === 'lg' ? 'text-xl' : 'text-base',
        positive && 'text-turf-600',
        zero && 'text-turf-800/60',
        !positive && !zero && 'text-clay-600'
      )}
    >
      {formatWon(net)}
      <span className="ml-1 text-[0.65em] font-sans font-semibold opacity-70">원</span>
      <span className="sr-only">{positive ? ' 받을 금액' : zero ? ' 변동 없음' : ' 낼 금액'}</span>
    </span>
  );
}

export function Badge({ children, tone = 'turf' }: { children: React.ReactNode; tone?: 'turf' | 'lime' | 'clay' | 'neutral' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold',
        tone === 'turf' && 'bg-turf-500/15 text-turf-700',
        tone === 'lime' && 'bg-lime-400/30 text-turf-800',
        tone === 'clay' && 'bg-clay-500/[0.12] text-clay-600',
        tone === 'neutral' && 'bg-turf-900/[0.08] text-turf-800/80'
      )}
    >
      {children}
    </span>
  );
}

export function MultiplierChip({ mult, label }: { mult: Multiplier; label?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-1 text-sm font-bold',
        mult === 2 ? 'bg-clay-600 text-ivory-50 shadow-pop' : 'bg-turf-600 text-ivory-50'
      )}
    >
      {mult}배
      {label && <span className="ml-1 font-sans text-xs font-medium opacity-90">{label}</span>}
    </span>
  );
}
