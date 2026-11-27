import type {Saved} from './records'

// A correction tree still represents one played round. The library preserves
// creation/import order, so prefer its last finalized copy in each family.
export function finalRoundsForStats(rounds:Saved[]):Saved[]{
  const byId=new Map(rounds.map(round=>[round.id,round]))
  const selected=new Map<string,Saved>()
  for(const round of rounds){
    if(!round.final)continue
    let root=round
    const visited=new Set<string>()
    while(root.previous&&byId.has(root.previous)&&!visited.has(root.id)){
      visited.add(root.id);root=byId.get(root.previous)!
    }
    selected.set(root.id,round)
  }
  return [...selected.values()]
}
