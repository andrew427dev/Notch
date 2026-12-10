import {readFileSync,writeFileSync,mkdirSync,appendFileSync,unlinkSync,existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {buildInputs,digest} from './build-context.mjs'
import {assertCandidateChecks} from './candidate-evidence.mjs'

export function assertReusableCandidate({manifest,evidence,head,tree,currentTree,inputs,version,lockSha256,now=Date.now()}){
  if(tree!==currentTree||inputs.sourceStatus!=='committed')throw Error('Candidate tree differs from committed main')
  if(manifest.source!==head||manifest.sourceStatus!=='committed'||manifest.inputSha256!==inputs.inputSha256||manifest.version!==version||manifest.packageLockSha256!==lockSha256)throw Error('Candidate build inputs differ')
  if(evidence.kind!=='notch-candidate-validation'||evidence.status!=='passed'||evidence.source!==head||evidence.inputSha256!==inputs.inputSha256||evidence.uploadZipSha256!==manifest.uploadZipSha256||evidence.buildManifestSha256!==digest(JSON.stringify(manifest)))throw Error('Candidate validation evidence differs')
  const elapsed=now-Date.parse(evidence.checkedAt)
  if(!Number.isFinite(elapsed)||elapsed<0||elapsed>24*60*60*1000)throw Error('Candidate validation is older than 24 hours')
  assertCandidateChecks(evidence.checks)
}
// GitHub can omit a newly completed run from status=success queries and
// return an empty pull_requests list after its PR has merged. The caller has
// already bound this PR to the pushed merge commit; keep every run check local.
export function selectReusableRun(api,pr,repo){
  const runs=api('actions/workflows/pr-validation.yml/runs?event=pull_request&head_sha='+pr.head.sha+'&per_page=10').workflow_runs
  return runs.find(run=>run.event==='pull_request'&&run.status==='completed'&&run.conclusion==='success'&&
    run.path==='.github/workflows/pr-validation.yml'&&run.head_sha===pr.head.sha&&run.head_branch===pr.head.ref&&
    run.repository?.full_name===repo&&run.head_repository?.full_name===repo&&Array.isArray(run.pull_requests)&&
    (run.pull_requests.length===0||run.pull_requests.some(p=>p.number===pr.number)))
}
async function reuse(output){
  const repo=process.env.GITHUB_REPOSITORY,sha=process.env.GITHUB_SHA
  if(repo!=='andrew427dev/Notch'||process.env.GITHUB_EVENT_NAME!=='push'||process.env.GITHUB_REF!=='refs/heads/main')return false
  const api=path=>JSON.parse(execFileSync('gh',['api','repos/'+repo+'/'+path],{encoding:'utf8',timeout:30000,maxBuffer:8*1024*1024}))
  const pulls=api('commits/'+sha+'/pulls'),pr=pulls.find(p=>p.merged_at&&p.merge_commit_sha===sha&&p.base.ref==='main'&&p.head.repo?.full_name===repo)
  if(!pr)return false
  const tree=api('git/commits/'+pr.head.sha).tree.sha,currentTree=api('git/commits/'+sha).tree.sha
  if(tree!==currentTree)return false
  const run=selectReusableRun(api,pr,repo)
  if(!run)return false
  const artifact=api('actions/runs/'+run.id+'/artifacts').artifacts.find(a=>a.name==='notch-pages'&&!a.expired)
  if(!artifact||!/^sha256:[a-f0-9]{64}$/.test(artifact.digest??''))return false
  const archive=execFileSync('gh',['api','repos/'+repo+'/actions/artifacts/'+artifact.id+'/zip'],{timeout:60000,maxBuffer:50*1024*1024})
  if('sha256:'+digest(archive)!==artifact.digest)throw Error('Downloaded artifact digest differs')
  mkdirSync(output,{recursive:true})
  const archivePath=resolve(output,'candidate-artifact.zip');writeFileSync(archivePath,archive)
  const files=execFileSync('unzip',['-Z1',archivePath],{encoding:'utf8'}).trim().split('\n')
  const allowed=['notch-pages.zip','build-manifest.json','candidate-validation.json']
  if(files.length!==allowed.length||!files.every(p=>allowed.includes(p)))throw Error('Unexpected candidate artifact entries')
  const bytes=Object.fromEntries(allowed.map(file=>[file,execFileSync('unzip',['-p',archivePath,file],{maxBuffer:40*1024*1024})]))
  const manifest=JSON.parse(bytes['build-manifest.json']),evidence=JSON.parse(bytes['candidate-validation.json'])
  assertReusableCandidate({manifest,evidence,head:pr.head.sha,tree,currentTree,inputs:buildInputs(),version:JSON.parse(readFileSync('package.json')).version,lockSha256:digest(readFileSync('package-lock.json'))})
  if(digest(bytes['notch-pages.zip'])!==manifest.uploadZipSha256)throw Error('Candidate Pages ZIP differs')
  for(const file of allowed)writeFileSync(resolve(output,file),bytes[file])
  // Keep provenance of the original tested commit; never relabel the ZIP as a new build.
  writeFileSync(resolve(output,'reuse-validation.json'),JSON.stringify({kind:'notch-exact-tree-reuse',checkedAt:new Date().toISOString(),source:sha,testedSource:pr.head.sha,tree,workflowRun:run.id,artifactId:artifact.id,artifactDigest:artifact.digest,uploadZipSha256:manifest.uploadZipSha256},null,2)+'\n')
  // The outer artifact was verified but should not be uploaded inside the candidate package.
  unlinkSync(archivePath)
  console.log('Reusing the tested candidate for identical source tree:',pr.head.sha)
  return true
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  let reused=false
  const output=resolve(process.argv[2]),archive=resolve(output,'candidate-artifact.zip')
  try{reused=await reuse(output)}catch(error){console.log('Candidate reuse unavailable; running all checks:',String(error.message).slice(0,180))}
  finally{if(existsSync(archive))unlinkSync(archive)}
  if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,'reused='+reused+'\n')
  console.log('reused='+reused)
}
