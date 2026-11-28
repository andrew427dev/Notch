import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {selectReleaseFile,latestRelease,validateRelease} from '../scripts/release.mjs'
test('every consumer selects the highest numeric release and ignores unrelated JSON',()=>{
  assert.equal(selectReleaseFile(['first.json','v015-notch-address.json','z-audit.json']),'v015-notch-address.json')
  assert.equal(selectReleaseFile(['v999-last.json','v1000-next.json']),'v1000-next.json')
  assert.throws(()=>selectReleaseFile(['v015-a.json','v015-b.json']),/Ambiguous/)
  assert.throws(()=>selectReleaseFile(['z-audit.json']),/No release/)
  const directory=mkdtempSync(join(tmpdir(),'notch-releases-'))
  try{
    for(const version of ['015','016'])writeFileSync(join(directory,'v'+version+'-fixture.json'),JSON.stringify({release:version}))
    assert.equal(latestRelease(directory,null).release.release,'016')
    assert.equal(latestRelease(directory,join(directory,'v015-fixture.json')).release.release,'015')
    assert.throws(()=>latestRelease(directory,'/tmp/outside.json'),/inside/)
  }finally{rmSync(directory,{recursive:true,force:true})}
})
test('offline configuration validation rejects invalid release evidence without a network call',()=>{
  const valid={source:'a'.repeat(40),version:'0.2.1',appUrl:'https://notch.example/',deployment:'https://notch.example/',cacheVersion:'cache-1',assets:{'index.html':'b'.repeat(64),'sw.js':'c'.repeat(64)},securityHeaders:{'content-security-policy':"default-src 'self'",'x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY'}}
  assert.equal(validateRelease(valid).origins.length,1)
  for(const change of [{source:'unknown'},{version:'next'},{appUrl:'https://user@notch.example/'},{deployment:'https://notch.example/path'},{cacheVersion:null},{assets:{...valid.assets,'sw.js':'wrong'}},{securityHeaders:{...valid.securityHeaders,'x-frame-options':''}}])assert.throws(()=>validateRelease({...valid,...change}))
})
