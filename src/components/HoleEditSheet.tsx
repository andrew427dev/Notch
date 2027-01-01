import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import {
  computeHole, computeNextMultiplier, computeRound, type RoundComputation,
  changeHolePar, setScore, type Rates,
  strokeOrNull,
  formatWon,
  type HoleRecord,
  type MultiplierMode,
  type Par,
  scoreInfo,
} from '@/lib/scoring';
import { NearestPicker, ParPicker } from '@/components/RulesSheet';
import { PlayerAmount } from '@/components/ResultBits';
import { StrokeField } from '@/components/StrokeField';

interface Props {
  records: HoleRecord[];
  totalHoles: number;
  before: RoundComputation;
  holeIndex: number; // holes 배열 내 인덱스 (홀 번호 = index + 1)
  rates: Rates;
  record: HoleRecord; // 원본(저장값) — 이 화면에서 절대 직접 수정하지 않음
  names: string[];
  multMode: MultiplierMode;
  underParDouble: boolean;
  multiplier: 1 | 2; // 저장된 기록에서 이 홀에 적용된 배수
  isFirstHole: boolean;
  onApply: (rec: HoleRecord) => void; // '변경 저장' 눌렀을 때만 호출
  onClose: () => void;
}

/** 이전 홀 정정 화면: 로컬 임시값에서만 편집, 타수는 원문 문자열 유지, 명시적 저장/취소 */
export function HoleEditSheet({ rates, records, totalHoles, before, holeIndex, record, names, multMode, underParDouble, multiplier: savedMultiplier, isFirstHole, onApply, onClose }: Props) {
  const lastHole = record.hole >= totalHoles;
  const [local, setLocal] = useState<HoleRecord>(() => clone(record));
  const [touched, setTouched] = useState(false);
  // 타수 입력 원문. 유효 정수일 때만 local.strokes에 반영된다.
  const [raws, setRaws] = useState<string[]>(() => record.strokes.map(s => (s === null ? '' : String(s))));

  // 원본이 바뀌거나 다른 홀을 열면 임시값 초기화
  useEffect(() => {
    setLocal(clone(record));
    setRaws(record.strokes.map(s => (s === null ? '' : String(s))));
    setTouched(false);
  }, [record]);

  // '조건이 나온 홀' 설정에서는 고친 타수에 따라 이 홀의 배수도 바뀐다.
  const multiplier = multMode === 'current' ? computeNextMultiplier(local, names, underParDouble).multiplier : savedMultiplier;
  const preview = useMemo(() => computeHole(local, names, multiplier, rates, underParDouble), [local, names, multiplier, rates, underParDouble]);
  // 금액이 길면 여섯 열을 가로로 밀어 읽지 않도록 참가자별로 묶는다.
  const useCards = preview.perPlayer.some(p =>
    [p.base, p.bonusNet, p.net].some(value => Math.abs(value) >= 100_000));
  // 원문 기준: 전부 유효 정수여야 저장 가능 (빈칸·0·1.5·21·문자 모두 차단)
  const badIndexes = local.strokes.map(n => n === null);
  const hasError = badIndexes.some(b => b);
  const changed = JSON.stringify(local) !== JSON.stringify(record);
  const nearMissing = local.near === 'selected' && !names.includes(local.nearPlayer ?? '');
  const canSave = changed && !hasError && !nearMissing;

  const scoreSection = useRef<HTMLElement>(null);
  const comparison = useMemo(() => canSave
    ? computeRound(records.map((h,i) => i === holeIndex ? local : h), names, rates, multMode, underParDouble)
    : null, [canSave, records, holeIndex, local, names, rates, multMode, underParDouble]);
  const setRaw = (i: number, raw: string | null) => {
    setTouched(true);
    setRaws(prev => prev.map((s,j) => i === j ? raw ?? '' : s));
    setLocal(setScore(local, i, raw === null ? 'E' : strokeOrNull(raw)));
  };

  const resetToOriginal = () => {
    setLocal(clone(record));
    setRaws(record.strokes.map(s => (s === null ? '' : String(s))));
    setTouched(false);
  };

  const changePar = (par: Par) => {
    setTouched(true);
    // 파3 → 다른 파: 니어 반드시 해제
    setLocal(changeHolePar(local, par));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={`${record.hole}번 홀 상세·정정`}>
      <div className="absolute inset-0 bg-turf-900/50" onClick={onClose} />
      <div className="animate-slide-up relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-ivory-100 pb-[max(env(safe-area-inset-bottom),16px)] shadow-pop">
        <div className="sticky top-0 z-10 border-b border-turf-900/10 bg-ivory-100 px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-black text-turf-800">{record.hole}번 홀 상세·정정</h2>
              <p className="text-xs font-semibold text-clay-600">
                이 홀 {multMode === 'current' && (hasError || nearMissing) ? '배수 확인 전' : `${multiplier}배`}{isFirstHole && multMode === 'next' ? ' · 첫 홀 고정' : ''} · {touched ? '변경 저장 전' : '상세 보기'}
              </p>
            </div>
            <button type="button" className="ml-auto mr-2 min-h-11 shrink-0 rounded-xl bg-turf-600 px-3 text-sm font-bold text-white"
              onClick={() => scoreSection.current?.scrollIntoView({block: 'start'})}>타수 수정</button>
            <button type="button" onClick={onClose} className="min-h-11 shrink-0 rounded-xl border-2 border-turf-900/15 bg-white px-4 text-sm font-bold text-turf-800">
              닫기
            </button>
          </div>
        </div>

        <div className="space-y-3 px-4 py-3">
          {/* 정산 근거 미리보기 (임시값 기준) */}
          <section className="overflow-x-auto rounded-2xl border border-turf-900/10 bg-ivory-50 p-3 shadow-card">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-turf-800">
                정산 근거 {touched && <span className="text-xs font-bold text-clay-600">· 수정 중 (미저장)</span>}
              </h3>
              {touched && (
                <button
                  type="button"
                  onClick={resetToOriginal}
                  className="min-h-11 rounded-lg border border-turf-900/15 bg-white px-3 text-xs font-bold text-turf-700"
                >
                  원래대로
                </button>
              )}
            </div>
            {(hasError || nearMissing) ? <p className="mt-2 text-sm text-turf-700">타수와 니어리스트 선택을 마치면 정산 결과가 표시됩니다.</p> : <>
            {local.par === 3 && <p className="mt-1 text-xs font-bold text-turf-700">
              {local.near === 'selected' ? '니어리스트 · ' + (names.indexOf(local.nearPlayer ?? '') + 1) + '번 ' + local.nearPlayer : '니어리스트 없음'}{local.near === 'selected' && rates.near === 0 && ' · 지급액 0원'}
            </p>}
            {useCards ? (
              <ul className="mt-2 space-y-2" aria-label="참가자별 정산 근거">
                {preview.perPlayer.map(p => (
                  <li key={p.name} className="min-w-0 rounded-xl border border-turf-900/15 bg-white p-2.5 text-xs text-turf-800">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <strong className="break-all text-sm">{p.name}</strong>
                      <span className="font-semibold tabular-nums">
                        {scoreInfo(local.par,p.strokes)?.full} · 실제 {p.strokes}타 · 계산용 {p.calcStroke}타
                      </span>
                    </div>
                    <dl className="mt-1.5 space-y-1 tabular-nums">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <dt>기본액</dt>
                        <dd className="font-mono">{formatWon(p.base)}원</dd>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <dt>보너스</dt>
                        <dd className="font-mono">{formatWon(p.bonusNet)}원</dd>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-1 border-t border-turf-900/15 pt-1">
                        <dt className="font-bold">순액</dt>
                        <dd><PlayerAmount net={p.net} /></dd>
                      </div>
                    </dl>
                  </li>
                ))}
              </ul>
            ) : (
              <table className="mt-1.5 w-full min-w-[max(100%,20rem)] border-collapse text-xs">
                <thead>
                  <tr className="text-turf-700">
                    <th className="px-1.5 py-1 text-left font-bold">사람</th>
                    <th className="px-1.5 py-1 text-center font-bold">타수</th>
                    <th className="px-1.5 py-1 text-center font-bold">계산용</th>
                    <th className="px-1.5 py-1 text-right font-bold">기본액</th>
                    <th className="px-1.5 py-1 text-right font-bold">보너스</th>
                    <th className="px-1.5 py-1 text-right font-bold">순액</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.perPlayer.map((p, i) => (
                    <tr key={i} className="border-t border-turf-900/[0.08]">
                      <td className="px-1.5 py-1.5 font-bold break-all">{p.name}<span className="block break-keep text-[11px] font-semibold text-turf-700">{scoreInfo(local.par,p.strokes)?.title}</span></td>
                      <td className="px-1.5 py-1.5 text-center font-mono">{p.strokes ?? '—'}</td>
                      <td className="px-1.5 py-1.5 text-center font-mono">
                        {p.calcStroke}

                      </td>
                      <td className="px-1.5 py-1.5 text-right font-mono">{formatWon(p.base)}</td>
                      <td className="px-1.5 py-1.5 text-right font-mono">
                        {p.bonusNet === 0 ? '0' : formatWon(p.bonusNet)}
                      </td>
                      <td className="px-1.5 py-1.5 text-right">
                        <PlayerAmount net={p.net} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {preview.perPlayer.some(p => p.bonuses.length > 0) && (
              <div className="mt-1.5 space-y-0.5 text-xs text-turf-700">
                {preview.perPlayer.flatMap((p, i) =>
                  p.bonuses.filter(b => b.dir === 'out').map((b, j) => (
                    <p key={`${i}-${j}`}>
                      {b.kind === '니어' ? '니어리스트' : '버디'} 보너스 · {b.dir === 'in' ? `${b.counterparty} → ${p.name}` : `${p.name} → ${b.counterparty}`}{' '}
                      {formatWon(b.amount)}원
                    </p>
                  ))
                )}
              </div>
            )}
            <p className="mt-1.5 rounded-lg bg-turf-500/10 px-2 py-1 text-xs font-semibold text-turf-700">
              이 홀 적용 배수 {multiplier}배
              {multMode === 'current' ? preview.nextReasons.length > 0 && ` (${preview.nextReasons.join(' / ')})` : lastHole ? ' · 마지막 홀' : (
                <>
                  {' · 다음 홀 배수 '}{preview.nextMultiplier}배
                  {preview.nextReasons.length > 0 && ` (${preview.nextReasons.join(' / ')})`}
                </>
              )}
            </p>
            </>}
          </section>

          {/* 파 정정 */}
          <section className="rounded-2xl border border-turf-900/10 bg-ivory-50 p-3 shadow-card">
            <h3 className="text-sm font-bold text-turf-800">파</h3>
            <div className="mt-2">
              <ParPicker value={local.par} onChange={changePar} />
            </div>
            <p className="mt-1 text-xs text-turf-700">E는 변경한 파에 맞춰집니다. 직접 적은 타수는 유지되며 파3을 벗어나면 니어리스트 선택이 해제됩니다.</p>
          </section>

          {local.par === 3 && <NearestPicker names={names} amount={rates.near} selected={nearMissing ? null : local.nearPlayer}
            onPick={name => {
              setTouched(true);
              setLocal({ ...local, near: name === undefined ? 'none' : 'selected', nearPlayer: name });
            }} />}

          {/* 타수 정정 (원문 기반) */}
          <section ref={scoreSection} className="rounded-2xl border border-turf-900/10 bg-ivory-50 p-3 shadow-card">
            <h3 className="text-sm font-bold text-turf-800">타수</h3>
            <div className="mt-2 space-y-2">
              {names.map((name, i) => (
                <StrokeField key={name + i} name={name} multMode={multMode} underParDouble={underParDouble} lastHole={lastHole} even={local.autoPar?.[i]} resetEven={() => setRaw(i, null)}
                  raw={local.autoPar?.[i] ? String(local.par) : raws[i]} par={local.par} onChange={raw => setRaw(i, raw)} />
              ))}
            </div>
          </section>

          {comparison && <ChangeSummary multMode={multMode} totalHoles={totalHoles} names={names} hole={record.hole} before={before} after={comparison} />}
          {/* 저장/취소 */}
          <div className="sticky bottom-0 -mx-4 border-t border-turf-900/10 bg-ivory-100 px-4 pb-1 pt-3">
            {hasError && (
              <p className="mb-2 rounded-lg bg-clay-500/10 px-2.5 py-1.5 text-xs font-semibold text-clay-600" role="alert">
                1~20 사이의 정수만 저장할 수 있습니다. 잘못된 칸:{' '}
                {names.filter((_, i) => badIndexes[i]).join(', ')}
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-11 flex-1 rounded-2xl border-2 border-turf-900/15 bg-white font-bold text-turf-800"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => canSave && onApply(local)}
                disabled={!canSave}
                className={cn(
                  'min-h-11 flex-1 rounded-2xl font-black shadow-pop transition-transform active:scale-[0.98]',
                  canSave ? 'bg-turf-600 text-ivory-50' : 'bg-turf-900/20 text-turf-900/40'
                )}
              >
                변경 저장
              </button>
            </div>
            <p className="mt-1.5 text-center text-xs text-turf-700">
              {canSave ? '타수 아래에서 누적액 변화를 확인할 수 있습니다.' : '변경 저장 전에는 원래 기록이 유지됩니다.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function clone(rec: HoleRecord): HoleRecord {
  return { ...rec, strokes: [...rec.strokes] };
}


export function ChangeSummary({ multMode, names, hole, totalHoles, before, after, close, saveStatus }: {
  saveStatus?: 'pending' | 'saved' | 'error';
  multMode: MultiplierMode; names: string[]; hole: number; totalHoles: number; before: RoundComputation; after: RoundComputation; close?: () => void;
}) {
  const panel = useRef<HTMLElement>(null);
  const saved = Boolean(close);
  useEffect(() => {
    if (saved) panel.current?.scrollIntoView({block: 'center'});
  }, [saved, before]);
  const shifts = after.results.flatMap((r,i) => r.multiplier === before.results[i].multiplier ? []
    : [r.hole + '홀 ' + before.results[i].multiplier + '배 → ' + r.multiplier + '배']);
  // 정정한 홀이 가장 최근 기록이면 그 다음 홀은 아직 결과 배열에 없다.
  const savedCount = after.results.length;
  if (multMode === 'next' && savedCount > 0 && savedCount < totalHoles) {
    const was = before.results[savedCount - 1].nextMultiplier;
    const next = after.results[savedCount - 1].nextMultiplier;
    if (was !== next) shifts.push(`입력 중인 ${savedCount + 1}홀 ${was}배 → ${next}배`);
  }
  const large = after.totals.some((now, i) => {
    const was = before.totals[i];
    return Math.max(Math.abs(was), Math.abs(now), Math.abs(now - was)) >= 1_000_000;
  });
  return (
    <section ref={panel} aria-label="정정 전후 비교" className="rounded-2xl border border-turf-600/25 bg-white p-3 text-turf-900 shadow-card">
      <div className="flex items-center justify-between">
        <h3 aria-live="polite" className={cn('text-sm font-bold', saveStatus === 'error' ? 'text-clay-600' : 'text-turf-800')}>
          {hole}번 홀 {!saved ? '정정 미리보기' : saveStatus === 'error' ? '정정 반영 · 기기 미보관' : saveStatus === 'saved' ? '정정 저장 완료' : '정정 저장 중'}
        </h3>
        {close && <button type="button" onClick={close} className="min-h-9 rounded-lg bg-turf-500/10 px-3 text-xs font-bold text-turf-700">비교 닫기</button>}
      </div>
      <p className="my-2 rounded-lg bg-lime-400/20 px-2 py-1.5 text-xs font-bold text-turf-800">
        {shifts.length ? shifts.join(' · ') : '배수 변화 없음'}
      </p>
      <p className="mb-2 text-xs font-semibold text-turf-700">전체 누적 순액 (원) · 핸디캡 적용 전<br />+ 받을 돈 / − 낼 돈</p>
      {!large && <div className="change-grid pb-1 text-xs text-turf-700">
        <span>참가자</span><span>정정 전</span><span>정정 후</span><span>증감</span>
      </div>}
      {names.map((name,i) => {
        const was = before.totals[i], next = after.totals[i], diff = next - was;
        return <div key={name} className={cn('border-t border-turf-900/10 py-2 text-xs',large ? 'flex flex-col gap-1' : 'change-grid')}>
          <strong className="break-all">{name}</strong>
          <span>{large && '정정 전 '}{formatWon(was)}</span>
          <strong>{large && '정정 후 '}{formatWon(next)}</strong>
          <strong className={diff < 0 ? 'text-clay-600' : 'text-turf-700'}>{large && '증감 '}{formatWon(diff)}</strong>
        </div>;
      })}
    </section>
  );
}
