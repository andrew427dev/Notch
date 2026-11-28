import {spawnSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'

export function classifyAudit(result){
  let data
  try{data=JSON.parse(result.stdout)}catch{return {status:'unverified',exitCode:2,reason:'Advisory response was not JSON'}}
  const counts=data.metadata?.vulnerabilities
  if(result.error||result.signal||![0,1].includes(result.status)||data.error||!counts||['high','critical'].some(k=>!Number.isInteger(counts[k])||counts[k]<0))return {status:'unverified',exitCode:2,reason:'Advisory lookup did not complete'}
  return {status:counts.high||counts.critical?'blocked':'passed',exitCode:counts.high||counts.critical?1:0,counts}
}
if(process.argv[1]?.endsWith('/audit-dependencies.mjs')){
  const result=spawnSync('npm',['audit','--json'],{encoding:'utf8',timeout:60000,maxBuffer:10*1024*1024})
  const verdict=classifyAudit(result)
  writeFileSync('dependency-audit.json',JSON.stringify({checkedAt:new Date().toISOString(),...verdict,response:result.stdout??'',error:result.error?.code??null},null,2)+'\n')
  console.log(JSON.stringify(verdict));process.exitCode=verdict.exitCode
}
