import type {Saved} from './records'
import type {Rules} from './engine'
import type {PresetBase} from './edit-conflicts'
export type SetupDraft={round:Saved,reserve:Saved['holes'],next:string}
export type RuleDraft={rules:Rules,name:string,presetId:string,presetBase?:PresetBase,fromSetup:boolean,returnTo:string}
const nanMarker='__notch_nan__'

function restoreNumericFields(record:any,fields:string[]){
  if(!record||typeof record!=='object'||Array.isArray(record))return
  for(const field of fields)if(record[field]===nanMarker)record[field]=NaN
}
function restoreNumericArray(values:unknown){
  if(Array.isArray(values))for(let i=0;i<values.length;i++)if(values[i]===nanMarker)values[i]=NaN
}
function restoreRuleNumbers(rules:any){
  if(!rules||typeof rules!=='object')return
  restoreNumericFields(rules,['maxFactor','playerCap','holeCap','roundCap','rate'])
  restoreNumericFields(rules.after,['totalRate','start','percent','cap'])
  restoreNumericArray(rules.after?.bySeat)
  restoreNumericFields(rules.bonus,['birdie','eagle','better'])
  if(Array.isArray(rules.games))for(const game of rules.games){
    restoreNumericFields(game,['unit'])
    restoreNumericArray(game?.pair)
    restoreNumericArray(game?.segments)
  }
  if(Array.isArray(rules.factors))for(const factor of rules.factors){
    restoreNumericFields(factor,['factor'])
    restoreNumericArray(factor?.holes)
  }
}
// Session-only drafts stay in this tab. The durable round library remains IndexedDB.
export function loadDraft<T>(key:string,valid:(v:any)=>boolean):T|undefined{
  try{const raw=sessionStorage.getItem('notch-'+key);if(!raw)return
    const value=JSON.parse(raw)
    // Older drafts use this marker for unfinished numeric edits. Restore it
    // only in numeric fields, preserving literal names, IDs and search text.
    if(key==='setup-draft'){
      if(Array.isArray(value?.round?.players))for(const player of value.round.players)restoreNumericFields(player,['handicap'])
      for(const holes of [value?.round?.holes,value?.reserve]){
        if(Array.isArray(holes))for(const hole of holes)restoreNumericFields(hole,['par','si'])
      }
      restoreRuleNumbers(value?.round?.rules)
    }
    if(key==='rule-draft'){
      restoreRuleNumbers(value?.rules)
      restoreRuleNumbers(value?.presetBase?.rules)
    }
    return valid(value)?value:undefined
  }catch{return}
}
export function saveDraft(key:string,value:unknown){
  try{if(value===undefined)sessionStorage.removeItem('notch-'+key);else sessionStorage.setItem('notch-'+key,JSON.stringify(value,(_,v)=>typeof v==='number'&&Number.isNaN(v)?nanMarker:v));return true}catch{return false}
}
const isRules=(r:any)=>r&&Array.isArray(r.games)&&r.games.length>0&&r.games.every((g:any)=>g&&typeof g.id==='string'&&['stroke','skins','match','nassau','stableford'].includes(g.type))&&r.after&&Array.isArray(r.after.bySeat)&&r.bonus&&Array.isArray(r.factors)
// The points editor and the quick-start form use separate session drafts.
export function validSetup(v:any){
  const r=v?.round
  if(!r||r.quick!==undefined)return false
  if(r.engine!==undefined&&(typeof r.engine!=='string'||r.engine.startsWith('quick-')))return false
  return typeof r.title==='string'&&typeof r.date==='string'&&
    Array.isArray(r.players)&&r.players.length>=2&&r.players.length<=8&&
    r.players.every((p:any)=>p&&typeof p.id==='string'&&typeof p.name==='string')&&
    Array.isArray(r.holes)&&[9,18].includes(r.holes.length)&&
    r.holes.every((h:any)=>h&&typeof h==='object'&&'par'in h&&'si'in h)&&
    Array.isArray(v.reserve)&&isRules(r.rules)&&['live','photo','result'].includes(v.next)
}
export const validRule=(v:any)=>v&&typeof v.name==='string'&&typeof v.presetId==='string'&&typeof v.fromSetup==='boolean'&&typeof v.returnTo==='string'&&isRules(v.rules)
