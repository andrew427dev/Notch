import { expect, test } from '@playwright/test';
import { button, openRound } from './helpers';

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
