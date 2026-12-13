import {useEffect,useRef,useState} from 'react'
import {sameJson,type Saved} from './records'
import {photoTargetKey} from './photo-target'
import {quickReport} from './quick-engine'
import {editQuickValue,holeDraft,previewQuick,quickScope,scoreLabel,stepQuickValue,validValue,type HoleDraft,type QuickScope} from './quick-score'
import {opponentBalances,playerLabels} from './result-share-data'
import {normalizedName} from './player-names'
import './quick-live.css'

type Props={
  round:Saved; h:number; busy:boolean; undo?:()=>void
  dirty:(value:boolean)=>void
  save:(draft:HoleDraft,skip:boolean,toResult:boolean)=>Promise<boolean>
  jump:(h:number)=>void; photo:()=>void; result:()=>void
}
const won=(v:number)=>(v>0?'+':v<0?'−':'')+Math.abs(v).toLocaleString('ko-KR')+'원'
const getKey=(r:Saved,h:number)=>'notch-quick-hole:'+r.id+':'+h
function signature(r:Saved,h:number){
  return photoTargetKey(r)+':'+h
}
function resume(r:Saved,h:number) {
  try {
    const record=JSON.parse(sessionStorage.getItem(getKey(r,h))??'null')
    const d=record?.draft
    if(record?.base===signature(r,h)&&d&&[3,4,5].includes(d.par)&&
      (d.nearest===''||d.par===3&&r.players.some(p=>p.id===d.nearest))&&
      Array.isArray(d.values)&&d.values.length===r.players.length&&
      (d.confirmedE===undefined||Array.isArray(d.confirmedE)&&d.confirmedE.length<=r.players.length&&
        d.confirmedE.every((i:number)=>Number.isInteger(i)&&d.values[i]==='E'))&&
      d.values.every((v:unknown)=>typeof v==='string'&&v.length<32))return d as HoleDraft
  } catch { /* The scorecard remains usable without session storage. */ }
  return holeDraft(r,h)
}
export function QuickLive({round,h,busy,save,jump,photo,result,dirty,undo}:Props){
  const [base,setBase]=useState(round)
  const [d,set]=useState(()=>resume(round,h))
  const [shelf,setShelf]=useState<QuickScope>(()=>{
    try{return sessionStorage.getItem('notch-quick-total')===round.id?'total':'hole'}
    catch{return 'hole'}
  })
  function chooseShelf(value:QuickScope){
    setShelf(value)
    try{
      if(value==='total')sessionStorage.setItem('notch-quick-total',round.id)
      else sessionStorage.removeItem('notch-quick-total')
    }catch{ /* The current hole remains usable without preferences. */ }
  }
  // A backup may replace the roster without changing the round ID. Track
  // identity across reordering and fall back to the first remaining player.
  const [detailPlayer,setDetailPlayer]=useState(()=>round.players[0].id)
  const detailSeat=Math.max(0,base.players.findIndex(p=>p.id===detailPlayer))
  function setDetailSeat(seat:number){setDetailPlayer(base.players[seat].id)}
  const [storageWarning,warn]=useState(false)
  const [err,problem]=useState('')
  const [pending,setPending]=useState(false)
  const lock=useRef(false)
  const map=useRef<HTMLDetailsElement>(null),breakdown=useRef<HTMLDetailsElement>(null)
  function show(panel:HTMLDetailsElement|null){
    if(!panel)return
    panel.open=true
    panel.querySelector('summary')?.focus({preventScroll:true})
    panel.scrollIntoView({block:'start'})
  }
  const dirtyFlag=!sameJson(d,holeDraft(base,h))
  const stale=!sameJson(round,base)
  const different=stale&&dirtyFlag&&!pending
  const q=base.quick!,last=h===base.holes.length-1
  const existing=quickReport(base)
  const updating=base.scores[h].every(v=>v!==null)
  const firstMissing=base.scores.findIndex(row=>row.some(v=>v===null))
  const preview=previewQuick(base,h,d)
  const names=playerLabels(base)
  const earlier=(preview?.report.through??existing.through)>h+1
  const scope=shelf==='through'&&!earlier?'total':shelf
  const view=preview&&quickScope(preview,scope)
  const next=preview?.audit.notes[0]
  const completed=base.scores.filter(row=>!row.includes(null)).length
  const factor=preview?.audit.factor??existing.audit[h]?.factor??(existing.through===h?existing.nextFactor:undefined)
  const invalid=d.values.some(v=>!validValue(v))
  useEffect(()=>{
    if(stale&&!dirtyFlag&&!pending){setBase(round);set(holeDraft(round,h))}
  },[stale,dirtyFlag,pending,round,h])
  useEffect(()=>{
    dirty(dirtyFlag)
    if(!pending&&!stale){
      try{
        if(dirtyFlag)sessionStorage.setItem(getKey(base,h),JSON.stringify({base:signature(base,h),draft:d}))
        else sessionStorage.removeItem(getKey(base,h))
      }catch{if(dirtyFlag)warn(true)}
    }
    return ()=>dirty(false)
  },[d,base,h,dirtyFlag,pending,stale])
  function change(i:number,value:string){
    if(lock.current)return
    problem('')
    set(old=>editQuickValue(old,i,value,base.scores[h][i]===null))
  }
  function step(i:number,delta:1|-1){
    if(lock.current||!validValue(d.values[i]))return
    problem('')
    set(old=>stepQuickValue(old,i,delta))
  }
  function reset(){setBase(round);set(holeDraft(round,h));problem('');warn(false)}
  function select(target:number){
    if(target===h||lock.current)return
    if(dirtyFlag&&!window.confirm('현재 홀의 저장 전 변경을 버리고 이동할까요?'))return
    try{sessionStorage.removeItem(getKey(base,h))}catch{}
    dirty(false);jump(target)
  }
  async function submit(skip=false,toResult=false){
    if(lock.current||busy||stale)return
    const badIndex=d.values.findIndex(v=>!validValue(v)&&!(skip&&v===''))
    if(badIndex>=0){
      problem('타수를 1~99 사이로 입력하거나 E를 선택하세요.')
      document.getElementById('quick-strokes-'+badIndex)?.focus()
      return
    }
    lock.current=true;setPending(true)
    try{
      if(await save(d,skip,toResult)){
        try{sessionStorage.removeItem(getKey(base,h))}catch{}
        dirty(false)
      }else problem('변경을 저장하지 못했습니다. 입력을 유지했습니다.')
    } finally{lock.current=false;setPending(false)}
  }
  const changed=updating&&dirtyFlag&&preview
  const returning=existing.complete||last||preview?.report.complete===true
  const primaryLabel=returning?(updating?'정정 저장하고 결과 보기':'저장하고 결과 보기'):(h+1)+'번 홀 저장하고 다음 홀'
  return <div className="quick-live">
    <div className="ql-top">
      <div className="ql-title"><div><small>{base.title}</small><h2><button className="ql-open-map" aria-describedby="quick-hole-info" onClick={()=>show(map.current)}>{h+1}번 홀 <span>/ {base.holes.length}</span></button></h2></div>
        <strong>{factor?factor+'배':'정산 대기'}</strong></div>
      <span className="sr-only" id="quick-hole-info">{h+1}번 홀 · 파 {d.par}타 · {updating?'완료':'미완료'}</span>
      <div className="ql-par" role="group" aria-label="현재 홀 파">{[3,4,5].map(par=>
        <button type="button" key={par} aria-pressed={par===d.par} disabled={pending} onClick={()=>set(old=>({...old,par,nearest:par===3?old.nearest:''}))}>파{par}</button>)}</div>
      {preview?.audit.triggers.length?<p>직전 홀 {preview.audit.triggers.join(', ')}</p>:null}
      <progress aria-label="입력한 홀" value={completed} max={base.holes.length}/>
    </div>
    {different&&<div className="ql-alert" role="alert">다른 화면에서 이 기록이 변경됐습니다. 아래의 내 입력과 최신 점수를 대조하세요.
      <p>현재 저장값　{round.scores[h]?.map(v=>v??'미입력').join(' / ')}</p><button onClick={reset}>내 초안 버리고 다시 열기</button></div>}
    {storageWarning&&<small role="alert">이 탭에 임시 보관할 수 없습니다. 화면을 나가기 전에 저장하세요.</small>}
    {firstMissing>=0&&firstMissing<h&&<div className="ql-alert">{completed}개 홀 입력 · {existing.through?existing.through+'번 홀까지 정산했습니다.':'1번 홀 입력을 마치면 정산을 시작합니다.'} <button onClick={()=>select(firstMissing)}>{firstMissing+1}번 홀로</button></div>}
    <div className="ql-grid"><div className="ql-input">
      <div className="ql-intro"><h3>선수별 타수</h3><div role="group" aria-label="금액 보기">
        <button aria-pressed={scope==='hole'} onClick={()=>chooseShelf('hole')}>이번 홀</button>
        {earlier&&<button aria-pressed={scope==='through'} onClick={()=>chooseShelf('through')}>{h+1}번 홀까지</button>}
        <button aria-pressed={scope==='total'} onClick={()=>chooseShelf('total')}>누적</button></div></div>
      {view&&scope!=='hole'&&<p className="ql-basis">{view.label} 예상 순액</p>}
      {base.players.map((p,i)=>{
        const v=d.values[i],valid=validValue(v),strokes=v==='E'?d.par:Number(v),diff=strokes-d.par
        const amount=view?.amounts[i],name=names[i]
        return <section className="ql-player" key={p.id}>
          <div className="ql-person"><b>{name}</b><span>{valid?scoreLabel(d.par,strokes)+(diff===0?' E':diff>0?' +'+diff:' −'+(-diff)):'입력 필요'}{d.confirmedE?.includes(i)&&' 확인'}</span></div>
          <div className="ql-adjust">
            <button aria-label={name+' 한 타 줄이기'} disabled={pending||!valid||strokes===1} onClick={()=>step(i,-1)}>−</button>
            <input type="text" inputMode="numeric" autoComplete="off" maxLength={3} aria-label={name+' 타수'} data-score-input="" data-dirty={dirtyFlag?'true':undefined}
              id={'quick-strokes-'+i} aria-invalid={!valid} aria-describedby={valid?'quick-hole-info':'quick-hole-info quick-error-'+i} value={v==='E'?String(d.par):v} disabled={pending}
              onFocus={e=>e.target.select()} onChange={e=>change(i,e.target.value.trim().replace(/^e$/,'E'))} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/>
            <button aria-label={name+' 한 타 늘리기'} disabled={pending||!valid||strokes===99} onClick={()=>step(i,1)}>+</button>
          </div>
          <button className="ql-reset" disabled={pending} aria-pressed={v==='E'} aria-label={name+' 기본 파로'} onClick={()=>change(i,'E')}>E</button>
          <button type="button" className="ql-won" onClick={()=>{setDetailSeat(i);show(breakdown.current)}}
            aria-label={name+' '+(amount===undefined?'정산 대기':view?.label+' '+(amount>0?'받을 ':amount<0?'줄 ':'')+won(amount))+' · 계산 근거'} data-dir={amount===undefined?'':Math.sign(amount)}>{amount===undefined?'—':won(amount)}</button>
          {!valid&&<small id={'quick-error-'+i} className="ql-row-error">{v===''?'타수를 확인하거나 E를 눌러 주세요.':'1~99 사이의 정수만 입력해 주세요.'}</small>}
        </section>
      })}
      {d.par===3&&<div className="ql-near" role="group" aria-label="니어리스트">
        <h3>니어리스트</h3><p>온그린한 선수 중 핀에 가장 가까운 한 명</p>
        <button type="button" className="ql-no-near" disabled={pending} aria-pressed={d.nearest===''} onClick={()=>set(old=>({...old,nearest:''}))}>니어리스트 미선정</button>
        <div>{base.players.map((p,i)=><button type="button" key={p.id} disabled={pending} aria-pressed={d.nearest===p.id}
          onClick={()=>set(old=>({...old,nearest:old.nearest===p.id?'':p.id}))}><span>{i+1}번</span> {normalizedName(p.name)}</button>)}</div>
      </div>}
      <p className="ql-hint">금액을 누르면 계산 근거가 열립니다. E는 저장 시 파 {d.par}타로 기록됩니다.</p>
    </div>
    <div className="ql-side">
      {changed&&<details open className="ql-review"><summary>정정 후 누적 순액 예상</summary>
        {q.applied&&<p className="ql-basis">{changed.applied?'경기 후 핸디캡 적용 유지':'타수나 파를 고쳐 핸디캡을 해제합니다. 결과에서 다시 적용하세요.'}</p>}
        <p>저장 전 → 정정 후 · {changed.report.through}홀 정산</p>
        {base.players.map((p,i)=><p className="ql-change" key={p.id}><b>{names[i]}</b>　{won(existing.totals[i])} → <strong>{won(changed.report.totals[i])}</strong>
          {q.applied&&<small>핸디캡 적용 전　{won(existing.before[i])} → {won(changed.report.before[i])}</small>}</p>)}
        {existing.audit.map((a,i)=>a.factor!==changed.report.audit[i]?.factor&&changed.report.audit[i]&&<p key={i}>{i+1}번 홀 {a.factor}배 → {changed.report.audit[i].factor}배</p>)}
      </details>}
      <div aria-live="polite" className={'ql-factor'+(next?' double':'')}>{invalid?'비어 있거나 잘못된 타수를 확인하세요.':!preview?'미입력 홀부터 확인하세요.':last?'마지막 홀입니다. 저장 후 결과를 확인하세요.':next??'다음 홀 1배'}</div>
      <details ref={breakdown}><summary>금액과 계산 근거</summary>
        {view&&<div className="ql-detail">
          <p className="ql-basis">{view.label} 예상 순액 · {names[detailSeat]} 기준</p>
          <div><select aria-label="계산 근거 선수" value={detailSeat} onChange={e=>setDetailSeat(Number(e.target.value))}>
            {names.map((name,i)=><option key={i} value={i}>{name}</option>)}
          </select><strong>{won(view.amounts[detailSeat])}</strong></div>
          {opponentBalances(view.entries,detailSeat).map(({seat,points})=><details key={seat}>
            <summary>{names[seat]}{points>0?'에게 받을 금액':points<0?'에게 줄 금액':' 상대 순액'}　{won(points)}</summary>
            {view.entries.filter(e=>e.from===seat&&e.to===detailSeat||e.from===detailSeat&&e.to===seat).map((e,i)=>
              <p key={i}>{e.game!=='after'&&e.hole+'번 홀 · '}{e.reason} = {won(e.to===detailSeat?e.points:-e.points)}</p>)}
          </details>)}
          {!view.entries.some(e=>e.to===detailSeat||e.from===detailSeat)&&<p>이 선수와 주고받을 금액이 없습니다.</p>}
        </div>}
        <p>1타 {won(q.unit)} · 버디 {won(q.birdie)} · 니어리스트 {won(q.near)} · 경기 후 핸디캡 1타 {won(q.handicap)}</p>
        <p>버디는 정산할 때만 한 타를 더 줄입니다. 보너스는 상대마다 지급하며 배수를 적용하지 않습니다.</p>
        <p>버디 또는 파3에서 5타, 파4에서 7타, 파5에서 8타 이상이면 다음 홀만 2배입니다.</p>
        {preview&&scope==='hole'&&base.players.map((p,i)=>{
          const rows=preview.entries.filter(e=>e.to===i||e.from===i)
          const amount=(game:string)=>rows.reduce((sum,e)=>sum+(e.game===game?(e.to===i?1:-1)*e.points:0),0)
          return <p key={p.id}><b>{names[i]}</b>　실제 {d.values[i]==='E'?d.par:d.values[i]}타 · 정산 {preview.audit.net[i]}타<br/>
            타차 {won(amount('stroke'))} · 버디 {won(amount('birdie'))} · 니어리스트 {won(amount('near'))}</p>
        })}
      </details>
      <details className="ql-map" ref={map}><summary>전체 홀 보기 · 점수 정정</summary>
        <div>{base.holes.map((hole,i)=><button key={i} aria-current={i===h?'step':undefined} aria-label={i+1+'번 홀 편집'} aria-describedby={'quick-map-'+i} onClick={()=>select(i)}>
          {i+1}홀 <small id={'quick-map-'+i}>파 {hole.par}타 · {base.scores[i].includes(null)?'미완료':'완료'}</small></button>)}</div>
        <div className="ql-scorecard" tabIndex={0} role="region" aria-label="전체 스코어카드"><table><thead><tr><th>홀</th>{base.players.map((p,i)=><th key={p.id}>{names[i]}</th>)}</tr></thead>
          <tbody>{base.scores.map((row,i)=><tr key={i}><th>{i+1}</th>{row.map((v,s)=><td key={s}>{v??'—'}</td>)}</tr>)}</tbody></table></div>
      </details>
      <div className="ql-other"><button onClick={photo}>사진 교정</button><button onClick={result}>저장된 결과</button></div>
      <details><summary>다른 저장 방법</summary>
        {!returning&&<button disabled={pending||busy||different} onClick={()=>void submit(false,true)}>현재 홀 저장하고 결과 보기</button>}
        {!updating&&<><p>직접 입력한 타수와 누른 E만 저장합니다. 아직 확인하지 않은 기본 E는 빈칸으로 남습니다.</p>
          <button disabled={pending||busy||different} onClick={()=>void submit(true,returning)}>미입력으로 넘기기</button></>}
        {dirtyFlag&&<button onClick={reset} disabled={pending}>변경 취소</button>}
      </details>
    </div></div>
    <div className="ql-footer">
      {(err||undo&&!dirtyFlag)&&<div>{err&&<span role="alert">{err}</span>}{undo&&!dirtyFlag&&<button onClick={undo}>직전 홀 저장 취소</button>}</div>}
      <button type="button" className="primary" onClick={e=>{if(e.detail<2)void submit(false,returning)}} onKeyDown={e=>{if(e.repeat)e.preventDefault()}} disabled={pending||busy||different}>{pending?'저장 중…':primaryLabel}</button>
    </div>
  </div>
}
