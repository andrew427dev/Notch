import {test, expect, type Page} from '@playwright/test'
import {captureState} from './capture-state'
import {defaults} from '../src/engine'
import {empty,exportBackup,setScore,type Saved} from '../src/records'

async function startRound(page: Page) {
  await page.goto('/#/setup')
  await page.getByLabel('코스 이름').fill('저장 검증')
  await page.getByRole('button', {name:'라운드 시작', exact:true}).click()
  await expect(page.getByRole('heading', {name:'01번 홀', exact:true})).toBeVisible()
}

async function storedRounds(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('golf-ledger', 1)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    try {
      return await new Promise<{id:string, scores:(number|null)[][]}[]>((resolve, reject) => {
        const request = db.transaction('library').objectStore('library').get('current')
        request.onsuccess = () => resolve(request.result.rounds)
        request.onerror = () => reject(request.error)
      })
    } finally { db.close() }
  })
}

// Queue reads on another connection so the app's write waits in IndexedDB's
// real transaction queue. Releasing the handle allows the transaction to finish.
async function holdScoreWrites(page: Page) {
  return page.evaluateHandle(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('golf-ledger', 1)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const tx = db.transaction('library', 'readwrite')
    const store = tx.objectStore('library')
    let hold = true
    const finished = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onabort = () => { db.close(); reject(tx.error) }
    })
    await new Promise<void>((resolve, reject) => {
      function keepOpen() {
        const read = store.get('current')
        read.onsuccess = () => {
          resolve()
          if (hold) keepOpen()
        }
        read.onerror = () => reject(read.error)
      }
      keepOpen()
    })
    return async () => { hold = false; await finished }
  })
}

test.describe('score transition guard', () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.metadata.hasScoreTransitionGuard === false, 'The published release predates the transition guard')
  })

  test('gross stepper saves seven after typing six and undo restores the typed six', async ({page}) => {
    await startRound(page)
    const first = page.getByLabel('선수 1 타수', {exact:true})
    await page.getByLabel('점수 표기', {exact:true}).selectOption('gross')
    // Exercise the very first edit after switching notation, without a blur or a settling delay.
    await first.fill('6')
    await page.getByRole('button', {name:'선수 1 한 타 늘리기', exact:true}).click()
    await expect(first).toHaveValue('7')
    await expect.poll(async () => (await storedRounds(page))[0].scores[0]).toEqual([7, null])
    await page.getByRole('button', {name:'직전 입력 복구', exact:true}).click()
    await expect(first).toHaveValue('6')
    await expect.poll(async () => (await storedRounds(page))[0].scores[0]).toEqual([6, null])
  })

  test('save the last hole and open results keeps the second player locked during a delayed write', async ({page}) => {
    await startRound(page)
    await page.getByRole('button', {name:'9번 홀', exact:true}).click()
    await expect(page.getByRole('heading', {name:'09번 홀', exact:true})).toBeVisible()
    const first = page.getByLabel('선수 1 타수', {exact:true})
    const second = page.getByLabel('선수 2 타수', {exact:true})
    await first.fill('+3')
    const release = await holdScoreWrites(page)
    try {
      await page.getByRole('button', {name:/^(?:현재 홀 저장·결과 보기|파로 채우고 결과 보기|결과 보기)$/, exact:true}).click()
      await expect(second).toBeDisabled({timeout:2500})
      await expect(second).toHaveValue('E')
      await expect(page.getByRole('heading', {name:'09번 홀', exact:true})).toBeVisible()
    } finally {
      await release.evaluate(unblock => unblock())
      await release.dispose()
    }
    const resume = page.getByRole('button', {name:'스코어카드 계속', exact:true})
    await expect(resume).toBeVisible()
    await expect(page).toHaveURL(/#\/result\//)
    await expect(page.getByRole('button', {name:'8개 미입력 홀 확인', exact:true})).toBeVisible()
    const scores = (await storedRounds(page))[0].scores
    expect(scores).toHaveLength(9)
    expect(scores[8]).toEqual([7, 4])
    expect(scores.slice(0, 8)).toEqual(Array.from({length:8}, () => [null, null]))
    await page.reload()
    await resume.click()
    await expect(page.getByRole('heading', {name:'09번 홀', exact:true})).toBeVisible()
    await expect(first).toHaveValue('+3')
    await expect(second).toHaveValue('E')
    await expect(page.locator('.score-row').nth(1)).toContainText('저장됨')
    expect((await storedRounds(page))[0].scores).toEqual(scores)
  })

  for (const move of ['hole', 'notation', 'results'] as const) {
    test(`${move} waits for an edited score and locks the other player until the transition finishes`, async ({page}) => {
      await startRound(page)
      if (move === 'results') {
        await page.getByRole('button', {name:'9번 홀', exact:true}).click()
        await expect(page.getByRole('heading', {name:'09번 홀', exact:true})).toBeVisible()
      }
      const hole = move === 'results' ? 8 : 0
      const first = page.getByLabel('선수 1 타수', {exact:true})
      const second = page.getByLabel('선수 2 타수', {exact:true})
      const notation = page.getByLabel('점수 표기', {exact:true})
      await first.fill('+1')
      const release = await holdScoreWrites(page)
      try {
        if (move === 'hole') await page.getByRole('button', {name:'2번 홀', exact:true}).click()
        if (move === 'notation') await notation.selectOption('gross')
        if (move === 'results') await page.getByRole('button', {name:/^(?:미입력으로 다음 홀|미입력 유지·결과 보기)$/, exact:true}).click()
        await expect(second).toBeDisabled({timeout:2500})
        await expect(second).toHaveValue('E')
        await expect(page.getByRole('heading', {name:move === 'results' ? '09번 홀' : '01번 홀', exact:true})).toBeVisible()
      } finally {
        await release.evaluate(unblock => unblock())
        await release.dispose()
      }

      if (move === 'hole') await expect(page.getByRole('heading', {name:'02번 홀', exact:true})).toBeVisible()
      if (move === 'notation') await expect(notation).toHaveValue('gross')
      if (move === 'results') {
        await expect(page).toHaveURL(/#\/result\//)
        await page.getByRole('button', {name:'스코어카드 계속', exact:true}).click()
        await expect(page.getByRole('heading', {name:'09번 홀', exact:true})).toBeVisible()
      }
      const scores = (await storedRounds(page))[0].scores
      expect(scores[hole]).toEqual([5, null])
      expect(scores.filter((_, i) => i !== hole).every(row => row.every(value => value === null))).toBe(true)
      await expect(second).toBeEnabled()
      await second.fill(move === 'notation' ? '3' : '-1')
      await second.press('Enter')
      const target = move === 'hole' ? 1 : hole
      const expected = scores.map(row => [...row])
      expected[target][1] = 3
      await expect.poll(async () => (await storedRounds(page))[0].scores).toEqual(expected)
    })
  }

  test('failed transition keeps the score draft focused and allows an explicit retry', async ({page}) => {
    await startRound(page)
    const first = page.getByLabel('선수 1 타수', {exact:true})
    const second = page.getByLabel('선수 2 타수', {exact:true})
    await first.fill('+1')
    const release = await holdScoreWrites(page)
    try {
      await page.evaluate(() => {
        const put = IDBObjectStore.prototype.put
        IDBObjectStore.prototype.put = function(...args: Parameters<typeof put>) {
          const request = put.apply(this, args)
          if (this.name === 'library' && args[1] === 'current') {
            IDBObjectStore.prototype.put = put
            this.transaction.abort()
          }
          return request
        }
      })
      await page.getByRole('button', {name:'2번 홀', exact:true}).click()
      await expect(second).toBeDisabled({timeout:2500})
    } finally {
      await release.evaluate(unblock => unblock())
      await release.dispose()
    }
    await expect(page.locator('.score-row').first()).toContainText('타수 저장에 실패')
    await expect(page.getByRole('heading', {name:'01번 홀', exact:true})).toBeVisible()
    await expect(first).toHaveValue('+1')
    await expect(first).toBeFocused()
    await expect(second).toBeEnabled()
    expect((await storedRounds(page))[0].scores[0]).toEqual([null, null])
    await page.getByRole('button', {name:'내 입력 다시 저장', exact:true}).click()
    await expect.poll(async () => (await storedRounds(page))[0].scores[0]).toEqual([5, null])
    await page.getByRole('button', {name:'2번 홀', exact:true}).click()
    await expect(page.getByRole('heading', {name:'02번 홀', exact:true})).toBeVisible()
    expect((await storedRounds(page))[0].scores.slice(0, 2)).toEqual([[5, null], [null, null]])
  })
})

test('reopening a consumed setup preserves one round and its saved score', async ({page}) => {
  await startRound(page)
  const url = page.url()
  await page.getByRole('button', {name:'선수 1 한 타 늘리기'}).click()
  await expect(page.getByLabel('선수 1 타수', {exact:true})).toHaveValue('+1')
  await page.getByRole('button', {name:'이전 화면'}).click()
  await expect(page.getByRole('heading', {name:'이미 시작한 라운드입니다'})).toBeVisible()
  await captureState(page,'86:1315')
  await page.getByRole('button', {name:'라운드 열기'}).click()
  await expect(page).toHaveURL(url)
  const rounds = await storedRounds(page)
  expect(rounds).toHaveLength(1)
  expect(rounds[0].scores[0]).toEqual([5, null])
})

test('course draft must be saved or discarded before filling par and opening results', async ({page}) => {
  await startRound(page)
  await page.getByText('코스 파·난도 수정', {exact:true}).click()
  await page.getByLabel('1번 파', {exact:true}).fill('5')
  await page.getByRole('button', {name:/^(?:현재 홀 저장·결과 보기|파로 채우고 결과 보기|결과 보기)$/,exact:true}).click()
  await expect(page.getByRole('alert')).toContainText('코스 변경')
  await expect(page.getByLabel('1번 파', {exact:true})).toHaveValue('5')
  expect((await storedRounds(page))[0].scores[0]).toEqual([null, null])
  await page.getByRole('button', {name:'코스 변경 저장'}).click()
  await expect(page.locator('.live-position')).toContainText('PAR 5')
  await page.getByRole('button', {name:/^(?:현재 홀 저장·결과 보기|파로 채우고 결과 보기|결과 보기)$/,exact:true}).click()
  await expect(page).toHaveURL(/#\/result\//)
  expect((await storedRounds(page))[0].scores.slice(0,2)).toEqual([[5,5],[null,null]])
})

test('a step after a failed blur cannot replace the draft with an increment of the old value', async ({page}) => {
  await startRound(page)
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function(...args: Parameters<typeof original>) {
      const result = original.apply(this, args)
      if (this.name==='library') {
        IDBObjectStore.prototype.put=original
        this.transaction.abort()
      }
      return result
    }
  })
  const input = page.getByLabel('선수 1 타수', {exact:true})
  await input.fill('+3')
  await page.getByRole('button', {name:'선수 1 한 타 늘리기'}).click()
  await expect(page.locator('.score-row').first()).toContainText('타수 저장에 실패')
  await expect(input).toHaveValue('+3')
  expect((await storedRounds(page))[0].scores[0]).toEqual([null,null])
})

test('archive backup opens its original range-limited scorecard and creates an explicit linked copy', async ({page})=>{
  const original:Saved={
    id:'legacy-overflow',title:'이전 버전 합성 기록',date:'2026-12-01',environment:'field',engine:'2.1.0',
    revision:0,events:[],rules:defaults(),players:['가','나'].map((name,i)=>({id:'p'+i,name,handicap:0})),
    holes:Array.from({length:18},(_,i)=>({par:4,si:i+1})),scores:Array.from({length:18},()=>[null,null])
  }
  original.rules.games[0].unit=1_000_000;original.rules.rate=1_000_000;original.rules.maxFactor=100
  original.rules.factors=[{id:'manual',trigger:'manual',basis:'gross',timing:'current',factor:100,holes:original.holes.map((_,i)=>i+1)}]
  for(let h=0;h<16;h++){setScore(original,h,0,7);setScore(original,h,1,4)}
  const normal:Saved={...original,id:'another-round',title:'정상 기록',rules:defaults(),scores:original.scores.map(()=>[null,null]),events:[],revision:0}
  await page.goto('/#/backup')
  await page.locator('input[type=file]').setInputFiles({name:'synthetic-overflow.json',mimeType:'application/json',buffer:Buffer.from(exportBackup({...empty(),rounds:[normal,original]}))})
  await expect(page.locator('.restore-preview')).toContainText('환산 범위 확인이 필요한 미확정 기록 1개')
  await page.getByRole('button',{name:'병합 확인',exact:true}).click()
  await expect.poll(async()=>(await storedRounds(page)).length).toBe(2)
  await page.goto('/#/home')
  await page.getByRole('button',{name:'환산 범위 확인',exact:true}).click()
  await expect(page.getByRole('heading',{name:'환산 범위 확인 필요',exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:'원본 포함 전체 백업 내려받기'})).toBeVisible()
  await captureState(page,'86:1332')
  await page.getByRole('button',{name:'환산율 0으로 복구 사본 만들기'}).click()
  await expect(page.getByRole('heading',{name:'17번 홀',exact:true})).toBeVisible()
  await captureState(page,'95:1507')
  const rounds=await storedRounds(page)
  expect(rounds).toHaveLength(3)
  expect(rounds[1]).toEqual(original)
  expect(rounds[2]).toMatchObject({engine:'2.1.0',previous:original.id,scores:original.scores,rules:{rate:0}})
})
