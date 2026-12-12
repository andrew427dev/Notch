import {playerLabels} from './result-share-data.ts'
import type {Cell} from './vision.ts'
import type {Saved} from './records.ts'

export type PhotoChoice = {manual:string} | {cell:Cell,hash:string,alternatives?:string[]}
export type PhotoCoordinate = {hole:number,seat:number}

// A score may occur on two cards with different par evidence. A provisional
// group selection asks the player to identify the source before applying.
export function selectedPhotoPars(choices:Record<string,PhotoChoice>){
  const pars=new Map<number,Set<number>>()
  for(const choice of Object.values(choices)){
    if('manual' in choice||choice.alternatives||choice.cell.par===undefined)continue
    const {hole,par}=choice.cell
    const options=pars.get(hole)??new Set<number>()
    options.add(par)
    pars.set(hole,options)
  }
  return pars
}

// Manual gross scores belong to a specific player/hole. They survive region
// changes, unlike image evidence. Keep a previous OCR approval only when the
// same source returned exactly the same candidate at that coordinate.
export function retainedPhotoChoices(choices:Record<string,PhotoChoice>,pages:{hash:string,cells?:Cell[]}[]){
  const byHash=new Map(pages.map(p=>[p.hash,p.cells]))
  const next:Record<string,PhotoChoice>={}
  for(const [key,choice] of Object.entries(choices)){
    if('manual' in choice){next[key]=choice;continue}
    if(choice.alternatives)continue
    const old=choice.cell,cell=byHash.get(choice.hash)?.find(c=>c.hole===old.hole&&c.seat===old.seat)
    if(cell&&cell.value===old.value&&cell.par===old.par&&cell.notation===old.notation&&cell.raw===old.raw&&cell.confidence===old.confidence&&cell.bbox.every((n,i)=>n===old.bbox[i])){
      next[key]={hash:choice.hash,cell}
    }
  }
  return next
}

export function validPhotoScore(value:string|undefined){
  return /^[1-9]\d?$/.test(value??'')
}

// General grids used the round's par at scan time. A personal card may
// instead supply the par printed beside its own relative score.
export function projectedScore(cell:Cell,originalPar:number,newPar?:number){
  if(cell.value===null||cell.notation!=='relative'||newPar===undefined)return cell.value
  return cell.value+newPar-(cell.par??originalPar)
}

export function reviewChoice(choice:PhotoChoice,originalPar:number,newPar?:number){
  if('manual' in choice)return {value:choice.manual,source:'manual-photo',adjusted:false}
  const score=projectedScore(choice.cell,originalPar,newPar)
  return {value:score===null?'':String(score),source:'ocr:'+choice.hash,adjusted:score!==choice.cell.value}
}

// A cropped/missing row can leave a player absent even from OCR's cell list.
// Keep every unverified blank on the pictured holes out of quick auto-par.
// Existing scores and holes outside the photo are never cleared.
export function unverifiedPhotoScores(holes:Iterable<number>,scores:(number|null)[][],values:Record<string,string>){
  const unverified:PhotoCoordinate[]=[]
  for(const hole of new Set(holes)){
    scores[hole]?.forEach((score,seat)=>{
      if(score===null&&!validPhotoScore(values[hole+'-'+seat]))unverified.push({hole,seat})
    })
  }
  return unverified
}

// Show the consequences before the par checkbox is checked. The ordinary
// photo summary already accounts for every explicitly selected cell.
export function quickPhotoImpact(round:Pick<Saved,'quick'|'players'|'holes'|'scores'>,values:Record<string,string>,pars:Map<number,Set<number>>,labels=playerLabels(round)){
  const q=round.quick
  if(!q)return
  const auto:{hole:number,name:string,before:number,after:number}[]=[]
  const nearest:{hole:number,name:string}[]=[]
  let parChanged=false
  for(const [hole,options] of pars){
    const [after]=options
    if(options.size!==1||![3,4,5].includes(after))return
    if(round.holes[hole].par===after)continue
    parChanged=true
    round.players.forEach((player,seat)=>{
      const key=hole+'-'+seat,before=round.scores[hole][seat]
      if(q.autoPar[key]&&before!==null&&!validPhotoScore(values[key])){
        auto.push({hole,name:labels[seat],before,after})
      }
      if(after!==3&&q.nearest[hole]===player.id)nearest.push({hole,name:labels[seat]})
    })
  }
  const resetHandicap=q.applied&&(parChanged||Object.entries(values).some(([key,value])=>{
    const [hole,seat]=key.split('-').map(Number)
    return validPhotoScore(value)&&round.scores[hole][seat]!==Number(value)
  }))
  return {auto,nearest,resetHandicap,parChanged}
}
