export function mediaTypes(path){
  if(path.endsWith('.js'))return ['text/javascript','application/javascript']
  if(path.endsWith('.css'))return ['text/css']
  if(path.endsWith('.svg'))return ['image/svg+xml']
  if(path.endsWith('.png'))return ['image/png']
  if(path.endsWith('.html'))return ['text/html']
  if(path.endsWith('.webmanifest'))return ['application/manifest+json','application/json']
  if(path.endsWith('.json'))return ['application/json']
  throw Error('Unknown asset type: '+path)
}
export function assertAssetReferences(assets,bodies){
  const text=path=>new TextDecoder().decode(bodies.get(path))
  const check=(reference,source)=>{
    if(reference.startsWith('#')||/^(data:|blob:)/.test(reference))return
    const url=new URL(reference,new URL(source==='index.html'?'':source,'https://notch.invalid/'))
    if(url.origin!=='https://notch.invalid')throw Error('External asset reference: '+reference)
    const path=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1))
    if(!Object.hasOwn(assets,path))throw Error('Unlisted asset: '+path+' (from '+source+')')
    return path
  }
  for(const match of text('index.html').matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi))check(match[1],'index.html')
  // Parse only the JSON array emitted by scripts/cache.mjs; never evaluate JS.
  const raw=/\bfiles\s*=\s*(\[[^\]]*\])/.exec(text('sw.js'))?.[1]
  if(!raw)throw Error('Missing service worker asset list')
  const files=JSON.parse(raw)
  if(!Array.isArray(files)||files.some(p=>typeof p!=='string'))throw Error('Invalid service worker asset list')
  const cached=new Set(files.map(p=>check(p,'sw.js')))
  for(const path of Object.keys(assets))if(path!=='sw.js'&&!cached.has(path))throw Error('Asset missing from offline cache: '+path)
  for(const path of Object.keys(assets)){
    if(path.endsWith('.webmanifest'))for(const icon of JSON.parse(text(path)).icons??[])check(icon.src,path)
    if(path.endsWith('.css'))for(const match of text(path).matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g))check(match[1].trim(),path)
  }
}
