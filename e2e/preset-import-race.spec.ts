import {expect, test, type Page} from '@playwright/test'
import {defaults} from '../src/engine'
import type {Library} from '../src/records'

function preset(filename: string, name: string, unit: number) {
  const rules = defaults()
  rules.games[0].unit = unit
  const data = {format: 'golf-ledger-preset', schemaVersion: 1, name, rules}
  return {name: filename, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data))}
}

// The picker and its File objects are real. Only the completion of the first
// read is controlled, so these cases do not depend on disk speed.
async function holdFirstRead(page: Page, fail: boolean) {
  const gate = await page.evaluateHandle(fail => {
    const read = File.prototype.text
    let release: (() => void) | undefined
    File.prototype.text = async function() {
      if (this.name !== 'first.json') return read.call(this)
      const content = await read.call(this)
      await new Promise<void>(resolve => { release = resolve })
      if (fail) throw new Error('지연된 파일 읽기 오류')
      return content
    }
    return {
      waiting: () => !!release,
      finish: async () => {
        if (!release) throw Error('파일 읽기 대기 없음')
        File.prototype.text = read
        release()
        // Let the read's continuation, React render and draft effect settle.
        await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
      }
    }
  }, fail)
  await page.locator('input[type=file]').setInputFiles(preset('first.json', '먼저 선택', 7))
  await expect.poll(() => gate.evaluate(control => control.waiting())).toBe(true)
  return gate
}

async function savedLibrary(page: Page): Promise<Library> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('golf-ledger', 1)
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    try {
      return await new Promise<Library>((resolve, reject) => {
        const read = db.transaction('library').objectStore('library').get('current')
        read.onsuccess = () => resolve(read.result)
        read.onerror = () => reject(read.error)
      })
    } finally {
      db.close()
    }
  })
}

const draft = (page: Page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('notch-rule-draft') ?? 'null'))
const nameField = (page: Page) => page.getByLabel('프리셋 이름', {exact: true})

test.beforeEach(async ({page}) => {
  await page.goto('/#/presets')
  await page.getByRole('button', {name: '프리셋 만들기', exact: true}).click()
  await nameField(page).fill('보존할 원래 프리셋')
  await page.getByRole('button', {name: '프리셋 저장', exact: true}).click()
  await expect(page).toHaveURL(/#\/presets$/)
  await expect(page.getByRole('heading', {name: '보존할 원래 프리셋', level: 3, exact: true})).toBeVisible()
})

for (const fail of [false, true]) {
  test(`a late preset read ${fail ? 'failure' : 'success'} preserves the newer edited draft`, async ({page}) => {
    const before = await savedLibrary(page)
    const gate = await holdFirstRead(page, fail)
    await page.locator('input[type=file]').setInputFiles(preset('second.json', '두 번째 선택', 29))
    await expect(nameField(page)).toHaveValue('두 번째 선택')
    await nameField(page).fill('직접 편집한 두 번째 초안')
    await expect.poll(() => draft(page)).toMatchObject({name: '직접 편집한 두 번째 초안', rules: {games: [{unit: 29}]}})
    const edited = await draft(page)

    await gate.evaluate(control => control.finish())
    await expect(nameField(page)).toHaveValue(edited.name)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('alert')).toHaveCount(0)
    expect(await draft(page)).toEqual(edited)
    expect(await savedLibrary(page)).toEqual(before)
    await page.reload()
    await expect(nameField(page)).toHaveValue(edited.name)
    expect(await draft(page)).toEqual(edited)
  })
}

test('a newer invalid selection keeps its error when the earlier valid file finishes on the same screen', async ({page}) => {
  const before = await savedLibrary(page)
  const gate = await holdFirstRead(page, false)
  await page.locator('input[type=file]').setInputFiles({
    name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{}')
  })
  const error = page.getByRole('alert')
  await expect(error).toBeVisible()
  const message = await error.innerText()
  await gate.evaluate(control => control.finish())
  await expect(page).toHaveURL(/#\/presets$/)
  await expect(error).toHaveText(message)
  expect(await draft(page)).toBeNull()
  expect(await savedLibrary(page)).toEqual(before)
})

test('leaving and revisiting the preset list invalidates the earlier visit’s pending read', async ({page}) => {
  const before = await savedLibrary(page)
  const gate = await holdFirstRead(page, false)
  await page.getByRole('link', {name: 'Notch 홈', exact: true}).click()
  await expect(page.getByRole('heading', {name: '나의 라운드', exact: true})).toBeVisible()
  await page.getByRole('button', {name: '나만의 프리셋', exact: true}).click()
  await expect(page.getByRole('button', {name: '프리셋 가져오기', exact: true})).toBeVisible()
  await gate.evaluate(control => control.finish())
  await expect(page).toHaveURL(/#\/presets$/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(await draft(page)).toBeNull()
  expect(await savedLibrary(page)).toEqual(before)
})

test('cancelling file selection and declining replacement preserve the draft; the same file can be selected again', async ({page}) => {
  const before = await savedLibrary(page)
  await page.getByRole('button', {name: '프리셋 만들기', exact: true}).click()
  await nameField(page).fill('교체 전 초안')
  await expect.poll(() => draft(page)).toMatchObject({name: '교체 전 초안'})
  await page.getByRole('button', {name: '이전 화면', exact: true}).click()
  const picker = page.locator('input[type=file]')
  await expect(page.getByRole('button', {name: '프리셋 가져오기', exact: true})).toBeVisible()
  await picker.dispatchEvent('cancel')
  expect(await draft(page)).toMatchObject({name: '교체 전 초안'})
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const sameFile = preset('same.json', '선택한 파일', 12)
  await picker.setInputFiles(sameFile)
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', {name: '취소', exact: true}).click()
  expect(await draft(page)).toMatchObject({name: '교체 전 초안'})
  await expect(picker).toHaveValue('')
  await picker.setInputFiles(sameFile)
  await page.getByRole('button', {name: '초안 대신 새로 작성', exact: true}).click()
  await expect(nameField(page)).toHaveValue('선택한 파일')
  expect(await savedLibrary(page)).toEqual(before)
})

test('opening another file chooser invalidates the pending read before choosing the next file', async ({page}) => {
  const before = await savedLibrary(page)
  await page.getByRole('button', {name: '프리셋 만들기', exact: true}).click()
  await nameField(page).fill('파일 선택 중 보존할 초안')
  await expect.poll(() => draft(page)).toMatchObject({name: '파일 선택 중 보존할 초안'})
  const originalDraft = await draft(page)
  await page.getByRole('button', {name: '이전 화면', exact: true}).click()
  await expect(page.getByRole('button', {name: '프리셋 가져오기', exact: true})).toBeVisible()
  const gate = await holdFirstRead(page, false)

  const opening = page.waitForEvent('filechooser')
  await page.getByRole('button', {name: '프리셋 가져오기', exact: true}).click()
  const chooser = await opening
  await gate.evaluate(control => control.finish())
  await expect(page).toHaveURL(/#\/presets$/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(await draft(page)).toEqual(originalDraft)
  expect(await savedLibrary(page)).toEqual(before)

  await chooser.setFiles(preset('second.json', '나중에 고른 파일', 31))
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(await draft(page)).toEqual(originalDraft)
  await page.getByRole('button', {name: '초안 대신 새로 작성', exact: true}).click()
  await expect(nameField(page)).toHaveValue('나중에 고른 파일')
  await expect.poll(() => draft(page)).toMatchObject({name: '나중에 고른 파일', rules: {games: [{unit: 31}]}})
  expect(await savedLibrary(page)).toEqual(before)
})
