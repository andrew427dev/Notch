import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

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

test('이전 Notch 기록을 바꾸지 않고 백업 형식으로 내려받는다', async ({ page }) => {
  const library = { version: 1, revision: 3, presets: [], rounds: [{ id: 'old-round', title: '가상 경기' }] };
  await page.goto('/');
  await page.evaluate(data => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('golf-ledger', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('library');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('library', 'readwrite');
      tx.objectStore('library').put(data, 'current');
      tx.oncomplete = () => { open.result.close(); resolve(); };
    };
  }), library);
  await page.reload();
  await expect(page.getByRole('heading', { name: '이전 Notch 기록 · 경기 1개' })).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '이전 기록 내려받기' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^notch-0\.4-backup-\d{4}-\d\d-\d\d\.json$/);
  expect(JSON.parse(await readFile(await download.path(), 'utf8'))).toEqual({ format: 'golf-ledger', schemaVersion: 1, data: library });
  const kept = await page.evaluate(() => new Promise(resolve => {
    const open = indexedDB.open('golf-ledger');
    open.onsuccess = () => { const get = open.result.transaction('library').objectStore('library').get('current'); get.onsuccess = () => { open.result.close(); resolve(get.result); }; };
  }));
  expect(kept).toEqual(library);
});
