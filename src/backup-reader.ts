const invalid=()=>new Error('백업 JSON 형식을 확인하세요.')
function addKey(keys:Set<string>,key:string){
  if(keys.has(key))throw Error('백업 JSON에 중복된 항목 이름이 있습니다. 원본 파일을 확인하세요.')
  keys.add(key)
}
export function backupDecoder(){
  const decoder=new TextDecoder('utf-8',{fatal:true})
  return (bytes?:AllowSharedBufferSource,stream=false)=>{
    try{return decoder.decode(bytes,{stream})}
    catch{throw Error('백업 파일의 UTF-8 인코딩을 확인하세요.')}
  }
}

// JSON.parse validates the grammar, but its reviver only sees the last value
// for a repeated key. Check the original member names before using the result.
export function parseBackupJson(raw:string,depth=0):unknown{
  let parsed:unknown
  try{parsed=JSON.parse(raw)}catch{throw invalid()}
  if(parsed===null||typeof parsed!=='object')return parsed
  const objects:Set<string>[]=[]
  for(let i=0;i<raw.length;i++){
    const ch=raw[i]
    if(ch==='{'||ch==='['){
      if(++depth>128)throw invalid()
      if(ch==='{')objects.push(new Set())
    }else if(ch==='}'||ch===']'){
      depth--
      if(ch==='}')objects.pop()
    }else if(ch==='"'){
      const start=++i
      let escaped=false
      while(i<raw.length&&raw[i]!=='"'){
        if(raw[i]==='\\'){escaped=true;i++}
        i++
      }
      const end=i
      while(/[ \t\r\n]/.test(raw[i+1]))i++
      if(raw[i+1]!==':')continue
      const key=escaped?JSON.parse(raw.slice(start-1,end+1)):raw.slice(start,end)
      addKey(objects[objects.length-1],key)
    }
  }
  return parsed
}

// Large schema-1 archives are ordinary JSON. Decode them one library record at
// a time so a historic, indented archive does not also need a full input string.
export async function readLargeBackup(file:Pick<Blob,'stream'>, current:()=>boolean):Promise<unknown> {
  const reader=file.stream().getReader()
  const decode=backupDecoder()
  let chunk='', pos=0, ended=false
  const check=()=>{if(!current())throw new DOMException('선택이 바뀌었습니다.','AbortError')}
  async function peek():Promise<string> {
    while(pos===chunk.length&&!ended){
      check()
      const result=await reader.read()
      check()
      ended=result.done
      chunk=ended?decode():decode(result.value,true)
      pos=0
    }
    return chunk[pos]??''
  }
  async function whitespace(){
    for(;;){
      if(!await peek())return
      while(pos<chunk.length&&/[ \t\r\n]/.test(chunk[pos]))pos++
      if(pos<chunk.length)return
    }
  }
  async function take(expected:string){
    await whitespace()
    if(await peek()!==expected)throw invalid()
    pos++
  }
  // Read a single JSON value without splitting quoted braces or UTF-8 characters.
  async function value(outerDepth:number,limit=Infinity):Promise<unknown>{
    await whitespace()
    const first=await peek()
    if(!first||',]}'.includes(first))throw invalid()
    const structured=first==='{'||first==='[', quoted=first==='"'
    let depth=0, string=false, escaped=false, length=0
    const pieces:string[]=[]
    for(;;){
      const start=pos
      let done=false
      while(pos<chunk.length){
        const ch=chunk[pos]
        if(!structured&&!quoted&&/[,}\]\s]/.test(ch)){done=true;break}
        pos++
        if(string){
          if(escaped)escaped=false
          else if(ch==='\\')escaped=true
          else if(ch==='"'){string=false;if(quoted){done=true;break}}
        }else if(ch==='"')string=true
        else if(ch==='{'||ch==='['){if(++depth+outerDepth>128)throw invalid()}
        else if(ch==='}'||ch===']'){if(--depth===0){done=true;break}}
      }
      length+=pos-start
      if(length>limit)throw invalid()
      pieces.push(chunk.slice(start,pos))
      if(done||!await peek())break
    }
    // Unknown extension members must still be syntactically valid JSON.
    return parseBackupJson(pieces.join(''),outerDepth)
  }
  async function members(handle:(key:string)=>Promise<void>){
    await take('{');await whitespace()
    const keys=new Set<string>()
    if(await peek()!=='}')for(;;){
      if(await peek()!=='"')throw invalid()
      const key=await value(0,4096)
      if(typeof key!=='string')throw invalid()
      addKey(keys,key)
      await take(':');await handle(key);await whitespace()
      if(await peek()!==',')break
      pos++;await whitespace()
    }
    await take('}')
  }
  async function list(){
    const out:unknown[]=[]
    await take('[');await whitespace()
    if(await peek()!==']')for(;;){
      await whitespace()
      if(await peek()!=='{')throw invalid()
      out.push(await value(3));await whitespace()
      if(await peek()!==',')break
      pos++
    }
    await take(']');return out
  }
  try{
    const envelope:Record<string,unknown>=Object.create(null)
    await members(async key=>{
      if(key==='data'){
        const data:Record<string,unknown>=Object.create(null)
        await members(async field=>{
          if(field==='rounds'||field==='presets'||/^mergeOrigins(?:[1-9][0-9]*)?$/.test(field))data[field]=await list()
          else if(field==='version'||field==='revision'||field==='mergeRevision')data[field]=await value(2,128)
          else await value(2,1_000_000)
        })
        envelope.data=data
      }else if(key==='format'||key==='schemaVersion')envelope[key]=await value(1,256)
      else await value(1,1_000_000)
    })
    await whitespace()
    if(await peek())throw invalid()
    check()
    return envelope
  }finally{
    try{if(!ended)await reader.cancel()}finally{reader.releaseLock()}
  }
}
