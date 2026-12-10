import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaults,ENGINE,calculate} from '../src/engine.ts'
import {createReusableRound,defaultReuseOptions,matchesHistory} from '../src/round-reuse.ts'
import {localDate} from '../src/ux.ts'

function source(){
  const rules=defaults();rules.games=[{id:'nassau',type:'nassau',unit:1,pair:[0,3],segments:[2,3,5],mode:'stroke'}]
  rules.after={...rules.after,mode:'fixed',bySeat:[1,0,2,3],start:10}
  const round={id:'past',date:'2026-11-25',title:'원래 코스',environment:'screen',engine:'2.1.0',revision:43,previous:'earlier',
    players:['가','나','다','라'].map((name,i)=>({id:'p'+i,name,handicap:i*2})),
    holes:Array.from({length:18},(_,i)=>({par:i===0?5:4,si:i+1})),scores:Array.from({length:18},()=>[5,4,3,6]),
    rules,events:[{hole:0,seat:0,before:null,after:5,source:'manual'}],assists:{'0-0':{mulligans:1,gimme:true,autoHoleOut:false}},
    concessions:{},preset:{id:'saved',version:1}}
  round.final=calculate(round)
  return round
}
function presets(round){const newer=structuredClone(round.rules);newer.games[0].segments=[9,9,9];return [{id:'saved',name:'모임 룰',deleted:false,revisions:[{version:1,rules:structuredClone(round.rules)},{version:2,rules:newer}]}]}

test('reuse starts a distinct current-engine blank round and leaves historical data untouched',()=>{
  const old=source(),before=JSON.stringify(old),list=presets(old),date=new Date('2026-12-10T12:00:00Z')
  const copy=createReusableRound(old,list,defaultReuseOptions(),date)
  assert.notEqual(copy.id,old.id);assert.equal(copy.engine,ENGINE);assert.equal(copy.date,localDate(date));assert.equal(copy.revision,0)
  assert.equal(copy.title,old.title);assert.equal(copy.environment,'screen')
  assert.equal(new Set(copy.players.map(p=>p.id)).size,4)
  assert.ok(copy.players.every((p,i)=>p.id!==old.players[i].id&&p.name===old.players[i].name&&p.handicap===old.players[i].handicap))
  assert.deepEqual(copy.scores,Array.from({length:18},()=>[null,null,null,null]))
  assert.deepEqual(copy.events,[])
  for(const key of ['final','previous','assists','concessions'])assert.equal(Object.hasOwn(copy,key),false)
  assert.deepEqual(copy.preset,{id:'saved',version:1});assert.deepEqual(copy.rules,old.rules)
  assert.equal(calculate(copy).engine,ENGINE);assert.equal(calculate(copy).complete,false)
  copy.players[0].name='새 이름';copy.holes[0].par=3;copy.rules.games[0].segments[0]=8
  assert.equal(JSON.stringify(old),before);assert.deepEqual(list,presets(JSON.parse(before)))
})

test('selectively clearing names and course details keeps rule seat and hole constraints explicit',()=>{
  const old=source(),copy=createReusableRound(old,[],{course:false,players:false,handicaps:true,rules:true})
  assert.equal(copy.title,'');assert.equal(copy.environment,'field');assert.equal(copy.holes.length,18)
  assert.deepEqual(copy.holes,Array.from({length:18},(_,i)=>({par:4,si:i+1})))
  assert.deepEqual(copy.players.map(p=>[p.name,p.handicap]),[['선수 1',0],['선수 2',0],['선수 3',0],['선수 4',0]])
  assert.deepEqual(copy.rules.games[0].pair,[0,3]);assert.deepEqual(copy.rules.after.bySeat,[1,0,2,3])
  assert.doesNotThrow(()=>calculate(copy));assert.equal(copy.preset,undefined)
})

test('handicap and rules can be reset without replacing copied players or their count',()=>{
  const old=source(),copy=createReusableRound(old,presets(old),{course:true,players:true,handicaps:false,rules:false})
  assert.deepEqual(copy.players.map(p=>p.name),old.players.map(p=>p.name));assert.ok(copy.players.every(p=>p.handicap===0))
  assert.deepEqual(copy.rules,defaults());assert.equal(copy.preset,undefined);assert.equal(copy.holes.length,18)
})

test('reuse never promotes a missing, deleted or mismatched preset reference to a newer revision',()=>{
  const old=source(),list=presets(old)
  for(const records of [[],[{...list[0],deleted:true}],[{...list[0],revisions:[{version:1,rules:defaults()},list[0].revisions[1]]}]]){
    const copy=createReusableRound(old,records,defaultReuseOptions())
    assert.equal(copy.preset,undefined);assert.deepEqual(copy.rules,old.rules)
  }
  old.preset.version=3
  assert.equal(createReusableRound(old,list,defaultReuseOptions()).preset,undefined)
})

test('reuse validates rules against retained seats and hole count before opening setup',()=>{
  const old=source();old.holes=old.holes.slice(0,9)
  assert.throws(()=>createReusableRound(old,[],defaultReuseOptions()),/나소/)
  old.holes=source().holes;old.rules.games[0].pair=[0,7]
  assert.throws(()=>createReusableRound(old,[],defaultReuseOptions()),/대결 선수/)
})

test('history search matches each course or participant name plus exact filters without merging people',()=>{
  const old=source(),filter={query:'  가 ',status:'all',date:'',environment:'all'}
  assert.equal(matchesHistory(old,filter),true)
  assert.equal(matchesHistory(old,{...filter,query:'가나'}),false)
  assert.equal(matchesHistory(old,{...filter,query:'원래 코스',status:'final',environment:'screen',date:'2026-11-25'}),true)
  assert.equal(matchesHistory(old,{...filter,environment:'field'}),false)
  assert.equal(matchesHistory(old,{...filter,status:'active'}),false)
  assert.equal(matchesHistory(old,{...filter,date:'2026-12-10'}),false)
  old.players[0].name='Ａlice';delete old.environment
  assert.equal(matchesHistory(old,{...filter,query:'alice',environment:'unknown'}),true)
})
