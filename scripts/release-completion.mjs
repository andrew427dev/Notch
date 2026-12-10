import {readFileSync,writeFileSync,mkdirSync,existsSync,mkdtempSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {basename,resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import {isDeepStrictEqual} from 'node:util'
import {pathToFileURL} from 'node:url'
import {digest} from './build-context.mjs'
import {validateRelease,releaseOrigins} from './release.mjs'

export function completeRelease({release,manifest,candidate,http,run,remoteRelease,zip}){
  validateRelease(release)
  for(const key of ['source','version','engine','cacheVersion','uploadZipSha256'])if(release[key]!==manifest[key])throw Error('Release/build mismatch: '+key)
  for(const key of ['assets','securityHeaders'])if(!isDeepStrictEqual(release[key],manifest[key]))throw Error('Release/build mismatch: '+key)
  if(digest(zip)!==manifest.uploadZipSha256||manifest.sourceStatus!=='committed')throw Error('Release ZIP/source mismatch')
  if(candidate.kind!=='notch-candidate-validation'||candidate.status!=='passed'||candidate.source!==release.source||candidate.uploadZipSha256!==release.uploadZipSha256||candidate.buildManifestSha256!==digest(JSON.stringify(manifest)))throw Error('Candidate evidence mismatch')
  for(const name of ['unit','browser','rollback']){const check=candidate.checks?.[name];if(!check||check.passed<1||check.failed!==0||check.skipped!==0)throw Error('Incomplete candidate check: '+name)}
  if(http.status!=='passed'||http.source!==release.source||http.version!==release.version)throw Error('HTTP verification incomplete')
  const origins=releaseOrigins(release)
  if(http.origins?.length!==origins.length)throw Error('HTTP origin coverage differs')
  for(const origin of origins){
    const checked=http.origins.find(item=>item.origin===origin)
    if(!checked||checked.cacheVersion!==release.cacheVersion||JSON.stringify(checked.securityHeaders)!==JSON.stringify(release.securityHeaders))throw Error('HTTP origin/header mismatch')
    if(checked.assets.length!==Object.keys(release.assets).length||new Set(checked.assets.map(asset=>asset.path)).size!==checked.assets.length||checked.assets.some(asset=>release.assets[asset.path]!==asset.sha256))throw Error('HTTP asset coverage mismatch')
  }
  if(run.status!=='completed'||run.conclusion!=='success'||run.path!=='.github/workflows/verify-production.yml'||run.repository?.full_name!=='andrew427dev/Notch')throw Error('Published workflow has not succeeded')
  if(!isDeepStrictEqual(remoteRelease,release))throw Error('Published workflow tested a different release manifest')
  return {kind:'notch-release-completion',status:'passed',checkedAt:new Date().toISOString(),release:release.release,source:release.source,version:release.version,engine:release.engine,uploadZipSha256:release.uploadZipSha256,candidateWorkflow:release.buildWorkflow,publishedWorkflow:run.html_url,publishedWorkflowSource:run.head_sha,origins,checks:{candidate:candidate.checks,http:{checkedAt:http.checkedAt,origins:origins.length,assetsPerOrigin:Object.keys(release.assets).length},published:{status:run.conclusion,scope:'Workflow includes browser regression, offline launch and independent backup restoration'}},notCovered:['physical iOS/Android validation','additional independent real-photo accuracy'],note:'Original build-manifest validation remains pending; this separate record links completed evidence.'}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  if(process.argv[2]==='--verify-archive'){
    const output=resolve(process.argv[3]),tag=process.argv[4],completion=JSON.parse(readFileSync(join(output,'release-completion.json'),'utf8'))
    if(tag!==completion.release||!/^v\d+-[\w.-]+$/.test(tag))throw Error('Archive tag must match completed release')
    const files={...completion.archiveInputs,'release-completion.json':digest(readFileSync(join(output,'release-completion.json')))}
    const fresh=mkdtempSync(join(tmpdir(),'notch-archive-verify-'))
    execFileSync('gh',['release','download',tag,'--repo','andrew427dev/Notch','--dir',fresh],{stdio:'inherit',timeout:60000})
    for(const [name,hash] of Object.entries(files)){
      if(basename(name)!==name||digest(readFileSync(join(output,name)))!==hash||digest(readFileSync(join(fresh,name)))!==hash)throw Error('Archived file differs: '+name)
    }
    writeFileSync(join(output,'archive-verification.json'),JSON.stringify({status:'passed',checkedAt:new Date().toISOString(),tag,files},null,2)+'\n')
    console.log('Archive re-download hashes verified:',Object.keys(files).length)
    process.exit(0)
  }
  const [releaseFile,packageDirectory,httpFile,runId,outputDirectory]=process.argv.slice(2)
  if(!/^\d+$/.test(runId??''))throw Error('Provide a published workflow run ID')
  const json=file=>JSON.parse(readFileSync(file,'utf8'))
  const api=path=>JSON.parse(execFileSync('gh',['api','repos/andrew427dev/Notch/'+path],{encoding:'utf8',timeout:30000,maxBuffer:10*1024*1024}))
  const release=json(releaseFile),manifest=json(join(packageDirectory,'build-manifest.json')),candidate=json(join(packageDirectory,'candidate-validation.json')),http=json(httpFile),run=api('actions/runs/'+runId)
  const remote=api('contents/docs/releases/'+basename(releaseFile)+'?ref='+run.head_sha)
  if(remote.encoding!=='base64')throw Error('Published release source unavailable')
  const summary=completeRelease({release,manifest,candidate,http,run,remoteRelease:JSON.parse(Buffer.from(remote.content,'base64').toString()),zip:readFileSync(join(packageDirectory,'notch-pages.zip'))})
  const output=resolve(outputDirectory)
  if(existsSync(output))throw Error('Choose a fresh evidence directory')
  mkdirSync(output,{recursive:true})
  const sources=[['notch-pages.zip',join(packageDirectory,'notch-pages.zip')],['build-manifest.json',join(packageDirectory,'build-manifest.json')],['candidate-validation.json',join(packageDirectory,'candidate-validation.json')],[basename(releaseFile),releaseFile],['published-http.json',httpFile]]
  const files={}
  for(const [name,path] of sources){const bytes=readFileSync(path);writeFileSync(join(output,name),bytes);files[name]=digest(bytes)}
  const completion=Buffer.from(JSON.stringify({...summary,archiveInputs:files},null,2)+'\n')
  writeFileSync(join(output,'release-completion.json'),completion);files['release-completion.json']=digest(completion)
  console.log(JSON.stringify({status:'passed',output,archiveVerification:'not-run',files:Object.keys(files)}))
}
