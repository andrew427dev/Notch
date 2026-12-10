import type {calculate,Entry,Rules} from './engine.ts'
import type {Saved} from './records.ts'
import {readableReason} from './ux.ts'
import {games} from './game-labels.ts'

export type RoundReport=ReturnType<typeof calculate>
export const signedPoints=(value:number)=>(value>0?'+':'')+value.toLocaleString('ko-KR')

// Only the exact stroke formula is relabelled. Other game rules, bonuses and
// cap adjustments retain the engine's explanation and operands unchanged.
export function labeledReason(reason:string,rules:Rules){
  return readableReason(reason,rules).replace(/^타차 (\d+) × (\d+) × (\d+)$/,'타차 $1 × 기준 $2 P × 배수 $3')
}

export function opponentBalances(entries:Entry[],seat:number){
  const balances=new Map<number,number>()
  for(const entry of entries){
    if(entry.from!==seat&&entry.to!==seat)continue
    const other=entry.from===seat?entry.to:entry.from
    balances.set(other,(balances.get(other)??0)+(entry.to===seat?entry.points:-entry.points))
  }
  return [...balances].map(([seat,points])=>({seat,points})).sort((a,b)=>b.points-a.points||a.seat-b.seat)
}

export const balanceDirection=(points:number)=>points>0?'받을':points<0?'줄':'주고받을'
const singleLine=(value:string)=>value.replace(/[\u0000-\u001f\u007f]/g,' ').trim()

export function resultShareText(round:Saved,report:RoundReport,includeNames=true){
  // A finalized report is authoritative even if a caller has another report.
  const result=round.final??report
  const names=round.players.map((player,index)=>includeNames?singleLine(player.name):`참가자 ${index+1}`)
  const state=round.final?'확정 결과':'잠정 결과'
  const lines=[
    `Notch · ${state}${round.previous?' · 정정판':''}`,
    singleLine(round.title),
    `${round.date} · ${round.environment==='field'?'필드':round.environment==='screen'?'스크린':'환경 미기록'} · ${round.players.length}명 · ${round.holes.length}홀`,
    `정산 반영 ${result.through}/${round.holes.length}홀 · ${round.rules.games.map(game=>games[game.type]).join(' + ')}`,
    `타수 기준: ${round.rules.basis==='net'?'네트':'총타'} · 환산 기준: 1 P × ${round.rules.rate.toLocaleString('ko-KR')}`,
    round.final?'확정 당시 장부입니다.':'진행 중인 잠정 장부이며 점수에 따라 달라질 수 있습니다.',
    '', '선수별 총타 · 순포인트'
  ]
  for(let seat=0;seat<round.players.length;seat++){
    const scores=round.scores.map(row=>row[seat]).filter((value):value is number=>value!==null)
    const gross=scores.length?`${scores.reduce((sum,value)=>sum+value,0)}타`:'타수 미입력'
    lines.push(`${names[seat]} · ${gross} (${scores.length}/${round.holes.length}홀 입력) · ${signedPoints(result.totals[seat])} P${round.rules.rate!==1?` · 환산 ${signedPoints(result.converted[seat])}`:''}`)
  }
  round.rules.games.forEach((game,index)=>{
    if(game.type!=='stableford')return
    const points=result.stable[game.id]
    if(!points)return
    lines.push('',`스테이블포드 경기점수 · 게임 ${index+1}`,...names.map((name,seat)=>`${name}: ${points[seat].toLocaleString('ko-KR')}점`))
  })
  lines.push('','상대별 장부 · 실제 지급 여부와 별개')
  let pairs=0
  for(let seat=0;seat<names.length;seat++)for(const balance of opponentBalances(result.entries,seat)){
    if(balance.seat<=seat||balance.points===0)continue
    const payer=balance.points>0?balance.seat:seat,receiver=balance.points>0?seat:balance.seat
    lines.push(`${names[payer]} → ${names[receiver]}: ${Math.abs(balance.points).toLocaleString('ko-KR')} P`)
    pairs++
  }
  if(!pairs)lines.push('선수 사이에 주고받을 포인트가 없습니다.')
  lines.push('','+ 받을 순포인트 / − 줄 순포인트 · 실제 송금·지급 상태를 뜻하지 않습니다.')
  return lines.join('\n')
}

export function resultShareFilename(round:Saved,extension:'png'|'txt'){
  const title=round.title.replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g,'-').slice(0,60)
  return `Notch-${round.date}-${title}-${round.final?'확정':'잠정'}${round.previous?'-정정':''}.${extension}`
}

// Shared wrapping policy lets image rendering grow vertically for long Korean
// names and eight-player ledgers; it never truncates a name or a result row.
export function wrapShareLines(text:string,maxWidth:number,measure:(text:string)=>number){
  const output:string[]=[]
  for(const paragraph of text.split('\n')){
    if(!paragraph){output.push('');continue}
    const characters=Array.from(paragraph)
    let offset=0
    while(offset<characters.length){
      let low=1,high=characters.length-offset
      // Shaping every growing prefix repeatedly is slow for CJK fallback fonts.
      // Locate a fitting line with logarithmic measurements instead.
      while(low<high){
        const middle=Math.ceil((low+high)/2)
        if(measure(characters.slice(offset,offset+middle).join(''))<=maxWidth)low=middle
        else high=middle-1
      }
      output.push(characters.slice(offset,offset+low).join(''))
      offset+=low
    }
  }
  return output
}
