import {playerLabels} from './result-share-data'
import {photoImpact} from './ux-improvements'
import {photoQuality,reviewPhotoQuality,type PhotoQuality} from './photo-quality'
import {retainedPhotoChoices,selectedPhotoPars,projectedScore, quickPhotoImpact, reviewChoice, unverifiedPhotoScores, validPhotoScore, type PhotoChoice, type PhotoCoordinate} from './photo-review'
import {photoMappingChanges,photoTargetKey} from './photo-target'
import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {photoMappingError,quickNetWarning,type Grid,type Cell} from './vision'
import type {Saved} from './records'
import {allowance} from './engine'
import {Select,Btn,Field,Num} from './fields'
import {readPhotoSelection} from './import-files'
import {PHOTO_LIMITS,photoDimensions,photoTask,moveCropCorner} from './photo-limits'
import './photo-followup.css'
type Page={file:File,hash:string,pixels:number,grid:Grid,cells?:Cell[],quality?:PhotoQuality,rowsConfirmed?:boolean,notes?:string[],originalUrl:string,url:string,width:number,height:number}
type Applied={hole:number,seat:number,value:number,source:string,par?:number}
type PhotoCandidate={p:Page,c:Cell}

async function canPreviewPhoto(file:File,signal:AbortSignal):Promise<boolean>{
  // File pickers can give genuine camera images a blank or generic MIME type.
  const url=URL.createObjectURL(file)
  try{
    const image=new Image()
    image.src=url
    const abort=()=>{image.src=''}
    signal.addEventListener('abort',abort,{once:true})
    try{await photoTask(image.decode(),signal,PHOTO_LIMITS.prepareMs,'사진 준비 시간이 초과됐습니다. 크기를 줄이거나 다시 선택하세요.')}
    finally{signal.removeEventListener('abort',abort)}
    return image.naturalWidth>0&&image.naturalHeight>0
  }catch(e){if(signal.aborted)throw e;return false}
  finally{URL.revokeObjectURL(url)}
}

function parsByHole(groups:Iterable<PhotoCandidate[]>) {
  const pars=new Map<number,Set<number>>()
  for(const items of groups)for(const {c} of items){
    if(c.par===undefined)continue
    const options=pars.get(c.hole)??new Set<number>()
    options.add(c.par)
    pars.set(c.hole,options)
  }
  return pars
}
export function Photo({initialRound,latest,onApply,onRetain,onCancel}:{initialRound:Saved,latest:Saved|undefined,onApply:(cells:Applied[],expected:string,unverified?:PhotoCoordinate[])=>Promise<boolean>,onRetain:(review?:Saved)=>void,onCancel:()=>void}){
  const [pages,setPages]=useState<Page[]>([]),[choices,choose]=useState<Record<string,PhotoChoice>>({}),[message,say]=useState(''),[working,busy]=useState(false)
  const [source,setSource]=useState(0)
  const [editingKey,setEditingKey]=useState(''),[approvedPars,setApprovedPars]=useState('')
  const [phase,setPhase]=useState<'prepare'|'scan'|''>('')
  const [filter,setFilter]=useState('all'),[reviewHole,setReviewHole]=useState(0),[view,setView]=useState('hole'),[returnCell,setReturnCell]=useState(''),[zoomed,zoom]=useState(false),[progress,setProgress]=useState(0)
  const [reviewRound,setReviewRound]=useState(initialRound),[mappingChanges,setMappingChanges]=useState<string[]>([])
  const needsMapping=mappingChanges.length>0
  const round=pages.length||working ? reviewRound : latest??initialRound
  const labels=playerLabels(round)
  const mappingCheck=useRef<HTMLInputElement>(null),scanButton=useRef<HTMLButtonElement>(null)
  const unavailable=!latest||!!latest.final
  const cancelWork=useRef<(()=>void)|undefined>(undefined),scanGeneration=useRef(0),reviewHeading=useRef<HTMLHeadingElement>(null)
  const expected=photoTargetKey(round)
  const stale=unavailable||expected!==photoTargetKey(latest)
  const sourcePreview=useRef<HTMLElement>(null),picker=useRef<HTMLInputElement>(null)
  const manualChoices=retainedPhotoChoices(choices,[])
  const typed=Object.keys(manualChoices).length
  function showMapping(index:number){
    setSource(index)
    const panel=document.getElementById('photo-map-'+index) as HTMLDetailsElement|null
    if(!panel)return
    panel.open=true
    const area=panel.querySelector('details')
    if(area)area.open=true
    requestAnimationFrame(()=>{
      const summary=area?.querySelector('summary')
      summary?.focus({preventScroll:true});summary?.scrollIntoView({block:'center'})
    })
  }
  const urls=useRef<string[]>([]),worker=useRef<Worker|null>(null),mounted=useRef(true)
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;scanGeneration.current++;cancelWork.current?.();urls.current.forEach(u=>URL.revokeObjectURL(u));worker.current?.terminate();onRetain()}},[])
  // Keep the page heading, navigation guard and OCR target on the same
  // snapshot, even when re-review keeps the original number of photos.
  useLayoutEffect(()=>{onRetain(pages.length>0||working?reviewRound:undefined)},[pages.length,working,reviewRound])
  const url=(b:Blob)=>{const u=URL.createObjectURL(b);urls.current.push(u);return u}
  const release=(u:string)=>{URL.revokeObjectURL(u);urls.current=urls.current.filter(value=>value!==u)}
  function showSource(index:number,key:string){
    setSource(index);setReturnCell(key)
    requestAnimationFrame(()=>{sourcePreview.current?.focus({preventScroll:true});sourcePreview.current?.scrollIntoView({block:'start'})})
  }
  function removeSource(index:number){
    if(working)return
    const removed=pages[index];if(!removed)return
    const next=pages.filter((_,i)=>i!==index)
    if(!next.length&&typed&&!window.confirm('마지막 사진을 제거하면 직접 입력한 타수 '+typed+'개도 지워집니다. 제거할까요?'))return
    if(!next.length)setMappingChanges([])
    new Set([removed.originalUrl,removed.url]).forEach(release)
    setPages(next);setSource(current=>Math.max(0,current>index?current-1:Math.min(current,next.length-1)))
    // Removing a source changes conflict and par evidence. Preserve the other
    // candidates, but require explicit selection and approval again.
    choose(next.length?manualChoices:{});setApprovedPars('');setEditingKey('');say(next.length?'사진을 제거했습니다. 남은 점수 후보를 다시 확인하세요.':'사진을 제거했습니다. 다시 선택할 수 있습니다.')
  }
  async function files(list:File[]){if(stale||working||!list.length)return;if(!pages.length){setReviewRound(round);setMappingChanges([])}busy(true);setPhase('prepare');say('사진 크기와 중복을 확인하고 있습니다.');const generation=++scanGeneration.current,created:string[]=[],controller=new AbortController()
    cancelWork.current=()=>controller.abort()
    const current=()=>mounted.current&&scanGeneration.current===generation
    try{const next=pages.slice(),{selected,duplicates,unreadable}=await photoTask(readPhotoSelection(list,pages.map(p=>p.hash),()=>current()&&!controller.signal.aborted,file=>canPreviewPhoto(file,controller.signal),{bytes:pages.reduce((n,p)=>n+p.file.size,0),pixels:pages.reduce((n,p)=>n+p.pixels,0),dimensions:photoDimensions}),controller.signal,PHOTO_LIMITS.prepareMs,'사진 준비 시간이 초과됐습니다. 크기를 줄이거나 다시 선택하세요.')
    if(!current())return
    const notes:string[]=[]
    if(unreadable.length)notes.push('열 수 없는 파일 '+unreadable.length+'개 제외: '+unreadable.slice(0,3).map(index=>list[index].name).join(', ')+(unreadable.length>3?' 외':''))
    if(duplicates)notes.push('중복 사진 '+duplicates+'장 제외')
    if(!selected.length){if(notes.length)say(notes.join(' · '));return}
    for(const {index,hash,pixels} of selected){
      const file=list[index]
      const grid:Grid={quick:!!round.quick,layout:round.holes.length===18&&round.environment==='screen'?'auto':'grid',seat:0,polarity:'light',pars:round.holes.map(h=>h.par),allowances:round.holes.map(h=>round.players.map(p=>allowance(p.handicap,h.si,round.holes.length))),rows:round.players.length,cols:Math.min(9,round.holes.length),firstRow:0,firstCol:0,firstHole:0,order:round.players.map((_,i)=>i),crop:[0,0,100,100],rotate:0,auto:true,header:true}
      const originalUrl=url(file);created.push(originalUrl)
      next.push({file,hash,pixels:pixels!,grid,originalUrl,url:originalUrl,width:0,height:0})
    }
    setPages(next);choose(manualChoices);setApprovedPars('');setEditingKey('')
    notes.push(Object.values(values).some(Boolean)?'새 사진을 추가했습니다. 점수 후보를 다시 읽고 선택하세요.':'사진마다 양식과 인식할 영역을 확인하세요.')
    say(notes.join(' · '))
  }catch(e){created.forEach(release);if(current())say((e as Error).name==='AbortError'?'사진 준비를 취소했습니다. 기존 사진은 유지됩니다.':(e as Error).message)}finally{controller.abort();if(current()){busy(false);setPhase('');cancelWork.current=undefined}}}
  function edit(i:number,fn:(g:Grid)=>void){setPages(rows=>rows.map((p,k)=>{if(i!==k)return p;const grid=structuredClone(p.grid);fn(grid);return {...p,grid,cells:undefined,quality:undefined}}));choose(manualChoices);setApprovedPars('');setEditingKey('')}
  function reviewLatest(){
    if(working||!latest||latest.final)return
    const newSeat=(seat:number)=>latest.players.findIndex(player=>player.id===round.players[seat]?.id)
    const changes=photoMappingChanges(round,latest)
    const changedMapping=changes.length>0
    if(typed&&changedMapping&&!window.confirm(changes.join('·')+' 변경으로 직접 입력한 타수 '+typed+'개를 다시 연결할 수 없습니다. 직접 입력값을 지우고 최신 기록으로 전환할까요?'))return
    setMappingChanges(pending=>[...new Set([...pending,...changes])])
    setReviewRound(latest)
    setPages(old=>old.map(p=>{
      if(p.url!==p.originalUrl)release(p.url)
      const grid=structuredClone(p.grid)
      grid.quick=!!latest.quick
      grid.pars=latest.holes.map(h=>h.par);grid.allowances=latest.holes.map(h=>latest.players.map(player=>allowance(player.handicap,h.si,latest.holes.length)))
      if(latest.holes.length!==round.holes.length){
        grid.cols=Math.min(9,latest.holes.length);grid.firstCol=0;grid.firstHole=0
        if(latest.holes.length!==18)grid.layout='grid'
      }
      grid.firstHole=Math.min(grid.firstHole,latest.holes.length-1);grid.seat=Math.max(0,newSeat(grid.seat??0))
      grid.order=grid.order.map(newSeat).filter(seat=>seat>=0)
      latest.players.forEach((_,seat)=>{if(!grid.order.includes(seat))grid.order.push(seat)})
      grid.rows=Math.max(grid.rows,grid.order.length)
      return {...p,grid,cells:undefined,quality:undefined,notes:undefined,url:p.originalUrl,width:0,height:0}
    }))
    choose(changedMapping?{}:manualChoices);setApprovedPars('');setEditingKey('');setFilter('all');setReturnCell('')
    requestAnimationFrame(()=>{
      const control=mappingCheck.current??scanButton.current
      control?.focus({preventScroll:true})
      control?.scrollIntoView({block:'center'})
    })
    say(changedMapping||needsMapping?'원본 사진을 유지했습니다. 변경된 내용과 사진을 대조한 뒤 점수 후보를 다시 읽으세요.':'사진과 표 매핑은 유지했습니다. 최신 코스 기준으로 점수 후보를 다시 읽고, 기존 기록과 대조해 선택하세요.')
  }
  async function scan(){if(stale||needsMapping||working)return;busy(true);setPhase('scan');setProgress(0);say('이 기기에서 숫자를 읽고 있습니다.');const generation=++scanGeneration.current,created:string[]=[]
    try{const next=[];for(const [index,p] of pages.entries()){setProgress(index+1);const w=new Worker(new URL('./ocr.worker.ts',import.meta.url),{type:'module'});worker.current=w
      const controller=new AbortController()
      try{cancelWork.current=()=>{w.terminate();controller.abort()};const result=await photoTask(new Promise<{cells:Cell[],quality?:PhotoQuality,preview:Blob,notes:string[],width:number,height:number}>((res,rej)=>{w.onmessage=e=>e.data.error?rej(Error(e.data.error)):res(e.data);w.onerror=e=>rej(Error(e.message||'이 브라우저에서 사진 판독을 실행할 수 없습니다.'));w.postMessage({file:p.file,grid:p.grid,holes:round.holes.length})}),controller.signal,PHOTO_LIMITS.scanMs,'사진 한 장의 판독 시간이 30초를 넘었습니다.')
      if(!mounted.current||scanGeneration.current!==generation)return;const previewUrl=url(result.preview);created.push(previewUrl);next.push({...p,rowsConfirmed:false,cells:result.cells,quality:result.quality,notes:result.notes,url:previewUrl,width:result.width,height:result.height})
      }finally{controller.abort();w.terminate();worker.current=null;cancelWork.current=undefined}}
      pages.forEach(p=>{if(p.url!==p.originalUrl)release(p.url)})
      const retained=retainedPhotoChoices(choices,next)
      choose(retained);setApprovedPars('');setEditingKey('')
      const preserved=typed?'직접 입력한 타수 '+typed+'개를 유지했습니다. ':''
      const removed=Object.keys(choices).length-Object.keys(retained).length
      const reset=removed?'사진 후보 '+removed+'개는 다시 선택해 주세요. ':''
      setPages(next);say(preserved+reset+(round.quick?'후보를 원본과 대조하세요. 파를 변경하면 기존 자동 파도 함께 바뀝니다.':'후보를 원본과 대조하세요. 선택·입력한 셀만 적용합니다.'))
    }catch(e){created.forEach(release);if(mounted.current)say((e as Error).name==='AbortError'?'판독을 취소했습니다. 사진은 유지됩니다.':(e as Error).message+' 사진 양식·영역을 확인하거나 스코어카드에서 직접 입력하세요.')}finally{if(mounted.current){busy(false);setPhase('');setProgress(0)}}}
  const groups=new Map<string,PhotoCandidate[]>()
  for(const p of pages)for(const c of p.cells??[]){if(!round.holes[c.hole]||!round.players[c.seat])continue;const key=c.hole+'-'+c.seat;groups.set(key,[...(groups.get(key)??[]),{p,c}])}
  const sourcePars=parsByHole(groups.values())
  const parChoices=selectedPhotoPars(choices)
  const sourceRequired=(key:string)=>choices[key]&&'alternatives' in choices[key]&&choices[key].alternatives
  const pendingSource=Object.keys(choices).find(sourceRequired)
  const detached=Object.entries(manualChoices).filter(([key])=>!groups.has(key))
  const ambiguous=[...parChoices.values()].some(v=>v.size!==1)
  const unsupported=!!round.quick&&[...parChoices.values()].some(v=>[...v].some(par=>par<3||par>5))
  const parChanges=[...parChoices].filter(([h,v])=>v.size!==1||!v.has(round.holes[h].par))
  const differs=parChanges.length
  // Approve only the exact changes the user saw. Adding a new changed
  // hole must never inherit approval for the previously selected ones.
  const parSignature=JSON.stringify(parChanges.map(([h,pars])=>[h,...pars,Object.values(choices)
    .flatMap(c=>'cell' in c&&c.cell.par!==undefined&&c.cell.hole===h&&!c.alternatives?[c.hash]:[]).sort()]))
  const usePars=differs>0&&!ambiguous&&!unsupported&&approvedPars===parSignature
  function proposedPar(hole:number){return usePars?parChoices.get(hole)?.values().next().value:undefined}
  function shownScore(c:Cell){return projectedScore(c,round.holes[c.hole].par,proposedPar(c.hole))}
  function selectScore(key:string,choice?:PhotoChoice){
    if(working)return
    const next={...choices}
    if(choice)next[key]=choice
    else delete next[key]
    choose(next)
  }
  const reviews=Object.entries(choices).filter(([key])=>groups.has(key)).map(([key,choice])=>{
    const [hole,seat]=key.split('-').map(Number),par=proposedPar(hole)
    return {key,hole,seat,par,...reviewChoice(choice,round.holes[hole].par,par)}
  })
  const values:Record<string,string>=Object.fromEntries(reviews.map(c=>[c.key,c.value]))
  const allReady=pages.length>0&&pages.every(p=>p.cells)
  const warnings=pages.flatMap((p,i)=>{
    if(!p.cells)return []
    const reasons=reviewPhotoQuality(p.quality??photoQuality(p.cells),p.cells.length)
    const cell=p.cells.find(c=>c.value===null||c.confidence<.82)??p.cells[0]
    return reasons.length?[{i,reasons,file:p.file.name,key:cell?cell.hole+'-'+cell.seat:''}]:[]
  })
  // A numeric value can still have multiple sources, or depend on an
  // unapproved par. Reuse the same set for counts, cards, filters and apply.
  const pendingPars=new Set(usePars?[]:parChanges.map(([hole])=>hole))
  // A cropped final player can make a PAR row look like the first player.
  // Require a per-photo roster check for automatic header mapping. Manual
  // corrections and scores from unrelated photos are independent.
  const uncheckedRows=new Set(pages.filter(p=>p.quality?.checkRows&&!p.rowsConfirmed).map(p=>p.hash))
  const pendingRows=(key:string)=>{const choice=choices[key];return choice&&'hash' in choice&&uncheckedRows.has(choice.hash)}
  const pendingRowReview=reviews.find(c=>pendingRows(c.key))
  const accepted=reviews.filter(c=>!stale&&!pendingRows(c.key)&&validPhotoScore(c.value)&&!sourceRequired(c.key)&&!pendingPars.has(c.hole))
  const confirmed=new Set(accepted.map(c=>c.key))
  const adjusted=reviews.filter(c=>c.adjusted)
  const firstInvalid=reviews.find(c=>!validPhotoScore(c.value))
  const unverified=round.quick?unverifiedPhotoScores([...groups.values()].map(items=>items[0].c.hole),round.scores,values):undefined
  const impact=photoImpact(round,values,parChoices,usePars)
  const extra=quickPhotoImpact(round,values,parChoices,labels)
  const showExtra=extra&&(extra.parChanged||extra.resetHandicap)
  const preview=pages[source]
  function parConflictFor(items:PhotoCandidate[]){
    return (sourcePars.get(items[0].c.hole)?.size??0)>1&&items.some(({c})=>c.par!==undefined)
  }
  function conflictFor(items:PhotoCandidate[]){
    if(parConflictFor(items))return true
    const c=items[0].c,manual=round.scores[c.hole][c.seat]
    return new Set([...items.map(it=>shownScore(it.c)).filter(n=>n!==null),...(manual===null?[]:[manual])]).size>1
  }
  const reviewEntries=[...groups.entries()].filter(([key,items])=>filter==='all'?true:filter==='pending'?key===editingKey||!confirmed.has(key):filter==='conflict'?conflictFor(items):items.some(it=>it.c.confidence<.82||it.c.value===null))
  const availableHoles=[...new Set(reviewEntries.map(([,items])=>items[0].c.hole))].sort((a,b)=>a-b)
  const activeHole=availableHoles.includes(reviewHole)?reviewHole:availableHoles[0]??reviewHole
  const visibleEntries=reviewEntries.filter(([,items])=>view==='all'||items[0].c.hole===activeHole)
  const mappingProblems=pages.flatMap(p=>{
    const problem=photoMappingError(p.grid,round.holes.length)
    return problem?[{id:p.hash,text:p.file.name+' · '+problem}]:[]
  })
  function jumpReview(hole:number){setReviewHole(hole);requestAnimationFrame(()=>{reviewHeading.current?.focus({preventScroll:true});reviewHeading.current?.scrollIntoView({block:'start'})})}
  function focusCell(key:string,input=false){setFilter('all');setReviewHole(+key.split('-')[0]);requestAnimationFrame(()=>{const card=document.getElementById('photo-cell-'+key);const el=input?card?.querySelector('input'):card;el?.focus({preventScroll:true});el?.scrollIntoView({block:'center'})})}
  const canApply=!stale&&!working&&allReady&&!pendingSource&&!detached.length&&(!differs||usePars)&&accepted.length>0&&accepted.length===reviews.length
  async function apply(){
    if(!canApply)return
    busy(true)
    try{
      await onApply(accepted.map(({hole,seat,value,par,source})=>({hole,seat,value:+value,par,source})),expected,unverified)
    }finally{if(mounted.current)busy(false)}
  }
  return <><ol className="photo-steps" aria-label="사진 교정 단계">{['사진·양식 선택','후보 읽기','대조·승인'].map((label,i)=><li key={label} aria-current={(allReady?2:pages.length?1:0)===i?'step':undefined}>{i+1}. {label}</li>)}</ol><div className="photo-grid"><section className="photo-source" aria-label="원본 카드"><h2>원본 카드</h2><div className="photo-upload"><strong>스코어카드 사진 선택</strong><p>숫자가 또렷하고 표가 정면으로 보이는 사진을 골라 주세요.</p><Field label="스코어카드 사진 여러 장"><input ref={picker} className="file" type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" multiple disabled={working||stale} onChange={e=>{void files(Array.from(e.target.files??[]));e.target.value=''}}/></Field></div>
  <p className="field-hint">JPEG·PNG·WebP 정지 이미지 · 사진당 16MB·2,400만 화소 이하 · 최대 12장, 합계 48MB·4,800만 화소 이하. 이 기기 안에서 읽으며 서버로 보내지 않습니다. 비스듬한 표는 정면으로 다시 촬영하세요. 손글씨·지원하지 않는 양식은 직접 교정하세요.</p>
  {round.quick&&<p className="field-hint">간편 경기는 총타 또는 파 대비 점수만 읽습니다. 네트 점수가 적힌 사진은 사용할 수 없습니다.</p>}
  {phase==='prepare'&&<Btn onClick={()=>cancelWork.current?.()}>사진 준비 취소</Btn>}
  {preview&&<figure className={'source-preview '+(zoomed?'zoomed':'')} ref={sourcePreview} tabIndex={-1} aria-label="대조할 사진 원본">{pages.length>1&&<Field label="대조할 사진"><select value={source} onChange={e=>setSource(+e.target.value)}>{pages.map((p,i)=><option value={i} key={p.hash}>{p.file.name}</option>)}</select></Field>}<div className="photo-image-scroll"><img src={preview.originalUrl} alt={preview.file.name+' 카드 전체'}/></div><figcaption>{preview.file.name}</figcaption><div className="pair"><Btn onClick={()=>zoom(!zoomed)}>{zoomed?'원본 축소':'원본 확대'}</Btn><Btn disabled={working} onClick={()=>removeSource(source)}>선택한 사진 제거</Btn></div>{returnCell&&<Btn onClick={()=>focusCell(returnCell)}>검토하던 셀로 돌아가기</Btn>}</figure>}
  {pages.map((p,i)=><details id={'photo-map-'+i} key={p.hash}><summary>{i+1} · {p.file.name}</summary>
    <PhotoMapping page={p} players={round.players} labels={labels} holeCount={round.holes.length} disabled={working||stale} edit={change=>edit(i,change)}/>
  </details>)}
    {mappingProblems.map(problem=><p className="field-error" key={problem.id}>{problem.text}</p>)}
    {needsMapping&&<label className="photo-par-confirm"><input type="checkbox" ref={mappingCheck} disabled={working||stale} onChange={e=>{if(e.target.checked)setMappingChanges([])}}/>{mappingChanges.join('·')} 변경 · 각 사진의 {mappingChanges.includes('선수 구성')?'선수와 홀 연결을':'경기 정보와 홀 번호를'} 확인했습니다.</label>}
    <button type="button" ref={scanButton} className="primary" disabled={!pages.length||working||mappingProblems.length>0||stale||needsMapping} onClick={scan}>{working?'처리 중…':'점수 후보 읽기'}</button>{progress>0&&<><p role="status">{progress}/{pages.length}장 판독 중</p><Btn onClick={()=>cancelWork.current?.()}>판독 취소</Btn></>}<p role="status">{message}</p>
    </section><section className="photo-review" aria-label="교정할 점수"><h2 ref={reviewHeading} tabIndex={-1}>점수 교정</h2>{stale&&<section className="restore-preview" aria-label="기록 변경 안내"><h3>{!latest?'검토 중 라운드가 보관함에서 사라졌습니다':latest.final?'검토 중 라운드가 확정되었습니다':'검토 중 라운드가 변경되었습니다'}</h3><p>{unavailable?'원본 사진과 입력한 교정값은 이 화면에 남아 있습니다. 화면을 나가기 전에 내용을 확인하세요.':'최신 선수·파·핸디·점수와 다시 대조해야 합니다. 다시 검토하면 기존 후보 선택과 파 변경 승인이 해제됩니다.'}</p>{!unavailable&&<Btn disabled={working} onClick={reviewLatest}>최신 기록 기준으로 다시 검토</Btn>}</section>}{!allReady&&<p>사진을 선택하고 점수 후보를 읽으면 원본과 대조할 수 있습니다.</p>}
    {!allReady&&typed>0&&<p className="photo-adjusted">직접 입력한 타수 {typed}개를 보관 중입니다. 다시 읽은 뒤 선수와 홀 번호를 확인하세요.</p>}
    {allReady&&warnings.map(({i,reasons,file,key})=><section key={i} className="photo-adjusted" aria-label="사진 판독 주의">
      <h3>{file} · 판독 주의</h3>
      <p role="status">{reasons.join(' ')}</p>
      {pages[i].quality?.checkRows&&<label className="photo-par-confirm">
        <input type="checkbox" id={'photo-row-check-'+i} checked={!!pages[i].rowsConfirmed} disabled={working||stale} onChange={e=>{
          const rowsConfirmed=e.target.checked
          setPages(current=>current.map((p,k)=>k===i?{...p,rowsConfirmed}:p))
        }}/>
        {file} · 홀 번호 아래 {pages[i].grid.firstRow+1}번째 행부터 {pages[i].grid.order.map(seat=>labels[seat]).join(' → ')} 선수 행 순서를 확인했습니다.
      </label>}
      <div className="actions">
        <Btn disabled={working||stale} onClick={()=>showMapping(i)}>영역 다시 잡기</Btn>
        <Btn disabled={working||stale} onClick={()=>picker.current?.click()}>다시 찍은 사진 추가</Btn>
        {key&&<Btn disabled={working||stale} onClick={()=>focusCell(key,true)}>총타 직접 입력</Btn>}
      </div>
    </section>)}
    {allReady&&!!detached.length&&<section className="photo-adjusted" aria-label="인식 범위 밖의 직접 입력">
      <h3>직접 입력한 타수가 새 영역 밖에 있습니다</h3>
      <p>영역을 다시 지정하고 후보를 읽거나 아래 입력을 해제하면 적용할 수 있습니다.</p>
      {detached.map(([key,c])=>{
        const [hole,seat]=key.split('-').map(Number)
        return <Btn key={key} disabled={working} onClick={()=>selectScore(key)}>{hole+1}번 홀 · {labels[seat]} · {'manual' in c&&c.manual}타 입력 해제</Btn>
      })}
    </section>}
    {allReady&&<div className="photo-progress"><p role="status">확인 {accepted.length}/{groups.size}셀 · 미확인 {groups.size-accepted.length}셀 · 충돌 {[...groups.values()].filter(conflictFor).length}셀</p><div className="pair"><Select label="교정 필터" value={filter} options={{all:'전체',pending:'미확인',conflict:'충돌',low:'낮은 신뢰도'}} onChange={setFilter}/><Select label="검토 범위" value={view} options={{hole:'홀별',all:'전체 셀'}} onChange={setView}/></div>{view==='hole'&&availableHoles.length>0&&<><Field label="교정할 홀"><select value={activeHole} onChange={e=>jumpReview(+e.target.value)}>{availableHoles.map(h=><option key={h} value={h}>{h+1}번 홀</option>)}</select></Field><div className="pair"><Btn disabled={availableHoles.indexOf(activeHole)<=0} onClick={()=>jumpReview(availableHoles[availableHoles.indexOf(activeHole)-1])}>이전 홀 검토</Btn><Btn disabled={availableHoles.indexOf(activeHole)>=availableHoles.length-1} onClick={()=>jumpReview(availableHoles[availableHoles.indexOf(activeHole)+1])}>다음 홀 검토</Btn></div></>}</div>}
    {allReady&&pages.flatMap(p=>(p.notes??[]).map((n,i)=><p key={p.hash+i}>{p.file.name} · {n}</p>))}
    {allReady&&!visibleEntries.length&&<p>이 조건에서 검토할 셀이 없습니다. 필터를 바꿔 다른 셀을 확인하세요.</p>}
    {allReady&&visibleEntries.map(([key,items])=>{
      const {c}=items[0],manual=round.scores[c.hole][c.seat],conflict=conflictFor(items)
      const choice=choices[key],valid=validPhotoScore(values[key]),resolved=confirmed.has(key)
      const alternatives=choice&&'hash' in choice?choice.alternatives:undefined
      const selectedSource=choice&&'hash' in choice?items.find(it=>it.p.hash===choice.hash)?.p.file.name:undefined
      // A gross 4 and a relative E can diverge when another photo changes par.
      // Keep those choices separate even when their initial totals match.
      const options=new Map<string,PhotoCandidate[]>()
      for(const item of items){
        const score=shownScore(item.c),id=score+'-'+(item.c.notation==='relative'?'relative':'gross')
        if(score!==null&&validPhotoScore(String(score)))options.set(id,[...(options.get(id)??[]),item])
      }
      return <section className="card" id={'photo-cell-'+key} aria-labelledby={'photo-name-'+key} tabIndex={-1} key={key} data-reviewed={resolved}>
      <h3 id={'photo-name-'+key}>{c.hole+1}번 홀 · {labels[c.seat]}{conflict?' · 충돌':''}</h3>
      <p className="photo-decision">{stale?'최신 기록 재검토 필요':pendingRows(key)?'선수 행 순서 확인 필요':alternatives?'파 출처 선택 필요':resolved?'선택 완료':valid&&pendingPars.has(c.hole)?'파 변경 확인 필요':'확인 필요'}{valid&&!alternatives?' · '+values[key]+'타 · '+(selectedSource?'선택한 사진 후보 · '+selectedSource:'직접 입력'):''}</p>
      <p>{stale?'검토 당시 기록':'기존 기록'} {manual??'미입력'}{resolved?' → '+values[key]+'타 · 적용 선택됨':''}</p>
      {parConflictFor(items)&&<p className="field-hint">이 홀의 사진에 서로 다른 파가 있습니다 ({[...sourcePars.get(c.hole)!].sort((a,b)=>a-b).map(par=>'PAR '+par).join(' / ')}). 원본을 대조한 뒤 사용할 사진을 선택하거나 총타를 직접 입력하세요.</p>}
      {stale&&latest&&latest.holes[c.hole]&&latest.players[c.seat]?.id===round.players[c.seat].id&&<p>보관함의 기존 기록 {latest.scores[c.hole][c.seat]??'미입력'}</p>}
      {items.map(({p,c})=>{const [x,y,w,h]=c.bbox;return <div className="ocr-option" key={p.hash}><button aria-label={p.file.name+' 카드 전체 보기'} onClick={()=>showSource(pages.indexOf(p),key)}><svg width="70" height="42" viewBox={[x,y,w,h].join(' ')} role="img" aria-label={p.file.name+' 원본 셀'}><image href={p.url} width={p.width} height={p.height}/></svg></button><span>{p.file.name} · 원문 {c.raw??'—'}{c.par?' · PAR '+c.par:''} · 총타 {shownScore(c)??'판독 보류'}{shownScore(c)!==c.value?' (파 변경 반영)':''}{c.confidence<.82?' · 확인 필요':''}</span></div>})}
      <div className="actions">{[...options].map(([id,candidates])=>{
        const {p,c:cell}=candidates[0],score=shownScore(cell)
        const duplicate=[...options.values()].some(([it])=>it.c!==cell&&shownScore(it.c)===score)
        const variants=new Set(candidates.map(it=>it.c.par)).size>1?candidates.map(it=>it.p.hash):undefined
        return <button type="button" key={id} disabled={working}
          aria-pressed={!!choice&&'hash' in choice&&candidates.some(it=>it.p.hash===choice.hash)}
          onClick={()=>selectScore(key,{hash:p.hash,cell,alternatives:variants})}>{score}타 선택{duplicate?(cell.notation==='relative'?' · 파 대비':' · 고정 총타'):''}</button>
      })}{choice&&<Btn disabled={working} onClick={()=>selectScore(key)}>이 셀 선택 해제</Btn>}</div>
      {alternatives&&<div className="photo-adjusted">
        <p>같은 타수의 파가 다릅니다. 기준이 될 사진을 선택하세요.</p>
        {items.filter(it=>alternatives.includes(it.p.hash)).map(({p,c:cell})=><Btn key={p.hash} disabled={working}
          onClick={()=>selectScore(key,{hash:p.hash,cell})}>{p.file.name} · 파 {cell.par??round.holes[cell.hole].par} · {shownScore(cell)}타 사용</Btn>)}
      </div>}
      {choice&&'hash' in choice&&!alternatives&&choice.cell.par!==undefined&&choice.cell.par!==round.holes[c.hole].par&&choice.cell.notation!=='relative'&&
        <Btn disabled={working} onClick={()=>selectScore(key,{manual:values[key]})}>현재 파 유지 · 총타 {values[key]}타만 사용</Btn>}
      {items.some(it=>it.c.par!==undefined&&it.c.par!==round.holes[c.hole].par)&&<p className="field-hint">
        직접 입력한 총타는 원래 파를 유지합니다. 다른 선수의 파 변경을 승인하면 이 홀 전체에 반영됩니다.
      </p>}
      <Field label={`${c.hole+1}번 홀 · ${labels[c.seat]} · 적용할 타수 (빈칸은 건너뜀)`} error={choice&&!valid?`${c.hole+1}번 홀: 1~99 사이 정수로 입력하세요.`:undefined}>
        <input disabled={working} type="number" inputMode="numeric" min={1} max={99} value={values[key]??''}
          onFocus={()=>setEditingKey(key)} onBlur={()=>setEditingKey('')}
          onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}
          onChange={e=>selectScore(key,e.target.value?{manual:e.target.value}:undefined)}/>
      </Field></section>})}
    {allReady&&extra&&showExtra&&<section className="photo-adjusted" id="photo-quick-impact" aria-live="polite">
      <h3>간편 정산에 미치는 영향</h3>
      {extra.parChanged&&<p>{extra.auto.length?'선택한 점수 외에 자동 파 '+extra.auto.length+'셀도 새 파에 맞춰 바뀝니다.':'선택한 점수 외에 바뀌는 자동 파는 없습니다.'}</p>}
      {extra.auto.map(c=><p key={c.hole+'-'+c.name}>{c.hole+1}번 홀 · {c.name} {c.before}타 → {c.after}타</p>)}
      {extra.nearest.map(c=><p key={c.hole}>{c.hole+1}번 홀 · {c.name}의 니어리스트가 해제됩니다.</p>)}
      {extra.resetHandicap&&<p>경기 후 핸디캡 적용이 해제됩니다. 변경된 결과를 확인하고 다시 적용해 주세요.</p>}
    </section>}
    {allReady&&!!unverified?.length&&<p className="field-hint">사진에 나온 홀에서 선택하지 않은 빈칸 {unverified.length}개는 파로 자동 입력되지 않습니다. 스코어카드에서 확인해 주세요.</p>}
    {allReady&&differs>0&&<label className="photo-par-confirm"><input type="checkbox" aria-describedby={showExtra?'photo-quick-impact':undefined} disabled={working||ambiguous||unsupported} checked={usePars}
      onChange={e=>setApprovedPars(e.target.checked?parSignature:'')}/>
      {unsupported?'간편 경기에서는 파 3~5만 지원합니다. 범위를 벗어난 셀은 선택을 해제하고 스코어카드에서 직접 입력하세요.':ambiguous?'원본 간 파 충돌 · 해당 셀 선택을 해제하고 원본을 확인하세요.':differs+'개 홀의 파를 원본으로 변경하고 재계산'}</label>}
    {allReady&&differs>0&&!unsupported&&!ambiguous&&<p className="field-hint">{parChanges.map(([hole,pars])=>(hole+1)+'번 홀 파 '+round.holes[hole].par+' → '+[...pars][0]).join(' · ')}. 파 대비 점수만 새 파로 환산됩니다. 직접 입력한 총타는 유지됩니다.</p>}
    {allReady&&adjusted.length>0&&<p role="status" className="photo-adjusted">{adjusted.map(c=>(c.hole+1)+'번 홀 · '+labels[c.seat]+' '+c.value+'타').join(' / ')} · 파 변경으로 다시 환산했습니다.</p>}
    {allReady&&<section className="approval-summary" aria-label="적용 전 변경 요약"><h3>적용 전 확인</h3><p>새 입력 {impact.added}셀 · 기존 타수 변경 {impact.changed}셀 · 동일 {impact.unchanged}셀 · 파 변경 {impact.parChanges.length}홀</p><p>전체 사진·모든 홀·모든 필터에서 선택한 값의 합계입니다.</p><details><summary>선택한 변경 {impact.cells.length}셀 보기</summary>{impact.cells.map(c=><p key={c.key}>{c.hole+1}번 홀 · {labels[c.seat]}: {c.before??'미입력'} → {c.after}타</p>)}{impact.parChanges.map(c=><p key={c.hole}>{c.hole+1}번 홀 파: {c.before} → {c.after} · 해당 홀 전체 선수 재계산</p>)}</details><Btn disabled={working||!Object.keys(values).length} onClick={()=>{choose({});setApprovedPars('');setEditingKey('')}}>전체 선택 해제</Btn></section>}
    {allReady&&pendingRowReview&&<div role="alert" className="field-error">
      적용하려면 사진의 선수 행 순서를 확인하세요.
      <Btn disabled={working||stale} onClick={()=>{
        const choice=choices[pendingRowReview.key]
        if('hash' in choice)document.getElementById('photo-row-check-'+pages.findIndex(p=>p.hash===choice.hash))?.focus()
      }}>선수 행 확인으로 이동</Btn>
    </div>}
    {allReady&&pendingSource&&<div role="alert" className="field-error">
      같은 타수에 여러 파가 있습니다. 사용할 사진을 먼저 선택하세요.
      <Btn disabled={working} onClick={()=>focusCell(pendingSource)}>출처 선택으로 이동</Btn>
    </div>}
    {allReady&&firstInvalid&&<div role="alert" className="field-error">
      <p>1~99타 범위를 벗어난 입력이 있습니다. 타수를 고치거나 해당 선택을 해제하세요.</p>
      <Btn onClick={()=>focusCell(firstInvalid.key)}>{firstInvalid.hole+1}번 홀 · {labels[firstInvalid.seat]} 확인하기</Btn>
    </div>}
    {allReady&&<div className="photo-apply"><p>현재 필터와 다른 홀에서 선택한 셀도 함께 적용됩니다.</p><Btn primary disabled={!canApply} onClick={apply}>{accepted.length}셀 확인 · 스코어카드에 적용</Btn></div>}
    <Btn disabled={working} onClick={onCancel}>{!latest?'라운드 기록으로':latest.final?'확정 결과로':'취소 · 스코어카드로'}</Btn></section></div></>
}

function PhotoMapping({page,players,labels,holeCount,disabled,edit}:{
  page:Page,players:Saved['players'],labels:string[],holeCount:number,disabled:boolean,edit:(change:(g:Grid)=>void)=>void
}){
  const g=page.grid,layout=g.layout??'grid'
  return <fieldset disabled={disabled}><legend>표 매핑</legend>
    {holeCount===18?<Select label="카드 양식" value={layout} options={{auto:'자동 감지',grid:'일반 표',personal:'개인 스크린 카드 · 전후반 2단'}} onChange={value=>edit(next=>{next.layout=value})}/>:
      <p className="field-hint">{holeCount}홀 일반 표로 읽습니다. 사진에서 이번 경기의 점수 영역만 지정해 주세요.</p>}
    {layout!=='grid'&&<Field label="개인 카드 선수"><select value={g.seat??0} onChange={e=>edit(next=>{next.seat=+e.target.value})}>
      {players.map((player,i)=><option key={player.id} value={i}>{labels[i]}</option>)}
    </select></Field>}
    <Field label="원본 점수 표기" hint={g.quick?quickNetWarning:undefined}>
      <select value={g.notation??'auto'} onChange={e=>{
        const value=e.target.value as 'auto'|NonNullable<Grid['notation']>
        edit(next=>{next.notation=value==='auto'?undefined:value})
      }}>
        <option value="auto">양식 기본값 · 개인 2단은 파 대비, 일반 표는 총타</option>
        <option value="gross">총타</option>
        <option value="net" disabled={g.quick}>네트</option>
        <option value="relative">파 대비 E / +1 / −1</option>
      </select>
    </Field>
    <Select label="사진 배경" value={g.polarity??'light'} options={{light:'밝은 배경',dark:'어두운 배경'}} onChange={value=>edit(next=>{next.polarity=value})}/>
    <p className="field-hint">E·0·+1·−1은 파 대비, 실제 친 타수는 총타입니다. Net은 핸디 차감 점수입니다.</p>
    <details><summary>인식 영역·고급 매핑</summary>
      {layout!=='grid'&&<p>개인 카드는 선택한 선수의 1~18홀을 읽습니다. 사진 영역에 전·후반 홀 번호 띠와 각 구간의 합계 열을 모두 포함하세요.</p>}
      {layout!=='personal'&&<fieldset><legend>{layout==='auto'?'일반 표로 감지될 때 적용':'일반 표 설정'}</legend>
        <p>선수 점수 영역을 지정하세요. 이름과 핸디 등 점수 이외의 열·행은 제외하세요.</p>
        {g.auto&&g.header&&<p className="field-hint">인쇄된 홀 번호 바로 아래부터 행을 셉니다. PAR 행이 한 줄 있으면 ‘첫 선수 행’을 2로 설정하세요. 점수 행만 지정할 때는 홀 번호 찾기를 해제하고 첫 홀 번호를 확인하세요.</p>}
        <Num label="첫 홀 번호" min={1} max={holeCount} value={g.firstHole+1} onChange={n=>edit(next=>{next.firstHole=n-1})}/>
        <div className="pair"><Num label="표 열 수" min={1} max={24} value={g.cols} onChange={n=>edit(next=>{next.cols=n})}/>
          <Num label="표 행 수" min={1} max={12} value={g.rows} onChange={n=>edit(next=>{next.rows=n})}/>
          <Num label="첫 점수 열 (1부터)" min={1} max={24} value={g.firstCol+1} onChange={n=>edit(next=>{next.firstCol=n-1})}/>
          <Num label="첫 선수 행 (1부터)" min={1} max={12} value={g.firstRow+1} onChange={n=>edit(next=>{next.firstRow=n-1})}/></div>
        {g.order.map((seat,k)=><Field key={k} label={'선수 행 '+(k+1)}><select value={seat} onChange={e=>edit(next=>{const other=next.order.indexOf(+e.target.value);next.order[other]=next.order[k];next.order[k]=+e.target.value})}>
          {players.map((player,j)=><option key={player.id} value={j}>{labels[j]}</option>)}
        </select></Field>)}
        <label><input type="checkbox" checked={g.auto} onChange={e=>edit(next=>{next.auto=e.target.checked})}/> 표 선 자동 감지</label>
        {g.auto&&<label><input type="checkbox" checked={!!g.header} onChange={e=>edit(next=>{next.header=e.target.checked})}/> 인쇄된 홀 번호로 전·후반 찾기</label>}
        <label><input type="checkbox" checked={!!g.total} onChange={e=>edit(next=>{next.total=e.target.checked})}/> 마지막 열은 합계 · 타수와 대조</label>
      </fieldset>}
      <div className="pair">{g.crop.map((v,k)=><Num key={k} label={['왼쪽 %','위 %','오른쪽 %','아래 %'][k]} value={v} max={100} onChange={n=>edit(next=>{next.crop[k]=n})}/>)}</div>
      <Btn onClick={()=>edit(next=>{next.rotate=(next.rotate+1)%4})}>오른쪽 회전 · {g.rotate*90}°</Btn><CropPreview page={page} disabled={disabled} edit={edit}/>
    </details>
  </fieldset>
}

function CropPreview({page,disabled,edit}:{page:Page,disabled:boolean,edit:(change:(g:Grid)=>void)=>void}){
  const [size,setSize]=useState({w:1,h:1}),g=page.grid,angle=g.rotate%4,w=angle%2?size.h:size.w,h=angle%2?size.w:size.h
  const stage=useRef<HTMLDivElement>(null),drag=useRef<number|undefined>(undefined)
  const [l,t,r,b]=g.crop.map(v=>Number.isFinite(v)?Math.max(0,Math.min(100,v)):0)
  const corners=[[l,t],[r,t],[r,b],[l,b]],names=['왼쪽 위','오른쪽 위','오른쪽 아래','왼쪽 아래']
  function move(corner:number,x:number,y:number){if(!disabled)edit(next=>{next.crop=moveCropCorner(next.crop,corner,x,y)})}
  return <figure className="crop-preview"><img className="crop-loader" src={page.originalUrl} alt="" onLoad={e=>setSize({w:e.currentTarget.naturalWidth,h:e.currentTarget.naturalHeight})}/><div className="crop-stage" ref={stage} style={{aspectRatio:`${w} / ${h}`}}><svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="회전·범위 미리보기"><g transform={`translate(${w/2} ${h/2}) rotate(${angle*90}) translate(${-size.w/2} ${-size.h/2})`}><image href={page.originalUrl} width={size.w} height={size.h}/></g><rect x={l*w/100} y={t*h/100} width={Math.max(0,r-l)*w/100} height={Math.max(0,b-t)*h/100} fill="#14573f22" stroke="#14573f" strokeWidth={Math.max(w,h)/160}/></svg>{corners.map(([x,y],corner)=><button type="button" className="crop-corner" key={corner} disabled={disabled} style={{left:x+'%',top:y+'%'}} aria-label={names[corner]+' 꼭짓점 · '+x+'%, '+y+'%'} title={names[corner]+' 꼭짓점: 끌기 또는 화살표 키'} onPointerDown={e=>{drag.current=corner;e.currentTarget.setPointerCapture(e.pointerId);e.preventDefault();e.currentTarget.focus()}} onPointerMove={e=>{if(drag.current!==corner||!stage.current)return;const box=stage.current.getBoundingClientRect();move(corner,(e.clientX-box.left)/box.width*100,(e.clientY-box.top)/box.height*100)}} onPointerUp={e=>{drag.current=undefined;e.currentTarget.releasePointerCapture(e.pointerId)}} onPointerCancel={()=>{drag.current=undefined}} onKeyDown={e=>{const step=e.shiftKey?5:1,delta:Record<string,[number,number]>={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]};if(delta[e.key]){e.preventDefault();move(corner,x+delta[e.key][0],y+delta[e.key][1])}}}><span aria-hidden="true"/></button>)}</div><figcaption>초록색 영역을 읽습니다. 네 꼭짓점을 끌거나, Tab으로 선택 후 화살표 키(1%·Shift 5%)로 조절하세요. 위의 숫자로도 입력할 수 있습니다. 회전 후 화면의 좌표를 사용합니다.</figcaption></figure>
}
