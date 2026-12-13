import {readFileSync,readdirSync} from 'node:fs'
import {basename,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const firstReleaseWithProvenance=16n
const provenanceFields={
  engine:/^\d+\.\d+\.\d+$/,
  productionDeploymentId:/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i,
  uploadZipSha256:/^[a-f0-9]{64}$/,
  buildWorkflow:/^https:\/\/github\.com\/andrew427dev\/Notch\/actions\/runs\/[1-9]\d*(?:\/attempts\/[1-9]\d*)?\/?$/i
}

function releaseNumber(name){
  const match=typeof name==='string' && /^v(\d+)-[a-zA-Z0-9._-]+$/.exec(name)
  return match ? BigInt(match[1]) : undefined
}

export function validateRelease(release){
  const object=v=>v&&typeof v==='object'&&!Array.isArray(v)
  if(!object(release)||!object(release.assets)||!release.assets['index.html']||!release.assets['sw.js']||typeof release.cacheVersion!=='string'||!release.cacheVersion.trim())throw Error('Incomplete release manifest')
  const number=releaseNumber(release.release)
  if(number===undefined)throw Error('Invalid release identifier')
  if(number>=firstReleaseWithProvenance){
    const preview=release.environment==='preview'
    if(preview){
      const id=release.previewDeploymentId
      if(!provenanceFields.productionDeploymentId.test(id)||release.project!=='notch'||
        release.appUrl!=='https://'+id.slice(0,8)+'.notch-ave.pages.dev/'||
        release.deployment!==release.appUrl||release.fixedDeploymentUrl||release.productionDeploymentId||
        release.release!=='v022-preview-042'||release.version!=='0.4.2')throw Error('Expected a fixed Notch preview, separate from production')
    }
    for(const [field,format] of Object.entries(provenanceFields)){
      if(preview&&field==='productionDeploymentId')continue
      if(typeof release[field]!=='string'||!format.test(release[field]))throw Error('Missing or invalid release field: '+field)
    }
  }
  if(typeof release.source!=='string'||!/^[a-f0-9]{40}$/.test(release.source)||
     typeof release.version!=='string'||!/^\d+\.\d+\.\d+$/.test(release.version))throw Error('Invalid release source or version')
  if(!object(release.securityHeaders))throw Error('Missing expected security headers')
  for(const key of ['content-security-policy','x-content-type-options','referrer-policy','x-frame-options'])if(!release.securityHeaders[key])throw Error('Missing expected security header: '+key)
  for(const [key,value] of Object.entries(release.securityHeaders))if(!/^[a-z0-9-]+$/.test(key)||typeof value!=='string'||!value.trim()||/[\r\n]/.test(value))throw Error('Invalid expected security header: '+key)
  const paths=Object.keys(release.assets)
  for(const path of paths){
    if(!/^[a-zA-Z0-9_./-]+$/.test(path)||path.startsWith('/')||path.split('/').some(v=>!v||v==='.'||v==='..')||['_headers','_redirects'].includes(path))throw Error('Invalid public asset path: '+path)
    if(typeof release.assets[path]!=='string'||!/^[a-f0-9]{64}$/.test(release.assets[path]))throw Error('Invalid expected SHA-256: '+path)
  }
  return {paths,origins:releaseOrigins(release)}
}

export function releaseOrigins(release) {
  const fields = ['appUrl', 'deployment']
  if (Object.hasOwn(release, 'fixedDeploymentUrl')) fields.push('fixedDeploymentUrl')
  const origins = new Set()
  for (const field of fields) {
    const address = release[field]
    if (typeof address !== 'string') throw Error('Missing release URL: ' + field)
    const url = new URL(address)
    if (url.protocol !== 'https:' || url.href !== url.origin + '/') {
      throw Error('Expected a root HTTPS release URL: ' + field)
    }
    origins.add(url.origin)
  }
  return [...origins]
}

export function selectReleaseFile(names){
  const candidates=names.flatMap(name=>{
    const version=name.endsWith('.json') ? releaseNumber(name.slice(0,-5)) : undefined
    return version===undefined ? [] : [{name,version}]
  })
    .sort((a,b)=>a.version>b.version?-1:a.version<b.version?1:a.name.localeCompare(b.name))
  if(!candidates.length)throw Error('No release manifest found')
  if(candidates[1]?.version===candidates[0].version)throw Error('Ambiguous latest release version')
  return candidates[0].name
}
export function latestRelease(directory='docs/releases',explicit=process.env.NOTCH_RELEASE_MANIFEST){
  // Dedicated QA branch only. Never select a preview as a production release.
  if(process.env.GITHUB_REF_NAME==='qa/notch-preview-042'&&process.env.GITHUB_EVENT_NAME==='workflow_dispatch'){
    const file='docs/qa/preview-042.json'
    if(explicit&&explicit!==file)throw Error('Unexpected preview manifest override')
    const release=JSON.parse(readFileSync(file,'utf8'))
    if(release.environment!=='preview')throw Error('Preview manifest required')
    validateRelease(release)
    return {file,release}
  }
  const file=explicit??directory+'/'+selectReleaseFile(readdirSync(directory))
  if(explicit&&resolve(file)!==resolve(directory,file.split('/').at(-1)))throw Error('Release manifest must be inside '+directory)
  const release=JSON.parse(readFileSync(file,'utf8'))
  const name=basename(file,'.json')
  if(releaseNumber(name)>=firstReleaseWithProvenance){
    if(release?.release!==name)throw Error('Release identifier must match filename: '+name)
    validateRelease(release)
  }
  return {file,release}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)console.log(latestRelease().file)
