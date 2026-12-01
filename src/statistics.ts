import type {Saved} from './records'

function indexHistory(rounds:Saved[]){
  const byId=new Map(rounds.map(round=>[round.id,round]))
  const membership=new Map<Saved,Saved[]>()
  const families:Saved[][]=[]
  const latestFinal=new Map<Saved[],Saved>()

  // A backup may list a correction before its parent. Visit missing ancestors
  // first, just as mergeBackup does, retaining library order between branches.
  for(const round of rounds){
    if(membership.has(round))continue
    const path:Saved[]=[]
    const visiting=new Set<Saved>()
    let current:Saved|undefined=round
    while(current&&!membership.has(current)&&!visiting.has(current)){
      path.push(current)
      visiting.add(current)
      current=current.previous?byId.get(current.previous):undefined
    }
    let family=current&&membership.get(current)
    if(!family){
      family=[]
      families.push(family)
    }
    for(const member of path.reverse()){
      membership.set(member,family)
      family.push(member)
      if(member.final)latestFinal.set(family,member)
    }
  }
  return {families,latestFinal}
}

export function roundFamilies(rounds:Saved[]):Saved[][]{
  return indexHistory(rounds).families.reverse().map(family=>family.reverse())
}

export function finalRoundsForStats(rounds:Saved[]):Saved[]{
  return [...indexHistory(rounds).latestFinal.values()]
}
