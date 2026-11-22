import test from 'node:test'
import assert from 'node:assert/strict'
import {calculate,defaults,ENGINE} from '../src/engine.ts'
import {calculate as first} from '../src/engine-v1-0.ts'
import {calculate as legacy} from '../src/engine-v1.ts'
import {empty,parseBackup,exportBackup,finalize} from '../src/records.ts'
import {grossFromText,displayScore} from '../src/score.ts'
function fixture(row){
 const players=row.map((_,i)=>({id:String(i),name:'선수'+i,handicap:0}))
 return {id:'r',title:'검산',date:'2026-11-22',revision:0,events:[],engine:ENGINE,players,rules:defaults(),holes:Array.from({length:9},(_,i)=>({si:i+1,par:4})),scores:[row,...Array.from({length:8},()=>row.map(()=>4))]}
}
function factor(trigger,targets){return {id:'f',trigger,targets,basis:'gross',timing:'current',factor:2,holes:[1]}}
test('gross, signed net and relative notation round-trip, including zero, blank and Unicode minus',()=>{
 for(const mode of ['gross','net','relative'])for(const g of [1,3,4,5,99])assert.equal(grossFromText(displayScore(g,mode,4,3),mode,4,3),g)
 assert.equal(grossFromText('−1','relative',4,0),3);assert.equal(grossFromText('','relative',4,0),null)
 for(const t of ['1','+98','E1'])assert.throws(()=>grossFromText(t,'relative',4,0))
})
test('ties distinguish nonleading three-way tie, all tie and triple bogey',()=>{
 for(const [row,expected] of [[[4,5,5,5],[2,1,1]],[[5,5,5,5],[2,2,1]],[[4,5,6,7],[1,1,2]]]){
 const r=fixture(row);for(const [i,t] of ['threeTie','allTie','triple'].entries()){r.rules.factors=[factor(t,['stroke'])];assert.equal(calculate(r).audit[0].factor,expected[i])}}
})
test('only selected game receives modifier and bonus is applied once',()=>{
 const r=fixture([3,4]);r.rules.games[0].unit=2;r.rules.games.push({id:'sk',type:'skins',unit:1});r.rules.factors=[factor('manual',['sk'])]
 assert.deepEqual(calculate(r).totals,[4,-4]);r.rules.bonus.birdie=3;r.rules.bonus.targets=['sk','stroke']
 assert.deepEqual(calculate(r).totals,[7,-7]);assert.equal(calculate(r).entries.filter(e=>e.game==='bonus').length,1)
 r.rules.bonus.targets=[];assert.deepEqual(calculate(r).totals,[4,-4])
})
test('final half-point post-handicap waits for all holes and reverses direction',()=>{
 const r=fixture([4,7]);r.rules.games[0].unit=0;r.rules.after.mode='total';r.rules.after.totalRate=.5
 assert.deepEqual(calculate(r).totals,[-1.5,1.5]);assert.equal(calculate(r).entries[0].hole,9)
 r.scores[8][0]=null;assert.deepEqual(calculate(r).totals,[0,0])
})
test('pair cap precedes overall cap and credit can reverse',()=>{
 const r=fixture([4,12,12]);r.rules.holeCap=6;r.rules.playerCap=9
 assert.deepEqual(calculate(r).totals,[9,-6,-3]);r.scores[1]=[12,4,4]
 assert.deepEqual(calculate(r).totals,[-3,0,3])
})
test('eight seats and metadata leave the field ledger reproducible on a screen',()=>{
 const r=fixture([3,4,4,4,4,4,4,4]);r.environment='field'
 const a=calculate(r);assert.deepEqual(a.totals,[7,-1,-1,-1,-1,-1,-1,-1])
 r.environment='screen';r.assists={'0-0':{mulligans:2,gimme:true,autoHoleOut:true}};assert.deepEqual(calculate(r),a)
 finalize(r);const db=empty();db.rounds.push(r);assert.deepEqual(parseBackup(exportBackup(db)).rounds[0].assists,r.assists)
})
test('historical engines validate their own frozen reports and reject a balanced forgery',()=>{
 for(const [version,fn] of [['1.0.0',first],['1.1.0',legacy]]){
 const r=fixture([4,5]);r.engine=version;r.final=fn(r);const db=empty();db.rounds.push(r)
 assert.equal(JSON.stringify(parseBackup(exportBackup(db)).rounds[0].final),JSON.stringify(r.final));r.final.totals=[2,-2];assert.throws(()=>parseBackup(exportBackup(db)))
 }const other=fixture([4,5]);other.engine='99';assert.throws(()=>calculate(other))
})
test('targeted match and Nassau use the award hole; Stableford tracks points separately',()=>{
 const r=fixture([3,4]);r.rules.games=[{type:'match',id:'m',pair:[0,1],unit:3}]
 r.rules.factors=[{...factor('manual',['m']),holes:[9]}];assert.deepEqual(calculate(r).totals,[6,-6])
 r.holes.push(...Array.from({length:9},(_,i)=>({si:i+10,par:4})));r.scores.push(...Array.from({length:9},()=>[4,4]))
 r.rules.games=[{type:'nassau',id:'n',pair:[0,1],segments:[2,3,5],mode:'stroke',unit:0}]
 r.rules.factors=[{...factor('manual',['n']),holes:[9]}];assert.deepEqual(calculate(r).totals,[9,-9])
 r.rules.games=[{type:'stableford',id:'s',unit:0}];r.rules.factors=[factor('manual',['s'])];assert.deepEqual(calculate(r).stable.s,[40,38])
})
