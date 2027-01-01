import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const nameField = (page: Page, n: number) => page.getByLabel(`참가자 ${n} 이름`);
/** 칸에 보이는 기본 이름. 입력한 이름이 있으면 없다. */
const shownDefault = (page: Page, n: number) => nameField(page, n).locator('xpath=..').locator('[data-default-name]');

async function open(page: Page) {
  await page.goto('/');
  await expect(page.locator('#launch')).toHaveCount(0);
}
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('holsem.round.v1')!));

test('새 경기의 기본값은 4명, 18홀, 버디 보너스 0원, 핸디캡 1,000원, 현재 홀 적용이다', async ({ page }) => {
  await open(page);
  await expect(button(page, '4명')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('경기 후 핸디캡')).toHaveValue('1,000');
  const modes = page.getByRole('group', { name: '배판 적용 시점 선택' }).getByRole('button');
  await expect(modes).toHaveText(['현재 홀에 적용', '다음 홀에 적용']);
  await expect(modes.first()).toHaveAttribute('aria-pressed', 'true');
  const holes = page.getByRole('group', { name: '홀 수 선택' }).getByRole('button');
  await expect(holes).toHaveText(['9홀', '18홀']);
  await expect(holes.last()).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('버디 보너스')).toHaveValue('0');
  await expect(page.getByLabel('니어리스트 보너스')).toHaveValue('5,000');
  await page.getByLabel('버디 보너스').fill('5000');
  await page.getByLabel('경기 후 핸디캡').fill('300');
  await button(page, '기본값 복원').click();
  await expect(page.getByLabel('경기 후 핸디캡')).toHaveValue('1,000');
  await expect(page.getByLabel('버디 보너스')).toHaveValue('0');
  await button(page, '라운드 시작').click();
  await expect.poll(async () => (await saved(page))?.multMode).toBe('current');
  expect((await saved(page)).rates).toEqual({ unit: 1000, birdie: 0, near: 5000, handicap: 1000 });
  expect((await saved(page)).underParDouble).toBe(true);
});

test('이름 칸은 지우지 않고 바로 입력하고, 입력하지 않으면 기본 이름을 유지한다', async ({ page }) => {
  await open(page);
  const first = nameField(page, 1);
  await expect(shownDefault(page, 1)).toHaveText('A');
  await expect(shownDefault(page, 1)).toHaveCSS('opacity', '1');
  await first.click();
  await expect(shownDefault(page, 1)).toHaveCSS('opacity', '0.35');
  await page.keyboard.type('민수');
  await expect(first).toHaveValue('민수');
  await expect(shownDefault(page, 1)).toHaveCount(0);

  // 누르기만 하고 나가면 그대로다.
  await nameField(page, 2).click();
  await nameField(page, 3).click();
  await expect(shownDefault(page, 2)).toHaveText('B');
  await expect(shownDefault(page, 2)).toHaveCSS('opacity', '1');
  // 공백만 입력하거나 입력한 이름을 지우고 나가면 기본 이름으로 돌아간다.
  await page.keyboard.type('  ');
  await nameField(page, 4).click();
  await page.keyboard.type('영희');
  await expect(shownDefault(page, 3)).toHaveText('C');
  await nameField(page, 4).fill('');
  // 입력한 이름은 다시 눌러 이어서 고친다.
  await first.click();
  await page.keyboard.press('End');
  await page.keyboard.type('형');
  await expect(first).toHaveValue('민수형');

  await button(page, '라운드 시작').click();
  await expect.poll(async () => (await saved(page))?.names).toEqual(['민수형', 'B', 'C', 'D']);
});

test('한글을 조합하는 동안 기본 이름이 섞이지 않는다', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', '조합 입력 흉내는 Chromium에서만 된다. 실제 iPhone에서 확인한다.');
  await open(page);
  await nameField(page, 1).click();
  const client = await context.newCDPSession(page);
  for (const text of ['ㅁ', '미', '민']) {
    await client.send('Input.imeSetComposition', { text, selectionStart: 1, selectionEnd: 1 });
    await expect(nameField(page, 1)).toHaveValue(text);
    await expect(shownDefault(page, 1)).toHaveCount(0);
  }
  await client.send('Input.insertText', { text: '민' });
  await client.send('Input.imeSetComposition', { text: '수', selectionStart: 1, selectionEnd: 1 });
  await client.send('Input.insertText', { text: '수' });
  await expect(nameField(page, 1)).toHaveValue('민수');
});

test('인원을 줄였다 늘려도 입력한 이름이 남는다', async ({ page }) => {
  await open(page);
  await button(page, '8명').click();
  await nameField(page, 8).fill('여덟째');
  await button(page, '3명').click();
  await expect(page.getByLabel(/^참가자 \d 이름$/)).toHaveCount(3);
  await button(page, '8명').click();
  await expect(nameField(page, 8)).toHaveValue('여덟째');
  await expect(shownDefault(page, 7)).toHaveText('G');
});

for (const players of [3, 7, 8]) test(`${players}명 긴 이름으로 시작하고 새로고침해도 이어진다`, async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page);
  await button(page, `${players}명`).click();
  const names = Array.from({ length: players }, (_, i) => `가나다라마${i + 1}`);
  for (const [i, name] of names.entries()) await nameField(page, i + 1).fill(name);
  await button(page, '파3').click();
  await button(page, '9홀').click();
  const fits = async () => expect(await page.evaluate(() => {
    const root = document.getElementById('root')!;
    return Math.max(document.documentElement.scrollWidth - innerWidth, root.scrollWidth - root.clientWidth);
  })).toBeLessThanOrEqual(0);
  await fits();
  await button(page, '라운드 시작').click();
  await page.getByLabel(`${names[0]} 타수`, { exact: true }).fill('2');
  await button(page, `${players}번 ${names[players - 1]} 니어리스트`).click();
  await fits();
  await button(page, '1번 홀 저장').click();
  await expect(page.getByText('1번 홀 저장 완료')).toBeVisible();
  await page.reload();
  await expect(page.locator('#launch')).toHaveCount(0);
  await expect(page.getByText('합계 0원 확인')).toBeVisible();
  await expect(button(page, '2번 홀 저장')).toBeVisible();
  await fits();
  await button(page, '1번 홀 상세·정정').click();
  await fits();
  await page.getByRole('dialog').getByLabel(`${names[1]} 타수`, { exact: true }).fill('5');
  await page.getByRole('dialog').getByRole('button', { name: '변경 저장' }).click();
  await expect(page.getByText('합계 0원 확인')).toBeVisible();
  expect((await saved(page)).names).toEqual(names);
});

test('입력 칸은 iPhone이 확대하지 않는 16px 이상이고 긴 값도 잘리지 않는다', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page);
  await button(page, '8명').click();
  const names = Array.from({ length: 8 }, (_, i) => `홍길동선생${'가나다라마바사아'[i]}`);
  for (const [i, name] of names.entries()) await nameField(page, i + 1).fill(name);
  const amounts = ['타당 금액', '버디 보너스', '니어리스트 보너스', '경기 후 핸디캡'];
  for (const label of amounts) await page.getByLabel(label, { exact: true }).fill('9,999,999');
  const check = () => page.locator('input').evaluateAll(inputs => (inputs as HTMLInputElement[]).map(input => ({
    label: input.getAttribute('aria-label'), size: parseFloat(getComputedStyle(input).fontSize), cut: input.scrollWidth - input.clientWidth,
  })));
  const setup = await check();
  expect(setup).toHaveLength(12);
  for (const input of setup) { expect(input.size, input.label!).toBeGreaterThanOrEqual(16); expect(input.cut, input.label!).toBeLessThanOrEqual(0); }
  await button(page, '라운드 시작').click();
  for (const name of names) await page.getByLabel(`${name} 타수`, { exact: true }).fill('20');
  const round = await check();
  expect(round).toHaveLength(8);
  for (const input of round) { expect(input.size, input.label!).toBeGreaterThanOrEqual(16); expect(input.cut, input.label!).toBeLessThanOrEqual(0); }
});
