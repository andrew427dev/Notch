import {storedRoundReport} from './range-recovery'
import {Fragment,useEffect,useMemo,useRef,useState} from 'react'
import {defaults,type Rules,type GameType} from './engine'
import {type Library,type Saved,type Preset,mergeBackup,applyBackup,repairDuplicateRounds,repairPresetLinks,validateBackup,sameJson,copyPresetName,exportBackup,presetFile,savePreset} from './records'
import {download,read,readRestoreSnapshot,sameRestoreSnapshot,restoreConflict,type RestoreSnapshot,type Checkpoint} from './storage'
import {Btn,Field,Row,games} from './fields'
import {RuleGuide,explanations} from './round-tools'
import {template} from './builder'
import {APP_VERSION,localDate,settlementLabel,roundStatus,roundFamilies,replacementImpact,ruleChanges,presetFilename,friendlyError} from './ux'
import {bonusTargetSummary,eighteenReason,factorSummary,gameSummary} from './setup-summary'
import {finalRoundsForStats} from './statistics'
import {loadDraft,saveDraft} from './drafts'
import {BackupActivity,recordBackupActivity} from './backup-activity'
import {readBackupSelection} from './import-files'
import {createReusableRound,defaultReuseOptions,matchesHistory,type HistoryFilter,type ReuseOptions} from './round-reuse'
import './library-followup.css'

export type Commit=(change:(d:Library)=>void,message?:string,checkpoint?:Checkpoint)=>Promise<boolean>
export function LocalStorageNote(){return <p className="storage-note">현재 브라우저의 <b>{location.hostname}</b>에 저장합니다. 다른 기기·브라우저·주소와 자동 동기화되지 않습니다. 기록을 옮기거나 보관하려면 백업 파일을 사용하세요.</p>}

const historyPageSize=50
const won=(value:number)=>value.toLocaleString('ko-KR')+'원'
function settlementCounts(rounds:Saved[]){
  const quick=rounds.filter(round=>round.quick).length
  return '원화 '+quick+'개 · 포인트 '+(rounds.length-quick)+'개'
}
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
      <p>통계에는 ‘통계 반영본’으로 표시한 확정 기록 하나만 포함합니다. 정정 이력이 갈라지면 확정 시각과 관계없이 보관 순서로 선택합니다.</p>
      {others.slice(currentPage*historyPageSize,(currentPage+1)*historyPageSize).map(button)}
      {lastPage>0&&<div className="actions">
        <Btn disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>이전 이력</Btn>
        <span aria-live="polite">{currentPage+1} / {lastPage+1}</span>
        <Btn disabled={currentPage===lastPage} onClick={()=>setPage(currentPage+1)}>다음 이력</Btn>
      </div>}
    </>}
  </details>
}

function ReuseRoundDialog({source,db,reuse,close}:{source:Saved,db:Library,reuse:(round:Saved)=>void,close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null)
  const [options,setOptions]=useState<ReuseOptions>(defaultReuseOptions),[problem,setProblem]=useState('')
  const current=db.rounds.find(round=>round.id===source.id)
  const preview=useMemo(()=>{
    try{return current?{round:createReusableRound(current,db.presets,options),error:''}:{error:'이 라운드가 보관함에서 사라졌습니다. 기록 목록을 다시 확인하세요.'}}
    catch(e){return {error:friendlyError(e)}}
  },[current,db.presets,options])
  useEffect(()=>{
    const node=dialog.current,opener=document.activeElement
    node?.showModal()
    return()=>{node?.close();if(opener instanceof HTMLElement&&opener.isConnected)opener.focus({preventScroll:true})}
  },[])
  const quick=(current??source).quick
  const labels:Record<keyof ReuseOptions,string>={
    course:'코스 이름·환경·파·난도',players:'선수 이름·순서',handicaps:'플레이 핸디',
    rules:quick?'1타당 금액·보너스·경기 후 핸디캡 단가':'게임·배판·정산 룰'
  }
  const round=preview.round
  function apply(){
    if(!current)return
    try{const copy=createReusableRound(current,db.presets,options);close();reuse(copy)}catch(e){setProblem(friendlyError(e))}
  }
  return <dialog ref={dialog} className="reuse-dialog" aria-labelledby="reuse-round-title" onCancel={e=>{e.preventDefault();close()}}>
    <h2 id="reuse-round-title">이 구성으로 새 라운드</h2><p>{current?.title??source.title} · {current?.date??source.date} · {settlementLabel(current??source)}</p>
    <fieldset><legend>가져올 설정</legend>{(Object.keys(labels) as (keyof ReuseOptions)[]).filter(key=>!quick||key!=='handicaps').map(key=><label key={key} className="reuse-option"><input type="checkbox" checked={key==='handicaps'?options.players&&options.handicaps:options[key]} disabled={key==='handicaps'&&!options.players} onChange={e=>setOptions(old=>({...old,[key]:e.target.checked}))}/>{labels[key]}</label>)}</fieldset>
    <p>선수 {(current??source).players.length}자리와 {(current??source).holes.length}홀은 유지합니다. {quick?'이름을 가져오지 않으면 A부터 순서대로 지정합니다.':'이름을 가져오지 않으면 새 이름과 핸디 0으로 시작합니다.'}</p>
    {round&&<section className="reuse-preview" aria-label="새 라운드 구성 미리보기">
      <p><b>{round.title||(quick?'라운드 이름 자동 지정':'코스 이름을 새로 입력')}</b> · {round.date} · {round.environment==='screen'?'스크린':'필드'}</p>
      <p>{round.holes.length}홀 · 파 합계 {round.holes.reduce((n,h)=>n+h.par,0)} · {round.players.length}명</p>
      {round.quick?<><p>{round.players.map(p=>p.name).join(' · ')}</p>
        <p>{options.rules?'기존 금액':'기본 금액'} · 1타당 {won(round.quick.unit)} · 버디 {won(round.quick.birdie)} · 니어리스트 {won(round.quick.near)} · 경기 후 핸디캡 1타당 {won(round.quick.handicap)}</p>
      </>:<><p>{round.players.map(p=>p.name+' (핸디 '+p.handicap+')').join(' · ')}</p>
        <p>{round.rules.games.map(g=>games[g.type]).join(' + ')} · {round.rules.basis==='net'?'Net':'총타'} 기준</p>
        <p>{!options.rules?'기본 스트로크 룰로 시작합니다.':round.preset?'원래 프리셋 v'+round.preset.version+'의 룰을 유지합니다.':'이 라운드의 룰로 가져옵니다. 다른 프리셋 버전으로 바꾸지 않습니다.'}</p>
      </>}
    </section>}
    <p>{quick?'새 라운드는 점수와 니어리스트를 비우고 경기 후 핸디캡을 적용하지 않은 상태로 시작합니다.':'점수·확정 결과·정정 이력·컨시드·보조 기록은 복사하지 않습니다.'} 기존 기록은 그대로 두고 오늘 날짜의 새 라운드를 설정합니다.</p>
    {(problem||preview.error)&&<p role="alert">{problem||preview.error}</p>}
    <div className="actions"><Btn onClick={close}>취소</Btn><Btn primary disabled={!round} onClick={apply}>선택한 구성으로 설정 열기</Btn></div>
  </dialog>
}

export function History({db,openRound,start,backup,stats,returnFocus,reuse,archived,archive}:{db:Library,archived:ReadonlySet<string>,archive:(r:Saved)=>void,openRound:(r:Saved)=>void,start:()=>void,backup:()=>void,stats:()=>void,returnFocus?:string,reuse:(r:Saved)=>void}){
  const {rounds}=db
  const initial=useRef(loadDraft<HistoryFilter>('history-filter',v=>v&&typeof v.query==='string'&&typeof v.status==='string'&&typeof v.date==='string'&&(v.environment===undefined||['all','field','screen','unknown'].includes(v.environment))))
  const [query,setQuery]=useState(initial.current?.query??''),[status,setStatus]=useState(initial.current?.status??'all'),[date,setDate]=useState(initial.current?.date??''),[environment,setEnvironment]=useState(initial.current?.environment??'all')
  const [reuseSource,setReuseSource]=useState<Saved>()
  useEffect(()=>{saveDraft('history-filter',{query,status,date,environment})},[query,status,date,environment])
  const families=useMemo(()=>roundFamilies(rounds),[rounds])
  const visibleFamilies=useMemo(()=>families.flatMap(group=>{
    const head=group.find(round=>matchesHistory(round,{query,status,date,environment}))
    return head?[{group,head}]:[]
  }),[families,query,status,date,environment])
  const returning=returnFocus?visibleFamilies.findIndex(({group})=>group.some(round=>'round-'+round.id===returnFocus||'latest-final-'+round.id===returnFocus||'latest-round-'+round.id===returnFocus)):-1
  const [page,setPage]=useState(()=>Math.floor(Math.max(0,returning)/historyPageSize))
  const lastPage=Math.max(0,Math.ceil(visibleFamilies.length/historyPageSize)-1),currentPage=Math.min(page,lastPage)
  function filter(change:()=>void){change();setPage(0)}
  const counted=useMemo(()=>new Set(families.map(group=>group.find(r=>r.final))),[families])
  const button=(r:Saved)=>{
    const hidden=!r.final&&archived.has(r.id)
    return <Fragment key={r.id}><button id={'round-'+r.id} className="record-button" onClick={e=>{e.currentTarget.focus();openRound(r)}}><b>{r.title}</b><span>{r.environment==='screen'?'스크린':r.environment==='field'?'필드':'환경 미기록'} · {r.date} · {r.holes.length}홀 · {r.players.length}명 · {settlementLabel(r)}</span><span className="record-participants">{r.players.map(p=>p.name).join(' · ')}</span><span className="status-chip">{r.previous?'정정판 · ':''}{roundStatus(r)}{counted.has(r)&&' · 통계 반영본'}{hidden&&' · 보관'}</span></button>
      {hidden&&<button type="button" className="text-button" aria-describedby={'round-'+r.id} onClick={()=>archive(r)}>홈에 다시 표시</button>}
    </Fragment>
  }
  return <><div className="history-grid"><section className="record-list"><h2>저장한 라운드</h2>
    <Field label="라운드 검색"><input type="search" value={query} placeholder="코스 또는 참가자 이름" onChange={e=>filter(()=>setQuery(e.target.value))}/></Field>
    <div className="pair"><Field label="기록 상태"><select value={status} onChange={e=>filter(()=>setStatus(e.target.value))}><option value="all">전체</option><option value="active">입력·정정 중</option><option value="final">확정</option></select></Field><Field label="라운드 날짜 필터"><input type="date" value={date} onChange={e=>filter(()=>setDate(e.target.value))}/></Field></div>
    <Field label="기록 환경"><select value={environment} onChange={e=>filter(()=>setEnvironment(e.target.value))}><option value="all">필드·스크린 전체</option><option value="field">필드</option><option value="screen">스크린</option><option value="unknown">환경 미기록</option></select></Field>
    {(query||date||status!=='all'||environment!=='all')&&<Btn onClick={()=>filter(()=>{setQuery('');setDate('');setStatus('all');setEnvironment('all')})}>필터 초기화</Btn>}
    <p role="status">{visibleFamilies.length}개 라운드 묶음</p>
    {visibleFamilies.slice(currentPage*historyPageSize,(currentPage+1)*historyPageSize).map(({group,head})=>{const lastFinal=group.find(r=>r.final),latest=group[0];return <article className="record-family" key={group.at(-1)!.id}>
      {button(head)}<div className="record-family-actions"><button id={'reuse-round-'+head.id} onClick={e=>{e.currentTarget.focus();setReuseSource(head)}}>이 구성으로 새 라운드</button>{latest!==head&&<button id={'latest-round-'+latest.id} className="text-button" onClick={e=>{e.currentTarget.focus();openRound(latest)}}>최신판 보기</button>}{lastFinal&&lastFinal.id!==head.id&&<button id={'latest-final-'+lastFinal.id} className="text-button" onClick={e=>{e.currentTarget.focus();openRound(lastFinal)}}>통계 반영본 보기</button>}</div>
      {group.length>1&&<CorrectionHistory group={group} head={head} returnFocus={returnFocus} button={button}/>}
    </article>})}
    {lastPage>0&&<nav className="history-pagination" aria-label="기록 목록 페이지"><Btn disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>이전 기록</Btn><span role="status">{currentPage+1} / {lastPage+1} 페이지</span><Btn disabled={currentPage===lastPage} onClick={()=>setPage(currentPage+1)}>다음 기록</Btn></nav>}
    {!rounds.length?<Btn primary onClick={start}>고급 경기 · 포인트</Btn>:!visibleFamilies.length&&<p>조건에 맞는 기록이 없습니다. 검색어와 필터를 확인하세요.</p>}
  </section><section className="form-panel"><h2>기록 관리</h2><LocalStorageNote/><BackupActivity db={db}/><Btn onClick={backup}>백업 및 복원</Btn><Btn onClick={stats}>통계 보기</Btn></section></div>{reuseSource&&<ReuseRoundDialog source={reuseSource} db={db} reuse={reuse} close={()=>setReuseSource(undefined)}/>}</>
}

function backupDisplayText(value:unknown,fallback:string){
  return typeof value==='string'&&value.trim()?value:fallback
}

export function Backup({db:live,commit,error,onRestored}:{db:Library,commit:Commit,error:(s:string)=>void,onRestored:(replaced:boolean)=>void}){
  const input=useRef<HTMLInputElement>(null)
  const exportLock=useRef(false)
  const [exporting,setExporting]=useState(false)
  const generation=useRef(0),mounted=useRef(true)
  const [reading,setReading]=useState(''),[sourceName,setSourceName]=useState('')
  const writing=useRef(false),refreshGeneration=useRef(0)
  const [snapshot,setSnapshot]=useState<RestoreSnapshot>()
  const [preview,setPreview]=useState<{data:Library,reviewed:RestoreSnapshot,fromPoint:boolean}>()
  const [mode,setMode]=useState<'merge'|'replace'>('merge'),[busy,setBusy]=useState(false)
  const [keepSuspected,setKeepSuspected]=useState(false)
  const db=snapshot?.current??live,point=snapshot?.point
  // Suppress a stale preview during render, before the effect clears it.
  const stale=!!preview&&preview.reviewed!==snapshot
  const restore=stale?undefined:preview?.data,fromPoint=preview?.fromPoint
  const [repairedCount,setRepairedCount]=useState(0)
  const [detachedCount,setDetachedCount]=useState(0)
  const localRecovery=useMemo(()=>{
    try{return {count:repairDuplicateRounds(db.rounds).count,links:repairPresetLinks(db.rounds,db.presets).count,problem:''}}
    catch(e){return {count:0,links:0,problem:friendlyError(e)}}
  },[db.rounds,db.presets])
  async function refreshPoint(){
    const request=++refreshGeneration.current
    try{
      const next=await readRestoreSnapshot()
      if(mounted.current&&request===refreshGeneration.current)
        setSnapshot(old=>old&&sameRestoreSnapshot(old,next)?old:next)
    }catch(e){
      if(mounted.current&&request===refreshGeneration.current){
        cancelRead();setSnapshot(undefined);error(friendlyError(e))
      }
    }
  }
  useEffect(()=>{
    mounted.current=true
    const refresh=()=>{if(!writing.current&&!document.hidden)void refreshPoint()}
    const onStorage=(event:StorageEvent)=>{if(event.key==='notch:backup-activity')refresh()}
    window.addEventListener('storage',onStorage)
    document.addEventListener('visibilitychange',refresh)
    window.addEventListener('focus',refresh)
    window.addEventListener('pageshow',refresh)
    return()=>{
      mounted.current=false;generation.current++;refreshGeneration.current++
      window.removeEventListener('storage',onStorage)
      document.removeEventListener('visibilitychange',refresh)
      window.removeEventListener('focus',refresh)
      window.removeEventListener('pageshow',refresh)
    }
  },[])
  useEffect(()=>{if(!writing.current)void refreshPoint()},[live.revision])
  useEffect(()=>{if(stale){cancelRead();error(restoreConflict)}},[stale])
  function showRepairs(duplicates:number,links:number){setRepairedCount(duplicates);setDetachedCount(links)}
  function cancelRead(){generation.current++;setReading('');setPreview(undefined);setKeepSuspected(false);setSourceName('');showRepairs(0,0)}
  async function importFile(file:File){
    if(writing.current)return
    cancelRead()
    const selected=generation.current,current=()=>mounted.current&&generation.current===selected
    error('');setReading(file.name)
    try{
      const data=await readBackupSelection(file,db,current,(duplicates,links)=>{if(current())showRepairs(duplicates,links)})
      if(!current())return
      const reviewed=await readRestoreSnapshot()
      if(current()){
        refreshGeneration.current++;setSnapshot(reviewed)
        setPreview({data,reviewed,fromPoint:false});setSourceName(file.name);setMode('merge')
      }
    }
    catch(e){if(current()&&(e as Error).name!=='AbortError')error(friendlyError(e))}
    finally{if(current())setReading('')}
  }
  const merged=useMemo(()=>restore?mergeBackup(db,restore,keepSuspected):undefined,[db,restore,keepSuspected]),impact=useMemo(()=>restore?replacementImpact(db,restore):undefined,[db,restore])
  const needsLocalRepair=mode==='merge'&&(localRecovery.count>0||localRecovery.links>0||!!localRecovery.problem)
  const noChange=!!restore&&(mode==='merge'?merged?.added===0:sameJson(db.rounds,restore.rounds)&&sameJson(db.presets,restore.presets))
  async function checkpoint(reviewed:RestoreSnapshot,change:(d:Library)=>boolean,message:string,replaced:boolean){
    if(writing.current)return
    writing.current=true;refreshGeneration.current++;generation.current++;setBusy(true)
    let changed=false
    try{
      if(await commit(d=>{changed=change(d);return changed},message,reviewed)&&changed){
        onRestored(replaced)
        if(preview)void recordBackupActivity('restored')
      }
    }finally{
      // Never retry a previous selection after a failed write, even if the
      // latest read fails too. Keep controls disabled until the write settles.
      writing.current=false
      if(mounted.current){cancelRead();setBusy(false);void refreshPoint()}
    }
  }
  async function repairLocal(){
    if(!snapshot)return
    await checkpoint(snapshot,d=>{
      const fixed=repairDuplicateRounds(d.rounds)
      const links=repairPresetLinks(fixed.rounds,d.presets)
      if(!fixed.count&&!links.count)return false
      d.rounds=links.rounds
      return true
    },'라운드 기록을 복구했습니다.',false)
  }
  async function exportCurrent(){
    if(exportLock.current)return
    exportLock.current=true;setExporting(true);error('')
    try{
      const current=await read()
      download('Notch-'+localDate()+'.json',exportBackup(current))
      await recordBackupActivity('exportRequested',current)
    }catch(e){error(friendlyError(e))}
    finally{exportLock.current=false;if(mounted.current)setExporting(false)}
  }
  async function selectRestorePoint(action:'preview'|'download'){
    if(!snapshot||!point||writing.current)return
    cancelRead();error('')
    const selected=generation.current
    try{
      const reviewed=await readRestoreSnapshot()
      if(!mounted.current||selected!==generation.current)return
      refreshGeneration.current++;setSnapshot(reviewed)
      if(!sameRestoreSnapshot(snapshot,reviewed)){error(restoreConflict);return}
      if(action==='download'){download('Notch-before-restore.json',exportBackup(point.data));return}
      const data=validateBackup({format:'golf-ledger',schemaVersion:1,data:point.data},showRepairs)
      setPreview({data,reviewed,fromPoint:true});setMode('replace');setSourceName('복원 전 보관본')
    }catch(e){if(mounted.current&&selected===generation.current)error(friendlyError(e))}
  }
  const archivedRangeCount=useMemo(()=>restore?.rounds.filter(r=>!r.final&&storedRoundReport(r)===null).length??0,[restore])
  async function apply(){
    if(!preview||!restore||busy||noChange||needsLocalRepair)return
    await checkpoint(preview.reviewed,d=>applyBackup(d,restore,mode,keepSuspected),
      '복원을 완료했습니다. 복원 전 보관본으로 되돌릴 수 있습니다.',mode==='replace')
  }
  return <><LocalStorageNote/><div className="backup-grid"><section className="form-panel"><h2>기록 내보내기</h2><p>라운드와 프리셋을 JSON 파일로 저장합니다. 사진 원본과 작성 중 초안은 포함하지 않습니다.</p><Btn primary disabled={exporting} onClick={exportCurrent}>{exporting?'백업 준비 중…':'백업 내려받기'}</Btn><BackupActivity db={db}/>
    {(localRecovery.count>0||localRecovery.links>0)&&<section><h3>라운드 기록 복구</h3>{localRecovery.count>0&&<p>같은 ID를 쓰는 추가 기록 {localRecovery.count}개를 새 ID로 구분합니다.</p>}{localRecovery.links>0&&<p>라운드 {localRecovery.links}개의 원래 프리셋 버전을 확인할 수 없습니다. 프리셋 연결만 해제하고 라운드의 룰과 타수, 확정 장부를 보존합니다.</p>}<p>복구 전 보관본도 남깁니다.</p><Btn disabled={busy||!snapshot} onClick={repairLocal}>{localRecovery.links?'라운드 기록 복구하기':'중복 라운드 분리하기'}</Btn></section>}
    {localRecovery.problem&&<p role="alert">{localRecovery.problem}</p>}
    {point&&<details><summary>복원 전 보관본</summary><p>{new Date(point.createdAt).toLocaleString('ko-KR')} · {point.data.rounds.length}라운드 · {point.data.presets.length}프리셋</p><p>가장 최근 복원 직전의 기록입니다. 복구 전에 현재 기록과의 차이를 다시 확인합니다.</p><Btn disabled={busy} onClick={()=>selectRestorePoint('preview')}>복원 전 기록 복구 미리보기</Btn><Btn disabled={busy} onClick={()=>selectRestorePoint('download')}>복원 전 보관본 내려받기</Btn></details>}
  </section><section className="form-panel"><h2>백업 복원</h2><input hidden ref={input} type="file" accept=".json" onChange={e=>{if(e.target.files?.[0])void importFile(e.target.files[0]);e.target.value=''}}/><Btn disabled={busy} onClick={()=>input.current?.click()}>백업 파일 열기</Btn>
    {reading&&<div role="status"><p>{reading} 읽는 중…</p><Btn onClick={cancelRead}>파일 선택 취소</Btn></div>}
    {restore&&<fieldset disabled={busy} className="restore-preview"><legend>{fromPoint?'복원 전 기록 복구':'복원 미리보기'}</legend><p>선택한 자료: {sourceName}</p>{archivedRangeCount>0&&<p>환산 범위 확인이 필요한 미확정 기록 {archivedRangeCount}개를 원본으로 보존합니다. 복원 후 기록을 열면 점수 확인과 복구 사본 만들기가 가능합니다.</p>}{repairedCount>0&&<p>백업의 중복 라운드 {repairedCount}개를 각각 별도 ID로 복원합니다. 기존 점수와 확정 장부는 그대로 유지합니다.</p>}<Field label="복원 방식"><select value={mode} onChange={e=>{setKeepSuspected(false);setMode(e.target.value as typeof mode)}}><option value="merge">기존 기록과 병합</option><option value="replace">현재 기록 전체 교체</option></select></Field>
      {detachedCount>0&&<p>라운드 {detachedCount}개의 원래 프리셋 버전을 확인할 수 없어 연결을 해제합니다. 라운드에 저장된 룰과 타수, 확정 장부로 복원합니다.</p>}
      <Row label="현재 보관함" value={`${db.rounds.length} 라운드 · ${db.presets.length} 프리셋`}/><Row label={fromPoint?'보관본 내용':'파일 내용'} value={`${restore.rounds.length} 라운드 · ${restore.presets.length} 프리셋`}/>
      {restore.rounds.length>0&&<Row label="파일의 정산 방식" value={settlementCounts(restore.rounds)}/>}
      {mode==='merge'?<><Row label="추가되는 기록·프리셋" value={merged!.added}/><Row label="이미 같은 항목" value={merged!.skipped}/><Row label="충돌 사본" value={merged!.conflicts}/><p>기존 기록을 유지하고, 내용이 다른 같은 ID는 별도 사본으로 보관합니다. 즐겨찾기만 다르면 현재 설정을 유지합니다.</p>
        {merged!.suspected>0&&<div>
          <p role="status">중복 의심 경기 {merged!.suspected}건 · 이전 백업에 경기 또는 프리셋의 출처가 없습니다. 경기 내용과 적용한 규칙은 같지만 별도로 보관하면 통계에 두 번 반영될 수 있습니다.</p>
          <details><summary>중복 의심 경기 확인</summary>
            {merged!.suspectedRounds.map(r=><p key={r.id}>{r.title} · {r.date} · {r.holes.length}홀 · {settlementLabel(r)} · {r.players.map(player=>player.name).join(' / ')}{r.previous?' · 정정판':''}</p>)}
          </details>
          <label className="reuse-option"><input type="checkbox" checked={keepSuspected} onChange={e=>setKeepSuspected(e.target.checked)}/>중복 의심 경기를 기존 기록으로 유지</label>
          <p>{keepSuspected?'의심되는 경기는 추가하지 않습니다. 새 프리셋은 가져옵니다.':'기본값으로 두 경기를 모두 보관합니다. 목록의 모든 경기가 기존 기록과 같을 때만 선택하세요.'}</p>
        </div>}
      </>:<>
        <p className="error">현재 기록 전체를 파일 내용으로 교체합니다. 복원 전에 현재 기록의 보관본을 자동 저장합니다.</p>
        <Row label="빠지는 라운드" value={impact!.removedRounds.length}/><Row label="내용이 바뀌는 라운드" value={impact!.changedRounds.length}/><Row label="빠지는 프리셋" value={impact!.removedPresets.length}/><Row label="내용이 바뀌는 프리셋" value={impact!.changedPresets.length}/>
        <details><summary>영향받는 항목 보기</summary>{[...impact!.removedRounds,...impact!.changedRounds].map(r=><p key={r.id}>{backupDisplayText(r.title,'이름을 읽을 수 없는 라운드')} · {backupDisplayText(r.date,'날짜 확인 필요')} · {settlementLabel(r)}</p>)}{[...impact!.removedPresets,...impact!.changedPresets].map(p=><p key={p.id}>프리셋 · {backupDisplayText(p.name,'이름 확인 필요')}</p>)}</details><Btn onClick={exportCurrent}>현재 기록 먼저 내려받기</Btn>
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
  const shown=list.filter(p=>(p.name+' '+p.revisions.at(-1)!.rules.games.map(g=>games[g.type]).join(' ')).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  return <div className={'library-grid '+(!list.length?'empty-presets':'')}><section className="preset-list"><div className="preset-list-header"><h2>저장한 룰{list.length>0&&` ${list.length}개`}</h2><Btn primary onClick={()=>edit()}>프리셋 만들기</Btn></div>{!list.length&&<p>기본 게임으로 바로 시작하거나, 자주 쓰는 모임 룰을 만들어 보관하세요.</p>}
    {!!list.length&&<Field label="프리셋 검색"><input type="search" placeholder="이름 또는 게임" value={query} onChange={e=>setQuery(e.target.value)}/></Field>}
    {!!list.length&&!!query&&!shown.length&&<p role="status">검색 결과가 없습니다. 검색어를 바꿔 보세요.</p>}
    {shown.map(p=>{const revision=p.revisions.at(-1)!,rules=revision.rules;return <section className="card preset-card" aria-label={p.name} key={p.id}>
      <div className="preset-card-header"><h3>{p.name}</h3><div className="preset-tools"><button className="preset-favorite" aria-label={p.favorite?'즐겨찾기 해제':'즐겨찾기'} aria-pressed={!!p.favorite} onClick={()=>commit(d=>{d.presets.find(x=>x.id===p.id)!.favorite=!p.favorite})}><span aria-hidden="true">{p.favorite?'★':'☆'}</span></button><details><summary>더보기</summary><div className="actions"><Btn onClick={()=>edit(p)}>수정</Btn><Btn onClick={()=>commit(d=>{savePreset(d,copyPresetName(p.name),rules)})}>복제</Btn><Btn onClick={()=>download(presetFilename(p),JSON.stringify(presetFile(p),null,2))}>공유 파일</Btn><Btn onClick={()=>setPending(p.id)}>삭제</Btn></div></details></div></div>
      <p>v{revision.version} · {rules.basis==='net'?'핸디 차감':'총타'} 기준 · {gameSummary(rules)}</p>
      {eighteenReason(rules)&&<p>{eighteenReason(rules)} 규칙에 맞춰 18홀로 시작합니다.</p>}
      <p>배판 {rules.factors.length}개 · 버디 {rules.bonus.birdie} P · 이글 {rules.bonus.eagle} P</p>
      {!!rules.factors.length&&<p>{factorSummary(rules,rules.factors[0])}{rules.factors.length>1&&` 외 ${rules.factors.length-1}개 조건`}</p>}
      {!!(rules.bonus.birdie||rules.bonus.eagle||rules.bonus.better)&&<p>{bonusTargetSummary(rules)}</p>}
      <RuleGuide rules={rules}/>
      {p.revisions.length>1&&<details><summary>룰 변경 이력</summary>{p.revisions.map((v,i)=><p key={v.version}>v{v.version} · {ruleChanges(p.revisions[i-1]?.rules,v.rules).join(', ')}</p>)}<p>수정 전 라운드에는 당시 룰이 보존됩니다.</p></details>}
      <Btn primary onClick={()=>start(rules,p)}>이 룰로 시작</Btn>
      {pending===p.id&&<div role="group" aria-label="프리셋 삭제 확인"><p>‘{p.name}’을 목록에서 삭제할까요? 이전 라운드는 유지되며 삭제한 프리셋에서 복구할 수 있습니다.</p><Btn onClick={()=>setPending('')}>취소</Btn><Btn onClick={async()=>{if(await commit(d=>{d.presets.find(x=>x.id===p.id)!.deleted=true},'프리셋을 삭제했습니다. 아래에서 복구할 수 있습니다.'))setPending('')}}>삭제 확인</Btn></div>}
    </section>})}
    {!!deleted.length&&<details><summary>삭제한 프리셋 {deleted.length}개</summary>{deleted.map(p=><div className="deleted-preset" key={p.id}><span>{p.name}</span><Btn onClick={()=>commit(d=>{d.presets.find(x=>x.id===p.id)!.deleted=false},'프리셋을 복구했습니다.')}>{p.name} 복구</Btn></div>)}</details>}
  </section><section className="preset-list"><h2>기본 게임으로 시작</h2>{(Object.keys(games) as GameType[]).map(k=>{const r=defaults();r.games=[template(k)];return <article className="card" key={k}><Btn onClick={()=>start(r)}>{games[k]}</Btn><p>{explanations[k][0]}</p><RuleGuide rules={r}/></article>})}<input hidden ref={input} type="file" accept=".json" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)importPreset(file);else cancelImport()}}/><Btn onClick={()=>{cancelImport();input.current?.click()}}>프리셋 가져오기</Btn></section></div>
}

export function Stats({rounds,openRound}:{rounds:Saved[],openRound:(r:Saved)=>void}){
  const final=useMemo(()=>finalRoundsForStats(rounds),[rounds]),dates=final.map(r=>r.date).sort(),cells=final.flatMap(r=>r.scores.flatMap((row,i)=>row.flatMap(s=>s===null?[]:[{s,par:r.holes[i].par}])))
  const showUnit=final.some(r=>r.quick)
  return <><p>전체 참가자 합산 통계입니다. 개인 성적이 아닙니다. 같은 라운드는 확정 정정본을 우선합니다. 서로 다른 정정 이력이 있으면 보관 순서에 따라 확정본 하나만 집계합니다.</p><p>{dates.length?`${dates[0]} ~ ${dates.at(-1)} · 확정 ${final.length}라운드`:'확정한 라운드가 없습니다.'}</p>
    {final.length>0&&<p>{settlementCounts(final)} · 타수 통계만 집계합니다.</p>}
    <div className="stat-grid"><Row label="기록한 선수·홀" value={cells.length}/><Row label="홀당 평균 파 대비" value={cells.length?`${cells.reduce((n,c)=>n+c.s-c.par,0)>=0?'+':''}${(cells.reduce((n,c)=>n+c.s-c.par,0)/cells.length).toFixed(2)}타`:'—'}/><Row label="홀당 평균 총타" value={cells.length?(cells.reduce((n,c)=>n+c.s,0)/cells.length).toFixed(2):'—'}/><Row label="버디율" value={cells.length?(100*cells.filter(c=>c.s===c.par-1).length/cells.length).toFixed(1)+'%':'—'}/></div><p className="field-hint">평균과 버디율의 분모는 입력된 선수·홀 {cells.length}개입니다. 총타 평균은 파 3·4·5·6홀이 섞인 값이므로 파 대비 평균과 함께 보세요.</p><details><summary>집계한 라운드 {final.length}개</summary>{final.map(r=><Btn key={r.id} onClick={()=>openRound(r)}>{r.title} · {r.date}{showUnit?' · '+settlementLabel(r):''}{r.previous?' · 정정 확정본':''}</Btn>)}</details></>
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
  return <section className="form-panel"><h2>설치와 데이터 보관</h2><p>앱 버전 {APP_VERSION}</p><LocalStorageNote/><Btn onClick={backup}>기록 백업·복원 열기</Btn><details open><summary>홈 화면에 설치</summary><div className="mode-tabs" aria-label="설치 기기"><button aria-pressed={device==='ios'} onClick={()=>setDevice('ios')}>iPhone·iPad</button><button aria-pressed={device==='android'} onClick={()=>setDevice('android')}>Android</button></div>{device==='ios'?<p>Safari에서 앱 주소를 열고 공유 메뉴의 ‘홈 화면에 추가’를 선택하세요. 앱 안의 브라우저에서는 Safari로 열기가 필요할 수 있습니다.</p>:<p>Chrome 메뉴의 ‘앱 설치’ 또는 ‘홈 화면에 추가’를 선택하세요. 브라우저 버전에 따라 메뉴 이름이 다를 수 있습니다.</p>}<p>설치한 앱을 온라인에서 한 번 연 뒤 오프라인 사용을 확인하세요. 설치 메뉴가 보이지 않으면 브라우저에서 계속 사용할 수 있습니다.</p></details><details><summary>간편 정산과 고급 게임</summary><p>간편 정산은 3·6·9·18홀에서 원화로 계산합니다. 파3에서는 니어리스트를 한 명까지 선택하고, 마지막 홀 입력 후 경기 후 핸디캡 적용 전후를 확인할 수 있습니다.</p><p>고급 게임은 9·18홀에서 포인트로 계산합니다. 프리셋과 배판 조건을 설정할 수 있습니다.</p></details><details><summary>E·총타·Net과 저장 방법</summary><p>E와 상대타 0은 파입니다. 총타 0은 사용할 수 없습니다. Net은 플레이 핸디를 차감한 표기이며, 룰의 Gross/Net 계산 기준과 별개입니다.</p><p>간편 정산에서 E를 그대로 저장하면 해당 홀의 파와 같은 타수로 기록합니다. 직접 지운 칸은 다시 입력하거나 E를 선택하세요. 고급 게임은 직접 바꾼 타수를 입력 후 저장하며, 현재 홀의 미입력 선수만 파로 채울 수 있습니다.</p></details><details><summary>사진 교정과 승인</summary><p>사진 선택 → 카드 양식·선수·표기 확인 → 후보 읽기 → 원본 대조 → 선택한 셀 적용 순서로 진행하세요. 0·+1·−1 표는 파 대비, 4·5·3 표는 총타인지 먼저 확인하세요.</p><p>후보는 자동 저장되지 않습니다. 다른 홀·필터에서 선택한 셀도 적용되므로 적용 전 요약을 확인하세요. 사진·교정 초안은 백업에 포함되지 않습니다.</p></details><details><summary>기기·주소를 바꿀 때</summary><p>미저장 타수와 사진 교정을 먼저 저장하고, 기존 주소에서 JSON 백업을 내려받아 새 주소의 백업·복원에서 여세요. 병합 미리보기를 확인한 뒤 복원하세요. 기존 기록을 지울 필요는 없습니다.</p><Btn onClick={backup}>백업·복원으로 이동</Btn></details><details><summary>연결·오프라인·업데이트</summary><p>브라우저 연결 표시: {online?'온라인':'오프라인'} · 인터넷 접근 성공을 보장하는 표시는 아닙니다.</p><p>{offline}</p><p>열려 있는 입력 화면은 새 배포가 있어도 강제로 새로고침하지 않습니다. 입력을 저장한 뒤 새로고침하면 설치된 최신 화면을 엽니다.</p><Btn onClick={reload}>입력 확인 후 새로고침</Btn></details><p>사이트 데이터를 지우거나 비공개 브라우징을 종료하면 기록이 사라질 수 있습니다. 중요한 라운드는 백업 파일로 보관하세요.</p></section>
}
