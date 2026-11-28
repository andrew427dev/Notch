import {createHash} from 'node:crypto'
import {readFile,readdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const requiredHeaders=['content-security-policy','x-content-type-options','referrer-policy','x-frame-options']
const mimeFor=path=>path.endsWith('.js')?/javascript/:path.endsWith('.css')?/text\/css/:path.endsWith('.svg')?/image\/svg\+xml/:path.endsWith('.png')?/image\/png/:path.endsWith('.html')?/text\/html/:/json/

export async function latestRelease(directory='docs/releases'){
  const names=(await readdir(directory)).filter(name=>/^v\d+.*\.json$/.test(name)).sort()
  if(!names.length)throw Error('No release manifest found')
  const file=directory+'/'+names.at(-1)
  return {file,release:JSON.parse(await readFile(file,'utf8'))}
}

// Network-only verification: it cannot prove UI behavior, SW installation or offline use.
export async function verifyPublishedAssets(release,{fetcher=fetch,timeoutMs=15000}={}){
  const paths=Object.keys(release.assets??{})
  if(!paths.includes('index.html')||!paths.includes('sw.js')||!release.cacheVersion)throw Error('Incomplete release manifest')
  for(const key of requiredHeaders)if(!release.securityHeaders?.[key])throw Error('Missing expected security header: '+key)
  for(const path of paths){
    if(!/^[a-zA-Z0-9_./-]+$/.test(path)||path.startsWith('/')||path.split('/').some(v=>!v||v==='.'||v==='..')||['_headers','_redirects'].includes(path))throw Error('Invalid public asset path: '+path)
    if(!/^[a-f0-9]{64}$/.test(release.assets[path]))throw Error('Invalid expected SHA-256: '+path)
  }
  const origins=[...new Set([release.appUrl,release.deployment].filter(Boolean).map(address=>{
    const url=new URL(address)
    if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('Expected a root HTTPS release URL')
    return url.origin
  }))]
  if(!origins.length)throw Error('No release origin')
  const results=[]
  for(const origin of origins){
    const assets=[]
    for(const path of paths){
      // Cloudflare canonically serves index.html at /; reject other redirects.
      const url=origin+(path==='index.html'?'/':'/'+path)
      let response
      try{response=await fetcher(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(timeoutMs)})}
      catch(error){throw Error('Could not fetch '+url+': '+(error.cause?.code??error.message),{cause:error})}
      if(response.status!==200)throw Error(path+' HTTP '+response.status)
      const bytes=new Uint8Array(await response.arrayBuffer()),hash=createHash('sha256').update(bytes).digest('hex'),type=response.headers.get('content-type')??''
      if(hash!==release.assets[path])throw Error('SHA-256 mismatch: '+path)
      if(!mimeFor(path).test(type))throw Error('Unexpected MIME: '+path+' '+type)
      if(path==='index.html')for(const [key,value] of Object.entries(release.securityHeaders)){
        if(response.headers.get(key)!==value)throw Error('Security header differs: '+key)
      }
      if(path==='sw.js'&&!new TextDecoder().decode(bytes).includes('cacheName='+JSON.stringify(release.cacheVersion)))throw Error('Unexpected service worker cache version')
      assets.push({path,sha256:hash,mime:type,bytes:bytes.length})
    }
    results.push({origin,assets,securityHeaders:release.securityHeaders,cacheVersion:release.cacheVersion})
  }
  return {scope:'HTTP assets, MIME, security headers and cache version only',source:release.source,version:release.version,origins:results}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const output=process.argv[2]
  let report,context={scope:'HTTP assets, MIME, security headers and cache version only'}
  try{
    const {file,release}=await latestRelease()
    context={...context,manifest:file,source:release.source,version:release.version,appUrl:release.appUrl,deployment:release.deployment}
    report={status:'passed',checkedAt:new Date().toISOString(),...context,...await verifyPublishedAssets(release)}
  }catch(error){report={status:'not-verified',checkedAt:new Date().toISOString(),...context,error:error.message};process.exitCode=1}
  if(output)await writeFile(output,JSON.stringify(report,null,2)+'\n')
  console.log(JSON.stringify(report,null,2))
}
