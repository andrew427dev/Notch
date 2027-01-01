import { changeHolePar, LEGACY_RATES, MIN_PLAYERS, MAX_PLAYERS, isRate, type Rates, type MultiplierMode, isValidStroke, type HoleRecord, type Par } from '@/lib/scoring';
export interface RoundState {
  version: 1 | 2; rates: Rates; handicapApplied?: boolean; startedAt: number; savedAt: number; names: string[];
  par: Par; totalHoles: number; multMode?: MultiplierMode;
  /** 버디 이상이면 모두 배판. 없으면 0.6.1 이하에서 시작한 경기이므로 정확히 1타 적을 때만 배판이다. */
  underParDouble?: boolean;
  draft: HoleRecord; holes: HoleRecord[];
}

// 홀셈에서 이어받은 저장 형식이다. 이름을 바꾸면 저장된 경기를 읽지 못한다.
const KEY = 'holsem.round.v1';
let seen: string | null | undefined;
let initial: RoundState | null;
let broken = false;

export function loadRound() {
  initial = null;
  broken = false;
  try { seen = localStorage.getItem(KEY); }
  catch { seen = undefined; return 'offline' as const; }
  if (seen === null) return null;
  try {
    const p: RoundState = JSON.parse(seen);
    const { names, holes, totalHoles: n, draft } = p;
    const valid = (h: HoleRecord, pending = false) =>
      h && [3,4,5,6].includes(h.par) && Array.isArray(h.strokes) &&
      h.strokes.length === names.length &&
      (h.autoPar === undefined || (Array.isArray(h.autoPar) && h.autoPar.length === names.length &&
        h.autoPar.every((auto,i) => typeof auto === 'boolean' && (!auto || h.strokes[i] === h.par)))) &&
      h.strokes.every(x => (pending && x === null) || isValidStroke(x)) &&
      (h.near === 'none' || (h.near === 'selected' && h.par === 3 &&
        ((pending && !h.nearPlayer) || names.includes(h.nearPlayer ?? ''))));
    if ((p.version !== 1 && p.version !== 2) || ![3,4,5,6].includes(p.par) || !Number.isInteger(n) || n < 1 || n > 18 ||
        !Array.isArray(names) || names.length < MIN_PLAYERS || names.length > MAX_PLAYERS ||
        names.some(s => typeof s !== 'string' || !s.trim()) || new Set(names.map(s=>s.trim())).size !== names.length ||
        !Array.isArray(holes) || holes.length > n || !holes.every(h => valid(h)) || !valid(draft,true))
      throw Error();
    if (p.version === 1 && p.rates === undefined) {
      p.rates = { ...LEGACY_RATES };
      if (draft.strokes.every(x => x === null)) {
        draft.strokes = names.map(() => draft.par);
        draft.autoPar = names.map(() => true);
      }
    }
    if (!p.rates || !isRate(p.rates.unit) || !isRate(p.rates.birdie) || !isRate(p.rates.near)) throw Error();
    if (p.rates.handicap !== undefined && !isRate(p.rates.handicap)) throw Error();
    if (p.handicapApplied !== undefined && typeof p.handicapApplied !== 'boolean') throw Error();
    if (p.underParDouble !== undefined && typeof p.underParDouble !== 'boolean') throw Error();
    if (p.handicapApplied && (holes.length !== n || p.rates.handicap === 0)) throw Error();
    p.version = 2;
    if (p.multMode !== 'next' && p.multMode !== 'current') p.multMode = 'next';
    holes.forEach((h,i) => h.hole = i+1);
    draft.hole = holes.length+1;
    // Legacy records may retain a player even when the bonus was explicitly cleared.
    for (const h of [...holes, draft]) {
      if (h.near === 'none') delete h.nearPlayer;
    }
    return initial = p;
  } catch { broken = true; return 'broken' as const; }
}

export function stale() {
  try { return localStorage.getItem(KEY) !== (seen ?? null); }
  catch { return false; }
}

type SaveResult = 'ok' | 'stale' | 'broken' | 'offline';
let singleTab = false;
export function singleTabOnly(): boolean { return singleTab; }

// Web Locks를 못 쓰는 브라우저에서 같은 저장소의 readwrite 트랜잭션으로 순서를 정한다.
// 경기 자료는 기존 localStorage에만 둔다. 잠금용 DB에 참가자나 점수를 복제하지 않는다.
function withDatabaseLock(write: () => SaveResult): Promise<SaveResult> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(KEY + '.queue', 1);
    let pending = true;
    let connection: IDBDatabase | undefined;
    const stop = () => {
      if (!pending) return;
      pending = false;
      clearTimeout(timer);
      connection?.close();
      reject();
    };
    // 잠금 대기가 끝난 뒤 이전 요청이 늦게 실행되지 않도록 차단한다.
    const timer = setTimeout(stop, 3000);
    open.onblocked = open.onerror = stop;
    open.onupgradeneeded = () => { open.result.createObjectStore('queue'); };
    open.onsuccess = () => {
      connection = open.result;
      if (!pending) { connection.close(); return; }
      try {
        const tx = connection.transaction('queue', 'readwrite');
        tx.onabort = stop;
        const marker = tx.objectStore('queue').get(0);
        marker.onsuccess = () => {
          if (!pending) return;
          pending = false;
          clearTimeout(timer);
          // 이 이벤트가 끝날 때까지 다른 탭의 readwrite는 대기한다.
          resolve(write());
        };
        connection.close();
      } catch { stop(); }
    };
  });
}

async function persist(s: RoundState | null): Promise<SaveResult> {
  const write = (): SaveResult => {
    try {
      // 읽기 실패 뒤에는 빈 저장소에만 새로 쓸 수 있다. 미확인 경기는 삭제하지 않는다.
      const expected = seen ?? null;
      if (localStorage.getItem(KEY) !== expected) return 'stale';
      if (s && broken) return 'broken';
      if (s && s === initial) return 'ok';
      const json = s ? JSON.stringify({ ...s, savedAt: Date.now() }) : null;
      if (localStorage.getItem(KEY) !== expected) return 'stale';
      if (json === null) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, json);
      const stored = localStorage.getItem(KEY);
      if (stored !== json) return stored === expected ? 'offline' : 'stale';
      seen = json;
      if (!s) { broken = false; initial = null; }
      return 'ok';
    } catch { return 'offline'; }
  };
  singleTab = false;
  try { if (navigator.locks) return await navigator.locks.request(KEY, write); }
  catch { /* 잠금 API의 권한이 없으면 대체 잠금을 시도한다. */ }
  try { if (typeof indexedDB !== 'undefined') return await withDatabaseLock(write); }
  catch { /* 저장소 접근이 제한된 환경 */ }
  singleTab = true;
  return write();
}

// 저장 요청과 초기화를 같은 순서로 처리한다. 잠금 획득 방식이 달라져도 순서를 보존한다.
let queue: Promise<SaveResult> = Promise.resolve('ok');
export function saveRound(s: RoundState | null): Promise<SaveResult> {
  const result = queue.then(() => persist(s));
  queue = result;
  return result;
}

export const clearRound = () => saveRound(null);
export function makeInitialDraft(hole: number, par: Par, playerCount: number): HoleRecord {
  return { hole, par, near: 'none', strokes: Array(playerCount).fill(par), autoPar: Array(playerCount).fill(true) };
}
export function withPar(draft: HoleRecord, par: Par): HoleRecord {
  return changeHolePar(draft, par);
}
