import { expect, test, type Page } from '@playwright/test';
import { button, expectFits, hole, longNames, openRound, type Hole } from './helpers';

const savedHoles = (page: Page): Promise<Hole[]> => page.evaluate(() => JSON.parse(localStorage.getItem('holsem.round.v1')!).holes);
const box = async (page: Page, name: string) => (await button(page, name).boundingBox())!;
const barHeight = (page: Page) => page.locator('[data-save-bar]').evaluate(el => el.getBoundingClientRect().height);

for (const names of [['민준', '서연', '지훈', '하은'], longNames]) for (const [width, height] of [[390, 664], [320, 568]])
  test(`${names.length}명 ${width}×${height}에서 스크롤 없이 저장 버튼이 모두 보인다`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openRound(page, { names });
    await page.waitForTimeout(400); // 나타나는 움직임이 끝난 뒤
    const visible = await button(page, '1번 홀 저장').evaluate(el => {
      const r = el.getBoundingClientRect();
      const on = [[r.left + 20, r.top + 3], [r.right - 20, r.bottom - 3], [r.left + r.width / 2, r.top + r.height / 2]]
        .every(([x, y]) => el.contains(document.elementFromPoint(x, y)));
      return { scroll: document.getElementById('root')!.scrollTop, top: r.top >= 0, bottom: r.bottom <= innerHeight, on };
    });
    expect(visible).toEqual({ scroll: 0, top: true, bottom: true, on: true });
    // 입력 칸을 지나치게 가리지 않는다.
    expect(await barHeight(page)).toBeLessThanOrEqual(104);
    // 점수표까지 내려가면 입력 영역과 함께 지나간다.
    await page.getByRole('heading', { name: '점수표' }).scrollIntoViewIfNeeded();
    await page.locator('#root').evaluate(root => root.scrollTo(0, root.scrollHeight));
    await expect(button(page, '1번 홀 저장')).not.toBeInViewport();
  });

test('바꾼 타수 안내가 나타나거나 사라져도 저장 버튼이 움직이지 않는다', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 664 });
  await openRound(page, { names: longNames });
  const notice = page.getByText('바꾼 타수가 없습니다. 모두 파로 저장됩니다.');
  const field = page.getByLabel(`${longNames[7]} 타수`, { exact: true });
  for (const place of ['stuck', 'end'] as const) {
    // 'end'는 입력 영역 끝까지 내려가 버튼이 제자리에 놓인 상태다.
    if (place === 'end') await page.getByText('타당 1,000원').evaluate(el => el.scrollIntoView({ block: 'end' }));
    await page.waitForTimeout(400);
    await expect(notice).toBeVisible();
    await expect(button(page, '1번 홀 저장')).toHaveAccessibleDescription('바꾼 타수가 없습니다. 모두 파로 저장됩니다.');
    const before = { ...await box(page, '1번 홀 저장'), bar: await barHeight(page) };
    await field.evaluate((el: HTMLInputElement) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, '5');
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(notice).toBeHidden();
    await expect(button(page, '1번 홀 저장')).toHaveAccessibleDescription('');
    expect({ ...await box(page, '1번 홀 저장'), bar: await barHeight(page) }).toEqual(before);
    await button(page, `${longNames[7]} E로 복귀`).evaluate((el: HTMLElement) => el.click());
    await expect(notice).toBeVisible();
    expect({ ...await box(page, '1번 홀 저장'), bar: await barHeight(page) }).toEqual(before);
  }
  await field.fill('0');
  await expect(notice).toBeHidden();
  await expect(button(page, '타수를 모두 입력하세요')).toBeDisabled();
});

/** 저장 버튼이 있던 바로 그 자리를 정해진 시각(ms)에 누른다. 시각은 페이지 안에서 재므로 느린 기기에서도 순서가 같다. */
async function tapSamePlace(page: Page, times: number[]) {
  // 버튼이 화면 아래에 붙어 있어 다음 홀에서도 자리가 같은 크기다.
  await page.setViewportSize({ width: 390, height: 664 });
  await page.locator('#root').evaluate(root => root.scrollTo(0, 0));
  const r = await box(page, '1번 홀 저장');
  await page.evaluate(({ x, y, times }) => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    for (const at of times) setTimeout(() => {
      const target = document.elementFromPoint(x, y)!.closest('button')!;
      const notice = [...document.querySelectorAll('p')].find(p => p.textContent?.startsWith('바꾼 타수가 없습니다'));
      seen.push(`${target.textContent?.trim()} ${target.disabled ? '잠김' : '가능'}${notice && getComputedStyle(notice).visibility === 'visible' ? ' 안내' : ''}`);
      target.click();
    }, at);
  }, { x: r.x + r.width / 2, y: r.y + r.height / 2, times });
  const seen = () => page.evaluate(() => (window as unknown as { seen: string[] }).seen);
  await expect.poll(async () => (await seen()).length).toBe(times.length);
  return seen();
}

test('저장 버튼을 1초 안에 두 번 눌러도 한 홀만 저장된다', async ({ page }) => {
  await openRound(page);
  await page.getByLabel('A 타수', { exact: true }).fill('5');
  expect(await tapSamePlace(page, [0, 200, 700, 990])).toEqual(
    ['1번 홀 저장 가능', '2번 홀 저장 잠김 안내', '2번 홀 저장 잠김 안내', '2번 홀 저장 잠김 안내']);
  await expect(page.getByText('1번 홀 저장 완료')).toBeVisible();
  await expect(button(page, '2번 홀 저장')).toBeEnabled();
  expect((await savedHoles(page)).map(h => h.strokes)).toEqual([[5, 4, 4, 4]]);
});

test('잠금이 풀린 직후 누르면 안내를 보인 그 홀 하나만 저장되고 다시 잠긴다', async ({ page }) => {
  await openRound(page);
  await page.getByLabel('A 타수', { exact: true }).fill('5');
  expect(await tapSamePlace(page, [0, 1300, 1500, 2200])).toEqual(
    ['1번 홀 저장 가능', '2번 홀 저장 가능 안내', '3번 홀 저장 잠김 안내', '3번 홀 저장 잠김 안내']);
  await expect(page.getByText('2번 홀 저장 완료')).toBeVisible();
  expect((await savedHoles(page)).map(h => h.strokes)).toEqual([[5, 4, 4, 4], [4, 4, 4, 4]]);
});

test('실제로 두 번 눌러도 한 홀만, 모두 파인 홀도 한 번에 저장된다', async ({ page }) => {
  await openRound(page);
  await expect(page.getByText('바꾼 타수가 없습니다. 모두 파로 저장됩니다.')).toBeVisible();
  await button(page, '1번 홀 저장').dblclick();
  await expect(page.getByText('1번 홀 저장 완료')).toBeVisible();
  await expect(button(page, '2번 홀 저장')).toBeEnabled();
  expect((await savedHoles(page)).map(h => h.strokes)).toEqual([[4, 4, 4, 4]]);
  await button(page, '2번 홀 저장').click();
  await expect(page.getByText('2번 홀 저장 완료')).toBeVisible();
  expect(await savedHoles(page)).toHaveLength(2);
});

for (const [width, size] of [[390, 100], [390, 150], [390, 200], [320, 150], [320, 200]]) test(`폭 ${width}px, 글자 크기 ${size}%에서 탭으로 옮긴 칸이 머리글이나 저장 버튼에 가리지 않는다`, async ({ page }) => {
  await page.setViewportSize({ width, height: 664 });
  await openRound(page, { names: longNames });
  await page.evaluate(percent => { document.documentElement.style.fontSize = `${percent}%`; }, size);
  const fields = page.locator('input');
  await expect(fields).toHaveCount(8);
  const clear = () => page.evaluate(() => {
    const r = document.activeElement!.getBoundingClientRect();
    const bar = document.querySelector('[data-save-bar]')!;
    const limit = bar.contains(document.activeElement) ? innerHeight : bar.getBoundingClientRect().top;
    return { label: document.activeElement!.getAttribute('aria-label'), top: r.top >= document.querySelector('header')!.getBoundingClientRect().bottom, bottom: r.bottom <= limit };
  });
  const walk = async (key: string, last: string) => {
    const seen: (string | null)[] = [];
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press(key);
      const now = await clear();
      expect(now, `${key} ${now.label}`).toMatchObject({ top: true, bottom: true });
      seen.push(now.label);
      if (now.label === last) break;
    }
    return seen;
  };
  await fields.first().focus();
  expect(await walk('Tab', `${longNames[7]} 타수`)).toEqual(expect.arrayContaining(longNames.slice(1).map(n => `${n} 타수`)));
  expect(await walk('Shift+Tab', `${longNames[0]} 타수`)).toContain(`${longNames[0]} 타수`);
});

test('타수 칸을 고른 채 내려간 뒤 다른 창에서 돌아와도 화면이 튀지 않는다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await openRound(page, { names: longNames });
  await page.locator('input').nth(1).focus();
  const before = await page.locator('#root').evaluate(root => { root.scrollTo(0, root.scrollHeight); return root.scrollTop; });
  expect(before).toBeGreaterThan(500);
  // 돌아오면 브라우저가 같은 칸에 스크롤 없이 초점을 다시 준다. Ctrl+Tab으로 오면 Tab을 떼는 신호도 들어온다.
  await page.locator('input').nth(1).evaluate((el: HTMLInputElement) => {
    el.blur();
    el.focus({ preventScroll: true });
    el.dispatchEvent(new KeyboardEvent('keyup', { key: 'Tab', ctrlKey: true, bubbles: true }));
  });
  await page.waitForTimeout(300);
  await expect(page.locator('input').nth(1)).toBeFocused();
  expect(await page.locator('#root').evaluate(root => root.scrollTop)).toBe(before);
});

test('높이가 낮은 화면에서는 저장 버튼 고정을 푼다', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await openRound(page);
  const bar = page.locator('[data-save-bar]');
  await expect(bar).toHaveCSS('position', 'static');
  await expect(page.locator('#root')).toHaveCSS('scroll-padding-bottom', '20px');
  await page.setViewportSize({ width: 390, height: 664 });
  await expect(bar).toHaveCSS('position', 'sticky');
  await expect(page.locator('#root')).toHaveCSS('scroll-padding-bottom', '128px');
});

for (const width of [320, 360, 390, 430]) test(`폭 ${width}px에서 8명의 긴 별칭과 저장 버튼 영역이 넘치거나 잘리지 않는다`, async ({ page }) => {
  await page.setViewportSize({ width, height: 740 });
  await openRound(page, { names: longNames, holes: [1, 2].map(n => hole(n, 4, longNames.map((_, i) => i ? 20 - i : 1))), par: 3 });
  await expect(page.locator('[data-save-bar]')).toBeVisible();
  await expectFits(page, '[data-save-bar], [data-save-bar] ~ *, section');
});

test('입력 안내가 한 글자만 다음 줄로 넘어가지 않고 파6 홀인원에 오버파가 없다', async ({ page }) => {
  for (const multMode of ['current', 'next']) {
    await openRound(page, { extra: { multMode } });
    for (const width of [320, 360, 375, 390, 393, 402, 412, 430]) {
      await page.setViewportSize({ width, height: 740 });
      for (const par of [3, 4, 5, 6]) {
        await button(page, `파${par}`).click();
        const lines = await page.getByText('버디는 계산 타수 1타 차감').locator('xpath=..').evaluate(el => {
          const found = new Map<number, string>();
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          const range = document.createRange();
          for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null)
            for (let i = 0; i < node.length; i++) {
              range.setStart(node, i); range.setEnd(node, i + 1);
              const top = Math.round(range.getBoundingClientRect().top);
              found.set(top, (found.get(top) ?? '') + node.data[i]);
            }
          return [...found.values()];
        });
        expect(lines, `${multMode} ${width}px`).toEqual([`버디 이상이나 파${par} ${{ 3: 5, 4: 7, 5: 8, 6: 9 }[par]}타 이상이면 ${multMode === 'current' ? '이' : '다음'} 홀 2배`, '버디는 계산 타수 1타 차감']);
      }
    }
  }
  await page.getByLabel('A 타수', { exact: true }).fill('1');
  await expect(page.getByText('1타 · −5', { exact: true })).toBeVisible();
  await expect(page.locator('body')).not.toContainText('오버파');
  await button(page, '1번 홀 저장').click();
  await expect(page.getByRole('table', { name: '홀별 타수와 배수' }).getByTitle('홀인원 · −5', { exact: true })).toBeVisible();
  await button(page, '1번 홀 상세·정정').click();
  await expect(page.getByRole('dialog')).toContainText('홀인원');
  expect(await page.content()).not.toContain('오버파');
});
