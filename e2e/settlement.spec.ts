import { expect, test, type Page } from '@playwright/test';
import { button, expectFits, hole, longNames, openRound } from './helpers';

const won = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toLocaleString('ko-KR');
const parse = (text: string) => Number(text.replace(/[^\d−]/g, '').replace('−', '-'));
const APPLY = '핸디캡 적용하고 최종 금액 보기';
const CANCEL = '핸디캡 적용 취소';

// 계산 검산과 같은 세 홀. 다음 홀 적용, 버디 5,000원: 경기 금액 29,000 / 1,000 / −23,000 / −7,000.
// 총타수 13 / 14 / 17 / 15, 1타당 1,000원이면 핸디캡 −7,000 / −3,000 / +9,000 / +1,000.
const threeHoles = [hole(1, 4, [3, 4, 4, 4]), hole(2, 6, [6, 6, 9, 6]), hole(3, 4, [4, 4, 4, 5])];
const playTotals = [29_000, 1_000, -23_000, -7_000];
const finalTotals = [22_000, -2_000, -14_000, -6_000];

const card = (page: Page) => page.locator('section', { has: page.getByRole('heading', { name: /^(개인별 누적 순액|경기 정산|최종 정산)$/ }) });
async function expectCard(page: Page, title: string, totals: number[], buttonName?: string) {
  await expect(card(page).getByRole('heading')).toHaveText(title);
  await expect(card(page).locator('.font-mono')).toHaveText(totals.map(n => won(n) + '원'));
  await expect(card(page).getByRole('button')).toHaveText(buttonName ? [buttonName] : []);
}

test('끝난 경기는 핸디캡 적용 전후로 제목, 큰 금액, 버튼이 맞고 반복해도 같다', async ({ page }) => {
  await openRound(page, { holes: threeHoles.slice(0, 2), totalHoles: 3 });
  await expectCard(page, '개인별 누적 순액', [27_000, -1_000, -25_000, -1_000]);
  await page.getByLabel('D 타수', { exact: true }).fill('5');
  await button(page, '3번 홀 저장').click();
  const live = card(page).locator('[aria-live="polite"][aria-atomic="true"]');
  const details = card(page).getByText(/^경기 .* · 핸디캡 .*타$/);
  for (let i = 0; i < 2; i++) {
    await expectCard(page, '경기 정산', playTotals, APPLY);
    await expect(live).toContainText('핸디캡 적용 전 금액입니다.');
    await expect(details).toHaveCount(0);
    // 키보드로 눌러도 같은 버튼에 머문다.
    await expect(button(page, APPLY)).toBeEnabled();
    await button(page, APPLY).focus();
    await page.keyboard.press('Enter');
    await expectCard(page, '최종 정산', finalTotals, CANCEL);
    // 낭독기는 안내와 이름별 금액이 든 이 영역을 통째로 읽는다.
    await expect(live).toContainText('핸디캡까지 적용한 금액입니다.');
    await expect(live).toContainText('A받을 금액+22,000원');
    await expect(button(page, CANCEL)).toBeFocused();
    await expect(details).toHaveText([
      '경기 +29,000 · 핸디캡 −7,000 · 13타', '경기 +1,000 · 핸디캡 −3,000 · 14타',
      '경기 −23,000 · 핸디캡 +9,000 · 17타', '경기 −7,000 · 핸디캡 +1,000 · 15타',
    ]);
    const rows = (await details.allTextContents()).map(text => text.split(' · ').slice(0, 2).map(parse));
    const shown = (await card(page).locator('.font-mono').allTextContents()).map(parse);
    expect(rows.map(([play, adjust]) => play + adjust)).toEqual(shown);
    expect(shown.reduce((a, b) => a + b, 0)).toBe(0);
    if (i === 0) await button(page, CANCEL).click();
  }
  await expect(page.getByText('라운드 완료', { exact: true })).toHaveCount(2);
  await expect(page.getByText('최종 정산이 위에')).toHaveCount(0);
  await expect(page.getByText('경기 후 핸디캡')).toHaveCount(0);
  await expect(card(page)).toContainText('핸디캡 1타당 1,000원');
  await expect(card(page)).toContainText('동점이면 0원');

  await expect(page.getByText('3번 홀 저장 완료')).toBeVisible();
  await page.reload();
  await expectCard(page, '최종 정산', finalTotals, CANCEL);
  // 3번 홀(2배)에서 D를 5타 → 4타로: 경기 27,000 / −1,000 / −25,000 / −1,000, 총타수 13 / 14 / 17 / 14.
  await button(page, '3번 홀 상세·정정').click();
  await page.getByRole('dialog').getByLabel('D 타수', { exact: true }).fill('4');
  await expect(page.getByRole('dialog').getByLabel('정정 전후 비교')).toContainText('핸디캡 적용 전');
  await page.getByRole('dialog').getByRole('button', { name: '변경 저장' }).click();
  await expectCard(page, '최종 정산', [21_000, -3_000, -15_000, -3_000], CANCEL);
  await button(page, CANCEL).click();
  await expectCard(page, '경기 정산', [27_000, -1_000, -25_000, -1_000], APPLY);
});

test('마지막 홀 저장을 두 번 눌러도 핸디캡이 적용되지 않는다', async ({ page }) => {
  const names = longNames.slice(0, 7);
  await openRound(page, { names, totalHoles: 1 });
  await button(page, '1번 홀 저장').evaluate((save: HTMLElement, label) => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    save.click();
    for (const at of [100, 600, 1100]) setTimeout(() => {
      const apply = [...document.querySelectorAll('button')].find(b => b.textContent === label)!;
      seen.push(apply.disabled ? '잠김' : '가능');
      apply.click();
    }, at);
  }, APPLY);
  await expect.poll(() => page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual(['잠김', '잠김', '잠김']);
  await expect(button(page, APPLY)).toBeEnabled();
  await expect(page.getByText('1번 홀 저장 완료')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('holsem.round.v1')!).handicapApplied)).toBeUndefined();
  await button(page, APPLY).click();
  await expectCard(page, '최종 정산', names.map(() => 0), CANCEL);
});

test('핸디캡 0원인 경기는 끝나면 바로 최종 정산이다', async ({ page }) => {
  await openRound(page, { holes: threeHoles, totalHoles: 3, rates: { handicap: 0 } });
  await expectCard(page, '최종 정산', playTotals);
  await expect(card(page)).not.toContainText('핸디캡');
});

test('계산을 확인할 수 없으면 경고하고 최종 정산이라고 하지 않는다', async ({ page }) => {
  // 저장 검사를 통과한 기록에서는 생기지 않는 상태이므로, 연 뒤에 숫자 검사를 실패시켜 만든다.
  const fail = (bad: number) => page.evaluate(n => {
    const original = Number.isSafeInteger;
    Number.isSafeInteger = value => value !== n && original(value);
  }, bad);
  const alert = card(page).getByRole('alert');
  await openRound(page, { holes: threeHoles, totalHoles: 3, extra: { handicapApplied: true } });
  await expectCard(page, '최종 정산', finalTotals, CANCEL);
  await fail(finalTotals[0]);
  await button(page, '규칙 보기').click();
  await page.keyboard.press('Escape');
  await expectCard(page, '경기 정산', playTotals);
  await expect(alert).toHaveText('정산 기록을 확인하세요. 핸디캡을 적용할 수 없습니다.');

  for (const handicap of [1000, 0]) {
    await openRound(page, { holes: threeHoles, totalHoles: 3, rates: { handicap } });
    await fail(playTotals[0]);
    await button(page, '규칙 보기').click();
    await page.keyboard.press('Escape');
    await expectCard(page, '경기 정산', playTotals);
    await expect(card(page)).toContainText('합계 확인 필요');
    await expect(card(page)).toContainText('금액 합계가 일치하지 않습니다.');
    await expect(alert).toHaveCount(handicap ? 1 : 0);
  }
});

for (const version of ['0.6.1', '0.7.0']) test(`${version}에서 저장한 끝난 경기는 같은 최종 금액으로 열린다`, async ({ page }) => {
  // 현재 홀 적용, 버디 0원. 이글 홀은 0.6.1 규칙 1배(6,000), 0.7.0 규칙 2배(12,000). 총타수 A 2, 나머지 4.
  await openRound(page, {
    holes: [hole(1, 4, [2, 4, 4, 4])], totalHoles: 1, rates: { birdie: 0 },
    extra: { multMode: 'current', handicapApplied: true, underParDouble: version === '0.7.0' ? true : undefined },
  });
  const play = version === '0.7.0' ? [12_000, -4_000, -4_000, -4_000] : [6_000, -2_000, -2_000, -2_000];
  await expectCard(page, '최종 정산', play.map((n, i) => n + (i ? 2_000 : -6_000)), CANCEL);
  await button(page, CANCEL).click();
  await expectCard(page, '경기 정산', play, APPLY);
});

for (const width of [320, 360, 390, 430]) test(`폭 ${width}px에서 100만 원이 넘는 금액과 긴 별칭이 넘치거나 잘리지 않는다`, async ({ page }) => {
  await page.setViewportSize({ width, height: 740 });
  const holes = Array.from({ length: 18 }, (_, i) => hole(i + 1, 4, longNames.map((_, j) => j ? 20 - j : 1)));
  await openRound(page, { names: longNames, holes, rates: { unit: 9_999_999, birdie: 9_999_999, handicap: 9_999_999 } });
  await expect(card(page).locator('.font-mono').first()).toHaveText(/^\+[\d,]{13,}원$/);
  await expectFits(page, 'section');
  await button(page, APPLY).click();
  await expect(card(page).getByRole('heading')).toHaveText('최종 정산');
  await expectFits(page, 'section');
});
