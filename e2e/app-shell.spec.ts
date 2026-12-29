import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

test('한 번 연 뒤에는 연결이 끊겨도 다시 열린다', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright의 WebKit은 서비스 워커 오프라인 전환을 흉내 내지 못한다. 실제 iPhone에서 확인한다.');
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#launch')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '라운드 시작' })).toBeVisible();
});

test('이전 기록이 없으면 안내도 저장소도 만들지 않는다', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#launch')).toHaveCount(0);
  await expect(page.getByText('이전 Notch 기록')).toHaveCount(0);
  expect(await page.evaluate(async () => (await indexedDB.databases()).map(db => db.name))).not.toContain('golf-ledger');
});

const library = { version: 1, revision: 3, presets: [], rounds: [{ id: 'old-round', title: '가상 경기' }] };
const backup = (data: unknown) => ({ format: 'golf-ledger', schemaVersion: 1, data });

/** 0.4.3과 같은 저장소에 값을 넣는다. */
const seed = (page: Page, entries: Record<string, unknown>) => page.evaluate(values => new Promise<void>((resolve, reject) => {
  const open = indexedDB.open('golf-ledger', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('library');
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const tx = open.result.transaction('library', 'readwrite');
    for (const [key, value] of Object.entries(values)) tx.objectStore('library').put(value, key);
    tx.oncomplete = () => { open.result.close(); resolve(); };
  };
}), entries);
const stored = (page: Page, key: string) => page.evaluate(name => new Promise(resolve => {
  const open = indexedDB.open('golf-ledger');
  open.onsuccess = () => { const get = open.result.transaction('library').objectStore('library').get(name); get.onsuccess = () => { open.result.close(); resolve(get.result); }; };
}), key);
async function save(page: Page, name: string) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name, exact: true }).click()]);
  return { name: download.suggestedFilename(), data: JSON.parse(await readFile(await download.path(), 'utf8')) };
}

test('이전 Notch 기록을 바꾸지 않고 백업 형식으로 내려받는다', async ({ page }) => {
  await page.goto('/');
  await seed(page, { current: library });
  await page.reload();
  await expect(page.getByRole('heading', { name: '이전 Notch 기록 · 경기 1개' })).toBeVisible();
  await expect(page.getByRole('button', { name: '복원 전 보관본 내려받기' })).toHaveCount(0);
  const file = await save(page, '이전 기록 내려받기');
  expect(file.name).toMatch(/^notch-0\.4-backup-\d{4}-\d\d-\d\d\.json$/);
  expect(file.data).toEqual(backup(library));
  expect(await stored(page, 'current')).toEqual(library);
});

test('안내가 열린 뒤 이전 버전에서 저장한 기록도 내려받는다', async ({ page }) => {
  await page.goto('/');
  await seed(page, { current: library });
  await page.reload();
  await expect(page.getByRole('heading', { name: '이전 Notch 기록 · 경기 1개' })).toBeVisible();
  const newer = { ...library, revision: 4, rounds: [...library.rounds, { id: 'new-round', title: '가상 경기 2' }] };
  await seed(page, { current: newer });
  expect((await save(page, '이전 기록 내려받기')).data).toEqual(backup(newer));
  await expect(page.getByRole('heading', { name: '이전 Notch 기록 · 경기 2개' })).toBeVisible();
});

test('복원 전 보관본만 있어도 내려받는다', async ({ page }) => {
  await page.goto('/');
  const point = { data: library, createdAt: '2026-12-01T00:00:00.000Z' };
  await seed(page, { current: { version: 1, revision: 4, presets: [], rounds: [] }, 'before-restore': point });
  await page.reload();
  await expect(page.getByRole('button', { name: '복원 전 보관본 내려받기' })).toBeVisible();
  await expect(page.getByRole('button', { name: '이전 기록 내려받기' })).toHaveCount(0);
  const file = await save(page, '복원 전 보관본 내려받기');
  expect(file.name).toMatch(/^notch-0\.4-before-restore-/);
  expect(file.data).toEqual(backup(library));
  expect(await stored(page, 'before-restore')).toEqual(point);
});

test('이전 기록을 읽지 못하면 알리고 다시 시도할 수 있다', async ({ page }) => {
  await page.goto('/');
  await seed(page, { current: library });
  await page.addInitScript(() => {
    const open = IDBFactory.prototype.open;
    const broken = window as unknown as { legacyBroken: boolean };
    broken.legacyBroken = true;
    IDBFactory.prototype.open = function (name: string, version?: number) {
      if (name === 'golf-ledger' && broken.legacyBroken) throw new DOMException('시험용 오류', 'UnknownError');
      return version === undefined ? open.call(this, name) : open.call(this, name, version);
    };
  });
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('이전 기록을 읽지 못했습니다');
  await expect(page.getByRole('button', { name: '이전 기록 내려받기' })).toHaveCount(0);
  await page.evaluate(() => { (window as unknown as { legacyBroken: boolean }).legacyBroken = false; });
  await page.getByRole('button', { name: '다시 시도' }).click();
  await expect(page.getByRole('heading', { name: '이전 Notch 기록 · 경기 1개' })).toBeVisible();
  await expect(page.getByText('읽지 못했습니다')).toHaveCount(0);
});

test('내용이 손상된 이전 기록도 없다고 하지 않는다', async ({ page }) => {
  await page.goto('/');
  await seed(page, { current: { version: 1, rounds: 'broken' } });
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('이전 기록을 읽지 못했습니다');
});
