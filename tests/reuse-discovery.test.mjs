import test from 'node:test'
import assert from 'node:assert/strict'
import {selectReusableRun} from '../scripts/reuse-candidate.mjs'

const repo='andrew427dev/Notch'
const head='04f8db1fd04ef57f9b532f66b37392f75e199794'
const pr={number:26,head:{sha:head,ref:'feat/followup-20261210'}}
// Minimal fields from successful run 48579111480 after PR 26 was merged.
const good={id:48579111480,event:'pull_request',status:'completed',conclusion:'success',
  path:'.github/workflows/pr-validation.yml',head_sha:head,head_branch:pr.head.ref,
  repository:{full_name:repo},head_repository:{full_name:repo},pull_requests:[]}
const select=rows=>selectReusableRun(()=>({workflow_runs:rows}),pr,repo)

test('completed merged-PR candidate is found without the unreliable server conclusion filter',()=>{
  const queries=[]
  const found=selectReusableRun(path=>{
    queries.push(path)
    // The observed API returned zero results only when status=success was present.
    return {workflow_runs:path.includes('status=success')?[]:[good]}
  },pr,repo)
  assert.equal(found,good)
  assert.deepEqual(queries,['actions/workflows/pr-validation.yml/runs?event=pull_request&head_sha='+head+'&per_page=10'])
})

test('empty merged-PR association requires matching workflow, repository, branch, source and successful completion',()=>{
  assert.equal(select([good]),good)
  for(const change of [
    {event:'push'},{event:'workflow_dispatch'},
    {status:'in_progress'},{status:'queued'},
    {conclusion:'failure'},{conclusion:'cancelled'},{conclusion:null},
    {path:'.github/workflows/verify.yml'},{path:'.github/workflows/preservation-performance.yml'},
    {head_sha:'a'.repeat(40)},{head_branch:'another-branch'},
    {repository:{full_name:'other/Notch'}},{head_repository:{full_name:'other/Notch'}},
    {repository:undefined},{head_repository:undefined},
    {pull_requests:undefined},{pull_requests:null},
  ]) assert.equal(select([{...good,...change}]),undefined,JSON.stringify(change))
})

test('a nonempty pull association must explicitly contain the validated merged PR',()=>{
  const linked={...good,pull_requests:[{number:26}]}
  assert.equal(select([linked]),linked)
  assert.equal(select([{...good,pull_requests:[{number:27}]}]),undefined)
  assert.equal(select([{...good,pull_requests:[{number:'26'}]}]),undefined)
  assert.equal(select([{...linked,head_branch:'another-branch'}]),undefined)
  assert.equal(select([{...linked,head_repository:{full_name:'fork/Notch'}}]),undefined)
})

test('local status checks reject failed and unfinished runs before selecting a successful exact candidate',()=>{
  const failed={...good,id:2,conclusion:'failure'},pending={...good,id:3,status:'in_progress',conclusion:null}
  assert.equal(select([pending,failed,good]),good)
  assert.equal(select([pending,failed]),undefined)
  assert.equal(select([]),undefined)
})
