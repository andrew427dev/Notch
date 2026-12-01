import {readdirSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {assertAssetReferences} from './release-assets.mjs'
import {buildInputs,buildFiles,assertBuildContext,digest} from './build-context.mjs'

const output=resolve(process.argv[2]??'release-candidate')
if(output===resolve('dist')||output.startsWith(resolve('dist')+'/'))throw Error('Package output must be outside dist')
const context=JSON.parse(readFileSync('.notch-build.json','utf8')),built=buildFiles()
assertBuildContext(context,buildInputs(),built)
mkdirSync(output,{recursive:true})
const files=Object.keys(built)
if(files.length>20000)throw Error('Build exceeds the project file-count guard')
const assets={},configFiles={},bodies=new Map()
for(const file of files){
  const bytes=readFileSync('dist/'+file)
  if(bytes.length>25*1024*1024)throw Error('Asset exceeds limit: '+file)
  if(file.startsWith('_'))configFiles[file]=digest(bytes)
  else{assets[file]=digest(bytes);bodies.set(file,bytes)}
}
assertAssetReferences(assets,bodies)
if(!configFiles._headers)throw Error('Missing Pages security headers')
const securityHeaders=Object.fromEntries(readFileSync('dist/_headers','utf8').split('\n').flatMap(line=>{const match=/^\s+([\w-]+):\s*(.+)$/.exec(line);return match?[[match[1].toLowerCase(),match[2]]]:[]}))
const {source,sourceStatus,inputSha256}=context.inputs
const cacheVersion=/cacheName=("[^"]+")/.exec(readFileSync('dist/sw.js','utf8'))?.[1]
if(!cacheVersion)throw Error('Missing cache version')
// A new archive avoids stale files from an earlier build; zip excludes extra metadata.
const zip=resolve(output,'notch-pages.zip')
if(readdirSync(output).includes('notch-pages.zip'))throw Error('Choose a fresh output directory; existing package is preserved')
execFileSync('zip',['-X','-q',zip,...files],{cwd:'dist'})
assertBuildContext(context,buildInputs(),buildFiles())
for(const file of files){
  const archived=execFileSync('unzip',['-p',zip,file],{maxBuffer:26*1024*1024})
  if(digest(archived)!==built[file])throw Error('Packaged bytes differ from build: '+file)
}
const metadata={kind:'notch-build-candidate',createdAt:new Date().toISOString(),builtAt:context.createdAt,source,sourceStatus,inputSha256,
  version:context.version,engine:context.engine,environment:context.environment,
  packageLockSha256:context.packageLockSha256,uploadZipSha256:digest(readFileSync(zip)),
  cacheVersion:JSON.parse(cacheVersion),assets,configFiles,securityHeaders,
  validation:{status:'pending',note:'Packaging does not prove browser, production-origin, offline or device checks.'}}
writeFileSync(resolve(output,'build-manifest.json'),JSON.stringify(metadata,null,2)+'\n')
console.log(JSON.stringify({source,status:metadata.sourceStatus,version:metadata.version,zipSha256:metadata.uploadZipSha256,files:files.length}))
