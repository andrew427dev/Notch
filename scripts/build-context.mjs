import {readFileSync,readdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'

export const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
export function buildInputs(){
  const git=args=>execFileSync('git',args,{encoding:'utf8'}).trim()
  const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{encoding:'utf8'}).split('\0').filter(Boolean).sort()
  const inputs=files.map(path=>{
    try{return [path,digest(readFileSync(path))]}
    catch(error){if(error.code==='ENOENT')return [path,null];throw error}
  })
  return {source:git(['rev-parse','HEAD']),sourceStatus:git(['status','--porcelain'])?'working-tree':'committed',inputSha256:digest(JSON.stringify(inputs))}
}
export function buildFiles(){
  const files=readdirSync('dist',{recursive:true,withFileTypes:true}).filter(f=>f.isFile()).map(f=>(f.parentPath+'/'+f.name).replace(/^dist\//,'')).sort()
  return Object.fromEntries(files.map(path=>[path,digest(readFileSync('dist/'+path))]))
}
export function assertBuildContext(context,current,files){
  for(const key of ['source','sourceStatus','inputSha256'])if(!context?.inputs?.[key]||context.inputs[key]!==current[key])throw Error('Source changed since build; rebuild before packaging: '+key)
  if(JSON.stringify(context.files)!==JSON.stringify(files))throw Error('Build assets changed since build; rebuild before packaging')
}
