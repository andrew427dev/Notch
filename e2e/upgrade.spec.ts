import { execFile } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { expect, test } from '@playwright/test';

const types: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webmanifest': 'application/manifest+json',
};

// 0.4.3은 `golf-ledger-`로 시작하는 캐시를 쓴다. 이름이 바뀌면 이전 버전의 캐시를 찾지도 정리하지도 못한다.
test('이전 버전이 설치된 기기에서 새 버전으로 바뀌고 이전 캐시를 이어받는다', async ({ page }) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'notch-upgrade-'));
  // 이전 버전 역할: 제목만 다른 빌드에 0.4.3의 캐시 이름 형식을 붙인다.
  await cp('dist', path.join(dir, 'dist'), { recursive: true });
  const index = path.join(dir, 'dist/index.html');
  await writeFile(index, (await readFile(index, 'utf8')).replace(/<title>.*?<\/title>/, '<title>이전 버전</title>'));
  await promisify(execFile)(process.execPath, [path.resolve('scripts/cache.mjs')], { cwd: dir });
  const oldCache = 'golf-ledger-0123456789abcdef';
  const worker = path.join(dir, 'dist/sw.js');
  await writeFile(worker, (await readFile(worker, 'utf8')).replace(/cacheName="[^"]+"/, `cacheName="${oldCache}"`));

  let root = path.join(dir, 'dist');
  const server = createServer((request, response) => {
    const name = new URL(request.url ?? '/', 'http://localhost').pathname;
    readFile(path.join(root, name === '/' ? 'index.html' : name)).then(
      body => response.writeHead(200, { 'content-type': types[path.extname(name) || '.html'] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(body),
      () => response.writeHead(404).end(),
    );
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  try {
    await page.goto(url);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await expect(page).toHaveTitle('이전 버전');
    expect(await page.evaluate(() => caches.keys())).toContain(oldCache);

    root = path.resolve('dist');
    await expect(async () => {
      await page.goto(url);
      await expect(page).toHaveTitle('Notch · 골프 스트로크 정산', { timeout: 1000 });
    }).toPass({ timeout: 20_000 });
    await expect(page.getByRole('button', { name: '라운드 시작' })).toBeVisible();

    const state = await page.evaluate(async () => {
      const entry = await (await caches.open('notch-worker-activation')).match('/.notch-sw-activation');
      return { names: await caches.keys(), activation: await entry?.json() as { active: string; previous: string[] } };
    });
    expect(state.activation.active).toMatch(/^golf-ledger-[0-9a-f]{16}$/);
    expect(state.activation.active).not.toBe(oldCache);
    expect(state.activation.previous).toEqual([oldCache]);
    expect(state.names).toEqual(expect.arrayContaining([oldCache, state.activation.active]));
  } finally {
    server.closeAllConnections();
    server.close();
    await rm(dir, { recursive: true, force: true });
  }
});
