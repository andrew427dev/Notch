import {execFileSync} from 'node:child_process'
import {writeFileSync,rmSync,readFileSync} from 'node:fs'
import {buildInputs,buildFiles,assertBuildContext,digest} from './build-context.mjs'

rmSync('.notch-build.json',{force:true})
const inputs=buildInputs()
const run=(script,args=[])=>execFileSync(process.execPath,[script,...args],{stdio:'inherit'})
run('node_modules/typescript/bin/tsc',['--noEmit'])
run('node_modules/vite/bin/vite.js',['build',...process.argv.slice(2)])
run('scripts/cache.mjs')
const files=buildFiles(),context={inputs,files}
assertBuildContext(context,buildInputs(),files)
writeFileSync('.notch-build.json',JSON.stringify({...context,createdAt:new Date().toISOString(),
  version:JSON.parse(readFileSync('package.json','utf8')).version,
  engine:/export const ENGINE\s*=\s*['"]([^'"]+)/.exec(readFileSync('src/engine.ts','utf8'))?.[1],
  environment:{node:process.version,npm:execFileSync('npm',['--version'],{encoding:'utf8'}).trim(),platform:process.platform,arch:process.arch},
  packageLockSha256:digest(readFileSync('package-lock.json'))},null,2)+'\n')
