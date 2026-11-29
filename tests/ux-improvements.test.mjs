import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaults} from '../src/engine.ts'
import {nextPlayerName,removeSetupPlayer,photoImpact,scoreSubtotal,ruleSummary} from '../src/ux-improvements.ts'

test('removing an unused seat preserves named opponents and after-handicap allocation',()=>{
 const rules=defaults();rules.games=[{id:'m',type:'match',unit:1,pair:[0,2]}];rules.after.bySeat=[1,2,3,4]
 const draft={players:['A','B','C','D'].map(id=>({id,name:id,handicap:0})),scores:[],rules,preset:{id:'p',version:1}}
 const next=removeSetupPlayer(draft,1)
 assert.deepEqual(next.players.map(p=>p.id),['A','C','D']);assert.deepEqual(next.rules.games[0].pair,[0,1]);assert.deepEqual(next.rules.after.bySeat,[1,3,4]);assert.equal(next.preset,undefined)
 assert.equal(nextPlayerName([{name:'선수 1'},{name:'선수 3'},{name:'선수 4'}]),'선수 2');assert.deepEqual(draft.rules.games[0].pair,[0,2]);assert.throws(()=>removeSetupPlayer(draft,0),/대결/)
})
test('photo approval impact includes off-filter choices and counts changed par once per hole',()=>{
 const round={scores:[[null,4],[5,3]],holes:[{par:4},{par:3}]}
 const impact=photoImpact(round,{'0-0':'4','0-1':'5','1-0':'5','1-1':'oops'},new Map([[0,new Set([5])]]),true)
 assert.deepEqual([impact.added,impact.changed,impact.unchanged,impact.parChanges.length],[1,1,1,1]);assert.equal(impact.cells.length,3)
 assert.equal(photoImpact(round,{'0-0':'4'},new Map([[0,new Set([3,5])]]),true).parChanges.length,0)
})
test('empty card subtotal is absent while partially entered scores remain visible',()=>{
 assert.equal(scoreSubtotal([[null,null],[null,4]],0),null);assert.equal(scoreSubtotal([[null,null],[5,4]],0),5)
})
test('rule descriptions distinguish caps, inactive skins and bonus owner',()=>{
 const r=defaults();r.holeCap=0;r.playerCap=20;r.bonus.birdie=5
 const text=ruleSummary(r).join('\n');assert.match(text,/선수쌍.*0 P/);assert.match(text,/선수 전체.*20 P/);assert.match(text,/중복 지급하지/);assert.doesNotMatch(text,/동점 이월/)
})
