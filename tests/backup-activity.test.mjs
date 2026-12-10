import test from 'node:test'
import assert from 'node:assert/strict'
import {backupFingerprint,backupCoverage,parseBackupActivity} from '../src/backup-state.ts'
import {empty} from '../src/records.ts'

test('backup comparison ignores library revision but detects record and preset changes',async()=>{
  const db=empty(),fingerprint=await backupFingerprint(db)
  const activity={exportRequested:'2026-12-10T00:00:00Z',exportFingerprint:fingerprint}
  assert.equal(backupCoverage(activity,await backupFingerprint({...db,revision:42})),'current')
  const changed={...db,presets:[{id:'p',name:'모임',deleted:false,revisions:[]}]}
  assert.equal(backupCoverage(activity,await backupFingerprint(changed)),'changed')
  const reordered={presets:[],rounds:[],revision:99,version:1}
  assert.equal(await backupFingerprint(reordered),fingerprint)
  assert.equal(backupCoverage(activity,await backupFingerprint(structuredClone(db))),'current')
})
test('legacy, corrupted, or unavailable backup metadata never implies saved file success',()=>{
  assert.equal(backupCoverage({},'abc'),'none')
  assert.equal(backupCoverage({exportRequested:'2026-12-10T00:00:00Z'},'abc'),'unknown')
  assert.equal(backupCoverage({exportRequested:'2026-12-10T00:00:00Z',exportFingerprint:'a'.repeat(64)}),'unknown')
  assert.deepEqual(parseBackupActivity('{bad'),{})
  assert.deepEqual(parseBackupActivity('{"exportRequested":"invalid","exportFingerprint":"abc"}'),{})
  assert.deepEqual(parseBackupActivity('{"restored":"2026-12-10T00:00:00Z","exportFingerprint":"'+ 'a'.repeat(64)+'"}'),{restored:'2026-12-10T00:00:00Z'})
})
