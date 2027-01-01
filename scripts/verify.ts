/**
 * Notch 계산 엔진 검산. 요구사항의 핵심 예제 + 배판/보너스/재계산 사례.
 * 실행: npm test
 */
import {
  computeHole, scoreInfo,
  computeRound,
  computeNextMultiplier,
  formatWon,
  normalizeNear,
  isValidStroke,
  parseStrokeRaw,
  strokeOrNull,
  handicapSettlement,
  type HoleRecord,
  type Par,
  type Rates,
  DEFAULT_RATES,
  LEGACY_RATES,
} from '../src/lib/scoring.ts';

let failures = 0;
function check(label: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    failures++;
    console.error(`FAIL ${label}\n  expected: ${e}\n  actual:   ${a}`);
  } else {
    console.log(`ok   ${label}`);
  }
}

// 이 금액을 전제로 손으로 계산한 정답이 많아 기본값과 상관없이 직접 넘긴다.
const RATES: Rates = { unit: 1_000, birdie: 5_000, near: 5_000 };
const N4 = ['A', 'B', 'C', 'D'];

// ── 예제 1: 4명, 파4, 3/4/4/4, 배수 1 ─────────────────────────
// A 버디 → A 계산용 2, B/C/D 4. A 기본 = Σ(4−2)×1000 = +6,000. B = Σ(2−4 or 4−4)×1000 = −2,000+0+0 = −2,000.
// A 버디 보너스 +5,000×3 = +15,000. A 순액 +21,000. B/C/D 각 −2,000−5,000 = −7,000.
{
  const rec: HoleRecord = { hole: 1, par: 4, near: 'none', strokes: [3, 4, 4, 4] };
  const r = computeHole(rec, N4, 1, RATES);
  check('예제1 A base(+6000)', r.perPlayer[0].base, 6_000);
  check('예제1 B base(−2000)', r.perPlayer[1].base, -2_000);
  check('예제1 A bonusNet(+15000)', r.perPlayer[0].bonusNet, 15_000);
  check('예제1 A net(+21000)', r.perPlayer[0].net, 21_000);
  check('예제1 B net(−7000)', r.perPlayer[1].net, -7_000);
  check('예제1 C net(−7000)', r.perPlayer[2].net, -7_000);
  check('예제1 D net(−7000)', r.perPlayer[3].net, -7_000);
  check('예제1 합계 0', r.perPlayer.reduce((s, p) => s + p.net, 0), 0);
  // 다음 홀 2배 (버디)
  check('예제1 다음 배수 2', r.nextMultiplier, 2);
  check('예제1 다음 이유', r.nextReasons, ['버디 기록']);
}

// ── 예제 2: 파4, 배수 2, A 3타 / B 4타 두 사람 비교 = 9,000원 ──
// 두 사람만 있는 경우로 분리: 계산용 2 vs 4 → (4−2)×1000×2 = 4,000 + 버디 보너스 5,000 = 9,000
{
  const rec: HoleRecord = { hole: 1, par: 4, near: 'none', strokes: [3, 4] };
  const r = computeHole(rec, ['A', 'B'], 2, RATES);
  check('예제2 A net(+9000)', r.perPlayer[0].net, 9_000);
  check('예제2 B net(−9000)', r.perPlayer[1].net, -9_000);
  check('예제2 합계 0', r.perPlayer.reduce((s, p) => s + p.net, 0), 0);
}

// ── 예제 3: 같은 홀 배수 1이면 7,000원 ──
{
  const rec: HoleRecord = { hole: 1, par: 4, near: 'none', strokes: [3, 4] };
  const r = computeHole(rec, ['A', 'B'], 1, RATES);
  check('예제3 A net(+7000)', r.perPlayer[0].net, 7_000);
  check('예제3 B net(−7000)', r.perPlayer[1].net, -7_000);
}

// ── 예제 4: 파4 7타 → 다음 홀 2배 ──
{
  const rec: HoleRecord = { hole: 3, par: 4, near: 'none', strokes: [7, 5, 5, 5] };
  const nm = computeNextMultiplier(rec, N4);
  check('예제4 다음 배수 2', nm.multiplier, 2);
  check('예제4 이유 포함', nm.reasons.length > 0 && nm.reasons[0].includes('배판 기준'), true);
}
// ── 예제 4b: 파3 5타, 파5 8타 경계 ──
{
  check('파3 5타 → 2배', computeNextMultiplier({ hole: 1, par: 3, near: 'none', strokes: [5] }, ['A']).multiplier, 2);
  check('파3 4타 → 1배', computeNextMultiplier({ hole: 1, par: 3, near: 'none', strokes: [4] }, ['A']).multiplier, 1);
  check('파5 8타 → 2배', computeNextMultiplier({ hole: 1, par: 5, near: 'none', strokes: [8] }, ['A']).multiplier, 2);
  check('파5 7타 → 1배', computeNextMultiplier({ hole: 1, par: 5, near: 'none', strokes: [7] }, ['A']).multiplier, 1);
}

// ── 예제 5: 파3 니어 보너스 ──
{
  const rec: HoleRecord = { hole: 1, par: 3, near: 'selected', nearPlayer: 'C', strokes: [3, 3, 2, 4] };
  const r = computeHole(rec, N4, 1, RATES);
  // C 버디(2타) + 니어. C 계산용 1.
  // 버디 3명×5,000 + 니어 3명×5,000 = 중복 수상 합산 30,000
  check('예제5 C 버디+니어 bonusNet(+30000)', r.perPlayer[2].bonusNet, 30_000);
  check('예제5 A bonusNet(−10000)', r.perPlayer[0].bonusNet, -10_000);
  check('예제5 다음 배수 2', r.nextMultiplier, 2);
  check('예제5 합계 0', r.perPlayer.reduce((s, p) => s + p.net, 0), 0);
}

// ── 예제 6: 중복 수상(두 버디) 합산, 배판과 무관하게 보너스 고정 ──
{
  const rec: HoleRecord = { hole: 1, par: 4, near: 'none', strokes: [3, 3, 4, 4] };
  const r2 = computeHole(rec, N4, 2, RATES);
  check('예제6 A bonus(+10000, 배수 무관)', r2.perPlayer[0].bonusNet, 10_000);
  check('예제6 D bonus(−10000)', r2.perPlayer[3].bonusNet, -10_000);
  // A 계산용 2, B 2, C 4, D 4. A base = (2−2)×2 + (4−2)×2 + (4−2)×2 = 0+4+4 = +8,000. C base = (2−4)×2×2 +(2−4)×2×2 + 0 = −8,000.
  check('예제6 A base(+8000)', r2.perPlayer[0].base, 8_000);
  check('예제6 C base(−8000)', r2.perPlayer[2].base, -8_000);
  check('예제6 A net(+18000)', r2.perPlayer[0].net, 18_000);
  check('예제6 합계 0', r2.perPlayer.reduce((s, p) => s + p.net, 0), 0);
}

// ── 예제 7: 라운드 순차 재계산 + 뒤 홀 정정이 앞 배수에 영향 없음 확인 ──
{
  const h1: HoleRecord = { hole: 1, par: 4, near: 'none', strokes: [3, 4, 4, 4] }; // 버디 → 다음 2배
  const h2: HoleRecord = { hole: 2, par: 4, near: 'none', strokes: [4, 4, 4, 4] }; // 2배 적용
  const h3: HoleRecord = { hole: 3, par: 3, near: 'none', strokes: [3, 3, 3, 3] }; // 평활
  const { results, totals } = computeRound([h1, h2, h3], N4, RATES);
  check('예제7 홀2 배수 2', results[1].multiplier, 2);
  check('예제7 홀3 배수 1', results[2].multiplier, 1);
  // 홀2: 모두 4타 → base 0. 홀3: 모두 3타 → base 0.
  check('예제7 totals = 예제1과 동일', totals, [21_000, -7_000, -7_000, -7_000]);

  // 홀2에서 D가 7타로 정정 → 다음 배수 재계산 (홀3은 여전히 1배? 홀2 버디 없음? h2에 버디 없으므로 배판 기준으로 2배 → 홀3 2배)
  const h2b: HoleRecord = { hole: 2, par: 4, near: 'none', strokes: [4, 4, 4, 7] };
  const { results: r2b, totals: t2b } = computeRound([h1, h2b, h3], N4, RATES);
  check('예제7b 정정 후 홀3 배수 2', r2b[2].multiplier, 2);
  // 홀3 2배: 모두 3타 → 계산용 2? 아니다, 3타는 버디 아님(파3의 버디는 2타). 계산용 3.
  check('예제7b 홀3 base 0(모두 동일 타수)', r2b[2].perPlayer.every(p => p.base === 0), true);
  // 홀2 D 7타: D base = (4−7)×2×1000... 모두 대비: A,B,C 각 4타, D 7타, 배수2 → A base = Σ(4−4)+(7−4)×2? 계산: A = (B−A)+(C−A)+(D−A) = 0+0+3 → ×1000×2 = +6,000. D = −9,000.
  check('예제7b 홀2 A base(+6000)', r2b[1].perPlayer[0].base, 6_000);
  check('예제7b 홀2 D base(−18000, 2배)', r2b[1].perPlayer[3].base, -18_000);
  check('예제7b 합계 0', t2b.reduce((a, b) => a + b, 0), 0);
}

// ── 재현 사례 1: 4인, 파3 3/3/3/5 → 다음 홀 2배 (파3 5타 기준) ──
{
  const rec: HoleRecord = { hole: 1, par: 3, near: 'none', strokes: [3, 3, 3, 5] };
  const r = computeHole(rec, N4, 1, RATES);
  // 계산용: 3,3,3,5. A base = (3−3)+(3−3)+(5−3) = +2,000. D = −6,000.
  check('재현1 A base(+2000)', r.perPlayer[0].base, 2_000);
  check('재현1 D base(−6000)', r.perPlayer[3].base, -6_000);
  check('재현1 합계 0', r.perPlayer.reduce((s, p) => s + p.net, 0), 0);
  check('재현1 다음 배수 2', r.nextMultiplier, 2);
  // 2홀 파4 4/5/4/4, 2배 적용: A 계산용 4, B 5, C 4, D 4
  const h2: HoleRecord = { hole: 2, par: 4, near: 'none', strokes: [4, 5, 4, 4] };
  const r2 = computeHole(h2, N4, 2, RATES);
  check('재현1 홀2 배수 2', r2.multiplier, 2);
  check('재현1 홀2 B base(−6000)', r2.perPlayer[1].base, -6_000);
  check('재현1 홀2 A base(+2000)', r2.perPlayer[0].base, 2_000);
  check('재현1 홀2 다음 배수 1', r2.nextMultiplier, 1);
  // 누적: 홀1 A/B/C 각 +2,000, D −6,000. 홀2(2배) A +2,000, B −6,000, C +2,000, D +2,000.
  const { totals } = computeRound([rec, h2], N4, RATES);
  check('재현1 누적(+4000/−4000/+4000/−4000)', totals, [4_000, -4_000, 4_000, -4_000]);
  check('재현1 총합 0', totals.reduce((a, b) => a + b, 0), 0);
}

// ── 재현 사례 2: 0타 정정은 저장 차단 (isValidStroke) ──
check('재현2 0타 차단', isValidStroke(0), false);
check('재현2 21타 차단', isValidStroke(21), false);
check('재현2 1.5 차단', isValidStroke(1.5), false);
check('재현2 3타 허용', isValidStroke(3), true);

// ── 원문 파싱: 키보드 1 → . → 5 (부분 입력 포함) ──
check('원문 "1" 유효', parseStrokeRaw('1'), { kind: 'valid', value: 1 });
check('원문 "1." 무효(잠깐 상태)', parseStrokeRaw('1.').kind, 'invalid');
check('원문 "1.5" 무효', parseStrokeRaw('1.5').kind, 'invalid');
check('원문 "-1" 무효', parseStrokeRaw('-1').kind, 'invalid');
check('원문 "0" 무효', parseStrokeRaw('0').kind, 'invalid');
check('원문 "21" 무효', parseStrokeRaw('21').kind, 'invalid');
check('원문 "abc" 무효', parseStrokeRaw('abc').kind, 'invalid');
check('원문 "" 빈칸', parseStrokeRaw('').kind, 'empty');
check('원문 " 3 " 유효', parseStrokeRaw(' 3 '), { kind: 'valid', value: 3 });
check('원문 "20" 유효', parseStrokeRaw('20'), { kind: 'valid', value: 20 });
check('strokeOrNull("1.5") → null', strokeOrNull('1.5'), null);
check('strokeOrNull("15") → 15', strokeOrNull('15'), 15);

// ── 파6 배판 기준 ──
check('파6 9타 → 2배', computeNextMultiplier({ hole: 1, par: 6, near: 'none', strokes: [9] }, ['A']).multiplier, 2);
check('파6 8타 → 1배', computeNextMultiplier({ hole: 1, par: 6, near: 'none', strokes: [8] }, ['A']).multiplier, 1);
check('파6 5타(버디) → 2배', computeNextMultiplier({ hole: 1, par: 6, near: 'none', strokes: [5] }, ['A']).multiplier, 2);
check('파6 12타 더블 파', scoreInfo(6, 12)?.title, '더블 파');

// ── 예전 규칙(0.6.1 이하에서 시작한 경기): 버디(파보다 정확히 1타 적음)만 배판이다. 이글·알바트로스·홀인원은 배판이 아니다 ──
for (const [par, strokes, label] of [[3, 1, '파3 홀인원'], [4, 2, '파4 이글'], [4, 1, '파4 홀인원'], [5, 3, '파5 이글'], [5, 2, '파5 알바트로스'], [6, 4, '파6 이글']] as const)
  check(`${label} → 1배`, computeNextMultiplier({ hole: 1, par, near: 'none', strokes: [strokes, par] }, ['A', 'B']).multiplier, 1);

// ── 새 규칙: 버디 이상이면 모두 배판이다. 4명, 1타 1,000원, 기본값(버디 보너스 0원), 손으로 계산한 정답 ──
check('새 경기 기본 금액', DEFAULT_RATES, { unit: 1_000, birdie: 0, near: 5_000 });
check('금액이 저장되지 않은 옛 경기', LEGACY_RATES, { unit: 1_000, birdie: 5_000, near: 5_000 });
for (const [label, par, first, oldNet, newNet, reason] of [
  ['파4 이글', 4, 2, [6_000, -2_000], [12_000, -4_000], '이글 기록'],
  ['파3 홀인원', 3, 1, [6_000, -2_000], [12_000, -4_000], '홀인원 기록'],
  ['파5 알바트로스', 5, 2, [9_000, -3_000], [18_000, -6_000], '알바트로스 기록'],
  ['파4 버디', 4, 3, [12_000, -4_000], [12_000, -4_000], '버디 기록'],
] as const) {
  const holes: HoleRecord[] = [{ hole: 1, par, near: 'none', strokes: [first, par, par, par] }];
  const spread = ([a, b]: readonly [number, number]) => [a, b, b, b];
  const old = computeRound(holes, N4, DEFAULT_RATES, 'current');
  const now = computeRound(holes, N4, DEFAULT_RATES, 'current', true);
  check(`${label} 예전 규칙`, old.totals, spread(oldNet));
  check(`${label} 새 규칙`, now.totals, spread(newNet));
  check(`${label} 새 규칙 이유와 합계`, [now.results[0].multiplier, now.results[0].nextReasons, now.grandTotal], [2, [reason], 0]);
}
const under = (par: Par, strokes: number[]) => computeNextMultiplier({ hole: 1, par, near: 'none', strokes }, N4, true);
check('파6 콘도르 → 2배', under(6, [2, 6, 6, 6]), { multiplier: 2, reasons: ['콘도르 기록'] });
check('여러 종류를 함께 적는다', under(4, [2, 3, 2, 7]).reasons, ['이글·버디 기록', '배판 기준 충족 · 파4 7타 이상 · D(7타)']);
check('모두 파 → 1배', under(4, [4, 4, 4, 4]), { multiplier: 1, reasons: [] });
check('파4 6타 → 1배', under(4, [4, 4, 4, 6]).multiplier, 1);
// 보너스 5,000원을 넣어도 이글에는 타수 차감과 보너스가 없다. 2배: (4−2)×3×2,000 = +12,000.
check('이글은 차감·보너스 없음', computeRound([{ hole: 1, par: 4, near: 'none', strokes: [2, 4, 4, 4] }], N4, RATES, 'current', true).totals, [12_000, -4_000, -4_000, -4_000]);
check('버디 보너스 5,000원', computeRound([{ hole: 1, par: 4, near: 'none', strokes: [3, 4, 4, 4] }], N4, RATES, 'current', true).totals, [27_000, -9_000, -9_000, -9_000]);
// 다음 홀 적용: 홀1 이글은 1배(+6,000/−2,000), 홀2 4/4/4/5는 2배(+2,000/−6,000), 홀3 같은 타수는 1배(+1,000/−3,000).
{
  const holes: HoleRecord[] = [[2, 4, 4, 4], [4, 4, 4, 5], [4, 4, 4, 5]].map((strokes, i) => ({ hole: i + 1, par: 4, near: 'none', strokes }));
  const now = computeRound(holes, N4, DEFAULT_RATES, 'next', true);
  check('이글 다음 홀만 2배', now.results.map(r => r.multiplier), [1, 2, 1]);
  check('이글 다음 홀 적용 누적', now.totals, [9_000, 1_000, 1_000, -11_000]);
}

// ── 핸디캡: 총타수가 많은 사람이 차이 1타당 받는다 ──
// A 4타, B 6타, 1타당 1,000원: B가 2,000원 받고 A가 2,000원 낸다.
check('핸디캡 방향', handicapSettlement([{ hole: 1, par: 4, near: 'none', strokes: [4, 6] }], [2_000, -2_000], 1_000)?.adjustments, [-2_000, 2_000]);

// ── 3명과 8명: 손으로 계산한 정답 ──
// 3명 파4 3/4/6, 그 홀 적용(2배): 계산용 2/4/6. 기본 A (2+4)×2,000 = +12,000, B 0, C −12,000. 버디 A +10,000, B·C −5,000.
check('3명 순액', computeRound([{ hole: 1, par: 4, near: 'none', strokes: [3, 4, 6] }], ['A', 'B', 'C'], RATES, 'current').totals, [22_000, -5_000, -17_000]);
// 8명 파5 4/5×6/7: 계산용 3/5×6/7. 1배 기본 A (2×6+4)×1,000 = +16,000, 가운데 0, H −16,000. 버디 A +35,000, 나머지 −5,000.
{
  const names = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const holes: HoleRecord[] = [{ hole: 1, par: 5, near: 'none', strokes: [4, 5, 5, 5, 5, 5, 5, 7] }];
  const middle = Array(6).fill(-5_000);
  check('8명 다음 홀 적용', computeRound(holes, names, RATES).totals, [51_000, ...middle, -21_000]);
  check('8명 그 홀 적용', computeRound(holes, names, RATES, 'current').totals, [67_000, ...middle, -37_000]);
  // 총타수 A4, 가운데 5, H7. 1타당 1,000원: A −(6+3), 가운데 +1−2, H +3+12.
  check('8명 핸디캡', handicapSettlement(holes, Array(8).fill(0), 1_000)?.adjustments, [-9_000, ...Array(6).fill(-1_000), 15_000]);
}

// ── 배판 적용 시점: 같은 기록, 손으로 계산한 정답 ──
// 홀1 파4 3/4/4/4: A 버디(계산용 2). 1배면 A +6,000, 나머지 −2,000. 2배면 A +12,000, 나머지 −4,000.
//   버디 보너스(배수 무관) A +15,000, 나머지 −5,000.
// 홀2 파6 6/6/9/6: C가 3타 많다. 2배면 A·B·D 각 +6,000, C −18,000. 두 설정 모두 2배(직전 버디 / 이 홀 9타).
// 홀3 파4 4/4/4/5: D가 1타 많다. 1배면 +1,000/−3,000, 직전 홀 9타로 2배면 +2,000/−6,000.
{
  const holes: HoleRecord[] = [
    { hole: 1, par: 4, near: 'none', strokes: [3, 4, 4, 4] },
    { hole: 2, par: 6, near: 'none', strokes: [6, 6, 9, 6] },
    { hole: 3, par: 4, near: 'none', strokes: [4, 4, 4, 5] },
  ];
  const next = computeRound(holes, N4, RATES);
  check('다음 홀 적용 배수', next.results.map(r => r.multiplier), [1, 2, 2]);
  check('다음 홀 적용 누적', next.totals, [29_000, 1_000, -23_000, -7_000]);
  const current = computeRound(holes, N4, RATES, 'current');
  check('그 홀 적용 배수', current.results.map(r => r.multiplier), [2, 2, 1]);
  check('그 홀 적용 누적', current.totals, [34_000, -2_000, -26_000, -6_000]);
  check('그 홀 적용 합계 0', current.grandTotal, 0);

  // 홀1의 버디를 파로 정정하면 홀1은 1배가 되고, 홀2는 자기 조건(9타) 때문에 그대로 2배다.
  const fixed = computeRound([{ ...holes[0], strokes: [4, 4, 4, 4] }, holes[1], holes[2]], N4, RATES, 'current');
  check('그 홀 적용 정정 배수', fixed.results.map(r => r.multiplier), [1, 2, 1]);
  check('그 홀 적용 정정 누적', fixed.totals, [7_000, 7_000, -17_000, 3_000]);
}

// ── 포맷/유틸 ──
check('formatWon(+21000)', formatWon(21_000), '+21,000');
check('formatWon(−7000)', formatWon(-7_000), '−7,000');
check('formatWon(0)', formatWon(0), '0');
check('isValidStroke(3)', isValidStroke(3), true);
check('isValidStroke(0)', isValidStroke(0), false);
check('isValidStroke(21)', isValidStroke(21), false);
check('isValidStroke(null)', isValidStroke(null), false);
check('normalizeNear(파4)', normalizeNear(4 as Par, 'selected', 'A').near, 'none');
check('normalizeNear(파3 유지)', normalizeNear(3 as Par, 'selected', 'A').near, 'selected');

check('홀인원 우선 표시', scoreInfo(3, 1)?.title, '홀인원');
check('파5 2타', scoreInfo(5, 2)?.title, '알바트로스');
check('파4 8타', scoreInfo(4, 8)?.title, '더블 파');
check('파4 8타 상대 타수', scoreInfo(4, 8)?.alias, '쿼드러플 보기');
check('파5 9타', scoreInfo(5, 9)?.title, '쿼드러플 보기');
check('지운 칸', scoreInfo(4, null), null);
check('파6 홀인원은 따로 부르는 이름이 없다', scoreInfo(6, 1)?.full, '홀인원 · −5');
check('파5 홀인원', scoreInfo(5, 1)?.full, '홀인원 · 콘도르 · −4');
check('파3 홀인원', scoreInfo(3, 1)?.full, '홀인원 · 이글 · −2');
check('파6 12타', scoreInfo(6, 12)?.full, '더블 파 · +6');
check('파4 9타', scoreInfo(4, 9)?.full, '5오버파 · +5');

if (failures) {
  console.error(`\n${failures}개 검산 실패`);
  process.exit(1);
} else {
  console.log('\n모든 검산 통과');
}
