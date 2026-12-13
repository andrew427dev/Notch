import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync,spawn} from 'node:child_process'
import {createServer} from 'node:http'
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises'
import {writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {resolve,join} from 'node:path'
import {chromium,expect} from '@playwright/test'
import {createServer as createViteServer} from 'vite'
import {defaults,ENGINE} from '../src/engine.ts'
import {empty,finalize,correction,savePreset,exportBackup,parseBackup} from '../src/records.ts'
import {mediaTypes} from './release-assets.mjs'
import {buildInputs,buildFiles,assertBuildContext} from './build-context.mjs'

// This deliberately launches and kills an isolated browser process. Never run
// against a user's Chrome profile or production origin; Linux CI only.
if(process.platform!=='linux')throw Error('Run this isolated process-interruption suite on Linux CI, not the desktop browser.')
const output=resolve(process.env.NOTCH_QA_OUTPUT??'qa-preservation-performance.json')
const artifacts=resolve(process.env.NOTCH_QA_DIR??'qa-followup')
await mkdir(artifacts,{recursive:true})
const temp=await mkdtemp(join(tmpdir(),'notch-preservation-'))
const result={schema:1,startedAt:new Date().toISOString(),source:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),platform:process.platform,node:process.version,archives:[],candidateBuild:null,upgrades:[],interruptions:[],benchmarks:[],status:'running'}
const persist=()=>writeFile(output,JSON.stringify(result,null,2)+'\n')
async function stage(name){result.stage=name;await persist();console.log('[Notch QA] '+name)}
async function bounded(work,ms,label){let timer;try{return await Promise.race([work(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' exceeded '+ms+' ms')),ms)})])}finally{clearTimeout(timer)}}
let vite,server,browser,processBrowser
let mode='v018',killOnSignal
const archives=new Map()

function round(id){return {id,title:'합성 검증 코스 '+id,date:'2026-12-10',environment:'screen',engine:ENGINE,revision:0,players:[{id:'a-'+id,name:'검증 가',handicap:0},{id:'b-'+id,name:'검증 나',handicap:0}],holes:Array.from({length:9},(_,i)=>({par:4,si:i+1})),scores:Array.from({length:9},()=>[4,5]),rules:defaults(),events:[]}}
function fixture(){
  const db=empty(),preset=savePreset(db,'검증 모임 룰',defaults())
  const first=round('confirmed');first.preset={id:preset.id,version:1};finalize(first)
  const rules=defaults();rules.games[0].unit=2;savePreset(db,preset.name,rules,preset.id)
  const revised=correction(first);revised.id='correction';revised.scores[0][0]=3;finalize(revised)
  const active=round('active');active.scores[8]=[null,null]
  db.rounds=[first,revised,active]
  return db
}
async function readStore(page){return page.evaluate(()=>new Promise((resolve,reject)=>{
  const request=indexedDB.open('golf-ledger',1)
  request.onsuccess=()=>{const db=request.result,tx=db.transaction('library'),store=tx.objectStore('library'),current=store.get('current'),point=store.get('before-restore');tx.oncomplete=()=>{db.close();resolve({current:current.result,point:point.result})};tx.onerror=()=>reject(tx.error)}
  request.onerror=()=>reject(request.error)
}))}
async function restore(page,data){
  await page.locator('input[type=file]').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(exportBackup(data))})
  await page.getByLabel('복원 방식').selectOption('replace')
  await page.getByRole('button',{name:'현재 기록 전체 교체 확인',exact:true}).click()
  await expect(page.getByText('복원을 완료했습니다. 복원 전 보관본으로 되돌릴 수 있습니다.',{exact:true})).toBeVisible()
}
async function download(page){const event=page.waitForEvent('download');await page.getByRole('button',{name:'백업 내려받기',exact:true}).click();const path=await(await event).path();assert(path);return readFile(path,'utf8')}
async function loadArchives(){
  for(const [key,name] of [['v018','v018-notch-027'],['v019','v019-notch-028'],['v021','v021-notch-040']]){
    const manifest=JSON.parse(await readFile('docs/releases/'+name+'.json','utf8'))
    const dir=join(temp,key);await mkdir(dir)
    const override=process.env['NOTCH_'+key.toUpperCase()+'_ZIP']
    // Draft releases are not available to the CI contents:read token. Keep the
    // small, already verified v018 public-app ZIP as a fixed test fixture;
    // never broaden CI permissions or publish the draft to work around that.
    const zip=override??(key==='v018'?resolve('qa-fixtures/releases/v018-notch-027.zip'):join(dir,'notch-pages.zip'))
    if(!override&&key!=='v018')execFileSync('gh',['release','download',name,'--repo',process.env.GITHUB_REPOSITORY??'andrew427dev/Notch','--pattern','notch-pages.zip','--dir',dir],{stdio:['ignore','pipe','pipe']})
    const bytes=await readFile(zip),sha=createHash('sha256').update(bytes).digest('hex')
    assert.equal(sha,manifest.uploadZipSha256,name+' ZIP hash')
    const entries=execFileSync('unzip',['-Z1',zip],{encoding:'utf8'}).trim().split('\n')
    assert.equal(new Set(entries).size,entries.length,'Duplicate ZIP entries')
    for(const entry of entries)assert(!entry.startsWith('/')&&!entry.includes('\\')&&!/^[A-Za-z]:/.test(entry)&&!entry.split('/').includes('..'),'Unsafe ZIP path: '+entry)
    const files=new Map()
    for(const [path,hash] of Object.entries(manifest.assets)){
      assert(entries.includes(path)&&!/[\*?\[\]]/.test(path),'Missing or ambiguous manifest asset: '+path)
      // Read only a manifest-selected entry into memory; never extract ZIP
      // paths into the workspace or rely on filenames supplied by the archive.
      const body=execFileSync('unzip',['-p',zip,path]);assert.equal(createHash('sha256').update(body).digest('hex'),hash,name+' '+path);files.set('/'+path,body)
    }
    archives.set(key,{manifest,files});result.archives.push({release:name,zipSha256:sha,publicAssets:files.size,matched:true,source:override?'explicit-local-file':key==='v018'?'verified-repository-fixture':'published-github-release'})
  }
  await persist()
}
async function loadCandidate(){
  // Check before this run writes its JSON/HTML evidence. Serve an immutable
  // in-memory snapshot of exactly these verified dist bytes throughout the upgrade and rollback checks.
  const context=JSON.parse(await readFile('.notch-build.json','utf8'))
  assertBuildContext(context,buildInputs(),buildFiles())
  assert.equal(context.inputs.source,result.source,'Candidate build must match checked-out source')
  assert.equal(context.inputs.sourceStatus,'committed','Run the candidate upgrade on a committed CI source')
  const files=new Map()
  for(const [path,hash] of Object.entries(context.files)){
    const body=await readFile(join('dist',path));assert.equal(createHash('sha256').update(body).digest('hex'),hash,'Candidate '+path)
    if(!['_headers','_redirects'].includes(path))files.set('/'+path,body)
  }
  const cacheMatch=/\bconst cacheName=("[^"]+")/.exec(files.get('/sw.js').toString())
  assert(cacheMatch,'Candidate SW cache version')
  const cacheVersion=JSON.parse(cacheMatch[1])
  const headers=Object.fromEntries((await readFile('dist/_headers','utf8')).split('\n').map(line=>/^\s*([A-Za-z-]+):\s*(.*)$/.exec(line)).filter(Boolean).map(match=>[match[1].toLowerCase(),match[2]]))
  archives.set('candidate',{manifest:{version:context.version,source:context.inputs.source,cacheVersion,securityHeaders:headers},files})
  result.candidateBuild={source:context.inputs.source,inputSha256:context.inputs.inputSha256,version:context.version,cacheVersion,publicAssets:files.size,assets:context.files,matched:true}
}
async function serve(){
  vite=await createViteServer({configFile:false,server:{middlewareMode:true},appType:'custom'})
  server=createServer(async(req,res)=>{
    const path=new URL(req.url,'http://localhost').pathname
    if(path==='/__qa__/kill'){
      const kill=killOnSignal;killOnSignal=undefined
      if(kill){res.writeHead(200);res.end('triggered');kill()}
      else{res.writeHead(409);res.end('not armed')}
      return
    }
    if(path==='/__qa__/'){res.writeHead(200,{'content-type':'text/html'});res.end('<!doctype html><html lang="ko"><meta charset="utf-8"><title>Isolated Notch QA</title><body>Isolated synthetic QA</body></html>');return}
    if(path.startsWith('/src/')||path.startsWith('/@')||path.startsWith('/node_modules/'))return vite.middlewares(req,res,()=>{res.writeHead(404);res.end()})
    const key=path==='/'?'/index.html':path
    const archive=archives.get(mode)
    let body
    try{body=archive?archive.files.get(key):await readFile(resolve('dist','.'+key))}catch{}
    if(!body){res.writeHead(404);res.end();return}
    res.writeHead(200,{'content-type':mediaTypes(key)[0],'cache-control':'no-store',...(archive?.manifest.securityHeaders??{})});res.end(body)
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  return 'http://127.0.0.1:'+server.address().port
}
async function switchWorker(page,to){
  const target=archives.get(to)
  assert(target,'Missing upgrade target '+to)
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  mode=to
  await page.evaluate(async()=>{
    const previous=navigator.serviceWorker.controller
    // The activation metadata is written before clients.claim(). Wait for this
    // document's actual controller replacement before testing a fresh load.
    await new Promise((resolve,reject)=>{
      const cleanup=()=>{clearTimeout(timer);navigator.serviceWorker.removeEventListener('controllerchange',changed)}
      const changed=()=>{if(navigator.serviceWorker.controller!==previous){cleanup();resolve(true)}}
      const timer=setTimeout(()=>{cleanup();reject(Error('The new service worker did not claim this document'))},30000)
      navigator.serviceWorker.addEventListener('controllerchange',changed)
      navigator.serviceWorker.ready.then(reg=>reg.update()).then(changed).catch(error=>{cleanup();reject(error)})
    })
  })
  await page.waitForFunction(async key=>(await caches.keys()).includes(key),target.manifest.cacheVersion)
  if(target.files.get('/sw.js').includes('notch-worker-activation'))await page.waitForFunction(async key=>{const cache=await caches.open('notch-worker-activation'),entry=await cache.match('/.notch-sw-activation');return entry&&(await entry.json()).active===key},target.manifest.cacheVersion)
}
async function upgrade(origin,from,to){
  await stage('upgrade '+from+' -> '+to)
  mode=from
  const target=archives.get(to)
  assert(target,'Missing upgrade target '+to)
  browser=await chromium.launch()
  const context=await browser.newContext({acceptDownloads:true,serviceWorkers:'allow'}),page=await context.newPage()
  page.setDefaultTimeout(30000)
  const seed=fixture()
  await page.goto(origin+'/#/backup');await restore(page,seed)
  const before=await readStore(page)
  assert.deepEqual(before.current.rounds,seed.rounds);assert.deepEqual(before.current.presets,seed.presets)
  // Create both real session drafts in the archived app, then keep the tab open
  // while replacing its SW/assets. Session drafts are not promised after exit.
  await page.goto(origin+'/#/setup');await page.getByLabel('코스 이름',{exact:true}).fill('업데이트 중 설정 초안')
  await page.getByRole('button',{name:'룰 편집',exact:true}).click()
  await page.getByLabel('프리셋 이름',{exact:true}).fill('업데이트 중 룰 초안')
  const drafts=await page.evaluate(()=>({setup:sessionStorage.getItem('notch-setup-draft'),rule:sessionStorage.getItem('notch-rule-draft')}))
  assert(drafts.setup&&drafts.rule)
  const live=await context.newPage();await live.goto(origin+'/#/live/active')
  await live.getByLabel('점수 표기',{exact:true}).selectOption('gross')
  const score=live.getByRole('spinbutton',{name:'검증 가 타수',exact:true})
  await score.fill('6');await expect(live.locator('.score-row').filter({has:score})).toHaveAttribute('data-state','editing')
  await switchWorker(page,to)
  await expect(page.getByLabel('프리셋 이름',{exact:true})).toHaveValue('업데이트 중 룰 초안')
  await expect(score).toHaveValue('6');await expect(live.locator('.score-row').filter({has:score})).toHaveAttribute('data-state','editing')
  const afterDrafts=await page.evaluate(()=>({setup:sessionStorage.getItem('notch-setup-draft'),rule:sessionStorage.getItem('notch-rule-draft')}))
  assert.deepEqual(afterDrafts,drafts)
  await page.reload();await expect(page.getByLabel('프리셋 이름',{exact:true})).toHaveValue('업데이트 중 룰 초안')
  const targetScript=[...target.files.keys()].find(k=>/^\/assets\/index-.*\.js$/.test(k))
  await expect(page.locator('script[type=module]')).toHaveAttribute('src',targetScript)
  assert.deepEqual(await readStore(page),before)
  await score.press('Enter');await expect(live.locator('.score-row').filter({has:score})).toHaveAttribute('data-state','saved')
  const saved=await readStore(live);assert.equal(saved.current.rounds[2].scores[8][0],6)
  assert.deepEqual(saved.current.rounds.slice(0,2),before.current.rounds.slice(0,2));assert.deepEqual(saved.current.presets,before.current.presets)
  await context.setOffline(true);await page.goto(origin+'/#/backup')
  const rescued=await download(page)
  assert.deepEqual(parseBackup(rescued),saved.current)
  assert.equal(await page.evaluate(async()=>{try{await fetch('/__qa__/network-check?'+Date.now(),{cache:'no-store'});return false}catch{return true}}),true)
  const reopened=await context.newPage();await reopened.goto(origin+'/#/result/confirmed')
  await expect(reopened.getByRole('heading',{name:'확정 결과',level:1,exact:true})).toBeVisible()
  assert.deepEqual((await readStore(reopened)).current,saved.current)
  const fresh=await browser.newContext({serviceWorkers:'block'}),restored=await fresh.newPage()
  await restored.goto(origin+'/#/backup');await restore(restored,parseBackup(rescued))
  const independent=(await readStore(restored)).current
  assert.deepEqual(independent.rounds,saved.current.rounds);assert.deepEqual(independent.presets,saved.current.presets)
  result.upgrades.push({from,to,targetVersion:target.manifest.version,targetSource:target.manifest.source,targetCacheVersion:target.manifest.cacheVersion,sameOrigin:true,preservedRounds:3,presetRevisions:2,setupAndRuleDraftDuringUpdate:true,unsavedScoreDuringUpdate:true,explicitScoreSaveAfterUpdate:true,offlineReload:true,offlineNewTab:true,independentBackupRestore:true})
  await browser.close();browser=undefined;await persist()
}
async function quickRoundTrip(origin){
  await stage('settled quick round on v021')
  mode='v021'
  browser=await chromium.launch()
  const context=await browser.newContext({acceptDownloads:true,serviceWorkers:'allow'})
  const old=await context.newPage(),page=await context.newPage()
  const button=(tab,name)=>tab.getByRole('button',{name,exact:true})
  const entry=key=>[...archives.get(key).files.keys()].find(path=>/^\/assets\/index-.*\.js$/.test(path))
  await old.goto(origin+'/')
  await button(old,'3홀').click()
  await old.getByLabel('참가 인원',{exact:true}).selectOption('2')
  for(const label of ['3홀 시작','1번 홀 저장하고 다음 홀','A 한 타 줄이기','2번 홀 저장하고 다음 홀','저장하고 결과 보기','결과 확정'])await button(old,label).click()
  await expect(button(old,'정정 사본 만들기')).toBeVisible()
  const quick=(await readStore(old)).current
  assert.deepEqual(quick.rounds[0].final.totals,[7000,-7000])
  const [settled]=quick.rounds
  const ledger=origin+'/#/result/'+settled.id
  // Produce a nonempty recovery point and two conflicting revisions of one
  // preset. Reimporting B after rollback must not duplicate its linked round.
  const a=structuredClone(quick),b=empty()
  const preset=savePreset(a,'평상시',defaults())
  b.presets.push(structuredClone(preset))
  const altered=defaults();altered.games[0].unit=10
  savePreset(a,'변경 후',altered,preset.id)
  const linked=round('linked')
  linked.preset={id:preset.id,version:1};finalize(linked);b.rounds.push(linked)
  const choose=tab=>tab.locator('input[type=file]').setInputFiles({name:'other.json',mimeType:'application/json',buffer:Buffer.from(exportBackup(b))})
  await page.goto(origin+'/#/backup')
  await restore(page,a)
  assert.deepEqual((await readStore(page)).point.data,quick)
  assert.deepEqual(parseBackup(await download(page)).rounds,[settled])

  for(const [from,to] of [['v021','candidate'],['candidate','v021']]){
    await stage('quick round '+from+' -> '+to)
    const target=archives.get(to).manifest
    const before=await readStore(page)
    await switchWorker(page,to)
    // An update can claim both tabs but must not replace either document.
    await expect(old.locator('script[type=module]')).toHaveAttribute('src',entry('v021'))
    await expect(old.locator('.qr-total').first()).toContainText('+7,000원')
    await expect(page.locator('script[type=module]')).toHaveAttribute('src',entry(from))
    await context.setOffline(true)
    await page.reload()
    await expect(page.locator('script[type=module]')).toHaveAttribute('src',entry(to))
    assert.equal(await page.evaluate(()=>fetch('/__qa__/network-check?'+Date.now(),{cache:'no-store'}).then(()=>false,()=>true)),true)
    const rescued=await download(page)
    assert.deepEqual(JSON.parse(rescued).data,before.current)
    const reopened=await context.newPage()
    await reopened.goto(ledger)
    await expect(reopened.locator('script[type=module]')).toHaveAttribute('src',entry(to))
    await expect(reopened.locator('.qr-total').first()).toContainText('+7,000원')
    await expect(button(reopened,'정정 사본 만들기')).toBeVisible()
    assert.deepEqual(await readStore(reopened),before)
    await reopened.close()
    await context.setOffline(false)
    if(to==='candidate'){
      await verifyOfflineRepair(page,origin,target.cacheVersion,entry(to),before)
      await choose(page)
      await button(page,'병합 확인').click()
      await expect(page.locator('.restore-preview')).toHaveCount(0)
      const merged=(await readStore(page)).current
      assert.equal(merged.rounds.length,2);assert.equal(merged.presets.length,2)
      assert.equal(merged.rounds[1].preset.id,merged.presets[1].id)
      assert.deepEqual(merged.rounds[1].final,linked.final)
      assert.deepEqual(merged.rounds[0],settled)
      assert.deepEqual(JSON.parse(await download(page)).data,merged)
    }else{
      await choose(page)
      await expect(button(page,'병합 확인')).toBeDisabled()
      await expect(page.locator('.restore-preview')).toContainText('이미 같은 기록입니다.')
      assert.deepEqual(await readStore(page),before)
    }
    const stats=await context.newPage()
    await stats.goto(origin+'/#/stats')
    await expect(stats.locator('summary').filter({hasText:/^집계한 라운드/})).toHaveText('집계한 라운드 2개')
    assert.deepEqual((await readStore(stats)).current.rounds,(await readStore(page)).current.rounds)
    await stats.close()
    const independent=await browser.newContext({serviceWorkers:'block'}),restored=await independent.newPage()
    await restored.goto(origin+'/#/backup')
    await restore(restored,parseBackup(rescued))
    const copy=(await readStore(restored)).current
    assert.deepEqual(copy.rounds,before.current.rounds);assert.deepEqual(copy.presets,before.current.presets)
    await independent.close()
    result.upgrades.push({from,to,targetVersion:target.version,targetSource:target.source,targetCacheVersion:target.cacheVersion,sameOrigin:true,oldTabOpen:true,offlineReload:true,offlineNewTab:true,quickTotals:settled.final.totals,preservedRounds:before.current.rounds.length,checkpointPreserved:true,statisticsRounds:2,independentBackupRestore:true,...(to==='candidate'?{damagedCacheDetectedAndRepaired:true}:{repeatedMergeSkipped:true})})
    await persist()
  }
  await browser.close();browser=undefined
}
async function verifyOfflineRepair(page,origin,cacheName,entry,before){
  await page.goto(origin+'/#/help')
  await page.getByText('연결·오프라인·업데이트',{exact:true}).click()
  const ready=page.getByText('이 탭에서 오프라인 실행 파일을 모두 확인했습니다.',{exact:true})
  await expect(ready).toBeVisible()
  await page.evaluate(async({cacheName,entry})=>{
    const cache=await caches.open(cacheName)
    await cache.put(entry,new Response('<html>wrong content</html>',{headers:{'Content-Type':'text/html'}}))
  },{cacheName,entry})
  await page.getByRole('button',{name:'오프라인 파일 다시 확인',exact:true}).click()
  await page.getByRole('button',{name:'실행 파일 복구',exact:true}).click()
  await expect(ready).toBeVisible({timeout:30000})
  assert.deepEqual(await readStore(page),before)
  await page.goto(origin+'/#/backup')
}
async function launchProcess(profile){
  const socket=createServer();await new Promise(resolve=>socket.listen(0,'127.0.0.1',resolve));const port=socket.address().port;await new Promise(resolve=>socket.close(resolve))
  const child=spawn(chromium.executablePath(),['--headless=new','--no-sandbox','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check','--remote-allow-origins=*','--remote-debugging-port='+port,'--user-data-dir='+profile,'about:blank'],{detached:true,stdio:'ignore'})
  let connected
  for(let i=0;i<100;i++){
    if(child.exitCode!==null)throw Error('Isolated Chromium exited before connecting')
    try{const r=await fetch('http://127.0.0.1:'+port+'/json/version');if(r.ok){connected=await chromium.connectOverCDP((await r.json()).webSocketDebuggerUrl);break}}catch{}
    await new Promise(resolve=>setTimeout(resolve,100))
  }
  if(!connected){process.kill(-child.pid,'SIGKILL');throw Error('Isolated Chromium startup timed out')}
  return {child,browser:connected,context:connected.contexts()[0],kill:()=>{try{process.kill(-child.pid,'SIGKILL')}catch{}}}
}
async function interruptions(origin){
  mode='candidate'
  for(const operation of ['score','restore']){
    await stage('interrupted '+operation+' transaction')
    const profile=join(temp,'profile-'+operation)
    processBrowser=await launchProcess(profile)
    const page=await processBrowser.context.newPage();await page.goto(origin+'/__qa__/')
    const seed=fixture()
    const before=await page.evaluate(async data=>{const s=await import('/src/storage.ts');await s.write(0,d=>{d.rounds=data.rounds;d.presets=data.presets},true);return {current:await s.read(),point:await s.readRestorePoint()}},seed)
    let triggered
    const signal=new Promise(resolve=>{triggered=resolve})
    killOnSignal=()=>{processBrowser.kill();triggered()}
    // Hold the exact application's IDB transaction open after its queued put,
    // not after a graceful page close. The parent kills the entire browser group.
    const running=page.evaluate(async({operation,origin})=>{
      const s=await import('/src/storage.ts'),records=await import('/src/records.ts')
      const original=IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put=function(value,key){
        const request=original.apply(this,arguments)
        if(key===(operation==='restore'?'before-restore':'current')){
          void fetch(origin+'/__qa__/kill',{method:'POST'})
          const until=performance.now()+20000;while(performance.now()<until){} // parent must kill before this guard expires
          throw Error('Parent failed to interrupt the pending transaction')
        }
        return request
      }
      const data=await s.read()
      return s.write(data.revision,d=>{if(operation==='score')records.setScore(d.rounds[2],8,0,6);else{d.rounds=[structuredClone(d.rounds[2])];d.rounds[0].title='완전히 교체된 새 상태';d.presets=[]}},operation==='restore')
    },{operation,origin}).catch(()=>undefined)
    await Promise.race([signal,new Promise((_,reject)=>setTimeout(()=>reject(Error('No in-transaction kill signal')),25000))])
    await running
    await new Promise(resolve=>setTimeout(resolve,300))
    processBrowser=await launchProcess(profile)
    const restart=await processBrowser.context.newPage();await restart.goto(origin+'/__qa__/')
    const after=await readStore(restart)
    assert.deepEqual(after,before,operation+' interrupted transaction must keep the entire old current/checkpoint pair')
    const committed=await restart.evaluate(async operation=>{const s=await import('/src/storage.ts'),r=await import('/src/records.ts'),data=await s.read();await s.write(data.revision,d=>{if(operation==='score')r.setScore(d.rounds[2],8,0,6);else{d.rounds=[structuredClone(d.rounds[2])];d.rounds[0].title='완전히 교체된 새 상태';d.presets=[]}},operation==='restore');return {current:await s.read(),point:await s.readRestorePoint()}},operation)
    processBrowser.kill();await new Promise(resolve=>setTimeout(resolve,300));processBrowser=await launchProcess(profile)
    const completed=await processBrowser.context.newPage();await completed.goto(origin+'/__qa__/')
    assert.deepEqual(await readStore(completed),committed,operation+' completed write survives abrupt restart')
    if(operation==='restore')assert.deepEqual(committed.point.data,before.current)
    result.interruptions.push({operation,pendingWriteKilled:true,oldCurrentAndCheckpointPreserved:true,committedWriteKilled:true,newCurrentAndCheckpointPreserved:true,signal:'SIGKILL',scope:'isolated persistent Chromium process group, actual storage module'})
    // CDP disconnect semantics must not leave the externally spawned browser
    // alive and keep the Node runner or HTTP server open after assertions.
    try{await processBrowser.browser.close()}finally{processBrowser.kill();processBrowser=undefined}
    await persist()
  }
}
async function benchmarks(origin){
  mode='candidate';browser=await chromium.launch()
  for(const shape of ['independent','correction-chain'])for(const count of [100,1000,10000]){
    await stage('scale '+shape+' '+count)
    const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage();page.setDefaultTimeout(120000)
    await page.goto(origin+'/__qa__/')
    const metrics=await page.evaluate(async({shape,count})=>{
      const storage=await import('/src/storage.ts'),records=await import('/src/records.ts'),engine=await import('/src/engine.ts'),stats=await import('/src/statistics.ts'),history=await import('/src/round-reuse.ts'),imports=await import('/src/import-files.ts')
      const times={},measure=async(name,fn)=>{const start=performance.now();const value=await fn();times[name]=Math.round((performance.now()-start)*100)/100;return value}
      const base={title:'합성 규모 코스',date:'2026-12-10',environment:'screen',engine:engine.ENGINE,revision:0,players:[{id:'one',name:'검증 가',handicap:0},{id:'two',name:'검색 대상',handicap:0}],holes:Array.from({length:9},(_,i)=>({par:4,si:i+1})),scores:Array.from({length:9},()=>[4,5]),rules:engine.defaults(),events:[]}
      const data=records.empty()
      data.rounds=await measure('generateMs',()=>Array.from({length:count},(_,i)=>{const r={...structuredClone(base),id:'measure-'+i,title:'합성 규모 코스 '+i};if(shape==='correction-chain'&&i)r.previous='measure-'+(i-1);records.finalize(r);return r}))
      const saved=await measure('idbWriteMs',()=>storage.write(0,d=>{d.rounds=data.rounds}))
      const read=await measure('idbReadMs',()=>storage.read())
      const families=await measure('familyIndexMs',()=>stats.roundFamilies(read.rounds))
      const finals=await measure('statisticsIndexMs',()=>stats.finalRoundsForStats(read.rounds))
      const matching=await measure('searchMs',()=>read.rounds.filter(r=>history.matchesHistory(r,{query:'검색 대상',date:'',status:'all',environment:'all'})))
      const raw=await measure('backupSerializeMs',()=>records.exportBackup(read))
      const file=new File([raw],'synthetic-scale.json',{type:'application/json'})
      const decoded=await measure('backupFileReadValidateMs',()=>imports.readBackupSelection(file,read,()=>true))
      const restored=await measure('restoreWriteMs',()=>storage.write(saved.revision,d=>{d.rounds=decoded.rounds;d.presets=decoded.presets},true))
      const one=await measure('singleRecordWriteMs',()=>storage.write(restored.revision,d=>{d.rounds.at(-1).title+=' 수정'}))
      const memory=performance.memory?{usedJSHeapSize:performance.memory.usedJSHeapSize,totalJSHeapSize:performance.memory.totalJSHeapSize}:null
      return {shape,count,times,backupBytes:file.size,backupReader:file.size>20000000?'streamed-records':'whole-file',rounds:read.rounds.length,families:families.length,statisticsRounds:finals.length,searchMatches:matching.length,restoredRounds:one.rounds.length,memory,memoryLimit:'Chromium performance.memory is approximate JS heap only, not OS or total browser memory'}
    },{shape,count})
    assert.equal(metrics.rounds,count);assert.equal(metrics.restoredRounds,count);assert.equal(metrics.searchMatches,count)
    assert.equal(metrics.families,shape==='independent'?count:1);assert.equal(metrics.statisticsRounds,shape==='independent'?count:1)
    const started=performance.now();await page.goto(origin+'/#/history');await expect(page.getByRole('heading',{name:'저장한 라운드',level:2,exact:true})).toBeVisible();await expect(page.getByRole('status').filter({hasText:/개 라운드 묶음/})).toHaveText(metrics.families+'개 라운드 묶음')
    metrics.times.historyColdOpenMs=Math.round(performance.now()-started)
    const search=performance.now();await page.getByRole('searchbox',{name:'라운드 검색',exact:true}).fill('검색 대상');await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await expect(page.getByRole('status').filter({hasText:/개 라운드 묶음/})).toHaveText(metrics.families+'개 라운드 묶음');metrics.times.historySearchMs=Math.round(performance.now()-search)
    const statistics=performance.now();await page.goto(origin+'/#/stats');await expect(page.locator('summary').filter({hasText:/^집계한 라운드 \d+개$/})).toHaveText('집계한 라운드 '+metrics.statisticsRounds+'개');metrics.times.statisticsHashRouteMs=Math.round(performance.now()-statistics)
    metrics.navigationScope={historyColdOpenMs:'Full navigation from /__qa__/ to /: app startup, IndexedDB read and splash included.',statisticsHashRouteMs:'Same-document fragment navigation from /#/history to /#/stats; application state remains loaded. Programmatic route navigation, not a physical button click.'}
    metrics.engineeringTargetsMs={historySearchMs:1000,singleRecordWriteMs:1000,statisticsHashRouteMs:1000}
    metrics.targetExceeded=Object.entries(metrics.engineeringTargetsMs).filter(([key,budget])=>metrics.times[key]>budget).map(([key])=>key)
    metrics.supportClaim='Measurement only; target thresholds are investigation triggers, not a supported-size guarantee.'
    result.benchmarks.push(metrics);await context.close();await persist()
  }
  await browser.close();browser=undefined
}
try{
  await loadCandidate();await loadArchives();const origin=await serve()
  await bounded(()=>upgrade(origin,'v018','v019'),120000,'Archived upgrade')
  await bounded(()=>upgrade(origin,'v019','candidate'),120000,'Candidate upgrade')
  await bounded(()=>quickRoundTrip(origin),150000,'Live version quick round upgrade and rollback')
  await bounded(()=>interruptions(origin),180000,'Interrupted writes')
  await bounded(()=>benchmarks(origin),600000,'Scale measurements')
  result.status='passed';result.completedAt=new Date().toISOString();await persist()
  console.log(JSON.stringify({status:result.status,archives:result.archives.length,upgradePairs:result.upgrades.length,interruptionCases:result.interruptions.length,benchmarkCases:result.benchmarks.length,output}))
}catch(error){
  result.status='failed';result.error=String(error.stack??error);await persist()
  // All contexts contain synthetic QA data. Preserve the failed UI as well as
  // the assertion so a locator failure is distinguishable from lost records.
  const pages=(browser??processBrowser?.browser)?.contexts().flatMap(context=>context.pages()).filter(page=>!page.isClosed()).slice(-3)??[]
  for(const [index,page] of pages.entries())try{
    await page.screenshot({path:join(artifacts,'failure-'+index+'.png'),fullPage:true,timeout:5000})
    await writeFile(join(artifacts,'failure-'+index+'.html'),await bounded(()=>page.content(),5000,'Failure HTML capture'))
  }catch{}
  throw error
}
finally{
  // Leave time for the workflow's always-upload step even when a browser or
  // Vite connection refuses graceful cleanup. This runner owns every process.
  const cleanupWatchdog=setTimeout(()=>{result.status='failed';result.cleanupError='QA process cleanup exceeded 20 seconds';writeFileSync(output,JSON.stringify(result,null,2)+'\n');processBrowser?.kill();process.exit(1)},20000)
  cleanupWatchdog.unref()
  killOnSignal=undefined;processBrowser?.kill()
  await bounded(()=>browser?.close(),5000,'Browser cleanup').catch(()=>{})
  if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
  await vite?.close();await rm(temp,{recursive:true,force:true})
  clearTimeout(cleanupWatchdog)
}
