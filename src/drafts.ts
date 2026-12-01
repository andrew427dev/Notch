import type {Saved} from './records'
import type {Rules} from './engine'
import type {PresetBase} from './edit-conflicts'
export type SetupDraft={round:Saved,reserve:Saved['holes'],next:string}
export type RuleDraft={rules:Rules,name:string,presetId:string,presetBase?:PresetBase,fromSetup:boolean,returnTo:string}
// Session-only drafts stay in this tab. The durable round library remains IndexedDB.
export function loadDraft<T>(key:string,valid:(v:any)=>boolean):T|undefined{
  try{const raw=sessionStorage.getItem('notch-'+key);if(!raw)return
    const value=JSON.parse(raw,(_,v)=>v==='__notch_nan__'?NaN:v)
    return valid(value)?value:undefined
  }catch{return}
}
export function saveDraft(key:string,value:unknown){
  try{if(value===undefined)sessionStorage.removeItem('notch-'+key);else sessionStorage.setItem('notch-'+key,JSON.stringify(value,(_,v)=>typeof v==='number'&&Number.isNaN(v)?'__notch_nan__':v));return true}catch{return false}
}
const isRules=(r:any)=>r&&Array.isArray(r.games)&&r.games.length>0&&r.games.every((g:any)=>g&&typeof g.id==='string'&&['stroke','skins','match','nassau','stableford'].includes(g.type))&&r.after&&Array.isArray(r.after.bySeat)&&r.bonus&&Array.isArray(r.factors)
export const validSetup=(v:any)=>v&&v.round&&typeof v.round.title==='string'&&typeof v.round.date==='string'&&Array.isArray(v.round.players)&&v.round.players.length>=2&&v.round.players.length<=8&&v.round.players.every((p:any)=>p&&typeof p.id==='string'&&typeof p.name==='string')&&Array.isArray(v.round.holes)&&[9,18].includes(v.round.holes.length)&&v.round.holes.every((h:any)=>h&&'par'in h&&'si'in h)&&Array.isArray(v.reserve)&&isRules(v.round.rules)&&['live','photo','result'].includes(v.next)
export const validRule=(v:any)=>v&&typeof v.name==='string'&&typeof v.presetId==='string'&&typeof v.fromSetup==='boolean'&&typeof v.returnTo==='string'&&isRules(v.rules)
