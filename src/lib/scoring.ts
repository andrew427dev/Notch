/**
 * Notch — 스트로크 정산 계산 엔진.
 * 화면(UI)과 분리된 순수 함수. 금액은 모두 원(정수) 단위.
 */

export const UNIT = 1_000;
/** 새 경기의 버디 보너스 기본값 */
export const BIRDIE_BONUS = 0;
export const NEAR_BONUS = 5_000;
export type Rates = { unit: number; birdie: number; near: number; handicap?: number };
/** 새 경기의 경기 후 핸디캡 기본값 */
export const HANDICAP_RATE = 1_000;
/** 핸디캡 금액이 저장되지 않은 옛 경기의 금액. 이미 정산한 결과가 바뀌지 않도록 그대로 둔다. */
export const LEGACY_HANDICAP_RATE = 500;
export const DEFAULT_RATES: Rates = { unit: UNIT, birdie: BIRDIE_BONUS, near: NEAR_BONUS };
/** 금액이 저장되지 않은 가장 오래된 경기의 금액. 새 기본값을 따라가지 않는다. */
export const LEGACY_RATES: Rates = { unit: 1_000, birdie: 5_000, near: 5_000 };
export const MAX_RATE = 9_999_999;
export function isRate(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= MAX_RATE;
}
export function parseRate(raw: string): number | null {
  const s = raw.trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(s)) return null;
  const n = Number(s.replace(/,/g, ''));
  return isRate(n) ? n : null;
}
export const MAX_MULTIPLIER = 2;

export type Par = 3 | 4 | 5 | 6;
export type Multiplier = 1 | 2;
export type NearStatus = 'none' | 'selected';

/** 배판 적용 시점: 'next' = 조건이 나온 홀의 다음 홀, 'current' = 조건이 나온 그 홀 즉시 */
export type MultiplierMode = 'next' | 'current';

/** 파별 배판 기준 (이 이상이면 2배 조건) */
export const OVER_LIMIT: Record<Par, number> = { 3: 5, 4: 7, 5: 8, 6: 9 };

/**
 * 적게 친 타수가 배판 조건인지. 새 규칙(underParDouble)은 버디 이상이면 모두,
 * 0.6.1 이하에서 시작한 경기의 예전 규칙은 파보다 정확히 1타 적을 때만이다.
 */
export function doublesUnderPar(par: Par, strokes: number, underParDouble: boolean): boolean {
  return underParDouble ? strokes < par : strokes === par - 1;
}

/** 한 홀의 확정 데이터 */
export interface HoleRecord {
  hole: number; // 1부터 시작
  par: Par;
  near: NearStatus; // 파3에서만 'selected' 가능
  nearPlayer?: string;
  strokes: (number | null)[]; // 실제 타수. 입력 오류만 null
  autoPar?: boolean[]; // E로 둔 칸만 파 변경을 따라간다.
}

/** 실제 타수를 기준으로 한다. 정산용 버디 보정은 스코어 이름을 바꾸지 않는다. */
export function scoreInfo(par: Par, strokes: number | null) {
  if (strokes === null || !isValidStroke(strokes)) return null;
  const d = strokes - par;
  const diff = d === 0 ? 'E' : d > 0 ? '+' + d : '−' + -d;
  const label = d === -4 ? '콘도르' : d === -3 ? '알바트로스' : d === -2 ? '이글' :
    d === -1 ? '버디' : d === 0 ? '파' : d === 1 ? '보기' : d === 2 ? '더블 보기' :
    d === 3 ? '트리플 보기' : d === 4 ? '쿼드러플 보기' : d + '오버파';
  const title = strokes === 1 ? '홀인원' : strokes === par * 2 ? '더블 파' : label;
  // 이름이 있는 차이(−4~+4)만 함께 적는다. 파6 홀인원(−5)에는 따로 부르는 이름이 없다.
  const alias = title !== label && Math.abs(d) <= 4 ? label : '';
  return { title, alias, diff, full: [title, alias, diff].filter(Boolean).join(' · ') };
}

export function setScore(rec: HoleRecord, i: number, value: number | null | 'E'): HoleRecord {
  const strokes = rec.strokes.slice();
  const autoPar = rec.autoPar?.slice() ?? strokes.map(() => false);
  autoPar[i] = value === 'E';
  strokes[i] = value === 'E' ? rec.par : value;
  return { ...rec, strokes, autoPar };
}
export function changeHolePar(rec: HoleRecord, par: Par): HoleRecord {
  return { ...rec, par, strokes: rec.strokes.map((n,i) => rec.autoPar?.[i] ? par : n),
    near: par === 3 ? rec.near : 'none', nearPlayer: par === 3 ? rec.nearPlayer : undefined };
}

/** 한 홀 계산 결과 */
export interface HoleResult {
  hole: number;
  par: Par;
  multiplier: Multiplier;
  nextMultiplier: Multiplier;
  nextReasons: string[];
  calc: number[]; // 계산용 타수 (버디 보정 반영)
  allFilled: boolean;
  perPlayer: PlayerResult[];
}

export interface BonusEntry {
  kind: '버디' | '니어';
  amount: number;
  counterparty: string; // 주고받는 상대
  dir: 'in' | 'out';
}

export interface PlayerResult {
  name: string;
  strokes: number | null;
  calcStroke: number;
  isBirdie: boolean;
  isOverLimit: boolean;
  base: number; // 홀 기본 순액 (배판 반영, 보너스 제외)
  bonuses: BonusEntry[];
  bonusNet: number;
  net: number; // base + bonusNet
}

/** 참가 인원 범위. 저장된 경기를 열 때도 같은 범위로 검사한다. */
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 8;
const ALIASES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export function defaultAlias(i: number): string {
  return ALIASES[i] ?? `P${i + 1}`;
}

/** 실제 타수 유효성: 1~20 정수 (미입력은 별도 확인) */
export function isValidStroke(s: number | null | undefined): boolean {
  if (s === null || s === undefined) return false;
  return Number.isInteger(s) && s >= 1 && s <= 20;
}

/**
 * 타수 입력 원문(문자열) 검사. 직접 입력과 붙여넣기 양쪽을 통과하는 유일한 관문.
 * 전체 문자열이 1~20 범위의 정수 표기일 때만 숫자로 변환하고, 그 외는 그 원문을
 * 그대로 보존해 화면에 보여주고 저장을 막는다.
 */
export type StrokeRaw =
  | { kind: 'empty' }
  | { kind: 'valid'; value: number }
  | { kind: 'invalid'; raw: string };

export function parseStrokeRaw(raw: string): StrokeRaw {
  const s = raw.trim();
  if (s === '') return { kind: 'empty' };
  if (!/^\d+$/.test(s)) return { kind: 'invalid', raw: s }; // 1.5, -1, +3, 문자, 공백 포함
  const n = Number(s);
  if (!Number.isSafeInteger(n) || n < 1 || n > 20) return { kind: 'invalid', raw: s }; // 0, 21, 007? → 정수 표기라도 범위 밖은 invalid
  return { kind: 'valid', value: n };
}

/** 파3 니어 상태가 규칙에 맞는지 (파 변경 시 잘못 남김 방지용) */
export function normalizeNear(par: Par, near: NearStatus, nearPlayer?: string): { near: NearStatus; nearPlayer?: string } {
  if (par !== 3) return { near: 'none' };
  if (near === 'selected' && nearPlayer) return { near, nearPlayer };
  return { near: 'none' };
}

/** 타수와 니어 선택이 모두 확정된 홀에만 금액과 다음 홀 배수를 부여한다. */
export function isCompleteHole(rec: HoleRecord, names: string[]): boolean {
  return names.length > 0 && rec.strokes.length === names.length &&
    names.every((_, i) => isValidStroke(rec.strokes[i])) &&
    (rec.near === 'none' || (rec.near === 'selected' && rec.par === 3 &&
      !!rec.nearPlayer && names.includes(rec.nearPlayer)));
}

/** 한 홀의 타수가 배판 조건을 만드는지 판정. underParDouble을 넘기지 않으면 예전 규칙이다. */
export function computeNextMultiplier(
  rec: HoleRecord,
  names: string[],
  underParDouble = false
): { multiplier: Multiplier; reasons: string[] } {
  if (!isCompleteHole(rec, names)) return { multiplier: 1, reasons: [] };
  const reasons: string[] = [];
  const unders: string[] = [];
  const overs: string[] = [];

  rec.strokes.forEach((s, i) => {
    if (s === null) return;
    if (doublesUnderPar(rec.par, s, underParDouble)) {
      const title = scoreInfo(rec.par, s)!.title;
      if (!unders.includes(title)) unders.push(title);
    }
    if (s >= OVER_LIMIT[rec.par]) overs.push(`${names[i] ?? `참가자 ${i + 1}`}(${s}타)`);
  });

  if (unders.length) reasons.push(`${unders.join('·')} 기록`);
  if (overs.length) reasons.push(`배판 기준 충족 · 파${rec.par} ${OVER_LIMIT[rec.par]}타 이상 · ${overs.join(', ')}`);

  return { multiplier: unders.length || overs.length ? MAX_MULTIPLIER : 1, reasons };
}

/** 한 홀 정산 계산 */
export function computeHole(rec: HoleRecord, names: string[], multiplier: Multiplier, rates: Rates = DEFAULT_RATES, underParDouble = false): HoleResult {
  const n = names.length;
  const allFilled = isCompleteHole(rec, names);

  const calc = names.map((_, i) => {
    const s = rec.strokes[i];
    if (s == null || !isValidStroke(s)) return 0;
    return s === rec.par - 1 ? s - 1 : s; // 버디는 계산용 타수 1 더 감소
  });

  const perPlayer: PlayerResult[] = names.map((name, i) => {
    const s = rec.strokes[i] ?? null;
    const isBirdie = s !== null && s === rec.par - 1;
    const isOverLimit = s !== null && s >= OVER_LIMIT[rec.par];

    // 홀 기본 순액: 다른 사람 j 각각에 대해 (j 계산용 − i 계산용) × 타당 금액 × 배수 합계
    let base = 0;
    if (allFilled) {
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        base += (calc[j] - calc[i]) * rates.unit * multiplier;
      }
    }

    return {
      name,
      strokes: s,
      calcStroke: calc[i],
      isBirdie,
      isOverLimit,
      base,
      bonuses: [],
      bonusNet: 0,
      net: base,
    };
  });

  const grant = (winner: number, kind: '버디' | '니어') => {
    const amount = kind === '버디' ? rates.birdie : rates.near;
    if (amount === 0) return;
    for (let j = 0; j < n; j++) {
      if (j === winner) continue;
      perPlayer[winner].bonuses.push({ kind, amount, counterparty: names[j], dir: 'in' });
      perPlayer[j].bonuses.push({ kind, amount, counterparty: names[winner], dir: 'out' });
      perPlayer[winner].bonusNet += amount;
      perPlayer[j].bonusNet -= amount;
    }
  };

  if (allFilled) {
    // 버디와 파3 니어를 중복 수상하면 각각 합산한다.
    perPlayer.forEach((p, i) => {
      if (p.isBirdie) grant(i, '버디');
    });
    if (rec.near === 'selected' && rec.nearPlayer) grant(names.indexOf(rec.nearPlayer), '니어');
  }

  for (const p of perPlayer) p.net = p.base + p.bonusNet;

  const next = computeNextMultiplier(rec, names, underParDouble);
  return {
    hole: rec.hole,
    par: rec.par,
    multiplier,
    nextMultiplier: next.multiplier,
    nextReasons: next.reasons,
    calc,
    allFilled,
    perPlayer,
  };
}

export interface RoundComputation {
  results: HoleResult[];
  totals: number[]; // 개인별 누적 순액
  grandTotal: number; // 항상 0이어야 함
}

/** 전체 라운드를 첫 홀부터 순서대로 재계산. mode로 배판 적용 시점을 고른다. */
export function computeRound(
  holes: HoleRecord[],
  names: string[],
  rates: Rates = DEFAULT_RATES,
  mode: MultiplierMode = 'next',
  underParDouble = false
): RoundComputation {
  const totals = names.map(() => 0);
  const results: HoleResult[] = [];
  let mult: Multiplier = 1;
  for (const rec of holes) {
    const applied: Multiplier = mode === 'current' ? computeNextMultiplier(rec, names, underParDouble).multiplier : mult;
    const r = computeHole(rec, names, applied, rates, underParDouble);
    results.push(r);
    r.perPlayer.forEach((p, i) => (totals[i] += p.net));
    mult = r.nextMultiplier;
  }
  return { results, totals, grandTotal: totals.reduce((a, b) => a + b, 0) };
}

export function emptyHole(hole: number, par: Par, playerCount: number): HoleRecord {
  return { hole, par, near: 'none', strokes: Array(playerCount).fill(null) };
}

/** 원문에서 유효한 숫자만 꺼냄 (잘못된 값이 정산·저장 데이터에 들어가지 않게 함) */
export function strokeOrNull(raw: string): number | null {
  const p = parseStrokeRaw(raw);
  return p.kind === 'valid' ? p.value : null;
}

/** 홀별 정산은 보존하고 실제 총타수만으로 경기 후 조정액을 구한다. */
export function handicapSettlement(records: HoleRecord[], totals: number[], rate: number) {
  if (!isRate(rate) || !records.length || !totals.length || !totals.every(Number.isSafeInteger) ||
      totals.reduce((a,b) => a + b, 0) !== 0) return null;
  const gross = totals.map(() => 0);
  for (const record of records) {
    if (record.strokes.length !== totals.length) return null;
    for (let i = 0; i < gross.length; i++) {
      const score = record.strokes[i];
      if (score == null || !isValidStroke(score)) return null;
      gross[i] += score;
    }
  }
  const adjustments = totals.map(() => 0);
  for (let i = 0; i < gross.length; i++) {
    for (let j = i + 1; j < gross.length; j++) {
      const amount = (gross[i] - gross[j]) * rate;
      adjustments[i] += amount;
      adjustments[j] -= amount;
    }
  }
  const final = totals.map((net, i) => net + adjustments[i]);
  if (!final.every(Number.isSafeInteger) || final.reduce((a,b) => a + b, 0) !== 0) return null;
  return { gross, adjustments, final };
}

/** 원 단위 정수 → 천단위 쉼표 + 부호 */
export function formatWon(amount: number): string {
  const sign = amount > 0 ? '+' : amount < 0 ? '−' : '';
  return sign + Math.abs(amount).toLocaleString('ko-KR');
}

export function formatPlain(n: number): string {
  return n.toLocaleString('ko-KR');
}
