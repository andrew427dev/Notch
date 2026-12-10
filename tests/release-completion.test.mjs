import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {completeRelease} from '../scripts/release-completion.mjs'
import {digest} from '../scripts/build-context.mjs'
test('release completion rejects stale origin, candidate, artifact or workflow evidence',()=>{
  const zip=Buffer.from('fixture')
  const release={...JSON.parse(readFileSync(new URL('../docs/releases/v019-notch-028.json',import.meta.url))),uploadZipSha256:digest(zip)}
  const manifest={...release,sourceStatus:'committed'}
  const candidate={kind:'notch-candidate-validation',status:'passed',source:release.source,uploadZipSha256:release.uploadZipSha256,buildManifestSha256:digest(JSON.stringify(manifest)),checks:Object.fromEntries(['unit','browser','rollback'].map(name=>[name,{passed:2,failed:0,skipped:0}]))}
  const origins=[...new Set([release.appUrl,release.deployment,release.fixedDeploymentUrl].filter(Boolean).map(url=>new URL(url).origin))]
  const http={status:'passed',source:release.source,version:release.version,origins:origins.map(origin=>({origin,cacheVersion:release.cacheVersion,securityHeaders:release.securityHeaders,assets:Object.entries(release.assets).map(([path,sha256])=>({path,sha256}))}))}
  const run={status:'completed',conclusion:'success',path:'.github/workflows/verify-production.yml',repository:{full_name:'andrew427dev/Notch'}}
  const proof={release,manifest,candidate,http,run,remoteRelease:release,zip}
  assert.equal(completeRelease(proof).status,'passed')
  for(const patch of [{zip:Buffer.from('other')},{candidate:{...candidate,status:'pending'}},{http:{...http,origins:[]}},{run:{...run,conclusion:'failure'}},{run:{...run,path:'.github/workflows/verify.yml'}},{remoteRelease:{...release,source:'a'.repeat(40)}}])assert.throws(()=>completeRelease({...proof,...patch}))
})
