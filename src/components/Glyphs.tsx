/** 절제된 SVG 장식 — 얇은 등고선과 작은 깃발, 그리고 Notch 로고 */

/** index.html에 넣어 둔 public/notch.svg를 스플래시와 함께 쓴다. */
export function NotchMark({ className = '' }: { className?: string }) {
  return <svg viewBox="0 0 64 64" className={className} aria-hidden="true"><use href="#notch-art" /></svg>;
}

export function FlagIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M12 3v18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M12 3.5l7 2.5-7 2.5z" fill="currentColor" />
      <ellipse cx="12" cy="21" rx="6" ry="1.6" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.6" />
    </svg>
  );
}

/** 얇은 등고선 배경 (페이지 상단 장식) */
export function ContourLines({ className = '' }: { className?: string }) {
  const rings = [
    'M -40 210 C 40 150, 120 240, 210 170 S 380 120, 460 190',
    'M -40 240 C 60 170, 140 260, 230 190 S 390 140, 470 215',
    'M -40 270 C 80 195, 160 280, 250 210 S 400 160, 480 240',
    'M -40 300 C 100 220, 180 300, 270 230 S 410 180, 490 265',
  ];
  return (
    <svg viewBox="0 0 420 320" className={className} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {rings.map((d, i) => (
        <path key={i} d={d} fill="none" stroke="currentColor" strokeWidth="1" opacity={0.16 + i * 0.03} />
      ))}
      <path d="M330 96v40" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
      <path d="M330 96l9 3.2-9 3.2z" fill="currentColor" opacity="0.7" />
    </svg>
  );
}

export function StepperGlyph({ dir, className = '' }: { dir: 'up' | 'down'; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <path
        d={dir === 'up' ? 'M3 10l5-5 5 5' : 'M3 6l5 5 5-5'}
        fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      />
    </svg>
  );
}
