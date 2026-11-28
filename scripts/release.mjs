import {readFileSync,readdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

export function validateRelease(release){
  const object=v=>v&&typeof v==='object'&&!Array.isArray(v)
  if(!object(release)||!object(release.assets)||!release.assets['index.html']||!release.assets['sw.js']||typeof release.cacheVersion!=='string'||!release.cacheVersion.trim())throw Error('Incomplete release manifest')
  if(!/^[a-f0-9]{40}$/.test(release.source)||!/^\d+\.\d+\.\d+$/.test(release.version))throw Error('Invalid release source or version')
  if(!object(release.securityHeaders))throw Error('Missing expected security headers')
  for(const key of ['content-security-policy','x-content-type-options','referrer-policy','x-frame-options'])if(!release.securityHeaders[key])throw Error('Missing expected security header: '+key)
  for(const [key,value] of Object.entries(release.securityHeaders))if(!/^[a-z0-9-]+$/.test(key)||typeof value!=='string'||!value.trim()||/[\r\n]/.test(value))throw Error('Invalid expected security header: '+key)
  const paths=Object.keys(release.assets)
  for(const path of paths){
    if(!/^[a-zA-Z0-9_./-]+$/.test(path)||path.startsWith('/')||path.split('/').some(v=>!v||v==='.'||v==='..')||['_headers','_redirects'].includes(path))throw Error('Invalid public asset path: '+path)
    if(typeof release.assets[path]!=='string'||!/^[a-f0-9]{64}$/.test(release.assets[path]))throw Error('Invalid expected SHA-256: '+path)
  }
  const origins=[...new Set([release.appUrl,release.deployment].map(address=>{
    if(typeof address!=='string')throw Error('Missing release URL')
    const url=new URL(address)
    if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('Expected a root HTTPS release URL')
    return url.origin
  }))]
  return {paths,origins}
}

export function selectReleaseFile(names){
  const candidates=names.flatMap(name=>{const m=/^v(\d+)-[a-zA-Z0-9._-]+\.json$/.exec(name);return m?[{name,version:BigInt(m[1])}]:[]})
    .sort((a,b)=>a.version>b.version?-1:a.version<b.version?1:a.name.localeCompare(b.name))
  if(!candidates.length)throw Error('No release manifest found')
  if(candidates[1]?.version===candidates[0].version)throw Error('Ambiguous latest release version')
  return candidates[0].name
}
export function latestRelease(directory='docs/releases',explicit=process.env.NOTCH_RELEASE_MANIFEST){
  const file=explicit??directory+'/'+selectReleaseFile(readdirSync(directory))
  if(explicit&&resolve(file)!==resolve(directory,file.split('/').at(-1)))throw Error('Release manifest must be inside '+directory)
  const release=JSON.parse(readFileSync(file,'utf8'))
  return {file,release}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)console.log(latestRelease().file)
