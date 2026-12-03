import {storedRoundReport} from './range-recovery'
import {useEffect,useMemo,useRef,useState} from 'react'
import {defaults,type Rules,type GameType} from './engine'
import {type Library,type Saved,type Preset,mergeBackup,applyBackup,repairDuplicateRounds,repairPresetLinks,validateBackup,sameJson,copyPresetName,exportBackup,presetFile,savePreset} from './records'
import {download,read,readRestorePoint,type RestorePoint} from './storage'
import {Btn,Field,Row,games} from './fields'
import {RuleGuide,explanations} from './round-tools'
import {template} from './builder'
import {APP_VERSION,localDate,triggerNames,roundStatus,roundFamilies,replacementImpact,ruleChanges,presetFilename,friendlyError} from './ux'
import {finalRoundsForStats} from './statistics'
import {loadDraft,saveDraft} from './drafts'
import {BackupActivity,recordBackupActivity} from './backup-activity'
import {readBackupSelection} from './import-files'

export type Commit=(change:(d:Library)=>void,message?:string,checkpoint?:boolean)=>Promise<boolean>
export function LocalStorageNote(){return <p className="storage-note">현재 브라우저의 <b>{location.hostname}</b>에 저장합니다. 다른 기기·브라우저·주소와 자동 동기화되지 않습니다. 기록을 옮기거나 보관하려면 백업 파일을 사용하세요.</p>}

const historyPageSize=50
function CorrectionHistory({group,head,returnFocus,button}:{group:Saved[],head:Saved,returnFocus?:string,button:(r:Saved)=>React.ReactNode}){
  const others=useMemo(()=>group.filter(round=>round!==head),[group,head])
  const returning=returnFocus?others.findIndex(round=>'round-'+round.id===returnFocus):-1
  const [open,setOpen]=useState(returning>=0)
  const [page,setPage]=useState(()=>Math.floor(Math.max(0,returning)/historyPageSize))
  const lastPage=Math.ceil(others.length/historyPageSize)-1
  const currentPage=Math.min(page,lastPage)
  return <details open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>원본·정정 이력 {group.length}개</summary>
    {open&&<>
      <p>원본과 정정본을 함께 보관합니다. 통계에는 최신 확정본 하나를 반영합니다.</p>
      {others.slice(currentPage*historyPageSize,(currentPage+1)*historyPageSize).map(button)}
      {lastPage>0&&<div className="actions">
        <Btn disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>이전 이력</Btn>
        <span aria-live="polite">{currentPage+1} / {lastPage+1}</span>
        <Btn disabled={currentPage===lastPage} onClick={()=>setPage(currentPage+1)}>다음 이력</Btn>
      </div>}
    </>}
  </details>
}

export function History({rounds,openRound,start,backup,stats,returnFocus}:{rounds:Saved[],openRound:(r:Saved)=>void,start:()=>void,backup:()=>void,stats:()=>void,returnFocus?:string}){
  const initial=useRef(loadDraft<{query:string,status:string,date:string}>('history-filter',v=>v&&typeof v.query==='string'&&typeof v.status==='string'&&typeof v.date==='string'))
  const [query,setQuery]=useState(initial.current?.query??''),[status,setStatus]=useState(initial.current?.status??'all'),[date,setDate]=useState(initial.current?.date??'')
  useEffect(()=>{saveDraft('history-filter',{query,status,date})},[query,status,date])
  const matches=(r:Saved)=>(!query||r.title.toLocaleLowerCase().includes(query.toLocaleLowerCase()))&&(!date||r.date===date)&&(status==='all'||(status==='final'?!!r.final:!r.final))
  const families=useMemo(()=>roundFamilies(rounds),[rounds])
  const visibleFamilies=families.flatMap(group=>{
    const head=group.find(matches)
    return head?[{group,head}]:[]
  })
  const button=(r:Saved)=><button id={'round-'+r.id} className="record-button" key={r.id} onClick={e=>{e.currentTarget.focus();openRound(r)}}><b>{r.title}</b><span>{r.environment==='screen'?'스크린':r.environment==='field'?'필드':'환경 미기록'} · {r.date} · {r.holes.length}홀 · {r.players.length}명</span><span className="status-chip">{r.previous?'정정판 · ':''}{roundStatus(r)}</span></button>
  return <div className="history-grid"><section className="record-list"><h2>저장한 라운드</h2>
    <Field label="라운드 검색"><input type="search" value={query} placeholder="코스 이름" onChange={e=>setQuery(e.target.value)}/></Field>
    <div className="pair"><Field label="기록 상태"><select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">전체</option><option value="active">입력·정정 중</option><option value="final">확정</option></select></Field><Field label="라운드 날짜 필터"><input type="date" value={date} onChange={e=>setDate(e.target.value)}/></Field></div>
    {(query||date||status!=='all')&&<Btn onClick={()=>{setQuery('');setDate('');setStatus('all')}}>필터 초기화</Btn>}
    <p role="status">{visibleFamilies.length}개 라운드 묶음</p>
    {visibleFamilies.map(({group,head})=>{const lastFinal=group.find(r=>r.final);return <article className="record-family" key={group.at(-1)!.id}>
      {button(head)}{lastFinal&&lastFinal.id!==head.id&&<button id={'latest-final-'+lastFinal.id} className="text-button" onClick={e=>{e.currentTarget.focus();openRound(lastFinal)}}>최신 확정본 보기</button>}
      {group.length>1&&<CorrectionHistory group={group} head={head} returnFocus={returnFocus} button={button}/>}
    </article>})}
    {!rounds.length?<Btn primary onClick={start}>첫 라운드 만들기</Btn>:!visibleFamilies.length&&<p>조건에 맞는 기록이 없습니다. 검색어와 필터를 확인하세요.</p>}
  </section><section className="form-panel"><h2>기록 관리</h2><LocalStorageNote/><BackupActivity/><Btn onClick={backup}>백업 및 복원</Btn><Btn onClick={stats}>통계 보기</Btn></section></div>
}

function backupDisplayText(value:unknown,fallback:string){
  return typeof value==='string'&&value.trim()?value:fallback
}

export function Backup({db,commit,error}:{db:Library,commit:Commit,error:(s:string)=>void}){
  const input=useRef<HTMLInputElement>(null)
  const exportLock=useRef(false)
  const [exporting,setExporting]=useState(false)
  const generation=useRef(0),mounted=useRef(true)
  const [reading,setReading]=useState(''),[sourceName,setSourceName]=useState('')
  const [restore,setRestore]=useState<Library>(),[mode,setMode]=useState<'merge'|'replace'>('merge'),[point,setPoint]=useState<RestorePoint>(),[busy,setBusy]=useState(false),[fromPoint,setFromPoint]=useState(false)
  const [repairedCount,setRepairedCount]=useState(0)
  const [detachedCount,setDetachedCount]=useState(0)
  const localRecovery=useMemo(()=>{
    try{return {count:repairDuplicateRounds(db.rounds).count,links:repairPresetLinks(db.rounds,db.presets).count,problem:''}}
    catch(e){return {count:0,links:0,problem:friendlyError(e)}}
  },[db.rounds,db.presets])
  const refreshPoint=()=>readRestorePoint().then(value=>{if(mounted.current)setPoint(value)}).catch(e=>{if(mounted.current)error(friendlyError(e))})
  useEffect(()=>{mounted.current=true;void refreshPoint();return()=>{mounted.current=false;generation.current++}},[])
  function showRepairs(duplicates:number,links:number){setRepairedCount(duplicates);setDetachedCount(links)}
  function cancelRead(){generation.current++;setReading('');setRestore(undefined);setSourceName('');showRepairs(0,0)}
  async function importFile(file:File){
    const selected=++generation.current,current=()=>mounted.current&&generation.current===selected
    error('');setRestore(undefined);setFromPoint(false);setSourceName('');setReading(file.name);showRepairs(0,0)
    try{const v=await readBackupSelection(file,db,current,(duplicates,links)=>{if(current())showRepairs(duplicates,links)});if(current()){setRestore(v);setSourceName(file.name);setMode('merge')}}
    catch(e){if(current()&&(e as Error).name!=='AbortError')error(friendlyError(e))}
    finally{if(current())setReading('')}
  }
  const merged=useMemo(()=>restore?mergeBackup(db,restore):undefined,[db,restore]),impact=useMemo(()=>restore?replacementImpact(db,restore):undefined,[db,restore])
  const needsLocalRepair=mode==='merge'&&(localRecovery.count>0||localRecovery.links>0||!!localRecovery.problem)
  const noChange=!!restore&&(mode==='merge'?merged?.added===0:sameJson(db.rounds,restore.rounds)&&sameJson(db.presets,restore.presets))
  async function repairLocal(){
    if(busy)return
    setBusy(true)
    try{
      if(await commit(d=>{
        const fixed=repairDuplicateRounds(d.rounds)
        const links=repairPresetLinks(fixed.rounds,d.presets)
        if(!fixed.count&&!links.count)return false
        d.rounds=links.rounds
        return true
      },'라운드 기록을 복구했습니다.',true))await refreshPoint()
    }finally{setBusy(false)}
  }
  async function exportCurrent(){
    if(exportLock.current)return
    exportLock.current=true;setExporting(true);error('')
    try{
      const current=await read()
      download('Notch-'+localDate()+'.json',exportBackup(current))
      recordBackupActivity('exportRequested')
    }catch(e){error(friendlyError(e))}
    finally{exportLock.current=false;if(mounted.current)setExporting(false)}
  }
  function previewRestorePoint(){
    cancelRead();error('')
    if(!point)return
    try{
      const data=validateBackup({format:'golf-ledger',schemaVersion:1,data:point.data},showRepairs)
      setRestore(data);setMode('replace');setFromPoint(true);setSourceName('복원 전 보관본')
    }catch(e){error(friendlyError(e))}
  }
  const archivedRangeCount=useMemo(()=>restore?.rounds.filter(r=>!r.final&&storedRoundReport(r)===null).length??0,[restore])
  async function apply(){
    if(!restore||busy||noChange||needsLocalRepair)return
    setBusy(true)
    let changed=false
    try{
      if(await commit(d=>{changed=applyBackup(d,restore,mode);return changed},'복원을 완료했습니다. 복원 전 보관본으로 되돌릴 수 있습니다.',true)){
        if(changed)recordBackupActivity('restored')
        setRestore(undefined);await refreshPoint()
      }
    }finally{setBusy(false)}
  }
  return <><LocalStorageNote/><div className="backup-grid"><section className="form-panel"><h2>기록 내보내기</h2><p>라운드와 프리셋을 JSON 파일로 저장합니다. 사진 원본과 작성 중 초안은 포함하지 않습니다.</p><Btn primary disabled={exporting} onClick={exportCurrent}>{exporting?'백업 준비 중…':'백업 내려받기'}</Btn><BackupActivity/>
    {(localRecovery.count>0||localRecovery.links>0)&&<section><h3>라운드 기록 복구</h3>{localRecovery.count>0&&<p>같은 ID를 쓰는 추가 기록 {localRecovery.count}개를 새 ID로 구분합니다.</p>}{localRecovery.links>0&&<p>라운드 {localRecovery.links}개의 원래 프리셋 버전을 확인할 수 없습니다. 프리셋 연결만 해제하고 라운드의 룰과 타수, 확정 장부를 보존합니다.</p>}<p>복구 전 보관본도 남깁니다.</p><Btn disabled={busy} onClick={repairLocal}>{localRecovery.links?'라운드 기록 복구하기':'중복 라운드 분리하기'}</Btn></section>}
    {localRecovery.problem&&<p role="alert">{localRecovery.problem}</p>}
    {point&&<details><summary>복원 전 보관본</summary><p>{new Date(point.createdAt).toLocaleString('ko-KR')} · {point.data.rounds.length}라운드 · {point.data.presets.length}프리셋</p><p>가장 최근 복원 직전의 기록입니다. 복구 전에 현재 기록과의 차이를 다시 확인합니다.</p><Btn disabled={busy} onClick={previewRestorePoint}>복원 전 기록 복구 미리보기</Btn><Btn onClick={()=>download('Notch-before-restore.json',exportBackup(point.data))}>복원 전 보관본 내려받기</Btn></details>}
  </section><section className="form-panel"><h2>백업 복원</h2><input hidden ref={input} type="file" accept=".json" onChange={e=>{if(e.target.files?.[0])void importFile(e.target.files[0]);e.target.value=''}}/><Btn disabled={busy} onClick={()=>input.current?.click()}>백업 파일 열기</Btn>
    {reading&&<div role="status"><p>{reading} 읽는 중…</p><Btn onClick={cancelRead}>파일 선택 취소</Btn></div>}
    {restore&&<fieldset disabled={busy} className="restore-preview"><legend>{fromPoint?'복원 전 기록 복구':'복원 미리보기'}</legend><p>선택한 자료: {sourceName}</p>{archivedRangeCount>0&&<p>환산 범위 확인이 필요한 미확정 기록 {archivedRangeCount}개를 원본으로 보존합니다. 복원 후 기록을 열면 점수 확인과 복구 사본 만들기가 가능합니다.</p>}{repairedCount>0&&<p>백업의 중복 라운드 {repairedCount}개를 각각 별도 ID로 복원합니다. 기존 점수와 확정 장부는 그대로 유지합니다.</p>}<Field label="복원 방식"><select value={mode} onChange={e=>setMode(e.target.value as typeof mode)}><option value="merge">기존 기록과 병합</option><option value="replace">현재 기록 전체 교체</option></select></Field>
      {detachedCount>0&&<p>라운드 {detachedCount}개의 원래 프리셋 버전을 확인할 수 없어 연결을 해제합니다. 라운드에 저장된 룰과 타수, 확정 장부로 복원합니다.</p>}
      <Row label="현재 보관함" value={`${db.rounds.length} 라운드 · ${db.presets.length} 프리셋`}/><Row label="파일 내용" value={`${restore.rounds.length} 라운드 · ${restore.presets.length} 프리셋`}/>
      {mode==='merge'?<><Row label="추가되는 기록·프리셋" value={merged!.added}/><Row label="이미 같은 항목" value={merged!.skipped}/><Row label="충돌 사본" value={merged!.conflicts}/><p>기존 기록을 유지하고, 내용이 다른 같은 ID는 별도 사본으로 보관합니다.</p></>:<>
        <p className="error">현재 기록 전체를 파일 내용으로 교체합니다. 복원 전에 현재 기록의 보관본을 자동 저장합니다.</p>
        <Row label="빠지는 라운드" value={impact!.removedRounds.length}/><Row label="내용이 바뀌는 라운드" value={impact!.changedRounds.length}/><Row label="빠지는 프리셋" value={impact!.removedPresets.length}/><Row label="내용이 바뀌는 프리셋" value={impact!.changedPresets.length}/>
        <details><summary>영향받는 항목 보기</summary>{[...impact!.removedRounds,...impact!.changedRounds].map(r=><p key={r.id}>{backupDisplayText(r.title,'이름을 읽을 수 없는 라운드')} · {backupDisplayText(r.date,'날짜 확인 필요')}</p>)}{[...impact!.removedPresets,...impact!.changedPresets].map(p=><p key={p.id}>프리셋 · {backupDisplayText(p.name,'이름 확인 필요')}</p>)}</details><Btn onClick={exportCurrent}>현재 기록 먼저 내려받기</Btn>
      </>}
      {needsLocalRepair&&<p role="status">병합 전에 현재 보관함의 라운드 기록을 복구하세요. 전체 교체는 영향 미리보기에서 따로 선택할 수 있습니다.</p>}
      {noChange&&<p role="status">이미 같은 기록입니다. 이전 복구 지점이 유지됩니다.</p>}
      <Btn onClick={cancelRead}>취소</Btn><Btn primary disabled={noChange||needsLocalRepair} onClick={apply}>{busy?'복원 중…':mode==='replace'?'현재 기록 전체 교체 확인':'병합 확인'}</Btn>
    </fieldset>}
  </section></div></>
}

export function Presets({db,commit,start,edit,importPreset,cancelImport}:{db:Library,commit:Commit,start:(r:Rules,p?:Preset)=>void,edit:(p?:Preset)=>void,importPreset:(file:File)=>void,cancelImport:()=>void}){
  const [pending,setPending]=useState(''),[query,setQuery]=useState(''),input=useRef<HTMLInputElement>(null)
  const list=db.presets.filter(p=>!p.deleted).sort((a,b)=>Number(!!b.favorite)-Number(!!a.favorite)),deleted=db.presets.filter(p=>p.deleted)
  return <div className={'library-grid '+(!list.length?'empty-presets':'')}><section className="preset-list"><h2>나의 프리셋</h2><Btn primary={!!list.length} onClick={()=>edit()}>프리셋 만들기</Btn>{!list.length&&<p>처음에는 기본 게임으로 시작해 보세요. 모임 룰을 자주 쓴다면 프리셋으로 저장할 수 있습니다.</p>}
    <Field label="프리셋 검색"><input type="search" placeholder="이름 또는 게임" value={query} onChange={e=>setQuery(e.target.value)}/></Field>
    {!!query&&!list.some(p=>(p.name+p.revisions.at(-1)!.rules.games.map(g=>games[g.type]).join(' ')).toLocaleLowerCase().includes(query.toLocaleLowerCase()))&&<p role="status">검색 결과가 없습니다. 검색어를 바꿔 보세요.</p>}
    {list.filter(p=>(p.name+p.revisions.at(-1)!.rules.games.map(g=>games[g.type]).join(' ')).toLocaleLowerCase().includes(query.toLocaleLowerCase())).map(p=><section className="card" aria-label={p.name} key={p.id}><h3>{p.name}</h3><p>필드·스크린 공통 · v{p.revisions.at(-1)!.version} · {p.revisions.at(-1)!.rules.games.map(g=>games[g.type]).join(' + ')} · 배판 {p.revisions.at(-1)!.rules.factors.length}개</p><p>{p.revisions.at(-1)!.rules.games.map(g=>`${games[g.type]} ${g.type==='stableford'?'경기점수':g.type==='nassau'?g.segments?.join('/')+' P':g.unit+' P'}`).join(' · ')}</p><p>{p.revisions.at(-1)!.rules.basis==='net'?'핸디 차감':'총타'} 기준 · 버디 {p.revisions.at(-1)!.rules.bonus.birdie} P · 이글 {p.revisions.at(-1)!.rules.bonus.eagle} P</p><p>{p.revisions.at(-1)!.rules.factors.slice(0,1).map(f=>`${triggerNames[f.trigger]} → ${f.timing==='next'?'다음':'현재'} 홀 ${f.factor}배`).join('')}{p.revisions.at(-1)!.rules.factors.length>1&&` 외 ${p.revisions.at(-1)!.rules.factors.length-1}개 조건`}</p><RuleGuide rules={p.revisions.at(-1)!.rules}/>
      {p.revisions.length>1&&<details><summary>룰 변경 이력</summary>{p.revisions.map((v,i)=><p key={v.version}>v{v.version} · {ruleChanges(p.revisions[i-1]?.rules,v.rules).join(', ')}</p>)}<p>수정 전 라운드에는 당시 룰이 보존됩니다.</p></details>}
      <Btn primary onClick={()=>start(p.revisions.at(-1)!.rules,p)}>이 룰로 시작</Btn><div className="preset-tools"><button aria-pressed={!!p.favorite} onClick={()=>commit(d=>{d.presets.find(x=>x.id===p.id)!.favorite=!p.favorite})}>{p.favorite?'즐겨찾기 해제':'즐겨찾기'}</button><details><summary>더보기</summary><div className="actions"><Btn onClick={()=>edit(p)}>수정</Btn><Btn onClick={()=>commit(d=>{savePreset(d,copyPresetName(p.name),p.revisions.at(-1)!.rules)})}>복제</Btn><Btn onClick={()=>download(presetFilename(p),JSON.stringify(presetFile(p),null,2))}>공유 파일</Btn><Btn onClick={()=>setPending(p.id)}>삭제</Btn></div></details></div>
      {pending===p.id&&<div role="group" aria-label="프리셋 삭제 확인"><p>‘{p.name}’을 목록에서 삭제할까요? 이전 라운드는 유지되며 삭제한 프리셋에서 복구할 수 있습니다.</p><Btn onClick={()=>setPending('')}>취소</Btn><Btn onClick={async()=>{if(await commit(d=>{d.presets.find(x=>x.id===p.id)!.deleted=true},'프리셋을 삭제했습니다. 아래에서 복구할 수 있습니다.'))setPending('')}}>삭제 확인</Btn></div>}
    </section>)}
    {!!deleted.length&&<details><summary>삭제한 프리셋 {deleted.length}개</summary>{deleted.map(p=><div className="deleted-preset" key={p.id}><span>{p.name}</span><Btn onClick={()=>commit(d=>{d.presets.find(x=>x.id===p.id)!.deleted=false},'프리셋을 복구했습니다.')}>{p.name} 복구</Btn></div>)}</details>}
  </section><section className="preset-list"><h2>기본 게임으로 시작</h2>{(Object.keys(games) as GameType[]).map(k=>{const r=defaults();r.games=[template(k)];return <article className="card" key={k}><Btn onClick={()=>start(r)}>{games[k]}</Btn><p>{explanations[k][0]}</p><RuleGuide rules={r}/></article>})}<input hidden ref={input} type="file" accept=".json" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)importPreset(file);else cancelImport()}}/><Btn onClick={()=>{cancelImport();input.current?.click()}}>프리셋 가져오기</Btn></section></div>
}

export function Stats({rounds,openRound}:{rounds:Saved[],openRound:(r:Saved)=>void}){
  const final=useMemo(()=>finalRoundsForStats(rounds),[rounds]),dates=final.map(r=>r.date).sort(),cells=final.flatMap(r=>r.scores.flatMap((row,i)=>row.flatMap(s=>s===null?[]:[{s,par:r.holes[i].par}])))
  return <><p>전체 참가자 합산 통계입니다. 개인 성적이 아닙니다. 같은 라운드는 확정 정정본을 우선합니다. 서로 다른 정정 이력이 있으면 보관 순서에 따라 확정본 하나만 집계합니다.</p><p>{dates.length?`${dates[0]} ~ ${dates.at(-1)} · 확정 ${final.length}라운드`:'확정한 라운드가 없습니다.'}</p><div className="stat-grid"><Row label="기록한 선수·홀" value={cells.length}/><Row label="홀당 평균 파 대비" value={cells.length?`${cells.reduce((n,c)=>n+c.s-c.par,0)>=0?'+':''}${(cells.reduce((n,c)=>n+c.s-c.par,0)/cells.length).toFixed(2)}타`:'—'}/><Row label="홀당 평균 총타" value={cells.length?(cells.reduce((n,c)=>n+c.s,0)/cells.length).toFixed(2):'—'}/><Row label="버디율" value={cells.length?(100*cells.filter(c=>c.s===c.par-1).length/cells.length).toFixed(1)+'%':'—'}/></div><p className="field-hint">평균과 버디율의 분모는 입력된 선수·홀 {cells.length}개입니다. 총타 평균은 파 3·4·5·6홀이 섞인 값이므로 파 대비 평균과 함께 보세요.</p><details><summary>집계한 라운드 {final.length}개</summary>{final.map(r=><Btn key={r.id} onClick={()=>openRound(r)}>{r.title} · {r.date}{r.previous?' · 정정 확정본':''}</Btn>)}</details></>
}

export function Help({backup,reload}:{backup:()=>void,reload:()=>void}){
  const [device,setDevice]=useState(()=>/Android/i.test(navigator.userAgent)?'android':'ios')
  const [online,setOnline]=useState(navigator.onLine),[offline,setOffline]=useState('확인 중')
  useEffect(()=>{
    let mounted=true
    const update=()=>setOnline(navigator.onLine)
    const report=(value:string)=>{if(mounted)setOffline(value)}
    async function checkOffline(){
      try{
        const worker=navigator.serviceWorker
        if(!worker){report('이 브라우저에서는 오프라인 실행을 지원하지 않습니다.');return}
        const registration=await worker.getRegistration()
        report(registration?.active?'이 브라우저에 오프라인 실행 파일이 설치되어 있습니다.':'온라인에서 한 번 더 열어 설치를 준비하세요.')
      }catch{report('오프라인 실행 상태를 확인하지 못했습니다.')}
    }
    addEventListener('online',update);addEventListener('offline',update)
    void checkOffline()
    return()=>{mounted=false;removeEventListener('online',update);removeEventListener('offline',update)}
  },[])
  return <section className="form-panel"><h2>설치와 데이터 보관</h2><p>앱 버전 {APP_VERSION}</p><LocalStorageNote/><Btn onClick={backup}>기록 백업·복원 열기</Btn><details open><summary>홈 화면에 설치</summary><div className="mode-tabs" aria-label="설치 기기"><button aria-pressed={device==='ios'} onClick={()=>setDevice('ios')}>iPhone·iPad</button><button aria-pressed={device==='android'} onClick={()=>setDevice('android')}>Android</button></div>{device==='ios'?<p>Safari에서 앱 주소를 열고 공유 메뉴의 ‘홈 화면에 추가’를 선택하세요. 앱 안의 브라우저에서는 Safari로 열기가 필요할 수 있습니다.</p>:<p>Chrome 메뉴의 ‘앱 설치’ 또는 ‘홈 화면에 추가’를 선택하세요. 브라우저 버전에 따라 메뉴 이름이 다를 수 있습니다.</p>}<p>설치한 앱을 온라인에서 한 번 연 뒤 오프라인 사용을 확인하세요. 설치 메뉴가 보이지 않으면 브라우저에서 계속 사용할 수 있습니다.</p></details><details><summary>E·총타·Net과 저장 방법</summary><p>E와 상대타 0은 파입니다. 총타 0은 사용할 수 없습니다. Net은 플레이 핸디를 차감한 표기이며, 룰의 Gross/Net 계산 기준과 별개입니다.</p><p>직접 바꾼 타수는 입력을 마치면 저장합니다. 저장 버튼은 현재 홀의 미입력 선수만 파로 확정하며 미래 홀은 채우지 않습니다. 입력 오류를 고친 뒤 이동하세요.</p></details><details><summary>사진 교정과 승인</summary><p>사진 선택 → 카드 양식·선수·표기 확인 → 후보 읽기 → 원본 대조 → 선택한 셀 적용 순서로 진행하세요. 0·+1·−1 표는 파 대비, 4·5·3 표는 총타인지 먼저 확인하세요.</p><p>후보는 자동 저장되지 않습니다. 다른 홀·필터에서 선택한 셀도 적용되므로 적용 전 요약을 확인하세요. 사진·교정 초안은 백업에 포함되지 않습니다.</p></details><details><summary>기기·주소를 바꿀 때</summary><p>미저장 타수와 사진 교정을 먼저 저장하고, 기존 주소에서 JSON 백업을 내려받아 새 주소의 백업·복원에서 여세요. 병합 미리보기를 확인한 뒤 복원하세요. 기존 기록을 지울 필요는 없습니다.</p><Btn onClick={backup}>백업·복원으로 이동</Btn></details><details><summary>연결·오프라인·업데이트</summary><p>브라우저 연결 표시: {online?'온라인':'오프라인'} · 인터넷 접근 성공을 보장하는 표시는 아닙니다.</p><p>{offline}</p><p>열려 있는 입력 화면은 새 배포가 있어도 강제로 새로고침하지 않습니다. 입력을 저장한 뒤 새로고침하면 설치된 최신 화면을 엽니다.</p><Btn onClick={reload}>입력 확인 후 새로고침</Btn></details><p>사이트 데이터를 지우거나 비공개 브라우징을 종료하면 기록이 사라질 수 있습니다. 중요한 라운드는 백업 파일로 보관하세요.</p></section>
}
