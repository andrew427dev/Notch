import test from 'node:test'
import assert from 'node:assert/strict'
import {classifyAudit} from '../scripts/audit-dependencies.mjs'
test('advisory failures cannot pass and confirmed high risks block release packaging',()=>{
  const response=(counts,status=0)=>({status,stdout:JSON.stringify({metadata:{vulnerabilities:counts}})})
  assert.equal(classifyAudit(response({high:0,critical:0,moderate:2},1)).status,'passed')
  assert.equal(classifyAudit(response({high:1,critical:0},1)).status,'blocked')
  assert.equal(classifyAudit({status:1,stdout:'{"error":{"code":"ENOTFOUND"}}'}).status,'unverified')
  assert.equal(classifyAudit({status:null,signal:'SIGTERM',stdout:'{}'}).exitCode,2)
  assert.equal(classifyAudit({status:0,stdout:'not JSON'}).exitCode,2)
})
