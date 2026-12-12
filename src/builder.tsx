import {explanations} from './round-tools'
import {useState} from 'react'
import {type Game,type GameType,type Rules} from './engine'
import {Btn,Field,Num,Select,games} from './fields'
import type {Saved} from './records'
import {playerLabels} from './result-share-data'
import {activeRuleNotes} from './setup-summary'
import './setup-design.css'
export function template(type:GameType):Game{
  const game:Game={id:crypto.randomUUID(),type,unit:1}
  if(type==='nassau'||type==='match')game.pair=[0,1]
  if(type==='nassau'){game.segments=[1,1,1];game.mode='stroke'}
  return game
}
export function Builder({rules,set,context}:{rules:Rules,set:(r:Rules)=>void,context?:Pick<Saved,'players'|'holes'>}){
  const [add,setAdd]=useState<GameType>('stroke')
  const edit=(f:(draft:Rules)=>void)=>{const d=structuredClone(rules);f(d);set(d)}
  function targets(selected:string[]|undefined,change:(ids:string[]|undefined)=>void,defaultIds=rules.games.map(g=>g.id)){
    return <fieldset><legend>대상 게임</legend>{rules.games.map(g=><label key={g.id}><input type="checkbox" checked={(selected??defaultIds).includes(g.id)} onChange={e=>{const ids=selected??defaultIds;change(e.target.checked?[...ids,g.id]:ids.filter(id=>id!==g.id))}}/>{games[g.type]} · {rules.games.indexOf(g)+1}</label>)}</fieldset>
  }
  const [mode,setMode]=useState('simple')
  const names=context?playerLabels(context):[]
  const seatName=(seat:number)=>context?.players[seat]?.name.trim()?names[seat]:`${seat+1}번 선수`
  const after=rules.after
  const notes=activeRuleNotes(rules)
  return <><Select label="선핸디 기준" value={rules.basis} options={{gross:'총타',net:'네트'}} onChange={v=>edit(r=>{r.basis=v})}/><p className="field-hint">{rules.basis==='gross'?'총타(Gross)로 계산합니다. 등록한 플레이 핸디는 차감하지 않습니다.':'Net으로 계산합니다. 플레이 핸디를 홀 난도에 따라 배분해 차감합니다.'} 입력 표기를 바꿔도 이 계산 기준은 바뀌지 않습니다.</p><section className="active-rules" aria-label="적용 중인 추가 규칙"><h3>적용 중인 추가 규칙</h3>{notes.length?<ul>{notes.map((note,i)=><li key={i}>{note}</li>)}</ul>:<p>후핸디·배판·보너스·한도 없이 기본 게임으로 계산합니다.</p>}</section><div className="mode-tabs" aria-label="설정 범위"><button aria-pressed={mode==='simple'} onClick={()=>setMode('simple')}>간편 설정</button><button aria-pressed={mode==='advanced'} onClick={()=>setMode('advanced')}>고급 설정</button></div>
    <p className="field-hint builder-scope">{mode==='simple'?'게임과 포인트(P)를 설정하세요. 후핸디·배판·보너스는 고급 설정에서 바꿀 수 있습니다.':'필요한 항목만 펼쳐 설정하세요. 간편 설정으로 돌아가도 이 조건은 유지됩니다.'}</p>
    {mode==='simple'?<><h3>게임과 기준</h3>{rules.games.map((g,i)=><fieldset key={g.id}><legend>{games[g.type]}</legend><p>{explanations[g.type][0]}</p>
    {g.type!=='stableford'&&g.type!=='nassau'&&<Num label={g.type==='stroke'?'타당 기준 P':'기준 포인트 P'} value={g.unit} onChange={n=>edit(r=>{r.games[i].unit=n})}/>}
    {g.type==='stableford'&&<p>경기점수는 알바트로스 이하 5점·이글 4점·버디 3점·파 2점·보기 1점·더블보기 이상 0점입니다. 고급 설정에서 대상 배수를 추가할 수 있습니다.</p>}
    {g.pair?.map((p,k)=>context?<Field key={k} label={'대결 선수 '+(k+1)} error={!context.players[p]||g.pair![0]===g.pair![1]?'서로 다른 참가 선수 2명을 선택하세요.':undefined}><select value={p} onChange={e=>edit(r=>{r.games[i].pair![k]=+e.target.value})}>{!context.players[p]&&<option value={p}>참가 선수 선택 필요</option>}{context.players.map((player,seat)=><option key={player.id} value={seat}>{seatName(seat)}</option>)}</select></Field>:<Num key={k} label={'대결 선수 자리 '+(k+1)} min={1} max={8} value={p+1} onChange={n=>edit(r=>{r.games[i].pair![k]=n-1})}/>)}
    {g.type==='nassau'&&context?.holes.length===9&&<p className="field-error">나소는 18홀 게임입니다. 라운드 설정에서 18홀로 바꾸거나 게임을 제외하세요.</p>}
    {g.type==='nassau'&&<><Select label="구간 승부" value={g.mode!} options={{stroke:'타수 합',match:'홀 승차'}} onChange={v=>edit(r=>{r.games[i].mode=v})}/>{g.segments!.map((n,k)=><Num key={k} label={['전반 P','후반 P','전체 P'][k]} value={n} onChange={v=>edit(r=>{r.games[i].segments![k]=v})}/>)}</>}
    {rules.games.length>1&&<Btn onClick={()=>edit(r=>{r.games.splice(i,1);for(const m of [...r.factors,r.bonus])if(m.targets)m.targets=m.targets.filter(id=>id!==g.id)})}>게임 제외</Btn>}</fieldset>)}
    <Select label="추가할 게임" value={add} options={games} onChange={setAdd}/>{add==='nassau'&&context?.holes.length===9&&<p>나소를 적용하려면 라운드 설정에서 18홀을 선택하세요.</p>}<Btn disabled={rules.games.length>=12} onClick={()=>edit(r=>{r.games.push(template(add))})}>게임 추가</Btn>
    </>:<><h3>적용 조건</h3><details><summary>용어 안내</summary><p>배판은 지정한 게임의 포인트에 배수를 적용합니다. 후핸디는 지정 홀의 타수, 후반 구간 타수 또는 최종 포인트를 조정합니다.</p><p>버디는 파보다 1타, 이글은 2타 적게 친 기록입니다. 보너스는 조건을 충족한 선수에게 더하는 포인트입니다.</p><p>동점은 같은 점수로 승자가 정해지지 않은 상태입니다. 이월은 미결 스킨을 다음 홀에 더합니다. 한도는 한 쌍 또는 각 선수 전체의 순포인트 절댓값을 제한합니다.</p></details><details><summary>핸디캡 · 후핸디</summary>
    <Select label="후핸디 방식" value={after.mode} options={{off:'사용 안 함',fixed:'지정 홀부터 홀당 차감',front:'구간 · 전반 차이로 후반에 배정',total:'총합 · 최종 타차만큼 포인트 반환'}} onChange={v=>edit(r=>{r.after.mode=v;if(v==='total')r.after.totalRate??=1})}/>
    {after.mode==='total'&&<Field label="최종 타차 1타당 반환 P"><select value={after.totalRate} onChange={e=>edit(r=>{r.after.totalRate=+e.target.value})}><option value="0.5">0.5 P</option><option value="1">1 P</option></select></Field>}
    {after.mode==='fixed'&&<><Num label="시작 홀" value={after.start} min={1} max={context?.holes.length??18} onChange={n=>edit(r=>{r.after.start=n})}/>{Array.from({length:context?.players.length??8},(_,i)=>i).map(k=><Num key={k} label={seatName(k)+' 홀당 차감'} value={after.bySeat[k]??0} max={30} onChange={n=>edit(r=>{r.after.bySeat=Array.from({length:8},(_,j)=>j===k?n:r.after.bySeat[j]??0)})}/>)}</>}
    {after.mode==='front'&&context?.holes.length===9&&<p className="field-error">전후반 후핸디는 18홀에서 사용할 수 있습니다.</p>}
    {after.mode==='front'&&<><Num label="전반 차이 반영률 %" value={after.percent} max={100} onChange={n=>edit(r=>{r.after.percent=n})}/><Num label="후반 최대 차감 타수" max={108} value={after.cap} onChange={n=>edit(r=>{r.after.cap=n})}/></>}</details>
    <details><summary>배판 조건 · 중복 배수</summary>{rules.factors.map((f,i)=><fieldset key={f.id}><legend>조건 {i+1}</legend>
    <Select label="발동 조건" value={f.trigger} options={{lowTie:'공동 최저타',birdie:'버디 이하',double:'더블보기 이상',manual:'지정 홀',allTie:'전원 동타',threeTie:'같은 타수 3명 이상',triple:'트리플보기 이상'}} onChange={v=>edit(r=>{r.factors[i].trigger=v})}/>
    {f.trigger==='manual'&&<Field label="지정 홀 (쉼표 구분)"><input data-rule-draft defaultValue={f.holes?.join(',')} onChange={e=>{e.currentTarget.dataset.dirty="true"}} onBlur={e=>{delete e.currentTarget.dataset.dirty;edit(r=>{r.factors[i].holes=e.target.value.split(',').map(Number)})}}/></Field>}
    <Select label="판정 스코어" value={f.basis} options={{gross:'총타',net:'보정 타수'}} onChange={v=>edit(r=>{r.factors[i].basis=v})}/>
    <Select label="적용 홀" value={f.timing} options={{current:'현재 홀',next:'다음 홀'}} onChange={v=>edit(r=>{r.factors[i].timing=v})}/>
    {targets(f.targets,v=>edit(r=>{r.factors[i].targets=v}),rules.games.filter(g=>g.type==='stroke'||g.type==='skins').map(g=>g.id))}<Num label="배수" value={f.factor} min={1} max={100} onChange={n=>edit(r=>{r.factors[i].factor=n})}/><Btn onClick={()=>edit(r=>{r.factors.splice(i,1)})}>조건 제거</Btn></fieldset>)}
    <Btn disabled={rules.factors.length>=12} onClick={()=>edit(r=>{r.factors.push({id:crypto.randomUUID(),trigger:'lowTie',basis:'gross',timing:'next',factor:2,holes:[1]})})}>배판 추가</Btn>
    <Select label="중복 조건" value={rules.combine} options={{max:'최댓값',multiply:'곱하기'}} onChange={v=>edit(r=>{r.combine=v})}/>
    <Num label="최대 배수" min={1} max={100} value={rules.maxFactor} onChange={n=>edit(r=>{r.maxFactor=n})}/></details>
    <details><summary>버디·이글 보너스</summary>
    {targets(rules.bonus.targets,v=>edit(r=>{r.bonus.targets=v}))}{(['birdie','eagle','better'] as const).map((key,i)=><Num key={key} label={['버디 P','이글 P','알바트로스 이하 P'][i]} value={rules.bonus[key]} onChange={n=>edit(r=>{r.bonus[key]=n})}/>)}
    <Select label="보너스 기준" value={rules.bonus.basis} options={{gross:'총타',net:'보정 타수'}} onChange={v=>edit(r=>{r.bonus.basis=v})}/><label><input type="checkbox" checked={rules.bonus.scale} onChange={e=>edit(r=>{r.bonus.scale=e.target.checked})}/> 보너스에 배수 적용</label>
    </details>{rules.games.some(g=>g.type==='skins')&&<details><summary>스킨스 동점·이월</summary><Select label="스킨스 동점" value={rules.tie} options={{carry:'이월',void:'소멸',split:'분배'}} onChange={v=>edit(r=>{r.tie=v})}/>
    <Select label="마지막 홀 동점" value={rules.last} options={{void:'소멸',split:'분배'}} onChange={v=>edit(r=>{r.last=v})}/>
    </details>}{!rules.games.some(g=>g.type==='skins')&&<p className="field-hint">스킨스 동점 설정은 보관되며 스킨스를 추가하면 표시됩니다.</p>}<details><summary>한도와 결과 환산</summary><p>선수쌍 한도는 두 사람 사이의 순포인트, 선수 전체 한도는 다른 모든 선수와 합산한 순포인트의 절댓값을 제한합니다. 0은 이동 제한, 빈칸은 무제한입니다.</p>{(['holeCap','roundCap','playerCap'] as const).map((key,i)=><Field key={key} label={['선수쌍 홀 한도 (빈칸은 무제한)','선수쌍 라운드 한도','선수 전체 순포인트 한도'][i]}><input type="number" min="0" value={rules[key]??''} onChange={e=>edit(r=>{r[key]=e.target.value===''?null:e.target.valueAsNumber})}/></Field>)}
    <Num label="1 P당 결과 환산값" value={rules.rate} onChange={n=>edit(r=>{r.rate=n})}/></details>
    </>}</>
}
