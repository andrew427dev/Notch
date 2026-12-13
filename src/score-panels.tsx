import {useState} from 'react'
import type {Entry} from './engine'
import type {Saved} from './records'
import {playerLabels,labeledReason,opponentBalances,balanceDirection,settlementScope} from './result-share-data'
import './result-share.css'

const signed=(v:number)=>(v>0?'+':'')+v.toLocaleString('ko-KR')
function subtotal(scores:(number|null)[]){
  const played=scores.filter((n):n is number=>n!==null)
  return played.length?played.reduce((a,b)=>a+b,0):'—'
}

export function CourseTable({round,hole,select,disabled=false}:{round:Saved;hole:number;select:(h:number)=>void;disabled?:boolean}){
  const labels=playerLabels(round)
  return <section className="course-board" aria-label="홀 선택용 전체 스코어카드"><h2>Gross 타수</h2>
    {[0,9].filter(start=>start<round.holes.length).map(start=>{
      const holes=round.holes.slice(start,start+9)
      return <div className="table-scroll" key={start} role="region" aria-label={start?'후반 타수':'전반 타수'} tabIndex={0}><table>
        <caption>{start?'후반':'전반'}</caption><thead><tr><th scope="col">선수</th>{holes.map((v,i)=><th scope="col" key={i} data-selected={hole===start+i}><button disabled={disabled} aria-label={(start+i+1)+'번 홀 편집'} aria-pressed={hole===start+i} onClick={()=>select(start+i)}>{start+i+1}<small>P{v.par}</small></button></th>)}<th>소계</th></tr></thead>
        <tbody>{round.players.map((p,seat)=><tr key={p.id}><th scope="row">{labels[seat]}</th>{holes.map((_,i)=><td data-selected={hole===start+i} key={i}>{round.scores[start+i][seat]??'—'}</td>)}<td>{subtotal(round.scores.slice(start,start+9).map(row=>row[seat]))}</td></tr>)}</tbody>
      </table></div>
    })}<small>— 미입력 · 소계는 입력된 타수의 합계</small></section>
}
export function Standings({round,totals,entries,stable,showSettlement}:{round:Saved;totals:number[];entries:Entry[];stable:Record<string,number[]>;showSettlement:boolean}){
  const labels=playerLabels(round)
  const players=round.players.map((player,i)=>({...player,name:labels[i]}))
  const order=players.map((player,seat)=>{
    const scores=round.scores.map(row=>row[seat])
    return {player,seat,points:totals[seat],gross:subtotal(scores),played:scores.filter(score=>score!==null).length}
  }).sort((a,b)=>b.points-a.points)
  const [picked,pick]=useState<string>()
  const selected=order.find(row=>row.player.id===picked)??order[0]
  const pairs=opponentBalances(entries,selected.seat)
  const games=round.rules.games
  const gap=round.scores.findIndex(row=>row.includes(null))
  return <>{showSettlement&&gap>0&&games.some(game=>game.type!=='match')&&<p className="save-hint">{settlementScope(gap,'순포인트')}</p>}
  {games.map((game,index)=>{
    if(game.type!=='stableford')return null
    const points=stable[game.id]
    // A decided match may still be waiting for strokes while Stableford already has scores.
    if(!points)return null
    const rows=players.map((player,seat)=>({player,points:points[seat]})).sort((a,b)=>b.points-a.points)
    const title='스테이블포드 경기점수'+(games.length>1?' · 게임 '+(index+1):'')
    return <section className="rank-panel" key={game.id} aria-label={title}><h2>{title}</h2>
      <p>{gap>0&&gap+'번 홀까지 반영 · '}높은 경기점수가 앞섭니다. 선수 간 정산포인트(P)와 별도로 집계합니다.</p>
      <table className="ranking"><thead><tr><th scope="col">순위</th><th scope="col">선수</th><th scope="col">경기점수</th></tr></thead><tbody>
        {rows.map(({player,points})=><tr key={player.id}><td>{rows.findIndex(row=>row.points===points)+1}</td><th scope="row">{player.name}</th><td>{points.toLocaleString('ko-KR')}점</td></tr>)}
      </tbody></table>
    </section>
  })}
  {showSettlement&&<div className="result-grid result-settlement"><section className="ledger-box" aria-label="선택한 선수의 상대별 장부">
    <label>장부를 볼 선수<select aria-label="장부를 볼 선수" value={selected.player.id} onChange={event=>pick(event.target.value)}>{players.map(player=><option key={player.id} value={player.id}>{player.name}</option>)}</select></label>
    <h2>{selected.player.name}</h2><strong>{signed(selected.points)} P</strong>
    <p>{selected.points>0?'받을 순포인트':selected.points<0?'줄 순포인트':'순포인트 균형'}{round.rules.rate!==1?` · 환산 ${signed(selected.points*round.rules.rate)} (1 P × ${round.rules.rate.toLocaleString('ko-KR')})`:''}</p>
    <small>선택한 선수 기준입니다. 실제 지급 완료를 뜻하지 않습니다.</small>
    {pairs.length?pairs.map(({seat:other,points:value})=><details className="ledger-line" key={other}><summary><span>{labels[other]} 상대<small>{value>0?'상대에게 받을':value<0?'상대에게 줄':'주고받을'} 포인트 · 근거 보기</small></span><b>{balanceDirection(value)} {Math.abs(value).toLocaleString('ko-KR')} P</b></summary>
      {entries.filter(e=>(e.from===other&&e.to===selected.seat)||(e.to===other&&e.from===selected.seat)).map((e,i)=>
        <p key={i}>{e.hole}번 홀 · {labeledReason(e.reason,round.rules)} = {signed(e.to===selected.seat?e.points:-e.points)} P</p>)}</details>):<p>집계된 선수 간 포인트가 없습니다.</p>}
    </section><section className="rank-panel"><h2>선수별 정산포인트 (P)</h2>
    <table className="ranking"><thead><tr><th>순위</th><th>선수</th><th>총타수</th><th>포인트</th></tr></thead><tbody>
      {order.map(({player,seat,points,gross,played})=><tr key={player.id} data-selected={selected.seat===seat}><td>{order.findIndex(x=>x.points===points)+1}</td>
        <th scope="row"><button onClick={()=>pick(player.id)} aria-label={player.name+' 상대별 장부'} aria-pressed={selected.seat===seat}>{player.name}</button></th>
        <td>{gross}{(!round.final||played<round.holes.length)&&<small>입력분 {played}/{round.holes.length}홀</small>}</td><td><b>{signed(points)}</b>{round.rules.rate!==1&&<small>환산 {signed(points*round.rules.rate)}</small>}</td></tr>)}
    </tbody></table></section></div>}</>
}
