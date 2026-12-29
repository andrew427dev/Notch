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

/** 검산 스크립트와 같은 세 홀: 파4 3/4/4/4 → 파6 6/6/9/6 → 파4 4/4/4/5 */
async function playThreeHoles(page: Page) {
  await button(page, '다음 홀에 적용').click();
  await button(page, '3홀').click();
  await button(page, '라운드 시작').click();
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
  await open(page);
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

test('버디 보너스 0원 안내가 배판 적용 시점과 같다', async ({ page }) => {
  await open(page);
  await page.getByLabel('버디 보너스').fill('0');
  await expect(page.getByText('버디 보너스가 0원이어도')).toContainText('이 홀 2배는 유지');
  await button(page, '다음 홀에 적용').click();
  await expect(page.getByText('버디 보너스가 0원이어도')).toContainText('다음 홀 2배는 유지');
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
  await button(page, '3홀').click();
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
    await expect(page.getByText('합계 0원 확인')).toBeVisible();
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
