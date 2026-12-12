import type {Cell} from './vision.ts'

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
