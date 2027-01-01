import { cn } from '@/lib/cn';
import { LEGACY_HANDICAP_RATE, type Rates, formatPlain, OVER_LIMIT, formatWon, type Par, type Multiplier, type MultiplierMode } from '@/lib/scoring';
import { FlagIcon } from '@/components/Glyphs';

export function RulesSheet({ rates, multMode, underParDouble, onClose }: { rates: Rates; multMode: MultiplierMode; underParDouble: boolean; onClose: () => void }) {
  const pair = 2 * rates.unit + rates.birdie;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label="정산 규칙">
      <div className="absolute inset-0 bg-turf-900/50" onClick={onClose} />
      <div className="animate-slide-up relative max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-ivory-100 pb-[max(env(safe-area-inset-bottom),16px)] shadow-pop">
        <div className="sticky top-0 flex items-center justify-between border-b border-turf-900/10 bg-ivory-100 px-4 py-3">
          <h2 className="text-base font-black text-turf-800">정산 규칙 · 스트로크 전용</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-xl bg-turf-600 px-4 text-sm font-bold text-ivory-50"
          >
            닫기
          </button>
        </div>
        <div className="space-y-4 px-4 py-4 text-[13px] leading-relaxed text-turf-900/85">
          <RuleBlock title="기본 정산">
            두 사람의 계산용 타수 차이에 <b>타당 {formatPlain(rates.unit)}원</b>과 이 홀의 배수를 곱합니다.
            E는 해당 홀의 파입니다. 버디 보너스와 니어리스트 보너스에는 배수를 적용하지 않습니다.
          </RuleBlock>
          <RuleBlock title="버디">
            실제 타수가 파보다 한 타 적으면 계산 타수를 한 타 더 줄이고 {multMode === 'current' ? '그' : '다음'} 홀은 2배가 됩니다.{' '}
            {rates.birdie === 0 ? '버디 보너스가 0원이어도 타수 보정과 배판은 유지됩니다.'
              : <>나머지 각자에게서 <b>{formatPlain(rates.birdie)}원</b>을 받습니다. 니어리스트로도 선정되면 두 보너스를 합산합니다.</>}
          </RuleBlock>
          <RuleBlock title={multMode === 'current' ? '배판 기준 · 현재 홀 적용' : '배판 기준 · 다음 홀 적용'}>
            {multMode === 'current' ? '' : '첫 홀은 1배. 직전 '}홀에 {underParDouble ? '버디 이상(버디·이글·알바트로스·콘도르·홀인원)이' : '버디가'} 한 명이라도 있거나, 파3 {OVER_LIMIT[3]}타 · 파4 {OVER_LIMIT[4]}타 · 파5{' '}
            {OVER_LIMIT[5]}타 · 파6 {OVER_LIMIT[6]}타 이상인 사람이 있으면 {multMode === 'current' ? '그' : '이번'} 홀 <b>2배</b>. 여러 조건이 겹쳐도
            최대 2배이며 {multMode === 'current' ? '첫 홀과 마지막 홀에도 적용되고 다음 홀로 이어지지 않습니다.' : '다음 한 홀에만 적용됩니다.'}
          </RuleBlock>
          <RuleBlock title="니어리스트 보너스 · 파3">
            티샷을 그린에 올린 사람 중 공이 핀에 가장 가까운 한 명을 선택합니다. 해당자가 없으면 ‘니어리스트 없음’으로 둡니다.
            {rates.near === 0 ? ' 보너스가 0원이면 선정 기록만 남습니다.' : <> 나머지 참가자가 각각 <b>{formatPlain(rates.near)}원</b>을 지급합니다.</>}
          </RuleBlock>
          <RuleBlock title="경기 후 핸디캡">
            {rates.handicap === 0 ? '0원으로 설정해 이번 경기에서는 핸디캡을 적용하지 않습니다.' : <>마지막 홀 저장 후 선택합니다. 모든 참가자를 두 명씩 한 번씩 비교해 실제 총타수가 적은 사람이 많은 사람에게
            차이 1타당 <b>{formatPlain(rates.handicap ?? LEGACY_HANDICAP_RATE)}원</b>을 줍니다.
            버디 보정과 배판은 제외하며 동점이면 0원입니다. 타수를 정정하면 조정액도 다시 계산됩니다.</>}
          </RuleBlock>
          <RuleBlock title="스코어 읽는 법">
            실제 타수와 파의 차이를 표시합니다. 한 타에 넣으면 홀인원, 파의 두 배를 치면 더블 파입니다.
            실제 타수가 파보다 정확히 한 타 적을 때만 버디 보정과 버디 보너스가 적용됩니다.
            {underParDouble && ' 이글 이상은 배판만 적용됩니다.'}
          </RuleBlock>
          <RuleBlock title="적용 예시">
            <ul className="ml-4 list-disc space-y-1">
              <li>4명·파4·3/4/4/4타 → {multMode === 'current'
                ? <>버디로 이 홀이 2배가 되어 A {formatWon((pair + 2 * rates.unit) * 3)}원, B·C·D 각 {formatWon(-(pair + 2 * rates.unit))}원</>
                : <>A {formatWon(pair * 3)}원, B·C·D 각 {formatWon(-pair)}원</>}</li>
              {multMode === 'next' && <li>파4에서 A 3타와 B 4타 두 사람 사이: 평소 {formatWon(pair)}원, 2배 홀에서 {formatWon(pair + 2 * rates.unit)}원</li>}
            </ul>
          </RuleBlock>
          <p className="rounded-xl bg-lime-400/20 px-3 py-2 text-xs font-semibold text-turf-800">
            스트로크 정산 전용입니다. 실제 송금은 이루어지지 않습니다.
          </p>
        </div>
      </div>
    </div>
  );
}

function RuleBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-turf-900/10 bg-ivory-50 p-3">
      <h3 className="mb-1 flex items-center gap-1.5 text-sm font-black text-turf-700">
        <FlagIcon className="h-4 w-4 text-turf-500" />
        {title}
      </h3>
      <div>{children}</div>
    </section>
  );
}

export function ParPicker({
  value,
  onChange,
  compact = false,
}: {
  value: Par;
  onChange: (p: Par) => void;
  compact?: boolean;
}) {
  return (
    <div className={cn('flex gap-1.5', compact && 'gap-1')} role="group" aria-label="파 선택">
      {([3, 4, 5, 6] as Par[]).map(p => (
        <button
          key={p}
          type="button"
          onClick={() => onChange(p)}
          aria-pressed={value === p}
          className={cn(
            'min-h-10 flex-1 rounded-lg border-2 text-sm font-bold transition-colors',
            value === p
              ? 'border-turf-600 bg-turf-600 text-ivory-50'
              : 'border-turf-900/15 bg-white text-turf-800 active:bg-turf-500/10',
            compact && 'min-h-9 px-2'
          )}
        >
          파{p}
        </button>
      ))}
    </div>
  );
}

export function MultiplierBadge({ mult }: { mult: Multiplier }) {
  return (
    <span
      className={cn(
        'inline-flex h-8 min-w-11 items-center justify-center rounded-lg px-2 font-mono text-sm font-black text-ivory-50',
        mult === 2 ? 'bg-clay-600' : 'bg-turf-600'
      )}
      title={mult === 2 ? '2배 홀' : '1배 홀'}
    >
      {mult}배
    </span>
  );
}

/** 홀 입력 화면의 배판 조건 안내 */
export function doubleHint(par: Par, mode: MultiplierMode, underParDouble: boolean): string {
  return `${underParDouble ? '버디 이상이나 ' : ''}파${par} ${OVER_LIMIT[par]}타 이상이면 ${mode === 'current' ? '이' : '다음'} 홀 2배`;
}


/** 파3 한 홀당 없음 또는 한 명. 입력과 정정 모두 같은 선택기를 사용한다. */
export function NearestPicker({ names, selected, amount, onPick }: {
  names: string[]; selected?: string | null; amount: number; onPick: (name?: string) => void;
}) {
  const short = names.every(n => n.length === 1);
  const columns = !short ? 'grid-cols-2' : names.length >= 7 ? 'grid-cols-4' : names.length % 3 === 0 ? 'grid-cols-3' : 'grid-cols-2';
  return (
    <section className="rounded-2xl border border-turf-900/10 bg-ivory-50 p-3 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h3 className="text-sm font-bold text-turf-800">파3 니어리스트</h3>
        <span className="text-xs font-bold text-turf-700">{amount ? '1인당 ' + formatPlain(amount) + '원' : '기록만 저장'}</span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-turf-700">티샷을 그린에 올린 사람 중 핀에 가장 가까운 한 명을 선택하세요. 해당자가 없으면 ‘니어리스트 없음’으로 두세요.</p>
      <div role="group" aria-label="니어리스트 선택" className={cn('mt-2 grid gap-1.5', columns)}>
        <button type="button" aria-pressed={selected === undefined} onClick={() => onPick(undefined)}
          className={cn('col-span-full min-h-11 rounded-xl border-2 text-sm font-bold',
            selected === undefined ? 'border-turf-600 bg-turf-600 text-ivory-50' : 'border-turf-900/15 bg-white text-turf-800')}>
          니어리스트 없음
        </button>
        {names.map((n,i) => (
          <button key={i} type="button" aria-label={(i+1) + '번 ' + n + ' 니어리스트'} aria-pressed={selected === n}
            onClick={() => onPick(n)}
            className={cn('flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-xl border-2 px-1 py-1 text-sm font-bold',
              selected === n ? 'border-turf-600 bg-turf-600 text-ivory-50' : 'border-turf-900/15 bg-white text-turf-800')}>
            <span aria-hidden="true" className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-black text-turf-900',
              selected === n ? 'bg-lime-400' : 'bg-ivory-100')}>{i+1}</span>
            <span className="min-w-0 break-all">{n}</span>
          </button>
        ))}
      </div>
      {selected === null && <p className="mt-1.5 text-xs font-semibold text-clay-600" role="status">한 명 또는 ‘니어리스트 없음’을 선택하세요.</p>}
    </section>
  );
}
