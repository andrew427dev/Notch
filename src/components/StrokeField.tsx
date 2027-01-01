import { cn } from '@/lib/cn';
import { parseStrokeRaw, scoreInfo, doublesUnderPar, OVER_LIMIT, type MultiplierMode, type Par } from '@/lib/scoring';
import { StepperGlyph } from '@/components/Glyphs';

/**
 * 타수 입력 칸 하나. 입력 원문을 문자열로 유지하고 전체가 1~20 정수 표기일 때만
 * onChange로 숫자를 전달한다. 잘못된 원문은 그대로 보여주고 옆에 안내한다.
 */
export function StrokeField({
  name,
  raw,
  even = false,
  lastHole = false,
  multMode,
  underParDouble,
  resetEven,
  par,
  onChange,
}: {
  name: string;
  raw: string;
  even?: boolean;
  lastHole?: boolean;
  multMode: MultiplierMode;
  underParDouble: boolean;
  resetEven: () => void;
  par: Par;
  onChange: (raw: string) => void;
}) {
  const parsed = parseStrokeRaw(raw);
  const filled = parsed.kind === 'valid';
  const bad = parsed.kind === 'invalid';
  const value: number | null = filled ? parsed.value : null;
  const score = scoreInfo(par, value);
  // 마지막 홀에는 다음 홀이 없지만, 그 홀에 바로 적용하는 설정에서는 마지막 홀도 2배가 된다.
  const doubles = (multMode === 'current' || !lastHole) && value !== null && (doublesUnderPar(par, value, underParDouble) || value >= OVER_LIMIT[par]);
  const doublesText = multMode === 'current' ? '이 홀 2배' : '다음 홀 2배';

  const step = (delta: number) => {
    const base = value ?? par;
    const next = Math.min(20, Math.max(1, base + delta));
    if (next === par) resetEven();
    else onChange(String(next));
  };

  return (
    <div className="rounded-xl border border-turf-900/10 bg-white px-2 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-x-1 gap-y-1.5">
        <div className={cn("flex min-w-0 items-center gap-1", name.length > 1 ? "basis-full gap-2" : "flex-1")}>
          <span className={cn("flex max-w-[55%] items-center justify-center break-all bg-turf-600 text-sm font-bold text-ivory-50", name.length > 1 ? "rounded-lg px-2 py-1" : "h-7 w-7 shrink-0 rounded-full")}>
            {name}
          </span>
          <div className="min-w-0 text-[11px] min-[350px]:text-xs leading-snug" aria-live="polite" aria-atomic="true">
            {score && value !== null ? <>
              <span className={cn("block break-keep font-black", value < par ? 'text-turf-600' : value > par ? 'text-clay-600' : 'text-turf-800')}>{score.title}</span>
              {score.alias && <span className="block break-keep text-[11px] font-semibold text-turf-700">{score.alias}</span>}
              <span className="block whitespace-nowrap text-[11px] font-semibold tabular-nums text-turf-700">{value}타 · {score.diff}</span>
            </> : <span className="font-bold text-clay-600">{bad ? '입력 오류' : '미입력'}</span>}
          </div>
        </div>
        {name.length > 1 && !even && (
          <button type="button" onClick={resetEven} aria-label={name + ' E로 복귀'}
            className="min-h-10 rounded-lg bg-turf-500/10 px-2 text-xs font-bold text-turf-700">E로 복귀</button>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => step(-1)}
            disabled={value !== null && value <= 1}
            aria-label={`${name} 타수 감소`}
            className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-turf-900/15 bg-ivory-100 text-turf-700 active:bg-turf-500/15 disabled:opacity-35"
          >
            <StepperGlyph dir="down" className="h-4 w-4" />
          </button>
          <input
            value={even ? '' : raw}
            onFocus={e => e.currentTarget.select()}
            title={even ? 'E · 파 ' + par + '타' : '실제 타수 1~20'}
            onChange={e => onChange(e.target.value)}
            onPaste={e => {
              // 붙여넣기도 원문 검사를 통과하도록: 기본 동작을 막고 전체 텍스트를 원문으로 반영
              e.preventDefault();
              const text = e.clipboardData.getData('text') ?? '';
              onChange(text.replace(/[\t-\r\u0085\u2028\u2029]+/g, '↵').trim());
            }}
            inputMode="numeric"
            placeholder={even ? 'E' : '—'}
            aria-label={`${name} 타수`}
            aria-invalid={!even && !filled}
            className={cn(
              'h-11 w-11 min-[350px]:w-14 rounded-xl border-2 text-center font-mono text-lg font-black tabular-nums outline-none transition-colors',
              even ? 'border-turf-900/20 bg-ivory-100 placeholder:text-turf-700 placeholder:opacity-100' : bad
                ? 'border-clay-500 bg-clay-500/10 text-clay-600'
                : filled
                  ? 'border-turf-500/60 bg-lime-400/25 text-turf-900'
                  : 'border-turf-900/15 bg-ivory-100 text-turf-900/50'
            )}
          />
          <button
            type="button"
            onClick={() => step(1)}
            disabled={value !== null && value >= 20}
            aria-label={`${name} 타수 증가`}
            className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-turf-900/15 bg-ivory-100 text-turf-700 active:bg-turf-500/15 disabled:opacity-35"
          >
            <StepperGlyph dir="up" className="h-4 w-4" />
          </button>
        </div>
      </div>
      {name.length > 1 && doubles && <p className="mt-1 text-xs font-bold text-clay-600">{doublesText}</p>}
      {name.length === 1 && !even && (
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-clay-600">{doubles ? doublesText : ''}</span>
          <button type="button" onClick={resetEven} aria-label={name + ' E로 복귀'}
            className="min-h-9 rounded-lg bg-turf-500/10 px-3 text-xs font-bold text-turf-700">E로 복귀</button>
        </div>
      )}
      {bad && (
        <p className="mt-1 break-all text-xs font-semibold text-clay-600" role="alert">
          {parsed.raw.includes('↵') ? '줄바꿈이나 탭 없이 타수 하나만 입력하세요.' :
            <>1~20 사이의 정수만 입력하세요. 현재 값 “{parsed.raw.length > 16 ? parsed.raw.slice(0, 15).replace(/[\uD800-\uDBFF]$/, '') + '…' : parsed.raw}”</>}
        </p>
      )}
    </div>
  );
}
