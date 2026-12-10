import test from 'node:test'
import assert from 'node:assert/strict'
import {candidateEvidence,unitCounts,passedCounts} from '../scripts/candidate-evidence.mjs'
import {assertReusableCandidate} from '../scripts/reuse-candidate.mjs'
const tap='# pass 104\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0\n'
const passed={stats:{expected:182,unexpected:0,flaky:0,skipped:0},errors:[]}
const manifest={source:'a'.repeat(40),sourceStatus:'committed',inputSha256:'b'.repeat(64),version:'0.3.0',engine:'2.1.1',uploadZipSha256:'c'.repeat(64),packageLockSha256:'d'.repeat(64)}
const audit={status:'passed',counts:{high:0,critical:0}}
test('candidate evidence fails closed for incomplete, skipped, failed or retried checks',()=>{
  assert.equal(unitCounts(tap).passed,104)
  for(const wrong of [tap.replace('fail 0','fail 1'),tap.replace('skipped 0','skipped 1'),''])assert.throws(()=>unitCounts(wrong))
  for(const wrong of [{...passed.stats,unexpected:1},{...passed.stats,flaky:1},{...passed.stats,skipped:1},undefined])assert.throws(()=>passedCounts(wrong,'regression'))
  assert.throws(()=>candidateEvidence({...manifest,sourceStatus:'working-tree'},tap,passed,passed,audit))
  assert.throws(()=>candidateEvidence(manifest,tap,passed,passed,{status:'not-verified'}))
})
test('reuse requires exact committed inputs and fresh positive evidence for all mandatory suites',()=>{
  const evidence=candidateEvidence(manifest,tap,passed,{stats:{...passed.stats,expected:2},errors:[]},audit)
  const proof={manifest,evidence,head:manifest.source,tree:'same',currentTree:'same',inputs:{sourceStatus:'committed',inputSha256:manifest.inputSha256},version:manifest.version,lockSha256:manifest.packageLockSha256}
  assert.doesNotThrow(()=>assertReusableCandidate(proof))
  for(const change of [{currentTree:'changed'},{head:'e'.repeat(40)},{version:'0.2.8'},{lockSha256:'e'.repeat(64)},{inputs:{...proof.inputs,sourceStatus:'working-tree'}},{inputs:{...proof.inputs,inputSha256:'e'.repeat(64)}},{evidence:{...evidence,status:'pending'}},{evidence:{...evidence,checkedAt:'2020-01-01T00:00:00Z'}},{evidence:{...evidence,checks:{...evidence.checks,browser:{passed:182,failed:1,skipped:0}}}}])assert.throws(()=>assertReusableCandidate({...proof,...change}))
})

test('candidate evidence rejects global reporter errors even when individual test totals are green',()=>{
  for(const errors of [undefined,null,{},[{message:'Global teardown failed'}]]){
    const report={...passed,errors}
    assert.throws(()=>candidateEvidence(manifest,tap,report,passed,audit),/reporter errors/)
    assert.throws(()=>candidateEvidence(manifest,tap,passed,report,audit),/reporter errors/)
  }
})

test('candidate reuse rejects missing, coerced or nonfinite counts and unverified dependency evidence',()=>{
  const evidence=candidateEvidence(manifest,tap,passed,passed,audit)
  const proof={manifest,evidence,head:manifest.source,tree:'same',currentTree:'same',inputs:{sourceStatus:'committed',inputSha256:manifest.inputSha256},version:manifest.version,lockSha256:manifest.packageLockSha256}
  for(const name of ['unit','browser','rollback'])for(const count of [undefined,'1',NaN,Infinity,0,-1,1.5]){
    const changed=structuredClone(evidence);changed.checks[name].passed=count
    assert.throws(()=>assertReusableCandidate({...proof,evidence:changed}),new RegExp(name))
  }
  for(const dependencies of [undefined,{status:'passed'},{status:'unverified',counts:{high:0,critical:0}},{status:'passed',counts:{high:1,critical:0}},{status:'passed',counts:{high:0,critical:1}},{status:'passed',counts:{high:'0',critical:0}}]){
    const changed=structuredClone(evidence);changed.checks.dependencies=dependencies
    assert.throws(()=>assertReusableCandidate({...proof,evidence:changed}),/Dependency/)
  }
})
