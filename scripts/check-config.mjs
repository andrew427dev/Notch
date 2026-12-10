import {readFileSync,readdirSync} from 'node:fs'
import {createRequire} from 'node:module'
import {dirname,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {latestRelease,validateRelease} from './release.mjs'

// Use the YAML parser already bundled in the locked Playwright version.
// Fail explicitly if a future Playwright upgrade moves that development API.
const require=createRequire(import.meta.url)
const {yaml}=require(join(dirname(require.resolve('playwright-core/package.json')),'lib/utilsBundle.js'))
if(!yaml?.parseDocument)throw Error('The pinned Playwright YAML parser is unavailable')
for(const file of readdirSync('scripts').filter(p=>p.endsWith('.mjs')))execFileSync(process.execPath,['--check','scripts/'+file],{stdio:'pipe'})
for(const file of readdirSync('.github/workflows').filter(p=>p.endsWith('.yml'))){
  const doc=yaml.parseDocument(readFileSync('.github/workflows/'+file,'utf8'))
  if(doc.errors.length)throw Error(file+': '+doc.errors.map(e=>e.message).join('; '))
  const config=doc.toJS()
  if(!config.on||!config.jobs)throw Error('Missing workflow triggers/jobs: '+file)
  for(const job of Object.values(config.jobs))for(const step of job.steps??[]){
    if(!step.run)continue
    execFileSync('bash',['-n'],{input:step.run,stdio:['pipe','pipe','pipe']})
    for(const match of step.run.matchAll(/node --input-type=module <<'JS'\n([\s\S]*?)^\s*JS\s*$/gm))execFileSync(process.execPath,['--check','--input-type=module'],{input:match[1],stdio:['pipe','pipe','pipe']})
  }
}
const install=yaml.parseDocument(readFileSync('e2e/install/project.yml','utf8'))
if(install.errors.length)throw Error('Invalid iOS project YAML')
const {file,release}=latestRelease()
validateRelease(release)
execFileSync(process.execPath,['scripts/check-project-docs.mjs'],{stdio:'inherit'})
console.log('Workflow YAML, shell, JS and selected release checked:',file)
