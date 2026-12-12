import {defaults,ENGINE,validateRules} from './engine.ts'
import {QUICK_ENGINE} from './quick-engine.ts'
import {storedRoundReport} from './range-recovery.ts'
import {checkRoundKind,sameJson,type Preset,type Saved} from './records.ts'
import {defaultQuickRates,localDate} from './ux.ts'

export type ReuseOptions={course:boolean,players:boolean,handicaps:boolean,rules:boolean}
export const defaultReuseOptions=():ReuseOptions=>({course:true,players:true,handicaps:true,rules:true})

// Reuse configuration, never a completed round or its event/settlement history.
// Keeping the seat count/order and hole count makes saved match, Nassau and
// handicap assignments explicit even when names or course details are reset.
export function createReusableRound(source:Saved,presets:Preset[],options:ReuseOptions,now=new Date()):Saved{
  checkRoundKind(source)
  const quick=source.quick
  if(!(quick?[3,6,9,18]:[9,18]).includes(source.holes.length)||source.players.length<2||source.players.length>8)
    throw Error('기존 라운드의 선수 수와 홀 수를 확인하세요.')
  const rules=!quick&&options.rules?structuredClone(source.rules):defaults()
  if(!quick)validateRules(rules,source.players.length,source.holes.length)
  storedRoundReport(source)
  const players=source.players.map((player,seat)=>({
    id:crypto.randomUUID(),name:options.players?player.name:quick?'ABCDEFGH'[seat]:'선수 '+(seat+1),
    handicap:!quick&&options.players&&options.handicaps?player.handicap:0
  }))
  const next:Saved={
    id:crypto.randomUUID(),date:localDate(now),title:options.course?source.title:'',
    environment:options.course?(source.environment??'field'):'field',engine:quick?QUICK_ENGINE:ENGINE,revision:0,
    players,holes:source.holes.map((hole,i)=>options.course?{...hole}:{par:4,si:i+1}),
    rules,scores:source.holes.map(()=>players.map(()=>null)),events:[]
  }
  if(quick){
    const {unit,birdie,near,handicap}=options.rules?quick:defaultQuickRates
    next.quick={unit,birdie,near,handicap,applied:false,nearest:{},autoPar:{},blocked:{}}
    return next
  }
  // Preserve only the explicitly referenced historical revision. A newer
  // preset with the same ID must not silently replace the round's rule snapshot.
  if(options.rules&&source.preset){
    const preset=presets.find(p=>p.id===source.preset!.id&&!p.deleted)
    const revision=preset?.revisions.find(v=>v.version===source.preset!.version)
    if(revision&&sameJson(revision.rules,rules))next.preset={...source.preset}
  }
  return next
}

export type HistoryFilter={query:string,status:string,date:string,environment:string}
const normalized=(text:string)=>text.normalize('NFKC').trim().toLocaleLowerCase()
export function matchesHistory(round:Saved,filter:HistoryFilter){
  const query=normalized(filter.query)
  return (!query||[round.title,...round.players.map(p=>p.name)].some(value=>normalized(value).includes(query)))&&
    (!filter.date||round.date===filter.date)&&
    (filter.status==='all'||(filter.status==='final'?!!round.final:!round.final))&&
    (filter.environment==='all'||(filter.environment==='unknown'?!round.environment:round.environment===filter.environment))
}
