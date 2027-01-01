import { useState, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';
import { changeHolePar, setScore, strokeOrNull, formatPlain, type Rates, type HoleRecord, type Par, type Multiplier, type MultiplierMode } from '@/lib/scoring';
import { FlagIcon } from '@/components/Glyphs';
import { NearestPicker, ParPicker, MultiplierBadge, doubleHint } from '@/components/RulesSheet';
import { StrokeField } from '@/components/StrokeField';

interface Props {
  draft: HoleRecord;
  lastHole: boolean;
  saveLocked: boolean;
  rates: Rates;
  names: string[];
  multMode: MultiplierMode;
  underParDouble: boolean;
  multiplier: Multiplier | null; // 이 홀에 적용되는 배수. 타수를 모두 확인하기 전이면 null
  multiplierReason: string[]; // 2배가 된 이유 (조건이 없으면 비어 있음)
  onDraftChange: (d: HoleRecord) => void;
  onSave: () => void;
}

/** 다음 입력 홀 화면 — 타수 원문을 문자열로 유지, 전체가 1~20 정수일 때만 저장 가능 */
export function HoleInput({ rates, draft, names, multMode, underParDouble, multiplier, multiplierReason, onDraftChange, onSave, lastHole, saveLocked }: Props) {
  const [raws, setRaws] = useState(() => draft.strokes.map(n => n === null ? '' : String(n)));
  function setRaw(i: number, raw: string | null) {
    setRaws(prev => prev.map((s,j) => i === j ? raw ?? '' : s));
    onDraftChange(setScore(draft, i, raw === null ? 'E' : strokeOrNull(raw)));
  }
  const nearMissing = draft.near === 'selected' && !names.includes(draft.nearPlayer ?? '');
  const missing = names.filter((_, i) => draft.strokes[i] === null);
  const allValid = !nearMissing && missing.length === 0;
  const untouched = allValid && names.every((_, i) => draft.autoPar?.[i]);
  const changePar = (par: Par) => onDraftChange(changeHolePar(draft, par));

  // 탭으로 고른 칸을 스스로 보이게 옮기지 않는 브라우저에서도 저장 버튼에 가리지 않게 한다.
  // 초점을 기준으로 하면 다른 창에서 돌아올 때도 화면이 튀므로, 이 화면에서 누른 탭 키만 본다(Ctrl·Cmd+Tab은 창 전환).
  const reveal = (e: KeyboardEvent<HTMLElement>) => {
    const el = e.target as HTMLElement;
    if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !el.closest('[data-save-bar]')) el.scrollIntoView({ block: 'nearest' });
  };

  return (
    <div className="animate-slide-up" onKeyUp={reveal}>
      {/* 홀 헤더 */}
      <section className="rounded-2xl border border-turf-900/10 bg-ivory-50 p-3 shadow-card">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-black text-turf-800">{draft.hole}번 홀</h2>
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-turf-900/70">이 홀 배수</span>
            {multiplier === null ? <span className="text-xs font-bold text-turf-900/70">타수 확인 후 결정</span> : <MultiplierBadge mult={multiplier} />}
          </div>
        </div>
        {multiplier === 2 && multiplierReason.length > 0 && (
          <p className="mt-1.5 rounded-lg bg-clay-500/10 px-2.5 py-1.5 text-xs font-semibold text-clay-600">
            2배 이유 — {multMode === 'current' ? '이' : `${draft.hole - 1}번`} 홀: {multiplierReason.join(' / ')}
          </p>
        )}
        <div className="mt-2.5 flex items-center gap-2">
          <span className="text-xs font-bold text-turf-900/70">파</span>
          <div className="flex-1">
            <ParPicker value={draft.par} onChange={changePar} compact />
          </div>
        </div>
        <div className="mt-1 break-keep text-xs text-turf-900/70">
          <p>{lastHole && multMode === 'next' ? '마지막 홀' : doubleHint(draft.par, multMode, underParDouble)}</p>
          <p>버디는 계산 타수 1타 차감</p>
        </div>
      </section>

      {/* 타수 입력 (원문 기반) */}
      <section className="mt-3 rounded-2xl border border-turf-900/10 bg-ivory-50 p-3 shadow-card">
        <h3 className="text-sm font-bold text-turf-800">타수 입력 <span className="ml-2 text-xs text-turf-700">E = 파 {draft.par}타</span></h3>
        <p className="mt-1 text-xs text-turf-700">파를 치면 E로 두세요. 파를 바꾸면 E만 따라 바뀌고 직접 입력한 타수는 그대로입니다.</p>
        <div className="mt-2 space-y-2">
          {names.map((name, i) => (
            <StrokeField key={name + i} name={name} multMode={multMode} underParDouble={underParDouble} lastHole={lastHole} even={draft.autoPar?.[i]} resetEven={() => setRaw(i, null)}
              raw={draft.autoPar?.[i] ? String(draft.par) : raws[i]} par={draft.par} onChange={raw => setRaw(i, raw)} />
          ))}
        </div>
        {missing.length > 0 && (
          <p className="mt-2 rounded-lg bg-clay-500/10 px-2.5 py-1.5 text-xs font-semibold text-clay-600" role="alert">
            타수 확인 또는 E로 복귀 · {missing.join(', ')}
          </p>
        )}
      </section>

      {draft.par === 3 && <div className="mt-3">
        <NearestPicker names={names} amount={rates.near} selected={nearMissing ? null : draft.nearPlayer}
          onPick={name => onDraftChange({ ...draft, near: name === undefined ? 'none' : 'selected', nearPlayer: name })} />
      </div>}

      {/* 저장: 홀 입력 영역 안에서는 화면 아래에 붙어 있다. 높이를 바꾸면 index.css의 scroll-padding도 맞춘다. */}
      <div data-save-bar className="sticky bottom-0 z-30 -mx-4 mt-3 border-t border-turf-900/10 bg-ivory-100 px-4 pb-3 pt-1.5">
        {/* 안내가 없을 때도 자리를 남겨, 누르려는 순간 버튼이 움직이지 않게 한다. */}
        <p id="hole-untouched" className={cn('mb-1.5 text-center text-xs font-semibold text-clay-600', !untouched && 'invisible')}>
          바꾼 타수가 없습니다. 모두 파로 저장됩니다.
        </p>
        <button
          type="button"
          onClick={onSave}
          disabled={!allValid || saveLocked}
          aria-describedby={[saveLocked && 'hole-save-lock', untouched && 'hole-untouched'].filter(Boolean).join(' ') || undefined}
          className={cn(
            'flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl text-lg font-black shadow-pop transition-transform active:scale-[0.98]',
            allValid ? 'bg-turf-600 text-ivory-50' : 'bg-turf-900/15 text-turf-900/80',
            saveLocked && 'cursor-wait'
          )}
        >
          <FlagIcon className="h-5 w-5" />
          {allValid ? `${draft.hole}번 홀 저장` : nearMissing ? '니어리스트 선택을 확인하세요' : '타수를 모두 입력하세요'}
        </button>
        {saveLocked && <span id="hole-save-lock" className="sr-only">연속 저장을 막기 위해 잠시 기다려 주세요.</span>}
      </div>
      <p className="mt-1 text-center text-xs text-turf-900/70">
        타당 {formatPlain(rates.unit)}원{rates.birdie > 0 && <> · 버디 보너스 {formatPlain(rates.birdie)}원</>}
        {draft.par === 3 && rates.near > 0 && <> · 니어리스트 보너스 {formatPlain(rates.near)}원</>}
      </p>
    </div>
  );
}
