import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const won = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toLocaleString('ko-KR');

async function open(page: Page) {
  await page.goto('/');
  await expect(page.locator('#launch')).toHaveCount(0);
}
/** 누적 순액 영역의 금액을 순서대로 확인한다. */
async function expectTotals(page: Page, totals: number[]) {
  const section = page.locator('section', { has: page.getByRole('heading', { name: '개인별 누적 순액' }) });
  const amounts = section.locator('.space-y-1\\.5 > div > span:last-child');
  await expect(amounts).toHaveText(totals.map(n => won(n) + '원'));
}
async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const root = document.getElementById('root')!;
    return Math.max(document.documentElement.scrollWidth - innerWidth, root.scrollWidth - root.clientWidth);
  });
  expect(overflow).toBeLessThanOrEqual(0);
}
async function saveHole(page: Page, hole: number) {
  await button(page, `${hole}번 홀 저장`).click();
  await expect(page.getByText(`${hole}번 홀 저장 완료`)).toBeVisible();
}
const setStroke = (page: Page, name: string, strokes: number) => page.getByLabel(`${name} 타수`, { exact: true }).fill(String(strokes));
const badge = (page: Page) => page.getByTitle(/^[12]배 홀$/);

/** 0.6.1에서 시작해 아직 저장한 홀이 없는 경기를 넣고 연다. 3홀과 6홀은 이제 이렇게만 이어진다. */
async function openOldRound(page: Page, totalHoles: number, multMode: 'current' | 'next', birdie = 5000) {
  await page.goto('/');
  await page.evaluate(round => localStorage.setItem('holsem.round.v1', JSON.stringify(round)), {
    version: 2, rates: { unit: 1000, birdie, near: 5000, handicap: 1000 }, startedAt: 1, savedAt: 1,
    names: ['A', 'B', 'C', 'D'], par: 4, totalHoles, multMode,
    draft: { hole: 1, par: 4, near: 'none', strokes: [4, 4, 4, 4], autoPar: [true, true, true, true] }, holes: [],
  });
  await page.reload();
  await expect(page.locator('#launch')).toHaveCount(0);
}

/** 검산 스크립트와 같은 세 홀: 파4 3/4/4/4 → 파6 6/6/9/6 → 파4 4/4/4/5 */
async function playThreeHoles(page: Page) {
  await setStroke(page, 'A', 3);
  await saveHole(page, 1);
  await button(page, '파6').click();
  await setStroke(page, 'C', 9);
  await saveHole(page, 2);
  await setStroke(page, 'D', 5);
  await saveHole(page, 3);
}

test('Notch 스플래시가 먼저 보이고 설정 화면이 열린다', async ({ page }) => {
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.locator('#launch')).toBeVisible();
  await expect(page.locator('#launch')).toContainText('한 타 한 타, 우리만의 룰로.');
  await expect(page.locator('#launch')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Notch');
  await expect(page).toHaveTitle('Notch · 골프 스트로크 정산');
  await expect(page.locator('body')).not.toContainText('홀셈');
  await button(page, '라운드 시작').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Notch');
});

test('다음 홀에 적용: 손으로 계산한 금액과 같고 새로고침해도 유지된다', async ({ page }) => {
  await openOldRound(page, 3, 'next');
  await playThreeHoles(page);
  await expectTotals(page, [29_000, 1_000, -23_000, -7_000]);
  await page.reload();
  await expect(page.locator('#launch')).toHaveCount(0);
  await expectTotals(page, [29_000, 1_000, -23_000, -7_000]);
  // 총타수 A13 B14 C17 D15, 1타당 1,000원(기본값): 적게 친 사람이 많이 친 사람에게 차이만큼 준다.
  await button(page, '핸디캡 적용').click();
  for (const n of [29_000 - 7_000, 1_000 - 3_000, -23_000 + 9_000, -7_000 + 1_000])
    await expect(page.getByText(won(n) + '원', { exact: true })).toBeVisible();
});

test('버디 보너스 0원 안내는 규칙 설명에만 있다', async ({ page }) => {
  await open(page);
  const notice = page.getByText('버디 보너스가 0원이어도');
  await expect(notice).toHaveCount(0);
  await button(page, '라운드 시작').click();
  await expect(page.getByText('타당 1,000원', { exact: true })).toBeVisible();
  await button(page, '파3').click();
  await expect(page.getByText('타당 1,000원 · 니어리스트 보너스 5,000원', { exact: true })).toBeVisible();
  await expect(notice).toHaveCount(0);
  await button(page, '규칙 보기').click();
  await expect(notice).toContainText('타수 보정과 배판은 유지됩니다');
});

test('현재 홀에 적용: 타수가 잘못된 동안에는 배수를 정하지 않는다', async ({ page }) => {
  await open(page);
  await button(page, '현재 홀에 적용').click();
  await button(page, '라운드 시작').click();
  await setStroke(page, 'A', 3);
  await setStroke(page, 'B', 0);
  await expect(badge(page)).toHaveCount(0);
  await expect(page.getByText('타수 확인 후 결정')).toHaveCount(2);
  await expect(page.getByText('배판 조건 없음')).toHaveCount(0);
  await setStroke(page, 'B', 4);
  await expect(page.getByText('타수 확인 후 결정')).toHaveCount(0);
  await expect(badge(page)).toHaveText('2배');
  await saveHole(page, 1);
  await button(page, '1번 홀 상세·정정').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('B 타수', { exact: true }).fill('0');
  await expect(dialog).toContainText('이 홀 배수 확인 전');
});

test('현재 홀에 적용: 입력·점수표·정정 미리보기·저장 금액이 같다', async ({ page }) => {
  await open(page);
  await button(page, '현재 홀에 적용').click();
  await page.getByLabel('버디 보너스').fill('5000');
  await button(page, '9홀').click();
  await button(page, '라운드 시작').click();
  await expect(badge(page)).toHaveText('1배');
  await setStroke(page, 'A', 3);
  await expect(badge(page)).toHaveText('2배');
  await expect(page.getByText('이 홀 2배', { exact: true })).toBeVisible();
  await expect(page.getByText('다음 홀 2배')).toHaveCount(0);
  await saveHole(page, 1);
  await expect(badge(page)).toHaveText('1배');
  await button(page, '파6').click();
  await setStroke(page, 'C', 9);
  await saveHole(page, 2);
  await setStroke(page, 'D', 5);
  await saveHole(page, 3);
  await expectTotals(page, [34_000, -2_000, -26_000, -6_000]);

  await button(page, '1번 홀 상세·정정').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('이 홀 적용 배수 2배');
  await expect(dialog).toContainText('+27,000');
  await dialog.getByRole('button', { name: 'A E로 복귀' }).click();
  await expect(dialog).toContainText('이 홀 적용 배수 1배');
  const summary = page.getByLabel('정정 전후 비교');
  await expect(summary).toContainText('1홀 2배 → 1배');
  for (const n of [7_000, -17_000, 3_000]) await expect(summary).toContainText(won(n));
  await dialog.getByRole('button', { name: '변경 저장' }).click();
  await expectTotals(page, [7_000, 7_000, -17_000, 3_000]);

  await button(page, '규칙 보기').click();
  await expect(page.getByRole('dialog')).toContainText('배판 기준 · 현재 홀 적용');
  await expect(page.getByRole('dialog')).toContainText('파6 9타');
});

for (const [players, width] of [[3, 390], [4, 390], [6, 360], [8, 360]] as const) {
  test(`${players}명 18홀을 ${width}px에서 끝까지 기록하고 초기화한다`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 740 });
    await open(page);
    await button(page, `${players}명`).click();
    await expectNoSideScroll(page);
    await button(page, '라운드 시작').click();
    for (let hole = 1; hole <= 18; hole++) {
      await setStroke(page, 'ABCDEFGH'[hole % players], 5);
      if (hole === 1) await expectNoSideScroll(page);
      await saveHole(page, hole);
    }
    await expect(page.getByText('18홀 완료')).toBeVisible();
    await button(page, '핸디캡 적용').click();
    await expect(page.getByText('핸디캡 적용 후 순액')).toBeVisible();
    await expect(page.getByText('합계 0원 확인')).toHaveCount(2);
    await expectNoSideScroll(page);
    await button(page, '18번 홀 상세·정정').click();
    await expectNoSideScroll(page);
    await page.keyboard.press('Escape');
    await button(page, '전체 초기화 (새 라운드)').click();
    await button(page, '초기화').click();
    await expect(button(page, '라운드 시작')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('holsem.round.v1'))).toBeNull();
  });
}

test('적용 시점 설정이 없던 홀셈 기록은 다음 홀 적용으로 이어진다', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('holsem.round.v1', JSON.stringify({
    version: 2, rates: { unit: 1000, birdie: 5000, near: 5000, handicap: 500 }, startedAt: 1, savedAt: 1,
    names: ['A', 'B', 'C', 'D'], par: 4, totalHoles: 3,
    draft: { hole: 2, par: 4, near: 'none', strokes: [4, 4, 4, 4], autoPar: [true, true, true, true] },
    holes: [{ hole: 1, par: 4, near: 'none', strokes: [3, 4, 4, 4] }],
  })));
  await open(page);
  await expect(badge(page)).toHaveText('2배');
  await expectTotals(page, [21_000, -7_000, -7_000, -7_000]);
});

test('핸디캡 금액이 저장되지 않은 옛 경기는 500원으로 정산한다', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('holsem.round.v1', JSON.stringify({
    version: 2, rates: { unit: 1000, birdie: 5000, near: 5000 }, startedAt: 1, savedAt: 1,
    names: ['A', 'B', 'C', 'D'], par: 4, totalHoles: 1,
    draft: { hole: 2, par: 4, near: 'none', strokes: [4, 4, 4, 4], autoPar: [true, true, true, true] },
    holes: [{ hole: 1, par: 4, near: 'none', strokes: [4, 4, 4, 5] }],
  })));
  await open(page);
  await expect(page.getByText('1타당 500원', { exact: true })).toBeVisible();
});

// 손으로 계산한 정답: 4명, 1타 1,000원, 버디 보너스 0원(기본값), 현재 홀 적용.
const underParHoles = [
  { par: 4, strokes: 2, title: '이글', old: [6_000, -2_000], now: [12_000, -4_000] },
  { par: 3, strokes: 1, title: '홀인원', old: [6_000, -2_000], now: [12_000, -4_000] },
  { par: 5, strokes: 2, title: '알바트로스', old: [9_000, -3_000], now: [18_000, -6_000] },
  { par: 4, strokes: 3, title: '버디', old: [12_000, -4_000], now: [12_000, -4_000] },
];
/** 네 홀을 저장하며 입력 화면, 정정 창, 점수표, 누적 금액이 모두 같은 규칙인지 확인한다. */
async function playUnderPar(page: Page, rule: 'old' | 'now', count = underParHoles.length) {
  const totals = [0, 0, 0, 0];
  for (const [i, hole] of underParHoles.slice(0, count).entries()) {
    const doubled = rule === 'now' || hole.title === '버디';
    if (hole.par !== 4) await button(page, `파${hole.par}`).click();
    await setStroke(page, 'A', hole.strokes);
    await expect(badge(page)).toHaveText(doubled ? '2배' : '1배');
    await expect(page.getByText('이 홀 2배', { exact: true })).toHaveCount(doubled ? 1 : 0);
    await expect(page.getByText(`이 홀: ${hole.title} 기록`)).toHaveCount(doubled ? 1 : 0);
    await saveHole(page, i + 1);
    const [first, rest] = hole[rule];
    totals[0] += first;
    for (const j of [1, 2, 3]) totals[j] += rest;
    await expectTotals(page, totals);
    const row = page.getByRole('table', { name: '홀별 타수와 배수' }).getByRole('row').nth(i + 1);
    await expect(row.getByRole('cell').last()).toHaveText(doubled ? '2' : '1');
    await expect(row.getByTitle(new RegExp(hole.title))).toHaveCSS('background-color', 'rgb(194, 232, 46)');
    await button(page, `${i + 1}번 홀 상세·정정`).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText(`이 홀 적용 배수 ${doubled ? `2배 (${hole.title} 기록)` : '1배'}`);
    await expect(dialog.getByRole('row').nth(1)).toContainText(won(first));
    await expect(dialog.getByRole('row').nth(2)).toContainText(won(rest));
    await page.keyboard.press('Escape');
  }
  return totals;
}

test('새 경기는 버디 이상이면 모두 배판이고 정정하면 배수와 누적이 함께 바뀐다', async ({ page }) => {
  await open(page);
  await button(page, '9홀').click();
  await button(page, '라운드 시작').click();
  await expect(page.getByText('버디 이상이나 파4 7타 이상이면 이 홀 2배')).toBeVisible();
  await playUnderPar(page, 'now');
  await expectTotals(page, [54_000, -18_000, -18_000, -18_000]);

  const dialog = page.getByRole('dialog');
  const summary = dialog.getByLabel('정정 전후 비교');
  await button(page, '1번 홀 상세·정정').click();
  await dialog.getByRole('button', { name: 'A E로 복귀' }).click();
  await expect(summary).toContainText('1홀 2배 → 1배');
  await expect(summary).toContainText('+42,000');
  await dialog.getByRole('button', { name: '변경 저장' }).click();
  await expectTotals(page, [42_000, -14_000, -14_000, -14_000]);
  await button(page, '1번 홀 상세·정정').click();
  await dialog.getByLabel('A 타수', { exact: true }).fill('2');
  await expect(summary).toContainText('1홀 1배 → 2배');
  await expect(summary).toContainText('+54,000');
  await dialog.getByRole('button', { name: '변경 저장' }).click();
  await expectTotals(page, [54_000, -18_000, -18_000, -18_000]);

  await expect(page.getByText('1번 홀 정정 저장 완료')).toBeVisible();
  await page.reload();
  await expectTotals(page, [54_000, -18_000, -18_000, -18_000]);
  await button(page, '규칙 보기').click();
  await expect(dialog).toContainText('버디 이상(버디·이글·알바트로스·콘도르·홀인원)이 한 명이라도');

  // 남은 홀까지 기록하고 핸디캡을 적용한다. 총타수 A 28, 나머지 36: A −8,000×3, 나머지 +8,000.
  await page.keyboard.press('Escape');
  for (let hole = 5; hole <= 9; hole++) await saveHole(page, hole);
  await button(page, '핸디캡 적용').click();
  await expect(page.getByText('+30,000원', { exact: true })).toBeVisible();
  await expect(page.getByText('−10,000원', { exact: true })).toHaveCount(3);
});

test('새 경기에서 다음 홀에 적용하면 이글 다음 홀만 2배다', async ({ page }) => {
  await open(page);
  await button(page, '다음 홀에 적용').click();
  await button(page, '9홀').click();
  await button(page, '라운드 시작').click();
  await setStroke(page, 'A', 2);
  await expect(badge(page)).toHaveText('1배');
  await expect(page.getByText('다음 홀 2배', { exact: true })).toBeVisible();
  await saveHole(page, 1);
  await expectTotals(page, [6_000, -2_000, -2_000, -2_000]);
  await expect(badge(page)).toHaveText('2배');
  await expect(page.getByText('2배 이유 — 1번 홀: 이글 기록')).toBeVisible();
  await setStroke(page, 'D', 5);
  await saveHole(page, 2);
  await expectTotals(page, [8_000, 0, 0, -8_000]);
  await expect(badge(page)).toHaveText('1배');
});

for (const totalHoles of [3, 6]) test(`0.6.1에서 시작한 ${totalHoles}홀 경기는 예전 배판 규칙으로 끝까지 기록된다`, async ({ page }) => {
  await openOldRound(page, totalHoles, 'current', 0);
  await expect(page.getByText('버디 이상이나')).toHaveCount(0);
  const count = Math.min(totalHoles, 4);
  const totals = await playUnderPar(page, 'old', count);
  for (let hole = count + 1; hole <= totalHoles; hole++) await saveHole(page, hole);
  await expect(page.getByText(`${totalHoles}홀 완료`)).toBeVisible();
  await page.reload();
  await expectTotals(page, totals);
  await button(page, '규칙 보기').click();
  await expect(page.getByRole('dialog')).toContainText('홀에 버디가 한 명이라도 있거나');
  await expect(page.getByRole('dialog')).not.toContainText('버디 이상');
  await page.keyboard.press('Escape');
  await button(page, '핸디캡 적용').click();
  await expect(page.getByText('핸디캡 적용 후 순액')).toBeVisible();
  expect(await page.evaluate(() => 'underParDouble' in JSON.parse(localStorage.getItem('holsem.round.v1')!))).toBe(false);
});

test('금액이 저장되지 않은 가장 오래된 경기는 버디 보너스 5,000원이다', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('holsem.round.v1', JSON.stringify({
    version: 1, startedAt: 1, savedAt: 1, names: ['A', 'B', 'C', 'D'], par: 4, totalHoles: 3,
    draft: { hole: 2, par: 4, near: 'none', strokes: [null, null, null, null] },
    holes: [{ hole: 1, par: 4, near: 'none', strokes: [3, 4, 4, 4] }],
  })));
  await open(page);
  await expectTotals(page, [21_000, -7_000, -7_000, -7_000]);
  await expect(page.getByText('버디 보너스 5,000원')).toBeVisible();
});

test('옅은 배경과 표의 줄이 화면에 보인다', async ({ page }) => {
  await open(page);
  await button(page, '라운드 시작').click();
  await saveHole(page, 1);
  const background = (alpha: string) => ['background-color', new RegExp(`^rgba\\(.*, ${alpha}\\)$`)] as const;
  await expect(button(page, '규칙')).toHaveCSS(...background('0\\.12'));
  await expect(button(page, '규칙 보기')).toHaveCSS(...background('0\\.12'));
  await expect(page.getByText('주황', { exact: true })).toHaveCSS(...background('0\\.12'));
  const row = page.getByRole('table', { name: '홀별 타수와 배수' }).getByRole('row').nth(1);
  await expect(row.getByRole('cell').last().locator('span')).toHaveCSS(...background('0\\.08'));
  await expect(row).toHaveCSS('border-top-color', /^rgba\(.*, 0\.08\)$/);
  await button(page, '1번 홀 상세·정정').click();
  await expect(page.getByRole('dialog').getByRole('row').nth(1)).toHaveCSS('border-top-color', /^rgba\(.*, 0\.08\)$/);
});
