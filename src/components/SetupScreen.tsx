import { useMemo, useState } from 'react';
import { cn } from '@/lib/cn';
import { HANDICAP_RATE, MIN_PLAYERS, MAX_PLAYERS, DEFAULT_RATES, parseRate, formatPlain, formatWon, OVER_LIMIT, defaultAlias, type Par, type Rates, type MultiplierMode } from '@/lib/scoring';
import { LegacyNotice } from '@/components/LegacyNotice';
import { FlagIcon, ContourLines, NotchMark } from '@/components/Glyphs';

export interface SetupValues {
  playerCount: number;
  names: string[];
  totalHoles: number;
  par: Par;
  rates: Rates;
  multMode: MultiplierMode;
}

const rateFields = [
  ['unit', '타당 금액'], ['birdie', '버디 보너스'], ['near', '니어리스트 보너스'], ['handicap', '경기 후 핸디캡'],
] as const;
const initialRates = {
  unit: formatPlain(DEFAULT_RATES.unit), birdie: formatPlain(DEFAULT_RATES.birdie), near: formatPlain(DEFAULT_RATES.near), handicap: formatPlain(HANDICAP_RATE),
};

// 한 줄 입력창은 붙여넣은 개행을 자동으로 지우므로 원문을 먼저 검사한다.
const multiline = /[\t-\r\u0085\u2028\u2029]/;
const readRate = (raw: string) => multiline.test(raw) ? null : parseRate(raw);

// 원문은 편집 중 보존한다. 표시는 NFC로 통일하고, 비교할 때만 보이지 않는 문자를 제외한다.
function aliasKey(name: string) {
  return name.replace(/[\p{Default_Ignorable_Code_Point}\u2800]/gu, '').trim().replace(/\s+/g, ' ').normalize('NFC');
}
type GraphemeCounter = new (lang: string, opts: { granularity: 'grapheme' }) => {
  segment: (text: string) => Iterable<unknown>;
};
const Segmenter = (Intl as typeof Intl & { Segmenter?: GraphemeCounter }).Segmenter;
const graphemes = Segmenter && new Segmenter('ko', { granularity: 'grapheme' });
function exceedsSix(name: string) {
  // 구형 브라우저에서도 조합 기호, 국기와 연결된 가족 이모지를 최대한 함께 센다.
  const parts = graphemes?.segment(name) ?? name.matchAll(/\p{Regional_Indicator}{2}|.[\p{Mark}\p{Emoji_Modifier}]*(?:\u200d.[\p{Mark}\p{Emoji_Modifier}]*)*/gu);
  return Array.from(parts).length > 6;
}

/** 첫 화면: 인원·이름·홀수·기본 파 설정 + 규칙 안내 + 시작 버튼 */
export function SetupScreen({ onStart }: { onStart: (v: SetupValues) => void }) {
  const [playerCount, setPlayerCount] = useState(4);
  // 빈 칸은 기본 이름(A~H)을 쓴다. 인원을 줄였다 늘려도 입력한 이름은 남는다.
  const [names, setNames] = useState<string[]>(() => Array(MAX_PLAYERS).fill(''));
  const setName = (i: number, value: string) => setNames(prev => prev.map((n, j) => j === i ? value : n));
  const [totalHoles, setTotalHoles] = useState(18);
  const [par, setPar] = useState<Par>(4);
  const [multMode, setMultMode] = useState<MultiplierMode>('current');
  const [showRules, setShowRules] = useState(false);

  const [amounts, setAmounts] = useState(initialRates);
  const unit = readRate(amounts.unit);
  const birdie = readRate(amounts.birdie);
  const near = readRate(amounts.near);
  const handicap = readRate(amounts.handicap);
  const rates = unit !== null && birdie !== null && near !== null && handicap !== null ? { unit, birdie, near, handicap } : null;

  const finalNames = useMemo(() => {
    const list = names.slice(0, playerCount).map((raw, i) =>
      raw.replace(/\uFEFF/gu, '').trim().replace(/\s+/g, ' ').normalize('NFC') || defaultAlias(i));
    const keys = list.map(aliasKey);
    const invisible = list.flatMap((_, i) =>
      (!keys[i] || (!aliasKey(names[i]) && /[\p{Default_Ignorable_Code_Point}\u2800]/u.test(names[i]))) ? [i + 1] : []);
    const duplicates = keys.flatMap((k,i) => k && keys.indexOf(k) !== keys.lastIndexOf(k) ? [i + 1] : []);
    const tooLong = list.flatMap((n,i) => exceedsSix(n) ? [i + 1] : []);
    const invalid = new Set([...invisible, ...duplicates, ...tooLong]);
    return { list, duplicates, invisible, tooLong, invalid };
  }, [names, playerCount]);

  const canStart = !finalNames.invalid.size && rates !== null;
  // 예시의 두 사람 사이 금액: 계산 타수 2타 차이(적용 시점에 따라 2배)와 버디 보너스
  const birdieExample = rates ? 2 * rates.unit * (multMode === 'current' ? 2 : 1) + rates.birdie : 0;
  const start = () => {
    if (!rates || !canStart) return;
    onStart({ playerCount, names: finalNames.list, totalHoles, par, rates, multMode });
  };

  return (
    <div className="relative min-h-full bg-ivory-100">
      <ContourLines className="pointer-events-none absolute inset-x-0 top-0 h-64 w-full text-turf-500" />
      <header className="relative mx-auto w-full max-w-md px-4 pt-3">
        <div className="flex items-center gap-2 text-turf-700">
          <NotchMark className="h-9 w-9" />
          <h1 className="text-3xl font-black tracking-tight text-turf-800">
            Notch<span className="ml-2 text-sm font-semibold text-turf-700">골프 스트로크 정산</span>
          </h1>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-turf-700">
          파는 E로 두고 다른 타수만 적으세요. 실제 송금은 없어요.
        </p>
      </header>

      <main className="relative mx-auto w-full max-w-md px-4 pb-5 pt-3">
        {/* 인원 */}
        <section className="rounded-2xl border border-turf-900/10 bg-ivory-50 p-3 shadow-card">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-turf-800">참가자</h2>
            <span id="alias-hint" className="text-xs text-turf-700">별칭은 1인당 최대 6자</span>
          </div>
          <div className="mt-2 flex gap-1.5" role="group" aria-label="참가 인원 선택">
            {Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, i) => MIN_PLAYERS + i).map(n => (
              <button
                key={n}
                type="button"
                onClick={() => setPlayerCount(n)}
                aria-pressed={playerCount === n}
                className={cn(
                  'min-h-11 min-w-0 flex-1 rounded-xl border-2 text-sm font-bold transition-colors min-[390px]:text-base',
                  playerCount === n
                    ? 'border-turf-600 bg-turf-600 text-ivory-50'
                    : 'border-turf-900/15 bg-white text-turf-800 active:bg-turf-500/10'
                )}
              >
                {n}명
              </button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {Array.from({ length: playerCount }, (_, i) => {
              const invalid = finalNames.invalid.has(i + 1);
              return (
                <label key={i} className={cn(
                  'flex items-center gap-1.5 rounded-xl border bg-white px-2 py-2',
                  invalid ? 'border-clay-500' : 'border-turf-900/10'
                )}>
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-lime-400 text-xs font-bold text-turf-900">
                    {i + 1}
                  </span>
                  <span className="relative min-w-0 flex-1">
                    {/* 글자가 16px보다 작으면 iPhone이 칸을 누를 때 화면을 확대한다. */}
                    <input
                      value={names[i]} aria-invalid={invalid} aria-describedby={invalid ? 'alias-hint alias-errors' : 'alias-hint'}
                      onChange={e => setName(i, e.target.value)}
                      onBlur={() => { if (!names[i].trim()) setName(i, ''); }}
                      placeholder={defaultAlias(i)}
                      aria-label={`참가자 ${i + 1} 이름`}
                      className="peer block w-full min-w-0 bg-transparent text-base tracking-tight font-semibold text-turf-900 outline-none placeholder:text-transparent"
                    />
                    {/* Safari는 placeholder의 움직임을 지원하지 않는 버전이 있어 기본 이름을 따로 그린다. */}
                    {names[i] === '' && (
                      <span aria-hidden="true" data-default-name className="pointer-events-none absolute inset-0 flex items-center text-base tracking-tight font-semibold text-turf-900 transition-opacity duration-200 peer-focus:opacity-35 motion-reduce:transition-none">
                        {defaultAlias(i)}
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>
          {finalNames.invalid.size > 0 && (
            <div id="alias-errors" className="mt-2 space-y-1 text-xs font-bold text-clay-600" role="alert">
              {finalNames.invisible.length > 0 && <p>{finalNames.invisible.join('·')}번 참가자는 보이는 글자로 별칭을 입력하거나 칸을 비워 주세요.</p>}
              {finalNames.tooLong.length > 0 && <p>{finalNames.tooLong.join('·')}번 참가자의 별칭을 6자 이내로 줄여 주세요.</p>}
              {finalNames.duplicates.length > 0 && <p>{finalNames.duplicates.join('·')}번 참가자의 이름이 중복됩니다. 서로 다른 별칭을 입력해 주세요.</p>}
            </div>
          )}
        </section>

        <section className="mt-2 rounded-2xl border border-turf-900/10 bg-ivory-50 p-3 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-turf-800">정산 금액 <span className="text-xs font-medium text-turf-700">(원)</span></h2>
            <button type="button" onClick={() => setAmounts(initialRates)}
              className="rounded-lg bg-turf-500/10 px-3 py-2 text-xs font-bold text-turf-700">기본값 복원</button>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {rateFields.map(([key, label]) => {
              const raw = amounts[key];
              const amount = readRate(raw);
              const display = multiline.test(raw) ? '' : raw;
              return <label key={key} className="min-w-0 text-xs font-bold tracking-tight text-turf-700">
                {label}
                <input aria-label={label} inputMode="numeric" autoComplete="off" aria-invalid={amount === null}
                  className={cn('mt-1 h-11 w-full min-w-0 rounded-xl border-2 bg-white px-1 text-center text-base font-bold tabular-nums text-turf-900 outline-none focus:border-turf-600',
                    amount === null ? 'border-clay-500' : 'border-turf-900/15')}
                  aria-describedby={amount === null ? 'amount-error' : undefined}
                  value={display}
                  onPaste={e => {
                    const text = e.clipboardData.getData('text');
                    e.preventDefault();
                    setAmounts(a => ({ ...a, [key]: text }));
                  }}
                  onFocus={e => e.currentTarget.select()}
                  onClick={e => e.currentTarget.select()}
                  onBlur={() => {
                    if (amount !== null) setAmounts(a => ({ ...a, [key]: formatPlain(amount) }));
                  }}
                  onChange={e => setAmounts({ ...amounts, [key]: e.target.value })} />
              </label>;
            })}
          </div>
          {rates ? <p className="mt-2 text-xs text-turf-700">보너스는 상대 한 명당 금액입니다.
              <span className="mt-1 block leading-relaxed">핸디캡은 실제 총타수 차이 1타당 금액입니다. 마지막 홀 저장 후 적용할 수 있어요. 0원은 미사용입니다.</span>
              {birdie === 0 && <strong className="mt-1 block text-clay-600">버디 보너스가 0원이어도 계산 타수 1타 차감과 {multMode === 'current' ? '이 홀' : '다음 홀'} 2배는 유지됩니다.</strong>}
              {near === 0 && <strong className="mt-1 block">니어리스트 보너스가 0원이면 선정 기록만 남습니다.</strong>}</p>
            : <div id="amount-error" className="mt-2 text-xs font-bold text-clay-600" role="alert">
                {rateFields.map(([key,label]) => readRate(amounts[key]) === null && (
                  <p key={key}>{label}{multiline.test(amounts[key])
                    ? '에 줄바꿈이나 탭이 포함되어 있습니다. 금액 하나만 다시 입력하세요.'
                    : '에 0~9,999,999원 사이의 정수를 입력하세요.'}</p>
                ))}
              </div>}
        </section>

        {/* 경기 설정 */}
        <section className="mt-2 rounded-2xl border border-turf-900/10 bg-ivory-50 p-3 shadow-card">
          <h2 className="text-sm font-bold text-turf-800">경기 설정</h2>
          <div className="mt-2">
            <p className="text-xs font-semibold text-turf-700">홀 수</p>
            <div className="mt-1.5 grid grid-cols-4 gap-2" role="group" aria-label="홀 수 선택">
              {[3, 6, 9, 18].map(h => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setTotalHoles(h)}
                  aria-pressed={totalHoles === h}
                  className={cn(
                    'min-h-11 min-w-0 rounded-xl border-2 font-bold transition-colors',
                    totalHoles === h
                      ? 'border-turf-600 bg-turf-600 text-ivory-50'
                      : 'border-turf-900/15 bg-white text-turf-800 active:bg-turf-500/10'
                  )}
                >
                  {h}홀
                </button>
              ))}
            </div>
          </div>
          <div className="mt-2">
            <p className="text-xs font-semibold text-turf-700">홀 기본 파</p>
            <div className="mt-1.5 grid grid-cols-2 gap-2" role="group" aria-label="기본 파 선택">
              {([3, 4, 5, 6] as Par[]).map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPar(p)}
                  aria-pressed={par === p}
                  className={cn(
                    'min-h-11 rounded-xl border-2 font-bold transition-colors',
                    par === p
                      ? 'border-turf-600 bg-turf-600 text-ivory-50'
                      : 'border-turf-900/15 bg-white text-turf-800 active:bg-turf-500/10'
                  )}
                >
                  파{p}
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-turf-700">홀마다 파를 바꿀 수 있습니다.</p>
          </div>
          <div className="mt-2">
            <p className="text-xs font-semibold text-turf-700">배판 적용 시점</p>
            <div className="mt-1.5 grid grid-cols-2 gap-2" role="group" aria-label="배판 적용 시점 선택">
              <button
                type="button"
                onClick={() => setMultMode('current')}
                aria-pressed={multMode === 'current'}
                className={cn(
                  'min-h-11 rounded-xl border-2 text-sm font-bold transition-colors',
                  multMode === 'current'
                    ? 'border-turf-600 bg-turf-600 text-ivory-50'
                    : 'border-turf-900/15 bg-white text-turf-800 active:bg-turf-500/10'
                )}
              >
                현재 홀에 적용
              </button>
              <button
                type="button"
                onClick={() => setMultMode('next')}
                aria-pressed={multMode === 'next'}
                className={cn(
                  'min-h-11 rounded-xl border-2 text-sm font-bold transition-colors',
                  multMode === 'next'
                    ? 'border-turf-600 bg-turf-600 text-ivory-50'
                    : 'border-turf-900/15 bg-white text-turf-800 active:bg-turf-500/10'
                )}
              >
                다음 홀에 적용
              </button>
            </div>
            <p className="mt-1 text-xs text-turf-700">
              {multMode === 'next'
                ? '버디·과다 타수가 나온 홀의 다음 홀 금액이 2배가 됩니다.'
                : '버디·과다 타수가 나온 그 홀 금액이 바로 2배가 됩니다.'}
            </p>
          </div>
        </section>

          <button
            type="button"
            onClick={start}
            disabled={!canStart}
            className={cn(
              'mt-3 min-h-12 flex w-full items-center justify-center gap-2 rounded-2xl text-lg font-black shadow-pop transition-transform active:scale-[0.98]',
              !canStart ? 'bg-turf-900/20 text-turf-800' : 'bg-turf-600 text-ivory-50'
            )}
          >
            <FlagIcon className="h-5 w-5 text-lime-400" />
            라운드 시작
          </button>

        <LegacyNotice />

        {/* 규칙 요약 */}
        <section className="mt-3 rounded-2xl border border-turf-900/10 bg-ivory-50 shadow-card">
          <button
            type="button"
            onClick={() => setShowRules(s => !s)}
            aria-expanded={showRules}
            className="flex min-h-12 w-full items-center justify-between px-4 py-3 text-left"
          >
            <span className="text-sm font-bold text-turf-800">정산 규칙 (스트로크 전용)</span>
            <span className="text-sm font-bold text-turf-600">{showRules ? '접기 ▲' : '보기 ▼'}</span>
          </button>
          {showRules && !rates && <p className="px-4 pb-3 text-sm">금액을 확인하면 적용 예시가 표시됩니다.</p>}
          {showRules && rates && (
            <div className="animate-slide-up space-y-2 border-t border-turf-900/10 px-4 py-3 text-[13px] leading-relaxed text-turf-900/80">
              <p><b>1타 {formatPlain(rates.unit)}원</b> · 모두를 두 명씩 한 번씩 비교합니다.</p>
              <p><b>버디</b>(실제 타수가 파보다 정확히 1타 적음): 계산용 타수를 1 더 줄이고, 나머지 각자에게 <b>{formatPlain(rates.birdie)}원</b> 받습니다.</p>
              <p><b>배수</b>: {multMode === 'next' && '첫 홀 1배. '}홀에 버디가 있거나 파3 {OVER_LIMIT[3]}타·파4 {OVER_LIMIT[4]}타·파5 {OVER_LIMIT[5]}타·파6 {OVER_LIMIT[6]}타 이상이면 {multMode === 'next' ? '다음' : '그'} 홀이 <b>2배</b>(최대, 한 홀만 적용).</p>
              <p><b>니어리스트</b> · 파3에서 티샷이 그린에 올라간 사람 중 핀에 가장 가까운 한 명이 나머지 참가자에게서 각각 {formatPlain(rates.near)}원을 받습니다. 해당자가 없으면 ‘니어리스트 없음’으로 둡니다.</p>
              <p className="rounded-lg bg-lime-400/20 px-2.5 py-1.5">
                {playerCount}명 예시 · 첫 홀 파4에서 한 명만 버디, 나머지는 파라면 {multMode === 'current' && '이 홀이 2배가 되어 '}버디를 한 사람은 <b>{formatWon((playerCount - 1) * birdieExample)}원</b>, 나머지 {playerCount - 1}명은 각 <b>{formatWon(-birdieExample)}원</b>입니다.
              </p>
              <p className="text-xs text-turf-700"><b>경기 후 핸디캡</b> · {rates.handicap === 0 ? '0원으로 설정해 이번 경기에서는 사용하지 않습니다.' : <>모든 참가자를 두 명씩 한 번씩 비교해 총타수가 적은 사람이 많은 사람에게 차이 1타당 {formatPlain(rates.handicap)}원을 줍니다. 동점이면 주고받지 않습니다.</>}</p>
            </div>
          )}
        </section>
      </main>


    </div>
  );
}
