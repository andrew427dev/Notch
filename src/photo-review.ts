import {playerLabels} from './result-share-data.ts'
import type {Cell} from './vision.ts'
import type {Saved} from './records.ts'

export type PhotoChoice = {manual:string} | {cell:Cell,hash:string}
export type PhotoCoordinate = {hole:number,seat:number}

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
