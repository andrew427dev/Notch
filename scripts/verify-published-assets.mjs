import {createHash} from 'node:crypto'
import {writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {latestRelease,validateRelease} from './release.mjs'
import {mediaTypes,assertAssetReferences} from './release-assets.mjs'
export {latestRelease} from './release.mjs'

// Network-only verification: it cannot prove UI behavior, SW installation or offline use.
export async function verifyPublishedAssets(release,{fetcher=fetch,timeoutMs=15000}={}){
  const {paths,origins}=validateRelease(release)
  const results=[]
  for(const origin of origins){
    const assets=[],bodies=new Map()
    for(const path of paths){
      // Cloudflare canonically serves index.html at /; reject other redirects.
      const url=origin+(path==='index.html'?'/':'/'+path)
      let response
      try{response=await fetcher(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(timeoutMs)})}
      catch(error){throw Error('Could not fetch '+url+': '+(error.cause?.code??error.message),{cause:error})}
      if(response.status!==200)throw Error(path+' HTTP '+response.status)
      const bytes=new Uint8Array(await response.arrayBuffer()),hash=createHash('sha256').update(bytes).digest('hex'),type=response.headers.get('content-type')??''
      if(hash!==release.assets[path])throw Error('SHA-256 mismatch: '+path)
      if(!mediaTypes(path).includes(type.split(';',1)[0].trim().toLowerCase()))throw Error('Unexpected MIME: '+path+' '+type)
      if(path==='index.html')for(const [key,value] of Object.entries(release.securityHeaders)){
        if(response.headers.get(key)!==value)throw Error('Security header differs: '+key)
      }
      if(path==='sw.js'&&!new TextDecoder().decode(bytes).includes('cacheName='+JSON.stringify(release.cacheVersion)))throw Error('Unexpected service worker cache version')
      bodies.set(path,bytes)
      assets.push({path,sha256:hash,mime:type,bytes:bytes.length})
    }
    assertAssetReferences(release.assets,bodies)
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
