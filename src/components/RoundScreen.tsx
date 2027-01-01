import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { handicapSettlement, formatPlain, scoreInfo, formatWon, type HoleRecord, type HoleResult, type MultiplierMode } from '@/lib/scoring';
import { MultiplierChip, Badge } from '@/components/ResultBits';
import { FlagIcon } from '@/components/Glyphs';

interface Props {
  handicapRate: number;
  handicapApplied: boolean;
  onHandicap: (apply: boolean) => void;
  records: HoleRecord[];
  revision: ReactNode;
  saveStatus: 'pending' | 'saved' | 'error';
  results: HoleResult[];
  totals: number[];
  names: string[];
  multMode: MultiplierMode;
  /** 입력 중인 홀의 배수 (라운드 미완료일 때만 의미 있음). 아직 정해지지 않았으면 null */
  nextMultiplier: 1 | 2 | null;
  nextReasons: string[];
  nextHoleNumber: number | null; // 다음 입력 홀 번호, 라운드 완료 시 null
  onOpenHole: (index: number) => void;
  onRules: () => void;
  onReset: () => void;
}

/** 진행 중 라운드 화면: 누적 순액 + 배수 안내 + 점수표 */
export function RoundScreen({
  records, revision, results, saveStatus, handicapRate, handicapApplied, onHandicap,
  totals,
  names,
  multMode,
  nextMultiplier,
  nextReasons,
  nextHoleNumber,
  onOpenHole,
  onRules,
  onReset,
}: Props) {
  const lastSaved = results.length;
  const total = totals.reduce((sum, amount) => sum + amount, 0);
  const balanced = totals.length === names.length && totals.every(Number.isSafeInteger) && total === 0;
  const roundDone = nextHoleNumber === null;
  const settlement = roundDone && balanced ? handicapSettlement(records, totals, handicapRate) : null;
  const largeAmounts = totals.some(amount => Math.abs(amount) >= 1_000_000);
  const saveMessage = saveStatus === 'saved' ? '저장 완료' : saveStatus === 'pending' ? '저장 중' : '저장 실패';

  return (
    <div className="animate-slide-up space-y-3">
      {/* 누적 순액 */}
      <section className="rounded-2xl border border-turf-900/10 bg-turf-700 p-4 text-ivory-50 shadow-card">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-bold">
            <FlagIcon className="h-4 w-4 text-lime-400" />
            개인별 누적 순액
          </h2>
          <span className="rounded-full bg-ivory-50/10 px-2 py-0.5 text-xs font-semibold text-lime-300">
            {!lastSaved ? '입력 대기' : balanced ? '합계 0원 확인' : '합계 확인 필요'}
          </span>
        </div>
        {roundDone && handicapRate > 0 && (
          <p className="mt-1 text-xs font-semibold text-lime-300">핸디캡 적용 전{handicapApplied && ' · 최종 순액은 아래에서 확인하세요.'}</p>
        )}
        <div className="mt-2.5 space-y-1.5">
          {names.map((name, i) => (
            <div key={name + i} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-xl bg-ivory-50/10 px-3 py-2">
              <span className="flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 font-bold">
                <span className={cn("flex shrink-0 items-center justify-center bg-lime-400 text-sm font-black text-turf-900", name.length > 1 ? "max-w-[6.25rem] break-all rounded-lg px-2 py-1" : "h-7 w-7 rounded-full")}>
                  {name}
                </span>
                <span className="text-sm text-ivory-50">
                  {totals[i] > 0 ? '받을 금액' : totals[i] < 0 ? '낼 금액' : '정산 없음'}
                </span>
              </span>
              <span
                className={cn(
                  'ml-auto max-w-full text-right font-mono text-base font-black tabular-nums [overflow-wrap:anywhere] sm:text-lg',
                  largeAmounts && 'w-full',
                  totals[i] > 0 && 'text-lime-300',
                  totals[i] < 0 && 'text-orange-200',
                  totals[i] === 0 && 'text-ivory-50/90'
                )}
              >
                {formatWon(totals[i])}
                <span className="ml-1 font-sans text-xs font-semibold">원</span>
              </span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs leading-snug text-ivory-50/80">
          {balanced ? '+ 받을 금액 · − 낼 금액 · 모든 사람의 합은 0원입니다.' : '금액 합계가 일치하지 않습니다. 정산을 멈추고 기록을 확인하세요.'}
        </p>
      </section>

      {roundDone && (
        <section className="rounded-2xl border border-turf-900/10 bg-ivory-50 p-3 text-turf-800 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <h2 className="text-sm font-black">경기 후 핸디캡</h2>
            <span className="text-xs font-bold">{handicapRate ? '1타당 ' + formatPlain(handicapRate) + '원' : '0원 · 미사용'}</span>
          </div>
          {handicapRate > 0 && (settlement ? (
            <>
              <p className="mt-1 text-xs leading-relaxed text-turf-700">
                두 사람씩 비교해 실제 총타수가 적은 사람이 많은 사람에게 차이만큼 지급합니다. 동점이면 0원입니다.
              </p>
              <button type="button" aria-expanded={handicapApplied}
                onClick={() => onHandicap(!handicapApplied)}
                className={cn('mt-2 min-h-11 w-full rounded-xl text-sm font-bold',
                  handicapApplied ? 'border border-turf-600 text-turf-700' : 'bg-turf-600 text-white')}>
                {handicapApplied ? '핸디캡 적용 취소' : '핸디캡 적용'}
              </button>
              <div aria-live="polite">
                {handicapApplied && (
                  <div className="mt-3">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <h3 className="text-sm font-black">핸디캡 적용 후 순액</h3>
                      <span className="rounded-full bg-lime-400/40 px-2 py-1 text-xs font-bold">합계 0원 확인</span>
                    </div>
                    <div className="mt-2 space-y-1.5">
                      {names.map((name,i) => (
                        <div key={i} className="flex flex-wrap items-center justify-between gap-1 rounded-xl bg-turf-500/10 px-3 py-2 text-xs">
                          <div className="max-w-full break-all">
                            <strong className="text-sm">{name}</strong> · {settlement.gross[i]}타
                            <p className="mt-0.5 tabular-nums">조정 {formatWon(settlement.adjustments[i])}원</p>
                          </div>
                          <strong className={cn('ml-auto max-w-full text-right text-base tabular-nums [overflow-wrap:anywhere]',
                            settlement.final[i] < 0 && 'text-clay-600')}>{formatWon(settlement.final[i])}원</strong>
                        </div>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-turf-700">+ 받을 금액 · − 낼 금액 · 타수 정정 시 자동 재계산</p>
                  </div>
                )}
              </div>
            </>
          ) : <p role="alert">정산 기록을 확인하세요. 핸디캡을 적용할 수 없습니다.</p>)}
        </section>
      )}

      {/* 배수 상태: 최근 저장 홀 / 다음 입력 홀 구분 */}
      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-turf-900/10 bg-ivory-50 p-3 shadow-card">
          <p role="status" className={cn("text-xs font-bold", saveStatus === "error" ? "text-clay-600" : "text-turf-900/70")}>
            {lastSaved > 0 ? `${lastSaved}번 홀 ${saveMessage}` : '저장한 홀 없음'}
          </p>
          <div className="mt-1.5">
            {lastSaved > 0 ? (
              <MultiplierChip mult={results[lastSaved - 1].multiplier} />
            ) : (
              <span className="text-sm text-turf-900/70">—</span>
            )}
          </div>
        </div>
        <div className="rounded-2xl border border-turf-900/10 bg-ivory-50 p-3 shadow-card">
          <p className="text-xs font-bold text-turf-900/70">
            {roundDone ? '라운드 완료' : `${nextHoleNumber}번 홀 배수`}
          </p>
          <div className="mt-1.5">
            {roundDone ? (
              <span className="text-sm font-bold text-turf-700">정산 종료</span>
            ) : nextMultiplier === null ? (
              <span className="text-sm font-bold text-turf-900/70">타수 확인 후 결정</span>
            ) : (
              <MultiplierChip mult={nextMultiplier} />
            )}
          </div>
          {!roundDone && nextMultiplier === 2 && nextReasons.length > 0 && (
            <p className="mt-1 text-xs font-semibold leading-snug text-clay-600">
              이유 — {multMode === 'current' ? nextHoleNumber : lastSaved}번 홀: {nextReasons.join(' / ')}
            </p>
          )}
          {!roundDone && nextMultiplier === 1 && (
            <p className="mt-1 text-xs text-turf-900/70">{multMode === 'current' ? '입력한 타수에 배판 조건 없음' : '배판 조건 없음'}</p>
          )}
        </div>
      </section>

      {revision}
      {/* 점수표 */}
      <section className="rounded-2xl border border-turf-900/10 bg-ivory-50 p-3 shadow-card">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-turf-800">점수표</h2>
          <button type="button" onClick={onRules} aria-haspopup="dialog" className="min-h-11 rounded-lg bg-turf-500/[0.12] px-3 text-xs font-bold text-turf-700">
            규칙 보기
          </button>
        </div>
        {lastSaved > 0 && <p className="mt-1 text-xs font-semibold text-turf-700">홀 번호를 눌러 정산 근거를 보거나 타수를 정정하세요.</p>}
        {results.length === 0 ? (
          <p className="py-4 text-center text-sm text-turf-900/70">아직 저장한 홀이 없습니다.</p>
        ) : (
          <div className="mt-2 -mx-1 overflow-x-auto px-1">
            <table aria-label="홀별 타수와 배수" className="w-full border-collapse text-sm">
              <thead>
                <tr className="text-xs text-turf-900/70">
                  <th scope="col" className="px-0.5 py-1.5 text-left font-bold">홀</th>
                  <th scope="col" className="px-0.5 py-1.5 text-center font-bold">파</th>
                  {names.map((name, i) => (
                    <th scope="col" key={name + i} className="break-all px-0.5 py-1.5 text-center font-bold">
                      {name}
                    </th>
                  ))}
                  <th scope="col" className="px-0.5 py-1.5 text-center font-bold">배</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r, idx) => (
                  <tr key={r.hole} className="border-t border-turf-900/[0.08]">
                    <td className="px-1 py-1">
                      <button
                        type="button"
                        onClick={() => onOpenHole(idx)}
                        className="min-h-11 w-full rounded-lg bg-turf-500/10 px-1.5 text-center font-mono text-sm font-black text-turf-700 hover:bg-turf-500/20"
                        aria-haspopup="dialog" aria-label={`${r.hole}번 홀 상세·정정`}
                      >
                        {r.hole}
                      </button>
                    </td>
                    <td className="px-0.5 py-1 text-center font-mono">{r.par}</td>
                    {r.perPlayer.map((p, i) => {
                      const underPar = p.strokes !== null && p.strokes < r.par;
                      return <td key={i} className="px-0.5 py-1 text-center">
                        <span title={scoreInfo(r.par, p.strokes)?.full}
                          className={cn(
                            'inline-flex min-w-6 items-center justify-center rounded-md px-1 py-0.5 font-mono text-sm font-bold tabular-nums',
                            underPar && 'bg-lime-400 text-turf-900',
                            p.isOverLimit && 'bg-clay-500/15 text-clay-600',
                            !underPar && !p.isOverLimit && 'text-turf-900/80'
                          )}
                        >
                          {p.strokes}
                          <span className="sr-only"> {scoreInfo(r.par, p.strokes)?.full}</span>
                          {p.isOverLimit && <span className="sr-only"> 배판 기준 충족</span>}
                        </span>
                        {r.par === 3 && records[idx]?.near === 'selected' && records[idx].nearPlayer === p.name && (
                          <span className="mx-auto mt-0.5 block w-fit rounded bg-turf-700 px-1 py-0.5 text-[10px] font-bold leading-none text-white"><span aria-hidden="true">핀</span><span className="sr-only">니어리스트</span></span>
                        )}
                      </td>;
                    })}
                    <td className="px-1 py-1 text-center">
                      <span
                        className={cn(
                          'inline-block rounded px-1 py-0.5 font-mono text-xs font-black',
                          r.multiplier === 2 ? 'bg-clay-600 text-ivory-50' : 'bg-turf-900/[0.08] text-turf-900/70'
                        )}
                      >
                        {r.multiplier}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-1.5 text-xs leading-snug text-turf-900/70">
          <Badge tone="lime">초록</Badge> 버디 이상 · <Badge tone="clay">주황</Badge> 배판 기준 타수 이상 · <b>핀</b> 니어리스트
        </p>
      </section>

      {roundDone && (
        <section className={cn("rounded-2xl border-2 p-4 text-center", saveStatus === 'error' ? 'border-clay-500 bg-ivory-50' : 'border-lime-500 bg-lime-400/20')}>
          <p className="text-base font-black text-turf-800">라운드 완료! 최종 정산이 위에 표시됩니다.</p>
          <p className="mt-1 text-xs font-semibold text-turf-900/70">
            {saveStatus === 'saved'
              ? '이 브라우저에 저장했습니다. 새로고침해도 이어집니다.'
              : saveStatus === 'pending'
                ? '저장 중입니다. 완료될 때까지 창을 열어 두세요.'
                : '기기에 저장하지 못했습니다. 창을 닫거나 새로고침하면 기록이 사라질 수 있습니다.'}
          </p>
        </section>
      )}

      <button
        type="button"
        onClick={onReset} aria-haspopup="dialog"
        className="min-h-11 w-full rounded-2xl border-2 border-clay-500/40 bg-white text-sm font-bold text-clay-600 active:bg-clay-500/10"
      >
        전체 초기화 (새 라운드)
      </button>
    </div>
  );
}
