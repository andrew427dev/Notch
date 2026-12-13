import {matchProgress,type calculate,type Entry,type Rules} from './engine.ts'
import type {QuickReport} from './quick-engine.ts'
import type {Saved} from './records.ts'
import {readableReason} from './ux.ts'
import {activeRuleNotes,gameLabel,gameSummary} from './setup-summary.ts'
import {games} from './game-labels.ts'
import {normalizedName} from './player-names.ts'

export type RoundReport=ReturnType<typeof calculate>
export const signedPoints=(value:number)=>(value>0?'+':'')+value.toLocaleString('ko-KR')

// Only the exact stroke formula is relabelled. Other game rules, bonuses and
// cap adjustments retain the engine's explanation and operands unchanged.
export function labeledReason(reason:string,rules:Rules){
  return readableReason(reason,rules).replace(/^타차 (\d+) × (\d+) × (\d+)$/,'타차 $1 × 기준 $2 P × 배수 $3')
}

export function entryReason(entry:Entry,rules:Rules,names:string[],includeGame=false){
  const game=rules.games.find(g=>g.id===entry.game)
  const label=game?.type==='match'&&rules.games.length>1?gameLabel(rules,game,names):game&&includeGame?games[game.type]:''
  return (label?label+' · ':'')+labeledReason(entry.reason,rules)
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

/** Seats distinguish names that look identical after whitespace or Unicode normalization. */
export function playerLabels(round: Pick<Saved,'players'>): string[] {
  const names=round.players.map(p=>normalizedName(p.name))
  if(new Set(names).size===names.length)return names
  return names.map((name,index)=>(index+1)+'번 '+name)
}

export type ShareOptions={includeTitle?:boolean,includeDate?:boolean}
const shareTitle=(round:Saved,options:ShareOptions)=>{
  if(options.includeTitle===false)return ''
  const title=singleLine(round.title)
  // The default round title itself contains its ISO date.
  return options.includeDate===false?title.replaceAll(round.date,'').trim():title
}
const money=(n:number)=>signedPoints(n)+'원'

function appliedScope(through:number,unit:'누적 순액'|'순포인트'){
  const range=through===1?'1번 홀':'1~'+through+'번 홀'
  return (unit==='누적 순액'?'누적 순액은 ':'순포인트는 ')+range+'만 반영합니다.'
}

// Gross strokes include later entries. Settlement stops at the first gap.
export function settlementScope(through:number,unit:'누적 순액'|'순포인트'){
  const scope=through?appliedScope(through,unit):'정산 대기 · 아직 정산된 홀이 없습니다.'
  return scope+' '+(through+1)+'번 홀부터 비어 있는 타수를 입력하세요. 총타는 입력한 모든 타수의 합계입니다.'
}

// Match completion is independent of both the number of full scorecards and
// the posted amount. A draw or a capped award can leave no ledger entry.
export function matchOutcomeLines(round:Saved,names:string[]){
  const lines:string[]=[]
  round.rules.games.forEach((game,index)=>{
    if(game.type!=='match')return
    const [a,b]=game.pair!
    const {lead,played,closed}=matchProgress(round,game)
    const label=(round.rules.games.length>1?'게임 '+(index+1)+' · ':'')+names[a]+' / '+names[b]+' · 매치 '
    const unit=round.rules.games.length>1?' · 기준 '+game.unit.toLocaleString('ko-KR')+' P':''
    if(!played){lines.push(label+'시작 전'+unit);return}
    const outcome=lead?names[lead>0?a:b]+' '+Math.abs(lead)+'홀 차 '+(closed?'승리':'우세'):closed?'무승부':'동률'
    const winners:string[]=[]
    const concessions=round.concessions?.[game.id]
    for(const seat of [a,b]){
      const holes:number[]=[]
      for(let h=1;h<=played;h++)if(concessions?.[h]===seat)holes.push(h)
      if(holes.length)winners.push(names[seat]+'('+holes.join(', ')+'번 홀)')
    }
    lines.push(label+played+'번 홀 '+(closed?'종료':'진행 중')+' · '+outcome+
      (winners.length?' · 컨시드 승자 '+winners.join(', '):'')+unit)
  })
  return lines
}

// A match can be decided by concessions while another rule still requires
// actual strokes. The stored ledger remains authoritative for completed games.
export function matchSettlementPending(round:Saved,report:RoundReport,names=playerLabels(round)):string{
  if(round.quick||round.final||report.complete)return ''
  const r=round.rules
  const matches=r.games.filter(g=>g.type==='match')
  const progress=matches.map(g=>matchProgress(round,g))
  const closed=progress.filter(m=>m.closed)
  // A concession can advance the match without supplying the front-nine
  // stroke totals used to allocate the back-nine handicap for every player.
  if(r.after.mode==='front'&&progress.some(m=>!m.closed&&m.played>=9)){
    const gap=round.scores.slice(0,9).findIndex(row=>row.includes(null))
    if(gap>=0){
      const missing=names.filter((_,i)=>round.scores[gap][i]===null)
      return '전반 타수 누락으로 후핸디 정산 대기. '+(gap+1)+'번 홀에서 '+missing.join(', ')+' 선수의 타수를 입력하세요.'
    }
  }
  const nextMatchInput=()=>{
    const next=Math.min(...progress.filter(m=>!m.closed).map(m=>m.played))+1
    return next+'번 홀부터 매치의 타수나 컨시드 승자를 입력하세요.'
  }
  const reasons:string[]=[]
  if(r.bonus.targets?.length!==0&&(r.bonus.birdie||r.bonus.eagle||r.bonus.better))reasons.push('보너스')
  if(r.after.mode==='total')reasons.push('최종 타차')
  if(r.maxFactor>1&&r.factors.some(f=>f.trigger!=='manual'&&f.factor>1&&matches.some(g=>g.unit>0&&f.targets?.includes(g.id))))reasons.push('배판')
  const matchOnly=matches.length===r.games.length
  // Concessions advance match play past missing strokes, but point rules
  // requiring those strokes still post only up to the first score gap.
  if(!closed.length&&(!matchOnly||!progress.some(m=>m.played>0))){
    return report.through?'':settlementScope(0,'순포인트')
  }
  if(!matchOnly)reasons.push('다른 게임')
  const status=!closed.length?'매치 진행 중':closed.length===matches.length?'매치 종료':'일부 매치 종료'
  if(!reasons.length&&closed.length<matches.length)return status+' · 정산 대기. '+nextMatchInput()
  const missing=round.scores.findIndex(row=>row.includes(null))
  const input=missing>=0?`${missing+1}번 홀부터 비어 있는 선수별 타수를 모두 입력하세요.`:'타수 입력 상태를 확인하세요.'
  const scope=matchOnly&&report.through?' '+appliedScope(report.through,'순포인트')+' 총타는 입력한 모든 타수의 합계입니다.':''
  return `${status} · ${reasons.length?reasons.join('·')+' ':''}정산 대기. ${input}${scope}`
}

export function resultShareText(round:Saved,report:RoundReport,includeNames=true,options:ShareOptions={}){
  // A finalized report is authoritative even if a caller has another report.
  const result=round.final??report
  const names=includeNames?playerLabels(round):round.players.map((_,i)=>'참가자 '+(i+1))
  const state=round.final?'확정 결과':'잠정 결과'
  const quick=round.quick
  const n=round.holes.length
  const context=[options.includeDate===false?'':round.date,round.environment==='field'?'필드':round.environment==='screen'?'스크린':'환경 미기록',names.length+'명',n+'홀']
  const lines=['Notch · '+state+(round.previous?' · 정정판':''),shareTitle(round,options),context.filter(Boolean).join(' · ')].filter(Boolean)

  // A match may finish entirely by concession, even with no gross scores.
  const matches=round.rules.games.filter(g=>g.type==='match')
  const pending=matchSettlementPending(round,result,names)
  const awaiting=quick?result.through===0:!!pending&&!result.entries.length
  const earlyMatch=matches.length>0&&matches.length===round.rules.games.length&&result.through<n&&(result.complete||result.entries.length>0||matches.some(game=>matchProgress(round,game).played>0))
  if(!earlyMatch)lines.push((matches.length===round.rules.games.length?'타수 반영 ':'정산 반영 ')+result.through+'/'+n+'홀 · '+(quick?'간편 정산':'고급 경기'))
  lines.push(...matchOutcomeLines(round,names))
  if(pending)lines.push(pending)
  if(!result.complete&&!pending&&!earlyMatch)lines.push(settlementScope(result.through,quick?'누적 순액':'순포인트'))
  if(quick){
    const status=!quick.handicap?'사용 안 함':quick.applied?'적용 후':round.final?'미적용':result.complete?'적용 전':'경기 종료 후 선택'
    lines.push('경기 후 핸디캡 '+status+(quick.handicap?' · 1타당 '+quick.handicap.toLocaleString('ko-KR')+'원':''))
  }else{
    lines.push(gameSummary(round.rules,names))
    // The conversion rate has its own line below.
    lines.push(...activeRuleNotes({...round.rules,rate:1},round.engine))
    lines.push('타수 기준 '+(round.rules.basis==='net'?'네트':'총타')+' · 환산 기준 1 P × '+round.rules.rate.toLocaleString('ko-KR'))
  }
  lines.push(round.final?'확정 당시 장부입니다.':'진행 중인 잠정 장부이며 점수에 따라 달라질 수 있습니다.',
    '',awaiting?'선수별 총타 · 정산 대기':quick?'선수별 총타 · 누적 순액':pending?'선수별 총타 · 현재 반영분만 집계':'선수별 총타 · 순포인트')
  for(let seat=0;seat<round.players.length;seat++){
    const scores=round.scores.map(row=>row[seat]).filter((value):value is number=>value!==null)
    const gross=scores.length?scores.reduce((sum,value)=>sum+value,0)+'타':'타수 미입력'
    const amount=awaiting?'정산 대기':quick?money(result.totals[seat]):signedPoints(result.totals[seat])+' P'+(round.rules.rate!==1?' · 환산 '+signedPoints(result.converted[seat]):'')
    const coverage=earlyMatch?(scores.length?' ('+scores.length+'홀 입력)':''):' ('+scores.length+'/'+n+'홀 입력)'
    lines.push(names[seat]+' · '+gross+coverage+' · '+amount)
    if(quick?.applied){
      const amounts=result as QuickReport
      lines.push('  적용 전 '+money(amounts.before[seat])+' · 조정 '+money(amounts.adjustments[seat]))
    }
  }
  round.rules.games.forEach((game,index)=>{
    if(game.type!=='stableford')return
    const points=result.stable[game.id]
    if(!points)return
    lines.push('','스테이블포드 경기점수 · 게임 '+(index+1),...names.map((name,seat)=>name+': '+points[seat].toLocaleString('ko-KR')+'점'))
  })
  if(awaiting)return lines.join('\n')
  lines.push('','상대별 장부 · 실제 지급 여부와 별개')
  let pairs=0
  for(let seat=0;seat<names.length;seat++)for(const balance of opponentBalances(result.entries,seat)){
    if(balance.seat<=seat||balance.points===0)continue
    const payer=balance.points>0?balance.seat:seat,receiver=balance.points>0?seat:balance.seat
    lines.push(names[payer]+' → '+names[receiver]+': '+Math.abs(balance.points).toLocaleString('ko-KR')+(quick?'원':' P'))
    pairs++
  }
  if(!pairs){
    const scope=result.complete?'':'현재 반영분에서는 '
    lines.push(pending?'정산이 끝난 뒤 상대별 포인트를 확인하세요.':scope+'선수 사이에 주고받을 '+(quick?'금액이':'포인트가')+' 없습니다.')
  }
  lines.push('',(quick?'+ 받을 금액 / − 줄 금액':'+ 받을 순포인트 / − 줄 순포인트')+' · 실제 송금·지급 상태를 뜻하지 않습니다.')
  return lines.join('\n')
}

export function resultShareFilename(round:Saved,extension:'png'|'txt',options:ShareOptions={}){
  const title=shareTitle(round,options).replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g,'-').slice(0,60)
  return ['Notch',options.includeDate===false?'':round.date,title,round.final?'확정':'잠정',round.previous?'정정':''].filter(Boolean).join('-')+'.'+extension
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
