import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {digest} from './build-context.mjs'

export function passedCounts(stats,label){
  if(!stats||!Number.isSafeInteger(stats.expected)||stats.expected<1||stats.unexpected!==0||stats.flaky!==0||stats.skipped!==0)throw Error(label+' must complete without failures, retries or skips')
  return {passed:stats.expected,failed:0,skipped:0}
}
export function browserCounts(report,label){
  if(!Array.isArray(report?.errors)||report.errors.length)throw Error(label+' has incomplete results or reporter errors')
  return passedCounts(report.stats,label)
}
export function assertDependencyEvidence(audit){
  if(audit?.status!=='passed'||audit.counts?.high!==0||audit.counts?.critical!==0)throw Error('Dependency advisory check is incomplete or unsafe')
}
export function assertCandidateChecks(checks){
  for(const name of ['unit','browser','rollback']){
    const check=checks?.[name]
    if(!check||!Number.isSafeInteger(check.passed)||check.passed<1||check.failed!==0||check.skipped!==0)throw Error('Incomplete candidate check: '+name)
  }
  assertDependencyEvidence(checks?.dependencies)
}
export function unitCounts(tap){
  const number=name=>Number(new RegExp('^# '+name+' (\\d+)\\s*$','m').exec(tap)?.[1])
  const passed=number('pass')
  if(!Number.isSafeInteger(passed)||passed<1||number('fail')!==0||number('cancelled')!==0||number('skipped')!==0||number('todo')!==0)throw Error('Unit tests did not complete cleanly')
  return {passed,failed:0,skipped:0}
}
export function candidateEvidence(manifest,unit,browser,rollback,audit){
  if(manifest?.sourceStatus!=='committed'||!/^[a-f0-9]{40}$/.test(manifest.source)||!/^[a-f0-9]{64}$/.test(manifest.uploadZipSha256))throw Error('Candidate must identify committed source and ZIP')
  assertDependencyEvidence(audit)
  return {kind:'notch-candidate-validation',status:'passed',checkedAt:new Date().toISOString(),source:manifest.source,inputSha256:manifest.inputSha256,version:manifest.version,engine:manifest.engine,uploadZipSha256:manifest.uploadZipSha256,buildManifestSha256:digest(JSON.stringify(manifest)),checks:{unit:unitCounts(unit),browser:browserCounts(browser,'Browser regression'),rollback:browserCounts(rollback,'Archived recovery'),dependencies:{status:audit.status,counts:audit.counts,checkedAt:audit.checkedAt}},workflowRun:process.env.GITHUB_RUN_ID??null,scope:'Candidate tests only; published, device and real-photo checks are separate.'}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const [directory,unitFile,browserFile,rollbackFile,auditFile]=process.argv.slice(2)
  const json=file=>JSON.parse(readFileSync(file,'utf8'))
  const manifest=json(resolve(directory,'build-manifest.json'))
  if(digest(readFileSync(resolve(directory,'notch-pages.zip')))!==manifest.uploadZipSha256)throw Error('Candidate ZIP mismatch')
  const evidence=candidateEvidence(manifest,readFileSync(unitFile,'utf8'),json(browserFile),json(rollbackFile),json(auditFile))
  writeFileSync(resolve(directory,'candidate-validation.json'),JSON.stringify(evidence,null,2)+'\n')
  console.log(JSON.stringify(evidence))
}
