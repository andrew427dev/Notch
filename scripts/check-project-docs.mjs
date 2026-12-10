import {existsSync,readFileSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {latestRelease} from './release.mjs'

const packageVersion=JSON.parse(readFileSync('package.json')).version
const lock=JSON.parse(readFileSync('package-lock.json'))
const display=/export const APP_VERSION\s*=\s*['"](\d+\.\d+\.\d+)/.exec(readFileSync('src/ux.ts','utf8'))?.[1]
if(display!==packageVersion||lock.version!==packageVersion||lock.packages[''].version!==packageVersion)throw Error('Package, lock and displayed app versions differ')
const {release}=latestRelease()
const parts=value=>value.split('.').map(Number)
const before=(a,b)=>{const left=parts(a),right=parts(b);for(let i=0;i<3;i++){if(left[i]!==right[i])return left[i]<right[i]}return false}
if(before(packageVersion,release.version))throw Error('Candidate version is older than the selected production release')
const files=['README.md',...['PRD','RULE_SPEC','DATA_MODEL','ARCHITECTURE','PROJECT_STATUS','ROADMAP','DEPLOY','TEST_MATRIX'].map(name=>'docs/'+name+'.md'),...['followup-implementation','design-matrix','photo-followup','preservation-performance'].map(name=>'docs/qa/'+name+'-20261210.md')]
let links=0
for(const file of files){
  for(const match of readFileSync(file,'utf8').matchAll(/\]\(([^)]+)\)/g)){
    const target=match[1].replace(/^<|>$/g,'').split('#')[0]
    if(!target||target.includes(':')||target.startsWith('/'))continue
    if(!existsSync(resolve(dirname(file),target)))throw Error('Missing documentation target: '+file+' -> '+target)
    links++
  }
}
console.log(`Project versions and ${links} relative links checked; candidate ${packageVersion}, production ${release.version}`)
