import {useRef,useState} from 'react'
import type {Saved} from './records'
import type {Entry} from './engine'
import {quickReport,type QuickReport} from './quick-engine'
import {scoreLabel} from './quick-score'
import {ResultShare} from './result-share'
import {opponentBalances,playerLabels,signedPoints} from './result-share-data'
import './quick-result.css'

type QuickResultProps={
  round:Saved
  setApplied:(apply:boolean)=>Promise<boolean>
  edit:(hole:number)=>void
  finish:()=>Promise<boolean>
  correct:()=>Promise<boolean>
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
  const total=report.totals[seat]
  return <details className="qr-person" onToggle={e=>setExpanded(e.currentTarget.open)}>
    <summary>
      <span className="qr-line">
        <span>{names[seat]}<small>{played?report.gross[seat]+'타':'타수 미입력'}{!report.complete&&' · '+played+'홀 입력'}</small></span>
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

export function QuickResult({round,setApplied,edit,finish,correct}:QuickResultProps){
  const report=round.final ? round.final as QuickReport : quickReport(round)
  const q=round.quick!
  const names=playerLabels(round)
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
      <p>{report.through?report.through+'번 홀까지 순서대로 정산했습니다.':'1번 홀부터 전원의 타수가 있어야 정산됩니다.'} 총타에는 입력한 모든 타수가 포함됩니다.</p>
      <button className="qr-action" type="button" disabled={busy} onClick={()=>edit(report.through)}>{report.through+1}번 홀 입력하기</button>
    </div>}
    <div className="qr-card qr-players">
      <h3>개인별 누적 순액</h3>
      <p role="status">{q.applied?'경기 후 핸디캡 적용 후':round.final&&q.handicap?'경기 후 핸디캡 미적용':report.complete&&q.handicap?'경기 후 핸디캡 적용 전':'입력한 타수 기준'} · 이름을 누르면 상대별 내역을 볼 수 있습니다.</p>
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
    <ResultShare key={round.id} round={round} report={report}/>
    <HoleBreakdown round={round} report={report} names={names} edit={edit} disabled={busy}/>
  </section>
}
