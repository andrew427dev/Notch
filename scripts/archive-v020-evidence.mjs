import {createHash} from 'node:crypto'
import {writeFileSync,mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'

// One-time preservation of the exact public CI artifacts supporting v020.
// Existing release assets are never replaced or deleted.
const repo='andrew427dev/Notch',tag='v020-notch-030'
const source='04f8db1fd04ef57f9b532f66b37392f75e199794'
const specs=[
  [16421977697,'responsive-screen-qa',48579111480,1,source,'6b175d9b0a5ce21f956a3cd1b03174079c3c8dedce223b2c75e4870400502331'],
  [16421738299,'candidate-measurements',48579111480,1,source,'c0fdbfd8b00df00cf38de8c1fc93e55ed4d86f0d276e978dd26118a563bf767c'],
  [16425193248,'published-qa-evidence',48584142446,2,'e95a65c6f49e581d844138534a888faa0bae2302','fe1577d4c46ec1ecc5c84f74e11b4ba28390479544e945fdfdecd7cc01047f7d'],
  [16421962917,'dependency-advisory',48579111480,1,source,'9b6d742fcdf9f793082542d93a9a013fdb295c83ef72b3b04959f693494a443d']
]
const token=process.env.GH_TOKEN
if(!token)throw Error('GH_TOKEN is required')
const hash=b=>createHash('sha256').update(b).digest('hex')
async function request(url,{binary=false,body}={}){
  const trusted=new URL(url)
  if(!['api.github.com','uploads.github.com'].includes(trusted.hostname)||trusted.protocol!=='https:')throw Error('Unexpected API destination')
  let response=await fetch(url,{method:body?'POST':'GET',redirect:'manual',signal:AbortSignal.timeout(60000),headers:{Authorization:`Bearer ${token}`,Accept:binary&&trusted.pathname.includes('/releases/assets/')?'application/octet-stream':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(body?{'Content-Type':'application/octet-stream'}:{})},body})
  if([301,302,303,307,308].includes(response.status)){
    const location=response.headers.get('location')
    if(!location||new URL(location).protocol!=='https:')throw Error('Invalid download redirect')
    // Signed artifact/asset URLs receive no GitHub token.
    response=await fetch(location,{signal:AbortSignal.timeout(60000)})
  }
  if(!response.ok)throw Error(`GitHub request failed: ${response.status} ${trusted.pathname}`)
  return binary?Buffer.from(await response.arrayBuffer()):response.json()
}
const api=path=>`https://api.github.com/repos/${repo}/${path}`
const release=await request(api(`releases/tags/${tag}`))
if(release.draft||release.tag_name!==tag||release.target_commitish!==source)throw Error('Unexpected release identity')
mkdirSync('qa-evidence-archive',{recursive:true})
const archived=[]
for(const [id,name,runId,attempt,head,digest] of specs){
  const run=await request(api(`actions/runs/${runId}/attempts/${attempt}`))
  if(run.conclusion!=='success'||run.head_sha!==head||run.run_attempt!==attempt)throw Error(`Unexpected run identity ${runId}`)
  const meta=await request(api(`actions/artifacts/${id}`))
  if(meta.expired||meta.name!==name||meta.workflow_run?.id!==runId||meta.workflow_run?.head_sha!==head||meta.digest!==`sha256:${digest}`)throw Error(`Unexpected artifact identity ${id}`)
  const bytes=await request(api(`actions/artifacts/${id}/zip`),{binary:true})
  if(bytes.length!==meta.size_in_bytes||hash(bytes)!==digest)throw Error(`Artifact integrity failed ${id}`)
  const fileName=`v020-${name}-run-${runId}-attempt-${attempt}-artifact-${id}.zip`
  const path=`qa-evidence-archive/${fileName}`
  writeFileSync(path,bytes)
  execFileSync('python3',['-c',"import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); assert sum(i.file_size for i in z.infolist())<100*1024*1024; assert z.testzip() is None; print('ZIP CRC verified:',len(z.infolist()),'entries')",path],{stdio:'inherit'})
  let asset=release.assets.find(x=>x.name===fileName)
  if(asset&&(asset.digest!==`sha256:${digest}`||asset.size!==bytes.length))throw Error(`Existing asset differs; refusing replacement: ${fileName}`)
  if(!asset)asset=await request(`https://uploads.github.com/repos/${repo}/releases/${release.id}/assets?name=${encodeURIComponent(fileName)}`,{body:bytes})
  const downloaded=await request(api(`releases/assets/${asset.id}`),{binary:true})
  if(hash(downloaded)!==digest||downloaded.length!==bytes.length)throw Error(`Release redownload mismatch ${asset.id}`)
  archived.push({artifactId:id,name,runId,attempt,headSha:head,size:bytes.length,sha256:digest,releaseAssetId:asset.id,url:asset.browser_download_url,redownloadVerified:true})
}
const evidence={checkedAt:new Date().toISOString(),repository:repo,release:tag,releaseSource:source,workflowRun:process.env.GITHUB_RUN_ID,workflowSha:process.env.GITHUB_SHA,artifacts:archived}
const evidenceName=`v020-ci-archive-verification-${process.env.GITHUB_RUN_ID??'manual'}-${process.env.GITHUB_RUN_ATTEMPT??1}.json`
const evidenceBytes=Buffer.from(JSON.stringify(evidence,null,2)+'\n')
writeFileSync(`qa-evidence-archive/${evidenceName}`,evidenceBytes)
let existing=release.assets.find(x=>x.name===evidenceName)
if(existing)throw Error('Archive receipt already exists; refusing replacement')
const receipt=await request(`https://uploads.github.com/repos/${repo}/releases/${release.id}/assets?name=${encodeURIComponent(evidenceName)}`,{body:evidenceBytes})
if(hash(await request(api(`releases/assets/${receipt.id}`),{binary:true}))!==hash(evidenceBytes))throw Error('Receipt redownload mismatch')
console.log('ARCHIVE_RECEIPT '+JSON.stringify({...evidence,receiptUrl:receipt.browser_download_url,receiptSha256:hash(evidenceBytes)}))
