import {RuleGuide,explanations} from './round-tools'
import {useState} from 'react'
import {calculate,defaults,type Game,type GameType,type Rules} from './engine'
import {Btn,Field,Num,Select,games,Row} from './fields'
export function template(type:GameType):Game{
  const game:Game={id:crypto.randomUUID(),type,unit:1}
  if(type==='nassau'||type==='match')game.pair=[0,1]
  if(type==='nassau'){game.segments=[1,1,1];game.mode='stroke'}
  return game
}
export function Builder({rules,set}:{rules:Rules,set:(r:Rules)=>void}){
  const [add,setAdd]=useState<GameType>('stroke')
  const edit=(f:(draft:Rules)=>void)=>{const d=structuredClone(rules);f(d);set(d)}
  function targets(selected:string[]|undefined,change:(ids:string[]|undefined)=>void){
    return <fieldset><legend>대상 게임</legend>{rules.games.map(g=><label key={g.id}><input type="checkbox" checked={selected?.includes(g.id)??true} onChange={e=>{const ids=selected??rules.games.map(x=>x.id);change(e.target.checked?[...ids,g.id]:ids.filter(id=>id!==g.id))}}/>{games[g.type]} · {rules.games.indexOf(g)+1}</label>)}</fieldset>
  }
  const after=rules.after
  const preview=(r:Rules)=>calculate({players:['A','B','C','D'].map(id=>({id,name:id,handicap:0})),holes:Array.from({length:18},(_,i)=>({par:4,si:i+1})),scores:Array.from({length:18},(_,i)=>i===0?[3,4,5,6]:[4,4,4,4]),rules:r}).totals.join(' / ')
  let sample='';try{sample=preview(rules)}catch(e){sample=String((e as Error).message)}
  return <><h3>간편 설정 · 게임 조합</h3>{rules.games.map((g,i)=><fieldset key={g.id}><legend>{games[g.type]}</legend><p>{explanations[g.type][0]}</p>
    <Num label={g.type==='stroke'?'타당 기준 P':'기준 포인트 P'} value={g.unit} onChange={n=>edit(r=>{r.games[i].unit=n})}/>
    {g.pair?.map((p,k)=><Num key={k} label={'대결 선수 자리 '+(k+1)} min={1} max={8} value={p+1} onChange={n=>edit(r=>{r.games[i].pair![k]=n-1})}/>)}
    {g.type==='nassau'&&<><Select label="구간 승부" value={g.mode!} options={{stroke:'타수 합',match:'홀 승차'}} onChange={v=>edit(r=>{r.games[i].mode=v})}/>{g.segments!.map((n,k)=><Num key={k} label={['전반 P','후반 P','전체 P'][k]} value={n} onChange={v=>edit(r=>{r.games[i].segments![k]=v})}/>)}</>}
    <Btn disabled={rules.games.length===1} onClick={()=>edit(r=>{r.games.splice(i,1);for(const m of [...r.factors,r.bonus])if(m.targets)m.targets=m.targets.filter(id=>id!==g.id)})}>게임 제외</Btn></fieldset>)}
    <Select label="추가할 게임" value={add} options={games} onChange={setAdd}/><Btn onClick={()=>edit(r=>{r.games.push(template(add))})}>게임 추가</Btn>
    <h3>고급 설정</h3><details><summary>핸디캡 · 후핸디</summary><Select label="선핸디 기준" value={rules.basis} options={{gross:'총타',net:'네트'}} onChange={v=>edit(r=>{r.basis=v})}/>
    <Select label="후핸디 방식" value={after.mode} options={{off:'사용 안 함',fixed:'지정 홀부터 홀당 차감',front:'구간 · 전반 차이로 후반에 배정',total:'총합 · 최종 타차만큼 포인트 반환'}} onChange={v=>edit(r=>{r.after.mode=v;if(v==='total')r.after.totalRate??=1})}/>
    {after.mode==='total'&&<Field label="최종 타차 1타당 반환 P"><select value={after.totalRate} onChange={e=>edit(r=>{r.after.totalRate=+e.target.value})}><option value="0.5">0.5 P</option><option value="1">1 P</option></select></Field>}
    {after.mode==='fixed'&&<><Num label="시작 홀" value={after.start} min={1} max={18} onChange={n=>edit(r=>{r.after.start=n})}/>{Array.from({length:8},(_,i)=>i).map(k=><Num key={k} label={(k+1)+'번 선수 홀당 차감'} value={after.bySeat[k]??0} max={30} onChange={n=>edit(r=>{r.after.bySeat=Array.from({length:8},(_,j)=>j===k?n:r.after.bySeat[j]??0)})}/>)}</>}
    {after.mode==='front'&&<><Num label="전반 차이 반영률 %" value={after.percent} max={100} onChange={n=>edit(r=>{r.after.percent=n})}/><Num label="후반 최대 차감 타수" value={after.cap} onChange={n=>edit(r=>{r.after.cap=n})}/></>}</details>
    <details><summary>배판 조건 · 중복 배수</summary>{rules.factors.map((f,i)=><fieldset key={f.id}><legend>조건 {i+1}</legend>
    <Select label="발동 조건" value={f.trigger} options={{lowTie:'공동 최저타',birdie:'버디 이하',double:'더블보기 이상',manual:'지정 홀',allTie:'전원 동타',threeTie:'같은 타수 3명 이상',triple:'트리플보기 이상'}} onChange={v=>edit(r=>{r.factors[i].trigger=v})}/>
    {f.trigger==='manual'&&<Field label="지정 홀 (쉼표 구분)"><input defaultValue={f.holes?.join(',')} onBlur={e=>edit(r=>{r.factors[i].holes=e.target.value.split(',').map(Number)})}/></Field>}
    <Select label="판정 스코어" value={f.basis} options={{gross:'총타',net:'보정 타수'}} onChange={v=>edit(r=>{r.factors[i].basis=v})}/>
    <Select label="적용 홀" value={f.timing} options={{current:'현재 홀',next:'다음 홀'}} onChange={v=>edit(r=>{r.factors[i].timing=v})}/>
    {targets(f.targets,v=>edit(r=>{r.factors[i].targets=v}))}<Num label="배수" value={f.factor} min={1} max={100} onChange={n=>edit(r=>{r.factors[i].factor=n})}/><Btn onClick={()=>edit(r=>{r.factors.splice(i,1)})}>조건 제거</Btn></fieldset>)}
    <Btn onClick={()=>edit(r=>{r.factors.push({id:crypto.randomUUID(),trigger:'lowTie',basis:'gross',timing:'next',factor:2,holes:[1]})})}>배판 추가</Btn>
    <Select label="중복 조건" value={rules.combine} options={{max:'최댓값',multiply:'곱하기'}} onChange={v=>edit(r=>{r.combine=v})}/>
    <Num label="최대 배수" min={1} max={100} value={rules.maxFactor} onChange={n=>edit(r=>{r.maxFactor=n})}/></details>
    <details><summary>보너스 · 이월 · 한도</summary>
    {targets(rules.bonus.targets,v=>edit(r=>{r.bonus.targets=v}))}{(['birdie','eagle','better'] as const).map((key,i)=><Num key={key} label={['버디 P','이글 P','알바트로스 이하 P'][i]} value={rules.bonus[key]} onChange={n=>edit(r=>{r.bonus[key]=n})}/>)}
    <Select label="보너스 기준" value={rules.bonus.basis} options={{gross:'총타',net:'보정 타수'}} onChange={v=>edit(r=>{r.bonus.basis=v})}/><label><input type="checkbox" checked={rules.bonus.scale} onChange={e=>edit(r=>{r.bonus.scale=e.target.checked})}/> 보너스에 배수 적용</label>
    <Select label="스킨스 동점" value={rules.tie} options={{carry:'이월',void:'소멸',split:'분배'}} onChange={v=>edit(r=>{r.tie=v})}/>
    <Select label="마지막 홀 동점" value={rules.last} options={{void:'소멸',split:'분배'}} onChange={v=>edit(r=>{r.last=v})}/>
    {(['holeCap','roundCap','playerCap'] as const).map((key,i)=><Field key={key} label={['선수쌍 홀 한도 (빈칸은 무제한)','선수쌍 라운드 한도','선수 전체 순포인트 한도'][i]}><input type="number" min="0" value={rules[key]??''} onChange={e=>edit(r=>{r[key]=e.target.value===''?null:e.target.valueAsNumber})}/></Field>)}
    <Num label="1 P당 결과 환산값" value={rules.rate} onChange={n=>edit(r=>{r.rate=n})}/></details>
    <RuleGuide rules={rules}/><details><summary>예시 라운드로 검산</summary><p>4인 18홀, 모두 파 4. 첫 홀은 3·4·5·6타, 이후 전원 4타입니다.</p><Row label="기본 스트로크" value={preview(defaults())}/><Row label="현재 룰 · A/B/C/D" value={sample}/></details></>
}
