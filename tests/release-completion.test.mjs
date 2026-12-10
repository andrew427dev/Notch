import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {completeRelease} from '../scripts/release-completion.mjs'
import {digest} from '../scripts/build-context.mjs'
function fixture(){
  const zip=Buffer.from('fixture')
  const release={...JSON.parse(readFileSync(new URL('../docs/releases/v019-notch-028.json',import.meta.url))),uploadZipSha256:digest(zip)}
  const manifest={...release,sourceStatus:'committed'}
  const workflowRun=/\/runs\/(\d+)/.exec(release.buildWorkflow)[1]
  const candidate={kind:'notch-candidate-validation',status:'passed',workflowRun,source:release.source,uploadZipSha256:release.uploadZipSha256,buildManifestSha256:digest(JSON.stringify(manifest)),checks:{...Object.fromEntries(['unit','browser','rollback'].map(name=>[name,{passed:2,failed:0,skipped:0}])),dependencies:{status:'passed',counts:{high:0,critical:0}}}}
  const candidateRun={id:Number(workflowRun),head_sha:release.source,status:'completed',conclusion:'success',run_attempt:1,path:'.github/workflows/pr-validation.yml',repository:{full_name:'andrew427dev/Notch'}}
  const origins=[...new Set([release.appUrl,release.deployment,release.fixedDeploymentUrl].filter(Boolean).map(url=>new URL(url).origin))]
  const http={status:'passed',source:release.source,version:release.version,origins:origins.map(origin=>({origin,cacheVersion:release.cacheVersion,securityHeaders:release.securityHeaders,assets:Object.entries(release.assets).map(([path,sha256])=>({path,sha256}))}))}
  const run={status:'completed',conclusion:'success',path:'.github/workflows/verify-production.yml',repository:{full_name:'andrew427dev/Notch'}}
  return {release,manifest,candidate,candidateRun,http,run,remoteRelease:release,remoteReleaseNames:[release.release+'.json'],zip}
}
test('release completion rejects stale origin, candidate, artifact or workflow evidence',()=>{
  const proof=fixture(),{release,candidate,http,run}=proof
  assert.equal(completeRelease(proof).status,'passed')
  for(const patch of [{zip:Buffer.from('other')},{candidate:{...candidate,status:'pending'}},{http:{...http,origins:[]}},{run:{...run,conclusion:'failure'}},{run:{...run,path:'.github/workflows/verify.yml'}},{remoteRelease:{...release,source:'a'.repeat(40)}}])assert.throws(()=>completeRelease({...proof,...patch}))
})

test('release completion requires numeric completed counts and successful dependency evidence',()=>{
  const proof=fixture()
  for(const name of ['unit','browser','rollback'])for(const passed of [undefined,'2',NaN,Infinity,0,-1,1.5]){
    const candidate=structuredClone(proof.candidate);candidate.checks[name].passed=passed
    assert.throws(()=>completeRelease({...proof,candidate}),new RegExp(name))
  }
  for(const dependencies of [undefined,{status:'passed'},{status:'unverified',counts:{high:0,critical:0}},{status:'passed',counts:{high:0,critical:1}},{status:'passed',counts:{high:1,critical:0}}]){
    const candidate=structuredClone(proof.candidate);candidate.checks.dependencies=dependencies
    assert.throws(()=>completeRelease({...proof,candidate}),/Dependency/)
  }
})

test('an old manifest still present at the workflow commit cannot stand in for its latest selected release',()=>{
  const proof=fixture(),old=proof.release.release+'.json'
  assert.throws(()=>completeRelease({...proof,remoteReleaseNames:[old,'v020-newer.json']}),/selected a different/)
  assert.throws(()=>completeRelease({...proof,remoteReleaseNames:[old,'v019-conflicting.json']}),/Ambiguous/)
  for(const remoteReleaseNames of [undefined,[],[old,null]])assert.throws(()=>completeRelease({...proof,remoteReleaseNames}))
  assert.equal(completeRelease({...proof,remoteReleaseNames:['v018-older.json',old,'notes.json']}).status,'passed')
})

test('release completion links the candidate evidence and build URL to a successful matching workflow source',()=>{
  const proof=fixture()
  for(const workflowRun of [undefined,'123',Number(proof.candidate.workflowRun)])assert.throws(()=>completeRelease({...proof,candidate:{...proof.candidate,workflowRun}}),/workflow run/)
  for(const patch of [{id:123},{head_sha:'f'.repeat(40)},{status:'in_progress'},{conclusion:'failure'},{path:'.github/workflows/verify-production.yml'},{run_attempt:2},{repository:{full_name:'other/Notch'}}]){
    assert.throws(()=>completeRelease({...proof,candidateRun:{...proof.candidateRun,...patch}}),/Candidate workflow/)
  }
  assert.throws(()=>completeRelease({...proof,candidateRun:undefined}),/Candidate workflow/)
  for(const buildWorkflow of ['https://github.com/andrew427dev/Notch/actions/runs/123',proof.release.buildWorkflow.replace('/attempts/1','/attempts/2')]){
    const manifest={...proof.manifest,buildWorkflow},candidate={...proof.candidate,buildManifestSha256:digest(JSON.stringify(manifest))}
    assert.throws(()=>completeRelease({...proof,manifest,candidate}),/Manifest build workflow/)
  }
  const manifest={...proof.manifest};delete manifest.buildWorkflow
  const candidate={...proof.candidate,buildManifestSha256:digest(JSON.stringify(manifest))}
  assert.equal(completeRelease({...proof,manifest,candidate,candidateRun:{...proof.candidateRun,path:'.github/workflows/verify.yml'}}).status,'passed')
})
