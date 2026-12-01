import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {selectReleaseFile,latestRelease,validateRelease,releaseOrigins} from '../scripts/release.mjs'

const v015=JSON.parse(readFileSync(new URL('../docs/releases/v015-notch-address.json',import.meta.url),'utf8'))
const nextRelease={...v015,release:'v016-fixture',engine:'2.1.1'}

test('every consumer selects the highest numeric release and ignores unrelated JSON',()=>{
  assert.equal(selectReleaseFile(['first.json','v015-notch-address.json','z-audit.json']),'v015-notch-address.json')
  assert.equal(selectReleaseFile(['v999-last.json','v1000-next.json']),'v1000-next.json')
  assert.throws(()=>selectReleaseFile(['v015-a.json','v015-b.json']),/Ambiguous/)
  assert.throws(()=>selectReleaseFile(['z-audit.json']),/No release/)
  const directory=mkdtempSync(join(tmpdir(),'notch-releases-'))
  try{
    for(const manifest of [v015,nextRelease])writeFileSync(join(directory,manifest.release+'.json'),JSON.stringify(manifest))
    assert.equal(latestRelease(directory,null).release.release,nextRelease.release)
    assert.equal(latestRelease(directory,join(directory,v015.release+'.json')).release.release,v015.release)
    assert.throws(()=>latestRelease(directory,'/tmp/outside.json'),/inside/)
  }finally{rmSync(directory,{recursive:true,force:true})}
})
test('offline configuration validation rejects invalid release evidence without a network call',()=>{
  const valid=v015
  assert.equal(validateRelease(valid).origins.length,1)
  for(const change of [{source:'unknown'},{source:[valid.source]},{version:'next'},{version:[valid.version]},{appUrl:'https://user@notch.example/'},{deployment:'https://notch.example/path'},{cacheVersion:null},{assets:{...valid.assets,'sw.js':'wrong'}},{securityHeaders:{...valid.securityHeaders,'x-frame-options':''}}])assert.throws(()=>validateRelease({...valid,...change}))
})

test('v016 and later require the engine, actual deployment, upload ZIP digest and build run',()=>{
  assert.doesNotThrow(()=>validateRelease(v015))
  assert.doesNotThrow(()=>validateRelease(nextRelease))
  for(const [field,invalid] of Object.entries({
    release:['','016'],
    engine:['2.1',['2.1.1']],
    productionDeploymentId:['pending','8a510a76/?foo'],
    uploadZipSha256:['f'.repeat(63),['f'.repeat(64)]],
    buildWorkflow:['https://github.com/andrew427dev/Notch/actions','https://github.com/other/Notch/actions/runs/123']
  })){
    for(const value of [undefined,...invalid]){
      assert.throws(()=>validateRelease({...nextRelease,[field]:value}),new RegExp(field,'i'))
    }
  }
})

test('a new manifest cannot bypass evidence checks by using a legacy internal identifier',()=>{
  const directory=mkdtempSync(join(tmpdir(),'notch-release-proof-'))
  const path=join(directory,'v016-fixture.json')
  try{
    for(const release of [undefined,v015.release,'v016-other']){
      writeFileSync(path,JSON.stringify({...v015,release}))
      assert.throws(()=>latestRelease(directory,null),/identifier/i)
      assert.throws(()=>latestRelease(directory,path),/identifier/i)
    }
    writeFileSync(path,JSON.stringify({...nextRelease,buildWorkflow:undefined}))
    assert.throws(()=>latestRelease(directory,path),/buildWorkflow/i)
  }finally{rmSync(directory,{recursive:true,force:true})}
})

test('published checks deduplicate root URLs and retain the fixed deployment and legacy origin',()=>{
  const app='https://notch.example', legacy='https://legacy.example', fixed='https://fixed.example'
  const manifest={...nextRelease,appUrl:app+'/',deployment:'https://NOTCH.example:443',fixedDeploymentUrl:fixed+'/'}
  assert.deepEqual(validateRelease(manifest).origins,[app,fixed])
  assert.deepEqual(releaseOrigins({...manifest,deployment:legacy}),[app,legacy,fixed])
  assert.deepEqual(releaseOrigins({...manifest,deployment:legacy,fixedDeploymentUrl:legacy+'/'}),[app,legacy])
  assert.deepEqual(releaseOrigins({appUrl:app+'/',deployment:legacy}),[app,legacy])
  for(const invalid of [null, '', 'http://fixed.example/', fixed+'/other', fixed+'/?p=1', fixed+'/#secret', 'https://name:password@fixed.example/']){
    assert.throws(()=>validateRelease({...manifest,fixedDeploymentUrl:invalid}))
  }
})
