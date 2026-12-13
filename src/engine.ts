import * as first from './engine-v1-0.ts'
import * as legacy from './engine-v1.ts'
import * as second from './engine-v2-0.ts'
import * as v210 from './engine-v2-1.ts'
import {QUICK_ENGINE, quickReport, type Quick} from './quick-engine.ts'
export type GameType = 'stroke' | 'skins' | 'match' | 'nassau' | 'stableford'
export type Basis = 'gross' | 'net'
export type Game = { id:string, type:GameType, unit:number, pair?:[number,number], segments?:[number,number,number], mode?:'stroke'|'match' }
export type Factor = { id:string, targets?:string[], trigger:'threeTie'|'allTie'|'triple'|'lowTie'|'birdie'|'double'|'manual', basis:Basis, timing:'current'|'next', factor:number, holes?:number[] }
export type Rules = {
  games:Game[], basis:Basis, after:{totalRate?:number,mode:'off'|'fixed'|'front'|'total',start:number,bySeat:number[],percent:number,cap:number},
  factors:Factor[], combine:'max'|'multiply',maxFactor:number,tie:'carry'|'void'|'split',last:'void'|'split',
  playerCap?:number|null, bonus:{targets?:string[],basis:Basis,birdie:number,eagle:number,better:number,scale:boolean}, holeCap:number|null,roundCap:number|null,rate:number
}
export type Hole = {par:number, si:number}
export type Player = {id:string,name:string,handicap:number}
export type Round = {engine?:string,quick?:Quick,players:Player[],holes:Hole[],scores:(number|null)[][],rules:Rules,concessions?:Record<string,Record<number,number>>}
export type Entry = {hole:number,game:string,from:number,to:number,points:number,reason:string}
export const ENGINE='2.1.1'
export const defaults=():Rules=>({games:[{id:'stroke',type:'stroke',unit:1}],basis:'gross',after:{mode:'off',start:1,bySeat:[],percent:50,cap:9},factors:[],combine:'max',maxFactor:8,tie:'carry',last:'void',bonus:{basis:'gross',birdie:0,eagle:0,better:0,scale:false},holeCap:null,roundCap:null,rate:1})
function requireValue(ok:unknown,label:string):asserts ok{if(!ok)throw new Error(label)}
function int(n:number,min:number,max:number,label:string){requireValue(Number.isSafeInteger(n)&&n>=min&&n<=max,label)}
function choice(x:unknown,opts:unknown[],label:string){requireValue(opts.includes(x),label)}
const unsafeRuleIds=new Set(['__proto__','prototype','constructor'])
function validateIdentifierSafety(r:Rules){
  for(const items of [r?.games,r?.factors])if(Array.isArray(items))
    for(const item of items)requireValue(!unsafeRuleIds.has(item?.id),'지원하지 않는 룰 ID')
}
export function validateRules(r:Rules, seats=8, holes=18){
  validateIdentifierSafety(r)
  requireValue(r&&Array.isArray(r.games)&&r.games.length>0&&r.games.length<=12,'게임 수')
  const ids=new Set<string>()
  const unique=(s:string)=>{requireValue(typeof s==='string'&&s.trim()&&s.length<=80&&!ids.has(s),'룰 ID');ids.add(s)}
  choice(r.basis,['gross','net'],'핸디 기준')
  for(const g of r.games){unique(g.id);choice(g.type,['stroke','match','skins','nassau','stableford'],'게임');int(g.unit,0,1000000,'단위')
    if(g.type==='match'||g.type==='nassau'){requireValue(g.pair?.length===2&&g.pair[0]!==g.pair[1],'대결 선수');for(const p of g.pair)int(p,0,seats-1,'대결 선수')}
    if(g.type==='nassau'){requireValue(holes===18&&g.segments?.length===3,'나소는 18홀');g.segments.forEach(v=>int(v,0,1000000,'구간 기준'));choice(g.mode,['stroke','match'],'나소 모드')}
  }
  if(r.after.mode==='total')choice(r.after.totalRate,[0.5,1],'최종 타차 보정률');
  choice(r.after.mode,['off','fixed','front','total'],'후핸디');requireValue(r.after.mode!=='front'||holes===18,'전후반 필요')
  int(r.after.start,1,18,'시작 홀');if(r.after.mode==='fixed')int(r.after.start,1,holes,'시작 홀')
  requireValue(Array.isArray(r.after.bySeat)&&r.after.bySeat.length<=8,'후핸디 자리');r.after.bySeat.forEach(n=>int(n,0,30,'후핸디'))
  int(r.after.percent,0,100,'후핸디 비율');int(r.after.cap,0,108,'후핸디 상한')
  choice(r.combine,['max','multiply'],'배수 결합');int(r.maxFactor,1,100,'배수 상한')
  requireValue(Array.isArray(r.factors)&&r.factors.length<=12,'배판 개수')
  for(const f of r.factors){unique(f.id);choice(f.trigger,['threeTie','allTie','triple','lowTie','birdie','double','manual'],'배판 조건');choice(f.basis,['net','gross'],'배판 기준');choice(f.timing,['current','next'],'배판 시점');int(f.factor,1,100,'배수')
    if(f.trigger==='manual'){requireValue(Array.isArray(f.holes),'지정 홀');f.holes.forEach(h=>int(h,1,holes,'지정 홀'))}}
  choice(r.tie,['carry','void','split'],'스킨스 동점');choice(r.last,['split','void'],'마지막 홀')
  for(const targets of [...r.factors.map(f=>f.targets),r.bonus.targets]){
    if(targets!==undefined)requireValue(Array.isArray(targets)&&new Set(targets).size===targets.length&&targets.every(id=>r.games.some(g=>g.id===id)),'대상 게임')
  }
  if(r.playerCap!=null)int(r.playerCap,0,1000000000,'선수 전체 한도')
  choice(r.bonus.basis,['gross','net'],'보너스 기준');for(const x of [r.bonus.birdie,r.bonus.eagle,r.bonus.better,r.rate])int(x,0,1000000,'포인트 설정')
  requireValue(typeof r.bonus.scale==='boolean','보너스 배수')
  for(const v of [r.holeCap,r.roundCap])if(v!==null)int(v,0,1000000000,'한도')
}
export function allowance(handicap:number, rank:number, holes:number){
  const amount=Math.abs(handicap), order=handicap<0?holes+1-rank:rank
  return Math.sign(handicap)*(Math.floor(amount/holes)+Number(order<=amount%holes))
}
function calculateScoredHoles(round:Round){
  const {players,holes,scores,rules:r}=round, H=holes.length, N=players.length
  requireValue([9,18].includes(H)&&scores.length===H,'코스 길이');int(N,2,8,'참가 인원');validateRules(r,N,H)
  requireValue(new Set(players.map(p=>p.id)).size===N,'선수 ID 중복')
  players.forEach(p=>{requireValue(typeof p.id==='string'&&p.id.trim()&&typeof p.name==='string'&&p.name.trim(),'선수');int(p.handicap,-108,108,'핸디캡')})
  requireValue(new Set(holes.map(h=>h.si)).size===H,'홀 난도 중복')
  holes.forEach((h,i)=>{int(h.par,3,6,'파');int(h.si,1,H,'난도');requireValue(scores[i]?.length===N,'스코어 열');scores[i].forEach(v=>{if(v!==null)int(v,1,99,'타수')})})
  for(const [id,con] of Object.entries(round.concessions??{})){
    const g=r.games.find(g=>g.id===id&&g.type==='match');requireValue(g,'컨시드 게임')
    for(const [h,w] of Object.entries(con)){int(Number(h),1,H,'컨시드 홀');requireValue(g.pair!.includes(w),'컨시드 승자')}
  }
  const zeros=()=>Array<number>(N).fill(0), totals=zeros(), stable:Record<string,number[]>=Object.create(null)
  const entries:Entry[]=[], audit:{hole:number,factor:number,triggers:string[],discarded:string[],net:number[],carry:Record<string,number>,notes:string[]}[]=[]
  const front=zeros(), after=zeros(), gameCarry=new Map<string,number>(), leads=new Map<string,number>(),closed=new Set<string>()
  const netRows:number[][]=[], pairSums=new Map<string,number>();let pending:Factor[]=[]
  const back=holes.slice(9).map(h=>h.si).sort((a,b)=>a-b)
  for(let i=0;i<H;i++){
    const row=scores[i];if(row.some(v=>v===null))break
    const gross=row as number[],h=holes[i],n=i+1, notes:string[]=[]
    const base=gross.map((v,j)=>v-(r.basis==='net'?allowance(players[j].handicap,h.si,H):0))
    if(i<9)base.forEach((v,j)=>front[j]+=v)
    if(i===9&&r.after.mode==='front')front.forEach((v,j)=>after[j]=Math.min(r.after.cap,Math.floor((v-Math.min(...front))*r.after.percent/100)))
    const net=base.map((v,j)=>v-(r.after.mode==='fixed'&&n>=r.after.start?(r.after.bySeat[j]??0):r.after.mode==='front'&&i>=9?allowance(after[j],back.indexOf(h.si)+1,9):0))
    netRows.push(net)
    const hits=r.factors.filter(f=>{const s=f.basis==='gross'?gross:net
      switch(f.trigger){case 'allTie':return s.every(v=>v===s[0]);case 'threeTie':return s.some(v=>s.filter(x=>x===v).length>=3);case 'triple':return s.some(v=>v-h.par>=3);case 'manual':return f.holes!.includes(n);case 'lowTie':return s.filter(x=>x===Math.min(...s)).length>1;case 'birdie':return s.some(x=>x-h.par<=-1);case 'double':return s.some(x=>x-h.par>=2)}})
    const active=[...pending,...hits.filter(f=>f.timing==='current')];pending=hits.filter(f=>f.timing==='next')
    const combine=(items:Factor[])=>items.reduce((a,f)=>Math.min(r.maxFactor,r.combine==='max'?Math.max(a,f.factor):a*f.factor),1)
    const factor=combine(active)
    const factorFor=(g:Game)=>combine(active.filter(f=>f.targets?f.targets.includes(g.id):g.type==='stroke'||g.type==='skins'))
    const first=entries.length
    const pay=(from:number,to:number,points:number,game:string,reason:string)=>{if(points>0){requireValue(Number.isSafeInteger(points*2),'포인트 범위');entries.push({hole:n,from,to,points,game,reason})}}
    for(const g of r.games){
      const factor=factorFor(g)
      if(active.length)notes.push(g.id+' · 적용 배수 '+factor)
      if(g.type==='stroke'){for(let a=0;a<N;a++)for(let b=a+1;b<N;b++){
        const d=net[a]-net[b];pay(d>0?a:b,d>0?b:a,Math.abs(d)*g.unit*factor,g.id,`타차 ${Math.abs(d)} × ${g.unit} × ${factor}`) }}
      if(g.type==='skins'){
        const opening=gameCarry.get(g.id)??0,pot=opening+g.unit*factor
        const winners=net.map((s,j)=>s===Math.min(...net)?j:-1).filter(j=>j>=0)
        const policy=winners.length===1?'split':n===H?r.last:r.tie
        gameCarry.set(g.id,policy==='carry'?pot:0);notes.push(`${g.id} · 이월 ${opening} + ${g.unit} × ${factor} = ${pot} · ${policy}`)
        if(policy==='split')for(let j=0;j<N;j++)if(!winners.includes(j))winners.forEach((w,k)=>pay(j,w,Math.floor(pot/winners.length)+Number(k<pot%winners.length),g.id,'누적 스킨 분배'))
      }
      if(g.type==='match'&&!closed.has(g.id)){
        const [a,b]=g.pair!, winner=round.concessions?.[g.id]?.[n]
        const lead=(leads.get(g.id)??0)+(winner===undefined?Math.sign(net[b]-net[a]):winner===a?1:-1);leads.set(g.id,lead)
        if(Math.abs(lead)>H-n||n===H){closed.add(g.id);if(lead)pay(lead>0?b:a,lead>0?a:b,g.unit*factor,g.id,`승차 ${Math.abs(lead)} · 남은 ${H-n}홀`)}
      }
      if(g.type==='nassau'&&(n===9||n===18)){
        const [a,b]=g.pair!
        for(const seg of n===9?[0]:[1,2]){
          const segment=netRows.slice(seg===1?9:0,seg===0?9:18)
          const diff=segment.reduce((d,row)=>d+(g.mode==='match'?Math.sign(row[b]-row[a]):row[b]-row[a]),0)
          if(diff)pay(diff>0?b:a,diff>0?a:b,g.segments![seg]*factor,g.id,['전반','후반','전체'][seg])}}
      if(g.type==='stableford'){const points=stable[g.id]??=zeros();net.forEach((v,j)=>points[j]+=Math.max(0,Math.min(5,2-(v-h.par)))*factor)}
    }
    const bonusBase=r.bonus.basis==='gross'?gross:net
    const owner=r.games.find(g=>!r.bonus.targets||r.bonus.targets.includes(g.id))
    // An omitted target list means every game, just like explicitly selecting all.
    // The first selected game owns a bonus and only its modifiers may scale it.
    const bonusFactor=owner?factorFor(owner):1
    if(owner)bonusBase.forEach((v,j)=>{const d=v-h.par
      const bonus=d<=-3?r.bonus.better:d===-2?r.bonus.eagle:d===-1?r.bonus.birdie:0
      for(let k=0;k<N;k++)if(k!==j)pay(k,j,bonus*(r.bonus.scale?bonusFactor:1),'bonus',`파 대비 ${d} · 보너스 ${bonus} · ${owner.id}`)})
    if(n===H&&r.after.mode==='total'){
      const sum=players.map((_,j)=>scores.reduce((total,row)=>total+row[j]!,0))
      for(let a=0;a<N;a++)for(let b=a+1;b<N;b++){
        const d=sum[a]-sum[b];pay(d>0?b:a,d>0?a:b,Math.abs(d)*r.after.totalRate!,'after','최종 총타 차이 × '+r.after.totalRate)
      }
    }
    const raw=entries.slice(first)
    for(let a=0;a<N;a++)for(let b=a+1;b<N;b++){
      const key=a+'-'+b,old=pairSums.get(key)??0
      const delta=raw.reduce((s,e)=>s+(e.from===b&&e.to===a?e.points:e.from===a&&e.to===b?-e.points:0),0)
      const clip=(v:number,cap:number|null)=>cap===null?v:Math.min(cap,Math.max(-cap,v))
      const holeNet=clip(delta,r.holeCap), next=clip(old+holeNet,r.roundCap)
      for(const [change,reason] of [[holeNet-delta,'홀 한도'],[next-old-holeNet,'라운드 한도']] as const)
        pay(change>0?b:a,change>0?a:b,Math.abs(change),'cap',reason)
      const deltaPair=next-old
      const left=r.playerCap
      const allowed=left==null?Math.abs(deltaPair):Math.max(0,Math.min(Math.abs(deltaPair),left-Math.sign(deltaPair)*totals[a],left+Math.sign(deltaPair)*totals[b]))
      const applied=Math.sign(deltaPair)*allowed
      if(applied!==deltaPair)pay(deltaPair>0?a:b,deltaPair>0?b:a,Math.abs(deltaPair-applied),'cap','선수 전체 한도')
      totals[a]+=applied;totals[b]-=applied;pairSums.set(key,old+applied)
    }
    audit.push({hole:n,factor,triggers:active.map(f=>f.id),discarded:n===H?pending.map(f=>f.id):[],net,carry:Object.fromEntries(gameCarry),notes})
  }
  const ledger=players.map(()=>0);for(const e of entries){ledger[e.from]-=e.points;ledger[e.to]+=e.points};requireValue(totals.every((v,i)=>v===ledger[i]),'선수별 원장 불일치')
  requireValue(totals.reduce((a,b)=>a+b,0)===0,'원장 불일치')
  const converted=totals.map(p=>{const value=p*r.rate;requireValue(Number.isSafeInteger(value*2),'환산 범위');return value})
  return {engine:ENGINE,through:audit.length,complete:audit.length===H,entries,totals,converted,audit,stable}
}

// A conceded hole has a match outcome even if nobody enters a stroke score.
export function matchProgress(round:Round, game:Game) {
  const [a,b]=game.pair!, count=round.holes.length, rule=round.rules
  let lead=0, played=0, closed=false
  const backRanks=round.holes.slice(9).map(h=>h.si).sort((x,y)=>x-y)
  const base=(i:number,seat:number)=>{
    const score=round.scores[i][seat]
    if(score===null)return null
    return score-(rule.basis==='net'?allowance(round.players[seat].handicap,round.holes[i].si,count):0)
  }
  const net=(i:number,seat:number)=>{
    const value=base(i,seat)
    if(value===null)return null
    if(rule.after.mode==='fixed'&&i+1>=rule.after.start)return value-(rule.after.bySeat[seat]??0)
    if(rule.after.mode==='front'&&i>=9){
      const totals=round.players.map((_,s)=>round.holes.slice(0,9).reduce((n,_h,k)=>n+(base(k,s)??NaN),0))
      if(totals.some(n=>!Number.isFinite(n)))return null
      const strokes=Math.min(rule.after.cap,Math.floor((totals[seat]-Math.min(...totals))*rule.after.percent/100))
      return value-allowance(strokes,backRanks.indexOf(round.holes[i].si)+1,9)
    }
    return value
  }
  for(let i=0;i<count;i++){
    const conceded=round.concessions?.[game.id]?.[i+1]
    if(conceded!==undefined)lead+=conceded===a?1:-1
    else {
      const left=net(i,a),right=net(i,b)
      if(left===null||right===null)break
      lead+=Math.sign(right-left)
    }
    played=i+1
    if(Math.abs(lead)>count-played||played===count){closed=true;break}
  }
  return {lead,played,closed}
}
export function calculate(round:Round):ReturnType<typeof calculateScoredHoles>{
  // Block object-prototype keys for every persisted version without changing
  // the arithmetic or serialized reports of valid historical rounds.
  validateIdentifierSafety(round.rules)
  // A numeric lookup reads "1", never aliases such as "01" or "1e0".
  for(const values of Object.values(round.concessions??{})){
    for(const key of Object.keys(values))requireValue(/^[1-9]\d*$/.test(key)&&Number(key)<=round.holes.length,'컨시드 홀 번호를 확인하세요.')
  }
  if(round.engine===QUICK_ENGINE)return quickReport(round)
  if(round.quick!==undefined)throw Error('간편 정산 형식과 계산 엔진이 일치하지 않습니다.')
  if(round.engine===first.ENGINE)return first.calculate(round as first.Round)
  if(round.engine===legacy.ENGINE)return legacy.calculate(round as legacy.Round)
  if(round.engine===second.ENGINE)return second.calculate(round as second.Round)
  if(round.engine===v210.ENGINE)return v210.calculate(round)
  if(round.engine!==undefined&&round.engine!==ENGINE)throw Error('지원하지 않는 계산 엔진 버전 · '+round.engine)
  const report=calculateScoredHoles(round)
  if(report.complete)return report
  const r=round.rules
  if(r.games.some(game=>game.type!=='match') || r.after.mode==='total')return report
  const bonusHasOwner=r.bonus.targets===undefined || r.bonus.targets.length>0
  const bonusNeedsScores=bonusHasOwner && (r.bonus.birdie>0 || r.bonus.eagle>0 || r.bonus.better>0)
  const factorNeedsScores=r.maxFactor>1 && r.factors.some(factor=>
    factor.trigger!=='manual' && factor.factor>1 &&
    r.games.some(game=>game.unit>0 && factor.targets?.includes(game.id))
  )
  if(bonusNeedsScores || factorNeedsScores)return report
  const progress=r.games.map(g=>matchProgress(round,g))
  // Aggregate match awards per pair in closing-hole order before applying caps.
  const extra:Entry[]=[], balances=new Map<string,number>(),runningTotals=round.players.map(()=>0)
  for(let h=1;h<=round.holes.length;h++){
    const awards:Entry[]=[]
    r.games.forEach((g,i)=>{
      const m=progress[i]
      if(!m.closed||m.played!==h||!m.lead||!g.unit)return
      const [a,b]=g.pair!
      // Manual triggers depend only on known hole numbers, not missing strokes.
      const factor=r.factors.filter(f=>f.trigger==='manual'&&f.targets?.includes(g.id)&&f.holes!.includes(f.timing==='current'?h:h-1))
        .reduce((n,f)=>Math.min(r.maxFactor,r.combine==='max'?Math.max(n,f.factor):n*f.factor),1)
      awards.push({hole:h,game:g.id,from:m.lead>0?b:a,to:m.lead>0?a:b,points:g.unit*factor,reason:`승차 ${Math.abs(m.lead)} · 남은 ${round.holes.length-h}홀${factor===1?'':' · 배수 '+factor}`})
    })
    extra.push(...awards)
    for(let a=0;a<round.players.length;a++)for(let b=a+1;b<round.players.length;b++){
      const delta=awards.reduce((s,e)=>s+(e.from===b&&e.to===a?e.points:e.from===a&&e.to===b?-e.points:0),0)
      const key=a+'-'+b, prev=balances.get(key)??0, clamp=(x:number,l:number|null)=>l===null?x:Math.max(-l,Math.min(l,x))
      const clipped=clamp(delta,r.holeCap),next=clamp(prev+clipped,r.roundCap)
      for(const [adj,reason] of [[clipped-delta,'홀 한도'],[next-prev-clipped,'라운드 한도']] as const)
        if(adj)extra.push({hole:h,game:'cap',from:adj>0?b:a,to:adj>0?a:b,points:Math.abs(adj),reason})
      const deltaPair=next-prev,limit=r.playerCap
      const allowed=limit==null?Math.abs(deltaPair):Math.max(0,Math.min(Math.abs(deltaPair),limit-Math.sign(deltaPair)*runningTotals[a],limit+Math.sign(deltaPair)*runningTotals[b]))
      const applied=Math.sign(deltaPair)*allowed
      if(applied!==deltaPair)extra.push({hole:h,game:'cap',from:deltaPair>0?a:b,to:deltaPair>0?b:a,points:Math.abs(deltaPair-applied),reason:'선수 전체 한도'})
      runningTotals[a]+=applied;runningTotals[b]-=applied
      balances.set(key,prev+applied)
    }
  }
  const totals=round.players.map(()=>0)
  for(const e of extra){totals[e.from]-=e.points;totals[e.to]+=e.points}
  return {...report,entries:extra,totals,converted:totals.map(n=>n*r.rate),complete:progress.every(m=>m.closed)}
}
