import { expect, type Page } from '@playwright/test';

export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
export const longNames = Array.from({ length: 8 }, (_, i) => `홍길동선생${'가나다라마바사아'[i]}`);

export type Hole = { hole: number; par: number; near: string; strokes: number[]; autoPar?: boolean[] };
export const hole = (n: number, par: number, strokes: number[]): Hole => ({ hole: n, par, near: 'none', strokes });

/** 저장된 경기를 넣고 연다. 따로 적지 않으면 네 명, 18홀, 다음 홀 적용, 0.7.0 이후의 배판 규칙이다. */
export async function openRound(page: Page, options: {
  names?: string[]; holes?: Hole[]; totalHoles?: number; rates?: Record<string, number>; extra?: Record<string, unknown>; par?: number;
} = {}) {
  const { names = ['A', 'B', 'C', 'D'], holes = [], totalHoles = 18, rates, extra, par = 4 } = options;
  await page.goto('/');
  await page.evaluate(round => localStorage.setItem('holsem.round.v1', JSON.stringify(round)), {
    version: 2, rates: { unit: 1000, birdie: 5000, near: 5000, handicap: 1000, ...rates }, startedAt: 1, savedAt: 1,
    names, par, totalHoles, multMode: 'next', underParDouble: true,
    draft: { hole: holes.length + 1, par, near: 'none', strokes: names.map(() => par), autoPar: names.map(() => true) }, holes, ...extra,
  });
  await page.reload();
  await expect(page.locator('#launch')).toHaveCount(0);
}
/** 가로 넘침이 없고 고른 영역 안의 글자가 잘리지 않는지 확인한다. 점수표는 표 안에서 따로 옆으로 밀리므로 뺀다. */
export async function expectFits(page: Page, selector: string) {
  expect(await page.evaluate(target => {
    const root = document.getElementById('root')!;
    const cut = [...document.querySelectorAll<HTMLElement>(target)].flatMap(box => [box, ...box.querySelectorAll<HTMLElement>('*')])
      .filter(el => !el.closest('.sr-only, svg, .overflow-x-auto') && (el.getClientRects().length > 0)
        && (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 || el.getBoundingClientRect().right > innerWidth + 0.5))
      .map(el => el.textContent);
    return { scroll: Math.max(document.documentElement.scrollWidth - innerWidth, root.scrollWidth - root.clientWidth), cut };
  }, selector)).toEqual({ scroll: 0, cut: [] });
}
