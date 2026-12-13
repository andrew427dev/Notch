import {useRef,useState,useId,useLayoutEffect} from 'react'
import {sameJson,type Saved} from './records'
import {parseQuickRate,previewQuickRates,priceFields,type QuickRates} from './quick-rates'
import type {Entry} from './engine'
import {quickReport,type QuickReport} from './quick-engine'
import {scoreLabel} from './quick-score'
import {ResultShare} from './result-share'
import {opponentBalances,playerLabels,settlementScope,signedPoints} from './result-share-data'
import './quick-result.css'

type QuickResultProps={
  round:Saved
  setApplied:(apply:boolean)=>Promise<boolean>
  edit:(hole:number)=>void
  finish:()=>Promise<boolean>
  correct:()=>Promise<boolean>
  saveRates:(rates:QuickRates)=>Promise<boolean>
}
const won=(n:number)=>n.toLocaleString('ko-KR')+'원'
const signedWon=(n:number)=>signedPoints(n)+'원'
const direction=(n:number)=>n>0?'받을 금액':n<0?'줄 금액':'순액 균형'
const amountFor=(e:Entry,i:number)=>e.to===i?e.points:e.from===i?-e.points:0

function Opponents({seat,entries,names}:{seat:number,entries:Entry[],names:string[]}){
  const pairs=opponentBalances(entries,seat)
  if(!pairs.length)return <p>이 선수와 주고받을 금액이 없습니다.</p>
  return <div className="qr-opponents">
    <p>{names[seat]} 기준 상대별 금액입니다. 상대 이름을 누르면 계산 내역을 볼 수 있습니다.</p>
    {pairs.map(({seat:other,points})=><details key={other}>
      <summary><span>{names[other]}</span><strong>{direction(points)} {won(Math.abs(points))}</strong></summary>
      {entries.filter(e=>(e.from===seat&&e.to===other)||(e.to===seat&&e.from===other)).map((e,i)=>
        <div className="qr-line" key={i}>
          <span>{e.game!=='after'&&e.hole+'번 홀 · '}{e.reason}</span>
          <b>{signedWon(amountFor(e,seat))}</b>
        </div>)}
    </details>)}
  </div>
}

function PlayerRow({round,report,names,seat}:{round:Saved,report:QuickReport,names:string[],seat:number}){
  const [expanded,setExpanded]=useState(false)
  const played=round.scores.filter(row=>row[seat]!==null).length
  const player=<span>{names[seat]}<small>{played?report.gross[seat]+'타':'타수 미입력'}{!report.complete&&' · '+played+'홀 입력'}</small></span>
  if(!report.through)return <div className="qr-person qr-waiting qr-line">{player}<strong>정산 대기</strong></div>
  const total=report.totals[seat]
  return <details className="qr-person" onToggle={e=>setExpanded(e.currentTarget.open)}>
    <summary>
      <span className="qr-line">
        {player}
        <span className="qr-total" data-sign={Math.sign(total)}><small>{direction(total)}</small>{signedWon(total)}</span>
      </span>
      {round.quick!.applied&&<span className="qr-adjust">
        <span>적용 전 {signedWon(report.before[seat])}</span><span>조정 {signedWon(report.adjustments[seat])}</span>
      </span>}
    </summary>
    {expanded&&<Opponents seat={seat} entries={report.entries} names={names}/>}
  </details>
}

function HoleBreakdown({round,report,names,edit,disabled}:{round:Saved,report:QuickReport,names:string[],edit:QuickResultProps['edit'],disabled:boolean}){
  const [expanded,setExpanded]=useState(false)
  const quick=round.quick!
  return <details className="qr-holes" onToggle={e=>setExpanded(e.currentTarget.open)}>
    <summary>{round.final?'홀별 정산 근거':'홀별 정산 근거 · 점수 수정'}</summary>
    {expanded&&<>
      <p>타차는 1타당 {won(quick.unit)}입니다. 버디는 실제 타수보다 1타 적게 계산합니다. 배판은 타차에만 적용됩니다.</p>
      <p>버디 보너스 {won(quick.birdie)} · 니어리스트 보너스 {won(quick.near)}</p>
      {quick.applied&&<p>경기 후 핸디캡은 홀별 금액과 별도로 정산했습니다.</p>}
      {round.holes.map(({par},h)=>{
        const audit=report.audit[h]
        const entries=report.entries.filter(e=>e.hole===h+1&&e.game!=='after')
        const incomplete=round.scores[h].some(n=>n===null)
        return <div key={h} className="qr-hole">
          <details>
            <summary>{h+1}번 홀 · 파{par} · {audit?audit.factor+'배':incomplete?'미입력':'정산 대기'}</summary>
            {audit?.triggers.length>0&&<p>이전 홀 배판 사유 · {audit.triggers.join(', ')}</p>}
            {!audit&&!incomplete&&<p>{report.through+1}번 홀부터 빈 타수를 채우면 정산됩니다.</p>}
            {round.players.map((p,i)=>{
              const score=round.scores[h][i]
              const amount=entries.reduce((sum,e)=>sum+amountFor(e,i),0)
              return <div className="qr-line" key={p.id}>
                <span>{names[i]}{p.id===quick.nearest[h]&&' · 니어리스트'}
                  <small>{score===null?'미입력':score+'타 · '+scoreLabel(par,score)}
                    {audit&&audit.net[i]!==score&&' · 정산 '+audit.net[i]+'타'}
                  </small>
                </span>
                {audit&&<strong>{signedWon(amount)}</strong>}
              </div>
            })}
            {audit?.notes.map((note,i)=><p key={i}>{note}</p>)}
            {audit?.discarded.length>0&&<p>마지막 홀의 배판 조건은 이월되지 않습니다.</p>}
          </details>
          {!round.final&&<button type="button" disabled={disabled} onClick={()=>edit(h)}
            aria-label={(h+1)+'번 홀 '+(incomplete?'입력':'수정')}>{incomplete?'입력':'수정'}</button>}
        </div>
      })}
    </>}
  </details>
}

function RateEditor({round,saveRates,close}:{round:Saved,saveRates:QuickResultProps['saveRates'],close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null)
  const titleId=useId()
  const [base]=useState(round)
  const q=base.quick!
  const names=playerLabels(base)
  const [values,setValues]=useState(()=>({
    unit:q.unit.toLocaleString('ko-KR'),birdie:q.birdie.toLocaleString('ko-KR'),
    near:q.near.toLocaleString('ko-KR'),handicap:q.handicap.toLocaleString('ko-KR')
  }))
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const lock=useRef(false)
  const stale=!sameJson(round,base)
  const rates={unit:parseQuickRate(values.unit),birdie:parseQuickRate(values.birdie),
    near:parseQuickRate(values.near),handicap:parseQuickRate(values.handicap)}
  const valid=priceFields.every(([key])=>Number.isFinite(rates[key]))
  const preview=valid?previewQuickRates(base,rates):undefined
  const before=base.final??quickReport(base)
  useLayoutEffect(()=>{
    const panel=dialog.current!
    panel.showModal()
    return ()=>panel.close()
  },[])
  function update(key:keyof QuickRates,value:string){
    setValues(prev=>({...prev,[key]:value}))
    setError('')
  }
  async function save(){
    if(lock.current||stale||!preview?.changed)return
    lock.current=true
    setBusy(true)
    setError('')
    try{
      if(await saveRates(rates))close()
      else setError('금액을 저장하지 못했습니다. 입력값을 유지했습니다. 기록을 확인한 뒤 다시 시도하세요.')
    }catch(e){
      setError(e instanceof Error?e.message:'금액을 저장하지 못했습니다. 다시 시도하세요.')
    }finally{lock.current=false;setBusy(false)}
  }
  return <dialog className="qr-rates" ref={dialog} aria-labelledby={titleId} data-dirty={!valid||!!preview?.changed}
    onCancel={e=>{e.preventDefault();if(!lock.current)close()}}>
    <div className="qr-rate-heading">
      <h2 id={titleId} tabIndex={-1} autoFocus>정산 금액 {base.final?'정정':'수정'}</h2>
      <button type="button" onClick={close} disabled={busy}>닫기</button>
    </div>
    <p>{base.final?'확정 원본은 보관하고 정정 사본에 새 금액을 적용합니다.':'기존 라운드 전체에 새 금액을 적용합니다.'} 선수와 타수, 파, 니어리스트는 유지됩니다.</p>
    <div className="qr-rate-grid">
      {priceFields.map(([key,label,off])=>{
        const value=rates[key],ok=Number.isFinite(value)
        const id=titleId+'-'+key
        return <div key={key}>
          <label htmlFor={id}>{label}</label>
          <div className="qr-rate-input">
            <input id={id} value={values[key]} inputMode="numeric" autoComplete="off" maxLength={40}
              disabled={busy||stale} aria-invalid={!ok} aria-describedby={id+'-hint'}
              onFocus={e=>e.target.select()} onChange={e=>update(key,e.target.value)}
              onBlur={()=>{if(ok)update(key,value.toLocaleString('ko-KR'))}}/>
            <span>원</span>
          </div>
          <small id={id+'-hint'}>{!ok?'0~9,999,999원 사이 정수를 입력하세요.':
            '기존 '+won(q[key])+(value===0?' · '+off:'')}</small>
        </div>
      })}
    </div>
    {stale?<p role="alert">다른 화면에서 기록이 변경됐습니다. 이 창을 닫고 최신 결과를 확인한 뒤 수정하세요.</p>:
      preview&&<div className="qr-rate-preview">
        <h3>개인별 순액 비교</h3>
        <p role="status">{before.complete?'전체 '+before.through+'홀':before.through?before.through+'번 홀까지 정산한 금액':'아직 정산된 홀이 없습니다.'}
          {preview.quick.applied?' · 경기 후 핸디캡 적용 후':q.applied?' · 0원으로 변경하면 핸디캡이 해제됩니다.':
           rates.handicap?' · 핸디캡 미적용. 모든 홀 입력 후 결과에서 적용할 수 있습니다.':' · 핸디캡 사용 안 함'}</p>
        {!!before.through&&names.map((name,i)=>{
          const total=preview.report.totals[i],delta=total-before.totals[i]
          return <div key={base.players[i].id} className="qr-rate-diff">
            <div className="qr-line"><b>{name}</b><strong data-sign={Math.sign(delta)}>차액 {signedWon(delta)}</strong></div>
            <div className="qr-line"><span>변경 전 {signedWon(before.totals[i])}</span><span>변경 후 {signedWon(total)}</span></div>
          </div>
        })}
      </div>}
    {!stale&&error&&<p role="alert">{error}</p>}
    <div className="qr-rate-actions">
      <button type="button" disabled={busy} onClick={close}>취소</button>
      <button type="button" className="qr-action" disabled={busy||stale||!preview?.changed} onClick={save}>
        {busy?'저장 중…':base.final?'금액 정정 사본 만들기':'변경 금액 저장'}
      </button>
    </div>
  </dialog>
}

export function QuickResult({round,setApplied,edit,finish,correct,saveRates}:QuickResultProps){
  const report=round.final ? round.final as QuickReport : quickReport(round)
  const q=round.quick!
  const names=playerLabels(round)
  const [editingRates,setEditingRates]=useState(false)
  const locked=useRef(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  async function run(action:()=>Promise<boolean>){
    if(locked.current)return
    locked.current=true
    setBusy(true)
    setError('')
    try{await action()}
    catch(e){setError(e instanceof Error?e.message:'변경 내용을 저장하지 못했습니다. 다시 시도해 주세요.')}
    finally{locked.current=false;setBusy(false)}
  }
  return <section className="quick-result" aria-label="간편 정산 결과">
    <div className="qr-head">
      <strong>{round.previous&&'정정판 · '}{round.final?'확정 결과':report.complete?'확정 전':'진행 중'} · {report.through}/{round.holes.length}홀 정산</strong>
      <h2>{round.title}</h2>
      <p>{round.date} · {names.length}명{round.environment&&' · '+(round.environment==='field'?'필드':'스크린')}</p>
    </div>
    {!report.complete&&<div className="qr-card">
      <p>{settlementScope(report.through,'누적 순액')}</p>
      <button className="qr-action" type="button" disabled={busy} onClick={()=>edit(report.through)}>{report.through+1}번 홀 입력하기</button>
    </div>}
    <div className="qr-card qr-players">
      <h3>개인별 누적 순액</h3>
      {!!report.through&&<p role="status">{q.applied?'경기 후 핸디캡 적용 후':round.final&&q.handicap?'경기 후 핸디캡 미적용':report.complete&&q.handicap?'경기 후 핸디캡 적용 전':report.complete?'입력한 타수 기준':report.through+'번 홀까지 정산'} · 이름을 누르면 상대별 내역을 볼 수 있습니다.</p>}
      {round.players.map((p,i)=><PlayerRow key={p.id} round={round} report={report} seat={i} names={names}/>)}
      <div className="qr-handicap">
        <h3>경기 후 핸디캡</h3>
        {q.handicap?<p>모든 선수의 총타를 일대일로 비교합니다. 적게 친 사람이 많이 친 사람에게 1타 차이마다 {won(q.handicap)}을 지급합니다.</p>:<p>이번 라운드는 핸디캡을 사용하지 않습니다.</p>}
        {!!q.handicap&&!report.complete&&<p>모든 홀을 입력한 뒤 적용 여부를 선택할 수 있습니다.</p>}
        {!!q.handicap&&report.complete&&!round.final&&
          <button type="button" disabled={busy} onClick={()=>run(()=>setApplied(!q.applied))}>
            {q.applied?'핸디캡 적용 취소':'경기 후 핸디캡 적용'}
          </button>}
      </div>
    </div>
    {error&&<p role="alert">{error}</p>}
    {report.complete&&<div className="qr-card">
      {round.final?<><p>확정본은 그대로 보관됩니다. 점수나 핸디캡을 바꾸려면 정정 사본을 만드세요.</p>
        <button type="button" disabled={busy} onClick={()=>run(correct)}>정정 사본 만들기</button></>:
        <><p>{q.handicap&&!q.applied?'핸디캡을 적용하지 않은 순액으로 확정합니다. ':''}확정 후에는 정정 사본에서 수정할 수 있습니다.</p>
        <button className="qr-action" type="button" disabled={busy} onClick={()=>run(finish)}>결과 확정</button></>}
    </div>}
    <div className="qr-card qr-prices">
      <h3>정산 금액</h3>
      <p>1타 {won(q.unit)} · 버디 {won(q.birdie)} · 니어리스트 {won(q.near)} · 경기 후 핸디캡 1타 {won(q.handicap)}</p>
      <button type="button" disabled={busy} aria-haspopup="dialog" onClick={()=>setEditingRates(true)}>
        {round.final?'정산 금액 정정':'정산 금액 수정'}
      </button>
      {editingRates&&<RateEditor round={round} saveRates={saveRates} close={()=>setEditingRates(false)}/>}
    </div>
    <ResultShare key={round.id} round={round} report={report}/>
    <HoleBreakdown round={round} report={report} names={names} edit={edit} disabled={busy}/>
  </section>
}
