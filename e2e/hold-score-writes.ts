import type {Page} from '@playwright/test'

// Queue reads on another connection so the app's write waits in IndexedDB's
// real transaction queue. Releasing the handle allows the transaction to finish.
export async function holdScoreWrites(page: Page) {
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
