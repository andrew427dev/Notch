import { useCallback, useEffect, useLayoutEffect, useRef, useMemo, useState } from 'react';
import { LEGACY_HANDICAP_RATE, computeNextMultiplier, computeRound, isCompleteHole, type HoleRecord, type Multiplier } from '@/lib/scoring';
import { stale, singleTabOnly, loadRound, saveRound, clearRound, makeInitialDraft, withPar, type RoundState } from '@/lib/storage';
import { SetupScreen, type SetupValues } from '@/components/SetupScreen';
import { HoleInput } from '@/components/HoleInput';
import { RoundScreen } from '@/components/RoundScreen';
import { HoleEditSheet, ChangeSummary } from '@/components/HoleEditSheet';
import { RulesSheet } from '@/components/RulesSheet';
import { NotchMark } from '@/components/Glyphs';

type Phase = 'setup' | 'round';

// All round dialogs share the same focus boundary and restore the opener on exit.
function useRoundDialog(kind: string, dismiss: () => void) {
  useLayoutEffect(() => {
    if (!kind) return;
    const panel = document.querySelector<HTMLElement>('#root [role="dialog"]');
    if (!panel) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const siblings = Array.from(panel.parentElement!.children).filter(
      (el): el is HTMLElement => el !== panel && el instanceof HTMLElement && !el.inert
    );
    const focusable = () => Array.from(panel.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), a[href], [tabindex="0"]'
    )).filter(el => el.getClientRects().length);
    const focusFirst = () => (focusable()[0] || panel).focus({preventScroll:true});
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        dismiss();
      }
      if (e.key !== 'Tab') return;
      const items = focusable();
      const pos = items.indexOf(document.activeElement as HTMLElement);
      if (pos < 0 || (e.shiftKey ? pos === 0 : pos === items.length-1)) {
        e.preventDefault();
        (items[e.shiftKey ? items.length-1 : 0] || panel).focus();
      }
    };
    const contain = (e: FocusEvent) => {
      if (e.target instanceof Node && !panel.contains(e.target)) focusFirst();
    };
    panel.tabIndex = -1;
    siblings.forEach(el => el.inert = true);
    focusFirst();
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('focusin', contain, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('focusin', contain, true);
      siblings.forEach(el => el.inert = false);
      if (opener?.isConnected) opener.focus({preventScroll:true});
    };
  }, [kind, dismiss]);
}

export default function App() {
  const [phase, setPhase] = useState<Phase>('setup');
  const [state, setState] = useState<RoundState | null>(null);
  const [editingHoleIndex, setEditingHoleIndex] = useState<number | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [storageWarning, setStorageWarning] = useState(false);
  const [stored, setStored] = useState<RoundState | null>(null);
  const [singleTab, setSingleTab] = useState(false);
  const [retry, setRetry] = useState(0);
  const [saveLocked, setSaveLocked] = useState(false);
  const unlocking = useRef<number | null>(null);
  const clickPoint = useRef<{ x: number; y: number } | null>(null);
  const resetting = useRef(false);
  const [resetError, setResetError] = useState(false);
  const closeDialog = useCallback(() => {
    if (resetting.current) return;
    setConfirmReset(false);
    setResetError(false);
    setEditingHoleIndex(null);
    setShowRules(false);
  }, []);

  const [revision, setRevision] = useState<{hole: number; before: ReturnType<typeof computeRound>} | null>(null);
  const [blocked, block] = useState('');
  useRoundDialog(blocked ? '' : confirmReset ? 'reset' : showRules ? 'rules' :
    editingHoleIndex !== null ? 'edit' : '', closeDialog);
  const saveStatus = storageWarning ? 'error' : stored === state ? 'saved' : 'pending';
  useEffect(() => {
    const data = loadRound();
    if (data === 'broken') block('broken');
    else if (data === 'offline') setStorageWarning(true);
    else if (data) { setStored(data); setState(data); setPhase('round'); }
    const check = () => { if (stale()) block('stale'); };
    window.addEventListener('storage', check);
    window.addEventListener('pageshow', check);
    return () => {
      if (unlocking.current !== null) window.clearTimeout(unlocking.current);
      window.removeEventListener('storage', check);
      window.removeEventListener('pageshow', check);
    };
  }, []);
  useEffect(() => {
    if (!state || blocked) return;
    let active = true;
    saveRound(state).then(r => {
      if (!active || resetting.current) return;
      setSingleTab(singleTabOnly());
      if (r === 'stale' || r === 'broken') block(r);
      else {
        setStorageWarning(r !== 'ok');
        if (r === 'ok') setStored(state);
      }
    });
    return () => { active = false; };
  }, [state, blocked, retry]);

  const startRound = (v: SetupValues) => {
    setStored(null);
    setState({
      version: 2,
      rates: v.rates,
      startedAt: Date.now(),
      savedAt: Date.now(),
      names: v.names,
      par: v.par,
      totalHoles: v.totalHoles,
      multMode: v.multMode,
      underParDouble: true,
      draft: makeInitialDraft(1, v.par, v.playerCount),
      holes: [],
    });
    setPhase('round');
    document.getElementById('root')?.scrollTo(0, 0);
  };

  // 전체 재계산: 저장된 홀만으로 첫 홀부터 순서대로
  const computed = useMemo(() => {
    if (!state) return null;
    return computeRound(state.holes, state.names, state.rates, state.multMode ?? 'next', state.underParDouble);
  }, [state]);
  const multMode = state?.multMode ?? 'next';
  const underParDouble = state?.underParDouble ?? false;

  const roundDone = !!state && state.holes.length >= state.totalHoles;
  const nextHoleNumber = roundDone ? null : (state?.holes.length ?? 0) + 1;

  // 입력 중인 홀에 적용될 배수와 이유. '조건이 나온 홀' 설정에서는 입력 중인 타수로 바로 정해진다.
  // 이때 빠지거나 잘못된 타수가 있으면 배수가 아직 정해지지 않은 것이므로 null로 둔다.
  const nextMult: { multiplier: Multiplier | null; reasons: string[] } = state && multMode === 'current'
    ? isCompleteHole(state.draft, state.names) ? computeNextMultiplier(state.draft, state.names, underParDouble) : { multiplier: null, reasons: [] }
    : computed?.results.length
      ? { multiplier: computed.results[computed.results.length - 1].nextMultiplier, reasons: computed.results[computed.results.length - 1].nextReasons }
      : { multiplier: 1, reasons: [] };

  const patch = useCallback((p: Partial<RoundState>) => {
    setState(s => (s ? { ...s, ...p } : s));
  }, []);

  const saveHole = () => {
    if (!state || roundDone || unlocking.current !== null || resetting.current) return;
    if (state.draft.near === 'selected' && !state.names.includes(state.draft.nearPlayer ?? '')) return;
    if (!state.draft.strokes.every(s => s !== null && Number.isInteger(s) && s >= 1 && s <= 20)) return;
    // Lock immediately, before React mounts an already valid all-E next hole.
    // 저장 버튼이 같은 자리에 남으므로, 무심코 한 번 더 누른 것이 다음 홀로 저장되지 않게 충분히 잠근다.
    setSaveLocked(true);
    unlocking.current = window.setTimeout(() => {
      unlocking.current = null;
      setSaveLocked(false);
    }, 1200);
    document.getElementById('root')?.scrollTo(0, 0);
    const saved: HoleRecord = { ...state.draft, hole: state.holes.length + 1 };
    const holes = [...state.holes, saved];
    setRevision(null);
    patch({ holes, draft: makeInitialDraft(holes.length + 1, state.par, state.names.length) });
  };

  const applyHoleEdit = (rec: HoleRecord) => {
    if (!state || editingHoleIndex === null) return;
    if (rec.near === 'selected' && !state.names.includes(rec.nearPlayer ?? '')) return;
    if (!computed) return;
    const cleaned = withPar(rec, rec.par);
    setRevision({hole: rec.hole, before: computed});
    patch({ holes: state.holes.map((h, i) => (i === editingHoleIndex ? cleaned : h)) });
    setEditingHoleIndex(null);
  };

  const doReset = async () => {
    if (resetting.current) return;
    resetting.current = true;
    const r = await clearRound();
    resetting.current = false;
    if (r === 'stale') return block(r);
    if (r !== 'ok') {
      if (blocked) alert('저장된 기록을 삭제할 수 없습니다.');
      else { setResetError(true); setStorageWarning(true); }
      return;
    }
    if (unlocking.current !== null) window.clearTimeout(unlocking.current);
    unlocking.current = null;
    setSaveLocked(false);
    setSingleTab(false);
    setResetError(false);
    setStored(null);
    setStorageWarning(false);
    block('');
    setState(null);
    setRevision(null);
    setEditingHoleIndex(null);
    setConfirmReset(false);
    setPhase('setup');
    document.getElementById('root')?.scrollTo(0, 0);
  };

  if (blocked) return <main role="alert" className="mx-auto max-w-md space-y-5 p-6">
    <h1 className="text-xl font-bold">Notch · 저장 중지</h1>
    <p>{blocked === 'broken' ? '저장된 경기 기록이 올바르지 않아 계산과 덮어쓰기를 중단했습니다.' :
      '저장된 기록과 이 화면의 기록이 다릅니다. 최신 기록을 불러오면 이 탭에서 저장하지 않은 입력은 사라집니다.'}</p>
    <button className="block rounded-xl bg-turf-700 p-3 text-white" onClick={() => location.reload()}>최신 기록 불러오기</button>
    {blocked === 'broken' && <button className="p-3 text-clay-600" onClick={() => {
      if (confirm('손상된 경기 기록을 삭제할까요? 되돌릴 수 없습니다.')) void doReset();
    }}>손상된 기록 초기화</button>}
  </main>;

  if (phase === 'setup' || !state || !computed) {
    return <>
      {storageWarning && <p role="alert" className="bg-clay-600 p-3 text-center text-sm font-bold text-white">
        저장된 기록을 읽지 못했습니다. 시작 전 저장 권한을 확인하고 <button className="underline" onClick={() => location.reload()}>다시 열기</button>
      </p>}
      <SetupScreen onStart={startRound} />
    </>;
  }

  return (
    <div className="min-h-full bg-ivory-100 pb-6" onClickCapture={e => {
      // Save locks synchronously after capture. Ignore only its own double-click after scrolling.
      if (unlocking.current === null) {
        clickPoint.current = e.detail ? { x: e.clientX, y: e.clientY } : null;
        return;
      }
      const p = clickPoint.current;
      if (p && e.detail > 1 && Math.hypot(e.clientX - p.x, e.clientY - p.y) <= 5) {
        e.preventDefault();
        e.stopPropagation();
      } else {
        clickPoint.current = null;
      }
    }}>
      <header className="sticky top-0 z-40 border-b border-turf-900/10 bg-ivory-50/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-md items-center justify-between px-4 py-2.5">
          <h1 className="flex items-center gap-1.5 text-lg font-black text-turf-800">
            <NotchMark className="h-6 w-6" />
            Notch
          </h1>
          <div className="flex items-center gap-2 text-xs font-bold text-turf-900/75">
            <span>
              {state.holes.length}/{state.totalHoles}홀
              {storageWarning && <strong className="ml-1 text-clay-600">미보관</strong>}
            </span>
            <button type="button" onClick={() => setShowRules(true)} className="min-h-9 rounded-lg bg-turf-500/[0.12] px-3 text-xs font-bold text-turf-700">
              규칙
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md space-y-4 px-4 py-4">
        {storageWarning && <div role="alert" className="rounded-xl bg-clay-600 p-3 text-sm font-bold text-white">
          이 기기에 보관하지 못했습니다. 새로고침하면 변경 내용이 사라집니다.
          <button className="ml-2 min-h-11 underline" onClick={() => setRetry(n => n+1)}>저장 재시도</button>
        </div>}
        {singleTab && <p role="status" className="rounded-xl bg-white p-3 text-sm font-bold text-clay-600">
          여러 탭의 동시 저장을 보호할 수 없습니다. 한 탭에서만 기록하세요.
        </p>}
        {!roundDone ? (
          <HoleInput
            key={state.draft.hole}
            lastHole={state.draft.hole === state.totalHoles}
            saveLocked={saveLocked}
            rates={state.rates}
            multMode={multMode}
            underParDouble={underParDouble}
            draft={state.draft}
            names={state.names}
            multiplier={nextMult.multiplier}
            multiplierReason={nextMult.reasons}
            onDraftChange={d => patch({ draft: { ...d, hole: state.holes.length + 1 } })}
            onSave={saveHole}
          />
        ) : (
          <p className="rounded-2xl bg-lime-400/20 px-4 py-3 text-center text-sm font-bold text-turf-800">
            {state.totalHoles}홀 완료 · 점수표에서 타수를 정정할 수 있어요.
          </p>
        )}

        <RoundScreen
          handicapRate={state.rates.handicap ?? LEGACY_HANDICAP_RATE}
          handicapApplied={state.handicapApplied === true}
          saveLocked={saveLocked}
          onHandicap={apply => {
            if (roundDone && !resetting.current) patch({ handicapApplied: apply });
          }}
          saveStatus={saveStatus}
          records={state.holes}
          revision={revision && <ChangeSummary multMode={multMode} saveStatus={saveStatus} totalHoles={state.totalHoles} key={revision.hole} hole={revision.hole} names={state.names}
            before={revision.before} after={computed} close={() => setRevision(null)} />}
          results={computed.results}
          totals={computed.totals}
          names={state.names}
          multMode={multMode}
          nextMultiplier={nextMult.multiplier}
          nextReasons={nextMult.reasons}
          nextHoleNumber={nextHoleNumber}
          onOpenHole={i => setEditingHoleIndex(i)}
          onRules={() => setShowRules(true)}
          onReset={() => setConfirmReset(true)}
        />
      </main>

      {editingHoleIndex !== null && state.holes[editingHoleIndex] && (
        <HoleEditSheet
          totalHoles={state.totalHoles}
          rates={state.rates}
          multMode={multMode}
          underParDouble={underParDouble}
          records={state.holes}
          before={computed}
          holeIndex={editingHoleIndex}
          record={state.holes[editingHoleIndex]}
          names={state.names}
          multiplier={computed.results[editingHoleIndex].multiplier}
          isFirstHole={editingHoleIndex === 0}
          onApply={applyHoleEdit}
          onClose={() => setEditingHoleIndex(null)}
        />
      )}

      {showRules && <RulesSheet rates={state.rates} multMode={multMode} underParDouble={underParDouble} onClose={() => setShowRules(false)} />}

      {confirmReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6" role="dialog" aria-modal="true" aria-labelledby="reset-title">
          <div className="absolute inset-0 bg-turf-900/50" onClick={closeDialog} />
          <div className="animate-pop-in relative w-full max-w-xs rounded-2xl bg-ivory-50 p-5 shadow-pop">
            <h2 id="reset-title" className="text-base font-black text-turf-800">전체 초기화할까요?</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-turf-900/70">
              저장된 라운드가 기기에서 지워지고 처음 화면으로 돌아갑니다. 되돌릴 수 없습니다.
            </p>
            {resetError && <p role="alert" className="mt-2 text-sm font-bold text-clay-600">
              삭제를 확인할 수 없어 초기화를 중단했습니다. 저장 권한을 확인하세요.
            </p>}
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={closeDialog}
                className="min-h-12 flex-1 rounded-xl border-2 border-turf-900/15 bg-white font-bold text-turf-800"
              >
                취소
              </button>
              <button type="button" onClick={doReset} className="min-h-12 flex-1 rounded-xl bg-clay-600 font-bold text-ivory-50">
                초기화
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
